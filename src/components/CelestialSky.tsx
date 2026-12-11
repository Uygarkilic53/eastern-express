import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

export interface CelestialSkyHandle {
  setProgress: (progress: number) => void;
}

export interface CelestialSkyProps {
  activeStopIndex: number;
}

interface StarPoint {
  id: number;
  x: number;
  y: number;
  r: number;
  opacity: number;
  color: string;
  sparkle: boolean;
  twinkleDuration: number;
  twinkleDelay: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Piecewise smooth interpolation across [progress, value] keyframes.
 */
function sampleCurve(
  progress: number,
  points: readonly (readonly [number, number])[]
): number {
  const p = clamp01(progress);
  if (p <= points[0][0]) return points[0][1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (p <= x1) {
      const t = smoothstep(x0, x1, p);
      return y0 + (y1 - y0) * t;
    }
  }
  return points[points.length - 1][1];
}

// Starfield visibility curve across the 26-hour Ankara -> Kars journey:
// Ankara dusk (0.0 -> 0.22) -> Midnight Kayseri..Sivas (0.18..0.48 -> ~0.85)
// -> Erzincan morning..Erzurum midday (0.55..0.84 -> 0.04) -> Kars dusk (0.88..1.0 -> 0.42)
const STAR_OPACITY_CURVE: readonly (readonly [number, number])[] = [
  [0.0, 0.22],
  [0.12, 0.56],
  [0.18, 0.82],
  [0.34, 0.88],
  [0.48, 0.78],
  [0.55, 0.08],
  [0.62, 0.04],
  [0.84, 0.04],
  [0.88, 0.36],
  [1.0, 0.42],
];

// Faint moon glow curve during the midnight Kayseri -> predawn Sivas stretch
const MOON_OPACITY_CURVE: readonly (readonly [number, number])[] = [
  [0.0, 0.0],
  [0.14, 0.12],
  [0.22, 0.74],
  [0.38, 0.82],
  [0.48, 0.52],
  [0.56, 0.0],
  [1.0, 0.0],
];

// Horizon twilight/dawn/dusk celestial glow curves
const ANKARA_DUSK_CURVE: readonly (readonly [number, number])[] = [
  [0.0, 0.34],
  [0.14, 0.08],
  [0.24, 0.0],
  [1.0, 0.0],
];

const DAWN_HORIZON_CURVE: readonly (readonly [number, number])[] = [
  [0.0, 0.0],
  [0.36, 0.0],
  [0.48, 0.34],
  [0.58, 0.28],
  [0.7, 0.08],
  [0.82, 0.0],
  [1.0, 0.0],
];

const KARS_TWILIGHT_CURVE: readonly (readonly [number, number])[] = [
  [0.0, 0.0],
  [0.82, 0.0],
  [0.9, 0.36],
  [1.0, 0.46],
];

const STAR_COLORS = [
  "#F4F7FF",
  "#DCEBFF",
  "#EBF2FF",
  "#FFE9C7",
  "#CDE2FF",
] as const;

// Deterministic Anatolian winter star catalog (zero Math.random hydration mismatch)
const WINTER_STARS: readonly StarPoint[] = Array.from({ length: 76 }, (_, idx) => {
  // Linear congruential generator seeded per star index
  const s1 = ((idx * 1664525 + 1013904223) >>> 0) / 4294967296;
  const s2 = (((idx + 37) * 22695477 + 1) >>> 0) / 4294967296;
  const s3 = (((idx + 91) * 1103515245 + 12345) >>> 0) / 4294967296;
  const s4 = (((idx + 17) * 69069 + 1) >>> 0) / 4294967296;

  // Concentrate most stars in the upper 72% sky band
  const x = Math.round((24 + s1 * 1392) * 10) / 10;
  const y = Math.round((16 + Math.pow(s2, 1.18) * 620) * 10) / 10;
  const sparkle = idx % 15 === 3;
  const r = sparkle
    ? 1.55 + s3 * 0.4
    : 0.55 + Math.pow(s3, 1.6) * 1.15;

  return {
    id: idx,
    x,
    y,
    r: Math.round(r * 100) / 100,
    opacity: Math.round((0.36 + s4 * 0.62) * 100) / 100,
    color: STAR_COLORS[idx % STAR_COLORS.length],
    sparkle,
    twinkleDuration: Math.round((4.2 + s3 * 5.2) * 10) / 10,
    twinkleDelay: Math.round((s4 * 6.0) * 10) / 10,
  };
});

export const CelestialSky = forwardRef<CelestialSkyHandle, CelestialSkyProps>(
  function CelestialSky({ activeStopIndex }, ref) {
    const starLayerRef = useRef<HTMLDivElement>(null);
    const moonLayerRef = useRef<HTMLDivElement>(null);
    const ankaraDuskRef = useRef<HTMLDivElement>(null);
    const dawnHorizonRef = useRef<HTMLDivElement>(null);
    const karsTwilightRef = useRef<HTMLDivElement>(null);
    const reducedMotionRef = useRef<boolean>(false);

    const applyProgress = useCallback((rawProgress: number) => {
      const p = clamp01(rawProgress);
      const starOpacity = sampleCurve(p, STAR_OPACITY_CURVE);
      const moonOpacity = sampleCurve(p, MOON_OPACITY_CURVE);
      const ankaraDuskOpacity = sampleCurve(p, ANKARA_DUSK_CURVE);
      const dawnHorizonOpacity = sampleCurve(p, DAWN_HORIZON_CURVE);
      const karsTwilightOpacity = sampleCurve(p, KARS_TWILIGHT_CURVE);

      if (starLayerRef.current) {
        starLayerRef.current.style.opacity = starOpacity.toFixed(3);
        if (!reducedMotionRef.current) {
          const driftX = -p * 26;
          const driftY = -p * 14;
          starLayerRef.current.style.transform = `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0)`;
        }
      }

      if (moonLayerRef.current) {
        moonLayerRef.current.style.opacity = moonOpacity.toFixed(3);
        if (!reducedMotionRef.current) {
          // Gentle moon arc across the upper-right midnight sky (progress 0.14..0.52)
          const arcT = clamp01((p - 0.14) / 0.38);
          const moonX = (arcT - 0.5) * -54;
          const moonY = Math.sin(arcT * Math.PI) * -22;
          moonLayerRef.current.style.transform = `translate3d(${moonX.toFixed(2)}px, ${moonY.toFixed(2)}px, 0)`;
        }
      }

      if (ankaraDuskRef.current) {
        ankaraDuskRef.current.style.opacity = ankaraDuskOpacity.toFixed(3);
      }
      if (dawnHorizonRef.current) {
        dawnHorizonRef.current.style.opacity = dawnHorizonOpacity.toFixed(3);
      }
      if (karsTwilightRef.current) {
        karsTwilightRef.current.style.opacity = karsTwilightOpacity.toFixed(3);
      }
    }, []);

    useEffect(() => {
      const mql =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function"
          ? window.matchMedia("(prefers-reduced-motion: reduce)")
          : null;

      reducedMotionRef.current = mql ? mql.matches : false;
      applyProgress(0);

      if (!mql) return;
      const handleChange = (e: MediaQueryListEvent) => {
        reducedMotionRef.current = e.matches;
        if (e.matches) {
          if (starLayerRef.current) {
            starLayerRef.current.style.transform = "translate3d(0, 0, 0)";
          }
          if (moonLayerRef.current) {
            moonLayerRef.current.style.transform = "translate3d(0, 0, 0)";
          }
        }
      };

      mql.addEventListener("change", handleChange);
      return () => mql.removeEventListener("change", handleChange);
    }, [applyProgress]);

    useImperativeHandle(
      ref,
      () => ({
        setProgress: (progress: number) => {
          applyProgress(progress);
        },
      }),
      [applyProgress]
    );

    return (
      <div
        data-celestial-sky
        data-active-stop={activeStopIndex}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
      >
        {/* Horizon Celestial Glow Bands (compositor opacity-only layers) */}
        <div
          ref={ankaraDuskRef}
          className="absolute inset-0 will-change-[opacity]"
          style={{
            opacity: 0.34,
            background:
              "radial-gradient(75% 42% at 50% 0%, rgba(224, 159, 62, 0.14) 0%, rgba(44, 62, 102, 0.12) 48%, transparent 82%)",
          }}
        />

        <div
          ref={dawnHorizonRef}
          className="absolute inset-0 will-change-[opacity]"
          style={{
            opacity: 0,
            background:
              "radial-gradient(88% 48% at 72% 10%, rgba(110, 193, 214, 0.18) 0%, rgba(226, 154, 134, 0.12) 44%, transparent 78%)",
          }}
        />

        <div
          ref={karsTwilightRef}
          className="absolute inset-0 will-change-[opacity]"
          style={{
            opacity: 0,
            background:
              "radial-gradient(82% 46% at 58% 4%, rgba(164, 72, 114, 0.22) 0%, rgba(214, 90, 98, 0.14) 46%, transparent 80%)",
          }}
        />

        {/* Faint Winter Moon Halo (active during midnight Kayseri -> predawn Sivas) */}
        <div
          ref={moonLayerRef}
          className="absolute top-[7%] right-[14%] h-44 w-44 will-change-[transform,opacity] sm:top-[8%] sm:right-[18%] sm:h-56 sm:w-56"
          style={{ opacity: 0 }}
        >
          <div
            className="h-full w-full rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(224, 238, 255, 0.26) 0%, rgba(166, 200, 238, 0.1) 34%, transparent 70%)",
            }}
          />
          <svg
            viewBox="0 0 48 48"
            className="absolute top-1/2 left-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 opacity-75"
          >
            <path
              d="M 27.5 11.2 A 12.5 12.5 0 1 0 36.8 32.4 A 10.2 10.2 0 1 1 27.5 11.2 Z"
              fill="#EAF3FF"
            />
          </svg>
        </div>

        {/* Anatolian Winter Starfield SVG */}
        <div
          ref={starLayerRef}
          data-celestial-stars
          className="absolute -inset-8 will-change-[transform,opacity]"
          style={{ opacity: 0.22 }}
        >
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          >
            <defs>
              <style>{`
                @keyframes celestial-star-twinkle {
                  0%, 100% { opacity: 0.42; }
                  50% { opacity: 1; }
                }
                .celestial-star-twinkle {
                  animation: celestial-star-twinkle var(--twinkle-dur, 6s) ease-in-out var(--twinkle-delay, 0s) infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                  .celestial-star-twinkle {
                    animation: none !important;
                  }
                }
              `}</style>
            </defs>

            {WINTER_STARS.map((star) => (
              <g
                key={star.id}
                className={star.id % 3 === 0 ? "celestial-star-twinkle" : undefined}
                style={
                  star.id % 3 === 0
                    ? ({
                        "--twinkle-dur": `${star.twinkleDuration}s`,
                        "--twinkle-delay": `${star.twinkleDelay}s`,
                      } as React.CSSProperties)
                    : undefined
                }
              >
                <circle
                  cx={star.x}
                  cy={star.y}
                  r={star.r}
                  fill={star.color}
                  fillOpacity={star.opacity}
                />
                {star.sparkle && (
                  <>
                    <line
                      x1={star.x - star.r * 3.4}
                      y1={star.y}
                      x2={star.x + star.r * 3.4}
                      y2={star.y}
                      stroke={star.color}
                      strokeOpacity={star.opacity * 0.45}
                      strokeWidth="0.65"
                    />
                    <line
                      x1={star.x}
                      y1={star.y - star.r * 3.4}
                      x2={star.x}
                      y2={star.y + star.r * 3.4}
                      stroke={star.color}
                      strokeOpacity={star.opacity * 0.45}
                      strokeWidth="0.65"
                    />
                  </>
                )}
              </g>
            ))}
          </svg>
        </div>
      </div>
    );
  }
);
