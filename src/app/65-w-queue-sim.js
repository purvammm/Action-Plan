/* UI for the 'queue-sim' widget (A8 item 7). The learner picks a message, predicts how many times it is processed
   (or, for the idempotency scenario, how many times its side effect happens) and where it ends up, then runs the
   simulation. An SVG lane view shows the producer, the visible messages, the in-flight messages with their timeouts,
   the consumers, the DLQ, the deleted messages, the idempotency store and the side effects at every step. Play,
   pause, step, reset and speed come from Widgets.controls; each step is one simulated moment, explained in words in
   an aria-live="polite" region and added to a readable event log. Message chips glide between lanes, or jump under
   Widgets.reducedMotion(). The result compares the prediction with what happened, and a table keeps every run so
   the learner can compare with and without a setting (partial batch responses, the idempotency store, ...).
   The label names the real tools, checked on 26 Dec 2026 in the Amazon SQS Developer Guide: the console's
   "Poll for messages" (step-receive-delete-message.html) and the CloudWatch metrics NumberOfMessagesReceived,
   NumberOfMessagesDeleted and ApproximateNumberOfMessagesVisible (sqs-available-cloudwatch-metrics.html).
   Logic: src/widgets/queue-sim.js (global QueueSim). Styles: src/styles/65-w-queue-sim.css (all under .w-queue-sim). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof QueueSim === 'undefined') return;
  var Q = QueueSim;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var LABEL = 'Simulation of documented behaviour. Confirm real cases with the SQS console (Send and receive messages, then Poll for messages, shows each message\'s receive count) or the CloudWatch metrics NumberOfMessagesReceived, NumberOfMessagesDeleted and, on the DLQ, ApproximateNumberOfMessagesVisible.';
  var APPROX = 'Simplified: one Lambda poller takes one batch at a time (AWS starts with five and can split returned messages across batches), times are exact, and retention, delay queues and in-flight quotas are left out.';
  var STEP_MS = 1600;   // one simulated moment per step at 1x
  var PAD = 8, GAP = 6, TITLE_H = 24, LANE_PAD = 8, CHIP_H = 40, MINI_W = 50, MINI_H = 32, BOX_H = 62, LINE_H = 17;
  var WHERE = [['deleted', 'Deleted from the queue'], ['dlq', 'In the dead-letter queue'], ['queue', 'Still in the queue when the run ends']];

  var seq = 0;
  function uid(p) { seq += 1; return 'wqs-' + p + '-' + seq; }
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
  function num(n, d) { return Q.fmt(n, d || 0); }
  function plural(n, one, many) { return num(n) + ' ' + (n === 1 ? one : (many || one + 's')); }
  function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  function short(label) { var m = /(\d{3})$/.exec(label); return m ? m[1] : String(label).slice(0, 4); }
  var measureCtx = null;
  function textW(str, px, weight, family) {
    try {
      if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
      measureCtx.font = (weight || 400) + ' ' + px + 'px ' + family;
      return measureCtx.measureText(str).width;
    } catch (e) { return String(str).length * px * 0.58; }
  }
  function wrap(text, maxW, px, family) {
    var words = String(text).split(' '), lines = [], line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (line && textW(t, px, 400, family) > maxW) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }
  function rangeLabels(labels) {
    if (labels.length <= 2) return labels.join(' and ');
    var nums = labels.map(function (l) { var m = /^(.*?)(\d+)$/.exec(l); return m ? { p: m[1], n: Number(m[2]) } : null; });
    var run = nums.every(function (x, i) { return x && x.p === nums[0].p && (i === 0 || x.n === nums[i - 1].n + 1); });
    return run ? labels[0] + ' to ' + labels[labels.length - 1] : labels.slice(0, -1).join(', ') + ' and ' + labels[labels.length - 1];
  }

  function mount(hostEl, opts) {
    opts = opts || {};
    var presetId = Q.presets.indexOf(opts.preset) >= 0 ? opts.preset : 'standard-retry';
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};
    var pre = Q.preset(presetId);
    var cfg = pre.cfg;
    var st = { phase: 'setup', idx: 0, playing: false, speed: 1, timer: 0, raf: 0, roTimer: 0, lastW: 0, predictOn: true, pred: null, runs: [], scored: false, pos: {}, res: null, layout: null };
    var res = null, ro = null;

    var root = h('div', { class: 'w-queue-sim', role: 'group', 'aria-label': 'Queue and retry simulator: ' + pre.title });
    hostEl.appendChild(root);
    // Space on a focused button, switch or summary outside the playback controls keeps its own action instead of
    // reaching the shared Space = play/pause shortcut of Widgets.controls (which listens on the document).
    root.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.code === 'Space') && e.target && /^(BUTTON|SUMMARY)$/.test(e.target.tagName) && !/\bsim-(play|step|reset)\b/.test(e.target.className)) e.stopPropagation();
    });

    // ---- header and scenario picker
    var titleEl = h('strong', { class: 'wqs-title' });
    var introEl = h('p', { class: 'wqs-intro small' });
    root.appendChild(h('div', { class: 'wqs-head' }, h('div', { class: 'row' }, titleEl, badge('Simulation', 'badge-info')), introEl,
      h('p', { class: 'wqs-label small' }, LABEL), h('p', { class: 'wqs-approx small' }, APPROX)));
    var presetSel = h('select', { class: 'select', id: uid('p') });
    Q.presets.forEach(function (id) { presetSel.appendChild(h('option', { value: id }, Q.preset(id).title)); });
    presetSel.value = presetId;
    var resetBtn = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'reset-scenario' }, 'Reset to the scenario');
    var msgEl = h('p', { class: 'wqs-msg small', role: 'status' });
    root.appendChild(h('div', { class: 'wqs-bar' }, h('div', { class: 'field wqs-presetfield' }, h('label', { for: presetSel.id }, 'Scenario'), presetSel), h('div', { class: 'wqs-barbtn' }, resetBtn), msgEl));

    // ---- the setup in words, the main lever and the prediction
    var setupEl = h('ul', { class: 'wqs-setup' });
    var issuesEl = h('ul', { class: 'wqs-issues' });
    var leverEl = h('div', { class: 'wqs-lever' });
    root.appendChild(h('div', { class: 'wqs-sec' }, h('h3', { class: 'wqs-h' }, 'The scenario'), setupEl, leverEl, issuesEl));

    var predSwitch = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': 'true', 'data-key': 'predict-first' }, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', null, 'Predict first'));
    var msgSel = h('select', { class: 'select', id: uid('m'), 'data-key': 'pred:msg' });
    var countIn = h('input', { class: 'input wqs-count', id: uid('c'), type: 'number', min: '0', max: '99', step: '1', inputmode: 'numeric', 'data-key': 'pred:count' });
    var countLab = h('label', { for: countIn.id });
    var countHint = h('p', { class: 'hint', id: countIn.id + '-h' });
    countIn.setAttribute('aria-describedby', countHint.id);
    var whereName = uid('w');
    var whereRadios = WHERE.map(function (w) { return h('input', { type: 'radio', name: whereName, value: w[0], 'data-key': 'pred:where:' + w[0] }); });
    var whereFs = h('fieldset', { class: 'wqs-wherefs' }, h('legend', null, 'Where does it end up?'),
      h('div', { class: 'wqs-where' }, WHERE.map(function (w, i) { return h('label', { class: 'check' }, whereRadios[i], h('span', null, w[1])); })));
    var predBody = h('div', { class: 'wqs-predbody' },
      h('div', { class: 'wqs-predgrid' }, h('div', { class: 'field' }, h('label', { for: msgSel.id }, 'Message'), msgSel), h('div', { class: 'field' }, countLab, countIn, countHint)),
      whereFs);
    var predWarn = h('p', { class: 'wqs-predwarn small', role: 'status' });
    var runBtn = h('button', { type: 'button', class: 'btn btn-primary', 'data-key': 'run' }, 'Run the simulation');
    var predFs = h('fieldset', { class: 'wqs-predict' }, h('legend', null, 'Your prediction'),
      h('div', { class: 'row' }, predSwitch, h('span', { class: 'small muted' }, 'Decide before you run it: how many times, and where does the message end up?')), predBody,
      h('div', { class: 'row wqs-runrow' }, runBtn), predWarn);
    root.appendChild(predFs);

    // ---- the lane view, controls and the step in words
    var nowHead = h('p', { class: 'wqs-nowhead' });
    var laneBox = h('div', { class: 'wqs-lanes' });
    var legendEl = h('div', { class: 'wqs-legend small' });
    var ctl = Widgets.controls({ label: 'Simulation controls', onPlay: play, onPause: pause, onStep: stepOnce, onReset: resetPlay, onSpeed: function (x) { st.speed = x || 1; if (st.playing) { clearTimeout(st.timer); st.timer = setTimeout(tick, interval()); } } });
    var endBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost wqs-endbtn', 'data-key': 'to-end' }, 'Skip to the end');
    ctl.el.appendChild(endBtn);
    endBtn.addEventListener('click', function () { if (!begin()) return; pause(); go(res.moments.length - 1, false); });
    var nowLive = h('p', { class: 'wqs-nowtext', 'aria-live': 'polite' });
    var statsEl = h('div', { class: 'wqs-stats' });
    root.appendChild(h('div', { class: 'wqs-sec wqs-stage' }, h('h3', { class: 'wqs-h' }, 'The queue, step by step'), nowHead, laneBox, legendEl, ctl.el, h('div', { class: 'wqs-now' }, nowLive), statsEl));

    // ---- result, runs, log, settings, per-message table
    var resultEl = h('div', { class: 'wqs-result', hidden: true });
    var runsEl = h('div', { class: 'wqs-runs', hidden: true });
    root.appendChild(resultEl);
    root.appendChild(runsEl);
    var logEl = h('ol', { class: 'wqs-log', 'aria-label': 'Events so far' });
    var logEmpty = h('p', { class: 'small muted wqs-logempty' }, 'The events appear here as the run goes on. Choose one to jump to it.');
    root.appendChild(h('div', { class: 'wqs-sec' }, h('h3', { class: 'wqs-h' }, 'What happened, in order'), logEmpty, logEl));
    var formEl = h('div', { class: 'wqs-form' });
    var formStatus = h('p', { class: 'wqs-formstatus small', role: 'status' });
    var settingsDet = h('details', { class: 'wqs-details wqs-settings' }, h('summary', null, 'Change the scenario'), h('div', { class: 'wqs-detbody' }, formEl, formStatus));
    root.appendChild(settingsDet);
    var tableBody = h('div');
    var tableDet = h('details', { class: 'wqs-details wqs-table', hidden: true }, h('summary', null, 'Every message in numbers'), h('div', { class: 'wqs-detbody' }, tableBody));
    root.appendChild(tableDet);

    function note(t) { msgEl.textContent = t; }

    // ---------------------------------------------------------------- settings form
    var fields = {};
    function numField(key, label, attrs, get, set, hint) {
      var id = uid('f');
      var el = h('input', Object.assign({ class: 'input input-sm', id: id, type: 'number', inputmode: 'decimal', step: 'any', 'data-key': 'in:' + key }, attrs));
      var hn = hint ? h('p', { class: 'hint', id: id + '-h' }, hint) : null;
      if (hn) el.setAttribute('aria-describedby', id + '-h');
      el.addEventListener('change', function () {
        var v = parseFloat(el.value);
        var lo = el.min !== '' ? Number(el.min) : -Infinity, hi = el.max !== '' ? Number(el.max) : Infinity;
        var bad = el.value.trim() === '' || !isFinite(v) || v < lo || v > hi;
        el.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) { formStatus.textContent = label + ': enter a number from ' + num(lo) + ' to ' + num(hi) + '.'; return; }
        set(v);
        changed(label + ' is now ' + num(v, 1) + '.');
      });
      var wrapEl = h('div', { class: 'field' }, h('label', { for: id }, label), el, hn);
      fields[key] = { el: el, wrap: wrapEl, get: get };
      return wrapEl;
    }
    function switchField(key, label, get, set, hint) {
      var b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': 'false', id: uid('s'), 'data-key': 'in:' + key }, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', null, label));
      var hn = hint ? h('p', { class: 'hint', id: b.id + '-h' }, hint) : null;
      if (hn) b.setAttribute('aria-describedby', hn.id);
      b.addEventListener('click', function () { set(!get()); changed(label + (get() ? ' on.' : ' off.')); });
      var wrapEl = h('div', { class: 'wqs-switch' }, b, hn);
      fields[key] = { el: b, wrap: wrapEl, get: get, isSwitch: true };
      return wrapEl;
    }
    var typeName = uid('t');
    var typeRadios = [['standard', 'Standard'], ['fifo', 'FIFO']].map(function (o) {
      var r = h('input', { type: 'radio', name: typeName, value: o[0], 'data-key': 'in:type:' + o[0] });
      r.addEventListener('change', function () { if (r.checked) { cfg.queue.type = o[0]; changed('Queue type: ' + o[1] + '.'); } });
      return { r: r, label: o[1] };
    });
    var typeFs = h('fieldset', { class: 'wqs-segfs' }, h('legend', null, 'Queue type'), h('div', { class: 'seg' }, typeRadios.map(function (x) { return h('label', null, x.r, h('span', null, x.label)); })));
    var queueFs = h('fieldset', { class: 'wqs-fs' }, h('legend', null, 'Queue'), typeFs,
      h('div', { class: 'wqs-fields' },
        numField('visibility', 'Visibility timeout (s)', { min: '1', max: '43200', step: '1' }, function () { return cfg.queue.visibility; }, function (v) { cfg.queue.visibility = v; }),
        numField('mrc', 'maxReceiveCount', { min: '0', max: '1000', step: '1' }, function () { return cfg.queue.maxReceiveCount || 0; }, function (v) { cfg.queue.maxReceiveCount = Math.round(v); }, '0 means no redrive policy and no DLQ.')));
    var consFs = h('fieldset', { class: 'wqs-fs' }, h('legend', null, 'Consumers'),
      h('div', { class: 'wqs-fields' },
        numField('count', 'How many', { min: '1', max: '4', step: '1' }, function () { return cfg.consumer.count; }, function (v) { cfg.consumer.count = Math.round(v); }),
        numField('processing', 'Processing time per message (s)', { min: '0.1', max: '3600', step: '0.1' }, function () { return cfg.consumer.processing; }, function (v) { cfg.consumer.processing = v; }),
        numField('batch', 'Batch size', { min: '1', max: '10', step: '1' }, function () { return cfg.consumer.batchSize; }, function (v) { cfg.consumer.batchSize = Math.round(v); }),
        numField('ftimeout', 'Function timeout (s)', { min: '1', max: '900', step: '1' }, function () { return cfg.consumer.functionTimeout; }, function (v) { cfg.consumer.functionTimeout = v; })),
      switchField('heartbeat', 'Extend the timeout while working', function () { return !!cfg.consumer.heartbeat; }, function (v) { cfg.consumer.heartbeat = v; }, 'A heartbeat: ChangeMessageVisibility every half timeout.'),
      switchField('partial', 'Partial batch responses (ReportBatchItemFailures)', function () { return !!cfg.consumer.partial; }, function (v) { cfg.consumer.partial = v; }),
      switchField('catch', 'The handler catches each message\'s error', function () { return cfg.consumer.catchErrors !== false; }, function (v) { cfg.consumer.catchErrors = v; }, 'Off: the exception escapes, which fails the whole batch even with partial batch responses.'));
    var otherFs = h('fieldset', { class: 'wqs-fs' }, h('legend', null, 'Safety nets'),
      switchField('idem', 'Idempotency store', function () { return !!cfg.idempotency; }, function (v) { cfg.idempotency = v; }, 'The key and the side effect are written in one transaction; a copy that finds the key changes nothing.'),
      switchField('redrive', 'Fix the consumer, then redrive the DLQ', function () { return !!cfg.redrive; }, function (v) { cfg.redrive = v; }, 'At the end, the cause is fixed and StartMessageMoveTask moves the DLQ\'s messages back.'));
    add(formEl, [queueFs, consFs, otherFs]);
    function syncForm() {
      typeRadios.forEach(function (x) { x.r.checked = cfg.queue.type === x.r.value; });
      var lambda = cfg.consumer.kind === 'lambda';
      fields.count.wrap.querySelector('label').textContent = lambda ? 'Batches at a time' : 'Workers';
      fields.count.el.max = lambda ? '3' : '4';
      ['batch', 'ftimeout', 'partial', 'catch'].forEach(function (k) { fields[k].wrap.hidden = !lambda; });
      fields.heartbeat.wrap.hidden = lambda;
      fields['catch'].wrap.hidden = !lambda || !cfg.consumer.partial;
      Object.keys(fields).forEach(function (k) {
        var f = fields[k];
        if (f.isSwitch) f.el.setAttribute('aria-checked', f.get() ? 'true' : 'false');
        else if (document.activeElement !== f.el) { f.el.value = String(f.get()); f.el.setAttribute('aria-invalid', 'false'); }
      });
      renderLever();
    }
    function renderLever() {
      clear(leverEl);
      if (!pre.lever) { leverEl.hidden = true; return; }
      leverEl.hidden = false;
      var on = pre.lever === 'partial' ? !!cfg.consumer.partial : !!cfg.idempotency;
      var text = pre.lever === 'partial' ? 'Partial batch responses (ReportBatchItemFailures)' : 'Idempotency store';
      var b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'data-key': 'lever' }, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', null, text));
      b.addEventListener('click', function () {
        if (pre.lever === 'partial') cfg.consumer.partial = !cfg.consumer.partial; else cfg.idempotency = !cfg.idempotency;
        changed(text + ((pre.lever === 'partial' ? cfg.consumer.partial : cfg.idempotency) ? ' on.' : ' off.'));
        var nb = leverEl.querySelector('[data-key="lever"]');
        if (nb) nb.focus();
      });
      add(leverEl, [h('p', { class: 'small' }, h('strong', null, 'Run it both ways: '), pre.lever === 'partial' ? 'without and with partial batch responses.' : 'without and with the idempotency store.'), b]);
    }
    function changed(what) {
      formStatus.textContent = what + ' Predict, then run again.';
      stale();
      syncForm();
    }

    // ---------------------------------------------------------------- the scenario in words
    function renderSetup() {
      clear(setupEl);
      var c = res.cfg, Qc = c.queue, C = c.consumer;
      var items = [
        Qc.name + ': ' + (Qc.type === 'fifo' ? 'FIFO queue, ordered per message group, deduplicated for 5 minutes' : 'standard queue, at-least-once delivery, best-effort order') + '.',
        'Visibility timeout ' + Q.sec(Qc.visibility) + '; ' + (Qc.maxReceiveCount ? 'redrive policy to ' + Qc.dlq + ' after maxReceiveCount ' + Qc.maxReceiveCount + '.' : 'no redrive policy, so no dead-letter queue.'),
        C.kind === 'lambda' ? 'Lambda event source mapping for ' + C.functionName + ': batches of up to ' + C.batchSize + ', ' + Q.sec(C.processing) + ' per message, function timeout ' + Q.sec(C.functionTimeout) + ', ' + (C.partial ? 'partial batch responses on' + (C.catchErrors ? '' : ' but exceptions escape the handler') : 'no partial batch responses') + '.'
          : plural(C.count, 'worker') + ', one message per receive, ' + Q.sec(C.processing) + ' per message' + (C.heartbeat ? ', with a visibility heartbeat' : '') + '.',
        c.idempotency ? 'Idempotency store on: keys in ' + c.store + ', written with the side effect in one transaction.' : 'No idempotency store.'
      ];
      c.messages.forEach(function (d) {
        var b = [];
        if (d.sends.length > 1) b.push('sent ' + d.sends.length + ' times (at ' + d.sends.map(function (x) { return Q.clock(x.at); }).join(' and ') + ')');
        if (d.plan.indexOf('fail') >= 0) b.push(d.plan.length > 1 && d.plan[d.plan.length - 1] === 'ok' ? 'the first attempt fails' + (d.failText ? ' (' + d.failText + ')' : '') : 'fails every time' + (d.failText ? ': ' + d.failText : ''));
        if (d.slow.length) b.push('the first attempt takes ' + Q.sec(d.slow[0]));
        if (d.extraCopy) b.push('SQS returns a copy once more after it is deleted');
        if (b.length) items.push(d.label + ': ' + b.join('; ') + '.');
      });
      items.forEach(function (t) { setupEl.appendChild(h('li', null, t)); });
      clear(issuesEl);
      issuesEl.hidden = !res.issues.length;
      res.issues.forEach(function (x) { issuesEl.appendChild(h('li', { class: x.level === 'error' ? 'is-error' : 'is-warn' }, badge(x.level === 'error' ? 'Error' : 'Check', x.level === 'error' ? 'badge-bad' : 'badge-warn'), ' ', x.text)); });
    }
    function fillPrediction(keepRef) {
      var prev = keepRef ? msgSel.value : null;
      clear(msgSel);
      res.cfg.messages.forEach(function (d) { msgSel.appendChild(h('option', { value: d.ref }, d.label + (d.ref === pre.predict.ref ? ' (suggested)' : ''))); });
      msgSel.value = prev && res.cfg.messages.some(function (d) { return d.ref === prev; }) ? prev : pre.predict.ref;
      var fx = pre.predict.ask === 'effects';
      countLab.textContent = fx ? 'How many times will the side effect happen?' : 'How many times will a consumer process it?';
      countHint.textContent = fx ? 'Count every copy. The side effect: ' + res.cfg.effect.text.replace('{label}', 'the order') + '.'
        : 'Count every run of the consumer\'s code on it, failed runs included.';
    }
    function prediction() {
      var w = whereRadios.filter(function (r) { return r.checked; })[0];
      var n = countIn.value.trim() === '' ? null : Number(countIn.value);
      return { ref: msgSel.value, count: n !== null && isFinite(n) && n >= 0 && n <= 99 && Math.round(n) === n ? n : null, where: w ? w.value : null, ask: pre.predict.ask, raw: countIn.value };
    }

    // ---------------------------------------------------------------- simulation and layout
    function simulate() {
      res = Q.simulate(cfg);
      st.layout = null;
      renderSetup();
    }
    function family() { return getComputedStyle(root).fontFamily || 'sans-serif'; }
    function laneDefs(c) {
      var Qc = c.queue;
      // [long title, short title for narrow drawings]
      return [
        { key: 'producer', titles: [cap(c.producer) + ': sends still to come', 'Still to send'], kind: 'chips', maxRows: 1 },
        { key: 'visible', titles: [Qc.name + ': visible, waiting', 'Visible: ' + Qc.name, 'Visible in the queue'], kind: 'chips' },
        { key: 'inflight', titles: ['In flight: received, hidden until the timeout ends', 'In flight (hidden)'], kind: 'chips' },
        { key: 'consumers', titles: c.consumer.kind === 'lambda' ? ['Consumer: Lambda event source mapping', 'Consumer (Lambda)'] : ['Consumers'], kind: 'boxes' },
        { key: 'dlq', titles: Qc.maxReceiveCount ? [Qc.dlq + ' (dead-letter queue)', 'DLQ: ' + Qc.dlq, 'Dead-letter queue'] : ['No dead-letter queue (no redrive policy)', 'No DLQ (no redrive policy)'], kind: 'chips' },
        { key: 'deleted', titles: ['Deleted (done)'], kind: 'chips' },
        { key: 'store', titles: c.idempotency ? ['Idempotency store (' + c.store + ')', 'Idempotency store'] : ['Idempotency store: off'], kind: 'text' },
        { key: 'effects', titles: ['Side effects'], kind: 'text' }
      ];
    }
    function laneItems(key, snap) {
      if (key === 'producer') return snap.pending.map(function (p) { return { key: p.key, ref: p.ref, chip: p.chip, line2: (p.again ? 'again ' : 'at ') + Q.clock(p.at), kind: 'pending' }; })
        .concat(snap.dropped.map(function (p) { return { key: p.key, ref: p.ref, chip: p.chip, line2: 'dropped', kind: 'dropped' }; }));
      var list = snap[key] || [];
      var busy = {};
      if (key === 'visible' && res.cfg.queue.type === 'fifo') snap.inflight.forEach(function (m) { busy[m.group] = true; });
      return list.map(function (m) {
        var l2 = key === 'inflight' ? 'until ' + Q.clock(m.until) : key === 'visible' ? (busy[m.group] ? 'group busy' : m.back ? 'at the back' : m.id) : m.id;
        return { key: m.id, ref: m.ref, chip: m.chip, line2: l2, recv: m.recv, from: m.from, id: m.id, kind: key, waits: !!busy[m.group] && key === 'visible' };
      });
    }
    function storeLines(snap) {
      if (!res.cfg.idempotency) return ['Off: nothing stops a repeated side effect.'];
      if (!snap.store.length) return ['Empty: no key written yet.'];
      return snap.store.map(function (x) { return x.key + ', written at ' + Q.clock(x.at) + ' by ' + x.by; });
    }
    function effectLines(snap) {
      var c = res.cfg, parts = [], dupes = 0, total = 0, expected = 0;
      var done = c.messages.filter(function (d) { return snap.effects[d.ref]; });
      if (!done.length) return ['None yet.'];
      var byN = {};
      done.forEach(function (d) { var n = snap.effects[d.ref]; dupes += n - 1; total += n; expected += 1; (byN[n] = byN[n] || []).push(d.chip); });
      Object.keys(byN).sort(function (a, b) { return a - b; }).forEach(function (n) { var l = byN[n]; parts.push(rangeLabels(l) + ' ' + (Number(n) === 1 ? 'once' : n === '2' ? 'twice' : n + ' times') + (l.length > 1 ? ' each' : '')); });
      var line = parts.join('; ') + '.';
      if (dupes) line += ' ' + plural(dupes, 'duplicate') + '.';
      if (c.effect.amount && c.effect.unit && done.length === 1 && dupes) line += ' ' + num(total * c.effect.amount) + ' ' + c.effect.unit + ' instead of ' + num(expected * c.effect.amount) + '.';
      return [line];
    }
    function computeLayout(W) {
      var c = res.cfg, fam = family();
      var many = c.messages.length >= 7;
      var labelW = 0;
      c.messages.forEach(function (d) { labelW = Math.max(labelW, textW(d.chip, 12.5, 700, fam)); });
      var l2W = Math.max(textW('msg-00', 12, 400, fam), textW('until 00:00', 12, 400, fam), textW('at the back', 12, 400, fam), textW('group busy', 12, 400, fam));
      var chipW = many ? MINI_W : Math.ceil(Math.max(labelW + 30, l2W + 16));
      var chipH = many ? MINI_H : CHIP_H;
      var inner = W - 2 * PAD;
      var perRow = Math.max(1, Math.floor((inner + GAP) / (chipW + GAP)));
      var lanes = laneDefs(c);
      var y = 0;
      var nCons = c.consumer.count;
      var boxW = Math.min(300, Math.floor((inner - (nCons - 1) * GAP) / nCons));
      var perRowC = nCons;
      if (boxW < 190) { perRowC = Math.max(1, Math.floor((inner + GAP) / (190 + GAP))); boxW = Math.min(300, Math.floor((inner - (perRowC - 1) * GAP) / perRowC)); }
      lanes.forEach(function (ln) {
        ln.y = y;
        ln.title = ln.titles.filter(function (t) { return textW(t, 12.5, 700, fam) <= inner - 4; })[0] || ln.titles[ln.titles.length - 1];
        if (ln.kind === 'chips') {
          var mx = 0;
          res.moments.forEach(function (m) { mx = Math.max(mx, laneItems(ln.key, m.snap).length); });
          ln.max = mx;
          ln.rows = Math.max(1, Math.min(ln.maxRows || 99, Math.ceil(mx / perRow)));
          ln.h = TITLE_H + (mx ? ln.rows * (chipH + GAP) : 22) + LANE_PAD;
        } else if (ln.kind === 'boxes') {
          ln.rows = Math.ceil(nCons / perRowC);
          ln.h = TITLE_H + ln.rows * (BOX_H + GAP) + LANE_PAD;
        } else {
          var lines = 1;
          res.moments.forEach(function (m) {
            var ls = (ln.key === 'store' ? storeLines(m.snap) : effectLines(m.snap));
            var n = 0;
            ls.forEach(function (t) { n += wrap(t, inner - 8, 12.5, fam).length; });
            lines = Math.max(lines, n);
          });
          ln.lines = lines;
          ln.h = TITLE_H + lines * LINE_H + LANE_PAD + 2;
        }
        y += ln.h;
      });
      return { W: W, H: y, lanes: lanes, chipW: chipW, chipH: chipH, perRow: perRow, many: many, boxW: boxW, perRowC: perRowC, fam: fam };
    }
    function slot(L, ln, i) {
      var r = Math.floor(i / L.perRow), c = i % L.perRow;
      return { x: PAD + c * (L.chipW + GAP), y: ln.y + TITLE_H + r * (L.chipH + GAP) };
    }

    // ---------------------------------------------------------------- drawing
    function draw(animate) {
      var W = Math.floor(laneBox.clientWidth || 0) || st.lastW || 640;
      W = Math.max(260, W);
      if (!st.layout || st.layout.W !== W) st.layout = computeLayout(W);
      st.lastW = W;
      var L = st.layout, m = res.moments[st.idx], snap = m.snap;
      var focusRef = (st.pred && st.pred.ref) || msgSel.value || pre.predict.ref;
      var tid = uid('t'), did = uid('d');
      var svg = s('svg', { class: 'wqs-svg', viewBox: '0 0 ' + L.W + ' ' + L.H, width: L.W, height: L.H, role: 'img', 'aria-labelledby': tid + ' ' + did, focusable: 'false' });
      svg.appendChild(s('title', { id: tid }, 'Lane view of ' + res.cfg.queue.name + (st.phase === 'setup' ? ' before the run' : ' at ' + Q.clock(m.t))));
      svg.appendChild(s('desc', { id: did }, describe(snap)));
      var chips = [];
      L.lanes.forEach(function (ln, li) {
        svg.appendChild(s('rect', { x: 0, y: ln.y + 2, width: L.W, height: ln.h - 4, rx: 10, class: 'wqs-lanebg' + (li % 2 ? ' is-alt' : '') }));
        svg.appendChild(s('text', { x: PAD, y: ln.y + 18, class: 'wqs-lanetitle' }, fit(ln.title, L.W - 2 * PAD - 4, 12.5, 700)));
        if (ln.kind === 'chips') {
          var items = laneItems(ln.key, snap);
          var cap2 = ln.maxRows ? ln.maxRows * L.perRow : Infinity;
          var shown = items.length > cap2 ? items.slice(0, cap2 - 1) : items;
          if (!items.length) svg.appendChild(s('text', { x: PAD, y: ln.y + TITLE_H + 14, class: 'wqs-empty' }, ln.key === 'producer' ? 'Nothing left to send.' : 'Empty.'));
          shown.forEach(function (it, i) { chips.push({ it: it, pos: slot(L, ln, i), lane: ln.key }); });
          if (items.length > shown.length) chips.push({ it: { key: 'more:' + ln.key, chip: '+' + (items.length - shown.length) + ' more', line2: '', kind: 'more' }, pos: slot(L, ln, shown.length), lane: ln.key });
        } else if (ln.kind === 'boxes') {
          snap.consumers.forEach(function (cn, i) {
            var r = Math.floor(i / L.perRowC), col = i % L.perRowC;
            var x = PAD + col * (L.boxW + GAP), y = ln.y + TITLE_H + r * (BOX_H + GAP);
            var stale = cn.ids.some(function (x2) { return x2.stale; });
            var g = s('g', { class: 'wqs-box' + (cn.busy ? ' is-busy' : '') + (stale ? ' is-stale' : '') });
            g.appendChild(s('rect', { x: x, y: y, width: L.boxW, height: BOX_H, rx: 9 }));
            var l2, l3;
            if (!cn.busy) { l2 = 'Idle, long polling'; l3 = ''; }
            else if (cn.ids.length > 1) { l2 = 'Batch of ' + cn.ids.length + ': ' + rangeLabels(cn.ids.map(function (x2) { return x2.id; })); l3 = 'Busy until ' + Q.clock(cn.until); }
            else { l2 = cn.ids[0].id + ' (' + cn.ids[0].chip + '), handle ' + cn.ids[0].handle; l3 = (stale ? 'Old receive, busy until ' : 'Busy until ') + Q.clock(cn.until); }
            g.appendChild(s('text', { x: x + 10, y: y + 18, class: 'wqs-boxname' }, fit(cn.name, L.boxW - 20, 12.5, 700)));
            g.appendChild(s('text', { x: x + 10, y: y + 36, class: 'wqs-boxtext' }, fit(l2, L.boxW - 20, 12, 400)));
            if (l3) g.appendChild(s('text', { x: x + 10, y: y + 53, class: 'wqs-boxtext' + (stale ? ' is-warn' : '') }, fit(l3, L.boxW - 20, 12, stale ? 650 : 400)));
            svg.appendChild(g);
          });
        } else {
          var lines = [];
          (ln.key === 'store' ? storeLines(snap) : effectLines(snap)).forEach(function (t) { lines = lines.concat(wrap(t, L.W - 2 * PAD - 8, 12.5, L.fam)); });
          lines.forEach(function (t, i) { svg.appendChild(s('text', { x: PAD, y: ln.y + TITLE_H + 13 + i * LINE_H, class: 'wqs-lanetext' + (ln.key === 'effects' && /duplicate/.test(t) ? ' is-dup' : '') }, t)); });
        }
      });
      var layer = s('g', { class: 'wqs-chips' });
      svg.appendChild(layer);
      var newPos = {}, anims = [];
      chips.forEach(function (c) {
        var it = c.it;
        var focus = it.ref === focusRef;
        var g = s('g', { class: 'wqs-chip is-' + it.kind + (focus ? ' is-focus' : ''), transform: 'translate(' + c.pos.x + ',' + c.pos.y + ')' });
        // the message the learner predicts about gets a second, outer ring (a shape cue, not only a colour)
        if (focus) g.appendChild(s('rect', { x: -3, y: -3, width: L.chipW + 6, height: L.chipH + 6, rx: 9, class: 'wqs-ring' }));
        g.appendChild(s('rect', { width: L.chipW, height: L.chipH, rx: 7, class: 'wqs-chipbox' }));
        var label = L.many && it.kind !== 'more' ? short(it.chip) : it.chip;
        if (L.many) g.appendChild(s('text', { x: L.chipW / 2 - (it.recv ? 5 : 0), y: L.chipH / 2 + 4.5, 'text-anchor': 'middle', class: 'wqs-ct' + (it.kind === 'more' ? ' is-more' : '') }, label));
        else {
          g.appendChild(s('text', { x: 8, y: 16, class: 'wqs-ct' }, label));
          if (it.line2) g.appendChild(s('text', { x: 8, y: 32, class: 'wqs-cs' }, it.line2));
        }
        if (it.recv) {
          g.appendChild(s('circle', { cx: L.chipW - 9, cy: L.many ? L.chipH / 2 : 12, r: 8, class: 'wqs-rc' }));
          g.appendChild(s('text', { x: L.chipW - 9, y: (L.many ? L.chipH / 2 : 12) + 4, 'text-anchor': 'middle', class: 'wqs-rct' }, String(it.recv > 99 ? '99' : it.recv)));
        }
        g.appendChild(s('title', null, chipTitle(it) + (focus ? ' (the message you predict about)' : '')));
        layer.appendChild(g);
        newPos[it.key] = c.pos;
        if (animate) {
          var from = st.pos[it.key] || (it.from && st.pos[it.from]) || null;
          if (from && (from.x !== c.pos.x || from.y !== c.pos.y)) anims.push({ g: g, from: from, to: c.pos });
          else if (!from && st.pos.__drawn) anims.push({ g: g, fade: true });
        }
      });
      clear(laneBox);
      laneBox.appendChild(svg);
      st.pos = newPos;
      st.pos.__drawn = true;
      if (anims.length && !Widgets.reducedMotion()) animateChips(anims);
    }
    function fit(text, maxW, px, weight) {
      var fam = st.layout ? st.layout.fam : family();
      if (textW(text, px, weight, fam) <= maxW) return text;
      var t = text;
      while (t.length > 3 && textW(t + '…', px, weight, fam) > maxW) t = t.slice(0, -1);
      return t + '…';
    }
    function chipTitle(it) {
      if (it.kind === 'pending') return it.chip + ': the producer sends it ' + it.line2;
      if (it.kind === 'dropped') return it.chip + ': a duplicate send that SQS dropped';
      if (it.kind === 'more') return it.chip;
      return it.chip + ' (' + it.id + '), receive count ' + it.recv + (it.kind === 'inflight' ? ', hidden ' + it.line2 : '') + (it.waits ? ', waiting behind the message of its group that is in flight' : '');
    }
    function animateChips(list) {
      cancelAnimationFrame(st.raf);
      var t0 = null, dur = Math.max(160, Math.min(520, interval() * 0.45));
      list.forEach(function (a) { if (a.fade) a.g.style.opacity = '0'; else a.g.setAttribute('transform', 'translate(' + a.from.x + ',' + a.from.y + ')'); });
      function frame(ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        list.forEach(function (a) {
          if (a.fade) a.g.style.opacity = String(e);
          else a.g.setAttribute('transform', 'translate(' + (a.from.x + (a.to.x - a.from.x) * e).toFixed(1) + ',' + (a.from.y + (a.to.y - a.from.y) * e).toFixed(1) + ')');
        });
        if (k < 1) st.raf = requestAnimationFrame(frame);
      }
      st.raf = requestAnimationFrame(frame);
    }
    function describe(snap) {
      var c = res.cfg, parts = [];
      function ids(list) { return list.length ? list.map(function (m) { return m.id + ' (' + m.chip + ', receive count ' + m.recv + ')'; }).join(', ') : 'none'; }
      parts.push(st.phase === 'setup' ? 'Before the run.' : 'At ' + Q.clock(snap.t) + '.');
      parts.push('Still to send: ' + (snap.pending.length ? snap.pending.map(function (p) { return p.chip + ' at ' + Q.clock(p.at); }).join(', ') : 'nothing') + (snap.dropped.length ? '; dropped as duplicates: ' + snap.dropped.map(function (p) { return p.chip; }).join(', ') : '') + '.');
      parts.push('Visible in ' + c.queue.name + ': ' + ids(snap.visible) + '.');
      parts.push('In flight: ' + (snap.inflight.length ? snap.inflight.map(function (m) { return m.id + ' (' + m.chip + ', receive count ' + m.recv + ', hidden until ' + Q.clock(m.until) + ')'; }).join(', ') : 'none') + '.');
      parts.push(snap.consumers.map(function (cn) { return cn.name + ': ' + (cn.busy ? 'working on ' + cn.ids.map(function (x) { return x.id; }).join(', ') + ' until ' + Q.clock(cn.until) + (cn.ids.some(function (x) { return x.stale; }) ? ', from an old receive' : '') : 'idle') + '.'; }).join(' '));
      parts.push((c.queue.maxReceiveCount ? 'In ' + c.queue.dlq + ': ' + ids(snap.dlq) : 'No dead-letter queue') + '. Deleted: ' + (snap.deleted.length ? snap.deleted.map(function (m) { return m.id; }).join(', ') : 'none') + '.');
      parts.push('Idempotency store: ' + storeLines(snap).join(' ') + ' Side effects: ' + effectLines(snap).join(' '));
      return parts.join(' ');
    }
    function renderLegend() {
      clear(legendEl);
      function item(cls, text) { return h('span', { class: 'wqs-lg' }, h('span', { class: 'wqs-sw ' + cls, 'aria-hidden': 'true' }), text); }
      add(legendEl, [item('wqs-sw-chip', 'A message (its message ID or timeout below the label)'), item('wqs-sw-inflight', 'Dashed: in flight, hidden'), item('wqs-sw-rc', 'Number in the circle: ApproximateReceiveCount'),
        item('wqs-sw-focus', 'Outer ring: the message you predict about'), res.cfg.messages.length >= 7 ? item('wqs-sw-none', 'Labels show the last three digits of the order ID') : null]);
    }

    // ---------------------------------------------------------------- the step in words, counters, log
    function renderNow() {
      var m = res.moments[st.idx];
      var n = res.moments.length - 1;
      if (st.phase === 'setup') {
        nowHead.textContent = 'Before the run';
        nowLive.textContent = '';
      } else if (st.idx === 0) {
        nowHead.textContent = 'Step 0 of ' + n + ' · before the first send';
        nowLive.textContent = 'Back to the start. Press Play, or Step to go one moment at a time.';
      } else {
        nowHead.textContent = 'Step ' + st.idx + ' of ' + n + ' · at ' + Q.clock(m.t) + ' · ' + m.title;
        nowLive.textContent = 'At ' + Q.clock(m.t) + ': ' + m.text + (st.idx === n ? ' End of the run; Step starts it again.' : '');
      }
    }
    function stat(label, value, sub, cls) {
      return h('div', { class: 'wqs-stat' + (cls ? ' ' + cls : '') }, h('span', { class: 'wqs-stat-label' }, label), h('span', { class: 'wqs-stat-value' }, value), sub ? h('span', { class: 'wqs-stat-sub' }, sub) : null);
    }
    function renderStats() {
      clear(statsEl);
      var snap = res.moments[st.idx].snap, k = snap.counters;
      add(statsEl, [
        stat('Sent', num(k.sent), (k.dropped ? num(k.dropped) + ' dropped as duplicates' : num(k.stored) + ' stored') + (k.redriven ? ', ' + num(k.redriven) + ' redriven' : '')),
        stat('Received', num(k.received), 'receives so far'),
        stat('Processed', num(k.processed), k.failed ? num(k.failed) + ' failed' : 'no failures'),
        stat('Duplicates', num(k.duplicates), k.skipped ? num(k.skipped) + ' skipped by the store' : 'repeated side effects', k.duplicates ? 'is-bad' : ''),
        stat('In DLQ', num(snap.dlq.length), res.cfg.queue.maxReceiveCount ? 'now' : 'no DLQ', snap.dlq.length ? 'is-warn' : '')
      ]);
    }
    function renderLog() {
      clear(logEl);
      var shown = st.phase === 'setup' ? 0 : st.idx;
      logEmpty.hidden = shown > 0;
      for (var i = 1; i <= shown; i += 1) {
        (function (i) {
          var m = res.moments[i];
          var b = h('button', { type: 'button', class: 'wqs-evbtn' }, h('span', { class: 'wqs-evtime' }, Q.clock(m.t)), h('span', { class: 'wqs-evbody' }, h('strong', null, m.title + '. '), m.text));
          b.addEventListener('click', function () { pause(); go(i, false); });
          var li = h('li', i === st.idx ? { 'aria-current': 'step' } : null, b);
          logEl.appendChild(li);
        })(i);
      }
    }

    // ---------------------------------------------------------------- result and runs
    function settingsDiff() {
      var base = Q.preset(presetId).cfg, c = cfg, d = [];
      if (c.queue.type !== base.queue.type) d.push(c.queue.type === 'fifo' ? 'FIFO queue' : 'standard queue');
      if (Number(c.queue.visibility) !== base.queue.visibility) d.push('visibility ' + num(c.queue.visibility, 1) + ' s');
      if ((c.queue.maxReceiveCount || 0) !== (base.queue.maxReceiveCount || 0)) d.push(c.queue.maxReceiveCount ? 'maxReceiveCount ' + c.queue.maxReceiveCount : 'no DLQ');
      if (c.consumer.count !== base.consumer.count) d.push(c.consumer.count + (c.consumer.kind === 'lambda' ? ' batches' : ' workers'));
      if (Number(c.consumer.processing) !== base.consumer.processing) d.push(num(c.consumer.processing, 1) + ' s per message');
      if (!!c.consumer.heartbeat !== !!base.consumer.heartbeat) d.push(c.consumer.heartbeat ? 'heartbeat on' : 'heartbeat off');
      if (c.consumer.kind === 'lambda') {
        if (!!c.consumer.partial !== !!base.consumer.partial) d.push(c.consumer.partial ? 'partial batch responses on' : 'partial batch responses off');
        if (c.consumer.partial && c.consumer.catchErrors === false) d.push('exceptions escape');
        if (c.consumer.batchSize !== base.consumer.batchSize) d.push('batch size ' + c.consumer.batchSize);
        if (Number(c.consumer.functionTimeout) !== base.consumer.functionTimeout) d.push('function timeout ' + num(c.consumer.functionTimeout, 1) + ' s');
      }
      if (!!c.idempotency !== !!base.idempotency) d.push(c.idempotency ? 'idempotency store on' : 'idempotency store off');
      if (c.redrive) d.push('fix and redrive');
      var lever = pre.lever === 'partial' ? (c.consumer.partial ? 'with partial batch responses' : 'without partial batch responses') : pre.lever === 'idempotency' ? (c.idempotency ? 'with the idempotency store' : 'without the idempotency store') : '';
      return { text: d.length ? d.join(', ') : 'as the scenario', lever: lever };
    }
    function finishRun() {
      if (st.scored) {
        // a redrive added after the run: show what happened after the fix as well
        if (st.last) renderResult(st.last.sc, st.last.o);
        renderTable();
        return;
      }
      st.scored = true;
      var p = st.pred || prediction();
      var sc = Q.scorePrediction(res, { ref: p.ref, count: st.pred ? st.pred.count : null, where: st.pred ? st.pred.where : null, ask: pre.predict.ask });
      var o = Q.outcome(res, p.ref);
      var diff = settingsDiff();
      st.last = { sc: sc, o: o };
      st.runs.push({ n: st.runs.length + 1, diff: diff, pred: st.pred, sc: sc, o: o, label: o.label, dupes: res.phase1.counters.duplicates, dlq: res.phase1.inDlq, ask: pre.predict.ask });
      if (st.runs.length > 8) st.runs.shift();
      renderResult(sc, o);
      renderRuns();
      renderTable();
      onEvent({ type: 'complete', preset: presetId, correct: st.pred ? sc.correct : null, where: o.where, processed: o.processed, effects: o.effects });
    }
    function outcomeText(o) {
      return o.label + ' was processed ' + Q.times(o.processed) + ' (received ' + Q.times(o.receives) + '), and it ' + Q.END_TEXT[o.where] + '.' +
        (o.effects !== o.processed ? (o.effects ? ' Its side effect happened ' + Q.times(o.effects) + '.' : ' Its side effect never happened.') : '');
    }
    function renderResult(sc, o) {
      clear(resultEl);
      resultEl.hidden = false;
      var cat = Q.category(o);
      var kind = cat === 'once' ? 'badge-ok' : cat === 'more' ? 'badge-warn' : 'badge-bad';
      add(resultEl, [h('h3', { class: 'wqs-h' }, 'Result'),
        h('p', { class: 'wqs-sum' }, badge(Q.CATEGORY_TEXT[cat], kind), ' ', outcomeText(o)),
        h('p', { class: 'small' }, h('strong', null, 'How: '), cap(sc.story))]);
      if (st.pred) resultEl.appendChild(h('p', { class: 'wqs-pred' }, badge(sc.correct ? 'Prediction right' : 'Prediction', sc.correct ? 'badge-ok' : 'badge-warn'), ' ', sc.text));
      else resultEl.appendChild(h('p', { class: 'small muted' }, 'You ran this one without a prediction. Switch on Predict first to test yourself.'));
      if (res.redriven) {
        var f = Q.outcome(res, o.ref, 'final');
        resultEl.appendChild(h('p', { class: 'small' }, h('strong', null, 'After the fix and the redrive: '), outcomeText(f)));
      }
      var k = res.phase1.counters;
      resultEl.appendChild(h('p', { class: 'small muted' }, 'The whole run: ' + plural(k.sent, 'send') + ', ' + plural(k.received, 'receive') + ', ' + plural(k.processed, 'processing attempt') + ', ' + plural(k.duplicates, 'duplicate side effect') +
        (k.skipped ? ', ' + num(k.skipped) + ' skipped by the idempotency store' : '') + ', ' + plural(res.phase1.inDlq, 'message') + ' in the DLQ' + (res.redriven ? ' before the redrive' : '') + '.'));
      var row = h('div', { class: 'row' });
      var again = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'predict-again' }, 'Predict and run again');
      again.addEventListener('click', function () { stale(); note('Ready for a new prediction.'); countIn.focus(); });
      row.appendChild(again);
      if (res.phase1.inDlq && !cfg.redrive && res.cfg.queue.maxReceiveCount) {
        var rd = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'redrive-now' }, 'Fix the consumer, then redrive the DLQ');
        rd.addEventListener('click', function () {
          // the run so far does not change: the fix and the redrive are added after its last event
          if (rd.parentNode) rd.parentNode.removeChild(rd);
          again.focus();
          cfg.redrive = true;
          syncForm();
          simulate();
          formStatus.textContent = 'Fix and redrive on: the run continues after the fix. Your prediction stays scored on the run before it.';
          go(res.phase1Index, false);
          st.playing = true;
          ctl.setPlaying(true);
          clearTimeout(st.timer);
          st.timer = setTimeout(tick, interval());
        });
        row.appendChild(rd);
      }
      resultEl.appendChild(row);
    }
    function renderRuns() {
      clear(runsEl);
      if (!st.runs.length) { runsEl.hidden = true; return; }
      runsEl.hidden = false;
      var tb = h('tbody');
      st.runs.forEach(function (r) {
        var o = r.o;
        var predTxt = r.pred ? (r.ask === 'effects' ? 'side effect ' : 'processed ') + Q.times(r.pred.count) + ', ' + Q.SAID_TEXT[r.pred.where] : 'no prediction';
        tb.appendChild(h('tr', null, h('th', { scope: 'row', class: 'num' }, String(r.n)), h('td', null, r.diff.lever ? cap(r.diff.lever) + (r.diff.text !== 'as the scenario' ? '; ' + r.diff.text : '') : cap(r.diff.text)),
          h('td', null, predTxt, r.pred ? h('span', { class: 'wqs-mark' }, ' ', badge(r.sc.correct ? 'right' : 'not quite', r.sc.correct ? 'badge-ok' : 'badge-warn')) : null),
          h('td', null, o.label + ': processed ' + Q.times(o.processed) + ', ' + (o.effects ? 'side effect ' + Q.times(o.effects) : 'no side effect') + ', ' + Q.SAID_TEXT[o.where]),
          h('td', { class: 'num' }, num(r.dupes)), h('td', { class: 'num' }, num(r.dlq))));
      });
      add(runsEl, [h('h3', { class: 'wqs-h' }, 'Your runs'), h('p', { class: 'small muted' }, 'Change one setting at a time and run again to compare.'),
        h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Your runs of ' + pre.title },
          h('table', { class: 'tbl wqs-tbl' }, h('caption', { class: 'visually-hidden' }, 'Each run of this scenario with its settings, your prediction and the result'),
            h('thead', null, h('tr', null, h('th', { scope: 'col', class: 'num' }, 'Run'), h('th', { scope: 'col' }, 'Settings'), h('th', { scope: 'col' }, 'Your prediction'), h('th', { scope: 'col' }, 'Result'), h('th', { scope: 'col', class: 'num' }, 'Duplicates'), h('th', { scope: 'col', class: 'num' }, 'In DLQ'))), tb))]);
    }
    function renderTable() {
      clear(tableBody);
      tableDet.hidden = false;
      var tb = h('tbody');
      var src = res.final;
      res.cfg.messages.forEach(function (d) {
        var o = src.refs[d.ref];
        var states = o.states.map(function (x) { return x.id + ' ' + (x.state === 'moved' ? 'redriven' : x.state === 'inflight' ? 'in flight' : x.state === 'dlq' ? 'in the DLQ' : x.state); }).join(', ');
        tb.appendChild(h('tr', null, h('th', { scope: 'row' }, d.label), h('td', { class: 'num' }, num(o.sends) + (o.dropped ? ' (' + o.dropped + ' dropped)' : '')), h('td', { class: 'num' }, num(o.receives)), h('td', { class: 'num' }, num(o.processed) + (o.failed ? ' (' + o.failed + ' failed)' : '')),
          h('td', { class: 'num' }, num(o.effects)), h('td', null, states || 'never stored')));
      });
      tableBody.appendChild(h('div', { class: 'table-wrap wqs-tw', tabindex: '0', role: 'region', 'aria-label': 'Every message in numbers: ' + pre.title },
        h('table', { class: 'tbl wqs-tbl' }, h('caption', null, 'Each message at the end of the run' + (res.redriven ? ', after the redrive' : '')),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Message'), h('th', { scope: 'col', class: 'num' }, 'Sends'), h('th', { scope: 'col', class: 'num' }, 'Receives'), h('th', { scope: 'col', class: 'num' }, 'Processed'), h('th', { scope: 'col', class: 'num' }, 'Side effects'), h('th', { scope: 'col' }, 'SQS messages and where they are'))), tb)));
    }

    // ---------------------------------------------------------------- playback
    function interval() { return STEP_MS / (st.speed || 1); }
    function render(animate) {
      draw(animate);
      renderNow();
      renderStats();
      renderLog();
    }
    function go(i, animate) {
      st.idx = Math.max(0, Math.min(res.moments.length - 1, i));
      render(animate);
      if (st.idx === res.moments.length - 1) finishRun();
    }
    // Starts a run: checks and freezes the prediction. Returns false when the learner must predict first.
    function begin() {
      if (st.phase !== 'setup') return true;
      var p = prediction();
      predWarn.textContent = '';
      if (st.predictOn && (p.count === null || !p.where)) {
        predWarn.textContent = p.count === null ? (p.raw ? 'Enter a whole number from 0 to 99, or switch off Predict first.' : 'Predict first: enter a number, choose where it ends up, then run.') : 'Predict first: choose where the message ends up, or switch off Predict first.';
        (p.count === null ? countIn : whereRadios[0]).focus();
        ctl.setPlaying(false);
        return false;
      }
      st.pred = st.predictOn ? { ref: p.ref, count: p.count, where: p.where } : null;
      st.phase = 'run';
      st.scored = false;
      st.last = null;
      st.idx = 0;
      runBtn.textContent = 'Run again';
      if (st.pred) {
        var d = res.cfg.messages.filter(function (x) { return x.ref === p.ref; })[0];
        predWarn.textContent = 'Your prediction for this run: ' + d.label + (pre.predict.ask === 'effects' ? ', side effect ' : ', processed ') + Q.times(p.count) + ', ' + Q.SAID_TEXT[p.where] + '.';
      }
      resultEl.hidden = true;
      onEvent({ type: 'run', preset: presetId });
      return true;
    }
    function stepOnce() {
      if (!begin()) return;
      pause();
      if (st.idx >= res.moments.length - 1) { st.pos = {}; go(0, false); }
      go(st.idx + 1, true);
    }
    function tick() {
      if (!st.playing) return;
      if (st.idx >= res.moments.length - 1) { pause(); return; }
      go(st.idx + 1, true);
      if (st.idx >= res.moments.length - 1) { pause(); return; }
      st.timer = setTimeout(tick, interval());
    }
    function play() {
      if (!begin()) { ctl.setPlaying(false); return; }
      if (st.idx >= res.moments.length - 1) { st.pos = {}; go(0, false); }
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
      if (st.phase === 'setup') { render(false); return; }
      st.pos = {};
      go(0, false);
    }
    function stale() {
      pause();
      cancelAnimationFrame(st.raf);
      simulate();
      st.phase = 'setup';
      st.idx = 0;
      st.pred = null;
      st.scored = false;
      st.last = null;
      st.pos = {};
      runBtn.textContent = 'Run the simulation';
      predWarn.textContent = '';
      resultEl.hidden = true;
      clear(resultEl);
      fillPrediction(true);
      renderLegend();
      render(false);
    }
    runBtn.addEventListener('click', function () {
      if (st.phase !== 'setup') { stale(); }
      if (!begin()) return;
      if (Widgets.reducedMotion()) { pause(); go(1, false); note('Reduced motion: press Step (or the Right arrow) to move on, or Play.'); }
      else play();
    });
    predSwitch.addEventListener('click', function () {
      st.predictOn = !st.predictOn;
      predSwitch.setAttribute('aria-checked', st.predictOn ? 'true' : 'false');
      predBody.hidden = !st.predictOn;
      predWarn.textContent = '';
    });
    msgSel.addEventListener('change', function () { if (st.phase === 'setup') draw(false); });

    // ---------------------------------------------------------------- scenarios
    function load(id) {
      presetId = id;
      pre = Q.preset(id);
      cfg = pre.cfg;
      st.runs = [];
      titleEl.textContent = pre.title;
      introEl.textContent = pre.intro;
      root.setAttribute('aria-label', 'Queue and retry simulator: ' + pre.title);
      countIn.value = '';
      whereRadios.forEach(function (r) { r.checked = false; });
      renderRuns();
      tableDet.hidden = true;
      syncForm();
      stale();
      fillPrediction(false);
      formStatus.textContent = '';
    }
    presetSel.addEventListener('change', function () { load(presetSel.value); note('Loaded "' + pre.title + '".'); });
    resetBtn.addEventListener('click', function () { load(presetId); note('Reset to the scenario.'); });

    // ---------------------------------------------------------------- start
    load(presetId);
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(function () {
        var w = Math.floor(laneBox.clientWidth || 0);
        if (!w || Math.abs(w - st.lastW) <= 8) return;
        clearTimeout(st.roTimer);
        st.roTimer = setTimeout(function () { st.layout = null; st.pos = {}; draw(false); }, 120);
      });
      ro.observe(laneBox);
    }
    return {
      destroy: function () {
        pause();
        cancelAnimationFrame(st.raf);
        clearTimeout(st.roTimer);
        if (ro) ro.disconnect();
        ctl.destroy();
      }
    };
  }

  Widgets.define('queue-sim', { title: 'Queue and retry simulator', mount: mount });
})();
