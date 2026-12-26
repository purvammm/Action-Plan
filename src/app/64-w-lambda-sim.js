/* UI for the 'lambda-sim' widget (A8 item 6). The learner sets the arrival rate (steady or a burst), the handler
   duration, memory, runtime, Init time, SnapStart, the account limit and reserved and provisioned concurrency; an SVG
   timeline shows concurrent executions (with the share still initialising), throttles and cold starts per second,
   the limits and arrival rate x duration. Play, pause, step, reset and speed come from Widgets.controls; each step
   is one simulated second, explained in words in an aria-live="polite" region. Under Widgets.reducedMotion() the
   playhead jumps from second to second instead of gliding. Little's law is worked through with the current numbers.
   Prices come from COURSE.facts.prices at run time (opts.prices overrides them, for the harness).
   The label names the real tools, checked on 26 Dec 2026 in the AWS Lambda Developer Guide: the CloudWatch metrics
   ConcurrentExecutions and Throttles (monitoring-metrics-types.html) and Init Duration, or Restore Duration with
   SnapStart, in the REPORT log lines (snapstart-monitoring.html).
   Logic: src/widgets/lambda-sim.js (global LambdaSim). Styles: src/styles/64-w-lambda-sim.css (all under .w-lambda-sim). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof LambdaSim === 'undefined') return;
  var L = LambdaSim;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var LABEL = 'Simulation of documented behaviour. Confirm real cases with a load test, the CloudWatch metrics ConcurrentExecutions and Throttles, and the Init Duration (Restore Duration with SnapStart) in the function\'s REPORT log lines.';
  var APPROX = 'An approximation: Init and restore times are assumptions you can change, and idle environments are never reclaimed during a run.';
  var STEP_MS = 700;   // one simulated second per step at 1x
  var LIMIT_WORD = { reserved: 'reserved concurrency', account: 'account limit' };

  var seq = 0;
  function uid(p) { seq += 1; return 'wls-' + p + '-' + seq; }
  function setAttrs(el, attrs) {
    if (!attrs) return;
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    });
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    setAttrs(el, attrs);
    for (var i = 2; i < arguments.length; i += 1) add(el, arguments[i]);
    return el;
  }
  function s(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    setAttrs(el, attrs);
    for (var i = 2; i < arguments.length; i += 1) add(el, arguments[i]);
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function badge(text, kind) { return h('span', { class: 'badge ' + (kind || 'badge-muted') }, text); }
  function num(n, d) { return L.fmt(n, d || 0); }
  function plural(n, one, many) { return num(n) + ' ' + (n === 1 ? one : (many || one + 's')); }
  function pct(f) { var p = f * 100; return p > 0 && p < 0.1 ? 'under 0.1%' : (p >= 10 || p === 0 ? num(p) : num(p, 1)) + '%'; }
  function ms(v) { return v >= 1000 ? num(v / 1000, v % 1000 ? (v % 100 ? 2 : 1) : 0) + ' s' : num(v) + ' ms'; }
  function usd(v) {
    if (typeof v !== 'number' || !isFinite(v)) return 'USD ?';
    if (Math.abs(v) >= 1000) return 'USD ' + num(v);
    return typeof Tokens !== 'undefined' && Tokens.formatUsd ? Tokens.formatUsd(v) : 'USD ' + v.toFixed(2);
  }
  function link(url, text) { return h('a', { href: url, target: '_blank', rel: 'noopener' }, text); }
  function niceStep(v) {
    var p = Math.pow(10, Math.floor(Math.log(Math.max(v, 1e-9)) / Math.LN10)), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  var measureCtx = null;
  function textW(str, px, weight, family) {
    try {
      if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
      measureCtx.font = (weight || 400) + ' ' + px + 'px ' + family;
      return measureCtx.measureText(str).width;
    } catch (e) { return String(str).length * px * 0.58; }
  }

  function mount(hostEl, opts) {
    opts = opts || {};
    var presetId = L.presets.indexOf(opts.preset) >= 0 ? opts.preset : 'default';
    var facts = opts.facts || (typeof COURSE !== 'undefined' && COURSE && COURSE.facts) || {};
    var prices = opts.prices || facts.prices || {};
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};
    var pre = L.preset(presetId);
    var cfg = pre.cfg;
    var res = null, chart = null;
    var st = { mode: 'overview', pos: 0, playing: false, speed: 1, timer: 0, raf: 0, simTimer: 0, sayTimer: 0, evTimer: 0, lastW: 0, roTimer: 0, shownPos: 0 };
    var ro = null;

    var root = h('div', { class: 'w-lambda-sim', role: 'group', 'aria-label': 'Lambda concurrency and cold-start simulator: ' + pre.title });
    hostEl.appendChild(root);
    // Space on a focused button, switch or summary outside the playback controls keeps its own action instead of
    // reaching the shared Space = play/pause shortcut of Widgets.controls (which listens on the document).
    root.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.code === 'Space') && e.target && /^(BUTTON|SUMMARY)$/.test(e.target.tagName) && !/\bsim-(play|step|reset)\b/.test(e.target.className)) e.stopPropagation();
    });

    // ---- header and scenario picker
    var titleEl = h('strong', { class: 'wls-title' });
    var introEl = h('p', { class: 'wls-intro small' });
    root.appendChild(h('div', { class: 'wls-head' }, h('div', { class: 'row' }, titleEl, badge('Simulation', 'badge-info')), introEl,
      h('p', { class: 'wls-label small' }, LABEL), h('p', { class: 'wls-approx small' }, APPROX)));
    var presetSel = h('select', { class: 'select', id: uid('p') });
    L.presets.forEach(function (id) { presetSel.appendChild(h('option', { value: id }, L.preset(id).title)); });
    presetSel.value = presetId;
    var resetBtn = h('button', { type: 'button', class: 'btn btn-sm' }, 'Reset to the scenario');
    var msgEl = h('p', { class: 'wls-msg small', role: 'status' });
    root.appendChild(h('div', { class: 'wls-bar' }, h('div', { class: 'field wls-presetfield' }, h('label', { for: presetSel.id }, 'Scenario'), presetSel), h('div', { class: 'wls-barbtn' }, resetBtn), msgEl));

    // ---- results: stats, issues, the timeline and the playback controls
    var statsEl = h('div', { class: 'wls-stats' });
    var issuesEl = h('ul', { class: 'wls-issues' });
    var chartBox = h('div', { class: 'wls-chartbox' });
    var legendEl = h('div', { class: 'wls-legend small' });
    var ctl = Widgets.controls({ label: 'Timeline controls', onPlay: play, onPause: pause, onStep: stepOnce, onReset: resetPlay, onSpeed: function (x) { st.speed = x || 1; if (st.playing) { clearTimeout(st.timer); st.timer = setTimeout(tick, interval()); } } });
    var wholeBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost wls-whole' }, 'Show the whole run');
    ctl.el.appendChild(wholeBtn);
    wholeBtn.addEventListener('click', function () { pause(); overview(true); });
    var nowHead = h('p', { class: 'wls-nowhead' });
    var nowStats = h('p', { class: 'wls-nowstats small' });
    var nowLive = h('p', { class: 'wls-nowtext', 'aria-live': 'polite' });
    var nowStatic = h('p', { class: 'wls-nowtext' });
    var nowEl = h('div', { class: 'wls-now' }, nowHead, nowStats, nowLive, nowStatic);
    root.appendChild(h('div', { class: 'wls-results' }, statsEl, issuesEl,
      h('div', { class: 'wls-sec' }, h('h3', { class: 'wls-h' }, 'Timeline'), chartBox, legendEl, ctl.el, nowEl)));

    // ---- inputs
    var form = h('div', { class: 'wls-form' });
    var formStatus = h('p', { class: 'wls-formstatus small', role: 'status' });
    root.appendChild(h('div', { class: 'wls-sec' }, h('h3', { class: 'wls-h' }, 'Change the inputs'), form, formStatus));
    var fields = {};
    function numField(key, label, attrs, get, set, hint) {
      var id = uid('f');
      var el = h('input', Object.assign({ class: 'input input-sm', id: id, type: 'number', inputmode: 'decimal', step: 'any', 'data-key': 'in:' + key }, attrs));
      el.value = String(get());
      var hn = hint ? h('p', { class: 'hint', id: id + '-h' }, hint) : null;
      if (hn) el.setAttribute('aria-describedby', id + '-h');
      var lab = h('label', { for: id }, label);
      el.addEventListener('input', function () {
        var v = parseFloat(el.value);
        var lo = attrs.min != null ? Number(attrs.min) : -Infinity, hi = attrs.max != null ? Number(attrs.max) : Infinity;
        var bad = el.value.trim() === '' || !isFinite(v) || v < lo || v > hi;
        el.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) return;
        set(v);
        rerun(150);
      });
      var wrap = h('div', { class: 'field' }, lab, el, hn);
      fields[key] = { el: el, wrap: wrap, label: lab, hint: hn, get: get };
      return wrap;
    }
    function seg(legend, options, get, set) {
      var nm = uid('r');
      var g = h('div', { class: 'seg' });
      var inputs = [];
      options.forEach(function (o) {
        var r = h('input', { type: 'radio', name: nm, value: o[0], 'data-key': 'in:' + legend.toLowerCase() + ':' + o[0] });
        r.checked = get() === o[0];
        r.addEventListener('change', function () { if (r.checked) { set(o[0]); syncForm(); rerun(0); } });
        inputs.push(r);
        g.appendChild(h('label', null, r, h('span', null, o[1])));
      });
      var fs = h('fieldset', { class: 'wls-segfs' }, h('legend', null, legend), g);
      fs.sync = function () { inputs.forEach(function (r) { r.checked = get() === r.value; }); };
      return fs;
    }

    // traffic
    var shapeSeg = seg('Shape', [['constant', 'Steady'], ['burst', 'A burst']], function () { return cfg.arrival.mode; }, function (v) { cfg.arrival.mode = v; });
    var invSeg = seg('Invocation', [['sync', 'Synchronous'], ['async', 'Asynchronous']], function () { return cfg.invocation; }, function (v) { cfg.invocation = v; });
    invSeg.appendChild(h('p', { class: 'hint wls-seghint' }, 'Synchronous: the caller, for example API Gateway, waits and receives the 429 error. Asynchronous: Lambda queues the event and retries a throttled one with growing waits.'));
    var trafficFs = h('fieldset', { class: 'wls-fs' }, h('legend', null, 'Traffic'),
      shapeSeg,
      h('div', { class: 'wls-fields' },
        numField('rate', 'Requests a second', { min: '0', max: '50000' }, function () { return cfg.arrival.rate; }, function (v) { cfg.arrival.rate = v; }),
        numField('peak', 'Requests a second during the burst', { min: '0', max: '50000' }, function () { return cfg.arrival.peak; }, function (v) { cfg.arrival.peak = v; }),
        numField('start', 'Burst starts at (seconds)', { min: '0', max: '600' }, function () { return cfg.arrival.start; }, function (v) { cfg.arrival.start = v; }),
        numField('length', 'Burst lasts (seconds)', { min: '0', max: '600' }, function () { return cfg.arrival.length; }, function (v) { cfg.arrival.length = v; }),
        numField('seconds', 'Seconds to simulate', { min: '10', max: '180', step: '1' }, function () { return cfg.seconds; }, function (v) { cfg.seconds = Math.round(v); })),
      invSeg);
    // function
    var runtimeSel = h('select', { class: 'select', id: uid('rt'), 'data-key': 'in:runtime' });
    Object.keys(L.RUNTIMES).forEach(function (k) { runtimeSel.appendChild(h('option', { value: k }, L.RUNTIMES[k].label)); });
    runtimeSel.addEventListener('change', function () { cfg.runtime = runtimeSel.value; if (!L.RUNTIMES[cfg.runtime].snapStart) cfg.snapStart = false; syncForm(); rerun(0); });
    var snapBtn = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': 'false', id: uid('sw'), 'data-key': 'in:snap' }, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', null, 'SnapStart'));
    var snapHint = h('p', { class: 'hint', id: snapBtn.id + '-h' });
    snapBtn.setAttribute('aria-describedby', snapHint.id);
    snapBtn.addEventListener('click', function () {
      if (snapBtn.disabled) return;
      cfg.snapStart = !cfg.snapStart;
      if (cfg.snapStart && cfg.provisioned > 0) note('SnapStart does not support provisioned concurrency, so this run ignores the provisioned environments while SnapStart is on.');
      syncForm();
      rerun(0);
    });
    var initHint = h('p', { class: 'hint' });
    var useEst = h('button', { type: 'button', class: 'btn btn-sm' }, 'Use the estimate');
    useEst.addEventListener('click', function () {
      var e = L.initEstimate(cfg.runtime, cfg.memoryMb);
      cfg.initMs = e.ms;
      fields.init.el.value = String(e.ms);
      fields.init.el.setAttribute('aria-invalid', 'false');
      note('Init time set to ' + ms(e.ms) + ', the rough estimate for ' + L.RUNTIMES[cfg.runtime].label + ' at ' + num(cfg.memoryMb) + ' MB.');
      rerun(0);
    });
    var functionFs = h('fieldset', { class: 'wls-fs' }, h('legend', null, 'Function'),
      h('div', { class: 'wls-fields' },
        h('div', { class: 'field' }, h('label', { for: runtimeSel.id }, 'Runtime'), runtimeSel),
        numField('memory', 'Memory (MB)', { min: '128', max: '10240', step: '1' }, function () { return cfg.memoryMb; }, function (v) { cfg.memoryMb = Math.round(v); }),
        numField('duration', 'Handler duration (ms)', { min: '10', max: '30000', step: '1' }, function () { return cfg.durationMs; }, function (v) { cfg.durationMs = Math.round(v); }),
        numField('init', 'Init time of a cold start (ms)', { min: '0', max: '30000', step: '1' }, function () { return cfg.initMs; }, function (v) { cfg.initMs = Math.round(v); })),
      h('div', { class: 'wls-est' }, initHint, h('div', { class: 'row' }, useEst)),
      h('div', { class: 'wls-snap' }, snapBtn, snapHint),
      h('div', { class: 'wls-fields' }, numField('restore', 'SnapStart restore time (ms)', { min: '10', max: '10000', step: '1' }, function () { return cfg.restoreMs; }, function (v) { cfg.restoreMs = Math.round(v); })));
    // concurrency
    var resCb = h('input', { type: 'checkbox', id: uid('rc'), 'data-key': 'in:reserve' });
    resCb.addEventListener('change', function () {
      var v = fields.reserved ? parseFloat(fields.reserved.el.value) : NaN;
      cfg.reserved = resCb.checked ? (isFinite(v) && v >= 0 ? Math.round(v) : 20) : null;
      syncForm();
      rerun(0);
      if (resCb.checked) note('Reserved concurrency of ' + num(cfg.reserved) + ': change the number below.');
    });
    var concFs = h('fieldset', { class: 'wls-fs' }, h('legend', null, 'Concurrency'),
      h('div', { class: 'wls-fields wls-fields-top' },
        numField('account', 'Account concurrency limit', { min: '100', max: '100000', step: '1' }, function () { return cfg.accountLimit; }, function (v) { cfg.accountLimit = Math.round(v); }, 'Shared by every function in the Region; 1,000 by default.'),
        numField('provisioned', 'Provisioned concurrency', { min: '0', max: '100000', step: '1' }, function () { return cfg.provisioned; }, function (v) { cfg.provisioned = Math.round(v); }, 'Environments kept initialised, billed every hour they are configured. 0 means none.')),
      h('label', { class: 'check wls-check', for: resCb.id }, resCb, h('span', null, 'Reserve concurrency for this function')),
      h('div', { class: 'wls-fields wls-fields-top' },
        numField('reserved', 'Reserved concurrency', { min: '0', max: '100000', step: '1' }, function () { return cfg.reserved == null ? 20 : cfg.reserved; }, function (v) { if (cfg.reserved !== null) cfg.reserved = Math.round(v); }, 'Both the most this function can use and a guarantee; at least 100 of the account limit stay unreserved.')));
    add(form, [trafficFs, functionFs, concFs]);

    // ---- explanations below the inputs
    var littleEl = h('div', { class: 'wls-little' });
    var eventsEl = h('ol', { class: 'wls-events' });
    var costEl = h('div', { class: 'wls-cost' });
    var tableDet = h('details', { class: 'wls-table' }, h('summary', null, 'Every second in numbers'));
    var tableBody = h('div');
    tableDet.appendChild(tableBody);
    tableDet.addEventListener('toggle', function () { if (tableDet.open) renderTable(); });
    root.appendChild(h('div', { class: 'wls-sec' }, h('h3', { class: 'wls-h' }, 'Little\'s law with these numbers'), littleEl));
    root.appendChild(h('div', { class: 'wls-sec' }, h('h3', { class: 'wls-h' }, 'What happened, in order'), h('p', { class: 'small muted' }, 'Choose an event to jump to its second.'), eventsEl));
    root.appendChild(costEl);
    root.appendChild(tableDet);

    function note(text) { msgEl.textContent = text; }
    function syncForm() {
      var burst = cfg.arrival.mode === 'burst';
      ['peak', 'start', 'length'].forEach(function (k) { fields[k].wrap.hidden = !burst; });
      fields.rate.label.textContent = burst ? 'Requests a second before and after the burst' : 'Requests a second';
      shapeSeg.sync(); invSeg.sync();
      runtimeSel.value = cfg.runtime;
      var canSnap = !!L.RUNTIMES[cfg.runtime].snapStart;
      snapBtn.disabled = !canSnap;
      snapBtn.setAttribute('aria-checked', cfg.snapStart ? 'true' : 'false');
      snapHint.textContent = canSnap ? 'New environments resume from a snapshot taken when the version is published, instead of running Init. Not combined with provisioned concurrency.'
        : 'SnapStart supports Java 11 and later, Python 3.12 and later and .NET 8 and later, not ' + L.RUNTIMES[cfg.runtime].label + '.';
      fields.restore.wrap.hidden = !cfg.snapStart;
      resCb.checked = cfg.reserved !== null;
      fields.reserved.wrap.hidden = cfg.reserved === null;
      var est = L.initEstimate(cfg.runtime, cfg.memoryMb);
      initHint.textContent = est.text;
      useEst.textContent = 'Use about ' + ms(est.ms);
      Object.keys(fields).forEach(function (k) {
        var f = fields[k];
        if (document.activeElement !== f.el) { f.el.value = String(f.get()); f.el.setAttribute('aria-invalid', 'false'); }
      });
    }

    // ---------------------------------------------------------------- simulation and drawing
    function rerun(delay) {
      clearTimeout(st.simTimer);
      if (delay) { st.simTimer = setTimeout(function () { rerun(0); }, delay); return; }
      pause();
      res = L.simulate(cfg);
      renderStats();
      renderIssues();
      draw();
      renderLegend();
      renderLittle();
      renderEvents();
      renderCost();
      if (tableDet.open) renderTable();
      overview(false);
      var t = res.totals;
      clearTimeout(st.sayTimer);
      st.sayTimer = setTimeout(function () {
        formStatus.textContent = 'Updated: concurrency peaks at ' + num(t.maxConc) + ', ' + plural(t.cold, 'cold start') + ', ' + (t.throttled ? num(t.throttled) + ' throttled' : 'no throttles') + '.';
      }, 600);
      clearTimeout(st.evTimer);
      st.evTimer = setTimeout(function () { onEvent({ type: 'simulate', preset: presetId, maxConc: t.maxConc, cold: t.cold, throttled: t.throttled }); }, 700);
    }
    function stat(label, value, sub, cls) {
      return h('div', { class: 'wls-stat' + (cls ? ' ' + cls : '') }, h('span', { class: 'wls-stat-label' }, label), h('span', { class: 'wls-stat-value' }, value), sub ? h('span', { class: 'wls-stat-sub' }, sub) : null);
    }
    function throttleCause(t) {
      var c = [];
      if (t.throttledByCap) c.push(num(t.throttledByCap) + ' by the ' + LIMIT_WORD[res.limits.capKind]);
      if (t.throttledByRate) c.push(num(t.throttledByRate) + ' by the scaling rate');
      if (t.throttledByRps) c.push(num(t.throttledByRps) + ' by the requests-per-second limit');
      return c.join(', ');
    }
    function renderStats() {
      clear(statsEl);
      var t = res.totals, lim = res.limits;
      add(statsEl, [
        stat('Peak concurrency', num(t.maxConc), 'limit ' + num(lim.cap) + ' (' + LIMIT_WORD[lim.capKind] + ')'),
        stat('Cold starts', num(t.cold), t.served ? pct(t.coldShare) + ' of requests served, each ' + ms(lim.coldMs) + (res.cfg.snapStart ? ' (restore)' : ' (Init)') : 'no requests served'),
        stat('Throttled (429)', num(t.throttled), t.throttled ? pct(t.throttled / Math.max(1, t.arrivals + t.retried)) + ' of attempts: ' + throttleCause(t) : 'none', t.throttled ? 'is-bad' : ''),
        stat('Requests', num(t.arrivals), 'served ' + num(t.served) + (res.cfg.invocation === 'async' ? ', ' + num(t.retried) + ' retries' + (t.pendingAsync ? ', ' + num(t.pendingAsync) + ' still waiting at the end' : '') : ''))]);
    }
    function renderIssues() {
      clear(issuesEl);
      issuesEl.hidden = !res.issues.length;
      res.issues.forEach(function (x) { issuesEl.appendChild(h('li', { class: x.level === 'error' ? 'is-error' : 'is-warn' }, badge(x.level === 'error' ? 'Error' : 'Check', x.level === 'error' ? 'badge-bad' : 'badge-warn'), ' ', x.text)); });
    }
    function draw() {
      var W = Math.floor(chartBox.clientWidth || 0) || st.lastW || 640;
      W = Math.max(260, W);
      st.lastW = W;
      var family = getComputedStyle(root).fontFamily || 'sans-serif';
      var c = res.cfg, lim = res.limits, T = c.seconds, ticks = res.ticks, secs = res.seconds;
      var narrow = W < 480;
      var dur = c.durationMs / 1000;
      var peakNeed = Math.max(c.arrival.rate, c.arrival.mode === 'burst' ? c.arrival.peak : 0) * dur;
      var base = Math.max(res.totals.maxConc, peakNeed, lim.provisioned, 1);
      var capIn = lim.cap <= base * 2.2;
      var ml = 44, mr = 12, mainH = narrow ? 170 : 220, laneH = 40, laneGap = 26, axisH = 26;
      // the limit, when it is far above the data, is named at the top: beside the axis title, or under it if there is no room
      var capNote = capIn ? '' : LIMIT_WORD[lim.capKind] + ' ' + num(lim.cap) + ' is above the chart';
      var noteLine2 = !!capNote && textW('Concurrent executions', 12, 650, family) + textW(capNote, 12, 650, family) + 16 > W - mr;
      var mainTop = noteLine2 ? 60 : 44;
      var lanes = [{ key: 'cold', title: 'Cold starts a second' }, { key: 'throttled', title: 'Throttled (429) a second' }];
      if (c.invocation === 'async') lanes.push({ key: 'queueEnd', title: 'Events waiting in the async queue' });
      var plotW = W - ml - mr;
      var H = mainTop + mainH + lanes.length * (laneGap + laneH) + axisH;
      function X(t) { return ml + plotW * Math.max(0, Math.min(T, t)) / T; }
      var top = capIn ? Math.max(base, lim.cap) : base;
      var step = niceStep(top * 1.1 / 5);
      var yMax = Math.max(step, Math.ceil(top * 1.1 / step) * step);
      function Y(v) { return mainTop + mainH - mainH * Math.min(v, yMax) / yMax; }
      var tid = uid('t'), did = uid('d'), cid = uid('clip'), hid = uid('hatch');
      var svg = s('svg', { class: 'wls-svg', viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-labelledby': tid + ' ' + did, focusable: 'false' });
      svg.appendChild(s('title', { id: tid }, 'Timeline of concurrent executions, cold starts and throttles over ' + T + ' seconds'));
      svg.appendChild(s('desc', { id: did }, chartDesc(peakNeed)));
      var clipRect = s('rect', { x: ml - 2, y: 0, width: plotW + 4, height: H });
      svg.appendChild(s('defs', null,
        s('clipPath', { id: cid }, clipRect),
        s('pattern', { id: hid, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('rect', { width: 6, height: 6, class: 'wls-hatch-bg' }), s('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'wls-hatch-line' }))));
      // burst window
      if (c.arrival.mode === 'burst' && c.arrival.peak !== c.arrival.rate && c.arrival.length > 0 && c.arrival.start < T) {
        var bx0 = X(c.arrival.start), bx1 = X(c.arrival.start + c.arrival.length);
        svg.appendChild(s('rect', { x: bx0, y: mainTop, width: Math.max(1, bx1 - bx0), height: mainH, class: 'wls-band' }));
        var bt = (c.arrival.peak > c.arrival.rate ? 'burst: ' : 'dip: ') + num(c.arrival.peak) + ' a second';
        var btw = textW(bt, 12, 600, family);
        svg.appendChild(s('text', { x: bx0 + btw + 6 <= W - mr ? bx0 + 4 : Math.max(ml, W - mr - btw), y: mainTop + 14, class: 'wls-bandtext' }, bt));
      }
      // y grid and labels
      for (var v = 0; v <= yMax + 1e-9; v += step) {
        var gy = Y(v);
        svg.appendChild(s('line', { x1: ml, y1: gy, x2: W - mr, y2: gy, class: 'wls-grid' }));
        svg.appendChild(s('text', { x: ml - 6, y: gy + 4, class: 'wls-tick', 'text-anchor': 'end' }, num(v, step < 1 ? 1 : 0)));
      }
      svg.appendChild(s('text', { x: 0, y: 13, class: 'wls-axistitle' }, 'Concurrent executions'));
      // x ticks (seconds), on the axis under the lanes and as faint lines through the main chart
      var xs = [5, 10, 15, 20, 30, 60].filter(function (q) { return plotW * q / T >= 46; })[0] || 60;
      var axisY = H - axisH;
      for (var t = 0; t <= T + 1e-9; t += xs) {
        var gx = X(t);
        svg.appendChild(s('line', { x1: gx, y1: mainTop, x2: gx, y2: axisY, class: 'wls-vgrid' }));
        svg.appendChild(s('text', { x: gx, y: axisY + 17, class: 'wls-tick', 'text-anchor': t === 0 ? 'start' : t + xs > T + 1e-9 && gx > W - mr - 20 ? 'end' : 'middle' }, num(t) + ' s'));
      }
      // revealed series (clipped at the playhead)
      var g = s('g', { 'clip-path': 'url(#' + cid + ')' });
      function areaPath(field) {
        var d = 'M' + X(0) + ' ' + Y(0);
        ticks.forEach(function (k) { d += 'L' + X(k.t).toFixed(1) + ' ' + Y(k[field]).toFixed(1) + 'L' + X(k.t + 0.1).toFixed(1) + ' ' + Y(k[field]).toFixed(1); });
        return d + 'L' + X(T) + ' ' + Y(0) + 'Z';
      }
      function linePath(field) {
        var d = '';
        ticks.forEach(function (k, i) { d += (i ? 'L' : 'M') + X(k.t).toFixed(1) + ' ' + Y(k[field]).toFixed(1) + 'L' + X(k.t + 0.1).toFixed(1) + ' ' + Y(k[field]).toFixed(1); });
        return d;
      }
      g.appendChild(s('path', { d: areaPath('conc'), class: 'wls-area' }));
      g.appendChild(s('path', { d: areaPath('init'), class: 'wls-init', fill: 'url(#' + hid + ')' }));
      g.appendChild(s('path', { d: linePath('conc'), class: 'wls-line' }));
      // lanes
      lanes.forEach(function (ln, li) {
        var ly = mainTop + mainH + laneGap + li * (laneGap + laneH);
        var max = secs.reduce(function (m, x) { return Math.max(m, x[ln.key] || 0); }, 0);
        ln.y = ly; ln.max = max;
        svg.appendChild(s('line', { x1: ml, y1: ly + laneH, x2: W - mr, y2: ly + laneH, class: 'wls-grid' }));
        secs.forEach(function (x) {
          var val = x[ln.key] || 0;
          if (!val) return;
          var bh = Math.max(1.5, laneH * val / max);
          g.appendChild(s('rect', { x: X(x.t) + 0.5, y: ly + laneH - bh, width: Math.max(1, X(x.t + 1) - X(x.t) - 1), height: bh, class: 'wls-lane wls-lane-' + ln.key }));
        });
      });
      svg.appendChild(g);
      // the plan: arrival rate x duration, provisioned concurrency, the cap
      var dd = '';
      ticks.forEach(function (k, i) { var y = Y(k.rate * dur).toFixed(1); dd += (i ? 'L' : 'M') + X(k.t).toFixed(1) + ' ' + y + 'L' + X(k.t + 0.1).toFixed(1) + ' ' + y; });
      svg.appendChild(s('path', { d: dd, class: 'wls-need' }));
      function hline(val, cls, text) {
        var y = Y(val);
        svg.appendChild(s('line', { x1: ml, y1: y, x2: W - mr, y2: y, class: cls }));
        var tw = textW(text, 12, 650, family);
        svg.appendChild(s('text', { x: W - mr - 2, y: y - 5 < mainTop + 10 ? y + 15 : y - 5, class: cls + '-text', 'text-anchor': 'end' }, text));
        return tw;
      }
      if (lim.provisioned > 0) hline(lim.provisioned, 'wls-prov', 'provisioned ' + num(lim.provisioned));
      if (capIn) hline(lim.cap, 'wls-cap', LIMIT_WORD[lim.capKind] + ' ' + num(lim.cap));
      else svg.appendChild(s('text', { x: noteLine2 ? 0 : W - mr, y: noteLine2 ? 29 : 13, class: 'wls-cap-text', 'text-anchor': noteLine2 ? 'start' : 'end' }, capNote));
      // event markers and the playhead
      var markers = [];
      var lastX = -99;
      res.events.forEach(function (e, i) {
        var x = X(e.t);
        if (x - lastX < 18) x = lastX + 18;
        x = Math.min(x, W - mr - 8);
        lastX = x;
        var mg = s('g', { class: 'wls-mark' }, s('title', null, (i + 1) + '. ' + e.text), s('circle', { cx: x, cy: mainTop - 13, r: 8 }), s('text', { x: x, y: mainTop - 9, 'text-anchor': 'middle' }, String(i + 1)));
        svg.appendChild(mg);
        markers.push({ el: mg, t: e.t });
      });
      var playhead = s('line', { x1: ml, y1: mainTop - 2, x2: ml, y2: axisY, class: 'wls-playhead' });
      svg.appendChild(playhead);
      // lane titles last, so their halo sits above the bars and the playhead
      lanes.forEach(function (ln) {
        svg.appendChild(s('text', { x: ml, y: ln.y - 6, class: 'wls-lanetitle' }, ln.title + (ln.max ? ' (most: ' + num(ln.max) + ')' : ': none')));
      });
      clear(chartBox);
      chartBox.appendChild(svg);
      chart = { svg: svg, clip: clipRect, playhead: playhead, markers: markers, X: X, ml: ml, T: T, plotW: plotW };
    }
    function chartDesc(peakNeed) {
      var t = res.totals, c = res.cfg, lim = res.limits;
      var arr = c.arrival.mode === 'burst' ? 'Traffic of ' + num(c.arrival.rate) + ' requests a second, with a burst of ' + num(c.arrival.peak) + ' a second from ' + num(c.arrival.start) + ' s for ' + num(c.arrival.length) + ' s.'
        : 'Steady traffic of ' + num(c.arrival.rate) + ' requests a second.';
      return arr + ' Concurrent executions peak at ' + num(t.maxConc) + ' against the ' + LIMIT_WORD[lim.capKind] + ' of ' + num(lim.cap) + '; arrival rate × duration needs ' + num(peakNeed, 1) + ' at most. ' +
        plural(t.cold, 'cold start') + ' and ' + (t.throttled ? num(t.throttled) + ' throttled requests' : 'no throttles') + ' in ' + c.seconds + ' seconds. The step text below the chart describes each second in words, and the table under "Every second in numbers" lists them.';
    }
    function renderLegend() {
      clear(legendEl);
      var c = res.cfg;
      function item(cls, text) { return h('span', { class: 'wls-lg' }, h('span', { class: 'wls-sw ' + cls, 'aria-hidden': 'true' }), text); }
      add(legendEl, [item('wls-sw-area', 'Concurrent executions'), item('wls-sw-init', 'Of which still starting (Init or restore)'), item('wls-sw-need', 'Arrival rate × duration'),
        item('wls-sw-cap', c.reserved !== null ? 'Reserved concurrency' : 'Account limit'), res.limits.provisioned ? item('wls-sw-prov', 'Provisioned concurrency') : null,
        c.arrival.mode === 'burst' ? item('wls-sw-band', 'Burst window') : null, item('wls-sw-cold', 'Cold starts'), item('wls-sw-thr', 'Throttles'),
        item('wls-sw-mark', 'Numbered events, listed below')]);
    }

    // ---------------------------------------------------------------- playback
    function interval() { return STEP_MS / (st.speed || 1); }
    function setReveal(pos, animate) {
      if (!chart) return;
      cancelAnimationFrame(st.raf);
      var to = pos;
      var from = st.shownPos;
      function apply(p) {
        var x = chart.X(p);
        chart.clip.setAttribute('width', Math.max(0, x - chart.ml + 2));
        chart.playhead.setAttribute('x1', x);
        chart.playhead.setAttribute('x2', x);
        chart.markers.forEach(function (m) { m.el.style.visibility = m.t < p || st.mode === 'overview' ? 'visible' : 'hidden'; });
        st.shownPos = p;
      }
      chart.playhead.style.visibility = st.mode === 'overview' ? 'hidden' : 'visible';
      if (!animate || Widgets.reducedMotion() || to < from) { apply(to); return; }
      var t0 = null, dur = Math.min(interval() * 0.9, 600);
      function frame(ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        apply(from + (to - from) * k);
        if (k < 1) st.raf = requestAnimationFrame(frame);
      }
      st.raf = requestAnimationFrame(frame);
    }
    function overview(announce) {
      st.mode = 'overview';
      st.pos = res.cfg.seconds;
      setReveal(res.cfg.seconds, false);
      nowHead.textContent = 'The whole run: ' + res.cfg.seconds + ' seconds';
      var t = res.totals;
      nowStats.textContent = 'Arrived ' + num(t.arrivals) + ' · warm ' + num(t.warm) + ' · cold ' + num(t.cold) + ' · throttled ' + num(t.throttled) + ' · peak concurrency ' + num(t.maxConc);
      nowLive.textContent = '';
      nowStatic.hidden = false;
      nowStatic.textContent = (res.events.length ? res.events.map(function (e, i) { return (i + 1) + '. At ' + num(e.t, 1) + ' s: ' + e.text; }).join(' ') + ' ' : '') + 'Press Play or Step to go through it second by second.';
      if (announce) nowLive.textContent = 'Showing the whole run. ' + nowStats.textContent + '.';
    }
    function showSecond(i, animate) {
      var sx = res.seconds[i];
      if (!sx) return;
      st.mode = 'step';
      st.pos = i + 1;
      setReveal(i + 1, animate);
      nowHead.textContent = 'Second ' + (i + 1) + ' of ' + res.seconds.length;
      nowStats.textContent = 'Arrived ' + num(sx.arrivals) + (sx.retries ? ' (+' + num(sx.retries) + ' retries)' : '') + ' · warm ' + num(sx.warm) + ' · cold ' + num(sx.cold) + ' · throttled ' + num(sx.throttled) + ' · peak concurrency ' + num(sx.maxConc);
      var evs = res.events.filter(function (e) { return e.t >= sx.t && e.t < sx.t + 1; });
      nowStatic.hidden = true;
      nowLive.textContent = sx.text + (evs.length ? ' ' + evs.map(function (e) { return 'Event ' + (res.events.indexOf(e) + 1) + ': ' + e.text; }).join(' ') : '') + (i + 1 === res.seconds.length ? ' End of the run; Step starts again from 0 s.' : '');
    }
    function stepOnce() {
      if (!res) return;
      pause();
      if (st.mode === 'overview' || st.pos >= res.seconds.length) { st.pos = 0; }
      showSecond(st.pos, true);
    }
    function tick() {
      if (!st.playing) return;
      if (st.pos >= res.seconds.length) { pause(); onEvent({ type: 'complete', preset: presetId }); return; }
      showSecond(st.pos, true);
      if (st.pos >= res.seconds.length) { pause(); onEvent({ type: 'complete', preset: presetId }); return; }
      st.timer = setTimeout(tick, interval());
    }
    function play() {
      if (!res) { ctl.setPlaying(false); return; }
      if (st.mode === 'overview' || st.pos >= res.seconds.length) { st.mode = 'step'; st.pos = 0; setReveal(0, false); }
      st.playing = true;
      ctl.setPlaying(true);
      clearTimeout(st.timer);
      tick();
      onEvent({ type: 'play', preset: presetId });
    }
    function pause() {
      st.playing = false;
      clearTimeout(st.timer);
      ctl.setPlaying(false);
    }
    function resetPlay() {
      pause();
      st.mode = 'step';
      st.pos = 0;
      setReveal(0, false);
      nowHead.textContent = 'Second 0 of ' + res.seconds.length;
      nowStats.textContent = '';
      nowStatic.hidden = true;
      nowLive.textContent = 'Reset to the start. Press Play, or Step to go one second at a time.';
    }

    // ---------------------------------------------------------------- explanations
    function renderLittle() {
      clear(littleEl);
      var c = res.cfg, l = res.littles, lim = res.limits;
      var dur = c.durationMs / 1000;
      var parts = [];
      if (c.arrival.mode === 'burst' && c.arrival.peak !== c.arrival.rate) {
        parts.push('Before and after the burst: ' + num(c.arrival.rate) + ' requests a second × ' + num(dur, 3) + ' s = ' + num(c.arrival.rate * dur, 1) + ' concurrent executions.');
        parts.push('During the burst: ' + num(c.arrival.peak) + ' × ' + num(dur, 3) + ' s = ' + num(c.arrival.peak * dur, 1) + '.');
      } else parts.push(num(c.arrival.rate) + ' requests a second × ' + num(dur, 3) + ' s = ' + num(c.arrival.rate * dur, 1) + ' concurrent executions.');
      var need = Math.max(c.arrival.rate, c.arrival.mode === 'burst' ? c.arrival.peak : 0) * dur;
      add(littleEl, [
        h('p', { class: 'small' }, 'Little\'s law: the average number of requests in a system (L) equals their arrival rate (λ) times the time each one spends inside (W). For Lambda, L is concurrency and W is the time an environment stays busy with one request.'),
        h('p', { class: 'wls-formula' }, 'L = λ × W = ' + num(l.lambda, 1) + ' × ' + num(l.W, 3) + ' s = ' + num(l.formula, 1)),
        h('p', { class: 'small' }, l.text),
        h('p', { class: 'small' }, h('strong', null, 'From your inputs: '), parts.join(' ')),
        need > lim.cap ? h('p', { class: 'small wls-bad' }, badge('Over the limit', 'badge-bad'), ' The function needs about ' + num(need, 1) + ' concurrent executions but the ' + LIMIT_WORD[lim.capKind] + ' is ' + num(lim.cap) + ', so requests beyond it are throttled.') : null,
        res.totals.maxConc > need * 1.2 && res.totals.cold > 0 ? h('p', { class: 'small' }, 'Concurrency went above λ × duration (up to ' + num(res.totals.maxConc) + ') while new environments started: during a cold start each request keeps its environment busy for ' + ms(lim.coldMs) + (c.snapStart ? ' of restore' : ' of Init') + ' plus ' + ms(c.durationMs) + ', so W was briefly much longer.') : null]);
    }
    function renderEvents() {
      clear(eventsEl);
      if (!res.events.length) { eventsEl.appendChild(h('li', { class: 'small muted' }, 'Nothing special happened.')); return; }
      res.events.forEach(function (e, i) {
        var b = h('button', { type: 'button', class: 'wls-evbtn' }, h('span', { class: 'wls-evnum', 'aria-hidden': 'true' }, String(i + 1)), h('span', null, h('strong', null, 'At ' + num(e.t, 1) + ' s. '), e.text));
        b.addEventListener('click', function () { pause(); showSecond(Math.min(res.seconds.length - 1, Math.floor(e.t)), false); });
        eventsEl.appendChild(h('li', null, b));
      });
    }
    function renderCost() {
      clear(costEl);
      var c = res.cfg;
      if (!c.provisioned) return;
      var hr = L.provisionedHourly(c, prices);
      var body;
      if (!hr) body = h('p', { class: 'small' }, badge('Not available', 'badge-warn'), ' The provisioned concurrency price is not in this build.');
      else {
        var p = prices[hr.id];
        body = [h('p', null, 'Keeping ' + plural(c.provisioned, 'environment') + ' of ' + num(c.memoryMb) + ' MB provisioned costs about ', h('strong', null, usd(hr.usd) + ' an hour'), ', ' + usd(hr.usd * 730) + ' for a 730-hour month, before a single request: ' +
          num(c.provisioned) + ' × ' + num(c.memoryMb / 1024, 3) + ' GB × 3,600 s × USD ' + String(p.usd) + ' ' + (p.unit || 'per GB-second') + '.'),
          h('p', { class: 'small muted' }, 'Requests that run on provisioned environments also pay the request charge and a lower duration price. Price for ' + (p.region || 'ap-south-1') + ', checked on ' + (p.checked || facts.checkedOn || 'unknown') + ' (', p.url ? link(p.url, 'Lambda pricing') : 'no link', ').')];
      }
      add(costEl, h('div', { class: 'wls-sec' }, h('h3', { class: 'wls-h' }, 'The fixed cost of provisioned concurrency'), body));
    }
    function renderTable() {
      clear(tableBody);
      var async = res.cfg.invocation === 'async';
      var tb = h('tbody');
      res.seconds.forEach(function (x) {
        tb.appendChild(h('tr', null, h('th', { scope: 'row', class: 'num' }, num(x.t) + '–' + num(x.t + 1)), h('td', { class: 'num' }, num(x.arrivals)), async ? h('td', { class: 'num' }, num(x.retries)) : null,
          h('td', { class: 'num' }, num(x.warm)), h('td', { class: 'num' }, num(x.cold)), h('td', { class: 'num' }, num(x.throttled)), h('td', { class: 'num' }, num(x.maxConc)), h('td', { class: 'num' }, num(x.avgConc, 1)),
          async ? h('td', { class: 'num' }, num(x.queueEnd)) : null));
      });
      tableBody.appendChild(h('div', { class: 'table-wrap wls-tw', tabindex: '0', role: 'region', 'aria-label': 'Every second in numbers' },
        h('table', { class: 'tbl wls-tbl' }, h('caption', null, 'Requests and concurrency in each second of the run'),
          h('thead', null, h('tr', null, h('th', { scope: 'col', class: 'num' }, 'Second'), h('th', { scope: 'col', class: 'num' }, 'Arrived'), async ? h('th', { scope: 'col', class: 'num' }, 'Retries') : null,
            h('th', { scope: 'col', class: 'num' }, 'Warm'), h('th', { scope: 'col', class: 'num' }, 'Cold'), h('th', { scope: 'col', class: 'num' }, 'Throttled'), h('th', { scope: 'col', class: 'num' }, 'Peak conc.'), h('th', { scope: 'col', class: 'num' }, 'Average conc.'),
            async ? h('th', { scope: 'col', class: 'num' }, 'Queued') : null)), tb)));
    }

    // ---------------------------------------------------------------- scenarios
    function load(id) {
      presetId = id;
      pre = L.preset(id);
      cfg = pre.cfg;
      titleEl.textContent = pre.title;
      introEl.textContent = pre.intro;
      root.setAttribute('aria-label', 'Lambda concurrency and cold-start simulator: ' + pre.title);
      syncForm();
      rerun(0);
    }
    presetSel.addEventListener('change', function () { load(presetSel.value); note('Loaded "' + pre.title + '".'); });
    resetBtn.addEventListener('click', function () { load(presetId); note('Reset to the scenario.'); });

    // ---------------------------------------------------------------- start
    load(presetId);
    clearTimeout(st.sayTimer);
    formStatus.textContent = '';
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(function () {
        var w = Math.floor(chartBox.clientWidth || 0);
        if (!w || Math.abs(w - st.lastW) <= 8) return;
        clearTimeout(st.roTimer);
        st.roTimer = setTimeout(function () { draw(); setReveal(st.mode === 'overview' ? res.cfg.seconds : st.pos, false); }, 120);
      });
      ro.observe(chartBox);
    }
    return {
      destroy: function () {
        pause();
        cancelAnimationFrame(st.raf);
        clearTimeout(st.simTimer); clearTimeout(st.sayTimer); clearTimeout(st.evTimer); clearTimeout(st.roTimer);
        if (ro) ro.disconnect();
        ctl.destroy();
      }
    };
  }

  Widgets.define('lambda-sim', { title: 'Lambda concurrency and cold-start simulator', mount: mount });
})();
