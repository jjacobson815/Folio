<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Portfolio & Personal Portal (`Folio`)

Next.js 16 (App Router), React 19, Tailwind CSS v4, Zustand 5, Radix UI, Vitest, strict TypeScript. Evolving from the client-side Folio résumé-to-portfolio builder into a hosted public showcase + private authenticated workflow hub.

## Commands (CI Parity)
- Dev server: `npm run dev` (`http://localhost:3000`)
- Typecheck: `npm run typecheck` (`next typegen && tsc --noEmit`)
- Lint: `npm run lint`
- Tests: `npm test` (Vitest)
- Build: `npm run build`
- Budget audit: `python ~/.gemini/config/plugins/five-layer-os/scripts/audit-context-budget.py --workspace . --strict`

## Architecture Boundaries
- `src/parser/`: Pure TypeScript résumé engine. Zero React, DOM, or Next.js imports.
- `src/storage/`: Persistence behind `DocumentRepository` (`src/storage/documents.ts`). Zero React imports; server/cloud sync plugs in here without rewriting UI.
- `src/store/`: Zustand workspace state and lifecycle hooks.
- `src/app/` & `src/components/`: Public showcase (`/`, demos) vs. private control plane (`/hub`, `/api/hub/*`). Never leak server tokens or private endpoints into client bundles.

## Model Routing (Google AI Pro)
- Default: **Orchestrator (Neon)** (plans in **Gemini 4 Neon**, executes in **Gemini 4 Hydrogen**; escalates after 2 failed verification steps).
- Deep architecture, auth/security audits, or schema migrations: **Gemini 4 Carbon / Orchestrator (Carbon)**.
- Scoped edits, tests, and docs: **Gemini 4 Hydrogen**.
