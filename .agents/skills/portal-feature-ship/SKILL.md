---
name: portal-feature-ship
description: >-
  End-to-end workflow for shipping a new public showcase section, interactive
  project demo, or authenticated remote workflow integration in the Folio
  personal portal.
---

# Ship a Portal Feature or Integration

Use this skill when adding a new route, project demo, cloud storage adapter, or private `/hub` remote workflow integration.

## Steps
1. **Check Next.js 16 Docs First**:
   - Read the relevant guide in `node_modules/next/dist/docs/` before writing App Router routes, `proxy.ts`/middleware, caching, or Server Actions.
2. **Classify Public vs. Private Surface**:
   - **Public showcase (`/`, `/projects/*`, `/demos/*`)**: Read-only or sandboxed interactive demos using published data. Never import server secrets or private hub queries into client bundles.
   - **Private hub (`/hub/*`, `/api/hub/*`)**: Enforce single-user authentication and owner ID allowlisting on the server for every page, action, and route handler.
3. **Preserve Core Boundaries**:
   - Keep `src/parser/` pure TypeScript (zero React/DOM imports).
   - Route document persistence through `DocumentRepository` (`src/storage/documents.ts`) and run shared repository contract tests.
   - Keep third-party API clients (GitHub Actions, Vercel, Cloudflare, Runpod) in server-only modules under `src/lib/server/` with strict input validation and request timeouts.
4. **Add Tests**:
   - Add unit tests in Vitest covering parser/storage logic, auth guard rejection (`401`/`403`), and upstream API error handling.
5. **Run Verification & Security Review**:
   - Execute the `portal-verify` skill (`typecheck`, `lint`, `test`, `build`).
   - For any auth, API route, or env var change, invoke `portal-security-reviewer` (or review against `@portal-release-checklist`) before merging.
