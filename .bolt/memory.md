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
- **Resolved blocker (preview hang)**: Preview stuck on "Working on it..." because the Vite startup file (written for Replit) crashed without Replit-supplied settings (port + base path). Fixed via defaults so the app serves at root when those aren't set; original Replit values still take precedence when present. Same fix applied to a secondary mockup preview tool with the identical issue. No source/UI changes; verified dev server serves the app and both web apps build cleanly with no env vars set.
- User constraint: inspect before modifying; no redesigns/rewrites; diagnose and report the exact cause before significant changes — honored in both fixes so far.
- Pre-built backend bundle had a hardcoded Replit-machine path that crashed locally; rebuilding locally fixed it.
- Stack tooling: Drizzle ORM, Zod validation, Orval-generated OpenAPI clients, esbuild bundling, TypeScript 5.9.

## Open questions & assumptions

- Required env vars (from code, not set): backend port and PostgreSQL connection string. Web app's build-time port/base path need no longer be supplied thanks to defaults, but original values still work.
- Fresh dependency install can fail (backend package's shared version specs unresolved by newer pnpm); existing installed node_modules work fine. Cleanup pending user approval.
- Natural next steps: point DB at Supabase; connect web app to backend. Awaiting user direction.