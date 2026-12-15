# Project memory

## Product intent & audience

- "Gesture Control System" — a webcam hand-gesture app, imported from Replit (pnpm workspace monorepo, TypeScript, Node 24).
- Main component is a web app (React 19 + Vite + Tailwind CSS 4, `gesture-web`) with four screens: Gesture control, AI Vision, QR code, and a Lock screen that uses gestures as the password (create-password flow records 4 gestures; gesture sequence is the password).
- Small Express 5 backend currently only serves a health check. A standalone Python desktop script exists but is not part of the web app.
- PostgreSQL via Drizzle ORM: DB layer exists but has no tables defined; web app does not call the backend yet — app is fully client-side for now.

## Brand personality & voice

- None inferred yet.

## Visual design & UX direction

- Tailwind CSS 4 frontend; four-screen layout (gesture control, AI Vision, QR, gesture-based lock screen).
- Animated rotating gradient background (large ~3x-screen element) behind all pages; kept but moved to its own compositing layer to avoid competing with camera-feed GPU work. Avoid duplicating this animation cost when adding screens.
- Gesture-control page shows live camera, a virtual screen, and a stats panel with four info lines updated from hand tracking.
- Lock screen shows gesture recording progress (e.g. 0/4) driven by live camera + hand detection.
- All camera screens share a single camera component/flow, including a startup loading screen; camera/hand detection becomes ready only after loading completes.

## Decisions, constraints & rationale

- **Resolved blockers (import/preview)**: Import initially lacked `artifacts/`, `lib/`, `scripts/` — recovered from project zip. Vite startup file written for Replit crashed locally; fixed with defaults so app serves at root. Root package.json lacked dev/start commands for Bolt's preview — added them; dev server binds 0.0.0.0 on port 3000 and serves the React app at root. Pre-built backend bundle had a hardcoded Replit-machine path; local rebuild fixed it.
- **Preview hang fix (second report)**: Root dev/start scripts used nested `pnpm --filter ... run dev`, which can stall in the starter shell. Replaced with direct call: `cd artifacts/gesture-web && vite --config vite.config.ts --host 0.0.0.0`. Also removed the pnpm-only preinstall guard. Verified via in-process vite createServer probe (port 3000, HTTP 200); direct Bash dev-server runs are blocked in this environment.
- **Performance fix (lag)**: Gesture-control page re-rendered up to 60×/s. Applied a 10 Hz update throttle (matches AI Vision page pattern); isolated animated background to its own layer. No design/functionality changes.
- **Create-password hang fix (mobile)**: Camera/hand-detector were restarted on auth-state changes, stalling create-password at 0/4. Fixed by not restarting the camera during gesture-password creation, lowering detection load on the password screen from 30 FPS to 15 FPS, and resetting the previous gesture before starting.
- **Camera loading time (user request)**: Set a 10-second camera loading time on system open — the loading screen stays for 10 seconds before hand detection starts and the camera becomes ready. Implemented in the single shared camera component so it covers authentication, Gesture Control, AI Vision, QR, and Lock screens. Typecheck and build pass.
- Performance pattern to prefer: throttle high-frequency camera/hand-tracking state updates (~10 Hz stats, ~15 FPS detection on password screen); don't restart the camera loop on auth-state changes.
- User constraint: inspect before modifying; no redesigns/rewrites; diagnose and report exact cause before significant changes. User communicates in Taglish; respond in Tagalog.
- Stack tooling: Drizzle ORM, Zod validation, Orval-generated OpenAPI clients, esbuild bundling, TypeScript 5.9.
- Assistant cannot programmatically open the Bolt Preview panel; user must reload/reopen the panel.
- Known fragility: preview reloads can wipe installed dependencies; be ready to restore node_modules if the app errors after reload.

## Open questions & assumptions

- Required env vars (from code, not set): backend port and PostgreSQL connection string.
- Natural next steps: point DB at Supabase; connect web app to backend. Awaiting user direction.
- Awaiting user confirmation that: lag is reduced after throttle/background fix, create-password flow completes 4 gestures on mobile, and the 10-second camera loading behaves as expected across all screens.
- If previews keep wiping dependencies, may need a more durable fix than repeated restores.