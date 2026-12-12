import { GESTURE_META, type GestureName } from "@/lib/gestureDetector";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export interface LogEntry {
  id: number;
  gesture: GestureName;
  time: string;
}

interface Props {
  entries: LogEntry[];
  lang: Lang;
}

export default function GestureLog({ entries, lang }: Props) {
  const tr = t(lang);

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-2">
        <span className="text-2xl opacity-30">📋</span>
        <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.25)" }}>{tr.noHistory}</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {entries.slice().reverse().map(entry => {
        const m = GESTURE_META[entry.gesture];
        return (
          <div key={entry.id}
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition-all"
            style={{ background: m.color + "0d", border: `1px solid ${m.color}18` }}>
            <span className="text-base w-5 text-center flex-shrink-0">{m.icon}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium truncate" style={{ color: m.color }}>{m.label}</p>
            </div>
            <span className="text-[9px] font-mono flex-shrink-0" style={{ color: "rgba(255,255,255,0.25)" }}>
              {entry.time}
            </span>
          </div>
        );
      })}
    </div>
  );
}
