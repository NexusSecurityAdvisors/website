# Outreach campaign attribution

Related: website #170. Use consistent campaign links so visits from outreach can be distinguished from direct traffic. This convention describes the current implementation; it does not establish that a production lead has reached Zoho or HubSpot.

## Link convention

Use `utm_source=outreach`, `utm_medium=email`, and a lowercase, hyphenated cohort name in `utm_campaign`, such as `dib-dec26`. Use the same campaign name across links in the same outreach cohort.

Example:

```text
https://www.nexussecurityadvisors.com/readiness-check?utm_source=outreach&utm_medium=email&utm_campaign=dib-dec26
```

Use `utm_content` only for an optional non-personal message variant, such as `intro-a`. Do not put names, email addresses, company-confidential details or CRM identifiers in public URLs. URLs can appear in browser history, logs and analytics. Recipient-specific attribution is not implemented by this convention.

## Current field mapping

| Parameter | Browser attribution record (`nsa_attr`) | Consultation intake / Zoho webform field |
|---|---|---|
| `utm_source` | `first.src`, `last.src` | `LEADCF3` |
| `utm_medium` | `first.med`, `last.med` | `LEADCF4` |
| `utm_campaign` | `first.cmp`, `last.cmp` | `LEADCF5` |
| `utm_term` | `first.term`, `last.term` | No dedicated field mapping |
| `utm_content` | Not retained by the custom attribution code | No dedicated field mapping |

The intake uses values on its current URL first, then its session-storage fallback, then stored first-touch attribution. Latest-touch values do not replace the dedicated first-touch fields. Values sent to these three fields are capped at 100 characters; the server allowlists the fields.

The analytics attribution code keeps first touch and latest non-direct touch for 90 days, refreshing expiry on visits. That code clears its record in Europe or when analytics is off. The intake also has a separate URL/session-storage fallback: do not assume the analytics storage rules describe every intake storage path.

The readiness API's contact submission is a different flow from `/api/intake`; the mapping above applies to the consultation intake. A readiness completion alone does not prove these Zoho fields were populated. PostHog may capture campaign properties independently; verify their actual names and values in the project before creating the breakdown.

## Verification checklist

- [ ] Open a campaign URL in a clean test browser with internal traffic tagged; confirm the expected first/latest values where storage is permitted.
- [ ] Navigate to `/get-started` and inspect the request payload: `LEADCF3=outreach`, `LEADCF4=email`, `LEADCF5=dib-dec26`.
- [ ] With an approved test lead, verify the fields in Zoho and the downstream HubSpot mapping. Identify it as a test and follow the normal test-data cleanup process.
- [ ] Check a returning direct visit preserves first touch; a different campaign updates latest touch. Check Europe, opt-out/GPC, blocked storage, and direct-to-intake behavior separately.
- [ ] In PostHog, save readiness page visits broken down by campaign; verify optional content properties before adding that breakdown. Account for internal-traffic exclusions when looking for test events.
- [ ] Record evidence in #170. Keep the ticket open until the production acceptance criteria are met.

Follow-up for `utm_content`: agree on a non-personal identifier convention and a destination field, update both browser persistence and intake mapping, then verify server allowlisting and CRM delivery. Merely adding it to a link is not an end-to-end implementation.
