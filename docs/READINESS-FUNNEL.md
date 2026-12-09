# Readiness funnel diagnostics

Related: website #169. The start event is emitted after a checklist is selected and Start is clicked; a page view alone is not a start. The local regression test exercises the actual script and question bank, including starts before the deferred analytics loader runs.

Use a PostHog funnel scoped to `/readiness-check`: `$pageview` → `readiness_check_loaded` → `readiness_check_started` → `readiness_check_answered` → `readiness_check_completed`. Break down starts by `track`. The loaded step is new, so compare only periods after its deployment.

Inspect `readiness_check_load_failed` and `readiness_check_blocked` separately. Block reasons are `bank_loading`, `bank_failed`, and `track_required`. These diagnostics contain no answers, contact data, URL or exception text. They use the existing analytics queue and remain subject to the site's privacy opt-out and production-host checks.

Zero starts does not by itself identify a UX defect. Check question-bank failures, blocked starts, analytics opt-out/ad blockers, and whether the current script is deployed before interpreting the funnel. Local tests verify event emission, not delivery to PostHog.

After deployment, verify a tagged internal test visit in PostHog, save the funnel, and record the deployment date and result in #169. Keep that issue open until the saved insight and observed events satisfy its acceptance criteria. Do not submit a real lead merely to test the started and answered steps.
