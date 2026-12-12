import { GESTURE_META, type GestureName } from "@/lib/gestureDetector";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export type GestureCounts = Record<GestureName, number>;

interface Props {
  counts: GestureCounts;
  totalFrames: number;
  fps: number;
  sessionMs: number;
  lang: Lang;
}

const ORDER: GestureName[] = ["MOVE", "CLICK", "RIGHT_CLICK", "SCROLL", "PAUSE", "IDLE"];

function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

export default function StatsPanel({ counts, totalFrames, fps, sessionMs, lang }: Props) {
  const tr = t(lang);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const maxCount = Math.max(1, ...Object.values(counts));

  return (
    <div className="space-y-4">

      {/* Top stats row */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: tr.totalGestures, value: total.toLocaleString() },
          { label: tr.framesProc,    value: totalFrames.toLocaleString() },
          { label: tr.sessionTime,   value: formatDuration(sessionMs) },
        ].map(s => (
          <div key={s.label} className="rounded-xl p-2.5 text-center"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
            <p className="text-sm font-bold font-mono" style={{ color: "#22d3a5" }}>{s.value}</p>
            <p className="text-[9px] mt-0.5 leading-tight" style={{ color: "rgba(255,255,255,0.3)" }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* FPS */}
      <div className="flex items-center justify-between px-3 py-2 rounded-lg"
        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
        <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.4)" }}>{tr.estFps}</span>
        <span className="text-sm font-mono font-bold" style={{ color: fps > 20 ? "#22d3a5" : fps > 10 ? "#f59e0b" : "#ef4444" }}>
          {fps} FPS
        </span>
      </div>

      {/* Per-gesture counts */}
      <div>
        <p className="text-[9px] uppercase tracking-widest font-mono mb-2.5"
          style={{ color: "rgba(255,255,255,0.22)" }}>{tr.gestureStats}</p>
        <div className="space-y-2">
          {ORDER.map(g => {
            const m = GESTURE_META[g];
            const count = counts[g];
            const pct = (count / maxCount) * 100;
            return (
              <div key={g} className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <div className="flex items-center gap-1.5">
                    <span>{m.icon}</span>
                    <span style={{ color: "rgba(255,255,255,0.5)" }}>{m.label}</span>
                  </div>
                  <span className="font-mono" style={{ color: m.color }}>{count}</span>
                </div>
                <div className="h-1 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                  <div className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, background: m.color }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
