import * as THREE from "three";
import type { CabinTextureSet } from "./cabinTextures";

export interface CabinSceneHandles {
  group: THREE.Group;
  windowGlassMesh: THREE.Mesh;
  lampInteractables: THREE.Object3D[];
  setLampOn: (on: boolean, instant?: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  update: (dtSeconds: number, elapsedSeconds: number) => void;
  dispose: () => void;
}

/** Creates a softly pleated, waist-cinched train curtain mesh with organic drapery. */
function createDrapedCurtainGeometry(
  side: "left" | "right",
  width = 0.34,
  height = 1.12
): THREE.BufferGeometry {
  const segX = 18;
  const segY = 24;
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const sign = side === "left" ? -1 : 1;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i); // -width/2 .. +width/2
    const y = pos.getY(i); // -height/2 .. +height/2
    const u = (x + width * 0.5) / width; // 0 .. 1
    const v = (y + height * 0.5) / height; // 0 bottom .. 1 top

    // Vertical fabric folds
    const foldWave = Math.sin(u * Math.PI * 5.0) * 0.022;
    const secondaryFold = Math.cos(u * Math.PI * 9.0) * 0.006;

    // Waist tie-back pinch around v = 0.36 pulling the inner curtain edge toward the outer wall
    const tieCenter = 0.36;
    const tieInfluence = Math.exp(-Math.pow((v - tieCenter) / 0.24, 2));
    // Inner edge is near u=1 for left curtain, u=0 for right curtain
    const innerFactor = side === "left" ? u : 1 - u;
    const pullOutward = sign * tieInfluence * innerFactor * 0.145;

    // Gentle flare at bottom hem
    const hemFlare = Math.max(0, 0.26 - v) * 0.04;

    pos.setX(i, x + pullOutward);
    pos.setZ(
      i,
      foldWave * (1 - tieInfluence * 0.35) +
        secondaryFold +
        hemFlare +
        tieInfluence * 0.015
    );
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Creates a classic Turkish tulip tea glass ("ince belli") LatheGeometry profile. */
function createTulipGlassGeometry(scale = 1, inset = 0): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.022 - inset, 0.001),
    new THREE.Vector2(0.028 - inset, 0.016),
    new THREE.Vector2(0.026 - inset, 0.036),
    new THREE.Vector2(0.021 - inset, 0.056), // Classic cinched waist
    new THREE.Vector2(0.024 - inset, 0.074),
    new THREE.Vector2(0.030 - inset, 0.095), // Flared tulip rim
  ].map((v) => new THREE.Vector2(Math.max(0.001, v.x * scale), v.y * scale));

  return new THREE.LatheGeometry(pts, 28);
}

/** Creates glowing amber Turkish tea liquid tucked neatly inside the tulip glass. */
function createTeaLiquidGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0.005),
    new THREE.Vector2(0.020, 0.006),
    new THREE.Vector2(0.0255, 0.017),
    new THREE.Vector2(0.024, 0.036),
    new THREE.Vector2(0.019, 0.056),
    new THREE.Vector2(0.0225, 0.074),
    new THREE.Vector2(0.0245, 0.079),
    new THREE.Vector2(0.001, 0.0785), // Meniscus cap
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/** Creates a delicate tea saucer LatheGeometry. */
function createSaucerGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.055, 0.007),
    new THREE.Vector2(0.068, 0.014),
    new THREE.Vector2(0.066, 0.016),
    new THREE.Vector2(0.048, 0.009),
    new THREE.Vector2(0.026, 0.004),
    new THREE.Vector2(0.001, 0.004),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

/** Creates a vintage fluted bell-shaped glass reading-lamp shade. */
function createLampShadeGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.022, 0.095),
    new THREE.Vector2(0.032, 0.088),
    new THREE.Vector2(0.052, 0.056),
    new THREE.Vector2(0.072, 0.016),
    new THREE.Vector2(0.082, 0.0),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

export function createCabinGeometry(
  textures: CabinTextureSet,
  frostTexture: THREE.Texture,
  initialLampOn: boolean,
  initialReducedMotion: boolean
): CabinSceneHandles {
  const group = new THREE.Group();
  group.name = "sleeper-compartment-cabin";

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- Shared Painterly Cabin Materials ---
  const mahoganyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.mahoganyMap,
      bumpMap: textures.mahoganyBump,
      bumpScale: 0.012,
      roughness: 0.62,
      metalness: 0.06,
    })
  );

  const darkWoodTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.mahoganyMap,
      color: 0x6b3e28,
      roughness: 0.56,
      metalness: 0.08,
    })
  );

  const gasketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151210,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brassMap,
      color: 0xf0ca7e,
      roughness: 0.34,
      metalness: 0.62,
    })
  );

  const velvetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.velvetMap,
      bumpMap: textures.velvetBump,
      bumpScale: 0.018,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const curtainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.curtainMap,
      roughness: 0.86,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );

  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.leatherMap,
      roughness: 0.68,
      metalness: 0.06,
    })
  );

  const leatherStrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b1e0f,
      roughness: 0.72,
      metalness: 0.05,
    })
  );

  const blanketMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.blanketMap,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const linenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeadec8,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.ceilingMap,
      roughness: 0.85,
      metalness: 0.02,
    })
  );

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26160e,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const carpetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.carpetMap,
      roughness: 0.95,
      metalness: 0.0,
    })
  );

  const frostedDoorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.frostedGlassMap,
      emissive: new THREE.Color(0xe6b56d),
      emissiveMap: textures.frostedGlassMap,
      emissiveIntensity: 0.44,
      roughness: 0.55,
      metalness: 0.02,
    })
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = group
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. FLOOR, CARPET, CEILING & COVE MOLDINGS
  // =========================================================================
  addBox(2.44, 0.06, 2.94, floorMat, 0, -0.03, 0.0);
  addBox(1.16, 0.012, 2.24, carpetMat, 0, 0.006, 0.04);

  // Warm cream sleeper ceiling + mahogany ceiling ribs & brass strips
  addBox(2.44, 0.08, 2.94, ceilingMat, 0, 2.42, 0.0);
  for (const ribZ of [-1.15, -0.25, 0.65, 1.32]) {
    addBox(2.36, 0.035, 0.055, darkWoodTrimMat, 0, 2.365, ribZ);
    addBox(2.34, 0.008, 0.016, brassMat, 0, 2.346, ribZ);
  }
  // Side cove moldings at ceiling corners
  addBox(0.08, 0.08, 2.86, darkWoodTrimMat, -1.14, 2.34, 0.0);
  addBox(0.08, 0.08, 2.86, darkWoodTrimMat, 1.14, 2.34, 0.0);

  // Vintage recessed ceiling dome fixture (subtly linked to cabin lighting)
  const ceilingRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.115, 0.014, 12, 24)),
    brassMat
  );
  ceilingRing.rotation.x = Math.PI / 2;
  ceilingRing.position.set(0, 2.375, 0.08);
  group.add(ceilingRing);

  const ceilingDomeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7e7c6,
      emissive: new THREE.Color(0xffc778),
      emissiveIntensity: initialLampOn ? 0.42 : 0.04,
      roughness: 0.4,
    })
  );
  const ceilingDome = new THREE.Mesh(
    trackGeo(
      new THREE.SphereGeometry(0.108, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)
    ),
    ceilingDomeMat
  );
  ceilingDome.position.set(0, 2.38, 0.08);
  group.add(ceilingDome);

  // =========================================================================
  // 2. MAIN PANORAMIC WINDOW WALL (z = -1.36) WITH REAL RECESSED OPENING
  // =========================================================================
  // Opening spans x: -0.80 .. +0.80 (w=1.60), y: 0.86 .. 1.88 (h=1.02)
  const wallZ = -1.42;
  const wallDepth = 0.14;

  // Lower wall panel below window
  addBox(2.44, 0.86, wallDepth, mahoganyMat, 0, 0.43, wallZ);
  // Upper wall header above window
  addBox(2.44, 0.54, wallDepth, mahoganyMat, 0, 2.15, wallZ);
  // Left wall pillar
  addBox(0.42, 1.04, wallDepth, mahoganyMat, -1.01, 1.37, wallZ);
  // Right wall pillar
  addBox(0.42, 1.04, wallDepth, mahoganyMat, 1.01, 1.37, wallZ);

  // Recessed window jambs (giving physical wall thickness around the glass)
  addBox(1.66, 0.04, 0.18, darkWoodTrimMat, 0, 1.89, -1.42); // Top jamb
  addBox(1.66, 0.04, 0.18, darkWoodTrimMat, 0, 0.85, -1.42); // Bottom jamb
  addBox(0.04, 1.04, 0.18, darkWoodTrimMat, -0.81, 1.37, -1.42); // Left jamb
  addBox(0.04, 1.04, 0.18, darkWoodTrimMat, 0.81, 1.37, -1.42); // Right jamb

  // Dark rubber gasket inside window recess
  addBox(1.60, 0.018, 0.04, gasketMat, 0, 1.868, -1.425);
  addBox(1.60, 0.018, 0.04, gasketMat, 0, 0.872, -1.425);
  addBox(0.018, 1.01, 0.04, gasketMat, -0.792, 1.37, -1.425);
  addBox(0.018, 1.01, 0.04, gasketMat, 0.792, 1.37, -1.425);

  // Antique brushed-brass inner window trim molding & corner rivets
  addBox(1.65, 0.022, 0.022, brassMat, 0, 1.885, -1.345);
  addBox(1.65, 0.022, 0.022, brassMat, 0, 0.855, -1.345);
  addBox(0.022, 1.04, 0.022, brassMat, -0.815, 1.37, -1.345);
  addBox(0.022, 1.04, 0.022, brassMat, 0.815, 1.37, -1.345);

  // Classic train window top ventilation transom divider rail (subtle brass bar near upper 18%)
  addBox(1.58, 0.016, 0.024, brassMat, 0, 1.71, -1.412);

  // Small brass window pull-handles near lower frame
  for (const hx of [-0.42, 0.42]) {
    addBox(0.075, 0.014, 0.018, brassMat, hx, 0.885, -1.385);
  }

  // Brass corner rivets
  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.009, 10, 10));
  for (const [rx, ry] of [
    [-0.815, 1.885],
    [0.815, 1.885],
    [-0.815, 0.855],
    [0.815, 0.855],
  ]) {
    const rivet = new THREE.Mesh(rivetGeo, brassMat);
    rivet.position.set(rx, ry, -1.332);
    group.add(rivet);
  }

  // Wooden window sill with brass front accent strip
  addBox(1.78, 0.038, 0.21, darkWoodTrimMat, 0, 0.835, -1.31);
  addBox(1.76, 0.01, 0.012, brassMat, 0, 0.842, -1.202);

  // Subtle interior glass sheen layer (dims when cabin lamp turns off so night vistas pop!)
  const glassSheenMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffe4bc,
      transparent: true,
      opacity: initialLampOn ? 0.11 : 0.025,
      roughness: 0.08,
      metalness: 0.1,
      reflectivity: 0.7,
      depthWrite: false,
    })
  );
  const glassSheenMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.58, 0.99)),
    glassSheenMat
  );
  glassSheenMesh.position.set(0, 1.37, -1.445);
  group.add(glassSheenMesh);

  // Interactive 3D Window Glass Frost Mesh (raycast target for hover/touch wiping!)
  const frostMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: frostTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const windowGlassMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.58, 0.99)),
    frostMat
  );
  windowGlassMesh.name = "window-frost-glass";
  windowGlassMesh.position.set(0, 1.37, -1.43);
  windowGlassMesh.renderOrder = 2;
  group.add(windowGlassMesh);

  // =========================================================================
  // 3. TIED-BACK PLEATED VELVET CURTAINS & BRASS ROD
  // =========================================================================
  const rodGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 2.04, 16));
  const curtainRod = new THREE.Mesh(rodGeo, brassMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, 1.955, -1.275);
  group.add(curtainRod);

  const finialGeo = trackGeo(new THREE.SphereGeometry(0.024, 14, 14));
  for (const fx of [-1.03, 1.03]) {
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(fx, 1.955, -1.275);
    group.add(finial);
    // Wall bracket
    addBox(0.02, 0.04, 0.08, brassMat, fx * 0.88, 1.955, -1.32);
  }

  // Left and right draped curtains framing the window cleanly without covering the glass center
  const leftCurtain = new THREE.Mesh(
    trackGeo(createDrapedCurtainGeometry("left", 0.34, 1.12)),
    curtainMat
  );
  leftCurtain.position.set(-0.82, 1.39, -1.275);
  group.add(leftCurtain);

  const rightCurtain = new THREE.Mesh(
    trackGeo(createDrapedCurtainGeometry("right", 0.34, 1.12)),
    curtainMat
  );
  rightCurtain.position.set(0.82, 1.39, -1.275);
  group.add(rightCurtain);

  // Braided brass/gold curtain tie-back cuffs
  const tieGeo = trackGeo(
    new THREE.TorusGeometry(0.068, 0.011, 10, 20, Math.PI * 1.15)
  );
  for (const side of [-1, 1]) {
    const tie = new THREE.Mesh(tieGeo, brassMat);
    tie.position.set(side * 0.91, 1.23, -1.275);
    tie.rotation.x = Math.PI / 2;
    tie.rotation.z = side === -1 ? -0.4 : Math.PI - 0.1;
    group.add(tie);
  }

  // =========================================================================
  // 4. FOLD-DOWN WINDOW TABLE, TURKISH TULIP TEA GLASS & POSTCARD
  // =========================================================================
  const tableGroup = new THREE.Group();
  tableGroup.name = "window-tea-table";
  group.add(tableGroup);

  const tableY = 0.74;
  // Mahogany table top
  addBox(0.66, 0.03, 0.44, mahoganyMat, 0, tableY, -1.11, tableGroup);
  // Brass tabletop lip trim along front & sides
  addBox(0.668, 0.01, 0.01, brassMat, 0, tableY + 0.008, -0.89, tableGroup);
  addBox(0.01, 0.01, 0.446, brassMat, -0.33, tableY + 0.008, -1.11, tableGroup);
  addBox(0.01, 0.01, 0.446, brassMat, 0.33, tableY + 0.008, -1.11, tableGroup);
  // Diagonal wooden/brass support leg under fold-down table
  const brace = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.055, 0.38, 0.032)),
    darkWoodTrimMat
  );
  brace.position.set(0, 0.58, -1.22);
  brace.rotation.x = -0.58;
  tableGroup.add(brace);

  // Turkish Tulip Tea Glass ("İnce Belli Çay") on Saucer
  const teaGroup = new THREE.Group();
  teaGroup.name = "turkish-tea-glass";
  teaGroup.position.set(-0.09, tableY + 0.016, -1.04);
  tableGroup.add(teaGroup);

  const saucerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ece0,
      roughness: 0.22,
      metalness: 0.06,
    })
  );
  const saucerMesh = new THREE.Mesh(
    trackGeo(createSaucerGeometry()),
    saucerMat
  );
  teaGroup.add(saucerMesh);

  // Hairline gold saucer rim
  const saucerRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.0665, 0.0016, 8, 28)),
    brassMat
  );
  saucerRim.rotation.x = Math.PI / 2;
  saucerRim.position.y = 0.015;
  teaGroup.add(saucerRim);

  // Glowing rich amber-crimson tea liquid inside
  const teaLiquidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9c2008,
      emissive: new THREE.Color(0x9a2c08),
      emissiveIntensity: initialLampOn ? 0.65 : 0.25,
      roughness: 0.14,
      metalness: 0.05,
    })
  );
  const teaLiquidMesh = new THREE.Mesh(
    trackGeo(createTeaLiquidGeometry()),
    teaLiquidMat
  );
  teaLiquidMesh.position.y = 0.004;
  teaGroup.add(teaLiquidMesh);

  // Outer clear tulip glass shell
  const teaGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff8ef,
      transparent: true,
      opacity: 0.38,
      roughness: 0.06,
      metalness: 0.05,
      reflectivity: 0.9,
      depthWrite: false,
    })
  );
  const teaGlassMesh = new THREE.Mesh(
    trackGeo(createTulipGlassGeometry(1, 0)),
    teaGlassMat
  );
  teaGlassMesh.position.y = 0.004;
  teaGroup.add(teaGlassMesh);

  // Tiny silver teaspoon resting on the saucer
  const spoonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8dce2,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const spoonHandle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.065, 0.0025, 0.007)),
    spoonMat
  );
  spoonHandle.position.set(0.034, 0.014, 0.036);
  spoonHandle.rotation.y = -0.58;
  spoonHandle.rotation.z = 0.14;
  teaGroup.add(spoonHandle);

  // Gentle animated rising steam wisps above the hot tea glass
  const steamSprites: Array<{ sprite: THREE.Sprite; phase: number }> = [];
  for (let i = 0; i < 4; i += 1) {
    const sMat = trackMat(
      new THREE.SpriteMaterial({
        map: textures.steamSpriteMap,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    const sprite = new THREE.Sprite(sMat);
    sprite.scale.set(0.055, 0.055, 1);
    sprite.position.set(0, 0.11 + i * 0.028, 0);
    sprite.visible = !initialReducedMotion;
    teaGroup.add(sprite);
    steamSprites.push({ sprite, phase: i * 0.25 });
  }

  // Vintage Eastern Express Postcard & Ticket resting on the window table
  const postcardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.postcardMap,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const postcard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.0025, 0.105)),
    postcardMat
  );
  postcard.position.set(0.13, tableY + 0.017, -1.03);
  postcard.rotation.y = 0.22;
  tableGroup.add(postcard);

  const ticketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6cfa4,
      roughness: 0.82,
    })
  );
  const ticket = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.088, 0.0025, 0.044)),
    ticketMat
  );
  ticket.position.set(0.19, tableY + 0.02, -0.985);
  ticket.rotation.y = -0.28;
  tableGroup.add(ticket);

  // =========================================================================
  // 5. INTERACTIVE ANTIQUE BRASS WALL READING LAMP / SCONCE
  // =========================================================================
  const lampGroup = new THREE.Group();
  lampGroup.name = "reading-lamp-sconce";
  // Mounted prominently on the right window pillar right beside the curtains (immediately visible!)
  lampGroup.position.set(0.96, 1.54, -1.33);
  lampGroup.rotation.y = -0.34;
  group.add(lampGroup);

  const lampInteractables: THREE.Object3D[] = [];
  const registerLampPart = <T extends THREE.Object3D>(obj: T): T => {
    obj.userData.interactive = "lamp";
    lampInteractables.push(obj);
    return obj;
  };

  // Ornate oval brass wall backplate
  const backplate = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.058, 0.062, 0.02, 20)),
    brassMat
  );
  backplate.rotation.x = Math.PI / 2;
  backplate.scale.set(0.76, 1, 1.22);
  registerLampPart(backplate);
  lampGroup.add(backplate);

  // Small tactile brass toggle switch nub on lower backplate
  const switchNub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.028, 10)),
    brassMat
  );
  switchNub.position.set(0, -0.045, 0.02);
  switchNub.rotation.x = Math.PI / 2.4;
  registerLampPart(switchNub);
  lampGroup.add(switchNub);

  // Curved brass gooseneck arm
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.015, 0.01),
    new THREE.Vector3(0, 0.048, 0.075),
    new THREE.Vector3(0, 0.032, 0.145),
    new THREE.Vector3(0, -0.012, 0.155),
  ]);
  const armMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(armCurve, 18, 0.0095, 10, false)),
    brassMat
  );
  registerLampPart(armMesh);
  lampGroup.add(armMesh);

  // Brass shade holder collar
  const collar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.026, 16)),
    brassMat
  );
  collar.position.set(0, -0.018, 0.155);
  registerLampPart(collar);
  lampGroup.add(collar);

  // Warm frosted amber glass bell shade
  const shadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7dca2,
      emissive: new THREE.Color(0xffb44d),
      emissiveIntensity: initialLampOn ? 1.55 : 0.06,
      roughness: 0.36,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const shadeMesh = new THREE.Mesh(
    trackGeo(createLampShadeGeometry()),
    shadeMat
  );
  shadeMesh.position.set(0, -0.112, 0.155);
  registerLampPart(shadeMesh);
  lampGroup.add(shadeMesh);

  // Inner warm filament bulb
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5db,
      emissive: new THREE.Color(0xffe09a),
      emissiveIntensity: initialLampOn ? 2.4 : 0.04,
      roughness: 0.2,
    })
  );
  const bulbMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.024, 14, 14)),
    bulbMat
  );
  bulbMesh.position.set(0, -0.068, 0.155);
  registerLampPart(bulbMesh);
  lampGroup.add(bulbMesh);

  // Soft additive warm glow halo sprite around shade
  const haloMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.glowSpriteMap,
      color: 0xffc773,
      transparent: true,
      opacity: initialLampOn ? 0.56 : 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(0.46, 0.46, 1);
  haloSprite.position.set(0, -0.068, 0.155);
  lampGroup.add(haloSprite);

  // Dedicated invisible generous hit target sphere so clicking/tapping the lamp feels effortless
  const lampHitMat = trackMat(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const lampHitSphere = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.175, 14, 14)),
    lampHitMat
  );
  lampHitSphere.name = "reading-lamp-hit";
  lampHitSphere.position.set(0, -0.04, 0.12);
  registerLampPart(lampHitSphere);
  lampGroup.add(lampHitSphere);

  // Primary warm reading PointLight + soft cabin bounce PointLight
  const readingPointLight = new THREE.PointLight(
    0xffb962,
    initialLampOn ? 3.2 : 0.0,
    5.6,
    1.5
  );
  readingPointLight.position.set(0, -0.125, 0.17);
  lampGroup.add(readingPointLight);

  const cabinBounceLight = new THREE.PointLight(
    0xffc784,
    initialLampOn ? 1.35 : 0.12,
    6.8,
    1.5
  );
  cabinBounceLight.position.set(-0.18, 1.92, -0.05);
  group.add(cabinBounceLight);

  // =========================================================================
  // 6. SIDE WALLS (LEFT & RIGHT MAHOGANY PANELING)
  // =========================================================================
  // Left wall (x = -1.18)
  addBox(0.08, 2.42, 2.88, mahoganyMat, -1.2, 1.21, 0.0);
  // Right wall (x = +1.18)
  addBox(0.08, 2.42, 2.88, mahoganyMat, 1.2, 1.21, 0.0);

  // Horizontal mahogany chair-rail & upper picture-rail moldings along both side walls
  for (const sx of [-1.145, 1.145]) {
    addBox(0.03, 0.045, 2.74, darkWoodTrimMat, sx, 1.24, 0.0);
    addBox(0.018, 0.012, 2.74, brassMat, sx * 0.992, 1.255, 0.0);
    addBox(0.03, 0.045, 2.74, darkWoodTrimMat, sx, 1.94, 0.0);
  }

  // =========================================================================
  // 7. RIGHT SIDE: CUSHIONED BURGUNDY SLEEPER BERTH, UPPER BERTH & LUGGAGE RACK
  // =========================================================================
  const rightBerthGroup = new THREE.Group();
  rightBerthGroup.name = "opposite-sleeper-berth";
  group.add(rightBerthGroup);

  // Lower mahogany berth base
  addBox(0.62, 0.36, 1.92, darkWoodTrimMat, 0.85, 0.18, 0.06, rightBerthGroup);
  // Plush burgundy velvet seat mattress
  addBox(0.64, 0.15, 1.92, velvetMat, 0.83, 0.435, 0.06, rightBerthGroup);
  // Rounded front bolster cushion roll along berth edge
  const rightBolster = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 1.92, 16)),
    velvetMat
  );
  rightBolster.rotation.x = Math.PI / 2;
  rightBolster.position.set(0.51, 0.435, 0.06);
  rightBerthGroup.add(rightBolster);

  // Tufted burgundy backrest cushion
  addBox(0.14, 0.62, 1.88, velvetMat, 1.09, 0.84, 0.06, rightBerthGroup);
  // Sculpted window-side wooden armrest with padded velvet cap
  addBox(0.54, 0.24, 0.06, darkWoodTrimMat, 0.86, 0.56, -0.89, rightBerthGroup);
  addBox(0.54, 0.055, 0.095, velvetMat, 0.86, 0.69, -0.89, rightBerthGroup);

  // Cozy plaid wool accent throw pillow leaning in the window-side corner
  const pillow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.32, 0.36)),
    blanketMat
  );
  pillow.position.set(0.91, 0.67, -0.66);
  pillow.rotation.set(0.1, -0.25, 0.24);
  rightBerthGroup.add(pillow);

  // Folded / Stowed Upper Sleeper Berth above the right seat
  const upperBerthGroup = new THREE.Group();
  upperBerthGroup.name = "folded-upper-berth";
  upperBerthGroup.position.set(1.01, 1.66, 0.06);
  upperBerthGroup.rotation.z = 0.22; // Stowed neatly at a slight cozy angle
  group.add(upperBerthGroup);

  // Mahogany underside & burgundy mattress profile + crisp cream linen stripe
  addBox(0.32, 0.045, 1.76, darkWoodTrimMat, 0, -0.05, 0, upperBerthGroup);
  addBox(0.3, 0.085, 1.74, velvetMat, 0.01, 0.012, 0, upperBerthGroup);
  addBox(0.28, 0.022, 1.72, linenMat, 0.02, 0.065, 0, upperBerthGroup);
  // Brass safety grab bar along front lip of upper berth
  const berthRail = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 1.56, 12)),
    brassMat
  );
  berthRail.rotation.x = Math.PI / 2;
  berthRail.position.set(-0.17, -0.02, 0);
  upperBerthGroup.add(berthRail);

  // Diagonal brass retaining straps anchoring folded berth to wall
  for (const sz of [-0.76, 0.76]) {
    const strap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.012, 0.26, 0.022)),
      brassMat
    );
    strap.position.set(0.94, 1.80, 0.06 + sz);
    strap.rotation.z = -0.68;
    group.add(strap);
  }

  // Overhead Brushed-Brass Luggage Rack above the right berth
  const rackGroup = new THREE.Group();
  rackGroup.name = "overhead-luggage-rack";
  rackGroup.position.set(0.88, 2.02, -0.04);
  group.add(rackGroup);

  const rackLen = 1.62;
  // Parallel brass luggage slats
  for (let i = 0; i < 5; i += 1) {
    const slatX = -0.20 + i * 0.105;
    const slat = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, rackLen, 10)),
      brassMat
    );
    slat.rotation.x = Math.PI / 2;
    slat.position.set(slatX, 0, 0);
    rackGroup.add(slat);
  }
  // Slightly raised front lip rail so luggage sits nestled inside
  const frontLip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.011, 0.011, rackLen, 12)),
    brassMat
  );
  frontLip.rotation.x = Math.PI / 2;
  frontLip.position.set(-0.23, 0.036, 0);
  rackGroup.add(frontLip);

  // Wall brackets supporting the luggage rack
  for (const bz of [-0.74, 0, 0.74]) {
    addBox(0.52, 0.018, 0.024, brassMat, 0.03, -0.014, bz, rackGroup);
    const strut = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.016, 0.018)),
      brassMat
    );
    strut.position.set(0.14, -0.08, bz);
    strut.rotation.z = 0.56;
    rackGroup.add(strut);
  }

  // Vintage Stitched Leather Suitcase on the overhead luggage rack
  const suitcaseGroup = new THREE.Group();
  suitcaseGroup.name = "vintage-leather-suitcase";
  suitcaseGroup.position.set(0.01, 0.108, -0.34);
  suitcaseGroup.rotation.y = 0.06;
  rackGroup.add(suitcaseGroup);

  addBox(0.36, 0.19, 0.54, leatherMat, 0, 0, 0, suitcaseGroup);
  // Leather belt straps & brass buckles
  for (const strapZ of [-0.15, 0.15]) {
    addBox(0.37, 0.198, 0.032, leatherStrapMat, 0, 0, strapZ, suitcaseGroup);
    addBox(0.025, 0.042, 0.042, brassMat, -0.185, 0.01, strapZ, suitcaseGroup);
  }
  // Brass center clasp & leather carry handle facing the cabin
  addBox(0.018, 0.036, 0.048, brassMat, -0.184, 0.01, 0, suitcaseGroup);
  const handle = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.046, 0.01, 8, 16, Math.PI)),
    leatherStrapMat
  );
  handle.rotation.y = Math.PI / 2;
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.188, 0.01, 0);
  suitcaseGroup.add(handle);

  // Folded Cozy Wool Blanket stacked neatly next to the suitcase
  const blanketGroup = new THREE.Group();
  blanketGroup.name = "folded-wool-blanket";
  blanketGroup.position.set(0.02, 0.046, 0.34);
  blanketGroup.rotation.y = -0.08;
  rackGroup.add(blanketGroup);

  addBox(0.34, 0.062, 0.42, blanketMat, 0, 0, 0, blanketGroup);
  addBox(0.32, 0.058, 0.40, blanketMat, 0.008, 0.058, -0.01, blanketGroup);
  const foldRoll = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.41, 14)),
    blanketMat
  );
  foldRoll.rotation.x = Math.PI / 2;
  foldRoll.position.set(-0.165, 0.03, 0);
  blanketGroup.add(foldRoll);

  // =========================================================================
  // 8. LEFT SIDE: SEATED BERTH EDGE, FRAMED ROUTE PLAQUE & COAT HOOKS
  // =========================================================================
  const leftBerthGroup = new THREE.Group();
  leftBerthGroup.name = "seated-sleeper-berth";
  group.add(leftBerthGroup);

  addBox(0.62, 0.36, 1.92, darkWoodTrimMat, -0.85, 0.18, 0.06, leftBerthGroup);
  addBox(0.64, 0.15, 1.92, velvetMat, -0.83, 0.435, 0.06, leftBerthGroup);
  const leftBolster = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 1.92, 16)),
    velvetMat
  );
  leftBolster.rotation.x = Math.PI / 2;
  leftBolster.position.set(-0.51, 0.435, 0.06);
  leftBerthGroup.add(leftBolster);

  addBox(0.14, 0.62, 1.88, velvetMat, -1.09, 0.84, 0.06, leftBerthGroup);
  addBox(0.54, 0.24, 0.06, darkWoodTrimMat, -0.86, 0.56, -0.89, leftBerthGroup);
  addBox(0.54, 0.055, 0.095, velvetMat, -0.86, 0.69, -0.89, leftBerthGroup);

  // Framed vintage Eastern Express route map plaque on left mahogany wall
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(-1.148, 1.54, -0.34);
  plaqueGroup.rotation.y = Math.PI / 2;
  group.add(plaqueGroup);

  addBox(0.52, 0.34, 0.024, darkWoodTrimMat, 0, 0, 0, plaqueGroup);
  addBox(0.49, 0.31, 0.026, brassMat, 0, 0, 0.002, plaqueGroup);
  const plaqueArtMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.routePlaqueMap,
      roughness: 0.72,
    })
  );
  const plaqueArt = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.45, 0.27)),
    plaqueArtMat
  );
  plaqueArt.position.z = 0.017;
  plaqueGroup.add(plaqueArt);

  // Antique brass coat hooks on left wall
  for (const hz of [0.34, 0.62]) {
    const hookBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 14)),
      brassMat
    );
    hookBase.rotation.z = Math.PI / 2;
    hookBase.position.set(-1.152, 1.62, hz);
    group.add(hookBase);

    const hookPeg = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.007, 0.009, 0.065, 10)),
      brassMat
    );
    hookPeg.rotation.z = -Math.PI / 2.6;
    hookPeg.position.set(-1.12, 1.635, hz);
    group.add(hookPeg);
  }

  // =========================================================================
  // 9. INTERIOR CORRIDOR WALL & SLIDING MAHOGANY DOOR WITH FROSTED GLASS
  // =========================================================================
  const doorWallGroup = new THREE.Group();
  doorWallGroup.name = "sliding-corridor-door-wall";
  doorWallGroup.position.set(0, 0, 1.38);
  group.add(doorWallGroup);

  // Full mahogany rear corridor wall
  addBox(2.44, 2.42, 0.08, mahoganyMat, 0, 1.21, 0.04, doorWallGroup);

  // Sliding wooden compartment door (left-center so turning left reveals it immediately)
  const doorPanel = new THREE.Group();
  doorPanel.position.set(-0.24, 0, -0.02);
  doorWallGroup.add(doorPanel);

  // Door outer stiles & rails around frosted glass opening
  addBox(0.92, 0.94, 0.048, darkWoodTrimMat, 0, 0.47, 0, doorPanel); // Lower solid wood kick panel
  addBox(0.92, 0.26, 0.048, darkWoodTrimMat, 0, 1.98, 0, doorPanel); // Upper rail
  addBox(0.14, 0.94, 0.048, darkWoodTrimMat, -0.39, 1.40, 0, doorPanel); // Left stile
  addBox(0.14, 0.94, 0.048, darkWoodTrimMat, 0.39, 1.40, 0, doorPanel); // Right stile

  // Frosted Art Deco corridor glass pane inside the sliding door
  const doorGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.64, 0.92)),
    frostedDoorGlassMat
  );
  doorGlass.rotation.y = Math.PI;
  doorGlass.position.set(0, 1.40, -0.015);
  doorPanel.add(doorGlass);

  // Brass glazing beading around frosted glass + vertical sliding door handle
  addBox(0.66, 0.016, 0.02, brassMat, 0, 1.855, -0.02, doorPanel);
  addBox(0.66, 0.016, 0.02, brassMat, 0, 0.945, -0.02, doorPanel);
  addBox(0.016, 0.92, 0.02, brassMat, -0.325, 1.40, -0.02, doorPanel);
  addBox(0.016, 0.92, 0.02, brassMat, 0.325, 1.40, -0.02, doorPanel);

  // Vertical antique brass sliding door pull handle
  const doorHandle = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 12)),
    brassMat
  );
  doorHandle.position.set(0.36, 1.12, -0.055);
  doorPanel.add(doorHandle);
  addBox(0.018, 0.02, 0.045, brassMat, 0.36, 1.23, -0.032, doorPanel);
  addBox(0.018, 0.02, 0.045, brassMat, 0.36, 1.01, -0.032, doorPanel);

  // Overhead brass sliding door rail track
  addBox(1.88, 0.024, 0.026, brassMat, -0.08, 2.13, -0.035, doorWallGroup);

  // Secondary narrow frosted corridor window beside the door (visible when turning right!)
  addBox(0.56, 0.92, 0.04, darkWoodTrimMat, 0.62, 1.40, -0.01, doorWallGroup);
  const sideCorridorGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.46, 0.82)),
    frostedDoorGlassMat
  );
  sideCorridorGlass.rotation.y = Math.PI;
  sideCorridorGlass.position.set(0.62, 1.40, -0.032);
  doorWallGroup.add(sideCorridorGlass);

  // =========================================================================
  // LAMP INTERPOLATION & SUBTLE LIVING DETAILS UPDATE LOOP
  // =========================================================================
  let targetLampFactor = initialLampOn ? 1 : 0;
  let currentLampFactor = targetLampFactor;
  let reducedMotion = initialReducedMotion;

  const applyLampFactor = (f: number) => {
    readingPointLight.intensity = f * 3.2;
    cabinBounceLight.intensity = 0.12 + f * 1.23;
    shadeMat.emissiveIntensity = 0.06 + f * 1.54;
    bulbMat.emissiveIntensity = 0.04 + f * 2.45;
    haloMat.opacity = f * 0.58;
    haloSprite.visible = f > 0.02;
    ceilingDomeMat.emissiveIntensity = 0.04 + f * 0.42;
    glassSheenMat.opacity = 0.025 + f * 0.085;
    teaLiquidMat.emissiveIntensity = 0.25 + f * 0.45;
  };

  applyLampFactor(currentLampFactor);

  return {
    group,
    windowGlassMesh,
    lampInteractables,
    setLampOn: (on: boolean, instant = false) => {
      targetLampFactor = on ? 1 : 0;
      if (instant || reducedMotion) {
        currentLampFactor = targetLampFactor;
        applyLampFactor(currentLampFactor);
      }
    },
    setReducedMotion: (reduced: boolean) => {
      reducedMotion = reduced;
      for (const s of steamSprites) {
        s.sprite.visible = !reduced;
      }
      if (reduced) {
        currentLampFactor = targetLampFactor;
        applyLampFactor(currentLampFactor);
      }
    },
    update: (dtSeconds: number, elapsedSeconds: number) => {
      // Smooth reading lamp warm glow fade
      if (Math.abs(currentLampFactor - targetLampFactor) > 0.001) {
        const lerpAlpha = reducedMotion
          ? 1
          : 1 - Math.exp(-8.5 * Math.min(0.05, dtSeconds));
        currentLampFactor += (targetLampFactor - currentLampFactor) * lerpAlpha;
        if (Math.abs(currentLampFactor - targetLampFactor) <= 0.002) {
          currentLampFactor = targetLampFactor;
        }
        applyLampFactor(currentLampFactor);
      } else if (!reducedMotion && currentLampFactor > 0.5) {
        // Subtle warm nostalgic filament warmth flicker (±1.5%)
        const flicker = 1 + Math.sin(elapsedSeconds * 5.2) * 0.015;
        readingPointLight.intensity = currentLampFactor * 3.2 * flicker;
      }

      // Gentle rising tea steam wisps
      if (!reducedMotion) {
        for (const item of steamSprites) {
          const cycle = (elapsedSeconds * 0.32 + item.phase) % 1;
          item.sprite.position.y = 0.105 + cycle * 0.135;
          item.sprite.position.x = Math.sin(cycle * Math.PI * 2 + item.phase * 6) * 0.012;
          const scale = 0.042 + cycle * 0.055;
          item.sprite.scale.set(scale, scale, 1);
          const mat = item.sprite.material as THREE.SpriteMaterial;
          mat.opacity = Math.sin(cycle * Math.PI) * (0.14 + currentLampFactor * 0.16);
        }
      }
    },
    dispose: () => {
      for (const geo of geometries) {
        geo.dispose();
      }
      for (const mat of materials) {
        mat.dispose();
      }
    },
  };
}
