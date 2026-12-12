/**
 * VirtualScreen — interactive virtual desktop.
 *
 * Performance design:
 *  - Cursor position updates via direct DOM style mutation (no React re-render)
 *  - Icon hover detection uses pre-cached bounding boxes (no getBoundingClientRect per frame)
 *  - React state is only updated for discrete events: gesture transitions, app open/close
 */

import { useEffect, useRef, useState, useCallback } from "react";
import type { GestureName } from "@/lib/gestureDetector";
import { settings } from "@/lib/gestureDetector";

interface Ripple { id: number; x: number; y: number; type: "left" | "right"; }
interface Props  {
  gesture: GestureName;
  cursorNorm: [number, number];
}

let rippleId = 0;

const APPS = [
  { id: "files",    icon: "🗂️",  label: "Files"    },
  { id: "camera",   icon: "📷",  label: "Camera"   },
  { id: "music",    icon: "🎵",  label: "Music"    },
  { id: "notes",    icon: "📝",  label: "Notes"    },
  { id: "settings", icon: "⚙️",  label: "Settings" },
  { id: "browser",  icon: "🌐",  label: "Browser"  },
  { id: "security", icon: "🔐",  label: "Security" },
  { id: "stats",    icon: "📊",  label: "Stats"    },
] as const;
type AppId = typeof APPS[number]["id"];

// ── App window content ─────────────────────────────────────────────
function AppContent({ id }: { id: AppId }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(34);
  useEffect(() => {
    if (id !== "music" || !playing) return;
    const t = setInterval(() => setProgress(p => p >= 100 ? 0 : p + 0.5), 200);
    return () => clearInterval(t);
  }, [id, playing]);

  if (id === "files") return (
    <div className="grid grid-cols-4 gap-2 p-1">
      {["Documents","Downloads","Pictures","Videos","Music","Desktop","Trash","Backup"].map(f => (
        <div key={f} className="flex flex-col items-center gap-1 p-1.5 rounded-lg hover:bg-white/10 cursor-default transition-colors">
          <span className="text-lg">{f==="Pictures"?"🖼️":f==="Videos"?"🎬":f==="Music"?"🎵":f==="Trash"?"🗑️":"📁"}</span>
          <span className="text-[8px] text-white/50 text-center leading-tight">{f}</span>
        </div>
      ))}
    </div>
  );
  if (id === "camera") return (
    <div className="space-y-2">
      <div className="aspect-video rounded-lg overflow-hidden flex items-center justify-center relative"
        style={{ background: "radial-gradient(ellipse at center,#1e293b,#0f172a)" }}>
        <div className="w-16 h-16 rounded-full border-2 border-white/20 flex items-center justify-center">
          <div className="w-10 h-10 rounded-full bg-white/10"/>
        </div>
        <div className="absolute top-2 left-2 flex items-center gap-1 text-[9px] text-red-400 font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse inline-block"/>REC
        </div>
        <div className="absolute bottom-2 right-2 text-[9px] text-white/30 font-mono">1920×1080</div>
      </div>
      <div className="flex justify-center gap-3">
        <button className="px-3 py-1 rounded text-[10px] bg-white/5 text-white/50 border border-white/10">📷 Snap</button>
        <button className="px-3 py-1 rounded text-[10px] bg-red-500/20 text-red-400 border border-red-500/30">⏺ Record</button>
      </div>
    </div>
  );
  if (id === "music") return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center text-2xl flex-shrink-0"
          style={{ background: "linear-gradient(135deg,#7c3aed,#3b82f6)" }}>🎵</div>
        <div className="flex-1">
          <p className="text-[11px] font-semibold text-white/90">Gesture Symphony</p>
          <p className="text-[9px] text-white/40">AI Music · 3:42</p>
        </div>
        <button onClick={() => setPlaying(p => !p)}
          className="w-7 h-7 rounded-full flex items-center justify-center"
          style={{ background: playing ? "#7c3aed" : "rgba(255,255,255,0.1)" }}>
          {playing ? "⏸" : "▶"}
        </button>
      </div>
      <div className="space-y-1">
        <div className="h-1 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full rounded-full bg-violet-500 transition-all duration-200" style={{ width: `${progress}%` }}/>
        </div>
        <div className="flex justify-between text-[8px] text-white/25 font-mono">
          <span>{Math.floor(progress*222/100/60)}:{String(Math.floor(progress*222/100)%60).padStart(2,"0")}</span>
          <span>3:42</span>
        </div>
      </div>
      <div className="flex justify-center gap-4 text-base">
        {["⏮","⏭"].map(c=><button key={c} className="text-white/40 hover:text-white/80 transition-colors">{c}</button>)}
      </div>
    </div>
  );
  if (id === "notes") return (
    <div className="space-y-2">
      <div className="text-[9px] text-white/30 font-mono border-b border-white/5 pb-1">gesture_notes.txt</div>
      <div className="text-[10px] text-white/60 leading-relaxed space-y-1">
        <p>Hand gestures detected today:</p>
        {[["MOVE","index finger","#22d3a5"],["CLICK","pinch gesture","#3b82f6"],["SCROLL","two-finger","#a78bfa"],["RIGHT_CLICK","horns sign","#f59e0b"],["PAUSE","fist gesture","#ef4444"]].map(([g,d,c])=>(
          <p key={g} style={{color:c}}>✓ {g} — {d}</p>
        ))}
      </div>
      <div className="border-t border-white/5 pt-1 text-[8px] text-white/20">Last edited: just now</div>
    </div>
  );
  if (id === "settings") return (
    <div className="space-y-3">
      {[{l:"Display",i:"🖥️",v:80},{l:"Volume",i:"🔊",v:60},{l:"Brightness",i:"☀️",v:70},{l:"Network",i:"📶",v:100}].map(s=>(
        <div key={s.l} className="flex items-center gap-2">
          <span className="text-sm w-5">{s.i}</span>
          <div className="flex-1">
            <div className="flex justify-between text-[9px] text-white/40 mb-0.5"><span>{s.l}</span><span className="font-mono">{s.v}%</span></div>
            <div className="h-1 rounded-full bg-white/10">
              <div className="h-full rounded-full" style={{width:`${s.v}%`,background:"linear-gradient(90deg,#22d3a5,#3b82f6)"}}/>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
  if (id === "browser") return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 bg-white/5 rounded-lg px-2 py-1.5 border border-white/10">
        <span className="text-[10px]">🔒</span>
        <span className="text-[10px] text-white/40 font-mono flex-1">gesture-control.replit.app</span>
      </div>
      <div className="space-y-1.5 p-1">
        {[75,100,83,90].map((w,i)=><div key={i} className="h-1.5 rounded bg-white/10" style={{width:`${w}%`}}/>)}
        <div className="mt-2 p-2 rounded-lg bg-white/5 border border-white/5 grid grid-cols-3 gap-1">
          {["#22d3a5","#3b82f6","#a78bfa"].map(c=><div key={c} className="h-6 rounded" style={{background:c+"30",border:`1px solid ${c}20`}}/>)}
        </div>
      </div>
    </div>
  );
  if (id === "security") return (
    <div className="space-y-3 text-center">
      <div className="flex justify-center">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-3xl"
          style={{background:"rgba(34,211,165,0.1)",border:"1px solid rgba(34,211,165,0.25)"}}>🔐</div>
      </div>
      <div>
        <p className="text-[11px] font-semibold" style={{color:"#22d3a5"}}>System Secure</p>
        <p className="text-[9px] text-white/30 mt-0.5">All systems protected</p>
      </div>
      {[["Firewall","Active"],["Encryption","AES-256"],["VPN","Connected"]].map(([l,s])=>(
        <div key={l} className="flex items-center justify-between text-[10px]">
          <span className="text-white/40">{l}</span>
          <span className="font-mono" style={{color:"#22d3a5"}}>✓ {s}</span>
        </div>
      ))}
    </div>
  );
  if (id === "stats") return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {[{l:"CPU",v:23,c:"#22d3a5"},{l:"RAM",v:67,c:"#3b82f6"},{l:"GPU",v:45,c:"#a78bfa"},{l:"Disk",v:58,c:"#f59e0b"}].map(s=>(
          <div key={s.l} className="rounded-lg p-2 text-center" style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.07)"}}>
            <div className="h-1 rounded-full bg-white/10 mb-1.5"><div className="h-full rounded-full" style={{width:`${s.v}%`,background:s.c}}/></div>
            <p className="text-[9px] text-white/40">{s.l}</p>
            <p className="text-[11px] font-mono font-bold" style={{color:s.c}}>{s.v}%</p>
          </div>
        ))}
      </div>
      <div className="text-center text-[9px] text-white/20 font-mono">Uptime: 4h 27m</div>
    </div>
  );
  return null;
}

function MiniWindow({ app, onClose }: { app: typeof APPS[number]; onClose: () => void }) {
  return (
    <div className="absolute top-4 left-4 z-30 w-56 rounded-xl overflow-hidden shadow-2xl"
      style={{border:"1px solid rgba(255,255,255,0.12)",background:"rgba(15,23,42,0.97)",backdropFilter:"blur(12px)"}}>
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-white/8" style={{background:"rgba(255,255,255,0.05)"}}>
        <button onClick={onClose} className="w-2.5 h-2.5 rounded-full bg-red-500/80 hover:bg-red-500 transition-colors flex-shrink-0"/>
        <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80 flex-shrink-0"/>
        <div className="w-2.5 h-2.5 rounded-full bg-green-500/80 flex-shrink-0"/>
        <span className="ml-1.5 text-[10px] text-white/40 flex-1 truncate">{app.icon} {app.label}</span>
      </div>
      <div className="p-3"><AppContent id={app.id}/></div>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────
export default function VirtualScreen({ gesture, cursorNorm }: Props) {
  const containerRef   = useRef<HTMLDivElement>(null);
  const cursorElRef    = useRef<HTMLDivElement>(null);
  const haloElRef      = useRef<HTMLDivElement>(null);
  const iconRefs       = useRef<(HTMLDivElement | null)[]>([]);
  const dwellRingRef   = useRef<SVGCircleElement>(null);
  const dwellTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dwellStartRef  = useRef<number>(0);
  const dwellRafRef    = useRef<number>(0);

  // Pre-cached icon bounding boxes relative to container (recalculated on resize)
  const iconBoxes      = useRef<{ l: number; t: number; r: number; b: number }[]>([]);
  const hoveredIdxRef  = useRef(-1);

  // React state only for discrete events (not cursor position)
  const [ripples, setRipples]         = useState<Ripple[]>([]);
  const [scrollY, setScrollY]         = useState(0);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [openApp, setOpenApp]         = useState<typeof APPS[number] | null>(null);
  const [hoveredIcon, setHoveredIcon] = useState(-1);   // for visual highlight only
  const prevGestureRef = useRef<GestureName>("IDLE");

  // ── Cache icon positions (cheap, runs only on resize) ───────────
  const cacheIconBoxes = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const { left: cl, top: ct } = container.getBoundingClientRect();
    const PAD = 8;
    iconBoxes.current = iconRefs.current.map(ref => {
      if (!ref) return { l: 0, t: 0, r: 0, b: 0 };
      const { left, top, right, bottom } = ref.getBoundingClientRect();
      return { l: left - cl - PAD, t: top - ct - PAD, r: right - cl + PAD, b: bottom - ct + PAD };
    });
  }, []);

  useEffect(() => {
    cacheIconBoxes();
    const ro = new ResizeObserver(cacheIconBoxes);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [cacheIconBoxes]);

  // ── Dwell: animate ring, then fire click ─────────────────────────
  const startDwell = useCallback((iconIdx: number) => {
    if (!settings.dwellEnabled) return;
    cancelAnimationFrame(dwellRafRef.current);
    if (dwellTimerRef.current) clearTimeout(dwellTimerRef.current);
    dwellStartRef.current = performance.now();
    const duration = settings.dwellMs;

    const animateRing = () => {
      const ring = dwellRingRef.current;
      if (!ring) return;
      const elapsed = performance.now() - dwellStartRef.current;
      const pct = Math.min(1, elapsed / duration);
      const circ = 2 * Math.PI * 14;
      ring.style.strokeDashoffset = String(circ * (1 - pct));
      ring.style.opacity = "1";
      if (pct < 1) dwellRafRef.current = requestAnimationFrame(animateRing);
    };
    dwellRafRef.current = requestAnimationFrame(animateRing);

    dwellTimerRef.current = setTimeout(() => {
      const ring = dwellRingRef.current;
      if (ring) { ring.style.opacity = "0"; ring.style.strokeDashoffset = String(2 * Math.PI * 14); }
      if (hoveredIdxRef.current === iconIdx) {
        const app = APPS[iconIdx];
        setOpenApp(prev => prev?.id === app.id ? null : app);
        const container = containerRef.current;
        if (container) {
          const { width, height } = container.getBoundingClientRect();
          const id = ++rippleId;
          const px = cursorNorm[0] * width;
          const py = cursorNorm[1] * height;
          setRipples(r => [...r, { id, x: px, y: py, type: "left" }]);
          setTimeout(() => setRipples(r => r.filter(v => v.id !== id)), 700);
        }
      }
    }, duration);
  }, [cursorNorm]);

  const cancelDwell = useCallback(() => {
    if (dwellTimerRef.current) clearTimeout(dwellTimerRef.current);
    cancelAnimationFrame(dwellRafRef.current);
    const ring = dwellRingRef.current;
    if (ring) { ring.style.opacity = "0"; ring.style.strokeDashoffset = String(2 * Math.PI * 14); }
  }, []);

  // ── Move cursor via direct DOM — NO React re-render ─────────────
  useEffect(() => {
    const container = containerRef.current;
    const cursorEl  = cursorElRef.current;
    if (!container || !cursorEl) return;

    const { width, height } = container.getBoundingClientRect();
    const px = cursorNorm[0] * width;
    const py = cursorNorm[1] * height;

    // Update cursor position directly
    cursorEl.style.left = `${px - 6}px`;
    cursorEl.style.top  = `${py - 6}px`;

    // Hit-test icons against cached boxes
    let found = -1;
    for (let i = 0; i < iconBoxes.current.length; i++) {
      const b = iconBoxes.current[i];
      if (px >= b.l && px <= b.r && py >= b.t && py <= b.b) { found = i; break; }
    }

    // Only update React state when hovered icon actually changes
    if (found !== hoveredIdxRef.current) {
      const prev = hoveredIdxRef.current;
      hoveredIdxRef.current = found;
      setHoveredIcon(found);
      // Dwell: start when entering an icon, cancel when leaving
      if (found >= 0) {
        startDwell(found);
      } else if (prev >= 0) {
        cancelDwell();
      }
    }
  }, [cursorNorm, startDwell, cancelDwell]);

  // ── Gesture events (discrete, fine to use React state) ──────────
  useEffect(() => {
    const prev = prevGestureRef.current;
    prevGestureRef.current = gesture;

    const container = containerRef.current;
    if (!container) return;
    const { width, height } = container.getBoundingClientRect();
    const px = cursorNorm[0] * width;
    const py = cursorNorm[1] * height;

    if (gesture === "CLICK" && prev !== "CLICK") {
      const id = ++rippleId;
      setRipples(r => [...r, { id, x: px, y: py, type: "left" }]);
      setTimeout(() => setRipples(r => r.filter(v => v.id !== id)), 700);
      setContextMenu(null);
      if (hoveredIdxRef.current >= 0) {
        const app = APPS[hoveredIdxRef.current];
        setOpenApp(prev => prev?.id === app.id ? null : app);
      }
    }
    if (gesture === "RIGHT_CLICK" && prev !== "RIGHT_CLICK") {
      const id = ++rippleId;
      setRipples(r => [...r, { id, x: px, y: py, type: "right" }]);
      setTimeout(() => setRipples(r => r.filter(v => v.id !== id)), 700);
      setContextMenu({ x: px, y: py });
    }
    if (gesture === "IDLE" || gesture === "PAUSE") setContextMenu(null);
    if (gesture === "SCROLL") setScrollY(s => Math.min(300, Math.max(0, s + 4)));
  }, [gesture, cursorNorm]);

  return (
    <div ref={containerRef} className="relative w-full h-full rounded-xl overflow-hidden select-none"
      style={{ background: "linear-gradient(135deg,#0f172a 0%,#1e293b 50%,#0f172a 100%)" }}>

      <div className="absolute inset-0 opacity-10" style={{
        backgroundImage: "radial-gradient(circle at 25% 25%,#22d3a5 0%,transparent 50%),radial-gradient(circle at 75% 75%,#3b82f6 0%,transparent 50%)"
      }}/>

      {openApp && <MiniWindow app={openApp} onClose={() => setOpenApp(null)}/>}

      {/* Icons */}
      <div className="absolute top-4 right-4 flex flex-col gap-2">
        {APPS.map((app, i) => {
          const hovered = hoveredIcon === i;
          const isOpen  = openApp?.id === app.id;
          return (
            <div key={app.id} ref={el => { iconRefs.current[i] = el; }}
              className="flex flex-col items-center gap-0.5 w-12 relative cursor-default">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl text-xl"
                style={{
                  transition: "transform 0.1s, background 0.1s, border-color 0.1s",
                  transform: hovered ? "scale(1.18)" : "scale(1)",
                  background: hovered ? "rgba(255,255,255,0.18)" : isOpen ? "rgba(34,211,165,0.15)" : "rgba(255,255,255,0.06)",
                  border: `1px solid ${hovered ? "rgba(255,255,255,0.35)" : isOpen ? "rgba(34,211,165,0.35)" : "rgba(255,255,255,0.1)"}`,
                  boxShadow: hovered ? "0 4px 16px rgba(0,0,0,0.4)" : "none",
                }}>
                {app.icon}
              </div>
              <span className="text-[8px] text-center leading-tight"
                style={{ color: hovered ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.3)", transition: "color 0.1s" }}>
                {app.label}
              </span>
              {hovered && (
                <div className="absolute right-full mr-2 top-1 px-2 py-1 rounded-lg text-[9px] whitespace-nowrap pointer-events-none z-40"
                  style={{ background: "rgba(15,23,42,0.96)", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.75)" }}>
                  {isOpen ? "Close" : `Open ${app.label}`}
                  <span className="ml-1 text-[8px] opacity-40">← CLICK</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Taskbar */}
      <div className="absolute bottom-0 inset-x-0 h-9 flex items-center px-3 gap-2"
        style={{ background: "rgba(15,23,42,0.85)", backdropFilter: "blur(8px)", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
        {APPS.slice(0, 5).map(app => (
          <div key={app.id} className="w-6 h-6 flex items-center justify-center rounded text-sm"
            style={{ background: openApp?.id === app.id ? "rgba(34,211,165,0.15)" : "transparent" }}>
            {app.icon}
          </div>
        ))}
        {openApp && (
          <div className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] ml-1"
            style={{ background: "rgba(34,211,165,0.1)", border: "1px solid rgba(34,211,165,0.2)", color: "#22d3a5" }}>
            {openApp.icon} {openApp.label}
          </div>
        )}
        <div className="ml-auto text-[9px] text-white/30 font-mono">
          {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>

      {/* Ripples */}
      {ripples.map(r => (
        <div key={r.id} className="absolute pointer-events-none animate-ping rounded-full"
          style={{ left: r.x - 14, top: r.y - 14, width: 28, height: 28,
            background: r.type === "left" ? "rgba(59,130,246,0.5)" : "rgba(245,158,11,0.5)" }}/>
      ))}

      {/* Context menu */}
      {contextMenu && (
        <div className="absolute z-20 py-1 rounded-xl shadow-xl text-xs"
          style={{ left: contextMenu.x, top: contextMenu.y, background: "rgba(15,23,42,0.97)",
            border: "1px solid rgba(255,255,255,0.1)", minWidth: 120, backdropFilter: "blur(12px)", color: "rgba(255,255,255,0.75)" }}>
          {["Open","Copy","Paste","Delete","Properties"].map(item => (
            <div key={item} className="px-4 py-1.5 hover:bg-white/8 cursor-default transition-colors">{item}</div>
          ))}
        </div>
      )}

      {/* Scroll indicator */}
      {gesture === "SCROLL" && (
        <div className="absolute right-16 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 opacity-60">
          <div className="text-violet-400 text-xs">↑</div>
          <div className="w-1 h-12 rounded-full bg-white/10 overflow-hidden">
            <div className="w-full bg-violet-400 rounded-full" style={{ height: `${Math.min(100,(scrollY/300)*100)}%` }}/>
          </div>
          <div className="text-violet-400 text-xs">↓</div>
        </div>
      )}

      {/* Virtual cursor — position updated via direct DOM, never causes React re-render */}
      <div ref={cursorElRef} className="absolute pointer-events-none z-40" style={{ left: -20, top: -20 }}>
        {/* Dwell progress ring — drawn around cursor tip */}
        <svg width="36" height="36" viewBox="0 0 36 36" className="absolute"
          style={{ left: -8, top: -5, overflow: "visible" }}>
          <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(34,211,165,0.15)" strokeWidth="2.5"/>
          <circle ref={dwellRingRef} cx="18" cy="18" r="14" fill="none"
            stroke="#22d3a5" strokeWidth="2.5" strokeLinecap="round"
            style={{
              strokeDasharray: String(2 * Math.PI * 14),
              strokeDashoffset: String(2 * Math.PI * 14),
              transform: "rotate(-90deg)",
              transformOrigin: "18px 18px",
              opacity: 0,
              transition: "opacity 0.1s",
            }}/>
        </svg>
        <svg width="20" height="26" viewBox="0 0 22 28" fill="none">
          <path d="M2 2L2 22L7 17L11 26L14 25L10 16H18L2 2Z" fill="white" stroke="#0f172a" strokeWidth="1.5"/>
        </svg>
        {/* Hover ring — controlled by CSS class change, no re-render */}
        <div ref={haloElRef} className="absolute -inset-2 rounded-full border border-white/40"
          style={{ opacity: 0, transition: "opacity 0.1s" }}/>
        {(gesture === "CLICK" || gesture === "RIGHT_CLICK") && (
          <div className="absolute -inset-3 rounded-full animate-ping"
            style={{ background: gesture === "CLICK" ? "rgba(59,130,246,0.35)" : "rgba(245,158,11,0.35)" }}/>
        )}
      </div>
    </div>
  );
}
