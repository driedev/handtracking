/**
 * AuthGate — Full-screen gesture authentication.
 * - First time: setup mode (record 4 gestures as password)
 * - Return visit: unlock mode (perform 4 gestures to authenticate)
 */

import { useState, useCallback, useRef, useEffect } from "react";
import GestureCanvas from "./GestureCanvas";
import type { GestureName } from "@/lib/gestureDetector";

const LOCK_GESTURES: GestureName[] = ["CLICK", "SCROLL", "PAUSE", "RIGHT_CLICK"];
const PASSWORD_LEN = 4;

const GESTURE_LABEL: Record<string, string> = {
  CLICK: "CLICK",
  SCROLL: "SCROLL",
  PAUSE: "PAUSE",
  RIGHT_CLICK: "RIGHT_CLICK",
};
const GESTURE_ICON: Record<string, string> = {
  CLICK: "👇",
  SCROLL: "✌️",
  PAUSE: "✊",
  RIGHT_CLICK: "🤘",
};

interface Props {
  password: GestureName[];
  onAuthenticated: () => void;
  onSetPassword: (pwd: GestureName[]) => void;
}

type Stage = "intro" | "loading" | "ready" | "success" | "error";

export default function AuthGate({ password, onAuthenticated, onSetPassword }: Props) {
  const isSetup = password.length === 0;

  const [stage, setStage]           = useState<Stage>("intro");
  const [active, setActive]         = useState(false);
  const [gesture, setGesture]       = useState<GestureName>("IDLE");
  const [errorMsg, setErrorMsg]     = useState("");
  const [progress, setProgress]     = useState<GestureName[]>([]);
  const [failed, setFailed]         = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const prevRef     = useRef<GestureName>("IDLE");
  const progressRef = useRef<GestureName[]>([]);
  const failTimer   = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stageRef    = useRef<Stage>(stage);
  const setupRef    = useRef(isSetup);
  const passwordRef = useRef(password);

  stageRef.current = stage;
  setupRef.current = isSetup;
  passwordRef.current = password;

  useEffect(() => {
    if (stage !== "success") return;
    const t = setTimeout(() => onAuthenticated(), 1200);
    return () => clearTimeout(t);
  }, [stage, onAuthenticated]);

  const handleGestureChange = useCallback((g: GestureName) => {
    if (g === prevRef.current) return;
    prevRef.current = g;
    setGesture(g);

    if (!LOCK_GESTURES.includes(g) || stageRef.current !== "ready") return;

    const updated = [...progressRef.current, g];
    progressRef.current = updated;
    setProgress([...updated]);

    if (updated.length < PASSWORD_LEN) return;

    progressRef.current = [];

    if (setupRef.current) {
      onSetPassword(updated);
      setSuccessMsg("Password set. Entering app…");
      setStage("success");
    } else {
      const correct = updated.every((v, i) => v === passwordRef.current[i]);
      if (correct) {
        setSuccessMsg("Authenticated.");
        setStage("success");
      } else {
        clearTimeout(failTimer.current);
        setFailed(true);
        setProgress([]);
        failTimer.current = setTimeout(() => setFailed(false), 1400);
      }
    }
  }, [onSetPassword]);

  const handleReady = useCallback(() => setStage("ready"), []);
  const handleError = useCallback((msg: string) => {
    setErrorMsg(msg); setStage("error"); setActive(false);
  }, []);

  const startCamera = () => {
    prevRef.current = "IDLE";
    progressRef.current = [];
    setProgress([]);
    setStage("loading");
    setActive(true);
  };
  const retry       = () => { setErrorMsg(""); setStage("intro"); setActive(false); progressRef.current = []; setProgress([]); setFailed(false); };
  const resetPassword = () => {
    const confirmed = window.confirm(
      "Reset the gesture password on this device? You will need to create a new one.",
    );
    if (!confirmed) return;
    onSetPassword([]);
    progressRef.current = [];
    setProgress([]);
    setFailed(false);
    setErrorMsg("");
    setStage("intro");
    setActive(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex overflow-hidden"
      style={{ background: "#04080f" }}>

      {/* ── INTRO ─────────────────────────────────────── */}
      {stage === "intro" && (
        <div className="flex-1 flex flex-col items-center justify-center gap-8 relative z-10 px-6 text-white">
          <div className="flex flex-col items-center gap-5">
            {/* Logo */}
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ background: "rgba(168,85,247,0.1)", border: "1.5px solid rgba(168,85,247,0.3)" }}>
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect x="4" y="6" width="5" height="16" rx="2.5" fill="rgba(168,85,247,0.9)"/>
                <rect x="11" y="4" width="5" height="18" rx="2.5" fill="rgba(168,85,247,0.7)"/>
                <rect x="18" y="8" width="5" height="14" rx="2.5" fill="rgba(168,85,247,0.5)"/>
              </svg>
            </div>

            <div className="text-center space-y-2">
              <p className="text-[10px] font-mono tracking-[0.22em] uppercase"
                style={{ color: "rgba(168,85,247,0.55)" }}>
                Gesture Authentication
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-white">
                {isSetup ? "Set up your password" : "Authenticate to continue"}
              </h1>
              <p className="text-sm max-w-sm mx-auto leading-relaxed"
                style={{ color: "rgba(255,255,255,0.38)" }}>
                {isSetup
                  ? "Record a sequence of 4 hand gestures. This becomes your password every time you open the app."
                  : "Show your hand to the camera and perform your 4-gesture password to continue."}
              </p>
            </div>
          </div>

          {/* Gesture reference */}
          <div className="flex gap-2 flex-wrap justify-center">
            {Object.entries(GESTURE_LABEL).map(([name, label]) => (
              <div key={name} className="px-3 py-2 rounded-lg text-[11px] font-mono"
                style={{ background: "rgba(168,85,247,0.06)", border: "1px solid rgba(168,85,247,0.18)", color: "rgba(255,255,255,0.45)" }}>
                <span className="mr-1.5">{GESTURE_ICON[name]}</span>
                {label}
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center gap-2">
            <button onClick={startCamera}
              className="px-12 py-3.5 rounded-xl text-sm font-semibold transition-opacity hover:opacity-85"
              style={{ background: "linear-gradient(135deg,#a855f7,#6366f1)" }}>
              {isSetup ? "Set Up Password" : "Authenticate"}
            </button>
            <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.18)" }}>
              Camera access required · No data leaves this device
            </p>
            {!isSetup && (
              <button onClick={resetPassword}
                className="mt-2 text-[10px] transition-opacity hover:opacity-70"
                style={{ color: "rgba(255,255,255,0.28)" }}>
                Forgot gesture password? Reset on this device
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── ERROR ─────────────────────────────────────── */}
      {stage === "error" && (
        <div className="flex-1 flex flex-col items-center justify-center gap-5 relative z-10 px-6 text-white text-center">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="10" r="8" stroke="#ef4444" strokeWidth="1.5"/>
              <path d="M10 6v5M10 14h.01" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-red-400">Camera unavailable</p>
            <p className="text-xs mt-1 max-w-xs" style={{ color: "rgba(255,255,255,0.4)" }}>{errorMsg}</p>
          </div>
          <button onClick={retry}
            className="px-8 py-2.5 rounded-lg text-sm transition-opacity hover:opacity-75"
            style={{ border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.65)" }}>
            Try again
          </button>
        </div>
      )}

      {/* ── CAMERA ACTIVE ─────────────────────────────── */}
      {(stage === "loading" || stage === "ready" || stage === "success") && (
        <div className="auth-layout flex-1 grid" style={{ gridTemplateColumns: "1fr 360px" }}>

          {/* Camera panel */}
          <div className="relative flex flex-col"
            style={{ borderRight: "1px solid rgba(255,255,255,0.05)" }}>
            <div className="flex-1 relative overflow-hidden">
              <GestureCanvas onGestureChange={handleGestureChange} onReady={handleReady} onError={handleError} active={active} quality="low" />

              {/* Loading overlay */}
              {stage === "loading" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 z-10"
                  style={{ background: "rgba(4,8,15,0.88)", backdropFilter: "blur(4px)" }}>
                  <div className="w-8 h-8 rounded-full border-2 animate-spin"
                    style={{ borderColor: "rgba(168,85,247,0.25)", borderTopColor: "#a855f7" }} />
                  <div className="text-center">
                    <p className="text-sm font-medium text-white">Starting camera…</p>
                    <p className="text-[11px] mt-1" style={{ color: "rgba(255,255,255,0.3)" }}>Loading MediaPipe Hand Landmarker</p>
                  </div>
                </div>
              )}

              {/* Success overlay */}
              {stage === "success" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 z-10"
                  style={{ background: "rgba(4,8,15,0.92)", backdropFilter: "blur(8px)" }}>
                  <div className="w-16 h-16 rounded-full flex items-center justify-center"
                    style={{ background: "rgba(34,211,165,0.1)", border: "1.5px solid rgba(34,211,165,0.35)" }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M5 13l4 4L19 7" stroke="#22d3a5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <p className="text-sm font-medium" style={{ color: "#22d3a5" }}>{successMsg}</p>
                </div>
              )}

              {/* Live badge */}
              {stage === "ready" && (
                <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] font-mono z-10"
                  style={{ background: "rgba(4,8,15,0.8)", border: "1px solid rgba(168,85,247,0.3)", backdropFilter: "blur(8px)" }}>
                  <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#a855f7" }} />
                  <span style={{ color: "#a855f7" }}>LIVE</span>
                </div>
              )}

              {/* Current gesture */}
              {stage === "ready" && LOCK_GESTURES.includes(gesture) && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg text-xs font-semibold font-mono z-10"
                  style={{ background: "rgba(168,85,247,0.15)", border: "1px solid rgba(168,85,247,0.4)", backdropFilter: "blur(10px)", color: "#a855f7" }}>
                  {gesture}
                </div>
              )}
            </div>
          </div>

          {/* Auth panel */}
          <div className="flex flex-col items-center justify-center gap-6 px-8 text-white">
            <div className="text-center space-y-2 w-full">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-3"
                style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.25)" }}>
                {stage === "success"
                  ? <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M3.5 9.5l3.5 3.5 7.5-7" stroke="#22d3a5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  : <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="4" y="8" width="10" height="8" rx="1.5" stroke="rgba(168,85,247,0.8)" strokeWidth="1.5"/><path d="M6 8V6a3 3 0 016 0v2" stroke="rgba(168,85,247,0.8)" strokeWidth="1.5" strokeLinecap="round"/></svg>
                }
              </div>
              <h2 className="text-lg font-semibold">
                {stage === "success"
                  ? <span style={{ color: "#22d3a5" }}>Authenticated</span>
                  : isSetup ? "Create password" : "Enter password"}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.35)" }}>
                {stage === "success"
                  ? "Opening app…"
                  : isSetup
                    ? `Perform ${PASSWORD_LEN} gestures in sequence.`
                    : `Perform your ${PASSWORD_LEN}-gesture password.`}
              </p>
            </div>

            {/* Progress indicators */}
            {stage !== "success" && (
              <div className="flex gap-3">
                {Array.from({ length: PASSWORD_LEN }).map((_, i) => {
                  const filled = i < progress.length;
                  const g = progress[i];
                  return (
                    <div key={i} className="flex flex-col items-center gap-1.5">
                      <div className="w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200"
                        style={{
                          background: failed ? "rgba(239,68,68,0.1)" : filled ? "rgba(168,85,247,0.15)" : "rgba(255,255,255,0.03)",
                          border: `1.5px solid ${failed ? "rgba(239,68,68,0.45)" : filled ? "rgba(168,85,247,0.5)" : "rgba(255,255,255,0.08)"}`,
                        }}>
                        {filled
                          ? <span className="text-[8px] font-mono font-bold" style={{ color: failed ? "#ef4444" : "#a855f7" }}>{g === "RIGHT_CLICK" ? "R-CLICK" : g}</span>
                          : <span style={{ fontSize: 10, color: "rgba(255,255,255,0.18)" }}>{i + 1}</span>
                        }
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Status text */}
            {stage === "ready" && !failed && progress.length > 0 && (
              <p className="text-xs font-mono" style={{ color: "#a855f7" }}>
                {progress.length} / {PASSWORD_LEN}
              </p>
            )}
            {failed && (
              <p className="text-xs font-semibold" style={{ color: "#ef4444" }}>
                Incorrect — try again
              </p>
            )}
            {stage === "ready" && !failed && progress.length === 0 && (
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.22)" }}>
                Show your hand to the camera and perform gestures
              </p>
            )}

            {/* Gesture reference */}
            {stage === "ready" && (
              <div className="w-full space-y-2">
                <p className="text-[9px] uppercase tracking-widest font-mono text-center" style={{ color: "rgba(255,255,255,0.18)" }}>
                  Available gestures
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(GESTURE_LABEL).map(([name, label]) => (
                    <div key={name} className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11px]"
                      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}>
                      <span className="text-base">{GESTURE_ICON[name]}</span>
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {stage === "ready" && !isSetup && (
              <button onClick={retry}
                className="text-[10px] transition-opacity hover:opacity-60"
                style={{ color: "rgba(255,255,255,0.2)" }}>
                Reset
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
