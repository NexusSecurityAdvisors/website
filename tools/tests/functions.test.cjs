// Runs the real handlers in functions/ with a fake fetch: lead delivery in /api/intake, input checks in
// /api/readiness, and what /csp-report forwards. Also checks the Europe time-zone rule in analytics.js.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "../..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nsa-fn-"));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
// Copy to .mjs so every Node version treats the source as a module; the question bank is inlined.
function load(file) {
  const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
  fs.writeFileSync(path.join(tmp, "zoho.mjs"), read("functions/_lib/zoho.js"));
  fs.writeFileSync(path.join(tmp, "posthog.mjs"), read("functions/_lib/posthog.js"));
  const code = read(file).replace('"../_lib/zoho.js"', '"./zoho.mjs"').replace('"../_lib/posthog.js"', '"./posthog.mjs"')
    .replace('import BANK from "../../site/readiness-bank.json";', () => `const BANK = ${read("site/readiness-bank.json")};`);
  const out = path.join(tmp, path.basename(file, ".js") + ".mjs");
  fs.writeFileSync(out, code);
  return import(pathToFileURL(out).href);
}

const SITE = "https://www.nexussecurityadvisors.com";
async function call(handler, url, body, env = {}, zoho = {}, headers = {}) {
  const calls = [], kv = {}, pending = [];
  const realFetch = globalThis.fetch, realLog = console.log;
  console.log = () => {};
  globalThis.fetch = async (u, init) => {
    const host = new URL(u).host;
    calls.push({ url: String(u), host, init });
    if (host === "challenges.cloudflare.com") return Response.json({ success: true, action: "intake", hostname: "www.nexussecurityadvisors.com" });
    if (host === "crm.zoho.com") {
      if (zoho.throws) throw new Error("network down");
      if (zoho.timeout) throw new DOMException("timed out", "TimeoutError");
      return new Response(zoho.status >= 300 && zoho.status < 400 ? null : zoho.body || "", { status: zoho.status, headers: zoho.location ? { location: zoho.location } : {} });
    }
    if (host === "api.zeptomail.com" && zoho.mailDown) return new Response("{}", { status: 500 });
    return new Response("{}", { status: 200 });
  };
  try {
    const request = new Request(SITE + url, { method: "POST", headers: { origin: SITE, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    const RL = { get: async () => null, put: async (k, v) => { kv[k] = v; } };
    const res = await handler({ request, env: { TURNSTILE_SECRET: "s", RL, ...env }, waitUntil: (p) => pending.push(p) });
    await Promise.all(pending);
    return { status: res.status, calls, held: Object.entries(kv).filter(([k]) => k.startsWith("lead:failed:")), mail: calls.filter((c) => c.host === "api.zeptomail.com").map((c) => JSON.parse(c.init.body)) };
  } finally { globalThis.fetch = realFetch; console.log = realLog; }
}

const lead = { fields: { "First Name": "Pat", "Last Name": "Example", Email: "pat@example.com", Company: "Example Co", LEADCF6: "Need help" }, consent: true, elapsed: 20000, "cf-turnstile-response": "t" };
const intake = async (zoho, env) => call((await load("functions/api/intake.js")).onRequestPost, "/api/intake", lead, env, zoho);

test("intake: redirect back to the site is accepted, nothing kept, visitor acknowledged and we are alerted", async () => {
  const r = await intake({ status: 302, location: SITE + "/get-started?submitted=1" }, { ZEPTO_TOKEN: "t" });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.held.length, 0);
  assert.deepStrictEqual(r.mail.map((m) => m.to[0].email_address.address).sort(), ["info@nexussecurityadvisors.com", "pat@example.com"]);
  const alert = r.mail.find((m) => m.subject === "New consultation request");
  assert.strictEqual(alert.reply_to[0].address, "pat@example.com");
  assert.match(alert.textbody, /Pat Example[\s\S]*Example Co/);
  assert.ok(!alert.textbody.includes("Need help"), "the request text stays in Zoho");
});

test("intake: a delivered lead reports whether its emails went out, without visitor data", async () => {
  const ok = { status: 200, body: `<script>window.location.href="${SITE.replace(/\//g, "\\/")}\\/get-started?submitted=1"</script>` };
  for (const [z, env, want] of [[ok, {}, "unconfigured"], [{ ...ok, mailDown: true }, { ZEPTO_TOKEN: "t" }, "error"], [ok, { ZEPTO_TOKEN: "t" }, "sent"]]) {
    const r = await intake(z, env);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.held.length, 0);
    const ev = r.calls.filter((c) => c.host === "us.i.posthog.com").map((c) => c.init.body);
    assert.strictEqual(ev.length, 1);
    const { event, properties: p } = JSON.parse(ev[0]);
    assert.deepStrictEqual([event, p.ack, p.alert], ["intake_lead_delivered", want, want]);
    assert.ok(!/pat|example/i.test(ev[0]), "no visitor data in the event");
  }
});

test("intake: a 200 error page is kept and alerted, and the visitor is not told it failed", async () => {
  const r = await intake({ status: 200, body: "<h1>Invalid data</h1>" }, { ZEPTO_TOKEN: "t" });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.held.length, 1);
  assert.match(r.held[0][1], /pat@example\.com/);
  assert.ok(r.mail.some((m) => /not confirmed by Zoho/.test(m.subject) && m.to[0].email_address.address === "info@nexussecurityadvisors.com"));
});

test("intake: an unclear reply with nowhere to keep the lead is an error for the visitor", async () => {
  const r = await intake({ status: 200, body: "error" }, { RL: undefined });
  assert.strictEqual(r.status, 502);
});

test("intake: an unconfirmed lead always raises an event, even if the alert email is not set up or fails", async () => {
  for (const [z, env, emailed] of [[{ status: 200, body: "error p@e.co" }, { ZEPTO_TOKEN: undefined }, "unconfigured"], [{ status: 200, body: "x", mailDown: true }, { ZEPTO_TOKEN: "t" }, "error"], [{ timeout: true }, { ZEPTO_TOKEN: "t" }, "sent"]]) {
    const r = await intake(z, env);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.held.length, 1);
    const ev = r.calls.filter((c) => c.host === "us.i.posthog.com").map((c) => c.init.body);
    assert.strictEqual(ev.length, 1);
    assert.deepStrictEqual([JSON.parse(ev[0]).event, JSON.parse(ev[0]).properties.emailed], ["intake_lead_failed", emailed]);
    assert.ok(!/p@e\.co|pat|example/i.test(ev[0]), "no visitor data in the event");
  }
});

test("intake: Zoho 5xx or a network failure is an error, and a copy is kept", async () => {
  for (const z of [{ status: 503 }, { throws: true }]) {
    const r = await intake(z);
    assert.strictEqual(r.status, 502);
    assert.strictEqual(r.held.length, 1);
  }
});

test("readiness: inherited property names and non-object bodies are rejected with 400", async () => {
  const { onRequestPost } = await load("functions/api/readiness.js");
  const bank = JSON.parse(fs.readFileSync(path.join(ROOT, "site/readiness-bank.json"), "utf8"));
  const answers = Object.fromEntries(bank.tracks.cmmc.questions.map((q) => [q.id, "constructor"]));
  for (const body of [null, 5, { track: "constructor" }, { track: { toString: 1, valueOf: 1 } }, { track: "cmmc", answers }]) {
    assert.strictEqual((await call(onRequestPost, "/api/readiness", body)).status, 400);
  }
});

test("csp-report: tags reports by policy and never forwards the visitor's IP address", async () => {
  const { onRequest } = await load("functions/csp-report.js");
  const rep = (disposition) => ({ type: "csp-violation", body: { disposition, effectiveDirective: "script-src", blockedURL: "https://x.example/a.js?email=a@b.c", documentURL: SITE + "/?q=1" } });
  const r = await call(onRequest, "/csp-report", [rep("enforce"), rep("report")], {}, {}, { "content-type": "application/reports+json", "cf-connecting-ip": "203.0.113.9" });
  assert.strictEqual(r.status, 204);
  assert.deepStrictEqual(r.calls.map((c) => new URL(c.url).searchParams.get("v")).sort(), ["enforce-1", "ro-1"]);
  for (const c of r.calls) {
    assert.ok(!JSON.stringify([c.init.headers, c.init.body]).includes("203.0.113.9"));
    assert.ok(!c.init.body.includes("a@b.c"));
  }
});

test("analytics.js: addresses lose their query string and click IDs go; campaign tags stay", () => {
  const src = fs.readFileSync(path.join(ROOT, "site/js/analytics.js"), "utf8");
  const m = src.match(/var NSA_CLICK_ID=[\s\S]*?\n}\n/);
  assert.ok(m && src.includes("before_send: function(ev){if(ev){nsaClean(ev.properties,0)"), "cleaner not wired in");
  const clean = new Function(`${m[0]}return nsaClean`)();
  assert.deepStrictEqual(clean({ $current_url: SITE + "/?email=a@b.c#x", $referrer: "https://x.example/p?q=1", gclid: "1", $initial_gclid: "1", utm_source: "news", $heatmap_data: { [SITE + "/a?t=1"]: [1], [SITE + "/a"]: [2] }, $elements_chain: 'a:href="/x?email=a@b.c"' }, 0),
    { $current_url: SITE + "/", $referrer: "https://x.example/p", utm_source: "news", $heatmap_data: { [SITE + "/a"]: [2, 1] }, $elements_chain: 'a:href="/x"' });
});

test("analytics.js: every EU/EEA time zone gets cookieless mode; others do not", () => {
  const src = fs.readFileSync(path.join(ROOT, "site/js/analytics.js"), "utf8");
  const m = src.match(/var NSA_EU=(\(function\(\)\{[\s\S]*?\}\)\(\));/);
  assert.ok(m, "NSA_EU not found");
  const eu = (tz) => new Function("Intl", `return ${m[1]}`)({ DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: tz }) }) });
  for (const tz of ["Europe/Berlin", "Asia/Nicosia", "Asia/Famagusta", "Africa/Ceuta", "Arctic/Longyearbyen", "Atlantic/Canary", "Indian/Reunion", "Indian/Mayotte", "America/Martinique", "America/Guadeloupe", "America/Cayenne", "America/Marigot"]) assert.strictEqual(eu(tz), true, tz);
  for (const tz of ["America/Denver", "Asia/Tokyo", "Africa/Cairo", "Atlantic/Bermuda", ""]) assert.strictEqual(eu(tz), false, tz);
});
