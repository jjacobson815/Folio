# Folio Personal Portal

[![Live Showcase](https://img.shields.io/badge/Live_Showcase-folio--delta--pearl.vercel.app-000000?logo=vercel&logoColor=white)](https://folio-delta-pearl.vercel.app)
[![CI](https://github.com/jjacobson815/Folio/actions/workflows/ci.yml/badge.svg)](https://github.com/jjacobson815/Folio/actions/workflows/ci.yml)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](#structure)
[![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](#structure)

**Live URL:** https://folio-delta-pearl.vercel.app · **Interactive Sandbox:** https://folio-delta-pearl.vercel.app/demos/folio

A hosted personal portfolio showcase paired with the interactive **Folio** résumé-to-portfolio builder and an owner-only private operations hub. Personal résumé documents are stored exclusively in runtime Neon Postgres storage (never committed to Git).

Built with Next.js 16 (App Router), React 19, Tailwind CSS v4, Zustand 5, Radix UI, Auth.js v5, Drizzle ORM (Neon Postgres), and strict TypeScript.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # parser, storage, auth, API, and GitHub client tests (Vitest)
npm run typecheck && npm run lint && npm run build
```

## Portal Routes

### Public Showcase (Unauthenticated, Read-Only)
- `/` — Published portfolio showcase: hero, live résumé render, and featured project cards across six design systems (`minimal`, `brutalist`, `glass`, `classic`, `craft`, `dossier`). Falls back gracefully to built-in seed data when `DATABASE_URL` is unset.
- `/demos/folio` — Interactive Folio résumé-to-portfolio live editor & preview sandbox (paste Markdown, JSON Resume, or plain text; client-side IndexedDB persistence).
- `/demos/[slug]` — Individual published project detail pages (sandboxed iframe demo, repository link, or interactive showcase preview).

### Private Control Plane (Single-Owner GitHub OAuth)
- `/login` — Owner sign-in via GitHub OAuth (`Auth.js v5`). Non-matching GitHub accounts are rejected fail-closed with `AccessDenied`.
- `/hub` — Control plane overview showing showcase data source, published project count, active theme, and allowlisted GitHub Actions repo count.
- `/hub/projects` — Live Projects CMS, public showcase theme/hero publisher, and server-synced résumé document manager.
- `/hub/workflows` — Remote GitHub Actions console: inspect recent runs, expand lazy-loaded job/step details, and trigger `workflow_dispatch` runs on allowlisted repositories.
- `/hub/vault` — Owner-only quick-launch vault for cloud consoles, homelab dashboards, and operational bookmarks.
- `/api/hub/*` — Owner-guarded API routes (`projects`, `documents`, `publish`, `vault`, `workflows`, `workflows/runs/[runId]/jobs`, `workflows/dispatch`), all enforcing `requireOwnerApiSession()` server-side.

## Local Development (Zero-DB Fallback Mode)

You can run the public site and test suite immediately without Postgres or OAuth secrets:

```bash
npm install
npm run dev
```

- `/` and `/demos/folio` work out of the box using `FALLBACK_SHOWCASE_DATA` and browser IndexedDB.
- `/hub/*` and `/api/hub/*` fail closed until Auth.js v5 + `ALLOWED_GITHUB_ID` are configured.
- `/hub/projects` and `/hub/vault` display setup alerts when `DATABASE_URL` is unset; `/hub/workflows` displays a setup alert when `GITHUB_WORKFLOW_TOKEN` or `GITHUB_ALLOWED_REPOS` is unset.

## Environment & Integrations Setup

Copy `.env.example` to `.env.local` and populate the variables you want to enable:

```bash
# Auth.js v5 (GitHub OAuth — single-owner portal)
AUTH_SECRET=
AUTH_GITHUB_ID=
AUTH_GITHUB_SECRET=
ALLOWED_GITHUB_ID=

# Neon Postgres (Phase 3+)
DATABASE_URL=

# GitHub Actions workflow dispatch (Phase 4+)
GITHUB_WORKFLOW_TOKEN=
GITHUB_ALLOWED_REPOS=
```

### 1. GitHub OAuth App (Single-Owner Hub Auth)
1. Create a GitHub OAuth App under **Settings → Developer settings → OAuth Apps**.
2. Set the **Authorization callback URL** to `http://localhost:3000/api/auth/callback/github` for local dev (and `https://<your-domain>/api/auth/callback/github` for production).
3. Set `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, and a random 32+ byte `AUTH_SECRET` (`openssl rand -base64 32`).
4. Set `ALLOWED_GITHUB_ID` to your numeric GitHub user ID (e.g. `https://api.github.com/users/<username>` → `id`).

### 2. Neon Postgres & Drizzle Schema Push
1. Provision a free-tier Neon Postgres database and copy the pooled connection string into `DATABASE_URL`.
2. Push the Drizzle schema (`src/lib/server/db/schema.ts`):
   ```bash
   npx drizzle-kit push
   ```

### 3. GitHub Actions Fine-Grained PAT (`/hub/workflows`)
1. Create a **Fine-grained personal access token** scoped strictly to the repositories you want to control from `/hub/workflows`.
2. Grant **Repository permissions**:
   - `Actions`: **Read and write**
   - `Metadata`: **Read-only**
3. Set `GITHUB_WORKFLOW_TOKEN` to the token and `GITHUB_ALLOWED_REPOS` to a comma-separated allowlist (for example `jjacobson815/Folio,owner/other-repo`).

## Vercel Hobby Deployment Checklist

1. Connect the repository to Vercel and add all production environment variables (`AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `ALLOWED_GITHUB_ID`, `DATABASE_URL`, `GITHUB_WORKFLOW_TOKEN`, `GITHUB_ALLOWED_REPOS`) to the Vercel project. Never prefix secrets with `NEXT_PUBLIC_`.
2. Update your GitHub OAuth App callback URL (or register a dedicated production OAuth App) to match `https://<your-vercel-domain>/api/auth/callback/github`.
3. Ensure `npx drizzle-kit push` has been run against your production Neon database.
4. Run the local release verification gate before pushing:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
5. After deploy, verify `/` renders across all six themes, `/api/hub/projects` returns `401` unauthenticated, and `/hub` + `/hub/workflows` load after GitHub owner sign-in.

## Structure

```
src/
  app/
    page.tsx                  Public portfolio showcase (/)
    login/                    Single-owner GitHub sign-in page
    demos/folio/              Interactive Folio résumé builder sandbox
    demos/[slug]/             Dynamic published project demo pages
    hub/                      Owner-guarded control plane (layout, overview, projects, workflows, vault)
    api/auth/[...nextauth]/   Auth.js v5 route handlers
    api/hub/                  Owner-guarded API endpoints (projects, documents, publish, vault, workflows)
  parser/         pure TypeScript: raw text → ParseResult (no React, no DOM)
    types.ts        Resume schema + ParseResult / Diagnostic types
    index.ts        parseResume(): detect → JSON or text engine → normalise → stats/score
    detect.ts       format sniffing (JSON / Markdown / plain text) with confidence
    json.ts         tolerant JSON (comments, trailing/missing commas, unquoted keys) + alias mapping
    lines.ts        tokenizer shared by Markdown and plain text (ATX/setext/CAPS/bold/colon headings)
    segment.ts      header zone + typed sections; inline "Skills: …" one-liners; heading inference
    entries.ts      groups a section into entries (headers, prose, bullets, wrapped lines)
    interpret.ts    experience / projects / education / skills / certs / awards / languages
    contact.ts      emails, phones, locations, social profiles, availability
    dates.ts        ranges ("Jan 2020 – Present", "06/2018 – 12/2020", "Summer 2017"), durations
    taxonomy.ts     375 technologies (526 aliases), used to canonicalise and auto-group skills
    normalize.ts    cross-section fallbacks, inferred tech stack, completeness score
    export.ts       parsed résumé → standard JSON Resume
  storage/        persistence behind a DocumentRepository interface (no React)
    documents.ts    DocumentRecord / DocumentSummary, repository interface, record validation
    indexed-db.ts   IndexedDB repository with versioned schema migrations
    memory.ts       tab-lifetime fallback when IndexedDB is blocked or unavailable
    remote.ts       RemoteDocumentRepository backed by /api/hub/documents
    preferences.ts  theme / device / split ratio in localStorage
    recovery.ts     synchronous journal of unsaved edits, replayed after an unload
    legacy.ts       one-time import of the pre-IndexedDB localStorage workspace
  store/          Zustand store (plain state), workspace lifecycle, deferred parse hook, file import
    workspace.ts    boot, autosave, create / switch / rename / delete documents
  components/
    portal/         public showcase sections and demo views
    hub/            private control plane UI (nav, projects CMS, résumé manager, workflows console, vault)
    workspace/      Folio app shell: top bar, theme switcher, export menu, resizable split view
    editor/         document menu, toolbar, textarea (drag & drop, jump-to-line), status bar + parser report
    preview/        device-width frame, live/updating indicator
    portfolio/      the generated site: hero, about, experience, projects, skills, credentials, contact
    ui/             shadcn-style primitives on Radix (button, dialogs, toggle group, dropdown, tooltip)
  lib/
    portal/         domain types, URL/input validators, fallback seed
    server/         Auth.js config, single-owner guards, Drizzle/Neon client & store, GitHub Actions client
    themes.ts       minimal / brutalist / glass / classic / craft / dossier structural theme descriptors
```

## Storage & Themes (Folio Engine)

- **Repository boundary.** The store and components never touch IndexedDB directly; they go through `DocumentRepository` (`storage/documents.ts`). Both IndexedDB (`indexed-db.ts`), in-memory (`memory.ts`), and remote hub (`remote.ts`) implementations share the same repository contract.
- **Autosave & failure modes.** Browser edits are written at most every 500 ms and immediately on `pagehide` via a synchronous recovery journal. If IndexedDB is blocked, the workspace falls back to in-memory documents without hanging.
- **Themes.** Colours, type, radii, borders, shadows and blur are CSS variables keyed by `[data-theme]` in `globals.css`, exposed through `@theme inline`, with `minimal:`, `brutalist:`, `glass:`, `classic:`, `craft:` and `dossier:` custom variants and structural differences read via React 19 `use(PortfolioThemeContext)`.
