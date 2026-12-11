import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { StopId } from "../data/routeStops";

export interface FrostWipeCanvasProps {
  stopId: StopId;
  intensity: number; // 0..1 calibrated stop frost intensity (e.g. Erzurum 0.95, Kars 0.82, Sivas 0.62, Kayseri 0.35, Erzincan 0.28, Ankara 0.12)
  clearSignal: number; // increment to clear all condensation cleanly
  refogSignal: number; // increment to restore full condensation cleanly
  onWipeProgress?: (wipedFraction: number) => void; // throttled callback (0..1) so parent can hide the hint pill once user wipes (> 0.06)
}

interface Point2D {
  x: number;
  y: number;
}

const MAX_DPR = 2;
const GRID_COLS = 16;
const GRID_ROWS = 9;
const GRID_TOTAL = GRID_COLS * GRID_ROWS;
const HINT_HIDE_THRESHOLD = 0.06;

const REFOG_IDLE_DELAY_MS = 2200;
const REFOG_STEP_INTERVAL_MS = 80;
// 0.032 alpha per 80ms step (~8 alpha levels on 8-bit canvas, avoiding rounding stall)
// restores ~95% condensation in ~7.5s and completes cleanly in ~9s.
const REFOG_STEP_ALPHA = 0.032;
const CLEAR_FADE_DURATION_MS = 220;
const PROGRESS_THROTTLE_MS = 85;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function prefersReducedMotionNow(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Deterministic string hash + Mulberry32 PRNG for stable frost crystal placement per stop. */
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
 * Layered cool mist + radial edge-weighted vignette + vapor clouds + micro-ice speckle grain.
 */
function renderFrostTexture(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  stopId: StopId,
  rawIntensity: number,
  reducedMotion: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || cssWidth <= 0 || cssHeight <= 0) {
    return;
  }

  const intensity = clamp(rawIntensity, 0, 1);
  const motionScale = reducedMotion ? 0.5 : 1;
  const rand = createSeededRandom(hashStopSeed(stopId));

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  // 1. Base cool winter mist wash (stronger at freezing stops, subtle breath mist at mild stops)
  const baseAlpha = (0.055 + Math.pow(intensity, 1.15) * 0.55) * motionScale;
  const verticalMist = ctx.createLinearGradient(0, 0, 0, cssHeight);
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
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  // 2. Soft elliptical radial vignette: thicker condensation near cold window frame edges,
  //    slightly thinner at dead center so the diorama underneath beckons invitingly.
  const edgeAlpha = (0.17 + Math.pow(intensity, 0.85) * 0.68) * motionScale;
  const cx = cssWidth * 0.5;
  const cy = cssHeight * 0.48;
  const aspectY = cssHeight / cssWidth;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, aspectY);
  const vignette = ctx.createRadialGradient(
    0,
    0,
    cssWidth * 0.14,
    0,
    0,
    cssWidth * 0.68
  );
  vignette.addColorStop(0, "rgba(214, 234, 250, 0)");
  vignette.addColorStop(
    0.48,
    `rgba(208, 230, 248, ${(edgeAlpha * 0.22).toFixed(3)})`
  );
  vignette.addColorStop(
    0.78,
    `rgba(202, 226, 246, ${(edgeAlpha * 0.66).toFixed(3)})`
  );
  vignette.addColorStop(1, `rgba(222, 240, 254, ${edgeAlpha.toFixed(3)})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(
    -cssWidth * 0.75,
    -cssWidth * 0.75,
    cssWidth * 1.5,
    cssWidth * 1.5
  );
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
      px = clamp(cx + Math.cos(angle) * cssWidth * radialDist, 0, cssWidth);
      py = clamp(cy + Math.sin(angle) * cssHeight * radialDist, 0, cssHeight);
    } else {
      px = rand() * cssWidth;
      py = rand() * cssHeight;
    }

    const radius = cssWidth * (0.09 + rand() * 0.16);
    const puffAlpha =
      (0.035 + intensity * 0.13) * (0.55 + rand() * 0.65) * motionScale;
    const isCoolBlue = rand() > 0.55;
    const rCol = isCoolBlue ? 186 : 228;
    const gCol = isCoolBlue ? 216 : 242;
    const bCol = isCoolBlue ? 240 : 254;

    const puff = ctx.createRadialGradient(px, py, 0, px, py, radius);
    puff.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${puffAlpha.toFixed(3)})`);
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
  const areaScale = clamp((cssWidth * cssHeight) / (960 * 540), 0.45, 1.35);
  const speckCount = Math.round((260 + intensity * 1100) * areaScale);

  for (let i = 0; i < speckCount; i += 1) {
    const sx = rand() * cssWidth;
    const sy = rand() * cssHeight;
    // Normalized radial distance from center (0 center .. ~1.4 corners)
    const dx = (sx - cx) / (cssWidth * 0.5);
    const dy = (sy - cy) / (cssHeight * 0.5);
    const edgeWeight = clamp(Math.hypot(dx, dy), 0, 1.25);

    // Keep mild stops strongly edge-biased so center stays crisp
    if (intensity < 0.35 && edgeWeight < 0.45 && rand() > 0.35) {
      continue;
    }

    const speckRadius =
      (0.45 + rand() * (0.75 + intensity * 0.8)) * (0.75 + edgeWeight * 0.35);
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

  // 5. Delicate frosted gasket rim along outer perimeter
  const rimAlpha = (0.12 + intensity * 0.34) * motionScale;
  ctx.strokeStyle = `rgba(226, 242, 255, ${rimAlpha.toFixed(3)})`;
  ctx.lineWidth = 4 + intensity * 8;
  ctx.strokeRect(0, 0, cssWidth, cssHeight);

  ctx.restore();
}

export function FrostWipeCanvas({
  stopId,
  intensity,
  clearSignal,
  refogSignal,
  onWipeProgress,
}: FrostWipeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const dimsRef = useRef({ cssWidth: 0, cssHeight: 0, pixelWidth: 0, pixelHeight: 0, dpr: 1 });
  const gridRef = useRef<Float32Array>(new Float32Array(GRID_TOTAL));
  const gridSumRef = useRef(0);
  const wipedFractionRef = useRef(0);
  const lastAttrValueRef = useRef("");
  const lastProgressEmitRef = useRef(0);
  const crossedHintThresholdRef = useRef(false);

  const isPointerActiveRef = useRef(false);
  const lastPointRef = useRef<Point2D | null>(null);
  const lastWipeTimestampRef = useRef(0);
  const refogAccumMsRef = useRef(0);
  const isPausedForClearRef = useRef(false);
  const clearFadeStartRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(prefersReducedMotionNow());

  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  const onWipeProgressRef = useRef(onWipeProgress);
  onWipeProgressRef.current = onWipeProgress;

  const stopIdRef = useRef(stopId);
  stopIdRef.current = stopId;
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  const prevClearSignalRef = useRef(clearSignal);
  const prevRefogSignalRef = useRef(refogSignal);
  const prevStopKeyRef = useRef(`${stopId}:${intensity}`);

  const ensureOffscreenCanvases = useCallback(() => {
    if (typeof document === "undefined") {
      return null;
    }
    if (!baseCanvasRef.current) {
      baseCanvasRef.current = document.createElement("canvas");
    }
    if (!maskCanvasRef.current) {
      maskCanvasRef.current = document.createElement("canvas");
    }
    return {
      baseCanvas: baseCanvasRef.current,
      maskCanvas: maskCanvasRef.current,
    };
  }, []);

  const stopAnimationLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastFrameTimeRef.current = 0;
  }, []);

  const syncWipedFraction = useCallback((fraction: number, forceEmit = false) => {
    const clamped = clamp(fraction, 0, 1);
    wipedFractionRef.current = clamped;

    const formatted = clamped.toFixed(3);
    if (canvasRef.current && formatted !== lastAttrValueRef.current) {
      canvasRef.current.setAttribute("data-wiped-fraction", formatted);
      lastAttrValueRef.current = formatted;
    }

    const now = performance.now();
    const crossedUp = !crossedHintThresholdRef.current && clamped > HINT_HIDE_THRESHOLD;
    if (crossedUp) {
      crossedHintThresholdRef.current = true;
    } else if (clamped <= 0.001) {
      crossedHintThresholdRef.current = false;
    }

    if (
      onWipeProgressRef.current &&
      (forceEmit || crossedUp || now - lastProgressEmitRef.current >= PROGRESS_THROTTLE_MS)
    ) {
      lastProgressEmitRef.current = now;
      onWipeProgressRef.current(clamped);
    }
  }, []);

  const compositeMainCanvas = useCallback((opacityMultiplier = 1) => {
    const mainCanvas = canvasRef.current;
    const baseCanvas = baseCanvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    const { pixelWidth, pixelHeight } = dimsRef.current;
    if (!mainCanvas || !baseCanvas || !maskCanvas || pixelWidth <= 0 || pixelHeight <= 0) {
      return;
    }

    const mainCtx = mainCanvas.getContext("2d");
    if (!mainCtx) {
      return;
    }

    mainCtx.save();
    mainCtx.setTransform(1, 0, 0, 1, 0, 0);
    mainCtx.globalCompositeOperation = "source-over";
    mainCtx.clearRect(0, 0, pixelWidth, pixelHeight);

    if (opacityMultiplier > 0.002) {
      mainCtx.globalAlpha = clamp(opacityMultiplier, 0, 1);
      mainCtx.drawImage(baseCanvas, 0, 0, pixelWidth, pixelHeight);
      mainCtx.globalAlpha = 1;
      mainCtx.globalCompositeOperation = "destination-in";
      mainCtx.drawImage(maskCanvas, 0, 0, pixelWidth, pixelHeight);
    }

    mainCtx.restore();
  }, []);

  const resetMaskToSolidFrost = useCallback(() => {
    const maskCanvas = maskCanvasRef.current;
    const { pixelWidth, pixelHeight } = dimsRef.current;
    if (!maskCanvas || pixelWidth <= 0 || pixelHeight <= 0) {
      return;
    }
    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) {
      return;
    }
    maskCtx.save();
    maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    maskCtx.globalCompositeOperation = "source-over";
    maskCtx.fillStyle = "#ffffff";
    maskCtx.fillRect(0, 0, pixelWidth, pixelHeight);
    maskCtx.restore();
  }, []);

  const clearMaskCompletely = useCallback(() => {
    const maskCanvas = maskCanvasRef.current;
    const { pixelWidth, pixelHeight } = dimsRef.current;
    if (!maskCanvas || pixelWidth <= 0 || pixelHeight <= 0) {
      return;
    }
    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) {
      return;
    }
    maskCtx.save();
    maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    maskCtx.clearRect(0, 0, pixelWidth, pixelHeight);
    maskCtx.restore();
  }, []);

  const tickRef = useRef<(now: number) => void>(() => {});

  const ensureAnimationLoop = useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }
    if (document.hidden || rafIdRef.current !== null) {
      return;
    }
    lastFrameTimeRef.current = performance.now();
    rafIdRef.current = window.requestAnimationFrame((t) => tickRef.current(t));
  }, []);

  tickRef.current = (now: number) => {
    rafIdRef.current = null;

    if (typeof document !== "undefined" && document.hidden) {
      lastFrameTimeRef.current = 0;
      return;
    }

    const dt = lastFrameTimeRef.current > 0 ? Math.min(100, Math.max(0, now - lastFrameTimeRef.current)) : 16;
    lastFrameTimeRef.current = now;

    // Case 1: Smooth clearSignal fade-out animation
    if (clearFadeStartRef.current !== null) {
      const elapsed = now - clearFadeStartRef.current;
      const progress = clamp(elapsed / CLEAR_FADE_DURATION_MS, 0, 1);
      if (progress >= 1) {
        clearFadeStartRef.current = null;
        clearMaskCompletely();
        compositeMainCanvas(0);
        return;
      }
      compositeMainCanvas(1 - progress * progress);
      rafIdRef.current = window.requestAnimationFrame((t) => tickRef.current(t));
      return;
    }

    // Case 2: Organic slow re-condensation (disabled under reduced-motion or after clearSignal)
    if (
      reducedMotionRef.current ||
      isPausedForClearRef.current ||
      gridSumRef.current <= 0.0001
    ) {
      return;
    }

    const idleMs = now - lastWipeTimestampRef.current;
    if (idleMs >= REFOG_IDLE_DELAY_MS) {
      refogAccumMsRef.current += dt;

      if (refogAccumMsRef.current >= REFOG_STEP_INTERVAL_MS) {
        const steps = Math.min(3, Math.floor(refogAccumMsRef.current / REFOG_STEP_INTERVAL_MS));
        refogAccumMsRef.current -= steps * REFOG_STEP_INTERVAL_MS;

        const stepAlpha = 1 - Math.pow(1 - REFOG_STEP_ALPHA, steps);
        const maskCanvas = maskCanvasRef.current;
        const { pixelWidth, pixelHeight } = dimsRef.current;

        if (maskCanvas && pixelWidth > 0 && pixelHeight > 0) {
          const maskCtx = maskCanvas.getContext("2d");
          if (maskCtx) {
            maskCtx.save();
            maskCtx.setTransform(1, 0, 0, 1, 0, 0);
            maskCtx.globalCompositeOperation = "source-over";
            maskCtx.fillStyle = `rgba(255, 255, 255, ${stepAlpha.toFixed(4)})`;
            maskCtx.fillRect(0, 0, pixelWidth, pixelHeight);
            maskCtx.restore();
          }
        }

        const grid = gridRef.current;
        const decay = 1 - stepAlpha;
        let sum = 0;
        let maxCell = 0;
        for (let i = 0; i < GRID_TOTAL; i += 1) {
          const decayed = grid[i] * decay;
          const next = decayed < 0.012 ? 0 : decayed;
          grid[i] = next;
          sum += next;
          if (next > maxCell) {
            maxCell = next;
          }
        }
        gridSumRef.current = sum;

        if (maxCell === 0) {
          // Condensation fully restored — snap mask opaque & halt rAF loop
          resetMaskToSolidFrost();
          compositeMainCanvas(1);
          syncWipedFraction(0, true);
          return;
        }

        compositeMainCanvas(1);
        syncWipedFraction(sum / GRID_TOTAL, false);
      }
    }

    rafIdRef.current = window.requestAnimationFrame((t) => tickRef.current(t));
  };

  /** Applies a single feathered destination-out brush stamp onto maskCanvas and updates O(1) coverage grid. */
  const stampBrushAt = useCallback(
    (
      maskCtx: CanvasRenderingContext2D,
      x: number,
      y: number,
      brushRadius: number,
      coreStrength: number,
      cssWidth: number,
      cssHeight: number
    ) => {
      const grad = maskCtx.createRadialGradient(x, y, 0, x, y, brushRadius);
      grad.addColorStop(0, `rgba(0, 0, 0, ${coreStrength.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(0, 0, 0, ${(coreStrength * 0.78).toFixed(3)})`);
      grad.addColorStop(0.76, `rgba(0, 0, 0, ${(coreStrength * 0.28).toFixed(3)})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      maskCtx.fillStyle = grad;
      maskCtx.beginPath();
      maskCtx.arc(x, y, brushRadius, 0, Math.PI * 2);
      maskCtx.fill();

      // Update lightweight 16x9 coverage grid without getImageData()
      const cellW = cssWidth / GRID_COLS;
      const cellH = cssHeight / GRID_ROWS;
      const minCol = Math.max(0, Math.floor((x - brushRadius) / cellW));
      const maxCol = Math.min(GRID_COLS - 1, Math.floor((x + brushRadius) / cellW));
      const minRow = Math.max(0, Math.floor((y - brushRadius) / cellH));
      const maxRow = Math.min(GRID_ROWS - 1, Math.floor((y + brushRadius) / cellH));

      const grid = gridRef.current;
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
            const prev = grid[idx];
            if (prev < 0.999) {
              const falloff = 1 - dist / brushRadius;
              const contrib = coreStrength * Math.pow(falloff, 0.85);
              const next = Math.min(1, prev + (1 - prev) * contrib);
              grid[idx] = next;
              deltaSum += next - prev;
            }
          }
        }
      }

      if (deltaSum > 0) {
        gridSumRef.current = Math.min(GRID_TOTAL, gridSumRef.current + deltaSum);
      }
    },
    []
  );

  const wipeSegment = useCallback(
    (from: Point2D | null, to: Point2D) => {
      if (isPausedForClearRef.current) {
        return;
      }

      const maskCanvas = maskCanvasRef.current;
      const { cssWidth, cssHeight, dpr } = dimsRef.current;
      if (!maskCanvas || cssWidth <= 0 || cssHeight <= 0) {
        return;
      }

      const maskCtx = maskCanvas.getContext("2d");
      if (!maskCtx) {
        return;
      }

      const brushRadius = clamp(cssWidth * 0.072, 52, 76);

      maskCtx.save();
      maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maskCtx.globalCompositeOperation = "destination-out";

      if (!from) {
        stampBrushAt(maskCtx, to.x, to.y, brushRadius, 0.88, cssWidth, cssHeight);
      } else {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.hypot(dx, dy);
        const stepSize = Math.max(5, brushRadius * 0.24);
        const steps = Math.max(1, Math.ceil(dist / stepSize));
        const coreStrength = steps > 1 ? 0.62 : 0.82;

        for (let s = 1; s <= steps; s += 1) {
          const t = s / steps;
          const px = from.x + dx * t;
          const py = from.y + dy * t;
          stampBrushAt(maskCtx, px, py, brushRadius, coreStrength, cssWidth, cssHeight);
        }
      }

      maskCtx.restore();

      compositeMainCanvas(1);
      lastWipeTimestampRef.current = performance.now();
      refogAccumMsRef.current = 0;

      syncWipedFraction(gridSumRef.current / GRID_TOTAL, false);

      if (!reducedMotionRef.current) {
        ensureAnimationLoop();
      }
    },
    [compositeMainCanvas, ensureAnimationLoop, stampBrushAt, syncWipedFraction]
  );

  const toCanvasPoint = useCallback((event: ReactPointerEvent<HTMLCanvasElement>): Point2D | null => {
    const canvas = canvasRef.current;
    const { cssWidth, cssHeight } = dimsRef.current;
    if (!canvas || cssWidth <= 0 || cssHeight <= 0) {
      return null;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    return {
      x: ((event.clientX - rect.left) / rect.width) * cssWidth,
      y: ((event.clientY - rect.top) / rect.height) * cssHeight,
    };
  }, []);

  const handlePointerEnter = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === "mouse") {
      lastPointRef.current = toCanvasPoint(event);
    }
  }, [toCanvasPoint]);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      const point = toCanvasPoint(event);
      if (!point) {
        return;
      }
      if (event.pointerType !== "mouse") {
        isPointerActiveRef.current = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic/unsupported pointers
        }
      }
      lastPointRef.current = point;
      wipeSegment(null, point);
    },
    [toCanvasPoint, wipeSegment]
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      const isMouse = event.pointerType === "mouse";
      if (!isMouse && !isPointerActiveRef.current) {
        return;
      }
      const point = toCanvasPoint(event);
      if (!point) {
        return;
      }
      wipeSegment(lastPointRef.current, point);
      lastPointRef.current = point;
    },
    [toCanvasPoint, wipeSegment]
  );

  const handlePointerEnd = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    isPointerActiveRef.current = false;
    lastPointRef.current = null;
    if (event.pointerType !== "mouse") {
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore capture release errors
      }
    }
  }, []);

  /** Synchronizes canvas dimensions with layout box and preserves existing wipe mask across resizes. */
  const resizeCanvases = useCallback(
    (preserveMask: boolean) => {
      const mainCanvas = canvasRef.current;
      const offscreen = ensureOffscreenCanvases();
      if (!mainCanvas || !offscreen) {
        return;
      }

      const cssWidth = mainCanvas.clientWidth;
      const cssHeight = mainCanvas.clientHeight;
      if (cssWidth <= 0 || cssHeight <= 0) {
        return;
      }

      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
      const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));

      const prev = dimsRef.current;
      const sizeChanged =
        prev.pixelWidth !== pixelWidth ||
        prev.pixelHeight !== pixelHeight ||
        prev.dpr !== dpr;

      let previousMaskSnapshot: HTMLCanvasElement | null = null;
      if (preserveMask && sizeChanged && prev.pixelWidth > 0 && prev.pixelHeight > 0) {
        previousMaskSnapshot = document.createElement("canvas");
        previousMaskSnapshot.width = prev.pixelWidth;
        previousMaskSnapshot.height = prev.pixelHeight;
        const snapCtx = previousMaskSnapshot.getContext("2d");
        snapCtx?.drawImage(offscreen.maskCanvas, 0, 0);
      }

      if (sizeChanged) {
        mainCanvas.width = pixelWidth;
        mainCanvas.height = pixelHeight;
        offscreen.baseCanvas.width = pixelWidth;
        offscreen.baseCanvas.height = pixelHeight;
        offscreen.maskCanvas.width = pixelWidth;
        offscreen.maskCanvas.height = pixelHeight;

        dimsRef.current = { cssWidth, cssHeight, pixelWidth, pixelHeight, dpr };
      }

      renderFrostTexture(
        offscreen.baseCanvas,
        cssWidth,
        cssHeight,
        dpr,
        stopIdRef.current,
        intensityRef.current,
        reducedMotionRef.current
      );

      if (previousMaskSnapshot) {
        const maskCtx = offscreen.maskCanvas.getContext("2d");
        if (maskCtx) {
          maskCtx.save();
          maskCtx.setTransform(1, 0, 0, 1, 0, 0);
          maskCtx.clearRect(0, 0, pixelWidth, pixelHeight);
          maskCtx.drawImage(previousMaskSnapshot, 0, 0, pixelWidth, pixelHeight);
          maskCtx.restore();
        }
      } else if (!preserveMask || sizeChanged) {
        if (isPausedForClearRef.current) {
          clearMaskCompletely();
        } else {
          resetMaskToSolidFrost();
        }
      }

      compositeMainCanvas(isPausedForClearRef.current ? 0 : 1);
    },
    [clearMaskCompletely, compositeMainCanvas, ensureOffscreenCanvases, resetMaskToSolidFrost]
  );

  // Initialize canvas sizing, ResizeObserver, visibilitychange, and reduced-motion listener
  useLayoutEffect(() => {
    const mainCanvas = canvasRef.current;
    if (!mainCanvas) {
      return;
    }

    // Ensure attribute is present before first paint
    mainCanvas.setAttribute("data-wiped-fraction", wipedFractionRef.current.toFixed(3));
    lastAttrValueRef.current = wipedFractionRef.current.toFixed(3);

    resizeCanvases(false);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            resizeCanvases(true);
          })
        : null;
    observer?.observe(mainCanvas);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopAnimationLoop();
      } else if (
        clearFadeStartRef.current !== null ||
        (!reducedMotionRef.current &&
          !isPausedForClearRef.current &&
          gridSumRef.current > 0.0001)
      ) {
        ensureAnimationLoop();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches;
      if (event.matches) {
        clearFadeStartRef.current = null;
        stopAnimationLoop();
      } else if (!isPausedForClearRef.current && gridSumRef.current > 0.0001) {
        lastWipeTimestampRef.current = performance.now();
        ensureAnimationLoop();
      }
      // Re-render base frost texture at updated reduced-motion opacity while preserving mask
      const offscreen = ensureOffscreenCanvases();
      const { cssWidth, cssHeight, dpr } = dimsRef.current;
      if (offscreen && cssWidth > 0 && cssHeight > 0) {
        renderFrostTexture(
          offscreen.baseCanvas,
          cssWidth,
          cssHeight,
          dpr,
          stopIdRef.current,
          intensityRef.current,
          reducedMotionRef.current
        );
        compositeMainCanvas(isPausedForClearRef.current ? 0 : 1);
      }
    };

    mediaQuery?.addEventListener?.("change", handleReducedMotionChange);

    return () => {
      stopAnimationLoop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      mediaQuery?.removeEventListener?.("change", handleReducedMotionChange);
    };
  }, [
    compositeMainCanvas,
    ensureAnimationLoop,
    ensureOffscreenCanvases,
    resizeCanvases,
    stopAnimationLoop,
  ]);

  // Reset condensation cleanly whenever stopId or intensity changes after initial mount
  useEffect(() => {
    const nextKey = `${stopId}:${intensity}`;
    if (nextKey === prevStopKeyRef.current) {
      return;
    }
    prevStopKeyRef.current = nextKey;

    stopAnimationLoop();
    clearFadeStartRef.current = null;
    isPausedForClearRef.current = false;
    lastPointRef.current = null;
    isPointerActiveRef.current = false;
    refogAccumMsRef.current = 0;

    gridRef.current.fill(0);
    gridSumRef.current = 0;
    crossedHintThresholdRef.current = false;

    resizeCanvases(false);
    syncWipedFraction(0, true);
  }, [stopId, intensity, resizeCanvases, stopAnimationLoop, syncWipedFraction]);

  // Handle clearSignal increments: smoothly clear glass and pause re-fogging
  useEffect(() => {
    if (clearSignal === prevClearSignalRef.current) {
      return;
    }
    prevClearSignalRef.current = clearSignal;

    isPausedForClearRef.current = true;
    lastPointRef.current = null;
    refogAccumMsRef.current = 0;

    gridRef.current.fill(1);
    gridSumRef.current = GRID_TOTAL;
    syncWipedFraction(1, true);

    if (reducedMotionRef.current) {
      stopAnimationLoop();
      clearFadeStartRef.current = null;
      clearMaskCompletely();
      compositeMainCanvas(0);
      return;
    }

    clearFadeStartRef.current = performance.now();
    ensureAnimationLoop();
  }, [
    clearSignal,
    clearMaskCompletely,
    compositeMainCanvas,
    ensureAnimationLoop,
    stopAnimationLoop,
    syncWipedFraction,
  ]);

  // Handle refogSignal increments: restore full condensation immediately
  useEffect(() => {
    if (refogSignal === prevRefogSignalRef.current) {
      return;
    }
    prevRefogSignalRef.current = refogSignal;

    stopAnimationLoop();
    clearFadeStartRef.current = null;
    isPausedForClearRef.current = false;
    lastPointRef.current = null;
    refogAccumMsRef.current = 0;

    gridRef.current.fill(0);
    gridSumRef.current = 0;
    crossedHintThresholdRef.current = false;

    resetMaskToSolidFrost();
    compositeMainCanvas(1);
    syncWipedFraction(0, true);
  }, [
    refogSignal,
    compositeMainCanvas,
    resetMaskToSolidFrost,
    stopAnimationLoop,
    syncWipedFraction,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-frost-wipe-canvas={stopId}
      onPointerEnter={handlePointerEnter}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      className="absolute inset-0 z-[8] h-full w-full cursor-pointer touch-none select-none"
    />
  );
}
