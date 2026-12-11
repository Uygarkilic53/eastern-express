import {
  useEffect,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import gsap from "gsap";
import { ArrowsOutSimple, Compass, Translate } from "@phosphor-icons/react";
import type { RouteStop, StopId } from "../data/routeStops";
import {
  formatCoordinates,
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
} from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";
import { StopPicture } from "./StopPicture";
import { StopSceneOverlay } from "./StopSceneOverlay";

export interface StopChapterProps {
  stop: RouteStop;
  cardLang: Language;
  isActive: boolean;
  isWindowOpen?: boolean;
  onToggleCardLang: (stopId: StopId) => void;
  onOpenWindow: (stopId: StopId, sourceEl?: HTMLElement | null) => void;
}

const MAX_TILT_DEG = 2.2;

/**
 * Calibrated altitude window-frost intensity per stop.
 * Accounts for elevation plus Erzincan's sheltered sunlit canyon thaw.
 */
const STOP_FROST_INTENSITY: Record<StopId, number> = {
  ankara: 0.12,
  kayseri: 0.35,
  sivas: 0.62,
  erzincan: 0.28,
  erzurum: 0.95,
  kars: 0.82,
};

export function getStopFrostIntensity(stop: RouteStop): number {
  const calibrated = STOP_FROST_INTENSITY[stop.id];
  if (calibrated !== undefined) {
    return calibrated;
  }
  return Math.min(
    0.95,
    Math.max(0.1, ((stop.altitudeMeters - 780) / 1150) * 0.9)
  );
}

interface FrostCornerSvgProps {
  className: string;
  opacity: number;
}

function FrostCornerSvg({ className, opacity }: FrostCornerSvgProps) {
  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ opacity }}
    >
      {/* Primary dendritic ice-fern fronds hugging the glass corner */}
      <g
        stroke="rgba(228, 244, 255, 0.82)"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 2 C14 7, 25 14, 38 25" strokeWidth="0.9" />
        <path d="M12 7 L19 3 M16 10 L25 9 M22 14 L30 13 M27 18 L34 19" strokeWidth="0.6" />
        <path d="M11 8 L9 16 M18 12 L15 21 M24 16 L22 25" strokeWidth="0.55" />

        <path d="M2 10 C10 18, 16 28, 21 44" strokeWidth="0.75" />
        <path d="M8 18 L15 22 M12 24 L19 29 M15 31 L22 35" strokeWidth="0.5" />
        <path d="M7 20 L4 28 M11 27 L8 35 M14 34 L12 41" strokeWidth="0.5" />

        <path d="M10 2 C22 6, 35 9, 52 10" strokeWidth="0.72" />
        <path d="M22 6 L29 3 M31 8 L38 5 M40 9 L46 7" strokeWidth="0.5" />
        <path d="M24 6 L28 12 M34 8 L37 14 M43 9 L46 13" strokeWidth="0.45" />
      </g>

      {/* Fine crystalline rime needles & micro-spurs */}
      <g stroke="rgba(186, 226, 252, 0.65)" strokeLinecap="round" strokeWidth="0.5">
        <path d="M2 24 C7 31, 10 42, 10 56" />
        <path d="M24 2 C34 4, 46 4, 62 3" />
        <path d="M6 34 L11 38 M8 43 L12 46 M34 4 L39 8 M46 4 L50 7" />
      </g>

      {/* Tiny crystalline frost flecks along the corner seam */}
      <g fill="rgba(238, 248, 255, 0.78)">
        <circle cx="9" cy="9" r="1.1" />
        <circle cx="19" cy="6" r="0.85" />
        <circle cx="6" cy="19" r="0.85" />
        <circle cx="29" cy="15" r="0.75" />
        <circle cx="15" cy="29" r="0.75" />
        <circle cx="42" cy="7" r="0.65" />
        <circle cx="7" cy="42" r="0.65" />
      </g>
    </svg>
  );
}

interface WindowFrostOverlayProps {
  stop: RouteStop;
  size?: "card" | "lightbox";
}

export function WindowFrostOverlay({
  stop,
  size = "card",
}: WindowFrostOverlayProps) {
  const intensity = getStopFrostIntensity(stop);
  const cornerOpacity = Math.min(0.84, Math.max(0.06, intensity * 0.84));
  const cornerSizeClass =
    size === "lightbox"
      ? "h-20 w-20 sm:h-28 sm:w-28"
      : "h-14 w-14 sm:h-20 sm:w-20";

  return (
    <div
      data-frost-overlay={stop.id}
      data-frost-intensity={intensity.toFixed(2)}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
    >
      {/* Perimeter crystalline frost-rime vignette driven by --frost-opacity */}
      <div
        className="frost-vignette absolute inset-0"
        style={
          {
            "--frost-opacity": intensity,
            boxShadow: `inset 0 0 ${Math.round(12 + intensity * 24)}px rgba(198, 232, 255, ${(0.07 + intensity * 0.24).toFixed(3)}), inset 0 0 ${Math.round(3 + intensity * 7)}px rgba(238, 248, 255, ${(0.05 + intensity * 0.22).toFixed(3)})`,
          } as CSSProperties
        }
      />

      {/* Delicate SVG crystalline frost corner filigree */}
      <FrostCornerSvg
        className={`absolute top-0 left-0 ${cornerSizeClass}`}
        opacity={cornerOpacity}
      />
      <FrostCornerSvg
        className={`absolute top-0 right-0 -scale-x-100 ${cornerSizeClass}`}
        opacity={cornerOpacity}
      />
      <FrostCornerSvg
        className={`absolute bottom-0 left-0 -scale-y-100 ${cornerSizeClass}`}
        opacity={cornerOpacity * 0.88}
      />
      <FrostCornerSvg
        className={`absolute right-0 bottom-0 -scale-x-100 -scale-y-100 ${cornerSizeClass}`}
        opacity={cornerOpacity * 0.88}
      />
    </div>
  );
}

export function StopChapter({
  stop,
  cardLang,
  isActive,
  isWindowOpen = false,
  onToggleCardLang,
  onOpenWindow,
}: StopChapterProps) {
  const { displayedLang, fadeClassName } = useLanguageFade(cardLang);
  const strings = UI_STRINGS[displayedLang].postcard;
  const mapUnits = UI_STRINGS[displayedLang].map;
  const isFirstStop = stop.order === 1;

  const articleRef = useRef<HTMLElement>(null);
  const glintRef = useRef<HTMLDivElement>(null);
  const windowSourceRef = useRef<HTMLDivElement>(null);
  const tiltEnabledRef = useRef(false);
  const rotateXToRef = useRef<gsap.QuickToFunc | null>(null);
  const rotateYToRef = useRef<gsap.QuickToFunc | null>(null);
  const glintOpacityToRef = useRef<gsap.QuickToFunc | null>(null);

  // Desktop fine-pointer 3D tilt & warm lantern specular glint (zero React re-renders)
  useEffect(() => {
    const articleEl = articleRef.current;
    const glintEl = glintRef.current;
    if (!articleEl || !glintEl || typeof window === "undefined") {
      return;
    }

    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!finePointer || prefersReducedMotion) {
      tiltEnabledRef.current = false;
      return;
    }

    tiltEnabledRef.current = true;

    const ctx = gsap.context(() => {
      gsap.set(articleEl, { transformPerspective: 1200 });
      rotateXToRef.current = gsap.quickTo(articleEl, "rotateX", {
        duration: 0.45,
        ease: "power3.out",
      });
      rotateYToRef.current = gsap.quickTo(articleEl, "rotateY", {
        duration: 0.45,
        ease: "power3.out",
      });
      glintOpacityToRef.current = gsap.quickTo(glintEl, "opacity", {
        duration: 0.32,
        ease: "power2.out",
      });
    }, articleRef);

    return () => {
      tiltEnabledRef.current = false;
      rotateXToRef.current = null;
      rotateYToRef.current = null;
      glintOpacityToRef.current = null;
      ctx.revert();
    };
  }, []);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!tiltEnabledRef.current || event.pointerType !== "mouse") {
      return;
    }

    const articleEl = articleRef.current;
    const glintEl = glintRef.current;
    if (!articleEl || !glintEl) {
      return;
    }

    const rect = articleEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const relX = Math.max(
      0,
      Math.min(1, (event.clientX - rect.left) / rect.width)
    );
    const relY = Math.max(
      0,
      Math.min(1, (event.clientY - rect.top) / rect.height)
    );
    const nx = relX * 2 - 1;
    const ny = relY * 2 - 1;

    rotateXToRef.current?.(-ny * MAX_TILT_DEG);
    rotateYToRef.current?.(nx * MAX_TILT_DEG);

    glintEl.style.setProperty("--glint-x", `${(relX * 100).toFixed(1)}%`);
    glintEl.style.setProperty("--glint-y", `${(relY * 100).toFixed(1)}%`);
    glintOpacityToRef.current?.(1);
  };

  const handlePointerLeave = () => {
    if (!tiltEnabledRef.current) {
      return;
    }
    rotateXToRef.current?.(0);
    rotateYToRef.current?.(0);
    glintOpacityToRef.current?.(0);
  };

  const handleOpenWindow = () => {
    if (tiltEnabledRef.current) {
      rotateXToRef.current?.(0);
      rotateYToRef.current?.(0);
      glintOpacityToRef.current?.(0);
    }
    onOpenWindow(stop.id, windowSourceRef.current);
  };

  const buttonLabel =
    cardLang === "en" ? strings.translateToTurkish : strings.showOriginal;

  return (
    <section
      id={`stop-${stop.id}`}
      data-stop-chapter={stop.id}
      className="flex scroll-mt-24 flex-col justify-center py-7 lg:min-h-[86dvh] lg:scroll-mt-10 lg:py-10"
    >
      {/* Vintage Postcard Frame */}
      <article
        ref={articleRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        className="relative overflow-hidden rounded-2xl border transition-[border-color,box-shadow] duration-500 will-change-transform"
        style={{
          backgroundColor: stop.palette.surface,
          transformStyle: "preserve-3d",
          borderColor: isActive
            ? `${stop.palette.accent}66`
            : "rgba(255, 255, 255, 0.11)",
          boxShadow: isActive
            ? `0 24px 60px -18px rgba(0, 0, 0, 0.72), 0 0 0 1px ${stop.palette.accent}24`
            : "0 18px 42px -20px rgba(0, 0, 0, 0.55)",
        }}
      >
        {/* Subtle warm archival paper grain texture on the card body */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] opacity-[0.055] mix-blend-soft-light"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255, 244, 224, 0.55) 0.5px, transparent 0.5px), radial-gradient(rgba(16, 12, 8, 0.65) 0.5px, transparent 0.5px), repeating-linear-gradient(0deg, rgba(255, 240, 214, 0.08) 0px, rgba(255, 240, 214, 0.08) 1px, transparent 1px, transparent 4px)",
            backgroundSize: "6px 6px, 9px 9px, 100% 4px",
            backgroundPosition: "0 0, 3px 4px, 0 0",
          }}
        />

        {/* Warm diagonal lantern-glass radial specular sheen driven by pointer */}
        <div
          ref={glintRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-2xl opacity-0 mix-blend-screen"
          style={
            {
              "--glint-x": "50%",
              "--glint-y": "50%",
              backgroundImage: `radial-gradient(420px circle at var(--glint-x) var(--glint-y), rgba(255, 236, 194, 0.16) 0%, ${stop.palette.accent}1C 34%, transparent 66%), linear-gradient(128deg, transparent 22%, rgba(255, 240, 210, 0.05) 45%, rgba(255, 245, 224, 0.12) 50%, rgba(255, 240, 210, 0.04) 55%, transparent 78%)`,
            } as CSSProperties
          }
        />

        {/* Subtle inner vintage postcard hairline border */}
        <div
          className="pointer-events-none absolute inset-2.5 z-10 rounded-xl border border-white/[0.07]"
          aria-hidden="true"
        />

        {/* Postcard Illustration Window */}
        <div className="relative z-[2] p-4 pb-0 sm:p-5 sm:pb-0">
          <div
            ref={windowSourceRef}
            data-window-source={stop.id}
            data-window-open={isWindowOpen ? "true" : undefined}
            onClick={handleOpenWindow}
            className="group/window relative aspect-video w-full cursor-pointer overflow-hidden rounded-lg border border-white/10 bg-[#0B0F16]"
          >
            <div
              data-stop-parallax
              className="relative h-full w-full will-change-transform"
            >
              <StopPicture
                stopId={stop.id}
                fallbackSrc={stop.image}
                alt={stop.imageAlt[displayedLang]}
                loading={stop.order <= 2 ? "eager" : "lazy"}
                pictureClassName="block h-full w-full"
                className="h-full w-full object-cover"
                sizes="(min-width: 1024px) 56vw, 94vw"
              />
              <StopSceneOverlay stopId={stop.id} isActive={isActive} />
            </div>

            {/* Altitude-driven crystalline window-frost rime & corner filigree */}
            <WindowFrostOverlay stop={stop} size="card" />

            {/* Subtle bottom vignette inside photo frame */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] h-20"
              style={{
                background:
                  "linear-gradient(180deg, rgba(14,19,27,0) 0%, rgba(14,19,27,0.72) 100%)",
              }}
            />

            {/* Corner Stop Index Tag */}
            <div
              className={`absolute top-3 left-3 z-[8] inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0E131B]/82 px-2 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-[#F2F4F8] backdrop-blur-sm sm:gap-2 sm:px-2.5 sm:text-[11px] ${fadeClassName}`}
            >
              <span style={{ color: stop.palette.accent }}>
                {strings.stopPrefix} 0{stop.order}
              </span>
              <span className="text-white/25">/</span>
              <span className="text-[#CBD4E1]">{stop.arrivalTime}</span>
            </div>

            {/* "Look Out the Compartment Window" Expand Control */}
            <button
              type="button"
              data-expand-window={stop.id}
              onClick={(event) => {
                event.stopPropagation();
                handleOpenWindow();
              }}
              aria-label={`${strings.expandWindow} — ${stop.name}`}
              className="absolute top-3 right-3 z-[8] inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/18 bg-[#0E131B]/78 px-2 py-1 font-mono text-[10px] font-medium tracking-[0.06em] text-[#F2F4F8] shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-[#E09F3E]/80 hover:bg-[#0E131B]/95 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-2.5 sm:text-[11px] [@media(hover:hover)]:opacity-65 [@media(hover:hover)]:group-hover/window:opacity-100 [@media(hover:none)]:opacity-90"
            >
              <ArrowsOutSimple
                size={13}
                weight="bold"
                style={{ color: stop.palette.accent }}
                aria-hidden="true"
              />
              <span className={fadeClassName}>{strings.expandWindow}</span>
            </button>

            {/* Train-Ticket-Style Arrival Stamp in Corner
                NOTE: GSAP stamp-inking owns opacity/transform on [data-stamp].
                useLanguageFade's fadeClassName is strictly isolated to the inner <span>. */}
            <div
              data-stamp={stop.id}
              className="absolute right-3 bottom-3 z-[8] -rotate-2 rounded-sm border-2 bg-[#0E131B]/90 px-3 py-1.5 backdrop-blur-sm will-change-transform"
              style={{
                borderColor: `${stop.palette.accent}D9`,
                boxShadow: `inset 0 0 0 1px ${stop.palette.accent}44, 0 6px 18px rgba(0,0,0,0.45)`,
              }}
            >
              {/* Transient ink-glow ring pulsed on stamp impact */}
              <span
                data-stamp-ring={stop.id}
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 rounded-sm border-2 opacity-0"
                style={{ borderColor: stop.palette.accent }}
              />
              {/* Subtle ticket-ink distress grain */}
              <span
                aria-hidden="true"
                className="ticket-stamp-grain pointer-events-none absolute inset-0 opacity-35 mix-blend-overlay"
              />
              {/* Double-stamped hairline inner seal */}
              <div
                className="relative border border-dashed px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.16em] uppercase sm:text-[11px]"
                style={{
                  borderColor: `${stop.palette.accent}7A`,
                  color: stop.palette.accent,
                }}
              >
                <span className={fadeClassName}>
                  {stop.stampLabel[displayedLang]}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Postcard Editorial Body (inner container for non-conflicting entrance motion) */}
        <div data-stop-editorial={stop.id} className="relative z-10 p-5 sm:p-6">
          {/* City Header, Coordinates & Per-Card Translate Button */}
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-white/10 pb-4">
            <div className={fadeClassName}>
              <h2
                className="pb-0.5 text-3xl font-semibold tracking-tight sm:text-4xl"
                style={{
                  fontFamily: "var(--font-display)",
                  color: stop.palette.text,
                  lineHeight: 1.06,
                }}
              >
                {stop.name}
              </h2>
              <p
                className="mt-1 text-sm"
                style={{ color: stop.palette.textMuted }}
              >
                {stop.stationName[displayedLang]} · {stop.region[displayedLang]}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <button
                type="button"
                data-translate-btn={stop.id}
                onClick={() => onToggleCardLang(stop.id)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-[#0E131B]/75 px-3 py-1 font-mono text-[11px] font-medium text-[#F2F4F8] transition-all duration-150 hover:border-[#E09F3E]/80 hover:bg-[#0E131B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.98]"
              >
                <Translate
                  size={13}
                  weight="regular"
                  style={{ color: stop.palette.accent }}
                  aria-hidden="true"
                />
                <span>{buttonLabel}</span>
              </button>

              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#CBD4E1]">
                <Compass
                  size={13}
                  weight="regular"
                  style={{ color: stop.palette.accent }}
                  aria-hidden="true"
                />
                <span>
                  {formatCoordinates(stop.coordinates.lat, stop.coordinates.lng)}
                </span>
              </div>
            </div>
          </div>

          {/* Postcard Ticket Telemetry Strip */}
          <dl className={`mt-4 grid grid-cols-3 gap-4 font-mono ${fadeClassName}`}>
            <div>
              <dt
                className="text-[10px] tracking-[0.14em] uppercase"
                style={{ color: stop.palette.textMuted }}
              >
                {strings.distance}
              </dt>
              <dd
                className="mt-1 text-sm font-medium tabular-nums sm:text-base"
                style={{ color: stop.palette.text }}
              >
                {formatLocaleNumber(stop.km, displayedLang)} {mapUnits.distanceUnit}
              </dd>
            </div>

            <div>
              <dt
                className="text-[10px] tracking-[0.14em] uppercase"
                style={{ color: stop.palette.textMuted }}
              >
                {strings.elevation}
              </dt>
              <dd
                className="mt-1 text-sm font-medium tabular-nums sm:text-base"
                style={{ color: stop.palette.accent }}
              >
                {formatLocaleNumber(stop.altitudeMeters, displayedLang)}{" "}
                {mapUnits.elevationUnit}
              </dd>
            </div>

            <div>
              <dt
                className="text-[10px] tracking-[0.14em] uppercase"
                style={{ color: stop.palette.textMuted }}
              >
                {isFirstStop ? strings.departure : strings.arrival}
              </dt>
              <dd
                className="mt-1 text-sm font-medium tabular-nums sm:text-base"
                style={{ color: stop.palette.text }}
              >
                {stop.arrivalTime}
              </dd>
            </div>
          </dl>

          {/* Tactile Die-Cut Railway Ticket Perforation & Side Notches */}
          <div
            aria-hidden="true"
            className="relative -mx-5 my-4 flex items-center sm:-mx-6"
          >
            <span
              className="pointer-events-none relative z-20 h-5 w-5 -translate-x-1/2 shrink-0 rounded-full border transition-colors duration-500"
              style={{
                backgroundColor: "var(--scene-bg)",
                borderColor: isActive
                  ? `${stop.palette.accent}55`
                  : "rgba(255, 255, 255, 0.14)",
                boxShadow: "inset -2px 0 6px rgba(0, 0, 0, 0.45)",
              }}
            />
            <span className="h-px flex-1 border-t border-dashed border-white/16" />
            <span
              className="mx-2 h-1.5 w-1.5 rotate-45 opacity-45"
              style={{ backgroundColor: stop.palette.accent }}
            />
            <span className="h-px flex-1 border-t border-dashed border-white/16" />
            <span
              className="pointer-events-none relative z-20 h-5 w-5 translate-x-1/2 shrink-0 rounded-full border transition-colors duration-500"
              style={{
                backgroundColor: "var(--scene-bg)",
                borderColor: isActive
                  ? `${stop.palette.accent}55`
                  : "rgba(255, 255, 255, 0.14)",
                boxShadow: "inset 2px 0 6px rgba(0, 0, 0, 0.45)",
              }}
            />
          </div>

          {/* Editorial Narrative */}
          <div className={fadeClassName}>
            <h3
              className="text-xl font-semibold tracking-tight sm:text-2xl"
              style={{
                fontFamily: "var(--font-display)",
                color: stop.palette.accent,
                lineHeight: 1.15,
              }}
            >
              {stop.editorialTitle[displayedLang]}
            </h3>

            <p
              className="mt-2.5 max-w-[62ch] text-sm leading-relaxed sm:text-[15px]"
              style={{ color: stop.palette.text }}
            >
              {stop.editorialBody[displayedLang]}
            </p>
          </div>

          {/* Postcard Line Note */}
          <div
            className={`mt-5 flex items-start gap-3 border-t border-white/10 pt-3.5 ${fadeClassName}`}
          >
            <span
              className="mt-0.5 shrink-0 font-mono text-[10px] tracking-[0.15em] uppercase"
              style={{ color: stop.palette.accent }}
            >
              {strings.routeHighlight}
            </span>
            <p
              className="text-xs leading-relaxed sm:text-sm"
              style={{ color: stop.palette.textMuted }}
            >
              {stop.highlight[displayedLang]}
            </p>
          </div>
        </div>
      </article>

      {/* Subtle Postcard Caption beneath the frame */}
      <div className="mt-2.5 flex items-center justify-between gap-4 px-1">
        <span
          className={`font-mono text-[11px] tracking-[0.1em] text-[#A8B3C4]/85 ${fadeClassName}`}
        >
          {stop.tagline[displayedLang]}
        </span>
      </div>
    </section>
  );
}
