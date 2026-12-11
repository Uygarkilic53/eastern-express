import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ErrorInfo,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import {
  ArrowCounterClockwise,
  Clock,
  Compass,
  Eye,
  HandSwipeRight,
  Lamp,
  Mountains,
  Snowflake,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import type { RouteStop } from "../data/routeStops";
import {
  formatCoordinates,
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
} from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";
import { getStopFrostIntensity, WindowFrostOverlay } from "./StopChapter";
import { FrostWipeCanvas } from "./FrostWipeCanvas";

const CompartmentScene3D = lazy(() => import("./CompartmentScene3D"));

export interface CompartmentLightboxProps {
  stop: RouteStop | null;
  lang: Language;
  sourceEl?: HTMLElement | null;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const BACKGROUND_NAV_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "j",
  "J",
  "k",
  "K",
]);

function prefersReducedMotionNow(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function isMobileOrCoarseNow(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse), (max-width: 1023px)").matches
  );
}

interface Scene3DErrorBoundaryProps {
  onFallback: () => void;
  children: ReactNode;
}

interface Scene3DErrorBoundaryState {
  hasError: boolean;
}

class Scene3DErrorBoundary extends Component<
  Scene3DErrorBoundaryProps,
  Scene3DErrorBoundaryState
> {
  state: Scene3DErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): Scene3DErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onFallback();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

interface CabinLoadingPlaceholderProps {
  label: string;
  stopName: string;
  accentColor: string;
  reducedMotion: boolean;
}

function CabinLoadingPlaceholder({
  label,
  stopName,
  accentColor,
  reducedMotion,
}: CabinLoadingPlaceholderProps) {
  return (
    <div
      data-cabin-loading=""
      className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-center"
      style={{
        background:
          "radial-gradient(circle at 50% 42%, rgba(56, 36, 22, 0.72) 0%, rgba(19, 13, 10, 0.94) 55%, #090706 100%)",
      }}
    >
      <div className="relative flex h-12 w-12 items-center justify-center">
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-full border-2 border-[#D8A45A]/22 border-t-[#E09F3E] ${
            reducedMotion ? "" : "animate-spin"
          }`}
        />
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full"
          style={{
            backgroundColor: accentColor,
            boxShadow: `0 0 14px ${accentColor}`,
          }}
        />
      </div>
      <div className="space-y-1">
        <p className="font-mono text-xs tracking-[0.14em] text-[#F1E4D4]/90 uppercase">
          {label}
        </p>
        <p
          className="text-lg tracking-tight text-[#D8A45A]/80"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {stopName}
        </p>
      </div>
    </div>
  );
}

export function CompartmentLightbox({
  stop,
  lang,
  onClose,
}: CompartmentLightboxProps) {
  const { displayedLang, fadeClassName } = useLanguageFade(lang);
  const titleId = useId();
  const captionId = useId();

  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);

  const isClosingRef = useRef(false);
  const closeTweenRef = useRef<gsap.core.Timeline | null>(null);

  const [clearSignal, setClearSignal] = useState(0);
  const [refogSignal, setRefogSignal] = useState(0);
  const [resetViewSignal, setResetViewSignal] = useState(0);
  const [lampOn, setLampOn] = useState(true);
  const [interactionMode, setInteractionMode] = useState<"look" | "wipe">("look");
  const [wipedFraction, setWipedFraction] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isGlassCleared, setIsGlassCleared] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [isSceneReady, setIsSceneReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotionNow);
  const [isMobileOrCoarse, setIsMobileOrCoarse] = useState<boolean>(isMobileOrCoarseNow);

  const stopId = stop?.id ?? null;

  // Keep reduced-motion and coarse/mobile pointer media queries in sync
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarseMq = window.matchMedia("(pointer: coarse), (max-width: 1023px)");

    const handleMotionChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    const handleCoarseChange = (event: MediaQueryListEvent) => {
      setIsMobileOrCoarse(event.matches);
    };

    setReducedMotion(motionMq.matches);
    setIsMobileOrCoarse(coarseMq.matches);

    motionMq.addEventListener("change", handleMotionChange);
    coarseMq.addEventListener("change", handleCoarseChange);

    return () => {
      motionMq.removeEventListener("change", handleMotionChange);
      coarseMq.removeEventListener("change", handleCoarseChange);
    };
  }, []);

  // Reset interactive cabin & frost state cleanly whenever a stop opens or changes
  useEffect(() => {
    setClearSignal(0);
    setRefogSignal(0);
    setResetViewSignal(0);
    setLampOn(true);
    setInteractionMode("look");
    setWipedFraction(0);
    setHasInteracted(false);
    setIsGlassCleared(false);
    setWebglFallback(false);
    setIsSceneReady(false);
    dragOriginRef.current = null;
  }, [stopId]);

  const handleWipeProgress = useCallback((fraction: number) => {
    setWipedFraction(fraction);
    if (fraction > 0.06) {
      setHasInteracted(true);
    }
  }, []);

  const handleToggleLamp = useCallback(() => {
    setLampOn((prev) => !prev);
    setHasInteracted(true);
  }, []);

  const handleResetView = useCallback(() => {
    setResetViewSignal((n) => n + 1);
    setHasInteracted(true);
  }, []);

  const handleToggleInteractionMode = useCallback(() => {
    setInteractionMode((prev) => (prev === "look" ? "wipe" : "look"));
    setHasInteracted(true);
  }, []);

  const handleWebGLFallback = useCallback(() => {
    setWebglFallback(true);
  }, []);

  const handleSceneReady = useCallback(() => {
    setIsSceneReady(true);
  }, []);

  const showRefogAction = isGlassCleared || wipedFraction >= 0.85;
  const hideControlsHint = isGlassCleared || hasInteracted || wipedFraction > 0.06;

  const handleToggleFrost = useCallback(() => {
    if (showRefogAction) {
      setIsGlassCleared(false);
      setWipedFraction(0);
      setRefogSignal((n) => n + 1);
    } else {
      setIsGlassCleared(true);
      setHasInteracted(true);
      setWipedFraction(1);
      setClearSignal((n) => n + 1);
    }
  }, [showRefogAction]);

  const handleStagePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      dragOriginRef.current = { x: event.clientX, y: event.clientY };
    },
    []
  );

  const handleStagePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const origin = dragOriginRef.current;
      if (!origin) {
        return;
      }
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 14) {
        dragOriginRef.current = null;
        setHasInteracted(true);
      }
    },
    []
  );

  const handleStagePointerEnd = useCallback(() => {
    dragOriginRef.current = null;
  }, []);

  const requestClose = useCallback(() => {
    if (isClosingRef.current) {
      return;
    }
    isClosingRef.current = true;

    const overlayEl = overlayRef.current;
    const backdropEl = backdropRef.current;
    const frameEl = frameRef.current;

    if (
      prefersReducedMotionNow() ||
      !overlayEl ||
      !backdropEl ||
      !frameEl
    ) {
      onClose();
      return;
    }

    const chromeEls = Array.from(
      frameEl.querySelectorAll<HTMLElement>("[data-lightbox-chrome]")
    );

    closeTweenRef.current?.kill();
    gsap.killTweensOf([backdropEl, frameEl, ...chromeEls]);

    const tl = gsap.timeline({
      onComplete: () => {
        closeTweenRef.current = null;
        onClose();
      },
    });

    if (chromeEls.length > 0) {
      tl.to(
        chromeEls,
        {
          opacity: 0,
          duration: 0.14,
          ease: "power2.in",
        },
        0
      );
    }

    tl.to(
      frameEl,
      {
        opacity: 0,
        scale: 0.96,
        y: 10,
        duration: 0.22,
        ease: "power2.in",
      },
      0
    ).to(
      backdropEl,
      {
        opacity: 0,
        duration: 0.2,
        ease: "power2.in",
      },
      0.04
    );

    closeTweenRef.current = tl;
  }, [onClose]);

  // Smooth GSAP fade/zoom open transition wrapped in gsap.context() (instant under prefers-reduced-motion)
  useLayoutEffect(() => {
    if (!stopId) {
      return;
    }

    isClosingRef.current = false;
    const overlayEl = overlayRef.current;
    const backdropEl = backdropRef.current;
    const frameEl = frameRef.current;

    if (!overlayEl || !backdropEl || !frameEl) {
      return;
    }

    const chromeEls = Array.from(
      frameEl.querySelectorAll<HTMLElement>("[data-lightbox-chrome]")
    );

    if (prefersReducedMotionNow()) {
      gsap.set([backdropEl, frameEl, ...chromeEls], {
        opacity: 1,
        clearProps: "transform",
      });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        backdropEl,
        { opacity: 0 },
        { opacity: 1, duration: 0.28, ease: "power2.out" }
      );

      gsap.fromTo(
        frameEl,
        { opacity: 0, scale: 0.955, y: 12 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.36,
          ease: "power3.out",
          clearProps: "transform",
        }
      );

      if (chromeEls.length > 0) {
        gsap.fromTo(
          chromeEls,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            delay: 0.12,
            duration: 0.28,
            ease: "power2.out",
            clearProps: "transform",
          }
        );
      }
    }, overlayRef);

    return () => {
      closeTweenRef.current?.kill();
      closeTweenRef.current = null;
      ctx.revert();
    };
  }, [stopId]);

  // Focus save/restore, Tab focus trap, Escape close, and background nav key suppression
  useEffect(() => {
    if (!stopId) {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusRaf = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        requestClose();
        return;
      }

      if (event.key === "Tab") {
        const frameEl = frameRef.current;
        if (!frameEl) return;
        const focusables = Array.from(
          frameEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !frameEl.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !frameEl.contains(active)) {
          event.preventDefault();
          first.focus();
        }
        return;
      }

      if (
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        BACKGROUND_NAV_KEYS.has(event.key)
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.cancelAnimationFrame(focusRaf);
      window.removeEventListener("keydown", handleKeyDown, true);

      const restoreTarget = previousFocusRef.current;
      previousFocusRef.current = null;
      if (restoreTarget && restoreTarget.isConnected) {
        restoreTarget.focus();
      }
    };
  }, [stopId, requestClose]);

  if (!stop || typeof document === "undefined") {
    return null;
  }

  const strings = UI_STRINGS[displayedLang].postcard;
  const mapUnits = UI_STRINGS[displayedLang].map;
  const isFirstStop = stop.order === 1;
  const frostIntensity = getStopFrostIntensity(stop);
  const frostToggleLabel = showRefogAction
    ? strings.refogFrostAction
    : strings.clearFrostAction;
  const lampLabel = lampOn ? strings.lampOn : strings.lampOff;
  const controlsHintText = webglFallback
    ? strings.wipeFrostHint
    : isMobileOrCoarse
      ? strings.mobileControlsHint
      : strings.desktopControlsHint;

  const fallbackWindowSrc = stop.windowImage || stop.image;
  const fallbackWindowAlt =
    stop.windowImageAlt?.[displayedLang] ?? stop.imageAlt[displayedLang];

  return createPortal(
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={captionId}
      data-compartment-lightbox={stop.id}
      data-lenis-prevent=""
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden p-2 sm:p-4"
    >
      {/* Dedicated Backdrop Layer */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[#05080D]/88 backdrop-blur-md"
      />

      {/* Near-Fullscreen Immersive 3D Sleeper Cabin Viewport */}
      <div
        ref={frameRef}
        data-scene-ready={isSceneReady ? "true" : "false"}
        className="relative flex h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[1680px] flex-col overflow-hidden rounded-[18px] border border-[#D8A45A]/30 bg-[#0B0807] will-change-transform sm:h-[92dvh] sm:w-[94vw] sm:rounded-[22px]"
        style={{
          boxShadow: `0 36px 100px -18px rgba(0, 0, 0, 0.94), inset 0 1px 0 rgba(255, 224, 178, 0.16), 0 0 56px -14px ${stop.palette.glow}`,
        }}
      >
        {/* Full-Bleed 3D Sleeper Cabin Canvas or Graceful 2D Window Vista Fallback */}
        <div
          className="absolute inset-0 z-0 h-full w-full"
          onPointerDownCapture={handleStagePointerDown}
          onPointerMoveCapture={handleStagePointerMove}
          onPointerUpCapture={handleStagePointerEnd}
          onPointerCancelCapture={handleStagePointerEnd}
        >
          {webglFallback ? (
            <div
              data-webgl-fallback="true"
              className="relative h-full w-full overflow-hidden bg-[#0A0E15]"
            >
              <picture className="block h-full w-full">
                <source
                  type="image/avif"
                  srcSet={`/images/windows/${stop.id}-800.avif 800w, /images/windows/${stop.id}.avif 1920w`}
                  sizes="(min-width: 1024px) 94vw, 100vw"
                />
                <source
                  type="image/webp"
                  srcSet={`/images/windows/${stop.id}-800.webp 800w, /images/windows/${stop.id}.webp 1920w`}
                  sizes="(min-width: 1024px) 94vw, 100vw"
                />
                <img
                  src={fallbackWindowSrc}
                  alt={fallbackWindowAlt}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </picture>

              {/* Altitude crystalline frost-rime corners matching this stop */}
              <WindowFrostOverlay stop={stop} size="lightbox" />

              {/* Subtle warm interior compartment glass reflection along rim */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[7]"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(255, 226, 178, 0.08) 0%, transparent 18%, transparent 82%, rgba(8, 10, 14, 0.52) 100%)",
                  boxShadow: "inset 0 0 36px rgba(0, 0, 0, 0.45)",
                }}
              />

              {/* Interactive 2D Canvas Wipeable Cold-Glass Condensation Layer */}
              <FrostWipeCanvas
                stopId={stop.id}
                intensity={frostIntensity}
                clearSignal={clearSignal}
                refogSignal={refogSignal}
                onWipeProgress={handleWipeProgress}
              />
            </div>
          ) : (
            <Scene3DErrorBoundary key={stop.id} onFallback={handleWebGLFallback}>
              <Suspense
                fallback={
                  <CabinLoadingPlaceholder
                    label={strings.loadingCabin}
                    stopName={stop.name}
                    accentColor={stop.palette.accent}
                    reducedMotion={reducedMotion}
                  />
                }
              >
                <CompartmentScene3D
                  stop={stop}
                  frostIntensity={frostIntensity}
                  clearSignal={clearSignal}
                  refogSignal={refogSignal}
                  resetViewSignal={resetViewSignal}
                  lampOn={lampOn}
                  interactionMode={interactionMode}
                  reducedMotion={reducedMotion}
                  onToggleLamp={handleToggleLamp}
                  onWipeProgress={handleWipeProgress}
                  onWebGLFallback={handleWebGLFallback}
                  onSceneReady={handleSceneReady}
                />
              </Suspense>
            </Scene3DErrorBoundary>
          )}
        </div>

        {/* Minimal Floating Antique-Brass HUD (Top Bar with Soft Dark Gradient Scrim) */}
        <header
          data-lightbox-chrome=""
          className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-3 pb-8 sm:px-5 sm:pt-4 sm:pb-10"
          style={{
            background:
              "linear-gradient(180deg, rgba(8, 6, 5, 0.82) 0%, rgba(8, 6, 5, 0.44) 55%, rgba(8, 6, 5, 0) 100%)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Top-Left Compact Station Pill */}
            <div className="pointer-events-auto order-1 inline-flex max-w-[calc(100%-3rem)] items-center gap-1.5 rounded-full border border-[#D8A45A]/28 bg-[#120C08]/78 px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase shadow-[0_6px_22px_rgba(0,0,0,0.45)] backdrop-blur-md sm:max-w-none sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-[11px]">
              <span
                className={`truncate font-semibold ${fadeClassName}`}
                style={{ color: stop.palette.accent }}
              >
                {strings.windowCaptionPrefix}
              </span>
              <span aria-hidden="true" className="text-[#D8A45A]/38">
                ·
              </span>
              <span className={`shrink-0 text-[#E6D6C3]/85 ${fadeClassName}`}>
                {strings.stopPrefix} 0{stop.order}
              </span>
              <span aria-hidden="true" className="text-[#D8A45A]/38">
                ·
              </span>
              <span className="shrink-0 tabular-nums text-[#F5EBDD]/90">
                {stop.arrivalTime}
              </span>
            </div>

            {/* Top-Right Utility Controls (Row 2 on mobile, inline before Close on desktop) */}
            <div className="pointer-events-auto order-3 flex w-full flex-wrap items-center justify-start gap-1.5 sm:order-2 sm:ml-auto sm:w-auto sm:justify-end sm:gap-2">
              {!webglFallback && isMobileOrCoarse ? (
                <button
                  type="button"
                  data-interaction-mode-toggle=""
                  data-interaction-mode={interactionMode}
                  aria-pressed={interactionMode === "wipe"}
                  aria-label={strings.interactionModeLabel}
                  onClick={handleToggleInteractionMode}
                  className="inline-flex cursor-pointer items-center rounded-full border border-[#D8A45A]/34 bg-[#120C08]/82 p-0.5 font-mono text-[10px] font-medium text-[#E8DAC8] shadow-[0_6px_18px_rgba(0,0,0,0.4)] backdrop-blur-md transition-colors duration-150 hover:border-[#E09F3E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] sm:text-[11px]"
                >
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors duration-150 sm:px-2.5 sm:py-1 ${
                      interactionMode === "look"
                        ? "bg-[#D8A45A]/26 text-[#FFF4E0] shadow-[inset_0_0_0_1px_rgba(224,159,62,0.45)]"
                        : "text-[#C7B6A2]/80"
                    }`}
                  >
                    <Eye size={12} weight="bold" aria-hidden="true" />
                    <span className={fadeClassName}>{strings.modeLook}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors duration-150 sm:px-2.5 sm:py-1 ${
                      interactionMode === "wipe"
                        ? "bg-[#9FD8F8]/22 text-[#EAF6FF] shadow-[inset_0_0_0_1px_rgba(159,216,248,0.45)]"
                        : "text-[#C7B6A2]/80"
                    }`}
                  >
                    <HandSwipeRight size={12} weight="bold" aria-hidden="true" />
                    <span className={fadeClassName}>{strings.modeWipe}</span>
                  </span>
                </button>
              ) : null}

              {!webglFallback ? (
                <button
                  type="button"
                  data-lamp-toggle=""
                  aria-pressed={lampOn}
                  aria-label={strings.toggleLampLabel}
                  onClick={handleToggleLamp}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium shadow-[0_6px_18px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-3 sm:py-1.5 sm:text-[11px] ${
                    lampOn
                      ? "border-[#E09F3E]/55 bg-[#24170C]/86 text-[#FFF2DA] hover:border-[#E09F3E] hover:bg-[#311F10]/90"
                      : "border-[#D8A45A]/28 bg-[#120C08]/80 text-[#C9BBA8] hover:border-[#E09F3E]/75 hover:bg-[#1E140E]/88"
                  }`}
                >
                  <Lamp
                    size={13}
                    weight={lampOn ? "fill" : "regular"}
                    className={
                      lampOn
                        ? "text-[#F4B858] drop-shadow-[0_0_6px_rgba(244,184,88,0.65)]"
                        : "text-[#A89A8B]"
                    }
                    aria-hidden="true"
                  />
                  <span className={fadeClassName}>{lampLabel}</span>
                </button>
              ) : null}

              <button
                type="button"
                data-frost-toggle=""
                data-frost-state={showRefogAction ? "cleared" : "frosted"}
                aria-pressed={showRefogAction}
                onClick={handleToggleFrost}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D8A45A]/32 bg-[#140D09]/82 px-2.5 py-1 font-mono text-[10px] font-medium text-[#F1E4D4] shadow-[0_6px_18px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all duration-150 hover:border-[#E09F3E] hover:bg-[#23170F]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-3 sm:py-1.5 sm:text-[11px]"
              >
                {showRefogAction ? (
                  <Snowflake
                    size={13}
                    weight="regular"
                    className="text-[#9FD8F8]"
                    aria-hidden="true"
                  />
                ) : (
                  <Sparkle
                    size={13}
                    weight="fill"
                    style={{ color: stop.palette.accent }}
                    aria-hidden="true"
                  />
                )}
                <span className={fadeClassName}>{frostToggleLabel}</span>
              </button>

              {!webglFallback ? (
                <button
                  type="button"
                  data-reset-view=""
                  aria-label={strings.resetView}
                  title={strings.resetView}
                  onClick={handleResetView}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D8A45A]/30 bg-[#140D09]/82 px-2 py-1 font-mono text-[10px] font-medium text-[#EAE0D2] shadow-[0_6px_18px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all duration-150 hover:border-[#E09F3E] hover:bg-[#23170F]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-3 sm:py-1.5 sm:text-[11px]"
                >
                  <ArrowCounterClockwise
                    size={13}
                    weight="bold"
                    className="text-[#D8A45A]"
                    aria-hidden="true"
                  />
                  <span className={`hidden sm:inline ${fadeClassName}`}>
                    {strings.resetView}
                  </span>
                </button>
              ) : null}
            </div>

            {/* Close Button (Top-Right Anchor & Initial Focus Target) */}
            <button
              ref={closeButtonRef}
              type="button"
              data-lightbox-close=""
              onClick={requestClose}
              aria-label={strings.closeWindow}
              className="pointer-events-auto order-2 inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#D8A45A]/40 bg-[#120C09]/86 p-1.5 font-mono text-[10px] font-medium text-[#F5EBDD] shadow-[0_6px_18px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-150 hover:border-[#E09F3E] hover:bg-[#21160F]/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:order-3 sm:px-3 sm:py-1.5 sm:text-[11px]"
            >
              <X
                size={14}
                weight="bold"
                style={{ color: stop.palette.accent }}
                aria-hidden="true"
              />
              <span className={`hidden sm:inline ${fadeClassName}`}>
                {strings.closeWindow}
              </span>
            </button>
          </div>
        </header>

        {/* Bottom Floating Stack: Contextual Hint Pill + Compact Station Plaque */}
        <footer
          data-lightbox-chrome=""
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-3 pt-10 pb-3 sm:gap-2.5 sm:px-5 sm:pb-4"
          style={{
            background:
              "linear-gradient(0deg, rgba(8, 6, 5, 0.84) 0%, rgba(8, 6, 5, 0.42) 56%, rgba(8, 6, 5, 0) 100%)",
          }}
        >
          {/* Contextual Controls Hint Pill (fades cleanly once user wipes, clears, or interacts) */}
          <div
            data-frost-hint=""
            aria-hidden={hideControlsHint}
            className={`pointer-events-none inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#CBE8FF]/26 bg-[#0B111A]/78 px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.05em] text-[#E9F4FF] shadow-[0_8px_24px_rgba(0,0,0,0.48)] backdrop-blur-md transition-[opacity,visibility] duration-300 sm:px-3.5 sm:text-[11px] ${
              hideControlsHint ? "invisible opacity-0" : "visible opacity-100"
            }`}
          >
            <HandSwipeRight
              size={14}
              weight="regular"
              className="shrink-0 text-[#9FD8F8]"
              aria-hidden="true"
            />
            <span className={`truncate ${fadeClassName}`}>
              {controlsHintText}
            </span>
          </div>

          {/* Compact Translucent Dark Mahogany / Obsidian Station Plaque */}
          <div className="pointer-events-auto flex w-full flex-col justify-between gap-2 rounded-xl border border-[#D8A45A]/22 bg-[#110B08]/78 px-3.5 py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,220,174,0.09)] backdrop-blur-md sm:flex-row sm:items-end sm:gap-6 sm:px-5 sm:py-3">
            <div className={`min-w-0 ${fadeClassName}`}>
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2
                  id={titleId}
                  className="text-xl font-semibold tracking-tight sm:text-2xl"
                  style={{
                    fontFamily: "var(--font-display)",
                    color: stop.palette.text,
                    lineHeight: 1.08,
                  }}
                >
                  {stop.name}
                </h2>
                <p className="text-[11px] text-[#D6C5B2] sm:text-xs">
                  {stop.stationName[displayedLang]} · {stop.region[displayedLang]}
                </p>
              </div>
              <p
                id={captionId}
                className="mt-1 line-clamp-1 font-mono text-[10px] leading-relaxed text-[#B9A796] sm:line-clamp-none sm:text-[11px]"
              >
                {stop.tagline[displayedLang]}
              </p>
            </div>

            <dl
              className={`flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/10 pt-2 font-mono text-[10px] sm:justify-end sm:gap-x-5 sm:border-t-0 sm:pt-0 sm:text-[11px] ${fadeClassName}`}
            >
              <div className="flex flex-col">
                <dt className="text-[8px] tracking-[0.14em] text-[#B5A290] uppercase sm:text-[9px]">
                  {strings.elevation}
                </dt>
                <dd
                  className="mt-0.5 inline-flex items-center gap-1 font-medium tabular-nums"
                  style={{ color: stop.palette.accent }}
                >
                  <Mountains size={12} weight="regular" aria-hidden="true" />
                  <span>
                    {formatLocaleNumber(stop.altitudeMeters, displayedLang)}{" "}
                    {mapUnits.elevationUnit}
                  </span>
                </dd>
              </div>

              <div className="flex flex-col">
                <dt className="text-[8px] tracking-[0.14em] text-[#B5A290] uppercase sm:text-[9px]">
                  {isFirstStop ? strings.departure : strings.arrival}
                </dt>
                <dd className="mt-0.5 inline-flex items-center gap-1 font-medium tabular-nums text-[#F4ECE1]">
                  <Clock
                    size={12}
                    weight="regular"
                    style={{ color: stop.palette.accent }}
                    aria-hidden="true"
                  />
                  <span>{stop.arrivalTime}</span>
                </dd>
              </div>

              <div className="flex flex-col">
                <dt className="text-[8px] tracking-[0.14em] text-[#B5A290] uppercase sm:text-[9px]">
                  {strings.coordinates}
                </dt>
                <dd className="mt-0.5 inline-flex items-center gap-1 text-[#DDD0C0] tabular-nums">
                  <Compass
                    size={12}
                    weight="regular"
                    style={{ color: stop.palette.accent }}
                    aria-hidden="true"
                  />
                  <span>
                    {formatCoordinates(stop.coordinates.lat, stop.coordinates.lng)}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
}
