import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import {
  MoonStars,
  Sun,
  SunHorizon,
  ThermometerCold,
} from "@phosphor-icons/react";
import { JOURNEY_SUMMARY, ROUTE_STOPS } from "../data/routeStops";
import {
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
} from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";
import {
  formatTemperature,
  interpolateJourneyTelemetry,
  type DayPhase,
} from "../utils/journeyTelemetry";

export interface ElevationBarHandle {
  setProgress: (progress: number) => void;
}

interface ElevationBarProps {
  lang: Language;
  activeStopIndex: number;
  initialProgress?: number;
}

const CHART_WIDTH = 360;
const CHART_HEIGHT = 56;
const CHART_PAD_X = 8;
const CHART_TOP = 10;
const CHART_BOTTOM = 50;
const MAX_ALT_SCALE = 2150;

const STOP_PHASES: readonly DayPhase[] = [
  "dusk",
  "night",
  "dawn",
  "morning",
  "midday",
  "dusk",
];

function mapKmToX(km: number): number {
  const ratio = km / JOURNEY_SUMMARY.totalKm;
  return CHART_PAD_X + ratio * (CHART_WIDTH - CHART_PAD_X * 2);
}

function mapAltToY(alt: number): number {
  const ratio = Math.max(0, Math.min(1, alt / MAX_ALT_SCALE));
  return CHART_BOTTOM - ratio * (CHART_BOTTOM - CHART_TOP);
}

function PhaseIcon({ phase, color }: { phase: DayPhase; color: string }) {
  if (phase === "night") {
    return <MoonStars size={13} weight="fill" style={{ color }} aria-hidden="true" />;
  }
  if (phase === "morning" || phase === "midday") {
    return <Sun size={13} weight="fill" style={{ color }} aria-hidden="true" />;
  }
  return <SunHorizon size={13} weight="fill" style={{ color }} aria-hidden="true" />;
}

export const ElevationBar = forwardRef<ElevationBarHandle, ElevationBarProps>(
  function ElevationBar({ lang, activeStopIndex, initialProgress = 0 }, ref) {
    const kmValueRef = useRef<HTMLSpanElement>(null);
    const altValueRef = useRef<HTMLSpanElement>(null);
    const clockValueRef = useRef<HTMLSpanElement>(null);
    const tempValueRef = useRef<HTMLSpanElement>(null);
    const tempIconRef = useRef<HTMLSpanElement>(null);
    const freezeBarRef = useRef<HTMLDivElement>(null);
    const progressPctRef = useRef<HTMLSpanElement>(null);
    const clipRectRef = useRef<SVGRectElement>(null);
    const markerDotRef = useRef<SVGCircleElement>(null);
    const markerHaloRef = useRef<SVGCircleElement>(null);
    const progressRef = useRef<number>(initialProgress);

    const clipId = useId().replace(/:/g, "");
    const { displayedLang, fadeClassName } = useLanguageFade(lang);
    const strings = UI_STRINGS[displayedLang].telemetry;
    const activeStop = ROUTE_STOPS[activeStopIndex] ?? ROUTE_STOPS[0];
    const activePhase = STOP_PHASES[activeStopIndex] ?? "dusk";
    const initialSnap = useMemo(
      () => interpolateJourneyTelemetry(initialProgress),
      [initialProgress]
    );
    const initialDeepFreeze = initialSnap.temperatureC <= -10;

    const { linePath, areaPath, stopPoints, peakPoint } = useMemo(() => {
      const pts = ROUTE_STOPS.map((stop) => ({
        id: stop.id,
        x: mapKmToX(stop.km),
        y: mapAltToY(stop.altitudeMeters),
        alt: stop.altitudeMeters,
      }));

      const line = pts
        .map(
          (pt, i) =>
            `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
        )
        .join(" ");

      const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${CHART_BOTTOM} L ${pts[0].x.toFixed(1)} ${CHART_BOTTOM} Z`;

      const peak = pts.reduce(
        (best, cur) => (cur.alt > best.alt ? cur : best),
        pts[0]
      );

      return { linePath: line, areaPath: area, stopPoints: pts, peakPoint: peak };
    }, []);

    const updateVisuals = useCallback(
      (rawProgress: number, activeLang: Language) => {
        const snap = interpolateJourneyTelemetry(rawProgress);
        const isDeepFreeze = snap.temperatureC <= -10;

        if (kmValueRef.current) {
          kmValueRef.current.textContent = `${formatLocaleNumber(snap.km, activeLang)} km`;
        }
        if (altValueRef.current) {
          altValueRef.current.textContent = `${formatLocaleNumber(snap.altitudeMeters, activeLang)} m`;
        }
        if (clockValueRef.current) {
          clockValueRef.current.textContent = snap.clockText;
        }
        if (tempValueRef.current) {
          tempValueRef.current.textContent = formatTemperature(snap.temperatureC);
          tempValueRef.current.style.color = isDeepFreeze ? "#7DD3FC" : "#F2F4F8";
        }
        if (tempIconRef.current) {
          tempIconRef.current.style.color = isDeepFreeze ? "#67E8F9" : "#A8B3C4";
        }
        if (freezeBarRef.current) {
          const coldRatio = Math.max(
            0.08,
            Math.min(1, Math.abs(Math.min(0, snap.temperatureC)) / 22)
          );
          freezeBarRef.current.style.transform = `scaleX(${coldRatio.toFixed(3)})`;
          freezeBarRef.current.style.backgroundColor = isDeepFreeze
            ? "#67E8F9"
            : "#94A3B8";
        }
        if (progressPctRef.current) {
          progressPctRef.current.textContent = `${Math.round(snap.progress * 100)}%`;
        }

        const currentX = mapKmToX(snap.km);
        const currentY = mapAltToY(snap.altitudeMeters);

        if (clipRectRef.current) {
          clipRectRef.current.setAttribute("width", `${Math.max(0, currentX)}`);
        }
        if (markerDotRef.current) {
          markerDotRef.current.setAttribute("cx", currentX.toFixed(1));
          markerDotRef.current.setAttribute("cy", currentY.toFixed(1));
        }
        if (markerHaloRef.current) {
          markerHaloRef.current.setAttribute("cx", currentX.toFixed(1));
          markerHaloRef.current.setAttribute("cy", currentY.toFixed(1));
        }
      },
      []
    );

    useEffect(() => {
      updateVisuals(progressRef.current, displayedLang);
    }, [displayedLang, updateVisuals]);

    useImperativeHandle(
      ref,
      () => ({
        setProgress: (progress: number) => {
          progressRef.current = progress;
          updateVisuals(progress, displayedLang);
        },
      }),
      [displayedLang, updateVisuals]
    );

    return (
      <div
        data-elevation-bar
        className="rounded-xl border border-white/10 bg-[#121924]/90 p-3.5 backdrop-blur-sm sm:p-4"
      >
        {/* Telemetry Metrics Row (Distance · Elevation · 26h Clock · Stop) */}
        <div className="grid grid-cols-4 gap-2 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <span
              className={`block truncate font-mono text-[9.5px] tracking-[0.12em] text-[#A8B3C4] uppercase xl:text-[10px] xl:tracking-[0.14em] ${fadeClassName}`}
            >
              {strings.distance}
            </span>
            <span
              ref={kmValueRef}
              data-telemetry-km
              className="mt-1 block whitespace-nowrap font-mono text-[13px] font-medium tabular-nums text-[#F2F4F8] xl:text-base"
            >
              0 km
            </span>
          </div>

          <div className="min-w-0">
            <span
              className={`block truncate font-mono text-[9.5px] tracking-[0.12em] text-[#A8B3C4] uppercase xl:text-[10px] xl:tracking-[0.14em] ${fadeClassName}`}
            >
              {strings.elevation}
            </span>
            <span
              ref={altValueRef}
              data-telemetry-elevation
              className="mt-1 block whitespace-nowrap font-mono text-[13px] font-medium tabular-nums xl:text-base"
              style={{ color: activeStop.palette.accent }}
            >
              {formatLocaleNumber(ROUTE_STOPS[0].altitudeMeters, displayedLang)} m
            </span>
          </div>

          <div className="min-w-0">
            <span
              className={`block truncate font-mono text-[9.5px] tracking-[0.12em] text-[#A8B3C4] uppercase xl:text-[10px] xl:tracking-[0.14em] ${fadeClassName}`}
            >
              {strings.clock}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 whitespace-nowrap font-mono text-[13px] font-medium tabular-nums text-[#F2F4F8] xl:gap-1.5 xl:text-base">
              <PhaseIcon phase={activePhase} color={activeStop.palette.accent} />
              <span ref={clockValueRef} data-telemetry-clock>
                {ROUTE_STOPS[0].arrivalTime}
              </span>
            </span>
          </div>

          <div className="min-w-0 text-right">
            <span
              className={`block truncate font-mono text-[9.5px] tracking-[0.12em] text-[#A8B3C4] uppercase xl:text-[10px] xl:tracking-[0.14em] ${fadeClassName}`}
            >
              {strings.stop}
            </span>
            <span className="mt-1 block whitespace-nowrap font-mono text-[13px] font-medium tabular-nums text-[#F2F4F8] xl:text-base">
              0{activeStopIndex + 1}
              <span className="text-[11px] text-[#A8B3C4] xl:text-xs">
                {" "}
                / 0{ROUTE_STOPS.length}
              </span>
            </span>
          </div>
        </div>

        {/* Live Freeze Gauge Strip (Outside °C + Cold Intensity Bar + Sky Phase) */}
        <div className="flex items-center justify-between gap-2.5 border-b border-white/10 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              ref={tempIconRef}
              className="inline-flex shrink-0 items-center transition-colors duration-300"
              style={{ color: initialDeepFreeze ? "#67E8F9" : "#A8B3C4" }}
            >
              <ThermometerCold size={15} weight="fill" aria-hidden="true" />
            </span>
            <span
              className={`truncate font-mono text-[10px] tracking-[0.13em] text-[#A8B3C4] uppercase ${fadeClassName}`}
            >
              {strings.temperature}
            </span>
            <span
              ref={tempValueRef}
              data-telemetry-temp
              className="whitespace-nowrap font-mono text-[13px] font-semibold tabular-nums transition-colors duration-300 xl:text-sm"
              style={{ color: initialDeepFreeze ? "#7DD3FC" : "#F2F4F8" }}
            >
              {formatTemperature(initialSnap.temperatureC)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div
              className="h-1.5 w-12 overflow-hidden rounded-full bg-white/10 xl:w-16"
              aria-hidden="true"
            >
              <div
                ref={freezeBarRef}
                className="h-full w-full origin-left rounded-full will-change-transform"
                style={{
                  transform: `scaleX(${Math.max(0.08, Math.min(1, Math.abs(Math.min(0, initialSnap.temperatureC)) / 22)).toFixed(3)})`,
                  backgroundColor: initialDeepFreeze ? "#67E8F9" : "#94A3B8",
                }}
              />
            </div>
            <span
              className={`whitespace-nowrap font-mono text-[10px] tracking-[0.13em] uppercase ${fadeClassName}`}
              style={{ color: activeStop.palette.accent }}
            >
              {strings.phases[activePhase]}
            </span>
          </div>
        </div>

        {/* Mini Filling Elevation Profile Chart */}
        <div className="mt-2.5">
          <div
            className={`mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.13em] text-[#A8B3C4] uppercase ${fadeClassName}`}
          >
            <span className="truncate">{strings.profileTitle}</span>
            <span className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              <span className="text-[#CBD4E1]">{strings.peakLabel}</span>
              <span className="text-white/20">·</span>
              <span
                ref={progressPctRef}
                data-telemetry-pct
                className="tabular-nums text-[#E09F3E]"
              >
                0%
              </span>
            </span>
          </div>

          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            className="h-14 w-full overflow-visible"
            role="img"
            aria-label={strings.profileTitle}
          >
            <defs>
              <linearGradient
                id={`elev-area-${clipId}`}
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop
                  offset="0%"
                  stopColor={activeStop.palette.accent}
                  stopOpacity="0.45"
                />
                <stop
                  offset="100%"
                  stopColor={activeStop.palette.accent}
                  stopOpacity="0.02"
                />
              </linearGradient>

              <clipPath id={`elev-clip-${clipId}`}>
                <rect
                  ref={clipRectRef}
                  x="0"
                  y="0"
                  width={CHART_PAD_X}
                  height={CHART_HEIGHT}
                />
              </clipPath>
            </defs>

            {/* Horizontal baseline & 1000m reference line */}
            <line
              x1={CHART_PAD_X}
              y1={CHART_BOTTOM}
              x2={CHART_WIDTH - CHART_PAD_X}
              y2={CHART_BOTTOM}
              stroke="rgba(242,244,248,0.12)"
              strokeWidth="1"
            />
            <line
              x1={CHART_PAD_X}
              y1={mapAltToY(1000)}
              x2={CHART_WIDTH - CHART_PAD_X}
              y2={mapAltToY(1000)}
              stroke="rgba(242,244,248,0.06)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />

            {/* Unfilled profile silhouette */}
            <path d={areaPath} fill="rgba(242,244,248,0.04)" />
            <path
              d={linePath}
              fill="none"
              stroke="rgba(242,244,248,0.22)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />

            {/* Filled progress elevation chart */}
            <g clipPath={`url(#elev-clip-${clipId})`}>
              <path d={areaPath} fill={`url(#elev-area-${clipId})`} />
              <path
                d={linePath}
                fill="none"
                stroke={activeStop.palette.accent}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </g>

            {/* Peak tick mark */}
            <circle
              cx={peakPoint.x}
              cy={peakPoint.y}
              r="2.2"
              fill="rgba(242,244,248,0.45)"
            />

            {/* Stop milestone ticks along baseline */}
            {stopPoints.map((pt, idx) => (
              <line
                key={pt.id}
                x1={pt.x}
                y1={CHART_BOTTOM}
                x2={pt.x}
                y2={CHART_BOTTOM + 4}
                stroke={
                  idx <= activeStopIndex
                    ? activeStop.palette.accent
                    : "rgba(242,244,248,0.25)"
                }
                strokeWidth="1.2"
              />
            ))}

            {/* Live moving elevation cursor */}
            <circle
              ref={markerHaloRef}
              cx={stopPoints[0].x}
              cy={stopPoints[0].y}
              r="7"
              fill={activeStop.palette.accent}
              fillOpacity="0.22"
            />
            <circle
              ref={markerDotRef}
              cx={stopPoints[0].x}
              cy={stopPoints[0].y}
              r="3.2"
              fill="#F2F4F8"
              stroke={activeStop.palette.accent}
              strokeWidth="1.8"
            />
          </svg>
        </div>
      </div>
    );
  }
);
