#!/usr/bin/env node
/**
 * Opens every page of site/ in one browser engine, at phone and desktop size, and tries the parts
 * that move or respond to touch. WebKit is Safari's engine; Firefox is Firefox's.
 *
 *   python3 tools/serve.py site &
 *   npx playwright install webkit
 *   node tools/browser_check/check.cjs webkit      # or firefox, chromium
 *
 * Fails on script errors, blocked resources, sideways scroll or a behavior that does not work.
 * Requests to other hosts are cut off, so a run never reaches analytics, Turnstile or Zoho.
 */
const fs = require("node:fs");
const path = require("node:path");
const playwright = require("playwright");

const engine = process.argv[2] || "chromium";
const BASE = process.env.BASE || "http://127.0.0.1:8088";
const SITE = path.join(__dirname, "../../site");
const OUT = path.join(process.env.SHOTS || "browser-shots", engine);
const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1366, height: 768 } };
const pages = fs.readdirSync(SITE).filter((f) => f.endsWith(".html") && f !== "404.html").map((f) => "/" + f.replace(/\.html$/, "").replace(/^index$/, ""));
const problems = [];
let checks = 0;
const check = (ok, what) => { checks++; if (!ok) { problems.push(what); console.log("FAIL", what); } };

async function open(browser, size, url, { date, ...options } = {}) {
  const phone = size === "phone";
  const context = await browser.newContext({ viewport: SIZES[size], hasTouch: phone, ...(engine === "firefox" ? {} : { isMobile: phone }), ...options });
  await context.route((u) => u.origin !== BASE, (route) => route.abort());
  const page = await context.newPage();
  if (date) await page.clock.setFixedTime(new Date(date));
  page.on("pageerror", (e) => check(false, `${size} ${url}: script error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const from = m.location().url || "";
    if (from && !from.startsWith(BASE)) return; // a request this script cut off
    // tools/serve.py strips the report address so local runs send no reports; WebKit notes that on every page.
    if (/delivered in report-only mode, but does not specify/i.test(m.text())) return;
    if (shooting.has(page) && /refused to apply a stylesheet/i.test(m.text())) return;
    if (/content.security.policy|refused to|blocked by/i.test(m.text())) check(false, `${size} ${url}: ${m.text().slice(-300)}`);
  });
  page.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) check(false, `${size} ${url}: ${r.status()} ${r.url()}`); });
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 300)))); // positions settle
  return page;
}
const scrollTo = async (page, y) => { await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y); await page.waitForTimeout(1100); };
const topOf = (page, sel) => page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);
// Playwright adds a style tag for each WebKit screenshot, which the site's security policy refuses. Only that message, only
// while a screenshot is taken, is ignored; every page is also opened without one in everyPage().
const shooting = new WeakSet();
const shoot = async (page, name) => { shooting.add(page); await page.screenshot({ path: `${OUT}/${name}.png` }); await page.waitForTimeout(200); shooting.delete(page); };
const press = (locator, size) => (size === "phone" ? locator.tap() : locator.click());

async function everyPage(browser, size) {
  for (const url of pages) {
    const page = await open(browser, size, url);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += SIZES[size].height) { await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y); await page.waitForTimeout(40); }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(wide <= 1, `${size} ${url}: ${wide}px of sideways scroll`);
    const hidden = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 900));
      return [...document.querySelectorAll("#nsa .rv")].filter((e) => e.offsetParent && getComputedStyle(e).opacity < 0.9).length;
    });
    check(hidden === 0, `${size} ${url}: ${hidden} section(s) still hidden after scrolling past them`);
    await page.context().close();
  }
}

const behaviors = {
  async "What to expect cards"(browser, size) {
    const page = await open(browser, size, "/get-started");
    const top = await topOf(page, ".expect"), h = SIZES[size].height;
    const cards = () => page.evaluate(() => [...document.querySelectorAll(".expect > div")].map((d) => ({ opacity: Number(getComputedStyle(d).opacity), top: Math.round(d.getBoundingClientRect().top) })));
    const shown = async () => (await cards()).map((c) => c.opacity > 0.95);
    await scrollTo(page, Math.max(0, top - h * 1.2));
    check((await shown()).every((v) => !v), `${size}: cards should be hidden before they are reached (${JSON.stringify(await cards())})`);
    await scrollTo(page, top + 50);
    await shoot(page, `${size}-cards`);
    await scrollTo(page, await page.evaluate(() => document.documentElement.scrollHeight));
    check((await shown()).every(Boolean), `${size}: cards should all show once passed`);
    await scrollTo(page, Math.max(0, top - h * 1.2));
    check((await shown()).every((v) => !v), `${size}: cards should hide again on the way up`);
    await page.context().close();
  },
  async "First 90 days line"(browser, size) {
    const page = await open(browser, size, "/approach");
    const top = await topOf(page, ".tl90"), h = SIZES[size].height;
    const state = () => page.evaluate(() => ({ fill: new DOMMatrix(getComputedStyle(document.querySelector(".tl90 .fill")).transform).d, on: document.querySelectorAll(".tl90 .on").length }));
    const peek = top - h + 10; // only the first pixels of the list are on screen
    await scrollTo(page, peek);
    check((await state()).fill === 0, `${size}: line should start empty`);
    await scrollTo(page, top - h * 0.35);
    const mid = await state();
    check(mid.fill > 0.2 && mid.fill < 0.9 && mid.on > 0 && mid.on < 5, `${size}: line should be part way (${JSON.stringify(mid)})`);
    await shoot(page, `${size}-line`);
    await scrollTo(page, top + h * 2);
    const end = await state();
    check(end.fill === 1 && end.on === 5, `${size}: line should be full (${JSON.stringify(end)})`);
    await scrollTo(page, peek);
    check((await state()).on === 0, `${size}: line should empty on the way up`);
    await page.context().close();
  },
  async "Library placeholders"(browser, size) {
    const page = await open(browser, size, "/resources");
    const over = await page.evaluate(() => [...document.querySelectorAll(".rsec")].filter((s) => { const reserved = s.getBoundingClientRect().height; s.style.contentVisibility = "visible"; const real = s.getBoundingClientRect().height; s.style.contentVisibility = ""; return real > reserved + 1; }).map((s) => s.id));
    check(!over.length, `${size}: library sections taller than the space reserved for them: ${over.join(", ")}`);
    await page.context().close();
  },
  async "Reduced motion"(browser, size) {
    let page = await open(browser, size, "/get-started", { reducedMotion: "reduce" });
    check(await page.evaluate(() => [...document.querySelectorAll(".expect > div")].every((d) => getComputedStyle(d).opacity === "1")), `${size}: reduced motion should show every card`);
    await page.context().close();
    page = await open(browser, size, "/approach", { reducedMotion: "reduce" });
    check(!(await page.evaluate(() => document.querySelector(".tl90 .fill"))), `${size}: reduced motion should leave the list as is`);
    await page.context().close();
  },
  async "Hero snow"(browser, size) {
    const winter = "2027-01-05T12:00:00", loaded = (page) => page.evaluate(() => performance.getEntriesByType("resource").some((r) => /\/js\/snow-/.test(r.name)));
    const nudge = async (page) => { await page.keyboard.press("Shift"); await page.waitForTimeout(700); };
    for (const [why, options] of [["out of season", { date: "2027-02-01T12:00:00" }], ["with reduced motion", { date: winter, reducedMotion: "reduce" }]]) {
      const page = await open(browser, size, "/", options);
      await nudge(page);
      check(!(await loaded(page)), `${size}: snow should not load ${why}`);
      await page.context().close();
    }
    const page = await open(browser, size, "/", { date: winter });
    check(!(await loaded(page)), `${size}: snow should wait for the visitor's first action`);
    await nudge(page);
    const state = () => page.evaluate(() => document.querySelector("#nsa .hero").nexusSnow.state());
    const depth = async () => Math.max(...(await state()).depth.map((l) => l.max));
    const button = (name) => page.locator(".snowbar button", { hasText: name });
    await page.waitForTimeout(16000);
    check((await depth()) > 0.5, `${size}: snow should settle`);
    await shoot(page, `${size}-snow`);
    const url = page.url(), at = size === "phone" ? [195, 250] : [660, 150];
    await (size === "phone" ? page.touchscreen.tap(...at) : page.mouse.click(...at));
    check((await state()).balls === 1, `${size}: a click on the hero should throw a snowball`);
    check(page.url() === url, `${size}: a snowball should not follow a link`);
    await button("Pause").focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    check(!(await state()).running, `${size}: Pause should stop the snow`);
    await press(button("Clear"), size);
    check((await depth()) === 0, `${size}: Clear should remove every pile`);
    await press(button("Play"), size);
    check((await state()).running, `${size}: Play should start the snow again`);
    await press(page.locator("#nsa .hero .ctas .btn").first(), size);
    await page.waitForURL("**/get-started");
    await page.goto(BASE + "/");
    await nudge(page);
    await press(button("Turn off"), size);
    check((await page.locator(".snow, .snowbar").count()) === 0, `${size}: Turn off should remove the snow`);
    await page.reload();
    await nudge(page);
    check(!(await loaded(page)), `${size}: Turn off should last for the visit`);
    await page.context().close();
  },
  async "Menu"(browser, size) {
    const page = await open(browser, size, "/");
    if (size === "phone") {
      const button = page.locator(".mtog");
      await press(button, size);
      check(await page.locator("#mainnav a").first().isVisible(), `${size}: menu should open`);
      await page.waitForTimeout(400);
      await shoot(page, `${size}-menu`);
      await page.keyboard.press("Escape");
      check((await button.getAttribute("aria-expanded")) === "false", `${size}: Escape should close the menu`);
    } else await shoot(page, `${size}-home`);
    await page.context().close();
  },
  async "Framework strip pause"(browser, size) {
    const page = await open(browser, size, "/");
    const x = () => page.evaluate(() => document.querySelector(".track").getBoundingClientRect().x);
    const button = page.locator(".tkb");
    await button.scrollIntoViewIfNeeded();
    await press(button, size);
    await page.waitForTimeout(200);
    const a = await x(); await page.waitForTimeout(600);
    check(Math.abs((await x()) - a) < 0.5, `${size}: strip should stop when paused`);
    await page.context().close();
  },
  async "Readiness Check"(browser, size) {
    const page = await open(browser, size, "/readiness-check?track=cmmc");
    await page.locator("input[name=track]:checked").waitFor({ state: "attached" });
    await press(page.locator("#rc-start"), size);
    const groups = page.locator("#rc-qs .rc-ans");
    await groups.first().waitFor();
    for (let i = 0, n = await groups.count(); i < n; i++) await press(groups.nth(i).locator("label").first(), size);
    await press(page.locator("#rc-next"), size);
    check((await page.locator("#rc-pscore").textContent()) === "100%", `${size}: Readiness Check should score 100% when every answer is the first one`);
    await shoot(page, `${size}-readiness`);
    await page.context().close();
  },
  async "Downtime calculator"(browser, size) {
    const page = await open(browser, size, "/downtime-calculator");
    const total = () => page.locator("#r-rev").textContent();
    const before = await total();
    await page.locator("#c-rev").fill("54321");
    check((await total()) !== before, `${size}: calculator should update as you type`);
    await page.context().close();
  },
  async "Request form keeps a draft"(browser, size) {
    const page = await open(browser, size, "/get-started");
    await page.locator("#f-company").fill("Draft test");
    await page.waitForTimeout(700);
    await page.reload();
    check((await page.locator("#f-company").inputValue()) === "Draft test", `${size}: form draft should survive a reload`);
    await page.context().close();
  },
  async "Request form recovers when the security check fails to load"(browser, size) {
    const page = await open(browser, size, "/get-started"); // open() cuts off Turnstile, so its first load fails
    const sent = [];
    await page.route("**/turnstile/v0/api.js*", (route) => route.fulfill({
      contentType: "text/javascript", headers: { "cross-origin-resource-policy": "cross-origin" },
      body: `window.turnstile = { render: (el, o) => { setTimeout(o.callback, 100, "test"); return 1; }, getResponse: () => "", reset() {} }; gsTsReady();`,
    }));
    await page.route("**/api/intake", (route) => { sent.push(route.request().postDataJSON()["cf-turnstile-response"]); return route.fulfill({ json: { ok: true } }); });
    for (const [id, value] of [["name", "Pat Example"], ["email", "pat@example.com"], ["company", "Example Co"], ["goal", "Test"]]) await page.locator(`#f-${id}`).fill(value);
    await page.locator("#f-consent").check();
    await page.locator("#b-send").click();
    await page.waitForTimeout(1500);
    check(sent.length === 1 && sent[0] === "test", `${size}: Send should reload the security check, then submit once`);
    await page.context().close();
  },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await playwright[engine].launch();
  console.log(engine, browser.version());
  await Promise.all(Object.keys(SIZES).map(async (size) => {
    for (const [name, run] of Object.entries(behaviors)) {
      try { await run(browser, size); } catch (e) { check(false, `${size} ${name}: ${e.message.split("\n")[0]}`); }
    }
    await everyPage(browser, size);
  }));
  await browser.close();
  console.log(`${engine}: ${pages.length} pages at 2 sizes, ${checks} checks, ${problems.length} problem(s)`);
  process.exit(problems.length ? 1 : 0);
})();
