/**
 * POST /api/intake — /get-started consultation request (Cloudflare Pages Function)
 *
 * Replaces the browser posting straight to Zoho Web-to-Lead. Flow:
 *   origin + size checks -> field allowlist and validation -> honeypot / minimum fill time
 *   -> Turnstile siteverify (action "intake") -> KV rate limits -> server-side Zoho Web-to-Lead.
 *
 * The browser builds the same Zoho field map it always has (see site/js/getstarted-*.js);
 * this function only forwards allowlisted fields and adds the Zoho form tokens itself.
 *
 * Secrets / bindings (Cloudflare Worker nexus-website > Settings), shared with /api/readiness:
 *   TURNSTILE_SECRET    secret for the existing Turnstile widget (required).
 *   RL                  KV namespace for rate limits (fails open if missing).
 *   ZOHO_XNQ, ZOHO_XMI  optional overrides for the Web-to-Lead form tokens.
 *   TURNSTILE_HOSTNAMES optional, comma-separated production hostnames.
 *   LEAD_SINK           set to "off" only for local testing (skips the Zoho POST).
 *   ALLOWED_ORIGINS     optional, comma-separated; defaults to the production hostnames.
 *   ZEPTO_TOKEN         secret, ZeptoMail "Send Mail" token. When set, the visitor gets a fixed
 *                       acknowledgment and we get a new-lead alert. Unset = neither is sent.
 *   ACK_FROM            optional sender (default info@nexussecurityadvisors.com; must be a
 *                       verified ZeptoMail sender). ZEPTO_URL optional (EU/IN data centers).
 *   LEAD_ALERT_TO       optional inbox for new-lead and undelivered-lead alerts (default info@nexussecurityadvisors.com).
 *
 * Zoho answers a rejected form with 200 or a redirect too, so a reply counts as accepted only when it
 * sends the browser back to RETURN_URL. Otherwise the request is kept in KV (lead:failed:intake:*, 30
 * days) and emailed to us when ZEPTO_TOKEN is set. The visitor sees an error only when Zoho clearly
 * failed (network error or HTTP 4xx/5xx) or when neither copy could be saved.
 */
import { ZOHO_URL, zohoResult, safeDetail } from "../_lib/zoho.js";
import { phEvent } from "../_lib/posthog.js";

const MAX_BODY = 48 * 1024;
const LIMITS = { ipPerHour: 5, emailPerDay: 3 };
const DEFAULT_ORIGINS = ["https://www.nexussecurityadvisors.com", "https://nexussecurityadvisors.com"];
const RETURN_URL = "https://www.nexussecurityadvisors.com/get-started?submitted=1";
const ZOHO_DEFAULTS = {
  xnQsjsdp: "26b3ed224959eed21ff859b2a27cafa0d48f0956b8c076ea103a1426f52ecb13",
  xmIwtLD: "81b32ded400032379d48d3c5a8d6689e97cebacbd3fa5615348025ea152850642c388991f70c0f9840f72fa50c75a555",
};
// Zoho field -> max length. Only these keys are forwarded. Arrays allowed only where marked.
const FIELDS = {
  "First Name": 40, "Last Name": 80, Email: 100, Company: 200, Designation: 100, Phone: 30, Website: 255,
  LEADCF6: 30000, LEADCF7: 40, Industry: 80, LEADCF8: 80, LEADCF9: 80, LEADCF10: 80, LEADCF11: 120,
  LEADCF12: 80, LEADCF3: 100, LEADCF4: 100, LEADCF5: 100,
};
const MULTI = { LEADCF2: 120, LEADCF1: 120 }; // services, frameworks (multi-select picklists)

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });

export const onRequest = () => json({ error: "method_not_allowed" }, 405, { allow: "POST" });

export async function onRequestPost(context) {
  const { request, env } = context;

  // ---- 1. transport checks
  const origin = request.headers.get("origin") || "";
  const allowed = env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()) : DEFAULT_ORIGINS;
  const self = new URL(request.url).origin;
  if (origin !== self && !allowed.includes(origin)) return json({ error: "forbidden" }, 403);
  if (!(request.headers.get("content-type") || "").includes("application/json")) return json({ error: "bad_request" }, 415);
  let body;
  try {
    const raw = await readIntakeBody(request);
    if (raw === null) return json({ error: "too_large" }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  // ---- 2. allowlist + validate
  const src = body && typeof body.fields === "object" && body.fields ? body.fields : {};
  const clean = (v, max, multiline) => {
    let s = String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
    if (!multiline) s = s.replace(/\s+/g, " ");
    s = s.trim().slice(0, max);
    return /^[=+\-@]/.test(s) ? "'" + s : s; // formula-injection guard for CRM exports
  };
  // Phone: keep only phone characters instead of quoting, so "+1 352 555 0100" stays a dialable
  // E.164 number in Zoho. Without letters or "=", no formula payload can survive.
  const cleanPhone = (v, max) => String(v ?? "").replace(/[^0-9+()\-. x]/gi, "").replace(/\s+/g, " ").trim().slice(0, max);
  const fields = {};
  for (const [k, max] of Object.entries(FIELDS)) {
    if (typeof src[k] !== "string" || !src[k].trim()) continue;
    const v = k === "Phone" ? cleanPhone(src[k], max) : clean(src[k], max, k === "LEADCF6");
    if (v) fields[k] = v;
  }
  for (const [k, max] of Object.entries(MULTI)) {
    const v = Array.isArray(src[k]) ? src[k] : typeof src[k] === "string" ? [src[k]] : [];
    const vals = v.filter((x) => typeof x === "string" && x.trim()).slice(0, 12).map((x) => clean(x, max));
    if (vals.length) fields[k] = vals;
  }
  fields.Email = (fields.Email || "").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fields.Email)) return json({ error: "invalid", field: "email" }, 400);
  if (!fields["Last Name"] || !fields.Company) return json({ error: "invalid", field: "contact" }, 400);
  if (body.consent !== true) return json({ error: "invalid", field: "consent" }, 400);

  // PostHog anonymous ID (join key between the Zoho lead and its analytics session). Optional: the
  // browser sends it only when PostHog loaded and the visitor has not opted out. Strict pattern, so it
  // can never carry form contents. Appended to the summary (LEADCF6, Zoho "Inquiry Message") because Web-to-Lead only
  // accepts fields already on the Zoho web form; move it to a dedicated field once one is added there.
  const phId = typeof body.ph === "string" && /^[A-Za-z0-9-]{8,64}$/.test(body.ph) ? body.ph : "";
  if (phId) {
    const tag = "\n\nANALYTICS\n  PostHog ID: " + phId;
    fields.LEADCF6 = (fields.LEADCF6 || "").slice(0, FIELDS.LEADCF6 - tag.length) + tag;
  }

  // ---- 3. anti-bot: honeypot + minimum fill time. Pretend success so bots learn nothing.
  // Turnstile (3b) is the real gate; the timer catches scripted posts. 8s matches the documented
  // control (README). Accepted trade-off (decision D5, Dec 10 2026): an autofill user submitting
  // in under 8s is silently dropped - drops are logged as intake_silent_drop, so watch that count.
  const MIN_FILL_MS = 8000;
  if (body.hp || !(Number(body.elapsed) > MIN_FILL_MS)) {
    console.log("intake_silent_drop", body.hp ? "honeypot" : `fast_${Math.round(Number(body.elapsed) || 0)}ms`);
    return json({ ok: true });
  }

  // ---- 3b. Turnstile: server-side siteverify gates the CRM lead.
  if (!(await verifyTurnstile(env, body["cf-turnstile-response"], request.headers.get("cf-connecting-ip")))) {
    return json({ error: "verification_failed", message: "We couldn't verify this request. Please complete the security check and try again." }, 403);
  }

  // ---- 4. rate limits (KV). Fail open if the binding is missing so real leads are never lost.
  if (env.RL) {
    const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
    const hour = new Date().toISOString().slice(0, 13);
    const day = new Date().toISOString().slice(0, 10);
    const [ipN, emN] = await Promise.all([
      bump(env.RL, `rl:intake:ip:${await sha(ip)}:${hour}`, 3700),
      bump(env.RL, `rl:intake:em:${await sha(fields.Email)}:${day}`, 90000),
    ]);
    if (ipN > LIMITS.ipPerHour || emN > LIMITS.emailPerDay) {
      return json({ error: "rate_limited", message: "We've already received a few requests from you. We'll be in touch, or email info@nexussecurityadvisors.com." }, 429, { "retry-after": "3600" });
    }
  }

  // ---- 5. lead to Zoho CRM. Awaited: the visitor should only see "sent" if Zoho accepted it.
  let r;
  try { r = await sendLead(env, fields); }
  catch (e) { r = { accepted: false, status: 0, detail: String(e && e.message).slice(0, 120), timeout: !!e && e.name === "TimeoutError" }; }
  if (!r.accepted) {
    console.log("lead_not_accepted", r.status, safeDetail(r));
    const { kept, emailed } = await holdLead(env, fields, r);
    context.waitUntil(phEvent("intake", "intake_lead_failed", { zoho_status: r.status, zoho_detail: r.timeout ? "timeout" : safeDetail(r), kept, emailed }));
    // Zoho may have the lead: it replied without its usual acceptance, or too slowly. Asking the
    // visitor to resend would create a duplicate, so accept the request once we hold a copy.
    const unclear = r.timeout || (r.status >= 200 && r.status < 400);
    if (!(unclear && (kept === "kv" || emailed === "sent"))) return json({ error: "upstream", message: "Something went wrong sending your request. Please try again, or email it to info@nexussecurityadvisors.com." }, 502);
  }

  // ---- 6. emails: an acknowledgment to the visitor and, when Zoho accepted the lead, an alert to us
  // (holdLead already alerted us otherwise). Only for requests that passed Turnstile + rate limits.
  // Runs after the response (waitUntil), so a mail outage never fails or slows a real submission.
  context.waitUntil((async () => {
    const [ack, alert] = await Promise.all([
      mailResult(env, "ack", () => sendAck(env, fields.Email)),
      r.accepted ? mailResult(env, "alert", () => sendLeadAlert(env, fields)) : null,
    ]);
    if (r.accepted && r.detail !== "sink_off") await phEvent("intake", "intake_lead_delivered", { zoho_status: r.status, ack, alert });
  })());
  return json({ ok: true });
}

// Measure bytes as they arrive so the limit also applies without Content-Length.
async function readIntakeBody(request) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const buffer = new Uint8Array(MAX_BODY);
  let bytesRead = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return new TextDecoder().decode(buffer.subarray(0, bytesRead));
      if (value.byteLength > MAX_BODY - bytesRead) {
        // Return the response without waiting for the underlying stream to finish cancelling.
        void reader.cancel().catch(() => {});
        return null;
      }
      buffer.set(value, bytesRead);
      bytesRead += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

// Fixed text only. No visitor input (name, company, message) is echoed, so the form can't be used
// to relay attacker-written content to a third party's inbox.
const ACK = {
  subject: "We received your request - Nexus Security Advisors",
  text: [
    "Hello,",
    "",
    "Thanks for contacting Nexus Security Advisors. We received your consultation request and will reply within one business day.",
    "",
    "If anything is urgent, reply to this email or call 303-970-2204.",
    "",
    "Nexus Security Advisors",
    "https://www.nexussecurityadvisors.com",
    "",
    "You're receiving this one-time message because this address was entered on our consultation form. If that wasn't you, you can ignore it; no further email will be sent.",
  ].join("\n"),
};
ACK.html =
  '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#0B1F3A;max-width:560px">' +
  ACK.text.split("\n\n").map((p) => "<p>" + p.replace(/\n/g, "<br>").replace(/(https:\/\/\S+)/, '<a href="$1" style="color:#1E5AA8">$1</a>') + "</p>").join("") +
  "</div>";

// "sent", "error" or "unconfigured", so the delivery event shows when nobody was emailed.
async function mailResult(env, name, send) {
  if (!env.ZEPTO_TOKEN || env.LEAD_SINK === "off") return "unconfigured"; // or local testing
  try { await send(); console.log(name + "_sent"); return "sent"; }
  catch (e) { console.log(name + "_error", String(e && e.message)); return "error"; }
}

// New-lead alert to our own inbox. Who and how to reach them only; the request itself stays in Zoho.
async function sendLeadAlert(env, fields) {
  const name = [fields["First Name"], fields["Last Name"]].filter(Boolean).join(" ");
  await sendMail(env, {
    from: { address: env.ACK_FROM || "info@nexussecurityadvisors.com", name: "Nexus website" },
    to: [{ email_address: { address: env.LEAD_ALERT_TO || "info@nexussecurityadvisors.com" } }],
    reply_to: [{ address: fields.Email }],
    subject: "New consultation request",
    textbody: [
      "A new request is in Zoho CRM (Leads, status New Inquiry). Reply to this email to answer the visitor.", "",
      `Name: ${name}`, `Company: ${fields.Company}`, `Email: ${fields.Email}`, `Phone: ${fields.Phone || "not given"}`,
    ].join("\n"),
  });
}

async function sendAck(env, to) {
  const from = env.ACK_FROM || "info@nexussecurityadvisors.com";
  await sendMail(env, {
    from: { address: from, name: "Nexus Security Advisors" },
    to: [{ email_address: { address: to } }],
    reply_to: [{ address: "info@nexussecurityadvisors.com", name: "Nexus Security Advisors" }],
    subject: ACK.subject,
    textbody: ACK.text,
    htmlbody: ACK.html,
  });
}

async function sendMail(env, message) {
  const res = await fetch(env.ZEPTO_URL || "https://api.zeptomail.com/v1.1/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      authorization: env.ZEPTO_TOKEN.startsWith("Zoho-enczapikey") ? env.ZEPTO_TOKEN : "Zoho-enczapikey " + env.ZEPTO_TOKEN,
    },
    body: JSON.stringify({ ...message, track_clicks: false, track_opens: false }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error("zepto_" + res.status);
}

async function sendLead(env, fields) {
  if (env.LEAD_SINK === "off") { console.log("lead_sink_off"); return { accepted: true, status: 0, detail: "sink_off" }; } // local testing only
  const f = new URLSearchParams();
  f.append("xnQsjsdp", env.ZOHO_XNQ || ZOHO_DEFAULTS.xnQsjsdp);
  f.append("xmIwtLD", env.ZOHO_XMI || ZOHO_DEFAULTS.xmIwtLD);
  f.append("actionType", "TGVhZHM=");
  f.append("returnURL", RETURN_URL);
  for (const [k, v] of Object.entries(fields)) [].concat(v).forEach((x) => f.append(k, x));
  f.append("Lead Source", "Website Inquiry Form");
  f.append("LEADCF51", "on"); // consent checkbox
  f.append("Lead Status", "New Inquiry");
  const res = await fetch(ZOHO_URL, { method: "POST", body: f, redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15000) });
  const body = res.status >= 200 && res.status < 300 ? await res.text().catch(() => "") : "";
  return zohoResult(res.status, res.headers.get("location"), body, RETURN_URL);
}

// Keep a request Zoho did not clearly accept, and tell us about it. Returns where the copies went.
async function holdLead(env, fields, r) {
  const text = Object.entries(fields).map(([k, v]) => `${k}: ${[].concat(v).join(", ")}`).join("\n");
  let kept = "none", emailed = "unconfigured";
  if (env.RL) {
    try {
      await env.RL.put(`lead:failed:intake:${new Date().toISOString()}:${crypto.randomUUID().slice(0, 8)}`, text, { expirationTtl: 30 * 86400 });
      kept = "kv";
    } catch (e) { console.log("lead_keep_error", String(e && e.message)); }
  }
  if (env.ZEPTO_TOKEN) {
    try {
      const to = env.LEAD_ALERT_TO || "info@nexussecurityadvisors.com";
      await sendMail(env, {
        from: { address: env.ACK_FROM || "info@nexussecurityadvisors.com", name: "Nexus website" },
        to: [{ email_address: { address: to } }],
        subject: "Consultation request not confirmed by Zoho",
        textbody: `Zoho did not confirm this request (status ${r.status}, ${r.detail}). Check Zoho and add it by hand if it is missing.\n\n${text}`,
      });
      emailed = "sent";
    } catch (e) { emailed = "error"; console.log("lead_alert_error", String(e && e.message)); }
  }
  if (kept === "none" && emailed !== "sent") console.log("lead_lost", "intake");
  return { kept, emailed };
}

async function bump(kv, key, ttl) {
  const n = Number((await kv.get(key)) || 0) + 1;
  await kv.put(key, String(n), { expirationTtl: Math.max(60, ttl) });
  return n;
}

async function sha(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("nsa:" + s));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Turnstile siteverify. Tokens are single-use; the browser never calls siteverify.
const TS_ACTION = "intake";
async function verifyTurnstile(env, token, ip) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  if (!env.TURNSTILE_SECRET) { console.log("turnstile_error", "TURNSTILE_SECRET not set"); return false; }
  // Production allowlist only: never include localhost / 127.0.0.1 here.
  const hosts = String(env.TURNSTILE_HOSTNAMES || DEFAULT_ORIGINS.map((o) => new URL(o).hostname).join(","))
    .split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (!hosts.length) { console.log("turnstile_error", "empty hostname allowlist"); return false; }
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, signal: AbortSignal.timeout(10000) });
    if (!r.ok) {
      // Siteverify answers 4xx with a JSON body naming the cause (e.g. invalid-input-secret when
      // TURNSTILE_SECRET is wrong). Log the codes so an outage names its cause in Functions logs.
      let codes = "";
      try { const b = await r.json(); codes = Array.isArray(b["error-codes"]) ? b["error-codes"].join(",") : ""; } catch {}
      console.log("turnstile_error", `siteverify_http_${r.status}`, codes || "no_error_codes");
      return false;
    }
    const d = await r.json();
    if (d.success !== true) { console.log("turnstile_rejected", Array.isArray(d["error-codes"]) ? d["error-codes"].join(",") : "unsuccessful"); return false; }
    if (d.action !== TS_ACTION) { console.log("turnstile_rejected", "unexpected_action"); return false; }
    if (!hosts.includes(String(d.hostname || "").toLowerCase())) { console.log("turnstile_rejected", "unexpected_hostname"); return false; }
    return true;
  } catch (e) { console.log("turnstile_error", String(e && e.message)); return false; }
}
