import type { StopId } from "./routeStops";

export type LightKind = "lantern" | "headlight" | "signal" | "window-glow";
export type WindowActivity =
  | "reading"
  | "talking"
  | "tea"
  | "corridor-walk"
  | "gazing";

export interface LightEmitter {
  id: string;
  x: number; // 0..100 (% of image width) — center
  y: number; // 0..100 (% of image height) — center
  radius: number; // % of container width (restrained: 2.4..8.5)
  color: string; // hex color
  intensity: number; // 0..1 (calm: 0.16..0.38 lanterns/windows, 0.30..0.44 headlights/signals)
  kind: LightKind;
  flickerSpeed: number; // seconds per calm breath cycle (4.8..7.5)
  flickerPhase: number; // 0..1
  beamAngleDeg?: number; // headlight cone angle in degrees (0=right, 90=down, 180=left)
  beamLength?: number; // % of container width
  beamSpreadDeg?: number; // half-angle in degrees
}

export interface TrainWindowRow {
  id: string;
  x: number; // 0..100 (% of image width) — CENTER of the sheared window row
  y: number; // 0..100 (% of image height) — CENTER of the sheared window row
  width: number; // % of image width (horizontal span; clip [-w/2, w/2])
  height: number; // % of image height (vertical glass height; clip [-h/2, h/2])
  angleDeg: number; // perspective vertical shear slope angle in degrees (measured on 16:9 image)
  paneCount: number; // number of illuminated window panes in this row
  activities: readonly WindowActivity[]; // silhouette vignettes distributed across panes
  hasWalker?: boolean; // upright silhouette strolling calmly along the carriage corridor
  walkerSpeed?: number; // row-lengths per second (e.g. 0.08..0.13)
  silhouetteColor?: string; // hex ink-wash silhouette color (e.g. "#1E171A")
  opacity?: number; // 0..1 silhouette opacity (e.g. 0.72..0.82)
}

export interface PlatformWalkerLane {
  id: string;
  startX: number; // 0..100 (% of image width) — foot baseline start
  startY: number; // 0..100 (% of image height) — foot baseline start
  endX: number; // 0..100 (% of image width) — foot baseline end
  endY: number; // 0..100 (% of image height) — foot baseline end
  scaleStart: number; // full standing figure height at start in % of container height (e.g. 12.2)
  scaleEnd: number; // full standing figure height at end in % of container height (e.g. 8.6)
  count: number; // number of strolling winter travelers in this lane
  speed: number; // lane traversal rate in progress/sec (e.g. 0.032..0.038 => ~26-31s stroll)
  coatColors: readonly string[]; // muted watercolor hex coat colors
  hasBreathVapor?: boolean; // subtle cold-air breath vapor puff every ~3.5s
}

export interface BirdFlock {
  id: string;
  startX: number; // 0..100 (% of image width) — left glide bound
  y: number; // 0..100 (% of image height) — vertical center altitude
  spanX: number; // % of image width spanned before wrapping
  count: number; // number of distant gliding birds
  size: number; // wingspan in % of container width (delicate distant scale: 0.85..1.1)
  speed: number; // horizontal glide speed in % of width per second
  color: string; // RGB triplet e.g. "30, 44, 58"
  opacity: number; // 0..1
}

export interface SpindriftZone {
  id: string;
  x: number; // 0..100 (% of image width) — top-left corner
  y: number; // 0..100 (% of image height) — top-left corner
  width: number; // % of image width
  height: number; // % of image height
  angleDeg: number; // wind-blown ribbon angle in degrees (0=right, 180=left)
  speed: number; // drift speed in % of width per second
  density: number; // number of soft snow ribbons
  opacity: number; // 0..1
  color: string; // RGB triplet e.g. "236, 244, 255"
}

export interface SmokeEmitter {
  id: string;
  x: number; // 0..100 (% of image width)
  y: number; // 0..100 (% of image height)
  driftX: number; // %/sec
  driftY: number; // %/sec (negative = rises upward)
  spread: number;
  baseSize: number; // % of width
  maxSize: number; // % of width
  opacity: number; // 0..1 (understated watercolor steam: 0.28..0.46)
  rate: number; // puffs per second
  lifetime: number; // seconds
  color: string; // RGB triplet e.g. "230, 236, 245"
}

export interface ShimmerZone {
  id: string;
  x: number; // 0..100 (% of image width) — top-left corner
  y: number; // 0..100 (% of image height) — top-left corner
  width: number; // % of image width
  height: number; // % of image height
  color: string; // RGB triplet
  streakCount: number;
  speed: number;
  angleDeg: number;
  opacity: number; // 0..1 (natural river currents: 0.24..0.40)
}

export interface MistBand {
  id: string;
  y: number; // 0..100 (% of image height)
  height: number; // % of image height
  color: string; // RGB triplet
  opacity: number; // 0..1 (soft mist: 0.14..0.26)
  speed: number;
}

export interface StopSceneEffectConfig {
  lights: readonly LightEmitter[];
  windows: readonly TrainWindowRow[];
  walkers: readonly PlatformWalkerLane[];
  birds: readonly BirdFlock[];
  spindrift: readonly SpindriftZone[];
  smoke: readonly SmokeEmitter[];
  shimmerZones: readonly ShimmerZone[];
  mistBands: readonly MistBand[];
}

export const STOP_SCENE_EFFECTS: Record<StopId, StopSceneEffectConfig> = {
  ankara: {
    lights: [
      {
        id: "ankara-lantern-1",
        x: 14.4,
        y: 58.6,
        radius: 5.5,
        color: "#FFD07A",
        intensity: 0.3,
        kind: "lantern",
        flickerSpeed: 5.8,
        flickerPhase: 0.12,
      },
      {
        id: "ankara-lantern-2",
        x: 30.8,
        y: 60.0,
        radius: 4.5,
        color: "#FFC96E",
        intensity: 0.27,
        kind: "lantern",
        flickerSpeed: 6.4,
        flickerPhase: 0.44,
      },
      {
        id: "ankara-lantern-3",
        x: 42.5,
        y: 60.7,
        radius: 3.6,
        color: "#FFC668",
        intensity: 0.24,
        kind: "lantern",
        flickerSpeed: 6.9,
        flickerPhase: 0.78,
      },
      {
        id: "ankara-lantern-4",
        x: 50.6,
        y: 61.4,
        radius: 2.8,
        color: "#FFC260",
        intensity: 0.2,
        kind: "lantern",
        flickerSpeed: 7.2,
        flickerPhase: 0.29,
      },
      {
        id: "ankara-tail-left",
        x: 52.3,
        y: 72.4,
        radius: 2.6,
        color: "#FF823B",
        intensity: 0.34,
        kind: "signal",
        flickerSpeed: 5.4,
        flickerPhase: 0.08,
      },
      {
        id: "ankara-tail-right",
        x: 59.2,
        y: 72.9,
        radius: 2.6,
        color: "#FF823B",
        intensity: 0.34,
        kind: "signal",
        flickerSpeed: 5.9,
        flickerPhase: 0.52,
      },
      {
        id: "ankara-window-coach-1",
        x: 71.6,
        y: 65.9,
        radius: 7.4,
        color: "#FFC970",
        intensity: 0.2,
        kind: "window-glow",
        flickerSpeed: 6.8,
        flickerPhase: 0.31,
      },
      {
        id: "ankara-window-coach-2",
        x: 84.6,
        y: 65.7,
        radius: 5.2,
        color: "#FFC568",
        intensity: 0.18,
        kind: "window-glow",
        flickerSpeed: 7.3,
        flickerPhase: 0.67,
      },
    ],
    windows: [
      {
        id: "ankara-coach-1a",
        x: 67.9,
        y: 66.1,
        width: 7.6,
        height: 5.5,
        angleDeg: -0.8,
        paneCount: 4,
        activities: ["reading", "talking", "tea", "gazing"],
        hasWalker: true,
        walkerSpeed: 0.095,
        silhouetteColor: "#1E191C",
        opacity: 0.78,
      },
      {
        id: "ankara-coach-1b",
        x: 75.7,
        y: 65.8,
        width: 7.3,
        height: 4.5,
        angleDeg: -0.6,
        paneCount: 6,
        activities: ["gazing", "reading", "corridor-walk", "talking", "tea"],
        hasWalker: false,
        silhouetteColor: "#1E191C",
        opacity: 0.75,
      },
      {
        id: "ankara-coach-2",
        x: 84.6,
        y: 65.6,
        width: 7.0,
        height: 3.2,
        angleDeg: -0.3,
        paneCount: 6,
        activities: ["reading", "gazing", "talking", "tea"],
        hasWalker: true,
        walkerSpeed: 0.085,
        silhouetteColor: "#221D22",
        opacity: 0.7,
      },
    ],
    walkers: [
      {
        id: "ankara-platform-strollers",
        startX: 22.0,
        startY: 85.2,
        endX: 46.8,
        endY: 79.4,
        scaleStart: 12.8,
        scaleEnd: 9.2,
        count: 2,
        speed: 0.034,
        coatColors: ["#2B323D", "#4C3B34"],
        hasBreathVapor: true,
      },
    ],
    birds: [],
    spindrift: [],
    smoke: [
      {
        id: "ankara-loco-steam",
        x: 92.5,
        y: 60.5,
        driftX: -2.4,
        driftY: -5.6,
        spread: 1.6,
        baseSize: 1.9,
        maxSize: 9.2,
        opacity: 0.34,
        rate: 3.2,
        lifetime: 3.3,
        color: "226, 234, 244",
      },
    ],
    shimmerZones: [],
    mistBands: [
      {
        id: "ankara-dusk-haze",
        y: 44,
        height: 16,
        color: "178, 198, 220",
        opacity: 0.16,
        speed: 3.8,
      },
    ],
  },

  kayseri: {
    lights: [
      {
        id: "kayseri-headlight-main",
        x: 79.5,
        y: 75.3,
        radius: 5.4,
        color: "#FFE7B4",
        intensity: 0.4,
        kind: "headlight",
        flickerSpeed: 6.2,
        flickerPhase: 0.1,
        beamAngleDeg: 18,
        beamLength: 24,
        beamSpreadDeg: 13,
      },
      {
        id: "kayseri-headlight-top",
        x: 78.5,
        y: 71.2,
        radius: 3.4,
        color: "#FFEAB8",
        intensity: 0.3,
        kind: "lantern",
        flickerSpeed: 6.6,
        flickerPhase: 0.45,
      },
      {
        id: "kayseri-coach-1-glow",
        x: 55.2,
        y: 69.5,
        radius: 6.8,
        color: "#FFC26B",
        intensity: 0.22,
        kind: "window-glow",
        flickerSpeed: 6.4,
        flickerPhase: 0.58,
      },
      {
        id: "kayseri-coach-2-glow",
        x: 43.1,
        y: 66.5,
        radius: 5.5,
        color: "#FFBD63",
        intensity: 0.19,
        kind: "window-glow",
        flickerSpeed: 7.0,
        flickerPhase: 0.81,
      },
    ],
    windows: [
      {
        id: "kayseri-coach-1",
        x: 55.2,
        y: 69.5,
        width: 13.0,
        height: 2.8,
        angleDeg: 7.4,
        paneCount: 8,
        activities: ["reading", "tea", "talking", "gazing", "reading", "tea"],
        hasWalker: true,
        walkerSpeed: 0.1,
        silhouetteColor: "#1F181C",
        opacity: 0.78,
      },
      {
        id: "kayseri-coach-2",
        x: 43.1,
        y: 66.5,
        width: 9.0,
        height: 2.4,
        angleDeg: 8.0,
        paneCount: 7,
        activities: ["gazing", "reading", "talking", "tea", "gazing"],
        hasWalker: false,
        silhouetteColor: "#21191E",
        opacity: 0.74,
      },
      {
        id: "kayseri-coach-3",
        x: 35.2,
        y: 64.1,
        width: 5.6,
        height: 2.0,
        angleDeg: 11.0,
        paneCount: 5,
        activities: ["reading", "gazing", "tea"],
        hasWalker: false,
        silhouetteColor: "#231B20",
        opacity: 0.68,
      },
    ],
    walkers: [],
    birds: [],
    spindrift: [
      {
        id: "kayseri-steppe-foreground-drift",
        x: 6,
        y: 76,
        width: 44,
        height: 14,
        angleDeg: 186,
        speed: 6.2,
        density: 14,
        opacity: 0.22,
        color: "218, 226, 244",
      },
      {
        id: "kayseri-steppe-ridge-drift",
        x: 64,
        y: 54,
        width: 32,
        height: 12,
        angleDeg: 174,
        speed: 7.0,
        density: 12,
        opacity: 0.19,
        color: "212, 222, 242",
      },
    ],
    smoke: [
      {
        id: "kayseri-loco-exhaust",
        x: 72.8,
        y: 66.8,
        driftX: -7.4,
        driftY: -3.8,
        spread: 2.1,
        baseSize: 2.2,
        maxSize: 11.4,
        opacity: 0.36,
        rate: 3.8,
        lifetime: 3.4,
        color: "222, 228, 242",
      },
    ],
    shimmerZones: [],
    mistBands: [
      {
        id: "kayseri-erciyes-cloud-high",
        y: 16,
        height: 10,
        color: "212, 202, 224",
        opacity: 0.2,
        speed: 5.6,
      },
      {
        id: "kayseri-erciyes-cloud-ridge",
        y: 23,
        height: 11,
        color: "188, 184, 214",
        opacity: 0.16,
        speed: 4.2,
      },
    ],
  },

  sivas: {
    lights: [
      {
        id: "sivas-headlight-main",
        x: 72.4,
        y: 53.5,
        radius: 5.0,
        color: "#FFE9B8",
        intensity: 0.38,
        kind: "headlight",
        flickerSpeed: 6.4,
        flickerPhase: 0.2,
        beamAngleDeg: 11,
        beamLength: 21,
        beamSpreadDeg: 12,
      },
      {
        id: "sivas-coach-1-glow",
        x: 52.4,
        y: 50.1,
        radius: 6.2,
        color: "#FFCA74",
        intensity: 0.22,
        kind: "window-glow",
        flickerSpeed: 6.8,
        flickerPhase: 0.36,
      },
      {
        id: "sivas-coach-2-glow",
        x: 40.3,
        y: 48.3,
        radius: 5.2,
        color: "#FFC66C",
        intensity: 0.19,
        kind: "window-glow",
        flickerSpeed: 7.2,
        flickerPhase: 0.71,
      },
    ],
    windows: [
      {
        id: "sivas-coach-1",
        x: 52.4,
        y: 49.8,
        width: 11.6,
        height: 2.4,
        angleDeg: 4.3,
        paneCount: 8,
        activities: ["tea", "reading", "gazing", "talking", "tea", "reading"],
        hasWalker: true,
        walkerSpeed: 0.095,
        silhouetteColor: "#1D1B1E",
        opacity: 0.76,
      },
      {
        id: "sivas-coach-2",
        x: 40.3,
        y: 47.9,
        width: 8.6,
        height: 2.2,
        angleDeg: 4.6,
        paneCount: 7,
        activities: ["reading", "talking", "gazing", "tea"],
        hasWalker: false,
        silhouetteColor: "#1E1C20",
        opacity: 0.72,
      },
      {
        id: "sivas-coach-3",
        x: 31.3,
        y: 46.2,
        width: 6.8,
        height: 2.1,
        angleDeg: 5.2,
        paneCount: 6,
        activities: ["gazing", "reading", "tea"],
        hasWalker: false,
        silhouetteColor: "#201E24",
        opacity: 0.68,
      },
    ],
    walkers: [],
    birds: [
      {
        id: "sivas-predawn-birds",
        startX: 40,
        y: 18,
        spanX: 38,
        count: 4,
        size: 0.95,
        speed: 2.1,
        color: "28, 44, 58",
        opacity: 0.52,
      },
    ],
    spindrift: [],
    smoke: [
      {
        id: "sivas-loco-steam",
        x: 69.6,
        y: 48.3,
        driftX: -8.2,
        driftY: -3.4,
        spread: 2.2,
        baseSize: 2.2,
        maxSize: 11.8,
        opacity: 0.4,
        rate: 4.0,
        lifetime: 3.3,
        color: "226, 238, 248",
      },
    ],
    shimmerZones: [
      {
        id: "sivas-kizilirmak-warm-glint",
        x: 24,
        y: 79,
        width: 22,
        height: 10,
        color: "238, 214, 166",
        streakCount: 18,
        speed: 0.95,
        angleDeg: 164,
        opacity: 0.34,
      },
      {
        id: "sivas-kizilirmak-arch-flow",
        x: 45,
        y: 69,
        width: 17,
        height: 9,
        color: "194, 228, 244",
        streakCount: 18,
        speed: 1.08,
        angleDeg: 168,
        opacity: 0.3,
      },
      {
        id: "sivas-kizilirmak-far-bend",
        x: 71,
        y: 46,
        width: 11,
        height: 6,
        color: "204, 232, 246",
        streakCount: 12,
        speed: 0.85,
        angleDeg: 168,
        opacity: 0.26,
      },
    ],
    mistBands: [
      {
        id: "sivas-valley-mist-upper",
        y: 35,
        height: 11,
        color: "194, 220, 238",
        opacity: 0.2,
        speed: 5.2,
      },
      {
        id: "sivas-valley-mist-river",
        y: 43,
        height: 9,
        color: "178, 212, 232",
        opacity: 0.16,
        speed: 4.0,
      },
    ],
  },

  erzincan: {
    lights: [
      {
        id: "erzincan-coach-near-glow",
        x: 3.2,
        y: 70.6,
        radius: 5.2,
        color: "#FFD280",
        intensity: 0.2,
        kind: "window-glow",
        flickerSpeed: 6.4,
        flickerPhase: 0.18,
      },
      {
        id: "erzincan-coach-mid-glow",
        x: 16.4,
        y: 63.4,
        radius: 6.4,
        color: "#FFD280",
        intensity: 0.22,
        kind: "window-glow",
        flickerSpeed: 7.0,
        flickerPhase: 0.54,
      },
      {
        id: "erzincan-coach-curve-glow",
        x: 25.2,
        y: 58.9,
        radius: 4.8,
        color: "#FFCC74",
        intensity: 0.18,
        kind: "window-glow",
        flickerSpeed: 6.8,
        flickerPhase: 0.86,
      },
    ],
    windows: [
      {
        id: "erzincan-coach-1",
        x: 3.1,
        y: 70.4,
        width: 5.0,
        height: 10.6,
        angleDeg: -10.5,
        paneCount: 2,
        activities: ["reading", "tea"],
        hasWalker: false,
        silhouetteColor: "#1E1918",
        opacity: 0.78,
      },
      {
        id: "erzincan-coach-2",
        x: 16.4,
        y: 63.1,
        width: 9.1,
        height: 6.2,
        angleDeg: -14.8,
        paneCount: 6,
        activities: ["talking", "gazing", "reading", "tea", "gazing", "talking"],
        hasWalker: true,
        walkerSpeed: 0.105,
        silhouetteColor: "#1E1918",
        opacity: 0.78,
      },
      {
        id: "erzincan-coach-3",
        x: 25.2,
        y: 58.7,
        width: 5.6,
        height: 4.0,
        angleDeg: -13.0,
        paneCount: 5,
        activities: ["gazing", "reading", "tea", "talking"],
        hasWalker: false,
        silhouetteColor: "#211C1B",
        opacity: 0.74,
      },
      {
        id: "erzincan-coach-4",
        x: 31.4,
        y: 56.0,
        width: 4.6,
        height: 2.6,
        angleDeg: -7.0,
        paneCount: 4,
        activities: ["gazing", "reading"],
        hasWalker: false,
        silhouetteColor: "#231E1D",
        opacity: 0.68,
      },
    ],
    walkers: [],
    birds: [
      {
        id: "erzincan-canyon-birds",
        startX: 44,
        y: 14,
        spanX: 34,
        count: 4,
        size: 1.0,
        speed: 2.4,
        color: "42, 56, 60",
        opacity: 0.5,
      },
    ],
    spindrift: [],
    smoke: [
      {
        id: "erzincan-canyon-steam",
        x: 57.2,
        y: 48.8,
        driftX: -5.4,
        driftY: -5.6,
        spread: 2.1,
        baseSize: 2.1,
        maxSize: 11.4,
        opacity: 0.42,
        rate: 4.0,
        lifetime: 3.4,
        color: "238, 245, 250",
      },
    ],
    shimmerZones: [
      {
        id: "erzincan-karasu-upper-bend",
        x: 58,
        y: 62,
        width: 11,
        height: 10,
        color: "184, 238, 226",
        streakCount: 16,
        speed: 1.2,
        angleDeg: 145,
        opacity: 0.3,
      },
      {
        id: "erzincan-karasu-jade-rapids",
        x: 49,
        y: 73,
        width: 20,
        height: 11,
        color: "170, 238, 222",
        streakCount: 22,
        speed: 1.48,
        angleDeg: 22,
        opacity: 0.34,
      },
      {
        id: "erzincan-karasu-whitewater",
        x: 59,
        y: 87,
        width: 25,
        height: 10,
        color: "236, 250, 248",
        streakCount: 24,
        speed: 1.68,
        angleDeg: 18,
        opacity: 0.38,
      },
    ],
    mistBands: [
      {
        id: "erzincan-gorge-mist-high",
        y: 29,
        height: 13,
        color: "226, 240, 242",
        opacity: 0.2,
        speed: 4.8,
      },
      {
        id: "erzincan-gorge-mist-low",
        y: 41,
        height: 11,
        color: "212, 234, 236",
        opacity: 0.16,
        speed: 3.8,
      },
    ],
  },

  erzurum: {
    lights: [
      {
        id: "erzurum-coach-mid-glow",
        x: 30.3,
        y: 73.8,
        radius: 7.0,
        color: "#FFCA7A",
        intensity: 0.19,
        kind: "window-glow",
        flickerSpeed: 6.6,
        flickerPhase: 0.4,
      },
      {
        id: "erzurum-coach-front-glow",
        x: 52.1,
        y: 71.2,
        radius: 5.5,
        color: "#FFCA7A",
        intensity: 0.17,
        kind: "window-glow",
        flickerSpeed: 7.2,
        flickerPhase: 0.72,
      },
    ],
    windows: [
      {
        id: "erzurum-coach-1",
        x: 5.2,
        y: 76.4,
        width: 8.8,
        height: 3.8,
        angleDeg: -3.1,
        paneCount: 3,
        activities: ["reading", "talking", "tea"],
        hasWalker: false,
        silhouetteColor: "#1E191C",
        opacity: 0.76,
      },
      {
        id: "erzurum-coach-2",
        x: 30.3,
        y: 73.5,
        width: 23.4,
        height: 3.0,
        angleDeg: -2.8,
        paneCount: 10,
        activities: [
          "gazing",
          "reading",
          "talking",
          "tea",
          "corridor-walk",
          "gazing",
          "reading",
          "tea",
        ],
        hasWalker: true,
        walkerSpeed: 0.088,
        silhouetteColor: "#1E191C",
        opacity: 0.76,
      },
      {
        id: "erzurum-coach-3",
        x: 52.1,
        y: 70.9,
        width: 14.5,
        height: 2.3,
        angleDeg: -2.2,
        paneCount: 9,
        activities: ["reading", "gazing", "talking", "tea", "gazing"],
        hasWalker: true,
        walkerSpeed: 0.092,
        silhouetteColor: "#211C20",
        opacity: 0.72,
      },
      {
        id: "erzurum-coach-4",
        x: 66.3,
        y: 69.1,
        width: 5.8,
        height: 1.8,
        angleDeg: -1.6,
        paneCount: 5,
        activities: ["gazing", "reading"],
        hasWalker: false,
        silhouetteColor: "#241E22",
        opacity: 0.66,
      },
    ],
    walkers: [],
    birds: [],
    spindrift: [
      {
        id: "erzurum-plateau-foreground-drift",
        x: 10,
        y: 78,
        width: 58,
        height: 14,
        angleDeg: 175,
        speed: 7.4,
        density: 16,
        opacity: 0.26,
        color: "244, 249, 255",
      },
      {
        id: "erzurum-wheel-snow-wake",
        x: 48,
        y: 72.5,
        width: 25,
        height: 5.5,
        angleDeg: 174,
        speed: 9.0,
        density: 14,
        opacity: 0.28,
        color: "248, 252, 255",
      },
      {
        id: "erzurum-palandoken-slope-drift",
        x: 54,
        y: 57,
        width: 38,
        height: 10,
        angleDeg: 177,
        speed: 6.4,
        density: 12,
        opacity: 0.2,
        color: "242, 247, 255",
      },
    ],
    smoke: [
      {
        id: "erzurum-loco-steam",
        x: 73.0,
        y: 65.2,
        driftX: -9.4,
        driftY: -3.8,
        spread: 2.2,
        baseSize: 2.2,
        maxSize: 11.4,
        opacity: 0.42,
        rate: 4.2,
        lifetime: 2.9,
        color: "242, 248, 255",
      },
    ],
    shimmerZones: [],
    mistBands: [
      {
        id: "erzurum-highland-clouds-top",
        y: 10,
        height: 12,
        color: "248, 238, 228",
        opacity: 0.2,
        speed: 6.8,
      },
      {
        id: "erzurum-palandoken-haze",
        y: 22,
        height: 10,
        color: "250, 230, 212",
        opacity: 0.15,
        speed: 5.0,
      },
    ],
  },

  kars: {
    lights: [
      {
        id: "kars-lamp-hero",
        x: 19.9,
        y: 52.2,
        radius: 6.4,
        color: "#FF7D48",
        intensity: 0.34,
        kind: "lantern",
        flickerSpeed: 5.8,
        flickerPhase: 0.08,
      },
      {
        id: "kars-lamp-canopy-left",
        x: 31.0,
        y: 59.9,
        radius: 4.0,
        color: "#FF7E4C",
        intensity: 0.28,
        kind: "lantern",
        flickerSpeed: 6.3,
        flickerPhase: 0.37,
      },
      {
        id: "kars-lamp-platform-mid",
        x: 33.6,
        y: 61.3,
        radius: 3.0,
        color: "#FF8654",
        intensity: 0.24,
        kind: "lantern",
        flickerSpeed: 6.8,
        flickerPhase: 0.64,
      },
      {
        id: "kars-lamp-platform-far",
        x: 35.6,
        y: 61.6,
        radius: 2.5,
        color: "#FF8C5A",
        intensity: 0.2,
        kind: "lantern",
        flickerSpeed: 7.2,
        flickerPhase: 0.85,
      },
      {
        id: "kars-red-signal",
        x: 45.1,
        y: 60.5,
        radius: 3.6,
        color: "#E83844",
        intensity: 0.36,
        kind: "signal",
        flickerSpeed: 5.2,
        flickerPhase: 0.22,
      },
      {
        id: "kars-lamp-canopy-right-1",
        x: 68.0,
        y: 57.6,
        radius: 3.4,
        color: "#FF8250",
        intensity: 0.24,
        kind: "lantern",
        flickerSpeed: 6.5,
        flickerPhase: 0.51,
      },
      {
        id: "kars-lamp-canopy-right-2",
        x: 80.5,
        y: 55.8,
        radius: 3.8,
        color: "#FF7E4C",
        intensity: 0.26,
        kind: "lantern",
        flickerSpeed: 6.1,
        flickerPhase: 0.74,
      },
      {
        id: "kars-station-windows-left",
        x: 15.4,
        y: 64.8,
        radius: 5.2,
        color: "#FFC470",
        intensity: 0.2,
        kind: "window-glow",
        flickerSpeed: 7.0,
        flickerPhase: 0.16,
      },
      {
        id: "kars-coach-main-glow",
        x: 74.5,
        y: 67.4,
        radius: 7.2,
        color: "#FFCA74",
        intensity: 0.2,
        kind: "window-glow",
        flickerSpeed: 6.9,
        flickerPhase: 0.69,
      },
    ],
    windows: [
      {
        id: "kars-coach-front",
        x: 56.7,
        y: 65.8,
        width: 9.2,
        height: 3.8,
        angleDeg: 2.0,
        paneCount: 8,
        activities: ["gazing", "reading", "talking", "tea", "gazing", "reading"],
        hasWalker: true,
        walkerSpeed: 0.095,
        silhouetteColor: "#22181B",
        opacity: 0.74,
      },
      {
        id: "kars-coach-main-left",
        x: 69.3,
        y: 67.1,
        width: 7.4,
        height: 6.2,
        angleDeg: 1.8,
        paneCount: 4,
        activities: ["talking", "reading", "tea", "gazing"],
        hasWalker: true,
        walkerSpeed: 0.11,
        silhouetteColor: "#20171A",
        opacity: 0.78,
      },
      {
        id: "kars-coach-main-right",
        x: 78.4,
        y: 68.0,
        width: 9.9,
        height: 7.8,
        angleDeg: 1.5,
        paneCount: 4,
        activities: ["tea", "talking", "reading", "gazing"],
        hasWalker: true,
        walkerSpeed: 0.1,
        silhouetteColor: "#1E1619",
        opacity: 0.8,
      },
      {
        id: "kars-coach-rear-window",
        x: 97.1,
        y: 70.0,
        width: 4.2,
        height: 10.2,
        angleDeg: 0.5,
        paneCount: 1,
        activities: ["gazing"],
        hasWalker: false,
        silhouetteColor: "#1E1619",
        opacity: 0.74,
      },
    ],
    walkers: [
      {
        id: "kars-platform-strollers",
        startX: 23.8,
        startY: 84.2,
        endX: 33.2,
        endY: 75.6,
        scaleStart: 12.6,
        scaleEnd: 9.6,
        count: 2,
        speed: 0.032,
        coatColors: ["#2B252C", "#4E3436"],
        hasBreathVapor: true,
      },
    ],
    birds: [
      {
        id: "kars-castle-dusk-birds",
        startX: 46,
        y: 14,
        spanX: 36,
        count: 4,
        size: 0.9,
        speed: 1.9,
        color: "38, 34, 48",
        opacity: 0.48,
      },
    ],
    spindrift: [],
    smoke: [
      {
        id: "kars-loco-steam",
        x: 48.3,
        y: 59.6,
        driftX: 2.4,
        driftY: -5.6,
        spread: 2.0,
        baseSize: 2.2,
        maxSize: 11.2,
        opacity: 0.38,
        rate: 3.8,
        lifetime: 3.4,
        color: "230, 236, 246",
      },
      {
        id: "kars-castle-chimney",
        x: 59.4,
        y: 25.5,
        driftX: 2.0,
        driftY: -4.2,
        spread: 1.4,
        baseSize: 1.4,
        maxSize: 7.0,
        opacity: 0.32,
        rate: 2.4,
        lifetime: 3.6,
        color: "216, 220, 236",
      },
      {
        id: "kars-roof-chimney",
        x: 19.2,
        y: 24.6,
        driftX: 1.8,
        driftY: -3.6,
        spread: 1.2,
        baseSize: 1.2,
        maxSize: 5.8,
        opacity: 0.28,
        rate: 2.0,
        lifetime: 3.4,
        color: "212, 216, 234",
      },
    ],
    shimmerZones: [],
    mistBands: [
      {
        id: "kars-castle-dusk-mist",
        y: 36,
        height: 12,
        color: "184, 182, 212",
        opacity: 0.18,
        speed: 4.2,
      },
    ],
  },
};
