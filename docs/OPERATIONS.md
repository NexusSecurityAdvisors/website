# Site operations: CI, monitoring and security controls

How changes to nexussecurityadvisors.com are checked, deployed and watched.

```mermaid
flowchart LR
    PR[Pull request] --> SC[Site checks<br/>headers · CSP · links · sitemap]
    PR --> LH[Lighthouse<br/>a11y · SEO · perf]
    PR --> CQ[CodeQL<br/>JS · Python · Actions]
    PR --> Z[zizmor<br/>workflow audit]
    SC & LH & CQ --> M{main protected<br/>PR required}
    M -->|relevant push| CF[Deploy Worker workflow<br/>functions + site/ assets]
    CF --> MON[Daily production monitor<br/>live headers · TLS · security.txt]
    MON -->|failure| I[(Monitor issue,<br/>auto-closes when healthy)]
```

## Workflows

| Workflow | Runs | Checks |
|---|---|---|
| [Deploy Worker](../.github/workflows/deploy-worker.yml) | relevant push/PR; manual | Compiles Pages Functions and dry-runs the Worker build. Deploys `nexus-website` only on `main` outside PR events, using the `cloudflare` environment. Routes and bindings are defined in `wrangler.jsonc`. |
| [Site checks](../.github/workflows/site-checks.yml) | push, PR | `tools/check_site.py`: required security headers, strict `script-src`, `frame-ancestors 'none'`, HSTS ≥ 180 days, no executable inline scripts, every internal link and asset resolves, sitemap ↔ pages, `security.txt` fields and expiry ([RFC 9116](https://www.rfc-editor.org/rfc/rfc9116)). Then [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) on key pages on desktop and mobile, served by `tools/serve.py` with the headers from `site/_headers` (both CSPs on `/`, as Cloudflare sends them). Best Practices must be 100, accessibility and SEO ≥ 90. |
| [Production monitor](../.github/workflows/monitor.yml) | daily | Same header checks against the live site, CSP drift vs. `site/_headers`, TLS certificate ≥ 21 days, live `security.txt` expiry. Opens one issue on failure and closes it when healthy. |
| [CodeQL](../.github/workflows/codeql.yml) | push, PR, weekly | JavaScript, Python (`tools/`) and workflow analysis |
| [Workflow security](../.github/workflows/workflow-security.yml) | `.github/` changes, weekly | [zizmor](https://docs.zizmor.sh/) audit, results in code scanning |
| [Dependabot](../.github/dependabot.yml) | weekly | Updates for SHA-pinned Actions |

All workflows start from `permissions: {}`, grant each job only what it needs, pin actions to commit SHAs and never persist the checkout token.

## Repository security settings

- `main` is protected by a ruleset: changes arrive by pull request, force-push and deletion are blocked.
- Secret scanning with push protection, Dependabot alerts and security updates, malware alerts, and private vulnerability reporting are enabled.

## Run the checks locally

```bash
python3 tools/check_site.py           # repository checks
python3 tools/check_site.py --live    # plus the production site
npx -y @lhci/cli@0.15.1 autorun       # Lighthouse, desktop (needs Chrome); add --config=.lighthouserc.mobile.json for mobile
```

## Routine reminders

- **security.txt** must be re-dated before `Expires` (currently 2027-10-01); CI fails 30 days before and warns at 90.
- **HSTS** in `site/_headers` is one year (`31536000`) with `includeSubDomains; preload`. Preserve HTTPS support across subdomains; verify the live header when changing edge configuration.
- **Cloudflare Web Analytics**: verify any beacon against the current CSP and privacy behavior before enabling it. The retained Pages project's Metrics settings do not establish analytics coverage for the production Worker. PostHog configuration is documented in the README.
- **Lead-source attribution**: `site/js/analytics.js` stores first-touch and latest-touch source (UTM, ad click IDs, referrer incl. AI assistants) in `localStorage` key `nsa_attr` for 90 days; `/get-started` sends it to Zoho CRM (UTM fields LEADCF3–5 and the Description summary). Disclosed on `/trust#privacy`.
- **Undelivered leads**: when Zoho does not confirm a lead, the function keeps it in the `RL` KV namespace for 30 days (`lead:failed:*`), emails it to `LEAD_ALERT_TO` if `ZEPTO_TOKEN` is set, and sends `intake_lead_failed` or `readiness_lead_failed` to PostHog. Check those events weekly; if one shows `emailed` other than `sent`, read the KV copy before it expires.
- **Lead emails**: with `ZEPTO_TOKEN` set, each accepted consultation request sends the visitor an acknowledgment and alerts `LEAD_ALERT_TO` (default info@). `intake_lead_delivered` in PostHog carries `ack` and `alert`: `sent`, `error` or `unconfigured`. `unconfigured` means the Worker has no `ZEPTO_TOKEN`, so nobody was emailed. Set it with `npx wrangler secret put ZEPTO_TOKEN --name nexus-website`, then send one test request and confirm both read `sent`.
- **AI crawlers** are explicitly allowed in `robots.txt`; `llms.txt` gives AI assistants a plain-text map of the site. Keep both in step when pages are added.

References: [OWASP Secure Headers Project](https://owasp.org/www-project-secure-headers/) · [MDN: Content-Security-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy) · [RFC 9116: security.txt](https://www.rfc-editor.org/rfc/rfc9116) · [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/)

Releases, verification and rollback: see [RELEASE.md](RELEASE.md). Production change history: [CHANGELOG.md](../CHANGELOG.md).
