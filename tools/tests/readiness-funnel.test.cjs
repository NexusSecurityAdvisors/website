const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../site/js/readiness-check.js'), 'utf8');
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../../site/readiness-bank.json'), 'utf8'));

function harness() {
  const elements = new Map();
  let selection = null, answered = false, respond, reject;
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      hidden: false, textContent: '', innerHTML: '', handlers: {},
      addEventListener(name, fn) { this.handlers[name] = fn; },
      getBoundingClientRect() { return { top: 100 }; },
      querySelector(selector) { return selector.includes('name=track') ? selection : answered ? { value: 'yes' } : null; }
    });
    return elements.get(id);
  }
  const window = { pageYOffset: 0, scrollTo() {} };
  vm.runInNewContext(source, { document: { getElementById: element }, window,
    fetch: () => new Promise((resolve, fail) => { respond = resolve; reject = fail; }) });
  return { window, element, respond, reject,
    select(track) { selection = { value: track }; },
    answerAll() { answered = true; },
    click(id) { element(id).handlers.click.call(element(id)); },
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
  assert.equal(h.events().at(-1)[0], 'readiness_check_answered');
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
