/* UI for the 'ddb-modeller' widget (A8 item 5). The learner lists entities and access patterns, designs the table
   keys, the GSIs and each entity's key templates; the widget generates sample items from those templates, plans and
   runs every access pattern as a GetItem, Query or (flagged) Scan with its key condition, the items returned and the
   read units, computes write units with GSI write amplification, shows partition load at the peak as a labelled SVG
   histogram, and has a one-request capacity calculator and an on-demand monthly estimate with its prices.
   Five ARIA tabs (arrow keys, Home, End). Nothing animates, so there are no simulation controls.
   Prices come from COURSE.facts.prices at run time (opts.prices overrides them, for the harness).
   The label names the real tools, checked on 26 Dec 2026: ReturnConsumedCapacity (DynamoDB API Reference, Query)
   and NoSQL Workbench for DynamoDB (Developer Guide, workbench.html).
   Logic: src/widgets/ddb-model.js (global DdbModel). Styles: src/styles/63-w-ddb-modeller.css (all under .w-ddb-modeller). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof DdbModel === 'undefined') return;
  var D = DdbModel;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var LABEL = 'Simulation of documented behaviour. Confirm real cases with ReturnConsumedCapacity on real requests (as the M7 lab prints it) and with NoSQL Workbench for DynamoDB.';
  var TABS = [['patterns', 'Access patterns'], ['keys', 'Keys and indexes'], ['items', 'Sample items'], ['partitions', 'Partitions'], ['capacity', 'Capacity']];
  var OP_BADGE = { GetItem: 'badge-ok', Query: 'badge-ok', Scan: 'badge-bad' };
  var FLAGS = {
    scan: ['badge-bad', 'Needs a Scan'],
    filter: ['badge-warn', 'Filter after the read'],
    mixed: ['badge-warn', 'Reads other entities too'],
    fetch: ['badge-warn', 'Extra reads: attributes not projected'],
    'gsi-consistency': ['badge-warn', 'GSI reads are eventually consistent'],
    pages: ['badge-info', 'More than one 1 MB page']
  };
  var CONSISTENCY = [['eventual', 'Eventually consistent'], ['strong', 'Strongly consistent'], ['transactional', 'Transactional']];
  var MODE_WORD = { eventual: 'eventually consistent', strong: 'strongly consistent', transactional: 'transactional' };
  var PROJ = [['ALL', 'ALL'], ['KEYS_ONLY', 'KEYS_ONLY'], ['INCLUDE', 'INCLUDE']];
  var CMP_OPS = [['eq', '= (equals)'], ['ne', '<> (not equal)'], ['lt', '< (less than)'], ['le', '<='], ['gt', '> (greater than)'], ['ge', '>=']];
  var CALC = [['read-eventual', 'Read, eventually consistent'], ['read-strong', 'Read, strongly consistent'], ['read-transactional', 'Read, transactional'], ['write', 'Write'], ['write-tx', 'Write, transactional']];
  var CHANGE = [['put', 'is added or removed (1 write)'], ['key', 'changes its index key (2 writes)'], ['projected', 'changes a projected attribute (1 write)']];

  var seq = 0;
  function uid(p) { seq += 1; return 'wdm-' + p + '-' + seq; }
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
  function select(options, value, attrs) {
    var el = h('select', attrs || { class: 'select' });
    options.forEach(function (o) { var op = h('option', { value: o[0] }, o[1]); if (String(o[0]) === String(value)) op.selected = true; el.appendChild(op); });
    return el;
  }
  function inp(attrs) { return h('input', Object.assign({ class: 'input input-sm', type: 'text', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' }, attrs)); }
  function field(label, control, hint, cls) {
    control.id = control.id || uid('f');
    var hn = null;
    if (hint) { hn = h('p', { class: 'hint', id: control.id + '-h' }, hint); control.setAttribute('aria-describedby', control.id + '-h'); }
    return h('div', { class: 'field' + (cls ? ' ' + cls : '') }, h('label', { for: control.id }, label), control, hn);
  }
  function box(title, cls) {
    var hid = uid('bh');
    var el = h('div', { class: 'wdm-box' + (cls ? ' ' + cls : ''), role: 'group', 'aria-labelledby': hid }, h('h4', { class: 'wdm-boxh', id: hid }, title));
    for (var i = 2; i < arguments.length; i += 1) add(el, arguments[i]);
    return el;
  }
  function badge(text, kind) { return h('span', { class: 'badge ' + (kind || 'badge-muted') }, text); }
  function num(n, d) { return D.fmt.num(n, d); }
  function units(u) { return u > 0 && u < 0.01 ? 'less than 0.01' : D.fmt.units(u); }
  function rate(x) { return x > 0 && x < 0.01 ? 'under 0.01' : x >= 100 ? num(x, 0) : x >= 10 ? num(x, 1) : num(x, 2); }
  function pct(f) { var p = f * 100; return p > 0 && p < 0.1 ? 'under 0.1%' : (p >= 10 ? num(p, 0) : num(p, 1)) + '%'; }
  function plural(n, one, many) { return num(n) + ' ' + (n === 1 ? one : (many || one + 's')); }
  function big(n) { return n >= 1e9 ? num(n / 1e9, 2) + ' billion' : n >= 1e6 ? num(n / 1e6, 1) + ' million' : num(n, 0); }
  function usd(v) {
    if (typeof v !== 'number' || !isFinite(v)) return 'USD ?';
    if (Math.abs(v) >= 1000) return 'USD ' + num(v, 0);
    return typeof Tokens !== 'undefined' && Tokens.formatUsd ? Tokens.formatUsd(v) : 'USD ' + v.toFixed(2);
  }
  function link(url, text) { return h('a', { href: url, target: '_blank', rel: 'noopener' }, text); }
  function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }

  // ---------------------------------------------------------------- text measuring for the SVG charts
  var measureCtx = null;
  function textW(str, px, weight, family) {
    try {
      if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
      measureCtx.font = (weight || 400) + ' ' + px + 'px ' + family;
      return measureCtx.measureText(str).width;
    } catch (e) { return String(str).length * px * 0.58; }
  }
  function wrap(str, maxW, px, weight, family) {
    var words = String(str).split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (!cur || textW(t, px, weight, family) <= maxW) cur = t;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines.map(function (l) { return fit(l, maxW, px, weight, family); });
  }
  function fit(str, maxW, px, weight, family) {
    if (textW(str, px, weight, family) <= maxW) return str;
    var t = String(str);
    while (t.length > 1 && textW(t + '…', px, weight, family) > maxW) t = t.slice(0, -1);
    return t + '…';
  }

  // ---------------------------------------------------------------- model helpers
  function scalarAttrs(entity) {
    if (!entity) return [];
    var raw = D.rawItems(entity.kind)[0] || {};
    return D.entityAttrs(entity).filter(function (a) { return raw[a] === undefined || raw[a] === null || typeof raw[a] !== 'object'; });
  }
  function keySlots(model) {
    var out = [{ attr: model.table.pk, label: 'table partition key', target: 'table', part: 'pk', required: true }];
    if (model.table.sk) out.push({ attr: model.table.sk, label: 'table sort key', target: 'table', part: 'sk', required: true });
    (model.gsis || []).forEach(function (g) {
      if (g.pk) out.push({ attr: g.pk, label: g.name + ' partition key', target: g.name, part: 'pk', gsi: g });
      if (g.sk) out.push({ attr: g.sk, label: g.name + ' sort key', target: g.name, part: 'sk', gsi: g });
    });
    return out;
  }
  function entityName(model, id) { var e = D.byId(model.entities, id); return e ? (e.name || e.id) : id; }
  function valueText(v) {
    if (v === null || v === undefined) return '';
    if (Array.isArray(v)) return v.length && typeof v[0] === 'object' ? plural(v.length, 'order line') : '[' + v.join(', ') + ']';
    if (typeof v === 'object') return '{…}';
    return String(v);
  }
  /* One row per item and one column per attribute, as the DynamoDB console shows a table: items of different
     entities leave each other's columns empty. The key columns come first; the first one stays in view. */
  function itemTable(list, keyCols, opts) {
    var extra = [];
    list.forEach(function (e) { Object.keys(e).forEach(function (k) { if (keyCols.indexOf(k) < 0 && k !== 'type' && extra.indexOf(k) < 0) extra.push(k); }); });
    var tb = h('tbody');
    list.forEach(function (e) {
      tb.appendChild(h('tr', null,
        keyCols.map(function (c, i) { return h(i ? 'td' : 'th', i ? null : { scope: 'row' }, e[c] == null ? '' : h('code', null, String(e[c]))); }),
        opts.entity ? h('td', null, opts.entity(e)) : null,
        opts.size ? h('td', { class: 'num' }, D.fmt.bytes(e._bytes || 0)) : null,
        extra.map(function (k) { return h('td', null, valueText(e[k])); })));
    });
    return h('div', { class: 'wdm-tblock' }, h('p', { class: 'small muted wdm-tcap', 'aria-hidden': 'true' }, opts.caption),
      h('div', { class: 'table-wrap wdm-tw' + (opts.cls ? ' ' + opts.cls : ''), tabindex: '0', role: 'region', 'aria-label': opts.label },
      h('table', { class: 'tbl wdm-tbl wdm-itemtbl' }, h('caption', { class: 'visually-hidden' }, opts.caption),
        h('thead', null, h('tr', null, keyCols.map(function (c) { return h('th', { scope: 'col' }, c); }), opts.entity ? h('th', { scope: 'col' }, 'Entity') : null,
          opts.size ? h('th', { scope: 'col', class: 'num' }, 'Size') : null, extra.map(function (k) { return h('th', { scope: 'col' }, k); }))), tb)));
  }

  // ---------------------------------------------------------------- the widget
  function mount(hostEl, opts) {
    opts = opts || {};
    var presetId = D.presets.indexOf(opts.preset) >= 0 ? opts.preset : 'kl-orders';
    var facts = opts.facts || (typeof COURSE !== 'undefined' && COURSE && COURSE.facts) || {};
    var prices = opts.prices || facts.prices || {};
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};
    var model = null, a = null;
    var st = { tab: 'patterns', skewIndex: 'table', itemsIndex: 'table', itemsPart: '', itemsShown: 40, open: {}, solutionShown: false,
      solved: false, fixed: false, startBad: false, timer: 0, sayTimer: 0, evTimer: 0, lastW: 0, calc: { kind: 'read-strong', size: 4.5, unit: 'KB', gsis: 0, entry: 300, entryUnit: 'bytes', change: 'put' } };
    var ro = null;

    var root = h('div', { class: 'w-ddb-modeller', role: 'group', 'aria-label': 'DynamoDB access-pattern modeller' });
    hostEl.appendChild(root);

    // ---- header
    var titleEl = h('strong', { class: 'wdm-title' });
    var introEl = h('p', { class: 'wdm-intro small' });
    root.appendChild(h('div', { class: 'wdm-head' },
      h('div', { class: 'row' }, titleEl, badge('Simulation', 'badge-info')),
      introEl,
      h('p', { class: 'wdm-label small' }, LABEL)));
    var presetSel = select(D.presets.map(function (id) { return [id, D.preset(id).title]; }), presetId, { class: 'select' });
    var resetBtn = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'reset' }, 'Reset to the preset');
    var msgEl = h('p', { class: 'wdm-msg small', role: 'status' });
    root.appendChild(h('div', { class: 'wdm-bar' }, field('Model', presetSel, null, 'wdm-presetfield'), h('div', { class: 'wdm-barbtn' }, resetBtn), msgEl));
    var solutionEl = h('div', { class: 'wdm-solution', hidden: true });
    root.appendChild(solutionEl);
    var summaryEl = h('div', { class: 'wdm-summary' });
    root.appendChild(summaryEl);

    // ---- tabs
    var tabList = h('div', { class: 'tabs wdm-tablist', role: 'tablist', 'aria-label': 'Modeller sections' });
    var tabBtn = {}, panel = {};
    TABS.forEach(function (t) {
      var tid = uid('tab'), pid = uid('panel');
      var b = h('button', { type: 'button', class: 'tab', role: 'tab', id: tid, 'aria-controls': pid, 'aria-selected': 'false', tabindex: '-1', 'data-tab': t[0] }, t[1]);
      b.addEventListener('click', function () { selectTab(t[0], false); });
      b.addEventListener('keydown', onTabKey);
      tabList.appendChild(b);
      tabBtn[t[0]] = b;
      panel[t[0]] = h('div', { class: 'tabpanel wdm-panel', role: 'tabpanel', id: pid, 'aria-labelledby': tid, hidden: true });
    });
    root.appendChild(tabList);
    TABS.forEach(function (t) { root.appendChild(panel[t[0]]); });
    var live = h('p', { class: 'visually-hidden', 'aria-live': 'polite' });
    root.appendChild(live);

    function onTabKey(e) {
      var ids = TABS.map(function (t) { return t[0]; });
      var i = ids.indexOf(e.currentTarget.getAttribute('data-tab')), n = ids.length;
      var j = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
      if (j < 0) return;
      e.preventDefault();
      selectTab(ids[j], true);
    }
    function selectTab(id, focus) {
      st.tab = id;
      TABS.forEach(function (t) {
        var on = t[0] === id;
        tabBtn[t[0]].setAttribute('aria-selected', on ? 'true' : 'false');
        tabBtn[t[0]].tabIndex = on ? 0 : -1;
        panel[t[0]].hidden = !on;
      });
      if (focus) tabBtn[id].focus();
      if (id === 'partitions') drawSkew();
    }

    // ---- tab bodies: inputs (rebuilt on structural changes) and outputs (rebuilt after every analysis)
    var patList = h('ol', { class: 'wdm-pats' });
    var patEmpty = h('div', { class: 'wdm-empty' });
    var addPatBtn = h('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-key': 'pat:add' }, 'Add an access pattern');
    add(panel.patterns, [h('p', { class: 'small muted wdm-lead' }, 'Each access pattern runs on the sample items as soon as it is complete. The widget picks the cheapest way to answer it: GetItem when the pattern fixes the whole primary key, a Query when a table or GSI partition key can be built from it, otherwise a Scan.'),
      patEmpty, patList, h('div', { class: 'row' }, addPatBtn)]);

    var keysBody = h('div', { class: 'wdm-keys' });
    panel.keys.appendChild(keysBody);

    var itemsIdxSel = h('select', { class: 'select', 'data-key': 'items:index' });
    var itemsPartSel = h('select', { class: 'select', 'data-key': 'items:part' });
    var itemsInfo = h('p', { class: 'small wdm-lead' });
    var itemsTable = h('div', { class: 'wdm-itemsbox' });
    add(panel.items, [itemsInfo, h('div', { class: 'wdm-pickers' }, field('Index', itemsIdxSel), field('Partition key value', itemsPartSel)), itemsTable]);
    itemsIdxSel.addEventListener('change', function () { st.itemsIndex = itemsIdxSel.value; st.itemsPart = ''; st.itemsShown = 40; renderItems(); });
    itemsPartSel.addEventListener('change', function () { st.itemsPart = itemsPartSel.value; st.itemsShown = 40; renderItems(); });

    var skewIdxSel = h('select', { class: 'select', 'data-key': 'skew:index' });
    var peakIn = inp({ type: 'number', min: '1', max: '100', step: 'any', inputmode: 'decimal', class: 'input input-sm wdm-peak', 'data-key': 'skew:peak' });
    var skewBox = h('div', { class: 'wdm-skew' });
    add(panel.partitions, [h('p', { class: 'small wdm-lead' }, 'DynamoDB spreads a table over partitions by the hash of the partition key value. One partition serves at most ' + num(D.LIMITS.partitionRcu) + ' read units and ' + num(D.LIMITS.partitionWcu) + ' write units a second, so the busiest key value at the peak decides whether requests are throttled.'),
      h('div', { class: 'wdm-pickers' }, field('Index', skewIdxSel), field('Peak multiplier', peakIn, 'The average rates of every pattern and write, times this number.')), skewBox]);
    skewIdxSel.addEventListener('change', function () { st.skewIndex = skewIdxSel.value; drawSkew(); });
    peakIn.addEventListener('input', function () {
      var v = parseFloat(peakIn.value), bad = !isFinite(v) || v < 1 || v > 100;
      peakIn.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) return;
      model.peak = model.peak || { label: 'Peak' };
      model.peak.factor = v;
      schedule();
    });

    var writeList = h('ol', { class: 'wdm-writes' });
    var addWriteSel = h('select', { class: 'select', 'data-key': 'write:entity' });
    var addWriteBtn = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'write:add' }, 'Add');
    var calcBox = h('div', { class: 'wdm-calc' });
    var moneyBox = h('div', { class: 'wdm-money' });
    add(panel.capacity, [
      h('div', { class: 'wdm-sec' }, h('h3', { class: 'wdm-h' }, 'Writes and write units'),
        h('p', { class: 'small muted' }, 'A write of up to 1 KB costs one write unit; DynamoDB rounds the item size up to the next 1 KB and doubles it inside a transaction. Every GSI that the item enters, leaves or changes costs its own writes.'),
        writeList,
        h('div', { class: 'wdm-addrow' }, field('Add a PutItem write for', addWriteSel), h('div', { class: 'wdm-barbtn' }, addWriteBtn))),
      h('div', { class: 'wdm-sec' }, h('h3', { class: 'wdm-h' }, 'Units for one request'), calcBox),
      h('div', { class: 'wdm-sec' }, h('h3', { class: 'wdm-h' }, 'Monthly on-demand estimate'), moneyBox)]);
    addWriteBtn.addEventListener('click', function () {
      var e = D.byId(model.entities, addWriteSel.value);
      if (!e) return;
      var id = 'w1', n = 1;
      while (D.byId(model.writes, id)) { n += 1; id = 'w' + n; }
      model.writes = model.writes || [];
      model.writes.push({ id: id, name: 'New ' + (e.name || e.id).toLowerCase(), entity: e.id, op: 'put', perSec: 10, set: {} });
      note('Added a PutItem write for ' + (e.name || e.id) + '.');
      structural('write:' + id + ':rate');
    });

    // ---------------------------------------------------------------- changes
    function note(text, bad) { msgEl.textContent = text; msgEl.className = 'wdm-msg small' + (bad ? ' is-error' : ''); }
    function schedule() {
      clearTimeout(st.timer);
      st.timer = setTimeout(analyseNow, 250);
    }
    // Rebuilds the editors (after the event that caused it has moved focus), then keeps focus on the same control.
    function structural(focusKey) {
      clearTimeout(st.timer);
      clearTimeout(st.structTimer);
      st.structTimer = setTimeout(function () {
        var act = document.activeElement;
        var key = act && root.contains(act) && act.getAttribute ? act.getAttribute('data-key') : null;
        var sel = null;
        if (key && act.tagName === 'INPUT' && act.type === 'text') { try { sel = [act.selectionStart, act.selectionEnd]; } catch (e) { sel = null; } }
        renderInputs();
        analyseNow();
        var target = (focusKey && root.querySelector('[data-key="' + focusKey + '"]')) || (key && root.querySelector('[data-key="' + key + '"]'));
        if (target) {
          target.focus();
          if (sel && target.getAttribute('data-key') === key && target.setSelectionRange) { try { target.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text field */ } }
        }
      }, 0);
    }

    // ---------------------------------------------------------------- inputs
    function renderInputs() {
      renderPatternEditors();
      renderKeys();
      renderWriteEditors();
      renderCalc();
      skewIdxSel.innerHTML = '';
      itemsIdxSel.innerHTML = '';
      ['table'].concat((model.gsis || []).map(function (g) { return g.name; })).forEach(function (n) {
        var label = n === 'table' ? 'Table (' + (model.table.name || 'table') + ')' : n;
        skewIdxSel.appendChild(h('option', { value: n }, label));
        itemsIdxSel.appendChild(h('option', { value: n }, label));
      });
      if (!(model.gsis || []).some(function (g) { return g.name === st.skewIndex; })) st.skewIndex = 'table';
      if (!(model.gsis || []).some(function (g) { return g.name === st.itemsIndex; })) { st.itemsIndex = 'table'; }
      skewIdxSel.value = st.skewIndex;
      itemsIdxSel.value = st.itemsIndex;
      peakIn.value = String((model.peak && model.peak.factor) || 1);
      peakIn.setAttribute('aria-invalid', 'false');
      addWriteSel.innerHTML = '';
      (model.entities || []).forEach(function (e) { addWriteSel.appendChild(h('option', { value: e.id }, e.name || e.id)); });
      addWriteSel.disabled = addWriteBtn.disabled = !(model.entities || []).length;
    }

    // ---- access patterns: one card per pattern, the result on top (output) and its editor below (input)
    function renderPatternEditors() {
      clear(patList);
      clear(patEmpty);
      var pats = model.patterns || [];
      if (!pats.length) {
        var go = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'pat:gokeys' }, 'Open Keys and indexes');
        go.addEventListener('click', function () { selectTab('keys', true); });
        add(patEmpty, [h('p', null, (model.entities || []).length ? 'No access patterns yet. Add one below: say what the application asks for, for example "orders for a store by date".' : 'No entities and no access patterns yet. Add an entity in Keys and indexes first, then add the access patterns here.'),
          (model.entities || []).length ? null : h('div', { class: 'row' }, go)]);
      }
      pats.forEach(function (p) { patList.appendChild(patternCard(p)); });
      addPatBtn.disabled = !(model.entities || []).length;
    }
    function patternCard(p) {
      var res = h('div', { class: 'wdm-res', 'data-pres': p.id });
      var editKey = 'pat:' + p.id + ':edit';
      var det = h('details', { class: 'wdm-edit', open: !!st.open[editKey] });
      det.addEventListener('toggle', function () { st.open[editKey] = det.open; });
      det.appendChild(h('summary', { 'data-key': editKey }, 'Edit this access pattern'));
      det.appendChild(patternEditor(p));
      return h('li', { class: 'wdm-pat', 'data-pid': p.id }, res, det);
    }
    function patternEditor(p) {
      var k = 'pat:' + p.id;
      var entity = D.byId(model.entities, p.entity);
      var nameIn = inp({ value: p.name || '', 'data-key': k + ':name' });
      nameIn.addEventListener('input', function () { p.name = nameIn.value; schedule(); });
      var entSel = select((model.entities || []).map(function (e) { return [e.id, e.name || e.id]; }), p.entity, { class: 'select input-sm', 'data-key': k + ':entity' });
      entSel.addEventListener('change', function () {
        p.entity = entSel.value;
        var ent = D.byId(model.entities, p.entity), attrs = scalarAttrs(ent);
        p.where = (p.where || []).filter(function (c) { return attrs.indexOf(c.attr) >= 0 && (!c.attr2 || attrs.indexOf(c.attr2) >= 0); });
        if (!p.where.length && attrs.length) p.where.push({ attr: attrs[0], op: 'eq', value: D.exampleValue(ent, attrs[0]) });
        if (Array.isArray(p.needs)) p.needs = p.needs.filter(function (x) { return attrs.indexOf(x) >= 0; });
        structural();
      });
      var conSel = select(CONSISTENCY, p.consistency || 'eventual', { class: 'select input-sm', 'data-key': k + ':consistency' });
      conSel.addEventListener('change', function () { p.consistency = conSel.value; schedule(); });
      var rateIn = inp({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: String(p.perSec == null ? 0 : p.perSec), 'data-key': k + ':rate' });
      rateIn.addEventListener('input', function () {
        var v = parseFloat(rateIn.value), bad = rateIn.value.trim() === '' || !isFinite(v) || v < 0;
        rateIn.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (!bad) { p.perSec = v; schedule(); }
      });
      var needsIn = inp({ value: Array.isArray(p.needs) ? p.needs.join(', ') : '', placeholder: 'all attributes', 'data-key': k + ':needs' });
      needsIn.addEventListener('input', function () {
        var list = needsIn.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        if (list.length) p.needs = list; else delete p.needs;
        schedule();
      });
      var conds = h('div', { class: 'wdm-conds' });
      (p.where || []).forEach(function (c, ci) { conds.appendChild(condRow(p, c, ci, entity)); });
      if (!(p.where || []).length) conds.appendChild(h('p', { class: 'small muted' }, 'No conditions: the pattern reads every item of this entity, which needs a Scan.'));
      var addCond = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': k + ':addcond' }, 'Add a condition');
      addCond.addEventListener('click', function () {
        var attrs = scalarAttrs(entity);
        var used = (p.where || []).map(function (c) { return c.attr; });
        var attr = attrs.filter(function (x) { return used.indexOf(x) < 0; })[0] || attrs[0];
        if (!attr) return;
        p.where = p.where || [];
        p.where.push({ attr: attr, op: 'eq', value: D.exampleValue(entity, attr) });
        structural(k + ':c' + (p.where.length - 1) + ':attr');
      });
      var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost btn-danger', 'data-key': k + ':remove' }, 'Remove this access pattern');
      rm.addEventListener('click', function () {
        var i = model.patterns.indexOf(p);
        model.patterns.splice(i, 1);
        note('Removed the access pattern "' + (p.name || p.id) + '".');
        var next = model.patterns[i] || model.patterns[i - 1];
        structural(next ? 'pat:' + next.id + ':edit' : 'pat:add');
      });
      var attrsHint = entity ? 'Attributes of ' + (entity.name || entity.id) + ' items: ' + scalarAttrs(entity).join(', ') + '.' : '';
      return h('div', { class: 'wdm-editbody' },
        h('div', { class: 'wdm-grid' },
          field('Name', nameIn, null, 'wdm-wide'), field('Entity', entSel), field('Consistency', conSel),
          field('Calls a second', rateIn), field('Attributes the caller needs', needsIn, 'Comma-separated; empty means all. Matters when a GSI projects only some attributes.', 'wdm-wide')),
        h('fieldset', { class: 'wdm-condfs' }, h('legend', null, 'Conditions (all must hold)'), h('p', { class: 'small muted' }, attrsHint), conds, h('div', { class: 'row' }, addCond)),
        h('div', { class: 'row' }, rm));
    }
    function condRow(p, c, ci, entity) {
      var k = 'pat:' + p.id + ':c' + ci;
      var n = ci + 1;
      var attrs = scalarAttrs(entity);
      var aSel = select(attrs.map(function (x) { return [x, x]; }), c.attr, { class: 'select input-sm', 'data-key': k + ':attr', 'aria-label': 'Condition ' + n + ': attribute' });
      var isAttr = !!c.attr2;
      var opList = isAttr ? CMP_OPS : Object.keys(D.OPS).map(function (o) { return [o, D.OPS[o]]; });
      var oSel = select(opList, c.op, { class: 'select input-sm', 'data-key': k + ':op', 'aria-label': 'Condition ' + n + ': operator' });
      var wSel = select([['', 'a value']].concat(attrs.filter(function (x) { return x !== c.attr; }).map(function (x) { return [x, 'the attribute ' + x]; })), c.attr2 || '',
        { class: 'select input-sm', 'data-key': k + ':with', 'aria-label': 'Condition ' + n + ': compare with' });
      var v1 = inp({ value: c.value == null ? '' : String(c.value), 'data-key': k + ':v1', 'aria-label': 'Condition ' + n + ': value', hidden: isAttr });
      var v2 = inp({ value: c.value2 == null ? '' : String(c.value2), 'data-key': k + ':v2', 'aria-label': 'Condition ' + n + ': second value (between)', hidden: isAttr || c.op !== 'between' });
      var andTxt = h('span', { class: 'small muted', hidden: isAttr || c.op !== 'between', 'aria-hidden': 'true' }, 'and');
      var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'data-key': k + ':rm', 'aria-label': 'Remove condition ' + n }, 'Remove');
      aSel.addEventListener('change', function () {
        c.attr = aSel.value;
        if (c.attr2 === c.attr) { delete c.attr2; c.op = 'eq'; }
        if (!c.attr2) { c.value = D.exampleValue(entity, c.attr); if (c.op === 'between') c.value2 = c.value; }
        structural();
      });
      oSel.addEventListener('change', function () {
        c.op = oSel.value;
        if (c.op === 'between' && (c.value2 == null || c.value2 === '')) c.value2 = c.value;
        if (c.op !== 'between') delete c.value2;
        structural();
      });
      wSel.addEventListener('change', function () {
        if (wSel.value) {
          c.attr2 = wSel.value;
          delete c.value; delete c.value2;
          if (c.op === 'begins_with' || c.op === 'between') c.op = 'lt';
        } else {
          delete c.attr2;
          c.value = D.exampleValue(entity, c.attr);
        }
        structural();
      });
      v1.addEventListener('input', function () { c.value = v1.value; schedule(); });
      v2.addEventListener('input', function () { c.value2 = v2.value; schedule(); });
      rm.addEventListener('click', function () { p.where.splice(ci, 1); structural('pat:' + p.id + ':addcond'); });
      return h('div', { class: 'wdm-cond', role: 'group', 'aria-label': 'Condition ' + n }, aSel, oSel, wSel, v1, andTxt, v2, rm);
    }
    addPatBtn.addEventListener('click', function () {
      var p = D.newPattern(model);
      model.patterns = model.patterns || [];
      model.patterns.push(p);
      st.open['pat:' + p.id + ':edit'] = true;
      note('Added an access pattern. Give it a name and its conditions.');
      structural('pat:' + p.id + ':name');
    });

    // ---- keys and indexes
    function keyNameInput(target, part, key) {
      var holder = target === 'table' ? model.table : (model.gsis || []).filter(function (g) { return g.name === target; })[0];
      var el = inp({ value: holder[part] || '', 'data-key': key, placeholder: part === 'sk' ? 'none' : '' });
      el.addEventListener('change', function () {
        var r = D.setKeyName(model, target, part, el.value);
        if (!r.ok) { note(r.error, true); el.value = holder[part] || ''; return; }
        if (r.changed) { note(el.value.trim() ? 'Renamed the key attribute. The key templates moved with it.' : 'Removed the sort key and its templates.'); structural(); }
      });
      return el;
    }
    function renderKeys() {
      clear(keysBody);
      var t = model.table;
      var tName = inp({ value: t.name || '', 'data-key': 'table:name' });
      tName.addEventListener('input', function () { t.name = tName.value.trim() || 'table'; schedule(); });
      var th = uid('th');
      keysBody.appendChild(h('div', { class: 'wdm-sec' }, h('h3', { class: 'wdm-h', id: th }, 'Table and key schema'),
        h('div', { class: 'wdm-box', role: 'group', 'aria-labelledby': th },
          h('div', { class: 'wdm-grid' }, field('Table name', tName), field('Partition key attribute', keyNameInput('table', 'pk', 'table:pk')),
            field('Sort key attribute', keyNameInput('table', 'sk', 'table:sk'), 'Empty means no sort key.')),
          h('p', { class: 'small muted' }, 'These are attribute names. The values come from the key templates of each entity below.'))));

      // GSIs
      var gl = h('div', { class: 'wdm-gsis' });
      (model.gsis || []).forEach(function (g, gi) {
        var k = 'gsi:' + gi;
        var nameIn = inp({ value: g.name, 'data-key': k + ':name' });
        nameIn.addEventListener('change', function () {
          var r = D.renameGsi(model, g.name, nameIn.value);
          if (!r.ok) { note(r.error, true); nameIn.value = g.name; return; }
          if (r.changed) { note('Renamed the index.'); structural(); }
        });
        var projSel = select(PROJ, g.projection || 'ALL', { class: 'select input-sm', 'data-key': k + ':proj' });
        projSel.addEventListener('change', function () { g.projection = projSel.value; if (g.projection === 'INCLUDE' && !g.include) g.include = []; structural(); });
        var incIn = inp({ value: (g.include || []).join(', '), 'data-key': k + ':include', placeholder: 'productName, qty' });
        incIn.addEventListener('input', function () { g.include = incIn.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); schedule(); });
        var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost btn-danger', 'data-key': k + ':remove' }, 'Remove ' + g.name);
        rm.addEventListener('click', function () {
          D.removeGsi(model, g.name);
          note('Removed ' + g.name + ' and the key templates written for it.');
          structural('gsi:add');
        });
        gl.appendChild(box('Global secondary index ' + g.name, null,
          h('div', { class: 'wdm-grid' }, field('Index name', nameIn), field('Partition key attribute', keyNameInput(g.name, 'pk', k + ':pk')),
            field('Sort key attribute', keyNameInput(g.name, 'sk', k + ':sk'), 'Empty means no sort key.'), field('Projection', projSel, 'ALL copies every attribute, KEYS_ONLY only the keys, INCLUDE the keys plus the attributes you list.'),
            g.projection === 'INCLUDE' ? field('Projected attributes', incIn, 'Comma-separated, besides the table and index keys.', 'wdm-wide') : null),
          h('p', { class: 'small wdm-gsistat', 'data-gstat': g.name }),
          h('div', { class: 'row' }, rm)));
      });
      var addGsi = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'gsi:add', disabled: (model.gsis || []).length >= D.LIMITS.maxGsis }, 'Add a GSI');
      addGsi.addEventListener('click', function () {
        var g = D.newGsi(model);
        if (!g) return;
        model.gsis = model.gsis || [];
        model.gsis.push(g);
        note('Added ' + g.name + '. Give the entities that belong in it a template for ' + g.pk + (g.sk ? ' and ' + g.sk : '') + '.');
        structural('gsi:' + (model.gsis.length - 1) + ':name');
      });
      keysBody.appendChild(h('div', { class: 'wdm-sec' }, h('h3', { class: 'wdm-h' }, 'Global secondary indexes (' + (model.gsis || []).length + ' of ' + D.LIMITS.maxGsis + ')'),
        h('p', { class: 'small muted' }, 'A GSI is a second copy of the items with other keys. Only items that have every key attribute of the index appear in it, and GSI reads are always eventually consistent. This modeller allows ' + D.LIMITS.maxGsis + '; DynamoDB allows ' + D.LIMITS.gsiQuota + ' per table by default.'),
        gl, h('div', { class: 'row' }, addGsi)));

      // entities
      var el = h('div', { class: 'wdm-ents' });
      (model.entities || []).forEach(function (e) { el.appendChild(entityBox(e)); });
      if (!(model.entities || []).length) el.appendChild(h('p', { class: 'small muted' }, 'No entities yet. Add one below.'));
      var kindSel = select(Object.keys(D.KINDS).map(function (kd) { return [kd, D.KINDS[kd].label]; }), 'order', { class: 'select', 'data-key': 'ent:kind' });
      var addEnt = h('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-key': 'ent:add' }, 'Add the entity');
      addEnt.addEventListener('click', function () {
        var e = D.newEntity(model, kindSel.value);
        if (!e) return;
        model.entities = model.entities || [];
        model.entities.push(e);
        note('Added ' + e.name + ' with its usual keys. Edit the templates to fit your access patterns.');
        structural('ent:' + e.id + ':tpl:' + model.table.pk);
      });
      keysBody.appendChild(h('div', { class: 'wdm-sec' }, h('h3', { class: 'wdm-h' }, 'Entities and key templates'),
        h('p', { class: 'small muted' }, 'A key template builds a key value from the item\'s attributes: STORE#{storeId} becomes STORE#ST-PUN-0042. Leave a GSI template empty to keep that entity out of the index.'),
        el, h('div', { class: 'wdm-addrow' }, field('Add an entity', kindSel), h('div', { class: 'wdm-barbtn' }, addEnt))));
    }
    function entityBox(e) {
      var k = 'ent:' + e.id;
      var kind = D.KINDS[e.kind] || { label: e.kind, attrs: [] };
      var nameIn = inp({ value: e.name || '', 'data-key': k + ':name' });
      nameIn.addEventListener('input', function () { e.name = nameIn.value; schedule(); });
      var tpls = h('div', { class: 'wdm-tpls' });
      keySlots(model).forEach(function (slot) {
        var key = k + ':tpl:' + slot.attr;
        var tin = inp({ value: (e.keys && e.keys[slot.attr]) || '', 'data-key': key, placeholder: slot.gsi ? 'not in ' + slot.gsi.name : '', class: 'input input-sm wdm-tpl' });
        tin.addEventListener('input', function () {
          e.keys = e.keys || {};
          var had = !!e.keys[slot.attr];
          if (tin.value.trim()) e.keys[slot.attr] = tin.value.trim(); else delete e.keys[slot.attr];
          // joining or leaving a GSI shows or hides its sparse-condition row
          if (slot.gsi && slot.part === 'pk' && had !== !!e.keys[slot.attr]) structural(); else schedule();
        });
        var ex = h('p', { class: 'wdm-ex small', 'data-ex': e.id + '|' + slot.attr, 'aria-live': 'off' });
        tpls.appendChild(h('div', { class: 'field' }, h('label', { for: tin.id = uid('t') }, slot.attr + ' ', h('span', { class: 'muted wdm-slot' }, '(' + slot.label + ')')), tin, ex));
      });
      // sparse conditions, one per GSI the entity belongs to
      var sparse = h('div', { class: 'wdm-sparse' });
      (model.gsis || []).forEach(function (g) {
        if (!e.keys || !e.keys[g.pk]) return;
        sparse.appendChild(sparseRow(e, g));
      });
      var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost btn-danger', 'data-key': k + ':remove' }, 'Remove ' + (e.name || e.id));
      rm.addEventListener('click', function () {
        var r = D.removeEntity(model, e.id);
        note('Removed ' + (e.name || e.id) + (r.patterns || r.writes ? ', with ' + plural(r.patterns, 'access pattern') + ' and ' + plural(r.writes, 'write') + ' that used it' : '') + '.');
        structural('ent:add');
      });
      var b = box([(e.name || e.id), (e.name || e.id) === kind.label ? null : h('span', { class: 'muted wdm-kind' }, ' (' + kind.label + ')')], 'wdm-ent',
        h('div', { class: 'wdm-grid' }, field('Entity name', nameIn)),
        h('p', { class: 'small wdm-attrs' }, 'Attributes you can use in templates: ', kind.attrs.filter(function (x) { return x !== 'lines'; }).map(function (x, i) { return [i ? ' ' : '', h('code', null, '{' + x + '}')]; })),
        tpls, sparse,
        h('div', { class: 'wdm-entstat small', 'data-estat': e.id }),
        h('div', { class: 'row' }, rm));
      b.setAttribute('data-eid', e.id);
      return b;
    }
    function sparseRow(e, g) {
      var k = 'ent:' + e.id + ':sparse:' + g.name;
      var c = e.sparse && e.sparse[g.name];
      var attrs = scalarAttrs(e);
      var cb = h('input', { type: 'checkbox', 'data-key': k + ':on', checked: !!c });
      var lbl = h('label', { class: 'check' }, cb, h('span', null, 'Sparse: put an item in ' + g.name + ' only when'));
      var row = h('div', { class: 'wdm-cond' });
      if (c) {
        var aSel = select(attrs.map(function (x) { return [x, x]; }), c.attr, { class: 'select input-sm', 'data-key': k + ':attr', 'aria-label': g.name + ' sparse condition: attribute' });
        var oSel = select(CMP_OPS, c.op, { class: 'select input-sm', 'data-key': k + ':op', 'aria-label': g.name + ' sparse condition: operator' });
        var wSel = select([['', 'a value']].concat(attrs.filter(function (x) { return x !== c.attr; }).map(function (x) { return [x, 'the attribute ' + x]; })), c.attr2 || '',
          { class: 'select input-sm', 'data-key': k + ':with', 'aria-label': g.name + ' sparse condition: compare with' });
        var v = inp({ value: c.value == null ? '' : String(c.value), 'data-key': k + ':v', 'aria-label': g.name + ' sparse condition: value', hidden: !!c.attr2 });
        aSel.addEventListener('change', function () { c.attr = aSel.value; if (c.attr2 === c.attr) delete c.attr2; if (!c.attr2) c.value = D.exampleValue(e, c.attr); structural(); });
        oSel.addEventListener('change', function () { c.op = oSel.value; schedule(); });
        wSel.addEventListener('change', function () { if (wSel.value) { c.attr2 = wSel.value; delete c.value; } else { delete c.attr2; c.value = D.exampleValue(e, c.attr); } structural(); });
        v.addEventListener('input', function () { c.value = v.value; schedule(); });
        add(row, [aSel, oSel, wSel, v]);
      }
      cb.addEventListener('change', function () {
        e.sparse = e.sparse || {};
        if (cb.checked) {
          var first = attrs.indexOf('qty') >= 0 ? 'qty' : attrs[0];
          e.sparse[g.name] = first === 'qty' && attrs.indexOf('reorderLevel') >= 0 ? { attr: 'qty', op: 'lt', attr2: 'reorderLevel' } : { attr: first, op: 'eq', value: D.exampleValue(e, first) };
        } else delete e.sparse[g.name];
        structural();
      });
      return h('div', { class: 'wdm-sparserow' }, lbl, c ? row : null);
    }

    // ---- writes (capacity tab)
    function renderWriteEditors() {
      clear(writeList);
      (model.writes || []).forEach(function (w) {
        var k = 'write:' + w.id;
        var rateIn = inp({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: String(w.perSec == null ? 0 : w.perSec), 'data-key': k + ':rate' });
        rateIn.addEventListener('input', function () {
          var v = parseFloat(rateIn.value), bad = rateIn.value.trim() === '' || !isFinite(v) || v < 0;
          rateIn.setAttribute('aria-invalid', bad ? 'true' : 'false');
          if (!bad) { w.perSec = v; schedule(); }
        });
        var tx = h('input', { type: 'checkbox', 'data-key': k + ':tx', checked: !!w.transactional });
        tx.addEventListener('change', function () { w.transactional = tx.checked; schedule(); });
        var cond = h('input', { type: 'checkbox', 'data-key': k + ':cond', checked: !!w.conditional });
        cond.addEventListener('change', function () { w.conditional = cond.checked; schedule(); });
        var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost btn-danger', 'data-key': k + ':remove', 'aria-label': 'Remove the write ' + (w.name || w.id) }, 'Remove');
        rm.addEventListener('click', function () {
          var i = model.writes.indexOf(w);
          model.writes.splice(i, 1);
          note('Removed the write "' + (w.name || w.id) + '".');
          var next = model.writes[i] || model.writes[i - 1];
          structural(next ? 'write:' + next.id + ':rate' : 'write:add');
        });
        writeList.appendChild(h('li', { class: 'wdm-write' }, h('div', { class: 'wdm-wres', 'data-wres': w.id }),
          h('div', { class: 'wdm-wedit' }, field('Writes a second', rateIn),
            h('label', { class: 'check wdm-check' }, tx, h('span', null, 'In a transaction')),
            h('label', { class: 'check wdm-check' }, cond, h('span', null, 'Conditional')), rm)));
      });
      if (!(model.writes || []).length) writeList.appendChild(h('li', { class: 'small muted' }, 'No writes yet.'));
    }

    // ---- one-request calculator
    function renderCalc() {
      clear(calcBox);
      var c = st.calc;
      var kindSel = select(CALC, c.kind, { class: 'select', 'data-key': 'calc:kind' });
      var sizeIn = inp({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: String(c.size), 'data-key': 'calc:size' });
      var unitSel = select([['bytes', 'bytes'], ['KB', 'KB']], c.unit, { class: 'select', 'data-key': 'calc:unit' });
      var fromSel = h('select', { class: 'select', 'data-key': 'calc:from' });
      var gsiIn = inp({ type: 'number', min: '0', max: String(D.LIMITS.maxGsis), step: '1', inputmode: 'numeric', value: String(c.gsis), 'data-key': 'calc:gsis' });
      var entryIn = inp({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: String(c.entry), 'data-key': 'calc:entry' });
      var entryUnitSel = select([['bytes', 'bytes'], ['KB', 'KB']], c.entryUnit, { class: 'select', 'data-key': 'calc:entryunit' });
      var changeSel = select(CHANGE, c.change, { class: 'select', 'data-key': 'calc:change' });
      var out = h('div', { class: 'wdm-calcout', role: 'status' });
      var isWrite = c.kind === 'write' || c.kind === 'write-tx';
      var writeFields = h('div', { class: 'wdm-calcrow', hidden: !isWrite },
        field('GSI entries written', gsiIn, null, 'wdm-calc-n'), field('Index entry size', entryIn, null, 'wdm-calc-n'), field('Unit of the entry', entryUnitSel, null, 'wdm-calc-n'), field('Each index entry', changeSel, null, 'wdm-calc-req'));
      function compute() {
        var size = parseFloat(sizeIn.value), g = parseInt(gsiIn.value, 10), en = parseFloat(entryIn.value);
        var bad = !isFinite(size) || size < 0;
        sizeIn.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) return;
        c.size = size; c.unit = unitSel.value; c.kind = kindSel.value;
        c.gsis = isFinite(g) ? Math.max(0, Math.min(D.LIMITS.maxGsis, g)) : 0;
        c.entry = isFinite(en) && en >= 0 ? en : 0;
        c.entryUnit = entryUnitSel.value;
        c.change = changeSel.value;
        var entryBytes = c.entryUnit === 'KB' ? c.entry * 1024 : c.entry;
        var bytes = c.unit === 'KB' ? size * 1024 : size;
        var write = c.kind === 'write' || c.kind === 'write-tx';
        writeFields.hidden = !write;
        var req = write ? { kind: 'write', bytes: bytes, transactional: c.kind === 'write-tx', gsis: [] } : { kind: 'read', bytes: bytes, mode: c.kind.replace('read-', '') };
        for (var i = 0; write && i < c.gsis; i += 1) req.gsis.push({ entryBytes: entryBytes, change: c.change });
        var r = D.requestUnits(req);
        clear(out);
        var sz = D.fmt.bytes(Math.round(bytes));
        var lines = [];
        if (write) {
          var blocks = Math.max(1, Math.ceil(bytes / D.LIMITS.writeUnitBytes));
          lines.push(sz + ' rounds up to ' + blocks + ' KB: ' + blocks + ' × ' + (req.transactional ? '2 (prepare and commit)' : '1') + ' = ' + units(r.table) + ' write unit' + (r.table === 1 ? '' : 's') + ' for the table.');
          if (c.gsis) {
            var per = Math.max(1, Math.ceil(entryBytes / D.LIMITS.writeUnitBytes)) * (c.change === 'key' ? 2 : 1);
            lines.push(plural(c.gsis, 'GSI entry', 'GSI entries') + ' of ' + D.fmt.bytes(Math.round(entryBytes)) + ' (rounded up to whole KB): ' + units(per) + ' each' + (c.change === 'key' ? ' (a key change is a delete and a put)' : '') + ' = ' + units(r.index) + '.' +
              (req.transactional ? ' This modeller counts index writes once, even inside a transaction: a simplification.' : ''));
          }
        } else {
          var rb = Math.max(1, Math.ceil(bytes / D.LIMITS.readUnitBytes));
          var f = req.mode === 'strong' ? '1' : req.mode === 'transactional' ? '2' : '0.5';
          lines.push(sz + ' rounds up to ' + rb * 4 + ' KB: ' + rb + ' block' + (rb === 1 ? '' : 's') + ' of 4 KB × ' + f + ' (' + MODE_WORD[req.mode] + ') = ' + units(r.units) + ' read unit' + (r.units === 1 ? '' : 's') + '.');
          if (bytes === 0) lines.push('Even a read that finds nothing costs the minimum.');
        }
        add(out, [h('p', { class: 'wdm-calcbig' }, units(r.units) + ' ' + r.unitName + ' unit' + (r.units === 1 ? '' : 's')), lines.map(function (l) { return h('p', { class: 'small' }, l); }),
          r.notes.map(function (n2) { return h('p', { class: 'small wdm-bad' }, badge('Too big', 'badge-bad'), ' ', n2); })]);
      }
      [sizeIn, gsiIn, entryIn].forEach(function (x) { x.addEventListener('input', compute); });
      [kindSel, unitSel, entryUnitSel, changeSel].forEach(function (x) { x.addEventListener('change', compute); });
      fromSel.addEventListener('change', function () {
        if (!fromSel.value) return;
        sizeIn.value = fromSel.value;
        unitSel.value = 'bytes';
        compute();
      });
      calcBox.fromSel = fromSel;
      add(calcBox, [h('p', { class: 'small muted' }, 'A read of up to 4 KB costs one read unit when strongly consistent, half when eventually consistent and two in a transaction. A Query adds up the sizes of all the items it reads before rounding.'),
        h('div', { class: 'wdm-calcrow' }, field('Request', kindSel, null, 'wdm-calc-req'), field('Item size', sizeIn, null, 'wdm-calc-n'), field('Unit', unitSel, null, 'wdm-calc-n'), field('Or take a sample item', fromSel, null, 'wdm-calc-req')),
        writeFields, out]);
      compute();
    }
    function fillCalcFrom() {
      var sel = calcBox.fromSel;
      if (!sel || !a) return;
      clear(sel);
      sel.appendChild(h('option', { value: '' }, 'Choose an entity…'));
      (model.entities || []).forEach(function (e) {
        var list = a.data.byEntity[e.id] || [];
        if (!list.length) return;
        var avg = Math.round(list.reduce(function (t, it) { return t + (it._bytes || 0); }, 0) / list.length);
        sel.appendChild(h('option', { value: String(avg) }, (e.name || e.id) + ' (about ' + D.fmt.bytes(avg) + ')'));
      });
    }

    // ---------------------------------------------------------------- outputs
    function analyseNow() {
      clearTimeout(st.timer);
      a = D.analyse(model, { prices: prices });
      renderSummary();
      renderPatternResults();
      renderKeyOutputs();
      renderItems();
      drawSkew();
      renderWriteResults();
      fillCalcFrom();
      renderMoney();
      afterAnalysis();
    }
    function patternCounts() {
      var c = { GetItem: 0, Query: 0, Scan: 0, error: 0 };
      a.patterns.forEach(function (p) { if (p.error) c.error += 1; else c[p.op] = (c[p.op] || 0) + 1; });
      return c;
    }
    function hotKeys() { return a.skew.warnings; }
    function stat(label, value, sub) {
      return h('div', { class: 'wdm-stat' }, h('span', { class: 'wdm-stat-label' }, label), h('span', { class: 'wdm-stat-value' }, value), sub ? h('span', { class: 'wdm-stat-sub' }, sub) : null);
    }
    function goPattern(id) {
      selectTab('patterns', false);
      var card = patList.querySelector('[data-pid="' + id + '"] .wdm-patname');
      if (card) { card.focus(); if (typeof card.scrollIntoView === 'function') card.scrollIntoView({ block: 'nearest', behavior: Widgets.reducedMotion() ? 'auto' : 'smooth' }); }
    }
    function renderSummary() {
      clear(summaryEl);
      var c = patternCounts();
      var n = a.patterns.length;
      var peak = a.skew.peak, label = (a.skew.peakLabel || 'Peak').toLowerCase();
      var scanRcu = a.patterns.filter(function (p) { return p.op === 'Scan' && !p.error; }).reduce(function (t, p) { return t + p.perSec * (p.rcuProjected || p.rcu); }, 0);
      var hot = hotKeys();
      var busiest = null;
      a.skew.indexes.forEach(function (ix) { ix.rows.forEach(function (r) { if (!busiest || r.load > busiest.load) busiest = Object.assign({ index: ix.index }, r); }); });
      add(summaryEl, h('div', { class: 'wdm-stats' },
        stat('Access patterns', String(n), n ? [c.GetItem + ' GetItem', c.Query + ' Query', c.Scan + ' Scan'].concat(c.error ? [c.error + ' with errors'] : []).join(' · ') : 'none yet'),
        stat('Read units a second', units(a.totals.rcu), scanRcu > 0 ? 'Scans: ' + units(scanRcu) + ' of them, at the projected volume' : num(a.totals.rcuPeak, 0) + ' at the ' + label + ' (×' + num(peak, 1) + ')'),
        stat('Write units a second', units(a.totals.wcu), num(a.totals.wcuPeak, 0) + ' at the ' + label + ', with GSI writes'),
        stat('Hot partitions', String(hot.length), busiest ? 'busiest: ' + busiest.key + (busiest.index === 'table' ? '' : ' in ' + busiest.index) + ', ' + pct(busiest.load) + ' of one partition\'s limit' : 'no keyed traffic yet')));
      var errs = a.issues.filter(function (x) { return x.level === 'error'; }), warns = a.issues.filter(function (x) { return x.level !== 'error'; });
      if (errs.length || warns.length) {
        summaryEl.appendChild(h('ul', { class: 'wdm-issues' }, errs.concat(warns).map(function (x) {
          return h('li', { class: x.level === 'error' ? 'is-error' : 'is-warn' }, badge(x.level === 'error' ? 'Error' : 'Check', x.level === 'error' ? 'badge-bad' : 'badge-warn'), ' ', x.text);
        })));
      }
      var scans = a.patterns.filter(function (p) { return p.op === 'Scan' && !p.error; });
      if (scans.length) {
        summaryEl.appendChild(h('p', { class: 'wdm-scans' }, badge(scans.length === 1 ? '1 pattern needs a Scan' : scans.length + ' patterns need a Scan', 'badge-bad'), ' ',
          scans.map(function (p, i) {
            var b = h('button', { type: 'button', class: 'linklike', 'data-key': 'sum:scan:' + p.id }, p.name);
            b.addEventListener('click', function () { goPattern(p.id); });
            return [i ? ', ' : '', b];
          }), '. A Scan reads the whole table every time.'));
      }
      if (hot.length) {
        var go = h('button', { type: 'button', class: 'linklike', 'data-key': 'sum:hot' }, 'Show the partitions');
        go.addEventListener('click', function () { st.skewIndex = hot[0].index; skewIdxSel.value = st.skewIndex; selectTab('partitions', true); });
        summaryEl.appendChild(h('p', { class: 'wdm-hot' }, badge('Hot partition', 'badge-bad'), ' ', hot.map(function (w) { return w.key + (w.index === 'table' ? '' : ' (' + w.index + ')'); }).join(', '), ' would be throttled at the ' + label + '. ', go, '.'));
      }
      if (!scans.length && !hot.length && !errs.length && n) summaryEl.appendChild(h('p', { class: 'wdm-good' }, badge('No Scans', 'badge-ok'), ' Every access pattern is a GetItem or a Query, and no partition goes over its limit at the ' + label + '.'));
      if (presetId === 'checkpoint-new-patterns') {
        var news = model.patterns.filter(function (p) { return p.isNew; });
        var done = news.length && news.every(function (p) { var r = D.byId(a.patterns, p.id); return r && !r.error && r.op !== 'Scan'; }) && !errs.length;
        summaryEl.appendChild(h('p', { class: 'wdm-goal' }, badge(done ? 'Done' : 'Goal', done ? 'badge-ok' : 'badge-accent'), ' ',
          done ? 'Both new access patterns now run without a Scan. Compare your design with the model solution above.' : 'Make the two patterns marked New run as a Query or GetItem, without breaking the other six.'));
      }
    }
    function returnedTable(r, p) {
      var idx = r.index === 'table' || r.op === 'Scan' ? { pk: model.table.pk, sk: model.table.sk, isTable: true } : ((model.gsis || []).filter(function (g) { return g.name === r.index; })[0] || { pk: model.table.pk, sk: model.table.sk });
      var cols = [idx.pk].concat(idx.sk ? [idx.sk] : []);
      var capText = (r.itemsReturned > r.returned.length ? 'The first ' + r.returned.length + ' of ' + num(r.itemsReturned) + ' items returned' : plural(r.itemsReturned, 'item') + ' returned') +
        (r.op !== 'Scan' && r.index !== 'table' ? ', with only the attributes ' + r.index + ' projects' : '');
      return itemTable(r.returned, cols, { caption: capText, label: 'Items returned by ' + (p.name || p.id) });
    }
    function renderPatternResults() {
      (model.patterns || []).forEach(function (p) {
        var box = patList.querySelector('[data-pres="' + p.id + '"]');
        if (!box) return;
        var r = D.byId(a.patterns, p.id);
        var li = box.parentNode;
        clear(box);
        var nameEl = h('h3', { class: 'wdm-patname', tabindex: '-1' }, r ? r.name || p.id : p.name || p.id);
        if (!r || r.error) {
          li.className = 'wdm-pat is-error';
          add(box, [h('div', { class: 'wdm-pathead' }, nameEl, badge('Not run', 'badge-warn')), h('p', { class: 'small' }, (r && r.error) || 'This pattern could not be planned.')]);
          return;
        }
        li.className = 'wdm-pat' + (r.op === 'Scan' ? ' is-scan' : '');
        var where = r.op === 'Scan' ? 'reads the whole table' : 'on ' + (r.index === 'table' ? 'the table' : r.index);
        add(box, [
          h('div', { class: 'wdm-pathead' }, nameEl, p.isNew ? badge('New', 'badge-accent') : null, h('span', { class: 'badge wdm-op ' + OP_BADGE[r.op] }, r.op), h('span', { class: 'wdm-where' }, where)),
          h('p', { class: 'wdm-patmeta small' }, entityName(model, r.entity) + ' · ' + MODE_WORD[r.consistency] + ' · ' + rate(r.perSec) + ' calls a second'),
          h('p', { class: 'wdm-units' }, h('strong', null, units(r.rcu) + ' read unit' + (r.rcu === 1 ? '' : 's') + ' per call'), ' · ' + units(r.rcu * r.perSec) + ' a second · reads ' + plural(r.itemsRead, 'item') + ', returns ' + num(r.itemsReturned)),
          h('pre', { class: 'wdm-req' }, r.request),
          r.flags.length ? h('p', { class: 'wdm-flags' }, r.flags.map(function (f) { var x = FLAGS[f]; return x ? [badge(x[1], x[0]), ' '] : null; })) : null
        ]);
        // the planning steps: open by default only when something needs attention
        var wk = 'pat:' + p.id + ':why';
        var dflt = r.op === 'Scan' || r.flags.length > 0;
        var why = h('details', { class: 'wdm-why', open: Object.prototype.hasOwnProperty.call(st.open, wk) ? st.open[wk] : dflt });
        why.addEventListener('toggle', function () { if (why.open !== dflt) st.open[wk] = why.open; else delete st.open[wk]; });
        why.appendChild(h('summary', { 'data-key': wk }, 'How it is planned (' + plural(r.steps.length, 'step') + ')'));
        why.appendChild(h('ol', { class: 'wdm-steps small' }, r.steps.map(function (t) { return h('li', null, t); })));
        if (r.candidates && r.candidates.length > 1) {
          why.appendChild(h('p', { class: 'small muted wdm-cands' }, 'Ways to answer it: ' + r.candidates.map(function (c) {
            return (c.index === 'table' ? 'the table' : c.index) + ' (' + units(c.rcu) + ' read units, ' + plural(c.read, 'item') + ' read' + (c.filters ? ', ' + plural(c.filters, 'filter') : '') + (c.fetch ? ', ' + plural(c.fetch, 'attribute') + ' not projected' : '') + ')' + (c.chosen ? ', chosen' : '');
          }).join('; ') + '.'));
        }
        box.appendChild(why);
        var dk = 'pat:' + p.id + ':items';
        var det = h('details', { class: 'wdm-items', open: !!st.open[dk] });
        det.addEventListener('toggle', function () { st.open[dk] = det.open; });
        det.appendChild(h('summary', { 'data-key': dk }, 'Items returned (' + num(r.itemsReturned) + ')'));
        det.appendChild(r.returned.length ? returnedTable(r, p) : h('p', { class: 'small muted' }, 'No sample item matches these conditions.'));
        box.appendChild(det);
      });
    }
    function renderKeyOutputs() {
      (model.gsis || []).forEach(function (g) {
        var el = keysBody.querySelector('[data-gstat="' + g.name + '"]');
        var ix = a.indexes.filter(function (x) { return x.name === g.name; })[0];
        if (!el || !ix) return;
        var sparse = (model.entities || []).some(function (e) { return e.sparse && e.sparse[g.name]; });
        el.textContent = 'Holds ' + num(ix.entries) + ' of ' + num(a.sample.items.length) + ' sample items (' + D.fmt.bytes(ix.bytes) + ')' + (sparse ? '; sparse for some entities.' : '.');
      });
      (model.entities || []).forEach(function (e) {
        var list = a.data.byEntity[e.id] || [];
        var first = list[0] || null;
        keySlots(model).forEach(function (slot) {
          var ex = keysBody.querySelector('[data-ex="' + e.id + '|' + slot.attr + '"]');
          if (!ex) return;
          var tpl = e.keys && e.keys[slot.attr];
          if (!tpl) { ex.textContent = slot.gsi ? '' : 'Needed: every item needs its ' + slot.label + '.'; ex.className = 'wdm-ex small' + (slot.gsi ? ' muted' : ' wdm-bad'); return; }
          var withKey = list.filter(function (it) { return it[slot.attr] != null; })[0];
          ex.textContent = withKey ? 'Example: ' + withKey[slot.attr] : (slot.gsi ? 'No sample item has this key (sparse or incomplete).' : '');
          ex.className = 'wdm-ex small muted';
        });
        var stEl = keysBody.querySelector('[data-estat="' + e.id + '"]');
        if (!stEl) return;
        clear(stEl);
        var mine = a.issues.filter(function (x) { return x.where === 'entity:' + e.id; });
        add(stEl, [h('p', null, plural(list.length, 'sample item') + (first ? ', about ' + D.fmt.bytes(Math.round(list.reduce(function (t, it) { return t + (it._bytes || 0); }, 0) / list.length)) + ' each' : '') + '.'),
          mine.length ? h('ul', { class: 'wdm-issues' }, mine.map(function (x) { return h('li', { class: x.level === 'error' ? 'is-error' : 'is-warn' }, badge(x.level === 'error' ? 'Error' : 'Check', x.level === 'error' ? 'badge-bad' : 'badge-warn'), ' ', x.text); })) : null]);
      });
    }
    function renderItems() {
      if (!a) return;
      var ixInfo = a.indexes.filter(function (x) { return x.name === st.itemsIndex; })[0] || a.indexes[0];
      var entries = a.data.indexes[ixInfo.name] || [];
      var counts = {}, keys = [];
      entries.forEach(function (e) { var k = String(e[ixInfo.pk]); if (!counts[k]) { counts[k] = 0; keys.push(k); } counts[k] += 1; });
      var top = keys.slice().sort(function (x, y) { return counts[y] - counts[x] || (x < y ? -1 : x > y ? 1 : 0); }).slice(0, 60);
      clear(itemsPartSel);
      itemsPartSel.appendChild(h('option', { value: '' }, 'All (' + plural(keys.length, 'value') + ')'));
      top.forEach(function (k) { itemsPartSel.appendChild(h('option', { value: k }, k + ' (' + plural(counts[k], 'item') + ')')); });
      if (st.itemsPart && !counts[st.itemsPart]) st.itemsPart = '';
      itemsPartSel.value = st.itemsPart;
      var countsText = Object.keys(a.sample.counts).map(function (id) { return plural(a.sample.counts[id], String(entityName(model, id) || id).toLowerCase().replace(/ items?$/, '') + ' item'); });
      countsText = countsText.length > 1 ? countsText.slice(0, -1).join(', ') + ' and ' + countsText[countsText.length - 1] : countsText.join('');
      clear(itemsInfo);
      add(itemsInfo, a.sample.items.length ? [h('strong', null, num(a.sample.items.length) + ' sample items'), ' (' + D.fmt.bytes(a.sample.bytes) + ') generated from fictional KiranaLoop data and your key templates: ' + countsText + '. ' +
        (ixInfo.name === 'table' ? 'They are sorted as DynamoDB stores them: by partition key value, then by sort key.' : ixInfo.name + ' holds ' + num(entries.length) + ' of them, with ' + (ixInfo.projection === 'ALL' ? 'every attribute' : ixInfo.projection === 'KEYS_ONLY' ? 'only the keys' : 'the keys plus ' + (ixInfo.include || []).join(', ')) + '.')]
        : 'No sample items yet: add an entity with key templates in Keys and indexes.');
      clear(itemsTable);
      var list = st.itemsPart ? entries.filter(function (e) { return String(e[ixInfo.pk]) === st.itemsPart; }) : entries;
      if (!list.length) { itemsTable.appendChild(h('p', { class: 'small muted' }, 'This index holds no items.')); return; }
      var cols = [ixInfo.pk].concat(ixInfo.sk ? [ixInfo.sk] : []);
      itemsTable.appendChild(itemTable(list.slice(0, st.itemsShown), cols, {
        caption: 'Showing ' + num(Math.min(st.itemsShown, list.length)) + ' of ' + plural(list.length, 'item') + (st.itemsPart ? ' with ' + ixInfo.pk + ' = ' + st.itemsPart : '') + '. Scroll sideways for every attribute.',
        label: 'Sample items in ' + (ixInfo.name === 'table' ? 'the table' : ixInfo.name), cls: 'wdm-itemstw',
        entity: function (e) { return entityName(model, e._entity); }, size: true }));
      if (list.length > st.itemsShown) {
        var more = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'items:more' }, 'Show ' + Math.min(40, list.length - st.itemsShown) + ' more');
        more.addEventListener('click', function () { st.itemsShown += 40; renderItems(); var b = itemsTable.querySelector('[data-key="items:more"]'); (b || itemsTable.querySelector('.table-wrap')).focus(); });
        itemsTable.appendChild(h('div', { class: 'row' }, more));
      }
    }

    // ---- partition load histogram (SVG)
    function drawSkew() {
      if (!a || st.tab !== 'partitions') return;
      var W = Math.floor(skewBox.clientWidth || 0) || st.lastW || 640;
      W = Math.max(240, W);
      st.lastW = W;
      clear(skewBox);
      var ix = a.skew.indexes.filter(function (x) { return x.index === st.skewIndex; })[0] || a.skew.indexes[0];
      var label = (a.skew.peakLabel || 'Peak').toLowerCase();
      var family = getComputedStyle(root).fontFamily || 'sans-serif';
      var idxName = ix.index === 'table' ? 'the table' : ix.index;
      skewBox.appendChild(h('h3', { class: 'wdm-h' }, 'Load on the busiest partitions of ' + idxName + ' at the ' + label + ' (×' + num(a.skew.peak, 1) + ')'));
      if (ix.rows.length) skewBox.appendChild(loadChart(ix, W, family, label));
      else skewBox.appendChild(h('p', { class: 'small muted' }, 'No access pattern or write targets a repeated partition key value in ' + idxName + '.'));
      if (ix.spreads.length) {
        skewBox.appendChild(h('p', { class: 'small wdm-spread' }, badge('Spread out', 'badge-ok'), ' Every ' + ix.pkAttr + ' value here is unique (one per item), so this traffic spreads over millions of partition key values: ' +
          ix.spreads.map(function (sp) { return sp.source + ' (' + rate(sp.rate) + ' ' + sp.kind + ' units a second)'; }).join(', ') + '.'));
      }
      var warns = a.skew.warnings.filter(function (w) { return w.index === ix.index; });
      if (warns.length) skewBox.appendChild(h('ul', { class: 'wdm-issues' }, warns.map(function (w) { return h('li', { class: 'is-error' }, badge('Throttled', 'badge-bad'), ' ', w.text); })));
      if (a.skew.scans.length && ix.index === 'table') {
        skewBox.appendChild(h('p', { class: 'small wdm-bad' }, badge('Scan', 'badge-bad'), ' A Scan reads every partition. At the ' + label + ' ' +
          a.skew.scans.map(function (x) { return x.name + ' would read ' + num(x.rcuPerSec, 0) + ' read units a second'; }).join(', and ') + ', spread over the whole table. No table should depend on that.'));
      }
      skewBox.appendChild(h('h3', { class: 'wdm-h' }, 'Sample items per partition key value in ' + idxName));
      if (ix.items.length) skewBox.appendChild(itemsChart(ix, W, family));
      else skewBox.appendChild(h('p', { class: 'small muted' }, 'No sample items in ' + idxName + '.'));
      skewBox.appendChild(h('p', { class: 'small muted' }, plural(ix.keys, 'partition key value') + ' in the sample' + (ix.keys > ix.items.length ? '; the chart shows the ' + ix.items.length + ' with the most items' : '') + '. Items and traffic can be skewed differently: one value can hold most items while another takes most writes.'));
      var col = a.skew.collection;
      if (col && col.key && ix.index === 'table') {
        skewBox.appendChild(h('p', { class: 'small' }, 'Largest item collection (all the items that share one partition key value) at full scale: ' + col.key + ', about ' + D.fmt.bytes(col.bytes) + '. ' +
          (col.overLsi ? 'That is above the 10 GB limit for tables with a local secondary index.' : 'The 10 GB limit applies only to tables with a local secondary index.')));
      }
    }
    function chartFrame(W, H, title, desc) {
      var tid = uid('ct'), did = uid('cd');
      var svg = s('svg', { class: 'wdm-svg', viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-labelledby': tid + ' ' + did, focusable: 'false' });
      svg.appendChild(s('title', { id: tid }, title));
      svg.appendChild(s('desc', { id: did }, desc));
      return svg;
    }
    function hatch(svg, id, cls) {
      svg.appendChild(s('defs', null, s('pattern', { id: id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
        s('rect', { width: 6, height: 6, class: cls + '-bg' }), s('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: cls + '-line' }))));
    }
    function loadChart(ix, W, family, label) {
      var L = D.LIMITS;
      var PX = 12.5, SUB = 12, LH = 16, BAR = 10, PAD = 8;
      var maxShare = 0;
      ix.rows.forEach(function (r) { maxShare = Math.max(maxShare, r.wcu / L.partitionWcu, r.rcu / L.partitionRcu); });
      var xMax = Math.max(1.2, maxShare * 1.08);
      var step = xMax <= 1.5 ? 0.25 : xMax <= 3 ? 0.5 : xMax <= 6 ? 1 : Math.ceil(xMax / 5);
      var x0 = PAD, x1 = W - PAD - 2, span = x1 - x0;
      function X(f) { return x0 + span * Math.min(f, xMax) / xMax; }
      var rows = ix.rows.map(function (r) {
        var key = r.typical ? r.key + ' (typical: each of ' + num(r.count) + ' other values)' : r.key;
        var detail = (r.hot ? 'Over the limit. ' : '') + 'Writes ' + rate(r.wcu) + ' a second (' + pct(r.wcu / L.partitionWcu) + ' of ' + num(L.partitionWcu) + '), reads ' + rate(r.rcu) + ' a second (' + pct(r.rcu / L.partitionRcu) + ' of ' + num(L.partitionRcu) + ').';
        return { r: r, key: wrap(key, span, PX, 700, family), detail: wrap(detail, span, SUB, 400, family) };
      });
      var top = 30, y = top;
      rows.forEach(function (row) { row.y = y; y += (row.key.length + row.detail.length) * LH + 2 * BAR + 4 + 14; });
      var H = y + 26;
      var desc = 'Horizontal bars for the ' + rows.length + ' busiest partition key values of ' + (ix.index === 'table' ? 'the table' : ix.index) + ' at the ' + label + ', as a share of one partition\'s limit (' + num(L.partitionWcu) + ' write units and ' + num(L.partitionRcu) + ' read units a second). ' +
        rows.map(function (row) { return row.r.key + (row.r.typical ? ' (a typical value)' : '') + ': writes ' + rate(row.r.wcu) + ', reads ' + rate(row.r.rcu) + ' a second' + (row.r.hot ? ', over the limit' : ''); }).join('; ') + '.';
      var svg = chartFrame(W, H, 'Partition load at the ' + label, desc);
      var hid = uid('hatch');
      hatch(svg, hid, 'wdm-hatch');
      // grid and axis
      for (var f = 0; f <= xMax + 1e-9; f += step) {
        var gx = X(f);
        svg.appendChild(s('line', { x1: gx, y1: top - 6, x2: gx, y2: H - 22, class: 'wdm-gline' }));
        svg.appendChild(s('text', { x: gx, y: H - 8, class: 'wdm-tick', 'text-anchor': f === 0 ? 'start' : 'middle' }, num(f * 100, 0) + '%'));
      }
      var lx = X(1);
      svg.appendChild(s('line', { x1: lx, y1: top - 10, x2: lx, y2: H - 22, class: 'wdm-limit' }));
      var limTxt = 'limit of one partition';
      var lw = textW(limTxt, SUB, 600, family);
      svg.appendChild(s('text', { x: lx + lw + 6 > W ? lx - 4 : lx + 4, y: 14, class: 'wdm-limtext', 'text-anchor': lx + lw + 6 > W ? 'end' : 'start' }, limTxt));
      rows.forEach(function (row) {
        var r = row.r, yy = row.y;
        var g = s('g', { class: 'wdm-row' + (r.hot ? ' is-hot' : '') });
        g.appendChild(s('title', null, r.key + ': writes ' + rate(r.wcu) + ', reads ' + rate(r.rcu) + ' a second at the peak'));
        row.key.forEach(function (t) { yy += LH; g.appendChild(s('text', { x: x0, y: yy - 4, class: 'wdm-key' }, t)); });
        row.detail.forEach(function (t) { yy += LH; g.appendChild(s('text', { x: x0, y: yy - 4, class: 'wdm-detail' + (r.hot ? ' is-hot' : '') }, t)); });
        var ww = r.wcu > 0 ? Math.max(2, X(r.wcu / L.partitionWcu) - x0) : 0, rw = r.rcu > 0 ? Math.max(2, X(r.rcu / L.partitionRcu) - x0) : 0;
        g.appendChild(s('rect', { x: x0, y: yy + 2, width: ww, height: BAR, rx: 2, class: 'wdm-bar-w' + (r.wcu > L.partitionWcu ? ' is-hot' : '') }));
        g.appendChild(s('rect', { x: x0, y: yy + 4 + BAR, width: rw, height: BAR, rx: 2, class: 'wdm-bar-r' + (r.rcu > L.partitionRcu ? ' is-hot' : ''), fill: 'url(#' + hid + ')' }));
        svg.appendChild(g);
      });
      var legend = h('p', { class: 'wdm-legend small' },
        h('span', { class: 'wdm-lg' }, h('span', { class: 'wdm-sw wdm-sw-w', 'aria-hidden': 'true' }), 'Writes: the upper bar'),
        h('span', { class: 'wdm-lg' }, h('span', { class: 'wdm-sw wdm-sw-r', 'aria-hidden': 'true' }), 'Reads: the lower, striped bar'),
        h('span', { class: 'wdm-lg' }, h('span', { class: 'wdm-sw wdm-sw-l', 'aria-hidden': 'true' }), 'Dashed line: 100%, that is ' + num(L.partitionWcu) + ' write units or ' + num(L.partitionRcu) + ' read units a second'));
      return h('div', { class: 'wdm-chart' }, svg, legend);
    }
    function itemsChart(ix, W, family) {
      var PX = 12.5, LH = 16, BAR = 10, PAD = 8;
      var max = ix.items.reduce(function (m, x) { return Math.max(m, x.count); }, 1);
      var x0 = PAD, span = W - 2 * PAD - 2;
      var rows = ix.items.map(function (it) { return { it: it, lines: wrap(it.key + ': ' + plural(it.count, 'item') + ', ' + D.fmt.bytes(it.bytes), span, PX, 600, family) }; });
      var y = 6;
      rows.forEach(function (row) { row.y = y; y += row.lines.length * LH + BAR + 12; });
      var H = y + 4;
      var svg = chartFrame(W, H, 'Sample items per partition key value', 'Horizontal bars, longest for the value with the most sample items: ' + rows.map(function (row) { return row.it.key + ' ' + plural(row.it.count, 'item'); }).join(', ') + '.');
      rows.forEach(function (row) {
        var yy = row.y;
        row.lines.forEach(function (t) { yy += LH; svg.appendChild(s('text', { x: x0, y: yy - 4, class: 'wdm-key wdm-key-sm' }, t)); });
        svg.appendChild(s('rect', { x: x0, y: yy + 1, width: Math.max(2, span * row.it.count / max), height: BAR, rx: 2, class: 'wdm-bar-n' }));
      });
      return h('div', { class: 'wdm-chart' }, svg);
    }

    // ---- writes, money
    function renderWriteResults() {
      (model.writes || []).forEach(function (w) {
        var box = writeList.querySelector('[data-wres="' + w.id + '"]');
        var r = D.byId(a.writes, w.id);
        if (!box) return;
        clear(box);
        if (!r || r.error) { add(box, [h('p', { class: 'wdm-wname' }, h('strong', null, w.name || w.id), ' ', badge('Not run', 'badge-warn')), h('p', { class: 'small' }, (r && r.error) || 'No sample items for this write.')]); return; }
        var parts = ['table ' + units(r.table)];
        Object.keys(r.gsi || {}).forEach(function (g) { if (r.gsi[g]) parts.push(g + ' ' + units(r.gsi[g])); });
        add(box, [
          h('p', { class: 'wdm-wname' }, h('strong', null, r.name), ' ', badge(r.op === 'put' ? 'PutItem' : 'UpdateItem', 'badge-info'), r.transactional ? [' ', badge('Transaction', 'badge-muted')] : null,
            r.flags.indexOf('key-change') >= 0 ? [' ', badge('Key change: delete and put', 'badge-warn')] : null, r.flags.indexOf('amplified') >= 0 ? [' ', badge('GSI writes', 'badge-muted')] : null),
          h('p', { class: 'wdm-units' }, h('strong', null, units(r.wcu) + ' write units per request'), ' (' + parts.join(' + ') + ') · ' + units(r.wcu * r.perSec) + ' a second · ' + units(r.wcu * r.perSec * a.skew.peak) + ' at the peak'),
          h('ol', { class: 'wdm-steps small' }, r.steps.map(function (t) { return h('li', null, t); }))]);
      });
    }
    function priceLine(id) {
      var p = prices[id];
      if (!p) return null;
      return h('li', null, (p.label || id) + ': USD ' + String(p.usd) + ' ' + (p.unit || '') + ' (' + (p.region || 'ap-south-1') + ', checked on ' + (p.checked || facts.checkedOn || 'unknown') + ', ', p.url ? link(p.url, 'pricing') : 'no link', ')');
    }
    function renderMoney() {
      clear(moneyBox);
      var m = a.money;
      if (!m) { moneyBox.appendChild(h('p', { class: 'small' }, badge('Not available', 'badge-warn'), ' The DynamoDB on-demand prices are not in this build, so there is no estimate.')); return; }
      var tb = h('tbody',
        null,
        h('tr', null, h('th', { scope: 'row' }, 'Reads'), h('td', { class: 'num wdm-amt' }, big(m.readUnits) + ' read request units'), h('td', { class: 'num' }, usd(m.readUsd))),
        h('tr', null, h('th', { scope: 'row' }, 'Writes'), h('td', { class: 'num wdm-amt' }, big(m.writeUnits) + ' write request units'), h('td', { class: 'num' }, usd(m.writeUsd))),
        h('tr', null, h('th', { scope: 'row' }, 'Storage'), h('td', { class: 'num wdm-amt' }, num(m.tableGb + m.gsiGb, m.tableGb + m.gsiGb < 10 ? 2 : 1) + ' GB (table ' + num(m.tableGb, 1) + ', GSIs ' + num(m.gsiGb, 1) + ')'), h('td', { class: 'num' }, m.storageUsd == null ? 'no price' : usd(m.storageUsd))),
        h('tr', { class: 'wdm-total' }, h('th', { scope: 'row' }, 'Total a month'), h('td', null, ''), h('td', { class: 'num' }, usd(m.totalUsd))));
      var scanShare = 0;
      a.patterns.forEach(function (p) { if (p.op === 'Scan' && !p.error) scanShare += p.perSec * (p.rcuProjected || p.rcu); });
      add(moneyBox, [
        h('p', { class: 'small muted' }, 'On-demand list prices, assuming the average rates (not the peak) run for 30 days at the full projected size of ' + num(a.scale.items) + ' items. Storage counts the item sizes plus 100 bytes of overhead for every item and every index entry. Free tier, backups and streams are not included.'),
        h('div', { class: 'table-wrap wdm-tw', tabindex: '0', role: 'region', 'aria-label': 'Monthly on-demand estimate' },
          h('table', { class: 'tbl wdm-tbl' }, h('caption', null, 'Monthly estimate for ' + (model.table.name || 'the table')),
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Item'), h('th', { scope: 'col', class: 'num' }, 'Amount'), h('th', { scope: 'col', class: 'num' }, 'Cost'))), tb)),
        scanShare > 0 && a.totals.rcu > 0 ? h('p', { class: 'small wdm-bad' }, badge('Scans', 'badge-bad'), ' ' + pct(scanShare / a.totals.rcu) + ' of the read units come from Scans. Fix the patterns that need a Scan before you look at anything else.') : null,
        h('ul', { class: 'small muted wdm-prices' }, m.ids.map(priceLine))]);
    }

    // ---- summary, events, announcements
    function afterAnalysis() {
      var c = patternCounts();
      var errs = a.issues.filter(function (x) { return x.level === 'error'; }).length;
      var hot = hotKeys().length;
      clearTimeout(st.sayTimer);
      st.sayTimer = setTimeout(function () {
        live.textContent = a.patterns.length ? plural(a.patterns.length, 'access pattern') + ': ' + c.GetItem + ' GetItem, ' + c.Query + ' Query, ' + c.Scan + ' Scan' + (c.error ? ', ' + c.error + ' not run' : '') + '. ' +
          (hot ? plural(hot, 'hot partition') + '. ' : '') + (errs ? plural(errs, 'error') + ' to fix.' : '') : 'No access patterns yet.';
      }, 700);
      clearTimeout(st.evTimer);
      st.evTimer = setTimeout(function () { onEvent({ type: 'analyse', preset: presetId, patterns: a.patterns.length, scans: c.Scan, hot: hot, errors: errs }); }, 700);
      var clean = !errs && !c.Scan && !c.error && !hot && a.patterns.length > 0;
      if (presetId === 'checkpoint-new-patterns') {
        var news = model.patterns.filter(function (p) { return p.isNew; });
        var done = news.length && news.every(function (p) { var r = D.byId(a.patterns, p.id); return r && !r.error && r.op !== 'Scan'; }) && !errs;
        if (done && !st.solved) { st.solved = true; onEvent({ type: 'solved', preset: presetId }); }
      } else if (st.startBad && clean && !st.fixed) {
        st.fixed = true;
        onEvent({ type: 'fixed', preset: presetId });
      }
    }

    // ---------------------------------------------------------------- presets, reset, the model solution
    function renderHeader() {
      titleEl.textContent = model.title;
      introEl.textContent = model.intro || '';
      root.setAttribute('aria-label', 'DynamoDB access-pattern modeller: ' + model.title);
      clear(solutionEl);
      solutionEl.hidden = !model.solution;
      if (!model.solution) return;
      var sid = uid('sol');
      var body = h('div', { id: sid, class: 'wdm-solbody', hidden: !st.solutionShown }, h('p', null, h('strong', null, 'Model solution. '), model.solution.text));
      var showBtn = h('button', { type: 'button', class: 'btn btn-sm', 'aria-expanded': st.solutionShown ? 'true' : 'false', 'aria-controls': sid, 'data-key': 'sol:show' }, st.solutionShown ? 'Hide the model solution' : 'Show the model solution');
      var applyBtn = h('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-key': 'sol:apply' }, 'Apply the model solution');
      showBtn.addEventListener('click', function () {
        st.solutionShown = !st.solutionShown;
        body.hidden = !st.solutionShown;
        showBtn.setAttribute('aria-expanded', st.solutionShown ? 'true' : 'false');
        showBtn.textContent = st.solutionShown ? 'Hide the model solution' : 'Show the model solution';
      });
      applyBtn.addEventListener('click', function () {
        var solved = D.solve(model);
        if (!solved) return;
        model = solved;
        st.solutionShown = true;
        note('Applied the model solution. Compare it with your own design; Reset brings the starting model back.');
        renderHeader();
        structural('sol:apply');
      });
      body.appendChild(h('div', { class: 'row' }, applyBtn));
      add(solutionEl, [h('p', { class: 'small' }, badge('Checkpoint', 'badge-accent'), ' Try it yourself first: change the keys or add a GSI, then compare.'), h('div', { class: 'row' }, showBtn), body]);
    }
    function load(id, msg) {
      presetId = id;
      model = D.preset(id);
      st.solutionShown = false; st.solved = false; st.fixed = false; st.open = {}; st.itemsPart = ''; st.itemsShown = 40;
      st.skewIndex = 'table'; st.itemsIndex = 'table'; st.startBad = false;
      renderHeader();
      renderInputs();
      analyseNow();
      st.startBad = a.patterns.some(function (p) { return p.op === 'Scan'; }) || a.skew.warnings.length > 0;
      if (msg) note(msg);
    }
    presetSel.addEventListener('change', function () {
      load(presetSel.value, '');
      note('Loaded "' + model.title + '".');
      selectTab(presetSel.value === 'blank' ? 'keys' : st.tab, false);
    });
    resetBtn.addEventListener('click', function () { load(presetId, 'Reset to the preset.'); });

    // ---------------------------------------------------------------- start
    load(presetId, '');
    selectTab(presetId === 'blank' ? 'keys' : 'patterns', false);
    clearTimeout(st.sayTimer);
    live.textContent = '';
    if (typeof ResizeObserver !== 'undefined') {
      var lastW = 0;
      ro = new ResizeObserver(function () {
        var w = Math.floor(skewBox.clientWidth || 0);
        if (w && Math.abs(w - lastW) > 8 && st.tab === 'partitions') { lastW = w; clearTimeout(st.roTimer); st.roTimer = setTimeout(drawSkew, 120); }
      });
      ro.observe(skewBox);
    }
    return {
      destroy: function () {
        clearTimeout(st.timer); clearTimeout(st.sayTimer); clearTimeout(st.evTimer); clearTimeout(st.roTimer); clearTimeout(st.structTimer);
        if (ro) ro.disconnect();
      }
    };
  }

  Widgets.define('ddb-modeller', { title: 'DynamoDB access-pattern modeller', mount: mount });
})();
