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

The Readiness Check (`/api/readiness`) fills the same three Zoho fields since #208. It takes the UTM tags from the visit's URL first, then the stored first touch, and adds `utm_source` and `utm_campaign` to the server-side `readiness_lead_*` event. A readiness completion alone still does not prove the Zoho fields were populated.

PostHog records `utm_source`, `utm_medium`, `utm_campaign` and `utm_content` on every page view. The saved insight "Outreach: Readiness Check visits by campaign (real visitors)" breaks visits down by campaign and message variant.

**Email link scanners.** Email security gateways often open the links in a message, so a campaign can show visits the moment it is sent, whether or not anyone read it. The insight excludes their signature (see [READINESS-FUNNEL.md](READINESS-FUNNEL.md)). Do not read raw page views, or a visit within seconds of sending, as interest from a recipient. Starts and completed checks are the signal to follow up on.

## Verification checklist

- [ ] Open a campaign URL in a clean test browser with internal traffic tagged; confirm the expected first/latest values where storage is permitted.
- [ ] Navigate to `/get-started` and inspect the request payload: `LEADCF3=outreach`, `LEADCF4=email`, `LEADCF5=dib-dec26`.
- [ ] (Intake mapping confirmed 2026-12-24: a Nov 17 website inquiry has UTM Source and Medium filled in Zoho. A tagged campaign link and the Readiness Check path are still to be confirmed.) With an approved test lead, verify the fields in Zoho and the downstream HubSpot mapping. Identify it as a test and follow the normal test-data cleanup process.
- [ ] Check a returning direct visit preserves first touch; a different campaign updates latest touch. Check Europe, opt-out/GPC, blocked storage, and direct-to-intake behavior separately.
- [x] In PostHog, save readiness page visits broken down by campaign (saved 2026-12-24). It excludes internal visits, so a test visit tagged `?internal=1` will not show there.
- [ ] Record evidence in #170. Keep the ticket open until the production acceptance criteria are met.

Follow-up for `utm_content`: agree on a non-personal identifier convention and a destination field, update both browser persistence and intake mapping, then verify server allowlisting and CRM delivery. Merely adding it to a link is not an end-to-end implementation.
