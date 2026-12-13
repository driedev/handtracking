# Project memory

## Product intent & audience

- "Gesture Control System" — a webcam hand-gesture app, imported from Replit (pnpm workspace monorepo, TypeScript, Node 24).
- Main component is a web app (React 19 + Vite + Tailwind CSS 4, `gesture-web`) with four screens: Gesture control, AI Vision, QR code, and a Lock screen that uses gestures as the password.
- Small Express 5 backend currently only serves a health check. A standalone Python desktop script exists but is not part of the web app.
- PostgreSQL via Drizzle ORM: DB layer exists but has no tables defined; web app does not call the backend yet — app is fully client-side for now.

## Brand personality & voice

- None inferred yet.

## Visual design & UX direction

- Tailwind CSS 4 frontend; four-screen layout (gesture control, AI Vision, QR, gesture-based lock screen).
- Animated rotating gradient background (large ~3x-screen element) behind all pages — intended look, user-facing; kept but moved to its own compositing layer to avoid competing with camera-feed GPU work. Avoid duplicating this animation cost when adding screens.
- Gesture-control page shows live camera, a virtual screen, and a stats panel with four info lines updated from hand tracking.

## Decisions, constraints & rationale

- **Resolved blockers (import/preview)**: Import initially lacked `artifacts/`, `lib/`, `scripts/` — recovered from project zip. Vite startup file written for Replit crashed locally; fixed with defaults so app serves at root (Replit env values still take precedence). Root package.json lacked dev/start commands for Bolt's preview — added them; dev server binds 0.0.0.0 on port 3000 and serves the React app at root. Pre-built backend bundle had a hardcoded Replit-machine path; local rebuild fixed it.
- **Performance fix (user request: reduce lag)**: Gesture-control page re-rendered up to 60×/s (four stats lines updating per camera frame). Applied a 10 Hz update throttle, matching the existing throttle pattern on the AI Vision page. Also isolated the animated background to its own layer. No design or functionality changes; changes verified against full app integrity.
- Performance pattern to prefer: throttle high-frequency camera/hand-tracking state updates to ~10 Hz (already used on both AI Vision and Gesture Control pages).
- User constraint: inspect before modifying; no redesigns/rewrites; diagnose and report exact cause before significant changes — honored in all fixes so far.
- Stack tooling: Drizzle ORM, Zod validation, Orval-generated OpenAPI clients, esbuild bundling, TypeScript 5.9.
- Note: assistant cannot programmatically open the Bolt Preview panel; it launches the app when it detects the dev command/port setup — user must reload/reopen the panel.
- Known fragility: preview reloads can wipe installed dependencies; be ready to restore node_modules if the app errors after reload.

## Hang fix (2026-13, second report)

- Symptom "nagha-hang": no process was listening at all — the preview starter never got a server up, though deps were intact.
- Root dev/start scripts used `pnpm --filter @workspace/gesture-web run dev` (nested pnpm in the starter's shell can stall). Replaced with a direct call: `cd artifacts/gesture-web && vite --config vite.config.ts --host 0.0.0.0`. Single process, no nested package-manager invocation.
- Also removed the pnpm-only preinstall guard ("Use pnpm instead") which could break npm-based starters.
- Verified via in-process vite createServer probe: port 3000, HTTP 200, title "Gesture Control Web"; typecheck passes. Direct Bash dev-server runs are blocked in this environment, so verification is through a script that starts and stops the server itself.

## Open questions & assumptions

- Required env vars (from code, not set): backend port and PostgreSQL connection string.
- Natural next steps: point DB at Supabase; connect web app to backend. Awaiting user direction.
- Awaiting user confirmation that lag is reduced after the throttle + background-layer fix.
- If previews keep wiping dependencies, may need a more durable fix than repeated restores.