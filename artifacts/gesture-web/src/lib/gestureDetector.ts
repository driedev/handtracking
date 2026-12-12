/**
 * Gesture detection logic using MediaPipe hand landmark coordinates.
 * All landmark indices follow MediaPipe Hands topology:
 *   0=WRIST, 1-4=THUMB, 5-8=INDEX, 9-12=MIDDLE, 13-16=RING, 17-20=PINKY
 */

export type GestureName =
  | "MOVE"
  | "CLICK"
  | "SCROLL"
  | "PAUSE"
  | "IDLE"
  | "RIGHT_CLICK";

export interface Point { x: number; y: number; z: number; }

// ── Configurable settings (can be adjusted at runtime) ────────────
export const settings = {
  swipeThreshold: 0.07,   // normalised displacement over swipe window to trigger click
  smoothingSize:  3,      // frames to average for cursor smoothing (lower = less lag)
  scrollSpeed:    1.0,    // multiplier
  dwellEnabled:   true,   // auto-click after dwelling on an icon
  dwellMs:        2000,   // milliseconds to trigger dwell click
};

// ── Finger extension detection ─────────────────────────────────────
export function getFingersUp(landmarks: Point[]): boolean[] {
  const fingers: boolean[] = [];
  fingers.push(landmarks[4].x < landmarks[3].x); // thumb
  const tipIds = [8, 12, 16, 20];
  const pipIds = [6, 10, 14, 18];
  for (let i = 0; i < 4; i++) {
    fingers.push(landmarks[tipIds[i]].y < landmarks[pipIds[i]].y);
  }
  return fingers;
}

export function distance2D(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// ── Swipe detector (stateful, instantiated once per session) ───────
export class SwipeDetector {
  private history: { x: number; y: number }[] = [];
  private cooldown = 0;
  private readonly windowSize = 6; // how many unique ML frames to look back

  /**
   * Call once per ML frame with the index fingertip position.
   * Returns true exactly once when a swipe is detected (then enters cooldown).
   */
  check(tip: Point, indexOnly: boolean): boolean {
    // Count down cooldown (one tick per ML frame)
    if (this.cooldown > 0) {
      this.cooldown--;
      return false;
    }

    if (!indexOnly) {
      this.history = [];
      return false;
    }

    // Deduplicate — if same position as last entry, skip (duplicate RAF frame)
    const last = this.history[this.history.length - 1];
    if (last && Math.abs(last.x - tip.x) < 0.0001 && Math.abs(last.y - tip.y) < 0.0001) {
      return false;
    }

    this.history.push({ x: tip.x, y: tip.y });
    if (this.history.length > this.windowSize) this.history.shift();
    if (this.history.length < this.windowSize) return false;

    const first = this.history[0];
    const newest = this.history[this.history.length - 1];
    const magnitude = Math.hypot(newest.x - first.x, newest.y - first.y);

    if (magnitude > settings.swipeThreshold) {
      this.cooldown = 20; // ~0.67 s cooldown at 30 fps
      this.history = [];
      return true;
    }

    return false;
  }

  reset() { this.history = []; this.cooldown = 0; }
}

// ── Gesture classifier ─────────────────────────────────────────────
export function classifyGesture(
  landmarks: Point[],
  swipeDetector?: SwipeDetector,
): GestureName {
  const [thumb, index, middle, ring, pinky] = getFingersUp(landmarks);
  const indexOnly = index && !middle && !ring && !pinky;

  if (!thumb && !index && !middle && !ring && !pinky) return "PAUSE";
  if (thumb && index && middle && ring && pinky)       return "IDLE";
  if (index && middle && !ring && !pinky && !thumb)    return "SCROLL";
  if (index && pinky && !middle && !ring)              return "RIGHT_CLICK";
  if (indexOnly) {
    if (swipeDetector?.check(landmarks[8], true))      return "CLICK";
    return "MOVE";
  }
  return "IDLE";
}

// ── Cursor smoothing ───────────────────────────────────────────────
export class CursorSmoother {
  private bufX: number[] = [];
  private bufY: number[] = [];

  get size() { return settings.smoothingSize; }

  update(x: number, y: number) {
    this.bufX.push(x);
    this.bufY.push(y);
    if (this.bufX.length > this.size) this.bufX.shift();
    if (this.bufY.length > this.size) this.bufY.shift();
  }

  get(): [number, number] {
    if (this.bufX.length === 0) return [0, 0];
    const avg = (arr: number[]) => arr.reduce((s, v) => s + v, 0) / arr.length;
    return [avg(this.bufX), avg(this.bufY)];
  }

  reset() { this.bufX = []; this.bufY = []; }
}

// ── Gesture metadata for UI ────────────────────────────────────────
export const GESTURE_META: Record<GestureName, {
  label: string; color: string; icon: string; description: string;
  shortcutDefault: string;
}> = {
  MOVE:        { label: "Move Cursor",  color: "#22d3a5", icon: "☝️",  description: "Index finger only — moves the virtual cursor",       shortcutDefault: "—" },
  CLICK:       { label: "Left Click",   color: "#3b82f6", icon: "👆",  description: "1 finger quick swipe — triggers a click",            shortcutDefault: "Enter" },
  SCROLL:      { label: "Scroll",       color: "#a78bfa", icon: "✌️",  description: "Index + middle fingers — scroll up/down",            shortcutDefault: "↑ / ↓" },
  PAUSE:       { label: "Paused",       color: "#ef4444", icon: "✊",  description: "Fist — freezes cursor movement",                     shortcutDefault: "—" },
  IDLE:        { label: "Idle",         color: "#6b7280", icon: "🖐️",  description: "Open palm — reset / idle state",                     shortcutDefault: "—" },
  RIGHT_CLICK: { label: "Right Click",  color: "#f59e0b", icon: "🤘",  description: "Index + pinky (horns) — right click",                shortcutDefault: "Escape" },
};
