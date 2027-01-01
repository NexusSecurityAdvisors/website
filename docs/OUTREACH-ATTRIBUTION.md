# Outreach campaign attribution

Related: website #170. Use consistent campaign links so visits from outreach can be distinguished from direct traffic. This convention describes the current implementation; what has been confirmed in production is under Verification below.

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

## Verification

Checked on the live site with marked test leads:

| Date | Path | Link tags | Zoho lead | PostHog |
|---|---|---|---|---|
| 2026-12-31 | `/get-started` | `outreach` / `email` / `test-dec26` | UTM Source, Medium and Campaign filled; Lead Source "Website Inquiry Form" | Visit recorded under the campaign, with `utm_content` |
| 2027-01-01 | `/readiness-check` | `outreach` / `email` / `test-jan27` | The same three fields filled, plus Lead Source "Lead Magnet Download", framework and company size | `readiness_check_answered`, `readiness_check_completed` and `readiness_lead_delivered`, all under the campaign |

- [x] Intake and Readiness Check both fill the three UTM fields in Zoho.
- [x] PostHog insight for Readiness Check visits by campaign saved (2026-12-24). It excludes internal visits, so a test visit tagged `?internal=1` will not show there.
- [x] Automated tests in `tools/tests/site-tools.test.cjs`: a direct return keeps first touch, a new campaign updates only latest touch, records expire after 90 days, nothing is kept in Europe or with analytics off (opt-out, GPC or Do Not Track), and blocked storage does not break the page.

**HubSpot receives none of this.** On 2027-01-01 no contact had been created there since 2026-11-05, and none of the website leads above had arrived. Zoho CRM is the record for website leads. Do not report on outreach from HubSpot.

Test leads are named TEST in Zoho. Delete them there after each check.

Follow-up for `utm_content`: agree on a non-personal identifier convention and a destination field, update both browser persistence and intake mapping, then verify server allowlisting and CRM delivery. Merely adding it to a link is not an end-to-end implementation.
