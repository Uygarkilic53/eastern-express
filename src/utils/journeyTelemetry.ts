import { JOURNEY_SUMMARY, ROUTE_STOPS, type RouteStop } from "../data/routeStops";

export type DayPhase = "dusk" | "night" | "dawn" | "morning" | "midday";

export interface JourneyTelemetrySnapshot {
  progress: number;
  km: number;
  altitudeMeters: number;
  temperatureC: number;
  clockText: string;
  totalMinutesFromMidnight: number;
  dayPhase: DayPhase;
  segmentIndex: number;
  segmentProgress: number;
}

/**
 * Cumulative journey minutes from Day 0 00:00 for each stop:
 * Ankara 17:55 (1075) -> Kayseri 00:35 (+1d, 1475) -> Sivas 04:20 (+1d, 1700) ->
 * Erzincan 09:15 (+1d, 1995) -> Erzurum 13:45 (+1d, 2265) -> Kars 18:30 (+1d, 2550)
 */
const STOP_MINUTES: readonly number[] = [1075, 1475, 1700, 1995, 2265, 2550];

/**
 * Typical winter exterior temperatures (°C) across the 6 stations:
 * Ankara (-2) -> Kayseri (-8) -> Sivas (-14) -> Erzincan (-7) -> Erzurum (-19) -> Kars (-16)
 */
const STOP_TEMPS: readonly number[] = [-2, -8, -14, -7, -19, -16];

export function formatTemperature(tempC: number): string {
  const rounded = Math.round(tempC);
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return `${normalized}°C`;
}

export function formatClockMinutes(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function getDayPhaseFromMinutes(totalMinutes: number): DayPhase {
  const hour = (((totalMinutes % 1440) + 1440) % 1440) / 60;
  if (hour >= 17 && hour < 20) return "dusk";
  if (hour >= 20 || hour < 4) return "night";
  if (hour >= 4 && hour < 7) return "dawn";
  if (hour >= 7 && hour < 12) return "morning";
  return "midday";
}

export function interpolateJourneyTelemetry(
  rawProgress: number
): JourneyTelemetrySnapshot {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const segments = ROUTE_STOPS.length - 1;
  const scaled = progress * segments;
  const segmentIndex = Math.min(segments - 1, Math.floor(scaled));
  const segmentProgress = scaled - segmentIndex;

  const fromStop: RouteStop = ROUTE_STOPS[segmentIndex];
  const toStop: RouteStop = ROUTE_STOPS[segmentIndex + 1];

  const km = Math.round(
    fromStop.km + (toStop.km - fromStop.km) * segmentProgress
  );
  const altitudeMeters = Math.round(
    fromStop.altitudeMeters +
      (toStop.altitudeMeters - fromStop.altitudeMeters) * segmentProgress
  );

  const fromMin = STOP_MINUTES[segmentIndex];
  const toMin = STOP_MINUTES[segmentIndex + 1];
  const totalMinutesFromMidnight = fromMin + (toMin - fromMin) * segmentProgress;

  const fromTemp = STOP_TEMPS[segmentIndex];
  const toTemp = STOP_TEMPS[segmentIndex + 1];
  const temperatureC = Math.round(fromTemp + (toTemp - fromTemp) * segmentProgress);

  return {
    progress,
    km: Math.min(JOURNEY_SUMMARY.totalKm, Math.max(0, km)),
    altitudeMeters,
    temperatureC,
    clockText: formatClockMinutes(totalMinutesFromMidnight),
    totalMinutesFromMidnight,
    dayPhase: getDayPhaseFromMinutes(totalMinutesFromMidnight),
    segmentIndex,
    segmentProgress,
  };
}
