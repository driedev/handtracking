import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { GestureName } from "@/lib/gestureDetector";

const GROUPS = [
  ["A","B","C","D","E","F","G","H","I"],
  ["J","K","L","M","N","O","P","Q","R"],
  ["S","T","U","V","W","X","Y","Z"],
  ["0","1","2","3","4","5","6","7","8","9"],
  ["SPC",".",",","!","?","@","#","DEL"],
];
const GROUP_LABELS = ["A–I","J–R","S–Z","0–9","Sym"];

interface Props { gesture: GestureName; }

export default function QRPanel({ gesture }: Props) {
  const [groupIdx, setGroupIdx]   = useState(0);
  const [letterIdx, setLetterIdx] = useState(0);
  const [text, setText]           = useState("");
  const prevRef = useRef<GestureName>("IDLE");

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = gesture;
    if (gesture === prev) return;

    if (gesture === "MOVE") {
      setLetterIdx(i => (i + 1) % GROUPS[groupIdx].length);
    } else if (gesture === "SCROLL") {
      const next = (groupIdx + 1) % GROUPS.length;
      setGroupIdx(next);
      setLetterIdx(0);
    } else if (gesture === "CLICK") {
      const ch = GROUPS[groupIdx][letterIdx];
      if (ch === "SPC") setText(t => t + " ");
      else if (ch === "DEL") setText(t => t.slice(0, -1));
      else setText(t => t + ch);
    } else if (gesture === "RIGHT_CLICK") {
      setText(t => t.slice(0, -1));
    } else if (gesture === "PAUSE") {
      setText(t => t + " ");
    }
  }, [gesture, groupIdx, letterIdx]);

  const currentGroup  = GROUPS[groupIdx];
  const currentLetter = currentGroup[letterIdx];
  const cols = Math.min(currentGroup.length, 5);

  return (
    <div className="space-y-3 text-white">

      {/* Typed text */}
      <div className="rounded-xl px-3 py-2 min-h-[34px] font-mono text-[11px] break-all leading-relaxed"
        style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.1)", color:"rgba(255,255,255,0.85)" }}>
        {text || <span style={{ color:"rgba(255,255,255,0.2)" }}>Gesture to type…</span>}
      </div>

      {/* Current selection callout */}
      <div className="flex items-center justify-between px-1">
        <span className="text-[9px] font-mono uppercase tracking-widest" style={{ color:"rgba(255,255,255,0.2)" }}>
          Selected
        </span>
        <span className="text-xl font-bold" style={{ color:"#22d3a5" }}>
          {currentLetter === "SPC" ? "␣" : currentLetter === "DEL" ? "⌫" : currentLetter}
        </span>
      </div>

      {/* Group tabs */}
      <div className="flex gap-1">
        {GROUP_LABELS.map((lbl, i) => (
          <button key={lbl} onClick={() => { setGroupIdx(i); setLetterIdx(0); }}
            className="flex-1 py-1 rounded-lg text-[9px] font-mono font-semibold transition-all"
            style={{
              background: i === groupIdx ? "rgba(34,211,165,0.18)" : "rgba(255,255,255,0.03)",
              border: `1px solid ${i === groupIdx ? "rgba(34,211,165,0.4)" : "rgba(255,255,255,0.07)"}`,
              color: i === groupIdx ? "#22d3a5" : "rgba(255,255,255,0.3)",
            }}>
            {lbl}
          </button>
        ))}
      </div>

      {/* Letter grid */}
      <div className="grid gap-1" style={{ gridTemplateColumns:`repeat(${cols}, 1fr)` }}>
        {currentGroup.map((ch, i) => {
          const active = i === letterIdx;
          return (
            <button key={ch} onClick={() => setLetterIdx(i)}
              className="rounded-lg py-1.5 text-center text-[10px] font-mono font-bold transition-all"
              style={{
                background: active ? "rgba(34,211,165,0.22)" : "rgba(255,255,255,0.04)",
                border: `1px solid ${active ? "rgba(34,211,165,0.55)" : "rgba(255,255,255,0.07)"}`,
                color: active ? "#22d3a5" : "rgba(255,255,255,0.4)",
                transform: active ? "scale(1.06)" : "scale(1)",
                boxShadow: active ? "0 0 10px rgba(34,211,165,0.2)" : "none",
              }}>
              {ch === "SPC" ? "␣" : ch === "DEL" ? "⌫" : ch}
            </button>
          );
        })}
      </div>

      {/* Controls guide */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
        {[
          ["☝️ MOVE",    "Next letter"],
          ["✌️ SCROLL",  "Next group"],
          ["👇 CLICK",   "Type it"],
          ["🤘 R-CLICK", "Backspace"],
        ].map(([g, d]) => (
          <div key={g} className="flex items-center gap-1 text-[9px]" style={{ color:"rgba(255,255,255,0.28)" }}>
            <span className="font-mono">{g}</span>
            <span style={{ color:"rgba(255,255,255,0.18)" }}>→ {d}</span>
          </div>
        ))}
      </div>

      {/* QR Code output */}
      {text.trim() ? (
        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="p-3 rounded-2xl bg-white shadow-xl">
            <QRCodeSVG value={text.trim()} size={108} />
          </div>
          <p className="text-[9px]" style={{ color:"rgba(255,255,255,0.22)" }}>Scan to get your text</p>
          <button onClick={() => { setText(""); setLetterIdx(0); }}
            className="text-[10px] px-4 py-1.5 rounded-lg font-medium transition-all hover:opacity-80"
            style={{ background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.22)", color:"#ef4444" }}>
            ✕ Clear
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1 py-2 opacity-30">
          <div className="w-24 h-24 rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center">
            <span className="text-3xl">▦</span>
          </div>
          <p className="text-[9px]" style={{ color:"rgba(255,255,255,0.2)" }}>QR appears here</p>
        </div>
      )}
    </div>
  );
}
