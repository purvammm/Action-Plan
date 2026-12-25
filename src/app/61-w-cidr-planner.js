/* UI for the 'cidr-planner' widget (A8 item 3). Real calculations from src/widgets/cidr.js (global Cidr).
   Inputs: VPC CIDR, AZ count, sizing mode, subnet size and editable tiers. Output: a subnet table with usable and
   reserved addresses, a binary view of the network bits, CSV copy, an overlap checker and IPv6 /64 allocation.
   Styles: src/styles/61-w-cidr-planner.css (all under .w-cidr-planner). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof Cidr === 'undefined') return;

  var seq = 0;
  function uid(p) { seq += 1; return 'wcp-' + p + '-' + seq; }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    });
    for (var i = 2; i < arguments.length; i += 1) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function fmt(n) { return Cidr.fmtCount(n); }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = h('textarea', { 'aria-hidden': 'true', style: 'position:fixed;left:-9999px;top:0' });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }
  // A labelled control: <div class="field"><label for>…</label>control<p class="hint" id>…</p></div>
  function field(label, control, hintText) {
    var id = control.id || uid('f');
    control.id = id;
    var hint = h('p', { class: 'hint', id: id + '-hint' }, hintText || '');
    if (!hintText) hint.hidden = true;
    control.setAttribute('aria-describedby', hint.id);
    return { el: h('div', { class: 'field' }, h('label', { for: id }, label), control, hint), hint: hint, control: control };
  }
  function setHint(f, text, isError) {
    f.hint.textContent = text || '';
    f.hint.hidden = !text;
    f.hint.className = isError ? 'error' : 'hint';
    if (f.control.classList.contains('input')) f.control.setAttribute('aria-invalid', isError ? 'true' : 'false');
  }
  function switchBtn(label, on, onChange) {
    var b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': on ? 'true' : 'false' }, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', null, label));
    b.addEventListener('click', function () {
      var now = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', now ? 'true' : 'false');
      onChange(now);
    });
    return b;
  }
  function msgList(items) {
    var ul = h('ul', { class: 'wcp-msgs' });
    items.forEach(function (m) {
      ul.appendChild(h('li', { class: 'wcp-msg wcp-' + m.kind }, h('span', { class: 'badge badge-' + ({ error: 'bad', warn: 'warn', note: 'muted' }[m.kind]) }, { error: 'Error', warn: 'Check', note: 'Note' }[m.kind]), ' ', m.text));
    });
    return items.length ? ul : null;
  }

  function stateFrom(p) {
    return {
      vpc: p.vpc, region: p.region || 'ap-south-1', azCount: p.azCount || 2, mode: p.mode || 'equal', prefix: p.prefix == null ? 'auto' : String(p.prefix),
      namePrefix: p.namePrefix || '',
      tiers: p.tiers.map(function (t) { return { name: t.name, short: t.short || '', hosts: t.hosts == null ? '' : String(t.hosts), start: t.start || '' }; }),
      others: (p.others || []).map(function (o) { return { label: o.label, cidr: o.cidr }; }),
      ipv6On: !!p.ipv6, ipv6Cidr: (p.ipv6 && p.ipv6.cidr) || '2001:db8:1234:1a00::/56', ipv6Start: (p.ipv6 && p.ipv6.start) || 0, ipv6Index: '5',
      binary: !!p.binary
    };
  }
  function planOptions(s) {
    return {
      vpc: s.vpc, azs: Cidr.azNames(s.region, s.azCount), mode: s.mode, prefix: s.prefix === 'auto' ? 'auto' : Number(s.prefix), namePrefix: s.namePrefix,
      tiers: s.tiers.map(function (t) { return { name: t.name, short: t.short, hosts: t.hosts === '' ? 0 : Number(t.hosts), start: String(t.start || '').trim() || null }; }),
      ipv6: s.ipv6On ? { cidr: s.ipv6Cidr, start: s.ipv6Start } : null
    };
  }
  function mount(host, opts) {
    var presetId = Object.prototype.hasOwnProperty.call(Cidr.presets, opts.preset) ? opts.preset : 'kl-vpc';
    var s = stateFrom(Cidr.preset(presetId));
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};
    var timers = [];
    var root = h('div', { class: 'w-cidr-planner', role: 'group', 'aria-label': 'CIDR and subnet planner: ' + presetId });
    host.appendChild(root);
    var name = uid('w');
    var last = null;

    // ---- header
    var intro = h('p', { class: 'wcp-intro small' });
    root.appendChild(h('div', { class: 'wcp-head' },
      h('div', { class: 'row' }, h('strong', { class: 'wcp-title' }, Cidr.preset(presetId).title), h('span', { class: 'badge badge-ok' }, 'Real calculations')),
      intro));

    // ---- VPC settings
    var vpcInput = h('input', { class: 'input wcp-mono', type: 'text', inputmode: 'text', autocomplete: 'off', spellcheck: 'false', value: s.vpc });
    var fVpc = field('VPC IPv4 CIDR', vpcInput);
    var azSel = h('select', { class: 'select' });
    for (var i = 1; i <= 6; i += 1) azSel.appendChild(h('option', { value: String(i) }, i + (i === 1 ? ' AZ' : ' AZs') + ' (' + Cidr.azNames(s.region, i).map(function (a) { return a.slice(-2); }).join(', ') + ')'));
    var fAz = field('Availability Zones', azSel);
    var sizeSel = h('select', { class: 'select' });
    sizeSel.appendChild(h('option', { value: 'auto' }, 'Auto (largest that fits)'));
    for (var p = 16; p <= 28; p += 1) sizeSel.appendChild(h('option', { value: String(p) }, '/' + p + ' (' + fmt(Math.pow(2, 32 - p) - 5) + ' usable)'));
    var fSize = field('Subnet size', sizeSel);
    var seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-labelledby': name + '-mode' });
    [['equal', 'Equal size'], ['hosts', 'By host count']].forEach(function (m) {
      var r = h('input', { type: 'radio', name: name + '-mode', value: m[0] });
      r.checked = s.mode === m[0];
      r.addEventListener('change', function () { if (r.checked) { s.mode = m[0]; syncInputs(); update(true); } });
      seg.appendChild(h('label', null, r, h('span', null, m[1])));
    });
    var modeField = h('div', { class: 'field' }, h('span', { class: 'label', id: name + '-mode' }, 'Sizing'), seg);
    root.appendChild(h('fieldset', { class: 'wcp-settings' }, h('legend', { class: 'visually-hidden' }, 'VPC settings'),
      h('div', { class: 'wcp-grid' }, fVpc.el, fAz.el, modeField, fSize.el)));
    var vpcMsgs = h('div', { class: 'wcp-vpcmsgs' });
    var vpcBits = h('div', { class: 'wcp-vpcbits' });
    root.appendChild(vpcMsgs);
    root.appendChild(vpcBits);
    vpcInput.addEventListener('input', function () { s.vpc = vpcInput.value; update(); });
    azSel.addEventListener('change', function () { s.azCount = Number(azSel.value); update(true); });
    sizeSel.addEventListener('change', function () { s.prefix = sizeSel.value; update(true); });

    // ---- tiers editor
    var tierBody = h('tbody');
    var tierTable = h('table', { class: 'tbl wcp-tiers' },
      h('caption', null, 'Tiers (one subnet per tier in each AZ)'),
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Tier'), h('th', { scope: 'col' }, 'Hosts per subnet'), h('th', { scope: 'col' }, 'Start at (optional)'), h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'Remove')))),
      tierBody);
    var addTier = h('button', { type: 'button', class: 'btn btn-sm' }, 'Add tier');
    addTier.addEventListener('click', function () {
      s.tiers.push({ name: 'tier ' + (s.tiers.length + 1), short: '', hosts: '', start: '' });
      renderTiers();
      update(true);
      var inputs = tierBody.querySelectorAll('input');
      if (inputs.length) inputs[inputs.length - 3].focus();
    });
    root.appendChild(h('div', { class: 'wcp-tiers-wrap' }, h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': 'Tiers (' + presetId + ')' }, tierTable), h('div', { class: 'row' }, addTier)));

    function renderTiers() {
      clear(tierBody);
      s.tiers.forEach(function (t, ti) {
        var label = t.name || ('tier ' + (ti + 1));
        var nameIn = h('input', { class: 'input input-sm', type: 'text', value: t.name, 'aria-label': 'Tier ' + (ti + 1) + ' name', autocomplete: 'off' });
        var hostsIn = h('input', { class: 'input input-sm wcp-num', type: 'number', min: '0', max: '65531', step: '1', value: t.hosts, 'aria-label': 'Hosts per subnet for ' + label });
        var startIn = h('input', { class: 'input input-sm wcp-mono', type: 'text', value: t.start, placeholder: 'next free', 'aria-label': 'Start address for ' + label, autocomplete: 'off', spellcheck: 'false' });
        nameIn.addEventListener('input', function () { t.name = nameIn.value; t.short = ''; update(); });
        hostsIn.addEventListener('input', function () { t.hosts = hostsIn.value; update(); });
        startIn.addEventListener('input', function () { t.start = startIn.value; update(); });
        var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'aria-label': 'Remove tier ' + label, title: 'Remove tier' }, 'Remove');
        rm.disabled = s.tiers.length <= 1;
        rm.addEventListener('click', function () {
          s.tiers.splice(ti, 1);
          renderTiers();
          update(true);
          addTier.focus();
        });
        tierBody.appendChild(h('tr', null, h('td', { 'data-label': 'Tier' }, nameIn), h('td', { 'data-label': 'Hosts per subnet' }, hostsIn), h('td', { 'data-label': 'Start at (optional)' }, startIn), h('td', { class: 'wcp-rm' }, rm)));
      });
    }
    // ---- results
    var binSwitch = switchBtn('Binary view', s.binary, function (on) { s.binary = on; update(); });
    var v6Switch = switchBtn('Dual stack (IPv6 /64s)', s.ipv6On, function (on) { s.ipv6On = on; update(true); });
    var copyBtn = h('button', { type: 'button', class: 'btn btn-sm' }, 'Copy as CSV');
    var resetBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost' }, 'Reset');
    var planMsgs = h('div', { class: 'wcp-planmsgs' });
    var summary = h('p', { class: 'wcp-summary' });
    var resultWrap = h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': 'Subnet plan (' + presetId + ')' });
    var freeEl = h('p', { class: 'wcp-free small' });
    var csvBox = h('div', { class: 'wcp-csv', hidden: true });
    root.appendChild(h('div', { class: 'wcp-results' },
      h('div', { class: 'row wcp-toolbar' }, binSwitch, v6Switch, h('span', { class: 'grow' }), copyBtn, resetBtn),
      planMsgs, summary, resultWrap, freeEl, csvBox));

    copyBtn.addEventListener('click', function () {
      if (!last || !last.ok) { status('There is no valid plan to copy yet.'); return; }
      var csv = Cidr.planCsv(last);
      copyText(csv).then(function () {
        csvBox.hidden = true;
        status('Copied ' + last.subnets.length + ' rows as CSV.');
        if (typeof App !== 'undefined' && App && typeof App.toast === 'function') App.toast('Copied the subnet plan as CSV', { kind: 'ok' });
      }).catch(function () {
        clear(csvBox);
        var ta = h('textarea', { class: 'textarea wcp-mono', rows: '6', readonly: true, 'aria-label': 'Subnet plan as CSV' });
        ta.value = csv;
        csvBox.appendChild(h('p', { class: 'small' }, 'The browser blocked copying. Select the text below and copy it.'));
        csvBox.appendChild(ta);
        csvBox.hidden = false;
        ta.focus();
        ta.select();
        status('Copying was blocked; the CSV is shown below for you to copy.');
      });
    });
    resetBtn.addEventListener('click', function () {
      s = stateFrom(Cidr.preset(presetId));
      binSwitch.setAttribute('aria-checked', s.binary ? 'true' : 'false');
      v6Switch.setAttribute('aria-checked', s.ipv6On ? 'true' : 'false');
      syncInputs();
      renderTiers();
      renderOthers();
      update(true);
      status('Reset to the preset.');
    });

    // ---- overlap checker
    var othersBody = h('div', { class: 'wcp-others' });
    var overlapOut = h('div', { class: 'wcp-overlaps', 'aria-live': 'polite' });
    var addOther = h('button', { type: 'button', class: 'btn btn-sm' }, 'Add range');
    var suggestBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost' }, 'Suggest a free block');
    var suggestOut = h('p', { class: 'small wcp-suggest', 'aria-live': 'polite' });
    addOther.addEventListener('click', function () {
      s.others.push({ label: 'Range ' + (s.others.length + 2), cidr: '' });
      renderOthers();
      update();
      var ins = othersBody.querySelectorAll('input');
      if (ins.length) ins[ins.length - 1].focus();
    });
    suggestBtn.addEventListener('click', function () {
      var c;
      try { c = Cidr.parse(s.vpc); } catch (e) { suggestOut.textContent = 'Enter a valid VPC CIDR first.'; return; }
      var avoid = [s.vpc].concat(s.others.map(function (o) { return o.cidr; }));
      var pool = Cidr.isRfc1918(c) ? (Cidr.contains('10.0.0.0/8', c) ? '10.0.0.0/8' : Cidr.contains('172.16.0.0/12', c) ? '172.16.0.0/12' : '192.168.0.0/16') : '10.0.0.0/8';
      var sug = Cidr.suggest(Math.max(c.prefix, Cidr.parse(pool).prefix), avoid, { pool: pool, after: s.vpc });
      suggestOut.textContent = sug ? sug + ' overlaps none of the ranges listed here (the next free block of the same size in ' + pool + ').' : 'No free block of that size is left in ' + pool + '.';
    });
    root.appendChild(h('div', { class: 'wcp-section' },
      h('h3', { class: 'wcp-h' }, 'Overlap checker'),
      h('p', { class: 'small muted' }, 'Ranges you may connect to this VPC: other VPCs, peers and on-premises networks. Adjacent blocks are fine; overlapping blocks cannot be routed to each other.'),
      othersBody, h('div', { class: 'row' }, addOther, suggestBtn), suggestOut, overlapOut));

    function renderOthers() {
      clear(othersBody);
      othersBody.appendChild(h('div', { class: 'wcp-other wcp-other-self' }, h('span', { class: 'wcp-other-label' }, 'This VPC'), h('code', { class: 'wcp-mono' }, s.vpc)));
      s.others.forEach(function (o, oi) {
        var n = oi + 2;
        var lab = h('input', { class: 'input input-sm', type: 'text', value: o.label, 'aria-label': 'Range ' + n + ' name', autocomplete: 'off' });
        var cid = h('input', { class: 'input input-sm wcp-mono', type: 'text', value: o.cidr, 'aria-label': 'Range ' + n + ' CIDR', placeholder: '192.168.40.0/22', autocomplete: 'off', spellcheck: 'false' });
        lab.addEventListener('input', function () { o.label = lab.value; update(); });
        cid.addEventListener('input', function () { o.cidr = cid.value; update(); });
        var rm = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'aria-label': 'Remove range ' + (o.label || n) }, 'Remove');
        rm.addEventListener('click', function () { s.others.splice(oi, 1); renderOthers(); update(); addOther.focus(); });
        othersBody.appendChild(h('div', { class: 'wcp-other' }, lab, cid, rm));
      });
    }

    // ---- IPv6 allocation by index
    var v6Block = h('input', { class: 'input wcp-mono', type: 'text', value: s.ipv6Cidr, autocomplete: 'off', spellcheck: 'false' });
    var fV6 = field('IPv6 block of the VPC', v6Block, 'AWS assigns an Amazon-provided /56; this example uses the documentation prefix 2001:db8::/32.');
    var v6Idx = h('input', { class: 'input wcp-num', type: 'number', min: '0', max: '255', step: '1', value: s.ipv6Index });
    var fIdx = field('Subnet index', v6Idx, 'A /56 holds 256 /64 subnets: indexes 0 to 255.');
    var v6Out = h('div', { class: 'wcp-v6out', 'aria-live': 'polite' });
    v6Block.addEventListener('input', function () { s.ipv6Cidr = v6Block.value; update(); });
    v6Idx.addEventListener('input', function () { s.ipv6Index = v6Idx.value; update(); });
    root.appendChild(h('div', { class: 'wcp-section' },
      h('h3', { class: 'wcp-h' }, 'IPv6 /64 by index'),
      h('div', { class: 'wcp-grid' }, fV6.el, fIdx.el), v6Out));

    var live = h('p', { class: 'visually-hidden', 'aria-live': 'polite' });
    root.appendChild(live);
    root.appendChild(h('p', { class: 'wcp-foot small muted' }, 'AWS rules used: IPv4 VPCs and subnets are /16 to /28 and lose five addresses each (network, VPC router, DNS, future use, broadcast). IPv6 subnets are /44 to /64 in steps of /4, usually /64. Checked against the Amazon VPC User Guide on 23 December 2026.'));
    function status(text) { live.textContent = ''; timers.push(setTimeout(function () { live.textContent = text; }, 30)); }
    function syncInputs() {
      vpcInput.value = s.vpc;
      azSel.value = String(s.azCount);
      sizeSel.value = String(s.prefix);
      sizeSel.disabled = s.mode === 'hosts';
      setHint(fSize, s.mode === 'hosts' ? 'Sizes come from the host counts in the tiers table.' : '', false);
      seg.querySelectorAll('input').forEach(function (r) { r.checked = r.value === s.mode; });
      v6Block.value = s.ipv6Cidr;
      v6Idx.value = s.ipv6Index;
      intro.textContent = Cidr.preset(presetId).intro || '';
    }

    function bitsEl(cidr) {
      var b = Cidr.binary(cidr);
      var code = h('code', { class: 'wcp-bits' });
      b.groups.forEach(function (g, gi) {
        var grp = h('span', { class: 'wcp-grp' });
        var netLen = Math.max(0, Math.min(b.groupSize, b.prefix - gi * b.groupSize));
        if (netLen) grp.appendChild(h('span', { class: 'wcp-net' }, g.slice(0, netLen)));
        if (netLen < g.length) grp.appendChild(h('span', { class: 'wcp-host' }, g.slice(netLen)));
        if (gi < b.groups.length - 1) grp.appendChild(document.createTextNode('.'));
        code.appendChild(grp);
        if (gi < b.groups.length - 1) code.appendChild(document.createTextNode('\u200b'));
      });
      return h('span', { class: 'wcp-bitwrap' }, code, h('span', { class: 'visually-hidden' }, ' (the first ' + b.prefix + ' bits are the network part)'));
    }
    function shortIp(ip, prefix) { return prefix >= 24 ? '.' + ip.split('.').pop() : ip; }

    function update(announce) {
      var vc = Cidr.checkVpc(s.vpc);
      var plan = Cidr.plan(planOptions(s));
      last = plan;
      // VPC field and messages
      setHint(fVpc, vc.errors[0] || (vc.cidr ? fmt(Cidr.info(vc.cidr).total) + ' addresses · ' + vc.kind.label : ''), !!vc.errors.length);
      clear(vpcMsgs);
      var msgs = [];
      vc.warnings.forEach(function (w) { msgs.push({ kind: 'warn', text: w }); });
      vc.notes.forEach(function (n) { msgs.push({ kind: 'note', text: n }); });
      if (s.azCount > 3 && s.region === 'ap-south-1') msgs.push({ kind: 'note', text: 'ap-south-1 has three Availability Zones (a, b and c); the extra AZs are for practice.' });
      add(vpcMsgs, msgList(msgs));
      clear(vpcBits);
      if (s.binary && vc.ok) vpcBits.appendChild(h('p', { class: 'small' }, h('span', { class: 'wcp-k' }, 'VPC ' + vc.cidr + ' in binary: '), bitsEl(vc.cidr), ' ', h('span', { class: 'muted' }, Cidr.parse(vc.cidr).prefix + ' network bits (shaded), ' + (32 - Cidr.parse(vc.cidr).prefix) + ' host bits.')));
      // plan messages
      clear(planMsgs);
      var pm = [];
      plan.errors.forEach(function (e) { if (vc.errors.indexOf(e) < 0) pm.push({ kind: 'error', text: e }); });
      plan.warnings.forEach(function (w) { if (vc.warnings.indexOf(w) < 0) pm.push({ kind: 'warn', text: w }); });
      add(planMsgs, msgList(pm));
      // table
      clear(resultWrap);
      clear(summary);
      freeEl.textContent = '';
      copyBtn.disabled = !plan.ok;
      if (plan.ok) {
        var hasV6 = !!plan.ipv6;
        var tb = h('tbody');
        plan.subnets.forEach(function (sub) {
          var resList = h('ul', { class: 'wcp-res' });
          sub.reserved.forEach(function (r) { resList.appendChild(h('li', { title: r.ip + ': ' + r.label }, h('code', null, shortIp(r.ip, sub.prefix)), ' ', r.role)); });
          tb.appendChild(h('tr', null,
            h('th', { scope: 'row', class: 'wcp-mono' }, sub.name),
            h('td', { class: 'wcp-cidr' }, h('code', { class: 'wcp-mono' }, sub.cidr), s.binary ? bitsEl(sub.cidr) : null),
            hasV6 ? h('td', null, h('code', { class: 'wcp-mono' }, sub.ipv6), h('span', { class: 'muted small' }, ' index ' + sub.ipv6Index)) : null,
            h('td', { class: 'num' }, fmt(sub.usable)),
            h('td', null, sub.az),
            h('td', null, sub.tier),
            h('td', null, resList)));
        });
        resultWrap.appendChild(h('table', { class: 'tbl wcp-plan' },
          h('caption', null, 'Subnet plan for ' + plan.vpc.cidr + ' (' + plan.subnets.length + ' subnets)'),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Subnet'), h('th', { scope: 'col' }, 'CIDR'), hasV6 ? h('th', { scope: 'col' }, 'IPv6 CIDR') : null, h('th', { scope: 'col', class: 'num' }, 'Usable'),
            h('th', { scope: 'col' }, 'AZ'), h('th', { scope: 'col' }, 'Tier'), h('th', { scope: 'col' }, 'Reserved addresses'))),
          tb));
        var sizes = {};
        plan.subnets.forEach(function (x) { sizes['/' + x.prefix] = (sizes['/' + x.prefix] || 0) + 1; });
        add(summary, [h('span', { class: 'badge badge-accent' }, plan.subnets.length + ' subnets'), ' ',
          h('span', { class: 'badge badge-muted' }, Object.keys(sizes).map(function (k) { return sizes[k] + ' × ' + k; }).join(', ')), ' ',
          h('span', { class: 'badge badge-muted' }, fmt(plan.usedTotal) + ' of ' + fmt(plan.vpc.total) + ' addresses allocated')]);
        var shown = plan.free.slice(0, 6);
        freeEl.textContent = plan.free.length ? 'Unallocated for growth: ' + shown.join(', ') + (plan.free.length > shown.length ? ' and ' + (plan.free.length - shown.length) + ' more blocks' : '') + ' (' + fmt(plan.freeTotal) + ' addresses).' : 'The VPC is fully allocated: there is no room for another subnet.';
      } else {
        resultWrap.appendChild(h('p', { class: 'wcp-empty' }, 'No plan: fix the error above.'));
      }
      // overlaps
      renderOverlaps();
      // IPv6 by index
      renderV6();
      if (announce) status(plan.ok ? plan.subnets.length + ' subnets planned.' : (plan.errors[0] || 'No plan.'));
      onEvent({ type: 'plan', ok: plan.ok, subnets: plan.subnets.length });
    }

    function renderOverlaps() {
      var selfCode = othersBody.querySelector('.wcp-other-self code');
      if (selfCode) selfCode.textContent = s.vpc;
      clear(overlapOut);
      var r = Cidr.findOverlaps([{ label: 'This VPC', cidr: s.vpc }].concat(s.others.filter(function (o) { return String(o.cidr || '').trim(); })));
      var ul = h('ul', { class: 'wcp-pairs' });
      r.pairs.forEach(function (p) { ul.appendChild(h('li', null, h('span', { class: 'badge ' + (p.overlap ? 'badge-bad' : 'badge-ok') }, p.overlap ? 'Overlap' : 'Adjacent'), ' ', p.text)); });
      r.invalid.forEach(function (x) { ul.appendChild(h('li', null, h('span', { class: 'badge badge-warn' }, 'Invalid'), ' ', x.label + ': ' + x.error)); });
      if (!r.pairs.length && !r.invalid.length) ul.appendChild(h('li', null, h('span', { class: 'badge badge-ok' }, 'No overlaps'), ' ', 'None of these ranges overlap, so each can be connected by peering, VPN or Transit Gateway.'));
      overlapOut.appendChild(ul);
    }

    function renderV6() {
      clear(v6Out);
      var c6 = Cidr.checkVpc(s.ipv6Cidr);
      if (!c6.ok || c6.v !== 6) { setHint(fV6, c6.errors[0] || 'Enter an IPv6 block such as 2001:db8:1234:1a00::/56.', true); return; }
      setHint(fV6, c6.cidr + ' holds ' + fmt(Cidr.ipv6Count(c6.cidr, 64)) + ' /64 subnets.', false);
      var sub;
      try { sub = Cidr.ipv6Subnet(c6.cidr, s.ipv6Index === '' ? NaN : Number(s.ipv6Index), 64); }
      catch (e) { setHint(fIdx, e.message, true); return; }
      setHint(fIdx, 'A /' + Cidr.parse(c6.cidr).prefix + ' holds ' + fmt(Cidr.ipv6Count(c6.cidr, 64)) + ' /64 subnets: indexes 0 to ' + fmt(Cidr.ipv6Count(c6.cidr, 64) - BigInt(1)) + '.', false);
      var res = h('ul', { class: 'wcp-res wcp-res6' });
      Cidr.reserved(sub).forEach(function (r) { res.appendChild(h('li', { title: r.label }, h('code', null, r.ip), ' ', r.role)); });
      v6Out.appendChild(h('p', null, 'Index ' + s.ipv6Index + ' → ', h('code', { class: 'wcp-mono' }, sub)));
      v6Out.appendChild(h('p', { class: 'small muted' }, 'Reserved by AWS in this /64:'));
      v6Out.appendChild(res);
    }

    syncInputs();
    renderTiers();
    renderOthers();
    update(false);
    return { destroy: function () { timers.forEach(clearTimeout); } };
  }

  Widgets.define('cidr-planner', { title: 'CIDR and subnet planner', mount: mount });
})();
