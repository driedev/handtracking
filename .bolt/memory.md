# Project memory

## Product intent & audience

- Imported Replit pnpm workspace monorepo (TypeScript, Node 24) consisting of:
  - Express 5 API with OpenAPI-driven generated clients (Orval) and Zod validation
  - PostgreSQL via Drizzle ORM
  - React 19 + Vite + Tailwind CSS 4 web app (`gesture-web`, deployed to Netlify)
  - esbuild bundling, TypeScript 5.9 across packages
- Project described in its own `replit.md` docs.

## Brand personality & voice

- None inferred yet (no UI code available).

## Visual design & UX direction

- None inferred yet; frontend is Tailwind CSS 4-based per config, but no source exists to inspect.

## Decisions, constraints & rationale

- **Critical blocker**: The import only brought root-level config files. The directories that should contain all app code — `artifacts/` (web app), `lib/` (DB + API client libs), and `scripts/` — are missing entirely.
- Consequences:
  - No entry point exists (no server, no React app).
  - Lockfile only includes TypeScript and Prettier (root dev tools).
  - No environment variable requirements observable (no `.env`, no code reading them), though a DB connection string would normally be required for the described stack.
- Dependency install succeeded, but **the app cannot start** — there is no application code to run.
- Chosen path: user should re-import from Replit ensuring `artifacts/`, `lib/`, and `scripts/` are included (likely excluded as hidden/empty during export). No code will be written to work around the gap.
- Explicit user constraint for this project: inspect before modifying; no redesigns or rewrites until the project is verified.

## Open questions & assumptions

- Will the re-export/re-import include the missing directories, or is another transfer method needed?
- Expected required env vars (assumed once code arrives): PostgreSQL connection string; possibly others for the Express API — to be confirmed from actual source.
- Exact run/start command is unknown until entry point exists (root configs reference packages under `artifacts/`, `lib/`, `scripts/`).