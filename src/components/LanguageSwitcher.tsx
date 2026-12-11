import { GlobeSimple } from "@phosphor-icons/react";
import { UI_STRINGS, type Language } from "../data/uiStrings";

interface LanguageSwitcherProps {
  lang: Language;
  onChange: (nextLang: Language) => void;
}

export function LanguageSwitcher({ lang, onChange }: LanguageSwitcherProps) {
  const strings = UI_STRINGS[lang].languageSwitcher;

  return (
    <div
      role="group"
      data-language-switcher
      aria-label={strings.ariaLabel}
      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0E131B]/88 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      <span
        className="hidden h-7 w-7 items-center justify-center text-[#A8B3C4] sm:flex"
        aria-hidden="true"
      >
        <GlobeSimple size={15} weight="regular" />
      </span>

      <button
        type="button"
        data-lang-btn="en"
        onClick={() => onChange("en")}
        aria-pressed={lang === "en"}
        aria-label={strings.switchToEnglish}
        className={`cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-xs font-medium tracking-wider transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-3 ${
          lang === "en"
            ? "bg-[#E09F3E] text-[#0E131B] shadow-[0_1px_8px_rgba(224,159,62,0.35)]"
            : "text-[#CBD4E1] hover:text-white"
        }`}
      >
        {strings.englishLabel}
      </button>

      <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />

      <button
        type="button"
        data-lang-btn="tr"
        onClick={() => onChange("tr")}
        aria-pressed={lang === "tr"}
        aria-label={strings.switchToTurkish}
        className={`cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-xs font-medium tracking-wider transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-3 ${
          lang === "tr"
            ? "bg-[#E09F3E] text-[#0E131B] shadow-[0_1px_8px_rgba(224,159,62,0.35)]"
            : "text-[#CBD4E1] hover:text-white"
        }`}
      >
        {strings.turkishLabel}
      </button>
    </div>
  );
}
