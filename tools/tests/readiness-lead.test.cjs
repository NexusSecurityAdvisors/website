// Lead delivery in functions/api/readiness.js: a lead Zoho did not accept must be kept (KV),
// alerted (ZeptoMail, when configured) and counted (server-side PostHog event without personal data).
// The functions are lifted out of the module source and run in a vm with a fake fetch.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const src = ["api/readiness.js", "_lib/zoho.js", "_lib/posthog.js"].map((f) => fs.readFileSync(path.join(__dirname, "../../functions", f), "utf8")).join("\n").replace(/^export /gm, "");
const pick = (name) => {
  const m = src.match(new RegExp(`(async )?function ${name}\\([\\s\\S]*?\\n}\\n`));
  assert.ok(m, `${name} not found`);
  return m[0];
};
const consts = ["ZOHO_URL", "RETURN_URL", "PH_KEY"].map((n) => {
  const m = src.match(new RegExp(`const ${n} = [^\\n]*\\n`));
  assert.ok(m, `${n} not found`);
  return m[0];
}).join("");
const code = consts + ["deliverLead", "leadText", "sendLead", "zohoResult", "plain", "shape", "around", "safeDetail", "alertLead", "phEvent", "utm"].map(pick).join("\n");

const RET = "https://www.nexussecurityadvisors.com/readiness-check";
const track = { title: "HIPAA Security Rule", framework: "HIPAA", questions: [{ id: "q1", q: "Risk analysis done?" }] };
const contact = { name: "Pat Example", email: "pat@example.com", company: "Example Clinic", role: "CEO", size: "11–50", industry: "Healthcare" };
const score = { percent: 50, band: "Early", gapCount: 1 };
const report = { summary: "Start with a risk analysis.", priorities: [{ title: "Risk analysis", why: "Required." }] };

function run(zoho, env = {}, who = contact) {
  const calls = [], logs = [], kv = {};
  const fetch = async (url, init) => {
    const host = new URL(url).host;
    calls.push({ url, host, init });
    if (host === "crm.zoho.com") {
      if (zoho === "throw") throw new Error("network down");
      return { status: zoho.status, headers: { get: (h) => (h === "location" ? zoho.location || null : null) }, text: async () => zoho.body || "" };
    }
    return { ok: true, status: 200 };
  };
  const ctx = vm.createContext({
    fetch, URL, URLSearchParams, AbortSignal, JSON, String, Date,
    crypto: { randomUUID: () => "abcdef12-0000" },
    console: { log: (...a) => logs.push(a.join(" ")) },
    BANK: { answers: { yes: { label: "Yes" } } },
    ZOHO_DEFAULTS: { xnQsjsdp: "x", xmIwtLD: "y" },
    INDUSTRIES: { Healthcare: "Healthcare" },
  });
  vm.runInContext(code + "\nthis.deliverLead = deliverLead; this.zohoResult = zohoResult;", ctx);
  const fullEnv = { RL: { put: async (k, v, o) => { kv[k] = { v, o }; } }, ...env };
  return ctx.deliverLead(fullEnv, track, { q1: "yes" }, score, report, who).then(() => {
    const ph = calls.filter((c) => c.host === "us.i.posthog.com").map((c) => JSON.parse(c.init.body));
    const mail = calls.filter((c) => c.host === "api.zeptomail.com");
    const zohoForm = calls.find((c) => c.host === "crm.zoho.com");
    return { calls, logs, kv, ph, mail, zohoForm: zohoForm && new URLSearchParams(zohoForm.init.body) };
  });
}

test("accepted redirect back to returnURL: delivered, nothing kept or emailed", async () => {
  const r = await run({ status: 302, location: RET }, { ZEPTO_TOKEN: "t" });
  assert.deepStrictEqual(Object.keys(r.kv), []);
  assert.strictEqual(r.mail.length, 0);
  assert.strictEqual(r.ph.length, 1);
  assert.strictEqual(r.ph[0].event, "readiness_lead_delivered");
  assert.ok(r.logs.some((l) => l.startsWith("lead_delivered")));
});

test("200 page that redirects to returnURL counts as accepted", async () => {
  const r = await run({ status: 200, body: `<script>location.href="${RET}"</script>` });
  assert.strictEqual(r.ph[0].event, "readiness_lead_delivered");
});

test("meta refresh to returnURL counts as accepted", async () => {
  const r = await run({ status: 200, body: `<meta http-equiv="refresh" content="0;url=${RET}?x=1">` });
  assert.strictEqual(r.ph[0].event, "readiness_lead_delivered");
});

for (const [name, body] of [
  ["script slashes", `<script>window.location.href='https:\\/\\/www.nexussecurityadvisors.com\\/readiness-check'</script>`],
  ["hex", `<script>location.replace("https\\x3A\\x2F\\x2Fwww.nexussecurityadvisors.com\\x2Freadiness-check")</script>`],
  ["unicode", `<script>location.assign("https:\\u002F\\u002Fwww.nexussecurityadvisors.com\\u002Freadiness-check")</script>`],
  ["HTML entities", `<meta http-equiv="refresh" content="0;url=https&#58;&#x2F;&#x2F;www.nexussecurityadvisors.com&#x2F;readiness-check">`],
]) {
  test(`return address escaped as ${name} counts as accepted`, async () => {
    const r = await run({ status: 200, body });
    assert.strictEqual(r.ph[0].event, "readiness_lead_delivered");
  });
}

const attributePage = (url, action = "redirect-self") => `<html><body data-form-action="${action}" data-form-redirect-url="${url}"><script src="/x.js"></script></body></html>`;
test("return address in the attribute Zoho's script redirects to counts as accepted", async () => {
  const r = await run({ status: 200, body: attributePage(RET + "?submitted=1") });
  assert.strictEqual(r.ph[0].event, "readiness_lead_delivered");
});

for (const [name, body] of [
  ["another host", attributePage("https://www.nexussecurityadvisors.com.evil.example/readiness-check")],
  ["another page of this site", attributePage("https://www.nexussecurityadvisors.com/contact")],
  ["another action", attributePage(RET, "show-error")],
  ["escaped visitor text", `<p>data-form-action=&quot;redirect-self&quot; data-form-redirect-url=&quot;${RET}&quot;</p><script>1</script>`],
]) {
  test(`attribute page with ${name} is not accepted`, async () => {
    const r = await run({ status: 200, body });
    assert.strictEqual(r.ph[0].event, "readiness_lead_failed");
  });
}

test("an unrecognized page is logged by its shape only, never its text", async () => {
  const r = await run({ status: 200, body: `<form>Pat Example</form><a href="${RET}">back</a><script>1</script>` });
  const detail = r.ph[0].properties.zoho_detail;
  assert.ok(detail.startsWith("page[return,form,script]{"), detail);
  assert.doesNotMatch(detail, /Pat|Example/);
});

test("the code around the return address is logged with every other word masked", async () => {
  const r = await run({ status: 200, body: `<script>var n="Pat Example pat@example.com 555-0100: \u00c9";window.open("${RET}","_self")</script>` });
  const detail = r.ph[0].properties.zoho_detail;
  assert.match(detail, /window\.open\("https \/\/x\.x\.x@","_self"\)/);
  assert.doesNotMatch(detail, /Pat|example|555|0100|\u00c9|nexus/i);
});

for (const [name, zoho] of [
  ["error page with a link back", { status: 200, body: `<p>Invalid form.</p><a href="${RET}">Return to site</a>` }],
  ["redirect to a look-alike host", { status: 302, location: "https://www.nexussecurityadvisors.com.evil.example/readiness-check" }],
  ["page redirecting to a look-alike path", { status: 200, body: `<script>location.href="https://evil.example/?u=${RET}"</script>` }],
  ["error page", { status: 200, body: "<html><body>Pat Example: invalid value</body></html>" }],
  ["redirect elsewhere", { status: 302, location: "https://crm.zoho.com/crm/WebFormServeServlet?rid=1" }],
  ["http 500", { status: 500 }],
  ["network error", "throw"],
]) {
  test(`not accepted (${name}): kept in KV, emailed, counted`, async () => {
    const r = await run(zoho, { ZEPTO_TOKEN: "t" });
    const keys = Object.keys(r.kv);
    assert.strictEqual(keys.length, 1);
    assert.match(keys[0], /^lead:failed:/);
    assert.strictEqual(r.kv[keys[0]].o.expirationTtl, 30 * 86400);
    assert.match(r.kv[keys[0]].v, /NEXUS SECURITY READINESS CHECK/);
    assert.strictEqual(r.mail.length, 1);
    assert.match(JSON.parse(r.mail[0].init.body).textbody, /pat@example\.com/);
    assert.strictEqual(r.ph.length, 1);
    const e = r.ph[0];
    assert.strictEqual(e.event, "readiness_lead_failed");
    assert.strictEqual(e.properties.kept, "kv");
    assert.strictEqual(e.properties.emailed, "sent");
    assert.strictEqual(e.properties.$process_person_profile, false);
    assert.strictEqual(e.distinct_id, "server:readiness");
    // nothing the visitor typed (or a Zoho page echoed back) reaches PostHog
    assert.doesNotMatch(JSON.stringify(e), /pat@example|Pat Example|Example Clinic|invalid value/);
    assert.ok(r.logs.some((l) => l.startsWith("lead_not_accepted")));
  });
}

test("no ZeptoMail token: still kept in KV, emailed=unconfigured", async () => {
  const r = await run({ status: 500 });
  assert.strictEqual(r.mail.length, 0);
  assert.strictEqual(Object.keys(r.kv).length, 1);
  assert.strictEqual(r.ph[0].properties.emailed, "unconfigured");
  assert.ok(!r.logs.some((l) => l.startsWith("lead_lost")));
});

test("no KV and no ZeptoMail: logged as lead_lost", async () => {
  const r = await run({ status: 500 }, { RL: undefined });
  assert.ok(r.logs.some((l) => l.startsWith("lead_lost")));
  assert.strictEqual(r.ph[0].properties.kept, "none");
});

test("Lead Source is a picklist value by default and overridable", async () => {
  let r = await run({ status: 302, location: RET });
  assert.strictEqual(r.zohoForm.get("Lead Source"), "Lead Magnet Download");
  assert.strictEqual(r.zohoForm.get("returnURL"), RET);
  assert.strictEqual(r.zohoForm.get("LEADCF1"), "HIPAA");
  r = await run({ status: 302, location: RET }, { READINESS_LEAD_SOURCE: "Readiness Check" });
  assert.strictEqual(r.zohoForm.get("Lead Source"), "Readiness Check");
});

test("UTM attribution reaches the Zoho lead and the PostHog event; absent tags send nothing", async () => {
  let r = await run({ status: 302, location: RET }, {}, { ...contact, attr: { src: "zoho", med: "email", cmp: "hipaa-q1" } });
  assert.strictEqual(r.zohoForm.get("LEADCF3"), "zoho");
  assert.strictEqual(r.zohoForm.get("LEADCF4"), "email");
  assert.strictEqual(r.zohoForm.get("LEADCF5"), "hipaa-q1");
  assert.strictEqual(r.ph[0].properties.utm_campaign, "hipaa-q1");
  r = await run({ status: 302, location: RET }, {}, { ...contact, attr: { src: "", med: "", cmp: "" } });
  assert.ok(!r.zohoForm.has("LEADCF3") && !r.zohoForm.has("LEADCF5"));
  r = await run({ status: 302, location: RET });
  assert.ok(!r.zohoForm.has("LEADCF3"));
  assert.strictEqual(r.ph[0].properties.utm_source, undefined);
});

test("LEAD_SINK=off sends nothing", async () => {
  const r = await run({ status: 302, location: RET }, { LEAD_SINK: "off" });
  assert.strictEqual(r.calls.length, 0);
});
