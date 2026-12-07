# Personal Hosted Portal & Control Plane (`Folio Portal`) — Design Spec

**Date:** 2026-12-06
**Status:** Draft (pending user approval)
**Repository:** `c:/Users/User/source/repos/portfolio` (Next.js 16, React 19, Tailwind CSS v4, Zustand 5, Radix UI, Vitest, strict TypeScript)

---

## 1. Intent & Why

Evolve the existing client-side Folio résumé-to-portfolio builder into a hosted, \$0/month personal online portal with two strictly separated surfaces:

1. **Public Showcase (`/`, `/demos/folio`, `/demos/[slug]`)** — A cohesive public-facing portfolio and consolidated project/demo directory that visitors can browse and test live (preserving Folio itself as the flagship interactive demo at `/demos/folio`).
2. **Private Control Plane (`/hub/*`, `/api/hub/*`)** — A single-owner authenticated workspace for checking and triggering GitHub Actions workflows remotely, managing/publishing projects and résumé snapshots live without redeploying, and accessing categorized links to cloud tools and private Tailscale/Cloudflare Tunnel services.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Unified Public Showcase at `/`:** Render the published résumé/portfolio (reusing Folio's `minimal`, `brutalist`, and `glass` themes and `[data-theme]` CSS tokens) alongside a curated Projects & Interactive Demos showcase with tags, live status, and demo launchers.
- **Preserve Folio Intact at `/demos/folio`:** Keep the full existing dual-pane résumé editor, PDF/DOCX import, IndexedDB/memory persistence, and live preview working identically at `/demos/folio`.
- **Interactive Demo Pages at `/demos/[slug]`:** Support three demo modes (`internal` Next.js route, sandboxed `iframe` embed for `https:` URLs, or `external` launch card) with case-study summary, stack tags, and source/live links.
- **Strict Single-Owner Auth:** Protect all `/hub/*` pages and `/api/hub/*` routes with Auth.js GitHub OAuth allowlisting **only** `ALLOWED_GITHUB_ID`, enforced server-side on every page, Server Action, and Route Handler (fail closed with `401`/`403`).
- **Least-Privilege GitHub Workflow Console (`/hub/workflows`):** View recent GitHub Actions runs across allowlisted repositories, inspect job/step statuses, and trigger `workflow_dispatch` runs using a dedicated server-only fine-grained PAT (`GITHUB_WORKFLOW_TOKEN`) separate from OAuth login scopes.
- **Live CMS & Cloud Persistence (`/hub/projects`, `/hub/vault`):** Store synced Folio documents, published showcase pointer, project catalog, and private quick-access vault links in Neon Postgres (free tier, Drizzle ORM), with a deterministic local fallback seed so `/` works smoothly even before `DATABASE_URL` is configured.
- **Zero-Cost Hosting & CI Parity:** Deploy cleanly to Vercel Hobby (`$0/month`), keeping `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` green at every phase.

### Non-Goals
- Multi-tenant accounts, public user registration, or team RBAC.
- Hosting arbitrary third-party backend apps inside this repo (other projects are linked or embedded via `iframe`/URL).
- Exposing raw home-network ports directly to the public internet (local services are accessed via Tailscale or Cloudflare Tunnel URLs stored in the private Vault).
- Paid SaaS dependencies, managed queues, or WebSocket servers.

### Anti-Goals (Failure Conditions Even If Features Work)
- Any private `/hub` data, vault URL, GitHub token, or `DATABASE_URL` leaking into public pages, RSC payloads, `NEXT_PUBLIC_*` env vars, or client bundles.
- Relying only on `src/proxy.ts` or client-side redirects for authorization without server-side session + owner-ID verification in every route/handler.
- Breaking `src/parser/` or `src/storage/` domain purity (introducing React, DOM, or Next.js imports into either folder).
- Breaking existing Folio builder tests (`97` passing Vitest tests) or degrading editor typing responsiveness.

---

## 3. Technical Constraints

- **Framework:** Next.js `16.4.6` App Router (`src/proxy.ts` instead of deprecated `middleware.ts`; async `params`/`searchParams` in dynamic pages/routes).
- **Runtime & Styling:** React `19.2.8`, Tailwind CSS v4 (`@theme inline` + `[data-theme]` tokens in `src/app/globals.css`), Radix UI primitives, Lucide icons.
- **Testing:** Vitest `5.x` in `node` environment (`vitest.config.mts`). All pure domain modules, auth guards, validators, repository adapters, and API route handlers must be unit-testable in Vitest without needing a live Postgres or GitHub network connection.
- **Budget & Hosting:** \$0/month free tiers only — Vercel Hobby, Neon Free Postgres, GitHub OAuth App + Fine-Grained PAT.
- **Domain Boundaries:**
  - `src/parser/` — Pure TypeScript only; zero React/DOM/Next.js imports.
  - `src/storage/` — Pure TypeScript behind `DocumentRepository` (`src/storage/documents.ts`); zero React/Next.js imports.
  - `src/lib/server/` — Server-only modules (`import "server-only"`), DB client, auth helpers, GitHub API client.

---

## 4. Approaches Considered & Decisions Made

All five architectural branches were resolved in the `/grill-me` design interview:

| Branch | Alternatives Considered | Picked Approach & Rationale |
| :--- | :--- | :--- |
| **1. Hosting & Auth** | (a) Vercel + Auth.js GitHub OAuth + owner ID allowlist; (b) Vercel + Supabase Auth/DB; (c) Cloudflare Workers + CF Access; (d) Self-hosted VPS | **Vercel Hobby + Auth.js (GitHub OAuth) with strict single-owner `ALLOWED_GITHUB_ID` allowlist.** Zero-ops Next.js 16 support, JWT sessions work cleanly without coupling auth to a specific DB vendor, and single-ID allowlist is auditable in one helper. |
| **2. Persistence** | (a) Neon Postgres (Drizzle) behind `DocumentRepository` + local fallback seed; (b) Zero-DB Git files; (c) Hybrid Git + Neon; (d) Turso libSQL | **Neon Postgres (free tier, Drizzle ORM) behind `DocumentRepository` + local fallback seed.** Enables editing/publishing projects, résumés, and vault links remotely from `/hub` without pushing git commits, while local dev and CI builds work cleanly even when `DATABASE_URL` is unset. |
| **3. Public Showcase (`/`)** | (a) Unified Showcase at `/` + Folio at `/demos/folio` + `/demos/[slug]`; (b) Multi-page `/projects` + `/resume`; (c) Upgraded `PortfolioView` only; (d) Bento app-launcher grid | **Unified Showcase at `/` + Folio preserved at `/demos/folio` + `/demos/[slug]` detail/embed pages.** Visitors immediately see your portfolio and interactive demos on one cohesive themed page, Folio stays 100% functional as a flagship demo, and other projects get dedicated interactive views. |
| **4. Private `/hub` Scope** | (a) Full Personal Control Plane (GitHub Actions + triggers + Live CMS + Quick-Access Vault); (b) + Signed Webhooks; (c) GitHub + CMS only; (d) Read-only monitor | **Full Personal Control Plane v1:** GitHub Actions monitor & `workflow_dispatch` triggers, Live Project & Portfolio CMS publishing to `/`, and a Private Quick-Access Vault for cloud tools and Tailscale/Cloudflare Tunnel endpoints. |
| **5. Security & Rollout** | (a) Least-privilege token split + 4-phase rollout (Showcase → Auth → DB/CMS/Vault → Workflows); (b) + Cloudflare Access header hook; (c) Auth-first; (d) Single broad OAuth token | **Least-privilege split (`read:user` OAuth + scoped `GITHUB_WORKFLOW_TOKEN` + `GITHUB_ALLOWED_REPOS`) with 4 independently deployable phases.** Minimizes blast radius if a session cookie were ever exposed and delivers usable value at each phase. |

---

## 5. System Architecture & Data Design

### 5.1 Route Map

| Route | Visibility | Responsibility |
| :--- | :--- | :--- |
| `/` | Public | Unified Showcase: single Portal Chrome header (brand, section anchors, theme switcher `minimal`/`brutalist`/`glass`, link to `/demos/folio`, subtle `/hub` lock link) composing `<PortfolioView hideNav projectsSlot={...} heroOverride={...} />` so CMS `PortalProject`s replace `resume.projects` when non-empty (zero duplicate nav or duplicate projects section) and `ShowcaseSettings.heroHeadline`/`heroSubheadline` optionally override `HeroSection`. |
| `/demos/folio` | Public | Existing Folio résumé-to-portfolio `<Workspace />` preserved intact (browser-local IndexedDB/memory), with a compact "← Portal" back link in `TopBar`. |
| `/demos/[slug]` | Public | Project detail & interactive demo viewer: metadata, stack badges, status pill, source/live links, and sandboxed `<iframe>` embed (when `demoMode === "iframe"`) or direct launcher (`internal`/`external`). Returns `notFound()` for unknown/unpublished slugs. |
| `/login` | Public | Minimal owner sign-in page with "Sign in with GitHub" button and clean error state (`AccessDenied` for non-owner accounts). |
| `/api/auth/[...nextauth]` | Public (Auth.js) | Auth.js v5 GET/POST route handlers for GitHub OAuth flow. |
| `/hub` | Private (Owner) | Control plane overview: quick metrics (published project count, vault link count, recent workflow status summary, DB connection state) and navigation cards to Projects, Workflows, and Vault. |
| `/hub/projects` | Private (Owner) | Live CMS: (1) create/edit/reorder/publish/unpublish showcase projects & demos; (2) standalone cloud Résumé Manager (create/edit/delete raw Markdown/JSON/text documents with live `parseResume()` stats preview, plus a one-click **"Import from local Folio drafts"** action reading the browser's `IndexedDbDocumentRepository`); and (3) Showcase Settings form (`publishedDocumentId`, `defaultTheme`, `heroHeadline`, `heroSubheadline`). |
| `/hub/vault` | Private (Owner) | Private Quick-Access Vault: categorized bookmarks (Cloud Tools, Repos, Local/Tailscale/Tunnel Services) with add/edit/delete, tag filtering, and safe external launch. |
| `/hub/workflows` | Private (Owner) | Remote GitHub Actions console: filter by allowlisted repo, inspect latest workflow runs (status, conclusion, branch, actor, duration, GitHub URL), expand any run row for lazy-loaded job/step status drill-down, refresh, and trigger `workflow_dispatch` runs with ref & optional JSON inputs. |
| `/api/hub/projects` & `/api/hub/projects/[id]` | Private (Owner) | CRUD endpoints for showcase projects (`GET`, `POST`, `PATCH`, `DELETE`). |
| `/api/hub/documents` & `/api/hub/documents/[id]` | Private (Owner) | Remote `DocumentRepository` backing endpoints (`GET` list/item, `PUT` upsert, `DELETE`, plus `GET`/`PUT` `/api/hub/documents/active` for `getActiveId`/`setActiveId`), plus `/api/hub/publish` (`PATCH` `publishedDocumentId`, `defaultTheme`, `heroHeadline`, `heroSubheadline`). |
| `/api/hub/vault` & `/api/hub/vault/[id]` | Private (Owner) | CRUD endpoints for private vault links (`GET`, `POST`, `PATCH`, `DELETE`). |
| `/api/hub/workflows`, `/api/hub/workflows/runs/[runId]/jobs` & `/api/hub/workflows/dispatch` | Private (Owner) | `GET` recent runs & workflows for allowlisted repos; `GET` lazy-loaded jobs & steps for a specific run (`?repo=owner/repo`); `POST` validated `workflow_dispatch` trigger. |

### 5.2 Core Domain Types (`src/lib/portal/types.ts`)

Pure TypeScript contracts shared across public showcase, CMS, fallback seed, and Drizzle schema:

- **`DemoMode`**: `"internal" | "iframe" | "external"`
- **`ProjectStatus`**: `"live" | "beta" | "wip" | "archived"`
- **`PortalProject`**:
  - `id: string`, `slug: string` (URL-safe lowercase `^[a-z0-9-]+$`), `title: string`, `tagline: string`, `description: string`
  - `demoMode: DemoMode`, `demoUrl: string` (validated: relative `/...` for `internal`, `https://...` for `iframe`/`external`), `repoUrl: string` (optional `https://...`)
  - `tags: string[]`, `status: ProjectStatus`, `featured: boolean`, `published: boolean`, `sortOrder: number`
  - `createdAt: number`, `updatedAt: number`
- **`VaultCategory`**: `"cloud" | "workflow" | "homelab" | "tool"`
- **`VaultLink`**:
  - `id: string`, `title: string`, `url: string` (`https://` or `http://` for Tailscale/LAN links only), `category: VaultCategory`, `notes: string`, `sortOrder: number`, `createdAt: number`, `updatedAt: number`
- **`ShowcaseSettings`**:
  - `publishedDocumentId: string | null`, `defaultTheme: ThemeId`, `heroHeadline: string`, `heroSubheadline: string`, `updatedAt: number`
- **`PublishedShowcaseData`**:
  - `source: "database" | "fallback"`, `settings: ShowcaseSettings`, `resumeSource: string`, `projects: PortalProject[]`

### 5.3 Database Schema (Neon Postgres + Drizzle ORM — `src/lib/server/db/schema.ts`)

Four compact tables using `drizzle-orm/pg-core` + `@neondatabase/serverless` HTTP driver:

1. **`documents`**: `id` (text PK), `title` (text), `name` (text), `source` (text), `format_preference` (text), `is_active` (boolean), `created_at` (bigint mode number), `updated_at` (bigint mode number). Maps 1:1 to `DocumentRecord` in `src/storage/documents.ts`.
2. **`portal_settings`**: `id` (text PK, singleton `"default"`), `published_document_id` (text nullable), `default_theme` (text), `hero_headline` (text), `hero_subheadline` (text), `updated_at` (bigint mode number).
3. **`projects`**: `id` (text PK), `slug` (text unique), `title` (text), `tagline` (text), `description` (text), `demo_mode` (text), `demo_url` (text), `repo_url` (text), `tags_json` (jsonb `string[]`), `status` (text), `featured` (boolean), `published` (boolean), `sort_order` (integer), `created_at` (bigint), `updated_at` (bigint).
4. **`vault_links`**: `id` (text PK), `title` (text), `url` (text), `category` (text), `notes` (text), `sort_order` (integer), `created_at` (bigint), `updated_at` (bigint).

**Fallback & Local Dev Behavior:**
- `isDatabaseConfigured()` checks `Boolean(process.env.DATABASE_URL?.trim())`.
- Public data loader (`getPublishedShowcaseData()`) reads from Neon when configured and falls back cleanly to `FALLBACK_SHOWCASE_DATA` (`src/lib/portal/fallback-seed.ts`, featuring Folio at `/demos/folio` and the existing Markdown sample résumé) when `DATABASE_URL` is unset or empty.
- Private `/api/hub/*` persistence routes return `503 Service Unavailable` with `{ error: "Database not configured. Set DATABASE_URL to enable persistence." }` if called without `DATABASE_URL` (read endpoints for `/hub` still render an actionable setup banner instead of crashing).

### 5.4 Storage Boundary Extension (`src/storage/`)

- Extend `DocumentRepository["kind"]` in `src/storage/documents.ts` from `"indexeddb" | "memory"` to `"indexeddb" | "memory" | "remote"`.
- Add `RemoteDocumentRepository` (`src/storage/remote.ts`, zero React/Next imports, accepts injectable `fetch` for Vitest contract tests) talking to `/api/hub/documents`.
- Keep `/demos/folio` using browser-local `IndexedDbDocumentRepository` / `MemoryDocumentRepository` untouched (zero regressions to `src/store/workspace.ts` or the 97 existing tests); `/hub/projects` includes a standalone cloud Résumé Manager backed by `RemoteDocumentRepository` plus a one-click "Import from local Folio drafts" utility that copies chosen documents from the browser's `IndexedDbDocumentRepository` into Neon Postgres.

### 5.4.1 Builder-Check Architectural Calls (Resolved)
1. **Cloud Résumé Authoring (`Builder Call`):** Keep `<Workspace />` (`/demos/folio`) strictly local-only; author/edit/publish cloud résumés inside `/hub/projects` via a standalone form + `parseResume()` live diagnostic badge + one-click browser IndexedDB draft importer.
2. **Unified Showcase Composition (`Builder Call`):** Extend `PortfolioView` with optional backward-compatible props (`hideNav`, `projectsSlot`, `heroOverride`). On `/`, Portal Chrome owns the single sticky nav, CMS `PortalProject`s replace `resume.projects` when non-empty (falling back to `resume.projects` if empty), and `ShowcaseSettings` (`publishedDocumentId`, `defaultTheme`, `heroHeadline`, `heroSubheadline`) is updated atomically via `PATCH /api/hub/publish`.
3. **Job/Step Inspection (`Builder Call`):** Keep `GET /api/hub/workflows` run-level only (fast, no N+1 fan-out) and add a lazy-loaded drill-down endpoint `GET /api/hub/workflows/runs/[runId]/jobs?repo=owner/repo` triggered only when the user expands a run row.

### 5.5 Security Architecture

1. **Authentication (`src/lib/server/auth.ts`):**
   - Auth.js v5 (`next-auth@beta` or current v5 stable compatible with Next.js 16) configured with GitHub provider requesting **only** `scope: "read:user"`.
   - `signIn` callback checks `String(profile?.id) === process.env.ALLOWED_GITHUB_ID?.trim()` (strict fail-closed: if `ALLOWED_GITHUB_ID` is unset or empty, **all** logins are denied!).
   - JWT strategy (`session: { strategy: "jwt" }`) stores `githubId` on the signed token.
2. **Dual-Layer Authorization (`src/proxy.ts` + `src/lib/server/auth-guard.ts`):**
   - `src/proxy.ts` (`matcher: ["/hub/:path*"]`) redirects unauthenticated page navigations to `/login?callbackUrl=...`.
   - Every `/hub/*` Server Component calls `await requireOwnerPageSession()` (redirects to `/login` if missing/non-owner).
   - Every `/api/hub/*` Route Handler calls `await requireOwnerApiSession()` and returns `401 Unauthorized` (no session) or `403 Forbidden` (mismatched `githubId` or missing `ALLOWED_GITHUB_ID`) before touching DB or upstream APIs.
3. **GitHub Actions Client (`src/lib/server/github.ts`):**
   - Uses `GITHUB_WORKFLOW_TOKEN` (fine-grained PAT) and parses `GITHUB_ALLOWED_REPOS` (comma-separated `owner/repo` list, e.g., `jjacobson815/Folio`).
   - Any request referencing a repo not in `GITHUB_ALLOWED_REPOS` is rejected with `403` before making an outbound HTTP call.
   - All `fetch` calls enforce an `8000ms` `AbortSignal.timeout`, explicit GitHub API version header (`X-GitHub-Api-Version: 2022-11-28`), input validation (strict workflow ID / branch ref regex), and sanitized error responses (never echoing tokens or raw upstream stack traces).
4. **URL & Embed Validation (`src/lib/portal/validation.ts`):**
   - Pure validator helpers rejecting `javascript:`, `data:`, and `vbscript:` URLs everywhere.
   - Public demo `iframe` embeds require `https://` URLs and render with restrictive `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"` and `referrerPolicy="no-referrer"`.
5. **Environment Contract (`.env.example`):**
   - `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `ALLOWED_GITHUB_ID`
   - `DATABASE_URL`
   - `GITHUB_WORKFLOW_TOKEN`, `GITHUB_ALLOWED_REPOS`
   - Zero `NEXT_PUBLIC_*` secrets.

---

## 6. Four-Phase Rollout

1. **Phase 1 — Public Showcase & Demo Routes:** Pure portal types/validators, deterministic fallback seed, unified themed showcase at `/`, Folio moved intact to `/demos/folio` (with back link), and `/demos/[slug]` interactive viewer. Fully deployable to Vercel immediately.
2. **Phase 2 — Single-Owner Auth & Protected `/hub` Shell:** Auth.js v5 GitHub OAuth (`read:user`), strict `ALLOWED_GITHUB_ID` allowlist, `src/proxy.ts`, `requireOwnerPageSession`/`requireOwnerApiSession` guards, `/login`, protected `/hub` layout/overview, and unit tests proving fail-closed `401`/`403` behavior.
3. **Phase 3 — Neon Postgres, Drizzle Schema, Live CMS & Quick-Access Vault:** Drizzle schema + Neon HTTP client, `RemoteDocumentRepository` passing shared `DocumentRepository` contract tests, `/api/hub/projects`, `/api/hub/documents`, `/api/hub/publish`, `/api/hub/vault`, and `/hub/projects` + `/hub/vault` UIs with live publishing to `/`.
4. **Phase 4 — GitHub Actions Remote Console & Release Hardening:** Server-only GitHub Actions client with `GITHUB_ALLOWED_REPOS` allowlist, `/api/hub/workflows` + `/api/hub/workflows/dispatch`, `/hub/workflows` UI (run monitor + `workflow_dispatch` modal), `.env.example`, full CI verification, and `portal-security-reviewer` + `@portal-release-checklist` sign-off.

---

## 7. Left to the Builder

- Exact visual layout polish, spacing, and micro-interactions within the existing `minimal`, `brutalist`, and `glass` `[data-theme]` design tokens.
- Choice of Drizzle migration workflow (`drizzle-kit push` vs versioned SQL migrations in `drizzle/`).
- Exact copy of default fallback seed projects beyond Folio itself (editable immediately from `/hub/projects` once Neon is connected).
- Pagination limits and client polling/manual-refresh ergonomics in `/hub/workflows`.
