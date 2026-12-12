# Project memory

## Product intent & audience

- "Gesture Control System" — a webcam hand-gesture app, imported from Replit (pnpm workspace monorepo, TypeScript, Node 24).
- Main component is a web app (React 19 + Vite + Tailwind CSS 4, `gesture-web`) with four screens: Gesture control, AI Vision, QR code, and a Lock screen that uses gestures as the password.
- Small Express 5 backend currently only serves a health check. A standalone Python desktop script exists but is not part of the web app.
- PostgreSQL via Drizzle ORM: DB layer exists but has no tables defined; web app does not call the backend yet — app is fully client-side for now.

## Brand personality & voice

- None inferred yet.

## Visual design & UX direction

- Tailwind CSS 4 frontend; four-screen layout (gesture control, AI vision, QR, gesture-based lock screen). No styling details inspected yet.

## Decisions, constraints & rationale

- **Resolved blocker (import)**: Original import lacked `artifacts/`, `lib/`, `scripts/`; recovered from `Gesture-Control-System.zip` in the project. Project builds and starts.
- **Resolved blocker (Replit preview hang)**: Vite startup file (written for Replit) crashed without Replit-supplied port/base path. Fixed via defaults so the app serves at root; original Replit values still take precedence when present. Same fix applied to a secondary mockup preview tool. No source/UI changes.
- **Resolved blocker (Bolt preview "No preview available")**: Root package.json had no dev/start command, so Bolt's preview launcher had nothing to run; repeated background installs (using a flag incompatible with the newer pnpm and the workspace's shared-version specs) had wiped installed node_modules. Fix: restored dependencies, added root dev/start command that launches the web app, resolved the install warning by registering the required build-tool approval once. Dev server now binds 0.0.0.0 on port 3000 (the port Bolt's preview watches) and serves the React app at root.
- User constraint: inspect before modifying; no redesigns/rewrites; diagnose and report the exact cause before significant changes — honored in all fixes so far.
- Pre-built backend bundle had a hardcoded Replit-machine path that crashed locally; rebuilding locally fixed it.
- Stack tooling: Drizzle ORM, Zod validation, Orval-generated OpenAPI clients, esbuild bundling, TypeScript 5.9.
- Note: assistant cannot programmatically open the Bolt Preview panel; it launches the app when it detects the dev command/port setup — user must reload/reopen the panel.

## Open questions & assumptions

- Required env vars (from code, not set): backend port and PostgreSQL connection string.
- Natural next steps: point DB at Supabase; connect web app to backend. Awaiting user direction.
- Awaiting confirmation that the preview now renders after the root dev-command fix; if not, need the panel's exact error message.