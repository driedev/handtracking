import { GESTURE_META, type GestureName } from "@/lib/gestureDetector";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

const ALL_GESTURES: GestureName[] = ["MOVE", "CLICK", "SCROLL", "PAUSE", "IDLE", "RIGHT_CLICK"];

interface Props {
  gesture: GestureName;
  pinchDist: number;
  frameCount: number;
  fps: number;
  lang: Lang;
  confidence: number;
}

export default function GestureHUD({ gesture, pinchDist, frameCount, fps, lang, confidence }: Props) {
  const tr   = t(lang);
  const meta = GESTURE_META[gesture];

  return (
    <div className="flex flex-col gap-3">

      {/* Active gesture banner */}
      <div className="rounded-xl p-3.5 border transition-all duration-300"
        style={{ borderColor: meta.color + "35", background: meta.color + "0e" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
            style={{ background: meta.color + "1a", border: `1px solid ${meta.color}30` }}>
            {meta.icon}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] uppercase tracking-wider font-mono" style={{ color: "rgba(255,255,255,0.3)" }}>
              {tr.activeGesture}
            </p>
            <p className="text-sm font-bold truncate" style={{ color: meta.color }}>{meta.label}</p>
          </div>
          {/* Live dot */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <span className="w-1.5 h-1.5 rounded-full inline-block animate-pulse" style={{ background: meta.color }} />
          </div>
        </div>
        <p className="mt-2 text-[10px] leading-snug" style={{ color: "rgba(255,255,255,0.35)" }}>
          {meta.description}
        </p>

        {/* Hand Confidence Bar */}
        <div className="mt-3 space-y-2">
          <div>
            <div className="flex justify-between text-[9px] mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>
              <span>{tr.handConfidence}</span>
              <span className="font-mono" style={{
                color: confidence > 0.8 ? "#22d3a5" : confidence > 0.5 ? "#f59e0b" : "#ef4444"
              }}>
                {confidence === 0 ? "—" : `${Math.round(confidence * 100)}%`}
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.07)" }}>
              <div className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${confidence * 100}%`,
                  background: confidence > 0.8
                    ? "linear-gradient(90deg,#22d3a5,#3b82f6)"
                    : confidence > 0.5
                    ? "#f59e0b"
                    : "#ef4444",
                }} />
            </div>
            <div className="flex justify-between text-[8px] mt-0.5" style={{ color: "rgba(255,255,255,0.15)" }}>
              <span>Low</span>
              <span>●●●</span>
              <span>High</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick stats row */}
      <div className="grid grid-cols-2 gap-2">
        <StatBadge label={tr.estFps} value={`${fps}`} unit="FPS"
          color={fps > 20 ? "#22d3a5" : fps > 10 ? "#f59e0b" : "#ef4444"} />
        <StatBadge label={tr.framesProc} value={frameCount > 999 ? (frameCount / 1000).toFixed(1) + "k" : String(frameCount)} unit="" color="#a78bfa" />
      </div>

      {/* Gesture guide */}
      <div className="rounded-xl p-3 border" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
        <p className="text-[9px] uppercase tracking-widest font-mono mb-2.5" style={{ color: "rgba(255,255,255,0.22)" }}>
          {tr.gestureGuide}
        </p>
        <div className="space-y-1.5">
          {ALL_GESTURES.map(g => {
            const m = GESTURE_META[g];
            const active = g === gesture;
            return (
              <div key={g}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-all duration-150"
                style={active ? { background: m.color + "15", border: `1px solid ${m.color}25` } : { border: "1px solid transparent" }}>
                <span className="text-sm w-5 text-center">{m.icon}</span>
                <span className="text-[10px] flex-1 truncate"
                  style={{ color: active ? m.color : "rgba(255,255,255,0.4)", fontWeight: active ? 600 : 400 }}>
                  {m.label}
                </span>
                {active && (
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: m.color }} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatBadge({ label, value, unit, color }: { label: string; value: string; unit: string; color: string }) {
  return (
    <div className="rounded-xl p-2.5 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
      <p className="text-sm font-bold font-mono" style={{ color }}>
        {value}<span className="text-[9px] ml-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>{unit}</span>
      </p>
      <p className="text-[9px] mt-0.5" style={{ color: "rgba(255,255,255,0.28)" }}>{label}</p>
    </div>
  );
}
