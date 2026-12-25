/* UI for the 'dr-planner' widget (A8 item 8): pick a strategy, the data stores (with sizes), the compute tier, the
   entry point, how failover starts and the targets; see estimated RPO and RTO ranges with the reasoning, the monthly
   standby cost range, the four strategies side by side, the failover timeline (played step by step with
   Widgets.controls, explained in an aria-live region; nothing moves under reduced motion), the standby cost lines with
   their prices and a failback checklist. Simulated estimates; the M13 drill measures the real numbers.
   Prices come from COURSE.facts.prices at run time (opts.prices and opts.facts override them, for the harness).
   Logic: src/widgets/dr-plan.js (global DrPlan). Styles: src/styles/67-w-dr-planner.css (all under .w-dr-planner). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof DrPlan === 'undefined') return;
  var D = DrPlan;
  var PHASE = { detect: 'Detect', decide: 'Decide', promote: 'Promote data', scale: 'Scale compute', switch: 'Switch traffic', verify: 'Verify' };
  var VERDICT = { meets: 'badge-ok', 'may miss': 'badge-warn', misses: 'badge-bad' };

  var seq = 0;
  function uid(p) { seq += 1; return 'wdr-' + p + '-' + seq; }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, String(v));
      });
    }
    for (var i = 2; i < arguments.length; i += 1) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function usd(v) { return typeof Tokens !== 'undefined' && Tokens.formatUsd ? Tokens.formatUsd(v) : D.formatUsd(v); }
  function usdRange(a, b) { return Math.abs(a - b) < 0.005 ? usd(a) : usd(a) + ' to ' + usd(b); }
  function link(url, text) { return h('a', { href: url, target: '_blank', rel: 'noopener' }, text); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function mount(hostEl, opts) {
    opts = opts || {};
    var presetId = D.presets.indexOf(opts.preset) >= 0 ? opts.preset : 'kl-default';
    var model = D.preset(presetId);
    var facts = opts.facts || (typeof COURSE !== 'undefined' && COURSE && COURSE.facts) || {};
    var prices = opts.prices || facts.prices || {};
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};
    var name = uid('g');
    var st = { idx: -1, playing: false, speed: 1, timer: 0, plan: null, sayTimer: 0, evTimer: 0, fbDone: {} };
    var storeQ = {};
    Object.keys(D.STORES).forEach(function (id) { storeQ[id] = model.stores[id] || D.storeQ(id, {}); });
    var computeMem = {};
    Object.keys(D.COMPUTE).forEach(function (t) { computeMem[t] = t === model.compute.type ? model.compute : D.computeQ({ type: t }); });

    var root = h('div', { class: 'w-dr-planner', role: 'group', 'aria-label': 'DR strategy planner: ' + model.title });
    hostEl.appendChild(root);
    root.appendChild(h('div', { class: 'wdr-head' },
      h('div', { class: 'row' }, h('strong', { class: 'wdr-title' }, model.title), h('span', { class: 'badge badge-info' }, 'Simulation')),
      h('p', { class: 'wdr-intro small' }, model.intro),
      h('p', { class: 'wdr-label small' }, D.LABEL),
      h('p', { class: 'wdr-regions small' }, 'Primary ', h('strong', null, D.REGIONS.primary.code), ' (' + D.REGIONS.primary.name + '), recovery ', h('strong', null, D.REGIONS.recovery.code), ' (' + D.REGIONS.recovery.name + ').')));

    // ---------------------------------------------------------------- inputs
    function fieldFor(f, q, onChange) {
      var id = uid('f');
      var ctl;
      if (f.type === 'select') {
        ctl = h('select', { class: 'select', id: id });
        f.options.forEach(function (o) { var op = h('option', { value: o[0] }, o[1]); if (o[0] === q[f.key]) op.selected = true; ctl.appendChild(op); });
        ctl.addEventListener('change', function () { onChange(ctl.value); });
      } else if (f.type === 'bool') {
        ctl = h('input', { type: 'checkbox', id: id, checked: !!q[f.key] });
        ctl.addEventListener('change', function () { onChange(ctl.checked); });
        return h('div', { class: 'field wdr-bool' }, h('label', { for: id }, ctl, h('span', null, f.label)));
      } else {
        ctl = h('input', { class: 'input input-sm', id: id, type: 'number', inputmode: 'decimal', min: '0', step: String(f.step === undefined ? 'any' : f.step), value: String(q[f.key]) });
        ctl.addEventListener('input', function () {
          var v = parseFloat(ctl.value), bad = ctl.value.trim() === '' || !isFinite(v) || v < 0;
          ctl.setAttribute('aria-invalid', bad ? 'true' : 'false');
          onChange(bad ? 0 : v);
        });
      }
      return h('div', { class: 'field' }, h('label', { for: id }, f.label), ctl);
    }
    function seg(legend, options, value, onPick) {
      var fs = h('fieldset', { class: 'wdr-fs' }, h('legend', null, legend));
      var g = h('div', { class: 'seg' });
      var nm = uid('r');
      options.forEach(function (o) {
        var inp = h('input', { type: 'radio', name: nm, value: o[0], checked: o[0] === value });
        inp.addEventListener('change', function () { if (inp.checked) onPick(o[0]); });
        g.appendChild(h('label', null, inp, h('span', null, o[1])));
      });
      fs.appendChild(g);
      return fs;
    }

    var form = h('div', { class: 'wdr-form' });
    root.appendChild(form);
    // strategy
    var stratFs = h('fieldset', { class: 'wdr-fs wdr-wide' }, h('legend', null, 'Strategy'));
    var stratList = h('div', { class: 'choice-list wdr-strats' });
    D.ORDER.slice().reverse().forEach(function (s) {
      var inp = h('input', { type: 'radio', name: name + '-strategy', value: s, checked: model.strategy === s });
      inp.addEventListener('change', function () { if (inp.checked) { model.strategy = s; update(); } });
      stratList.appendChild(h('label', { class: 'choice' }, inp, h('span', null, h('span', { class: 'choice-title' }, D.STRATEGIES[s].label), h('span', { class: 'choice-sub' }, D.STRATEGIES[s].blurb))));
    });
    var typBtn = h('button', { type: 'button', class: 'btn btn-sm' }, 'Use the typical data stores for this strategy');
    typBtn.addEventListener('click', function () {
      var t = D.typicalStores(model.strategy);
      model.stores = {};
      Object.keys(t).forEach(function (id) {
        var q = clone(storeQ[id]);
        Object.keys(t[id]).forEach(function (k) { q[k] = t[id][k]; });
        storeQ[id] = D.storeQ(id, q);
        model.stores[id] = storeQ[id];
      });
      renderStores();
      update();
      say('Data stores set to ' + Object.keys(t).map(function (id) { return D.STORES[id].label; }).join(', ') + '.');
    });
    add(stratFs, [stratList, h('div', { class: 'row wdr-typ' }, typBtn)]);
    form.appendChild(stratFs);
    // data stores
    var storesFs = h('fieldset', { class: 'wdr-fs wdr-wide' }, h('legend', null, 'Data stores replicated or backed up to ' + D.REGIONS.recovery.code));
    var storesBody = h('div', { class: 'wdr-stores' });
    storesFs.appendChild(storesBody);
    form.appendChild(storesFs);
    function renderStores() {
      clear(storesBody);
      Object.keys(D.STORES).forEach(function (id) {
        var def = D.STORES[id];
        var on = !!model.stores[id];
        var cb = h('input', { type: 'checkbox', checked: on });
        var grid = h('div', { class: 'wdr-fields', hidden: !on });
        def.fields.forEach(function (f) {
          grid.appendChild(fieldFor(f, storeQ[id], function (v) { storeQ[id][f.key] = v; if (model.stores[id]) model.stores[id] = storeQ[id]; update(); }));
        });
        var box = h('div', { class: 'wdr-store' + (on ? ' is-on' : '') }, h('label', { class: 'wdr-check' }, cb, h('span', null, def.label)), grid);
        cb.addEventListener('change', function () {
          if (cb.checked) model.stores[id] = storeQ[id]; else delete model.stores[id];
          grid.hidden = !cb.checked;
          box.classList.toggle('is-on', cb.checked);
          update();
        });
        storesBody.appendChild(box);
      });
    }
    // compute, entry point, decision, targets
    var computeFs = seg('Compute tier', Object.keys(D.COMPUTE).map(function (t) { return [t, D.COMPUTE[t].label]; }), model.compute.type, function (t) {
      model.compute = computeMem[t];
      renderCompute();
      update();
    });
    var computeFields = h('div', { class: 'wdr-fields' });
    computeFs.appendChild(computeFields);
    function renderCompute() {
      clear(computeFields);
      var c = model.compute;
      D.COMPUTE[c.type].fields.forEach(function (f) { computeFields.appendChild(fieldFor(f, c, function (v) { c[f.key] = v; update(); })); });
      if (!D.COMPUTE[c.type].fields.length) computeFields.appendChild(h('p', { class: 'small muted' }, 'Lambda has no capacity to keep running: it scales with requests.'));
    }
    var entryFs = seg('Entry point', Object.keys(D.ENTRY).map(function (e) { return [e, D.ENTRY[e].label]; }), model.entry, function (e) { model.entry = e; update(); });
    var decideFs = seg('Failover starts', [['manual', 'Manual decision'], ['auto', 'Automatic']], model.decision, function (d) { model.decision = d; update(); });
    var targetsFs = h('fieldset', { class: 'wdr-fs' }, h('legend', null, 'Targets'));
    var tg = h('div', { class: 'wdr-fields' });
    tg.appendChild(fieldFor({ key: 'rpo', label: 'RPO target (minutes)', type: 'number', step: 'any' }, model.targets, function (v) { model.targets.rpo = v; update(); }));
    tg.appendChild(fieldFor({ key: 'rto', label: 'RTO target (minutes)', type: 'number', step: 'any' }, model.targets, function (v) { model.targets.rto = v; update(); }));
    targetsFs.appendChild(tg);
    add(form, [computeFs, entryFs, decideFs, targetsFs]);

    // ---------------------------------------------------------------- outputs
    var outEl = h('div', { class: 'wdr-out' });
    var cmpHead = h('h3', { class: 'wdr-h', id: uid('h') }, 'The four strategies with these choices');
    var cmpBody = h('div');
    var tlHead = h('h3', { class: 'wdr-h', id: uid('h') }, 'Failover timeline');
    var costHead = h('h3', { class: 'wdr-h', id: uid('h') }, 'Standby cost per month');
    var costBody = h('div', { class: 'wdr-costbody' });
    var fbHead = h('h3', { class: 'wdr-h', id: uid('h') }, 'Failback checklist');
    var fbBody = h('ol', { class: 'wdr-fb' });
    var srcBody = h('ul', { class: 'wdr-srcs small' });
    var live = h('p', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });

    var ctl = Widgets.controls({ label: 'Failover timeline controls', onPlay: play, onPause: pause, onStep: stepOnce, onReset: resetTl, onSpeed: function (x) { st.speed = x || 1; } });
    var barFill = h('span', { class: 'wdr-bar-fill' });
    var bar = h('div', { class: 'wdr-bar', 'aria-hidden': 'true' }, barFill);
    var nowEl = h('p', { class: 'wdr-now', 'aria-live': 'polite' });
    var stepsEl = h('ol', { class: 'wdr-steps' });

    add(root, [outEl,
      h('div', { class: 'wdr-sec' }, cmpHead, cmpBody),
      h('div', { class: 'wdr-sec wdr-tl' }, tlHead,
        h('p', { class: 'small muted' }, 'Play or step through the failover. Durations are estimates; promote and scale run at the same time.'),
        ctl.el, bar, nowEl, stepsEl),
      h('div', { class: 'wdr-sec' }, costHead, costBody),
      h('div', { class: 'wdr-sec' }, fbHead, h('p', { class: 'small muted' }, 'After the primary Region recovers, in this order. Tick the steps as you rehearse them.'), fbBody),
      h('details', { class: 'wdr-sources' }, h('summary', null, 'Sources (read on 23 December 2026)'), srcBody),
      live]);

    function verdictBadge(r, targetMin) {
      if (!r.verdict) return null;
      return h('span', { class: 'badge ' + VERDICT[r.verdict] }, r.verdict === 'meets' ? 'meets the ' + targetMin + '-minute target' : r.verdict + ' the ' + targetMin + '-minute target');
    }
    function stat(label, value, extra) {
      return h('div', { class: 'wdr-stat' }, h('span', { class: 'wdr-stat-label' }, label), h('span', { class: 'wdr-stat-value' }, value), extra);
    }
    function renderOut(p) {
      clear(outEl);
      var rpoTxt = p.rpo.max === null ? 'none' : D.fmtRange(p.rpo.min, p.rpo.max);
      outEl.appendChild(h('div', { class: 'wdr-stats' },
        stat('Estimated RPO', rpoTxt, verdictBadge(p.rpo, model.targets.rpo)),
        stat('Estimated RTO', D.fmtRange(p.rto.min, p.rto.max), verdictBadge(p.rto, model.targets.rto)),
        stat('Standby cost', usdRange(p.cost.low, p.cost.high) + ' a month', p.cost.missing.length ? h('span', { class: 'wdr-stat-sub' }, p.cost.missing.length + (p.cost.missing.length === 1 ? ' line has' : ' lines have') + ' no price in this build') : null)));
      var why = h('div', { class: 'wdr-why' });
      why.appendChild(h('p', null, h('strong', null, 'RPO. '), p.rpo.why));
      if (p.rpo.by.length) {
        why.appendChild(h('ul', { class: 'wdr-by' }, p.rpo.by.map(function (r) {
          var src = D.SOURCES[r.src];
          return h('li', null, h('strong', null, r.label + ': '), D.fmtRange(r.min, r.max) + '. ', r.why, ' ',
            r.estimate ? h('span', { class: 'badge badge-muted' }, 'estimate') : null, src ? [' ', link(src.url, 'source')] : null);
        })));
      }
      why.appendChild(h('p', null, h('strong', null, 'RTO. '), p.rto.why));
      outEl.appendChild(why);
      if (p.warnings.length) outEl.appendChild(h('ul', { class: 'wdr-warn' }, p.warnings.map(function (w) { return h('li', null, h('span', { class: 'badge badge-warn' }, 'Check'), ' ', w); })));
      if (p.notes.length) outEl.appendChild(h('ul', { class: 'wdr-notes small' }, p.notes.map(function (n) { return h('li', null, n); })));
    }
    function renderCompare() {
      clear(cmpBody);
      var rows = D.sweep(model, prices);
      cmpBody.appendChild(h('p', { class: 'small muted' }, 'Same data stores, compute tier and entry point; only the strategy changes.'));
      var ul = h('ul', { class: 'wdr-cmp' });
      rows.forEach(function (r) {
        var cur = r.strategy === model.strategy;
        ul.appendChild(h('li', { class: 'wdr-cmprow' + (cur ? ' is-current' : '') },
          h('p', { class: 'wdr-cmpname' }, h('span', null, r.label), cur ? h('span', { class: 'badge badge-accent' }, 'chosen') : null),
          h('dl', { class: 'wdr-cmpdl' },
            h('div', null, h('dt', null, 'RPO'), h('dd', null, r.rpo.max === null ? 'none' : D.fmtRange(r.rpo.min, r.rpo.max))),
            h('div', null, h('dt', null, 'RTO'), h('dd', null, D.fmtRange(r.rto.min, r.rto.max))),
            h('div', null, h('dt', null, 'Standby a month'), h('dd', null, usdRange(r.cost.low, r.cost.high))))));
      });
      cmpBody.appendChild(ul);
    }
    function renderTimeline(p) {
      clear(stepsEl);
      p.timeline.forEach(function (s) {
        var src = s.source;
        stepsEl.appendChild(h('li', { class: 'wdr-step wdr-p-' + s.phase + (s.parallel ? ' is-parallel' : ''), 'data-n': s.n },
          h('p', { class: 'wdr-stephead' },
            h('span', { class: 'wdr-phase' }, PHASE[s.phase]),
            h('span', { class: 'badge ' + (s.who === 'manual' ? 'badge-warn' : 'badge-info') }, s.who === 'manual' ? 'Manual' : 'Automated'),
            h('span', { class: 'wdr-dur' }, s.range), s.estimate ? h('span', { class: 'badge badge-muted' }, 'estimate') : null),
          h('p', { class: 'wdr-steptitle' }, s.title),
          h('p', { class: 'wdr-steptext small' }, s.text, src ? [' ', link(src.url, 'source')] : null),
          h('p', { class: 'wdr-stepwhen small muted' }, (s.parallel ? 'Runs alongside the data steps. ' : '') + 'Done after ' + D.fmtRange(s.end[0], s.end[1]) + '.')));
      });
      renderPlayback(false);
    }
    function renderPlayback(announce) {
      var p = st.plan;
      var items = stepsEl.children;
      for (var i = 0; i < items.length; i += 1) {
        items[i].classList.toggle('is-done', i < st.idx);
        items[i].classList.toggle('is-current', i === st.idx);
        if (i === st.idx) items[i].setAttribute('aria-current', 'step'); else items[i].removeAttribute('aria-current');
      }
      var s = st.idx >= 0 ? p.timeline[st.idx] : null;
      var frac = s && p.rto.max > 0 ? Math.min(1, s.end[1] / p.rto.max) : 0;
      barFill.style.width = Math.round(frac * 1000) / 10 + '%';
      ctl.setStepEnabled(st.idx < p.timeline.length - 1);
      if (!s) { nowEl.textContent = announce ? 'Timeline reset. Press Play or Step.' : ''; return; }
      nowEl.textContent = 'Step ' + s.n + ' of ' + p.timeline.length + '. ' + PHASE[s.phase] + ', ' + (s.who === 'manual' ? 'manual' : 'automated') + ', ' + s.range + ': ' + s.title + '. ' + s.text +
        ' Elapsed by the end of this step: ' + D.fmtRange(s.end[0], s.end[1]) + '.' + (st.idx === p.timeline.length - 1 ? ' Service restored: RTO ' + D.fmtRange(p.rto.min, p.rto.max) + '.' : '');
      if (announce && items[st.idx] && typeof items[st.idx].scrollIntoView === 'function' && !isVisible(items[st.idx])) {
        items[st.idx].scrollIntoView({ block: 'nearest', behavior: Widgets.reducedMotion() ? 'auto' : 'smooth' });
      }
    }
    function isVisible(el) { var r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= (window.innerHeight || document.documentElement.clientHeight); }
    function stepOnce() {
      if (!st.plan) return;
      if (st.idx >= st.plan.timeline.length - 1) { pause(); return; }
      st.idx += 1;
      renderPlayback(true);
      if (st.idx >= st.plan.timeline.length - 1) pause();
    }
    function tick() {
      stepOnce();
      if (st.playing) st.timer = setTimeout(tick, (Widgets.reducedMotion() ? 1600 : 1400) / st.speed);
    }
    function play() {
      if (st.idx >= st.plan.timeline.length - 1) st.idx = -1;
      st.playing = true;
      ctl.setPlaying(true);
      clearTimeout(st.timer);
      tick();
      onEvent({ type: 'timeline-play', preset: presetId });
    }
    function pause() { st.playing = false; clearTimeout(st.timer); ctl.setPlaying(false); }
    function resetTl() { pause(); st.idx = -1; renderPlayback(true); }

    function renderCost(p) {
      clear(costBody);
      costBody.appendChild(h('p', { class: 'small muted' }, p.cost.note));
      var groups = [];
      p.cost.rows.forEach(function (r) { if (groups.indexOf(r.group) < 0) groups.push(r.group); });
      var ul = h('ul', { class: 'wdr-costs' });
      p.cost.rows.forEach(function (r) {
        var src = r.missing ? h('p', { class: 'small' }, h('span', { class: 'badge badge-warn' }, 'Missing'), ' Price id ', h('code', null, r.priceIds.join(', ')), ': ' + D.MISSING + ', so it is left out of the range.')
          : h('p', { class: 'small muted wdr-costsrc' }, r.sources.map(function (s, i) {
            return [i ? '; ' : '', usd(s.usd) + ' ' + s.unit + ' (' + s.region + ', checked on ' + s.checked + ', ', link(s.url, 'pricing'), ')'];
          }));
        ul.appendChild(h('li', { class: 'wdr-cost' + (r.missing ? ' is-missing' : '') },
          h('div', { class: 'wdr-costhead' }, h('span', { class: 'wdr-costname' }, h('span', { class: 'wdr-costgroup' }, r.group + ': '), r.label),
            h('span', { class: 'wdr-costamt' }, r.missing ? 'not included' : usdRange(r.low, r.high))),
          src, r.note ? h('p', { class: 'small wdr-costnote' }, r.note) : null));
      });
      if (!p.cost.rows.length) ul.appendChild(h('li', { class: 'small muted' }, 'Nothing runs in the recovery Region with these choices.'));
      costBody.appendChild(ul);
      if (p.cost.extra) costBody.appendChild(h('p', { class: 'small' }, p.cost.extra));
      costBody.appendChild(h('p', { class: 'wdr-costtotal' }, 'Total: ' + usdRange(p.cost.low, p.cost.high) + ' a month.'));
    }
    function renderFailback(p) {
      clear(fbBody);
      p.failback.forEach(function (t) {
        var cb = h('input', { type: 'checkbox', checked: !!st.fbDone[t] });
        cb.addEventListener('change', function () { st.fbDone[t] = cb.checked; });
        fbBody.appendChild(h('li', null, h('label', { class: 'wdr-fbitem' }, cb, h('span', null, t))));
      });
    }
    function renderSources(p) {
      clear(srcBody);
      p.sources.forEach(function (s) { srcBody.appendChild(h('li', null, link(s.url, s.title), ' (checked ' + s.checked + ')')); });
    }
    function say(t) { live.textContent = t; }
    function update() {
      pause();
      st.idx = -1;
      var p = D.plan(model, prices);
      st.plan = p;
      renderOut(p);
      renderCompare();
      renderTimeline(p);
      renderCost(p);
      renderFailback(p);
      clearTimeout(st.sayTimer);
      st.sayTimer = setTimeout(function () {
        say(p.strategy.label + ': RPO ' + (p.rpo.max === null ? 'none' : D.fmtRange(p.rpo.min, p.rpo.max)) + ', RTO ' + D.fmtRange(p.rto.min, p.rto.max) + ', standby ' + usdRange(p.cost.low, p.cost.high) + ' a month.');
      }, 700);
      clearTimeout(st.evTimer);
      st.evTimer = setTimeout(function () { onEvent({ type: 'plan', preset: presetId, strategy: p.strategy.id, rpo: p.rpo.max, rto: p.rto.max }); }, 700);
    }

    renderStores();
    renderCompute();
    update();
    renderSources(st.plan);
    live.textContent = '';
    return {
      destroy: function () {
        pause();
        clearTimeout(st.sayTimer);
        clearTimeout(st.evTimer);
        ctl.destroy();
      }
    };
  }

  Widgets.define('dr-planner', { title: 'DR strategy planner', mount: mount });
})();
