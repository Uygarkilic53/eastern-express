import * as THREE from "three";
import type { StopId } from "../../data/routeStops";

const TEX_WIDTH = 1024;
const TEX_HEIGHT = 640;

const GRID_COLS = 16;
const GRID_ROWS = 9;
const GRID_TOTAL = GRID_COLS * GRID_ROWS;
const HINT_HIDE_THRESHOLD = 0.06;

const REFOG_IDLE_DELAY_MS = 2200;
const REFOG_STEP_INTERVAL_MS = 80;
const REFOG_STEP_ALPHA = 0.032;
const CLEAR_FADE_DURATION_MS = 220;
const PROGRESS_THROTTLE_MS = 85;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hashStopSeed(stopId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < stopId.length; i += 1) {
    hash ^= stopId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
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

/**
 * Renders the stop-calibrated cold-glass condensation texture onto an offscreen canvas.
 * Preserves the exact aesthetic of FrostWipeCanvas (cool winter mist, radial edge vignette,
 * organic vapor clouds, micro-ice speckles, and frosted perimeter gasket).
 */
function renderBaseFrostTexture(
  canvas: HTMLCanvasElement,
  stopId: StopId,
  rawIntensity: number,
  reducedMotion: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  const intensity = clamp(rawIntensity, 0, 1);
  const motionScale = reducedMotion ? 0.55 : 1;
  const rand = createSeededRandom(hashStopSeed(stopId));

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // 1. Base cool winter mist wash
  const baseAlpha = (0.055 + Math.pow(intensity, 1.15) * 0.55) * motionScale;
  const verticalMist = ctx.createLinearGradient(0, 0, 0, height);
  verticalMist.addColorStop(
    0,
    `rgba(204, 226, 244, ${(baseAlpha * 1.12).toFixed(3)})`
  );
  verticalMist.addColorStop(
    0.48,
    `rgba(218, 236, 250, ${(baseAlpha * 0.84).toFixed(3)})`
  );
  verticalMist.addColorStop(
    1,
    `rgba(196, 220, 240, ${(baseAlpha * 1.16).toFixed(3)})`
  );
  ctx.fillStyle = verticalMist;
  ctx.fillRect(0, 0, width, height);

  // 2. Soft elliptical radial vignette: thicker near cold window frame edges
  const edgeAlpha = (0.18 + Math.pow(intensity, 0.85) * 0.68) * motionScale;
  const cx = width * 0.5;
  const cy = height * 0.48;
  const aspectY = height / width;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, aspectY);
  const vignette = ctx.createRadialGradient(
    0,
    0,
    width * 0.14,
    0,
    0,
    width * 0.68
  );
  vignette.addColorStop(0, "rgba(214, 234, 250, 0)");
  vignette.addColorStop(
    0.48,
    `rgba(208, 230, 248, ${(edgeAlpha * 0.24).toFixed(3)})`
  );
  vignette.addColorStop(
    0.78,
    `rgba(202, 226, 246, ${(edgeAlpha * 0.68).toFixed(3)})`
  );
  vignette.addColorStop(1, `rgba(222, 240, 254, ${edgeAlpha.toFixed(3)})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(-width * 0.75, -width * 0.75, width * 1.5, width * 1.5);
  ctx.restore();

  // 3. Organic breath-vapor clouds & cold-draft wisps biased toward perimeter
  const cloudCount = Math.round(14 + intensity * 16);
  for (let i = 0; i < cloudCount; i += 1) {
    const edgeBiased = i < cloudCount * 0.72;
    let px: number;
    let py: number;
    if (edgeBiased) {
      const angle = rand() * Math.PI * 2;
      const radialDist = 0.34 + rand() * 0.24;
      px = clamp(cx + Math.cos(angle) * width * radialDist, 0, width);
      py = clamp(cy + Math.sin(angle) * height * radialDist, 0, height);
    } else {
      px = rand() * width;
      py = rand() * height;
    }

    const radius = width * (0.09 + rand() * 0.16);
    const puffAlpha =
      (0.035 + intensity * 0.13) * (0.55 + rand() * 0.65) * motionScale;
    const isCoolBlue = rand() > 0.55;
    const rCol = isCoolBlue ? 186 : 228;
    const gCol = isCoolBlue ? 216 : 242;
    const bCol = isCoolBlue ? 240 : 254;

    const puff = ctx.createRadialGradient(px, py, 0, px, py, radius);
    puff.addColorStop(
      0,
      `rgba(${rCol}, ${gCol}, ${bCol}, ${puffAlpha.toFixed(3)})`
    );
    puff.addColorStop(
      0.55,
      `rgba(${rCol}, ${gCol}, ${bCol}, ${(puffAlpha * 0.42).toFixed(3)})`
    );
    puff.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, 0)`);
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Micro-ice speckle grain & tiny crystalline rime glints
  const speckCount = Math.round(320 + intensity * 1250);
  for (let i = 0; i < speckCount; i += 1) {
    const sx = rand() * width;
    const sy = rand() * height;
    const dx = (sx - cx) / (width * 0.5);
    const dy = (sy - cy) / (height * 0.5);
    const edgeWeight = clamp(Math.hypot(dx, dy), 0, 1.25);

    if (intensity < 0.35 && edgeWeight < 0.45 && rand() > 0.35) {
      continue;
    }

    const speckRadius =
      (0.55 + rand() * (0.85 + intensity * 0.85)) * (0.75 + edgeWeight * 0.35);
    const speckAlpha =
      (0.08 + intensity * 0.32) *
      (0.35 + edgeWeight * 0.65) *
      (0.4 + rand() * 0.6) *
      motionScale;

    ctx.fillStyle =
      rand() > 0.32
        ? `rgba(238, 249, 255, ${clamp(speckAlpha, 0, 0.55).toFixed(3)})`
        : `rgba(176, 214, 242, ${clamp(speckAlpha * 0.9, 0, 0.48).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, speckRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Delicate frosted gasket rim along window perimeter
  const rimAlpha = (0.14 + intensity * 0.36) * motionScale;
  ctx.strokeStyle = `rgba(226, 242, 255, ${rimAlpha.toFixed(3)})`;
  ctx.lineWidth = 6 + intensity * 12;
  ctx.strokeRect(0, 0, width, height);

  ctx.restore();
}

export interface WindowFrostCallbacks {
  onWipeProgress: (fraction: number) => void;
  onFractionDomUpdate?: (fraction: number) => void;
}

export class WindowFrostController {
  public readonly texture: THREE.CanvasTexture;

  private readonly outputCanvas: HTMLCanvasElement;
  private readonly baseCanvas: HTMLCanvasElement;
  private readonly maskCanvas: HTMLCanvasElement;
  private readonly outputCtx: CanvasRenderingContext2D;
  private readonly maskCtx: CanvasRenderingContext2D;

  private readonly grid = new Float32Array(GRID_TOTAL);
  private gridSum = 0;
  private wipedFraction = 0;
  private lastProgressEmit = 0;
  private crossedHintThreshold = false;

  private lastPoint: { x: number; y: number } | null = null;
  private lastWipeTimestamp = 0;
  private refogAccumMs = 0;
  private isPausedForClear = false;
  private clearFadeStart: number | null = null;

  private stopId: StopId;
  private intensity: number;
  private reducedMotion: boolean;
  private readonly callbacks: WindowFrostCallbacks;

  constructor(
    stopId: StopId,
    intensity: number,
    reducedMotion: boolean,
    callbacks: WindowFrostCallbacks
  ) {
    this.stopId = stopId;
    this.intensity = clamp(intensity, 0, 1);
    this.reducedMotion = reducedMotion;
    this.callbacks = callbacks;

    this.outputCanvas = document.createElement("canvas");
    this.outputCanvas.width = TEX_WIDTH;
    this.outputCanvas.height = TEX_HEIGHT;

    this.baseCanvas = document.createElement("canvas");
    this.baseCanvas.width = TEX_WIDTH;
    this.baseCanvas.height = TEX_HEIGHT;

    this.maskCanvas = document.createElement("canvas");
    this.maskCanvas.width = TEX_WIDTH;
    this.maskCanvas.height = TEX_HEIGHT;

    const outputCtx = this.outputCanvas.getContext("2d");
    const maskCtx = this.maskCanvas.getContext("2d");
    if (!outputCtx || !maskCtx) {
      throw new Error("2D canvas context unavailable for WindowFrostController");
    }
    this.outputCtx = outputCtx;
    this.maskCtx = maskCtx;

    this.texture = new THREE.CanvasTexture(this.outputCanvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;

    this.resetForStop(stopId, intensity, reducedMotion);
  }

  public getWipedFraction(): number {
    return this.wipedFraction;
  }

  public setReducedMotion(reduced: boolean): void {
    if (this.reducedMotion === reduced) return;
    this.reducedMotion = reduced;
    if (reduced && this.clearFadeStart !== null) {
      this.clearFadeStart = null;
      this.clearMaskCompletely();
      this.compositeOutput(0);
    }
    renderBaseFrostTexture(
      this.baseCanvas,
      this.stopId,
      this.intensity,
      this.reducedMotion
    );
    this.compositeOutput(this.isPausedForClear ? 0 : 1);
  }

  public resetForStop(
    stopId: StopId,
    intensity: number,
    reducedMotion: boolean
  ): void {
    this.stopId = stopId;
    this.intensity = clamp(intensity, 0, 1);
    this.reducedMotion = reducedMotion;
    this.isPausedForClear = false;
    this.clearFadeStart = null;
    this.lastPoint = null;
    this.refogAccumMs = 0;
    this.grid.fill(0);
    this.gridSum = 0;
    this.crossedHintThreshold = false;

    renderBaseFrostTexture(
      this.baseCanvas,
      this.stopId,
      this.intensity,
      this.reducedMotion
    );
    this.resetMaskToSolidFrost();
    this.compositeOutput(1);
    this.emitWipedFraction(0, true);
  }

  public clear(now = performance.now()): void {
    this.isPausedForClear = true;
    this.lastPoint = null;
    this.refogAccumMs = 0;
    this.grid.fill(1);
    this.gridSum = GRID_TOTAL;
    this.crossedHintThreshold = true;
    this.emitWipedFraction(1, true);

    if (this.reducedMotion) {
      this.clearFadeStart = null;
      this.clearMaskCompletely();
      this.compositeOutput(0);
    } else {
      this.clearFadeStart = now;
    }
  }

  public refog(): void {
    this.isPausedForClear = false;
    this.clearFadeStart = null;
    this.lastPoint = null;
    this.refogAccumMs = 0;
    this.grid.fill(0);
    this.gridSum = 0;
    this.crossedHintThreshold = false;

    this.resetMaskToSolidFrost();
    this.compositeOutput(1);
    this.emitWipedFraction(0, true);
  }

  public endStroke(): void {
    this.lastPoint = null;
  }

  /**
   * Wipes frost at Three.js UV coordinates (u in [0..1] left->right, v in [0..1] bottom->top).
   */
  public wipeAtUV(u: number, v: number, startNewStroke = false): void {
    if (this.isPausedForClear) {
      return;
    }

    const x = clamp(u, 0, 1) * TEX_WIDTH;
    const y = clamp(1 - v, 0, 1) * TEX_HEIGHT;
    const to = { x, y };
    const from = startNewStroke ? null : this.lastPoint;

    const brushRadius = clamp(TEX_WIDTH * 0.072, 56, 80);

    this.maskCtx.save();
    this.maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.maskCtx.globalCompositeOperation = "destination-out";

    if (!from) {
      this.stampBrushAt(to.x, to.y, brushRadius, 0.88);
    } else {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy);
      const stepSize = Math.max(6, brushRadius * 0.24);
      const steps = Math.max(1, Math.ceil(dist / stepSize));
      const coreStrength = steps > 1 ? 0.62 : 0.82;

      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const px = from.x + dx * t;
        const py = from.y + dy * t;
        this.stampBrushAt(px, py, brushRadius, coreStrength);
      }
    }

    this.maskCtx.restore();

    this.lastPoint = to;
    this.lastWipeTimestamp = performance.now();
    this.refogAccumMs = 0;

    this.compositeOutput(1);
    this.emitWipedFraction(this.gridSum / GRID_TOTAL, false);
  }

  /** Called every render frame with elapsed ms and current timestamp. */
  public update(dtMs: number, now: number): void {
    // 1. Smooth clear fade-out
    if (this.clearFadeStart !== null) {
      const elapsed = now - this.clearFadeStart;
      const progress = clamp(elapsed / CLEAR_FADE_DURATION_MS, 0, 1);
      if (progress >= 1) {
        this.clearFadeStart = null;
        this.clearMaskCompletely();
        this.compositeOutput(0);
      } else {
        this.compositeOutput(1 - progress * progress);
      }
      return;
    }

    // 2. Organic slow re-condensation after idle delay
    if (
      this.reducedMotion ||
      this.isPausedForClear ||
      this.gridSum <= 0.0001
    ) {
      return;
    }

    const idleMs = now - this.lastWipeTimestamp;
    if (idleMs < REFOG_IDLE_DELAY_MS) {
      return;
    }

    this.refogAccumMs += dtMs;
    if (this.refogAccumMs < REFOG_STEP_INTERVAL_MS) {
      return;
    }

    const steps = Math.min(
      3,
      Math.floor(this.refogAccumMs / REFOG_STEP_INTERVAL_MS)
    );
    this.refogAccumMs -= steps * REFOG_STEP_INTERVAL_MS;

    const stepAlpha = 1 - Math.pow(1 - REFOG_STEP_ALPHA, steps);

    this.maskCtx.save();
    this.maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.maskCtx.globalCompositeOperation = "source-over";
    this.maskCtx.fillStyle = `rgba(255, 255, 255, ${stepAlpha.toFixed(4)})`;
    this.maskCtx.fillRect(0, 0, TEX_WIDTH, TEX_HEIGHT);
    this.maskCtx.restore();

    const decay = 1 - stepAlpha;
    let sum = 0;
    let maxCell = 0;
    for (let i = 0; i < GRID_TOTAL; i += 1) {
      const decayed = this.grid[i] * decay;
      const next = decayed < 0.012 ? 0 : decayed;
      this.grid[i] = next;
      sum += next;
      if (next > maxCell) {
        maxCell = next;
      }
    }
    this.gridSum = sum;

    if (maxCell === 0) {
      this.resetMaskToSolidFrost();
      this.compositeOutput(1);
      this.emitWipedFraction(0, true);
    } else {
      this.compositeOutput(1);
      this.emitWipedFraction(sum / GRID_TOTAL, false);
    }
  }

  public dispose(): void {
    this.texture.dispose();
  }

  private stampBrushAt(
    x: number,
    y: number,
    brushRadius: number,
    coreStrength: number
  ): void {
    const grad = this.maskCtx.createRadialGradient(x, y, 0, x, y, brushRadius);
    grad.addColorStop(0, `rgba(0, 0, 0, ${coreStrength.toFixed(3)})`);
    grad.addColorStop(
      0.45,
      `rgba(0, 0, 0, ${(coreStrength * 0.78).toFixed(3)})`
    );
    grad.addColorStop(
      0.76,
      `rgba(0, 0, 0, ${(coreStrength * 0.28).toFixed(3)})`
    );
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");

    this.maskCtx.fillStyle = grad;
    this.maskCtx.beginPath();
    this.maskCtx.arc(x, y, brushRadius, 0, Math.PI * 2);
    this.maskCtx.fill();

    const cellW = TEX_WIDTH / GRID_COLS;
    const cellH = TEX_HEIGHT / GRID_ROWS;
    const minCol = Math.max(0, Math.floor((x - brushRadius) / cellW));
    const maxCol = Math.min(GRID_COLS - 1, Math.floor((x + brushRadius) / cellW));
    const minRow = Math.max(0, Math.floor((y - brushRadius) / cellH));
    const maxRow = Math.min(GRID_ROWS - 1, Math.floor((y + brushRadius) / cellH));

    let deltaSum = 0;
    for (let row = minRow; row <= maxRow; row += 1) {
      const cellCenterY = (row + 0.5) * cellH;
      const dy = cellCenterY - y;
      for (let col = minCol; col <= maxCol; col += 1) {
        const cellCenterX = (col + 0.5) * cellW;
        const dx = cellCenterX - x;
        const dist = Math.hypot(dx, dy);
        if (dist < brushRadius) {
          const idx = row * GRID_COLS + col;
          const prev = this.grid[idx];
          if (prev < 0.999) {
            const falloff = 1 - dist / brushRadius;
            const contrib = coreStrength * Math.pow(falloff, 0.85);
            const next = Math.min(1, prev + (1 - prev) * contrib);
            this.grid[idx] = next;
            deltaSum += next - prev;
          }
        }
      }
    }

    if (deltaSum > 0) {
      this.gridSum = Math.min(GRID_TOTAL, this.gridSum + deltaSum);
    }
  }

  private resetMaskToSolidFrost(): void {
    this.maskCtx.save();
    this.maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.maskCtx.globalCompositeOperation = "source-over";
    this.maskCtx.fillStyle = "#ffffff";
    this.maskCtx.fillRect(0, 0, TEX_WIDTH, TEX_HEIGHT);
    this.maskCtx.restore();
  }

  private clearMaskCompletely(): void {
    this.maskCtx.save();
    this.maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.maskCtx.clearRect(0, 0, TEX_WIDTH, TEX_HEIGHT);
    this.maskCtx.restore();
  }

  private compositeOutput(opacityMultiplier: number): void {
    this.outputCtx.save();
    this.outputCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.outputCtx.globalCompositeOperation = "source-over";
    this.outputCtx.clearRect(0, 0, TEX_WIDTH, TEX_HEIGHT);

    if (opacityMultiplier > 0.002) {
      this.outputCtx.globalAlpha = clamp(opacityMultiplier, 0, 1);
      this.outputCtx.drawImage(this.baseCanvas, 0, 0, TEX_WIDTH, TEX_HEIGHT);
      this.outputCtx.globalAlpha = 1;
      this.outputCtx.globalCompositeOperation = "destination-in";
      this.outputCtx.drawImage(this.maskCanvas, 0, 0, TEX_WIDTH, TEX_HEIGHT);
    }

    this.outputCtx.restore();
    this.texture.needsUpdate = true;
  }

  private emitWipedFraction(fraction: number, forceEmit: boolean): void {
    const clamped = clamp(fraction, 0, 1);
    this.wipedFraction = clamped;
    this.callbacks.onFractionDomUpdate?.(clamped);

    const now = performance.now();
    const crossedUp =
      !this.crossedHintThreshold && clamped > HINT_HIDE_THRESHOLD;
    if (crossedUp) {
      this.crossedHintThreshold = true;
    } else if (clamped <= 0.001) {
      this.crossedHintThreshold = false;
    }

    if (
      forceEmit ||
      crossedUp ||
      now - this.lastProgressEmit >= PROGRESS_THROTTLE_MS
    ) {
      this.lastProgressEmit = now;
      this.callbacks.onWipeProgress(clamped);
    }
  }
}
