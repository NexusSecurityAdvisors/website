# Readiness funnel diagnostics

Related: website #169. The start event is emitted after a checklist is selected and Start is clicked; a page view alone is not a start. The local regression test exercises the actual script and question bank, including starts before the deferred analytics loader runs.

Use a PostHog funnel scoped to `/readiness-check`: `$pageview` → `readiness_check_loaded` → `readiness_check_started` → `readiness_check_answered` → `readiness_check_completed`. Break down starts by `track`. The loaded step is new, so compare only periods after its deployment.

Since the free-score change, the visitor sees their percentage and band before the contact form, and `readiness_check_score_shown` (`track`, `band`) fires with `answered`. The browser computes that preview with the same arithmetic and bands as `scoreIt()` in `functions/api/readiness.js` (a test checks every reachable score on every track); the server score stays authoritative for the report and the lead. Compare `answered` → `completed` before and after the change to see whether showing the score first lifts completions.

Between `answered` and `completed` the visitor must enter contact details, consent, pass Turnstile and get a successful `/api/readiness` reply. Three events show where that step stops: `readiness_check_submit_blocked` (`reason`: `contact_invalid`, `consent_missing` or `turnstile_pending`; nothing was sent), `readiness_check_submitted` (the request went out), and `readiness_check_submit_failed` (`reason`: `http` with the response `status`, or `network`). An answered visitor with none of these left at the contact form without trying; `submitted` without `completed` points at the API, Turnstile or an edge rule, and `status` says which. A non-JSON reply, such as an edge block page, is reported as `http` with its status, not as a network error. These events carry only `track`, `reason` and `status`: no answers or contact data.

Inspect `readiness_check_load_failed` and `readiness_check_blocked` separately. Block reasons are `bank_loading`, `bank_failed`, and `track_required`. These diagnostics contain no answers, contact data, URL or exception text. They use the existing analytics queue and remain subject to the site's privacy opt-out and production-host checks.

Zero starts does not by itself identify a UX defect. Check question-bank failures, blocked starts, analytics opt-out/ad blockers, and whether the current script is deployed before interpreting the funnel. Local tests verify event emission, not delivery to PostHog.

After deployment, verify a tagged internal test visit in PostHog, save the funnel, and record the deployment date and result in #169. Keep that issue open until the saved insight and observed events satisfy its acceptance criteria. Do not submit a real lead merely to test the started and answered steps.

Entry links: `/readiness-check?track=<id>` pre-selects a checklist, and `readiness_check_loaded` then carries `preset: <id>`. Break loads down by `preset` and by `$referrer` to see which pages send visitors in (Regulatory Watch links to `cmmc`, `hipaa` and `aigov`).
