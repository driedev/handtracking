import { useState, useCallback, useRef, useEffect } from "react";
import GestureCanvas from "@/components/GestureCanvas";
import VirtualScreen from "@/components/VirtualScreen";
import RightPanel from "@/components/RightPanel";
import TutorialOverlay from "@/components/TutorialOverlay";
import { GESTURE_META, type GestureName } from "@/lib/gestureDetector";
import { t, type Lang } from "@/lib/i18n";
import { playGestureSound } from "@/lib/soundFeedback";
import { recorder } from "@/lib/sessionRecorder";
import type { LogEntry } from "@/components/GestureLog";
import type { GestureCounts } from "@/components/StatsPanel";

type Status = "idle" | "loading" | "ready" | "error";

const GESTURE_LIST: GestureName[] = ["MOVE", "CLICK", "SCROLL", "PAUSE", "IDLE", "RIGHT_CLICK"];
const EMPTY_COUNTS: GestureCounts = { MOVE: 0, CLICK: 0, SCROLL: 0, PAUSE: 0, IDLE: 0, RIGHT_CLICK: 0 };

export default function GestureControlPage() {
  const [status, setStatus]         = useState<Status>("idle");
  const [errorMsg, setErrorMsg]     = useState("");
  const [gesture, setGesture]       = useState<GestureName>("IDLE");
  const [cursorNorm, setCursorNorm] = useState<[number, number]>([0.5, 0.5]);
  const [pinchDist, setPinchDist]   = useState(1);
  const [confidence, setConfidence] = useState(0);
  const [active, setActive]         = useState(false);

  const [lang, setLang]       = useState<Lang>("EN");
  const [soundOn, setSoundOn] = useState(true);

  const [frameCount, setFrameCount] = useState(0);
  const [fps, setFps]               = useState(0);
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);
  const [counts, setCounts]         = useState<GestureCounts>({ ...EMPTY_COUNTS });
  const [sessionMs, setSessionMs]   = useState(0);

  const [showTutorial, setShowTutorial] = useState(false);

  const frameRef     = useRef(0);
  const fpsFrameRef  = useRef(0);
  const prevGesture  = useRef<GestureName>("IDLE");
  const logIdRef     = useRef(0);
  const sessionStart = useRef(0);
  const sessionTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const tr = t(lang);

  // Telemetry from the canvas can arrive every frame; throttle React updates
  // to 100ms (matching AIVisionPage) so the page doesn't re-render at 60fps.
  const telemetryGestureRef = useRef<GestureName>("IDLE");
  const telemetryAtRef      = useRef(0);

  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => {
      setFps(fpsFrameRef.current);
      fpsFrameRef.current = 0;
    }, 1000);
    return () => clearInterval(interval);
  }, [active]);

  useEffect(() => {
    if (status === "ready") {
      sessionStart.current = Date.now();
      sessionTimer.current = setInterval(() => {
        setSessionMs(Date.now() - sessionStart.current);
      }, 1000);
    }
    return () => clearInterval(sessionTimer.current);
  }, [status]);

  const handleGestureChange = useCallback(
    (g: GestureName, cursor: [number, number], pd: number, conf: number) => {
      fpsFrameRef.current += 1;
      frameRef.current += 1;
      if (frameRef.current % 10 === 0) setFrameCount(frameRef.current);

      const now = performance.now();
      if (g !== telemetryGestureRef.current || now - telemetryAtRef.current >= 100) {
        telemetryGestureRef.current = g;
        telemetryAtRef.current = now;
        setGesture(g);
        setCursorNorm(cursor);
        setPinchDist(pd);
        setConfidence(conf);
      }

      if (g !== prevGesture.current) {
        prevGesture.current = g;
        playGestureSound(g);

        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        setLogEntries(prev => {
          const next = [...prev, { id: ++logIdRef.current, gesture: g, time: timeStr }];
          return next.length > 50 ? next.slice(-50) : next;
        });

        setCounts(prev => ({ ...prev, [g]: prev[g] + 1 }));

        if (recorder.recording) recorder.record(g, cursor[0], cursor[1]);
      }
    }, []
  );

  const handleReady  = useCallback(() => { setStatus("ready"); recorder.startRecording(); }, []);
  const handleError  = useCallback((msg: string) => { setErrorMsg(msg); setStatus("error"); setActive(false); }, []);
  const handleStart  = () => { setStatus("loading"); setActive(true); };
  const handleRetry  = () => { setErrorMsg(""); setStatus("idle"); setActive(false); };

  const handleExport       = () => { recorder.stopRecording(); recorder.exportCSV(); recorder.startRecording(); };
  const handleClearHistory = () => { setLogEntries([]); setCounts({ ...EMPTY_COUNTS }); };

  return (
    <div className="h-full bg-[#060b14] text-white flex flex-col overflow-hidden mesh-bg">

      {/* Header */}
      <header className="relative z-10 flex-shrink-0 flex items-center justify-between px-5 py-2.5"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center text-sm"
            style={{ background: "linear-gradient(135deg,#22d3a5,#3b82f6)", boxShadow: "0 0 16px rgba(34,211,165,0.3)" }}>
            ✋
          </div>
          <div>
            <p className="text-[13px] font-bold tracking-tight leading-none">{tr.appName}</p>
            <p className="text-[10px] mt-0.5 font-mono" style={{ color: "rgba(255,255,255,0.28)" }}>
              {tr.appSubtitle}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status === "ready" && (
            <button onClick={() => setShowTutorial(true)}
              className="px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all hover:opacity-80"
              style={{ background: "rgba(167,139,250,0.1)", border: "1px solid rgba(167,139,250,0.25)", color: "#a78bfa" }}>
              {tr.tutorial}
            </button>
          )}
          <StatusPill status={status} tr={tr} />
        </div>
      </header>

      {/* Body */}
      <div className="relative z-10 flex-1 min-h-0 flex">

        {/* SPLASH */}
        {!active && status !== "error" && (
          <Splash lang={lang} onStart={handleStart} tr={tr} />
        )}

        {/* ERROR */}
        {status === "error" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl"
              style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)" }}>📷</div>
            <div>
              <h3 className="text-base font-bold text-red-400">{tr.cameraError}</h3>
              <p className="text-sm mt-1 max-w-sm" style={{ color: "rgba(255,255,255,0.4)" }}>
                {errorMsg || tr.cameraErrorMsg}
              </p>
            </div>
            <button onClick={handleRetry}
              className="px-6 py-2.5 rounded-xl text-sm font-medium transition-all hover:scale-105"
              style={{ border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.7)" }}>
              {tr.retryBtn}
            </button>
          </div>
        )}

        {/* ACTIVE */}
        {active && status !== "error" && (
          <div className="gesture-workspace flex-1 grid min-h-0 p-3 gap-3" style={{ gridTemplateColumns: "1fr 1fr 260px", gridTemplateRows: "1fr" }}>

            {/* Left: camera */}
            <div className="flex flex-col gap-2 min-h-0">
              <PanelLabel>{tr.cameraFeed}</PanelLabel>
              <div className="relative flex-1 panel overflow-hidden">
                {status === "loading" && <div className="scanline" />}
                <GestureCanvas onGestureChange={handleGestureChange} onReady={handleReady} onError={handleError} active={active} />
                {status === "loading" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10"
                    style={{ background: "rgba(6,11,20,0.82)", backdropFilter: "blur(4px)" }}>
                    <div className="w-7 h-7 rounded-full border-2 animate-spin"
                      style={{ borderColor: "rgba(34,211,165,0.3)", borderTopColor: "#22d3a5" }} />
                    <div className="text-center">
                      <p className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.7)" }}>{tr.loadingModel}</p>
                      <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>{tr.loadingHint}</p>
                    </div>
                  </div>
                )}
                {status === "ready" && (
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-mono z-10"
                    style={{ background: "rgba(6,11,20,0.75)", border: "1px solid rgba(34,211,165,0.2)", backdropFilter: "blur(6px)" }}>
                    <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#22d3a5" }} />
                    <span style={{ color: "#22d3a5" }}>{tr.live} · {tr.landmarks}</span>
                  </div>
                )}
                {showTutorial && (
                  <TutorialOverlay currentGesture={gesture} lang={lang} onClose={() => setShowTutorial(false)} />
                )}
              </div>
              <p className="text-[10px] text-center font-mono" style={{ color: "rgba(255,255,255,0.15)" }}>
                {tr.cpuDelegate}
              </p>
            </div>

            {/* Centre: virtual screen */}
            <div className="flex flex-col gap-2 min-h-0">
              <PanelLabel>{tr.virtualScreen}</PanelLabel>
              <div className="relative flex-1 panel overflow-hidden"
                style={{
                  borderColor: GESTURE_META[gesture].color + "25",
                  boxShadow: `0 0 20px ${GESTURE_META[gesture].color}0a`,
                }}>
                <VirtualScreen gesture={gesture} cursorNorm={cursorNorm} />
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-semibold z-10"
                  style={{
                    background: "rgba(6,11,20,0.82)",
                    border: `1px solid ${GESTURE_META[gesture].color}35`,
                    backdropFilter: "blur(8px)",
                    color: GESTURE_META[gesture].color,
                  }}>
                  <span>{GESTURE_META[gesture].icon}</span>
                  <span>{GESTURE_META[gesture].label}</span>
                </div>
              </div>
              <p className="text-[10px] text-center" style={{ color: "rgba(255,255,255,0.15)" }}>
                {tr.cursorFollows}
              </p>
            </div>

            {/* Right: tabbed panel */}
            <div className="flex flex-col gap-2 min-h-0 h-full">
              <PanelLabel>{tr.gestureHud}</PanelLabel>
              <RightPanel
                gesture={gesture}
                pinchDist={pinchDist}
                frameCount={frameCount}
                fps={fps}
                lang={lang}
                soundOn={soundOn}
                logEntries={logEntries}
                counts={counts}
                sessionMs={sessionMs}
                confidence={confidence}
                onLangChange={setLang}
                onSoundChange={setSoundOn}
                onExport={handleExport}
                onClearHistory={handleClearHistory}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Splash ─────────────────────────────────────────────────────── */
function Splash({ lang, onStart, tr }: { lang: Lang; onStart: () => void; tr: ReturnType<typeof t> }) {
  const GESTURE_COLOURS: Record<GestureName, string> = {
    MOVE: "#22d3a5", CLICK: "#3b82f6", SCROLL: "#a78bfa",
    PAUSE: "#ef4444", IDLE: "#6b7280", RIGHT_CLICK: "#f59e0b",
  };
  const FEATURES = [
    { dot: "#22d3a5", label: "100% In-Browser AI" },
    { dot: "#3b82f6", label: "MediaPipe · 21 Landmarks" },
    { dot: "#a78bfa", label: "No Data Sent Anywhere" },
    { dot: "#f59e0b", label: "Dwell Click · Sound FX" },
  ];
  return (
    <div className="flex-1 flex flex-col items-center justify-center relative overflow-hidden px-4 py-4">
      <div className="splash-grid-bg" />
      <div className="orb1" /><div className="orb2" /><div className="orb3" />
      <div className="relative z-10 flex flex-col items-center gap-5 w-full max-w-xl">
        <div className="relative flex items-center justify-center">
          <div className="hero-ring" /><div className="hero-ring-2" />
          <div className="w-20 h-20 rounded-full flex items-center justify-center text-4xl select-none"
            style={{ background: "linear-gradient(135deg,rgba(34,211,165,0.15),rgba(59,130,246,0.15))", border: "1.5px solid rgba(34,211,165,0.3)", boxShadow: "0 0 40px rgba(34,211,165,0.2),inset 0 1px 0 rgba(255,255,255,0.08)" }}>
            🖐️
          </div>
        </div>
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2 mb-1">
            <div className="h-px w-8" style={{ background: "linear-gradient(90deg,transparent,rgba(34,211,165,0.4))" }} />
            <span className="text-[10px] font-mono tracking-[0.2em] uppercase" style={{ color: "rgba(34,211,165,0.6)" }}>MediaPipe · Hand Landmarker</span>
            <div className="h-px w-8" style={{ background: "linear-gradient(90deg,rgba(34,211,165,0.4),transparent)" }} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight leading-tight">
            {lang === "EN"
              ? <><span style={{ color: "rgba(255,255,255,0.92)" }}>Touchless </span><span style={{ background: "linear-gradient(135deg,#22d3a5,#3b82f6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Gesture Control</span></>
              : <><span style={{ background: "linear-gradient(135deg,#22d3a5,#3b82f6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Touchless</span><span style={{ color: "rgba(255,255,255,0.92)" }}> na Kontrol</span></>}
          </h1>
          <p className="text-xs leading-relaxed max-w-sm mx-auto" style={{ color: "rgba(255,255,255,0.38)" }}>{tr.splashDesc}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {FEATURES.map(f => (
            <div key={f.label} className="feature-pill">
              <span className="dot" style={{ background: f.dot }} />{f.label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-1.5 w-full">
          {(["MOVE","CLICK","SCROLL","PAUSE","IDLE","RIGHT_CLICK"] as GestureName[]).map(g => {
            const { icon, label } = GESTURE_META[g];
            const color = GESTURE_COLOURS[g];
            return (
              <div key={g} className="flex flex-col items-center gap-1.5 py-3 px-1 rounded-2xl text-center"
                style={{ background: color + "0b", border: `1px solid ${color}22` }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg"
                  style={{ background: color + "18", border: `1px solid ${color}30` }}>{icon}</div>
                <span className="text-[9px] font-semibold leading-tight" style={{ color }}>{label}</span>
              </div>
            );
          })}
        </div>
        <div className="flex flex-col items-center gap-2">
          <button onClick={onStart} className="btn-glow px-12 py-3 text-sm tracking-wide">{tr.startBtn}</button>
          <p className="text-[9px] tracking-wide" style={{ color: "rgba(255,255,255,0.16)" }}>{tr.startHint}</p>
        </div>
      </div>
    </div>
  );
}

function PanelLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] uppercase tracking-widest font-mono px-1 flex-shrink-0"
      style={{ color: "rgba(255,255,255,0.2)" }}>{children}</p>
  );
}

function StatusPill({ status, tr }: { status: Status; tr: ReturnType<typeof t> }) {
  const cfg = {
    idle:    { label: tr.notStarted,   bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)",  text: "rgba(255,255,255,0.28)" },
    loading: { label: tr.initialising, bg: "rgba(251,191,36,0.07)",  border: "rgba(251,191,36,0.22)",  text: "#fbbf24" },
    ready:   { label: tr.tracking,     bg: "rgba(34,211,165,0.08)",  border: "rgba(34,211,165,0.28)",  text: "#22d3a5" },
    error:   { label: tr.error,        bg: "rgba(239,68,68,0.08)",   border: "rgba(239,68,68,0.28)",   text: "#ef4444" },
  }[status];
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-mono"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.text }}>
      {status === "ready" && <span className="pulse-dot w-1.5 h-1.5 rounded-full inline-block" style={{ background: "#22d3a5" }} />}
      {cfg.label}
    </div>
  );
}
