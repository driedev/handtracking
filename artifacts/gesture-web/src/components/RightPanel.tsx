import { useState } from "react";
import GestureHUD from "./GestureHUD";
import GestureLog, { type LogEntry } from "./GestureLog";
import StatsPanel, { type GestureCounts } from "./StatsPanel";
import SettingsPanel from "./SettingsPanel";
import type { GestureName } from "@/lib/gestureDetector";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

type Tab = "hud" | "stats" | "log" | "settings";

interface Props {
  gesture: GestureName;
  pinchDist: number;
  frameCount: number;
  fps: number;
  lang: Lang;
  soundOn: boolean;
  logEntries: LogEntry[];
  counts: GestureCounts;
  sessionMs: number;
  confidence: number;
  onLangChange: (l: Lang) => void;
  onSoundChange: (v: boolean) => void;
  onExport: () => void;
  onClearHistory: () => void;
}

export default function RightPanel(props: Props) {
  const [tab, setTab] = useState<Tab>("hud");
  const tr = t(props.lang);

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "hud",      label: "HUD",       icon: "🎯" },
    { id: "stats",    label: tr.stats,    icon: "📊" },
    { id: "log",      label: tr.log,      icon: "📋" },
    { id: "settings", label: tr.settings, icon: "⚙️" },
  ];

  return (
    <div className="flex flex-col gap-2 min-h-0 h-full">
      {/* Tab bar */}
      <div className="flex gap-1 flex-shrink-0 p-1 rounded-xl"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
        {tabs.map(tb => (
          <button key={tb.id} onClick={() => setTab(tb.id)}
            className="flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[9px] font-semibold transition-all duration-150"
            style={{
              background: tab === tb.id ? "rgba(34,211,165,0.15)" : "transparent",
              color: tab === tb.id ? "#22d3a5" : "rgba(255,255,255,0.3)",
              border: tab === tb.id ? "1px solid rgba(34,211,165,0.25)" : "1px solid transparent",
            }}>
            <span className="text-base leading-none">{tb.icon}</span>
            <span className="uppercase tracking-wider leading-none">{tb.label}</span>
          </button>
        ))}
      </div>

      {/* Panel content */}
      <div className="flex-1 overflow-y-auto min-h-0 pr-0.5" style={{
        scrollbarWidth: "thin",
        scrollbarColor: "rgba(255,255,255,0.1) transparent",
      }}>
        {tab === "hud" && (
          <GestureHUD
            gesture={props.gesture}
            pinchDist={props.pinchDist}
            frameCount={props.frameCount}
            fps={props.fps}
            lang={props.lang}
            confidence={props.confidence}
          />
        )}
        {tab === "stats" && (
          <StatsPanel
            counts={props.counts}
            totalFrames={props.frameCount}
            fps={props.fps}
            sessionMs={props.sessionMs}
            lang={props.lang}
          />
        )}
        {tab === "log" && (
          <GestureLog entries={props.logEntries} lang={props.lang} />
        )}
        {tab === "settings" && (
          <SettingsPanel
            lang={props.lang}
            onLangChange={props.onLangChange}
            soundOn={props.soundOn}
            onSoundChange={props.onSoundChange}
            onExport={props.onExport}
            onClearHistory={props.onClearHistory}
          />
        )}
      </div>
    </div>
  );
}
