import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowUp,
  CheckCircle,
  DownloadSimple,
  SealCheck,
  Stamp,
  Ticket,
  Train,
} from "@phosphor-icons/react";
import {
  JOURNEY_SUMMARY,
  ROUTE_STOPS,
  type StopId,
} from "../data/routeStops";
import {
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
} from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";

gsap.registerPlugin(ScrollTrigger);

interface TerminusPassportProps {
  lang: Language;
  visitedStops: ReadonlySet<StopId>;
  onSelectStop: (stopId: StopId) => void;
  onReturnToDeparture: () => void;
}

const STUB_PUNCH_BARS: ReadonlyArray<{ x: number; w: number; op: number }> = [
  { x: 0, w: 3, op: 0.72 },
  { x: 6, w: 1.5, op: 0.42 },
  { x: 10, w: 4, op: 0.86 },
  { x: 17, w: 1.5, op: 0.5 },
  { x: 21, w: 2.5, op: 0.76 },
  { x: 26, w: 1, op: 0.38 },
  { x: 30, w: 4.5, op: 0.88 },
  { x: 37, w: 2, op: 0.56 },
  { x: 42, w: 1.5, op: 0.7 },
  { x: 46, w: 3.5, op: 0.82 },
  { x: 52, w: 1.5, op: 0.44 },
  { x: 57, w: 2.5, op: 0.76 },
  { x: 62, w: 4, op: 0.9 },
  { x: 69, w: 1.5, op: 0.48 },
  { x: 74, w: 3, op: 0.74 },
  { x: 80, w: 1.5, op: 0.46 },
  { x: 84, w: 3.5, op: 0.84 },
  { x: 90, w: 2, op: 0.6 },
  { x: 95, w: 1, op: 0.42 },
  { x: 99, w: 4, op: 0.86 },
  { x: 106, w: 2, op: 0.54 },
  { x: 111, w: 3, op: 0.78 },
  { x: 117, w: 1.5, op: 0.48 },
  { x: 121, w: 3, op: 0.8 },
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildCommemorativeTicketSvg(
  lang: Language,
  visitedStops: ReadonlySet<StopId>
): string {
  const strings = UI_STRINGS[lang].passport;
  const stampedTotal = visitedStops.size;

  const stampMarkup = ROUTE_STOPS.map((stop, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 64 + col * 366;
    const y = 266 + row * 134;
    const isStamped = visitedStops.has(stop.id);
    const strokeColor = isStamped ? stop.palette.accent : "#475569";
    const fillColor = isStamped ? stop.palette.surface : "#121822";
    const textColor = isStamped ? "#F2F4F8" : "#64748B";
    const badgeText = isStamped ? strings.stampedLabel : strings.unvisitedLabel;
    const kmLabel = `${formatLocaleNumber(stop.km, lang)} km · ${formatLocaleNumber(stop.altitudeMeters, lang)} m`;

    return `
      <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="340" height="110" rx="12" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${isStamped ? "2" : "1.2"}" ${isStamped ? "" : 'stroke-dasharray="6 5"'} />
        <rect x="8" y="8" width="324" height="94" rx="8" fill="none" stroke="${strokeColor}" stroke-opacity="0.32" stroke-dasharray="3 3" />
        <text x="22" y="34" fill="${strokeColor}" font-family="monospace" font-size="13" font-weight="700" letter-spacing="2">0${stop.order} · ${escapeXml(stop.arrivalTime)}</text>
        <text x="318" y="34" text-anchor="end" fill="${strokeColor}" font-family="monospace" font-size="11" font-weight="600" letter-spacing="1.4">${escapeXml(badgeText.toUpperCase())}</text>
        <text x="22" y="68" fill="${textColor}" font-family="Georgia, serif" font-size="28" font-weight="700">${escapeXml(stop.name)}</text>
        <text x="22" y="90" fill="#9FB0C4" font-family="monospace" font-size="12" letter-spacing="0.8">${escapeXml(kmLabel)}</text>
      </g>
    `;
  }).join("");

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="640" viewBox="0 0 1200 640">
      <defs>
        <linearGradient id="ticket-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0E131B" />
          <stop offset="52%" stop-color="#141824" />
          <stop offset="100%" stop-color="#1A1016" />
        </linearGradient>
        <linearGradient id="route-accent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#E09F3E" />
          <stop offset="50%" stop-color="#7DB89B" />
          <stop offset="100%" stop-color="#D65A62" />
        </linearGradient>
      </defs>

      <rect width="1200" height="640" rx="24" fill="url(#ticket-bg)" />
      <rect x="20" y="20" width="1160" height="600" rx="18" fill="none" stroke="rgba(242,244,248,0.16)" stroke-width="1.5" />
      <rect x="30" y="30" width="1140" height="580" rx="14" fill="none" stroke="rgba(224,159,62,0.28)" stroke-width="1" stroke-dasharray="5 5" />

      <text x="64" y="82" fill="#E09F3E" font-family="monospace" font-size="15" font-weight="600" letter-spacing="3.5">${escapeXml(strings.ticketSubheader)}</text>
      <text x="1136" y="82" text-anchor="end" fill="#D65A62" font-family="monospace" font-size="14" font-weight="600" letter-spacing="2.4">${stampedTotal} / ${ROUTE_STOPS.length} ${escapeXml(strings.stampedCount.toUpperCase())}</text>

      <text x="64" y="138" fill="#F2F4F8" font-family="Georgia, serif" font-size="44" font-weight="700">${escapeXml(strings.ticketHeader)}</text>

      <line x1="64" y1="164" x2="1136" y2="164" stroke="url(#route-accent)" stroke-width="3" />

      <text x="64" y="198" fill="#CBD4E1" font-family="monospace" font-size="14" letter-spacing="1.4">${escapeXml(strings.ticketRoute)}</text>
      <text x="64" y="228" fill="#E09F3E" font-family="monospace" font-size="13" font-weight="600" letter-spacing="2">${escapeXml(strings.ticketMetrics)}</text>

      ${stampMarkup}

      <line x1="64" y1="548" x2="1136" y2="548" stroke="rgba(242,244,248,0.14)" stroke-width="1" stroke-dasharray="6 6" />
      <text x="64" y="582" fill="#A8B3C4" font-family="monospace" font-size="13" letter-spacing="1.6">${escapeXml(strings.ticketFooterNote)}</text>
      <text x="1136" y="582" text-anchor="end" fill="#F2F4F8" font-family="monospace" font-size="13" font-weight="600" letter-spacing="2">${escapeXml(strings.lineCode)}</text>
    </svg>
  `.trim();
}

export function TerminusPassport({
  lang,
  visitedStops,
  onSelectStop,
  onReturnToDeparture,
}: TerminusPassportProps) {
  const [exportState, setExportState] = useState<"idle" | "exporting" | "done">(
    "idle"
  );
  const { displayedLang, fadeClassName } = useLanguageFade(lang);
  const passportStrings = UI_STRINGS[displayedLang].passport;
  const footerStrings = UI_STRINGS[displayedLang].footer;
  const heroStrings = UI_STRINGS[displayedLang].hero;
  const mapStrings = UI_STRINGS[displayedLang].map;

  const ticketStageRef = useRef<HTMLDivElement>(null);
  const ticketCardRef = useRef<HTMLDivElement>(null);
  const completionSealRef = useRef<HTMLDivElement>(null);
  const completionRingRef = useRef<HTMLSpanElement>(null);

  const stampedCount = visitedStops.size;
  const isJourneyComplete = stampedCount === ROUTE_STOPS.length;
  const originStop = ROUTE_STOPS[0];
  const terminusStop = ROUTE_STOPS[ROUTE_STOPS.length - 1];

  // Progress bar fill ratio along the 6-dot route bar
  const routeFillPercent =
    ROUTE_STOPS.length > 1
      ? Math.min(
          100,
          Math.max(0, ((stampedCount - 1) / (ROUTE_STOPS.length - 1)) * 100)
        )
      : 0;

  // Desktop-only 3D tilt (±4deg via gsap.quickTo, zero React re-renders) + dynamic metallic foil sheen
  useEffect(() => {
    const stageEl = ticketStageRef.current;
    const cardEl = ticketCardRef.current;
    if (!stageEl || !cardEl || typeof window === "undefined") {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const hasFinePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)"
    ).matches;

    if (prefersReducedMotion || !hasFinePointer) {
      return;
    }

    let handlePointerMove: ((event: PointerEvent) => void) | null = null;
    let handlePointerLeave: (() => void) | null = null;

    const ctx = gsap.context(() => {
      gsap.set(cardEl, {
        transformPerspective: 1100,
        transformOrigin: "50% 50%",
      });

      const rotateXTo = gsap.quickTo(cardEl, "rotationX", {
        duration: 0.42,
        ease: "power3.out",
      });
      const rotateYTo = gsap.quickTo(cardEl, "rotationY", {
        duration: 0.42,
        ease: "power3.out",
      });

      handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType === "touch") {
          return;
        }
        const rect = cardEl.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          return;
        }

        const nx = Math.max(
          0,
          Math.min(1, (event.clientX - rect.left) / rect.width)
        );
        const ny = Math.max(
          0,
          Math.min(1, (event.clientY - rect.top) / rect.height)
        );

        rotateYTo((nx - 0.5) * 8);
        rotateXTo((0.5 - ny) * 8);

        cardEl.style.setProperty("--foil-x", `${(nx * 100).toFixed(1)}%`);
        cardEl.style.setProperty("--foil-y", `${(ny * 100).toFixed(1)}%`);
        cardEl.style.setProperty("--foil-active", "1");
      };

      handlePointerLeave = () => {
        rotateXTo(0);
        rotateYTo(0);
        cardEl.style.setProperty("--foil-x", "50%");
        cardEl.style.setProperty("--foil-y", "45%");
        cardEl.style.setProperty("--foil-active", "0");
      };

      stageEl.addEventListener("pointermove", handlePointerMove);
      stageEl.addEventListener("pointerleave", handlePointerLeave);
    }, ticketStageRef);

    return () => {
      if (handlePointerMove) {
        stageEl.removeEventListener("pointermove", handlePointerMove);
      }
      if (handlePointerLeave) {
        stageEl.removeEventListener("pointerleave", handlePointerLeave);
      }
      cardEl.style.removeProperty("--foil-x");
      cardEl.style.removeProperty("--foil-y");
      cardEl.style.removeProperty("--foil-active");
      ctx.revert();
    };
  }, []);

  // 6 / 6 Completion Conductor Seal impact + transient gold ring glow celebration
  useEffect(() => {
    if (!isJourneyComplete || typeof window === "undefined") {
      return;
    }

    const stageEl = ticketStageRef.current;
    const sealEl = completionSealRef.current;
    const ringEl = completionRingRef.current;
    if (!stageEl || !sealEl) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) {
      return;
    }

    const ctx = gsap.context(() => {
      const rect = stageEl.getBoundingClientRect();
      const isAlreadyNearViewport = rect.top < window.innerHeight * 0.96;

      gsap.set(sealEl, {
        opacity: 0,
        scale: 1.72,
        rotation: -12,
        transformOrigin: "50% 50%",
      });

      const tl = gsap.timeline(
        isAlreadyNearViewport
          ? { delay: 0.08 }
          : {
              scrollTrigger: {
                trigger: stageEl,
                start: "top 90%",
                once: true,
                invalidateOnRefresh: true,
              },
            }
      );

      tl.to(sealEl, {
        opacity: 1,
        scale: 0.94,
        rotation: -2.2,
        duration: 0.34,
        ease: "power4.in",
      }).to(sealEl, {
        scale: 1,
        rotation: -2,
        duration: 0.18,
        ease: "back.out(2.2)",
      });

      if (ringEl) {
        tl.fromTo(
          ringEl,
          { opacity: 0.92, scale: 0.88 },
          {
            opacity: 0,
            scale: 1.52,
            duration: 0.62,
            ease: "power2.out",
          },
          "-=0.2"
        );
      }
    }, ticketStageRef);

    return () => {
      ctx.revert();
    };
  }, [isJourneyComplete]);

  const handleExportTicket = useCallback(async () => {
    setExportState("exporting");

    try {
      const svgString = buildCommemorativeTicketSvg(lang, visitedStops);
      const svgBlob = new Blob([svgString], {
        type: "image/svg+xml;charset=utf-8",
      });
      const svgUrl = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.decoding = "async";

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to render ticket SVG"));
        img.src = svgUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 640;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(svgUrl);
        throw new Error("Canvas context unavailable");
      }

      ctx.drawImage(img, 0, 0, 1200, 640);
      URL.revokeObjectURL(svgUrl);

      const pngUrl = canvas.toDataURL("image/png");
      const anchor = document.createElement("a");
      anchor.href = pngUrl;
      anchor.download = UI_STRINGS[lang].passport.ticketFilename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      setExportState("done");
      window.setTimeout(() => setExportState("idle"), 2600);
    } catch {
      setExportState("idle");
    }
  }, [lang, visitedStops]);

  const metricsReadout = `${formatLocaleNumber(JOURNEY_SUMMARY.totalKm, displayedLang)} ${mapStrings.distanceUnit} · ${formatLocaleNumber(JOURNEY_SUMMARY.maxAltitudeMeters, displayedLang)} ${mapStrings.elevationUnit}`;

  return (
    <footer
      data-terminus-passport
      className="relative z-10 border-t border-white/12 bg-[#0B0F16]/92"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
        {/* Commemorative Railway Boarding Pass Card */}
        <div className="relative overflow-hidden rounded-2xl border border-white/14 bg-gradient-to-br from-[#16121A] via-[#131722] to-[#1D1218] p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] sm:p-8">
          <div
            className="pointer-events-none absolute inset-3 rounded-xl border border-dashed border-white/10"
            aria-hidden="true"
          />

          <div className={`relative z-10 ${fadeClassName}`}>
            {/* Boarding Pass Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <p className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-[#D65A62] uppercase">
                  <Ticket size={14} weight="fill" aria-hidden="true" />
                  <span>{passportStrings.eyebrow}</span>
                </p>
                <h2
                  className="mt-2 text-3xl font-semibold tracking-tight text-[#F2F4F8] sm:text-4xl"
                  style={{ fontFamily: "var(--font-display)", lineHeight: 1.08 }}
                >
                  {passportStrings.title}
                </h2>
                <p className="mt-2 max-w-[60ch] text-sm text-[#B5C0D0]">
                  {passportStrings.subtitle}
                </p>
              </div>

              <div className="flex flex-col items-start gap-1 font-mono text-xs sm:items-end">
                <span className="rounded-full border border-[#E09F3E]/35 bg-[#E09F3E]/12 px-3 py-1 text-[11px] font-medium tracking-[0.16em] text-[#E09F3E]">
                  {passportStrings.lineCode}
                </span>
                <span className="mt-1 text-[11px] tracking-[0.14em] text-[#A8B3C4]">
                  {passportStrings.stampedCount}:{" "}
                  <strong className="text-[#F2F4F8]">
                    {stampedCount} / {ROUTE_STOPS.length}
                  </strong>
                </span>
              </div>
            </div>

            {/* Interactive 3D Foil-Stamped Vintage TCDD Boarding Pass Preview */}
            <div className="mt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#E09F3E]/90 uppercase">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#E09F3E] shadow-[0_0_8px_rgba(224,159,62,0.8)]"
                    aria-hidden="true"
                  />
                  <span>{passportStrings.previewLabel}</span>
                </span>
                <span className="font-mono text-[10px] tracking-[0.18em] text-[#A8B3C4] uppercase">
                  {passportStrings.passengerClass}
                </span>
              </div>

              <div ref={ticketStageRef} className="relative">
                <div
                  ref={ticketCardRef}
                  data-interactive-ticket
                  className="ticket-notch-mask relative overflow-hidden rounded-2xl border border-[#E09F3E]/30 bg-gradient-to-br from-[#1B151E] via-[#131926] to-[#23141B] shadow-[0_22px_50px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(246,214,148,0.22)] will-change-transform"
                  style={
                    {
                      "--foil-x": "50%",
                      "--foil-y": "45%",
                      "--foil-active": "0",
                    } as React.CSSProperties
                  }
                >
                  {/* Tactile paper grain & engraved guilloché wave lines */}
                  <div
                    className="ticket-stamp-grain pointer-events-none absolute inset-0 opacity-35"
                    aria-hidden="true"
                  />
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]"
                    viewBox="0 0 900 300"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 72 Q 150 28 300 72 T 600 72 T 900 72"
                      fill="none"
                      stroke="#E09F3E"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M0 150 Q 150 106 300 150 T 600 150 T 900 150"
                      fill="none"
                      stroke="#F2F4F8"
                      strokeWidth="0.9"
                    />
                    <path
                      d="M0 228 Q 150 184 300 228 T 600 228 T 900 228"
                      fill="none"
                      stroke="#D65A62"
                      strokeWidth="1.2"
                    />
                  </svg>

                  {/* Top metallic brass-to-crimson foil edge highlight */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#E09F3E]/80 via-[#F8D99B]/85 to-[#D65A62]/80"
                    aria-hidden="true"
                  />

                  {/* Ambient brass/crimson foil shimmer layer (.foil-shimmer from index.css) */}
                  <div
                    className="foil-shimmer pointer-events-none absolute -inset-4"
                    aria-hidden="true"
                  />

                  {/* Cursor-tracked diagonal metallic specular foil sheen */}
                  <div
                    className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                    style={{
                      opacity: "calc(0.18 + var(--foil-active, 0) * 0.62)",
                      background:
                        "radial-gradient(360px circle at var(--foil-x, 50%) var(--foil-y, 45%), rgba(248, 214, 138, 0.24) 0%, rgba(214, 90, 98, 0.14) 40%, transparent 72%), linear-gradient(124deg, transparent calc(var(--foil-x, 50%) - 26%), rgba(224, 159, 62, 0.14) calc(var(--foil-x, 50%) - 10%), rgba(255, 238, 198, 0.3) var(--foil-x, 50%), rgba(214, 90, 98, 0.16) calc(var(--foil-x, 50%) + 12%), transparent calc(var(--foil-x, 50%) + 28%))",
                      mixBlendMode: "screen",
                    }}
                    aria-hidden="true"
                  />

                  {/* Inner embossed ticket hairline */}
                  <div
                    className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#E09F3E]/16"
                    aria-hidden="true"
                  />

                  {/* Ticket Body: Main Left Section + Perforation Tear Line + Right/Bottom Conductor Stub */}
                  <div className="relative z-10 flex flex-col md:flex-row">
                    {/* Left Main Ticket Section */}
                    <div className="flex-1 px-5 py-5 sm:px-8 sm:py-6">
                      {/* Ticket Top Strip: TCDD 41002 + Seat Label */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#E09F3E] uppercase">
                          <Train size={15} weight="duotone" aria-hidden="true" />
                          <span>{passportStrings.lineCode}</span>
                        </div>
                        <span className="rounded border border-[#E09F3E]/30 bg-[#0E131B]/75 px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.16em] text-[#F2E6D0] uppercase">
                          {passportStrings.seatLabel}
                        </span>
                      </div>

                      {/* Giant Editorial ANK -> KRS Display Codes */}
                      <div className="mt-5 grid grid-cols-[auto_1fr_auto] items-center gap-2.5 sm:gap-6">
                        <div className="shrink-0">
                          <div
                            className="text-4xl font-semibold tracking-tight text-[#F6F1E7] sm:text-5xl lg:text-[3.6rem]"
                            style={{
                              fontFamily: "var(--font-display)",
                              lineHeight: 0.95,
                            }}
                          >
                            {heroStrings.departureCode}
                          </div>
                          <div className="mt-1.5 whitespace-nowrap font-mono text-[9px] tracking-[0.12em] text-[#A8B3C4] uppercase sm:text-[10px] sm:tracking-[0.14em]">
                            {originStop.name} · {originStop.arrivalTime}
                          </div>
                        </div>

                        {/* Engraved Brass Rail Connector */}
                        <div className="flex min-w-0 flex-col items-center px-1">
                          <span className="whitespace-nowrap font-mono text-[9px] tracking-[0.14em] text-[#E09F3E] uppercase sm:text-[10px] sm:tracking-[0.16em]">
                            {JOURNEY_SUMMARY.estimatedDuration[displayedLang]}
                          </span>
                          <div className="relative mt-2 flex w-full items-center">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E09F3E]"
                              aria-hidden="true"
                            />
                            <span
                              className="h-px flex-1 border-t border-dashed border-[#E09F3E]/55"
                              aria-hidden="true"
                            />
                            <svg
                              width="14"
                              height="10"
                              viewBox="0 0 14 10"
                              fill="none"
                              className="shrink-0 text-[#D65A62]"
                              aria-hidden="true"
                            >
                              <path
                                d="M1 5H12.5M12.5 5L8.5 1M12.5 5L8.5 9"
                                stroke="currentColor"
                                strokeWidth="1.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </div>
                          <span className="mt-2 hidden truncate font-mono text-[10px] tabular-nums tracking-[0.12em] text-[#CBD4E1] sm:block">
                            {metricsReadout}
                          </span>
                        </div>

                        <div className="shrink-0 text-right">
                          <div
                            className="text-4xl font-semibold tracking-tight text-[#F6F1E7] sm:text-5xl lg:text-[3.6rem]"
                            style={{
                              fontFamily: "var(--font-display)",
                              lineHeight: 0.95,
                            }}
                          >
                            {heroStrings.arrivalCode}
                          </div>
                          <div className="mt-1.5 whitespace-nowrap font-mono text-[9px] tracking-[0.12em] text-[#A8B3C4] uppercase sm:text-[10px] sm:tracking-[0.14em]">
                            {terminusStop.name} · {terminusStop.arrivalTime}
                          </div>
                        </div>
                      </div>

                      {/* Mobile Metrics Readout (stacked cleanly below ANK -> KRS to avoid collision at 390px) */}
                      <div className="mt-3 flex items-center justify-center rounded-md border border-white/8 bg-[#0E131B]/50 px-3 py-1 sm:hidden">
                        <span className="font-mono text-[10px] tabular-nums tracking-[0.12em] text-[#CBD4E1]">
                          {metricsReadout}
                        </span>
                      </div>

                      {/* Mini 6-Dot Progress Route Bar + Conductor Completion Seal Row */}
                      <div className="mt-6 flex flex-col gap-4 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                        {/* Mini 6-Dot Progress Route Bar */}
                        <div className="min-w-0 flex-1">
                          <div className="relative flex items-center justify-between px-1">
                            {/* Track Rail Base */}
                            <div
                              className="pointer-events-none absolute inset-y-0 right-2 left-2 my-auto h-[2px] rounded-full bg-white/12"
                              aria-hidden="true"
                            />
                            {/* Filled Brass-to-Crimson Track Rail (GPU scaleX only) */}
                            <div
                              className="pointer-events-none absolute inset-y-0 right-2 left-2 my-auto h-[2px] origin-left rounded-full bg-gradient-to-r from-[#E09F3E] via-[#7DB89B] to-[#D65A62] transition-transform duration-300"
                              style={{
                                transform: `scaleX(${routeFillPercent / 100})`,
                              }}
                              aria-hidden="true"
                            />

                            {ROUTE_STOPS.map((stop) => {
                              const isVisited = visitedStops.has(stop.id);
                              return (
                                <button
                                  key={stop.id}
                                  type="button"
                                  onClick={() => onSelectStop(stop.id)}
                                  aria-label={`${passportStrings.jumpToStation}: ${stop.name}`}
                                  className="group/dot relative z-10 flex cursor-pointer flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E09F3E]"
                                >
                                  <span
                                    className="block h-3 w-3 rounded-full border transition-transform duration-200 group-hover/dot:scale-125"
                                    style={{
                                      backgroundColor: isVisited
                                        ? stop.palette.accent
                                        : "#111722",
                                      borderColor: isVisited
                                        ? "#F8F2E8"
                                        : "rgba(255,255,255,0.28)",
                                      boxShadow: isVisited
                                        ? `0 0 10px ${stop.palette.accent}B3`
                                        : "none",
                                    }}
                                  />
                                </button>
                              );
                            })}
                          </div>

                          <div className="mt-2 flex items-center justify-between px-0.5 font-mono text-[9px] tracking-[0.12em] text-[#8FA0B6]">
                            {ROUTE_STOPS.map((stop) => {
                              const isVisited = visitedStops.has(stop.id);
                              return (
                                <span
                                  key={stop.id}
                                  style={{
                                    color: isVisited
                                      ? stop.palette.accent
                                      : undefined,
                                  }}
                                >
                                  0{stop.order}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {/* 6 / 6 Conductor's Completion Seal OR In-Progress Dashed Outline */}
                        <div className="relative flex shrink-0 items-center justify-start sm:justify-end">
                          {isJourneyComplete ? (
                            <div
                              className="relative inline-flex items-center"
                              data-completion-seal="complete"
                            >
                              {/* Transient gold celebration ring glow */}
                              <span
                                ref={completionRingRef}
                                aria-hidden="true"
                                className="pointer-events-none absolute -inset-1.5 rounded-xl border-2 border-[#E09F3E] opacity-0 shadow-[0_0_24px_rgba(224,159,62,0.65)]"
                              />
                              <div
                                ref={completionSealRef}
                                className="relative inline-flex max-w-full -rotate-2 items-center gap-2 rounded-lg border-2 border-[#E09F3E]/85 bg-gradient-to-br from-[#E09F3E]/24 via-[#26131A]/92 to-[#D65A62]/24 px-3 py-1.5 shadow-[0_10px_24px_-10px_rgba(224,159,62,0.55),inset_0_0_0_1px_rgba(255,236,196,0.18)]"
                              >
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-[3px] rounded-[5px] border border-dashed border-[#D65A62]/65"
                                />
                                <SealCheck
                                  size={16}
                                  weight="fill"
                                  className="relative z-10 shrink-0 text-[#F4C976]"
                                  aria-hidden="true"
                                />
                                <span className="relative z-10 font-mono text-[9px] leading-tight font-bold tracking-[0.12em] text-[#F9E8C7] uppercase sm:text-[10px]">
                                  {passportStrings.completedSeal}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div
                              data-completion-seal="in-progress"
                              className="inline-flex items-center gap-2 rounded-lg border border-dashed border-white/22 bg-white/[0.02] px-3 py-1.5 font-mono text-[10px] tracking-[0.14em] text-[#98A6BA] uppercase"
                            >
                              <Stamp
                                size={13}
                                weight="regular"
                                className="shrink-0 text-[#E09F3E]/70"
                                aria-hidden="true"
                              />
                              <span>{passportStrings.inProgressSeal}</span>
                              <span className="font-semibold tabular-nums text-[#E2E8F0]">
                                {stampedCount} / {ROUTE_STOPS.length}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Desktop Vertical Perforated Tear Line + Top/Bottom Die-Cut Notches */}
                    <div
                      className="relative hidden w-px shrink-0 md:flex md:flex-col md:items-center"
                      aria-hidden="true"
                    >
                      <span className="pointer-events-none absolute -top-3.5 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full border border-white/14 bg-[#141621]" />
                      <div className="my-4 h-full border-l border-dashed border-white/25" />
                      <span className="pointer-events-none absolute -bottom-3.5 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full border border-white/14 bg-[#17131B]" />
                    </div>

                    {/* Mobile Horizontal Perforated Tear Line */}
                    <div
                      className="relative flex w-full items-center px-4 md:hidden"
                      aria-hidden="true"
                    >
                      <div className="w-full border-t border-dashed border-white/25" />
                    </div>

                    {/* Conductor Stub (Right on Desktop, Stacked Underneath on Mobile) */}
                    <div className="relative flex flex-row items-center justify-between gap-3 bg-[#0D1119]/75 px-5 py-4 md:w-[224px] md:shrink-0 md:flex-col md:items-stretch md:justify-between md:px-5 md:py-6">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#D65A62] uppercase">
                          {passportStrings.stubLabel}
                        </p>
                        <div className="mt-1.5 flex flex-col items-start gap-0.5">
                          <span
                            className="shrink-0 whitespace-nowrap text-2xl font-semibold tabular-nums text-[#F6F1E7] md:text-3xl"
                            style={{
                              fontFamily: "var(--font-display)",
                              lineHeight: 1,
                            }}
                          >
                            {stampedCount} / {ROUTE_STOPS.length}
                          </span>
                          <span className="font-mono text-[9px] tracking-[0.14em] text-[#98A6BA] uppercase">
                            {passportStrings.stampedCount}
                          </span>
                        </div>
                        <p className="mt-1.5 font-mono text-[9px] tracking-[0.14em] text-[#E09F3E]/85 uppercase">
                          {passportStrings.seatLabel}
                        </p>
                      </div>

                      {/* Vertical Barcode-Like SVG Punch Lines */}
                      <div className="flex shrink-0 flex-col items-end md:items-stretch">
                        <svg
                          viewBox="0 0 124 44"
                          className="h-9 w-[100px] text-[#E8DFCE] sm:w-[116px] md:h-12 md:w-full"
                          role="presentation"
                          aria-hidden="true"
                        >
                          {STUB_PUNCH_BARS.map((bar, idx) => (
                            <rect
                              key={idx}
                              x={bar.x}
                              y={idx % 4 === 0 ? 2 : 5}
                              width={bar.w}
                              height={idx % 4 === 0 ? 40 : 34}
                              rx={0.6}
                              fill={
                                idx % 7 === 0
                                  ? "#E09F3E"
                                  : idx % 9 === 0
                                    ? "#D65A62"
                                    : "currentColor"
                              }
                              fillOpacity={bar.op}
                            />
                          ))}
                        </svg>
                        <div className="mt-1.5 flex w-full items-center justify-between gap-1 font-mono text-[9px] tracking-[0.14em] text-[#8FA0B6]">
                          <span>{heroStrings.departureCode}</span>
                          <span className="truncate text-[#E09F3E]/75">
                            {passportStrings.lineCode.split("·")[0]?.trim()}
                          </span>
                          <span>{heroStrings.arrivalCode}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 6 Station Stamp Mini-Seals */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {ROUTE_STOPS.map((stop) => {
                const isStamped = visitedStops.has(stop.id);
                return (
                  <button
                    key={stop.id}
                    type="button"
                    data-passport-seal={stop.id}
                    data-stamped={isStamped ? "true" : "false"}
                    onClick={() => onSelectStop(stop.id)}
                    aria-label={`${passportStrings.jumpToStation}: ${stop.name}`}
                    className="group relative flex cursor-pointer flex-col items-start overflow-hidden rounded-xl border p-3 text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_28px_-12px_rgba(0,0,0,0.78)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:translate-y-0 active:scale-[0.99]"
                    style={{
                      backgroundColor: isStamped
                        ? `${stop.palette.surface}`
                        : "rgba(14, 19, 27, 0.55)",
                      borderColor: isStamped
                        ? `${stop.palette.accent}88`
                        : "rgba(255, 255, 255, 0.12)",
                      borderStyle: isStamped ? "solid" : "dashed",
                      boxShadow: isStamped
                        ? `inset 0 1px 0 ${stop.palette.accent}33`
                        : undefined,
                    }}
                  >
                    {/* Tactile hover top highlight */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${stop.palette.accent}, transparent)`,
                      }}
                    />

                    {/* Stamped subtle grain + double-ring ink watermark */}
                    {isStamped && (
                      <>
                        <span
                          aria-hidden="true"
                          className="ticket-stamp-grain pointer-events-none absolute inset-0 opacity-25"
                        />
                        <svg
                          viewBox="0 0 64 64"
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-3 -bottom-3 h-16 w-16 opacity-[0.18] transition-all duration-300 group-hover:scale-110 group-hover:opacity-[0.3]"
                        >
                          <circle
                            cx="32"
                            cy="32"
                            r="26"
                            fill="none"
                            stroke={stop.palette.accent}
                            strokeWidth="1.6"
                          />
                          <circle
                            cx="32"
                            cy="32"
                            r="20"
                            fill="none"
                            stroke={stop.palette.accent}
                            strokeWidth="1"
                            strokeDasharray="3 2.5"
                          />
                          <line
                            x1="15"
                            y1="32"
                            x2="49"
                            y2="32"
                            stroke={stop.palette.accent}
                            strokeWidth="0.8"
                            strokeOpacity="0.6"
                          />
                          <text
                            x="32"
                            y="28"
                            textAnchor="middle"
                            fill={stop.palette.accent}
                            fontFamily="monospace"
                            fontSize="9"
                            fontWeight="700"
                            letterSpacing="1"
                          >
                            0{stop.order}
                          </text>
                        </svg>
                      </>
                    )}

                    <div className="relative z-10 flex w-full items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em]">
                      <span
                        style={{
                          color: isStamped ? stop.palette.accent : "#8C9AAF",
                        }}
                      >
                        0{stop.order} · {stop.arrivalTime}
                      </span>
                      <Stamp
                        size={13}
                        weight={isStamped ? "fill" : "regular"}
                        className="transition-transform duration-200 group-hover:rotate-[-8deg] group-hover:scale-110"
                        style={{
                          color: isStamped ? stop.palette.accent : "#64748B",
                        }}
                        aria-hidden="true"
                      />
                    </div>

                    <span
                      className="relative z-10 mt-2 text-lg font-semibold tracking-tight"
                      style={{
                        fontFamily: "var(--font-display)",
                        color: isStamped ? "#F2F4F8" : "#94A3B8",
                      }}
                    >
                      {stop.name}
                    </span>

                    <span className="relative z-10 mt-1 font-mono text-[10px] tabular-nums text-[#A8B3C4]">
                      {formatLocaleNumber(stop.km, displayedLang)}{" "}
                      {mapStrings.distanceUnit} ·{" "}
                      {formatLocaleNumber(stop.altitudeMeters, displayedLang)}{" "}
                      {mapStrings.elevationUnit}
                    </span>

                    <span
                      className="relative z-10 mt-2 inline-flex rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em] uppercase transition-colors duration-200"
                      style={{
                        borderColor: isStamped
                          ? `${stop.palette.accent}66`
                          : "rgba(255,255,255,0.12)",
                        color: isStamped ? stop.palette.accent : "#8C9AAF",
                      }}
                    >
                      {isStamped
                        ? passportStrings.stampedLabel
                        : passportStrings.unvisitedLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Boarding Pass Footer Actions */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-white/12 pt-6">
              <div>
                <p className="font-mono text-xs tracking-[0.18em] text-[#D65A62] uppercase">
                  {footerStrings.terminusReached}
                </p>
                <p className="mt-1 text-sm text-[#A8B3C4]">
                  {footerStrings.summaryLine}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-export-ticket-btn
                  onClick={handleExportTicket}
                  disabled={exportState === "exporting"}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[#E09F3E]/60 bg-[#E09F3E] px-4 py-2 font-mono text-xs font-semibold text-[#0E131B] shadow-[0_6px_20px_rgba(224,159,62,0.28)] transition-all duration-150 hover:bg-[#ebb156] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.98] disabled:cursor-wait disabled:opacity-75"
                >
                  {exportState === "done" ? (
                    <CheckCircle size={15} weight="bold" aria-hidden="true" />
                  ) : (
                    <DownloadSimple size={15} weight="bold" aria-hidden="true" />
                  )}
                  <span>
                    {exportState === "exporting"
                      ? passportStrings.exportingTicket
                      : exportState === "done"
                        ? passportStrings.exportSuccess
                        : passportStrings.exportTicket}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onReturnToDeparture}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-white/18 bg-[#161E2A] px-4 py-2 font-mono text-xs font-medium text-[#F2F4F8] transition-all duration-150 hover:border-[#E09F3E]/70 hover:bg-[#1E2838] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.98]"
                >
                  <ArrowUp
                    size={14}
                    weight="bold"
                    className="text-[#E09F3E]"
                    aria-hidden="true"
                  />
                  <span>{footerStrings.backToDeparture}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
