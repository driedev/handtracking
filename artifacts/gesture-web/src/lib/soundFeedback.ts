/**
 * soundFeedback.ts
 * Web Audio API synthesis — no external files needed.
 */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function beep(freq: number, duration: number, gain: number, type: OscillatorType = "sine") {
  try {
    const ac = getCtx();
    const osc = ac.createOscillator();
    const g   = ac.createGain();
    osc.connect(g);
    g.connect(ac.destination);
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + duration);
  } catch { /* silent fail */ }
}

export const sounds = {
  click:      () => beep(880, 0.08, 0.18, "triangle"),
  rightClick: () => { beep(660, 0.06, 0.14, "triangle"); setTimeout(() => beep(880, 0.06, 0.1, "triangle"), 70); },
  scroll:     () => beep(440, 0.05, 0.06, "sine"),
  pause:      () => beep(330, 0.15, 0.1, "sine"),
  ready:      () => { beep(523, 0.12, 0.12, "sine"); setTimeout(() => beep(659, 0.15, 0.12, "sine"), 130); },
};

export let soundEnabled = true;
export function setSoundEnabled(v: boolean) { soundEnabled = v; }

export function playGestureSound(gesture: string) {
  if (!soundEnabled) return;
  if (gesture === "CLICK")       sounds.click();
  if (gesture === "RIGHT_CLICK") sounds.rightClick();
  if (gesture === "SCROLL")      sounds.scroll();
  if (gesture === "PAUSE")       sounds.pause();
}
