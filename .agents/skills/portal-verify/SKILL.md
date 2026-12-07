---
name: portal-verify
description: >-
  Run full CI-parity verification for the Portfolio/Folio Next.js 16 workspace
  (typecheck, lint, Vitest, production build, context budget audit, and diff
  review) before claiming work is complete.
---

# Portal Verification Procedure (CI Parity)

Run this procedure after every non-trivial code or configuration change in this repository. Matches `.github/workflows/ci.yml` plus Five-Layer budget hygiene.

## Steps
1. **Typecheck**:
   ```bash
   npm run typecheck
   ```
   Confirms `next typegen` and `tsc --noEmit` succeed with zero errors.
2. **Lint**:
   ```bash
   npm run lint
   ```
   Confirms ESLint (`eslint-config-next`) passes cleanly.
3. **Unit & Contract Tests**:
   ```bash
   npm test
   ```
   Runs all Vitest suites (`src/parser`, `src/storage`, `src/store`, and API/auth helpers).
4. **Production Build**:
   ```bash
   npm run build
   ```
   Verifies Server/Client boundaries, App Router routes, and Tailwind v4 compilation.
5. **Agent Context Budget Audit** (required whenever `AGENTS.md` or `.agents/` changes):
   ```bash
   python ~/.gemini/config/plugins/five-layer-os/scripts/audit-context-budget.py --workspace . --strict
   ```
6. **Diff & Secret Sanity Check**:
   - Inspect `git status --short` and `git diff --stat`.
   - Confirm zero secrets, `.env.local` entries, or unintended `NEXT_PUBLIC_*` exposures.
7. **Walkthrough Proof**:
   - Record exact commands, exit codes, and observed outcomes in `walkthrough.md` before finishing.
