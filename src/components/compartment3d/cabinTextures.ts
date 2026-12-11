import * as THREE from "three";

export interface CabinTextureSet {
  mahoganyMap: THREE.CanvasTexture;
  mahoganyBump: THREE.CanvasTexture;
  velvetMap: THREE.CanvasTexture;
  velvetBump: THREE.CanvasTexture;
  brassMap: THREE.CanvasTexture;
  curtainMap: THREE.CanvasTexture;
  leatherMap: THREE.CanvasTexture;
  blanketMap: THREE.CanvasTexture;
  frostedGlassMap: THREE.CanvasTexture;
  carpetMap: THREE.CanvasTexture;
  ceilingMap: THREE.CanvasTexture;
  postcardMap: THREE.CanvasTexture;
  routePlaqueMap: THREE.CanvasTexture;
  glowSpriteMap: THREE.CanvasTexture;
  snowflakeMap: THREE.CanvasTexture;
  steamSpriteMap: THREE.CanvasTexture;
  envEquirectMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context unavailable for procedural cabin texture");
  }
  return { canvas, ctx };
}

function toTexture(
  canvas: HTMLCanvasElement,
  options: {
    colorSpace?: THREE.ColorSpace;
    repeatX?: number;
    repeatY?: number;
    wrapS?: THREE.Wrapping;
    wrapT?: THREE.Wrapping;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.colorSpace ?? THREE.SRGBColorSpace;
  tex.wrapS = options.wrapS ?? THREE.RepeatWrapping;
  tex.wrapT = options.wrapT ?? THREE.RepeatWrapping;
  if (options.repeatX !== undefined || options.repeatY !== undefined) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Subtle painterly watercolor paper tooth overlay so materials harmonize with the travel illustrations. */
function applyPainterlyTooth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  alpha = 0.045
): void {
  const rand = createSeededRandom(seed);
  ctx.save();
  for (let i = 0; i < 900; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const rw = 2 + rand() * 14;
    const rh = 1 + rand() * 5;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright
      ? `rgba(255, 240, 220, ${(alpha * (0.4 + rand() * 0.6)).toFixed(3)})`
      : `rgba(18, 10, 6, ${(alpha * (0.5 + rand() * 0.6)).toFixed(3)})`;
    ctx.fillRect(x, y, rw, rh);
  }
  ctx.restore();
}

function createMahoganyTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = createCanvas(w, h);
  const { canvas: bumpCanvas, ctx: bumpCtx } = createCanvas(w, h);
  const rand = createSeededRandom(1937);

  // Rich warm nostalgic mahogany base
  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0, "#5A301D");
  baseGrad.addColorStop(0.28, "#6E3B24");
  baseGrad.addColorStop(0.55, "#542B1A");
  baseGrad.addColorStop(0.82, "#723E26");
  baseGrad.addColorStop(1, "#5A301D");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bumpCtx.fillStyle = "#808080";
  bumpCtx.fillRect(0, 0, w, h);

  // Vertical wood plank divisions with subtle dark ink seams
  const plankCount = 4;
  const plankW = w / plankCount;
  for (let p = 0; p < plankCount; p += 1) {
    const x0 = p * plankW;
    const tint = (rand() - 0.5) * 18;
    ctx.fillStyle =
      tint > 0
        ? `rgba(210, 128, 72, ${(tint * 0.004).toFixed(3)})`
        : `rgba(14, 6, 3, ${(-tint * 0.005).toFixed(3)})`;
    ctx.fillRect(x0, 0, plankW, h);

    // Painterly flowing grain fibers
    for (let i = 0; i < 62; i += 1) {
      const gx = x0 + 4 + rand() * (plankW - 8);
      const sway = (rand() - 0.5) * 16;
      const isDark = rand() > 0.35;
      ctx.strokeStyle = isDark
        ? `rgba(26, 11, 6, ${(0.12 + rand() * 0.24).toFixed(3)})`
        : `rgba(154, 90, 48, ${(0.08 + rand() * 0.16).toFixed(3)})`;
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + sway,
        h * 0.33,
        gx - sway * 0.8,
        h * 0.66,
        gx + sway * 0.3,
        h
      );
      ctx.stroke();

      bumpCtx.strokeStyle = isDark
        ? `rgba(40, 40, 40, ${(0.18 + rand() * 0.2).toFixed(3)})`
        : `rgba(215, 215, 215, ${(0.12 + rand() * 0.16).toFixed(3)})`;
      bumpCtx.lineWidth = 1.2;
      bumpCtx.beginPath();
      bumpCtx.moveTo(gx, 0);
      bumpCtx.bezierCurveTo(
        gx + sway,
        h * 0.33,
        gx - sway * 0.8,
        h * 0.66,
        gx + sway * 0.3,
        h
      );
      bumpCtx.stroke();
    }

    // Subtle knot / cathedral grain arc
    if (rand() > 0.35) {
      const kx = x0 + plankW * (0.28 + rand() * 0.44);
      const ky = h * (0.2 + rand() * 0.6);
      for (let r = 1; r <= 4; r += 1) {
        ctx.strokeStyle = `rgba(30, 12, 6, ${(0.18 - r * 0.03).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 5.5, r * 18, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Plank seam (illustrated dark ink crease + warm bevel)
    ctx.fillStyle = "rgba(18, 8, 4, 0.58)";
    ctx.fillRect(x0, 0, 2, h);
    ctx.fillStyle = "rgba(182, 118, 72, 0.14)";
    ctx.fillRect(x0 + 2, 0, 1.5, h);

    bumpCtx.fillStyle = "#222222";
    bumpCtx.fillRect(x0, 0, 2, h);
  }

  applyPainterlyTooth(ctx, w, h, 401, 0.04);

  return {
    map: toTexture(canvas, { repeatX: 2, repeatY: 1 }),
    bump: toTexture(bumpCanvas, {
      colorSpace: THREE.NoColorSpace,
      repeatX: 2,
      repeatY: 1,
    }),
  };
}

function createVelvetTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = createCanvas(w, h);
  const { canvas: bumpCanvas, ctx: bumpCtx } = createCanvas(w, h);
  const rand = createSeededRandom(2049);

  // Classic TCDD warm burgundy-claret plush upholstery with subtle vintage rail plaid
  ctx.fillStyle = "#722633";
  ctx.fillRect(0, 0, w, h);

  bumpCtx.fillStyle = "#888888";
  bumpCtx.fillRect(0, 0, w, h);

  // Subtle woven diamond/plaid bands reminiscent of classic Turkish sleeper fabrics
  const step = 64;
  for (let y = 0; y < h; y += step) {
    ctx.fillStyle = "rgba(38, 10, 16, 0.24)";
    ctx.fillRect(0, y, w, 10);
    ctx.fillStyle = "rgba(186, 134, 78, 0.14)";
    ctx.fillRect(0, y + 12, w, 2);
  }
  for (let x = 0; x < w; x += step) {
    ctx.fillStyle = "rgba(38, 10, 16, 0.22)";
    ctx.fillRect(x, 0, 10, h);
    ctx.fillStyle = "rgba(186, 134, 78, 0.12)";
    ctx.fillRect(x + 12, 0, 2, h);
  }

  // Soft velvet pile nap & woven thread texture
  for (let i = 0; i < 3600; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const light = rand() > 0.45;
    ctx.fillStyle = light
      ? `rgba(148, 56, 70, ${(0.06 + rand() * 0.09).toFixed(3)})`
      : `rgba(34, 9, 14, ${(0.07 + rand() * 0.1).toFixed(3)})`;
    ctx.fillRect(x, y, 2 + rand() * 3, 1 + rand() * 2);

    bumpCtx.fillStyle = light
      ? `rgba(190, 190, 190, ${(0.12 + rand() * 0.14).toFixed(3)})`
      : `rgba(70, 70, 70, ${(0.12 + rand() * 0.14).toFixed(3)})`;
    bumpCtx.fillRect(x, y, 2, 2);
  }

  // Tufted button shading dimples on a gentle grid
  for (let ty = 64; ty < h; ty += 128) {
    for (let tx = 64; tx < w; tx += 128) {
      const grad = ctx.createRadialGradient(tx, ty, 2, tx, ty, 30);
      grad.addColorStop(0, "rgba(22, 6, 10, 0.55)");
      grad.addColorStop(0.45, "rgba(38, 12, 18, 0.22)");
      grad.addColorStop(1, "rgba(91, 30, 40, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(tx, ty, 30, 0, Math.PI * 2);
      ctx.fill();

      const bGrad = bumpCtx.createRadialGradient(tx, ty, 2, tx, ty, 28);
      bGrad.addColorStop(0, "rgba(25, 25, 25, 0.8)");
      bGrad.addColorStop(1, "rgba(136, 136, 136, 0)");
      bumpCtx.fillStyle = bGrad;
      bumpCtx.beginPath();
      bumpCtx.arc(tx, ty, 28, 0, Math.PI * 2);
      bumpCtx.fill();
    }
  }

  return {
    map: toTexture(canvas, { repeatX: 2, repeatY: 1.5 }),
    bump: toTexture(bumpCanvas, {
      colorSpace: THREE.NoColorSpace,
      repeatX: 2,
      repeatY: 1.5,
    }),
  };
}

function createBrassTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const { canvas, ctx } = createCanvas(w, h);
  const rand = createSeededRandom(3101);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#B88A44");
  grad.addColorStop(0.35, "#D9AF64");
  grad.addColorStop(0.65, "#9C7133");
  grad.addColorStop(1, "#C89B50");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal brushed antique patina
  for (let i = 0; i < 420; i += 1) {
    const y = rand() * h;
    const bright = rand() > 0.45;
    ctx.strokeStyle = bright
      ? `rgba(255, 232, 178, ${(0.07 + rand() * 0.1).toFixed(3)})`
      : `rgba(68, 44, 16, ${(0.08 + rand() * 0.12).toFixed(3)})`;
    ctx.lineWidth = 0.7 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (rand() - 0.5) * 3);
    ctx.stroke();
  }

  return toTexture(canvas);
}

function createCurtainTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const { canvas, ctx } = createCanvas(w, h);
  const rand = createSeededRandom(4409);

  // Warm antique crimson-ochre lined train curtain with woven damask sheen
  const base = ctx.createLinearGradient(0, 0, w, 0);
  base.addColorStop(0, "#5C2224");
  base.addColorStop(0.25, "#7A3031");
  base.addColorStop(0.5, "#602426");
  base.addColorStop(0.75, "#823534");
  base.addColorStop(1, "#5C2224");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven vertical Jacquard stripes & golden trim border along inner edge
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle =
      x % 32 === 0 ? "rgba(218, 168, 92, 0.11)" : "rgba(32, 10, 12, 0.16)";
    ctx.fillRect(x, 0, 4, h);
  }

  // Ornate woven gold edge trim
  ctx.fillStyle = "rgba(216, 164, 88, 0.52)";
  ctx.fillRect(w - 16, 0, 5, h);
  ctx.fillStyle = "rgba(216, 164, 88, 0.28)";
  ctx.fillRect(w - 24, 0, 2, h);

  // Soft fabric weft noise
  for (let i = 0; i < 1800; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle =
      rand() > 0.5
        ? "rgba(255, 224, 188, 0.045)"
        : "rgba(24, 8, 10, 0.065)";
    ctx.fillRect(x, y, 3, 1.5);
  }

  return toTexture(canvas);
}

function createLeatherTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = createCanvas(w, h);
  const rand = createSeededRandom(5512);

  // Warm vintage cognac/saddle leather
  const grad = ctx.createRadialGradient(w * 0.45, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.72);
  grad.addColorStop(0, "#8B532B");
  grad.addColorStop(0.65, "#6F3E1E");
  grad.addColorStop(1, "#4E2912");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Pebble grain & warm scuff marks
  for (let i = 0; i < 2400; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(182, 122, 72, ${(0.04 + rand() * 0.06).toFixed(3)})`
        : `rgba(38, 18, 8, ${(0.05 + rand() * 0.08).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-stitched border seams
  ctx.strokeStyle = "#DEC297";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.setLineDash([]);

  // Vintage miniature luggage travel stickers (abstract nostalgic shapes, no illegible text)
  ctx.save();
  ctx.translate(145, 165);
  ctx.rotate(-0.18);
  ctx.fillStyle = "#D49B4B";
  ctx.fillRect(-38, -24, 76, 48);
  ctx.strokeStyle = "#3E2110";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-35, -21, 70, 42);
  ctx.fillStyle = "#5B2326";
  ctx.beginPath();
  ctx.moveTo(-26, 14);
  ctx.lineTo(-4, -12);
  ctx.lineTo(14, 6);
  ctx.lineTo(24, -6);
  ctx.lineTo(30, 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(350, 310);
  ctx.rotate(0.14);
  ctx.fillStyle = "#365B6D";
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#E8D5B0";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#E09F3E";
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return toTexture(canvas, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function createBlanketTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const { canvas, ctx } = createCanvas(w, h);
  const rand = createSeededRandom(6621);

  // Cozy cream & terracotta Anatolian wool plaid
  ctx.fillStyle = "#C8B393";
  ctx.fillRect(0, 0, w, h);

  const bands = [
    { pos: 16, size: 22, color: "rgba(136, 48, 38, 0.55)" },
    { pos: 46, size: 8, color: "rgba(42, 62, 74, 0.5)" },
    { pos: 118, size: 28, color: "rgba(148, 56, 42, 0.52)" },
    { pos: 158, size: 10, color: "rgba(184, 124, 52, 0.45)" },
    { pos: 212, size: 18, color: "rgba(42, 62, 74, 0.48)" },
  ];

  for (const b of bands) {
    ctx.fillStyle = b.color;
    ctx.fillRect(0, b.pos, w, b.size);
    ctx.fillRect(b.pos, 0, b.size, h);
  }

  // Fuzzy woven wool fibers
  for (let i = 0; i < 2000; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle =
      rand() > 0.5 ? "rgba(255, 245, 228, 0.14)" : "rgba(48, 28, 18, 0.12)";
    ctx.fillRect(x, y, 2 + rand() * 3, 1.2);
  }

  return toTexture(canvas, { repeatX: 2, repeatY: 2 });
}

function createFrostedGlassTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const { canvas, ctx } = createCanvas(w, h);
  const rand = createSeededRandom(7731);

  // Warm milky corridor frosted glass with Art Deco rail etching
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#E8D5B4");
  grad.addColorStop(0.45, "#F6E8CC");
  grad.addColorStop(1, "#CDB48E");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft diffused warm corridor lamp silhouette behind the glass
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.34, 10, w * 0.5, h * 0.34, 150);
  glow.addColorStop(0, "rgba(255, 232, 182, 0.72)");
  glow.addColorStop(0.6, "rgba(232, 184, 114, 0.22)");
  glow.addColorStop(1, "rgba(110, 82, 54, 0.12)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Sandblasted frosted sparkle grain
  for (let i = 0; i < 2600; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle =
      rand() > 0.5
        ? `rgba(255, 250, 238, ${(0.05 + rand() * 0.09).toFixed(3)})`
        : `rgba(115, 92, 66, ${(0.04 + rand() * 0.08).toFixed(3)})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle etched Art Deco border frame
  ctx.strokeStyle = "rgba(130, 96, 60, 0.42)";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  // Classic winged rail emblem diamond in upper third
  ctx.save();
  ctx.translate(w * 0.5, h * 0.32);
  ctx.strokeStyle = "rgba(138, 100, 62, 0.38)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(24, 0);
  ctx.lineTo(0, 28);
  ctx.lineTo(-24, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  return toTexture(canvas, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function createCarpetTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const { canvas, ctx } = createCanvas(w, h);
  const rand = createSeededRandom(8842);

  // Deep muted Anatolian burgundy-indigo sleeper runner rug
  ctx.fillStyle = "#2A181B";
  ctx.fillRect(0, 0, w, h);

  // Ornamental inner frame border
  ctx.strokeStyle = "#8C5E36";
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.strokeStyle = "#5C232A";
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  // Subtle geometric medallions
  for (let y = 64; y < h; y += 64) {
    for (let x = 64; x < w; x += 64) {
      ctx.fillStyle = "rgba(156, 108, 56, 0.22)";
      ctx.beginPath();
      ctx.moveTo(x, y - 16);
      ctx.lineTo(x + 16, y);
      ctx.lineTo(x, y + 16);
      ctx.lineTo(x - 16, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  for (let i = 0; i < 1600; i += 1) {
    ctx.fillStyle =
      rand() > 0.5 ? "rgba(255, 224, 182, 0.04)" : "rgba(0, 0, 0, 0.09)";
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  return toTexture(canvas, { repeatX: 2, repeatY: 2 });
}

function createCeilingTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const { canvas, ctx } = createCanvas(w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#D4C2A6");
  grad.addColorStop(0.5, "#DFD0B7");
  grad.addColorStop(1, "#C9B496");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  applyPainterlyTooth(ctx, w, h, 9912, 0.035);
  return toTexture(canvas, { repeatX: 2, repeatY: 2 });
}

function createPostcardTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const { canvas, ctx } = createCanvas(w, h);

  // Warm aged cream postcard stock
  ctx.fillStyle = "#EFE2C8";
  ctx.fillRect(0, 0, w, h);

  // Vintage sky & snow mountain vignette illustration
  const sky = ctx.createLinearGradient(12, 12, 12, 112);
  sky.addColorStop(0, "#2A4763");
  sky.addColorStop(1, "#D6945A");
  ctx.fillStyle = sky;
  ctx.fillRect(14, 14, w - 28, 96);

  // Snowy peaks
  ctx.fillStyle = "#E8EEF5";
  ctx.beginPath();
  ctx.moveTo(14, 110);
  ctx.lineTo(74, 46);
  ctx.lineTo(132, 92);
  ctx.lineTo(186, 36);
  ctx.lineTo(w - 14, 110);
  ctx.closePath();
  ctx.fill();

  // Blue mountain shadow slopes
  ctx.fillStyle = "rgba(42, 72, 102, 0.42)";
  ctx.beginPath();
  ctx.moveTo(74, 46);
  ctx.lineTo(104, 110);
  ctx.lineTo(132, 92);
  ctx.closePath();
  ctx.fill();

  // Vintage postage stamp & ink cancellation lines
  ctx.fillStyle = "#B84A42";
  ctx.fillRect(w - 52, 118, 34, 28);
  ctx.strokeStyle = "#EFE2C8";
  ctx.lineWidth = 2;
  ctx.strokeRect(w - 49, 121, 28, 22);

  ctx.strokeStyle = "rgba(56, 36, 22, 0.55)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(22, 126 + i * 9);
    ctx.lineTo(148 - i * 18, 126 + i * 9);
    ctx.stroke();
  }

  return toTexture(canvas, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function createRoutePlaqueTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const { canvas, ctx } = createCanvas(w, h);

  // Aged parchment framed railway map plaque
  ctx.fillStyle = "#DFCCA9";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#4A2E1B";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  // Subtle Anatolian silhouette & curving crimson rail path with 6 brass dots
  ctx.fillStyle = "rgba(128, 96, 62, 0.22)";
  ctx.beginPath();
  ctx.moveTo(30, 88);
  ctx.quadraticCurveTo(90, 48, 178, 52);
  ctx.lineTo(224, 72);
  ctx.lineTo(212, 118);
  ctx.quadraticCurveTo(126, 126, 42, 112);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#8C2C2A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(48, 84);
  ctx.bezierCurveTo(96, 108, 148, 72, 212, 66);
  ctx.stroke();

  const pts = [
    [48, 84],
    [88, 96],
    [122, 86],
    [156, 78],
    [184, 72],
    [212, 66],
  ];
  for (const [px, py] of pts) {
    ctx.fillStyle = "#3E1E12";
    ctx.beginPath();
    ctx.arc(px, py, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#E4AE58";
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTexture(canvas, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function createRadialSpriteTexture(
  stops: Array<[number, string]>,
  size = 128
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(size, size);
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function createCabinEnvEquirectTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const { canvas, ctx } = createCanvas(w, h);

  // Soft warm amber cabin ceiling/lamp reflections blended with cool blue winter window band
  const vert = ctx.createLinearGradient(0, 0, 0, h);
  vert.addColorStop(0, "#9E784E");
  vert.addColorStop(0.35, "#D9A86A");
  vert.addColorStop(0.55, "#788EA8");
  vert.addColorStop(0.8, "#4A2C1D");
  vert.addColorStop(1, "#2A1810");
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, w, h);

  // Warm reading-lamp specular highlight spot
  const lampSpot = ctx.createRadialGradient(w * 0.72, h * 0.42, 2, w * 0.72, h * 0.42, 24);
  lampSpot.addColorStop(0, "rgba(255, 236, 192, 0.95)");
  lampSpot.addColorStop(0.5, "rgba(245, 192, 112, 0.45)");
  lampSpot.addColorStop(1, "rgba(245, 192, 112, 0)");
  ctx.fillStyle = lampSpot;
  ctx.fillRect(0, 0, w, h);

  // Cool winter window reflection patch
  const winSpot = ctx.createRadialGradient(w * 0.5, h * 0.48, 4, w * 0.5, h * 0.48, 28);
  winSpot.addColorStop(0, "rgba(210, 232, 252, 0.65)");
  winSpot.addColorStop(1, "rgba(180, 210, 240, 0)");
  ctx.fillStyle = winSpot;
  ctx.fillRect(0, 0, w, h);

  const tex = toTexture(canvas, {
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

export function createCabinTextures(): CabinTextureSet {
  const mahogany = createMahoganyTextures();
  const velvet = createVelvetTextures();
  const brassMap = createBrassTexture();
  const curtainMap = createCurtainTexture();
  const leatherMap = createLeatherTexture();
  const blanketMap = createBlanketTexture();
  const frostedGlassMap = createFrostedGlassTexture();
  const carpetMap = createCarpetTexture();
  const ceilingMap = createCeilingTexture();
  const postcardMap = createPostcardTexture();
  const routePlaqueMap = createRoutePlaqueTexture();
  const envEquirectMap = createCabinEnvEquirectTexture();

  const glowSpriteMap = createRadialSpriteTexture([
    [0, "rgba(255, 224, 162, 0.95)"],
    [0.28, "rgba(255, 190, 102, 0.55)"],
    [0.65, "rgba(232, 146, 58, 0.14)"],
    [1, "rgba(220, 120, 40, 0)"],
  ]);

  const snowflakeMap = createRadialSpriteTexture(
    [
      [0, "rgba(255, 255, 255, 0.95)"],
      [0.45, "rgba(235, 246, 255, 0.65)"],
      [1, "rgba(220, 238, 255, 0)"],
    ],
    64
  );

  const steamSpriteMap = createRadialSpriteTexture(
    [
      [0, "rgba(255, 246, 232, 0.36)"],
      [0.5, "rgba(244, 234, 220, 0.14)"],
      [1, "rgba(240, 230, 215, 0)"],
    ],
    64
  );

  const allTextures: THREE.Texture[] = [
    mahogany.map,
    mahogany.bump,
    velvet.map,
    velvet.bump,
    brassMap,
    curtainMap,
    leatherMap,
    blanketMap,
    frostedGlassMap,
    carpetMap,
    ceilingMap,
    postcardMap,
    routePlaqueMap,
    glowSpriteMap,
    snowflakeMap,
    steamSpriteMap,
    envEquirectMap,
  ];

  return {
    mahoganyMap: mahogany.map,
    mahoganyBump: mahogany.bump,
    velvetMap: velvet.map,
    velvetBump: velvet.bump,
    brassMap,
    curtainMap,
    leatherMap,
    blanketMap,
    frostedGlassMap,
    carpetMap,
    ceilingMap,
    postcardMap,
    routePlaqueMap,
    glowSpriteMap,
    snowflakeMap,
    steamSpriteMap,
    envEquirectMap,
    dispose: () => {
      for (const tex of allTextures) {
        tex.dispose();
      }
    },
  };
}
