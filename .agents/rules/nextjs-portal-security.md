---
trigger: glob
globs: "src/app/**/*.ts, src/app/**/*.tsx, src/lib/**/*.ts"
---

# Next.js 16 Portal & Security Rules

- **Server-First Auth Enforcement**: Never rely solely on client redirects or hidden navigation links to protect `/hub/*` or `/api/hub/*`. Verify the authenticated session and single-owner allowlist (e.g., exact GitHub user ID or verified Zero Trust identity) inside every Server Component, Server Action, and Route Handler.
- **Secret Isolation**: Keep GitHub PATs, webhook secrets, OAuth client secrets, and database credentials strictly in server-only modules (`import "server-only"` where applicable) and never return raw secrets in JSON responses or serialized RSC props.
- **External API Proxy Hygiene**: Validate and sanitize inputs before calling upstream APIs (GitHub Actions, deployment providers, webhooks), apply explicit timeouts, and avoid leaking upstream stack traces to the client.
- **Design Token Consistency**: Reuse `[data-theme]` CSS variables (`bg-pf-bg`, `shadow-pf`, `font-pf-display`, etc.) from `src/app/globals.css` and `src/lib/themes.ts` so public showcase pages stay visually cohesive across `minimal`, `brutalist`, and `glass` themes.
- **Zero-Allocation Render Paths**: Keep high-frequency UI handlers (split-pane drag, live editor typing) lightweight and preserve deferred parsing so keystrokes never block the main thread.
