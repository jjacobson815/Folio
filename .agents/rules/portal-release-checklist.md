---
trigger: manual
---

# Portal Release & Security Checklist

Run this checklist before deploying portal changes to production:

1. **Auth & Perimeter Audit**:
   - Confirm every `/hub/*` page and `/api/hub/*` route verifies session + single-owner allowlist server-side.
   - Verify unauthenticated requests to private APIs return `401` or `403` with zero private data leakage.
2. **Environment & Secrets Audit**:
   - Confirm no tokens, DB URLs, or private keys appear in `NEXT_PUBLIC_*`, `git diff`, or client bundles.
   - Verify `.env.local` is ignored by `.gitignore` and required production secrets are documented in `.env.example`.
3. **CI Parity Verification**:
   - `npm run typecheck` passes with 0 errors.
   - `npm run lint` passes with 0 errors.
   - `npm test` passes all Vitest suites.
   - `npm run build` succeeds cleanly with zero server/client boundary warnings.
4. **Live Smoke Check**:
   - Public `/` showcase renders cleanly across `minimal`, `brutalist`, and `glass` themes on desktop and mobile viewports.
   - Private `/hub` rejects unauthenticated access and loads remote workflow widgets after login.
