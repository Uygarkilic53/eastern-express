import {
  Snowflake,
  SpeakerHigh,
  SpeakerSlash,
} from "@phosphor-icons/react";
import { UI_STRINGS, type Language } from "../data/uiStrings";

interface AtmosphereControlsProps {
  lang: Language;
  snowEnabled: boolean;
  soundEnabled: boolean;
  onToggleSnow: () => void;
  onToggleSound: () => void;
}

export function AtmosphereControls({
  lang,
  snowEnabled,
  soundEnabled,
  onToggleSnow,
  onToggleSound,
}: AtmosphereControlsProps) {
  const strings = UI_STRINGS[lang].atmosphere;

  return (
    <div
      role="group"
      aria-label={strings.controlsLabel}
      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0E131B]/88 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      <button
        type="button"
        data-snow-toggle
        onClick={onToggleSnow}
        aria-pressed={snowEnabled}
        aria-label={`${strings.toggleSnowLabel}: ${snowEnabled ? strings.snowOn : strings.snowOff}`}
        title={snowEnabled ? strings.snowOn : strings.snowOff}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[11px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-2.5 ${
          snowEnabled
            ? "border-white/12 bg-white/12 text-[#F2F4F8]"
            : "border-transparent text-[#A8B3C4] hover:text-white"
        }`}
      >
        <Snowflake
          size={14}
          weight={snowEnabled ? "fill" : "regular"}
          className={snowEnabled ? "text-[#6EC1D6]" : "text-[#A8B3C4]"}
          aria-hidden="true"
        />
        <span className="hidden whitespace-nowrap sm:inline">
          {snowEnabled ? strings.snowOn : strings.snowOff}
        </span>
      </button>

      <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />

      <button
        type="button"
        data-sound-toggle
        onClick={onToggleSound}
        aria-pressed={soundEnabled}
        aria-label={`${strings.toggleSoundLabel}: ${soundEnabled ? strings.soundOn : strings.soundOff}`}
        title={soundEnabled ? strings.soundOn : strings.soundOff}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[11px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E] active:scale-[0.97] sm:px-2.5 ${
          soundEnabled
            ? "border-[#E09F3E]/35 bg-[#E09F3E]/20 text-[#F2F4F8]"
            : "border-[#E09F3E]/28 bg-[#E09F3E]/[0.06] text-[#CBD4E1] hover:border-[#E09F3E]/55 hover:text-white"
        }`}
      >
        {soundEnabled ? (
          <>
            <SpeakerHigh
              size={14}
              weight="fill"
              className="shrink-0 text-[#E09F3E]"
              aria-hidden="true"
            />
            <span
              data-audio-equalizer
              className="inline-flex h-3 items-end gap-[2px]"
              aria-hidden="true"
            >
              <span className="eq-bar-1 h-[70%] w-[2px] rounded-full bg-[#E09F3E]" />
              <span className="eq-bar-2 h-full w-[2px] rounded-full bg-[#F4C97A]" />
              <span className="eq-bar-3 h-[55%] w-[2px] rounded-full bg-[#E09F3E]" />
            </span>
          </>
        ) : (
          <>
            <SpeakerSlash
              size={14}
              weight="regular"
              className="shrink-0 text-[#CBD4E1]"
              aria-hidden="true"
            />
            <span
              className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#E09F3E]/85"
              aria-hidden="true"
            />
          </>
        )}
        <span className="hidden whitespace-nowrap sm:inline">
          {soundEnabled ? strings.soundOn : strings.soundOff}
        </span>
      </button>
    </div>
  );
}
