(function () {
  var root = document.getElementById('rc'); if (!root) return;
  var t0 = Date.now(), BANK = null, track = null, built = null;
  var bankState = 'loading';
  function event(name, props) { try { (window.__nsaq = window.__nsaq || []).push([name, props || {}]); } catch (e) {} }
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var steps = [$('rc-s0'), $('rc-s1'), $('rc-s2'), $('rc-s3')], err = $('rc-err');
  function show(n) { steps.forEach(function (s, i) { s.hidden = i !== n; }); if (n === 2) rcTsMount(); flag(null); err.textContent = ''; var y = root.getBoundingClientRect().top + window.pageYOffset - 90; if (window.pageYOffset > y) window.scrollTo(0, y); var hd = steps[n].querySelector('h2') || steps[n].querySelector('.eyebrow'); if (hd) { hd.tabIndex = -1; hd.focus({ preventScroll: true }); } }

  fetch('/readiness-bank.json', { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('bank_http'); return r.json(); }).then(function (b) {
    BANK = b; var html = '';
    Object.keys(b.tracks).forEach(function (k) {
      var t = b.tracks[k];
      html += '<label class="opt rc-track"><input type="radio" name="track" value="' + esc(k) + '"> <span><b>' + esc(t.title) + '</b><br><small>' + esc(t.blurb) + '</small></span></label>';
    });
    $('rc-tracks').innerHTML = html;
    // /readiness-check?track=cmmc (from Regulatory Watch and framework pages) pre-selects a known checklist.
    var want = null; try { want = new URLSearchParams(window.location.search).get('track'); } catch (e) {}
    var preset = want && Object.prototype.hasOwnProperty.call(b.tracks, want) ? root.querySelector('input[name=track][value="' + want + '"]') : null;
    if (preset) preset.checked = true;
    bankState = 'ready'; event('readiness_check_loaded', preset ? { preset: want } : {});
  }).catch(function () { BANK = null; bankState = 'failed'; event('readiness_check_load_failed'); $('rc-tracks').innerHTML = '<p>Sorry, the check could not load. Please refresh the page.</p>'; });

  $('rc-start').addEventListener('click', function () {
    if (bankState !== 'ready') { err.textContent = bankState === 'failed' ? 'The check could not load. Please refresh the page.' : 'The check is still loading. Please try again in a moment.'; event('readiness_check_blocked', { reason: bankState === 'failed' ? 'bank_failed' : 'bank_loading' }); return; }
    var sel = root.querySelector('input[name=track]:checked');
    if (!sel) { err.textContent = 'Please choose a checklist to continue.'; event('readiness_check_blocked', { reason: 'track_required' }); return; }
    // Back, then Start again on the same checklist keeps the answers already given.
    if (built === sel.value) { show(1); return; }
    track = built = sel.value; var t = BANK.tracks[track], html = '';
    $('rc-qtitle').textContent = t.title;
    t.questions.forEach(function (q, i) {
      html += '<div class="q"><span class="ql" id="rc-q' + i + '">' + (i + 1) + '. ' + esc(q.q) + '</span><div class="opts rc-ans" role="radiogroup" aria-labelledby="rc-q' + i + '">';
      Object.keys(BANK.answers).forEach(function (a) {
        html += '<label class="opt"><input type="radio" name="' + esc(q.id) + '" value="' + esc(a) + '"> ' + esc(BANK.answers[a].label) + '</label>';
      });
      html += '</div></div>';
    });
    $('rc-qs').innerHTML = html; show(1);
    try { (window.__nsaq = window.__nsaq || []).push(['readiness_check_started', { track: track }]); } catch (e) {}
  });
  $('rc-back1').addEventListener('click', function () { show(0); });
  $('rc-next').addEventListener('click', function () {
    var miss = BANK.tracks[track].questions.filter(function (q) { return !root.querySelector('input[name="' + q.id + '"]:checked'); });
    if (miss.length) { err.textContent = 'Please answer all ' + BANK.tracks[track].questions.length + ' questions ("Not sure" is fine).'; return; }
    var sc = preview(); show(2);
    try { (window.__nsaq = window.__nsaq || []).push(['readiness_check_answered', { track: track }]); } catch (e) {}
    event('readiness_check_score_shown', { track: track, band: sc.band });
  });
  // Free score before the contact step. Same arithmetic and bands as scoreIt() in
  // functions/api/readiness.js (tools/tests checks they agree); the server score stays authoritative.
  function preview() {
    var t = BANK.tracks[track], pts = 0, gaps = 0;
    t.questions.forEach(function (q) { var a = root.querySelector('input[name="' + q.id + '"]:checked').value; pts += BANK.answers[a].points; if (a !== 'yes') gaps++; });
    var pct = Math.round((pts / (t.questions.length * 2)) * 100);
    var band = pct >= 80 ? 'Strong' : pct >= 55 ? 'Developing' : pct >= 30 ? 'Early' : 'At risk';
    $('rc-pscore').textContent = pct + '%';
    $('rc-pband').textContent = band + ' — ' + t.title;
    $('rc-pmeter').style.width = Math.max(4, pct) + '%';
    $('rc-pgaps').textContent = gaps ? gaps + ' area' + (gaps === 1 ? '' : 's') + ' to strengthen.' : 'No gaps reported.';
    return { percent: pct, band: band };
  }
  $('rc-back2').addEventListener('click', function () { show(1); });
  // UTM tags from this visit, else the first-touch source analytics.js kept (absent when analytics is off).
  // Sent with the lead so Zoho shows which outreach or channel produced it, as the intake form does.
  function rcAttr() {
    try {
      var q = new URLSearchParams(location.search), f = (window.nsaAttribution && window.nsaAttribution() || {}).first || {};
      return { src: q.get('utm_source') || f.src || '', med: q.get('utm_medium') || f.med || '', cmp: q.get('utm_campaign') || f.cmp || '' };
    } catch (e) { return {}; } // attribution must never block a lead
  }

  // Mark the field that stopped the request, put the message under it and move there.
  var errHome = err.parentNode, errNext = err.nextSibling;
  function flag(id) {
    root.querySelectorAll('[aria-invalid]').forEach(function (e) { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
    if (!id) { errHome.insertBefore(err, errNext); return; }
    var e = $(id), box = e.closest('label') || e; box.parentNode.insertBefore(err, box.nextSibling);
    e.setAttribute('aria-invalid', 'true'); e.setAttribute('aria-describedby', 'rc-err'); e.focus();
  }

  $('rc-send').addEventListener('click', function () {
    var c = { name: $('rc-name').value.trim(), email: $('rc-email').value.trim(), company: $('rc-company').value.trim(), role: $('rc-role').value.trim(), size: $('rc-size').value, industry: $('rc-ind').value };
    var bad = !c.name ? ['rc-name', 'Please enter your full name.'] : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email) ? ['rc-email', 'Please enter a valid work email, such as name@company.com.'] : !c.company ? ['rc-company', 'Please enter your company.'] : null;
    flag(bad && bad[0]);
    if (bad) { err.textContent = bad[1]; event('readiness_check_submit_blocked', { track: track, reason: 'contact_invalid' }); return; }
    if (!$('rc-consent').checked) { flag('rc-consent'); err.textContent = 'Please check the consent box to see your results.'; event('readiness_check_submit_blocked', { track: track, reason: 'consent_missing' }); return; }
    var token = rcTsToken();
    if (!token) { err.textContent = 'Please complete the security check to see your results.'; event('readiness_check_submit_blocked', { track: track, reason: 'turnstile_pending' }); return; }
    var answers = {}; BANK.tracks[track].questions.forEach(function (q) { answers[q.id] = root.querySelector('input[name="' + q.id + '"]:checked').value; });
    var btn = this; btn.disabled = true; btn.textContent = 'Building your report…'; err.textContent = '';
    event('readiness_check_submitted', { track: track });
    fetch('/api/readiness', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ track: track, answers: answers, contact: c, attr: rcAttr(), consent: true, hp: $('rc-hp').value, elapsed: Date.now() - t0, 'cf-turnstile-response': token })
    // A non-JSON reply (for example an edge block page) is an HTTP failure, not a network error.
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, d: d || {} }; }, function () { return { ok: false, status: r.status, d: {} }; }); }).then(function (x) { rcTsReset();
      btn.disabled = false; btn.textContent = 'See my full report →';
      if (!x.ok) { err.textContent = x.d.message || 'Something went wrong. Please try again, or email info@nexussecurityadvisors.com.'; event('readiness_check_submit_failed', { track: track, reason: 'http', status: x.status }); return; }
      render(x.d, c);
    }).catch(function () { rcTsReset(); btn.disabled = false; btn.textContent = 'See my full report →'; err.textContent = 'Network error. Please try again.'; event('readiness_check_submit_failed', { track: track, reason: 'network' }); });
  });

  function render(d, c) {
    $('rc-score').textContent = d.percent + '%';
    $('rc-band').textContent = d.band + ' — ' + d.track;
    $('rc-meter').style.width = Math.max(4, d.percent) + '%';
    $('rc-summary').textContent = d.report.summary;
    $('rc-pri').innerHTML = d.report.priorities.map(function (p) { return '<li><b>' + esc(p.title) + '</b><span>' + esc(p.why) + '</span></li>'; }).join('');
    $('rc-gaps').innerHTML = d.gaps.length ? d.gaps.map(function (g) { return '<li><b>' + esc(g.answer) + ':</b> ' + esc(g.q) + '</li>'; }).join('') : '<li>No gaps reported.</li>';
    // Pre-fill the full consultation intake (same browser, same 7-day sessionStorage format it uses).
    try {
      var fw = { cmmc: 'CMMC / NIST SP 800-171', hipaa: 'HIPAA', soc2: 'SOC 2', insurance: 'Cyber insurance requirements', aigov: 'ISO/IEC 42001 / EU AI Act' }[track];
      var data = { name: c.name, email: c.email, company: c.company, role: c.role, size: c.size, industry: c.industry, frameworks: fw ? [fw] : [], services: ['Compliance readiness'], source: 'Readiness check' };
      sessionStorage.setItem('nsa-intake', JSON.stringify({ savedAt: Date.now(), data: data }));
    } catch (e) {}
    show(3);
    try { (window.__nsaq = window.__nsaq || []).push(['readiness_check_completed', { track: track, band: d.band, source: d.source }]); } catch (e) {}
  }
  $('rc-restart').addEventListener('click', function () { t0 = Date.now(); built = null; show(0); });
})();

// Cloudflare Turnstile (explicit render). Tokens are single-use: reset after each request.
var RC_TS_SITEKEY = '0x4AAAAAAF0PKlsgoUMRf2Nh';
var rcTsId = null;
function rcTsMount() {
  var el = document.getElementById('rc-ts');
  var step = document.getElementById('rc-s2');
  if (!el || !step || step.hidden || rcTsId !== null || !window.turnstile) return;
  rcTsId = window.turnstile.render(el, { sitekey: RC_TS_SITEKEY, action: 'readiness_check' });
}
function rcTsToken() { return (window.turnstile && rcTsId !== null && window.turnstile.getResponse(rcTsId)) || ''; }
function rcTsReset() { if (window.turnstile && rcTsId !== null) window.turnstile.reset(rcTsId); }
window.rcTsReady = rcTsMount;
