import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type RefObject,
} from "react";

export type WeatherRegime =
  | "calm"
  | "flurries"
  | "squall"
  | "sheltered"
  | "blizzard"
  | "heavy-dusk";

export interface SnowCanvasHandle {
  setProgress: (progress: number) => void;
}

interface SnowCanvasProps {
  activeStopIndex: number;
  enabled: boolean;
  scrollVelocityRef: RefObject<number>;
}

interface SnowParticle {
  x: number;
  y: number;
  radius: number;
  baseSpeedY: number;
  baseDriftX: number;
  phase: number;
  phaseSpeed: number;
  alpha: number;
  layer: 0 | 1 | 2;
  streakBias: number; // 0..1 per-particle variation for blending flakes & streaks
}

interface StopWeatherProfile {
  regime: WeatherRegime;
  density: number; // fraction of pool active (0..1)
  wind: number; // horizontal wind drift multiplier
  speed: number; // vertical fall speed multiplier
  gustAmp: number; // live oscillating wind gust amplitude
  streakFactor: number; // 0 = calm round flakes, 1 = full slanted blizzard streaks
}

interface InterpolatedWeather {
  regime: WeatherRegime;
  density: number;
  wind: number;
  speed: number;
  gustAmp: number;
  streakFactor: number;
}

/**
 * Dramatic 6-stop Anatolian winter weather curve:
 * 0 Ankara   (calm)       -> gentle twilight flakes
 * 1 Kayseri  (flurries)   -> crisp diagonal midnight steppe flurries
 * 2 Sivas    (squall)     -> harsh predawn plateau freezing squall
 * 3 Erzincan (sheltered)  -> noticeable easing inside sheltered Karasu Canyon
 * 4 Erzurum  (blizzard)   -> full 1,890 m Palandöken summit blizzard
 * 5 Kars     (heavy-dusk) -> lush, heavy atmospheric dusk snowfall
 */
const STOP_WEATHER_PROFILES: readonly StopWeatherProfile[] = [
  {
    regime: "calm",
    density: 0.28,
    wind: 0.22,
    speed: 0.52,
    gustAmp: 0.12,
    streakFactor: 0.0,
  },
  {
    regime: "flurries",
    density: 0.56,
    wind: 1.65,
    speed: 1.12,
    gustAmp: 0.48,
    streakFactor: 0.24,
  },
  {
    regime: "squall",
    density: 0.9,
    wind: 3.2,
    speed: 1.8,
    gustAmp: 0.95,
    streakFactor: 0.68,
  },
  {
    regime: "sheltered",
    density: 0.24,
    wind: 0.16,
    speed: 0.45,
    gustAmp: 0.08,
    streakFactor: 0.0,
  },
  {
    regime: "blizzard",
    density: 1.0,
    wind: 4.3,
    speed: 2.4,
    gustAmp: 1.3,
    streakFactor: 1.0,
  },
  {
    regime: "heavy-dusk",
    density: 0.78,
    wind: 0.95,
    speed: 1.02,
    gustAmp: 0.26,
    streakFactor: 0.12,
  },
];

const DESKTOP_POOL_SIZE = 155;
const MOBILE_POOL_SIZE = 68;
const LAST_STOP_INDEX = STOP_WEATHER_PROFILES.length - 1;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function stopIndexToProgress(stopIndex: number): number {
  const clampedIdx = Math.max(0, Math.min(LAST_STOP_INDEX, stopIndex));
  return LAST_STOP_INDEX > 0 ? clampedIdx / LAST_STOP_INDEX : 0;
}

function sampleWeatherCurve(
  rawProgress: number,
  out: InterpolatedWeather
): void {
  const progress = clamp01(rawProgress);
  const scaled = progress * LAST_STOP_INDEX;
  const idxA = Math.min(LAST_STOP_INDEX - 1, Math.floor(scaled));
  const idxB = idxA + 1;
  const rawT = scaled - idxA;
  // Smoothstep easing gives each stop a broad, unmistakable weather signature
  const t = rawT * rawT * (3 - 2 * rawT);

  const a = STOP_WEATHER_PROFILES[idxA];
  const b = STOP_WEATHER_PROFILES[idxB];

  out.regime =
    STOP_WEATHER_PROFILES[Math.min(LAST_STOP_INDEX, Math.round(scaled))].regime;
  out.density = a.density + (b.density - a.density) * t;
  out.wind = a.wind + (b.wind - a.wind) * t;
  out.speed = a.speed + (b.speed - a.speed) * t;
  out.gustAmp = a.gustAmp + (b.gustAmp - a.gustAmp) * t;
  out.streakFactor = a.streakFactor + (b.streakFactor - a.streakFactor) * t;
}

function createParticlePool(
  count: number,
  width: number,
  height: number
): SnowParticle[] {
  const pool = new Array<SnowParticle>(count);
  for (let i = 0; i < count; i++) {
    const roll = i / count;
    const layer: 0 | 1 | 2 = roll < 0.44 ? 0 : roll < 0.82 ? 1 : 2;

    const radius =
      layer === 0
        ? 0.85 + Math.random() * 0.7
        : layer === 1
          ? 1.55 + Math.random() * 1.15
          : 2.75 + Math.random() * 1.55;

    const baseSpeedY =
      layer === 0
        ? 22 + Math.random() * 16
        : layer === 1
          ? 42 + Math.random() * 26
          : 64 + Math.random() * 32;

    const baseDriftX =
      layer === 0
        ? 16 + Math.random() * 11
        : layer === 1
          ? 28 + Math.random() * 18
          : 44 + Math.random() * 22;

    const alpha =
      layer === 0
        ? 0.24 + Math.random() * 0.18
        : layer === 1
          ? 0.38 + Math.random() * 0.24
          : 0.24 + Math.random() * 0.2;

    pool[i] = {
      x: Math.random() * width,
      y: Math.random() * height,
      radius,
      baseSpeedY,
      baseDriftX,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.5 + Math.random() * 0.85,
      alpha,
      layer,
      streakBias: Math.random(),
    };
  }
  return pool;
}

export const SnowCanvas = forwardRef<SnowCanvasHandle, SnowCanvasProps>(
  function SnowCanvas({ activeStopIndex, enabled, scrollVelocityRef }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const targetProgressRef = useRef<number>(
      stopIndexToProgress(activeStopIndex)
    );
    const lastProgressSetAtRef = useRef<number>(0);

    useImperativeHandle(
      ref,
      () => ({
        setProgress: (progress: number) => {
          targetProgressRef.current = clamp01(progress);
          lastProgressSetAtRef.current = performance.now();
        },
      }),
      []
    );

    // Sync cleanly when jumping directly to a station or before ScrollTrigger fires
    useEffect(() => {
      const elapsedSinceScrollProgress =
        performance.now() - lastProgressSetAtRef.current;
      if (elapsedSinceScrollProgress > 120) {
        targetProgressRef.current = stopIndexToProgress(activeStopIndex);
      }
    }, [activeStopIndex]);

    useEffect(() => {
      if (!enabled) {
        return;
      }

      const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (mediaQuery.matches) {
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return;
      }

      let width = window.innerWidth;
      let height = window.innerHeight;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);

      const configureSize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      configureSize();

      const poolSize = width >= 1024 ? DESKTOP_POOL_SIZE : MOBILE_POOL_SIZE;
      const particles = createParticlePool(poolSize, width, height);

      // Single reusable scratch struct (zero per-frame allocations)
      const targetWeather: InterpolatedWeather = {
        regime: "calm",
        density: 0.28,
        wind: 0.22,
        speed: 0.52,
        gustAmp: 0.12,
        streakFactor: 0.0,
      };
      sampleWeatherCurve(targetProgressRef.current, targetWeather);

      let curDensity = targetWeather.density;
      let curWind = targetWeather.wind;
      let curSpeed = targetWeather.speed;
      let curGustAmp = targetWeather.gustAmp;
      let curStreakFactor = targetWeather.streakFactor;

      let lastAttrRegime = "";
      let lastAttrDensity = "";
      let lastAttrWind = "";
      let lastAttrSpeed = "";

      const syncWeatherAttributes = (
        regime: WeatherRegime,
        density: number,
        wind: number,
        speed: number
      ) => {
        const densityStr = density.toFixed(2);
        const windStr = wind.toFixed(2);
        const speedStr = speed.toFixed(2);

        if (regime !== lastAttrRegime) {
          canvas.setAttribute("data-weather-regime", regime);
          lastAttrRegime = regime;
        }
        if (densityStr !== lastAttrDensity) {
          canvas.setAttribute("data-snow-density", densityStr);
          lastAttrDensity = densityStr;
        }
        if (windStr !== lastAttrWind) {
          canvas.setAttribute("data-snow-wind", windStr);
          lastAttrWind = windStr;
        }
        if (speedStr !== lastAttrSpeed) {
          canvas.setAttribute("data-snow-speed", speedStr);
          lastAttrSpeed = speedStr;
        }
      };

      // Populate initial attributes immediately on mount
      syncWeatherAttributes(
        targetWeather.regime,
        curDensity,
        curWind,
        curSpeed
      );

      let rafId = 0;
      let lastTime = performance.now();
      let gustClock = 0;
      let isPaused = document.hidden;

      const renderFrame = (now: number) => {
        if (isPaused) {
          rafId = 0;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        gustClock += dt;

        sampleWeatherCurve(targetProgressRef.current, targetWeather);

        // Smooth exponential easing toward current scroll weather target
        const lerpRate = 1 - Math.exp(-8 * dt);
        curDensity += (targetWeather.density - curDensity) * lerpRate;
        curWind += (targetWeather.wind - curWind) * lerpRate;
        curSpeed += (targetWeather.speed - curSpeed) * lerpRate;
        curGustAmp += (targetWeather.gustAmp - curGustAmp) * lerpRate;
        curStreakFactor +=
          (targetWeather.streakFactor - curStreakFactor) * lerpRate;

        syncWeatherAttributes(
          targetWeather.regime,
          curDensity,
          curWind,
          curSpeed
        );

        // Live multi-frequency oscillating wind gust wave
        const gustWave =
          Math.sin(gustClock * 0.9) * 0.55 +
          Math.sin(gustClock * 2.25 + 1.15) * 0.3 +
          Math.sin(gustClock * 3.85 + 2.4) * 0.15;
        const effectiveWind = Math.max(
          0.06,
          curWind + gustWave * curGustAmp
        );

        // Subtle horizontal shear coupled to Lenis scroll velocity
        const rawVelocity = scrollVelocityRef.current ?? 0;
        const velocityShear = Math.max(-44, Math.min(44, rawVelocity * 0.45));

        const activeCount = Math.max(
          10,
          Math.round(particles.length * curDensity)
        );
        const renderStreaks = curStreakFactor > 0.15;
        const streakIntensity = renderStreaks
          ? Math.min(1, (curStreakFactor - 0.15) / 0.85)
          : 0;
        const stormAlphaBoost = 1 + curStreakFactor * 0.28;

        ctx.clearRect(0, 0, width, height);
        if (renderStreaks) {
          ctx.lineCap = "round";
        }

        for (let i = 0; i < activeCount; i++) {
          const p = particles[i];
          p.phase += p.phaseSpeed * dt;

          // Calm/sheltered zones sway softly; harsher winds flatten sway into cross-gusts
          const swayDamping = Math.max(0.25, 1 - curStreakFactor * 0.65);
          const sway = Math.sin(p.phase) * (11 + p.layer * 7) * swayDamping;
          const gustLocal =
            1 + Math.sin(gustClock * 1.7 + p.phase) * 0.14 * curStreakFactor;

          const vx =
            p.baseDriftX * effectiveWind * gustLocal +
            sway -
            velocityShear * (0.35 + p.layer * 0.32);
          const vy =
            p.baseSpeedY * curSpeed * (0.94 + gustLocal * 0.06) +
            Math.abs(velocityShear) * 0.24;

          p.x += vx * dt;
          p.y += vy * dt;

          if (p.y > height + 16) {
            p.y = -16;
            p.x = Math.random() * width;
          }
          if (p.x > width + 24) {
            p.x = -24;
          } else if (p.x < -24) {
            p.x = width + 24;
          }

          const finalAlpha = Math.min(0.88, p.alpha * stormAlphaBoost);

          // Blend slanted wind-whipped snow streaks with crisp flakes in squall/blizzard zones
          const drawAsStreak =
            renderStreaks &&
            (p.layer >= 1 || p.streakBias < streakIntensity * 0.72);

          if (drawAsStreak) {
            const trailSec =
              (0.022 + streakIntensity * 0.044) * (0.68 + p.layer * 0.32);
            let dx = vx * trailSec;
            let dy = vy * trailSec;
            const len = Math.hypot(dx, dy);
            const maxStreakLen = 14 + streakIntensity * 22 + p.layer * 4;
            if (len > maxStreakLen && len > 0) {
              const scale = maxStreakLen / len;
              dx *= scale;
              dy *= scale;
            }

            const streakAlpha = Math.min(
              0.86,
              finalAlpha * (0.72 + streakIntensity * 0.3)
            );
            ctx.beginPath();
            ctx.moveTo(p.x - dx, p.y - dy);
            ctx.lineTo(p.x, p.y);
            ctx.strokeStyle =
              p.layer === 2
                ? `rgba(234, 244, 255, ${streakAlpha.toFixed(3)})`
                : `rgba(244, 248, 255, ${streakAlpha.toFixed(3)})`;
            ctx.lineWidth = Math.max(
              0.9,
              p.radius * (0.68 + streakIntensity * 0.24)
            );
            ctx.stroke();

            // Subtle bright leading snow core on larger streaks
            if (p.layer >= 1 && streakIntensity < 0.92) {
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(246, 250, 255, ${(finalAlpha * 0.75).toFixed(3)})`;
              ctx.fill();
            }
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle =
              p.layer === 2
                ? `rgba(236, 244, 255, ${finalAlpha.toFixed(3)})`
                : `rgba(242, 246, 252, ${finalAlpha.toFixed(3)})`;
            ctx.fill();
          }
        }

        rafId = requestAnimationFrame(renderFrame);
      };

      const handleVisibilityChange = () => {
        isPaused = document.hidden;
        if (!isPaused && rafId === 0) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      const handleResize = () => {
        configureSize();
        for (let i = 0; i < particles.length; i++) {
          if (particles[i].x > width) particles[i].x = Math.random() * width;
          if (particles[i].y > height) particles[i].y = Math.random() * height;
        }
      };

      const handleMotionChange = (e: MediaQueryListEvent) => {
        if (e.matches) {
          isPaused = true;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          ctx.clearRect(0, 0, width, height);
        } else if (!document.hidden && rafId === 0) {
          isPaused = false;
          lastTime = performance.now();
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("resize", handleResize);
      mediaQuery.addEventListener("change", handleMotionChange);

      if (!isPaused) {
        rafId = requestAnimationFrame(renderFrame);
      }

      return () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
        }
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
        window.removeEventListener("resize", handleResize);
        mediaQuery.removeEventListener("change", handleMotionChange);
        ctx.clearRect(0, 0, width, height);
      };
    }, [enabled, scrollVelocityRef]);

    if (!enabled) {
      return null;
    }

    return (
      <canvas
        ref={canvasRef}
        data-snow-canvas
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
      />
    );
  }
);
