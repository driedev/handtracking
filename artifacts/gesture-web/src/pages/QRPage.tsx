import { useState, useCallback, useRef } from "react";
import GestureCanvas from "@/components/GestureCanvas";
import QRPanel from "@/components/QRPanel";
import type { GestureName } from "@/lib/gestureDetector";

type Status = "idle" | "loading" | "ready" | "error";

const GESTURE_CONTROLS = [
  { name: "MOVE",        icon: "☝️", label: "Next letter" },
  { name: "SCROLL",      icon: "✌️", label: "Next group" },
  { name: "CLICK",       icon: "👇", label: "Type letter" },
  { name: "RIGHT_CLICK", icon: "🤘", label: "Backspace" },
];

export default function QRPage() {
  const [status, setStatus]     = useState<Status>("idle");
  const [active, setActive]     = useState(false);
  const [gesture, setGesture]   = useState<GestureName>("IDLE");
  const [errorMsg, setErrorMsg] = useState("");
  const prevRef = useRef<GestureName>("IDLE");

  const handleGestureChange = useCallback((g: GestureName) => {
    if (g !== prevRef.current) { prevRef.current = g; setGesture(g); }
  }, []);
  const handleReady = useCallback(() => setStatus("ready"), []);
  const handleError = useCallback((msg: string) => { setErrorMsg(msg); setStatus("error"); setActive(false); }, []);

  return (
    <div className="h-full flex flex-col overflow-hidden mesh-bg">

      {/* Header */}
      <header className="flex-shrink-0 flex items-center gap-3 px-5 py-2.5"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.25)" }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <rect x="1" y="1" width="5" height="5" rx="1" stroke="rgba(59,130,246,0.85)" strokeWidth="1.2"/>
            <rect x="8" y="1" width="5" height="5" rx="1" stroke="rgba(59,130,246,0.85)" strokeWidth="1.2"/>
            <rect x="1" y="8" width="5" height="5" rx="1" stroke="rgba(59,130,246,0.85)" strokeWidth="1.2"/>
            <rect x="9" y="9" width="1.5" height="1.5" fill="rgba(59,130,246,0.85)"/>
            <rect x="11.5" y="9" width="1.5" height="1.5" fill="rgba(59,130,246,0.85)"/>
            <rect x="9" y="11.5" width="1.5" height="1.5" fill="rgba(59,130,246,0.85)"/>
            <rect x="11.5" y="11.5" width="1.5" height="1.5" fill="rgba(59,130,246,0.85)"/>
          </svg>
        </div>
        <div>
          <p className="text-[13px] font-semibold tracking-tight leading-none">QR Code Generator</p>
          <p className="text-[10px] mt-0.5 font-mono" style={{ color: "rgba(255,255,255,0.28)" }}>
            Gesture typing · air keyboard
          </p>
        </div>
        <div className="ml-auto">
          <StatusPill status={status} />
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 min-h-0 flex">

        {/* IDLE */}
        {!active && status !== "error" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ background: "rgba(59,130,246,0.08)", border: "1.5px solid rgba(59,130,246,0.22)" }}>
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                <rect x="2" y="2" width="9" height="9" rx="1.5" stroke="rgba(59,130,246,0.8)" strokeWidth="1.5"/>
                <rect x="15" y="2" width="9" height="9" rx="1.5" stroke="rgba(59,130,246,0.8)" strokeWidth="1.5"/>
                <rect x="2" y="15" width="9" height="9" rx="1.5" stroke="rgba(59,130,246,0.8)" strokeWidth="1.5"/>
                <rect x="16" y="16" width="3" height="3" fill="rgba(59,130,246,0.7)"/>
                <rect x="21" y="16" width="3" height="3" fill="rgba(59,130,246,0.7)"/>
                <rect x="16" y="21" width="3" height="3" fill="rgba(59,130,246,0.7)"/>
                <rect x="21" y="21" width="3" height="3" fill="rgba(59,130,246,0.7)"/>
              </svg>
            </div>
            <div className="text-center space-y-2 max-w-sm">
              <h2 className="text-xl font-semibold" style={{ color: "rgba(255,255,255,0.9)" }}>
                Gesture QR Typing
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.35)" }}>
                Type letters using hand gestures. The text is instantly converted to a scannable QR code.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px] max-w-xs w-full">
              {GESTURE_CONTROLS.map(({ name, icon, label }) => (
                <div key={name} className="flex items-center gap-2 px-3 py-2 rounded-lg"
                  style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}>
                  <span className="text-base">{icon}</span>
                  <span style={{ color: "rgba(255,255,255,0.4)" }}>{label}</span>
                </div>
              ))}
            </div>
            <button onClick={() => { setStatus("loading"); setActive(true); }}
              className="px-10 py-3 rounded-xl text-sm font-semibold transition-opacity hover:opacity-85"
              style={{ background: "linear-gradient(135deg,#3b82f6,#6366f1)" }}>
              Start Camera
            </button>
          </div>
        )}

        {/* ERROR */}
        {status === "error" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)" }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="6.5" stroke="#ef4444" strokeWidth="1.3"/>
                <path d="M8 5v4M8 11h.01" stroke="#ef4444" strokeWidth="1.3" strokeLinecap="round"/>
              </svg>
            </div>
            <p className="text-red-400 font-medium text-sm">Camera error</p>
            <p className="text-xs max-w-xs" style={{ color: "rgba(255,255,255,0.38)" }}>{errorMsg}</p>
            <button onClick={() => { setErrorMsg(""); setStatus("idle"); setActive(false); }}
              className="px-6 py-2 rounded-lg text-sm transition-opacity hover:opacity-75"
              style={{ border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.65)" }}>
              Retry
            </button>
          </div>
        )}

        {/* ACTIVE */}
        {active && status !== "error" && (
          <div className="camera-workspace flex-1 grid min-h-0 p-3 gap-3" style={{ gridTemplateColumns: "1fr 260px" }}>

            {/* Camera */}
            <div className="flex flex-col gap-2 min-h-0">
              <Label>Camera</Label>
              <div className="relative flex-1 panel overflow-hidden">
                {status === "loading" && <div className="scanline" />}
                <GestureCanvas onGestureChange={handleGestureChange} onReady={handleReady} onError={handleError} active={active} />
                {status === "loading" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10"
                    style={{ background: "rgba(6,11,20,0.82)", backdropFilter: "blur(4px)" }}>
                    <div className="w-6 h-6 rounded-full border-2 animate-spin"
                      style={{ borderColor: "rgba(59,130,246,0.25)", borderTopColor: "#3b82f6" }} />
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>Loading…</p>
                  </div>
                )}
                {status === "ready" && (
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-mono z-10"
                    style={{ background: "rgba(6,11,20,0.75)", border: "1px solid rgba(59,130,246,0.28)" }}>
                    <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#3b82f6" }} />
                    <span style={{ color: "#3b82f6" }}>LIVE</span>
                  </div>
                )}
                {status === "ready" && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg text-[11px] font-mono z-10"
                    style={{ background: "rgba(6,11,20,0.82)", border: "1px solid rgba(59,130,246,0.25)", backdropFilter: "blur(8px)", color: "#3b82f6" }}>
                    {gesture}
                  </div>
                )}
              </div>
            </div>

            {/* QR Panel */}
            <div className="flex flex-col gap-2 min-h-0">
              <Label>QR Output</Label>
              <div className="flex-1 panel overflow-y-auto p-3"
                style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.08) transparent" }}>
                <QRPanel gesture={gesture} />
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

function StatusPill({ status }: { status: Status }) {
  const cfg = {
    idle:    { label: "Standby",      bg: "rgba(255,255,255,0.03)", border: "rgba(255,255,255,0.08)", text: "rgba(255,255,255,0.28)" },
    loading: { label: "Starting",     bg: "rgba(59,130,246,0.06)",  border: "rgba(59,130,246,0.2)",   text: "#3b82f6" },
    ready:   { label: "Typing active",bg: "rgba(59,130,246,0.07)",  border: "rgba(59,130,246,0.25)",  text: "#3b82f6" },
    error:   { label: "Error",        bg: "rgba(239,68,68,0.06)",   border: "rgba(239,68,68,0.22)",   text: "#ef4444" },
  }[status];
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-mono"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.text }}>
      {status === "ready" && <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#3b82f6" }} />}
      {cfg.label}
    </div>
  );
}
