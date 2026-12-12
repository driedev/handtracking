/**
 * sessionRecorder.ts — Record, replay and export gesture sessions.
 */

import type { GestureName } from "./gestureDetector";

export interface GestureEvent {
  gesture: GestureName;
  timestamp: number; // ms since session start
  cursorX: number;
  cursorY: number;
}

export class SessionRecorder {
  private events: GestureEvent[] = [];
  private startTime = 0;
  private _recording = false;
  private _replaying = false;
  private replayTimer: ReturnType<typeof setTimeout> | null = null;

  get recording() { return this._recording; }
  get replaying() { return this._replaying; }
  get eventCount() { return this.events.length; }

  startRecording() {
    this.events = [];
    this.startTime = performance.now();
    this._recording = true;
  }

  stopRecording() { this._recording = false; }

  record(gesture: GestureName, cursorX: number, cursorY: number) {
    if (!this._recording) return;
    this.events.push({
      gesture,
      timestamp: performance.now() - this.startTime,
      cursorX,
      cursorY,
    });
  }

  replay(onEvent: (e: GestureEvent) => void, onDone: () => void) {
    if (this.events.length === 0) return;
    this._replaying = true;
    let i = 0;
    const next = () => {
      if (i >= this.events.length) {
        this._replaying = false;
        onDone();
        return;
      }
      onEvent(this.events[i]);
      const delay = i + 1 < this.events.length
        ? this.events[i + 1].timestamp - this.events[i].timestamp
        : 500;
      i++;
      this.replayTimer = setTimeout(next, Math.max(16, delay));
    };
    next();
  }

  stopReplay() {
    if (this.replayTimer) clearTimeout(this.replayTimer);
    this._replaying = false;
  }

  exportCSV(): void {
    const header = "timestamp_ms,gesture,cursor_x,cursor_y\n";
    const rows   = this.events
      .map(e => `${e.timestamp.toFixed(0)},${e.gesture},${e.cursorX.toFixed(4)},${e.cursorY.toFixed(4)}`)
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url;
    a.download = `gesture_session_${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export const recorder = new SessionRecorder();
