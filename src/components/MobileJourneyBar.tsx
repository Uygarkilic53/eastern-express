import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  CaretDown,
  CaretUp,
  MapTrifold,
  ThermometerCold,
} from "@phosphor-icons/react";
import { ROUTE_STOPS, type StopId } from "../data/routeStops";
import {
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
} from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";
import {
  formatTemperature,
  interpolateJourneyTelemetry,
} from "../utils/journeyTelemetry";
import { RouteMapSVG, type RouteMapHandle } from "./RouteMapSVG";
import { ElevationBar, type ElevationBarHandle } from "./ElevationBar";

export interface MobileJourneyBarHandle {
  setProgress: (progress: number) => void;
}

interface MobileJourneyBarProps {
  lang: Language;
  activeStopIndex: number;
  onSelectStop: (stopId: StopId) => void;
}

export const MobileJourneyBar = forwardRef<
  MobileJourneyBarHandle,
  MobileJourneyBarProps
>(function MobileJourneyBar({ lang, activeStopIndex, onSelectStop }, ref) {
  const [isMapOpen, setIsMapOpen] = useState(false);

  const kmRef = useRef<HTMLSpanElement>(null);
  const altRef = useRef<HTMLSpanElement>(null);
  const tempRef = useRef<HTMLSpanElement>(null);
  const tempWrapRef = useRef<HTMLSpanElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const sheetMapRef = useRef<RouteMapHandle>(null);
  const sheetElevRef = useRef<ElevationBarHandle>(null);
  const latestProgressRef = useRef<number>(0);

  const { displayedLang, fadeClassName } = useLanguageFade(lang);
  const hudStrings = UI_STRINGS[displayedLang].mobileHud;
  const activeStop = ROUTE_STOPS[activeStopIndex] ?? ROUTE_STOPS[0];

  const updateHudDom = useCallback((rawProgress: number, activeLang: Language) => {
    const snap = interpolateJourneyTelemetry(rawProgress);
    const isDeepFreeze = snap.temperatureC <= -10;

    if (kmRef.current) {
      kmRef.current.textContent = `${formatLocaleNumber(snap.km, activeLang)} km`;
    }
    if (altRef.current) {
      altRef.current.textContent = `${formatLocaleNumber(snap.altitudeMeters, activeLang)} m`;
    }
    if (tempRef.current) {
      tempRef.current.textContent = formatTemperature(snap.temperatureC);
    }
    if (tempWrapRef.current) {
      tempWrapRef.current.style.color = isDeepFreeze ? "#7DD3FC" : "#CBD4E1";
    }
    if (clockRef.current) {
      clockRef.current.textContent = snap.clockText;
    }
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${snap.progress.toFixed(4)})`;
    }
    sheetMapRef.current?.setProgress(snap.progress);
    sheetElevRef.current?.setProgress(snap.progress);
  }, []);

  useEffect(() => {
    updateHudDom(latestProgressRef.current, displayedLang);
  }, [displayedLang, isMapOpen, updateHudDom]);

  useImperativeHandle(
    ref,
    () => ({
      setProgress: (progress: number) => {
        latestProgressRef.current = progress;
        updateHudDom(progress, displayedLang);
      },
    }),
    [displayedLang, updateHudDom]
  );

  const handleSelectFromSheet = useCallback(
    (stopId: StopId) => {
      setIsMapOpen(false);
      onSelectStop(stopId);
    },
    [onSelectStop]
  );

  return (
    <div
      data-mobile-hud
      role="region"
      aria-label={hudStrings.hudLabel}
      className="sticky top-0 z-40 -mx-4 border-b border-white/12 bg-[#0E131B]/92 backdrop-blur-md sm:-mx-6 lg:hidden"
    >
      {/* Row 1: Active station identity (right-padded so fixed top-right switcher never collides) */}
      <div className="flex min-h-[52px] items-center px-4 pr-[184px] sm:px-6 sm:pr-[332px]">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full transition-colors duration-300"
            style={{ backgroundColor: activeStop.palette.accent }}
            aria-hidden="true"
          />
          <span className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-[#A8B3C4]">
            0{activeStopIndex + 1}/0{ROUTE_STOPS.length}
          </span>
          <span
            className={`truncate font-sans text-sm font-semibold text-[#F2F4F8] ${fadeClassName}`}
          >
            {activeStop.name}
          </span>
        </div>
      </div>

      {/* Row 2: Full-width live telemetry + Map sheet toggle */}
      <div className="flex items-center justify-between gap-1.5 border-t border-white/10 px-3.5 py-2 sm:gap-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap font-mono text-[10.5px] tabular-nums sm:gap-2 sm:text-[11px]">
          <span ref={kmRef} data-mobile-km className="text-[#F2F4F8]">
            0 km
          </span>
          <span className="text-white/20" aria-hidden="true">
            ·
          </span>
          <span
            ref={altRef}
            data-mobile-alt
            style={{ color: activeStop.palette.accent }}
          >
            {formatLocaleNumber(ROUTE_STOPS[0].altitudeMeters, displayedLang)} m
          </span>
          <span className="text-white/20" aria-hidden="true">
            ·
          </span>
          <span
            ref={tempWrapRef}
            className="inline-flex items-center gap-0.5 text-[#CBD4E1] transition-colors duration-300"
          >
            <ThermometerCold
              size={11}
              weight="fill"
              className="shrink-0"
              aria-hidden="true"
            />
            <span ref={tempRef} data-mobile-temp>
              {formatTemperature(-2)}
            </span>
          </span>
          <span className="text-white/20" aria-hidden="true">
            ·
          </span>
          <span ref={clockRef} className="text-[#CBD4E1]">
            {ROUTE_STOPS[0].arrivalTime}
          </span>
        </div>

        <button
          type="button"
          data-mobile-map-toggle
          onClick={() => setIsMapOpen((prev) => !prev)}
          aria-expanded={isMapOpen}
          aria-controls="mobile-map-sheet"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/18 bg-[#161E2A] px-2.5 py-1 font-mono text-[11px] font-medium text-[#F2F4F8] transition-colors hover:border-[#E09F3E]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.98] sm:gap-1.5 sm:px-3"
        >
          <MapTrifold
            size={13}
            weight="regular"
            style={{ color: activeStop.palette.accent }}
            aria-hidden="true"
          />
          <span className={fadeClassName}>
            {isMapOpen ? hudStrings.closeMap : hudStrings.openMap}
          </span>
          {isMapOpen ? (
            <CaretUp size={12} weight="bold" aria-hidden="true" />
          ) : (
            <CaretDown size={12} weight="bold" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mini GPU-accelerated progress hairline */}
      <div className="h-[2px] w-full bg-white/10">
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left will-change-transform"
          style={{
            transform: "scaleX(0)",
            backgroundColor: activeStop.palette.accent,
          }}
        />
      </div>

      {/* Slide-down Interactive Map Sheet (mounted when open so SVG path measures cleanly) */}
      {isMapOpen && (
        <div
          id="mobile-map-sheet"
          data-mobile-map-sheet
          className="border-t border-white/12 bg-[#0E131B]/98 px-4 pt-3 pb-4 shadow-[0_24px_48px_rgba(0,0,0,0.68)] sm:px-6"
        >
          <RouteMapSVG
            ref={sheetMapRef}
            lang={lang}
            activeStopIndex={activeStopIndex}
            onSelectStop={handleSelectFromSheet}
            initialProgress={latestProgressRef.current}
            compact
          />
          <div className="mt-2">
            <ElevationBar
              ref={sheetElevRef}
              lang={lang}
              activeStopIndex={activeStopIndex}
              initialProgress={latestProgressRef.current}
            />
          </div>
        </div>
      )}
    </div>
  );
});
