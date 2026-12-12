# Project memory

## Product intent & audience

- "Gesture Control System" — a webcam hand-gesture app, imported from Replit (pnpm workspace monorepo, TypeScript, Node 24).
- Main component is a web app (React 19 + Vite + Tailwind CSS 4, `gesture-web`, deployed to Netlify) with four screens: Gesture control, AI Vision, QR code, and a Lock screen that uses gestures as the password.
- Small Express 5 backend currently only serves a health check. A standalone Python desktop script exists but is not part of the web app.
- PostgreSQL via Drizzle ORM: DB layer exists but has no tables defined; web app does not call the backend yet — app is fully client-side for now.

## Brand personality & voice

- None inferred yet.

## Visual design & UX direction

- Tailwind CSS 4 frontend; four-screen layout (gesture control, AI vision, QR, gesture-based lock screen). No further styling details inspected.

## Decisions, constraints & rationale

- **Resolved blocker**: The import initially lacked `artifacts/`, `lib/`, `scripts/`; all code was recovered from `Gesture-Control-System.zip` inside the project, extracted and synced into the root. Project now builds and starts.
- Explicit user constraint: inspect before modifying; no redesigns or rewrites until the project is verified. Verification done — nothing was changed functionally.
- Pre-built backend bundle in the zip had a hardcoded Replit-machine path that crashed locally; rebuilding locally fixed it.
- Web app build requires two settings (a port number and a base path) that the original setup provided; plain build command fails without them. Netlify build does not need them.
- Stack tooling: Drizzle ORM, Zod validation, Orval-generated OpenAPI clients, esbuild bundling, TypeScript 5.9.

## Open questions & assumptions

- Required env vars (assumed from code, not yet set): backend port and PostgreSQL connection string; web app build-time port + base path.
- Exact run/start commands beyond the standard build/start flow still to be confirmed from entry points.
- Natural next steps suggested: point DB at Supabase; connect web app to backend. Awaiting user direction.