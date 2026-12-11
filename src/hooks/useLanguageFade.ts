import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Language } from "../data/uiStrings";

const FADE_OUT_MS = 85;

let refreshRafId = 0;
let activeHookCount = 0;

function requestScrollTriggerRefresh() {
  if (typeof window === "undefined" || refreshRafId) {
    return;
  }

  refreshRafId = window.requestAnimationFrame(() => {
    refreshRafId = 0;
    ScrollTrigger.refresh();
  });
}

/**
 * Smoothly cross-fades text (~170ms total opacity transition) when language changes,
 * and triggers ScrollTrigger.refresh() inside requestAnimationFrame immediately
 * after the updated copy commits to the DOM.
 */
export function useLanguageFade(targetLang: Language) {
  const [displayedLang, setDisplayedLang] = useState<Language>(targetLang);
  const [isFading, setIsFading] = useState(false);
  const prevDisplayedLangRef = useRef<Language>(displayedLang);

  // Track mounted hook instances so any pending ScrollTrigger refresh rAF is
  // cancelled cleanly if the entire tree unmounts before the frame fires.
  useEffect(() => {
    activeHookCount += 1;
    return () => {
      activeHookCount = Math.max(0, activeHookCount - 1);
      if (activeHookCount === 0 && refreshRafId && typeof window !== "undefined") {
        window.cancelAnimationFrame(refreshRafId);
        refreshRafId = 0;
      }
    };
  }, []);

  // Phase 1: Fade out and schedule the language copy swap whenever targetLang changes.
  useEffect(() => {
    if (targetLang === displayedLang) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setDisplayedLang(targetLang);
      setIsFading(false);
      return;
    }

    setIsFading(true);

    const timerId = window.setTimeout(() => {
      setDisplayedLang(targetLang);
    }, FADE_OUT_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [targetLang, displayedLang]);

  // Phase 2: Once displayedLang matches targetLang (either after the copy swap commits
  // or if the user toggled back before FADE_OUT_MS elapsed), fade back in on the next frame.
  useEffect(() => {
    if (!isFading || displayedLang !== targetLang) {
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      setIsFading(false);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isFading, displayedLang, targetLang]);

  // Phase 3: Refresh ScrollTrigger geometry after updated language copy commits to the DOM.
  useEffect(() => {
    if (prevDisplayedLangRef.current === displayedLang) {
      return;
    }

    prevDisplayedLangRef.current = displayedLang;
    requestScrollTriggerRefresh();
  }, [displayedLang]);

  return {
    displayedLang,
    fadeClassName: `transition-opacity duration-[175ms] ease-out ${
      isFading ? "opacity-0" : "opacity-100"
    }`,
  };
}
