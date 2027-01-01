# Changelog

## 2027-01-01

- `/get-started`: the security check loads once the page has loaded instead of competing with the first paint, which had cut its mobile PageSpeed score to 87. If it fails to load, pressing Send tries again instead of asking the visitor to refresh. A browser check covers this.
- All pages: the shared script no longer measures the page on load unless the page has a steps section, which removes a forced reflow (#131).

## 2026-12-31

- New page `/pricing`: ongoing support at $250 an hour, one-time assessments at $6,500 and quick consulting at $350 an hour, with the monthly math shown and cited 2026 market prices. Linked from `/services`, `/ai-consulting` and `/get-started`. "One-off work" is now "Quick consulting for a few hours", so it is not confused with fixed-price assessments.
- Home page: seasonal snow on the hero (#217), December 1 to January 31 by the visitor's own date. It settles on the risk summary, the two buttons and the strip below, can be swept aside, and takes snowballs. Pause, Clear and Turn off work by mouse, touch and keyboard. Nothing loads before the visitor's first action, with reduced motion set, or out of season. The switch and settings are in `site/js/home-motion-*.js`. `/trust` mentions the one saved choice.
- Pricing: `/ai-consulting` and `/get-started` now publish hourly rates: $250 for ongoing work under a monthly plan, and $350 for one-off work, approved by the client before it starts.
- Lead tracking: Zoho's new confirmation page is recognized, so leads that arrive are recorded as delivered. It now keeps the return address in an attribute that its script reads. Three test leads had been logged as failed although they were in the CRM.
- Lead tracking: when Zoho's confirmation page is not recognized, the failure event now also shows the code around the return address, with every word outside a fixed list masked, so the check can be corrected. Two test leads that did arrive were logged as failed.
- Lead tracking: the `intake_lead_delivered` event now says whether the visitor's acknowledgment email was `sent`, failed (`error`) or could not be sent because `ZEPTO_TOKEN` is missing (`unconfigured`). Before, a missing token was silent. A test now covers Zoho's confirmation page with an escaped return address on this form.
- `/resources`: library sections that have not rendered yet now reserve their real height, so the page jumps less while scrolling and passes the touch target check (#205).

## 2026-12-30

- New page `/insurance-readiness-sprint`: what the fixed-scope review covers, what we ask for and common questions, with a sample report for a made-up company and the full request list as PDFs. Linked from `/services` and `/cyber-insurance-readiness-check`.

## 2026-12-27

- Facts: the ISC2 Certified in Cybersecurity exam is listed as paid on `/careers` and `/resources`, now that ISC2 has closed its free program. `/personal-security` and five of its PDFs are corrected on Windows Find My Device (locates and locks, does not erase), Quick Share, SIM PINs, Lockdown Mode, Stolen Device Protection, the order of first-hour steps and California's DROP platform, and no longer claim that every step is free or built in.
- Analytics: click and scroll heatmaps and automatic script error reports are off until the privacy notice covers them. Page views, button and form events, and the reports that say whether a request was delivered are unchanged.
- Checks: every pull request that changes the site now opens all pages in Safari's and Firefox's engines at phone and desktop size, and tries the scroll effects, menu, Readiness Check, calculator and request form (`tools/browser_check`). Until now only Chrome was tested.
- Checks: the Safari check no longer fails on the style tag that Playwright itself adds when it takes a screenshot.
- Copy: `/cyber-readiness-assessment`, `/partners` and the sample report PDF now match the independence policy on vendor referral fees: any fee is disclosed before the client decides.

## 2026-12-26

- Our Approach: in "A typical first 90 days", a line fills from week 1 to day 90 as you scroll down and empties as you scroll back up. With reduced motion set, without JavaScript and in print, the finished list shows.

## 2026-12-25

- Password checker on `/resources`: padded common words, keyboard runs and repeats ("Password123456789") were rated Strong and now score Weak or lower. Random passwords containing dashes, including ones from its own generator, are no longer misread as passphrases.
- Lead tracking: Zoho's confirmation page is now recognized when it writes the return address in escaped form. When a reply is still not recognized, the failure event records what kind of page it was (never its text), so a lead that did arrive can be told apart from one that did not.
- CMMC facts: incident reporting now points to the DC3 portal that replaced DIBNet, on `/checklists` and in the CMMC checklist, readiness pack and tabletop kit downloads. `/government` and Regulatory Watch say when an SPRS self-assessment is required now that DFARS 252.204-7019 has ended, and link the version of SP 800-171 that DoD uses (Rev. 2).
- Regulatory Watch: adds the HIPAA Privacy Rule update (compliance July 19, 2027) and CIRCIA; corrects Utah's AI law and the advice on registering with ENISA. The CRA page states when each final report is due and which products are excluded.
- Other facts: AI consulting market range updated to $1,500 to $25,000, with a rewritten price-comparison FAQ; the EU AI Act 2030 row clarified; RFC 9846 dated July 2026 (page and scan checklist PDF); ISO/IEC 42001 labeled Paid.
- Copy: no more "pass your audit" wording; the home FAQ shows the assessment prices; "Book" buttons that open a request form now say "Request"; the Readiness Check says plainly that we will email; one name, "Security Posture Assessment", in every footer.
- Risk Lab: scores use the same bands as the client report (15 to 25 Critical, 9 to 12 High, 4 to 8 Medium, 1 to 3 Low), so a rating means the same thing in both.
- Accessibility: the Risk Lab works in Windows high-contrast mode; the ransomware drill says which answers were right in words; the drill, sample report, account worksheet, Risk Lab and read-aloud controls keep keyboard focus; the `/approach` radar stops within five seconds and the cursor no longer blinks; `/policies` has the accessibility menu.
- Tools: the downtime calculator treats blanks as zero and reports use once, on first input; Readiness Check answers survive Back; checklist notes typed just before leaving are saved, and a blocked browser store is reported.
- Analytics relay (`/r7`): serves only our own project's config, requires this site's Origin on POST, and adds `nosniff` and a deny-all CSP. New tests in `tools/tests/site-tools.test.cjs`.
- Performance: the moving dots behind page headers draw in far fewer steps, at about 30 frames a second, which cuts their script time by about 65% on a slowed phone profile; the look is unchanged. The menu script no longer measures the page on every resize (#202, #205).
- Get Started: the "What to expect" cards slide in from alternating sides as you scroll down and hide again as you scroll back up. With reduced motion set, without JavaScript and in print they simply show.

## 2026-12-24

- Readiness Check on phones: the first checklist choice now shows without scrolling, and Start is about 200px higher (tighter hero and option spacing under 600px; desktop unchanged). The "17 visitors, zero starts" reading in #169 was mostly automated link scanners, not a broken event; `docs/READINESS-FUNNEL.md` says how to filter them out.
- Team review fixes, privacy: visitors in Cyprus, Ceuta, Svalbard and the French overseas regions now get the cookieless mode `/trust` promises Europe. Self-assessment, quiz, ransomware drill and Risk Lab clicks are no longer captured by analytics. CSP reports from both policies go through `/csp-report`, which no longer forwards the visitor's IP address. PostHog gets page addresses and referrers without their query string, and no ad click IDs (campaign tags are kept). The Worker no longer keeps invocation logs, which held visitor IP addresses; its own log lines stay. `/trust` now describes the Readiness Check's source data, the server-side records sent when analytics is off, the 30-day backup copy of undelivered requests, the Thinkers360 badges, Turnstile, and what analytics records about tool use. The five framework check pages say what the AI summary uses. The downtime calculator no longer reports the number of days.
- Consultation form: a request Zoho does not clearly accept is no longer lost while the visitor sees "received". It is kept in KV for 30 days (`lead:failed:intake:*`) and emailed to info@ when `ZEPTO_TOKEN` is set; the visitor sees an error if Zoho failed outright or no copy could be kept. A new PostHog event without personal data (`intake_lead_delivered` / `intake_lead_failed`) shows each result. Acceptance rules are shared with the Readiness Check (`functions/_lib/zoho.js`). `/api/readiness` answers 400, not 500, to malformed bodies.
- Accessibility: the menu button is no longer cut off on phones narrower than 386px; forms name the field that stopped a submit, show the message under it and move to it; the Readiness Check moves focus to each step and ties every question to its answers; comparison tables keep their column names on phones; hero motion stops after 5 seconds and the framework ticker has a pause button; form borders meet 3:1 contrast; the desktop menu closes with Escape.
- Performance: the hero animation no longer keeps the main thread busy, the first scroll and size reads wait until after first paint, and the 30 hidden sections no longer animate at load (#202, #205).
- Content: Regulatory Watch updated for NIST's draft AI RMF 2.0, California SB 1000, Colorado's final rules and the CMMC lawsuit; the AI guide and EU AI Act timeline corrected; the garbled NIS2/CRA note on `/approach` fixed; the Readiness Check no longer promises priorities before the contact step; the fixed-price answer states the published prices; expired and undated claims removed.
- Search: `/services` has its own title; the assessment, framework checks, ransomware drill and CRA pages are linked from related pages; `llms.txt` lists seven more pages; the default checklist is readable without JavaScript.
- Readiness Check leads now carry UTM source, medium and campaign into Zoho (the same fields the intake form fills), taken from the visit's URL or the first-touch source `analytics.js` keeps. The server-side `readiness_lead_*` PostHog event adds `utm_source` and `utm_campaign`, so an email or LinkedIn campaign shows up in the CRM and in PostHog.
- Home page: the browser was blocking the inlined critical CSS again. Cloudflare sends the global CSP on `/` along with the page's own, and browsers enforce both; #152 added the home hash to the global rule by hand, and the next regeneration (#193) dropped it. `critical_css.mjs` now writes it, and `check_site.py` fails if it is missing.
- Get started FAQ: three new answers, on fixed-price assessments, signing a BAA for HIPAA work, and early-stage startups (#163, #164, #165), with matching FAQ structured data. `docs/OUTREACH-ATTRIBUTION.md` now covers Readiness Check leads and email link scanners (#170).
- PostHog loads from a pinned version (`/r7/static/1.467.12/array.js`), which the relay caches for a year, instead of the moving one-day file. To upgrade, change the version in `tools/analytics.js`, copy it to `site/js/`, and run `stamp_assets.py`.
- Lighthouse CI tests the pages with their real response headers, including both policies on `/`, on desktop and mobile, and fails below 100 for Best Practices. Before, it served `site/` without headers, so a page whose CSS was blocked by the CSP still passed (#199).
- Production monitor: the daily check now fails, and opens an issue, when any CSP policy sent with the home page blocks its inlined critical CSS. It reads every policy Cloudflare sends for `/`, so the expected second policy no longer triggers the drift warning on every run (#198).
- Faster page loads: four page scripts measured the page before it had painted, which forced an extra layout (123 ms on `/resources` in a mobile test); they now wait a frame, and so does the animated background. Resource library sections are laid out as they come near the screen (#205). In local mobile tests `/resources` goes from 237 ms to about 100 ms of blocking time.
- Home page: Cloudflare's bot-detection script is no longer blocked by our CSP. The middleware put the per-response nonce in the first policy only, and `/` is sent with two; it now goes in every one.
- PostHog is now our own bundle with only the features in use: page views, clicks, heatmaps, errors and cookieless mode for Europe (#203). It is 96 KB gzipped instead of 119 KB, comes from `/js/`, and no longer pulls in `dead-clicks-autocapture.js`, which heatmaps loaded whatever the dead-click setting said (#200). Heatmaps no longer mark dead clicks. To upgrade, change the version in `tools/posthog/package.json` and run `tools/posthog/build.mjs`.

## 2026-12-23

- Publications, about and home pages: Forbes count updated from 63 to 65 (11 bylined, 54 Expert Panel; 93 with Fast Company), checked against Dan's Forbes Councils member profile. Adds "Your AI Agents Have The Keys, But Who Signed Off On That?" (Dec 2026) and the "Digital Product Defaults" panel (Nov 2026). `check_site.py` now fails when the totals and the list disagree.
- Fast Company count updated from 14 to 28 (1 bylined, 27 Executive Board panels), from the Executive Board site search. The 14 missing panels are listed on the publications page.
- Structured data: Dan's Person node uses the `@id`, title, description and profile links shared with DanSorensen.info, and is defined on the about and publications pages, which only pointed to it before. The company node names him as founder through that `@id`.
- PostHog session recording is now off for every visitor, not only those in Europe. Page analytics, HubSpot, cookieless mode for Europe and the opt-outs are unchanged. The privacy notice on `/trust` says so and is re-dated.
- Do Not Track now stops HubSpot's tracking code as well as PostHog, the same as Global Privacy Control. `/trust` says the site honors both, but with Do Not Track on HubSpot still loaded and set its cookies. The privacy-choices button says when Do Not Track has turned analytics off.

## 2026-12-17

- Readiness Check leads are no longer lost silently. Zoho had no "Readiness Check" leads at all: the function sent Lead Source "Readiness Check", which is not a Lead Source picklist value, and treated any Zoho reply below 400 as success, after the visitor already had their report. It now sends "Lead Magnet Download" (override with `READINESS_LEAD_SOURCE` once "Readiness Check" is added to the picklist) and counts a lead as accepted only when Zoho sends the browser back to the return URL. A lead Zoho did not accept is logged (`lead_not_accepted`), kept in the `RL` KV namespace for 30 days under `lead:failed:*`, and emailed to info@ when `ZEPTO_TOKEN` is set. A server-side PostHog event, `readiness_lead_delivered` or `readiness_lead_failed`, records each outcome with no personal data, so delivery is visible even for visitors whose browser turns analytics off. Tests cover accepted, rejected, redirected, failed and unconfigured cases.

## 2026-12-16

- Align the homepage inquiry estimate with the shortened one-minute form; correct stale HSTS and Pages analytics operations notes.
- Keep JavaScript line endings consistent across Windows and CI so asset stamps remain reproducible; make the score-parity test tolerate CRLF and report missing function extraction clearly.

## 2026-12-16

- Structured data: six pages (EU CRA readiness, security posture assessment, partners, sample report, ransomware drill, downtime calculator) carried the government page's JSON-LD, so search engines read them as "Cybersecurity for Government Contractors" with a CMMC/DFARS service. Each now has its own WebPage name and description, breadcrumb label and, on the three service pages, a Service that matches the page; the drill, calculator and sample report no longer claim a service. Across every other page, the JSON-LD page name and description now match the page's `<title>` and meta description, and the breadcrumb label matches the title without the "| Nexus" suffix.
- Five Readiness Check landing pages, one per checklist, so each can rank on its own: `/cmmc-readiness-check`, `/hipaa-readiness-check`, `/soc2-readiness-check`, `/cyber-insurance-readiness-check`, `/ai-governance-readiness-check`. Each lists the checklist's 8 questions with the fix for each (from `readiness-bank.json`), how the check works, four FAQs with `FAQPage` JSON-LD, and buttons to `/readiness-check?track=<id>`. Built from the `/cra-readiness` shell and its existing classes; in the sitemap; linked from the Readiness Check page. Critical CSS regenerated for all pages: besides the new pages, this drops the stale `.s-19bebd84` rule that every page still inlined after #182 removed its last use.
- Readiness Check links: `/readiness-check?track=<cmmc|hipaa|soc2|insurance|aigov>` opens the check with that checklist already selected (unknown values are ignored; `readiness_check_loaded` reports the preset). Regulatory Watch now ends its CMMC, HIPAA and three AI panels with "See where you stand", linking to the matching checklist.
- Readiness Check shows the score first. After the last question, visitors now see their percentage, band and number of areas to strengthen before the contact form; the form unlocks the full report (top priorities and every gap). The score is computed in the browser from the public question bank with the same arithmetic and bands as the server, and a test checks they agree for every reachable score on every track. New event `readiness_check_score_shown` (track and band only). The button now reads "See my full report".

## 2026-12-15

- Partners page: "commission-free" now reads "no vendor commissions", and the cost answer says the referral fee is one Nexus pays the partner and is disclosed to the client in writing, matching the conflict-of-interest policy.
- Readiness Check: the contact step now reports why a submit stopped. New analytics events `readiness_check_submit_blocked` (contact invalid, consent missing, security check pending), `readiness_check_submitted` and `readiness_check_submit_failed` (HTTP status or network). They carry only the track, a reason and a status, never answers or contact details. A non-JSON reply from `/api/readiness`, such as an edge block page, now shows the "Something went wrong… email us" message instead of "Network error". Tests cover each path; `docs/READINESS-FUNNEL.md` explains how to read them.
- Government page: the SDVOSB statement now names the certifying program (SBA VetCert) and links to SBA's public VetCert search so primes and agencies can confirm status.

## 2026-12-11

- About, home and publications pages: Forbes count updated from 60+ to 63 (77 with Fast Company), to match the publications summary and DanSorensen.info. *The AI Mindset* credited as "contributing co-author", and the founder title on the About page reads "Fractional vCISO & AI Governance".

## 2026-12-10

- Get started: four new buyer FAQ answers (audits and attestation, frameworks, assessment data handling, working with MSPs and audit firms) consistent with the published services and policies pages (the audit answer distinguishes CMMC self-assessments from C3PAO certification assessments per 32 CFR 170), and the pricing answer now names the fixed-fee assessments. Public copy no longer implies existing clients on /get-started, /ai-consulting and /regulatory-watch (#160, #161, #162, #166).

## 2026-12-09

- Accessibility and copy audit: header and landmark structure fixed on every page (axe WCAG 2.2 AA scan now reports no violations across 70 pages), Instagram icon labelled, table regions named, CMMC answers reworded to a defensible self-assessment now and certification-ready later, and Forbes and Fast Company counts aligned to 60+ and 14 (#179).
- Document outreach campaign links, existing Zoho field mappings, missing `utm_content` support, and the end-to-end verification checklist (#170).

## 2026-12-08

- Readiness check: distinguish loading, failed question-bank loads and missing checklist selection in privacy-safe analytics; add regression checks for the started/answered funnel and document post-deployment verification (#169).

Production changes to www.nexussecurityadvisors.com, newest first. Every merge to `main` deploys automatically (see [docs/RELEASE.md](docs/RELEASE.md)).

Add a line here in the same PR as the change. Format: what changed for visitors or operators, then the PR number.

## 2026-12-07

- Consultation intake rejects request bodies over 48 KiB while reading them, before calling Turnstile or Zoho.

## 2026-12-01

- Fixed: the ransomware drill, downtime calculator and sample report pages load their interactive styles again (`ia-*`: steps, choices, feedback, `.ia-hide`). #159 pointed them at the shared site bundle, which doesn't include `interactive-1.css`. They now use `b-749f5b5bf0.css` (`interactive-1.css` + `b-18b8593ee9.css`), the bundle #157 meant to ship, rebuilt byte for byte from its content hash.
- Fix: the six conversion pages (posture assessment, partners, CRA readiness, guided sample report, downtime calculator, ransomware drill) loaded `a11y-tools-2.js` and a removed CSS bundle, so `check_site.py` failed. They now load `a11y-tools-3.js` and the same CSS bundle as their sibling pages.
- Accessibility tools: the floating button's icon is built with DOM calls instead of `innerHTML`, so the one HTML write on every page no longer needs a Trusted Types exception. The script is renamed to `a11y-tools-3.js` because `/js/*` is cached for a year. The button looks and behaves the same.
- Headers: removed the Trusted Types report-only header and its `tt` reporting endpoint (added in #147). In four days it showed that Trusted Types can't be enforced without reworking HubSpot's tracking script (it writes `innerHTML` and builds an iframe with `srcdoc`) and about 15 `innerHTML` writes in the site's own scripts. Chrome also lists report-only violations as DevTools issues, which held PageSpeed Best Practices below 100.

## 2026-11-30

- Operations: replace obsolete Pages production deployment, preview, binding and rollback instructions with the configured Worker workflow; preserve the Pages fallback pending infra #20 cleanup.

## 2026-12-01

- Home page: new "Why we exist" section stating the Nexus mission, vision and what we do, with links to the free readiness check, checklists and guides ([#171](https://github.com/NexusSecurityAdvisors/website/pull/171))

## 2026-11-25

- Tooling: `check_site.py` fails when `site/_headers` has more than 90 header rules (Cloudflare Pages caps a `_headers` file at 100), so the per-page CSP rules cannot hit the cap silently.

## 2026-11-19

- Fix: the #139 deploy was rejected because both global CSP lines in `_headers` grew past Cloudflare's 2,000-character line limit (27 style hashes). `critical_css.mjs` now writes one generated `_headers` rule per page that detaches the global CSP headers and sets them again with that page's hash only. The global rule keeps just the 404 page's hash. `check_site.py` now fails on any `_headers` line over 2,000 characters and on per-page CSPs that drift from the global one. `serve.py` applies the per-page CSP rules.
- Performance: each page now inlines the CSS it uses in `<style data-critical>`, and the full bundle loads at the end of `<body>`, so no stylesheet blocks first paint (PageSpeed render-blocking, #132). The CSP stays free of `'unsafe-inline'`: `tools/critical/critical_css.mjs` writes each block's SHA-256 into `style-src`, and `check_site.py` rejects any inline style whose hash isn't listed. `externalise_styles.py` leaves `data-critical` blocks alone.
- Performance: PostHog real-user web vitals turned off (`capture_performance: { web_vitals: false }`, and in the project settings), so `web-vitals-with-attribution.js` and its polyfills no longer load (PageSpeed: legacy JavaScript, #133). PageSpeed / Lighthouse CI still measure Core Web Vitals.
- Performance: Nexus logo variants (200/300/360/440 px) recompressed (WebP q70, visually unchanged): 5.7→3.6, 9.5→6.4, 12.4→8.5 and 14.7→10.4 KB (PageSpeed: improve image delivery). New content-hashed file names, all references updated.
- Performance (PageSpeed, mobile and desktop): the founder headshot on the home page is served as content-hashed 56/112/168 px variants with `srcset` (was one 360 px file shown at 56 px, cached for one day), so it is about 2 KB instead of 12 KB and cached for a year. PostHog surveys are turned off (`disable_surveys`; the site has none), so `surveys.js` and its second copy of DOMPurify no longer load (PageSpeed: duplicated and unused JavaScript). Feature-flag loading and dead-click capture are off too (no flags or experiments in the project; dead clicks averaged one event a week), dropping the `/flags` request and `dead-clicks-autocapture.js` (#133).

## 2026-11-18

- Performance: the four Inter files (400/500/600/700, 96.7 KB) are replaced by one Inter variable font trimmed to the same 230 characters and the 400–700 weight range (34.6 KB, content-hashed and preloaded), so the first screen no longer waits on three late font downloads.
- Performance: the mobile-menu script loads with `defer` instead of blocking the parser near the top of every page, and the scroll-progress script's first measurement waits one animation frame, removing a 30 ms forced reflow at startup (PageSpeed: forced reflow, network dependency tree). Both files renamed to their new content hash.
- Performance: `analytics.js` and `readiness-check.js` are cached for a year like the other scripts instead of revalidating on every page view. They keep their names; script tags carry `?v=<content hash>`, stamped by the new `tools/stamp_assets.py` and enforced by `tools/check_site.py`.
- Performance: PostHog and HubSpot now start after the page has loaded and the main thread is idle (3 s cap), so their scripts no longer compete with first paint (PageSpeed: unused, duplicated and legacy JavaScript, forced reflow). Page events queued before then are still sent. `tools/analytics.js` re-synced with the live file (it had drifted before #111).
- CSP: removed `style-src-attr 'unsafe-inline'` (back to `style-src 'self'` only). It was added in #118 for HubSpot's consent banner, which is now disabled: Europe gets cookieless analytics without HubSpot (#111), so no banner is shown anywhere.
- Privacy (infra#37): no cookie banner. Visitors in Europe (EU/EEA, UK, Switzerland, by browser time zone) get PostHog in cookieless mode, no HubSpot tracking code and no lead-source attribution storage; HubSpot/PostHog cookies left from earlier visits are cleared. Everyone else is unchanged. Footer "Cookie settings" (which reopened a banner that never existed) is now "Privacy choices", linking a new /trust#privacy-choices section with a button to turn analytics off in this browser; Global Privacy Control is honored. Trust page privacy notice updated to match.
- CSP: allow inline style attributes only (`style-src-attr 'unsafe-inline'`, enforced and Report-Only) so HubSpot's consent banner renders; it was blocked by #88's `style-src 'self'`. `<style>` elements and scripts stay strict, and site pages still may not use `style=` (check_site enforces it)
- PageSpeed: scroll-reveal sections no longer start at 55% opacity (Lighthouse measured them mid-fade as low contrast; the slide-in stays), the logo ships as content-hashed responsive WebP (200/300/360/440w, cached for a year), PostHog SDK files are cached longer by the `/r7` relay, and `upgrade-insecure-requests` is dropped from the report-only CSP (browsers ignore it there and log a console error).
- Publications: added two November 2026 Forbes Technology Council Expert Panels that quote Dan (Nov 5 open-source dependency trust signals; Nov 10 outdated IAM assumptions); counts move from 75 to 77 (Forbes 63: 10 bylined, 53 Expert Panels).
- CMMC checklist: item CMMC-04 now cites DFARS 252.204-7021, DFARS 252.240-7997 (formerly 252.204-7019/7020, renumbered or removed by class deviation 2026-O0025 on Feb 1, 2026) and the 32 CFR 170 affirmation; page data, `.docx`, `.xlsx` and `.pdf` updated, and the content-hashed checklists bundle renamed
- CMMC (Regulatory Watch): timeline now dates the Reform Task Force review close to September 2026 (report delivered about Sept 11, not yet public), not October
- Publications: added the Nov 13, 2026 Forbes article "The Bedside Is A New Attack Surface: Securing Medical Devices In The Age Of AI" to the About page's Latest on Forbes list (oldest item drops off) and to /publications; contribution counts move from 74 to 75 (Forbes 61: 10 bylined, 51 Expert Panels).
- CMMC: Regulatory Watch and the CMMC checklist now say the November 10, 2026 Phase 2 date passed with Phase 2 still suspended (no resumption date or final reform rule as of mid-November); added a NOV 10 timeline entry and two "what still applies" items (primes may still flow down Level 2 certification; voluntary C3PAO assessments remain available). Checklist `.docx`/`.pdf` intro and footers updated to match.
- Regulatory Watch (EU CRA): "What to do now" says to register on ENISA's Single Reporting Platform and rehearse the 24/72-hour process, since Article 14 reporting has applied since September 11, 2026; adds an ENISA source link.
- Analytics: intake form drop-off events `intake_started` (first field typed), `intake_blocked` (required, email, consent or Turnstile) and `intake_send_failed` (HTTP status and error code), so the Pulse can show viewed → started → sent → submitted. Existing event names unchanged; no form contents in event properties ([#78](https://github.com/NexusSecurityAdvisors/website/issues/78))
- Forms: Turnstile verification failures now log Cloudflare's error code (e.g. `invalid-input-secret`) in Functions logs ([#68](https://github.com/NexusSecurityAdvisors/website/pull/68))

## 2026-11-16

- Hosting: www is served by the Cloudflare Worker (`nexus-website`) instead of Pages, so the zone's TLS 1.3 minimum now applies to www. internet.nl on the Worker scored 100% (TLS cipher suites, cipher order and key-exchange hash fixed) (infra#8, infra#20)
- Operators: the site can also run as a Cloudflare Worker (`wrangler.jsonc`, `.github/workflows/deploy-worker.yml`), serving only stage.nexussecurityadvisors.com until cutover. www stays on Pages for now. This is the fix for TLS 1.2 still being offered on www, since Pages ignores the zone minimum TLS (infra#20)
- Headers: `Referrer-Policy: same-origin` (was `strict-origin-when-cross-origin`). Third parties we load from or link to (HubSpot, PostHog, Cloudflare, Thinkers360, outbound links) no longer receive our origin; on-site referrers are unchanged (infra#21)
- Secure Website checklist: new Step 4, "Verify": which free scanners to run and in what order, how to read and confirm findings (with common false positives), the traps that cost points (redirect headers, HSTS preload hops and permanence, includeSubDomains and forgotten hosts, TLS 1.3-only versus NIST's TLS 1.2 requirement, 0-RTT, inline styles, COEP, security.txt Canonical), and keeping results green. Every technical claim cites a primary source (IETF RFCs, NIST, OWASP, MDN, hstspreload.org, Mozilla, Cloudflare docs) in a sources panel with a review date; adds WebPage structured data and a printable two-page PDF with numbered sources, /nexus-website-scan-checklist.pdf
- CSP: `style-src` is now `'self'` only (enforced and Report-Only). All `<style>` blocks moved to content-hashed files under `/css/` (pages now share cached CSS instead of ~40 KB inline per page); `style=` attributes became classes in one `/css/inline-*.css`; the scripts that built `style=` markup now apply it via the CSSOM. `tools/externalise_styles.py` does the conversion and `tools/check_site.py` fails CI on any inline style
- Headers: `Cross-Origin-Embedder-Policy: credentialless` site-wide, except `/get-started` and `/readiness-check` (Turnstile's iframe sends no COEP); HSTS in `_headers` matches the edge (1 year, includeSubDomains, preload); the domain is submitted to the HSTS preload list
- Monitor: the daily live check ignores the per-request CSP nonce when comparing production with `_headers` (it warned on every run), and also compares COEP
- security.txt: second `Canonical` for the apex URL, since scanners fetch it via the apex redirect

## 2026-11-12

- DNS monitor: require the 2048-bit DKIM key (zoho2048) and stop failing on the 1024-bit key retired on 2026-11-06
- CSP (report-only): trial dropping `*.posthog.com` from script-src and narrowing connect-src to `us.posthog.com` now that PostHog loads through the `/r7` relay ([#59](https://github.com/NexusSecurityAdvisors/website/pull/59))
- Analytics: lead-funnel events for readiness-check starts, checklist downloads and clicks to Request a Call or the readiness check ([#82](https://github.com/NexusSecurityAdvisors/website/pull/82))
- Home: hero credential chips now link out (Veteran-owned to About, OWASP AI Exchange, Forbes Technology Council); dropped the "Led by Dan Sorensen" chip and the "Who We Are" section, which About already covers ([#76](https://github.com/NexusSecurityAdvisors/website/pull/76))
- Security contact: the Trust page disclosure section and SECURITY.md point to the dedicated security@nexussecurityadvisors.com mailbox (info@ stays as the second security.txt contact); security.txt lists en, es, pt and it as preferred languages ([#75](https://github.com/NexusSecurityAdvisors/website/pull/75))

## 2026-11-06

- Footer: "Cookie settings" link on every page reopens the consent banner so visitors can change or withdraw consent ([#67](https://github.com/NexusSecurityAdvisors/website/pull/67))
- Intake: Send no longer shows a "complete the security check" error while Cloudflare Turnstile is still running or retrying; it waits and submits automatically, with a clear message after 20 s or if the check fails to load ([#71](https://github.com/NexusSecurityAdvisors/website/pull/71))
- CSP: Report-Only policy now allows inline styles like the enforced one, so violation reports show real script problems instead of ~400 style reports a week ([#63](https://github.com/NexusSecurityAdvisors/website/pull/63))
- Intake: each Zoho lead's Description carries the visitor's PostHog ID (only when analytics is running for them), so a lead can be matched to its analytics session; privacy notice updated ([#62](https://github.com/NexusSecurityAdvisors/website/pull/62))
- Release runbook: squash-merge only, and a record of when signed commits on `main` were enforced (2026-11-06)

## 2026-11-05

- CSP: drop unused HubSpot ads pixel host; send report-only violations to PostHog CSP tracking ([#48](https://github.com/NexusSecurityAdvisors/website/pull/48))
- Accessibility: compact launcher no longer covers the hero; underlined inline links; keyboard-scrollable EU AI Act tables ([#47](https://github.com/NexusSecurityAdvisors/website/pull/47))
- Approach: 12-pillar Nexus CISO Framework mapped to NIST CSF 2.0, NIS2 and the CRA ([#46](https://github.com/NexusSecurityAdvisors/website/pull/46))
- Add CHANGELOG and release runbook (docs/RELEASE.md) ([#45](https://github.com/NexusSecurityAdvisors/website/pull/45))
- Home: stat matches the four services listed ([#42](https://github.com/NexusSecurityAdvisors/website/pull/42))
- Add separate AI agent onboarding and offboarding checklist PDFs ([#39](https://github.com/NexusSecurityAdvisors/website/pull/39))
- Home: animated board risk summary and Readiness Check demo ([#37](https://github.com/NexusSecurityAdvisors/website/pull/37))
- Homepage: use veteran-owned wording in credentials list ([#38](https://github.com/NexusSecurityAdvisors/website/pull/38))
- Readiness check: Cloudflare Turnstile with server-side siteverify ([#36](https://github.com/NexusSecurityAdvisors/website/pull/36))
- Design review (Dept 2): first-screen CTA, two-pillar hero, simpler nav ([#29](https://github.com/NexusSecurityAdvisors/website/pull/29))
- Accessibility: WCAG 2.2 AA fixes, read-aloud and free translation tools, accessible contact options ([#24](https://github.com/NexusSecurityAdvisors/website/pull/24))
- Readiness monitor: fail on WAF blocks; document custom-rule exemption; add Copilot instructions ([#30](https://github.com/NexusSecurityAdvisors/website/pull/30))
- Add auto-assign workflow for issues and PRs ([#32](https://github.com/NexusSecurityAdvisors/website/pull/32))
- Add AI Agent Onboarding & Offboarding checklist ([#33](https://github.com/NexusSecurityAdvisors/website/pull/33))
- Use veteran-owned wording outside government pages ([#31](https://github.com/NexusSecurityAdvisors/website/pull/31))

## 2026-11-03

- Add business policies page, Mission & Values, and UN SDG commitments ([#27](https://github.com/NexusSecurityAdvisors/website/pull/27))
- Resource Library: add FIRST incident response, CSIRT & information sh... ([#28](https://github.com/NexusSecurityAdvisors/website/pull/28))
- Regulatory Watch: rename to US State AI Laws, add official state sour... ([#26](https://github.com/NexusSecurityAdvisors/website/pull/26))
- Regulatory Watch: add US AI governance (federal policy, NIST AI RMF, state AI laws) ([#25](https://github.com/NexusSecurityAdvisors/website/pull/25))
- HSTS: max-age 1 year to match the Cloudflare zone setting ([#23](https://github.com/NexusSecurityAdvisors/website/pull/23))
- Security hardening: Risk Lab prototype-pollution guard; remove unused JS bundles ([#22](https://github.com/NexusSecurityAdvisors/website/pull/22))
- Add Publications page; update contribution totals (Forbes 60, Fast Company 14) ([#11](https://github.com/NexusSecurityAdvisors/website/pull/11))
- SEO/GEO: attribution, share image, structured data, AI crawler access ([#7](https://github.com/NexusSecurityAdvisors/website/pull/7))

## 2026-11-02

- Add synthetic monitors (DNS/email posture, Readiness API) and a daily org-wide CI digest ([#20](https://github.com/NexusSecurityAdvisors/website/pull/20))
- Repo hygiene: Python 3.14 pin, preview/rebuild docs, remove temporary live-export snapshot ([#1](https://github.com/NexusSecurityAdvisors/website/pull/1))
- Shorten long pages (fold guide sections, collapse Resource Library, phone spacing) ([#8](https://github.com/NexusSecurityAdvisors/website/pull/8))
- check_site: compare HTTP header names case-insensitively ([#19](https://github.com/NexusSecurityAdvisors/website/pull/19))
- check_site: send monitor User-Agent on security.txt fetch (fixes #15) ([#17](https://github.com/NexusSecurityAdvisors/website/pull/17))
- Bump the actions group with 2 updates ([#4](https://github.com/NexusSecurityAdvisors/website/pull/4))
- Add Amazon Author Page Links ([#16](https://github.com/NexusSecurityAdvisors/website/pull/16))
- Add Bluesky links for Nexus and Dan Sorensen ([#14](https://github.com/NexusSecurityAdvisors/website/pull/14))

## 2026-10-31

- Add free Security Readiness Check (lead-gen) with server-side Claude report ([#12](https://github.com/NexusSecurityAdvisors/website/pull/12))
- Replace dead Forbes Council profile link sitewide ([#10](https://github.com/NexusSecurityAdvisors/website/pull/10))
- Add Fast Company contribution count (12) to founder bio; fix Forbes/F... ([#9](https://github.com/NexusSecurityAdvisors/website/pull/9))
- Add Personal & Device Security resources (BYOD kit, device checklists, identity kit, tools) ([#5](https://github.com/NexusSecurityAdvisors/website/pull/5))
- CI and monitoring: site checks, Lighthouse, daily production monitor, CodeQL, zizmor ([#2](https://github.com/NexusSecurityAdvisors/website/pull/2))
- Cyber careers and challenges pages, VirusTotal links, remove faith co... ([#3](https://github.com/NexusSecurityAdvisors/website/pull/3))
