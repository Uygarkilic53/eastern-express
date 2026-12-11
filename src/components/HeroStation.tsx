import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowDown,
  ArrowUp,
  Headphones,
  SpeakerHigh,
} from "@phosphor-icons/react";
import { UI_STRINGS, type Language } from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";
import { SplitFlapText } from "./SplitFlapText";
import { StopPicture } from "./StopPicture";
import { StopSceneOverlay } from "./StopSceneOverlay";

gsap.registerPlugin(ScrollTrigger);

interface HeroStationProps {
  lang: Language;
  soundEnabled: boolean;
  onDepartClick: () => void;
  onDepartWithSoundClick: () => void;
}

export function HeroStation({
  lang,
  soundEnabled,
  onDepartClick,
  onDepartWithSoundClick,
}: HeroStationProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { displayedLang, fadeClassName } = useLanguageFade(lang);
  const copy = UI_STRINGS[displayedLang].hero;

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion || !sectionRef.current) {
      return;
    }

    const sectionEl = sectionRef.current;

    const ctx = gsap.context(() => {
      gsap.from("[data-hero-reveal]", {
        y: 22,
        opacity: 0,
        duration: 0.9,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform",
      });

      gsap.fromTo(
        "[data-hero-bg-settle]",
        { scale: 1.05 },
        { scale: 1, duration: 1.65, ease: "power2.out" }
      );

      // Scrubbed "pulling out of Platform 1" lateral drift & gentle scale on scroll exit
      gsap.fromTo(
        "[data-hero-bg]",
        { xPercent: 0, scale: 1.02 },
        {
          xPercent: -3.5,
          scale: 1.09,
          ease: "none",
          scrollTrigger: {
            trigger: sectionEl,
            start: "top top",
            end: "bottom top",
            scrub: true,
            invalidateOnRefresh: true,
          },
        }
      );

      // Scrubbed upward fade of the editorial column into the pinned corridor
      gsap.fromTo(
        "[data-hero-content]",
        { y: 0, opacity: 1 },
        {
          y: -48,
          opacity: 0.15,
          ease: "none",
          scrollTrigger: {
            trigger: sectionEl,
            start: "top top",
            end: "bottom top",
            scrub: true,
            invalidateOnRefresh: true,
          },
        }
      );

      gsap.to("[data-scroll-arrow]", {
        y: 5,
        duration: 1.35,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden"
      style={{ backgroundColor: "var(--scene-bg)" }}
    >
      {/* Living Ankara station diorama backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          data-hero-bg
          className="relative h-full w-full opacity-80 will-change-transform"
        >
          <div
            data-hero-bg-settle
            className="relative h-full w-full will-change-transform"
          >
            <StopPicture
              stopId="ankara"
              fallbackSrc="/images/stops/ankara.jpg"
              alt=""
              ariaHidden
              loading="eager"
              fetchPriority="high"
              pictureClassName="block h-full w-full"
              className="h-full w-full object-cover object-center"
              sizes="100vw"
            />
            <StopSceneOverlay stopId="ankara" isActive variant="hero" />
          </div>
        </div>

        {/* Sculpted directional scrim: high-contrast editorial left, crisp illuminated diorama window on right */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(102deg, rgba(14,19,27,0.93) 0%, rgba(14,19,27,0.8) 38%, rgba(14,19,27,0.34) 62%, rgba(14,19,27,0.12) 84%, rgba(14,19,27,0.18) 100%)",
          }}
        />
        {/* Extra gentle readability veil on narrow screens where text spans across the diorama */}
        <div
          className="absolute inset-0 md:hidden"
          style={{
            background:
              "linear-gradient(180deg, rgba(14,19,27,0.38) 0%, rgba(14,19,27,0.28) 55%, rgba(14,19,27,0.48) 100%)",
          }}
        />
        {/* Vertical edge vignette for top chrome & seamless corridor floor */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(14,19,27,0.48) 0%, rgba(14,19,27,0) 24%, rgba(14,19,27,0) 72%, rgba(14,19,27,0.96) 100%)",
          }}
        />
      </div>

      {/* Main editorial framing */}
      <div
        data-hero-content
        className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 pt-16 pb-6 will-change-transform sm:px-6 sm:pt-20 sm:pb-10 md:px-12 md:pt-24"
      >
        <div className={`max-w-[42rem] ${fadeClassName}`}>
          <p
            data-hero-reveal
            className="font-mono text-xs tracking-[0.22em] text-[#E09F3E] uppercase"
          >
            {copy.eyebrow}
          </p>

          <h1
            data-hero-reveal
            className="mt-3.5 pb-1 text-4xl font-semibold tracking-tight text-[#F2F4F8] sm:mt-5 sm:text-6xl lg:text-7xl"
            style={{ fontFamily: "var(--font-display)", lineHeight: 1.05 }}
          >
            {copy.title}
          </h1>

          <p
            data-hero-reveal
            className="mt-4 max-w-[52ch] text-sm leading-relaxed text-[#D3DCE8] sm:mt-5 sm:text-lg"
          >
            {copy.subtitle}
          </p>

          {/* Vintage Solari mechanical split-flap departure board */}
          <div
            data-hero-reveal
            data-departure-board
            className="mt-6 w-full rounded-xl border border-white/14 bg-[#0B1018]/86 px-3.5 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md sm:mt-7 sm:w-fit sm:px-4 sm:py-3.5"
          >
            {/* Platform status strip */}
            <div className="flex items-center gap-2.5">
              <span
                className="relative flex h-2 w-2 shrink-0"
                aria-hidden="true"
              >
                <span className="absolute inline-flex h-full w-full animate-pulse rounded-full bg-[#E09F3E]/70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E09F3E] shadow-[0_0_8px_rgba(224,159,62,0.85)]" />
              </span>
              <SplitFlapText
                text={copy.platformTag}
                flipKey={displayedLang}
                variant="strip"
                singleLineDesktop
                className="font-mono text-[10px] font-medium uppercase sm:text-[11px]"
                tileTextClassName="text-[#E09F3E]"
              />
            </div>

            <div className="my-2.5 h-px w-full bg-white/10" aria-hidden="true" />

            {/* Station codes & route telemetry tiles */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:flex-nowrap sm:gap-x-2.5">
              <SplitFlapText
                text={copy.departureCode}
                flipKey={displayedLang}
                variant="tile"
                singleLineDesktop
                className="shrink-0"
                tileTextClassName="text-[#E09F3E]"
              />
              <span
                className="hidden h-px w-4 shrink-0 bg-gradient-to-r from-[#E09F3E] to-white/30 md:inline-block"
                aria-hidden="true"
              />
              <SplitFlapText
                text={copy.routeSummary}
                flipKey={displayedLang}
                variant="strip"
                singleLineDesktop
                className="font-mono text-[11px] sm:text-xs"
                tileTextClassName="text-[#F2F4F8]"
              />
              <span
                className="hidden h-px w-4 shrink-0 bg-gradient-to-r from-white/30 to-[#E5737B] md:inline-block"
                aria-hidden="true"
              />
              <SplitFlapText
                text={copy.arrivalCode}
                flipKey={displayedLang}
                variant="tile"
                singleLineDesktop
                className="shrink-0"
                tileTextClassName="text-[#E5737B]"
              />
            </div>
          </div>

          {/* Navigation shortcuts guide */}
          <div
            data-hero-reveal
            data-hero-shortcuts
            role="note"
            aria-label={copy.controlsLabel}
            className="mt-5 max-w-xl rounded-xl border border-white/12 bg-[#121925]/74 px-4 py-3 backdrop-blur-sm sm:mt-6"
          >
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#A8B3C4] uppercase">
              {copy.controlsLabel}
            </p>
            <div className="mt-2 grid gap-2 sm:mt-2.5 sm:grid-cols-2 sm:gap-x-6">
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex shrink-0 items-center gap-1"
                  aria-hidden="true"
                >
                  <kbd className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/20 bg-[#0E131B]/90 text-[#E09F3E] shadow-[inset_0_-1px_0_rgba(255,255,255,0.12)]">
                    <ArrowUp size={12} weight="bold" />
                  </kbd>
                  <kbd className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/20 bg-[#0E131B]/90 text-[#E09F3E] shadow-[inset_0_-1px_0_rgba(255,255,255,0.12)]">
                    <ArrowDown size={12} weight="bold" />
                  </kbd>
                </span>
                <span className="text-xs leading-snug text-[#CBD4E1] sm:text-[13px]">
                  {copy.arrowNavHint}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex shrink-0 items-center gap-1"
                  aria-hidden="true"
                >
                  <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-white/20 bg-[#0E131B]/90 px-1.5 font-mono text-[11px] font-semibold text-[#E09F3E] shadow-[inset_0_-1px_0_rgba(255,255,255,0.12)]">
                    J
                  </kbd>
                  <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-white/20 bg-[#0E131B]/90 px-1.5 font-mono text-[11px] font-semibold text-[#E09F3E] shadow-[inset_0_-1px_0_rgba(255,255,255,0.12)]">
                    K
                  </kbd>
                </span>
                <span className="text-xs leading-snug text-[#CBD4E1] sm:text-[13px]">
                  {copy.stationNavHint}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom departure actions & coordinates */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 pb-6 sm:px-6 sm:pb-8 md:px-12 md:pb-10">
        <div className="flex flex-nowrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onDepartClick}
            className="group inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-[#161E2A]/85 px-3.5 py-2 text-xs font-medium text-[#F2F4F8] backdrop-blur-sm transition-all duration-150 hover:border-[#E09F3E]/75 hover:bg-[#161E2A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:gap-3 sm:px-5 sm:py-2.5 sm:text-sm"
          >
            <span className={`whitespace-nowrap ${fadeClassName}`}>
              {copy.scrollCue}
            </span>
            <span
              data-scroll-arrow
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E09F3E]/20 text-[#E09F3E] transition-colors group-hover:bg-[#E09F3E] group-hover:text-[#0E131B] sm:h-6 sm:w-6"
            >
              <ArrowDown size={13} weight="bold" />
            </span>
          </button>

          <button
            type="button"
            data-depart-sound-btn
            aria-pressed={soundEnabled}
            onClick={onDepartWithSoundClick}
            className={`group inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium backdrop-blur-sm transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:gap-2.5 sm:px-4 sm:py-2.5 sm:text-sm ${
              soundEnabled
                ? "border-[#E09F3E]/85 bg-[#E09F3E]/18 text-[#FBE6C2] hover:bg-[#E09F3E]/28"
                : "border-[#E09F3E]/40 bg-[#121925]/82 text-[#F2F4F8] hover:border-[#E09F3E]/80 hover:bg-[#192334]/92"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors sm:h-6 sm:w-6 ${
                soundEnabled
                  ? "bg-[#E09F3E] text-[#0E131B]"
                  : "bg-[#E09F3E]/15 text-[#E09F3E] group-hover:bg-[#E09F3E]/25"
              }`}
            >
              {soundEnabled ? (
                <SpeakerHigh size={13} weight="fill" />
              ) : (
                <Headphones size={13} weight="bold" />
              )}
            </span>
            <span className={`whitespace-nowrap ${fadeClassName}`}>
              {soundEnabled ? copy.soundReadyBadge : copy.departWithSound}
            </span>
          </button>
        </div>

        <div className="hidden items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-[#A8B3C4] md:flex">
          <span>39.9364° N</span>
          <span className="text-white/25">/</span>
          <span>40.6013° N</span>
        </div>
      </div>
    </section>
  );
}
