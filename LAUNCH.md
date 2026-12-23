# Folio launch checklist

This describes the settings and a local rehearsal, not permission to launch. Owner approval of the policy wording and commercial setup is separate.

## Local rehearsal

In a clean, isolated checkout with the existing dependencies installed, run:

    node scripts/folio-launch-rehearsal.mjs

Use a Node version with native WebSocket and installed Chrome or Chromium. If needed, set the local-only **FOLIO_REHEARSAL_BROWSER** environment variable to the browser executable location. Do not run with local production environment files. The command builds with invented settings, binds a local test server, intercepts fake checkout and license replies in an isolated browser, checks the editor and saved files offline, and prints a pass/fail result. Artifacts remain in the named temporary folder. No real license, Payhip, Stripe, domain, payment, or deployment is used. To prove the rejection assertion detects a broken flow, run the same command with the argument `--break-invalid`; it must exit unsuccessfully. The real license endpoint in the rehearsal is separately checked to fail closed.

## Deployment settings

Set these in the intended Vercel project and deployment environment after approval; the public settings are read by the build and a new deployment is needed for changes.

| Setting | Location | Purpose |
|---|---|---|
| `NEXT_PUBLIC_FOLIO_SITE_EXPORT` | Public build/deployment environment | Enables the commercial pages and the paid download dialog. Leave unset until launch is approved. |
| `NEXT_PUBLIC_FOLIO_HOST` | Public build/deployment environment | Identifies the dedicated product hostname; changes routing and canonical metadata on that address. Leave unset to preserve the existing portfolio routing. |
| `NEXT_PUBLIC_FOLIO_CHECKOUT_URL` | Public build/deployment environment | Links to the verified checkout; when unset there is no purchase link. |
| `NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL` | Public build/deployment environment | Displays the approved support contact in the policy pages; omit until ready. |
| `FOLIO_PAYHIP_PRODUCT_SECRET` | Private server-only deployment environment | Permits server verification with the payment provider. Never place it in a public variable, repository, screenshot, or handoff. Without it verification fails closed. |

Before a real launch, verify ownership and routing, approved policy text, support contact, real purchase and refund behavior, provider key verification, and deployment telemetry paths. The local rehearsal proves only the browser flow with mock provider replies; unit tests separately cover server verification logic, not a live provider.

## Switch sales off

Unset the sales feature setting in the deployment environment and rebuild/redeploy. Verify that sales and policy pages and the paid export control are unavailable and the license endpoint refuses requests. Check both the product address and personal portfolio address. Do not assume changing the checkout or secret alone hides sales. Handle existing customer support/refund obligations separately; turning off sales is not a refund or a recall of previously saved files.
