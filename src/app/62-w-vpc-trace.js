/* UI for the 'vpc-trace' widget (A8 item 2): an SVG drawing of the VPC, source/destination/port pickers, "Predict
   first", a packet dot animated hop by hop with Widgets.controls (no animation under reduced motion), an aria-live
   step log in words and an edit panel for routes, network ACLs, security groups and endpoints.
   Logic: src/widgets/vpc-trace.js (global VpcTrace). Styles: src/styles/62-w-vpc-trace.css (all under .w-vpc-trace). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof VpcTrace === 'undefined') return;
  var V = VpcTrace;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var NOTE = 'Simulation of documented behaviour; use VPC Reachability Analyzer for real networks.';

  var seq = 0;
  function uid(p) { seq += 1; return 'wvt-' + p + '-' + seq; }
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
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function field(label, control) {
    control.id = control.id || uid('f');
    return h('div', { class: 'field' }, h('label', { for: control.id }, label), control);
  }
  function select(options, value, attrs) {
    var el = h('select', attrs || { class: 'select' });
    options.forEach(function (o) { var op = h('option', { value: o[0] }, o[1]); if (String(o[0]) === String(value)) op.selected = true; el.appendChild(op); });
    return el;
  }
  function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }

  // ------------------------------------------------------------------ layout of the drawing
  var TIERS = ['public', 'private', 'isolated'];
  var TIER_LABEL = { public: 'Public', private: 'Private', isolated: 'Isolated' };
  // Natural size is about 720 x 570 for two AZs. Like the course diagrams, the SVG may shrink to 11/12 of that,
  // and its smallest text is 12 px, so text never renders below 11 px; narrower screens scroll the canvas.
  var CW = 208, GAP = 12, EM = 48, VX = 12, VY = 92, HEAD = 54, TOP = 44, CHIP = 34, CHIP_GAP = 6;

  function layout(m) {
    var L = { nodes: {}, subnets: {}, gateways: {}, externals: {}, routes: {}, azX: {} };
    var n = Math.max(1, m.azs.length);
    var aws = m.externals.filter(function (x) { return x.kind === 'aws'; });
    var onprem = m.externals.filter(function (x) { return x.kind === 'onprem' || x.kind === 'peer'; });
    var inet = m.externals.filter(function (x) { return x.kind === 'internet'; });
    var bottomGw = m.gateways.filter(function (g) { return /^(tgw|vgw|pcx)$/.test(g.type); });
    var hasEndpoints = m.gateways.some(function (g) { return g.type === 'gateway-endpoint'; });
    var vw = n * CW + (n + 1) * GAP + (hasEndpoints ? EM : 0);
    m.azs.forEach(function (az, ai) { L.azX[az] = VX + GAP + ai * (CW + GAP); });
    var count = {};
    function bump(id) { count[id] = (count[id] || 0) + 1; }
    m.instances.forEach(function (i) { bump(i.subnet); });
    m.gateways.forEach(function (g) {
      if (g.type === 'nat') bump(g.subnet);
      if (g.type === 'interface-endpoint') (g.enis || []).forEach(function (e) { bump(e.subnet); });
    });
    function tierIndex(sn) { var t = TIERS.indexOf(sn.tier); return t < 0 ? 1 : t; }
    var rowH = TIERS.map(function (t, ti) {
      var most = 0;
      m.subnets.forEach(function (sn) { if (tierIndex(sn) === ti) most = Math.max(most, count[sn.id] || 0); });
      return TOP + Math.max(1, most) * (CHIP + CHIP_GAP) + 4;
    });
    var rowY = [], y = VY + HEAD;
    rowH.forEach(function (rh) { rowY.push(y); y += rh + 12; });
    var vh = y - 12 + GAP - VY;
    L.vpc = { x: VX, y: VY, w: vw, h: vh };
    m.subnets.forEach(function (sn) {
      var ti = tierIndex(sn);
      var x = L.azX[sn.az] != null ? L.azX[sn.az] : VX + GAP;
      L.subnets[sn.id] = { x: x, y: rowY[ti], w: CW, h: rowH[ti], chips: 0 };
      L.routes[sn.id] = { x: x + CW - 15, y: rowY[ti] + 15 };
    });
    function chip(subnetId) {
      var b = L.subnets[subnetId];
      if (!b) return { x: VX + 20, y: VY + 20, w: CW - 16, h: CHIP };
      var c = { x: b.x + 8, y: b.y + TOP + b.chips * (CHIP + CHIP_GAP), w: b.w - 16, h: CHIP };
      b.chips += 1;
      return c;
    }
    m.instances.forEach(function (i) { L.nodes[i.id] = chip(i.subnet); });
    m.gateways.forEach(function (g) {
      if (g.type === 'nat') L.gateways[g.id] = chip(g.subnet);
      else if (g.type === 'interface-endpoint') {
        L.gateways[g.id] = { enis: {} };
        (g.enis || []).forEach(function (e) { L.gateways[g.id].enis[e.subnet] = chip(e.subnet); });
      }
    });
    var right = VX + vw;
    m.gateways.filter(function (g) { return g.type === 'igw' || g.type === 'eigw'; })
      .forEach(function (g, i) { L.gateways[g.id] = { x: right - 128 - i * 112, y: VY - 13, w: 100, h: 26 }; });
    inet.forEach(function (x, i) {
      var span = vw / Math.max(1, inet.length);
      var w = Math.min(176, span - 8);
      L.externals[x.id] = { x: VX + span * i + (span - w) / 2, y: 10, w: w, h: 44 };
    });
    var sx = right + (hasEndpoints ? 46 : 0) + 14;
    aws.forEach(function (x, i) { L.externals[x.id] = { x: sx, y: rowY[1] + i * 62, w: 140, h: 50 }; });
    m.gateways.filter(function (g) { return g.type === 'gateway-endpoint'; }).forEach(function (g, i) {
      var svc = aws.filter(function (x) { return x.service === g.service; })[0];
      L.gateways[g.id] = { x: right - 46, y: (svc ? L.externals[svc.id].y : rowY[1] + i * 62) + 12, w: 92, h: 26 };
    });
    bottomGw.forEach(function (g, i) { L.gateways[g.id] = { x: VX + 40 + i * 116, y: VY + vh - 13, w: 104, h: 26 }; });
    onprem.forEach(function (x, i) { L.externals[x.id] = { x: VX + 12 + i * 196, y: VY + vh + 30, w: 184, h: 44 }; });
    L.w = Math.ceil(Math.max(right + 12, aws.length ? sx + 148 : 0));
    L.h = Math.ceil(VY + vh + (onprem.length || bottomGw.length ? 86 : 16));
    return L;
  }
  function center(b) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  // Where the packet dot goes for a step's `at`.
  function pointFor(L, at, fallback) {
    if (!at) return fallback;
    if (at.type === 'instance' && L.nodes[at.id]) return center(L.nodes[at.id]);
    if (at.type === 'external' && L.externals[at.id]) return center(L.externals[at.id]);
    if (at.type === 'subnet' && L.subnets[at.id]) { var b = L.subnets[at.id]; return { x: b.x + b.w / 2, y: b.y }; }
    if (at.type === 'route' && L.routes[at.id]) return L.routes[at.id];
    if (at.type === 'eni' && L.gateways[at.id] && L.gateways[at.id].enis && L.gateways[at.id].enis[at.subnet]) return center(L.gateways[at.id].enis[at.subnet]);
    if (at.type === 'gateway' && L.gateways[at.id]) {
      var g = L.gateways[at.id];
      if (g.enis) { var k = Object.keys(g.enis)[0]; return fallback || (k ? center(g.enis[k]) : null); }
      return center(g);
    }
    return fallback;
  }

  function shortName(i) { var n = i.name || i.id; return cap(n.length > 24 ? n.replace(/ \(.*\)$/, '') : n); }

  // ------------------------------------------------------------------ drawing
  function draw(m, L) {
    var tid = uid('t'), did = uid('d');
    var svg = s('svg', { class: 'wvt-svg', viewBox: '0 0 ' + L.w + ' ' + L.h, width: L.w, height: L.h, role: 'img', 'aria-labelledby': tid + ' ' + did, focusable: 'false',
      style: 'min-width:' + Math.ceil(L.w * 11 / 12) + 'px;max-width:' + L.w + 'px' });
    svg.appendChild(s('title', { id: tid }, 'Diagram of ' + m.vpc.id + ' (' + m.vpc.cidr + ')'));
    svg.appendChild(s('desc', { id: did }, m.azs.length + ' Availability Zone columns with public, private (app) and isolated (data) subnets, the gateways and endpoints, and the internet and AWS services outside the VPC. The step log below the diagram describes every hop in words.'));
    var edges = s('g', { class: 'wvt-edges' });
    svg.appendChild(edges);
    function line(a, b, cls) { edges.appendChild(s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'wvt-edge ' + (cls || '') })); }
    function text(x, y, str, cls, anchor) { return s('text', { x: x, y: y, class: cls, 'text-anchor': anchor || 'start' }, str); }
    var v = L.vpc;
    svg.appendChild(s('rect', { x: v.x, y: v.y, width: v.w, height: v.h, rx: 14, class: 'wvt-vpc' }));
    svg.appendChild(text(v.x + 12, v.y + 22, m.vpc.id + ' · ' + m.vpc.cidr + ' · ' + m.vpc.region, 'wvt-t'));
    m.azs.forEach(function (az) { svg.appendChild(text(L.azX[az] + CW / 2, v.y + 45, az, 'wvt-az', 'middle')); });
    m.subnets.forEach(function (sn) {
      var b = L.subnets[sn.id];
      var g = s('g', { class: 'wvt-subnet-g', 'data-subnet': sn.id });
      g.appendChild(s('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, class: 'wvt-subnet wvt-' + (TIERS.indexOf(sn.tier) >= 0 ? sn.tier : 'private') }));
      g.appendChild(text(b.x + 10, b.y + 18, sn.id + ' · ' + sn.cidr, 'wvt-t'));
      g.appendChild(text(b.x + 10, b.y + 34, (TIER_LABEL[sn.tier] || sn.tier) + ' · ' + sn.routeTable + ' · ' + sn.nacl, 'wvt-s'));
      var r = L.routes[sn.id];
      g.appendChild(s('g', { class: 'wvt-rtg' }, s('title', null, 'Route table ' + sn.routeTable),
        s('circle', { cx: r.x, cy: r.y, r: 7.5, class: 'wvt-rt' }),
        s('path', { d: 'M' + (r.x - 4) + ' ' + r.y + 'h8M' + r.x + ' ' + (r.y - 4) + 'v8', class: 'wvt-rtx' })));
      svg.appendChild(g);
    });
    function chip(c, l1, l2, cls) {
      var g = s('g', { class: 'wvt-chip-g' });
      g.appendChild(s('rect', { x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, class: 'wvt-chip ' + (cls || '') }));
      g.appendChild(text(c.x + 8, c.y + 14, l1, 'wvt-ct'));
      g.appendChild(text(c.x + 8, c.y + 28, l2, 'wvt-s'));
      svg.appendChild(g);
    }
    m.instances.forEach(function (i) { chip(L.nodes[i.id], shortName(i), i.ip + (i.publicIp ? ' · public ' + i.publicIp : ''), 'wvt-k-' + (i.kind || 'instance')); });
    m.gateways.forEach(function (g) {
      var b = L.gateways[g.id];
      if (!b) return;
      if (g.type === 'nat') { chip(b, g.id + ' (NAT gateway)', g.ip + ' · EIP ' + (g.publicIp || 'none'), 'wvt-k-nat'); return; }
      if (g.type === 'interface-endpoint') {
        Object.keys(b.enis).forEach(function (sub) {
          var e = (g.enis || []).filter(function (x) { return x.subnet === sub; })[0];
          chip(b.enis[sub], g.id + (g.off ? ' (deleted)' : ''), e.ip + ' · ' + (g.securityGroups || []).join(', '), 'wvt-k-eni');
        });
        return;
      }
      svg.appendChild(s('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 8, class: 'wvt-gw' + (g.off ? ' is-off' : '') }));
      svg.appendChild(text(b.x + b.w / 2, b.y + 17, g.id + (g.off ? ' (off)' : ''), 'wvt-gt', 'middle'));
    });
    m.externals.forEach(function (x) {
      var b = L.externals[x.id];
      if (!b) return;
      svg.appendChild(s('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, class: 'wvt-ext wvt-' + x.kind }));
      var nm = x.name.replace(/ \(.*\)$/, '');
      if (nm.length > 16 && x.kind === 'aws') nm = nm.replace(/^(AWS|Amazon) /, '');
      svg.appendChild(text(b.x + 9, b.y + 19, cap(nm), 'wvt-t'));
      svg.appendChild(text(b.x + 9, b.y + 35, x.ip, 'wvt-s'));
    });
    // faint connectors: internet <-> internet gateway, endpoint <-> service, transit gateway <-> on-premises
    var igw = m.gateways.filter(function (g) { return g.type === 'igw'; })[0];
    if (igw && L.gateways[igw.id]) m.externals.forEach(function (x) { if (x.kind === 'internet' && L.externals[x.id]) line(center(L.externals[x.id]), center(L.gateways[igw.id])); });
    m.gateways.forEach(function (g) {
      if (g.type !== 'gateway-endpoint' || !L.gateways[g.id]) return;
      var svc = m.externals.filter(function (x) { return x.kind === 'aws' && x.service === g.service; })[0];
      if (svc && L.externals[svc.id]) line(center(L.gateways[g.id]), center(L.externals[svc.id]));
    });
    m.gateways.forEach(function (g) {
      if (!/^(tgw|vgw)$/.test(g.type) || !L.gateways[g.id]) return;
      m.externals.forEach(function (x) { if (x.kind === 'onprem' && L.externals[x.id]) line(center(L.gateways[g.id]), center(L.externals[x.id])); });
    });
    var hl = s('rect', { class: 'wvt-hl', x: 0, y: 0, width: 0, height: 0, rx: 10 });
    var trail = s('polyline', { class: 'wvt-trail', points: '' });
    var marks = s('g', { class: 'wvt-marks' });
    var dot = s('circle', { class: 'wvt-dot', r: 7, cx: -20, cy: -20 });
    svg.appendChild(hl);
    svg.appendChild(trail);
    svg.appendChild(marks);
    svg.appendChild(dot);
    return { svg: svg, dot: dot, trail: trail, marks: marks, hl: hl };
  }
  // The box to outline for a step (subnet for NACL and route steps, node or gateway otherwise).
  function boxFor(L, at) {
    if (!at) return null;
    if ((at.type === 'subnet' || at.type === 'route') && L.subnets[at.id]) return L.subnets[at.id];
    if (at.type === 'instance') return L.nodes[at.id] || null;
    if (at.type === 'external') return L.externals[at.id] || null;
    if (at.type === 'eni' && L.gateways[at.id] && L.gateways[at.id].enis) return L.gateways[at.id].enis[at.subnet] || null;
    if (at.type === 'gateway' && L.gateways[at.id] && !L.gateways[at.id].enis) return L.gateways[at.id];
    return null;
  }
  var WHERE = [['', 'Where? (optional)'], ['sg', 'A security group'], ['nacl', 'A network ACL'], ['route', 'A route table'], ['gateway', 'A gateway or endpoint'], ['policy', 'An endpoint or resource policy'], ['other', 'Somewhere else']];
  var DIRS = [['', 'Direction (optional)'], ['request', 'On the request'], ['reply', 'On the reply']];

  // ------------------------------------------------------------------ the widget
  function mount(hostEl, opts) {
    var presetId = V.presets.indexOf(opts.preset) >= 0 ? opts.preset : 'kl-3tier';
    var model = V.preset(presetId);
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};
    var st = { scenarioId: model.defaultScenario || 'custom', result: null, frames: [], idx: 0, playing: false, speed: 1, revealed: false, predictOn: true, hidden: false, pos: null, solved: false };
    var timers = [], raf = 0, L = null, D = null;
    var name = uid('w');
    var root = h('div', { class: 'w-vpc-trace', role: 'group', 'aria-label': 'VPC packet-path tracer: ' + presetId });
    hostEl.appendChild(root);

    // ---- header, note, puzzle
    var titleEl = h('strong', { class: 'wvt-title' });
    var introEl = h('p', { class: 'wvt-intro small' });
    root.appendChild(h('div', { class: 'wvt-head' },
      h('div', { class: 'row' }, titleEl, h('span', { class: 'badge badge-info' }, 'Simulation')),
      introEl,
      h('p', { class: 'wvt-note small' }, NOTE)));
    var puzzleEl = h('div', { class: 'wvt-puzzle card card-flat', hidden: true });
    root.appendChild(puzzleEl);
    function renderHeader() {
      titleEl.textContent = model.title + (presetId !== 'kl-3tier' ? ' · ' + presetId : '');
      introEl.textContent = model.intro || '';
      clear(puzzleEl);
      puzzleEl.hidden = !model.puzzle;
      if (!model.puzzle) return;
      var ansId = uid('ans');
      var ans = h('div', { id: ansId, class: 'wvt-answer', hidden: !st.revealed }, h('p', null, h('strong', null, 'Answer: '), model.puzzle.answer));
      var btn = h('button', { type: 'button', class: 'btn btn-sm', 'aria-expanded': st.revealed ? 'true' : 'false', 'aria-controls': ansId }, st.revealed ? 'Hide the answer' : 'Reveal the answer');
      btn.addEventListener('click', function () {
        st.revealed = !st.revealed;
        ans.hidden = !st.revealed;
        btn.setAttribute('aria-expanded', st.revealed ? 'true' : 'false');
        btn.textContent = st.revealed ? 'Hide the answer' : 'Reveal the answer';
        if (st.result) { st.hidden = false; replayAll(); }
      });
      add(puzzleEl, [h('p', null, h('span', { class: 'badge badge-accent' }, 'Puzzle'), ' ', model.puzzle.prompt), h('div', { class: 'row' }, btn), ans]);
    }

    // ---- drawing
    var canvas = h('div', { class: 'wvt-canvas', tabindex: '0', role: 'group', 'aria-label': 'VPC diagram (scrolls sideways on small screens)' });
    root.appendChild(canvas);
    function redraw() {
      L = layout(model);
      D = draw(model, L);
      clear(canvas);
      canvas.appendChild(D.svg);
      st.pos = null;
    }

    // ---- pickers
    var scenSel = h('select', { class: 'select' });
    var srcSel = h('select', { class: 'select' });
    var dstSel = h('select', { class: 'select' });
    var protoSel = select([['tcp', 'TCP'], ['udp', 'UDP'], ['icmp', 'ICMP (ping)']], 'tcp');
    var portIn = h('input', { class: 'input wvt-port', type: 'number', min: '1', max: '65535', step: '1', inputmode: 'numeric' });
    var legNote = h('p', { class: 'small muted wvt-legnote' });
    root.appendChild(h('fieldset', { class: 'wvt-pick' }, h('legend', { class: 'visually-hidden' }, 'What to trace'),
      h('div', { class: 'wvt-grid' }, h('div', { class: 'wvt-wide' }, field('Scenario', scenSel)), field('Source', srcSel), field('Destination', dstSel), field('Protocol', protoSel), field('Destination port', portIn)),
      legNote));
    function fillPickers() {
      clear(scenSel);
      model.scenarios.forEach(function (sc) { scenSel.appendChild(h('option', { value: sc.id }, sc.label)); });
      scenSel.appendChild(h('option', { value: 'custom' }, 'Custom: pick the source and destination below'));
      clear(srcSel);
      V.listSources(model).forEach(function (x) { srcSel.appendChild(h('option', { value: x.id }, cap(x.name) + ' · ' + x.ip)); });
      clear(dstSel);
      V.listDestinations(model).forEach(function (x) { dstSel.appendChild(h('option', { value: x.id }, cap(x.name) + ' · ' + x.ip)); });
      if (!V.byId(model.scenarios, st.scenarioId)) st.scenarioId = 'custom';
      scenSel.value = st.scenarioId;
      applyScenario();
    }
    function applyScenario() {
      var sc = V.byId(model.scenarios, st.scenarioId);
      if (!sc) { legNote.textContent = ''; return; }
      var l0 = sc.legs[0];
      srcSel.value = l0.source;
      dstSel.value = l0.destination;
      protoSel.value = l0.protocol || 'tcp';
      portIn.value = String(l0.port);
      portIn.disabled = protoSel.value === 'icmp';
      legNote.textContent = sc.legs.length > 1 ? 'This scenario has ' + sc.legs.length + ' connections; the pickers show the first. Changing a picker switches to a custom trace.' : '';
    }
    function toCustom() { st.scenarioId = 'custom'; scenSel.value = 'custom'; legNote.textContent = ''; stale(); }
    scenSel.addEventListener('change', function () { st.scenarioId = scenSel.value; applyScenario(); stale(); });
    srcSel.addEventListener('change', toCustom);
    dstSel.addEventListener('change', function () { portIn.value = String(V.defaultPort(model, dstSel.value)); toCustom(); });
    protoSel.addEventListener('change', function () { portIn.disabled = protoSel.value === 'icmp'; toCustom(); });
    portIn.addEventListener('input', toCustom);
    function currentScenario() {
      var sc = V.byId(model.scenarios, st.scenarioId);
      if (sc) return sc;
      return { id: 'custom', label: 'Custom trace', legs: [{ source: srcSel.value, destination: dstSel.value, protocol: protoSel.value, port: Number(portIn.value), label: '' }] };
    }
    // ---- predict first
    var predSwitch = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': 'true' }, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', null, 'Predict first'));
    var passR = h('input', { type: 'radio', name: name + '-pred', value: 'pass' });
    var failR = h('input', { type: 'radio', name: name + '-pred', value: 'fail' });
    var whereSel = select(WHERE, '');
    var dirSel = select(DIRS, '');
    whereSel.setAttribute('aria-label', 'Which component blocks it');
    dirSel.setAttribute('aria-label', 'On the request or on the reply');
    var predBody = h('div', { class: 'wvt-predbody' },
      h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Your prediction' },
        h('label', null, passR, h('span', null, 'It gets through, both ways')),
        h('label', null, failR, h('span', null, 'It is blocked'))),
      h('div', { class: 'row' }, whereSel, dirSel));
    var predFs = h('fieldset', { class: 'wvt-predict' }, h('legend', null, 'Your prediction'), h('div', { class: 'row' }, predSwitch, h('span', { class: 'small muted' }, 'Decide before you trace: does it get through, and if not, which component blocks it?')), predBody);
    root.appendChild(predFs);
    function syncPredict() {
      predBody.hidden = !st.predictOn;
      whereSel.disabled = dirSel.disabled = !failR.checked;
    }
    predSwitch.addEventListener('click', function () { st.predictOn = !st.predictOn; predSwitch.setAttribute('aria-checked', st.predictOn ? 'true' : 'false'); syncPredict(); });
    [passR, failR].forEach(function (r) { r.addEventListener('change', syncPredict); });

    // ---- actions, controls, result, log
    var traceBtn = h('button', { type: 'button', class: 'btn btn-primary' }, 'Trace');
    var allBtn = h('button', { type: 'button', class: 'btn' }, 'Show all steps');
    var ctl = Widgets.controls({ label: 'Packet trace controls', onPlay: play, onPause: pause, onStep: stepOnce, onReset: resetTrace, onSpeed: function (x) { st.speed = x || 1; } });
    root.appendChild(h('div', { class: 'row wvt-actions' }, traceBtn, allBtn));
    root.appendChild(ctl.el);
    var resultEl = h('div', { class: 'wvt-result', role: 'status' });
    var logEl = h('ol', { class: 'wvt-log', 'aria-live': 'polite', 'aria-relevant': 'additions', 'aria-label': 'Trace steps' });
    var live = h('p', { class: 'visually-hidden', 'aria-live': 'assertive' });
    root.appendChild(resultEl);
    root.appendChild(logEl);
    root.appendChild(live);
    function say(t) { live.textContent = ''; timers.push(setTimeout(function () { live.textContent = t; }, 30)); }
    traceBtn.addEventListener('click', function () { runTrace(true); });
    allBtn.addEventListener('click', function () { if (!st.result) { if (!runTrace(false)) return; } showAll(); });

    // ---- running a trace
    function prediction() { return { outcome: passR.checked ? 'pass' : failR.checked ? 'fail' : null, where: whereSel.value, dir: dirSel.value }; }
    function stale() {
      if (!st.result) return;
      pause();
      st.result = null;
      st.frames = [];
      st.idx = 0;
      clear(logEl);
      clear(resultEl);
      resultEl.appendChild(h('p', { class: 'small muted' }, 'Something changed: trace again.'));
      clearMarks();
    }
    function clearMarks() {
      if (!D) return;
      clear(D.marks);
      D.trail.setAttribute('points', '');
      D.hl.setAttribute('width', '0');
      D.dot.setAttribute('cx', '-20');
      D.dot.setAttribute('cy', '-20');
      st.pos = null;
    }
    function runTrace(autoplay) {
      if (st.predictOn && !prediction().outcome && !(model.puzzle && st.revealed)) {
        say('Make a prediction first, or switch off Predict first.');
        clear(resultEl);
        resultEl.appendChild(h('p', { class: 'wvt-warn' }, h('span', { class: 'badge badge-warn' }, 'Predict first'), ' Choose "It gets through" or "It is blocked" before tracing, or switch off Predict first.'));
        passR.focus();
        return false;
      }
      pause();
      var sc = currentScenario();
      st.result = V.traceScenario(model, sc);
      st.scenario = sc;
      st.frames = [];
      st.idx = 0;
      st.result.legs.forEach(function (lg, li) {
        st.frames.push({ type: 'leg', leg: lg, li: li });
        lg.steps.forEach(function (stp) { st.frames.push({ type: 'step', leg: lg, li: li, step: stp }); });
      });
      st.hidden = !!model.puzzle && !st.revealed && !st.result.ok;
      clear(logEl);
      clear(resultEl);
      clearMarks();
      if (st.result.error) {
        resultEl.appendChild(h('p', { class: 'wvt-warn' }, h('span', { class: 'badge badge-warn' }, 'Check'), ' ' + st.result.error));
        st.frames = [];
        return false;
      }
      if (st.hidden) {
        ctl.setStepEnabled(false);
        finish();
        return true;
      }
      ctl.setStepEnabled(true);
      if (autoplay && !Widgets.reducedMotion()) play();
      else showFrame();
      return true;
    }
    var playTimer = 0;
    function play() {
      if (!st.result || !st.frames.length) {
        if (!runTrace(false)) { ctl.setPlaying(false); return; }
      }
      if (st.hidden || !st.frames.length) { ctl.setPlaying(false); return; }
      if (st.idx >= st.frames.length) { resetTrace(); }
      st.playing = true;
      ctl.setPlaying(true);
      tick();
    }
    function pause() { st.playing = false; ctl.setPlaying(false); clearTimeout(playTimer); }
    function tick() {
      if (!st.playing) return;
      if (st.idx < st.frames.length) showFrame(false);
      if (st.idx >= st.frames.length) { pause(); return; }
      playTimer = setTimeout(tick, (Widgets.reducedMotion() ? 900 : 1200) / st.speed);
    }
    function stepOnce() {
      if (!st.result || !st.frames.length) { runTrace(false); return; }
      if (st.hidden) return;
      pause();
      if (st.idx < st.frames.length) showFrame(false);
    }
    function resetTrace() {
      pause();
      st.idx = 0;
      clear(logEl);
      clear(resultEl);
      clearMarks();
      if (st.result && !st.hidden) resultEl.appendChild(h('p', { class: 'small muted' }, 'Reset. Press Play or Step to replay the trace.'));
    }
    function showAll() {
      if (st.hidden) return;
      pause();
      while (st.idx < st.frames.length) showFrame(true);
    }
    function replayAll() { pause(); st.idx = 0; clear(logEl); clear(resultEl); clearMarks(); ctl.setStepEnabled(true); showAll(); }

    function describeQuery(q) {
      if (!q) return '';
      var src = V.byId(model.instances, q.source) || V.byId(model.externals, q.source);
      var dst = V.byId(model.instances, q.destination) || V.byId(model.externals, q.destination);
      return cap(src ? src.name : q.source) + ' → ' + (dst ? dst.name : q.destination) + ' · ' + (q.protocol === 'icmp' ? 'ICMP' : q.protocol.toUpperCase() + ' ' + q.port) + ' · source port ' + q.sourcePort;
    }
    function startPoint(lg) {
      var q = lg.query || {};
      if (L.nodes[q.source]) return center(L.nodes[q.source]);
      if (L.externals[q.source]) return center(L.externals[q.source]);
      return { x: L.vpc.x + 20, y: L.vpc.y + 20 };
    }
    // Keep the packet in view when the drawing is wider than its scroll container (narrow screens).
    function follow(p) {
      if (!p || canvas.scrollWidth <= canvas.clientWidth + 1) return;
      var k = D.svg.getBoundingClientRect().width / L.w;
      var x = p.x * k, left = canvas.scrollLeft, w = canvas.clientWidth;
      if (x < left + 40 || x > left + w - 40) {
        var to = Math.max(0, Math.min(canvas.scrollWidth - w, x - w / 2));
        if (typeof canvas.scrollTo === 'function') canvas.scrollTo({ left: to, behavior: Widgets.reducedMotion() ? 'auto' : 'smooth' });
        else canvas.scrollLeft = to;
      }
    }
    function moveDot(p, instant) {
      if (!p) return;
      cancelAnimationFrame(raf);
      var from = st.pos;
      st.pos = p;
      follow(p);
      if (instant || !from || Widgets.reducedMotion()) { D.dot.setAttribute('cx', p.x); D.dot.setAttribute('cy', p.y); return; }
      var t0 = null, dur = 520 / st.speed;
      function frame(ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        D.dot.setAttribute('cx', from.x + (p.x - from.x) * e);
        D.dot.setAttribute('cy', from.y + (p.y - from.y) * e);
        if (k < 1) raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
    }
    function highlight(b, result) {
      if (!b) { D.hl.setAttribute('width', '0'); return; }
      D.hl.setAttribute('x', b.x - 3); D.hl.setAttribute('y', b.y - 3);
      D.hl.setAttribute('width', b.w + 6); D.hl.setAttribute('height', b.h + 6);
      D.hl.setAttribute('class', 'wvt-hl ' + (result === 'fail' ? 'is-fail' : 'is-pass'));
    }
    function candTable(stp) {
      var tb = h('tbody');
      stp.candidates.forEach(function (c) {
        tb.appendChild(h('tr', { class: c.winner ? 'is-winner' : null },
          h('td', null, h('code', null, c.dest)), h('td', null, h('code', null, c.target)),
          h('td', null, c.matches ? 'contains it' + (c.via ? ' (' + c.via + ')' : '') : 'no'),
          h('td', { class: 'num' }, c.matches ? '/' + c.prefix : '–'),
          h('td', null, c.winner ? h('span', { class: 'badge badge-accent' }, 'winner') : '')));
      });
      return h('div', { class: 'table-wrap wvt-candwrap', tabindex: '0', role: 'group', 'aria-label': 'Route candidates for hop ' + stp.hop }, h('table', { class: 'tbl wvt-cands' }, h('caption', null, 'Routes in ' + stp.component.replace(/^Route table /, '')),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Destination'), h('th', { scope: 'col' }, 'Target'), h('th', { scope: 'col' }, 'Match'), h('th', { scope: 'col', class: 'num' }, 'Prefix'), h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'Winner')))), tb));
    }
    function stepItem(stp) {
      var pass = stp.result === 'pass';
      var li = h('li', { class: 'wvt-step ' + (pass ? 'is-pass' : 'is-fail') },
        h('p', { class: 'wvt-stephead' }, h('span', { class: 'badge ' + (pass ? 'badge-ok' : 'badge-bad') }, pass ? 'Pass' : 'Blocked'), ' ',
          h('strong', null, 'Hop ' + stp.hop + ' · ' + (stp.dir === 'reply' ? 'reply' : 'request')), ' · ' + cap(stp.component)),
        h('p', { class: 'wvt-check' }, stp.check + ': ', h('code', null, stp.matched)),
        h('p', { class: 'wvt-expl' }, stp.explanation));
      if (stp.candidates && stp.candidates.length) li.appendChild(candTable(stp));
      return li;
    }
    function showFrame(instant) {
      var f = st.frames[st.idx];
      if (!f) return;
      st.idx += 1;
      var cur = logEl.querySelector('[aria-current]');
      if (cur) cur.removeAttribute('aria-current');
      if (f.type === 'leg') {
        logEl.appendChild(h('li', { class: 'wvt-legh' }, f.leg.label ? h('strong', null, f.leg.label + ': ') : null, describeQuery(f.leg.query)));
        var p0 = startPoint(f.leg);
        st.trail = [p0];
        D.trail.setAttribute('points', p0.x + ',' + p0.y);
        moveDot(p0, true);
        highlight(null);
      } else {
        var li = stepItem(f.step);
        li.setAttribute('aria-current', 'step');
        logEl.appendChild(li);
        var p = pointFor(L, f.step.at, st.pos) || st.pos;
        moveDot(p, instant);
        if (p) {
          st.trail.push(p);
          D.trail.setAttribute('points', st.trail.map(function (q) { return q.x + ',' + q.y; }).join(' '));
          D.marks.appendChild(s('circle', { cx: p.x, cy: p.y, r: f.step.result === 'fail' ? 7 : 4.5, class: 'wvt-mark ' + (f.step.result === 'fail' ? 'is-fail' : 'is-pass') }));
        }
        highlight(boxFor(L, f.step.at), f.step.result);
      }
      if (st.idx >= st.frames.length) finish();
    }
    function finish() {
      clear(resultEl);
      var r = st.result;
      var multi = r.legs.length > 1;
      var head = h('p', { class: 'wvt-sum' }, h('span', { class: 'badge ' + (r.ok ? 'badge-ok' : 'badge-bad') }, r.ok ? 'Works' : 'Blocked'), ' ');
      if (st.hidden) {
        add(head, 'It does not work. Puzzle mode hides the hop-by-hop trace: inspect the configuration in the editor below, fix what you find and trace again, or reveal the answer.');
        logEl.appendChild(h('li', { class: 'wvt-legh' }, 'Puzzle mode: ' + r.legs.length + (multi ? ' connections' : ' connection') + ' traced, ' + r.legs.filter(function (l) { return !l.ok; }).length + ' blocked. The hops stay hidden until you fix it or reveal the answer.'));
      } else if (r.ok) add(head, multi ? 'All ' + r.legs.length + ' connections work in both directions.' : r.legs[0].summary);
      else add(head, r.legs.filter(function (l) { return !l.ok; }).map(function (l) { return (multi ? (l.label || 'Connection ' + (l.leg + 1)) + ': ' : '') + l.summary; }).join(' '));
      resultEl.appendChild(head);
      if (!st.hidden && multi) {
        var ul = h('ul', { class: 'wvt-legsum' });
        r.legs.forEach(function (l, i) { ul.appendChild(h('li', null, h('span', { class: 'badge ' + (l.ok ? 'badge-ok' : 'badge-bad') }, l.ok ? 'Works' : 'Blocked'), ' ', (l.label || 'Connection ' + (i + 1)))); });
        resultEl.appendChild(ul);
      }
      var pr = prediction();
      if (st.predictOn && pr.outcome) {
        var sc = V.scorePrediction(r, pr);
        var txt = st.hidden ? (sc.outcomeCorrect ? 'Right: it is blocked. Now find exactly where, and fix it.' : 'Not this time: it is blocked.') : sc.text;
        resultEl.appendChild(h('p', { class: 'wvt-pred' }, h('span', { class: 'badge ' + ((st.hidden ? sc.outcomeCorrect : sc.correct) ? 'badge-ok' : 'badge-warn') }, 'Your prediction'), ' ', txt));
      }
      if ((model.puzzle || model.checkpoint) && r.ok && !st.solved) {
        st.solved = true;
        resultEl.appendChild(h('p', null, h('span', { class: 'badge badge-ok' }, 'Solved'), ' ', model.puzzle ? 'It works now. Compare your fix with the answer.' : 'Both connections work now: you found and fixed the faults.'));
        onEvent({ type: 'solved', preset: presetId });
      }
      onEvent({ type: 'trace', ok: r.ok, preset: presetId });
    }

    // ---- edit panel
    var editBody = h('div', { class: 'wvt-editbody' });
    var editMsg = h('p', { class: 'wvt-editmsg small', role: 'status' });
    root.appendChild(h('details', { class: 'wvt-edit' }, h('summary', null, 'Edit the network: routes, network ACLs, security groups and endpoints'), editMsg, editBody));
    function changed(res, key) {
      if (res && !res.ok) { editMsg.textContent = res.error; editMsg.className = 'wvt-editmsg small is-error'; renderEditor(key); return; }
      editMsg.textContent = 'Changed. Trace again to see the effect.';
      editMsg.className = 'wvt-editmsg small';
      redraw();
      stale();
      renderEditor(key);
    }
    function tableOf(caption, cols, body) {
      return h('div', { class: 'table-wrap' }, h('table', { class: 'tbl wvt-etbl' }, h('caption', null, caption),
        h('thead', null, h('tr', null, cols.map(function (c) { return h('th', { scope: 'col' }, c || h('span', { class: 'visually-hidden' }, 'Remove')); }))), body));
    }
    function check(on, label, key, onChange, disabled) {
      var cb = h('input', { type: 'checkbox', 'aria-label': label, 'data-key': key });
      cb.checked = !!on;
      cb.disabled = !!disabled;
      cb.addEventListener('change', function () { onChange(cb.checked); });
      return cb;
    }
    function removeBtn(label, key, fn) {
      var b = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'aria-label': label, 'data-key': key }, 'Remove');
      b.addEventListener('click', fn);
      return b;
    }
    function inp(attrs) { return h('input', Object.assign({ class: 'input input-sm', type: 'text', autocomplete: 'off', spellcheck: 'false' }, attrs)); }
    function addForm(title, fields, onAdd, key) {
      var btn = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': key }, 'Add');
      btn.addEventListener('click', onAdd);
      return h('div', { class: 'wvt-addform', role: 'group', 'aria-label': title }, fields.map(function (f) { return field(f[0], f[1]); }), h('div', { class: 'wvt-addbtn' }, btn));
    }
    function peerText(p) { return V.labels.peer(model, p); }
    function stmtText(x) {
      var a = [].concat(x.Action || x.NotAction || []).join(', ');
      var r = [].concat(x.Resource || x.NotResource || []).join(', ');
      var c = x.Condition ? ' if ' + Object.keys(x.Condition).map(function (op) { return Object.keys(x.Condition[op]).map(function (k) { return k + ' ' + op + ' ' + [].concat(x.Condition[op][k]).join(' or '); }).join(' and '); }).join(' and ') : '';
      return (x.Sid || 'Statement') + ': ' + x.Effect + ' ' + (x.NotAction ? 'everything except ' : '') + a + ' on ' + r + c;
    }
    function protoSelect(key, label) { var el = select([['tcp', 'TCP'], ['udp', 'UDP'], ['icmp', 'ICMP'], ['all', 'All traffic']], 'tcp', { class: 'select input-sm', 'data-key': key }); el.setAttribute('aria-label', label || 'Protocol'); return el; }
    function dirSelect(key) { return select([['inbound', 'Inbound'], ['outbound', 'Outbound']], 'outbound', { class: 'select input-sm', 'data-key': key }); }
    function renderEditor(focusKey) {
      clear(editBody);
      var listId = uid('dl');
      var dl = h('datalist', { id: listId }, h('option', { value: '0.0.0.0/0' }), model.prefixLists.map(function (p) { return h('option', { value: p.id }, p.name); }),
        model.securityGroups.map(function (g) { return h('option', { value: g.id }); }));
      editBody.appendChild(dl);
      function sec(title, kids) { editBody.appendChild(h('div', { class: 'wvt-esec' }, h('h3', { class: 'wvt-eh' }, title), kids)); }

      // subnets and associations
      var sb = h('tbody');
      model.subnets.forEach(function (sn) {
        var k1 = 'sn:' + sn.id + ':rt', k2 = 'sn:' + sn.id + ':nacl';
        var rtS = select(model.routeTables.map(function (r) { return [r.id, r.id]; }), sn.routeTable, { class: 'select input-sm', 'aria-label': 'Route table for ' + sn.id, 'data-key': k1 });
        var naS = select(model.nacls.map(function (n) { return [n.id, n.id]; }), sn.nacl, { class: 'select input-sm', 'aria-label': 'Network ACL for ' + sn.id, 'data-key': k2 });
        rtS.addEventListener('change', function () { changed(V.setAssociation(model, sn.id, 'routeTable', rtS.value), k1); });
        naS.addEventListener('change', function () { changed(V.setAssociation(model, sn.id, 'nacl', naS.value), k2); });
        sb.appendChild(h('tr', null, h('th', { scope: 'row' }, sn.id), h('td', null, rtS), h('td', null, naS), h('td', null, sn.az), h('td', null, h('code', null, sn.cidr))));
      });
      sec('Subnets', tableOf('Each subnet uses one route table and one network ACL', ['Subnet', 'Route table', 'Network ACL', 'AZ', 'CIDR'], sb));

      // route tables
      var targets = model.gateways.filter(function (g) { return /^(igw|nat|gateway-endpoint|tgw|vgw|pcx|eigw)$/.test(g.type); }).map(function (g) { return [g.id, g.id + ' (' + ({ igw: 'internet gateway', nat: 'NAT gateway', 'gateway-endpoint': 'gateway endpoint', tgw: 'transit gateway', vgw: 'virtual private gateway', pcx: 'peering', eigw: 'egress-only gateway' }[g.type]) + ')']; });
      var rtKids = [];
      model.routeTables.forEach(function (rt) {
        var tb = h('tbody');
        rt.routes.forEach(function (r, i) {
          var key = 'rt:' + rt.id + ':' + i;
          var missing = r.target !== 'local' && !V.byId(model.gateways, r.target);
          tb.appendChild(h('tr', { class: r.off ? 'is-off' : null },
            h('td', null, check(!r.off, 'Route ' + r.dest + ' to ' + r.target + ' active', key, function (on) { changed(V.setRouteActive(model, rt.id, i, on), key); }, r.target === 'local')),
            h('td', null, h('code', null, peerText(r.dest))),
            h('td', null, h('code', null, r.target), missing || r.target === 'blackhole' ? h('span', { class: 'badge badge-bad' }, 'blackhole') : null),
            h('td', null, r.added ? removeBtn('Remove route ' + r.dest, key + ':rm', function () { changed(V.removeRoute(model, rt.id, i), 'rt:' + rt.id + ':add'); }) : null)));
        });
        var dIn = inp({ list: listId, placeholder: '0.0.0.0/0', 'data-key': 'rt:' + rt.id + ':dest' });
        var tSel = select(targets, '', { class: 'select input-sm', 'data-key': 'rt:' + rt.id + ':target' });
        var used = model.subnets.filter(function (s2) { return s2.routeTable === rt.id; }).map(function (s2) { return s2.id; }).join(', ') || 'no subnet';
        rtKids.push(h('div', { class: 'wvt-ebox' }, tableOf(rt.id + ' (used by ' + used + ')', ['Active', 'Destination', 'Target', ''], tb),
          addForm('Add a route to ' + rt.id, [['Destination', dIn], ['Target', tSel]], function () { changed(V.addRoute(model, rt.id, dIn.value, tSel.value), 'rt:' + rt.id + ':add'); }, 'rt:' + rt.id + ':add')));
      });
      sec('Route tables', rtKids);

      // network ACLs
      var naclKids = [];
      model.nacls.forEach(function (n) {
        var used = model.subnets.filter(function (s2) { return s2.nacl === n.id; }).map(function (s2) { return s2.id; }).join(', ') || 'no subnet';
        var boxes = ['inbound', 'outbound'].map(function (dir) {
          var tb = h('tbody');
          (n[dir] || []).slice().sort(function (a, b) { return a.rule - b.rule; }).forEach(function (r) {
            var key = 'nacl:' + n.id + ':' + dir + ':' + r.rule;
            tb.appendChild(h('tr', { class: r.off ? 'is-off' : null },
              h('td', null, check(!r.off, dir + ' rule ' + r.rule + ' active', key, function (on) { changed(V.setNaclRuleActive(model, n.id, dir, r.rule, on), key); })),
              h('td', { class: 'num' }, String(r.rule)), h('td', null, V.labels.traffic(r.proto, r.ports)), h('td', null, h('code', null, r.cidr)),
              h('td', null, h('span', { class: 'badge ' + (r.action === 'deny' ? 'badge-bad' : 'badge-ok') }, r.action)),
              h('td', null, r.added ? removeBtn('Remove ' + dir + ' rule ' + r.rule, key + ':rm', function () { changed(V.removeNaclRule(model, n.id, dir, r.rule), 'nacl:' + n.id + ':add'); }) : null)));
          });
          tb.appendChild(h('tr', { class: 'is-star' }, h('td', null, ''), h('td', { class: 'num' }, '*'), h('td', null, 'all traffic'), h('td', null, h('code', null, '0.0.0.0/0')), h('td', null, h('span', { class: 'badge badge-bad' }, 'deny')), h('td', null, '')));
          return tableOf(cap(dir) + ' rules', ['Active', 'Rule', 'Traffic', dir === 'inbound' ? 'Source' : 'Destination', 'Action', ''], tb);
        });
        var k = 'nacl:' + n.id;
        var dS = dirSelect(k + ':dir'), num = inp({ type: 'number', min: '1', max: '32766', value: '90', class: 'input input-sm wvt-n', 'data-key': k + ':num' });
        var pS = protoSelect(k + ':proto'), ports = inp({ value: '1024-65535', 'data-key': k + ':ports' }), cidr = inp({ value: '0.0.0.0/0', 'data-key': k + ':cidr' });
        var aS = select([['allow', 'Allow'], ['deny', 'Deny']], 'allow', { class: 'select input-sm', 'data-key': k + ':action' });
        naclKids.push(h('div', { class: 'wvt-ebox' }, h('p', { class: 'wvt-ebox-h' }, h('strong', null, n.id), ' ', h('span', { class: 'muted small' }, 'used by ' + used + '. Stateless: lowest number first, first match wins.')), boxes,
          addForm('Add a rule to ' + n.id, [['Direction', dS], ['Rule number', num], ['Protocol', pS], ['Ports', ports], [dS.value === 'inbound' ? 'Source CIDR' : 'CIDR', cidr], ['Action', aS]],
            function () { changed(V.addNaclRule(model, n.id, dS.value, { rule: num.value, proto: pS.value, ports: ports.value, cidr: cidr.value, action: aS.value }), k + ':add'); }, k + ':add')));
      });
      sec('Network ACLs', naclKids);

      // security groups
      var sgKids = [];
      model.securityGroups.forEach(function (g) {
        var boxes = ['inbound', 'outbound'].map(function (dir) {
          var tb = h('tbody');
          (g[dir] || []).forEach(function (r, i) {
            var key = 'sg:' + g.id + ':' + dir + ':' + i;
            tb.appendChild(h('tr', { class: r.off ? 'is-off' : null },
              h('td', null, check(!r.off, dir + ' rule ' + V.labels.sgRule(model, r, dir) + ' active', key, function (on) { changed(V.setSgRuleActive(model, g.id, dir, i, on), key); })),
              h('td', null, V.labels.traffic(r.proto, r.ports)), h('td', null, h('code', null, peerText(r.peer))),
              h('td', null, r.added ? removeBtn('Remove ' + dir + ' rule ' + (i + 1) + ' of ' + g.id, key + ':rm', function () { changed(V.removeSgRule(model, g.id, dir, i), 'sg:' + g.id + ':add'); }) : null)));
          });
          if (!(g[dir] || []).length) tb.appendChild(h('tr', null, h('td', { colspan: '4', class: 'muted' }, 'No ' + dir + ' rules.')));
          return tableOf(cap(dir) + ' rules', ['Active', 'Traffic', dir === 'inbound' ? 'Source' : 'Destination', ''], tb);
        });
        var k = 'sg:' + g.id;
        var dS = dirSelect(k + ':dir'), pS = protoSelect(k + ':proto'), ports = inp({ value: '8080', 'data-key': k + ':ports' }), peer = inp({ list: listId, value: '', placeholder: 'kl-alb-sg, CIDR or pl-…', 'data-key': k + ':peer' });
        dS.value = 'inbound';
        var users = model.instances.filter(function (i) { return (i.securityGroups || []).indexOf(g.id) >= 0; }).map(function (i) { return i.name; })
          .concat(model.gateways.filter(function (x) { return (x.securityGroups || []).indexOf(g.id) >= 0; }).map(function (x) { return x.id; }));
        sgKids.push(h('div', { class: 'wvt-ebox' }, h('p', { class: 'wvt-ebox-h' }, h('strong', null, g.id), ' ', h('span', { class: 'muted small' }, (g.desc ? g.desc + '; ' : '') + 'on ' + (users.join(', ') || 'nothing') + '. Stateful and allow-only.')), boxes,
          addForm('Add a rule to ' + g.id, [['Direction', dS], ['Protocol', pS], ['Ports', ports], ['Source or destination', peer]],
            function () { changed(V.addSgRule(model, g.id, dS.value, { proto: pS.value, ports: ports.value, peer: peer.value }), k + ':add'); }, k + ':add')));
      });
      sec('Security groups', sgKids);
      // gateways, endpoints and policies
      var gwKids = [];
      var gl = h('ul', { class: 'wvt-elist' });
      model.gateways.forEach(function (g) {
        var key = 'gw:' + g.id;
        if (g.type === 'igw' || g.type === 'interface-endpoint' || g.type === 'eigw') {
          var what = { igw: 'internet gateway attached', eigw: 'egress-only internet gateway attached', 'interface-endpoint': 'interface endpoint for ' + V.labels.service(g.service) + ' (private DNS on)' }[g.type];
          gl.appendChild(h('li', null, h('label', { class: 'check' }, check(!g.off, g.id + ' ' + what, key, function (on) { changed(V.setGatewayActive(model, g.id, on), key); }), h('span', null, h('code', null, g.id), ' ' + what))));
        } else if (g.type === 'nat') {
          gl.appendChild(h('li', null, h('code', null, g.id), ' NAT gateway in ' + g.subnet + ' (' + g.ip + ', Elastic IP ' + (g.publicIp || 'none') + ') ', removeBtn('Remove ' + g.id, key + ':rm', function () { changed(V.removeGateway(model, g.id), 'gw:nat:add'); })));
        }
      });
      var natSub = select(model.subnets.map(function (x) { return [x.id, x.id + (x.tier === 'public' ? ' (public)' : '')]; }), (model.subnets.filter(function (x) { return x.tier === 'public'; })[0] || model.subnets[0]).id, { class: 'select input-sm', 'data-key': 'gw:nat:subnet' });
      gwKids.push(gl, addForm('Add a NAT gateway', [['NAT gateway subnet', natSub]], function () {
        var r = V.addNat(model, natSub.value);
        changed(r, 'gw:nat:add');
        if (r.ok) editMsg.textContent = 'Added ' + r.id + '. Add a 0.0.0.0/0 route to it in the private route table, then trace again.';
      }, 'gw:nat:add'));
      model.gateways.filter(function (g) { return g.type === 'gateway-endpoint'; }).forEach(function (g) {
        var key = 'pol:' + g.id;
        var full = !g.policy;
        var items = h('ul', { class: 'wvt-elist' });
        items.appendChild(h('li', null, h('label', { class: 'check' }, check(full, g.id + ': use the default full-access policy', key + ':full', function (on) { changed(V.setFullAccess(model, g.id, on), key + ':full'); }, !g.policy && !g.policyBackup), h('span', null, 'Use the default full-access policy'))));
        if (g.policy) (g.policy.Statement || []).forEach(function (x, i) {
          items.appendChild(h('li', null, h('label', { class: 'check' }, check(!x.off, g.id + ' statement ' + (x.Sid || i + 1) + ' active', key + ':' + i, function (on) { changed(V.setStatementActive(model, g.id, i, on), key + ':' + i); }), h('span', { class: 'wvt-stmt' }, stmtText(x)))));
        });
        gwKids.push(h('div', { class: 'wvt-ebox' }, h('p', { class: 'wvt-ebox-h' }, h('strong', null, 'Endpoint policy of ' + g.id), ' ', h('span', { class: 'muted small' }, 'gateway endpoint for ' + V.labels.service(g.service) + ', route destination ' + g.prefixList)), items));
      });
      model.externals.filter(function (x) { return x.resourcePolicy; }).forEach(function (x) {
        var items = h('ul', { class: 'wvt-elist' });
        (x.resourcePolicy.Statement || []).forEach(function (stmt, i) {
          var key = 'rp:' + x.id + ':' + i;
          items.appendChild(h('li', null, h('label', { class: 'check' }, check(!stmt.off, (x.resourcePolicyName || 'Resource policy') + ' statement ' + (stmt.Sid || i + 1) + ' active', key, function (on) { changed(V.setStatementActive(model, x.id, i, on), key); }), h('span', { class: 'wvt-stmt' }, stmtText(stmt)))));
        });
        gwKids.push(h('div', { class: 'wvt-ebox' }, h('p', { class: 'wvt-ebox-h' }, h('strong', null, (x.resourcePolicyName || 'Resource policy') + ' of ' + x.name)), items));
      });
      sec('Gateways, endpoints and policies', gwKids);

      // public addresses
      var pl = h('ul', { class: 'wvt-elist' });
      model.instances.forEach(function (i) {
        var key = 'ip:' + i.id;
        pl.appendChild(h('li', null, h('label', { class: 'check' }, check(!!i.publicIp, cap(i.name) + ' has a public IPv4 address', key, function (on) { changed(V.setPublicIp(model, i.id, on), key); }),
          h('span', null, cap(i.name) + ' (' + i.ip + ')' + (i.publicIp ? ': public ' + i.publicIp : ': no public IPv4 address')))));
      });
      sec('Public IPv4 addresses', pl);

      var reset = h('button', { type: 'button', class: 'btn btn-sm', 'data-key': 'reset' }, 'Reset the network to the preset');
      reset.addEventListener('click', function () {
        model = V.preset(presetId);
        st.solved = false;
        redraw();
        stale();
        fillPickers();
        editMsg.textContent = 'Reset to the preset.';
        editMsg.className = 'wvt-editmsg small';
        renderEditor('reset');
      });
      editBody.appendChild(h('div', { class: 'row' }, reset));
      if (focusKey) {
        var f = editBody.querySelector('[data-key="' + focusKey.replace(/"/g, '') + '"]');
        if (f) f.focus();
      }
    }

    // ---- start
    renderHeader();
    redraw();
    fillPickers();
    syncPredict();
    renderEditor();
    if (st.result === null) resultEl.appendChild(h('p', { class: 'small muted' }, 'Pick a scenario, make your prediction, then press Trace. Use Step to go hop by hop.'));
    return {
      destroy: function () {
        pause();
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        ctl.destroy();
      }
    };
  }

  Widgets.define('vpc-trace', { title: 'VPC builder and packet-path tracer', mount: mount });
})();
