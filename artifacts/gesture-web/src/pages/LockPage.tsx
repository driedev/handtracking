import { useState, useCallback, useRef } from "react";
import GestureCanvas from "@/components/GestureCanvas";
import type { GestureName } from "@/lib/gestureDetector";

type Status = "idle" | "loading" | "ready" | "error";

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
  appPassword: GestureName[];
  onPasswordChange: (pwd: GestureName[]) => void;
  onLockApp: () => void;
}

export default function LockPage({ appPassword, onPasswordChange, onLockApp }: Props) {
  const [status, setStatus]     = useState<Status>("idle");
  const [active, setActive]     = useState(false);
  const [gesture, setGesture]   = useState<GestureName>("IDLE");
  const [errorMsg, setErrorMsg] = useState("");

  const [isRecording, setIsRecording]       = useState(false);
  const [recordProgress, setRecordProgress] = useState<GestureName[]>([]);

  const prevRef   = useRef<GestureName>("IDLE");
  const recordRef = useRef<GestureName[]>([]);

  const handleGestureChange = useCallback((g: GestureName) => {
    if (g === prevRef.current) return;
    prevRef.current = g;
    setGesture(g);

    if (!LOCK_GESTURES.includes(g) || !isRecording) return;

    const updated = [...recordRef.current, g];
    recordRef.current = updated;
    setRecordProgress([...updated]);

    if (updated.length >= PASSWORD_LEN) {
      onPasswordChange(updated);
      setIsRecording(false);
      recordRef.current = [];
      setRecordProgress([]);
    }
  }, [isRecording, onPasswordChange]);

  const handleReady = useCallback(() => setStatus("ready"), []);
  const handleError = useCallback((msg: string) => {
    setErrorMsg(msg); setStatus("error"); setActive(false);
  }, []);

  const startRecording = () => {
    recordRef.current = [];
    setRecordProgress([]);
    setIsRecording(true);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden mesh-bg">

      {/* Header */}
      <header className="flex-shrink-0 flex items-center gap-3 px-5 py-2.5"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.25)" }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <rect x="2" y="6" width="10" height="7" rx="1.2" stroke="rgba(168,85,247,0.85)" strokeWidth="1.3"/>
            <path d="M4 6V4.5a3 3 0 016 0V6" stroke="rgba(168,85,247,0.85)" strokeWidth="1.3" strokeLinecap="round"/>
          </svg>
        </div>
        <div>
          <p className="text-[13px] font-semibold tracking-tight leading-none">Gesture App Lock</p>
          <p className="text-[10px] mt-0.5 font-mono" style={{ color: "rgba(255,255,255,0.28)" }}>
            Manage password · lock re-triggers authentication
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
              style={{ background: "rgba(168,85,247,0.08)", border: "1.5px solid rgba(168,85,247,0.22)" }}>
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                <rect x="4" y="11" width="18" height="13" rx="2" stroke="rgba(168,85,247,0.8)" strokeWidth="1.6"/>
                <path d="M8 11V8a5 5 0 0110 0v3" stroke="rgba(168,85,247,0.8)" strokeWidth="1.6" strokeLinecap="round"/>
                <circle cx="13" cy="17.5" r="2" fill="rgba(168,85,247,0.7)"/>
              </svg>
            </div>

            <div className="text-center space-y-2 max-w-sm">
              <h2 className="text-xl font-semibold" style={{ color: "rgba(255,255,255,0.9)" }}>
                {appPassword.length > 0 ? "Password configured" : "No password set"}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.35)" }}>
                {appPassword.length > 0
                  ? "Your gesture password is active. You can change it or lock the app."
                  : "Record a 4-gesture sequence to secure this app."}
              </p>
            </div>

            {appPassword.length > 0 && (
              <div className="flex flex-col gap-2 w-full max-w-xs">
                <button onClick={onLockApp}
                  className="w-full py-2.5 rounded-lg text-sm font-medium transition-opacity hover:opacity-80"
                  style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.28)", color: "#ef4444" }}>
                  Lock App
                </button>
                <p className="text-[9px] text-center" style={{ color: "rgba(255,255,255,0.18)" }}>
                  Returns to the gesture authentication screen
                </p>
              </div>
            )}

            <button onClick={() => { setStatus("loading"); setActive(true); }}
              className="px-10 py-3 rounded-xl text-sm font-semibold transition-opacity hover:opacity-85"
              style={{ background: "linear-gradient(135deg,#a855f7,#6366f1)" }}>
              {appPassword.length > 0 ? "Change Password" : "Set Password"}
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
          <div className="camera-workspace flex-1 grid min-h-0 p-3 gap-3" style={{ gridTemplateColumns: "1fr 280px" }}>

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
                      style={{ borderColor: "rgba(168,85,247,0.25)", borderTopColor: "#a855f7" }} />
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>Loading…</p>
                  </div>
                )}
                {status === "ready" && (
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-mono z-10"
                    style={{ background: "rgba(6,11,20,0.75)", border: "1px solid rgba(168,85,247,0.28)" }}>
                    <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#a855f7" }} />
                    <span style={{ color: "#a855f7" }}>LIVE</span>
                  </div>
                )}
                {status === "ready" && LOCK_GESTURES.includes(gesture) && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg text-[11px] font-mono font-semibold z-10"
                    style={{ background: "rgba(168,85,247,0.15)", border: "1px solid rgba(168,85,247,0.4)", backdropFilter: "blur(8px)", color: "#a855f7" }}>
                    {gesture}
                  </div>
                )}
              </div>
            </div>

            {/* Security panel */}
            <div className="flex flex-col gap-2 min-h-0">
              <Label>Security</Label>
              <div className="flex-1 panel overflow-y-auto p-4 space-y-5 text-white"
                style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.08) transparent" }}>

                {/* Status card */}
                <div className="rounded-xl p-3.5 space-y-1"
                  style={{
                    background: appPassword.length > 0 ? "rgba(34,211,165,0.05)" : "rgba(255,255,255,0.02)",
                    border: `1px solid ${appPassword.length > 0 ? "rgba(34,211,165,0.18)" : "rgba(255,255,255,0.07)"}`,
                  }}>
                  <p className="text-[11px] font-semibold"
                    style={{ color: appPassword.length > 0 ? "#22d3a5" : "rgba(255,255,255,0.45)" }}>
                    {appPassword.length > 0 ? "Password active" : "No password set"}
                  </p>
                  <p className="text-[9px]" style={{ color: "rgba(255,255,255,0.22)" }}>
                    {appPassword.length > 0
                      ? "Required to access the app"
                      : "Record a gesture sequence to secure the app"}
                  </p>
                </div>

                {/* Record password */}
                <div className="space-y-2">
                  <SectionTitle>Change Password</SectionTitle>
                  {isRecording ? (
                    <div className="space-y-3">
                      <div className="rounded-xl p-3 text-center"
                        style={{ background: "rgba(168,85,247,0.06)", border: "1px solid rgba(168,85,247,0.25)" }}>
                        <p className="text-[11px] font-semibold" style={{ color: "#a855f7" }}>Recording…</p>
                        <p className="text-[9px] mt-1" style={{ color: "rgba(255,255,255,0.35)" }}>
                          Perform {PASSWORD_LEN} gestures
                        </p>
                      </div>
                      <div className="flex gap-2 justify-center">
                        {Array.from({ length: PASSWORD_LEN }).map((_, i) => {
                          const g = recordProgress[i];
                          return (
                            <div key={i} className="w-10 h-10 rounded-xl flex items-center justify-center transition-all"
                              style={{
                                background: g ? "rgba(168,85,247,0.12)" : "rgba(255,255,255,0.03)",
                                border: `1px solid ${g ? "rgba(168,85,247,0.4)" : "rgba(255,255,255,0.08)"}`,
                              }}>
                              {g
                                ? <span className="text-base">{GESTURE_ICON[g]}</span>
                                : <span style={{ color: "rgba(255,255,255,0.18)", fontSize: 9 }}>{i + 1}</span>
                              }
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <button onClick={startRecording}
                      className="w-full py-2.5 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-75"
                      style={{ background: "rgba(168,85,247,0.08)", border: "1px solid rgba(168,85,247,0.25)", color: "#a855f7" }}>
                      {appPassword.length > 0 ? "Record New Password" : "Record Gesture Password"}
                    </button>
                  )}
                </div>

                {/* Current password */}
                {appPassword.length > 0 && !isRecording && (
                  <div className="space-y-2">
                    <SectionTitle>Current Password</SectionTitle>
                    <div className="flex gap-1.5 justify-center">
                      {appPassword.map((g, i) => (
                        <div key={i} className="flex flex-col items-center gap-1">
                          <div className="w-9 h-9 rounded-lg flex items-center justify-center"
                            style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.25)" }}>
                            <span className="text-base">{GESTURE_ICON[g]}</span>
                          </div>
                          <span className="text-[7px] font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>{i + 1}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Lock app */}
                {appPassword.length > 0 && !isRecording && (
                  <div className="space-y-2">
                    <SectionTitle>Lock App</SectionTitle>
                    <button onClick={onLockApp}
                      className="w-full py-2.5 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-75"
                      style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.22)", color: "#ef4444" }}>
                      Lock App
                    </button>
                    <p className="text-[9px] text-center" style={{ color: "rgba(255,255,255,0.18)" }}>
                      Returns to gesture authentication
                    </p>
                  </div>
                )}

                {/* Gesture guide */}
                <div className="space-y-2">
                  <SectionTitle>Available Gestures</SectionTitle>
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(GESTURE_LABEL).map(([name, label]) => (
                      <div key={name} className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[10px]"
                        style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}>
                        <span className="font-mono text-[8px] font-bold" style={{ color: "rgba(168,85,247,0.6)" }}>{name.slice(0,2)}</span>
                        <span className="text-base">{GESTURE_ICON[name]}</span>
                        <span className="font-mono text-[9px]">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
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
function StatusPill({ status }: { status: Status }) {
  const cfg = {
    idle:    { label: "Standby",      bg: "rgba(255,255,255,0.03)", border: "rgba(255,255,255,0.08)", text: "rgba(255,255,255,0.28)" },
    loading: { label: "Starting",     bg: "rgba(168,85,247,0.06)",  border: "rgba(168,85,247,0.2)",   text: "#a855f7" },
    ready:   { label: "Active",       bg: "rgba(168,85,247,0.07)",  border: "rgba(168,85,247,0.25)",  text: "#a855f7" },
    error:   { label: "Error",        bg: "rgba(239,68,68,0.06)",   border: "rgba(239,68,68,0.22)",   text: "#ef4444" },
  }[status];
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-mono"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.text }}>
      {status === "ready" && <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#a855f7" }} />}
      {cfg.label}
    </div>
  );
}
