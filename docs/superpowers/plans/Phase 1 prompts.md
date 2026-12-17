Analyzed SKILL.md:L1-154
Ran check current git state and Task 1 progress
Ran get exact plan line ranges and Task 1 commit summary
Analyzed progress.md:L1-35
Analyzed types.ts:L1-57
Analyzed task-1-report.md:L1-60

Good news: **Task 1 actually completed and committed cleanly** on `feat/personal-portal` (`1193817`, 101/101 tests passing, clean working tree), so you start directly at **Task 2**. Run each prompt below in a **fresh chat** (Native in-session execution instead of per-task subagent loops) to cut quota burn by ~65–75%.

### Model & Effort
- **Surface:** Antigravity App
- **Agent:** Main Agent *(verify in the bottom-left Agent selector so a restricted subagent like `hydrogen-executor` isn't left active)*
- **Primary:**
  - **Prompt A (Phase 1 Remainder — Tasks 2–3):** **Gemini 4 Hydrogen** (`Medium`)
  - **Prompt B (Phase 2 — Auth & `/hub` Shell — Tasks 4–5):** **Orchestrator (Neon)** *(App: Planner `Gemini 4 Neon (Medium)` + Executor `Gemini 4 Hydrogen`)*
  - **Prompt C (Phase 3 — Neon DB, CMS & Vault — Tasks 6–8):** **Orchestrator (Neon)** *(App: Planner `Gemini 4 Neon (Medium)` + Executor `Gemini 4 Hydrogen`)*
  - **Prompt D (Phase 4 — GitHub Actions Console & Audit — Tasks 9–10):** **Orchestrator (Neon)** *(App: Planner `Gemini 4 Neon (High)` + Executor `Gemini 4 Hydrogen`)*
- **Low-Quota Fallback** *(separate Claude quota pool if Gemini `/usage` is tight)*:
  - **Prompt A:** **Claude Sonnet 5.5** (`Medium`)
  - **Prompt B / C:** **Claude Sonnet 5.5** (`High`)
  - **Prompt D:** **Orchestrator (Claude Opus 5.5 + Sonnet 5.5)** or **Claude Sonnet 5.5** (`High`)

### Quota & Scope Rationale
Splitting into four single-phase fresh chats running natively (without per-task subagent implementer/reviewer loops) eliminates ~18 extra subagent contexts and prevents coordinator context bloat. Task 2–3 is well-scoped UI/loader wiring that runs cheaply on **Gemini 4 Hydrogen (`Medium`)**, while Phases 2–4 touch auth boundaries, database adapters, and GitHub dispatch security where **Orchestrator (Neon)** keeps planning sharp and delegates edits to Hydrogen.

### Prompt A — Phase 1 Remainder (Tasks 2–3: Public Showcase & Demo Routes)
```text
Execute Phase 1 remainder (Tasks 2 and 3 only) natively in this session—do NOT use subagent-driven-development or spawn implementer/reviewer subagents. Do not touch Phases 2–4.

Branch & State: `feat/personal-portal` (HEAD `1193817` already completed Task 1 with 101/101 tests passing).
Spec scope: Read ONLY lines 225-356 of `docs/superpowers/plans/2026-12-06-personal-portal-plan.md` plus `src/lib/portal/types.ts` and `src/lib/portal/fallback-seed.ts`; skip all other phases and already-loaded rule files (AGENTS.md / GEMINI.md).

Objective: Implement the showcase data loader (`getPublishedShowcaseData`, `getPublishedProjectBySlug`), add backward-compatible optional composition props (`hideNav`, `projectsSlot`, `heroOverride`) to `PortfolioView`/`HeroSection`, move Folio `<Workspace />` intact to `/demos/folio` with a back link in `TopBar`, and ship the unified public showcase at `/` plus `/demos/[slug]` (`notFound()` for unknown/unpublished slugs, `https:`-only sandboxed iframe).

Locked prior-phase contracts (do not alter):
- `src/lib/portal/types.ts`: `PortalProject`, `ShowcaseSettings`, `PublishedShowcaseData`, `DemoMode`, `ProjectStatus`
- `src/lib/portal/validation.ts`: `isSafeHttpUrl`, `isValidSlug`, `validateProjectInput`
- `src/lib/portal/fallback-seed.ts`: `FALLBACK_SHOWCASE_DATA`

Target files:
- Create: `src/lib/server/showcase-data.ts`, `src/lib/server/showcase-data.test.ts`, `src/components/portal/projects-grid.tsx`, `src/components/portal/portal-showcase.tsx`, `src/components/portal/demo-viewer.tsx`, `src/app/demos/folio/page.tsx`, `src/app/demos/[slug]/page.tsx`
- Modify: `src/components/portfolio/hero-section.tsx`, `src/components/portfolio/portfolio-view.tsx`, `src/components/workspace/top-bar.tsx`, `src/app/page.tsx`

Out of scope: Auth.js, `/hub/*`, `src/proxy.ts`, Drizzle/Neon DB, GitHub APIs, or modifying `src/parser/` or `src/storage/`.

Workflow: Follow TDD for Task 2 (`showcase-data.test.ts` RED -> GREEN), commit Task 2 and Task 3 cleanly on `feat/personal-portal`.

Verification (run fresh after final edit; apply verification-before-completion):
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`
Escalation: STOP after 2 consecutive failures on the same verification gate and escalate to neon-architect / Gemini 4 Neon with exact commands and verbatim stderr.
```

### Prompt B — Phase 2 (Tasks 4–5: Single-Owner Auth & Protected `/hub` Shell)
```text
Execute Phase 2 (Tasks 4 and 5 only) natively in this session—do NOT spawn per-task subagent loops. Do not touch Phases 3–4.

Branch: `feat/personal-portal` (after Phase 1 commits).
Spec scope: Read ONLY lines 357-485 of `docs/superpowers/plans/2026-12-06-personal-portal-plan.md` and `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`; skip all other phases and already-loaded rule files (AGENTS.md / GEMINI.md).

Objective: Install `next-auth@beta` and `server-only`, add a Vitest `server-only` stub alias, implement fail-closed single-owner GitHub OAuth (`scope: "read:user"`, strict `ALLOWED_GITHUB_ID` verification), add Next.js 16 `src/proxy.ts` (`matcher: ["/hub/:path*"]`), `/login` (open-redirect-safe `callbackUrl` restricted to `/hub`), and the server-guarded `/hub` layout + overview shell.

Locked prior-phase contracts (do not alter):
- `src/lib/server/showcase-data.ts`: `getPublishedShowcaseData()`
- `.gitignore`: already allows `!.env.example`

Target files:
- Create: `.env.example`, `src/test/server-only-stub.ts`, `src/lib/server/auth-policy.ts`, `src/lib/server/auth-policy.test.ts`, `src/lib/server/auth.ts`, `src/lib/server/auth-guard.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/proxy.ts`, `src/app/login/page.tsx`, `src/components/hub/hub-nav.tsx`, `src/app/hub/layout.tsx`, `src/app/hub/page.tsx`
- Modify: `package.json`, `vitest.config.mts`

Out of scope: Drizzle/Neon DB, `/api/hub/*` CRUD endpoints, `/hub/projects`, `/hub/vault`, `/hub/workflows`, or modifying `src/parser/` or `src/storage/`.

Workflow: Follow TDD for `auth-policy.test.ts` (verify fail-closed on unset/blank `ALLOWED_GITHUB_ID`, `401` unauthenticated, `403` non-owner), commit Tasks 4 and 5 cleanly.

Verification (run fresh after final edit; apply verification-before-completion):
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`
Escalation: STOP after 2 consecutive failures on the same verification gate and escalate to neon-architect / Gemini 4 Neon with exact commands and verbatim stderr.
```

### Prompt C — Phase 3 (Tasks 6–8: Neon DB, Remote Storage, Live CMS & Vault)
```text
Execute Phase 3 (Tasks 6, 7, and 8 only) natively in this session—do NOT spawn per-task subagent loops. Do not touch Phase 4.

Branch: `feat/personal-portal` (after Phase 2 commits).
Spec scope: Read ONLY lines 486-642 of `docs/superpowers/plans/2026-12-06-personal-portal-plan.md` plus `src/storage/documents.ts` and `src/storage/repository.test.ts`; skip all other phases and already-loaded rule files (AGENTS.md / GEMINI.md).

Objective: Add Neon Postgres + Drizzle ORM (`documents`, `portal_settings`, `projects`, `vault_links`) with zero-DB fallback preserved, implement pure `createRemoteRepository()` (`kind: "remote"`) passing the shared `DocumentRepository` contract suite in `src/storage/repository.test.ts`, add owner-guarded `/api/hub/{projects,documents,publish,vault}` routes (returning `401`/`403` unauthorized and `503` when `DATABASE_URL` is unset), and build `/hub/projects` (CMS + standalone cloud Résumé Manager + one-click browser IndexedDB draft importer) and `/hub/vault`.

Locked prior-phase contracts (do not alter):
- `src/lib/server/auth-guard.ts`: `requireOwnerPageSession()`, `requireOwnerApiSession()`
- `src/lib/portal/validation.ts`: `validateProjectInput`, `validateVaultLinkInput`, `validatePublishSettingsInput`
- `src/storage/` purity: zero React, DOM, or Next.js imports in `src/storage/documents.ts` and `src/storage/remote.ts`.

Target files:
- Create: `drizzle.config.ts`, `src/lib/server/db/schema.ts`, `src/lib/server/db/client.ts`, `src/lib/server/db/portal-store.ts`, `src/storage/remote.ts`, `src/app/api/hub/{projects,projects/[id],documents,documents/[id],documents/active,publish,vault,vault/[id]}/route.ts`, `src/app/api/hub/hub-routes.test.ts`, `src/components/hub/{projects-cms,resume-manager,vault-manager}.tsx`, `src/app/hub/{projects,vault}/page.tsx`
- Modify: `package.json`, `src/storage/documents.ts`, `src/storage/repository.test.ts`, `src/lib/server/showcase-data.ts`

Out of scope: GitHub Actions API client, `/api/hub/workflows/*`, `/hub/workflows`, or modifying Folio's local `<Workspace />` store (`src/store/`).

Workflow: Follow TDD for Task 6 (`repository.test.ts` remote contract) and Task 7 (`hub-routes.test.ts` auth/503/validation), commit Tasks 6, 7, and 8 cleanly.

Verification (run fresh after final edit; apply verification-before-completion):
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`
Escalation: STOP after 2 consecutive failures on the same verification gate and escalate to neon-architect / Gemini 4 Neon with exact commands and verbatim stderr.
```

### Prompt D — Phase 4 (Tasks 9–10: GitHub Actions Console & Final Security Audit)
```text
Execute Phase 4 (Tasks 9 and 10) natively in this session, then run ONE final read-only `portal-security-reviewer` pass against the full `feat/personal-portal` diff.

Branch: `feat/personal-portal` (after Phase 3 commits).
Spec scope: Read ONLY lines 643-815 of `docs/superpowers/plans/2026-12-06-personal-portal-plan.md`; skip all other phases and already-loaded rule files (AGENTS.md / GEMINI.md).

Objective: Implement the allowlisted server-only GitHub Actions client (`GITHUB_WORKFLOW_TOKEN` + `GITHUB_ALLOWED_REPOS`, `8000ms` timeout, zero token leakage, strict `ref`/`workflowId`/`runId` validation), add owner-guarded `/api/hub/workflows`, `/api/hub/workflows/runs/[runId]/jobs` (lazy drill-down), and `/api/hub/workflows/dispatch`, build `/hub/workflows`, update `/hub/page.tsx` + `README.md`, and complete release verification.

Locked prior-phase contracts (do not alter):
- `src/lib/server/auth-guard.ts`: `requireOwnerPageSession()`, `requireOwnerApiSession()`
- `.env.example`: `GITHUB_WORKFLOW_TOKEN`, `GITHUB_ALLOWED_REPOS`

Target files:
- Create: `src/lib/server/github.ts`, `src/lib/server/github.test.ts`, `src/app/api/hub/workflows/route.ts`, `src/app/api/hub/workflows/runs/[runId]/jobs/route.ts`, `src/app/api/hub/workflows/dispatch/route.ts`, `src/components/hub/workflows-console.tsx`, `src/app/hub/workflows/page.tsx`
- Modify: `src/app/hub/page.tsx`, `README.md`

Out of scope: Modifying `src/parser/`, `src/storage/`, or public `/` routes.

Workflow: Follow TDD for `github.test.ts` (403 allowlist bypass, 400 invalid ref/workflowId, job/step parse, zero token leakage on error), commit Tasks 9 and 10, invoke `portal-security-reviewer` once on `8ee8547..HEAD`, fix any Critical/High findings, and remove `.superpowers/sdd/personal-portal` scratch files when clean.

Verification (run fresh after final edit; apply verification-before-completion):
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`
- `python ~/.gemini/config/plugins/five-layer-os/scripts/audit-context-budget.py --workspace . --strict`
Escalation: STOP after 2 consecutive failures on the same verification gate and escalate to neon-architect / Gemini 4 Neon with exact commands and verbatim stderr.
```