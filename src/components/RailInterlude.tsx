import { useId } from "react";
import { TrendDown, TrendUp } from "@phosphor-icons/react";
import type { RouteStop } from "../data/routeStops";
import {
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
  type UiStrings,
} from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";

type InterludeSegmentKey = keyof UiStrings["interlude"]["segments"];

export interface RailInterludeProps {
  fromStop: RouteStop;
  toStop: RouteStop;
  lang: Language;
  isPassed: boolean;
  isTunnelSegment?: boolean;
}

const SLEEPER_POSITIONS = [10, 22, 34, 46, 58, 70, 82, 94, 106] as const;

export function RailInterlude({
  fromStop,
  toStop,
  lang,
  isPassed,
  isTunnelSegment = false,
}: RailInterludeProps) {
  const { displayedLang, fadeClassName } = useLanguageFade(lang);
  const gradId = useId().replace(/:/g, "");

  const interludeStrings = UI_STRINGS[displayedLang].interlude;
  const segmentKey = `${fromStop.id}-${toStop.id}` as InterludeSegmentKey;
  const transitNote = interludeStrings.segments[segmentKey];

  const kmDelta = Math.max(0, toStop.km - fromStop.km);
  const elevDelta = toStop.altitudeMeters - fromStop.altitudeMeters;
  const isClimb = elevDelta >= 0;
  const absElevDelta = Math.abs(elevDelta);

  const railStroke = isPassed
    ? `url(#rail-grad-${gradId})`
    : "rgba(242, 244, 248, 0.22)";
  const sleeperStroke = isPassed
    ? "rgba(242, 244, 248, 0.34)"
    : "rgba(242, 244, 248, 0.13)";

  return (
    <div
      data-rail-interlude={`${fromStop.id}-${toStop.id}`}
      data-passed={isPassed ? "true" : "false"}
      data-tunnel={isTunnelSegment ? "true" : undefined}
      className={`relative mx-auto max-w-[660px] px-1 ${
        isTunnelSegment ? "py-6 sm:py-8" : "py-4 sm:py-5"
      }`}
    >
      <div
        className={`relative flex items-stretch gap-3.5 rounded-2xl border px-3.5 py-3.5 transition-[border-color,background-color,box-shadow] duration-500 sm:gap-4 sm:px-5 sm:py-4 ${
          isTunnelSegment
            ? isPassed
              ? "border-[#7DB89B]/35 bg-[#0A1115]/92 shadow-[0_14px_38px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(125,184,155,0.16)]"
              : "border-white/14 bg-[#090F14]/88 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
            : isPassed
              ? "border-white/16 bg-[#111824]/75 shadow-[0_10px_28px_rgba(0,0,0,0.3)]"
              : "border-white/8 bg-[#0E141E]/55"
        }`}
      >
        {/* Vertical Twin-Rail Track & Sleeper Ties Spine */}
        <div
          className="relative flex w-8 shrink-0 items-center justify-center sm:w-9"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 116"
            className="h-full min-h-[76px] w-8 overflow-visible sm:w-9"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient
                id={`rail-grad-${gradId}`}
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor={fromStop.palette.accent} />
                <stop offset="100%" stopColor={toStop.palette.accent} />
              </linearGradient>
            </defs>

            {/* Horizontal Wooden/Steel Sleeper Ties */}
            {SLEEPER_POSITIONS.map((y) => (
              <line
                key={y}
                x1="6"
                y1={y}
                x2="30"
                y2={y}
                stroke={sleeperStroke}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            ))}

            {/* Left & Right Parallel Steel Rails */}
            <line
              x1="12"
              y1="2"
              x2="12"
              y2="114"
              stroke={railStroke}
              strokeWidth={isPassed ? "2.1" : "1.6"}
              strokeLinecap="round"
            />
            <line
              x1="24"
              y1="2"
              x2="24"
              y2="114"
              stroke={railStroke}
              strokeWidth={isPassed ? "2.1" : "1.6"}
              strokeLinecap="round"
            />

            {/* Illuminated Center Mileage Node */}
            <circle
              cx="18"
              cy="58"
              r={isPassed ? "4.6" : "3.6"}
              fill={isPassed ? toStop.palette.accent : "#18212F"}
              fillOpacity={isPassed ? "0.24" : "1"}
            />
            <circle
              cx="18"
              cy="58"
              r="2.4"
              fill={isPassed ? toStop.palette.accent : "rgba(242,244,248,0.42)"}
            />
          </svg>
        </div>

        {/* Segment Metrics, Tunnel Portal Emblem & Poetic Transit Note */}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          {isTunnelSegment && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#7DB89B]/28 bg-gradient-to-r from-[#070B0E] via-[#0D171B] to-[#112220]/90 px-3 py-2">
              {/* Arched Stone Tunnel Portal Emblem */}
              <svg
                viewBox="0 0 40 34"
                className="h-7 w-8 shrink-0"
                aria-hidden="true"
              >
                {/* Masonry Stone Arch Outer Ring */}
                <path
                  d="M 4 32 L 4 17 A 16 15 0 0 1 36 17 L 36 32"
                  fill="none"
                  stroke={isPassed ? "#7DB89B" : "rgba(242,244,248,0.42)"}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Arch Stone Keystone Lines */}
                <path
                  d="M 8 32 L 8 18 A 12 11 0 0 1 32 18 L 32 32 Z"
                  fill="#05080B"
                  stroke="rgba(242,244,248,0.16)"
                  strokeWidth="1"
                />
                {/* Distant Canyon Daylight Sliver */}
                <ellipse
                  cx="20"
                  cy="21"
                  rx="4.2"
                  ry="5.4"
                  fill={isPassed ? "#7DB89B" : "#6EC1D6"}
                  fillOpacity={isPassed ? "0.42" : "0.24"}
                />
                {/* Vanishing Twin Rails into Tunnel */}
                <line
                  x1="13"
                  y1="32"
                  x2="18.2"
                  y2="23"
                  stroke="rgba(242,244,248,0.52)"
                  strokeWidth="1.1"
                />
                <line
                  x1="27"
                  y1="32"
                  x2="21.8"
                  y2="23"
                  stroke="rgba(242,244,248,0.52)"
                  strokeWidth="1.1"
                />
                <line
                  x1="14.5"
                  y1="29.5"
                  x2="25.5"
                  y2="29.5"
                  stroke="rgba(242,244,248,0.28)"
                  strokeWidth="1"
                />
                <line
                  x1="16.4"
                  y1="26.5"
                  x2="23.6"
                  y2="26.5"
                  stroke="rgba(242,244,248,0.22)"
                  strokeWidth="0.9"
                />
              </svg>

              <span
                data-tunnel-badge
                className={`font-mono text-[10px] font-semibold tracking-[0.16em] text-[#A8DBC2] uppercase sm:text-[11px] ${fadeClassName}`}
              >
                {interludeStrings.tunnelBadge}
              </span>
            </div>
          )}

          {/* Distance & Elevation Delta Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors duration-300"
              style={{
                borderColor: isPassed
                  ? `${toStop.palette.accent}55`
                  : "rgba(255,255,255,0.12)",
                backgroundColor: isPassed
                  ? `${toStop.palette.accent}18`
                  : "rgba(255,255,255,0.04)",
                color: isPassed ? "#F2F4F8" : "#CBD4E1",
              }}
            >
              +{formatLocaleNumber(kmDelta, displayedLang)} km
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors duration-300 ${
                isClimb
                  ? isPassed
                    ? "border-[#E09F3E]/45 bg-[#E09F3E]/14 text-[#F4D08F]"
                    : "border-white/12 bg-white/[0.04] text-[#CBD4E1]"
                  : isPassed
                    ? "border-[#6EC1D6]/45 bg-[#6EC1D6]/14 text-[#9CE1F2]"
                    : "border-white/12 bg-white/[0.04] text-[#CBD4E1]"
              }`}
            >
              {isClimb ? (
                <TrendUp size={12} weight="bold" aria-hidden="true" />
              ) : (
                <TrendDown size={12} weight="bold" aria-hidden="true" />
              )}
              <span className={fadeClassName}>
                {isClimb ? "+" : "-"}
                {formatLocaleNumber(absElevDelta, displayedLang)} m{" "}
                {isClimb
                  ? interludeStrings.climbLabel
                  : interludeStrings.descentLabel}
              </span>
            </span>
          </div>

          {/* Poetic 1-line Winter Transit Note */}
          <p
            className={`font-display text-[15px] leading-snug italic transition-colors duration-300 sm:text-base ${
              isPassed ? "text-[#E6ECF4]" : "text-[#A8B3C4]"
            } ${fadeClassName}`}
          >
            {transitNote}
          </p>
        </div>
      </div>
    </div>
  );
}
