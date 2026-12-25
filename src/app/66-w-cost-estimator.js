/* UI for the 'cost-estimator' widget (A8 item 4): resource lines with labelled inputs (or the scenario inputs of
   'nat-vs-endpoints' and 'orders-per-1000'), the monthly cost, the cost per hour, the cost of leaving it running for a
   day, a week and a month against the remaining Free plan credits, a per-line breakdown with each price's Region,
   "checked on" date and official pricing link, and CSV / Markdown export. Nothing animates.
   Prices come from COURSE.facts.prices at run time (opts.prices and opts.facts override them, for the harness).
   Logic: src/widgets/cost.js (global CostCalc). Styles: src/styles/66-w-cost-estimator.css (all under .w-cost-estimator). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof CostCalc === 'undefined') return;
  var C = CostCalc;

  var seq = 0;
  function uid(p) { seq += 1; return 'wce-' + p + '-' + seq; }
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
  function usd(v) { return typeof Tokens !== 'undefined' && Tokens.formatUsd ? Tokens.formatUsd(v) : C.formatUsd(v); }
  function link(url, text) { return h('a', { href: url, target: '_blank', rel: 'noopener' }, text); }
  function days(n) { return n < 1 ? 'less than a day' : n < 2 ? 'about a day' : 'about ' + Math.floor(n) + ' days'; }

  function mount(hostEl, opts) {
    opts = opts || {};
    var presetId = C.presets.indexOf(opts.preset) >= 0 ? opts.preset : 'left-running';
    var model = C.preset(presetId);
    var facts = opts.facts || (typeof COURSE !== 'undefined' && COURSE && COURSE.facts) || {};
    var prices = opts.prices || facts.prices || {};
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};
    var cf = C.creditFacts(facts);
    var st = { credits: cf.atSignup, est: null, sayTimer: 0, evTimer: 0 };
    if (model.kind === 'nat') model.scenario.flows = JSON.parse(JSON.stringify(C.NAT_FLOWS));
    var startTotal = C.estimateModel(model, prices).monthly.total;

    var root = h('div', { class: 'w-cost-estimator', role: 'group', 'aria-label': 'Cost estimator: ' + model.title });
    hostEl.appendChild(root);
    var checked = facts.checkedOn ? ' Prices for ' + (facts.region || 'ap-south-1') + ', checked on ' + facts.checkedOn + ', unless a line says otherwise.' : '';
    root.appendChild(h('div', { class: 'wce-head' },
      h('div', { class: 'row' }, h('strong', { class: 'wce-title' }, model.title), h('span', { class: 'badge badge-ok' }, 'Real arithmetic')),
      h('p', { class: 'wce-intro small' }, model.intro),
      h('p', { class: 'wce-note small' }, 'On-demand list prices from the course price table, before free allowances and credits.' + checked)));

    var inputsEl = h('div', { class: 'wce-inputs' });
    var sumEl = h('div', { class: 'wce-summary' });
    var leftEl = h('div', { class: 'wce-left' });
    var bdEl = h('div', { class: 'wce-bdbody' });
    var live = h('p', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });
    root.appendChild(inputsEl);
    root.appendChild(h('div', { class: 'wce-totals' }, sumEl));
    if (model.kind !== 'unit') root.appendChild(leftEl);
    var bdHead = h('h3', { class: 'wce-h', id: uid('bh') }, 'Breakdown');
    root.appendChild(h('div', { class: 'wce-breakdown' }, bdHead, bdEl));

    // ---- export
    var exStatus = h('span', { class: 'small muted wce-exstatus', role: 'status', 'aria-live': 'polite' });
    var mdBox = h('textarea', { class: 'textarea wce-mdout', readonly: true, rows: 6, 'aria-label': 'Markdown table to copy', hidden: true });
    function fileName() { return 'kiranaloop-cost-' + presetId + '.csv'; }
    var csvBtn = h('button', { type: 'button', class: 'btn btn-sm' }, 'Download CSV');
    csvBtn.addEventListener('click', function () {
      var csv = C.toCsv(st.est, { credits: model.kind === 'unit' ? undefined : st.credits });
      try {
        var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        var a = h('a', { href: url, download: fileName(), hidden: true });
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
        exStatus.textContent = 'Saved ' + fileName() + '.';
      } catch (e) { exStatus.textContent = 'The download did not start: ' + (e && e.message || e); }
      onEvent({ type: 'export', format: 'csv', preset: presetId });
    });
    var mdBtn = h('button', { type: 'button', class: 'btn btn-sm' }, 'Copy Markdown table');
    mdBtn.addEventListener('click', function () {
      var text = C.toMarkdown(st.est, { title: model.title, credits: model.kind === 'unit' ? undefined : st.credits });
      function fallback() {
        mdBox.value = text;
        mdBox.hidden = false;
        mdBox.focus();
        mdBox.select();
        exStatus.textContent = 'Copying is blocked here: the table is selected below, press Ctrl+C (or Cmd+C).';
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { mdBox.hidden = true; exStatus.textContent = 'Copied the Markdown table.'; }, fallback);
      } else fallback();
      onEvent({ type: 'export', format: 'markdown', preset: presetId });
    });
    root.appendChild(h('div', { class: 'wce-export' }, h('div', { class: 'row' }, csvBtn, mdBtn, exStatus), mdBox));
    root.appendChild(live);

    // ---- inputs: shared field builder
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
        return h('div', { class: 'field wce-bool' }, h('label', { for: id }, ctl, h('span', null, f.label)));
      } else {
        ctl = h('input', { class: 'input input-sm', id: id, type: 'number', inputmode: 'decimal', min: '0', step: String(f.step === undefined ? 'any' : f.step), value: String(q[f.key]) });
        ctl.addEventListener('input', function () {
          var v = parseFloat(ctl.value);
          var bad = ctl.value.trim() === '' || !isFinite(v) || v < 0;
          ctl.setAttribute('aria-invalid', bad ? 'true' : 'false');
          onChange(bad ? 0 : v);
        });
      }
      var hint = null;
      if (f.hint) { hint = h('p', { class: 'hint', id: id + '-h' }, f.hint); ctl.setAttribute('aria-describedby', id + '-h'); }
      return h('div', { class: 'field' }, h('label', { for: id }, f.label), ctl, hint);
    }
    function toggle(label, on, set) {
      var b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': on ? 'true' : 'false' }, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', null, label));
      b.addEventListener('click', function () { var v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v ? 'true' : 'false'); set(v); update(); });
      return b;
    }

    // ---- inputs: resource lines
    var amounts = {};
    function lineCard(ln) {
      var res = C.RESOURCES[ln.type];
      var lblId = uid('ll');
      var cb = h('input', { type: 'checkbox', checked: ln.on !== false });
      var amt = h('span', { class: 'wce-lineamt' });
      amounts[ln.id] = amt;
      var card = h('fieldset', { class: 'wce-line' + (ln.on === false ? ' is-off' : ''), 'aria-labelledby': lblId, 'data-line-id': ln.id });
      cb.addEventListener('change', function () { ln.on = cb.checked; card.classList.toggle('is-off', !cb.checked); update(); });
      var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost wce-rm', 'aria-label': 'Remove ' + ln.label }, 'Remove');
      rm.addEventListener('click', function () {
        var i = model.lines.indexOf(ln);
        model.lines.splice(i, 1);
        renderInputs();
        update();
        var cards = inputsEl.querySelectorAll('.wce-line input[type="checkbox"]');
        var next = cards[Math.min(i, cards.length - 1)] || inputsEl.querySelector('.wce-add select');
        if (next) next.focus();
        say('Removed ' + ln.label + '.');
      });
      var grid = h('div', { class: 'wce-fields' });
      res.fields.forEach(function (f) { grid.appendChild(fieldFor(f, ln.q, function (v) { ln.q[f.key] = v; update(); })); });
      add(card, [
        h('div', { class: 'wce-linehead' },
          h('label', { class: 'wce-inc' }, cb, h('span', { id: lblId }, ln.label), h('span', { class: 'visually-hidden' }, ' (counted in the estimate)')),
          amt, rm),
        res.blurb ? h('p', { class: 'wce-blurb small muted' }, res.blurb) : null,
        grid]);
      return h('li', null, card);
    }
    function addForm() {
      var id = uid('add');
      var sel = h('select', { class: 'select', id: id });
      C.resourceList().forEach(function (g) {
        var og = h('optgroup', { label: g.group });
        g.items.forEach(function (it) { og.appendChild(h('option', { value: it.id }, it.label)); });
        sel.appendChild(og);
      });
      var btn = h('button', { type: 'button', class: 'btn btn-sm btn-primary' }, 'Add');
      btn.addEventListener('click', function () {
        var ln = C.line(sel.value, C.defaults(sel.value));
        model.lines.push(ln);
        renderInputs();
        update();
        var first = inputsEl.querySelector('[data-line-id="' + ln.id + '"] .wce-fields input, [data-line-id="' + ln.id + '"] .wce-fields select');
        if (first) first.focus();
        say('Added ' + ln.label + '.');
      });
      return h('div', { class: 'wce-add' }, h('div', { class: 'field' }, h('label', { for: id }, 'Add a resource'), sel), btn);
    }

    // ---- inputs: scenario presets
    var routeCells = {};
    function natInputs() {
      var sc = model.scenario;
      var tg = h('fieldset', { class: 'wce-toggles' }, h('legend', null, 'Design choices'));
      var list = h('div', { class: 'wce-switches' });
      list.appendChild(toggle('Move S3 and DynamoDB onto gateway endpoints (no charge)', sc.gatewayEndpoints, function (v) { sc.gatewayEndpoints = v; }));
      Object.keys(C.NAT_IFACES).forEach(function (k) {
        list.appendChild(toggle('Add interface endpoints for ' + C.NAT_IFACES[k].label + ' in each AZ', sc.interfaces[k], function (v) { sc.interfaces[k] = v; }));
      });
      list.appendChild(toggle('Share one NAT gateway between the two AZs', sc.oneNat, function (v) { sc.oneNat = v; }));
      tg.appendChild(list);
      var capId = uid('cap');
      var tb = h('tbody');
      sc.flows.forEach(function (f) {
        var inId = uid('gb');
        var inp = h('input', { class: 'input input-sm wce-gb', id: inId, type: 'number', inputmode: 'decimal', min: '0', step: 'any', value: String(f.gb), 'aria-label': 'GB per month to ' + f.label });
        inp.addEventListener('input', function () {
          var v = parseFloat(inp.value), bad = inp.value.trim() === '' || !isFinite(v) || v < 0;
          inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
          f.gb = bad ? 0 : v;
          update();
        });
        routeCells[f.id] = h('span', { class: 'wce-route' });
        tb.appendChild(h('tr', null, h('th', { scope: 'row' }, h('span', { class: 'wce-dest' }, f.label), routeCells[f.id]), h('td', null, inp)));
      });
      var tbl = h('table', { class: 'tbl wce-flowtbl', 'aria-describedby': capId },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Destination and path'), h('th', { scope: 'col' }, 'GB per month'))), tb);
      var flows = h('fieldset', { class: 'wce-flows' }, h('legend', null, 'Private traffic per month'),
        h('p', { class: 'small muted', id: capId }, 'Two AZs, 730 hours. Interface endpoints are billed per endpoint per AZ-hour plus per GB; sharing one NAT gateway adds the cross-AZ charge, both directions, on the traffic from the other AZ.'),
        h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Private traffic per month: ' + model.title }, tbl));
      add(inputsEl, [tg, flows]);
    }
    function unitInputs() {
      var fs = h('fieldset', { class: 'wce-unit' }, h('legend', null, 'Per-order assumptions'));
      var grid = h('div', { class: 'wce-fields wce-fields-wide' });
      C.UNIT_FIELDS.forEach(function (f) { grid.appendChild(fieldFor(f, model.scenario, function (v) { model.scenario[f.key] = v; update(); })); });
      fs.appendChild(h('p', { class: 'small muted' }, 'Usage only: nothing in this path charges by the hour, so idle costs nothing. Storage and logs are left out.'));
      fs.appendChild(grid);
      inputsEl.appendChild(fs);
    }
    function renderInputs() {
      clear(inputsEl);
      amounts = {};
      if (model.kind === 'nat') { natInputs(); return; }
      if (model.kind === 'unit') { unitInputs(); return; }
      var legend = presetId === 'left-running' ? 'What was left running? Untick what you deleted.' : 'Resources';
      var fs = h('fieldset', { class: 'wce-lines' }, h('legend', null, legend),
        h('p', { class: 'small muted' }, model.usage === 'once'
          ? 'Hourly items charge for every hour they exist. Usage amounts (requests, GB) are what one lab session uses, counted once.'
          : 'Usage amounts are per month.'));
      var ul = h('ul', { class: 'wce-linelist' });
      model.lines.forEach(function (ln) { ul.appendChild(lineCard(ln)); });
      if (!model.lines.length) ul.appendChild(h('li', { class: 'small muted' }, 'No resources yet: add one below.'));
      fs.appendChild(ul);
      fs.appendChild(addForm());
      inputsEl.appendChild(fs);
    }

    // ---- credits input and the left-running table
    var credId = uid('cr');
    var credIn = h('input', { class: 'input input-sm wce-credits', id: credId, type: 'number', inputmode: 'decimal', min: '0', step: 'any', value: String(st.credits), 'aria-describedby': credId + '-h' });
    credIn.addEventListener('input', function () {
      var v = parseFloat(credIn.value), bad = credIn.value.trim() === '' || !isFinite(v) || v < 0;
      credIn.setAttribute('aria-invalid', bad ? 'true' : 'false');
      st.credits = bad ? 0 : v;
      update();
    });
    var leftBody = h('div', { class: 'wce-leftbody' });
    var leftHead = h('h3', { class: 'wce-h' }, 'If you leave it running');
    add(leftEl, [leftHead,
      h('div', { class: 'field wce-credfield' }, h('label', { for: credId }, 'Free plan credits left (USD)'), credIn,
        h('p', { class: 'hint', id: credId + '-h' }, (cf.fromFacts ? 'Starts at the sign-up credits. ' : '') + C.creditsNote(cf))),
      leftBody]);

    function stat(label, value, sub) {
      return h('div', { class: 'wce-stat' }, h('span', { class: 'wce-stat-label' }, label), h('span', { class: 'wce-stat-value' }, value), sub ? h('span', { class: 'wce-stat-sub' }, sub) : null);
    }
    function renderSummary(est) {
      clear(sumEl);
      var stats = h('div', { class: 'wce-stats' });
      if (model.kind === 'unit') {
        var u = C.unitCost(est, model.scenario.orders);
        add(stats, [stat('Cost per 1,000 orders', usd(u.per1000)), stat('Cost per order', usd(u.perOrder)), stat('These ' + C.fmtNum(u.orders) + ' orders', usd(u.total))]);
      } else {
        add(stats, [
          stat(model.kind === 'nat' ? 'Monthly (730 h)' : 'Monthly (730 h, or the hours set)', usd(est.monthly.total), 'hourly items ' + usd(est.monthly.time) + ' + usage ' + usd(est.monthly.usage)),
          stat('Per hour while it exists', usd(est.perHour))]);
        if (est.session) stats.appendChild(stat(est.session.label, usd(est.session.total)));
      }
      sumEl.appendChild(stats);
      var lines = [];
      var diff = est.monthly.total - startTotal;
      if (Math.abs(diff) >= 0.005) lines.push('Compared with the preset: ' + usd(Math.abs(diff)) + (diff > 0 ? ' more' : ' less') + (model.kind === 'unit' ? '.' : ' a month.'));
      var priced = est.items.filter(function (i) { return !i.missing && i.monthly > 0; }).sort(function (a, b) { return b.monthly - a.monthly; });
      if (priced.length && est.monthly.total > 0) {
        var top = priced[0];
        lines.push('Largest item: ' + top.name + ' (' + top.lineLabel + '), ' + Math.round(top.monthly / est.monthly.total * 100) + '% of the total.');
      }
      if (lines.length) sumEl.appendChild(h('p', { class: 'wce-sumnote small' }, lines.join(' ')));
      if (est.missing.length) {
        sumEl.appendChild(h('p', { class: 'wce-missing small' }, h('span', { class: 'badge badge-warn' }, 'Not included'), ' ',
          est.missing.map(function (m) { return m.lineLabel + ' (' + m.priceId + ')'; }).join('; ') + ': ' + C.MISSING + '.'));
      }
    }
    function renderLeft(est) {
      clear(leftBody);
      var cc = C.compareCredits(est, st.credits);
      var rows = (cc.session ? [cc.session] : []).concat(cc.rows);
      var tb = h('tbody');
      rows.forEach(function (r, i) {
        var src = i === 0 && cc.session ? est.session : est.periods[i - (cc.session ? 1 : 0)];
        var split = src.usage > 0 ? h('span', { class: 'wce-split' }, 'hourly ' + usd(src.time) + ' + usage ' + usd(src.usage)) : null;
        tb.appendChild(h('tr', { class: r.exceeded ? 'is-over' : null },
          h('th', { scope: 'row' }, r.id === 'session' ? r.label : r.label.replace(/ /g, '\u00a0') + ' (' + r.hours + '\u00a0h)'),
          h('td', { class: 'num' }, h('span', { class: 'wce-amt' }, usd(r.total)), split),
          h('td', { class: 'num' }, r.exceeded ? h('span', { class: 'wce-over' }, 'used up, then ' + usd(-r.left) + ' more') : usd(r.left))));
      });
      var cap = 'Hourly items for the whole period, plus ' + (est.usageBasis === 'month' ? 'the usage at this monthly rate.' : 'the usage once.');
      leftBody.appendChild(h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Cost if left running: ' + model.title },
        h('table', { class: 'tbl wce-lefttbl' }, h('caption', null, cap),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Left running'), h('th', { scope: 'col', class: 'num' }, 'Cost'), h('th', { scope: 'col', class: 'num' }, 'Credits left'))), tb)));
      var msg;
      if (!est.hasTime) msg = 'Nothing here charges by the hour: once the usage stops, so does the bill.';
      else if (cc.daysToZero === null) msg = '';
      else msg = 'At this rate ' + usd(cc.credits) + ' of credits last ' + days(cc.daysToZero) + '. ' + (est.time.length ? 'The hourly items alone cost ' + usd(est.perHour * 24) + ' a day.' : '');
      if (msg) leftBody.appendChild(h('p', { class: 'wce-days' }, msg));
    }
    function itemRow(it) {
      var head = h('div', { class: 'wce-itemhead' },
        h('span', { class: 'wce-itemname' }, it.lineLabel === it.name ? it.name : [h('span', { class: 'wce-itemline' }, it.lineLabel), ' · ', it.name]),
        h('span', { class: 'wce-itemamt' }, it.missing ? 'not included' : usd(it.monthly)));
      var calc = h('p', { class: 'wce-calc' }, it.qtyText + ' × ' + it.priceText + (it.missing ? '' : ' = ' + usd(it.monthly)));
      var src = it.missing ? h('p', { class: 'wce-src small' }, h('span', { class: 'badge badge-warn' }, 'Missing'), ' ', 'Price id ', h('code', null, it.priceId), ': ' + C.MISSING + ', so it is left out of the totals.')
        : h('p', { class: 'wce-src small muted' }, (it.region || 'Region not given') + ' · checked on ' + (it.checked || 'unknown') + ' · ', it.url ? link(it.url, 'official pricing') : 'no link');
      var notes = [];
      if (it.note) notes.push(h('p', { class: 'wce-notes small' }, it.note));
      if (it.notes) notes.push(h('p', { class: 'wce-notes small' }, it.freeTier ? [h('span', { class: 'badge badge-info' }, 'Free tier'), ' '] : null, it.notes));
      return h('li', { class: 'wce-item' + (it.missing ? ' is-missing' : '') }, head, calc, src, notes);
    }
    function renderBreakdown(est) {
      clear(bdEl);
      [['time', est.monthly.time], ['usage', est.monthly.usage]].forEach(function (g) {
        var its = est.items.filter(function (i) { return i.kind === g[0]; });
        if (!its.length) return;
        var hid = uid('g');
        var sub = g[0] === 'time' ? ' a month' : (model.usage === 'once' ? ', once' : ' a month');
        bdEl.appendChild(h('div', { class: 'wce-group wce-group-' + g[0] },
          h('h4', { class: 'wce-gh', id: hid }, h('span', null, C.KIND_LABEL[g[0]]), h('span', { class: 'wce-gamt' }, usd(g[1]) + sub)),
          h('ul', { class: 'wce-items' }, its.map(itemRow))));
      });
      if (!est.items.length) bdEl.appendChild(h('p', { class: 'small muted' }, 'Nothing is counted yet.'));
    }
    function say(text) { live.textContent = text; }
    function update() {
      var est = C.estimateModel(model, prices);
      st.est = est;
      Object.keys(amounts).forEach(function (id) {
        var ln = model.lines.filter(function (l) { return l.id === id; })[0];
        amounts[id].textContent = ln && ln.on === false ? 'not counted' : usd(est.byLine[id] || 0) + (model.usage === 'once' ? '' : ' a month');
      });
      if (model.kind === 'nat') {
        model.scenario.flows.forEach(function (f) {
          var r = C.natRoute(model.scenario, f);
          routeCells[f.id].textContent = r === 'gateway' ? 'via a gateway endpoint (no charge)' : r === 'interface' ? 'via an interface endpoint' : 'via the NAT gateway';
          routeCells[f.id].className = 'wce-route is-' + r;
        });
      }
      renderSummary(est);
      if (model.kind !== 'unit') renderLeft(est);
      renderBreakdown(est);
      clearTimeout(st.sayTimer);
      st.sayTimer = setTimeout(function () {
        if (model.kind === 'unit') say('Cost per 1,000 orders ' + usd(C.unitCost(est, model.scenario.orders).per1000) + '.');
        else say('Monthly ' + usd(est.monthly.total) + '. Left running a week ' + usd(est.periods[1].total) + '.');
      }, 700);
      clearTimeout(st.evTimer);
      st.evTimer = setTimeout(function () { onEvent({ type: 'estimate', preset: presetId, monthly: est.monthly.total, missing: est.missing.length }); }, 700);
    }

    renderInputs();
    update();
    live.textContent = '';
    return {
      destroy: function () { clearTimeout(st.sayTimer); clearTimeout(st.evTimer); }
    };
  }

  Widgets.define('cost-estimator', { title: 'Cost estimator and "left running" calculator', mount: mount });
})();
