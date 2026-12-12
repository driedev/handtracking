import { useState, useEffect } from "react";
import { GESTURE_META, type GestureName } from "@/lib/gestureDetector";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

const STEPS: { gesture: GestureName; hint: string }[] = [
  { gesture: "MOVE",        hint: "Raise only your index finger and move your hand slowly." },
  { gesture: "CLICK",       hint: "Bring your thumb tip and index tip together like a pinch." },
  { gesture: "RIGHT_CLICK", hint: "Raise your index finger and pinky together (rock-on sign)." },
  { gesture: "SCROLL",      hint: "Raise your index and middle fingers together." },
  { gesture: "PAUSE",       hint: "Close your hand into a fist." },
  { gesture: "IDLE",        hint: "Open your palm flat toward the camera." },
];

interface Props {
  currentGesture: GestureName;
  lang: Lang;
  onClose: () => void;
}

export default function TutorialOverlay({ currentGesture, lang, onClose }: Props) {
  const tr = t(lang);
  const [step, setStep] = useState(0);
  const [detected, setDetected] = useState(false);

  const current = STEPS[step];
  const m = GESTURE_META[current.gesture];

  useEffect(() => {
    if (currentGesture !== current.gesture) return;
    setDetected(true);
    const timer = setTimeout(() => {
      setDetected(false);
      if (step < STEPS.length - 1) setStep(s => s + 1);
      else onClose();
    }, 1000);
    return () => clearTimeout(timer);
  }, [currentGesture, current.gesture, step, onClose]);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(6,11,20,0.88)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-xs rounded-2xl p-5 space-y-4"
        style={{ background: "rgba(15,25,45,0.95)", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 24px 64px rgba(0,0,0,0.5)" }}>

        {/* Header */}
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold tracking-tight">{tr.tutorialTitle}</p>
          <button onClick={onClose}
            className="text-[10px] px-2 py-1 rounded-lg transition-all hover:opacity-70"
            style={{ color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.1)" }}>
            {tr.tutorialSkip}
          </button>
        </div>

        {/* Progress dots */}
        <div className="flex gap-1.5 justify-center">
          {STEPS.map((_, i) => (
            <div key={i} className="h-1 rounded-full transition-all duration-300"
              style={{
                width: i === step ? 20 : 6,
                background: i < step ? "#22d3a5" : i === step ? m.color : "rgba(255,255,255,0.12)",
              }} />
          ))}
        </div>

        {/* Gesture display */}
        <div className="flex flex-col items-center gap-3 py-3">
          <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl relative"
            style={{
              background: detected ? m.color + "30" : m.color + "12",
              border: `2px solid ${detected ? m.color : m.color + "40"}`,
              boxShadow: detected ? `0 0 32px ${m.color}50` : "none",
              transition: "all 0.2s",
            }}>
            {m.icon}
            {detected && (
              <div className="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-[10px]"
                style={{ background: "#22d3a5", color: "#0a0f1e" }}>✓</div>
            )}
          </div>
          <div className="text-center">
            <p className="text-sm font-bold" style={{ color: m.color }}>{m.label}</p>
            <p className="text-[11px] mt-1 leading-snug" style={{ color: "rgba(255,255,255,0.45)" }}>
              {current.hint}
            </p>
          </div>
        </div>

        {/* Status */}
        <div className="text-center">
          {detected
            ? <p className="text-xs font-bold" style={{ color: "#22d3a5" }}>{tr.detected}</p>
            : <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                {tr.tryThis} <span style={{ color: m.color }}>{m.label}</span>
              </p>
          }
        </div>

        {/* Manual next */}
        <button onClick={() => { setDetected(false); step < STEPS.length - 1 ? setStep(s => s + 1) : onClose(); }}
          className="w-full py-2 rounded-xl text-[11px] font-semibold transition-all hover:opacity-80"
          style={{ background: m.color + "20", border: `1px solid ${m.color}40`, color: m.color }}>
          {step < STEPS.length - 1 ? tr.tutorialNext : tr.tutorialDone}
        </button>
      </div>
    </div>
  );
}
