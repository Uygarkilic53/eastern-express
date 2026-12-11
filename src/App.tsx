import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { ROUTE_STOPS, type StopId } from "./data/routeStops";
import {
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
} from "./data/uiStrings";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { AtmosphereControls } from "./components/AtmosphereControls";
import { HeroStation } from "./components/HeroStation";
import { RouteMapSVG, type RouteMapHandle } from "./components/RouteMapSVG";
import {
  ElevationBar,
  type ElevationBarHandle,
} from "./components/ElevationBar";
import {
  MobileJourneyBar,
  type MobileJourneyBarHandle,
} from "./components/MobileJourneyBar";
import { StopChapter } from "./components/StopChapter";
import { RailInterlude } from "./components/RailInterlude";
import { CompartmentLightbox } from "./components/CompartmentLightbox";
import {
  CelestialSky,
  type CelestialSkyHandle,
} from "./components/CelestialSky";
import { SnowCanvas, type SnowCanvasHandle } from "./components/SnowCanvas";
import { TerminusPassport } from "./components/TerminusPassport";
import { useRailSoundscape } from "./hooks/useRailSoundscape";

gsap.registerPlugin(ScrollTrigger);

const VALID_STOP_IDS = new Set<string>(ROUTE_STOPS.map((stop) => stop.id));

// Continuous damped-velocity vertical arrow glide tuning (framerate-independent)
const ARROW_MAX_SPEED_PX_PER_SEC = 140;
const ARROW_ACCEL_RATE = 5.0;
const ARROW_COAST_RATE = 3.8;
const ARROW_TAP_THRESHOLD_MS = 140;
const ARROW_TAP_BOOST_PX_PER_SEC = 235;
const ARROW_TAP_MAX_EXISTING_VEL = 180;
const ARROW_STOP_VEL_EPSILON = 1.2;
const ARROW_ACTIVE_VEL_EPSILON = 0.5;

function applyScenePalette(stopIdx: number, immediate: boolean) {
  const stop = ROUTE_STOPS[stopIdx] ?? ROUTE_STOPS[0];
  const rootStyle = document.documentElement;

  if (immediate) {
    gsap.killTweensOf(rootStyle);
    rootStyle.style.setProperty("--scene-bg", stop.palette.bg);
    rootStyle.style.setProperty("--scene-glow", stop.palette.glow);
    rootStyle.style.setProperty("--scene-accent", stop.palette.accent);
  } else {
    gsap.to(rootStyle, {
      "--scene-bg": stop.palette.bg,
      "--scene-glow": stop.palette.glow,
      "--scene-accent": stop.palette.accent,
      duration: 0.9,
      ease: "power2.out",
      overwrite: "auto",
    });
  }

  const themeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (themeMeta) {
    themeMeta.content = stop.palette.bg;
  }
}

export function App() {
  // English is the default language on initial load
  const [globalLang, setGlobalLang] = useState<Language>("en");
  const [cardOverrides, setCardOverrides] = useState<
    Partial<Record<StopId, Language>>
  >({});
  const [activeStopIndex, setActiveStopIndex] = useState<number>(0);
  const [visitedStops, setVisitedStops] = useState<Set<StopId>>(
    () => new Set<StopId>(["ankara"])
  );
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");
  const [openWindow, setOpenWindow] = useState<{
    stopId: StopId;
    sourceEl: HTMLElement | null;
  } | null>(null);
  const openWindowStopId = openWindow?.stopId ?? null;
  const windowSourceEl = openWindow?.sourceEl ?? null;

  const appRef = useRef<HTMLDivElement>(null);
  const journeyRef = useRef<HTMLElement>(null);
  const pinnedMapRef = useRef<HTMLDivElement>(null);
  const chaptersRef = useRef<HTMLDivElement>(null);
  const routeMapRef = useRef<RouteMapHandle>(null);
  const elevationBarRef = useRef<ElevationBarHandle>(null);
  const mobileHudRef = useRef<MobileJourneyBarHandle>(null);
  const celestialSkyRef = useRef<CelestialSkyHandle>(null);
  const tunnelOverlayRef = useRef<HTMLDivElement>(null);
  const snowCanvasRef = useRef<SnowCanvasHandle>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const scrollVelocityRef = useRef<number>(0);
  const arrowHeldRef = useRef<{ down: boolean; up: boolean }>({
    down: false,
    up: false,
  });
  const arrowVelRef = useRef<number>(0);
  const arrowKeyDownAtRef = useRef<{ down: number; up: number }>({
    down: 0,
    up: 0,
  });
  const arrowVirtualYRef = useRef<number>(0);
  const arrowActiveRef = useRef<boolean>(false);
  const activeStopIndexRef = useRef<number>(0);
  const globalLangRef = useRef<Language>("en");
  const openWindowStopIdRef = useRef<StopId | null>(null);
  const didMountLangRef = useRef<boolean>(false);

  const stopArrowGlide = useCallback(() => {
    arrowHeldRef.current.down = false;
    arrowHeldRef.current.up = false;
    arrowVelRef.current = 0;
    arrowActiveRef.current = false;
  }, []);

  const {
    isSoundEnabled,
    toggleSound,
    playStopCue,
    activeCityAmbience,
    lastAudioCue,
  } = useRailSoundscape({
    activeStopIndex,
    scrollVelocityRef,
  });

  useEffect(() => {
    activeStopIndexRef.current = activeStopIndex;
  }, [activeStopIndex]);

  useEffect(() => {
    globalLangRef.current = globalLang;
  }, [globalLang]);

  useEffect(() => {
    openWindowStopIdRef.current = openWindowStopId;
  }, [openWindowStopId]);

  // Pause Lenis smooth scrolling while the Compartment Window lightbox is open
  useEffect(() => {
    if (!openWindowStopId) {
      return;
    }

    stopArrowGlide();
    lenisRef.current?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevOverflow;
      lenisRef.current?.start();
    };
  }, [openWindowStopId, stopArrowGlide]);

  // Recalculate ScrollTrigger geometry when global or per-card language reflows copy
  useEffect(() => {
    if (!didMountLangRef.current) {
      didMountLangRef.current = true;
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [globalLang, cardOverrides]);

  // Keep <html lang> and document title synchronized with global language
  useEffect(() => {
    document.documentElement.lang = globalLang;
    document.title = UI_STRINGS[globalLang].pageTitle;
  }, [globalLang]);

  const markStopVisited = useCallback((stopId: StopId) => {
    setVisitedStops((prev) => {
      if (prev.has(stopId)) return prev;
      const next = new Set(prev);
      next.add(stopId);
      return next;
    });
  }, []);

  const announceStation = useCallback((stopIdx: number) => {
    const stop = ROUTE_STOPS[stopIdx];
    if (!stop) return;
    const lang = globalLangRef.current;
    const strings = UI_STRINGS[lang];
    setLiveAnnouncement(
      `${strings.a11y.stationAnnouncement}: ${stop.name}, ${formatLocaleNumber(stop.km, lang)} km, ${formatLocaleNumber(stop.altitudeMeters, lang)} m.`
    );
  }, []);

  // Unified Lenis smooth scroll + 60/120fps sub-pixel damped-velocity arrow glide on gsap.ticker
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let lenis: Lenis | null = null;

    if (!prefersReducedMotion) {
      lenis = new Lenis({
        duration: 1.4,
        smoothWheel: true,
        wheelMultiplier: 0.78,
      });

      lenisRef.current = lenis;
      lenis.on("scroll", (instance) => {
        if (!arrowActiveRef.current) {
          scrollVelocityRef.current = instance.velocity;
        }
        ScrollTrigger.update();
      });
    }

    const tick = (time: number, deltaTime: number) => {
      const safeDeltaMs =
        Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 16.667;
      const dt = Math.min(0.05, safeDeltaMs / 1000);

      if (openWindowStopIdRef.current === null) {
        const dir =
          (arrowHeldRef.current.down ? 1 : 0) -
          (arrowHeldRef.current.up ? 1 : 0);

        if (
          dir !== 0 ||
          arrowActiveRef.current ||
          Math.abs(arrowVelRef.current) > ARROW_ACTIVE_VEL_EPSILON
        ) {
          if (!arrowActiveRef.current) {
            arrowVirtualYRef.current = lenisRef.current
              ? lenisRef.current.scroll
              : window.scrollY;
            arrowActiveRef.current = true;
          }

          let vel = arrowVelRef.current;

          if (dir !== 0) {
            const targetVel = dir * ARROW_MAX_SPEED_PX_PER_SEC;
            vel += (targetVel - vel) * (1 - Math.exp(-dt * ARROW_ACCEL_RATE));
          } else {
            vel *= Math.exp(-dt * ARROW_COAST_RATE);
            if (Math.abs(vel) < ARROW_STOP_VEL_EPSILON) {
              vel = 0;
            }
          }

          arrowVelRef.current = vel;

          if (Math.abs(vel) > ARROW_ACTIVE_VEL_EPSILON) {
            const maxScroll = Math.max(
              0,
              document.documentElement.scrollHeight - window.innerHeight
            );
            const prevY = arrowVirtualYRef.current;
            const nextY = Math.max(0, Math.min(maxScroll, prevY + vel * dt));
            const hitBoundary =
              (nextY <= 0 && vel < 0) || (nextY >= maxScroll && vel > 0);

            arrowVirtualYRef.current = nextY;

            if (Math.abs(nextY - prevY) > 0.0001) {
              if (lenisRef.current) {
                lenisRef.current.scrollTo(nextY, { immediate: true });
              } else {
                window.scrollTo(0, nextY);
              }
              scrollVelocityRef.current = vel * 0.045;
              ScrollTrigger.update();
            }

            if (hitBoundary) {
              arrowVelRef.current = 0;
              scrollVelocityRef.current = 0;
              if (dir === 0) {
                arrowActiveRef.current = false;
              }
            }
          } else if (dir === 0) {
            arrowVelRef.current = 0;
            arrowActiveRef.current = false;
            scrollVelocityRef.current = 0;
          }
        }
      }

      if (lenis) {
        lenis.raf(time * 1000);
      }
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      stopArrowGlide();
      lenisRef.current = null;
      scrollVelocityRef.current = 0;
      gsap.ticker.remove(tick);
      lenis?.destroy();
    };
  }, [stopArrowGlide]);

  // Universal fallback scroll velocity listener for native/keyboard/reduced-motion scrolling
  useEffect(() => {
    let lastScrollY = window.scrollY;
    let lastTimeMs = performance.now();
    let decayTimerId = 0;

    const handleNativeScroll = () => {
      const nowMs = performance.now();
      const currentY = window.scrollY;

      if (arrowActiveRef.current) {
        lastScrollY = currentY;
        lastTimeMs = nowMs;
        return;
      }

      const dt = Math.max(0.016, (nowMs - lastTimeMs) / 1000);
      const lenisActiveVel = lenisRef.current?.velocity ?? 0;

      if (!lenisRef.current || Math.abs(lenisActiveVel) < 0.05) {
        const computedVel = ((currentY - lastScrollY) / dt) * 0.04;
        scrollVelocityRef.current = computedVel;

        if (decayTimerId) {
          window.clearTimeout(decayTimerId);
        }
        decayTimerId = window.setTimeout(() => {
          if (arrowActiveRef.current) {
            return;
          }
          const curLenisVel = lenisRef.current?.velocity ?? 0;
          if (!lenisRef.current || Math.abs(curLenisVel) < 0.05) {
            scrollVelocityRef.current = 0;
          }
        }, 140);
      }

      lastScrollY = currentY;
      lastTimeMs = nowMs;
    };

    window.addEventListener("scroll", handleNativeScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleNativeScroll);
      if (decayTimerId) {
        window.clearTimeout(decayTimerId);
      }
    };
  }, []);

  const scrollToTarget = useCallback(
    (target: HTMLElement | number) => {
      stopArrowGlide();

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (lenisRef.current && !prefersReducedMotion) {
        lenisRef.current.scrollTo(target, { offset: 0, duration: 1.5 });
        return;
      }

      if (typeof target === "number") {
        window.scrollTo({
          top: target,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      } else {
        target.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "center",
        });
      }
    },
    [stopArrowGlide]
  );

  // GSAP ScrollTrigger pinning, progress sync, dynamic palette, stamp ink & parallax
  useEffect(() => {
    const rootEl = appRef.current;
    const journeyEl = journeyRef.current;
    const pinnedEl = pinnedMapRef.current;
    const chaptersEl = chaptersRef.current;

    if (!rootEl || !journeyEl || !pinnedEl || !chaptersEl) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    applyScenePalette(0, true);

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Desktop split-screen pinning (left map panel pinned while right postcards scroll)
      mm.add("(min-width: 1024px)", () => {
        ScrollTrigger.create({
          trigger: journeyEl,
          start: "top top",
          end: "bottom bottom",
          pin: pinnedEl,
          pinSpacing: false,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        });
      });

      const chapterEls = Array.from(
        chaptersEl.querySelectorAll<HTMLElement>("[data-stop-chapter]")
      );

      // Continuous progress trigger spanning Stop 1 center -> Stop 6 center
      if (chapterEls.length >= 2) {
        ScrollTrigger.create({
          trigger: chapterEls[0],
          start: "center center",
          endTrigger: chapterEls[chapterEls.length - 1],
          end: "center center",
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            routeMapRef.current?.setProgress(self.progress);
            elevationBarRef.current?.setProgress(self.progress);
            mobileHudRef.current?.setProgress(self.progress);
            celestialSkyRef.current?.setProgress(self.progress);
            snowCanvasRef.current?.setProgress(self.progress);
          },
        });
      }

      // Subtle tunnel vignette darkening scrubbed over Sivas -> Erzincan mountain tunnel
      if (!prefersReducedMotion && tunnelOverlayRef.current) {
        const tunnelInterludeEl = chaptersEl.querySelector<HTMLElement>(
          '[data-rail-interlude="sivas-erzincan"]'
        );
        if (tunnelInterludeEl) {
          const tunnelOverlayEl = tunnelOverlayRef.current;
          gsap.set(tunnelOverlayEl, { "--tunnel-opacity": 0 });
          const tunnelTl = gsap.timeline({
            scrollTrigger: {
              trigger: tunnelInterludeEl,
              start: "top 85%",
              end: "bottom 15%",
              scrub: true,
              invalidateOnRefresh: true,
            },
          });

          tunnelTl
            .to(tunnelOverlayEl, {
              "--tunnel-opacity": 0.58,
              duration: 0.5,
              ease: "sine.inOut",
            })
            .to(tunnelOverlayEl, {
              "--tunnel-opacity": 0,
              duration: 0.5,
              ease: "sine.inOut",
            });
        }
      }

      // Per-stop discrete triggers, dynamic palette transitions, stamp inking & parallax
      chapterEls.forEach((chapterEl, idx) => {
        const stop = ROUTE_STOPS[idx];
        if (!stop) return;

        const handleStopActivate = () => {
          setActiveStopIndex(idx);
          markStopVisited(stop.id);
          applyScenePalette(idx, prefersReducedMotion);
          announceStation(idx);
        };

        ScrollTrigger.create({
          trigger: chapterEl,
          start: "top center",
          end: "bottom center",
          invalidateOnRefresh: true,
          onEnter: handleStopActivate,
          onEnterBack: handleStopActivate,
        });

        if (!prefersReducedMotion) {
          // 3.2 Train-ticket rubber-stamp inking animation (outer wrapper only; never conflicts with useLanguageFade)
          const stampEl = chapterEl.querySelector<HTMLElement>(
            `[data-stamp="${stop.id}"]`
          );
          const ringEl = chapterEl.querySelector<HTMLElement>(
            `[data-stamp-ring="${stop.id}"]`
          );

          if (stampEl) {
            gsap.set(stampEl, {
              opacity: 0,
              scale: 1.55,
              rotation: -8,
              filter: "blur(1.5px)",
              transformOrigin: "50% 50%",
            });

            const stampTl = gsap.timeline({
              scrollTrigger: {
                trigger: chapterEl,
                start: "top 68%",
                once: true,
                invalidateOnRefresh: true,
              },
            });

            stampTl
              .to(stampEl, {
                opacity: 1,
                scale: 0.97,
                rotation: -2,
                filter: "blur(0px)",
                duration: 0.34,
                ease: "power4.in",
              })
              .to(stampEl, {
                scale: 1,
                duration: 0.14,
                ease: "power2.out",
                clearProps: "filter",
              });

            if (ringEl) {
              stampTl.fromTo(
                ringEl,
                { opacity: 0.85, scale: 0.96 },
                {
                  opacity: 0,
                  scale: 1.38,
                  duration: 0.48,
                  ease: "power2.out",
                },
                "-=0.18"
              );
            }
          }

          // 3.4 Subtle framed illustration parallax
          const parallaxImg = chapterEl.querySelector<HTMLElement>(
            "[data-stop-parallax]"
          );
          if (parallaxImg) {
            gsap.fromTo(
              parallaxImg,
              { yPercent: -4, scale: 1.08 },
              {
                yPercent: 4,
                scale: 1.08,
                ease: "none",
                scrollTrigger: {
                  trigger: chapterEl,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: true,
                  invalidateOnRefresh: true,
                },
              }
            );
          }

          // 3.4 Non-conflicting editorial block rise (y-only, never touches opacity)
          const editorialEl = chapterEl.querySelector<HTMLElement>(
            `[data-stop-editorial="${stop.id}"]`
          );
          if (editorialEl) {
            gsap.from(editorialEl, {
              y: 18,
              duration: 0.65,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: chapterEl,
                start: "top 80%",
                once: true,
                invalidateOnRefresh: true,
              },
            });
          }

          // Subtle scroll depth-of-field focus on postcard article (preserves 3D tilt, stamp, & language fade)
          const articleEl = chapterEl.querySelector<HTMLElement>("article");
          if (articleEl) {
            const focusTl = gsap.timeline({
              scrollTrigger: {
                trigger: chapterEl,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
                invalidateOnRefresh: true,
              },
            });

            focusTl
              .fromTo(
                articleEl,
                { scale: 0.965, opacity: 0.62 },
                { scale: 1, opacity: 1, duration: 0.3, ease: "power2.out" }
              )
              .to(articleEl, {
                scale: 1,
                opacity: 1,
                duration: 0.4,
                ease: "none",
              })
              .to(articleEl, {
                scale: 0.965,
                opacity: 0.62,
                duration: 0.3,
                ease: "power2.in",
              });
          }
        }
      });
    }, rootEl);

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();

      // 4.4 Deep-linked URL hash restoration (e.g., /#stop-erzincan)
      const hash = window.location.hash;
      if (hash.startsWith("#stop-")) {
        const stopId = hash.slice("#stop-".length);
        if (VALID_STOP_IDS.has(stopId)) {
          const targetEl = document.getElementById(`stop-${stopId}`);
          if (targetEl) {
            scrollToTarget(targetEl);
          }
        }
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [announceStation, markStopVisited, scrollToTarget]);

  // Global switcher syncs all cards back to the chosen global language
  const handleGlobalLangChange = useCallback((nextLang: Language) => {
    setGlobalLang(nextLang);
    setCardOverrides({});
    setLiveAnnouncement(UI_STRINGS[nextLang].a11y.languageChangedAnnouncement);
  }, []);

  // Per-card button toggles only that postcard between English and Turkish
  const handleToggleCardLang = useCallback(
    (stopId: StopId) => {
      setCardOverrides((prev) => {
        const currentCardLang = prev[stopId] ?? globalLang;
        const nextCardLang: Language = currentCardLang === "en" ? "tr" : "en";
        return {
          ...prev,
          [stopId]: nextCardLang,
        };
      });
    },
    [globalLang]
  );

  const handleToggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      const strings = UI_STRINGS[globalLangRef.current].a11y;
      setLiveAnnouncement(
        next ? strings.snowEnabledAnnouncement : strings.snowDisabledAnnouncement
      );
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    const nextEnabled = toggleSound();
    const strings = UI_STRINGS[globalLangRef.current].a11y;
    setLiveAnnouncement(
      nextEnabled
        ? strings.soundEnabledAnnouncement
        : strings.soundDisabledAnnouncement
    );
  }, [toggleSound]);

  const handleDepartClick = useCallback(() => {
    const firstStop = document.getElementById(`stop-${ROUTE_STOPS[0].id}`);
    if (firstStop) {
      scrollToTarget(firstStop);
    }
  }, [scrollToTarget]);

  const handleDepartWithSoundClick = useCallback(() => {
    if (!isSoundEnabled) {
      handleToggleSound();
    }
    handleDepartClick();
  }, [handleDepartClick, handleToggleSound, isSoundEnabled]);

  const handleOpenWindow = useCallback(
    (stopId: StopId, sourceEl?: HTMLElement | null) => {
      setOpenWindow({ stopId, sourceEl: sourceEl ?? null });
    },
    []
  );

  const handleCloseWindow = useCallback(() => {
    setOpenWindow(null);
  }, []);

  const handleSelectStop = useCallback(
    (stopId: StopId) => {
      const targetEl = document.getElementById(`stop-${stopId}`);
      if (targetEl) {
        const targetIdx = ROUTE_STOPS.findIndex((s) => s.id === stopId);
        if (targetIdx >= 0) {
          const isSameStop = targetIdx === activeStopIndexRef.current;
          activeStopIndexRef.current = targetIdx;
          setActiveStopIndex(targetIdx);
          if (isSameStop) {
            playStopCue(stopId);
          }
        }
        if (window.location.hash !== `#stop-${stopId}`) {
          window.history.replaceState(null, "", `#stop-${stopId}`);
        }
        markStopVisited(stopId);
        scrollToTarget(targetEl);
      }
    },
    [markStopVisited, playStopCue, scrollToTarget]
  );

  const handleReturnToDeparture = useCallback(() => {
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }
    scrollToTarget(0);
  }, [scrollToTarget]);

  // 4.4 Keyboard navigation: butter-smooth continuous ArrowUp/ArrowDown glide + J/K/PageUp/PageDown station jumps
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (openWindowStopIdRef.current !== null) {
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = event.key;

      // Continuous damped-velocity vertical glide for Up/Down arrow keys (never restarts on OS repeat)
      if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();

        if (event.repeat) {
          return;
        }

        const isDown = key === "ArrowDown";
        const now = performance.now();

        if (isDown) {
          if (!arrowHeldRef.current.down) {
            arrowHeldRef.current.down = true;
            arrowKeyDownAtRef.current.down = now;
          }
        } else {
          if (!arrowHeldRef.current.up) {
            arrowHeldRef.current.up = true;
            arrowKeyDownAtRef.current.up = now;
          }
        }

        if (!arrowActiveRef.current) {
          arrowVirtualYRef.current = lenisRef.current
            ? lenisRef.current.scroll
            : window.scrollY;
          arrowActiveRef.current = true;
        }
        return;
      }

      if (key === "Home" || key === "End" || key === " ") {
        stopArrowGlide();
        return;
      }

      const isNext = key === "j" || key === "J" || key === "PageDown";
      const isPrev = key === "k" || key === "K" || key === "PageUp";

      if (!isNext && !isPrev) {
        return;
      }

      event.preventDefault();

      const corridorTop =
        journeyRef.current?.getBoundingClientRect().top ??
        Number.POSITIVE_INFINITY;
      const isInHero = corridorTop > window.innerHeight * 0.45;

      if (isNext) {
        if (isInHero) {
          handleSelectStop(ROUTE_STOPS[0].id);
          return;
        }
        const nextIdx = Math.min(
          ROUTE_STOPS.length - 1,
          activeStopIndexRef.current + 1
        );
        handleSelectStop(ROUTE_STOPS[nextIdx].id);
        return;
      }

      if (isPrev) {
        if (activeStopIndexRef.current <= 0) {
          handleReturnToDeparture();
          return;
        }
        const prevIdx = Math.max(0, activeStopIndexRef.current - 1);
        handleSelectStop(ROUTE_STOPS[prevIdx].id);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key;
      if (key !== "ArrowDown" && key !== "ArrowUp") {
        return;
      }

      const isDown = key === "ArrowDown";
      const wasHeld = isDown
        ? arrowHeldRef.current.down
        : arrowHeldRef.current.up;
      const downAt = isDown
        ? arrowKeyDownAtRef.current.down
        : arrowKeyDownAtRef.current.up;

      if (isDown) {
        arrowHeldRef.current.down = false;
      } else {
        arrowHeldRef.current.up = false;
      }

      // Gentle single-tap coast impulse when key was tapped briefly (< 140ms)
      if (
        wasHeld &&
        openWindowStopIdRef.current === null &&
        !arrowHeldRef.current.down &&
        !arrowHeldRef.current.up &&
        performance.now() - downAt < ARROW_TAP_THRESHOLD_MS &&
        Math.abs(arrowVelRef.current) < ARROW_TAP_MAX_EXISTING_VEL
      ) {
        const dir = isDown ? 1 : -1;
        arrowVelRef.current = dir * ARROW_TAP_BOOST_PX_PER_SEC;
        if (!arrowActiveRef.current) {
          arrowVirtualYRef.current = lenisRef.current
            ? lenisRef.current.scroll
            : window.scrollY;
          arrowActiveRef.current = true;
        }
      }
    };

    const handleWindowBlur = () => {
      arrowHeldRef.current.down = false;
      arrowHeldRef.current.up = false;
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopArrowGlide();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("wheel", stopArrowGlide, { passive: true });
    window.addEventListener("touchstart", stopArrowGlide, { passive: true });

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("wheel", stopArrowGlide);
      window.removeEventListener("touchstart", stopArrowGlide);
    };
  }, [handleReturnToDeparture, handleSelectStop, stopArrowGlide]);

  const a11yStrings = UI_STRINGS[globalLang].a11y;
  const openWindowStop = openWindowStopId
    ? (ROUTE_STOPS.find((stop) => stop.id === openWindowStopId) ?? null)
    : null;

  return (
    <div
      ref={appRef}
      data-audio-city={activeCityAmbience}
      data-last-audio-cue={lastAudioCue}
      className="relative min-h-[100dvh] text-[#F2F4F8]"
      style={{ backgroundColor: "var(--scene-bg)" }}
    >
      {/* 5.2 Visually hidden Skip to route link */}
      <a
        href="#journey-corridor"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:border focus:border-[#E09F3E] focus:bg-[#0E131B] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-medium focus:text-[#F2F4F8] focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-[#E09F3E]"
      >
        {a11yStrings.skipToRoute}
      </a>

      {/* 5.2 Screen-reader polite live region */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>

      {/* 3.1 Dynamic radial ambient glow wash */}
      <div
        aria-hidden="true"
        className="scene-ambient-wash pointer-events-none fixed inset-0 z-0"
      />

      {/* 26-hour celestial starfield & horizon sky arc behind snowfall */}
      <CelestialSky ref={celestialSkyRef} activeStopIndex={activeStopIndex} />

      {/* Mountain tunnel darkening vignette scrubbed over Sivas -> Erzincan */}
      <div
        ref={tunnelOverlayRef}
        data-tunnel-overlay
        aria-hidden="true"
        className="tunnel-darken-overlay pointer-events-none fixed inset-0 z-[15]"
      />

      {/* 3.3 Multi-depth dynamic winter snowfall canvas */}
      <SnowCanvas
        ref={snowCanvasRef}
        activeStopIndex={activeStopIndex}
        enabled={snowEnabled}
        scrollVelocityRef={scrollVelocityRef}
      />

      {/* Fixed Top-Right Controls Cluster (Atmosphere + Language Switcher) */}
      <div className="fixed top-2 right-3 z-50 flex items-center gap-1.5 md:top-5 md:right-8 md:gap-2.5">
        <AtmosphereControls
          lang={globalLang}
          snowEnabled={snowEnabled}
          soundEnabled={isSoundEnabled}
          onToggleSnow={handleToggleSnow}
          onToggleSound={handleToggleSound}
        />
        <LanguageSwitcher lang={globalLang} onChange={handleGlobalLangChange} />
      </div>

      {/* Full-Screen Cinematic Hero Scene */}
      <HeroStation
        lang={globalLang}
        soundEnabled={isSoundEnabled}
        onDepartClick={handleDepartClick}
        onDepartWithSoundClick={handleDepartWithSoundClick}
      />

      {/* Pinned Split-Screen Corridor Scene */}
      <main
        ref={journeyRef}
        id="journey-corridor"
        className="relative z-10 mx-auto max-w-[1440px] border-t border-white/10 px-4 sm:px-6 lg:grid lg:grid-cols-12 lg:gap-10 lg:px-10"
      >
        {/* 4.1 Mobile & Tablet Sticky Journey HUD (< 1024px) */}
        <MobileJourneyBar
          ref={mobileHudRef}
          lang={globalLang}
          activeStopIndex={activeStopIndex}
          onSelectStop={handleSelectStop}
        />

        {/* Desktop Left Column: Pinned Anatolian Map + Live Telemetry Strip */}
        <aside className="hidden lg:col-span-5 lg:block">
          <div
            ref={pinnedMapRef}
            data-pinned-map-panel
            className="flex h-[100dvh] flex-col justify-between py-8"
          >
            <RouteMapSVG
              ref={routeMapRef}
              lang={globalLang}
              activeStopIndex={activeStopIndex}
              onSelectStop={handleSelectStop}
            />
            <ElevationBar
              ref={elevationBarRef}
              lang={globalLang}
              activeStopIndex={activeStopIndex}
            />
          </div>
        </aside>

        {/* Right Column: Scrolling Postcard Chapters & Rail Interludes */}
        <div ref={chaptersRef} className="pb-12 lg:col-span-7 lg:py-[6dvh]">
          {ROUTE_STOPS.map((stop, idx) => {
            const cardLang = cardOverrides[stop.id] ?? globalLang;
            const nextStop = ROUTE_STOPS[idx + 1];
            return (
              <Fragment key={stop.id}>
                <StopChapter
                  stop={stop}
                  cardLang={cardLang}
                  isActive={idx === activeStopIndex}
                  isWindowOpen={openWindowStopId === stop.id}
                  onToggleCardLang={handleToggleCardLang}
                  onOpenWindow={handleOpenWindow}
                />
                {nextStop ? (
                  <RailInterlude
                    fromStop={stop}
                    toStop={nextStop}
                    lang={globalLang}
                    isPassed={activeStopIndex > idx}
                    isTunnelSegment={stop.id === "sivas"}
                  />
                ) : null}
              </Fragment>
            );
          })}
        </div>
      </main>

      {/* 4.3 Commemorative Kars Terminus Passport Footer */}
      <TerminusPassport
        lang={globalLang}
        visitedStops={visitedStops}
        onSelectStop={handleSelectStop}
        onReturnToDeparture={handleReturnToDeparture}
      />

      {/* Fullscreen Sleeper-Car Compartment Window Lightbox */}
      <CompartmentLightbox
        stop={openWindowStop}
        lang={globalLang}
        sourceEl={windowSourceEl}
        onClose={handleCloseWindow}
      />
    </div>
  );
}

export default App;
