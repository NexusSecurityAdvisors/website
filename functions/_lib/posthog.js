/**
 * Server-side pipeline health event. No personal data and no person profile, so it is sent even when
 * the visitor's browser opted out of analytics (the event describes our delivery, not the visitor).
 * PH_KEY is the public project token that site/js/analytics.js already ships.
 */
const PH_KEY = "phc_DuzGMcGgYX9NfaIQr0gtNWEDi2dmQr5kZr4CwxgUJA2";

export async function phEvent(source, event, props) {
  try {
    await fetch("https://us.i.posthog.com/i/v0/e/", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: PH_KEY, event, distinct_id: "server:" + source, properties: { ...props, $process_person_profile: false } }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) { console.log("ph_error", String(e && e.message)); }
}
