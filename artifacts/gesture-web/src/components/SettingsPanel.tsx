import { settings } from "@/lib/gestureDetector";
import { setSoundEnabled } from "@/lib/soundFeedback";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";
import { useState } from "react";
import { GESTURE_META, type GestureName } from "@/lib/gestureDetector";

const GESTURE_LIST: GestureName[] = ["MOVE", "CLICK", "SCROLL", "PAUSE", "IDLE", "RIGHT_CLICK"];

interface Props {
  lang: Lang;
  onLangChange: (l: Lang) => void;
  soundOn: boolean;
  onSoundChange: (v: boolean) => void;
  onExport: () => void;
  onClearHistory: () => void;
}

function Slider({ label, value, min, max, step, onChange, format }: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  const [local, setLocal] = useState(value);
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[11px]">
        <span style={{ color: "rgba(255,255,255,0.55)" }}>{label}</span>
        <span className="font-mono" style={{ color: "#22d3a5" }}>
          {format ? format(local) : local}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={local}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
        style={{ accentColor: "#22d3a5", background: `linear-gradient(to right, #22d3a5 ${((local - min) / (max - min)) * 100}%, rgba(255,255,255,0.1) 0%)` }}
        onChange={e => { const v = parseFloat(e.target.value); setLocal(v); onChange(v); }}
      />
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>{label}</span>
      <button onClick={() => onChange(!value)}
        className="w-10 h-5 rounded-full relative transition-colors duration-200 flex-shrink-0"
        style={{ background: value ? "#22d3a5" : "rgba(255,255,255,0.1)" }}>
        <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-200"
          style={{ left: value ? "calc(100% - 18px)" : "2px" }} />
      </button>
    </div>
  );
}

export default function SettingsPanel({ lang, onLangChange, soundOn, onSoundChange, onExport, onClearHistory }: Props) {
  const tr = t(lang);

  return (
    <div className="space-y-5 text-white">

      {/* Sound */}
      <Section title={tr.soundFeedback}>
        <Toggle label={tr.soundFeedback} value={soundOn} onChange={v => { onSoundChange(v); setSoundEnabled(v); }} />
      </Section>

      {/* Sensitivity */}
      <Section title={tr.sensitivity}>
        <Slider label={tr.swipeThresh} value={settings.swipeThreshold} min={0.03} max={0.15} step={0.005}
          format={v => (v * 100).toFixed(0) + "%"}
          onChange={v => { settings.swipeThreshold = v; }} />
        <Slider label={tr.smoothing} value={settings.smoothingSize} min={2} max={20} step={1}
          format={v => v + " frames"}
          onChange={v => { settings.smoothingSize = Math.round(v); }} />
        <Slider label={tr.scrollSpd} value={settings.scrollSpeed} min={0.2} max={3} step={0.1}
          format={v => v.toFixed(1) + "×"}
          onChange={v => { settings.scrollSpeed = v; }} />
      </Section>

      {/* Dwell Click */}
      <Section title={tr.dwellClick}>
        <Toggle label={tr.dwellClick} value={settings.dwellEnabled}
          onChange={v => { settings.dwellEnabled = v; }} />
        <Slider label={tr.dwellTime} value={settings.dwellMs / 1000} min={0.5} max={4} step={0.25}
          format={v => v.toFixed(2) + "s"}
          onChange={v => { settings.dwellMs = v * 1000; }} />
        <p className="text-[9px] leading-snug" style={{ color: "rgba(255,255,255,0.22)" }}>
          {tr.dwellTip}
        </p>
      </Section>

      {/* Language */}
      <Section title={tr.language}>
        <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
          {(["EN", "FIL"] as Lang[]).map(l => (
            <button key={l} onClick={() => onLangChange(l)}
              className="flex-1 py-1.5 text-[11px] font-semibold transition-all"
              style={{
                background: lang === l ? "#22d3a5" : "transparent",
                color: lang === l ? "#0a0f1e" : "rgba(255,255,255,0.4)",
              }}>
              {l === "EN" ? "English" : "Filipino"}
            </button>
          ))}
        </div>
      </Section>

      {/* Shortcut mapping */}
      <Section title={tr.shortcuts}>
        <div className="space-y-1.5">
          {GESTURE_LIST.map(g => {
            const m = GESTURE_META[g];
            return (
              <div key={g} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm">{m.icon}</span>
                  <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.5)" }}>{m.label}</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded"
                  style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  {m.shortcutDefault}
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      {/* Data */}
      <Section title="Data">
        <button onClick={onExport}
          className="w-full py-2 rounded-lg text-[11px] font-medium transition-all hover:opacity-80"
          style={{ background: "rgba(34,211,165,0.1)", border: "1px solid rgba(34,211,165,0.25)", color: "#22d3a5" }}>
          {tr.exportCSV}
        </button>
        <button onClick={onClearHistory}
          className="w-full py-2 rounded-lg text-[11px] font-medium transition-all hover:opacity-80"
          style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444" }}>
          {tr.clearHistory}
        </button>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[9px] uppercase tracking-widest font-mono mb-2.5"
        style={{ color: "rgba(255,255,255,0.22)" }}>{title}</p>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
