# Personal Hosted Portal & Control Plane (`Folio Portal`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evolve the client-side Folio résumé builder into a hosted, \$0/month personal online portal featuring a unified public showcase at `/`, Folio preserved intact at `/demos/folio`, interactive demo pages at `/demos/[slug]`, and a single-owner authenticated `/hub` control plane for live CMS publishing, quick-access links, and remote GitHub Actions monitoring/triggers.

**Architecture:** Split the existing Next.js 16 App Router application into a public showcase surface (backed by Neon Postgres via Drizzle ORM with a deterministic local fallback seed) and a private `/hub` + `/api/hub/*` control plane guarded by both Next.js 16 `src/proxy.ts` and server-side Auth.js v5 single-owner GitHub ID verification. Preserve `src/parser/` and `src/storage/` domain purity by extending `DocumentRepository` with a pure `RemoteDocumentRepository` that passes the shared contract suite, while isolating database and least-privilege GitHub Actions API access under `src/lib/server/`.

**Tech Stack:** Next.js 16.4.6 (App Router, `src/proxy.ts`), React 19, TypeScript (strict), Tailwind CSS v4 (`[data-theme]` tokens), Radix UI, Zustand 5, Auth.js v5 (`next-auth@beta`), Drizzle ORM (`drizzle-orm` + `@neondatabase/serverless`), Vitest 5 (`node` env), Vercel Hobby.

**Spec:** `docs/superpowers/specs/2026-12-06-personal-portal-design.md`

## Global Constraints

- Next.js `16.4.6` App Router conventions verified against `node_modules/next/dist/docs/` (`src/proxy.ts` instead of deprecated `middleware.ts`; async `params`/`searchParams`).
- Zero React, DOM, or Next.js imports inside `src/parser/` and `src/storage/`.
- Zero server secrets (`AUTH_SECRET`, `AUTH_GITHUB_SECRET`, `DATABASE_URL`, `GITHUB_WORKFLOW_TOKEN`, `ALLOWED_GITHUB_ID`) in `NEXT_PUBLIC_*` env vars, public RSC payloads, or `"use client"` bundles.
- Every `/hub/*` page and `/api/hub/*` Route Handler must enforce server-side session authentication AND strict single-owner `ALLOWED_GITHUB_ID` allowlisting (fail closed with `401`/`403`).
- Least-privilege GitHub split: Auth.js requests `read:user` only; GitHub Actions reads and `workflow_dispatch` triggers use `GITHUB_WORKFLOW_TOKEN` restricted to `GITHUB_ALLOWED_REPOS`.
- Existing 97 Vitest tests for Folio must continue passing with zero regressions; every phase ends with `npm run typecheck && npm run lint && npm test && npm run build`.
- \$0/month free tiers only (Vercel Hobby, Neon Free Postgres, GitHub OAuth + Fine-Grained PAT).

## Review Focus

1. **Unconfigured or blank `ALLOWED_GITHUB_ID`:** If `ALLOWED_GITHUB_ID` is unset or whitespace-only, owner checks must fail closed (`false` / `403 Forbidden`) rather than matching empty strings. *(Pinned in Task 4)*
2. **Unsafe URLs in CMS projects or Vault links:** `javascript:`, `data:`, and `vbscript:` URIs must be rejected everywhere; public `iframe` embeds must require `https://`; `http://` is permitted only for private Tailscale/LAN vault links. *(Pinned in Task 1)*
3. **Unconfigured `DATABASE_URL`:** Public `/` and `/demos/[slug]` must render cleanly from `FALLBACK_SHOWCASE_DATA` with zero runtime errors, while `/api/hub/*` persistence routes return `503 Service Unavailable` with JSON `{ error }` rather than unhandled `500` crashes. *(Pinned in Task 2 & Task 7)*
4. **GitHub Actions repo-allowlist bypass, bad refs/IDs, or token leakage on timeout:** Requests targeting repos outside `GITHUB_ALLOWED_REPOS` must fail with `403`, invalid `ref`/`workflowId`/non-numeric `runId` must fail with `400`, and `8000ms` timeouts or upstream errors must never leak `GITHUB_WORKFLOW_TOKEN`. *(Pinned in Task 9)*
5. **Unpublished `/demos/[slug]` exposure & `PortfolioView` regression:** Unknown or `published: false` slugs must return Next.js `notFound()` (`404`), and `<PortfolioView>` without optional composition props must render identically for `/demos/folio`. *(Pinned in Task 2 & Task 3)*

---

## File Structure

### Phase 1 — Public Showcase & Demo Routes
- Create: `src/lib/portal/types.ts` — Pure portal domain interfaces (`PortalProject`, `VaultLink`, `ShowcaseSettings`, `PublishedShowcaseData`).
- Create: `src/lib/portal/validation.ts` — Pure input/URL/slug sanitizers and validators for projects, vault links, and publish settings.
- Create: `src/lib/portal/validation.test.ts` — Unit tests for URL safety, slug validation, and CMS/vault payloads.
- Create: `src/lib/portal/fallback-seed.ts` — Deterministic fallback showcase data (Folio flagship demo + sample résumé) when `DATABASE_URL` is unset.
- Create: `src/lib/server/showcase-data.ts` — Server loader (`getPublishedShowcaseData`, `getPublishedProjectBySlug`) reading Neon when configured or falling back cleanly.
- Create: `src/lib/server/showcase-data.test.ts` — Unit tests for fallback behavior, unpublished slug filtering, and published resume resolution.
- Modify: `src/components/portfolio/hero-section.tsx` — Optional `heroOverride?: { headline?: string; subheadline?: string }`.
- Modify: `src/components/portfolio/portfolio-view.tsx` — Optional backward-compatible `hideNav`, `projectsSlot`, and `heroOverride` props.
- Modify: `src/components/workspace/top-bar.tsx` — Compact "← Portal" back link when rendered at `/demos/folio`.
- Create: `src/components/portal/projects-grid.tsx` — Themed Projects & Interactive Demos showcase section.
- Create: `src/components/portal/portal-showcase.tsx` — Unified `/` client shell with single sticky nav, theme switcher, and `<PortfolioView />` composition.
- Create: `src/components/portal/demo-viewer.tsx` — Interactive `/demos/[slug]` viewer (`internal`, sandboxed `iframe`, or `external`).
- Modify: `src/app/page.tsx` — Server Component loading `getPublishedShowcaseData()` and rendering `<PortalShowcase />`.
- Create: `src/app/demos/folio/page.tsx` — Preserved Folio `<Workspace />` route.
- Create: `src/app/demos/[slug]/page.tsx` — Dynamic demo route returning `notFound()` for unknown/unpublished slugs.

### Phase 2 — Single-Owner Auth & Protected `/hub` Shell
- Modify: `package.json` — Add `next-auth@beta`, `server-only`.
- Modify: `vitest.config.mts` & Create: `src/test/server-only-stub.ts` — Alias `server-only` to an empty stub in Vitest so `src/lib/server/*` modules can keep `import "server-only"` while staying unit-testable in `node`.
- Create: `.env.example` — Document all required server-only env vars (`AUTH_*`, `ALLOWED_GITHUB_ID`, `DATABASE_URL`, `GITHUB_*`).
- Create: `src/lib/server/auth-policy.ts` — Pure fail-closed owner-ID matching (`isOwnerGitHubId`, `evaluateOwnerAccess`) testable without Next runtime.
- Create: `src/lib/server/auth-policy.test.ts` — Unit tests for fail-closed owner allowlist and `401`/`403` access decisions.
- Create: `src/lib/server/auth.ts` — Auth.js v5 configuration (`handlers`, `auth`, `signIn`, `signOut`) with GitHub `read:user` scope and JWT `githubId`.
- Create: `src/lib/server/auth-guard.ts` — `requireOwnerPageSession()` and `requireOwnerApiSession()` server guards.
- Create: `src/app/api/auth/[...nextauth]/route.ts` — Auth.js GET/POST route handler export.
- Create: `src/proxy.ts` — Next.js 16 proxy redirecting unauthenticated `/hub/:path*` requests to `/login`.
- Create: `src/app/login/page.tsx` — Minimal GitHub sign-in page with `AccessDenied` messaging.
- Create: `src/components/hub/hub-nav.tsx` — Private hub navigation bar (Overview, Projects & CMS, Workflows, Vault, Sign out, View Public Site).
- Create: `src/app/hub/layout.tsx` — Server-guarded `/hub` layout calling `requireOwnerPageSession()`.
- Create: `src/app/hub/page.tsx` — Control plane overview dashboard.

### Phase 3 — Neon Postgres, Drizzle Schema, Live CMS & Quick-Access Vault
- Modify: `package.json` — Add `drizzle-orm`, `@neondatabase/serverless`, and devDependency `drizzle-kit`.
- Create: `drizzle.config.ts` — Drizzle Kit Postgres config pointing to `src/lib/server/db/schema.ts`.
- Create: `src/lib/server/db/schema.ts` — Drizzle tables: `documents`, `portal_settings`, `projects`, `vault_links`.
- Create: `src/lib/server/db/client.ts` — `isDatabaseConfigured()` and lazy Neon Drizzle client (`getDb()`).
- Create: `src/lib/server/db/portal-store.ts` — Server CRUD helpers for documents, projects, vault links, and showcase settings.
- Modify: `src/storage/documents.ts` — Extend `DocumentRepository["kind"]` union to `"indexeddb" | "memory" | "remote"`.
- Create: `src/storage/remote.ts` — Pure `createRemoteRepository(options)` implementing `DocumentRepository` against `/api/hub/documents`.
- Modify: `src/storage/repository.test.ts` — Register `"remote"` in shared `implementations` contract suite.
- Modify: `src/lib/server/showcase-data.ts` — Wire live Neon queries via `portal-store.ts` with fallback when `DATABASE_URL` is unset.
- Create: `src/app/api/hub/projects/route.ts` & `src/app/api/hub/projects/[id]/route.ts` — Owner-guarded project CRUD APIs.
- Create: `src/app/api/hub/documents/route.ts`, `src/app/api/hub/documents/[id]/route.ts`, `src/app/api/hub/documents/active/route.ts` — Owner-guarded remote `DocumentRepository` APIs.
- Create: `src/app/api/hub/publish/route.ts` — Owner-guarded `PATCH` for `ShowcaseSettings` + `revalidatePath("/")`.
- Create: `src/app/api/hub/vault/route.ts` & `src/app/api/hub/vault/[id]/route.ts` — Owner-guarded vault CRUD APIs.
- Create: `src/app/api/hub/hub-routes.test.ts` — Unit tests verifying `401`/`403` auth enforcement, `503` unconfigured-DB handling, and input validation across hub endpoints.
- Create: `src/components/hub/projects-cms.tsx`, `src/components/hub/resume-manager.tsx`, `src/app/hub/projects/page.tsx` — Live Project CMS, cloud Résumé Manager (with one-click local IndexedDB draft importer), and Showcase Settings publisher.
- Create: `src/components/hub/vault-manager.tsx`, `src/app/hub/vault/page.tsx` — Categorized Quick-Access Vault UI.

### Phase 4 — GitHub Actions Remote Console & Release Hardening
- Create: `src/lib/server/github.ts` — Server-only GitHub Actions client (`parseAllowedRepos`, `listRepoWorkflowsAndRuns`, `listRunJobs`, `triggerWorkflowDispatch`) with `8000ms` timeout and strict allowlist/input validation.
- Create: `src/lib/server/github.test.ts` — Unit tests for repo allowlist rejection, invalid ref/runId validation, job/step parsing, timeout handling, and zero token leakage.
- Create: `src/app/api/hub/workflows/route.ts`, `src/app/api/hub/workflows/runs/[runId]/jobs/route.ts`, `src/app/api/hub/workflows/dispatch/route.ts` — Owner-guarded workflow monitoring, lazy job drill-down, and dispatch APIs.
- Create: `src/components/hub/workflows-console.tsx`, `src/app/hub/workflows/page.tsx` — Remote GitHub Actions dashboard with repo selector, run list, expandable job/step drill-down, and `workflow_dispatch` dialog.
- Modify: `src/app/hub/page.tsx` — Surface live workflow status summary on `/hub` overview.
- Modify: `README.md` — Update architecture, routes, and Vercel/Neon/GitHub setup instructions.

---

## Phase 1: Public Showcase & Demo Routes

### Task 1: Portal Domain Types, Validators & Fallback Seed

**Files:**
- Create: `src/lib/portal/types.ts`
- Create: `src/lib/portal/validation.ts`
- Create: `src/lib/portal/fallback-seed.ts`
- Test: `src/lib/portal/validation.test.ts`

**Interfaces:**
- Consumes: `ThemeId`, `isThemeId` from `@/lib/themes`; `SAMPLES` from `@/lib/samples`.
- Produces:
  - `src/lib/portal/types.ts`: `DemoMode`, `ProjectStatus`, `VaultCategory`, `PortalProject`, `VaultLink`, `ShowcaseSettings`, `PublishedShowcaseData`, `ProjectInput`, `VaultLinkInput`, `PublishSettingsInput`.
  - `src/lib/portal/validation.ts`:
    - `isSafeHttpUrl(value: string, options?: { allowHttp?: boolean }): boolean`
    - `isValidSlug(value: string): boolean`
    - `validateProjectInput(raw: unknown): { ok: true; data: ProjectInput } | { ok: false; error: string }`
    - `validateVaultLinkInput(raw: unknown): { ok: true; data: VaultLinkInput } | { ok: false; error: string }`
    - `validatePublishSettingsInput(raw: unknown): { ok: true; data: PublishSettingsInput } | { ok: false; error: string }`
  - `src/lib/portal/fallback-seed.ts`: `FALLBACK_SHOWCASE_DATA: PublishedShowcaseData`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/portal/validation.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { FALLBACK_SHOWCASE_DATA } from "./fallback-seed";
import { isSafeHttpUrl, isValidSlug, validateProjectInput, validatePublishSettingsInput, validateVaultLinkInput } from "./validation";

describe("portal validation", () => {
  it("rejects javascript:, data:, and vbscript: URLs", () => {
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeHttpUrl("http://example.com")).toBe(false);
    expect(isSafeHttpUrl("http://100.64.0.1:8080", { allowHttp: true })).toBe(true);
    expect(isSafeHttpUrl("https://example.com/demo")).toBe(true);
  });

  it("validates slug format and iframe https-only demo URLs", () => {
    expect(isValidSlug("folio-builder")).toBe(true);
    expect(isValidSlug("Bad_Slug!")).toBe(false);

    const badIframe = validateProjectInput({
      slug: "demo-1",
      title: "Demo",
      tagline: "Tagline",
      description: "Desc",
      demoMode: "iframe",
      demoUrl: "http://insecure.example.com",
      repoUrl: "",
      tags: ["Next.js"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 0,
    });
    expect(badIframe.ok).toBe(false);

    const goodInternal = validateProjectInput({
      slug: "folio",
      title: "Folio",
      tagline: "Live résumé builder",
      description: "Desc",
      demoMode: "internal",
      demoUrl: "/demos/folio",
      repoUrl: "https://github.com/jjacobson815/Folio",
      tags: ["Next.js", "TypeScript"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 0,
    });
    expect(goodInternal.ok).toBe(true);
  });

  it("allows http:// Tailscale/LAN URLs in vault links while rejecting javascript:", () => {
    const lan = validateVaultLinkInput({
      title: "Home Lab",
      url: "http://100.80.12.5:3000",
      category: "homelab",
      notes: "Tailscale box",
      sortOrder: 1,
    });
    expect(lan.ok).toBe(true);

    const xss = validateVaultLinkInput({
      title: "Bad",
      url: "javascript:void(0)",
      category: "tool",
      notes: "",
      sortOrder: 0,
    });
    expect(xss.ok).toBe(false);
  });

  it("validates publish settings theme and provides valid fallback seed", () => {
    expect(validatePublishSettingsInput({ publishedDocumentId: null, defaultTheme: "glass", heroHeadline: "", heroSubheadline: "" }).ok).toBe(true);
    expect(validatePublishSettingsInput({ publishedDocumentId: null, defaultTheme: "neon", heroHeadline: "", heroSubheadline: "" }).ok).toBe(false);
    expect(FALLBACK_SHOWCASE_DATA.projects.some((p) => p.slug === "folio" && p.demoUrl === "/demos/folio")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/portal/validation.test.ts`
Expected: FAIL because `./validation` and `./fallback-seed` do not exist.

- [ ] **Step 3: Implement `types.ts`, `validation.ts`, and `fallback-seed.ts`**

- Create `src/lib/portal/types.ts` with all interfaces from Spec Section 5.2 plus `ProjectInput`, `VaultLinkInput`, and `PublishSettingsInput`.
- Create `src/lib/portal/validation.ts` using `new URL(...)` protocol checks (`https:` only unless `allowHttp: true`, internal `demoUrl` must start with `/` and not `//`), `SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/`, trimmed string bounds, and `isThemeId` validation.
- Create `src/lib/portal/fallback-seed.ts` exporting `FALLBACK_SHOWCASE_DATA` with `source: "fallback"`, Folio as the primary published `internal` project (`slug: "folio"`, `demoUrl: "/demos/folio"`), 2 representative showcase entries, and `SAMPLES.find((s) => s.id === "markdown")!.source` as default `resumeSource`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/portal/validation.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/portal/types.ts src/lib/portal/validation.ts src/lib/portal/fallback-seed.ts src/lib/portal/validation.test.ts
git commit -m "feat(portal): add domain types, URL/input validators, and fallback showcase seed"
```

---

### Task 2: Showcase Data Loader & `PortfolioView` Composition Props

**Files:**
- Create: `src/lib/server/showcase-data.ts`
- Modify: `src/components/portfolio/hero-section.tsx`
- Modify: `src/components/portfolio/portfolio-view.tsx`
- Test: `src/lib/server/showcase-data.test.ts`

**Interfaces:**
- Consumes: `PublishedShowcaseData`, `PortalProject` from `@/lib/portal/types`; `FALLBACK_SHOWCASE_DATA` from `@/lib/portal/fallback-seed`.
- Produces:
  - `src/lib/server/showcase-data.ts`:
    - `getPublishedShowcaseData(loader?: () => Promise<PublishedShowcaseData | null>): Promise<PublishedShowcaseData>`
    - `getPublishedProjectBySlug(slug: string, loader?: () => Promise<PublishedShowcaseData | null>): Promise<PortalProject | null>`
  - `PortfolioViewProps` (in `src/components/portfolio/portfolio-view.tsx`): adds optional `hideNav?: boolean`, `projectsSlot?: ReactNode`, `heroOverride?: { headline?: string; subheadline?: string }`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/server/showcase-data.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { FALLBACK_SHOWCASE_DATA } from "@/lib/portal/fallback-seed";
import { getPublishedProjectBySlug, getPublishedShowcaseData } from "./showcase-data";

describe("showcase-data loader", () => {
  it("returns fallback showcase data with only published projects sorted by sortOrder", async () => {
    const data = await getPublishedShowcaseData(async () => null);
    expect(data.source).toBe("fallback");
    expect(data.projects.every((p) => p.published)).toBe(true);
    expect(data.projects[0]?.slug).toBe(FALLBACK_SHOWCASE_DATA.projects[0]?.slug);
  });

  it("filters out unpublished projects from both showcase list and slug lookup", async () => {
    const customLoader = async () => ({
      ...FALLBACK_SHOWCASE_DATA,
      source: "database" as const,
      projects: [
        { ...FALLBACK_SHOWCASE_DATA.projects[0]!, slug: "public-one", published: true, sortOrder: 2 },
        { ...FALLBACK_SHOWCASE_DATA.projects[0]!, id: "draft-1", slug: "secret-draft", published: false, sortOrder: 1 },
      ],
    });

    const data = await getPublishedShowcaseData(customLoader);
    expect(data.projects.map((p) => p.slug)).toEqual(["public-one"]);
    expect(await getPublishedProjectBySlug("secret-draft", customLoader)).toBeNull();
    expect((await getPublishedProjectBySlug("public-one", customLoader))?.slug).toBe("public-one");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/server/showcase-data.test.ts`
Expected: FAIL because `./showcase-data` does not exist.

- [ ] **Step 3: Implement `showcase-data.ts` and backward-compatible `PortfolioView` props**

- Create `src/lib/server/showcase-data.ts` (note: do not import `server-only` directly inside pure helpers if Vitest runs in `node` without Next bundler, or add a Vite alias/keep `showcase-data.ts` clean while guarding DB imports in Task 6). Filter `projects` to `p.published === true` sorted by `sortOrder` ascending, falling back to `FALLBACK_SHOWCASE_DATA` whenever the injected/default DB loader returns `null`.
- Update `src/components/portfolio/hero-section.tsx` to accept optional `heroOverride?: { headline?: string; subheadline?: string }`, displaying `heroOverride.headline?.trim() || resume.basics.name` and `heroOverride.subheadline?.trim() || resume.basics.headline`.
- Update `src/components/portfolio/portfolio-view.tsx` to accept optional `hideNav?: boolean`, `projectsSlot?: ReactNode`, and `heroOverride?: { headline?: string; subheadline?: string }`:
  - Omit `<PortfolioNav />` when `hideNav` is `true`.
  - Render `projectsSlot` in place of `<ProjectsSection />` when `projectsSlot` is provided; keep section numbering (`numberOf(...)`) accurate when `projectsSlot` replaces `resume.projects`.
  - When none of the optional props are passed (e.g. `/demos/folio`), output is identical to before.

- [ ] **Step 4: Run tests to verify pass and zero regressions**

Run: `npx vitest run src/lib/server/showcase-data.test.ts && npm run typecheck`
Expected: PASS (2 new tests + 0 typecheck errors).

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/showcase-data.ts src/lib/server/showcase-data.test.ts src/components/portfolio/hero-section.tsx src/components/portfolio/portfolio-view.tsx
git commit -m "feat(portal): add showcase data loader and backward-compatible PortfolioView composition props"
```

---

### Task 3: Public Showcase (`/`), Folio Route (`/demos/folio`) & Demo Viewer (`/demos/[slug]`)

**Files:**
- Create: `src/components/portal/projects-grid.tsx`
- Create: `src/components/portal/portal-showcase.tsx`
- Create: `src/components/portal/demo-viewer.tsx`
- Modify: `src/components/workspace/top-bar.tsx`
- Modify: `src/app/page.tsx`
- Create: `src/app/demos/folio/page.tsx`
- Create: `src/app/demos/[slug]/page.tsx`

**Interfaces:**
- Consumes: `getPublishedShowcaseData`, `getPublishedProjectBySlug` from `@/lib/server/showcase-data`; `parseResume` from `@/parser`; `PortfolioView` from `@/components/portfolio/portfolio-view`; `Workspace` from `@/components/workspace/workspace`; `THEMES`, `THEME_IDS`, `ThemeId` from `@/lib/themes`.
- Produces:
  - `/` (`src/app/page.tsx`): Public unified showcase page.
  - `/demos/folio` (`src/app/demos/folio/page.tsx`): Preserved Folio interactive builder.
  - `/demos/[slug]` (`src/app/demos/[slug]/page.tsx`): Interactive demo page using async `params` (`PageProps<"/demos/[slug]">`).

- [ ] **Step 1: Add `"← Portal"` navigation link to `TopBar` and create `/demos/folio/page.tsx`**

- Update `src/components/workspace/top-bar.tsx` to include a compact `next/link` back to `/` (`aria-label="Back to portal"`) next to the Folio badge.
- Create `src/app/demos/folio/page.tsx` rendering `<Workspace />` with metadata title `"Folio Demo — Résumé to portfolio, live"`.

- [ ] **Step 2: Implement `projects-grid.tsx`, `portal-showcase.tsx`, and `demo-viewer.tsx`**

- Create `src/components/portal/projects-grid.tsx`: themed section (`id="projects"`) reading `PortfolioThemeContext`, rendering featured/all published `PortalProject` cards with status pill, stack tags, "Launch Demo" link (`/demos/${project.slug}` or direct `/demos/folio` when `demoUrl === "/demos/folio"`), and optional GitHub source link.
- Create `src/components/portal/portal-showcase.tsx` (`"use client"`):
  - Holds interactive `themeId` state initialized from `data.settings.defaultTheme`.
  - Renders a single sticky Portal Chrome header (brand, section anchors, `minimal`/`brutalist`/`glass` theme buttons, `"Try Folio"` link to `/demos/folio`, and subtle lock icon link to `/hub`).
  - Parses `data.resumeSource` via `parseResume()` (memoized) and renders `<PortfolioView resume={...} stats={...} themeId={themeId} hideNav heroOverride={...} projectsSlot={data.projects.length > 0 ? <ProjectsGrid projects={data.projects} /> : undefined} />`.
- Create `src/components/portal/demo-viewer.tsx`:
  - Renders project header (title, tagline, status pill, tags, repo link, back to `/`).
  - For `demoMode === "iframe"`, validates `isSafeHttpUrl(project.demoUrl)` before rendering `<iframe src={project.demoUrl} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" ... />`.
  - For `demoMode === "internal"` or `"external"`, renders a clean launch card with `next/link` (internal) or `target="_blank" rel="noopener noreferrer"` (external).

- [ ] **Step 3: Wire `src/app/page.tsx` and `src/app/demos/[slug]/page.tsx`**

- Update `src/app/page.tsx` as an async Server Component (`export const dynamic = "force-dynamic"`) calling `await getPublishedShowcaseData()` and rendering `<PortalShowcase data={data} />`.
- Create `src/app/demos/[slug]/page.tsx` accepting `async function DemoPage({ params }: PageProps<"/demos/[slug]">)`, awaiting `params`, looking up `await getPublishedProjectBySlug(slug)`, calling `notFound()` if `null`, and rendering `<DemoViewer project={project} />`.

- [ ] **Step 4: Run full Phase 1 CI verification**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: All 4 checks exit `0`; existing 97 Folio tests + new portal tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/app/demos/ src/components/portal/ src/components/workspace/top-bar.tsx
git commit -m "feat(portal): ship Phase 1 public showcase at /, Folio at /demos/folio, and /demos/[slug]"
```

---

## Phase 2: Single-Owner Auth & Protected `/hub` Shell

### Task 4: Auth.js v5 Single-Owner GitHub OAuth & Fail-Closed Guards

**Files:**
- Modify: `package.json`
- Modify: `vitest.config.mts`
- Create: `src/test/server-only-stub.ts`
- Create: `.env.example`
- Create: `src/lib/server/auth-policy.ts`
- Create: `src/lib/server/auth.ts`
- Create: `src/lib/server/auth-guard.ts`
- Create: `src/app/api/auth/[...nextauth]/route.ts`
- Test: `src/lib/server/auth-policy.test.ts`

**Interfaces:**
- Consumes: `next-auth` (`NextAuth`, `providers/github`).
- Produces:
  - `src/lib/server/auth-policy.ts`:
    - `isOwnerGitHubId(candidateId: string | number | null | undefined, allowedId: string | undefined): boolean`
    - `evaluateOwnerAccess(session: { user?: { githubId?: string | null; name?: string | null } } | null, allowedId: string | undefined): { ok: true; githubId: string } | { ok: false; status: 401 | 403; error: string }`
  - `src/lib/server/auth.ts`: `handlers`, `auth`, `signIn`, `signOut`.
  - `src/lib/server/auth-guard.ts`:
    - `requireOwnerPageSession(): Promise<{ githubId: string; name: string | null }>` (redirects to `/login`)
    - `requireOwnerApiSession(): Promise<{ ok: true; githubId: string } | { ok: false; response: NextResponse }>` (returns `401`/`403` JSON).

- [ ] **Step 1: Write the failing test**

Create `src/lib/server/auth-policy.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { evaluateOwnerAccess, isOwnerGitHubId } from "./auth-policy";

describe("single-owner auth policy", () => {
  it("fails closed when ALLOWED_GITHUB_ID is unset or blank", () => {
    expect(isOwnerGitHubId("12345", undefined)).toBe(false);
    expect(isOwnerGitHubId("12345", "")).toBe(false);
    expect(isOwnerGitHubId("", "")).toBe(false);
    expect(isOwnerGitHubId("   ", "   ")).toBe(false);
  });

  it("matches exact trimmed GitHub numeric IDs only", () => {
    expect(isOwnerGitHubId(987654, "987654")).toBe(true);
    expect(isOwnerGitHubId("987654", " 987654 ")).toBe(true);
    expect(isOwnerGitHubId("987655", "987654")).toBe(false);
  });

  it("returns 401 when unauthenticated and 403 for non-owner or missing allowlist", () => {
    expect(evaluateOwnerAccess(null, "987654")).toEqual({ ok: false, status: 401, error: "Authentication required" });
    expect(evaluateOwnerAccess({ user: { githubId: "111111" } }, "987654")).toEqual({ ok: false, status: 403, error: "Forbidden" });
    expect(evaluateOwnerAccess({ user: { githubId: "987654" } }, "")).toEqual({ ok: false, status: 403, error: "Forbidden" });
    expect(evaluateOwnerAccess({ user: { githubId: "987654" } }, "987654")).toEqual({ ok: true, githubId: "987654" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/server/auth-policy.test.ts`
Expected: FAIL because `./auth-policy` does not exist.

- [ ] **Step 3: Install `next-auth@beta` + `server-only`, create `.env.example`, and implement auth modules**

- Run: `npm install next-auth@beta server-only`
- Create empty `src/test/server-only-stub.ts` (`export {};`) and alias `"server-only"` to it inside `vitest.config.mts` so `src/lib/server/*` modules using `import "server-only"` stay unit-testable in Vitest while remaining strictly server-only under Next.js.
- Create `.env.example` documenting `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `ALLOWED_GITHUB_ID`, `DATABASE_URL`, `GITHUB_WORKFLOW_TOKEN`, `GITHUB_ALLOWED_REPOS`.
- Implement `src/lib/server/auth-policy.ts` (pure TypeScript, zero Next/server-only imports so Vitest runs it directly).
- Implement `src/lib/server/auth.ts` (`import "server-only"`): GitHub provider with `authorization: { params: { scope: "read:user" } }`, `session: { strategy: "jwt" }`, `pages: { signIn: "/login", error: "/login" }`, `signIn` callback returning `isOwnerGitHubId(profile?.id, process.env.ALLOWED_GITHUB_ID)`, `jwt` callback attaching `token.githubId = String(profile.id)`, and `session` callback exposing `session.user.githubId`.
- Implement `src/lib/server/auth-guard.ts` (`import "server-only"`) wrapping `auth()` + `evaluateOwnerAccess(...)` for `requireOwnerPageSession()` and `requireOwnerApiSession()`.
- Create `src/app/api/auth/[...nextauth]/route.ts` re-exporting `{ GET, POST } = handlers`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/server/auth-policy.test.ts && npm run typecheck`
Expected: PASS (3 tests + 0 typecheck errors).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json vitest.config.mts src/test/server-only-stub.ts .env.example src/lib/server/auth-policy.ts src/lib/server/auth-policy.test.ts src/lib/server/auth.ts src/lib/server/auth-guard.ts src/app/api/auth/
git commit -m "feat(auth): add Auth.js v5 single-owner GitHub OAuth and fail-closed guards"
```

---

### Task 5: Next.js 16 `src/proxy.ts`, `/login` Page & Protected `/hub` Shell

**Files:**
- Create: `src/proxy.ts`
- Create: `src/app/login/page.tsx`
- Create: `src/components/hub/hub-nav.tsx`
- Create: `src/app/hub/layout.tsx`
- Create: `src/app/hub/page.tsx`

**Interfaces:**
- Consumes: `auth`, `signIn`, `signOut` from `@/lib/server/auth`; `requireOwnerPageSession` from `@/lib/server/auth-guard`; `getPublishedShowcaseData` from `@/lib/server/showcase-data`.
- Produces:
  - `src/proxy.ts`: `export const proxy = auth(...)` (or `export async function proxy(request: NextRequest)`) with `config.matcher = ["/hub/:path*"]`.
  - Protected `/hub` shell layout and overview page.

- [ ] **Step 1: Verify Next.js 16 `proxy.ts` compatibility with Auth.js**

- Check `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md` to confirm `export async function proxy(request: NextRequest)` runs in Node runtime in Next.js 16 and exports `config = { matcher: ["/hub/:path*"] }`.
- Implement `src/proxy.ts` redirecting unauthenticated `/hub/*` page requests to `/login?callbackUrl=<encoded-pathname>` (never blocking `/api/auth/*` or public routes). Note: this is a UX redirect layer; authorization is independently enforced by `requireOwnerPageSession()` and `requireOwnerApiSession()`.

- [ ] **Step 2: Create `/login` page**

- Create `src/app/login/page.tsx` accepting async `searchParams` (`PageProps<"/login">`), displaying a clean card with a Server Action form calling `signIn("github", { redirectTo: safeCallbackUrl })` (validating `callbackUrl` starts with `/hub` to prevent open redirects!) and clear error copy if `error === "AccessDenied"`.

- [ ] **Step 3: Create `hub-nav.tsx`, `/hub/layout.tsx`, and `/hub/page.tsx`**

- Create `src/components/hub/hub-nav.tsx` with navigation links (`/hub`, `/hub/projects`, `/hub/workflows`, `/hub/vault`, public `/` link) and a sign-out action button.
- Create `src/app/hub/layout.tsx` calling `await requireOwnerPageSession()` at the top before rendering `<HubNav />` + `{children}`.
- Create `src/app/hub/page.tsx` calling `await requireOwnerPageSession()`, rendering quick status cards (Public Showcase source: Database vs Fallback, Published Projects count, links to Projects CMS / Workflows / Vault).

- [ ] **Step 4: Run full Phase 2 CI verification**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: All 4 checks exit `0`.

- [ ] **Step 5: Commit**

```bash
git add src/proxy.ts src/app/login/page.tsx src/components/hub/hub-nav.tsx src/app/hub/layout.tsx src/app/hub/page.tsx
git commit -m "feat(hub): add Next.js 16 proxy, /login page, and owner-guarded /hub shell"
```

---

## Phase 3: Neon Postgres, Drizzle Schema, Live CMS & Quick-Access Vault

### Task 6: Neon + Drizzle Schema, DB Client & `RemoteDocumentRepository`

**Files:**
- Modify: `package.json`
- Create: `drizzle.config.ts`
- Create: `src/lib/server/db/schema.ts`
- Create: `src/lib/server/db/client.ts`
- Create: `src/lib/server/db/portal-store.ts`
- Modify: `src/storage/documents.ts`
- Create: `src/storage/remote.ts`
- Modify: `src/storage/repository.test.ts`
- Modify: `src/lib/server/showcase-data.ts`

**Interfaces:**
- Consumes: `DocumentRecord`, `DocumentRepository`, `DocumentSummary`, `sanitizeRecord`, `sortSummaries`, `toSummary` from `@/storage/documents`; portal domain types from `@/lib/portal/types`.
- Produces:
  - `src/storage/remote.ts`: `createRemoteRepository(options?: { baseUrl?: string; fetchImpl?: typeof fetch }): DocumentRepository` (`kind: "remote"`).
  - `src/lib/server/db/client.ts`: `isDatabaseConfigured(): boolean`, `getDb()`.
  - `src/lib/server/db/portal-store.ts`: `listDocuments()`, `getDocument(id)`, `putDocument(record)`, `deleteDocument(id)`, `getActiveDocumentId()`, `setActiveDocumentId(id)`, `listProjects()`, `createProject(input)`, `updateProject(id, input)`, `deleteProject(id)`, `listVaultLinks()`, `createVaultLink(input)`, `updateVaultLink(id, input)`, `deleteVaultLink(id)`, `getShowcaseSettings()`, `updateShowcaseSettings(input)`, `loadPublishedShowcaseFromDb()`.

- [ ] **Step 1: Write the failing contract test for `RemoteDocumentRepository`**

Update `src/storage/repository.test.ts` to import `createRemoteRepository` from `./remote` and add a mocked-fetch in-memory backend adapter so `implementations` runs all 4 shared `DocumentRepository` contract tests against `["remote", () => createMockedRemoteRepository()]`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/storage/repository.test.ts`
Expected: FAIL because `./remote` does not exist and `"remote"` is not in `DocumentRepository["kind"]`.

- [ ] **Step 3: Implement `src/storage/remote.ts` and update `src/storage/documents.ts`**

- Update `DocumentRepository["kind"]` in `src/storage/documents.ts` to `"indexeddb" | "memory" | "remote"`.
- Implement `src/storage/remote.ts` (zero React/DOM/Next imports):
  - `list()` → `GET ${baseUrl}` returning `sortSummaries(...)`
  - `get(id)` → `GET ${baseUrl}/${encodeURIComponent(id)}` returning `sanitizeRecord(...)` or `null` on `404`
  - `put(record)` → `PUT ${baseUrl}/${encodeURIComponent(record.id)}` with JSON body
  - `delete(id)` → `DELETE ${baseUrl}/${encodeURIComponent(id)}`
  - `getActiveId()` → `GET ${baseUrl}/active` returning `{ activeId: string | null }`
  - `setActiveId(id)` → `PUT ${baseUrl}/active` with `{ activeId: id }`
  - Always return deep-cloned copies so callers cannot mutate state.

- [ ] **Step 4: Install Drizzle + Neon, implement DB schema/client/store, and wire `showcase-data.ts`**

- Run: `npm install drizzle-orm @neondatabase/serverless && npm install -D drizzle-kit`
- Create `drizzle.config.ts` and `src/lib/server/db/schema.ts` defining `documents`, `portal_settings`, `projects`, and `vault_links` per Spec Section 5.3.
- Create `src/lib/server/db/client.ts` (`import "server-only"`) with `isDatabaseConfigured()` and lazy `neon(process.env.DATABASE_URL!)` + `drizzle(sql, { schema })`.
- Create `src/lib/server/db/portal-store.ts` (`import "server-only"`) implementing all typed CRUD operations and `loadPublishedShowcaseFromDb()` (returning `null` cleanly when `!isDatabaseConfigured()` or when no rows exist yet).
- Wire `getPublishedShowcaseData()` in `src/lib/server/showcase-data.ts` to default to `loadPublishedShowcaseFromDb` while preserving the injectable `loader` parameter for unit tests.

- [ ] **Step 5: Run tests to verify pass**

Run: `npx vitest run src/storage/repository.test.ts src/lib/server/showcase-data.test.ts && npm run typecheck`
Expected: PASS (shared repository contract suite passes for `memory`, `indexeddb`, and `remote`).

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json drizzle.config.ts src/storage/documents.ts src/storage/remote.ts src/storage/repository.test.ts src/lib/server/db/ src/lib/server/showcase-data.ts
git commit -m "feat(db): add Neon Drizzle schema, portal store, and RemoteDocumentRepository"
```

---

### Task 7: Authenticated Hub CRUD & Publish API Routes

**Files:**
- Create: `src/app/api/hub/projects/route.ts`
- Create: `src/app/api/hub/projects/[id]/route.ts`
- Create: `src/app/api/hub/documents/route.ts`
- Create: `src/app/api/hub/documents/[id]/route.ts`
- Create: `src/app/api/hub/documents/active/route.ts`
- Create: `src/app/api/hub/publish/route.ts`
- Create: `src/app/api/hub/vault/route.ts`
- Create: `src/app/api/hub/vault/[id]/route.ts`
- Test: `src/app/api/hub/hub-routes.test.ts`

**Interfaces:**
- Consumes: `requireOwnerApiSession` from `@/lib/server/auth-guard`; `isDatabaseConfigured` from `@/lib/server/db/client`; CRUD functions from `@/lib/server/db/portal-store`; validators from `@/lib/portal/validation`; `sanitizeRecord` from `@/storage/documents`; `revalidatePath` from `next/cache`.
- Produces: JSON REST endpoints under `/api/hub/*` returning `401`/`403` when unauthorized, `503` when `!isDatabaseConfigured()`, `400` on invalid input, `404` on missing record, and `200`/`201` on success.

- [ ] **Step 1: Write the failing test**

Create `src/app/api/hub/hub-routes.test.ts` using `vi.mock` for `@/lib/server/auth-guard` and `@/lib/server/db/client` to verify:
1. `GET /api/hub/projects`, `POST /api/hub/projects`, `GET /api/hub/vault`, and `PATCH /api/hub/publish` return `401` when `requireOwnerApiSession()` returns `{ ok: false, response: NextResponse.json({ error: "Authentication required" }, { status: 401 }) }`.
2. When authenticated as owner but `isDatabaseConfigured()` returns `false`, `POST /api/hub/projects` and `PATCH /api/hub/publish` return `503` with `{ error: expect.stringMatching(/DATABASE_URL/i) }`.
3. When authenticated and DB is configured, `POST /api/hub/projects` rejects an `iframe` project with `http://` URL (`400`) and `PATCH /api/hub/publish` rejects an invalid theme (`400`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/api/hub/hub-routes.test.ts`
Expected: FAIL because the route files do not exist.

- [ ] **Step 3: Implement all `/api/hub/*` route handlers**

- Implement `projects` (`GET`, `POST`) and `projects/[id]` (`PATCH`, `DELETE`, calling `revalidatePath("/")` and `revalidatePath("/demos/[slug]", "page")`).
- Implement `documents` (`GET`), `documents/[id]` (`GET`, `PUT`, `DELETE` using `sanitizeRecord`), and `documents/active` (`GET`, `PUT`).
- Implement `publish` (`GET`, `PATCH` calling `validatePublishSettingsInput` and `revalidatePath("/")`).
- Implement `vault` (`GET`, `POST`) and `vault/[id]` (`PATCH`, `DELETE`).
- Every handler begins with `const guard = await requireOwnerApiSession(); if (!guard.ok) return guard.response;` and checks `isDatabaseConfigured()` before DB calls.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/app/api/hub/hub-routes.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/hub/
git commit -m "feat(api): add owner-guarded /api/hub CRUD and publish endpoints"
```

---

### Task 8: `/hub/projects` Live CMS, Résumé Manager & `/hub/vault` UI

**Files:**
- Create: `src/components/hub/projects-cms.tsx`
- Create: `src/components/hub/resume-manager.tsx`
- Create: `src/app/hub/projects/page.tsx`
- Create: `src/components/hub/vault-manager.tsx`
- Create: `src/app/hub/vault/page.tsx`

**Interfaces:**
- Consumes: `requireOwnerPageSession` from `@/lib/server/auth-guard`; `isDatabaseConfigured` from `@/lib/server/db/client`; `listProjects`, `listDocuments`, `listVaultLinks`, `getShowcaseSettings` from `@/lib/server/db/portal-store`; `createRemoteRepository` from `@/storage/remote`; `openIndexedDbRepository` from `@/storage/indexed-db`; `parseResume` from `@/parser`.
- Produces: Interactive owner CMS pages at `/hub/projects` and `/hub/vault` (displaying an actionable DB setup banner if `!isDatabaseConfigured()`).

- [ ] **Step 1: Implement `projects-cms.tsx` and `resume-manager.tsx`**

- Create `src/components/hub/projects-cms.tsx` (`"use client"`):
  - List, create, edit, reorder (`sortOrder`), toggle `featured`/`published`, and delete `PortalProject` items via `/api/hub/projects` & `/api/hub/projects/[id]`.
  - Showcase Settings bar (`defaultTheme`, `publishedDocumentId`, `heroHeadline`, `heroSubheadline`) saving via `PATCH /api/hub/publish` with immediate status feedback.
- Create `src/components/hub/resume-manager.tsx` (`"use client"`):
  - Uses `createRemoteRepository({ baseUrl: "/api/hub/documents" })` to list, create, edit (title, format preference, raw Markdown/JSON/text textarea with live `parseResume()` completeness/section badge), delete, and set active/published résumé documents.
  - Includes a one-click **"Import from local Folio drafts"** button that opens `openIndexedDbRepository()`, lists local drafts from this browser, and copies selected drafts into Neon via `remoteRepo.put(doc)`.

- [ ] **Step 2: Implement `vault-manager.tsx` and server pages `/hub/projects/page.tsx` + `/hub/vault/page.tsx`**

- Create `src/components/hub/vault-manager.tsx` (`"use client"`): category filter pills (`all`, `cloud`, `workflow`, `homelab`, `tool`), search input, add/edit/delete modal calling `/api/hub/vault` & `/api/hub/vault/[id]`, and external launch cards (`target="_blank" rel="noopener noreferrer"`).
- Create `src/app/hub/projects/page.tsx` and `src/app/hub/vault/page.tsx` calling `await requireOwnerPageSession()`, loading initial server data when `isDatabaseConfigured()` is true, and passing `dbConfigured` boolean to client components.

- [ ] **Step 3: Run full Phase 3 CI verification**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: All 4 checks exit `0`.

- [ ] **Step 4: Commit**

```bash
git add src/components/hub/projects-cms.tsx src/components/hub/resume-manager.tsx src/components/hub/vault-manager.tsx src/app/hub/projects/page.tsx src/app/hub/vault/page.tsx
git commit -m "feat(hub): add /hub/projects live CMS, résumé manager, and /hub/vault UI"
```

---

## Phase 4: GitHub Actions Remote Console & Release Hardening

### Task 9: Server-Only GitHub Actions Client & Workflow API Routes

**Files:**
- Create: `src/lib/server/github.ts`
- Create: `src/app/api/hub/workflows/route.ts`
- Create: `src/app/api/hub/workflows/runs/[runId]/jobs/route.ts`
- Create: `src/app/api/hub/workflows/dispatch/route.ts`
- Test: `src/lib/server/github.test.ts`

**Interfaces:**
- Consumes: `requireOwnerApiSession` from `@/lib/server/auth-guard`.
- Produces:
  - `src/lib/server/github.ts`:
    - Types: `WorkflowSummary`, `WorkflowRunSummary`, `WorkflowJobSummary`, `WorkflowStepSummary`.
    - `parseAllowedRepos(raw: string | undefined): string[]`
    - `isValidGitRef(ref: string): boolean`
    - `isValidWorkflowId(id: string): boolean`
    - `listRepoWorkflowsAndRuns(repo: string, opts: { token: string; allowedRepos: readonly string[]; fetchImpl?: typeof fetch }): Promise<{ workflows: WorkflowSummary[]; runs: WorkflowRunSummary[] }>`
    - `listRunJobs(repo: string, runId: number, opts: { token: string; allowedRepos: readonly string[]; fetchImpl?: typeof fetch }): Promise<WorkflowJobSummary[]>`
    - `triggerWorkflowDispatch(params: { repo: string; workflowId: string; ref: string; inputs?: Record<string, string> }, opts: { token: string; allowedRepos: readonly string[]; fetchImpl?: typeof fetch }): Promise<void>`
    - `GitHubClientError` with `status: number` and token-free safe `message`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/server/github.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { GitHubClientError, listRepoWorkflowsAndRuns, listRunJobs, parseAllowedRepos, triggerWorkflowDispatch } from "./github";

describe("github actions client", () => {
  it("parses valid owner/repo allowlist entries and ignores malformed ones", () => {
    expect(parseAllowedRepos("jjacobson815/Folio, bad repo , owner/app-2")).toEqual(["jjacobson815/Folio", "owner/app-2"]);
  });

  it("rejects repos outside GITHUB_ALLOWED_REPOS with 403 before calling fetch", async () => {
    const fetchMock = vi.fn();
    await expect(
      listRepoWorkflowsAndRuns("other/secret-repo", {
        token: "ghp_super_secret",
        allowedRepos: ["jjacobson815/Folio"],
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid workflowId or branch ref on dispatch with 400", async () => {
    const fetchMock = vi.fn();
    await expect(
      triggerWorkflowDispatch(
        { repo: "jjacobson815/Folio", workflowId: "../evil", ref: "main" },
        { token: "ghp_super_secret", allowedRepos: ["jjacobson815/Folio"], fetchImpl: fetchMock as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("parses lazy-loaded run jobs and steps cleanly and never leaks token in errors", async () => {
    const okFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          jobs: [
            {
              id: 10,
              name: "Typecheck, lint, test, build",
              status: "completed",
              conclusion: "success",
              html_url: "https://github.com/jjacobson815/Folio/actions/runs/1/job/10",
              steps: [{ name: "Test", status: "completed", conclusion: "success", number: 4 }],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const jobs = await listRunJobs("jjacobson815/Folio", 1, {
      token: "ghp_super_secret",
      allowedRepos: ["jjacobson815/Folio"],
      fetchImpl: okFetch as unknown as typeof fetch,
    });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.steps[0]?.name).toBe("Test");

    const failFetch = vi.fn().mockRejectedValue(new Error("connect failed with Bearer ghp_super_secret"));
    try {
      await listRunJobs("jjacobson815/Folio", 1, {
        token: "ghp_super_secret",
        allowedRepos: ["jjacobson815/Folio"],
        fetchImpl: failFetch as unknown as typeof fetch,
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(GitHubClientError);
      expect((error as Error).message).not.toContain("ghp_super_secret");
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/server/github.test.ts`
Expected: FAIL because `./github` does not exist.

- [ ] **Step 3: Implement `src/lib/server/github.ts` and the 3 `/api/hub/workflows/*` route handlers**

- Implement `src/lib/server/github.ts` with `8000ms` `AbortSignal.timeout`, `X-GitHub-Api-Version: 2022-11-28`, strict regex validation (`REPO_RE`, `WORKFLOW_ID_RE`, `GIT_REF_RE`), sanitized `GitHubClientError` (stripping any raw error strings), and typed mappers.
- Implement:
  - `GET /api/hub/workflows` (`?repo=owner/repo`): returns `{ configured, allowedRepos, selectedRepo, workflows, runs }`.
  - `GET /api/hub/workflows/runs/[runId]/jobs` (`?repo=owner/repo`): validates positive integer `runId`, calls `listRunJobs`, returns `{ jobs }`.
  - `POST /api/hub/workflows/dispatch`: validates `{ repo, workflowId, ref, inputs }`, calls `triggerWorkflowDispatch`, returns `202 Accepted`.
- Every handler enforces `requireOwnerApiSession()` first.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/server/github.test.ts && npm run typecheck`
Expected: PASS (4 tests + 0 typecheck errors).

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/github.ts src/lib/server/github.test.ts src/app/api/hub/workflows/
git commit -m "feat(workflows): add allowlisted GitHub Actions server client and /api/hub/workflows routes"
```

---

### Task 10: `/hub/workflows` Remote Console UI & Full Release Verification

**Files:**
- Create: `src/components/hub/workflows-console.tsx`
- Create: `src/app/hub/workflows/page.tsx`
- Modify: `src/app/hub/page.tsx`
- Modify: `README.md`

**Interfaces:**
- Consumes: `requireOwnerPageSession` from `@/lib/server/auth-guard`; `parseAllowedRepos` from `@/lib/server/github`; `/api/hub/workflows`, `/api/hub/workflows/runs/[runId]/jobs`, `/api/hub/workflows/dispatch`.
- Produces: Complete `/hub/workflows` interactive console and updated `/hub` overview + `README.md` deployment guide.

- [ ] **Step 1: Implement `workflows-console.tsx` and `/hub/workflows/page.tsx`**

- Create `src/components/hub/workflows-console.tsx` (`"use client"`):
  - Repo selector dropdown populated from `allowedRepos`, manual "Refresh" button, and actionable setup banner if `GITHUB_WORKFLOW_TOKEN` or `GITHUB_ALLOWED_REPOS` is not configured.
  - Workflow Runs table showing workflow name, status/conclusion badge, branch, actor, duration, GitHub external link, and an expandable chevron that lazy-fetches `GET /api/hub/workflows/runs/[runId]/jobs?repo=...` on demand.
  - "Run Workflow" Radix Dialog (`workflow_dispatch`) letting the owner pick a workflow, enter branch `ref` (default `"main"`), optionally supply key/value string inputs, and submit `POST /api/hub/workflows/dispatch` with confirmation toast/status.
- Create `src/app/hub/workflows/page.tsx` calling `await requireOwnerPageSession()` and rendering `<WorkflowsConsole />`.
- Update `src/app/hub/page.tsx` to display configured repo count and quick link to `/hub/workflows`.

- [ ] **Step 2: Update `README.md`**

- Document the evolved Portal routes (`/`, `/demos/folio`, `/demos/[slug]`, `/hub/*`), local dev zero-DB fallback mode, Neon + Drizzle push command (`npx drizzle-kit push`), GitHub OAuth + fine-grained PAT setup, and Vercel Hobby deployment checklist.

- [ ] **Step 3: Run full CI verification + context budget audit + security review**

Run:
```bash
npm run typecheck
npm run lint
npm test
npm run build
python ~/.gemini/config/plugins/five-layer-os/scripts/audit-context-budget.py --workspace . --strict
```
Expected: All 5 commands exit `0` with zero warnings or errors.
Then invoke `portal-security-reviewer` against the branch and verify every item in `@portal-release-checklist`.

- [ ] **Step 4: Commit**

```bash
git add src/components/hub/workflows-console.tsx src/app/hub/workflows/page.tsx src/app/hub/page.tsx README.md
git commit -m "feat(hub): ship /hub/workflows remote GitHub Actions console and portal docs"
```
