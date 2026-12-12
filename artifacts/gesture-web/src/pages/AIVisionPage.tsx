import { useCallback, useEffect, useRef, useState } from "react";
import GestureCanvas from "@/components/GestureCanvas";
import type { GestureName } from "@/lib/gestureDetector";
import {
  RETROLENS_FILTERS,
  type PortalState,
  type RetroLensQuality,
  type RetroLensMode,
  type TrackedRetroHand,
} from "@/lib/retroLens";

type Status = "idle" | "loading" | "ready" | "error";
type HudTheme = "standard" | "retro";
type TrailPoint = { x: number; y: number; timestamp: number } | null;
type SparkParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  duration: number;
  size: number;
};

const TRAIL_LIFETIME_MS = 4000;

const VISION_FILTERS = RETROLENS_FILTERS.map((filter) => ({
  ...filter,
  css: "none",
  neonSoft: `${filter.neon}cc`,
}));

export default function AIVisionPage() {
  const [status, setStatus] = useState<Status>("idle");
  const [active, setActive] = useState(false);
  const [gesture, setGesture] = useState<GestureName>("IDLE");
  const [confidence, setConfidence] = useState(0);
  const [cursor, setCursor] = useState<[number, number]>([0.5, 0.5]);
  const [pinchDistance, setPinchDistance] = useState(1);
  const [errorMsg, setErrorMsg] = useState("");
  const [drawEnabled, setDrawEnabled] = useState(false);
  const [brushColor, setBrushColor] = useState("#f59e0b");
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [filterIndex, setFilterIndex] = useState(0);
  const [neonEnabled, setNeonEnabled] = useState(true);
  const [hudTheme, setHudTheme] = useState<HudTheme>("standard");
  const [retrolensEnabled, setRetrolensEnabled] = useState(true);
  const [retrolensReady, setRetrolensReady] = useState(false);
  const [portalActive, setPortalActive] = useState(false);
  const [portalHands, setPortalHands] = useState(0);
  const [portalMode, setPortalMode] = useState<RetroLensMode>("2d");
  const [paused, setPaused] = useState(false);
  const [fps, setFps] = useState(0);
  const [quality, setQuality] = useState<RetroLensQuality>("medium");
  const [showDebug, setShowDebug] = useState(true);
  const [notification, setNotification] = useState("");
  const [shapeShortcut, setShapeShortcut] = useState<"circle" | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const neonCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const filterIndexRef = useRef(0);
  const pinchChangeRef = useRef(false);
  const neonEnabledRef = useRef(true);
  const neonPointsRef = useRef<TrailPoint[]>([]);
  const neonParticlesRef = useRef<SparkParticle[]>([]);
  const neonColorRef = useRef<string>(VISION_FILTERS[0].neon);
  const neonSoftColorRef = useRef<string>(VISION_FILTERS[0].neonSoft);
  const shapeShortcutTimerRef = useRef<number | null>(null);
  const notificationTimerRef = useRef<number | null>(null);
  const lastSparkAtRef = useRef(0);
  const lastTelemetryAtRef = useRef(0);
  const telemetryGestureRef = useRef<GestureName>("IDLE");

  const selectFilter = useCallback((nextIndex: number) => {
    const safeIndex = (nextIndex + VISION_FILTERS.length) % VISION_FILTERS.length;
    filterIndexRef.current = safeIndex;
    neonColorRef.current = VISION_FILTERS[safeIndex].neon;
    neonSoftColorRef.current = VISION_FILTERS[safeIndex].neonSoft;
    setFilterIndex(safeIndex);
  }, []);

  const advanceFilter = useCallback(() => {
    selectFilter(filterIndexRef.current + 1);
  }, [selectFilter]);

  const previousFilter = useCallback(() => {
    selectFilter(filterIndexRef.current - 1);
  }, [selectFilter]);

  const announce = useCallback((message: string) => {
    setNotification(message);
    if (notificationTimerRef.current !== null) window.clearTimeout(notificationTimerRef.current);
    notificationTimerRef.current = window.setTimeout(() => setNotification(""), 1800);
  }, []);

  useEffect(() => {
    neonEnabledRef.current = neonEnabled;
    if (!neonEnabled) {
      neonPointsRef.current = [];
      neonParticlesRef.current = [];
      const canvas = neonCanvasRef.current;
      canvas?.getContext("2d")?.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    }
  }, [neonEnabled]);

  const clearNeonTrail = useCallback(() => {
    neonPointsRef.current = [];
    neonParticlesRef.current = [];
    const canvas = neonCanvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d")?.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  }, []);

  const clearDrawing = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d")?.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    delete (canvas as HTMLCanvasElement & { lastPoint?: [number, number] }).lastPoint;
  }, []);

  const renderNeonTrail = useCallback(() => {
    const canvas = neonCanvasRef.current;
    if (!canvas || !neonEnabledRef.current) return;
    const now = performance.now();
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    neonPointsRef.current = neonPointsRef.current.filter((point) =>
      !point || now - point.timestamp < TRAIL_LIFETIME_MS
    );
    neonParticlesRef.current = neonParticlesRef.current.filter((particle) =>
      now - particle.born < particle.duration
    );

    ctx.clearRect(0, 0, rect.width, rect.height);
    const segments: Array<Array<[number, number]>> = [];
    let current: Array<[number, number]> = [];
    for (const point of neonPointsRef.current) {
      if (!point) {
        if (current.length > 1) segments.push(current);
        current = [];
      } else {
        current.push([point.x, point.y]);
      }
    }
    if (current.length > 1) segments.push(current);

    const drawSegments = (lineWidth: number, strokeStyle: string) => {
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = strokeStyle;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      segments.forEach((segment) => {
        ctx.moveTo(segment[0][0], segment[0][1]);
        segment.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
      });
      ctx.stroke();
    };

    // A blurred wide stroke creates the soft outer aura from the
    // OpenCV reference, followed by a sharp electric-cyan core stroke.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = "blur(12px)";
    drawSegments(16, neonSoftColorRef.current);
    ctx.restore();
    ctx.shadowBlur = 10;
    ctx.shadowColor = neonColorRef.current;
    drawSegments(4, neonColorRef.current);
    ctx.shadowBlur = 0;

    // Small particles drift away from the fingertip and fade independently.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    neonParticlesRef.current.forEach((particle) => {
      const age = now - particle.born;
      const progress = age / particle.duration;
      const x = particle.x + particle.vx * age;
      const y = particle.y + particle.vy * age;
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.shadowBlur = 8;
      ctx.shadowColor = neonColorRef.current;
      ctx.fillStyle = neonColorRef.current;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.8, particle.size * (1 - progress * 0.45)), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }, []);

  useEffect(() => {
    if (!neonEnabled || (status !== "loading" && status !== "ready")) return;
    let frame = 0;
    const animate = () => {
      renderNeonTrail();
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [neonEnabled, renderNeonTrail, status]);

  const spawnSparkles = useCallback((x: number, y: number, now: number) => {
    if (now - lastSparkAtRef.current < 38) return;
    lastSparkAtRef.current = now;
    for (let index = 0; index < 3; index++) {
      neonParticlesRef.current.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 0.035,
        vy: -0.018 - Math.random() * 0.025,
        born: now,
        duration: 900 + Math.random() * 850,
        size: 1.2 + Math.random() * 2.2,
      });
    }
    if (neonParticlesRef.current.length > 90) {
      neonParticlesRef.current.splice(0, neonParticlesRef.current.length - 90);
    }
  }, []);

  const recognizeCircle = useCallback(() => {
    const segment: Array<{ x: number; y: number }> = [];
    for (let index = neonPointsRef.current.length - 1; index >= 0; index--) {
      const point = neonPointsRef.current[index];
      if (!point) break;
      if (performance.now() - point.timestamp > 1800) break;
      segment.unshift(point);
    }
    if (segment.length < 18) return false;

    const xs = segment.map((point) => point.x);
    const ys = segment.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const width = maxX - minX;
    const height = maxY - minY;
    if (width < 42 || height < 42 || width / height < 0.62 || width / height > 1.45) return false;

    const closure = Math.hypot(segment[0].x - segment.at(-1)!.x, segment[0].y - segment.at(-1)!.y);
    if (closure > Math.max(width, height) * 0.32) return false;

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const radius = (width + height) / 4;
    const radialError = segment.reduce((sum, point) => (
      sum + Math.abs(Math.hypot(point.x - centerX, point.y - centerY) - radius)
    ), 0) / segment.length;
    return radialError / radius < 0.42;
  }, []);

  const announceShapeShortcut = useCallback(() => {
    setShapeShortcut("circle");
    if (shapeShortcutTimerRef.current !== null) {
      window.clearTimeout(shapeShortcutTimerRef.current);
    }
    shapeShortcutTimerRef.current = window.setTimeout(() => setShapeShortcut(null), 5000);
  }, []);

  const handleGestureChange = useCallback((
    nextGesture: GestureName,
    nextCursor: [number, number],
    nextPinchDistance: number,
    nextConfidence: number,
  ) => {
    const now = performance.now();
    const shouldUpdateTelemetry =
      nextGesture !== telemetryGestureRef.current || now - lastTelemetryAtRef.current >= 100;
    if (shouldUpdateTelemetry) {
      telemetryGestureRef.current = nextGesture;
      lastTelemetryAtRef.current = now;
      setGesture(nextGesture);
      setCursor(nextCursor);
      setPinchDistance(nextPinchDistance);
      setConfidence(nextConfidence);
    }

    // Preserve the earlier one-finger shortcut by selecting Grayscale inside
    // the portal. The camera outside the portal remains normal.
    if ((nextGesture === "MOVE" || nextGesture === "CLICK") && !pinchChangeRef.current) {
      const grayscaleIndex = VISION_FILTERS.findIndex((filter) => filter.id === "grayscale");
      if (grayscaleIndex >= 0) selectFilter(grayscaleIndex);
    }

    const indexTracking = nextGesture === "MOVE" || nextGesture === "CLICK";
    const neonCanvas = neonCanvasRef.current;
    if (neonEnabledRef.current && neonCanvas) {
      if (indexTracking) {
        const now = performance.now();
        const rect = neonCanvas.getBoundingClientRect();
        const x = nextCursor[0] * rect.width;
        const y = nextCursor[1] * rect.height;
        neonPointsRef.current.push({ x, y, timestamp: now });
        spawnSparkles(x, y, now);
        // Keep the trail responsive during long sessions.
        if (neonPointsRef.current.length > 260) neonPointsRef.current.shift();
        renderNeonTrail();
      } else {
        if (recognizeCircle()) announceShapeShortcut();
        const lastPoint = neonPointsRef.current.at(-1);
        if (lastPoint && neonPointsRef.current.at(-1) !== null) {
        // Break the polyline when the hand is lost or changes pose.
          neonPointsRef.current.push(null);
          renderNeonTrail();
        }
      }
    }

    if (!drawEnabled || (nextGesture !== "MOVE" && nextGesture !== "CLICK")) return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = nextCursor[0] * rect.width;
    const y = nextCursor[1] * rect.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = brushColor;
    ctx.beginPath();
    ctx.arc(x, y, nextGesture === "CLICK" ? 6 : 3, 0, Math.PI * 2);
    ctx.fill();
    const previous = (canvas as HTMLCanvasElement & { lastPoint?: [number, number] }).lastPoint;
    if (previous && nextGesture === "MOVE") {
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(previous[0], previous[1]);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    (canvas as HTMLCanvasElement & { lastPoint?: [number, number] }).lastPoint = [x, y];
  }, [
    announceShapeShortcut,
    brushColor,
    drawEnabled,
    recognizeCircle,
    renderNeonTrail,
    selectFilter,
    spawnSparkles,
  ]);

  const handlePinchChange = useCallback((pinched: boolean) => {
    pinchChangeRef.current = pinched;
    if (pinched) {
      clearNeonTrail();
      clearDrawing();
    }
  }, [clearDrawing, clearNeonTrail]);

  const handlePinkyPinchChange = useCallback((pinched: boolean) => {
    if (!pinched) return;
    const nextIndex = (filterIndexRef.current + 1) % VISION_FILTERS.length;
    advanceFilter();
    clearNeonTrail();
    clearDrawing();
    announce(`FILTER CHANGED\n${VISION_FILTERS[nextIndex].label.toUpperCase()}`);
  }, [advanceFilter, announce, clearDrawing, clearNeonTrail]);

  const handleHandsChange = useCallback((
    hands: TrackedRetroHand[],
  ) => {
    const hasLeft = hands.some((hand) => hand.handedness === "Left");
    const hasRight = hands.some((hand) => hand.handedness === "Right");
    setRetrolensReady(hasLeft && hasRight);
  }, []);

  const handlePortalStateChange = useCallback((state: PortalState) => {
    setPortalActive(state.active);
    setPortalHands(state.hands);
    setRetrolensReady(state.hands >= 2 && state.separated);
  }, []);

  const handleBothFists = useCallback(() => {
    setPortalMode((current) => {
      const next = current === "2d" ? "3d" : "2d";
      announce(`MODE: ${next.toUpperCase()}`);
      return next;
    });
  }, [announce]);

  const handleFpsChange = useCallback((nextFps: number) => {
    setFps(nextFps);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable) return;
      if (event.key.toLowerCase() === "n") {
        advanceFilter();
        announce(`FILTER CHANGED\n${VISION_FILTERS[(filterIndexRef.current + 1) % VISION_FILTERS.length].label.toUpperCase()}`);
      } else if (event.key.toLowerCase() === "p") {
        previousFilter();
        const nextIndex = (filterIndexRef.current - 1 + VISION_FILTERS.length) % VISION_FILTERS.length;
        announce(`FILTER CHANGED\n${VISION_FILTERS[nextIndex].label.toUpperCase()}`);
      } else if (event.key.toLowerCase() === "c") {
        handleBothFists();
      } else if (event.key.toLowerCase() === "s") {
        captureFrame();
      } else if (event.code === "Space") {
        event.preventDefault();
        setPaused((current) => {
          const next = !current;
          announce(next ? "CAMERA PAUSED" : "CAMERA RESUMED");
          return next;
        });
      } else if (event.key.toLowerCase() === "q") {
        resetCamera();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [advanceFilter, announce, handleBothFists, previousFilter]);

  useEffect(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const previous = canvas.width > 0 && canvas.height > 0
        ? canvas.toDataURL()
        : null;
      canvas.width = Math.max(1, Math.round(rect.width * window.devicePixelRatio));
      canvas.height = Math.max(1, Math.round(rect.height * window.devicePixelRatio));
      canvas.getContext("2d")?.scale(window.devicePixelRatio, window.devicePixelRatio);
      if (previous) {
        const image = new Image();
        image.onload = () => canvas.getContext("2d")?.drawImage(image, 0, 0, rect.width, rect.height);
        image.src = previous;
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [status]);

  useEffect(() => {
    const canvas = neonCanvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      canvas.getContext("2d")?.scale(ratio, ratio);
      neonPointsRef.current = [];
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [status]);

  const handleReady = useCallback(() => setStatus("ready"), []);
  const handleError = useCallback((message: string) => {
    setErrorMsg(message);
    setStatus("error");
    setActive(false);
  }, []);

  const startCamera = () => {
    setErrorMsg("");
    setStatus("loading");
    setActive(true);
    setPaused(false);
    setRetrolensEnabled(true);
  };

  const resetCamera = () => {
    setStatus("idle");
    setActive(false);
    setGesture("IDLE");
    setConfidence(0);
    setCursor([0.5, 0.5]);
    setPinchDistance(1);
    setDrawEnabled(false);
    setSnapshot(null);
    setNeonEnabled(true);
    setRetrolensEnabled(false);
    setRetrolensReady(false);
    setPortalActive(false);
    setPortalHands(0);
    setPaused(false);
    setPortalMode("2d");
    setFps(0);
    setNotification("");
    clearNeonTrail();
    pinchChangeRef.current = false;
    selectFilter(0);
  };

  const captureFrame = () => {
    const canvas = trackingCanvasRef.current;
    if (!canvas) return;
    const output = document.createElement("canvas");
    output.width = canvas.width;
    output.height = canvas.height;
    const ctx = output.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(canvas, 0, 0, output.width, output.height);
    [neonCanvasRef.current, drawCanvasRef.current].forEach((overlay) => {
      if (overlay) ctx.drawImage(overlay, 0, 0, output.width, output.height);
    });
    setSnapshot(output.toDataURL("image/png"));
    announce("SCREENSHOT CAPTURED");
  };

  const downloadImage = (dataUrl: string, filename: string) => {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    link.click();
  };

  return (
    <div className="h-full flex flex-col overflow-hidden mesh-bg">
      <header className="flex-shrink-0 flex items-center gap-3 px-5 py-2.5"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.25)" }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="5.5" stroke="#f59e0b" strokeWidth="1.3" />
            <circle cx="8" cy="8" r="1.5" fill="#f59e0b" />
            <path d="M8 1v2M8 13v2M1 8h2M13 8h2" stroke="#f59e0b" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <p className="text-[13px] font-semibold tracking-tight leading-none">AI Vision</p>
          <p className="text-[10px] mt-0.5 font-mono" style={{ color: "rgba(255,255,255,0.28)" }}>
            Real-time hand tracking · AR HUD
          </p>
        </div>
        <div className="ml-auto">
          <StatusPill status={paused ? "paused" : status} />
        </div>
      </header>

      <div className="flex-1 min-h-0 flex">
        {status === "idle" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ background: "rgba(245,158,11,0.08)", border: "1.5px solid rgba(245,158,11,0.24)" }}>
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <path d="M4 10V6a2 2 0 012-2h4M18 4h4a2 2 0 012 2v4M24 18v4a2 2 0 01-2 2h-4M10 24H6a2 2 0 01-2-2v-4"
                  stroke="#f59e0b" strokeWidth="1.7" strokeLinecap="round" />
                <circle cx="14" cy="13" r="3.5" stroke="#f59e0b" strokeWidth="1.5" />
                <path d="M8.5 21c1.2-2.1 3.1-3.2 5.5-3.2s4.3 1.1 5.5 3.2"
                  stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <div className="text-center space-y-2 max-w-sm">
              <h2 className="text-xl font-semibold" style={{ color: "rgba(255,255,255,0.9)" }}>
                Real-time AI Vision
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.35)" }}>
                Track hand landmarks, gestures, confidence, and camera-space position in a dedicated vision monitor.
              </p>
            </div>
            <button onClick={startCamera}
              className="px-10 py-3 rounded-xl text-sm font-semibold transition-opacity hover:opacity-85"
              style={{ background: "linear-gradient(135deg,#f59e0b,#d97706)" }}>
              Start Vision Tracking
            </button>
            <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.18)" }}>
              Camera access required · Processing stays in this browser
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)" }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="6.5" stroke="#ef4444" strokeWidth="1.3" />
                <path d="M8 5v4M8 11h.01" stroke="#ef4444" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
            </div>
            <p className="text-red-400 font-medium text-sm">Vision camera error</p>
            <p className="text-xs max-w-xs" style={{ color: "rgba(255,255,255,0.38)" }}>{errorMsg}</p>
            <button onClick={resetCamera}
              className="px-6 py-2 rounded-lg text-sm transition-opacity hover:opacity-75"
              style={{ border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.65)" }}>
              Try again
            </button>
          </div>
        )}

        {(status === "loading" || status === "ready") && (
          <div className="camera-workspace flex-1 grid min-h-0 p-3 gap-3" style={{ gridTemplateColumns: "1fr 260px" }}>
            <div className="flex flex-col gap-2 min-h-0">
              <Label>Vision Camera</Label>
              <div className="relative flex-1 panel overflow-hidden">
                <GestureCanvas
                  onGestureChange={handleGestureChange}
                  onReady={handleReady}
                  onError={handleError}
                  active={active}
                  maxHands={2}
                  retrolensEnabled={retrolensEnabled}
                  portalFilter={VISION_FILTERS[filterIndex].id}
                  portalMode={portalMode}
                  quality={quality}
                  paused={paused}
                  onHandsChange={handleHandsChange}
                  onPortalStateChange={handlePortalStateChange}
                  onPinkyPinchChange={handlePinkyPinchChange}
                  onBothFists={handleBothFists}
                  onFpsChange={handleFpsChange}
                  hudTheme={hudTheme}
                  cameraFilter="none"
                  onPinchChange={handlePinchChange}
                  onCanvasReady={(canvas) => { trackingCanvasRef.current = canvas; }}
                />
                <canvas
                  ref={(canvas) => { neonCanvasRef.current = canvas; }}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{ opacity: neonEnabled ? 1 : 0 }}
                />
                <canvas
                  ref={(canvas) => { drawCanvasRef.current = canvas; }}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{ opacity: drawEnabled ? 1 : 0 }}
                />
                {status === "loading" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10"
                    style={{ background: "rgba(6,11,20,0.82)", backdropFilter: "blur(4px)" }}>
                    <div className="w-6 h-6 rounded-full border-2 animate-spin"
                      style={{ borderColor: "rgba(245,158,11,0.25)", borderTopColor: "#f59e0b" }} />
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>Starting vision model…</p>
                  </div>
                )}
                {status === "ready" && (
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-mono z-10"
                    style={{ background: "rgba(6,11,20,0.78)", border: `1px solid ${portalActive ? "rgba(34,211,165,0.45)" : "rgba(245,158,11,0.3)"}` }}>
                    <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#f59e0b" }} />
                    <span style={{ color: portalActive ? "#22d3a5" : "#f59e0b" }}>
                      {paused ? "CAMERA PAUSED" : portalActive ? "PORTAL ACTIVE" : "CAMERA ACTIVE"}
                    </span>
                  </div>
                )}
                {notification && (
                  <div className="absolute left-1/2 top-4 -translate-x-1/2 z-20 px-3 py-2 rounded-lg text-center text-[10px] font-mono whitespace-pre-line"
                    style={{ background: "rgba(6,11,20,0.88)", border: "1px solid rgba(34,211,165,0.4)", color: "#a7f3d0", boxShadow: "0 0 24px rgba(34,211,165,0.18)" }}>
                    {notification}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 min-h-0">
              <Label>Tracking Data</Label>
              <div className="flex-1 panel overflow-y-auto p-4 space-y-4"
                style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.08) transparent" }}>
                <Metric label="Detected gesture" value={gesture} accent="#f59e0b" />
                <Metric label="Tracking confidence" value={`${Math.round(confidence * 100)}%`} accent={confidence > 0.7 ? "#22d3a5" : "#fbbf24"} />
                <Metric label="Pinch distance" value={`${Math.round(pinchDistance * 100)}%`} accent="#3b82f6" />
                 <Metric label="Portal status" value={portalActive ? "ACTIVE" : retrolensEnabled ? "WAITING" : "OFF"} accent={portalActive ? "#22d3a5" : "#fbbf24"} />
                 <Metric label="Tracked hands" value={`${portalHands}/2`} accent={portalHands >= 2 ? "#22d3a5" : "#94a3b8"} />
                <Metric label="Cursor X" value={`${Math.round(cursor[0] * 100)}%`} />
                <Metric label="Cursor Y" value={`${Math.round(cursor[1] * 100)}%`} />

                 <div className="grid grid-cols-2 gap-1.5">
                   <button onClick={() => setPaused((current) => !current)}
                     className="py-2 rounded-lg text-[10px] font-medium transition-opacity hover:opacity-80"
                     style={{ background: paused ? "rgba(34,211,165,0.12)" : "rgba(255,255,255,0.03)", border: `1px solid ${paused ? "rgba(34,211,165,0.38)" : "rgba(255,255,255,0.08)"}`, color: paused ? "#6ee7b7" : "rgba(255,255,255,0.6)" }}>
                     {paused ? "Resume Camera" : "Pause Camera"}
                   </button>
                   <button onClick={captureFrame}
                     className="py-2 rounded-lg text-[10px] font-medium transition-opacity hover:opacity-80"
                     style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.28)", color: "#93c5fd" }}>
                     Screenshot
                   </button>
                 </div>

                <div className="space-y-2 pt-1">
                   <SectionTitle>RETROLENS Portal</SectionTitle>
                   <button onClick={() => setRetrolensEnabled((enabled) => !enabled)}
                     className="w-full py-2 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-80"
                     style={{
                       background: retrolensEnabled ? "rgba(34,211,165,0.12)" : "rgba(255,255,255,0.03)",
                       border: `1px solid ${retrolensEnabled ? "rgba(34,211,165,0.38)" : "rgba(255,255,255,0.08)"}`,
                       color: retrolensEnabled ? "#22d3a5" : "rgba(255,255,255,0.55)",
                     }}>
                     {retrolensEnabled ? "Portal enabled · spread both hands" : "Enable portal"}
                   </button>
                   <div className="grid grid-cols-2 gap-1.5">
                     {(["2d", "3d"] as const).map((mode) => (
                       <button key={mode} onClick={() => setPortalMode(mode)} aria-pressed={portalMode === mode}
                         className="py-2 rounded-lg text-[10px] font-semibold uppercase transition-opacity hover:opacity-80"
                         style={{ background: portalMode === mode ? "rgba(167,139,250,0.15)" : "rgba(255,255,255,0.03)", border: `1px solid ${portalMode === mode ? "rgba(167,139,250,0.45)" : "rgba(255,255,255,0.08)"}`, color: portalMode === mode ? "#c4b5fd" : "rgba(255,255,255,0.5)" }}>
                         {mode} mode
                       </button>
                     ))}
                   </div>
                   <p className="text-[9px] leading-relaxed" style={{ color: "rgba(255,255,255,0.32)" }}>
                     {portalActive ? "Portal follows both palms and scales with hand distance." : "Spread both hands apart to activate the filtered portal."}
                   </p>
                 </div>

                 <div className="space-y-2 pt-1">
                   <SectionTitle>Creative Tools</SectionTitle>
                  <button onClick={() => setDrawEnabled((enabled) => !enabled)}
                    className="w-full py-2 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-80"
                    style={{
                      background: drawEnabled ? "rgba(245,158,11,0.14)" : "rgba(255,255,255,0.03)",
                      border: `1px solid ${drawEnabled ? "rgba(245,158,11,0.4)" : "rgba(255,255,255,0.08)"}`,
                      color: drawEnabled ? "#f59e0b" : "rgba(255,255,255,0.55)",
                    }}>
                    {drawEnabled ? "Drawing enabled · MOVE to draw" : "Enable hand drawing"}
                  </button>
                  <div className="flex items-center gap-2">
                    <label className="text-[9px] font-mono flex-1" style={{ color: "rgba(255,255,255,0.28)" }}>Brush colour</label>
                    <input aria-label="Brush colour" type="color" value={brushColor}
                      onChange={(event) => setBrushColor(event.target.value)}
                      className="w-8 h-6 rounded cursor-pointer bg-transparent border-0" />
                    <button onClick={clearDrawing}
                      className="px-2.5 py-1.5 rounded-md text-[9px] font-mono transition-opacity hover:opacity-75"
                      style={{ border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)" }}>
                      Clear
                    </button>
                  </div>
                  <button onClick={() => setNeonEnabled((enabled) => !enabled)}
                    className="w-full py-2 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-80"
                    style={{
                      background: neonEnabled ? "rgba(0,255,255,0.1)" : "rgba(255,255,255,0.03)",
                      border: `1px solid ${neonEnabled ? "rgba(0,255,255,0.35)" : "rgba(255,255,255,0.08)"}`,
                      color: neonEnabled ? "#00ffff" : "rgba(255,255,255,0.55)",
                    }}>
                    {neonEnabled ? "Neon air trail enabled" : "Enable neon air trail"}
                  </button>
                   <div className="rounded-lg p-2.5 space-y-1.5"
                     style={{ background: retrolensReady ? "rgba(34,211,165,0.08)" : "rgba(245,158,11,0.07)", border: `1px solid ${retrolensReady ? "rgba(34,211,165,0.28)" : "rgba(245,158,11,0.25)"}` }}>
                     <p className="text-[10px] font-semibold" style={{ color: retrolensReady ? "#6ee7b7" : "#fbbf24" }}>
                       {retrolensReady ? "Two-hand portal ready" : "Waiting for both hands"}
                     </p>
                     <p className="text-[9px] leading-relaxed" style={{ color: "rgba(255,255,255,0.38)" }}>
                       🤏 Thumb + pinky changes filter · ✊✊ fists toggle mode
                     </p>
                   </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <SectionTitle>Camera Filters</SectionTitle>
                    <span className="flex items-center gap-1.5 text-[9px] font-mono" style={{ color: VISION_FILTERS[filterIndex].colour }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: VISION_FILTERS[filterIndex].neon, boxShadow: `0 0 7px ${VISION_FILTERS[filterIndex].neon}` }} />
                      {VISION_FILTERS[filterIndex].label.toUpperCase()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {VISION_FILTERS.map((filter, index) => {
                      const selected = index === filterIndex;
                      return (
                        <button
                          key={filter.id}
                          onClick={() => selectFilter(index)}
                          className="rounded-md px-2 py-2 text-left transition-opacity hover:opacity-80"
                          aria-pressed={selected}
                          style={{
                            background: selected ? `${filter.colour}18` : "rgba(255,255,255,0.025)",
                            border: `1px solid ${selected ? `${filter.colour}66` : "rgba(255,255,255,0.07)"}`,
                          }}
                        >
                          <span className="block text-[10px] font-medium" style={{ color: selected ? filter.colour : "rgba(255,255,255,0.58)" }}>
                            {filter.label}
                          </span>
                          <span className="block mt-0.5 text-[8px]" style={{ color: "rgba(255,255,255,0.28)" }}>
                            {filter.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[9px] leading-relaxed" style={{ color: "rgba(255,255,255,0.3)" }}>
                     Filters affect only the portal · ☝️ one finger selects Grayscale · 🤏 thumb + pinky cycles
                  </p>
                </div>

                <div className="space-y-2 pt-1">
                  <SectionTitle>Viewfinder HUD</SectionTitle>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([
                      ["standard", "Standard HUD"],
                      ["retro", "Y2K Retro Cam"],
                    ] as const).map(([id, label]) => {
                      const selected = hudTheme === id;
                      return (
                        <button
                          key={id}
                          onClick={() => setHudTheme(id)}
                          className="rounded-md px-2 py-2 text-left transition-opacity hover:opacity-80"
                          aria-pressed={selected}
                          style={{
                            background: selected ? "rgba(245,158,11,0.12)" : "rgba(255,255,255,0.025)",
                            border: `1px solid ${selected ? "rgba(245,158,11,0.42)" : "rgba(255,255,255,0.07)"}`,
                            color: selected ? "#fbbf24" : "rgba(255,255,255,0.58)",
                          }}
                        >
                          <span className="block text-[10px] font-medium">{label}</span>
                          <span className="block mt-0.5 text-[8px]" style={{ color: "rgba(255,255,255,0.28)" }}>
                            {id === "retro" ? "REC · battery · scanline" : "Clean tracking readout"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                 <div className="space-y-2 pt-1">
                   <div className="flex items-center justify-between">
                     <SectionTitle>Performance</SectionTitle>
                     <button onClick={() => setShowDebug((visible) => !visible)}
                       className="text-[9px] font-mono transition-opacity hover:opacity-75"
                       style={{ color: "rgba(255,255,255,0.4)" }}>
                       {showDebug ? "Hide debug" : "Show debug"}
                     </button>
                   </div>
                   <div className="grid grid-cols-2 gap-1.5">
                     <Metric label="FPS" value={`${fps || "—"}`} accent={fps >= 24 ? "#22d3a5" : "#fbbf24"} />
                     <div className="space-y-1.5">
                       <label className="text-[9px] uppercase tracking-wider font-mono" style={{ color: "rgba(255,255,255,0.23)" }}>Quality</label>
                       <select value={quality} onChange={(event) => setQuality(event.target.value as RetroLensQuality)}
                         className="w-full rounded-md px-2 py-1.5 text-[10px] outline-none"
                         style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.72)" }}>
                         <option value="low">Low</option>
                         <option value="medium">Medium</option>
                         <option value="high">High</option>
                       </select>
                     </div>
                   </div>
                   {showDebug && (
                     <div className="rounded-md p-2 text-[9px] font-mono space-y-1"
                       style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}>
                       <p>CAMERA: {status === "ready" ? "ACTIVE" : status.toUpperCase()}</p>
                       <p>MODE: {portalMode.toUpperCase()} · HANDS: {portalHands}/2</p>
                       <p>PORTAL: {portalActive ? "TRACKING" : "STANDBY"} · FILTER: {VISION_FILTERS[filterIndex].id}</p>
                     </div>
                   )}
                 </div>

                {shapeShortcut === "circle" && (
                  <div className="rounded-lg p-3 space-y-2"
                    style={{ background: "rgba(0,229,255,0.08)", border: "1px solid rgba(0,229,255,0.32)" }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold" style={{ color: "#67e8f9" }}>◯ Circle detected</p>
                        <p className="text-[9px] mt-0.5" style={{ color: "rgba(255,255,255,0.38)" }}>Snapshot shortcut ready</p>
                      </div>
                      <span className="text-[9px] font-mono" style={{ color: "#00ffff" }}>AI SHAPE</span>
                    </div>
                    <button onClick={captureFrame}
                      className="w-full py-2 rounded-md text-[10px] font-medium transition-opacity hover:opacity-80"
                      style={{ background: "rgba(0,229,255,0.14)", border: "1px solid rgba(0,229,255,0.38)", color: "#a5f3fc" }}>
                      Capture circle snapshot
                    </button>
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <SectionTitle>Camera Capture</SectionTitle>
                  <button onClick={captureFrame}
                    className="w-full py-2 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-80"
                    style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.25)", color: "#60a5fa" }}>
                    Capture Picture
                  </button>
                  {snapshot && (
                    <div className="space-y-2">
                      <img src={snapshot} alt="Captured vision frame" className="w-full rounded-md border border-white/10" />
                       <button onClick={() => downloadImage(snapshot, "retrolens-screenshot.png")}
                        className="w-full py-2 rounded-lg text-[10px] font-mono transition-opacity hover:opacity-75"
                        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.58)" }}>
                        Download Picture
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-2 space-y-2">
                  <SectionTitle>Pipeline</SectionTitle>
                   {["Hand Landmarker", "21 landmarks", "Portal renderer", "Gesture classifier", "AR overlay"].map((item) => (
                    <div key={item} className="flex items-center justify-between px-2.5 py-2 rounded-md"
                      style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.06)" }}>
                      <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.46)" }}>{item}</span>
                      <span className="text-[8px] font-mono" style={{ color: "#22d3a5" }}>READY</span>
                    </div>
                  ))}
                </div>

                 <div className="rounded-lg p-3 space-y-2"
                   style={{ background: "rgba(34,211,165,0.05)", border: "1px solid rgba(34,211,165,0.14)" }}>
                   <p className="text-[10px] font-semibold" style={{ color: "#6ee7b7" }}>Gesture shortcuts</p>
                   <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[9px]" style={{ color: "rgba(255,255,255,0.42)" }}>
                     <span>🖐️ Spread hands</span><span>Portal</span>
                     <span>🤏 Thumb + pinky</span><span>Next filter</span>
                     <span>✊✊ Both fists</span><span>2D / 3D</span>
                     <span>N / P</span><span>Next / previous</span>
                     <span>S</span><span>Screenshot</span>
                     <span>Space</span><span>Pause / resume</span>
                     <span>Q</span><span>Stop camera</span>
                   </div>
                 </div>

                 <p className="text-[9px] leading-relaxed" style={{ color: "rgba(255,255,255,0.24)" }}>
                   Your camera feed is processed locally in your browser. No camera footage is uploaded or stored.
                 </p>

                <button onClick={resetCamera}
                  className="w-full py-2 rounded-lg text-[11px] transition-opacity hover:opacity-75"
                  style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}>
                  Stop Tracking
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[9px] uppercase tracking-widest font-mono px-1 flex-shrink-0"
      style={{ color: "rgba(255,255,255,0.18)" }}>{children}</p>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[9px] uppercase tracking-widest font-mono"
      style={{ color: "rgba(255,255,255,0.2)" }}>{children}</p>
  );
}

function Metric({ label, value, accent = "rgba(255,255,255,0.7)" }: { label: string; value: string; accent?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[9px] uppercase tracking-wider font-mono" style={{ color: "rgba(255,255,255,0.23)" }}>{label}</span>
        <span className="text-[11px] font-mono font-semibold" style={{ color: accent }}>{value}</span>
      </div>
      <div className="h-px" style={{ background: "rgba(255,255,255,0.07)" }} />
    </div>
  );
}

function StatusPill({ status }: { status: Status | "paused" }) {
  const cfg = {
    idle:    { label: "Standby",  bg: "rgba(255,255,255,0.03)", border: "rgba(255,255,255,0.08)", text: "rgba(255,255,255,0.28)" },
    loading: { label: "Starting", bg: "rgba(245,158,11,0.06)", border: "rgba(245,158,11,0.22)", text: "#f59e0b" },
    ready:   { label: "Tracking", bg: "rgba(34,211,165,0.06)", border: "rgba(34,211,165,0.22)", text: "#22d3a5" },
    error:   { label: "Error",    bg: "rgba(239,68,68,0.06)", border: "rgba(239,68,68,0.22)", text: "#ef4444" },
    paused:  { label: "Paused",   bg: "rgba(167,139,250,0.08)", border: "rgba(167,139,250,0.25)", text: "#c4b5fd" },
  }[status];
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-mono"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.text }}>
      {status === "ready" && <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#22d3a5" }} />}
      {cfg.label}
    </div>
  );
}