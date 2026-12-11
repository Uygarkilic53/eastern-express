import * as THREE from "three";
import type { RouteStop, StopId } from "../../data/routeStops";

export interface StopAtmosphereMood {
  /** Exterior key light color spilling inward through the train window */
  exteriorKeyColor: number;
  exteriorKeyIntensity: number;
  /** Ambient hemisphere sky/ground tint for the stop's time of day */
  skyTintColor: number;
  groundTintColor: number;
  hemiIntensity: number;
  /** Soft backdrop color visible while vista texture loads */
  backdropFallbackHex: number;
  /** Snow density multiplier & drift wind speed */
  snowDensity: number;
  snowSpeed: number;
  /** Subtle tint of snowflakes under stop sky */
  snowTint: number;
}

export const STOP_ATMOSPHERE_MOODS: Record<StopId, StopAtmosphereMood> = {
  ankara: {
    exteriorKeyColor: 0xf2ad52,
    exteriorKeyIntensity: 1.05,
    skyTintColor: 0x3a5680,
    groundTintColor: 0x2a1c14,
    hemiIntensity: 0.42,
    backdropFallbackHex: 0x162133,
    snowDensity: 0.48,
    snowSpeed: 1.05,
    snowTint: 0xffe9cc,
  },
  kayseri: {
    exteriorKeyColor: 0x7ea8dc,
    exteriorKeyIntensity: 0.85,
    skyTintColor: 0x203252,
    groundTintColor: 0x16121b,
    hemiIntensity: 0.34,
    backdropFallbackHex: 0x0e1422,
    snowDensity: 0.56,
    snowSpeed: 1.25,
    snowTint: 0xd8e8ff,
  },
  sivas: {
    exteriorKeyColor: 0x76cde2,
    exteriorKeyIntensity: 1.0,
    skyTintColor: 0x26485e,
    groundTintColor: 0x172028,
    hemiIntensity: 0.44,
    backdropFallbackHex: 0x10202b,
    snowDensity: 0.72,
    snowSpeed: 1.35,
    snowTint: 0xd6f3ff,
  },
  erzincan: {
    exteriorKeyColor: 0xffe0ad,
    exteriorKeyIntensity: 1.45,
    skyTintColor: 0x78a8bd,
    groundTintColor: 0x352b20,
    hemiIntensity: 0.62,
    backdropFallbackHex: 0x293f46,
    snowDensity: 0.45,
    snowSpeed: 1.15,
    snowTint: 0xfff8eb,
  },
  erzurum: {
    exteriorKeyColor: 0xf4f9ff,
    exteriorKeyIntensity: 1.75,
    skyTintColor: 0xa2c8ea,
    groundTintColor: 0x4b4642,
    hemiIntensity: 0.76,
    backdropFallbackHex: 0x3c5470,
    snowDensity: 1.0,
    snowSpeed: 1.55,
    snowTint: 0xffffff,
  },
  kars: {
    exteriorKeyColor: 0xe66f74,
    exteriorKeyIntensity: 1.05,
    skyTintColor: 0x452736,
    groundTintColor: 0x211518,
    hemiIntensity: 0.44,
    backdropFallbackHex: 0x1f1319,
    snowDensity: 0.86,
    snowSpeed: 1.3,
    snowTint: 0xffdfe2,
  },
};

const MAX_SNOW_PARTICLES = 420;
const SNOW_BOUNDS = {
  minX: -4.2,
  maxX: 4.2,
  minY: -1.1,
  maxY: 4.3,
  minZ: -5.0,
  maxZ: -1.78,
};

export interface OutsideVistaRig {
  group: THREE.Group;
  exteriorKeyLight: THREE.DirectionalLight;
  exteriorHemiLight: THREE.HemisphereLight;
  setStop: (stop: RouteStop, frostIntensity: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  update: (dtSeconds: number, elapsedSeconds: number) => void;
  dispose: () => void;
}

function getWindowImageCandidates(stop: RouteStop): string[] {
  const candidates: string[] = [
    `/images/windows/${stop.id}.webp`,
    `/images/windows/${stop.id}.jpg`,
  ];
  const maybeWindowImage = (stop as RouteStop & { windowImage?: string })
    .windowImage;
  if (maybeWindowImage && !candidates.includes(maybeWindowImage)) {
    candidates.push(maybeWindowImage);
  }
  if (stop.image && !candidates.includes(stop.image)) {
    candidates.push(stop.image);
  }
  return candidates;
}

function loadTextureWithFallback(
  loader: THREE.TextureLoader,
  urls: string[],
  onSuccess: (texture: THREE.Texture) => void,
  isCancelled: () => boolean
): void {
  const attempt = (index: number) => {
    if (isCancelled() || index >= urls.length) {
      return;
    }
    loader.load(
      urls[index],
      (tex) => {
        if (isCancelled()) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        onSuccess(tex);
      },
      undefined,
      () => {
        attempt(index + 1);
      }
    );
  };
  attempt(0);
}

export function createOutsideVista(
  snowflakeMap: THREE.Texture,
  initialStop: RouteStop,
  initialFrostIntensity: number,
  initialReducedMotion: boolean
): OutsideVistaRig {
  const group = new THREE.Group();
  group.name = "outside-vista-rig";

  // 1. Curved panoramic cylinder centered around the passenger's seated eye (0, 1.48, 0.56)
  // Radius 6.2m, horizontal arc ~74° so the 16:9 watercolor vista frames naturally across the window
  // with genuine 3D parallax as the passenger turns their head.
  const radius = 6.2;
  const thetaLength = THREE.MathUtils.degToRad(74);
  const thetaStart = Math.PI - thetaLength * 0.5;
  const arcWidth = radius * thetaLength;
  const arcHeight = arcWidth / (16 / 9);

  const vistaGeo = new THREE.CylinderGeometry(
    radius,
    radius,
    arcHeight,
    40,
    1,
    true,
    thetaStart,
    thetaLength
  );

  // Flip U horizontally so looking from inside the cylinder displays left-to-right naturally
  const uvAttr = vistaGeo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i += 1) {
    uvAttr.setX(i, 1 - uvAttr.getX(i));
  }
  uvAttr.needsUpdate = true;

  const vistaMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.BackSide,
    toneMapped: false, // Preserve authentic watercolor artwork colors & contrast
    fog: false,
  });

  const vistaMesh = new THREE.Mesh(vistaGeo, vistaMat);
  vistaMesh.name = "outside-panoramic-vista";
  vistaMesh.position.set(0, 1.56, 0.56);
  group.add(vistaMesh);

  // Outer backing dome cylinder slightly behind the vista to guarantee zero void gaps
  const backingGeo = new THREE.CylinderGeometry(
    radius + 0.35,
    radius + 0.35,
    arcHeight * 1.45,
    24,
    1,
    true,
    Math.PI - THREE.MathUtils.degToRad(115) * 0.5,
    THREE.MathUtils.degToRad(115)
  );
  const backingMat = new THREE.MeshBasicMaterial({
    color: STOP_ATMOSPHERE_MOODS[initialStop.id].backdropFallbackHex,
    side: THREE.BackSide,
    toneMapped: false,
  });
  const backingMesh = new THREE.Mesh(backingGeo, backingMat);
  backingMesh.position.set(0, 1.56, 0.56);
  group.add(backingMesh);

  // 2. Stop-tinted exterior lighting spilling inward through the panoramic window
  const initialMood = STOP_ATMOSPHERE_MOODS[initialStop.id];
  const exteriorKeyLight = new THREE.DirectionalLight(
    initialMood.exteriorKeyColor,
    initialMood.exteriorKeyIntensity
  );
  exteriorKeyLight.position.set(-0.6, 2.35, -4.4);
  exteriorKeyLight.target.position.set(0.1, 0.85, 0.45);
  group.add(exteriorKeyLight);
  group.add(exteriorKeyLight.target);

  const exteriorHemiLight = new THREE.HemisphereLight(
    initialMood.skyTintColor,
    initialMood.groundTintColor,
    initialMood.hemiIntensity
  );
  group.add(exteriorHemiLight);

  // 3. Lightweight 3D winter snow particle system drifting outside the glass
  const positions = new Float32Array(MAX_SNOW_PARTICLES * 3);
  const speeds = new Float32Array(MAX_SNOW_PARTICLES);
  const phases = new Float32Array(MAX_SNOW_PARTICLES);

  for (let i = 0; i < MAX_SNOW_PARTICLES; i += 1) {
    positions[i * 3] =
      SNOW_BOUNDS.minX + Math.random() * (SNOW_BOUNDS.maxX - SNOW_BOUNDS.minX);
    positions[i * 3 + 1] =
      SNOW_BOUNDS.minY + Math.random() * (SNOW_BOUNDS.maxY - SNOW_BOUNDS.minY);
    positions[i * 3 + 2] =
      SNOW_BOUNDS.minZ + Math.random() * (SNOW_BOUNDS.maxZ - SNOW_BOUNDS.minZ);
    speeds[i] = 0.55 + Math.random() * 0.95;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const snowMat = new THREE.PointsMaterial({
    map: snowflakeMap,
    color: initialMood.snowTint,
    size: 0.085,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: THREE.NormalBlending,
    sizeAttenuation: true,
    toneMapped: false,
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.name = "outside-snow-particles";
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  const loader = new THREE.TextureLoader();
  let currentVistaTexture: THREE.Texture | null = null;
  let loadGeneration = 0;
  let reducedMotion = initialReducedMotion;
  let activeSnowCount = MAX_SNOW_PARTICLES;
  let snowSpeedMultiplier = initialMood.snowSpeed;

  const updateSnowConfig = (stop: RouteStop, frostIntensity: number) => {
    const mood = STOP_ATMOSPHERE_MOODS[stop.id];
    const altitudeFactor = THREE.MathUtils.clamp(
      (stop.altitudeMeters - 700) / 1200,
      0.2,
      1
    );
    const density = THREE.MathUtils.clamp(
      mood.snowDensity * 0.55 + frostIntensity * 0.3 + altitudeFactor * 0.25,
      0.28,
      1
    );
    activeSnowCount = Math.round(
      120 + density * (MAX_SNOW_PARTICLES - 120)
    );
    snowGeo.setDrawRange(0, reducedMotion ? 0 : activeSnowCount);
    snowSpeedMultiplier = mood.snowSpeed;
    snowMat.color.setHex(mood.snowTint);
    snowMat.opacity = 0.58 + density * 0.28;
    snowPoints.visible = !reducedMotion;
  };

  const applyStop = (stop: RouteStop, frostIntensity: number) => {
    const mood = STOP_ATMOSPHERE_MOODS[stop.id];
    const accentColor = new THREE.Color(stop.palette.accent);
    const blendedKey = new THREE.Color(mood.exteriorKeyColor).lerp(
      accentColor,
      0.22
    );

    exteriorKeyLight.color.copy(blendedKey);
    exteriorKeyLight.intensity = mood.exteriorKeyIntensity;
    exteriorHemiLight.color.setHex(mood.skyTintColor);
    exteriorHemiLight.groundColor.setHex(mood.groundTintColor);
    exteriorHemiLight.intensity = mood.hemiIntensity;
    backingMat.color.setHex(mood.backdropFallbackHex);

    updateSnowConfig(stop, frostIntensity);

    loadGeneration += 1;
    const gen = loadGeneration;
    const candidates = getWindowImageCandidates(stop);

    loadTextureWithFallback(
      loader,
      candidates,
      (tex) => {
        const previous = currentVistaTexture;
        currentVistaTexture = tex;
        vistaMat.map = tex;
        vistaMat.color.setHex(0xffffff);
        vistaMat.needsUpdate = true;
        if (previous) {
          previous.dispose();
        }
      },
      () => gen !== loadGeneration
    );
  };

  applyStop(initialStop, initialFrostIntensity);

  return {
    group,
    exteriorKeyLight,
    exteriorHemiLight,
    setStop: applyStop,
    setReducedMotion: (reduced: boolean) => {
      reducedMotion = reduced;
      snowPoints.visible = !reduced;
      snowGeo.setDrawRange(0, reduced ? 0 : activeSnowCount);
    },
    update: (dtSeconds: number, elapsedSeconds: number) => {
      if (reducedMotion || !snowPoints.visible) {
        return;
      }
      const posAttr = snowGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const dt = Math.min(0.05, dtSeconds);
      const count = activeSnowCount;

      for (let i = 0; i < count; i += 1) {
        const idx = i * 3;
        const speed = speeds[i] * snowSpeedMultiplier;
        const phase = phases[i];

        // Gentle diagonal winter drift evoking a gliding sleeper train
        arr[idx] -= (0.42 + speed * 0.55) * dt;
        arr[idx + 1] -= (0.34 + speed * 0.42) * dt;
        arr[idx] += Math.sin(elapsedSeconds * 1.4 + phase) * 0.14 * dt;

        if (arr[idx + 1] < SNOW_BOUNDS.minY) {
          arr[idx + 1] = SNOW_BOUNDS.maxY;
          arr[idx] =
            SNOW_BOUNDS.minX +
            Math.random() * (SNOW_BOUNDS.maxX - SNOW_BOUNDS.minX);
        }
        if (arr[idx] < SNOW_BOUNDS.minX) {
          arr[idx] = SNOW_BOUNDS.maxX;
        }
      }
      posAttr.needsUpdate = true;
    },
    dispose: () => {
      loadGeneration += 1;
      if (currentVistaTexture) {
        currentVistaTexture.dispose();
        currentVistaTexture = null;
      }
      vistaGeo.dispose();
      vistaMat.dispose();
      backingGeo.dispose();
      backingMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
    },
  };
}
