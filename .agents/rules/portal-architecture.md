---
trigger: always_on
---

# Portfolio & Portal Core Invariants

1. **Next.js 16 Docs First**: Before writing new App Router, proxy/middleware, caching, or Server Action code, verify APIs against `node_modules/next/dist/docs/`.
2. **Domain Purity**: Keep `src/parser/` and `src/storage/` free of React, DOM, and Next.js imports so parsing and storage contracts stay fast, deterministic, and unit-testable in Vitest (`node` environment).
3. **Public vs. Private Boundary**: Public showcase routes (`/`, `/demos/*`) must never expose private operational data, tokens, or unauthenticated write paths. Every private hub route (`/hub/*`) and API handler (`/api/hub/*`) must enforce single-user server-side authentication.
4. **No Client Secrets**: Never place API tokens, database URLs, or webhook secrets in `NEXT_PUBLIC_*` env vars or client components.
5. **CI Verification Gate**: Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` before claiming completion.
