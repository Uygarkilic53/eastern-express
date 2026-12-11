import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { StopId } from "../data/routeStops";
import {
  STOP_SCENE_EFFECTS,
  type BirdFlock,
  type LightEmitter,
  type MistBand,
  type PlatformWalkerLane,
  type ShimmerZone,
  type SmokeEmitter,
  type SpindriftZone,
  type StopSceneEffectConfig,
  type TrainWindowRow,
  type WindowActivity,
} from "../data/stopSceneEffects";

interface StopSceneOverlayProps {
  stopId: StopId;
  isActive?: boolean;
  variant?: "card" | "hero";
}

interface SmokeParticle {
  emitterIdx: number;
  x: number; // % of width
  y: number; // % of height
  vx: number; // %/sec
  vy: number; // %/sec
  age: number; // seconds
  lifetime: number; // seconds
  sizeJitter: number;
  alphaJitter: number;
  wobblePhase: number;
  wobbleAmp: number;
  wobbleFreq: number;
  aspect: number;
}

interface ShimmerStreak {
  zoneIdx: number;
  u: number; // 0..1 along zone width
  v: number; // 0..1 along zone height
  lengthPct: number;
  thicknessPx: number;
  phase: number;
  phaseSpeed: number;
  speedMul: number;
  alphaMul: number;
}

interface MistWisp {
  bandIdx: number;
  x: number; // % of width
  yOffset: number; // -0.3..0.3 of band height
  widthPct: number;
  heightMul: number;
  phase: number;
  phaseSpeed: number;
  alphaMul: number;
}

interface SpindriftRibbon {
  zoneIdx: number;
  u: number; // 0..1 along zone width
  v: number; // 0..1 along zone height
  lengthPct: number;
  thicknessPct: number;
  phase: number;
  phaseSpeed: number;
  speedMul: number;
  alphaMul: number;
  waveAmp: number;
}

interface BirdAgent {
  flockIdx: number;
  u: number; // 0..1 across spanX
  offsetY: number; // % height offset from flock.y
  sizeMul: number;
  flapPhase: number;
  flapSpeed: number;
  glidePhase: number;
  glideAmp: number;
  alphaMul: number;
}

interface WindowPaneAgent {
  activity: WindowActivity | null;
  phase: number;
  speedMul: number;
  dir: 1 | -1;
  offsetX: number;
}

interface WindowRowState {
  rowIdx: number;
  rad: number;
  shearTan: number;
  silhouetteColor: string;
  opacity: number;
  panes: WindowPaneAgent[];
  hasWalker: boolean;
  walkerU: number; // -0.15..1.15 along row width
  walkerDir: 1 | -1;
  walkerSpeed: number;
  walkerBobPhase: number;
  walkerPause: number;
}

interface BreathPuff {
  active: boolean;
  x: number; // px
  y: number; // px
  vx: number; // px/sec
  vy: number; // px/sec
  age: number;
  lifetime: number;
  baseRadius: number;
  maxAlpha: number;
}

interface PlatformWalkerAgent {
  laneIdx: number;
  t: number; // 0..1 along lane
  dir: 1 | -1;
  stridePhase: number;
  strideMul: number;
  coatColor: string;
  scarfColor: string;
  hatColor: string;
  hasSuitcase: boolean;
  breathTimer: number;
  breathInterval: number;
  puffs: BreathPuff[];
}

const SPRITE_SIZE = 128;
const STREAK_W = 128;
const STREAK_H = 20;
const RIBBON_W = 160;
const RIBBON_H = 28;
const BREATH_SIZE = 48;
const WINDOW_MASK_W = 800;
const WINDOW_MASK_H = 450;

/** Module-level cache of per-stop eroded warm-window pixel masks (built once per stop). */
const windowMaskCache = new Map<StopId, HTMLCanvasElement>();

function isWarmWindowGlass(r: number, g: number, b: number): boolean {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return r >= 145 && g >= 95 && r - b >= 24 && lum >= 112;
}

/**
 * Samples the stop illustration once at 16:9 (800x450) and constructs a pixel-accurate
 * warm-glass alpha mask restricted strictly to each TrainWindowRow's sheared bounds.
 * Applies a strict 1-pixel inward 4-neighbor morphological erosion plus soft inner-corner
 * alpha so silhouettes never touch or bleed onto steel pillars, mullions, bezels, or doors.
 */
function buildWindowGlassMask(
  img: HTMLImageElement,
  rows: readonly TrainWindowRow[]
): HTMLCanvasElement | null {
  if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) {
    return null;
  }

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = WINDOW_MASK_W;
  sampleCanvas.height = WINDOW_MASK_H;
  const sampleCtx = sampleCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!sampleCtx) {
    return null;
  }

  try {
    sampleCtx.drawImage(img, 0, 0, WINDOW_MASK_W, WINDOW_MASK_H);
  } catch {
    return null;
  }

  let srcData: Uint8ClampedArray;
  try {
    srcData = sampleCtx.getImageData(
      0,
      0,
      WINDOW_MASK_W,
      WINDOW_MASK_H
    ).data;
  } catch {
    return null;
  }

  const rawMask = new Uint8Array(WINDOW_MASK_W * WINDOW_MASK_H);
  let dirtyMinX = WINDOW_MASK_W - 1;
  let dirtyMaxX = 0;
  let dirtyMinY = WINDOW_MASK_H - 1;
  let dirtyMaxY = 0;

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    const cx = (row.x / 100) * WINDOW_MASK_W;
    const cy = (row.y / 100) * WINDOW_MASK_H;
    const halfW = ((row.width / 100) * WINDOW_MASK_W) * 0.5;
    const halfH = ((row.height / 100) * WINDOW_MASK_H) * 0.5;
    const slope = Math.tan((row.angleDeg * Math.PI) / 180);

    const minX = Math.max(0, Math.floor(cx - halfW));
    const maxX = Math.min(WINDOW_MASK_W - 1, Math.ceil(cx + halfW));

    for (let px = minX; px <= maxX; px++) {
      const dx = px - cx;
      if (Math.abs(dx) > halfW) continue;
      const shearedCenterY = cy + dx * slope;
      const minY = Math.max(0, Math.floor(shearedCenterY - halfH));
      const maxY = Math.min(
        WINDOW_MASK_H - 1,
        Math.ceil(shearedCenterY + halfH)
      );

      for (let py = minY; py <= maxY; py++) {
        const dy = py - shearedCenterY;
        if (Math.abs(dy) > halfH) continue;
        const idx = py * WINDOW_MASK_W + px;
        const p = idx * 4;
        if (isWarmWindowGlass(srcData[p], srcData[p + 1], srcData[p + 2])) {
          rawMask[idx] = 1;
          if (px < dirtyMinX) dirtyMinX = px;
          if (px > dirtyMaxX) dirtyMaxX = px;
          if (py < dirtyMinY) dirtyMinY = py;
          if (py > dirtyMaxY) dirtyMaxY = py;
        }
      }
    }
  }

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = WINDOW_MASK_W;
  maskCanvas.height = WINDOW_MASK_H;
  const maskCtx = maskCanvas.getContext("2d");
  if (!maskCtx) {
    return null;
  }

  if (dirtyMaxX > dirtyMinX && dirtyMaxY > dirtyMinY) {
    const maskImage = maskCtx.createImageData(WINDOW_MASK_W, WINDOW_MASK_H);
    const dst = maskImage.data;

    const xStart = Math.max(1, dirtyMinX);
    const xEnd = Math.min(WINDOW_MASK_W - 2, dirtyMaxX);
    const yStart = Math.max(1, dirtyMinY);
    const yEnd = Math.min(WINDOW_MASK_H - 2, dirtyMaxY);

    for (let y = yStart; y <= yEnd; y++) {
      const rowOffset = y * WINDOW_MASK_W;
      for (let x = xStart; x <= xEnd; x++) {
        const idx = rowOffset + x;
        if (
          rawMask[idx] === 1 &&
          rawMask[idx - 1] === 1 &&
          rawMask[idx + 1] === 1 &&
          rawMask[idx - WINDOW_MASK_W] === 1 &&
          rawMask[idx + WINDOW_MASK_W] === 1
        ) {
          const allDiag =
            rawMask[idx - WINDOW_MASK_W - 1] === 1 &&
            rawMask[idx - WINDOW_MASK_W + 1] === 1 &&
            rawMask[idx + WINDOW_MASK_W - 1] === 1 &&
            rawMask[idx + WINDOW_MASK_W + 1] === 1;
          const p = idx * 4;
          dst[p] = 255;
          dst[p + 1] = 255;
          dst[p + 2] = 255;
          dst[p + 3] = allDiag ? 255 : 185;
        }
      }
    }

    maskCtx.putImageData(maskImage, 0, 0);
  }

  return maskCanvas;
}

const SCARF_PALETTE = ["#7C493E", "#8B7458", "#586674", "#6B4E56"] as const;
const HAT_PALETTE = ["#20222A", "#352C2C", "#293038", "#3B322C"] as const;

function hexToRgb(hex: string): string {
  const cleaned = hex.replace("#", "").trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `${r}, ${g}, ${b}`;
    }
  } else if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `${r}, ${g}, ${b}`;
    }
  }
  return "255, 208, 136";
}

function clampCalmDuration(seconds: number): number {
  return Math.max(5.5, Math.min(7.5, seconds));
}

function smoothstep01(x: number): number {
  const c = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return c * c * (3 - 2 * c);
}

/** Deterministic PRNG (mulberry32) so initial placements are balanced and reproducible */
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStopId(stopId: string): number {
  let h = 2166136261;
  for (let i = 0; i < stopId.length; i++) {
    h ^= stopId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildLightGradient(light: LightEmitter): string {
  const rgb = hexToRgb(light.color);

  switch (light.kind) {
    case "headlight":
      return `radial-gradient(circle, rgba(255, 250, 228, 0.84) 0%, rgba(${rgb}, 0.5) 28%, rgba(${rgb}, 0.18) 60%, rgba(${rgb}, 0) 100%)`;
    case "signal":
      return `radial-gradient(circle, rgba(255, 214, 204, 0.78) 0%, rgba(${rgb}, 0.54) 28%, rgba(${rgb}, 0.18) 62%, rgba(${rgb}, 0) 100%)`;
    case "window-glow":
      return `radial-gradient(circle, rgba(255, 236, 188, 0.54) 0%, rgba(${rgb}, 0.34) 36%, rgba(${rgb}, 0.1) 68%, rgba(${rgb}, 0) 100%)`;
    case "lantern":
    default:
      return `radial-gradient(circle, rgba(255, 244, 214, 0.76) 0%, rgba(${rgb}, 0.46) 30%, rgba(${rgb}, 0.14) 64%, rgba(${rgb}, 0) 100%)`;
  }
}

function buildHeadlightConePath(
  ox: number,
  oy: number,
  angleDeg: number,
  lengthSvg: number,
  spreadDeg: number,
  srcHalfWidth: number
): string {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const px = -dy;
  const py = dx;

  const ex = ox + dx * lengthSvg;
  const ey = oy + dy * lengthSvg;
  const farHalf = Math.tan((spreadDeg * Math.PI) / 180) * lengthSvg;

  const p1x = ox + px * srcHalfWidth;
  const p1y = oy + py * srcHalfWidth;
  const p2x = ex + px * farHalf;
  const p2y = ey + py * farHalf;
  const tipCtrlX = ex + dx * (lengthSvg * 0.14);
  const tipCtrlY = ey + dy * (lengthSvg * 0.14);
  const p3x = ex - px * farHalf;
  const p3y = ey - py * farHalf;
  const p4x = ox - px * srcHalfWidth;
  const p4y = oy - py * srcHalfWidth;

  return `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} Q ${tipCtrlX.toFixed(1)} ${tipCtrlY.toFixed(1)} ${p3x.toFixed(1)} ${p3y.toFixed(1)} L ${p4x.toFixed(1)} ${p4y.toFixed(1)} Z`;
}

function createWatercolorSmokeSprite(rgb: string): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = SPRITE_SIZE;
  offscreen.height = SPRITE_SIZE;
  const octx = offscreen.getContext("2d");
  if (octx) {
    const half = SPRITE_SIZE / 2;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${rgb}, 0.82)`);
    grad.addColorStop(0.28, `rgba(${rgb}, 0.58)`);
    grad.addColorStop(0.56, `rgba(${rgb}, 0.26)`);
    grad.addColorStop(0.8, `rgba(${rgb}, 0.07)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  }
  return offscreen;
}

function createMistWispSprite(rgb: string): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = SPRITE_SIZE;
  offscreen.height = SPRITE_SIZE;
  const octx = offscreen.getContext("2d");
  if (octx) {
    const half = SPRITE_SIZE / 2;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${rgb}, 0.8)`);
    grad.addColorStop(0.35, `rgba(${rgb}, 0.48)`);
    grad.addColorStop(0.68, `rgba(${rgb}, 0.16)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  }
  return offscreen;
}

function createRiverRippleSprite(rgb: string): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = STREAK_W;
  offscreen.height = STREAK_H;
  const octx = offscreen.getContext("2d");
  if (octx) {
    const cx = STREAK_W / 2;
    const cy = STREAK_H / 2;
    octx.save();
    octx.translate(cx, cy);
    octx.scale(1, STREAK_H / STREAK_W);
    const grad = octx.createRadialGradient(0, 0, 0, 0, 0, cx);
    grad.addColorStop(0, `rgba(${rgb}, 0.88)`);
    grad.addColorStop(0.36, `rgba(${rgb}, 0.56)`);
    grad.addColorStop(0.7, `rgba(${rgb}, 0.18)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(0, 0, cx, 0, Math.PI * 2);
    octx.fill();
    octx.restore();
  }
  return offscreen;
}

function createSpindriftSprite(rgb: string): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = RIBBON_W;
  offscreen.height = RIBBON_H;
  const octx = offscreen.getContext("2d");
  if (octx) {
    const cx = RIBBON_W / 2;
    const cy = RIBBON_H / 2;
    octx.save();
    octx.translate(cx, cy);
    octx.scale(1, RIBBON_H / RIBBON_W);
    const grad = octx.createRadialGradient(0, 0, 0, 0, 0, cx);
    grad.addColorStop(0, `rgba(${rgb}, 0.85)`);
    grad.addColorStop(0.35, `rgba(${rgb}, 0.52)`);
    grad.addColorStop(0.72, `rgba(${rgb}, 0.14)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(0, 0, cx, 0, Math.PI * 2);
    octx.fill();
    octx.restore();
  }
  return offscreen;
}

function createBreathVaporSprite(): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = BREATH_SIZE;
  offscreen.height = BREATH_SIZE;
  const octx = offscreen.getContext("2d");
  if (octx) {
    const half = BREATH_SIZE / 2;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "rgba(242, 246, 255, 0.82)");
    grad.addColorStop(0.42, "rgba(232, 240, 252, 0.44)");
    grad.addColorStop(0.76, "rgba(224, 234, 248, 0.12)");
    grad.addColorStop(1, "rgba(224, 234, 248, 0)");
    octx.fillStyle = grad;
    octx.fillRect(0, 0, BREATH_SIZE, BREATH_SIZE);
  }
  return offscreen;
}

function resetSmokeParticle(
  p: SmokeParticle,
  emitter: SmokeEmitter,
  initialAge: number,
  rand: () => number
) {
  const spread = emitter.spread;
  const vx = emitter.driftX + (rand() - 0.5) * spread * 1.4;
  const vy = emitter.driftY + (rand() - 0.5) * spread * 0.85;
  const lifetime = emitter.lifetime * (0.82 + rand() * 0.36);

  p.age = initialAge;
  p.lifetime = lifetime;
  p.vx = vx;
  p.vy = vy;
  p.sizeJitter = 0.84 + rand() * 0.38;
  p.alphaJitter = 0.8 + rand() * 0.34;
  p.wobblePhase = rand() * Math.PI * 2;
  p.wobbleAmp = Math.max(0.5, spread * 0.62) * (0.65 + rand() * 0.8);
  p.wobbleFreq = 4.6 + rand() * 2.4;
  p.aspect = 1.08 + rand() * 0.28;

  const startJitterX = (rand() - 0.5) * 0.55;
  const startJitterY = (rand() - 0.5) * 0.4;
  p.x = emitter.x + startJitterX + vx * initialAge;
  p.y = emitter.y + startJitterY + vy * initialAge * 0.9;
}

function buildSmokePool(
  emitters: readonly SmokeEmitter[],
  rand: () => number
): SmokeParticle[] {
  const pool: SmokeParticle[] = [];
  for (let eIdx = 0; eIdx < emitters.length; eIdx++) {
    const emitter = emitters[eIdx];
    const count = Math.max(
      10,
      Math.min(54, Math.ceil(emitter.rate * emitter.lifetime))
    );
    for (let i = 0; i < count; i++) {
      const p: SmokeParticle = {
        emitterIdx: eIdx,
        x: emitter.x,
        y: emitter.y,
        vx: emitter.driftX,
        vy: emitter.driftY,
        age: 0,
        lifetime: emitter.lifetime,
        sizeJitter: 1,
        alphaJitter: 1,
        wobblePhase: 0,
        wobbleAmp: 0.7,
        wobbleFreq: 5.5,
        aspect: 1.16,
      };
      const initialAge = (i / count) * emitter.lifetime;
      resetSmokeParticle(p, emitter, initialAge, rand);
      pool.push(p);
    }
  }
  return pool;
}

function buildShimmerPool(
  zones: readonly ShimmerZone[],
  rand: () => number
): ShimmerStreak[] {
  const pool: ShimmerStreak[] = [];
  for (let zIdx = 0; zIdx < zones.length; zIdx++) {
    const zone = zones[zIdx];
    const count = Math.max(8, Math.min(48, Math.round(zone.streakCount)));
    for (let i = 0; i < count; i++) {
      pool.push({
        zoneIdx: zIdx,
        u: rand(),
        v: rand(),
        lengthPct: 2.8 + rand() * 4.8,
        thicknessPx: 1.6 + rand() * 2.2,
        phase: rand() * Math.PI * 2,
        phaseSpeed: 1.8 + rand() * 2.1,
        speedMul: 0.78 + rand() * 0.54,
        alphaMul: 0.65 + rand() * 0.35,
      });
    }
  }
  return pool;
}

function buildMistPool(
  bands: readonly MistBand[],
  rand: () => number
): MistWisp[] {
  const pool: MistWisp[] = [];
  const wispsPerBand = 7;
  for (let bIdx = 0; bIdx < bands.length; bIdx++) {
    for (let i = 0; i < wispsPerBand; i++) {
      const widthPct = 38 + rand() * 26;
      pool.push({
        bandIdx: bIdx,
        x: (i / wispsPerBand) * 140 - 20 + (rand() - 0.5) * 10,
        yOffset: (rand() - 0.5) * 0.48,
        widthPct,
        heightMul: 0.84 + rand() * 0.42,
        phase: rand() * Math.PI * 2,
        phaseSpeed: 0.4 + rand() * 0.4,
        alphaMul: 0.72 + rand() * 0.28,
      });
    }
  }
  return pool;
}

function buildSpindriftPool(
  zones: readonly SpindriftZone[],
  rand: () => number
): SpindriftRibbon[] {
  const pool: SpindriftRibbon[] = [];
  for (let zIdx = 0; zIdx < zones.length; zIdx++) {
    const zone = zones[zIdx];
    const count = Math.max(6, Math.min(32, Math.round(zone.density)));
    for (let i = 0; i < count; i++) {
      pool.push({
        zoneIdx: zIdx,
        u: rand(),
        v: rand(),
        lengthPct: 7.5 + rand() * 9.5,
        thicknessPct: 1.1 + rand() * 1.3,
        phase: rand() * Math.PI * 2,
        phaseSpeed: 1.1 + rand() * 1.4,
        speedMul: 0.75 + rand() * 0.55,
        alphaMul: 0.62 + rand() * 0.38,
        waveAmp: 1.5 + rand() * 2.8,
      });
    }
  }
  return pool;
}

function buildBirdPool(
  flocks: readonly BirdFlock[],
  rand: () => number
): BirdAgent[] {
  const pool: BirdAgent[] = [];
  for (let fIdx = 0; fIdx < flocks.length; fIdx++) {
    const flock = flocks[fIdx];
    const count = Math.max(1, Math.min(12, flock.count));
    for (let i = 0; i < count; i++) {
      // Gentle loose diagonal flock spacing across spanX
      const baseU = (0.18 + i * 0.14 + (rand() - 0.5) * 0.05) % 1;
      const offsetY = (i - (count - 1) * 0.5) * 1.15 + (rand() - 0.5) * 1.1;
      pool.push({
        flockIdx: fIdx,
        u: baseU,
        offsetY,
        sizeMul: 0.8 + rand() * 0.36,
        flapPhase: rand() * Math.PI * 2,
        flapSpeed: 4.1 + rand() * 1.3,
        glidePhase: rand() * Math.PI * 2,
        glideAmp: 2.0 + rand() * 2.4,
        alphaMul: 0.76 + rand() * 0.24,
      });
    }
  }
  return pool;
}

function buildWindowRows(
  rows: readonly TrainWindowRow[],
  rand: () => number
): WindowRowState[] {
  const states: WindowRowState[] = [];
  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    const paneCount = Math.max(1, Math.round(row.paneCount));
    const panes: WindowPaneAgent[] = [];
    const seatedActivities: WindowActivity[] = [];
    let includesCorridorWalk = false;

    for (let a = 0; a < row.activities.length; a++) {
      const act = row.activities[a];
      if (act === "corridor-walk") {
        includesCorridorWalk = true;
      } else {
        seatedActivities.push(act);
      }
    }

    for (let p = 0; p < paneCount; p++) {
      let assigned: WindowActivity | null = null;
      if (seatedActivities.length > 0) {
        if (paneCount <= seatedActivities.length) {
          assigned = seatedActivities[p];
        } else {
          // Leave occasional open panes so the corridor walker & warm glass breathe naturally
          const ratio = seatedActivities.length / paneCount;
          const prevSlot = Math.floor(p * ratio);
          const nextSlot = Math.floor((p + 1) * ratio);
          if (nextSlot > prevSlot || p === 0) {
            assigned = seatedActivities[prevSlot % seatedActivities.length];
          } else if (p % 3 === 1) {
            assigned = seatedActivities[(p + rIdx) % seatedActivities.length];
          }
        }
      }

      panes.push({
        activity: assigned,
        phase: rand() * Math.PI * 2,
        speedMul: 0.86 + rand() * 0.3,
        dir: (p + rIdx) % 2 === 0 ? 1 : -1,
        offsetX: (rand() - 0.5) * 0.1,
      });
    }

    const hasWalker = Boolean(row.hasWalker || includesCorridorWalk);
    const rad = (row.angleDeg * Math.PI) / 180;
    states.push({
      rowIdx: rIdx,
      rad,
      shearTan: Math.tan(rad),
      silhouetteColor: row.silhouetteColor ?? "#1E191C",
      opacity: row.opacity ?? 0.76,
      panes,
      hasWalker,
      walkerU: 0.18 + ((rIdx * 0.29 + rand() * 0.18) % 0.64),
      walkerDir: rIdx % 2 === 0 ? 1 : -1,
      walkerSpeed: row.walkerSpeed ?? 0.095,
      walkerBobPhase: rand() * Math.PI * 2,
      walkerPause: 0,
    });
  }
  return states;
}

function buildWalkerPool(
  lanes: readonly PlatformWalkerLane[],
  rand: () => number
): PlatformWalkerAgent[] {
  const pool: PlatformWalkerAgent[] = [];
  for (let lIdx = 0; lIdx < lanes.length; lIdx++) {
    const lane = lanes[lIdx];
    const count = Math.max(1, Math.min(6, lane.count));
    for (let i = 0; i < count; i++) {
      // Stagger travelers comfortably inside the visible lane so they are seen right away
      const startT =
        count === 1 ? 0.35 : 0.22 + (i / (count - 1)) * 0.54;
      const puffs: BreathPuff[] = [];
      for (let p = 0; p < 3; p++) {
        puffs.push({
          active: false,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          age: 0,
          lifetime: 1.9,
          baseRadius: 3,
          maxAlpha: 0.32,
        });
      }

      pool.push({
        laneIdx: lIdx,
        t: startT,
        dir: i % 2 === 0 ? 1 : -1,
        stridePhase: rand() * Math.PI * 2,
        strideMul: 0.92 + rand() * 0.18,
        coatColor:
          lane.coatColors[i % lane.coatColors.length] ?? "#2D333E",
        scarfColor: SCARF_PALETTE[(i + lIdx) % SCARF_PALETTE.length],
        hatColor: HAT_PALETTE[(i + lIdx) % HAT_PALETTE.length],
        hasSuitcase: i % 2 === 0,
        breathTimer: 1.2 + i * 1.4,
        breathInterval: 3.3 + rand() * 0.65,
        puffs,
      });
    }
  }
  return pool;
}

function drawReadingSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  paneW: number,
  h: number,
  t: number,
  agent: WindowPaneAgent
) {
  const dir = agent.dir;
  const u = Math.min(h, paneW * 1.05);
  const breath = Math.sin(t * 1.35 * agent.speedMul + agent.phase) * 0.025 * h;
  const readNod = Math.sin(t * 0.85 * agent.speedMul + agent.phase) * 0.02 * h;
  const turnCycle = (t * 0.21 * agent.speedMul + agent.phase * 0.15) % 1;
  let pageLift = 0;
  if (turnCycle > 0.78 && turnCycle < 0.96) {
    const k = (turnCycle - 0.78) / 0.18;
    pageLift = Math.sin(k * Math.PI);
  }

  const bodyX = cx - dir * 0.14 * u;
  const shoulderY = bottomY - 0.38 * h + breath;
  const headR = Math.max(1.5, 0.145 * u);
  const headX = bodyX + dir * 0.08 * u;
  const headY = bottomY - 0.59 * h + breath + readNod;

  // Seated torso & softly sloped shoulders
  ctx.beginPath();
  ctx.moveTo(bodyX - 0.24 * u, bottomY + 1);
  ctx.quadraticCurveTo(bodyX - 0.22 * u, shoulderY - 0.06 * h, bodyX, shoulderY - 0.07 * h);
  ctx.quadraticCurveTo(bodyX + 0.22 * u, shoulderY - 0.05 * h, bodyX + 0.2 * u, bottomY + 1);
  ctx.closePath();
  ctx.fill();

  // Gently bowed head
  ctx.beginPath();
  ctx.ellipse(headX, headY, headR * 0.94, headR * 1.05, dir * 0.26, 0, Math.PI * 2);
  ctx.fill();

  // Forearm holding open book
  const bookX = cx + dir * 0.17 * u;
  const bookY = bottomY - 0.31 * h + breath * 0.5;

  ctx.beginPath();
  ctx.moveTo(bodyX + dir * 0.08 * u, shoulderY + 0.06 * h);
  ctx.lineTo(bookX - dir * 0.04 * u, bookY + 0.07 * h);
  ctx.lineTo(bookX - dir * 0.06 * u, bookY + 0.13 * h);
  ctx.lineTo(bodyX + dir * 0.02 * u, shoulderY + 0.15 * h);
  ctx.closePath();
  ctx.fill();

  // Open book silhouette (angled twin pages)
  ctx.beginPath();
  ctx.moveTo(bookX - dir * 0.05 * u, bookY + 0.08 * h);
  ctx.lineTo(bookX + dir * 0.16 * u, bookY - 0.11 * h);
  ctx.lineTo(bookX + dir * 0.1 * u, bookY - 0.14 * h);
  ctx.lineTo(bookX - dir * 0.11 * u, bookY + 0.04 * h);
  ctx.closePath();
  ctx.fill();

  // Subtle lifting hand during periodic page turn
  if (pageLift > 0.05) {
    ctx.beginPath();
    ctx.arc(
      bookX + dir * (0.04 - pageLift * 0.06) * u,
      bookY - (0.02 + pageLift * 0.11) * h,
      Math.max(1.1, 0.055 * u),
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
}

function drawTalkingSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  paneW: number,
  h: number,
  t: number,
  agent: WindowPaneAgent
) {
  const u = Math.min(h, paneW * 0.92);
  const conv = Math.sin(t * 1.15 * agent.speedMul + agent.phase);
  const leftSpeaking = Math.max(0, conv);
  const rightSpeaking = Math.max(0, -conv);

  const nodLeft = Math.sin(t * 4.2 * agent.speedMul + agent.phase) * 0.032 * h * (0.35 + leftSpeaking * 0.65);
  const nodRight = Math.sin(t * 3.8 * agent.speedMul + agent.phase + 1.4) * 0.032 * h * (0.35 + rightSpeaking * 0.65);

  const headR = Math.max(1.35, 0.13 * u);
  const leftX = cx - paneW * 0.24 + leftSpeaking * 0.045 * paneW;
  const rightX = cx + paneW * 0.24 - rightSpeaking * 0.045 * paneW;
  const shoulderY = bottomY - 0.36 * h;

  // Left seated figure
  ctx.beginPath();
  ctx.moveTo(leftX - 0.18 * u, bottomY + 1);
  ctx.quadraticCurveTo(leftX - 0.16 * u, shoulderY - 0.05 * h, leftX + 0.02 * u, shoulderY - 0.06 * h);
  ctx.quadraticCurveTo(leftX + 0.16 * u, shoulderY - 0.02 * h, leftX + 0.15 * u, bottomY + 1);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(leftX + 0.03 * u, bottomY - 0.56 * h + nodLeft, headR * 0.92, headR * 1.04, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Right seated figure
  ctx.beginPath();
  ctx.moveTo(rightX - 0.15 * u, bottomY + 1);
  ctx.quadraticCurveTo(rightX - 0.16 * u, shoulderY - 0.02 * h, rightX - 0.02 * u, shoulderY - 0.06 * h);
  ctx.quadraticCurveTo(rightX + 0.16 * u, shoulderY - 0.05 * h, rightX + 0.18 * u, bottomY + 1);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(rightX - 0.03 * u, bottomY - 0.55 * h + nodRight, headR * 0.92, headR * 1.04, -0.12, 0, Math.PI * 2);
  ctx.fill();

  // Occasional subtle conversational hand gesture between the two travelers
  if (leftSpeaking > 0.45) {
    const g = (leftSpeaking - 0.45) / 0.55;
    ctx.beginPath();
    ctx.arc(
      leftX + 0.17 * u,
      bottomY - (0.28 + g * 0.12) * h,
      Math.max(1.0, 0.048 * u),
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (rightSpeaking > 0.45) {
    const g = (rightSpeaking - 0.45) / 0.55;
    ctx.beginPath();
    ctx.arc(
      rightX - 0.17 * u,
      bottomY - (0.28 + g * 0.12) * h,
      Math.max(1.0, 0.048 * u),
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
}

function drawTeaSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  paneW: number,
  h: number,
  t: number,
  agent: WindowPaneAgent
) {
  const dir = agent.dir;
  const u = Math.min(h, paneW * 1.05);
  const breath = Math.sin(t * 1.25 * agent.speedMul + agent.phase) * 0.022 * h;

  // Peaceful tea sipping cycle (~5.2s)
  const sipCycle = (t * 0.19 * agent.speedMul + agent.phase * 0.16) % 1;
  let lift = 0;
  if (sipCycle >= 0.44 && sipCycle < 0.62) {
    lift = smoothstep01((sipCycle - 0.44) / 0.18);
  } else if (sipCycle >= 0.62 && sipCycle < 0.76) {
    lift = 1;
  } else if (sipCycle >= 0.76 && sipCycle < 0.92) {
    lift = 1 - smoothstep01((sipCycle - 0.76) / 0.16);
  }

  const bodyX = cx - dir * 0.1 * u;
  const shoulderY = bottomY - 0.38 * h + breath;
  const headR = Math.max(1.45, 0.145 * u);
  const headX = bodyX + dir * 0.02 * u;
  const headY = bottomY - 0.6 * h + breath - lift * 0.02 * h;

  // Seated torso
  ctx.beginPath();
  ctx.moveTo(bodyX - 0.24 * u, bottomY + 1);
  ctx.quadraticCurveTo(bodyX - 0.21 * u, shoulderY - 0.06 * h, bodyX, shoulderY - 0.07 * h);
  ctx.quadraticCurveTo(bodyX + 0.21 * u, shoulderY - 0.04 * h, bodyX + 0.2 * u, bottomY + 1);
  ctx.closePath();
  ctx.fill();

  // Head (tilts back ever so slightly during the sip)
  ctx.beginPath();
  ctx.ellipse(headX, headY, headR * 0.94, headR * 1.04, -dir * lift * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Raising forearm & small tea glass
  const handX = bodyX + dir * (0.24 - lift * 0.09) * u;
  const handY = bottomY - (0.26 + lift * 0.28) * h;

  ctx.beginPath();
  ctx.moveTo(bodyX + dir * 0.1 * u, shoulderY + 0.06 * h);
  ctx.lineTo(handX, handY + 0.03 * h);
  ctx.lineTo(handX - dir * 0.04 * u, handY + 0.08 * h);
  ctx.lineTo(bodyX + dir * 0.04 * u, shoulderY + 0.14 * h);
  ctx.closePath();
  ctx.fill();

  // Small tulip tea glass silhouette
  const cupW = Math.max(1.4, 0.075 * u);
  const cupH = Math.max(1.8, 0.11 * h);
  ctx.fillRect(handX - cupW * 0.5, handY - cupH * 0.55, cupW, cupH);
}

function drawGazingSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  paneW: number,
  h: number,
  t: number,
  agent: WindowPaneAgent
) {
  const u = Math.min(h, paneW * 1.05);
  const look = Math.sin(t * 0.62 * agent.speedMul + agent.phase);
  const lean = 0.5 + 0.5 * Math.sin(t * 0.42 * agent.speedMul + agent.phase + 0.7);
  const breath = Math.sin(t * 1.2 * agent.speedMul + agent.phase) * 0.02 * h;

  const bodyX = cx + look * 0.08 * paneW;
  const shoulderY = bottomY - (0.37 + lean * 0.035) * h + breath;
  const headR = Math.max(1.45, 0.145 * u);
  const headX = bodyX + look * 0.065 * u;
  const headY = bottomY - (0.59 + lean * 0.035) * h + breath;

  // Shoulders leaning slightly closer to window
  ctx.beginPath();
  ctx.moveTo(bodyX - 0.25 * u, bottomY + 1);
  ctx.quadraticCurveTo(bodyX - 0.22 * u, shoulderY - 0.06 * h, bodyX, shoulderY - 0.07 * h);
  ctx.quadraticCurveTo(bodyX + 0.22 * u, shoulderY - 0.06 * h, bodyX + 0.25 * u, bottomY + 1);
  ctx.closePath();
  ctx.fill();

  // Gently turning head watching snow pass by
  ctx.beginPath();
  ctx.ellipse(headX, headY, headR * 0.96, headR * 1.05, look * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawCorridorWalkerSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  bottomY: number,
  h: number,
  dir: 1 | -1,
  bobPhase: number
) {
  const bob = Math.abs(Math.sin(bobPhase)) * 0.055 * h;
  const sway = Math.sin(bobPhase) * 0.03 * h;
  const headR = Math.max(1.6, 0.155 * h);
  const headY = bottomY - 0.74 * h - bob;
  const shoulderY = bottomY - 0.54 * h - bob;

  // Upright winter-coat torso walking past the panes
  ctx.beginPath();
  ctx.moveTo(x - 0.24 * h, bottomY + 1);
  ctx.quadraticCurveTo(
    x - 0.21 * h + dir * 0.03 * h,
    shoulderY,
    x + dir * 0.03 * h,
    shoulderY - 0.06 * h
  );
  ctx.quadraticCurveTo(
    x + 0.23 * h + dir * 0.03 * h,
    shoulderY,
    x + 0.22 * h,
    bottomY + 1
  );
  ctx.closePath();
  ctx.fill();

  // Head slightly forward in direction of travel
  ctx.beginPath();
  ctx.ellipse(
    x + dir * 0.04 * h + sway * 0.2,
    headY,
    headR * 0.92,
    headR * 1.05,
    dir * 0.08,
    0,
    Math.PI * 2
  );
  ctx.fill();
}

function drawPlatformWalker(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  figH: number,
  facing: 1 | -1,
  alpha: number,
  walker: PlatformWalkerAgent
) {
  const stride = Math.sin(walker.stridePhase);
  const bob = Math.abs(Math.cos(walker.stridePhase)) * figH * 0.018;
  const inkWidth = Math.max(0.75, figH * 0.017);

  ctx.save();
  ctx.translate(footX, footY);
  ctx.globalAlpha = alpha;

  // 1. Soft grounded contact shadow on the snow
  ctx.fillStyle = "rgba(22, 26, 36, 0.34)";
  ctx.beginPath();
  ctx.ellipse(0, figH * 0.012, figH * 0.17, figH * 0.038, 0, 0, Math.PI * 2);
  ctx.fill();

  const legSpan = stride * figH * 0.082;
  const backLift = Math.max(0, -stride) * figH * 0.025;
  const frontLift = Math.max(0, stride) * figH * 0.025;

  // 2. Animated walking legs & winter boots
  ctx.strokeStyle = "#1D2028";
  ctx.lineWidth = Math.max(1.4, figH * 0.052);
  ctx.lineCap = "round";

  // Trailing leg
  ctx.beginPath();
  ctx.moveTo(-facing * figH * 0.02, -figH * 0.3 - bob);
  ctx.lineTo(-legSpan * facing, -backLift);
  ctx.stroke();

  // Leading leg
  ctx.beginPath();
  ctx.moveTo(facing * figH * 0.02, -figH * 0.3 - bob);
  ctx.lineTo(legSpan * facing, -frontLift);
  ctx.stroke();

  // Boot tips
  ctx.fillStyle = "#171920";
  ctx.beginPath();
  ctx.ellipse(
    -legSpan * facing + facing * figH * 0.024,
    -backLift,
    figH * 0.04,
    figH * 0.018,
    0,
    0,
    Math.PI * 2
  );
  ctx.ellipse(
    legSpan * facing + facing * figH * 0.024,
    -frontLift,
    figH * 0.04,
    figH * 0.018,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // 3. Back swinging sleeve
  const armSwing = -stride * figH * 0.065;
  ctx.strokeStyle = walker.coatColor;
  ctx.lineWidth = Math.max(1.3, figH * 0.052);
  ctx.beginPath();
  ctx.moveTo(-facing * figH * 0.04, -figH * 0.72 - bob);
  ctx.lineTo(-facing * figH * 0.04 - armSwing * facing, -figH * 0.47 - bob);
  ctx.stroke();

  // 4. Long tailored wool winter coat (painterly fill + fine dark ink outline)
  const shoulderY = -figH * 0.77 - bob;
  const hemY = -figH * 0.25 - bob;
  ctx.fillStyle = walker.coatColor;
  ctx.strokeStyle = "rgba(20, 18, 24, 0.72)";
  ctx.lineWidth = inkWidth;
  ctx.beginPath();
  ctx.moveTo(-figH * 0.105, shoulderY + figH * 0.04);
  ctx.quadraticCurveTo(0, shoulderY - figH * 0.025, figH * 0.105, shoulderY + figH * 0.04);
  ctx.lineTo(figH * 0.135 + facing * figH * 0.015, hemY);
  ctx.quadraticCurveTo(0, hemY + figH * 0.025, -figH * 0.13 + facing * figH * 0.01, hemY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle warm rim catch-light from station lanterns on coat edge
  ctx.strokeStyle = "rgba(255, 220, 162, 0.22)";
  ctx.lineWidth = Math.max(0.65, figH * 0.014);
  ctx.beginPath();
  ctx.moveTo(facing * figH * 0.095, shoulderY + figH * 0.05);
  ctx.lineTo(facing * figH * 0.12, hemY - figH * 0.03);
  ctx.stroke();

  // 5. Cozy wool scarf around collar
  ctx.fillStyle = walker.scarfColor;
  ctx.beginPath();
  ctx.ellipse(0, -figH * 0.785 - bob, figH * 0.075, figH * 0.032, 0, 0, Math.PI * 2);
  ctx.fill();
  // Short scarf tail
  ctx.beginPath();
  ctx.moveTo(facing * figH * 0.02, -figH * 0.77 - bob);
  ctx.lineTo(facing * figH * 0.06, -figH * 0.67 - bob);
  ctx.lineTo(facing * figH * 0.01, -figH * 0.66 - bob);
  ctx.closePath();
  ctx.fill();

  // 6. Head & winter wool cap/fedora
  const headY = -figH * 0.875 - bob;
  ctx.fillStyle = "#C4A48F";
  ctx.strokeStyle = "rgba(22, 18, 22, 0.65)";
  ctx.lineWidth = inkWidth * 0.9;
  ctx.beginPath();
  ctx.ellipse(facing * figH * 0.01, headY, figH * 0.062, figH * 0.072, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hat crown & brim
  ctx.fillStyle = walker.hatColor;
  ctx.beginPath();
  ctx.ellipse(facing * figH * 0.008, headY - figH * 0.052, figH * 0.066, figH * 0.04, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(facing * figH * 0.022, headY - figH * 0.044, figH * 0.086, figH * 0.018, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Front swinging arm & vintage leather suitcase
  const handX = facing * figH * 0.02 + armSwing * facing;
  const handY = -figH * 0.45 - bob;
  ctx.strokeStyle = walker.coatColor;
  ctx.lineWidth = Math.max(1.4, figH * 0.054);
  ctx.beginPath();
  ctx.moveTo(facing * figH * 0.03, -figH * 0.72 - bob);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Subtle ink edge on front sleeve
  ctx.strokeStyle = "rgba(20, 18, 24, 0.55)";
  ctx.lineWidth = inkWidth * 0.8;
  ctx.beginPath();
  ctx.moveTo(facing * figH * 0.03, -figH * 0.72 - bob);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  if (walker.hasSuitcase) {
    const caseW = figH * 0.16;
    const caseH = figH * 0.125;
    const cx = handX - caseW * 0.45;
    const cy = handY + figH * 0.022;

    // Handle
    ctx.strokeStyle = "#2A1B14";
    ctx.lineWidth = Math.max(0.8, figH * 0.016);
    ctx.beginPath();
    ctx.moveTo(handX - caseW * 0.16, cy);
    ctx.lineTo(handX - caseW * 0.16, handY);
    ctx.lineTo(handX + caseW * 0.16, handY);
    ctx.lineTo(handX + caseW * 0.16, cy);
    ctx.stroke();

    // Vintage leather suitcase body
    ctx.fillStyle = "#5B3D2C";
    ctx.strokeStyle = "#281A14";
    ctx.lineWidth = inkWidth * 0.85;
    ctx.fillRect(cx, cy, caseW, caseH);
    ctx.strokeRect(cx, cy, caseW, caseH);

    // Subtle brass latch accent
    ctx.fillStyle = "rgba(220, 182, 118, 0.7)";
    ctx.fillRect(cx + caseW * 0.44, cy + caseH * 0.12, caseW * 0.12, caseH * 0.16);
  }

  ctx.restore();
}

function getDioramaFeatureList(config: StopSceneEffectConfig): string {
  const keys: string[] = [];
  if (config.windows.length > 0) keys.push("windows");
  if (config.walkers.length > 0) keys.push("walkers");
  if (config.birds.length > 0) keys.push("birds");
  if (config.spindrift.length > 0) keys.push("spindrift");
  if (config.smoke.length > 0) keys.push("steam");
  if (config.shimmerZones.length > 0) keys.push("river");
  if (config.mistBands.length > 0) keys.push("mist");
  return keys.join(",");
}

export function StopSceneOverlay({
  stopId,
  isActive = true,
  variant = "card",
}: StopSceneOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaBoxRef = useRef<HTMLDivElement>(null);
  const rawUid = useId();
  const svgUid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    () => {
      if (typeof window === "undefined") return false;
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const config = STOP_SCENE_EFFECTS[stopId];
  const dioramaFeatures = useMemo(
    () => getDioramaFeatureList(config),
    [config]
  );

  const hasCanvasEffects =
    config.windows.length > 0 ||
    config.walkers.length > 0 ||
    config.birds.length > 0 ||
    config.spindrift.length > 0 ||
    config.smoke.length > 0 ||
    config.shimmerZones.length > 0 ||
    config.mistBands.length > 0;

  const variantScale = variant === "hero" ? 0.85 : 1;

  useEffect(() => {
    if (prefersReducedMotion || !hasCanvasEffects) {
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const rand = createSeededRandom(hashStopId(stopId) ^ 0x9e3779b9);

    // Pre-allocate all pools and offscreen gradient sprites once (zero per-frame GC)
    const smokePool = buildSmokePool(config.smoke, rand);
    const shimmerPool = buildShimmerPool(config.shimmerZones, rand);
    const mistPool = buildMistPool(config.mistBands, rand);
    const spindriftPool = buildSpindriftPool(config.spindrift, rand);
    const birdPool = buildBirdPool(config.birds, rand);
    const windowRows = buildWindowRows(config.windows, rand);
    const walkerPool = buildWalkerPool(config.walkers, rand);

    const smokeSpriteCache = new Map<string, HTMLCanvasElement>();
    const getSmokeSprite = (rgb: string) => {
      let sprite = smokeSpriteCache.get(rgb);
      if (!sprite) {
        sprite = createWatercolorSmokeSprite(rgb);
        smokeSpriteCache.set(rgb, sprite);
      }
      return sprite;
    };

    const mistSpriteCache = new Map<string, HTMLCanvasElement>();
    const getMistSprite = (rgb: string) => {
      let sprite = mistSpriteCache.get(rgb);
      if (!sprite) {
        sprite = createMistWispSprite(rgb);
        mistSpriteCache.set(rgb, sprite);
      }
      return sprite;
    };

    const smokeSprites = config.smoke.map((e) => getSmokeSprite(e.color));
    const mistSprites = config.mistBands.map((b) => getMistSprite(b.color));
    const shimmerSprites = config.shimmerZones.map((z) =>
      createRiverRippleSprite(z.color)
    );
    const spindriftSprites = config.spindrift.map((z) =>
      createSpindriftSprite(z.color)
    );
    const breathSprite =
      walkerPool.length > 0 ? createBreathVaporSprite() : null;

    const shimmerCos = config.shimmerZones.map((z) =>
      Math.cos((z.angleDeg * Math.PI) / 180)
    );
    const shimmerSin = config.shimmerZones.map((z) =>
      Math.sin((z.angleDeg * Math.PI) / 180)
    );
    const shimmerRad = config.shimmerZones.map(
      (z) => (z.angleDeg * Math.PI) / 180
    );

    const spindriftCos = config.spindrift.map((z) =>
      Math.cos((z.angleDeg * Math.PI) / 180)
    );
    const spindriftSin = config.spindrift.map((z) =>
      Math.sin((z.angleDeg * Math.PI) / 180)
    );
    const spindriftRad = config.spindrift.map(
      (z) => (z.angleDeg * Math.PI) / 180
    );

    const birdStrokeColors = config.birds.map((f) => `rgb(${f.color})`);

    // Pre-allocated index buffer for sorting walkers back-to-front by footY (zero per-frame alloc)
    const walkerOrder: number[] = walkerPool.map((_, i) => i);
    const walkerFootY: number[] = walkerPool.map(() => 0);

    // Pre-allocated offscreen silhouette layer canvas (16:9, reused every frame — zero per-frame allocs)
    const hasWindowRows = windowRows.length > 0;
    const silCanvas = hasWindowRows ? document.createElement("canvas") : null;
    if (silCanvas) {
      silCanvas.width = WINDOW_MASK_W;
      silCanvas.height = WINDOW_MASK_H;
    }
    const silCtx = silCanvas ? silCanvas.getContext("2d") : null;
    let windowMaskCanvas: HTMLCanvasElement | null = hasWindowRows
      ? (windowMaskCache.get(stopId) ?? null)
      : null;

    if (hasWindowRows) {
      if (windowMaskCanvas) {
        container.dataset.windowMaskReady = "true";
      } else {
        delete container.dataset.windowMaskReady;
      }
    }

    let width = 1;
    let height = 1;
    let imgDrawX = 0;
    let imgDrawY = 0;
    let imgDrawW = 1;
    let imgDrawH = 1;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let elapsed = 0;

    const configureSize = () => {
      // Use untransformed layout dimensions so GSAP parallax scale / 3D tilt never distort canvas resolution
      const layoutW = container.clientWidth || container.getBoundingClientRect().width;
      const layoutH = container.clientHeight || container.getBoundingClientRect().height;
      width = Math.max(1, layoutW);
      height = Math.max(1, layoutH);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelW = Math.max(1, Math.floor(width * dpr));
      const pixelH = Math.max(1, Math.floor(height * dpr));
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Align 16:9 image-anchored coordinates with CSS object-cover object-center
      // (1:1 on 16:9 cards/lightbox, exact cover crop on HeroStation across desktop & mobile)
      const imgAspect = WINDOW_MASK_W / WINDOW_MASK_H;
      const boxAspect = width / height;
      if (Math.abs(boxAspect - imgAspect) < 0.015) {
        imgDrawX = 0;
        imgDrawY = 0;
        imgDrawW = width;
        imgDrawH = height;
      } else if (boxAspect > imgAspect) {
        imgDrawW = width;
        imgDrawH = width / imgAspect;
        imgDrawX = 0;
        imgDrawY = (height - imgDrawH) * 0.5;
      } else {
        imgDrawH = height;
        imgDrawW = height * imgAspect;
        imgDrawX = (width - imgDrawW) * 0.5;
        imgDrawY = 0;
      }

      const mediaBox = mediaBoxRef.current;
      if (mediaBox) {
        if (Math.abs(boxAspect - imgAspect) < 0.015) {
          mediaBox.style.left = "0px";
          mediaBox.style.top = "0px";
          mediaBox.style.width = "100%";
          mediaBox.style.height = "100%";
        } else {
          mediaBox.style.left = `${imgDrawX.toFixed(2)}px`;
          mediaBox.style.top = `${imgDrawY.toFixed(2)}px`;
          mediaBox.style.width = `${imgDrawW.toFixed(2)}px`;
          mediaBox.style.height = `${imgDrawH.toFixed(2)}px`;
        }
      }
    };

    configureSize();

    const drawStep = (dt: number) => {
      elapsed += dt;
      ctx.clearRect(0, 0, width, height);

      // 1. Soft drifting mountain clouds & valley mist bands
      for (let i = 0; i < mistPool.length; i++) {
        const wisp = mistPool[i];
        const band = config.mistBands[wisp.bandIdx];
        const sprite = mistSprites[wisp.bandIdx];

        wisp.phase += wisp.phaseSpeed * dt;
        wisp.x += band.speed * dt;

        const halfW = wisp.widthPct * 0.5;
        if (band.speed >= 0 && wisp.x - halfW > 106) {
          wisp.x = -halfW - 6;
        } else if (band.speed < 0 && wisp.x + halfW < -6) {
          wisp.x = 106 + halfW;
        }

        const cx = imgDrawX + (wisp.x / 100) * imgDrawW;
        const cy =
          imgDrawY +
          ((band.y + wisp.yOffset * band.height) / 100) * imgDrawH +
          Math.sin(wisp.phase) * 2.6;
        const drawW = (wisp.widthPct / 100) * imgDrawW;
        const drawH = (band.height / 100) * imgDrawH * wisp.heightMul;

        const breath = 0.8 + 0.2 * Math.sin(wisp.phase * 0.85);
        const alpha = Math.min(
          0.36,
          band.opacity * wisp.alphaMul * breath * variantScale
        );
        if (alpha <= 0.004) continue;

        ctx.globalAlpha = alpha;
        ctx.drawImage(
          sprite,
          cx - drawW * 0.5,
          cy - drawH * 0.5,
          drawW,
          drawH
        );
      }

      // 2. Distant gliding winter birds (quiet ink V-silhouettes across sky)
      if (birdPool.length > 0) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let i = 0; i < birdPool.length; i++) {
          const b = birdPool[i];
          const flock = config.birds[b.flockIdx];
          const span = Math.max(1, flock.spanX);

          b.u += (flock.speed / span) * dt;
          if (b.u > 1) b.u -= 1;
          else if (b.u < 0) b.u += 1;

          b.flapPhase += b.flapSpeed * dt;
          b.glidePhase += 1.2 * dt;

          const edgeFade =
            smoothstep01(b.u / 0.14) * smoothstep01((1 - b.u) / 0.14);
          const alpha = flock.opacity * b.alphaMul * edgeFade * variantScale;
          if (alpha <= 0.01) continue;

          const bx = imgDrawX + ((flock.startX + b.u * flock.spanX) / 100) * imgDrawW;
          const by =
            imgDrawY +
            ((flock.y + b.offsetY) / 100) * imgDrawH +
            Math.sin(b.glidePhase) * b.glideAmp;

          const wingSpan = Math.max(4, (flock.size / 100) * imgDrawW * b.sizeMul);
          const halfSpan = wingSpan * 0.5;

          // Natural soaring rhythm: soft wingbeat mixed with brief flat glide
          const soarBlend = 0.55 + 0.45 * Math.sin(b.glidePhase * 0.65);
          const wingLift = Math.sin(b.flapPhase) * halfSpan * 0.44 * soarBlend;
          const midLift = wingLift * 0.65 - halfSpan * 0.14;

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = birdStrokeColors[b.flockIdx];
          ctx.lineWidth = Math.max(1.0, wingSpan * 0.13);

          ctx.beginPath();
          ctx.moveTo(bx - halfSpan, by + wingLift);
          ctx.quadraticCurveTo(bx - halfSpan * 0.42, by + midLift, bx, by);
          ctx.quadraticCurveTo(
            bx + halfSpan * 0.42,
            by + midLift,
            bx + halfSpan,
            by + wingLift
          );
          ctx.stroke();
        }
      }

      // 3. Flowing natural river currents (Sivas & Erzincan)
      if (shimmerPool.length > 0) {
        const prevComposite = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = "screen";

        for (let i = 0; i < shimmerPool.length; i++) {
          const streak = shimmerPool[i];
          const zIdx = streak.zoneIdx;
          const zone = config.shimmerZones[zIdx];
          const sprite = shimmerSprites[zIdx];
          const cosA = shimmerCos[zIdx];
          const sinA = shimmerSin[zIdx];

          streak.phase += streak.phaseSpeed * dt;

          const stepPct = zone.speed * 3.6 * streak.speedMul * dt;
          const safeW = Math.max(1, zone.width);
          const safeH = Math.max(1, zone.height);
          streak.u += (cosA * stepPct) / safeW;
          streak.v += (sinA * stepPct) / safeH;

          if (streak.u > 1) streak.u -= 1;
          else if (streak.u < 0) streak.u += 1;
          if (streak.v > 1) streak.v -= 1;
          else if (streak.v < 0) streak.v += 1;

          const edgeU = Math.min(streak.u, 1 - streak.u);
          const edgeV = Math.min(streak.v, 1 - streak.v);
          const edgeFade =
            Math.min(1, edgeU / 0.16) * Math.min(1, edgeV / 0.18);

          const wave = 0.55 + 0.45 * Math.sin(streak.phase);
          const alpha = Math.min(
            0.48,
            zone.opacity * streak.alphaMul * edgeFade * wave * variantScale
          );
          if (alpha <= 0.008) continue;

          const sx = imgDrawX + ((zone.x + streak.u * zone.width) / 100) * imgDrawW;
          const sy = imgDrawY + ((zone.y + streak.v * zone.height) / 100) * imgDrawH;
          const lenPx = (streak.lengthPct / 100) * imgDrawW;
          const thickPx = streak.thicknessPx * (0.9 + 0.22 * wave);

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(shimmerRad[zIdx]);
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            sprite,
            -lenPx * 0.5,
            -thickPx * 0.5,
            lenPx,
            thickPx
          );
          ctx.restore();
        }

        ctx.globalCompositeOperation = prevComposite;
      }

      // 4. Natural watercolor steam plumes (locomotives & Kars chimneys)
      for (let i = 0; i < smokePool.length; i++) {
        const p = smokePool[i];
        const emitter = config.smoke[p.emitterIdx];
        const sprite = smokeSprites[p.emitterIdx];

        p.age += dt;
        if (p.age >= p.lifetime) {
          resetSmokeParticle(p, emitter, 0, rand);
        }

        const u = p.age / p.lifetime;
        const curlX =
          Math.sin(p.wobblePhase + u * p.wobbleFreq) *
          p.wobbleAmp *
          (1.0 + u * 1.2);
        const curlY =
          Math.cos(p.wobblePhase * 1.25 + u * (p.wobbleFreq * 0.8)) *
          p.wobbleAmp *
          0.38;
        const buoyancyDrag = 1 - u * 0.22;

        p.x += (p.vx + curlX) * dt;
        p.y += (p.vy * buoyancyDrag + curlY) * dt;

        const fadeIn = smoothstep01(u / 0.14);
        const fadeOut = Math.pow(1 - u, 1.35);
        const alpha = Math.min(
          0.52,
          emitter.opacity * p.alphaJitter * fadeIn * fadeOut * variantScale
        );
        if (alpha <= 0.005) continue;

        const sizePct =
          (emitter.baseSize +
            (emitter.maxSize - emitter.baseSize) * Math.pow(u, 0.68)) *
          p.sizeJitter;
        const diameterPx = (sizePct / 100) * imgDrawW * 1.32;
        const drawW = diameterPx * p.aspect;
        const drawH = diameterPx * 0.88;

        const cx = imgDrawX + (p.x / 100) * imgDrawW;
        const cy = imgDrawY + (p.y / 100) * imgDrawH;

        ctx.globalAlpha = alpha;
        ctx.drawImage(
          sprite,
          cx - drawW * 0.5,
          cy - drawH * 0.5,
          drawW,
          drawH
        );
      }

      // 5. Low wind-blown snow spindrift ribbons (Kayseri & Erzurum)
      if (spindriftPool.length > 0) {
        for (let i = 0; i < spindriftPool.length; i++) {
          const r = spindriftPool[i];
          const zIdx = r.zoneIdx;
          const zone = config.spindrift[zIdx];
          const sprite = spindriftSprites[zIdx];
          const cosA = spindriftCos[zIdx];
          const sinA = spindriftSin[zIdx];

          r.phase += r.phaseSpeed * dt;

          const stepPct = zone.speed * r.speedMul * dt;
          const safeW = Math.max(1, zone.width);
          const safeH = Math.max(1, zone.height);
          r.u += (cosA * stepPct) / safeW;
          r.v += (sinA * stepPct) / safeH;

          if (r.u > 1) r.u -= 1;
          else if (r.u < 0) r.u += 1;
          if (r.v > 1) r.v -= 1;
          else if (r.v < 0) r.v += 1;

          const edgeFade =
            smoothstep01(Math.min(r.u, 1 - r.u) / 0.18) *
            smoothstep01(Math.min(r.v, 1 - r.v) / 0.22);
          const breath = 0.68 + 0.32 * Math.sin(r.phase);
          const alpha = Math.min(
            0.38,
            zone.opacity * r.alphaMul * edgeFade * breath * variantScale
          );
          if (alpha <= 0.006) continue;

          const rx = imgDrawX + ((zone.x + r.u * zone.width) / 100) * imgDrawW;
          const ry =
            imgDrawY +
            ((zone.y + r.v * zone.height) / 100) * imgDrawH +
            Math.sin(r.phase * 1.15) * r.waveAmp;
          const lenPx = (r.lengthPct / 100) * imgDrawW;
          const thickPx = Math.max(3, (r.thicknessPct / 100) * imgDrawH);

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(spindriftRad[zIdx]);
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            sprite,
            -lenPx * 0.5,
            -thickPx * 0.5,
            lenPx,
            thickPx
          );
          ctx.restore();
        }
      }

      // 6. Train Window Passenger Silhouettes (all 6 stops)
      // Advance corridor walkers every frame; render ONLY after the pixel-accurate warm-glass mask is ready
      for (let rIdx = 0; rIdx < windowRows.length; rIdx++) {
        const state = windowRows[rIdx];
        if (state.hasWalker) {
          if (state.walkerPause > 0) {
            state.walkerPause -= dt;
          } else {
            state.walkerU += state.walkerDir * state.walkerSpeed * dt;
            state.walkerBobPhase += dt * (state.walkerSpeed * 58);
            if (state.walkerU > 1.12) {
              state.walkerU = 1.12;
              state.walkerDir = -1;
              state.walkerPause = 1.4;
            } else if (state.walkerU < -0.12) {
              state.walkerU = -0.12;
              state.walkerDir = 1;
              state.walkerPause = 1.4;
            }
          }
        }
      }

      if (hasWindowRows && windowMaskCanvas && silCanvas && silCtx) {
        silCtx.setTransform(1, 0, 0, 1, 0, 0);
        silCtx.globalCompositeOperation = "source-over";
        silCtx.globalAlpha = 1;
        silCtx.clearRect(0, 0, WINDOW_MASK_W, WINDOW_MASK_H);

        for (let rIdx = 0; rIdx < windowRows.length; rIdx++) {
          const state = windowRows[rIdx];
          const row = config.windows[state.rowIdx];
          const cx = (row.x / 100) * WINDOW_MASK_W;
          const cy = (row.y / 100) * WINDOW_MASK_H;
          const wPx = (row.width / 100) * WINDOW_MASK_W;
          const hPx = (row.height / 100) * WINDOW_MASK_H;
          if (wPx < 4 || hPx < 3) continue;

          const halfW = wPx * 0.5;
          const halfH = hPx * 0.5;
          const paneCount = state.panes.length;
          const paneW = wPx / paneCount;

          silCtx.save();
          // Perspective vertical shear: horizontal corridor follows the vanishing angle
          // while vertical axes stay 100% upright (0 deg with gravity)
          silCtx.transform(1, state.shearTan, 0, 1, cx, cy);

          // Clip strictly inside the sheared window row bounds
          silCtx.beginPath();
          silCtx.rect(-halfW, -halfH, wPx, hPx);
          silCtx.clip();

          silCtx.fillStyle = state.silhouetteColor;
          silCtx.globalAlpha = Math.min(0.88, state.opacity * variantScale);

          // 6a. Seated passenger vignettes per pane (reading, talking, tea, gazing)
          for (let p = 0; p < paneCount; p++) {
            const agent = state.panes[p];
            if (!agent.activity) continue;

            const paneCenterX =
              -halfW + (p + 0.5 + agent.offsetX) * paneW;

            switch (agent.activity) {
              case "reading":
                drawReadingSilhouette(
                  silCtx,
                  paneCenterX,
                  halfH,
                  paneW,
                  hPx,
                  elapsed,
                  agent
                );
                break;
              case "talking":
                drawTalkingSilhouette(
                  silCtx,
                  paneCenterX,
                  halfH,
                  paneW,
                  hPx,
                  elapsed,
                  agent
                );
                break;
              case "tea":
                drawTeaSilhouette(
                  silCtx,
                  paneCenterX,
                  halfH,
                  paneW,
                  hPx,
                  elapsed,
                  agent
                );
                break;
              case "gazing":
                drawGazingSilhouette(
                  silCtx,
                  paneCenterX,
                  halfH,
                  paneW,
                  hPx,
                  elapsed,
                  agent
                );
                break;
              default:
                break;
            }
          }

          // 6b. Upright passenger strolling down the train corridor (naturally occluded by real mullions via mask)
          if (state.hasWalker) {
            const wx = -halfW + state.walkerU * wPx;
            silCtx.globalAlpha = Math.min(
              0.92,
              (state.opacity + 0.08) * variantScale
            );
            drawCorridorWalkerSilhouette(
              silCtx,
              wx,
              halfH,
              hPx,
              state.walkerDir,
              state.walkerBobPhase
            );
          }

          silCtx.restore();
        }

        // Composite strictly through the cached eroded warm-window-glass pixel mask
        silCtx.setTransform(1, 0, 0, 1, 0, 0);
        silCtx.globalAlpha = 1;
        silCtx.globalCompositeOperation = "destination-in";
        silCtx.drawImage(windowMaskCanvas, 0, 0);
        silCtx.globalCompositeOperation = "source-over";

        ctx.globalAlpha = 1;
        ctx.drawImage(silCanvas, imgDrawX, imgDrawY, imgDrawW, imgDrawH);
      }

      // 7. Station Platform Strolling Travelers & Cold-Air Breath Vapor (Ankara & Kars)
      if (walkerPool.length > 0) {
        // Update walker movement & breath vapor puffs
        for (let i = 0; i < walkerPool.length; i++) {
          const w = walkerPool[i];
          const lane = config.walkers[w.laneIdx];

          w.t += w.dir * lane.speed * dt;
          if (w.t >= 1) {
            w.t = 1;
            w.dir = -1;
          } else if (w.t <= 0) {
            w.t = 0;
            w.dir = 1;
          }

          w.stridePhase += dt * lane.speed * 138 * w.strideMul;

          const footX =
            imgDrawX +
            ((lane.startX + (lane.endX - lane.startX) * w.t) / 100) * imgDrawW;
          const footY =
            imgDrawY +
            ((lane.startY + (lane.endY - lane.startY) * w.t) / 100) * imgDrawH;
          const figH =
            ((lane.scaleStart + (lane.scaleEnd - lane.scaleStart) * w.t) / 100) *
            imgDrawH;
          walkerFootY[i] = footY;

          const edgeAlpha =
            smoothstep01(w.t / 0.12) * smoothstep01((1 - w.t) / 0.12);

          if (lane.hasBreathVapor) {
            w.breathTimer += dt;
            if (w.breathTimer >= w.breathInterval && edgeAlpha > 0.35) {
              w.breathTimer = 0;
              const facing: 1 | -1 =
                (lane.endX - lane.startX) * w.dir >= 0 ? 1 : -1;
              for (let p = 0; p < w.puffs.length; p++) {
                const puff = w.puffs[p];
                if (!puff.active) {
                  puff.active = true;
                  puff.x = footX + facing * figH * 0.08;
                  puff.y = footY - figH * 0.85;
                  puff.vx = facing * Math.max(2.5, figH * 0.14);
                  puff.vy = -Math.max(4.5, figH * 0.24);
                  puff.age = 0;
                  puff.lifetime = 1.95;
                  puff.baseRadius = Math.max(2.2, figH * 0.055);
                  puff.maxAlpha = 0.34 * edgeAlpha;
                  break;
                }
              }
            }

            for (let p = 0; p < w.puffs.length; p++) {
              const puff = w.puffs[p];
              if (!puff.active) continue;
              puff.age += dt;
              if (puff.age >= puff.lifetime) {
                puff.active = false;
                continue;
              }
              puff.x += puff.vx * dt;
              puff.y += puff.vy * dt;
              puff.vx *= 1 - 0.35 * dt;
            }
          }
        }

        // Insertion sort small walkerOrder array back-to-front by footY (zero allocations)
        for (let i = 1; i < walkerOrder.length; i++) {
          const key = walkerOrder[i];
          const keyY = walkerFootY[key];
          let j = i - 1;
          while (j >= 0 && walkerFootY[walkerOrder[j]] > keyY) {
            walkerOrder[j + 1] = walkerOrder[j];
            j--;
          }
          walkerOrder[j + 1] = key;
        }

        for (let k = 0; k < walkerOrder.length; k++) {
          const idx = walkerOrder[k];
          const w = walkerPool[idx];
          const lane = config.walkers[w.laneIdx];

          const footX =
            imgDrawX +
            ((lane.startX + (lane.endX - lane.startX) * w.t) / 100) * imgDrawW;
          const footY = walkerFootY[idx];
          const figH =
            ((lane.scaleStart + (lane.scaleEnd - lane.scaleStart) * w.t) / 100) *
            imgDrawH;
          const facing: 1 | -1 =
            (lane.endX - lane.startX) * w.dir >= 0 ? 1 : -1;
          const edgeAlpha =
            smoothstep01(w.t / 0.12) * smoothstep01((1 - w.t) / 0.12);
          const alpha = edgeAlpha * 0.94 * variantScale;

          if (alpha > 0.015) {
            drawPlatformWalker(ctx, footX, footY, figH, facing, alpha, w);
          }

          // Render rising breath vapor puffs for this traveler
          if (breathSprite && lane.hasBreathVapor) {
            for (let p = 0; p < w.puffs.length; p++) {
              const puff = w.puffs[p];
              if (!puff.active) continue;
              const u = puff.age / puff.lifetime;
              const puffAlpha =
                puff.maxAlpha *
                smoothstep01(u / 0.2) *
                Math.pow(1 - u, 1.55) *
                variantScale;
              if (puffAlpha <= 0.006) continue;
              const radius = puff.baseRadius * (1 + u * 2.1);
              ctx.globalAlpha = puffAlpha;
              ctx.drawImage(
                breathSprite,
                puff.x - radius,
                puff.y - radius,
                radius * 2,
                radius * 2
              );
            }
          }
        }
      }

      ctx.globalAlpha = 1;
    };

    // Build cached warm-window-glass pixel mask once from the sibling <img> (or fallback jpg)
    let disposed = false;
    let boundImg: HTMLImageElement | null = null;
    let fallbackImg: HTMLImageElement | null = null;

    const applyMaskFromImage = (img: HTMLImageElement) => {
      if (disposed || windowMaskCanvas) return;
      const cached = windowMaskCache.get(stopId);
      if (cached) {
        windowMaskCanvas = cached;
        container.dataset.windowMaskReady = "true";
        drawStep(0.001);
        return;
      }
      const built = buildWindowGlassMask(img, config.windows);
      if (!built || disposed) return;
      windowMaskCache.set(stopId, built);
      windowMaskCanvas = built;
      container.dataset.windowMaskReady = "true";
      drawStep(0.001);
    };

    const loadFallbackMaskImage = () => {
      if (disposed || windowMaskCanvas || fallbackImg) return;
      const img = new Image();
      fallbackImg = img;
      img.decoding = "async";
      img.addEventListener("load", () => applyMaskFromImage(img), { once: true });
      img.src = `/images/stops/${stopId}.jpg`;
      if (img.complete && img.naturalWidth > 0) {
        applyMaskFromImage(img);
      }
    };

    const handleSiblingLoad = () => {
      if (boundImg) {
        applyMaskFromImage(boundImg);
      }
    };

    const handleSiblingError = () => {
      loadFallbackMaskImage();
    };

    if (hasWindowRows && !windowMaskCanvas) {
      const siblingImg =
        canvas.parentElement?.parentElement?.querySelector("img") ?? null;
      if (siblingImg) {
        boundImg = siblingImg;
        if (siblingImg.complete && siblingImg.naturalWidth > 0) {
          applyMaskFromImage(siblingImg);
        } else {
          siblingImg.addEventListener("load", handleSiblingLoad);
          siblingImg.addEventListener("error", handleSiblingError);
        }
      } else {
        loadFallbackMaskImage();
      }
    }

    // Paint initial pre-seeded frame immediately so silhouettes (if cached) and motion are visible right away
    drawStep(0.016);

    let rafId = 0;
    let lastTime = performance.now();
    let isInView = false;

    const startLoop = () => {
      if (rafId !== 0 || !isInView || document.hidden) {
        return;
      }
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const renderFrame = (now: number) => {
      if (!isInView || document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      drawStep(dt);

      rafId = requestAnimationFrame(renderFrame);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInView = entry.isIntersecting;
        if (isInView && !document.hidden) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(container);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            configureSize();
            drawStep(0.001);
          })
        : null;
    resizeObserver?.observe(container);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (isInView) {
        startLoop();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      disposed = true;
      if (boundImg) {
        boundImg.removeEventListener("load", handleSiblingLoad);
        boundImg.removeEventListener("error", handleSiblingError);
        boundImg = null;
      }
      if (fallbackImg) {
        fallbackImg = null;
      }
      stopLoop();
      observer.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      ctx.clearRect(0, 0, width, height);
    };
  }, [config, hasCanvasEffects, prefersReducedMotion, stopId, variantScale]);

  // Keep the DOM light/beam coordinate layer aligned with CSS object-cover even under reduced motion
  useEffect(() => {
    const container = containerRef.current;
    const mediaBox = mediaBoxRef.current;
    if (!container || !mediaBox) {
      return;
    }

    const syncMediaBox = () => {
      const w = Math.max(1, container.clientWidth || container.getBoundingClientRect().width);
      const h = Math.max(1, container.clientHeight || container.getBoundingClientRect().height);
      const imgAspect = WINDOW_MASK_W / WINDOW_MASK_H;
      const boxAspect = w / h;

      if (Math.abs(boxAspect - imgAspect) < 0.015) {
        mediaBox.style.left = "0px";
        mediaBox.style.top = "0px";
        mediaBox.style.width = "100%";
        mediaBox.style.height = "100%";
      } else if (boxAspect > imgAspect) {
        const drawH = w / imgAspect;
        mediaBox.style.left = "0px";
        mediaBox.style.top = `${((h - drawH) * 0.5).toFixed(2)}px`;
        mediaBox.style.width = `${w.toFixed(2)}px`;
        mediaBox.style.height = `${drawH.toFixed(2)}px`;
      } else {
        const drawW = h * imgAspect;
        mediaBox.style.left = `${((w - drawW) * 0.5).toFixed(2)}px`;
        mediaBox.style.top = "0px";
        mediaBox.style.width = `${drawW.toFixed(2)}px`;
        mediaBox.style.height = `${h.toFixed(2)}px`;
      }
    };

    syncMediaBox();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncMediaBox)
        : null;
    ro?.observe(container);
    return () => ro?.disconnect();
  }, [stopId, variant]);

  const headlightBeams = config.lights.filter(
    (light) =>
      light.kind === "headlight" &&
      typeof light.beamLength === "number" &&
      typeof light.beamAngleDeg === "number"
  );

  return (
    <div
      ref={containerRef}
      data-scene-overlay={stopId}
      data-scene-variant={variant}
      data-diorama-features={dioramaFeatures}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none transition-opacity duration-700 ${
        isActive ? "opacity-100" : "opacity-92"
      }`}
    >
      {/* Living Diorama Canvas Layer: Silhouettes, platform walkers, birds, spindrift, steam, rivers & mist */}
      {!prefersReducedMotion && hasCanvasEffects && (
        <canvas
          ref={canvasRef}
          data-scene-overlay-canvas={stopId}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}

      {/* Image-Coordinate-Locked Layer for Headlight Cones & Ambient Lights (exact object-cover alignment) */}
      <div
        ref={mediaBoxRef}
        className="pointer-events-none absolute top-0 left-0 h-full w-full"
      >
      {/* Calm Atmospheric Headlight Cones (steady mist-like breathing, zero sweeping) */}
      {headlightBeams.length > 0 && (
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full mix-blend-screen"
        >
          <defs>
            <filter
              id={`${svgUid}-beam-soft`}
              x="-50%"
              y="-50%"
              width="200%"
              height="200%"
            >
              <feGaussianBlur stdDeviation="16" />
            </filter>
            <filter
              id={`${svgUid}-beam-core`}
              x="-50%"
              y="-50%"
              width="200%"
              height="200%"
            >
              <feGaussianBlur stdDeviation="7" />
            </filter>
            {headlightBeams.map((light, idx) => {
              const ox = light.x * 16;
              const oy = light.y * 9;
              const len = (light.beamLength ?? 22) * 16;
              const rad = ((light.beamAngleDeg ?? 0) * Math.PI) / 180;
              const ex = ox + Math.cos(rad) * len;
              const ey = oy + Math.sin(rad) * len;
              const eff = Math.min(0.45, light.intensity * variantScale);

              return (
                <Fragment key={`defs-${light.id}`}>
                  <linearGradient
                    id={`${svgUid}-outer-${idx}`}
                    gradientUnits="userSpaceOnUse"
                    x1={ox}
                    y1={oy}
                    x2={ex}
                    y2={ey}
                  >
                    <stop
                      offset="0%"
                      stopColor="#FFFDF2"
                      stopOpacity={0.54 * eff}
                    />
                    <stop
                      offset="32%"
                      stopColor={light.color}
                      stopOpacity={0.3 * eff}
                    />
                    <stop
                      offset="72%"
                      stopColor={light.color}
                      stopOpacity={0.09 * eff}
                    />
                    <stop
                      offset="100%"
                      stopColor={light.color}
                      stopOpacity={0}
                    />
                  </linearGradient>
                  <linearGradient
                    id={`${svgUid}-inner-${idx}`}
                    gradientUnits="userSpaceOnUse"
                    x1={ox}
                    y1={oy}
                    x2={ex}
                    y2={ey}
                  >
                    <stop
                      offset="0%"
                      stopColor="#FFFBF0"
                      stopOpacity={0.74 * eff}
                    />
                    <stop
                      offset="28%"
                      stopColor={light.color}
                      stopOpacity={0.42 * eff}
                    />
                    <stop
                      offset="66%"
                      stopColor={light.color}
                      stopOpacity={0.12 * eff}
                    />
                    <stop
                      offset="100%"
                      stopColor={light.color}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </Fragment>
              );
            })}
          </defs>

          {headlightBeams.map((light, idx) => {
            const ox = light.x * 16;
            const oy = light.y * 9;
            const len = (light.beamLength ?? 22) * 16;
            const angle = light.beamAngleDeg ?? 0;
            const spread = light.beamSpreadDeg ?? 12;
            const srcHalf = Math.max(5, light.radius * 16 * 0.14);
            const calmDuration = clampCalmDuration(light.flickerSpeed);

            const outerPath = buildHeadlightConePath(
              ox,
              oy,
              angle,
              len,
              spread * 1.35,
              srcHalf * 1.2
            );
            const innerPath = buildHeadlightConePath(
              ox,
              oy,
              angle,
              len * 0.84,
              spread * 0.68,
              srcHalf * 0.72
            );

            return (
              <g
                key={`beam-${light.id}`}
                data-scene-beam={light.id}
                className="scene-beam-calm"
                style={
                  {
                    transformOrigin: `${ox.toFixed(1)}px ${oy.toFixed(1)}px`,
                    "--light-breath-speed": `${calmDuration.toFixed(2)}s`,
                    "--light-breath-delay": `${(-light.flickerPhase * calmDuration).toFixed(2)}s`,
                  } as CSSProperties
                }
              >
                <path
                  d={outerPath}
                  fill={`url(#${svgUid}-outer-${idx})`}
                  filter={`url(#${svgUid}-beam-soft)`}
                />
                <path
                  d={innerPath}
                  fill={`url(#${svgUid}-inner-${idx})`}
                  filter={`url(#${svgUid}-beam-core)`}
                />
              </g>
            );
          })}
        </svg>
      )}

      {/* Calm, Restrained Ambient Light Warmth (zero sparking, zero rapid blinking) */}
      {config.lights.length > 0 && (
        <div className="pointer-events-none absolute inset-0 mix-blend-screen">
          {config.lights.map((light) => {
            const effectiveIntensity = Math.min(
              0.45,
              light.intensity * variantScale
            );
            const calmDuration = clampCalmDuration(light.flickerSpeed);

            return (
              <span
                key={light.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${light.x}%`,
                  top: `${light.y}%`,
                  width: `${light.radius * 2}%`,
                  aspectRatio: "1 / 1",
                  opacity: effectiveIntensity,
                }}
              >
                <span
                  data-scene-light={light.id}
                  data-light-kind={light.kind}
                  className="scene-light-calm block h-full w-full rounded-full"
                  style={
                    {
                      background: buildLightGradient(light),
                      "--light-breath-speed": `${calmDuration.toFixed(2)}s`,
                      "--light-breath-delay": `${(-light.flickerPhase * calmDuration).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              </span>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
