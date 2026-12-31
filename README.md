# nexussecurityadvisors.com

Static site for Nexus Security Advisors, deployed on **Cloudflare Workers with static assets** (`nexus-website`). GitHub Actions builds the existing Pages Functions into the Worker; `wrangler.jsonc` defines its assets, bindings and routes.

- `site/` – the deployed website (Cloudflare Pages build output directory). Pretty URLs: `/services` serves `services.html`.
- `site/_headers` – security headers (CSP, HSTS, frame, referrer, permissions policies).
- `functions/_middleware.js` – adds a fresh nonce to `script-src` on every HTML response, so Cloudflare's injected bot-detection script is allowed without `'unsafe-inline'`.
- `site/_redirects` – legacy URL redirects.
- `tools/build.py` – rebuilds `site/` from the original Zoho Sites exports in `zoho-export/`.
- `zoho-export/` – original page snippets and assets exported from Zoho Sites (Oct 2026), kept for reference.
- `.python-version` – Python used for the `tools/` scripts (3.14, the same version as the org's other repos).

The [Deploy Worker workflow](.github/workflows/deploy-worker.yml) validates relevant pull requests and deploys relevant pushes to `main`. Its path filters cover `site/`, `functions/`, `wrangler.jsonc` and the workflow itself; documentation-only changes do not deploy. A manual workflow dispatch can also deploy `main`. The workflow compiles `functions/` and uploads the committed `site/` assets. The retained Pages project is a migration fallback, not the production release gate; see [the release runbook](docs/RELEASE.md).

## Local preview and rebuild

```bash
python3 tools/serve.py site                      # preview with the production CSP at http://127.0.0.1:8088
python3 tools/build.py zoho-export site          # rebuild site/ from the Zoho exports (standard library only)
python3 tools/externalise_styles.py site          # move inline CSS into hashed files under site/css/
python3 tools/bundle_styles.py site               # then combine each page's stylesheets into one /css/b-<hash>.css
(cd tools/critical && npm ci) && node tools/critical/critical_css.mjs site   # last: inline each page's critical CSS, hashes go into style-src
```

The Python scripts need only the standard library. `tools/critical/critical_css.mjs` needs Node and the pinned `beasties` in `tools/critical/package.json`; re-run it after any page or CSS change (`check_site.py` fails if a page's critical-CSS hash is missing from `style-src`). Use the version in `.python-version`.

> Note: `build.py` does not produce `site/nexus-favicon-512.webp` (it was added to `site/` directly). Restore it after a rebuild, or add it to `zoho-export/assets/`.

Security contact: see `/.well-known/security.txt` or https://www.nexussecurityadvisors.com/trust#disclosure

## Readiness Check (lead-gen tool)

`/readiness-check` is an interactive 8-question self-assessment (CMMC/800-171, HIPAA, SOC 2, cyber insurance, AI governance). It produces an instant score and top-3 priorities, creates a Lead in Zoho CRM (Lead Source "Readiness Check"), and pre-fills `/get-started` for the follow-up call.

- `site/readiness-check.html`, `site/js/readiness-check.js`: page and client logic (CSP-compliant, no inline script).
- `site/readiness-bank.json`: question bank used by both the page and the API.
- `functions/api/readiness.js`: Cloudflare Pages Function at `POST /api/readiness`. Validates input, blocks bots (honeypot, minimum fill time, and server-verified Turnstile), rate-limits (5 per IP per hour, 3 per email per day), scores server-side, optionally writes the summary with Claude Haiku, and posts the lead to Zoho Web-to-Lead server-side.

The Anthropic API key exists only as a Cloudflare secret. The browser never sees it. Without a key, the tool still works with the built-in report.

### Cloudflare setup (Worker `nexus-website`)
1. **Bindings**: `wrangler.jsonc` binds the existing rate-limit KV namespace as `RL`. Review that configuration before deploying; do not create a replacement namespace as a routine setup step.
2. **Variables and Secrets**: the Worker needs `TURNSTILE_SECRET`. `ANTHROPIC_API_KEY` is optional for AI-generated reports. Store secret values on the Worker, never in Git; retained Pages settings do not configure the Worker. Non-secret variables belong in `wrangler.jsonc`, including optional `AI_DAILY_CAP` (default 150) and exact `TURNSTILE_HOSTNAMES`. Keep production hostnames exact and never include `localhost` or `127.0.0.1` in a production value. The staging hostname currently in the configuration is tracked for cleanup in infra #20.
3. **Edge rules (WAF, rate limiting, URL normalization)**: the custom WAF rules must let `POST` through to `www` on `/api/readiness`, `/api/intake`, `/csp-report` and the analytics relay under `/r7/`, or submissions get Cloudflare's "Sorry, you have been blocked" page and analytics stops. The exact rules and settings are documented in the private `NexusSecurityAdvisors/infra` repo, where a daily drift check compares the live zone with a reviewed baseline. Change them there, not here.
4. Optional: in Zoho CRM, add "Readiness Check" to the Lead Source picklist so leads are tagged cleanly.

### Local test
`npx wrangler pages dev site --kv RL --binding LEAD_SINK=off`. `LEAD_SINK=off` skips the Zoho POST so tests don't create real leads.

## Consultation intake (/get-started)

The 5-step intake no longer posts from the browser straight to Zoho. It sends JSON to `functions/api/intake.js` (`POST /api/intake`), which:

- checks origin and size, and forwards only an allowlist of Zoho fields (the client cannot override form tokens, Lead Source, or add fields)
- requires consent, drops honeypot and too-fast (<8s) submissions with a fake success
- appends the visitor's PostHog anonymous ID (if PostHog loaded and they did not opt out) to the end of the lead summary (`LEADCF6`, shown in Zoho as **Inquiry Message**) as `PostHog ID: …`, the join key between a Zoho lead and its analytics session. Web-to-Lead accepts only fields on the Zoho web form, so move it to a dedicated field once one is added there
- verifies Cloudflare Turnstile server-side (action `intake`, same widget and `TURNSTILE_SECRET` as the Readiness Check)
- rate-limits per IP (5/hour) and per email (3/day) in the `RL` KV namespace, failing open if the binding is missing
- posts the lead to Zoho Web-to-Lead. If Zoho does not clearly accept it, the request is kept in `RL` for 30 days (`lead:failed:intake:*`) and emailed to `LEAD_ALERT_TO` when `ZEPTO_TOKEN` is set. The visitor sees an error if Zoho failed outright (network, 4xx, 5xx) or no copy could be kept
- when `ZEPTO_TOKEN` is set, emails the visitor a fixed acknowledgment and alerts `LEAD_ALERT_TO` to each accepted lead

`/api/intake` is already in the WAF exception above. Local test: `npx wrangler pages dev site --kv RL --binding LEAD_SINK=off`.

## Analytics (PostHog)

Outreach links and the verified intake field mapping are documented in [OUTREACH-ATTRIBUTION.md](docs/OUTREACH-ATTRIBUTION.md). Production CRM delivery and the campaign insight remain tracked in website #170.

- `site/js/analytics.js` and `site/js/readiness-check.js` keep fixed names; their script tags carry `?v=<content hash>` so `/js/*` can be cached for a year. After editing either file run `python3 tools/stamp_assets.py site` (`tools/check_site.py` fails on a stale stamp).
- `site/js/analytics.js` (source copy: `tools/analytics.js`) loads our own PostHog bundle (`tools/posthog`, only the features in use; rebuild with `node tools/posthog/build.mjs`) and sends events through the first-party relay `functions/r7/[[path]].js` (`/r7/*` to PostHog US Cloud), based on [PostHog's Cloudflare proxy](https://posthog.com/docs/advanced/proxy/cloudflare). The relay forwards only to PostHog's two hosts and only for an allowlist of SDK endpoints (anything else returns 404). It rebuilds request headers from an allowlist, so cookies and Authorization (including `phx_` personal API keys) never reach PostHog, caps bodies at 2 MB, and strips `Set-Cookie` from responses. If PostHog adds an SDK endpoint, add it to `API_ROUTES` or those calls will 404. It needs the `/r7/` exception in the edge rules above.
- Page scripts send custom events with `(window.__nsaq = window.__nsaq || []).push([name, props])`, never `posthog.capture` directly: they run before the deferred analytics.js, and the queue is flushed once PostHog initialises. Current events: `intake_step_viewed`, `intake_started` {field}, `intake_blocked` {reason: required | email | consent | turnstile, detail}, `intake_send_failed` {status, error}, `intake_submitted`, `readiness_check_completed`. Never put form contents or contact details in event properties.
- Your own visits: open any page once with `?internal=1` in each browser you use. PostHog's default filter then excludes it. `?internal=0` removes the tag.
- PostHog honours Do Not Track. Session recording is off for every visitor (`disable_session_recording: true` in `analytics.js`), whatever the PostHog project setting says; `/trust` states this, so change both together. Project-side settings (IP discarding, the test-account filter) live in PostHog, not in this repo.

