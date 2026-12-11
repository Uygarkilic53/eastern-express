import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { RouteStop } from "../data/routeStops";
import { createCabinTextures } from "./compartment3d/cabinTextures";
import { createCabinGeometry } from "./compartment3d/cabinGeometry";
import { createOutsideVista } from "./compartment3d/outsideVista";
import { WindowFrostController } from "./compartment3d/windowFrostTexture";

export interface CompartmentScene3DProps {
  stop: RouteStop;
  frostIntensity: number;
  clearSignal: number;
  refogSignal: number;
  resetViewSignal: number;
  lampOn: boolean;
  interactionMode: "look" | "wipe";
  reducedMotion: boolean;
  onToggleLamp: () => void;
  onWipeProgress: (fraction: number) => void;
  onWebGLFallback: () => void;
  onSceneReady?: () => void;
}

const MAX_DPR = 2;
const INITIAL_YAW_RAD = 0;
const INITIAL_PITCH_RAD = THREE.MathUtils.degToRad(-2.2);
const MAX_YAW_RAD = THREE.MathUtils.degToRad(100); // ~200° total horizontal head-turn
const MIN_PITCH_RAD = THREE.MathUtils.degToRad(-32);
const MAX_PITCH_RAD = THREE.MathUtils.degToRad(38);
const MIN_FOV = 44;
const MAX_FOV = 68;
const DESKTOP_DEFAULT_FOV = 56;
const PORTRAIT_DEFAULT_FOV = 66;

const DRAG_SENSITIVITY_RAD_PER_PX = 0.0044;
const MOUSE_CLICK_DRAG_THRESHOLD_PX = 6;
const TOUCH_TAP_DRAG_THRESHOLD_PX = 9;

interface ActiveSceneEngine {
  frost: WindowFrostController;
  cabin: ReturnType<typeof createCabinGeometry>;
  vista: ReturnType<typeof createOutsideVista>;
  resetView: (instant?: boolean) => void;
}

function getDefaultFov(width: number, height: number): number {
  if (height <= 0) return DESKTOP_DEFAULT_FOV;
  const aspect = width / height;
  return aspect < 0.85 ? PORTRAIT_DEFAULT_FOV : DESKTOP_DEFAULT_FOV;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function CompartmentScene3D({
  stop,
  frostIntensity,
  clearSignal,
  refogSignal,
  resetViewSignal,
  lampOn,
  interactionMode,
  reducedMotion,
  onToggleLamp,
  onWipeProgress,
  onWebGLFallback,
  onSceneReady,
}: CompartmentScene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ActiveSceneEngine | null>(null);
  const [webglReady, setWebglReady] = useState(false);

  // Keep latest props & callbacks in refs so the long-lived WebGL engine never re-mounts on prop changes
  const stopRef = useRef(stop);
  stopRef.current = stop;
  const frostIntensityRef = useRef(frostIntensity);
  frostIntensityRef.current = frostIntensity;
  const lampOnRef = useRef(lampOn);
  lampOnRef.current = lampOn;
  const interactionModeRef = useRef(interactionMode);
  interactionModeRef.current = interactionMode;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const onToggleLampRef = useRef(onToggleLamp);
  onToggleLampRef.current = onToggleLamp;
  const onWipeProgressRef = useRef(onWipeProgress);
  onWipeProgressRef.current = onWipeProgress;
  const onWebGLFallbackRef = useRef(onWebGLFallback);
  onWebGLFallbackRef.current = onWebGLFallback;
  const onSceneReadyRef = useRef(onSceneReady);
  onSceneReadyRef.current = onSceneReady;

  const prevStopIdRef = useRef(stop.id);
  const prevClearSignalRef = useRef(clearSignal);
  const prevRefogSignalRef = useRef(refogSignal);
  const prevResetViewSignalRef = useRef(resetViewSignal);

  // Refs mirrored into JSX data attributes so React re-renders never stomp live rAF DOM values
  const wipedFractionDomRef = useRef("0.000");
  const cameraYawDomRef = useRef("0.0");

  // Initialize Three.js WebGL scene once per mount (React StrictMode safe)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === "undefined") {
      return;
    }

    let disposed = false;
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      onWebGLFallbackRef.current();
      return;
    }

    if (!renderer.getContext()) {
      renderer.dispose();
      onWebGLFallbackRef.current();
      return;
    }

    renderer.setPixelRatio(Math.min(MAX_DPR, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.touchAction = "none";
    canvas.style.userSelect = "none";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const initialWidth = Math.max(1, container.clientWidth);
    const initialHeight = Math.max(1, container.clientHeight);
    let defaultFov = getDefaultFov(initialWidth, initialHeight);
    let userHasZoomed = false;

    renderer.setSize(initialWidth, initialHeight, false);

    // Build Three.js Scene & Seated Passenger Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f17);

    const camera = new THREE.PerspectiveCamera(
      defaultFov,
      initialWidth / initialHeight,
      0.08,
      24
    );
    camera.position.set(0, 1.24, 0.44);
    camera.rotation.order = "YXZ";

    // Subtle warm ambient baseline so cabin wood & velvet never crush to pure black when lamp is off
    const ambientFill = new THREE.AmbientLight(0xd9c6b0, 0.28);
    scene.add(ambientFill);

    const updateWipedFractionDom = (fraction: number) => {
      const formatted = clamp(fraction, 0, 1).toFixed(3);
      if (formatted !== wipedFractionDomRef.current) {
        wipedFractionDomRef.current = formatted;
        container.setAttribute("data-wiped-fraction", formatted);
      }
    };

    const updateYawDom = (yawRad: number) => {
      const deg = THREE.MathUtils.radToDeg(yawRad);
      const normalized = Math.abs(deg) < 0.05 ? 0 : deg;
      const formatted = normalized.toFixed(1);
      if (formatted !== cameraYawDomRef.current) {
        cameraYawDomRef.current = formatted;
        container.setAttribute("data-camera-yaw", formatted);
      }
    };

    // Build procedural textures + warm PMREM reflection map so brushed brass & tea glass gleam
    const textures = createCabinTextures();
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;
    try {
      pmremGenerator = new THREE.PMREMGenerator(renderer);
      pmremGenerator.compileEquirectangularShader();
      envRenderTarget = pmremGenerator.fromEquirectangular(
        textures.envEquirectMap
      );
      scene.environment = envRenderTarget.texture;
      scene.environmentIntensity = 0.48;
    } catch {
      // Optional specular reflection enhancement; scene still renders warmly without PMREM
    }

    const frost = new WindowFrostController(
      stopRef.current.id,
      frostIntensityRef.current,
      reducedMotionRef.current,
      {
        onWipeProgress: (fraction) => onWipeProgressRef.current(fraction),
        onFractionDomUpdate: updateWipedFractionDom,
      }
    );

    if (
      prevClearSignalRef.current > 0 &&
      prevClearSignalRef.current > prevRefogSignalRef.current
    ) {
      frost.clear();
    }

    const cabin = createCabinGeometry(
      textures,
      frost.texture,
      lampOnRef.current,
      reducedMotionRef.current
    );
    scene.add(cabin.group);

    const vista = createOutsideVista(
      textures.snowflakeMap,
      stopRef.current,
      frostIntensityRef.current,
      reducedMotionRef.current
    );
    scene.add(vista.group);

    // Camera state (yaw/pitch/fov with smooth exponential damping)
    let targetYaw = INITIAL_YAW_RAD;
    let currentYaw = INITIAL_YAW_RAD;
    let targetPitch = INITIAL_PITCH_RAD;
    let currentPitch = INITIAL_PITCH_RAD;
    let targetFov = defaultFov;
    let currentFov = defaultFov;

    camera.rotation.y = currentYaw;
    camera.rotation.x = currentPitch;
    updateYawDom(currentYaw);
    updateWipedFractionDom(frost.getWipedFraction());

    const resetView = (instant = false) => {
      userHasZoomed = false;
      targetYaw = INITIAL_YAW_RAD;
      targetPitch = INITIAL_PITCH_RAD;
      targetFov = defaultFov;
      if (instant || reducedMotionRef.current) {
        currentYaw = targetYaw;
        currentPitch = targetPitch;
        currentFov = targetFov;
        camera.rotation.y = currentYaw;
        camera.rotation.x = currentPitch;
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
        updateYawDom(currentYaw);
      }
    };

    engineRef.current = {
      frost,
      cabin,
      vista,
      resetView,
    };

    // Raycaster & Pointer Interaction State
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const activePointers = new Map<number, { x: number; y: number }>();
    let primaryPointerId: number | null = null;
    let primaryPointerType = "mouse";
    let primaryMode: "look" | "wipe" = "look";
    let isDraggingPrimary = false;
    let dragDistance = 0;
    let lastClientX = 0;
    let lastClientY = 0;
    let startedOnLamp = false;
    let lastPinchDistance: number | null = null;

    const setCursor = (cursor: string) => {
      if (canvas.style.cursor !== cursor) {
        canvas.style.cursor = cursor;
      }
    };
    setCursor("grab");

    const computeNdc = (clientX: number, clientY: number): boolean => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return false;
      }
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return true;
    };

    const raycastLamp = (clientX: number, clientY: number): boolean => {
      if (!computeNdc(clientX, clientY)) return false;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(cabin.lampInteractables, false);
      return hits.length > 0;
    };

    const raycastWindowUV = (
      clientX: number,
      clientY: number
    ): THREE.Vector2 | null => {
      if (!computeNdc(clientX, clientY)) return null;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(cabin.windowGlassMesh, false);
      if (hits.length > 0 && hits[0].uv) {
        return hits[0].uv;
      }
      return null;
    };

    const getPinchDistance = (): number | null => {
      if (activePointers.size < 2) return null;
      const iter = activePointers.values();
      const first = iter.next().value;
      const second = iter.next().value;
      if (!first || !second) return null;
      return Math.hypot(second.x - first.x, second.y - first.y);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }

      activePointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });

      // Handle 2-finger pinch zoom start
      if (activePointers.size === 2) {
        lastPinchDistance = getPinchDistance();
        isDraggingPrimary = false;
        frost.endStroke();
        return;
      }

      primaryPointerId = event.pointerId;
      primaryPointerType = event.pointerType || "mouse";
      isDraggingPrimary = true;
      dragDistance = 0;
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      startedOnLamp = raycastLamp(event.clientX, event.clientY);

      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture errors on synthetic pointer events
      }

      primaryMode = interactionModeRef.current;
      if (primaryMode === "wipe" && !startedOnLamp) {
        const uv = raycastWindowUV(event.clientX, event.clientY);
        if (uv) {
          frost.wipeAtUV(uv.x, uv.y, true);
        } else {
          frost.endStroke();
        }
        if (primaryPointerType === "mouse") {
          setCursor("crosshair");
        }
      } else {
        frost.endStroke();
        if (primaryPointerType === "mouse") {
          setCursor("grabbing");
        }
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (activePointers.has(event.pointerId)) {
        activePointers.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
      }

      // 2-finger touch pinch FOV zoom
      if (activePointers.size >= 2) {
        const dist = getPinchDistance();
        if (dist !== null && lastPinchDistance !== null) {
          const delta = lastPinchDistance - dist;
          targetFov = clamp(targetFov + delta * 0.075, MIN_FOV, MAX_FOV);
          userHasZoomed = true;
        }
        lastPinchDistance = dist;
        return;
      }

      // Desktop hover without dragging: hover lamp -> pointer cursor; hover window glass -> smooth wipe!
      if (!isDraggingPrimary) {
        if (event.pointerType === "mouse") {
          if (raycastLamp(event.clientX, event.clientY)) {
            frost.endStroke();
            setCursor("pointer");
          } else {
            const uv = raycastWindowUV(event.clientX, event.clientY);
            if (uv) {
              frost.wipeAtUV(uv.x, uv.y, false);
              setCursor("crosshair");
            } else {
              frost.endStroke();
              setCursor("grab");
            }
          }
        }
        return;
      }

      if (event.pointerId !== primaryPointerId) {
        return;
      }

      const dx = event.clientX - lastClientX;
      const dy = event.clientY - lastClientY;
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      dragDistance += Math.hypot(dx, dy);

      if (primaryMode === "wipe") {
        const uv = raycastWindowUV(event.clientX, event.clientY);
        if (uv) {
          frost.wipeAtUV(uv.x, uv.y, false);
        } else {
          frost.endStroke();
        }
        return;
      }

      // Rotate seated camera (natural drag-the-scene feel, clamped to ±100° yaw, -32°..+38° pitch)
      const sensitivity =
        primaryPointerType === "mouse"
          ? DRAG_SENSITIVITY_RAD_PER_PX
          : DRAG_SENSITIVITY_RAD_PER_PX * 1.25;

      targetYaw = clamp(
        targetYaw + dx * sensitivity,
        -MAX_YAW_RAD,
        MAX_YAW_RAD
      );
      targetPitch = clamp(
        targetPitch + dy * sensitivity,
        MIN_PITCH_RAD,
        MAX_PITCH_RAD
      );

      if (reducedMotionRef.current) {
        currentYaw = targetYaw;
        currentPitch = targetPitch;
        camera.rotation.y = currentYaw;
        camera.rotation.x = currentPitch;
        updateYawDom(currentYaw);
      }
    };

    const handlePointerUpOrCancel = (event: PointerEvent) => {
      activePointers.delete(event.pointerId);
      if (activePointers.size < 2) {
        lastPinchDistance = null;
      }

      if (event.pointerId !== primaryPointerId) {
        return;
      }

      const threshold =
        primaryPointerType === "mouse"
          ? MOUSE_CLICK_DRAG_THRESHOLD_PX
          : TOUCH_TAP_DRAG_THRESHOLD_PX;
      const wasClickOrTap =
        event.type === "pointerup" && dragDistance < threshold;

      isDraggingPrimary = false;
      primaryPointerId = null;
      frost.endStroke();

      try {
        if (canvas.hasPointerCapture(event.pointerId)) {
          canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore capture release errors
      }

      if (wasClickOrTap) {
        if (startedOnLamp || raycastLamp(event.clientX, event.clientY)) {
          onToggleLampRef.current();
        } else {
          const uv = raycastWindowUV(event.clientX, event.clientY);
          if (uv) {
            frost.wipeAtUV(uv.x, uv.y, true);
            frost.endStroke();
          }
        }
      }

      if (primaryPointerType === "mouse") {
        setCursor(
          raycastLamp(event.clientX, event.clientY) ? "pointer" : "grab"
        );
      }
    };

    const handlePointerLeave = () => {
      if (!isDraggingPrimary) {
        frost.endStroke();
        setCursor("grab");
      }
    };

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = clamp(event.deltaY, -120, 120);
      targetFov = clamp(targetFov + delta * 0.024, MIN_FOV, MAX_FOV);
      userHasZoomed = true;

      if (reducedMotionRef.current) {
        currentFov = targetFov;
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposed) {
        onWebGLFallbackRef.current();
      }
    };

    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerup", handlePointerUpOrCancel);
    canvas.addEventListener("pointercancel", handlePointerUpOrCancel);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    canvas.addEventListener("webglcontextlost", handleContextLost);

    // ResizeObserver for crisp responsive sizing
    const handleResize = () => {
      if (disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setPixelRatio(Math.min(MAX_DPR, window.devicePixelRatio || 1));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      defaultFov = getDefaultFov(w, h);
      if (!userHasZoomed) {
        targetFov = defaultFov;
        if (reducedMotionRef.current) {
          currentFov = defaultFov;
          camera.fov = currentFov;
        }
      }
      camera.updateProjectionMatrix();
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => handleResize())
        : null;
    resizeObserver?.observe(container);

    // Main Render Loop (pauses cleanly when tab is hidden)
    let rafId: number | null = null;
    let lastFrameMs = performance.now();
    const startMs = lastFrameMs;

    const renderFrame = (now: number) => {
      if (disposed) return;
      rafId = null;

      if (document.hidden) {
        return;
      }

      const dtMs = clamp(now - lastFrameMs, 0, 100);
      const dtSec = dtMs / 1000;
      const elapsedSec = (now - startMs) / 1000;
      lastFrameMs = now;

      // Smooth exponential camera damping
      const dampAlpha = reducedMotionRef.current
        ? 1
        : 1 - Math.exp(-10.5 * Math.min(0.05, dtSec));

      let cameraChanged = false;
      if (Math.abs(targetYaw - currentYaw) > 0.0001) {
        currentYaw += (targetYaw - currentYaw) * dampAlpha;
        if (Math.abs(targetYaw - currentYaw) <= 0.0002) {
          currentYaw = targetYaw;
        }
        camera.rotation.y = currentYaw;
        cameraChanged = true;
      }

      if (Math.abs(targetPitch - currentPitch) > 0.0001) {
        currentPitch += (targetPitch - currentPitch) * dampAlpha;
        if (Math.abs(targetPitch - currentPitch) <= 0.0002) {
          currentPitch = targetPitch;
        }
        camera.rotation.x = currentPitch;
      }

      if (Math.abs(targetFov - currentFov) > 0.01) {
        currentFov += (targetFov - currentFov) * dampAlpha;
        if (Math.abs(targetFov - currentFov) <= 0.02) {
          currentFov = targetFov;
        }
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }

      if (cameraChanged) {
        updateYawDom(currentYaw);
      }

      frost.update(dtMs, now);
      cabin.update(dtSec, elapsedSec);
      vista.update(dtSec, elapsedSec);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (disposed || document.hidden || rafId !== null) return;
      lastFrameMs = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Render initial frame synchronously so the canvas is painted immediately
    renderer.render(scene, camera);
    setWebglReady(true);
    onSceneReadyRef.current?.();
    startLoop();

    return () => {
      disposed = true;
      engineRef.current = null;
      setWebglReady(false);

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      document.removeEventListener("visibilitychange", handleVisibilityChange);
      resizeObserver?.disconnect();

      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerUpOrCancel);
      canvas.removeEventListener("pointercancel", handlePointerUpOrCancel);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("wheel", handleWheel);
      canvas.removeEventListener("webglcontextlost", handleContextLost);

      frost.dispose();
      cabin.dispose();
      vista.dispose();
      scene.environment = null;
      envRenderTarget?.dispose();
      pmremGenerator?.dispose();
      textures.dispose();
      renderer.dispose();

      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  // Sync stop / frostIntensity changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (prevStopIdRef.current !== stop.id) {
      prevStopIdRef.current = stop.id;
      engine.vista.setStop(stop, frostIntensity);
      engine.frost.resetForStop(stop.id, frostIntensity, reducedMotion);
      engine.resetView(reducedMotion);
    }
  }, [stop, frostIntensity, reducedMotion]);

  // Sync reading lamp on/off state
  useEffect(() => {
    engineRef.current?.cabin.setLampOn(lampOn, reducedMotion);
  }, [lampOn, reducedMotion]);

  // Sync reducedMotion updates
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.frost.setReducedMotion(reducedMotion);
    engine.cabin.setReducedMotion(reducedMotion);
    engine.vista.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  // Sync frost clearSignal
  useEffect(() => {
    if (clearSignal > prevClearSignalRef.current) {
      engineRef.current?.frost.clear();
    }
    prevClearSignalRef.current = clearSignal;
  }, [clearSignal]);

  // Sync frost refogSignal
  useEffect(() => {
    if (refogSignal > prevRefogSignalRef.current) {
      engineRef.current?.frost.refog();
    }
    prevRefogSignalRef.current = refogSignal;
  }, [refogSignal]);

  // Sync resetViewSignal
  useEffect(() => {
    if (resetViewSignal > prevResetViewSignalRef.current) {
      engineRef.current?.resetView(reducedMotion);
    }
    prevResetViewSignalRef.current = resetViewSignal;
  }, [resetViewSignal, reducedMotion]);

  return (
    <div
      ref={containerRef}
      data-compartment-3d={stop.id}
      data-webgl-ready={webglReady ? "true" : "false"}
      data-lamp-on={String(lampOn)}
      data-wiped-fraction={wipedFractionDomRef.current}
      data-camera-yaw={cameraYawDomRef.current}
      data-interaction-mode={interactionMode}
      className="relative h-full w-full overflow-hidden bg-[#0B0F17] select-none"
    />
  );
}

export default CompartmentScene3D;
