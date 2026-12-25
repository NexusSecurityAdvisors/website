const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../site/js/readiness-check.js'), 'utf8');
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../../site/readiness-bank.json'), 'utf8'));

function harness(opts = {}) {
  const elements = new Map();
  let focused = null, selection = null, answered = false, pick = () => 'yes', respond, reject;
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      hidden: false, textContent: '', innerHTML: '', value: '', checked: false, disabled: false, style: {}, handlers: {},
      addEventListener(name, fn) { this.handlers[name] = fn; },
      focus() { focused = id; }, setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; }, querySelectorAll() { return []; }, closest() { return null; }, parentNode: { insertBefore() {} },
      getBoundingClientRect() { return { top: 100 }; },
      querySelector(selector) { return selector === 'h2' ? element(id + ' h2') : selector.includes('name=track') ? selection : answered ? { value: pick((selector.match(/name="([^"]+)"/) || [])[1]) } : null; }
    });
    return elements.get(id);
  }
  const window = { pageYOffset: 0, scrollTo() {}, location: opts.location };
  const calls = [];
  vm.runInNewContext(source, { document: { getElementById: element }, window, URLSearchParams,
    fetch: (url, opts) => new Promise((resolve, fail) => { calls.push({ url, opts, resolve, reject: fail }); if (calls.length === 1) { respond = resolve; reject = fail; } }) });
  return { window, element, respond, reject, calls,
    select(track) { selection = { value: track }; return selection; },
    answerAll(fn) { answered = true; if (fn) pick = fn; },
    click(id) { element(id).handlers.click.call(element(id)); },
    focused: () => focused,
    events() { return window.__nsaq || []; } };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('real question bank: valid start and completed answers queue the funnel before analytics loads', async () => {
  const h = harness();
  h.respond({ ok: true, json: async () => bank }); await settle();
  h.click('rc-start');
  assert.equal(h.events().at(-1)[1].reason, 'track_required');
  assert.ok(!h.events().some(e => e[0] === 'readiness_check_started'));
  const track = Object.keys(bank.tracks)[0]; h.select(track); h.click('rc-start');
  assert.equal(h.element('rc-s1').hidden, false);
  assert.equal(h.events().at(-1)[0], 'readiness_check_started');
  assert.equal(h.events().at(-1)[1].track, track);
  h.click('rc-next');
  assert.ok(!h.events().some(e => e[0] === 'readiness_check_answered'));
  h.answerAll(); h.click('rc-next');
  assert.equal(h.element('rc-s2').hidden, false);
  assert.deepEqual(JSON.parse(JSON.stringify(h.events().slice(-2).map(e => e[0]))), ['readiness_check_answered', 'readiness_check_score_shown']);
});

for (const failure of ['http', 'network', 'json']) {
  test(`${failure} failure cannot start the check and emits no answers or contact details`, async () => {
    const h = harness(); h.click('rc-start');
    assert.equal(h.events().at(-1)[1].reason, 'bank_loading');
    if (failure === 'network') h.reject(new Error('offline'));
    else h.respond({ ok: failure !== 'http', json: async () => {
      if (failure === 'json') throw new Error('bad JSON');
      return bank;
    } });
    await settle(); h.click('rc-start');
    assert.match(h.element('rc-err').textContent, /refresh/i);
    assert.deepEqual(JSON.parse(JSON.stringify(h.events())), [
      ['readiness_check_blocked', { reason: 'bank_loading' }],
      ['readiness_check_load_failed', {}],
      ['readiness_check_blocked', { reason: 'bank_failed' }]
    ]);
  });
}

// Contact step: every way a submit can stop now leaves a reason, and none of them carries answers or contact data.
async function atContactStep() {
  const h = harness();
  h.respond({ ok: true, json: async () => bank }); await settle();
  const track = Object.keys(bank.tracks)[0]; h.select(track); h.click('rc-start');
  h.answerAll(); h.click('rc-next');
  return { h, track };
}
function fill(h) {
  h.element('rc-name').value = 'Pat Example'; h.element('rc-email').value = 'pat@example.com';
  h.element('rc-company').value = 'Example Co'; h.element('rc-consent').checked = true;
}
function turnstileReady(h) {
  h.window.turnstile = { render: () => 1, getResponse: () => 'token', reset() {} };
  h.window.rcTsReady();
}
const leaks = ev => /Pat Example|pat@example\.com|Example Co|yes/.test(JSON.stringify(ev));

test('submit blocked: each reason is reported once, with no contact data', async () => {
  const { h, track } = await atContactStep();
  h.click('rc-send');
  assert.deepEqual(JSON.parse(JSON.stringify(h.events().at(-1))), ['readiness_check_submit_blocked', { track, reason: 'contact_invalid' }]);
  fill(h); h.element('rc-consent').checked = false; h.click('rc-send');
  assert.equal(h.events().at(-1)[1].reason, 'consent_missing');
  h.element('rc-consent').checked = true; h.click('rc-send');
  assert.equal(h.events().at(-1)[1].reason, 'turnstile_pending');
  assert.equal(h.calls.length, 1, 'no request is sent while the submit is blocked');
  assert.ok(!leaks(h.events()));
});

for (const kind of ['http-json', 'http-html', 'network']) {
  test(`submit failure (${kind}) is reported with its status and never as a silent stop`, async () => {
    const { h, track } = await atContactStep();
    fill(h); turnstileReady(h); h.click('rc-send');
    assert.deepEqual(JSON.parse(JSON.stringify(h.events().at(-1))), ['readiness_check_submitted', { track }]);
    const call = h.calls.at(-1);
    assert.equal(call.url, '/api/readiness');
    if (kind === 'network') call.reject(new Error('offline'));
    else call.resolve({ ok: false, status: 403, json: async () => { if (kind === 'http-html') throw new Error('not JSON'); return { message: 'Too many requests.' }; } });
    await settle(); await settle();
    const last = JSON.parse(JSON.stringify(h.events().at(-1)));
    if (kind === 'network') assert.deepEqual(last, ['readiness_check_submit_failed', { track, reason: 'network' }]);
    else assert.deepEqual(last, ['readiness_check_submit_failed', { track, reason: 'http', status: 403 }]);
    if (kind === 'http-html') assert.doesNotMatch(h.element('rc-err').textContent, /network error/i, 'a block page is not a network error');
    assert.equal(h.element('rc-send').disabled, false);
    assert.ok(!leaks(h.events()));
  });
}

test('successful submit still ends in readiness_check_completed', async () => {
  const { h, track } = await atContactStep();
  fill(h); turnstileReady(h); h.click('rc-send');
  h.calls.at(-1).resolve({ ok: true, status: 200, json: async () => ({ percent: 40, band: 'Developing', track: 'X', source: 'builtin',
    report: { summary: 's', priorities: [] }, gaps: [] }) });
  await settle(); await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(h.events().at(-1))), ['readiness_check_completed', { track, band: 'Developing', source: 'builtin' }]);
  assert.ok(!leaks(h.events()));
});

// The free score shown before the contact step must match what the server reports afterwards.
const serverSrc = fs.readFileSync(path.join(__dirname, '../../functions/api/readiness.js'), 'utf8').replace(/\r\n/g, '\n');
const scoreFunction = serverSrc.match(/function scoreIt\([\s\S]*?\n}\n/);
assert.ok(scoreFunction, 'Expected the server scoreIt function; update the parity test if its structure changes');
const scoreIt = new Function('BANK', scoreFunction[0] + '; return scoreIt;')(bank);

test('free score before the contact step matches the server score for every track', async () => {
  // Every reachable score on every track: y "yes" answers, p "partly", the rest split between "no" and "not sure".
  for (const track of Object.keys(bank.tracks)) {
    const n = bank.tracks[track].questions.length, patterns = [];
    for (let y = 0; y <= n; y++) for (let p = 0; y + p <= n; p++)
      patterns.push((id, i) => (i < y ? 'yes' : i < y + p ? 'partly' : i % 2 ? 'no' : 'unsure'));
    for (const pat of patterns) {
      const h = harness();
      h.respond({ ok: true, json: async () => bank }); await settle();
      h.select(track); h.click('rc-start');
      const ids = bank.tracks[track].questions.map(q => q.id), answers = {};
      ids.forEach((id, i) => { answers[id] = pat(id, i); });
      h.answerAll(id => answers[id]); h.click('rc-next');
      const server = scoreIt(bank.tracks[track], answers);
      assert.equal(h.element('rc-pscore').textContent, server.percent + '%', track);
      assert.equal(h.element('rc-pband').textContent, server.band + ' — ' + server.track, track);
      assert.equal(h.element('rc-pgaps').textContent, server.gapCount ? server.gapCount + ' area' + (server.gapCount === 1 ? '' : 's') + ' to strengthen.' : 'No gaps reported.');
      assert.deepEqual(JSON.parse(JSON.stringify(h.events().at(-1))), ['readiness_check_score_shown', { track, band: server.band }]);
    }
  }
});

test('?track= pre-selects a known checklist and reports it; unknown values are ignored', async () => {
  const track = Object.keys(bank.tracks)[1];
  const h = harness({ location: { search: '?track=' + track } });
  const input = h.select(track);
  h.respond({ ok: true, json: async () => bank }); await settle();
  assert.equal(input.checked, true);
  assert.deepEqual(JSON.parse(JSON.stringify(h.events().at(-1))), ['readiness_check_loaded', { preset: track }]);
  for (const bad of ['?track=nope', '?track=__proto__', '?track=toString', '']) {
    const g = harness({ location: { search: bad } });
    const other = g.select(track);
    g.respond({ ok: true, json: async () => bank }); await settle();
    assert.equal(other.checked, undefined, bad);
    assert.deepEqual(JSON.parse(JSON.stringify(g.events().at(-1))), ['readiness_check_loaded', {}]);
  }
});

test('focus follows the visitor: to each new step heading, and to the field that stopped a submit', async () => {
  const { h } = await atContactStep();
  assert.equal(h.focused(), 'rc-s2 h2');
  h.click('rc-send');
  assert.equal(h.focused(), 'rc-name');
  assert.equal(h.element('rc-name')['aria-invalid'], 'true');
  assert.match(h.element('rc-err').textContent, /full name/);
});
