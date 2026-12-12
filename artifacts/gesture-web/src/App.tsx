import { useState } from "react";
import { Router as WouterRouter } from "wouter";
import GestureControlPage from "@/pages/GestureControlPage";
import QRPage from "@/pages/QRPage";
import LockPage from "@/pages/LockPage";
import AIVisionPage from "@/pages/AIVisionPage";
import AuthGate from "@/components/AuthGate";
import type { GestureName } from "@/lib/gestureDetector";

type Mode = "gesture" | "vision" | "qr" | "lock";

const NAV: { id: Mode; label: string; icon: string; abbr: string; color: string }[] = [
  { id: "gesture", label: "Gesture",  icon: "🖐️", abbr: "GS", color: "#22d3a5" },
  { id: "vision",  label: "AI Vision", icon: "🎯", abbr: "AI", color: "#f59e0b" },
  { id: "qr",      label: "QR Code",  icon: "▦",   abbr: "QR", color: "#3b82f6" },
  { id: "lock",    label: "Lock",     icon: "🔐", abbr: "LK", color: "#a855f7" },
];

function loadPassword(): GestureName[] {
  try {
    const raw = localStorage.getItem("gestureAppPassword");
    return raw ? (JSON.parse(raw) as GestureName[]) : [];
  } catch { return []; }
}

export default function App() {
  const [mode, setMode] = useState<Mode>("gesture");
  const [appPassword, setAppPassword] = useState<GestureName[]>(loadPassword);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const handleSetPassword = (pwd: GestureName[]) => {
    setAppPassword(pwd);
    localStorage.setItem("gestureAppPassword", JSON.stringify(pwd));
  };

  const handleLockApp = () => {
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return (
      <AuthGate
        password={appPassword}
        onAuthenticated={() => setIsAuthenticated(true)}
        onSetPassword={handleSetPassword}
      />
    );
  }

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <div className="app-shell h-screen flex overflow-hidden bg-[#060b14] text-white">

        {/* Sidebar */}
        <aside className="app-sidebar flex-shrink-0 flex flex-col items-center gap-1 py-4 z-20"
          style={{ width: 64, background: "rgba(255,255,255,0.02)", borderRight: "1px solid rgba(255,255,255,0.06)" }}>

          {/* Logo mark */}
          <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3"
            style={{ background: "linear-gradient(135deg,#22d3a5,#3b82f6)" }}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M9 2v7M9 9l4-4M9 9l-4-4" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="9" cy="13" r="2" fill="white" fillOpacity="0.8"/>
            </svg>
          </div>
          <div className="app-sidebar-divider w-8 h-px mb-1" style={{ background: "rgba(255,255,255,0.08)" }} />

          {NAV.map(n => {
            const active = mode === n.id;
            return (
              <button key={n.id} onClick={() => setMode(n.id)}
                title={n.label}
                className="relative flex flex-col items-center gap-1 w-12 py-2.5 rounded-lg transition-colors duration-150 group"
                style={{
                  background: active ? n.color + "14" : "transparent",
                  border: `1px solid ${active ? n.color + "30" : "transparent"}`,
                }}>
                {active && (
                  <div className="app-nav-active absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-sm"
                    style={{ background: n.color }} />
                )}
                <span className="text-base leading-none"
                  aria-hidden="true">
                  {n.icon}
                </span>
                <span className="text-[10px] font-bold tracking-wider font-mono"
                  style={{ color: active ? n.color : "rgba(255,255,255,0.3)" }}>
                  {n.abbr}
                </span>
                <span className="text-[7px] font-medium leading-none uppercase tracking-wide"
                  style={{ color: active ? n.color + "cc" : "rgba(255,255,255,0.2)" }}>
                  {n.label}
                </span>
                {/* Tooltip */}
                <div className="absolute left-full ml-2 px-2 py-1 rounded text-[10px] whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50"
                  style={{ background: "rgba(10,15,30,0.95)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}>
                  {n.label}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Main content */}
        <div className="app-main flex-1 min-w-0 overflow-hidden">
          {mode === "gesture" && <GestureControlPage />}
          {mode === "vision"  && <AIVisionPage />}
          {mode === "qr"      && <QRPage />}
          {mode === "lock"    && (
            <LockPage
              appPassword={appPassword}
              onPasswordChange={handleSetPassword}
              onLockApp={handleLockApp}
            />
          )}
        </div>
      </div>
    </WouterRouter>
  );
}
