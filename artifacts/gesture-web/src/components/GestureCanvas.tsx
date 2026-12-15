/**
 * GestureCanvas
 * Renders the webcam feed + MediaPipe hand skeleton onto a canvas.
 *
 * Performance design:
 *  - Canvas drawing runs at full RAF speed (~60 fps)
 *  - MediaPipe detection is throttled to MAX_DETECT_FPS
 *  - React state updates (onGestureChange) fire only when gesture or
 *    cursor position changes meaningfully — not every frame
 */

import { useEffect, useRef, useCallback } from "react";
import {
  FilesetResolver,
  HandLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import {
  classifyGesture,
  CursorSmoother,
  SwipeDetector,
  type GestureName,
  type Point,
  distance2D,
} from "@/lib/gestureDetector";
import {
  drawRetroLensPortal,
  getPortalGeometry,
  isFist,
  isThumbPinkyPinched,
  RETROLENS_QUALITY,
  type PortalGeometry,
  type PortalState,
  type RetroLensFilterId,
  type RetroLensMode,
  type RetroLensQuality,
  type TrackedRetroHand,
} from "@/lib/retroLens";

const CURSOR_MOVE_THRESHOLD = 0.004; // min normalised delta to fire onGestureChange
const CAMERA_LOADING_MS = 10_000;

const FINGER_COLOURS = [
  "#f43f5e", // thumb
  "#22d3ee", // index
  "#a78bfa", // middle
  "#34d399", // ring
  "#fb923c", // pinky
];

const FINGER_GROUPS = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [0, 9, 10, 11, 12],
  [0, 13, 14, 15, 16],
  [0, 17, 18, 19, 20],
];

const JOINT_LABELS: Record<number, string> = {
  0: "WRIST",
  4: "THUMB",
  8: "INDEX",
  12: "MIDDLE",
  16: "RING",
  20: "PINKY",
};

function drawHudText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  colour = "rgba(255,255,255,0.72)",
  size = 10,
) {
  ctx.font = `600 ${size}px "JetBrains Mono", monospace`;
  ctx.fillStyle = colour;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(text, x, y);
}

function drawHandSkeleton(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  width: number,
  height: number,
  opacity = 1,
) {
  ctx.save();
  ctx.globalAlpha = opacity;
  FINGER_GROUPS.forEach((group, gi) => {
    ctx.strokeStyle = FINGER_COLOURS[gi];
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 1; i < group.length; i++) {
      const a = pts[group[i - 1]];
      const b = pts[group[i]];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }
  });

  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 2;
  [[5, 9], [9, 13], [13, 17]].forEach(([a, b]) => {
    if (!pts[a] || !pts[b]) return;
    ctx.beginPath();
    ctx.moveTo(pts[a].x * width, pts[a].y * height);
    ctx.lineTo(pts[b].x * width, pts[b].y * height);
    ctx.stroke();
  });

  pts.forEach((p, i) => {
    const gi = i <= 4 ? 0 : i <= 8 ? 1 : i <= 12 ? 2 : i <= 16 ? 3 : 4;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, i === 0 ? 7 : 4, 0, Math.PI * 2);
    ctx.fillStyle = FINGER_COLOURS[gi];
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  ctx.restore();
}

interface Props {
  onGestureChange: (gesture: GestureName, cursorNorm: [number, number], pinchDist: number, confidence: number) => void;
  onReady: () => void;
  onError: (msg: string) => void;
  active: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
  /** Fires only when the thumb/index pinch crosses the touch threshold. */
  onPinchChange?: (pinched: boolean) => void;
  /** CSS filter applied to the camera frame before the tracking HUD is drawn. */
  cameraFilter?: string;
  /** Optional visual treatment for the AI Vision viewfinder HUD. */
  hudTheme?: "standard" | "retro";
  /** Enables two-hand landmark detection for the optional RETROLENS effect. */
  maxHands?: 1 | 2;
  /** Receives a lightweight update when the number or handedness of hands changes. */
  onHandsChange?: (hands: TrackedRetroHand[]) => void;
  /** Receives portal activation and two-hand gesture state for the AI Vision UI. */
  onPortalStateChange?: (state: PortalState) => void;
  /** Fires once when a thumb+pinky pinch crosses the touch threshold. */
  onPinkyPinchChange?: (pinched: boolean) => void;
  /** Fires once when both tracked hands become fists. */
  onBothFists?: () => void;
  /** Draws the filter portal between separated hands. */
  retrolensEnabled?: boolean;
  portalFilter?: RetroLensFilterId;
  portalMode?: RetroLensMode;
  quality?: RetroLensQuality;
  paused?: boolean;
  onFpsChange?: (fps: number) => void;
}

export default function GestureCanvas({
  onGestureChange,
  onReady,
  onError,
  active,
  onCanvasReady,
  onPinchChange,
  cameraFilter = "none",
  hudTheme = "standard",
  maxHands = 1,
  onHandsChange,
  onPortalStateChange,
  onPinkyPinchChange,
  onBothFists,
  retrolensEnabled = false,
  portalFilter = "normal",
  portalMode = "2d",
  quality = "high",
  paused = false,
  onFpsChange,
}: Props) {
  const videoRef      = useRef<HTMLVideoElement>(null);
  const canvasRef     = useRef<HTMLCanvasElement>(null);
  const rafRef        = useRef<number>(0);
  const readyTimerRef = useRef<number | undefined>(undefined);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const smootherRef   = useRef(new CursorSmoother());
  const swipeRef      = useRef(new SwipeDetector());
  const streamRef     = useRef<MediaStream | null>(null);

  // Throttle / change-detection state (refs — no re-render needed)
  const lastDetectRef   = useRef(0);
  const lastGestureRef  = useRef<GestureName>("IDLE");
  const lastCursorRef   = useRef<[number, number]>([0.5, 0.5]);
  const lastPinchRef    = useRef(1);
  const pinchActiveRef  = useRef(false);
  const cameraFilterRef = useRef(cameraFilter);
  const hudThemeRef     = useRef(hudTheme);
  const pausedRef       = useRef(paused);
  const qualityRef      = useRef(quality);
  const portalFilterRef = useRef(portalFilter);
  const portalModeRef   = useRef(portalMode);

  // Latest detection results shared between detect & draw passes
  const latestPtsRef        = useRef<Point[] | null>(null);
  const latestPinchRef      = useRef(1);
  const latestConfidenceRef = useRef(0);
  const latestHandsRef      = useRef<Array<{ handedness: "Left" | "Right"; landmarks: Point[]; confidence: number }>>([]);
  const lastHandsSignatureRef = useRef("");
  const retrolensSourceRef = useRef<HTMLCanvasElement | null>(null);
  const filteredPortalRef = useRef<HTMLCanvasElement | null>(null);
  const pixelPortalRef = useRef<HTMLCanvasElement | null>(null);
  const portalFilterPreparedAtRef = useRef(0);
  const portalFilterPreparedKeyRef = useRef("");
  const retrolensEnabledRef = useRef(retrolensEnabled);
  const portalTargetRef = useRef<PortalGeometry | null>(null);
  const portalGeometryRef = useRef<PortalGeometry | null>(null);
  const portalOpacityRef = useRef(0);
  const portalStateSignatureRef = useRef("");
  const pinkyPinchRef = useRef(false);
  const bothFistsRef = useRef(false);
  const fpsFramesRef = useRef(0);
  const fpsStartedAtRef = useRef(0);

  useEffect(() => {
    cameraFilterRef.current = cameraFilter;
  }, [cameraFilter]);

  useEffect(() => {
    hudThemeRef.current = hudTheme;
  }, [hudTheme]);

  useEffect(() => {
    retrolensEnabledRef.current = retrolensEnabled;
  }, [retrolensEnabled]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    qualityRef.current = quality;
  }, [quality]);

  useEffect(() => {
    portalFilterRef.current = portalFilter;
  }, [portalFilter]);

  useEffect(() => {
    portalModeRef.current = portalMode;
  }, [portalMode]);

  // ── Draw one frame ─────────────────────────────────────────────────
  const draw = useCallback(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    const lm     = landmarkerRef.current;

    if (!video || !canvas || !lm) {
      rafRef.current = requestAnimationFrame(draw);
      return;
    }

    if (video.readyState < 3 || video.videoWidth === 0 || video.videoHeight === 0) {
      rafRef.current = requestAnimationFrame(draw);
      return;
    }

    if (pausedRef.current) {
      rafRef.current = requestAnimationFrame(draw);
      return;
    }

    const now = performance.now();
    fpsFramesRef.current += 1;
    if (!fpsStartedAtRef.current) fpsStartedAtRef.current = now;
    if (now - fpsStartedAtRef.current >= 500) {
      const elapsed = now - fpsStartedAtRef.current;
      onFpsChange?.(Math.round((fpsFramesRef.current * 1000) / elapsed));
      fpsFramesRef.current = 0;
      fpsStartedAtRef.current = now;
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: false })!;
    const vw  = video.videoWidth;
    const vh  = video.videoHeight;

    // Only resize canvas when dimensions actually change
    if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width  = vw;
      canvas.height = vh;
    }

    const retrolensSource = retrolensSourceRef.current ?? document.createElement("canvas");
    retrolensSourceRef.current = retrolensSource;
    if (retrolensSource.width !== vw || retrolensSource.height !== vh) {
      retrolensSource.width = vw;
      retrolensSource.height = vh;
    }
    const portalNeedsFrame = retrolensEnabledRef.current
      && (Boolean(portalTargetRef.current) || portalOpacityRef.current > 0.01);
    const sourceCtx = retrolensSource.getContext("2d");
    if (portalNeedsFrame && sourceCtx) {
      sourceCtx.clearRect(0, 0, vw, vh);
      sourceCtx.save();
      sourceCtx.filter = "none";
      sourceCtx.translate(vw, 0);
      sourceCtx.scale(-1, 1);
      sourceCtx.drawImage(video, 0, 0, vw, vh);
      sourceCtx.restore();
    }

    // ── Mirror webcam ────────────────────────────────────────────────
    ctx.save();
    // Filter only the live camera pixels. Restore before drawing the
    // landmarks and HUD so the tracking readouts remain crisp and readable.
    ctx.filter = cameraFilterRef.current;
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, vw, vh);
    ctx.restore();

    if (!retrolensEnabledRef.current) {
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(0, 0, vw, vh);
    }

    // AI Vision's optional Y2K viewfinder chrome. It is drawn before the
    // tracking box so the live hand readouts still sit above the chrome.
    const isRetroHud = hudThemeRef.current === "retro";
    if (isRetroHud) {
      const blinkOn = Math.floor(now / 500) % 2 === 0;
      ctx.fillStyle = "rgba(4,8,15,0.78)";
      ctx.fillRect(14, 12, 144, 22);
      ctx.fillStyle = blinkOn ? "#ff4d5a" : "rgba(255,77,90,0.2)";
      ctx.beginPath();
      ctx.arc(24, 23, 4, 0, Math.PI * 2);
      ctx.fill();
      drawHudText(ctx, "REC", 34, 17, blinkOn ? "#ff8b91" : "rgba(255,139,145,0.45)", 8);
      drawHudText(ctx, "Y2K//VISION", 68, 17, "rgba(255,255,255,0.7)", 7);

      const batteryX = vw - 56;
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1;
      ctx.strokeRect(batteryX, 17, 31, 12);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillRect(batteryX + 31, 20, 3, 6);
      ctx.fillRect(batteryX + 2, 19, 23, 8);
      drawHudText(ctx, "82%", batteryX - 26, 19, "rgba(255,255,255,0.68)", 7);
    }

    // ── Throttled ML detection ───────────────────────────────────────
    const detectInterval = 1000 / RETROLENS_QUALITY[qualityRef.current].detectFps;
    if (now - lastDetectRef.current >= detectInterval) {
      lastDetectRef.current = now;
      try {
        const results = lm.detectForVideo(video, now);

        if (results.landmarks && results.landmarks.length > 0) {
          const hands = results.landmarks.map((landmarks, handIndex) => {
            const raw = landmarks as NormalizedLandmark[];
            const points: Point[] = raw.map(p => ({ x: 1 - p.x, y: p.y, z: p.z }));
            const category = results.handedness?.[handIndex]?.[0]?.categoryName;
            return {
              landmarks: points,
              handedness: category === "Right" ? "Right" as const : "Left" as const,
              confidence: results.handedness?.[handIndex]?.[0]?.score ?? 1,
            };
          });
          latestHandsRef.current = hands;
          const handsSignature = hands.map((hand) => hand.handedness).sort().join(",");
          if (handsSignature !== lastHandsSignatureRef.current) {
            lastHandsSignatureRef.current = handsSignature;
            onHandsChange?.(hands);
          }

          const portalGeometry = getPortalGeometry(hands, vw, vh);
          portalTargetRef.current = portalGeometry;
          const bothFists = hands.length >= 2 && hands.every((hand) => isFist(hand.landmarks));
          const pinkyPinched = hands.some((hand) => isThumbPinkyPinched(hand.landmarks));
          const portalState: PortalState = {
            active: retrolensEnabledRef.current && Boolean(portalGeometry),
            hands: hands.length,
            separated: Boolean(portalGeometry),
            bothFists,
          };
          const portalStateSignature = [
            portalState.active ? "active" : "inactive",
            portalState.hands,
            portalState.separated ? "separated" : "close",
            portalState.bothFists ? "fists" : "open",
          ].join(":");
          if (portalStateSignature !== portalStateSignatureRef.current) {
            portalStateSignatureRef.current = portalStateSignature;
            onPortalStateChange?.(portalState);
          }
          if (pinkyPinched !== pinkyPinchRef.current) {
            pinkyPinchRef.current = pinkyPinched;
            onPinkyPinchChange?.(pinkyPinched);
          }
          if (bothFists && !bothFistsRef.current) onBothFists?.();
          bothFistsRef.current = bothFists;

          const raw  = results.landmarks[0] as NormalizedLandmark[];
          const pts: Point[] = raw.map(p => ({ x: 1 - p.x, y: p.y, z: p.z }));
          latestPtsRef.current   = pts;
          latestPinchRef.current = distance2D(pts[4], pts[8]);
          // Confidence: average of hand detection scores (0..1)
          const score = results.handedness?.[0]?.[0]?.score ?? 1;
          latestConfidenceRef.current = score;

          const isPinched = latestPinchRef.current < 0.1;
          if (isPinched !== pinchActiveRef.current) {
            pinchActiveRef.current = isPinched;
            onPinchChange?.(isPinched);
          }
        } else {
          latestPtsRef.current = null;
          latestConfidenceRef.current = 0;
          latestHandsRef.current = [];
          if (lastHandsSignatureRef.current) {
            lastHandsSignatureRef.current = "";
            onHandsChange?.([]);
          }
          portalTargetRef.current = null;
          pinkyPinchRef.current = false;
          bothFistsRef.current = false;
          if (portalStateSignatureRef.current !== "inactive:0:close:open") {
            portalStateSignatureRef.current = "inactive:0:close:open";
            onPortalStateChange?.({ active: false, hands: 0, separated: false, bothFists: false });
          }
          if (onPinkyPinchChange) onPinkyPinchChange(false);
          if (pinchActiveRef.current) {
            pinchActiveRef.current = false;
            onPinchChange?.(false);
          }
        }
      } catch { /* ignore mid-frame errors */ }
    }

    // ── Draw landmarks from latest detection ─────────────────────────
    const pts = latestPtsRef.current;

    const targetPortal = retrolensEnabledRef.current ? portalTargetRef.current : null;
    if (targetPortal) {
      if (!portalGeometryRef.current) {
        portalGeometryRef.current = { ...targetPortal };
      }
      const current = portalGeometryRef.current;
      if (!current) return;
      const blend = 0.22;
      current.centerX += (targetPortal.centerX - current.centerX) * blend;
      current.centerY += (targetPortal.centerY - current.centerY) * blend;
      current.width += (targetPortal.width - current.width) * blend;
      current.height += (targetPortal.height - current.height) * blend;
      current.angle += (targetPortal.angle - current.angle) * blend;
      portalOpacityRef.current += (1 - portalOpacityRef.current) * 0.2;
    } else {
      portalOpacityRef.current += (0 - portalOpacityRef.current) * 0.12;
    }
    if (portalNeedsFrame && sourceCtx && portalGeometryRef.current && portalOpacityRef.current > 0.01) {
      const filteredPortal = filteredPortalRef.current ?? document.createElement("canvas");
      const pixelPortal = pixelPortalRef.current ?? document.createElement("canvas");
      filteredPortalRef.current = filteredPortal;
      pixelPortalRef.current = pixelPortal;
      const filterKey = `${portalFilterRef.current}:${qualityRef.current}`;
      const isHeavyFilter = portalFilterRef.current === "thermal" || portalFilterRef.current === "dual-tone";
      const prepareInterval = isHeavyFilter
        ? 1000 / RETROLENS_QUALITY[qualityRef.current].detectFps
        : 1000 / 30;
      const prepareFilter = portalFilterPreparedKeyRef.current !== filterKey
        || now - portalFilterPreparedAtRef.current >= prepareInterval;
      if (prepareFilter) {
        portalFilterPreparedKeyRef.current = filterKey;
        portalFilterPreparedAtRef.current = now;
      }
      ctx.save();
      ctx.globalAlpha = portalOpacityRef.current;
      drawRetroLensPortal(
        ctx,
        retrolensSource,
        filteredPortal,
        pixelPortal,
        portalGeometryRef.current,
        portalFilterRef.current,
        portalModeRef.current,
        now,
        qualityRef.current,
        prepareFilter,
      );
      ctx.restore();
    }

    if (pts) {

      // Render every detected hand after RETROLENS so both hand skeletons and
      // the primary tracking HUD remain crisp above the monochrome lens.
      latestHandsRef.current.forEach((hand, index) => {
        drawHandSkeleton(ctx, hand.landmarks, vw, vh, index === 0 ? 1 : 0.86);
      });

      // ── AR tracking HUD ─────────────────────────────────────────────
      // The coordinates are normalized, so the HUD follows the actual hand
      // instead of sitting on top of the video as a static illustration.
      const xs = pts.map(p => p.x * vw);
      const ys = pts.map(p => p.y * vh);
      const minX = Math.max(10, Math.min(...xs) - 18);
      const maxX = Math.min(vw - 10, Math.max(...xs) + 18);
      const minY = Math.max(28, Math.min(...ys) - 18);
      const maxY = Math.min(vh - 16, Math.max(...ys) + 18);
      const boxColour = isRetroHud
        ? "#ff5a61"
        : latestConfidenceRef.current >= 0.75 ? "#22d3a5" : "#fbbf24";
      const readoutAccent = isRetroHud ? "#ff7b82" : "#22d3a5";

      // Hand bounding box with four restrained corner brackets.
      ctx.strokeStyle = boxColour;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
      ctx.setLineDash([]);

      const bracket = 14;
      ctx.lineWidth = 2;
      [[minX, minY, 1, 1], [maxX, minY, -1, 1], [minX, maxY, 1, -1], [maxX, maxY, -1, -1]]
        .forEach(([x, y, dx, dy]) => {
          ctx.beginPath();
          ctx.moveTo(x, y + dy * bracket);
          ctx.lineTo(x, y);
          ctx.lineTo(x + dx * bracket, y);
          ctx.stroke();
        });

      // Tracking label and confidence, positioned above the tracked hand.
      const labelY = Math.max(8, minY - 22);
      ctx.fillStyle = "rgba(4,8,15,0.78)";
      ctx.fillRect(minX, labelY, 154, 16);
      drawHudText(ctx, "HAND 01", minX + 6, labelY + 3, boxColour, 9);
      drawHudText(
        ctx,
        `${Math.round(latestConfidenceRef.current * 100)}% TRACKED`,
        minX + 69,
        labelY + 3,
        "rgba(255,255,255,0.6)",
        8,
      );

      // Palm anchor, orientation crosshair, and live axis lines.
      const palm = pts[0];
      const palmX = palm.x * vw;
      const palmY = palm.y * vh;
      ctx.strokeStyle = "rgba(255,255,255,0.38)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(palmX - 13, palmY); ctx.lineTo(palmX + 13, palmY);
      ctx.moveTo(palmX, palmY - 13); ctx.lineTo(palmX, palmY + 13);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(palmX, palmY, 4, 0, Math.PI * 2);
      ctx.stroke();

      // Label the meaningful joints only; all 21 points remain visible.
      Object.entries(JOINT_LABELS).forEach(([index, label]) => {
        const p = pts[Number(index)];
        if (!p) return;
        const px = p.x * vw;
        const py = p.y * vh;
        const offsetX = px > vw * 0.72 ? -58 : 8;
        const offsetY = py < 34 ? 12 : -12;
        drawHudText(ctx, label, px + offsetX, py + offsetY, "rgba(255,255,255,0.58)", 7);
      });

      // Camera-space readout keeps the overlay useful as a vision monitor.
      const readoutWidth = 142;
      const readoutX = Math.max(10, vw - readoutWidth - 12);
      const readoutY = 12;
      ctx.fillStyle = "rgba(4,8,15,0.72)";
      ctx.fillRect(readoutX, readoutY, readoutWidth, 48);
      ctx.strokeStyle = "rgba(34,211,165,0.28)";
      ctx.lineWidth = 1;
      ctx.strokeRect(readoutX, readoutY, readoutWidth, 48);
       drawHudText(ctx, "VISION TRACKING", readoutX + 8, readoutY + 7, readoutAccent, 8);
      drawHudText(ctx, `CONF ${Math.round(latestConfidenceRef.current * 100)}%`, readoutX + 8, readoutY + 22, "rgba(255,255,255,0.62)", 8);
      drawHudText(ctx, `POINTS ${pts.length}`, readoutX + 78, readoutY + 22, "rgba(255,255,255,0.62)", 8);
      drawHudText(ctx, "MODE  HAND", readoutX + 8, readoutY + 36, "rgba(255,255,255,0.42)", 8);

      // ── Classify & notify parent (only on change) ─────────────────
      const gesture  = classifyGesture(pts, swipeRef.current);
      const pinchDist = latestPinchRef.current;

      if (gesture === "MOVE" || gesture === "CLICK" || gesture === "RIGHT_CLICK") {
        smootherRef.current.update(pts[8].x, pts[8].y);
      }
      const cursor = smootherRef.current.get();

      const dx = Math.abs(cursor[0] - lastCursorRef.current[0]);
      const dy = Math.abs(cursor[1] - lastCursorRef.current[1]);
      const gestureChanged = gesture !== lastGestureRef.current;
      const cursorMoved    = dx > CURSOR_MOVE_THRESHOLD || dy > CURSOR_MOVE_THRESHOLD;

      if (gestureChanged || cursorMoved) {
        lastGestureRef.current = gesture;
        lastCursorRef.current  = cursor;
        lastPinchRef.current   = pinchDist;
        onGestureChange(gesture, cursor, pinchDist, latestConfidenceRef.current);
      }

      // Pinch distance line
      if (pinchDist < 0.1) {
        const alpha = 1 - pinchDist / 0.1;
        ctx.strokeStyle = `rgba(59,130,246,${alpha.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pts[4].x * vw, pts[4].y * vh);
        ctx.lineTo(pts[8].x * vw, pts[8].y * vh);
        ctx.stroke();
        ctx.setLineDash([]);
        drawHudText(ctx, `PINCH ${Math.round(pinchDist * 100)}%`, pts[8].x * vw + 8, pts[8].y * vh + 8, "#3b82f6", 8);
      }
    } else {
      // No hand detected — only fire if gesture changed
      if (lastGestureRef.current !== "IDLE") {
        lastGestureRef.current = "IDLE";
        onGestureChange("IDLE", lastCursorRef.current, 1, 0);
      }
    }

    rafRef.current = requestAnimationFrame(draw);
  }, [
    onBothFists,
    onFpsChange,
    onGestureChange,
    onHandsChange,
    onPinkyPinchChange,
    onPinchChange,
    onPortalStateChange,
  ]);

  // ── Init MediaPipe + camera ─────────────────────────────────────────
  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    const init = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
        );

        if (cancelled) return;

        const modelAssetPath =
          "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
        const createLandmarker = (delegate: "GPU" | "CPU") => HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: "VIDEO",
          numHands: maxHands,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        try {
          landmarkerRef.current = await createLandmarker("GPU");
        } catch {
          // Some preview/browser combinations do not expose WebGL to Tasks
          // Vision. Fall back to CPU instead of failing camera startup.
          landmarkerRef.current = await createLandmarker("CPU");
        }

        if (cancelled) return;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
          audio: false,
        });

        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }

        streamRef.current = stream;
        const videoTrack = stream.getVideoTracks()[0];
        videoTrack?.addEventListener("ended", () => {
          if (!cancelled) onError("Camera disconnected. Please reconnect the camera and try again.");
        });
        const video = videoRef.current!;
        video.srcObject = stream;
        video.onloadedmetadata = () => {
          video.play().then(() => {
            readyTimerRef.current = window.setTimeout(() => {
              if (cancelled) return;
              onReady();
              rafRef.current = requestAnimationFrame(draw);
            }, CAMERA_LOADING_MS);
          });
        };
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("Permission") || msg.includes("NotAllowed")) {
          onError("Camera permission was denied. Allow camera access in the browser and try again.");
        } else if (msg.includes("NotFound") || msg.includes("DevicesNotFound")) {
          onError("No camera was detected. Connect a camera and try again.");
        } else if (!navigator.mediaDevices?.getUserMedia) {
          onError("This browser does not support browser camera access.");
        } else {
          onError(`Failed to start: ${msg}`);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      window.clearTimeout(readyTimerRef.current);
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, [active, draw, maxHands, onReady, onError]);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden bg-black">
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ opacity: 0, position: "absolute" }}
        playsInline
        muted
      />
      <canvas
        ref={(canvas) => {
          canvasRef.current = canvas;
          if (canvas) onCanvasReady?.(canvas);
        }}
        className="absolute inset-0 w-full h-full object-cover"
      />
    </div>
  );
}
