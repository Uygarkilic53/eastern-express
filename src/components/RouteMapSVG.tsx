import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { ROUTE_STOPS, type RouteStop, type StopId } from "../data/routeStops";
import {
  formatLocaleNumber,
  UI_STRINGS,
  type Language,
} from "../data/uiStrings";
import { useLanguageFade } from "../hooks/useLanguageFade";

export interface RouteMapHandle {
  setProgress: (progress: number) => void;
}

interface RouteMapSVGProps {
  lang: Language;
  activeStopIndex: number;
  onSelectStop: (stopId: StopId) => void;
  initialProgress?: number;
  compact?: boolean;
}

type LandmarkId = "erciyes" | "kizilirmak" | "karasu" | "palandoken";

type MapLandmarkKey =
  | "landmarkErciyes"
  | "landmarkKizilirmak"
  | "landmarkKarasu"
  | "landmarkPalandoken";

interface TerrainLandmarkConfig {
  id: LandmarkId;
  labelKey: MapLandmarkKey;
  x: number;
  y: number;
  kind: "peak" | "river";
  accent: string;
  pathD: string;
  detailPathD?: string;
  labelDx: number;
  labelDy: number;
  labelAnchor: "start" | "middle" | "end";
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface PathPose {
  x: number;
  y: number;
  angleDeg: number;
}

function samplePathPose(
  pathEl: SVGPathElement,
  len: number,
  totalLen: number
): PathPose {
  const clampedLen = Math.max(0, Math.min(totalLen, len));
  const pt = pathEl.getPointAtLength(clampedLen);
  const step = 4;
  const aheadLen = Math.min(totalLen, clampedLen + step);
  const behindLen = Math.max(0, clampedLen - step);
  const ptAhead = pathEl.getPointAtLength(aheadLen);
  const ptBehind = pathEl.getPointAtLength(behindLen);
  const angleDeg =
    (Math.atan2(ptAhead.y - ptBehind.y, ptAhead.x - ptBehind.x) * 180) /
    Math.PI;
  return { x: pt.x, y: pt.y, angleDeg };
}

/**
 * Generates a smooth SVG cubic Bezier path passing directly through all stop coordinates
 * using Catmull-Rom to Bezier conversion.
 */
function buildRouteSpline(stops: readonly RouteStop[]): string {
  const pts = stops.map((s) => s.svgPoint);
  if (pts.length < 2) return "";

  const tension = 0.22;
  let d = `M ${pts[0].x} ${pts[0].y}`;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x} ${p2.y}`;
  }

  return d;
}

const ANATOLIA_SILHOUETTE =
  "M 936.7 344.1 L 940.2 351.3 L 939.1 359.9 L 944.8 364.1 L 945.6 370.4 L 939.1 369.7 L 929.7 375.6 L 921.6 371.7 L 924 365.3 L 920.6 362 L 915.4 365.3 L 908.9 362.4 L 900.4 367.7 L 901.9 370.1 L 899 371.6 L 896.9 368.1 L 891.5 368.2 L 891.4 364.4 L 884.3 364.7 L 885.9 360.6 L 860.2 358.6 L 860 363.1 L 848.9 359.6 L 842.2 370.2 L 834.7 366.2 L 832 368 L 820.8 365.7 L 802.8 372.3 L 774.6 372.7 L 774.2 375.8 L 756.6 372.9 L 743.5 380.8 L 730.8 382 L 725.6 387.9 L 716.7 391.5 L 690.5 397.4 L 672.9 397.2 L 660.8 393.2 L 651.1 385.1 L 638.8 383.2 L 614.4 392.7 L 613.6 397.3 L 588.8 401 L 582.8 396.7 L 580.5 399.9 L 570.5 391.1 L 560.9 394.6 L 566.9 390.3 L 559.1 387.7 L 553.9 412.1 L 555.5 416 L 559.8 413.6 L 557.4 423.6 L 550.2 430.6 L 547.1 439.2 L 544.6 437.6 L 542 439.8 L 538.2 448.2 L 528.5 426 L 529.1 421.3 L 541.5 409.5 L 539.7 406.8 L 543.4 390.7 L 540.6 387.1 L 527.3 389.6 L 528 385.3 L 519.2 392.1 L 519.9 396.8 L 512.8 398.2 L 509.8 407.3 L 478.7 396.8 L 473.9 390.9 L 466.3 390.9 L 463.2 396.8 L 450 401.5 L 433.1 418.4 L 431.3 423.8 L 427 425.2 L 425.7 430.7 L 401.4 429.6 L 398 432.9 L 394.2 430 L 388.1 432 L 385.3 436.3 L 368.1 430.7 L 350 411.3 L 341.3 409.3 L 339.6 405.2 L 321 395.7 L 313.9 395.2 L 304.8 388.7 L 281.8 385.3 L 275.4 387.5 L 269.9 394.5 L 270.2 414.9 L 266.1 421 L 256.8 419.2 L 254.4 423.5 L 248.4 423.1 L 228.5 431.2 L 225.1 425.6 L 213.5 421.1 L 204.2 401.8 L 191.3 398.2 L 181.4 390.7 L 181.1 384.2 L 175.7 387.3 L 175.8 391.1 L 160 394.3 L 163.5 388.5 L 161.3 385.4 L 168.3 376.6 L 153.2 374.3 L 147.2 377.2 L 161.9 379.4 L 134.5 378.8 L 136.4 372 L 132.8 362.5 L 126.5 358.6 L 123.3 360.9 L 118.6 355.7 L 122.5 352.8 L 116.2 343.9 L 122.7 334.7 L 122.1 326.8 L 109.7 321.9 L 113.1 319.3 L 109.8 316 L 93.2 312.9 L 87.2 308.2 L 86.1 303.8 L 90.1 303.9 L 91.4 307.1 L 96.1 306 L 111.1 296.3 L 106.1 295.1 L 107.6 292.7 L 97.2 280.8 L 106.4 268.9 L 98.9 264.8 L 102.4 262.2 L 98.6 260.7 L 98.8 253.3 L 93.4 246.1 L 104.1 236.2 L 99.1 225.4 L 90.6 229.5 L 68.6 229 L 70.2 201.5 L 77.1 192.8 L 79.1 189.4 L 81.4 193.1 L 91.7 187.8 L 91.8 183.9 L 112.6 176.9 L 124.5 181.2 L 136.5 183.4 L 140.8 176.8 L 147.8 176.5 L 148.2 184.2 L 164.2 179.9 L 172.6 179.5 L 174.9 176.3 L 201.2 181.3 L 198.9 178.5 L 205.6 171.8 L 210.4 174.3 L 213.7 170.9 L 204.3 166.6 L 205.9 162.6 L 200.7 160.6 L 215.7 158.7 L 219.3 161.4 L 222.9 156.9 L 231.6 158.1 L 243.3 154.1 L 223.3 152.1 L 213.5 145.6 L 205.4 139.2 L 202.2 135.4 L 203.4 129.8 L 205.2 124.8 L 205.6 120.8 L 215.5 124.2 L 226.8 129.4 L 240.7 133.2 L 259.9 130.5 L 273 134.8 L 281.5 133.5 L 281 136.2 L 285.5 138.4 L 301.2 138.4 L 312.5 133.7 L 314.5 121.8 L 318.6 125.1 L 325.3 117.8 L 347.2 107.2 L 355.6 96.4 L 371.5 89.5 L 377.1 89.8 L 373.9 85.7 L 383.1 87.8 L 387.8 86.2 L 387.3 83.4 L 406.9 78.1 L 421 81.4 L 476.3 78.3 L 478.3 81.3 L 483.9 77 L 486.4 80.4 L 488.2 77.2 L 485.9 86.2 L 495.4 94.5 L 530.9 98.4 L 535.3 115.4 L 544.8 123.7 L 558.2 124.1 L 568.5 119.6 L 575.9 128.3 L 579.3 125.4 L 585.9 130.3 L 582.7 132.6 L 595.3 135.7 L 599.9 141.3 L 605.6 139.8 L 604.1 137.4 L 608.8 134.1 L 615.5 138.2 L 618.4 135.9 L 621.6 145.1 L 646.3 148.5 L 682 137.6 L 713.5 140.6 L 706.8 143.8 L 736.8 143.7 L 768 130.8 L 770.4 125.7 L 779.8 124.3 L 796.3 110.9 L 799.4 113.2 L 805.2 109.1 L 815.5 111.8 L 836.5 109.1 L 842.3 111.4 L 848.2 107.5 L 852 109.4 L 854.1 104 L 868.2 125.1 L 870.4 137.2 L 872.8 131.7 L 880.5 132.1 L 879 138 L 892 147.8 L 893.6 160 L 889.5 160.9 L 886.9 170.7 L 890.1 174.4 L 891.8 194.4 L 910.3 204.5 L 925.9 203.1 L 934.1 212.4 L 926.4 231.6 L 927.3 237.6 L 916.1 239.2 L 912.1 247.3 L 918.4 258.8 L 917.9 266.1 L 921.2 266.8 L 924.2 272.7 L 923 279.6 L 926.8 296.8 L 932.9 304.6 L 928.9 305.3 L 931.1 310 L 926.4 322.6 L 926.8 334.4 Z";

const THRACE_SILHOUETTE =
  "M 200.8 120.5 L 199.4 125.6 L 197.4 130.8 L 196.2 134.8 L 188.5 135.8 L 180.5 134.6 L 174.5 134.8 L 170.7 133.7 L 169.7 128.7 L 157 129.9 L 152.5 132.1 L 154 134.4 L 147.9 133.7 L 144.7 136 L 140 134.4 L 140.5 131.7 L 134.3 132.1 L 125.7 139.2 L 126.9 142.6 L 118 148.5 L 113.5 159 L 105 165.8 L 92 173.2 L 82.5 178.4 L 80.2 175.6 L 88.8 167.2 L 98 159.5 L 86.5 157.8 L 68 158.6 L 65 153.5 L 75.6 143.6 L 73.8 140.8 L 76.3 136.7 L 75.4 128.5 L 87.6 119.4 L 87.4 112.1 L 90.6 111.6 L 89 103 L 86 107.2 L 81.1 95.2 L 82.7 81.9 L 85.8 78.8 L 88.6 80.7 L 100.5 77.3 L 103.7 73.4 L 106.4 75.3 L 114.1 69.2 L 123.5 80.5 L 137.2 83.2 L 146.8 82.1 L 144.8 85.1 L 154.2 96.6 L 154.1 102.1 L 162.8 109.4 L 167.9 107.9 L 175.5 114.2 L 186.5 118.6 L 195.8 119.2 Z";

const LAKE_VAN_SILHOUETTE =
  "M 882.6 269.4 L 869.7 283.6 L 876.1 294 L 872 300.5 L 865.6 302.7 L 857.8 298 L 839.2 293.4 L 839.2 287.3 L 844 281.4 L 863.1 275.5 L 874.5 267.2 Z";

const TOPO_CONTOUR_EAST =
  "M 622 250 C 668 192, 745 168, 818 152 C 864 142, 886 168, 892 214 C 896 248, 845 278, 782 286 C 712 294, 608 278, 622 250 Z";

const TOPO_CONTOUR_HIGHLAND =
  "M 702 224 C 742 188, 796 174, 848 162 C 874 156, 886 176, 876 206 C 864 236, 812 250, 756 250 C 716 250, 686 240, 702 224 Z";

const TERRAIN_LANDMARKS: readonly TerrainLandmarkConfig[] = [
  {
    id: "erciyes",
    labelKey: "landmarkErciyes",
    x: 525,
    y: 298,
    kind: "peak",
    accent: "#D96B52",
    pathD: "M 2 5 L 11 -9 L 20 5 M 16 5 L 21 -2 L 26 5",
    detailPathD: "M 8 -4.4 L 11 -9 L 14 -4.4",
    labelDx: 30,
    labelDy: 4,
    labelAnchor: "start",
  },
  {
    id: "kizilirmak",
    labelKey: "landmarkKizilirmak",
    x: 565,
    y: 192,
    kind: "river",
    accent: "#6EC1D6",
    pathD: "M -34 20 C -22 10, -14 8, -4 -2 C 2 -8, 10 -12, 18 -15",
    detailPathD: "M -28 24 C -18 16, -11 13, -1 4",
    labelDx: -14,
    labelDy: -10,
    labelAnchor: "end",
  },
  {
    id: "karasu",
    labelKey: "landmarkKarasu",
    x: 695,
    y: 242,
    kind: "river",
    accent: "#7DB89B",
    pathD: "M -52 -8 C -36 -16, -16 -12, 2 -14 C 14 -15, 24 -12, 34 -16",
    detailPathD: "M -44 -3 C -30 -10, -14 -7, 4 -9",
    labelDx: -36,
    labelDy: 7,
    labelAnchor: "end",
  },
  {
    id: "palandoken",
    labelKey: "landmarkPalandoken",
    x: 794,
    y: 232,
    kind: "peak",
    accent: "#E28454",
    pathD: "M -13 6 L -3 -8 L 4 3 M 1 3 L 8 -5 L 15 6",
    detailPathD: "M -6.2 -3.4 L -3 -8 L -0.4 -3.4",
    labelDx: 0,
    labelDy: 19,
    labelAnchor: "middle",
  },
];

const LABEL_OFFSETS: Record<
  StopId,
  { dx: number; dy: number; anchor: "start" | "middle" | "end" }
> = {
  ankara: { dx: 0, dy: -22, anchor: "middle" },
  kayseri: { dx: -14, dy: 30, anchor: "middle" },
  sivas: { dx: 6, dy: -22, anchor: "middle" },
  erzincan: { dx: 0, dy: 30, anchor: "middle" },
  erzurum: { dx: -6, dy: -22, anchor: "middle" },
  kars: { dx: 4, dy: 28, anchor: "middle" },
};

export const RouteMapSVG = forwardRef<RouteMapHandle, RouteMapSVGProps>(
  function RouteMapSVG(
    { lang, activeStopIndex, onSelectStop, initialProgress = 0, compact = false },
    ref
  ) {
    const svgWrapRef = useRef<HTMLDivElement>(null);
    const cameraGroupRef = useRef<SVGGElement>(null);
    const activePathRef = useRef<SVGPathElement>(null);
    const trainGroupRef = useRef<SVGGElement>(null);
    const car1GroupRef = useRef<SVGGElement>(null);
    const car2GroupRef = useRef<SVGGElement>(null);
    const vaporGroupRef = useRef<SVGGElement>(null);
    const vaporPuffRefs = useRef<(SVGCircleElement | null)[]>([]);
    const landmarkGroupRefs = useRef<(SVGGElement | null)[]>([]);
    const landmarkGlowRefs = useRef<(SVGPathElement | null)[]>([]);
    const sonarPrimaryRefs = useRef<(SVGCircleElement | null)[]>([]);
    const sonarSecondaryRefs = useRef<(SVGCircleElement | null)[]>([]);

    const pathLengthRef = useRef<number>(0);
    const stopLengthsRef = useRef<number[]>([]);
    const landmarkLengthsRef = useRef<number[]>([]);
    const currentProgressRef = useRef<number>(initialProgress);
    const prevStopIndexRef = useRef<number>(activeStopIndex);

    const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
      () => {
        if (typeof window === "undefined") return false;
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      }
    );

    const compactRef = useRef<boolean>(compact);
    compactRef.current = compact;
    const prefersReducedMotionRef = useRef<boolean>(prefersReducedMotion);
    prefersReducedMotionRef.current = prefersReducedMotion;

    const uid = useId().replace(/:/g, "");
    const { displayedLang, fadeClassName } = useLanguageFade(lang);
    const mapStrings = UI_STRINGS[displayedLang].map;
    const activeStop = ROUTE_STOPS[activeStopIndex] ?? ROUTE_STOPS[0];

    const routePathD = useMemo(() => buildRouteSpline(ROUTE_STOPS), []);

    useEffect(() => {
      if (typeof window === "undefined") return;
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      const update = () => {
        prefersReducedMotionRef.current = mq.matches;
        setPrefersReducedMotion(mq.matches);
      };
      update();
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }, []);

    const applyProgressToSvg = useCallback((rawProgress: number) => {
      const pathEl = activePathRef.current;
      const trainEl = trainGroupRef.current;
      const totalLen = pathLengthRef.current;
      const stopLens = stopLengthsRef.current;

      if (
        !pathEl ||
        !trainEl ||
        totalLen <= 0 ||
        stopLens.length < ROUTE_STOPS.length
      ) {
        return;
      }

      const clamped = clamp01(rawProgress);
      const segments = ROUTE_STOPS.length - 1;
      const scaled = clamped * segments;
      const segIdx = Math.min(segments - 1, Math.floor(scaled));
      const segT = scaled - segIdx;

      const startLen = stopLens[segIdx];
      const endLen = stopLens[segIdx + 1];
      const drawnLen = startLen + (endLen - startLen) * segT;

      pathEl.style.strokeDashoffset = `${Math.max(0, totalLen - drawnLen)}`;

      // 1. Locomotive pose along spline
      const locoPose = samplePathPose(pathEl, drawnLen, totalLen);
      trainEl.setAttribute(
        "transform",
        `translate(${locoPose.x.toFixed(2)}, ${locoPose.y.toFixed(2)}) rotate(${locoPose.angleDeg.toFixed(2)})`
      );

      // 2. Articulated trailing sleeper carriages (Car 1 at -25, Car 2 at -48)
      const car1El = car1GroupRef.current;
      if (car1El) {
        const car1Pose = samplePathPose(
          pathEl,
          Math.max(0, drawnLen - 25),
          totalLen
        );
        car1El.setAttribute(
          "transform",
          `translate(${car1Pose.x.toFixed(2)}, ${car1Pose.y.toFixed(2)}) rotate(${car1Pose.angleDeg.toFixed(2)})`
        );
        const car1Opacity = clamp01((drawnLen - 6) / 20);
        car1El.style.opacity = car1Opacity.toFixed(3);
      }

      const car2El = car2GroupRef.current;
      if (car2El) {
        const car2Pose = samplePathPose(
          pathEl,
          Math.max(0, drawnLen - 48),
          totalLen
        );
        car2El.setAttribute(
          "transform",
          `translate(${car2Pose.x.toFixed(2)}, ${car2Pose.y.toFixed(2)}) rotate(${car2Pose.angleDeg.toFixed(2)})`
        );
        const car2Opacity = clamp01((drawnLen - 28) / 22);
        car2El.style.opacity = car2Opacity.toFixed(3);
      }

      // 3. Locomotive vapor wake aligned to track tangent
      const vaporEl = vaporGroupRef.current;
      if (vaporEl) {
        vaporEl.setAttribute(
          "transform",
          `translate(${locoPose.x.toFixed(2)}, ${locoPose.y.toFixed(2)}) rotate(${locoPose.angleDeg.toFixed(2)})`
        );
        const vaporIntensity = 0.42 + 0.58 * clamp01(drawnLen / 26);
        vaporEl.style.opacity = vaporIntensity.toFixed(3);
      }

      // 4. Scroll-driven cartographic camera pan & zoom (desktop + motion enabled)
      const cameraEl = cameraGroupRef.current;
      if (cameraEl) {
        if (!compactRef.current && !prefersReducedMotionRef.current) {
          const zoomIn = smoothstep(0.04, 0.22, clamped);
          const zoomOut = smoothstep(0.92, 1.0, clamped);
          const scale = 1.0 + 0.48 * zoomIn - 0.16 * zoomOut;

          // Blend focus smoothly from overview center -> locomotive -> eastern arc centroid at terminus
          let focusX = 500 + (locoPose.x - 500) * zoomIn;
          let focusY = 250 + (locoPose.y - 250) * zoomIn;
          if (zoomOut > 0) {
            focusX = focusX + (660 - focusX) * zoomOut;
            focusY = focusY + (215 - focusY) * zoomOut;
          }

          const minTx = 1000 * (1 - scale);
          const minTy = 500 * (1 - scale);
          const tx = Math.max(minTx, Math.min(0, 500 - scale * focusX));
          const ty = Math.max(minTy, Math.min(0, 250 - scale * focusY));

          cameraEl.setAttribute(
            "transform",
            `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scale.toFixed(4)})`
          );
        } else {
          cameraEl.setAttribute("transform", "translate(0, 0) scale(1)");
        }
      }

      // 5. Proximity-illuminated terrain landmarks
      const landmarkLens = landmarkLengthsRef.current;
      if (landmarkLens.length === TERRAIN_LANDMARKS.length) {
        for (let i = 0; i < TERRAIN_LANDMARKS.length; i++) {
          const lmGroup = landmarkGroupRefs.current[i];
          const lmGlow = landmarkGlowRefs.current[i];
          const lmLen = landmarkLens[i];
          const proximity = smoothstep(145, 0, Math.abs(drawnLen - lmLen));
          const passed = drawnLen > lmLen ? 1 : 0;

          const baseOpacity = passed ? 0.56 : 0.34;
          const groupOpacity = baseOpacity + (0.98 - baseOpacity) * proximity;
          const baseGlow = passed ? 0.24 : 0;
          const glowOpacity = baseGlow + (0.95 - baseGlow) * proximity;

          if (lmGroup) {
            lmGroup.style.opacity = groupOpacity.toFixed(3);
          }
          if (lmGlow) {
            lmGlow.style.opacity = glowOpacity.toFixed(3);
          }
        }
      }
    }, []);

    const measureAndInitializePath = useCallback(() => {
      const pathEl = activePathRef.current;
      const wrapEl = svgWrapRef.current;
      if (!pathEl || !wrapEl) return;

      // Never measure getTotalLength() while inside a display:none container
      const rect = wrapEl.getBoundingClientRect();
      if (
        rect.width === 0 ||
        rect.height === 0 ||
        pathEl.getClientRects().length === 0
      ) {
        return;
      }

      const totalLen = pathEl.getTotalLength();
      if (!Number.isFinite(totalLen) || totalLen <= 0) {
        return;
      }

      pathLengthRef.current = totalLen;
      pathEl.style.strokeDasharray = `${totalLen}`;

      // Sample along the curve to locate exact path lengths for each stop and landmark
      const sampleCount = 320;
      const sampledPoints: { len: number; x: number; y: number }[] = [];
      for (let i = 0; i <= sampleCount; i++) {
        const len = (totalLen * i) / sampleCount;
        const pt = pathEl.getPointAtLength(len);
        sampledPoints.push({ len, x: pt.x, y: pt.y });
      }

      stopLengthsRef.current = ROUTE_STOPS.map((stop, idx) => {
        if (idx === 0) return 0;
        if (idx === ROUTE_STOPS.length - 1) return totalLen;

        let bestLen = 0;
        let bestDistSq = Number.POSITIVE_INFINITY;
        for (const sp of sampledPoints) {
          const dx = sp.x - stop.svgPoint.x;
          const dy = sp.y - stop.svgPoint.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestLen = sp.len;
          }
        }
        return bestLen;
      });

      landmarkLengthsRef.current = TERRAIN_LANDMARKS.map((landmark) => {
        let bestLen = 0;
        let bestDistSq = Number.POSITIVE_INFINITY;
        for (const sp of sampledPoints) {
          const dx = sp.x - landmark.x;
          const dy = sp.y - landmark.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestLen = sp.len;
          }
        }
        return bestLen;
      });

      applyProgressToSvg(currentProgressRef.current);
    }, [applyProgressToSvg]);

    useEffect(() => {
      measureAndInitializePath();

      const wrapEl = svgWrapRef.current;
      if (!wrapEl || typeof ResizeObserver === "undefined") {
        return;
      }

      const observer = new ResizeObserver(() => {
        if (pathLengthRef.current <= 0) {
          measureAndInitializePath();
        }
      });
      observer.observe(wrapEl);

      return () => observer.disconnect();
    }, [routePathD, measureAndInitializePath]);

    // Re-apply camera framing immediately if compact or reduced-motion state changes
    useEffect(() => {
      applyProgressToSvg(currentProgressRef.current);
    }, [compact, prefersReducedMotion, applyProgressToSvg]);

    // Staggered GPU steam/vapor drift along locomotive tangent (disabled under reduced motion)
    useEffect(() => {
      if (prefersReducedMotion) return;
      const wrapEl = svgWrapRef.current;
      const puffEls = vaporPuffRefs.current.filter(
        (el): el is SVGCircleElement => el !== null
      );
      if (!wrapEl || puffEls.length === 0) return;

      const ctx = gsap.context(() => {
        puffEls.forEach((puff, i) => {
          const tl = gsap.timeline({
            repeat: -1,
            delay: i * 0.52,
            repeatDelay: 0.12,
          });
          tl.fromTo(
            puff,
            {
              x: 2,
              y: 0,
              scale: 0.5,
              opacity: 0,
              transformOrigin: "50% 50%",
            },
            {
              x: -8 - i * 2.5,
              y: i === 1 ? -2.2 : i === 2 ? 1.8 : -0.8,
              scale: 1.0,
              opacity: 0.58,
              duration: 0.45,
              ease: "power1.out",
            }
          ).to(puff, {
            x: -18 - i * 3.5,
            y: i === 1 ? -4.2 : i === 2 ? 3.2 : -1.8,
            scale: 1.65,
            opacity: 0,
            duration: 1.05,
            ease: "power1.inOut",
          });
        });
      }, wrapEl);

      return () => ctx.revert();
    }, [prefersReducedMotion]);

    // Crisp expanding sonar arrival ripple when activeStopIndex changes
    useEffect(() => {
      const prevIdx = prevStopIndexRef.current;
      prevStopIndexRef.current = activeStopIndex;

      if (prefersReducedMotion || prevIdx === activeStopIndex) {
        return;
      }

      const wrapEl = svgWrapRef.current;
      const primaryRing = sonarPrimaryRefs.current[activeStopIndex];
      const secondaryRing = sonarSecondaryRefs.current[activeStopIndex];
      if (!wrapEl || !primaryRing) return;

      const ctx = gsap.context(() => {
        gsap.fromTo(
          primaryRing,
          { scale: 0.72, opacity: 0.92, transformOrigin: "50% 50%" },
          {
            scale: 3.35,
            opacity: 0,
            duration: 0.92,
            ease: "power2.out",
          }
        );

        if (secondaryRing) {
          gsap.fromTo(
            secondaryRing,
            { scale: 0.72, opacity: 0.58, transformOrigin: "50% 50%" },
            {
              scale: 2.55,
              opacity: 0,
              duration: 0.82,
              delay: 0.14,
              ease: "power2.out",
            }
          );
        }
      }, wrapEl);

      return () => ctx.revert();
    }, [activeStopIndex, prefersReducedMotion]);

    useImperativeHandle(
      ref,
      () => ({
        setProgress: (progress: number) => {
          currentProgressRef.current = progress;
          if (pathLengthRef.current <= 0) {
            measureAndInitializePath();
          }
          applyProgressToSvg(progress);
        },
      }),
      [applyProgressToSvg, measureAndInitializePath]
    );

    return (
      <div className="flex flex-1 flex-col justify-between">
        {/* Map panel header */}
        {!compact && (
          <div
            className={`flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4 ${fadeClassName}`}
          >
            <div>
              <p className="font-mono text-[11px] tracking-[0.18em] text-[#A8B3C4] uppercase">
                {mapStrings.panelLabel}
              </p>
              <h2
                className="mt-1 text-2xl font-semibold tracking-tight text-[#F2F4F8] xl:text-3xl"
                style={{ fontFamily: "var(--font-display)", lineHeight: 1.1 }}
              >
                {mapStrings.corridorTitle}
              </h2>
            </div>

            <div className="text-right">
              <span className="block font-mono text-[10px] tracking-[0.16em] text-[#A8B3C4] uppercase">
                {mapStrings.activeStopLabel}
              </span>
              <span
                className="mt-0.5 inline-flex items-center gap-2 font-mono text-xs font-medium transition-colors duration-300"
                style={{ color: activeStop.palette.accent }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeStop.palette.accent }}
                />
                {activeStop.name} · {activeStop.region[displayedLang]}
              </span>
            </div>
          </div>
        )}

        {/* Interactive Stylized Anatolian Vector Map */}
        <div
          ref={svgWrapRef}
          className={`relative flex flex-1 items-center justify-center ${compact ? "my-1" : "my-4"}`}
        >
          <svg
            viewBox="0 0 1000 500"
            className={`h-auto w-full select-none overflow-hidden rounded-xl ${
              compact ? "max-h-[34vh]" : "max-h-[46vh] lg:max-h-[54vh]"
            }`}
            role="img"
            aria-label={`${mapStrings.panelLabel}: ${mapStrings.corridorTitle}`}
          >
            <defs>
              <clipPath id={`map-viewport-clip-${uid}`}>
                <rect x="0" y="0" width="1000" height="500" rx="12" />
              </clipPath>

              <linearGradient
                id={`route-active-grad-${uid}`}
                x1="0%"
                y1="50%"
                x2="100%"
                y2="30%"
              >
                <stop offset="0%" stopColor="#E09F3E" />
                <stop offset="48%" stopColor="#7DB89B" />
                <stop offset="100%" stopColor="#E28454" />
              </linearGradient>

              <radialGradient
                id={`anatolia-fill-${uid}`}
                cx="56%"
                cy="46%"
                r="60%"
              >
                <stop offset="0%" stopColor="#1D2736" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#111824" stopOpacity="0.78" />
              </radialGradient>

              <filter
                id={`route-glow-${uid}`}
                x="-20%"
                y="-20%"
                width="140%"
                height="140%"
              >
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter
                id={`landmark-glow-${uid}`}
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="2.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <linearGradient
                id={`headlight-cone-${uid}`}
                x1="0%"
                y1="50%"
                x2="100%"
                y2="50%"
              >
                <stop offset="0%" stopColor="#F5C76E" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#F5C76E" stopOpacity="0" />
              </linearGradient>

              <radialGradient id={`vapor-puff-${uid}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF4DC" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#E6D2B5" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#E6D2B5" stopOpacity="0" />
              </radialGradient>
            </defs>

            <g clipPath={`url(#map-viewport-clip-${uid})`}>
              {/* Scroll-driven cartographic camera group (preserves exact local spline coordinates) */}
              <g ref={cameraGroupRef} transform="translate(0, 0) scale(1)">
                {/* Cartographic graticule lines */}
                <g stroke="rgba(242,244,248,0.06)" strokeWidth="1">
                  <line x1="20" y1="141" x2="980" y2="141" />
                  <line x1="20" y1="260" x2="980" y2="260" />
                  <line x1="20" y1="379" x2="980" y2="379" />
                  <line x1="202" y1="30" x2="202" y2="470" />
                  <line x1="391" y1="30" x2="391" y2="470" />
                  <line x1="580" y1="30" x2="580" y2="470" />
                  <line x1="769" y1="30" x2="769" y2="470" />
                  <line x1="911" y1="30" x2="911" y2="470" />
                </g>

                {/* Graticule coordinate ticks */}
                <g
                  fill="rgba(168,179,196,0.36)"
                  fontFamily="var(--font-mono)"
                  fontSize="11"
                  letterSpacing="1.2"
                >
                  <text x="22" y="135">41°N</text>
                  <text x="22" y="254">39°N</text>
                  <text x="22" y="373">37°N</text>
                  <text x="208" y="486">29°E</text>
                  <text x="397" y="486">33°E</text>
                  <text x="586" y="486">37°E</text>
                  <text x="775" y="486">41°E</text>
                  <text x="917" y="486">44°E</text>
                </g>

                {/* Sea labels */}
                <g
                  className={fadeClassName}
                  fill="rgba(168,179,196,0.32)"
                  fontFamily="var(--font-mono)"
                  fontSize="12"
                  letterSpacing="4"
                >
                  <text x="520" y="48" textAnchor="middle">
                    {mapStrings.seaBlack}
                  </text>
                  <text x="340" y="468" textAnchor="middle">
                    {mapStrings.seaMed}
                  </text>
                </g>

                {/* Turkey landmass: European Thrace + Asian Anatolia */}
                <g
                  data-turkey-landmass
                  fill={`url(#anatolia-fill-${uid})`}
                  stroke="rgba(242,244,248,0.22)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                >
                  <path data-turkey-thrace d={THRACE_SILHOUETTE} />
                  <path data-turkey-anatolia d={ANATOLIA_SILHOUETTE} />
                </g>

                {/* Lake Van subtle inland water accent */}
                <path
                  d={LAKE_VAN_SILHOUETTE}
                  fill="rgba(11, 16, 24, 0.85)"
                  stroke="rgba(168, 179, 196, 0.24)"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />

                {/* Eastern highland topographic contour accents */}
                <path
                  d={TOPO_CONTOUR_EAST}
                  fill="none"
                  stroke="rgba(242,244,248,0.07)"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <path
                  d={TOPO_CONTOUR_HIGHLAND}
                  fill="none"
                  stroke="rgba(224,159,62,0.11)"
                  strokeWidth="1"
                />

                {/* Proximity-illuminated Anatolian terrain landmarks */}
                <g className="pointer-events-none">
                  {TERRAIN_LANDMARKS.map((landmark, idx) => (
                    <g
                      key={landmark.id}
                      ref={(el) => {
                        landmarkGroupRefs.current[idx] = el;
                      }}
                      data-map-landmark={landmark.id}
                      transform={`translate(${landmark.x}, ${landmark.y})`}
                      style={{ opacity: 0.34 }}
                    >
                      {/* Accent glow stroke activated as locomotive approaches */}
                      <path
                        ref={(el) => {
                          landmarkGlowRefs.current[idx] = el;
                        }}
                        d={landmark.pathD}
                        fill="none"
                        stroke={landmark.accent}
                        strokeWidth={landmark.kind === "river" ? "2.4" : "2.1"}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter={`url(#landmark-glow-${uid})`}
                        style={{ opacity: 0 }}
                      />

                      {/* Base cartographic vector glyph */}
                      <path
                        d={landmark.pathD}
                        fill="none"
                        stroke={
                          landmark.kind === "river"
                            ? "rgba(182, 224, 236, 0.72)"
                            : "rgba(232, 238, 246, 0.72)"
                        }
                        strokeWidth={landmark.kind === "river" ? "1.35" : "1.3"}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {/* Secondary alpine snow-cap or river ripple detail */}
                      {landmark.detailPathD && (
                        <path
                          d={landmark.detailPathD}
                          fill="none"
                          stroke={
                            landmark.kind === "river"
                              ? "rgba(182, 224, 236, 0.34)"
                              : "rgba(255, 255, 255, 0.85)"
                          }
                          strokeWidth="1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray={
                            landmark.kind === "river" ? "2 3" : undefined
                          }
                        />
                      )}

                      {/* Localized cartographic label */}
                      <text
                        x={landmark.labelDx}
                        y={landmark.labelDy}
                        textAnchor={landmark.labelAnchor}
                        fill={landmark.accent}
                        fontFamily="var(--font-mono)"
                        fontSize="9.5"
                        letterSpacing="0.7"
                        className={fadeClassName}
                      >
                        {mapStrings[landmark.labelKey]}
                      </text>
                    </g>
                  ))}
                </g>

                {/* Full route track underlay (untraveled rail guide) */}
                <path
                  d={routePathD}
                  fill="none"
                  stroke="rgba(242,244,248,0.16)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="6 7"
                />

                {/* Active animated route path (drawn progressively with strokeDashoffset) */}
                <path
                  ref={activePathRef}
                  data-route-active-path
                  d={routePathD}
                  fill="none"
                  stroke={`url(#route-active-grad-${uid})`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  filter={`url(#route-glow-${uid})`}
                />

                {/* 6 Stop Markers */}
                {ROUTE_STOPS.map((stop, idx) => {
                  const isActive = idx === activeStopIndex;
                  const isVisited = idx <= activeStopIndex;
                  const labelPos = LABEL_OFFSETS[stop.id];

                  return (
                    <g
                      key={stop.id}
                      data-map-marker={stop.id}
                      transform={`translate(${stop.svgPoint.x}, ${stop.svgPoint.y})`}
                      onClick={() => onSelectStop(stop.id)}
                      role="button"
                      tabIndex={0}
                      aria-label={`${stop.name} - ${formatLocaleNumber(stop.km, displayedLang)} ${mapStrings.distanceUnit}`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectStop(stop.id);
                        }
                      }}
                      className="station-marker-node cursor-pointer outline-none"
                    >
                      {/* Generous transparent hit target */}
                      <circle r="22" fill="transparent" />

                      {/* Keyboard focus ring */}
                      <circle
                        r="16"
                        fill="none"
                        stroke="#E09F3E"
                        strokeWidth="2.5"
                        strokeDasharray="3 2"
                        className="station-focus-ring opacity-0 transition-opacity duration-150"
                      />

                      {/* Crisp expanding sonar arrival ripple rings */}
                      <circle
                        ref={(el) => {
                          sonarPrimaryRefs.current[idx] = el;
                        }}
                        cx="0"
                        cy="0"
                        r="9"
                        fill="none"
                        stroke={stop.palette.accent}
                        strokeWidth="1.6"
                        className="pointer-events-none"
                        style={{ opacity: 0 }}
                      />
                      <circle
                        ref={(el) => {
                          sonarSecondaryRefs.current[idx] = el;
                        }}
                        cx="0"
                        cy="0"
                        r="9"
                        fill="none"
                        stroke="#F2F4F8"
                        strokeWidth="1.1"
                        className="pointer-events-none"
                        style={{ opacity: 0 }}
                      />

                      {/* Active illumination halo */}
                      {isActive && (
                        <>
                          <circle
                            r="19"
                            fill={stop.palette.accent}
                            fillOpacity="0.16"
                            className="animate-pulse"
                          />
                          <circle
                            r="11.5"
                            fill="none"
                            stroke={stop.palette.accent}
                            strokeWidth="1.5"
                            strokeOpacity="0.85"
                          />
                        </>
                      )}

                      {/* Station node */}
                      <circle
                        r={isActive ? 6 : isVisited ? 4.5 : 4}
                        fill={isVisited ? stop.palette.accent : "#0E131B"}
                        stroke={
                          isVisited ? "#F2F4F8" : "rgba(242,244,248,0.45)"
                        }
                        strokeWidth={isActive ? 2 : 1.5}
                        className="transition-all duration-300"
                      />

                      {/* City label */}
                      <text
                        x={labelPos.dx}
                        y={labelPos.dy}
                        textAnchor={labelPos.anchor}
                        fill={
                          isActive
                            ? "#F2F4F8"
                            : isVisited
                              ? "#CBD4E1"
                              : "rgba(168,179,196,0.65)"
                        }
                        fontFamily="var(--font-sans)"
                        fontSize={isActive ? "16" : "14"}
                        fontWeight={isActive ? "600" : "500"}
                        className="transition-all duration-300"
                      >
                        {stop.name}
                      </text>

                      {/* Sub-label for active elevation */}
                      {isActive && (
                        <text
                          x={labelPos.dx}
                          y={labelPos.dy + (labelPos.dy < 0 ? -19 : 17)}
                          textAnchor={labelPos.anchor}
                          fill={stop.palette.accent}
                          fontFamily="var(--font-mono)"
                          fontSize="11"
                          letterSpacing="0.8"
                        >
                          {formatLocaleNumber(
                            stop.altitudeMeters,
                            displayedLang
                          )}{" "}
                          {mapStrings.elevationUnit}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Articulated Eastern Express Consist: 2 Sleeper Carriages + Locomotive + Overhead Vapor Wake */}
                <g className="pointer-events-none">
                  {/* Trailing Sleeper Carriage 2 (offset -48 along spline) */}
                  <g
                    ref={car2GroupRef}
                    data-train-carriage="2"
                    transform={`translate(${ROUTE_STOPS[0].svgPoint.x}, ${ROUTE_STOPS[0].svgPoint.y})`}
                    style={{ opacity: 0 }}
                  >
                    <circle r="7.5" fill="rgba(224,159,62,0.09)" />
                    {/* Front coupler linking to Car 1 */}
                    <rect
                      x="8.2"
                      y="-1"
                      width="3.2"
                      height="2"
                      rx="0.6"
                      fill="rgba(242,244,248,0.55)"
                    />
                    {/* Sleeper car hull */}
                    <rect
                      x="-9"
                      y="-4.6"
                      width="18"
                      height="9.2"
                      rx="2.3"
                      fill="#0E131B"
                      stroke="rgba(242,244,248,0.78)"
                      strokeWidth="1.25"
                    />
                    {/* Subtle crimson express stripe */}
                    <line
                      x1="-7"
                      y1="-3.3"
                      x2="7"
                      y2="-3.3"
                      stroke="#D65A62"
                      strokeWidth="0.9"
                      strokeOpacity="0.75"
                    />
                    {/* Glowing sleeper compartment windows */}
                    <rect
                      x="-6.2"
                      y="-1.7"
                      width="3.2"
                      height="3.4"
                      rx="0.6"
                      fill="#E09F3E"
                      fillOpacity="0.9"
                    />
                    <rect
                      x="-1.6"
                      y="-1.7"
                      width="3.2"
                      height="3.4"
                      rx="0.6"
                      fill="#E09F3E"
                      fillOpacity="0.88"
                    />
                    <rect
                      x="3"
                      y="-1.7"
                      width="3.2"
                      height="3.4"
                      rx="0.6"
                      fill="#E09F3E"
                      fillOpacity="0.92"
                    />
                    {/* Rear crimson tail lantern */}
                    <circle cx="-8.8" cy="0" r="1.4" fill="#E86A72" />
                  </g>

                  {/* Trailing Sleeper Carriage 1 (offset -25 along spline) */}
                  <g
                    ref={car1GroupRef}
                    data-train-carriage="1"
                    transform={`translate(${ROUTE_STOPS[0].svgPoint.x}, ${ROUTE_STOPS[0].svgPoint.y})`}
                    style={{ opacity: 0 }}
                  >
                    <circle r="8.2" fill="rgba(224,159,62,0.11)" />
                    {/* Front coupler linking to Locomotive */}
                    <rect
                      x="8.4"
                      y="-1"
                      width="3.4"
                      height="2"
                      rx="0.6"
                      fill="rgba(242,244,248,0.6)"
                    />
                    {/* Sleeper car hull */}
                    <rect
                      x="-9.2"
                      y="-4.7"
                      width="18.4"
                      height="9.4"
                      rx="2.3"
                      fill="#0E131B"
                      stroke="rgba(242,244,248,0.84)"
                      strokeWidth="1.3"
                    />
                    {/* Subtle crimson express stripe */}
                    <line
                      x1="-7.2"
                      y1="-3.4"
                      x2="7.2"
                      y2="-3.4"
                      stroke="#D65A62"
                      strokeWidth="0.9"
                      strokeOpacity="0.8"
                    />
                    {/* Glowing sleeper compartment windows */}
                    <rect
                      x="-6.4"
                      y="-1.8"
                      width="3.3"
                      height="3.6"
                      rx="0.6"
                      fill="#E09F3E"
                    />
                    <rect
                      x="-1.65"
                      y="-1.8"
                      width="3.3"
                      height="3.6"
                      rx="0.6"
                      fill="#E09F3E"
                    />
                    <rect
                      x="3.1"
                      y="-1.8"
                      width="3.3"
                      height="3.6"
                      rx="0.6"
                      fill="#E09F3E"
                    />
                  </g>

                  {/* Lead Moving Locomotive Icon along path.getPointAtLength() */}
                  <g
                    ref={trainGroupRef}
                    data-train-marker
                    transform={`translate(${ROUTE_STOPS[0].svgPoint.x}, ${ROUTE_STOPS[0].svgPoint.y})`}
                  >
                    {/* Soft locomotive headlight beam */}
                    <polygon
                      points="10,-2 34,-9 34,9 10,2"
                      fill={`url(#headlight-cone-${uid})`}
                    />
                    {/* Outer glow dot */}
                    <circle r="11" fill="rgba(224,159,62,0.18)" />
                    {/* Stylized miniature train locomotive body */}
                    <rect
                      x="-11"
                      y="-5.5"
                      width="20"
                      height="11"
                      rx="3.2"
                      fill="#0E131B"
                      stroke="#F2F4F8"
                      strokeWidth="1.6"
                    />
                    {/* Warm sleeper cabin windows */}
                    <rect
                      x="-7.5"
                      y="-2.2"
                      width="4"
                      height="4.4"
                      rx="0.8"
                      fill="#E09F3E"
                    />
                    <rect
                      x="-1.5"
                      y="-2.2"
                      width="4"
                      height="4.4"
                      rx="0.8"
                      fill="#E09F3E"
                    />
                    {/* Front nose lamp */}
                    <circle cx="7.5" cy="0" r="2" fill="#FFF3D1" />
                  </g>

                  {/* Staggered glowing steam/vapor wake rising directly from the locomotive stack */}
                  {!prefersReducedMotion && (
                    <g
                      ref={vaporGroupRef}
                      data-train-vapor
                      transform={`translate(${ROUTE_STOPS[0].svgPoint.x}, ${ROUTE_STOPS[0].svgPoint.y})`}
                      style={{ opacity: 0.42 }}
                    >
                      {[0, 1, 2].map((puffIdx) => (
                        <circle
                          key={puffIdx}
                          ref={(el) => {
                            vaporPuffRefs.current[puffIdx] = el;
                          }}
                          cx="0"
                          cy="0"
                          r={3.2 + puffIdx * 0.45}
                          fill={`url(#vapor-puff-${uid})`}
                          style={{ opacity: 0 }}
                        />
                      ))}
                    </g>
                  )}
                </g>
              </g>
            </g>

            {/* Subtle cartographic viewport frame */}
            <rect
              x="1"
              y="1"
              width="998"
              height="498"
              rx="12"
              fill="none"
              stroke="rgba(242,244,248,0.07)"
              strokeWidth="1"
              className="pointer-events-none"
            />
          </svg>
        </div>

        {/* Subtle interactive hint */}
        <div
          className={`mb-2 flex items-center justify-between font-mono text-[11px] text-[#A8B3C4]/80 ${fadeClassName}`}
        >
          <span>{mapStrings.clickToJumpHint}</span>
          <span>
            {mapStrings.originTag} · {mapStrings.terminusTag}
          </span>
        </div>
      </div>
    );
  }
);
