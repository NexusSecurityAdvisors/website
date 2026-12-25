/**
 * Tests for the small browser tools and the analytics relay. The browser files are plain
 * scripts, so each test runs the shipped file (or the shipped function) as is.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const JS = path.join(__dirname, "../../site/js");
const read = (prefix) => {
  const name = fs.readdirSync(JS).filter((f) => f.startsWith(prefix) && f.endsWith(".js"));
  assert.equal(name.length, 1, `one ${prefix} file`);
  return fs.readFileSync(path.join(JS, name[0]), "utf8");
};

function loadScore() {
  const t = read("resources-1-");
  const from = t.indexOf("  var common='password");
  const to = t.indexOf("  function run(){var p=pw.value");
  assert.ok(from > 0 && to > from, "password checker found");
  return new Function(t.slice(from, to) + ";return score")();
}
const WEAK = 45, STRONG = 60;

test("password checker: padded common words, runs and repeats never pass Weak", () => {
  const score = loadScore();
  for (const p of ["Password123456789", "Welcome123456789!", "Password1234567890!", "a".repeat(17),
    "Nexus2026Nexus2026!", "P@ssw0rd!2026", "qwertyuiopasdfgh", "12345678901234567890", "abababababababababab", "MyPassword1".repeat(4)]) {
    assert.ok(score(p).bits < WEAK, `${p} scored ${score(p).bits}`);
  }
});

test("password checker: a sentence with one odd word is not scored as random characters", () => {
  const score = loadScore();
  for (const p of ["I love my dog 4ever", "I love my dog 90210", "the red car is 2nd", "my-iPhone-is-old-now",
    "my-dog-spot-12345", "correct horse battery staple!"]) {
    assert.ok(score(p).bits < 80, `${p} scored ${score(p).bits}`);
  }
});

test("password checker: long passphrases and random strings still score well", () => {
  const score = loadScore();
  for (const p of ["lantern-orbit-velvet-cactus-ridge-plum", "Xq7vN2pLw9RtK4mZ", "k7Qz-mP2vR9_xT4wLb8c"]) {
    assert.ok(score(p).bits >= STRONG, `${p} scored ${score(p).bits}`);
  }
});

test("downtime calculator: blank counts as zero and use is reported once, on first input", () => {
  const els = {};
  for (const id of ["c-rev", "c-staff", "c-cost", "c-days", "c-rec", "c-days-out", "r-rev", "r-pay", "r-rec", "r-total", "r-day"]) {
    els[id] = { value: "", textContent: "", on: [], addEventListener(_, f) { this.on.push(f); } };
  }
  Object.assign(els["c-rev"], { value: "1000" }); els["c-days"].value = "2";
  const window = {};
  new Function("window", "document", read("calc-2"))(window, { getElementById: (id) => els[id] });
  assert.equal(els["r-total"].textContent, "$2,000");
  assert.equal(window.__nsaq, undefined, "nothing reported on load");
  els["c-rev"].value = "-5"; els["c-rev"].on[0](); els["c-rev"].on[0]();
  assert.equal(els["r-total"].textContent, "$0");
  assert.deepEqual(window.__nsaq, [["calculator_used"]]);
});

test("Risk Lab: both rating functions use the client report's bands", () => {
  const t = fs.readdirSync(JS).filter((f) => /^shared-[0-9a-f]{10}\.js$/.test(f)).map((f) => fs.readFileSync(path.join(JS, f), "utf8")).join("\n");
  const bands = [...t.matchAll(/var band2?=(function\(s\)\{return s>=.*?\});?\n/g)].map((m) => new Function("return " + m[1])());
  assert.equal(bands.length, 2);
  for (const band of bands) {
    for (const [score, want] of [[25, "Critical"], [15, "Critical"], [12, "High"], [9, "High"], [8, "Medium"], [4, "Medium"], [3, "Low"], [1, "Low"]]) {
      assert.equal(band(score)[0], want, `score ${score}`);
    }
  }
});

async function relay(pathname, init) {
  const src = fs.readFileSync(path.join(__dirname, "../../functions/r7/[[path]].js"), "utf8");
  const mod = await import("data:text/javascript," + encodeURIComponent(src));
  const calls = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (r) => { calls.push(String(r.url || r)); return new Response("{}", { headers: { "set-cookie": "a=b" } }); };
  globalThis.caches = { default: { match: async () => null, put: async () => {} } };
  try {
    const request = new Request("https://www.nexussecurityadvisors.com/r7" + pathname, init);
    const response = await mod.onRequest({ request, waitUntil() {} });
    return { response, calls };
  } finally { globalThis.fetch = realFetch; delete globalThis.caches; }
}
const KEY = "phc_DuzGMcGgYX9NfaIQr0gtNWEDi2dmQr5kZr4CwxgUJA2";
const SITE = "https://www.nexussecurityadvisors.com";

test("analytics relay: only this site's own project config is served", async () => {
  const ok = await relay(`/array/${KEY}/config`);
  assert.equal(ok.response.status, 200);
  assert.equal(ok.response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(ok.response.headers.get("set-cookie"), null);
  const other = await relay("/array/phc_someoneelse/config");
  assert.equal(other.response.status, 404);
  assert.equal(other.calls.length, 0);
});

test("analytics relay: events need this site's Origin", async () => {
  const post = (origin) => relay("/e/", { method: "POST", body: "{}", headers: origin ? { origin } : {} });
  assert.equal((await post(SITE)).response.status, 200);
  for (const bad of ["https://evil.example", "null", ""]) {
    const r = await post(bad);
    assert.equal(r.response.status, 403);
    assert.equal(r.calls.length, 0);
  }
});
