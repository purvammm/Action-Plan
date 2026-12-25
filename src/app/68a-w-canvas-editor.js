/* The design canvas, part 2: the editor (BRIEF A8 #9). A palette of SDDiagram node types, a snap-to-grid board
   with the blueprint grid, call and event connectors with labels, free notes, select / move / rename / delete,
   undo and redo, zoom and pan (wheel, pinch, buttons), fit to view, "Trace a request", phase notes (with the
   estimator inline), the "Self-checked" review list, Commit → model answer, a timer, saving through SD.store,
   PNG and SVG export, an accessible list view, full keyboard use, touch (tap to place, tap two components to
   connect, long-press to edit) and a full-screen mode. Registers the `canvas` widget and SD.canvas.open(). */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw, esc } = U;
  const CV = SD.canvas;
  const { G, LIM, CHECKS, NOTE_FIELDS, clock } = CV;
  const M = CV.model;
  const GEO = CV.geo;
  const DR = CV.draw;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const icon = (n, o) => SD.ui.icon(n, o);

  // ------------------------------------------------------------------ icons the shared set does not have
  const IC = {
    pointer: '<path d="M6 3.5l12.5 7.2-5.6 1.4-2.6 5.4z"/><path d="M12.9 12.1l4.3 6.2"/>',
    connect: '<rect x="2.5" y="3.5" width="7.5" height="6" rx="1.6"/><rect x="14" y="14.5" width="7.5" height="6" rx="1.6"/><path d="M10 6.5h3a2.6 2.6 0 0 1 2.6 2.6v4.4"/><path d="M13.4 11.6l2.2 2.4 2.2-2.4"/>',
    trace: '<circle cx="5" cy="6" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M7.2 6h7.3a3 3 0 0 1 0 6H9.5a3 3 0 0 0 0 6h7.3"/>',
    call: '<path d="M3.5 12h15"/><path d="M14.5 7.5l4.5 4.5-4.5 4.5"/>',
    event: '<path d="M3.5 12h2.6M8.6 12h2.6M13.7 12h3.2"/><path d="M14.5 7.5l4.5 4.5-4.5 4.5"/>',
    undo: '<path d="M9 14.5L4 9.5l5-5"/><path d="M4 9.5h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14.5l5-5-5-5"/><path d="M20 9.5H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    zin: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/><path d="M10.5 7.6v5.8M7.6 10.5h5.8"/>',
    zout: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/><path d="M7.6 10.5h5.8"/>',
    fit: '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9"/><path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9"/><path d="M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15"/><path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/><rect x="8.5" y="8.5" width="7" height="7" rx="1.3"/>',
    expand: '<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>',
    collapse: '<path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16.5l-5-5-8.5 8.5"/>',
    board: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9.5h17M3.5 15h17M9.5 3.5v17M15 3.5v17"/>',
    swap: '<path d="M7 7.5h12.5l-3.5-3.5"/><path d="M17 16.5H4.5L8 20"/>',
  };
  function ci(name, size) {
    const body = IC[name];
    if (!body) return icon(name, { size: size || 18 });
    const px = size || 18;
    return raw(`<svg class="icon icon-cv-${name}" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`);
  }
  /** A .btn with a private or shared icon. o: { label, icon, kind, size, act, iconOnly, pressed, hideLabel, attrs, testid, cls, disabled } */
  function btn(o) {
    const cls = ['btn', `btn-${o.kind || 'ghost'}`];
    if ((o.size || 'sm') !== 'md') cls.push(`btn-${o.size || 'sm'}`);
    if (o.iconOnly) cls.push('btn-icon');
    if (o.cls) cls.push(o.cls);
    const a = Object.assign({ type: 'button', class: cls.join(' '), 'data-cv': o.act, 'data-testid': o.testid, title: o.title || (o.iconOnly || o.hideLabel ? o.label : null) }, o.attrs || {});
    if (o.iconOnly || o.hideLabel) a['aria-label'] = o.aria || o.label;
    if (o.pressed != null) a['aria-pressed'] = o.pressed ? 'true' : 'false';
    if (o.disabled) a.disabled = true;
    return html`<button${SD.ui.attrs(a)}>${o.icon ? ci(o.icon, o.size === 'xs' ? 16 : 18) : ''}${o.iconOnly ? '' : html`<span class="btn-label">${o.label}</span>`}</button>`;
  }

  // ------------------------------------------------------------------ palette
  const ORDER = ['client', 'user', 'dns', 'cdn', 'lb', 'gateway', 'service', 'worker', 'scheduler', 'cache', 'db', 'objstore', 'search', 'queue', 'log', 'external', 'box', 'note'];
  const SHORT = { client: 'Client', user: 'User', dns: 'DNS', cdn: 'CDN', lb: 'Load balancer', gateway: 'API gateway', service: 'Service', worker: 'Worker', scheduler: 'Scheduler', cache: 'Cache', db: 'Database', objstore: 'Object store', search: 'Search', queue: 'Queue', log: 'Log', external: 'External', box: 'Box', note: 'Note' };
  const ICON_BOX = { client: [52, 31], user: [44, 31], dns: [70, 40], cdn: [82, 50], lb: [96, 46], gateway: [70, 40], service: [70, 40], worker: [70, 40], scheduler: [70, 40], cache: [62, 46], db: [62, 46], objstore: [70, 46], search: [70, 40], queue: [84, 40], log: [84, 40], external: [70, 40], box: [62, 38], note: [58, 40] };
  const palCache = new Map();
  /** A small drawing of a node type in the lesson style (strokes do not scale). */
  function palIcon(type) {
    if (palCache.has(type)) return palCache.get(type);
    const R = root.SDDiagram;
    const [w, h] = ICON_BOX[type] || [70, 40];
    const inner = R ? R.shape(type, 0, 0, w, h, { label: ' ' }) : '';
    const s = `<svg class="sdd cv-pal-svg" viewBox="-5 -11 ${w + 10} ${h + 16}" aria-hidden="true" focusable="false">${inner}</svg>`;
    palCache.set(type, s);
    return s;
  }
  const coarse = () => !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
  const verb = () => (coarse() ? 'Tap' : 'Click');

  // ------------------------------------------------------------------ helpers
  const reduced = () => (SD.ui.reducedMotion ? SD.ui.reducedMotion() : false);
  const isTextField = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|color|file)$/i.test(el.type)) || el.isContentEditable);
  const mmss = (ms) => { const s = Math.max(0, Math.round(Math.abs(ms) / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const timeOf = (isoStr) => { try { return U.fmtTime(new Date(isoStr).getTime()); } catch (e) { return ''; } };

  function readTask(t, ctx) {
    if (!t || typeof t !== 'object') return null;
    const C = SD.C || {};
    const lesson = ctx && ctx.lessonId && C.lessons ? C.lessons[ctx.lessonId] : null;
    const design = lesson && lesson.design;
    return {
      title: String(t.title || (lesson && lesson.title) || ''),
      prompt: t.prompt || t.q || '',
      minutes: Number(t.minutes) > 0 ? Number(t.minutes) : 0,
      checklist: Array.isArray(t.checklist) ? t.checklist.filter(Boolean).slice(0, 30) : [],
      model: t.model || '',
      first: !!t.first,
      diagram: t.diagram || (design && typeof design.diagram === 'string' ? design.diagram : null),
      preset: t.preset || null,
    };
  }

  /** An arch diagram spec (DIAGRAMS.md §2) as canvas data, for read-only model diagrams. */
  function fromDiagram(spec) {
    const m = M.blank();
    if (!spec || !Array.isArray(spec.nodes)) return m;
    const list = spec.nodes.filter((n) => n && Array.isArray(n.at));
    const sized = list.map((n) => ({ n, s: GEO.nodeSize({ type: M.typeOk(n.type) ? n.type : 'box', label: String(n.label || '').replace(/\\n/g, ' '), note: n.sub || '' }) }));
    const colW = [];
    const rowH = [];
    for (const { n, s } of sized) { colW[n.at[0]] = Math.max(colW[n.at[0]] || 0, s.w); rowH[n.at[1]] = Math.max(rowH[n.at[1]] || 0, s.h); }
    const cx = [];
    const cy = [];
    let acc = 0;
    for (let i = 0; i < colW.length; i++) { const w = colW[i] || 60; cx[i] = acc + w / 2; acc += w + 70; }
    acc = 0;
    for (let j = 0; j < rowH.length; j++) { const h = rowH[j] || 40; cy[j] = acc + h / 2; acc += h + 64; }
    sized.forEach(({ n }, i) => m.nodes.push(M.mkNode((i + 1).toString(36), n.type, Math.round(cx[n.at[0]] / G), Math.round(cy[n.at[1]] / G), String(n.label || '').replace(/\\n/g, ' '), n.sub || '')));
    const byId = new Map(list.map((n, i) => [n.id, (i + 1).toString(36)]));
    for (const e of spec.edges || []) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b || a === b || m.edges.some((x) => x.from === a && x.to === b)) continue;
      m.edges.push({ id: `e${++m.eseq}`, from: a, to: b, kind: e.kind === 'event' || e.kind === 'return' ? 'event' : 'call', label: String(e.label || '').slice(0, LIM.edge) });
    }
    m.seq = m.nodes.length;
    m.title = spec.title || '';
    return m;
  }

  // ================================================================== the editor
  /** createEditor(host, { id, task, ctx, mode: "edit" | "view" | "mock", data, model, noteFields, timer, commit, save, onChange }) */
  function createEditor(host, opts) {
    opts = opts || {};
    DR.ensureStyle();
    const id = String(opts.id || CV.newId());
    const ctx = opts.ctx || {};
    const RO = opts.mode === 'view';
    const MOCK = opts.mode === 'mock';
    const task = readTask(opts.task, ctx);
    const uid = U.uid('cv');
    const saveOn = !RO && opts.save !== false;
    const hasTimer = !RO && !MOCK && opts.timer !== false && !!task && task.minutes > 0;
    const canCommit = !RO && !MOCK && opts.commit !== false;

    let S = opts.model ? opts.model : opts.data ? M.expand(opts.data) : (CV.get(id) || M.blank());
    if (!S.title && task && task.title) S.title = task.title;
    // Phase notes: the six of the SDE-2 round, plus the senior ones when asked for or already written.
    const fields = opts.noteFields || NOTE_FIELDS.filter((f) => !f.senior || String(S.notes[f.key] || '').trim());
    const V = { k: 1, tx: 48, ty: 48 };
    const UI = { mode: 'select', kind: 'call', sel: null, src: null, place: null, view: 'board', tab: null, expanded: false, hist: [], fut: [], est: null, phase: [], msg: '', savedAt: null, fitted: false };
    const T = { running: false, base: (S.minutes || 0) * 60000, from: 0, warned: !!(task && task.minutes && (S.minutes || 0) >= task.minutes) };
    const offs = [];
    let destroyed = false;

    const checks = CHECKS.concat(task ? task.checklist.map((c, i) => ({ key: `t${i + 1}`, title: c, html: true })) : []);
    const tabs = [];
    if (task && task.prompt) tabs.push({ id: 'task', label: 'Task' });
    tabs.push({ id: 'notes', label: 'Notes' }, { id: 'check', label: 'Check' }, { id: 'trace', label: 'Trace' });
    if (!MOCK && (task && task.model || canCommit)) tabs.push({ id: 'model', label: 'Model' });
    UI.tab = S.committed && tabs.some((t) => t.id === 'model') ? 'model' : tabs[0].id;
    const showSide = !(RO && !task && !Object.keys(S.notes).length && !Object.keys(S.check).length && !S.trace.length);

    // ---------------------------------------------------------------- markup
    const tool = (o) => btn(Object.assign({ hideLabel: true, size: 'sm', kind: 'ghost' }, o));
    host.innerHTML = String(html`<div class="cv${RO ? ' is-ro' : ''}${MOCK ? ' is-mock' : ''}${showSide ? '' : ' no-side'}" id="${uid}" data-testid="canvas" data-canvas-id="${id}" data-mode="select" data-view="board">
      <div class="cv-bar">
        <div class="cv-tools" role="toolbar" aria-label="Canvas tools" aria-orientation="horizontal">
          ${RO ? '' : html`<div class="cv-group cv-modes" role="group" aria-label="Mode">
            ${tool({ label: 'Select', icon: 'pointer', act: 'mode', attrs: { 'data-m': 'select' }, pressed: true, testid: 'cv-mode-select', title: 'Select and move (V)' })}
            ${tool({ label: 'Connect', icon: 'connect', act: 'mode', attrs: { 'data-m': 'connect' }, pressed: false, testid: 'cv-mode-connect', title: 'Connect two components' })}
            ${tool({ label: 'Trace', icon: 'trace', act: 'mode', attrs: { 'data-m': 'trace' }, pressed: false, testid: 'cv-mode-trace', title: 'Trace a request (T)' })}</div>
          <div class="cv-group cv-kinds" role="group" aria-label="New connections">
            ${tool({ label: 'Call', icon: 'call', act: 'kind', attrs: { 'data-k': 'call' }, pressed: true, testid: 'cv-kind-call', title: 'Synchronous call: solid arrow' })}
            ${tool({ label: 'Event', icon: 'event', act: 'kind', attrs: { 'data-k': 'event' }, pressed: false, testid: 'cv-kind-event', title: 'Asynchronous event: dashed arrow' })}</div>
          <div class="cv-group" role="group" aria-label="History">
            ${tool({ label: 'Undo', icon: 'undo', act: 'undo', iconOnly: true, testid: 'cv-undo', title: 'Undo (Ctrl+Z)' })}
            ${tool({ label: 'Redo', icon: 'redo', act: 'redo', iconOnly: true, testid: 'cv-redo', title: 'Redo (Ctrl+Shift+Z)' })}</div>
          <div class="cv-group cv-views" role="group" aria-label="View">
            ${tool({ label: 'Board', icon: 'board', act: 'view', attrs: { 'data-v': 'board' }, pressed: true, testid: 'cv-view-board', title: 'Board view' })}
            ${tool({ label: 'List', icon: 'list', act: 'view', attrs: { 'data-v': 'list' }, pressed: false, testid: 'cv-view-list', title: 'List view: components and connections as a form' })}</div>`}
          <div class="cv-group" role="group" aria-label="Canvas">
            ${tool({ label: 'Export', icon: 'image', act: 'export', testid: 'cv-export', title: 'Export as PNG or SVG' })}
            ${tool({ label: 'Full screen', icon: 'expand', act: 'expand', iconOnly: true, testid: 'cv-expand', title: 'Full screen' })}
            ${RO ? '' : tool({ label: 'Keyboard and touch help', icon: 'keyboard', act: 'help', iconOnly: true, testid: 'cv-help', title: 'Keyboard and touch help' })}</div>
        </div>
        <div class="cv-actions"></div>
      </div>
      ${RO ? '' : html`<div class="cv-inspect" data-testid="cv-inspect"></div>`}
      <div class="cv-main">
        ${RO ? '' : html`<div class="cv-palette" role="group" aria-label="Components: press Enter to add one, or pick one and ${verb().toLowerCase()} the board" data-testid="cv-palette">
          ${ORDER.filter((t) => M.typeOk(t)).map((t) => html`<button type="button" class="cv-pal-item" data-cv="pal" data-type="${t}" aria-pressed="false" title="${M.typeName(t)}: ${(root.SDDiagram && root.SDDiagram.nodeTypes[t] && root.SDDiagram.nodeTypes[t].desc) || ''}" data-testid="cv-pal-${t}">${raw(palIcon(t))}<span class="cv-pal-name">${SHORT[t] || M.typeName(t)}</span></button>`)}</div>`}
        <div class="cv-stage">
          <div class="cv-board" tabindex="0" role="application" aria-roledescription="design board" aria-label="Design board" aria-describedby="${uid}-kbd" data-testid="cv-board">
            <svg class="cv-svg sdd" xmlns="${SVGNS}" width="100%" height="100%">
              <defs><pattern id="${uid}-g" width="${G}" height="${G}" patternUnits="userSpaceOnUse"><path d="M${G} 0H0V${G}" class="cv-gl"/></pattern>
                <pattern id="${uid}-G" width="${G * 5}" height="${G * 5}" patternUnits="userSpaceOnUse"><path d="M${G * 5} 0H0V${G * 5}" class="cv-gL"/></pattern></defs>
              <g class="cv-vp">
                <rect class="cv-grid cv-grid-minor" x="-20000" y="-20000" width="40000" height="40000" fill="url(#${uid}-g)"/>
                <rect class="cv-grid" x="-20000" y="-20000" width="40000" height="40000" fill="url(#${uid}-G)"/>
                <g class="cv-edges"></g><g class="cv-nodes"></g><g class="cv-labels"></g><g class="cv-hits"></g><g class="cv-over"></g>
              </g>
            </svg>
          </div>
          <div class="cv-empty" aria-hidden="true"></div>
          <p class="cv-hint" aria-hidden="true" hidden></p>
          <div class="cv-zoom" role="group" aria-label="Zoom">
            ${tool({ label: 'Zoom out', icon: 'zout', act: 'zout', iconOnly: true, testid: 'cv-zout', title: 'Zoom out (−)' })}
            <button type="button" class="btn btn-ghost btn-sm cv-zval nums" data-cv="z100" title="Zoom to 100%" aria-label="Zoom 100%" data-testid="cv-zval">100%</button>
            ${tool({ label: 'Zoom in', icon: 'zin', act: 'zin', iconOnly: true, testid: 'cv-zin', title: 'Zoom in (+)' })}
            ${tool({ label: 'Fit to view', icon: 'fit', act: 'fit', iconOnly: true, testid: 'cv-fit', title: 'Fit the drawing (0)' })}</div>
          <p class="cv-status" data-testid="cv-status"></p>
          ${RO ? '' : html`<div class="cv-list" hidden data-testid="cv-list"></div>`}
        </div>
        ${showSide ? html`<div class="cv-side">
          <div class="tabs cv-tabs">
            <div class="tablist" role="tablist" aria-label="Canvas panels">${tabs.map((t) => html`<button type="button" class="tab" role="tab" id="${uid}-tab-${t.id}" aria-controls="${uid}-p-${t.id}" aria-selected="${t.id === UI.tab ? 'true' : 'false'}" tabindex="${t.id === UI.tab ? '0' : '-1'}" data-tab="${t.id}" data-testid="cv-tab-${t.id}">${t.label}<span class="cv-tabn"></span></button>`)}</div>
            ${tabs.map((t) => html`<div class="tabpanel cv-panel" role="tabpanel" id="${uid}-p-${t.id}" aria-labelledby="${uid}-tab-${t.id}" data-label="${t.label}" data-panel="${t.id}" tabindex="0"${raw(t.id === UI.tab ? '' : ' hidden')}></div>`)}
          </div></div>` : ''}
      </div>
      <p class="visually-hidden" id="${uid}-kbd">${RO
        ? 'Read-only drawing. Tab moves through the components and connections; plus and minus zoom, 0 fits the drawing, arrow keys pan.'
        : 'Tab moves through the components and connections. Arrow keys move the selected component, Shift with an arrow moves it further; with nothing selected they pan the board. Enter renames, Delete removes, C connects the selected component to another, T starts tracing a request, Escape cancels. Control or Command with Z undoes, with Shift and Z redoes. Plus and minus zoom, 0 fits the drawing. The List view button gives the same drawing as a form.'}</p>
      <div class="visually-hidden cv-live" aria-live="polite" aria-atomic="true" data-testid="cv-live"></div>
    </div>`);

    const el = host.querySelector('.cv');
    const $ = (s) => el.querySelector(s);
    const board = $('.cv-board');
    const svg = $('.cv-svg');
    const vp = $('.cv-vp');
    const LE = $('.cv-edges');
    const LN = $('.cv-nodes');
    const LL = $('.cv-labels');
    const LH = $('.cv-hits');
    const LO = $('.cv-over');
    const live = $('.cv-live');
    const nodeEls = new Map();

    // ---------------------------------------------------------------- small utilities
    let sayT = 0;
    function say(text) { clearTimeout(sayT); live.textContent = ''; sayT = setTimeout(() => { live.textContent = text; }, 40); }
    let hintT = 0;
    function hint(text) {
      UI.msg = text || '';
      paintHint();
      clearTimeout(hintT);
      if (UI.msg) hintT = setTimeout(() => { if (!destroyed) { UI.msg = ''; paintHint(); } }, 6000);
    }
    const node = (nid) => M.nodeById(S, nid);
    const edge = (eid) => S.edges.find((e) => e.id === eid) || null;
    const isSel = (k, x) => !!UI.sel && UI.sel.kind === k && UI.sel.id === x;
    const nodeName = (n) => (n ? n.label : '');
    function nodeAria(n) {
      const t = n.type === 'note' ? 'Note' : M.typeName(n.type);
      const deg = S.edges.filter((e) => e.from === n.id || e.to === n.id).length;
      return `${t}: ${n.label}${n.note ? `, ${n.note}` : ''}. ${deg ? U.plural(deg, 'connection') : 'Not connected'}. Column ${n.x}, row ${n.y}.`;
    }
    function edgeText(e) {
      const a = node(e.from);
      const b = node(e.to);
      return `${nodeName(a)} ${e.kind === 'event' ? 'sends events to' : 'calls'} ${nodeName(b)}${e.label ? ` (${e.label})` : ''}`;
    }
    function newNodeId() {
      let k = S.seq;
      let nid;
      do { nid = (++k).toString(36); } while (node(nid));
      S.seq = k;
      return nid;
    }
    function defaultLabel(type) {
      if (type === 'note') return 'Note';
      const base = M.typeName(type);
      const n = S.nodes.filter((x) => x.type === type).length;
      return n ? `${base} ${n + 1}` : base;
    }

    // ---------------------------------------------------------------- history and saving
    const snap = () => JSON.stringify([S.nodes.map((n) => [n.id, n.type, n.x, n.y, n.label, n.note]), S.edges.map((e) => [e.from, e.to, e.kind, e.label]), S.trace]);
    let lastKey = null;
    let lastAt = 0;
    /** Call before a change. Changes with the same key within a second share one undo step. */
    function remember(key) {
      const t = Date.now();
      if (key && key === lastKey && t - lastAt < 1000) { lastAt = t; return; }
      lastKey = key || null;
      lastAt = t;
      const s = snap();
      if (UI.hist.length && UI.hist[UI.hist.length - 1] === s) return;
      UI.hist.push(s);
      if (UI.hist.length > 100) UI.hist.shift();
      UI.fut = [];
    }
    function restore(s) {
      const [n, e, tr] = JSON.parse(s);
      S.nodes = n.map((r) => M.mkNode(r[0], r[1], r[2], r[3], r[4], r[5]));
      S.edges = e.map((r) => ({ id: `e${++S.eseq}`, from: r[0], to: r[1], kind: r[2], label: r[3] || '' }));
      S.trace = tr.slice();
      S.seq = Math.max(S.seq, S.nodes.reduce((mx, x) => Math.max(mx, parseInt(x.id, 36) || 0), 0));
      if (UI.sel && UI.sel.kind === 'edge') UI.sel = null;
      if (UI.sel && !node(UI.sel.id)) UI.sel = null;
    }
    function undo() {
      if (RO || !UI.hist.length) { say('Nothing to undo.'); return; }
      UI.fut.push(snap());
      restore(UI.hist.pop());
      lastKey = null;
      changed({ structural: true });
      say('Undone.');
    }
    function redo() {
      if (RO || !UI.fut.length) { say('Nothing to redo.'); return; }
      UI.hist.push(snap());
      restore(UI.fut.pop());
      lastKey = null;
      changed({ structural: true });
      say('Redone.');
    }
    const elapsed = () => T.base + (T.running ? clock.now() - T.from : 0);
    function persist() {
      if (!saveOn) return;
      if (hasTimer) S.minutes = elapsed() / 60000;
      if (CV.put(id, S)) UI.ownSave = true; else paintStatus();
      if (opts.onChange) { try { opts.onChange(S); } catch (e) { console.error(e); } }
    }
    const saveSoon = U.debounce(persist, 400);
    /** After any change to the drawing or the notes. */
    function changed(o) {
      o = o || {};
      S.at = CV.isoNow();
      if (saveOn) saveSoon();
      if (o.draw !== false) drawBoard();
      paintTools();
      paintStatus('dirty');
      paintCounts();
      if (o.structural || o.trace) paintTrace();
      if (UI.view === 'list' && o.structural) paintList();
      if (o.structural) paintInspector();
    }

    // ---------------------------------------------------------------- view (pan and zoom)
    function applyView() {
      vp.setAttribute('transform', `translate(${Math.round(V.tx * 10) / 10} ${Math.round(V.ty * 10) / 10}) scale(${Math.round(V.k * 1000) / 1000})`);
      svg.classList.toggle('is-far', V.k < 0.6);
      const z = $('.cv-zval');
      if (z) { z.textContent = `${Math.round(V.k * 100)}%`; z.setAttribute('aria-label', `Zoom ${Math.round(V.k * 100)}%: reset to 100%`); }
    }
    const rect = () => board.getBoundingClientRect();
    function toBoard(clientX, clientY) { const r = rect(); return { x: (clientX - r.left - V.tx) / V.k, y: (clientY - r.top - V.ty) / V.k }; }
    function zoomAt(k2, cx, cy) {
      const k = U.clamp(k2, 0.3, 2.5);
      const r = rect();
      const px = cx == null ? r.width / 2 : cx;
      const py = cy == null ? r.height / 2 : cy;
      const bx = (px - V.tx) / V.k;
      const by = (py - V.ty) / V.k;
      V.k = k;
      V.tx = px - bx * k;
      V.ty = py - by * k;
      applyView();
    }
    function fit(o) {
      const r = rect();
      if (!r.width || !r.height) return;
      if (!S.nodes.length) { V.k = 1; V.tx = 48; V.ty = 48; applyView(); return; }
      const b = GEO.bounds(S, 28);
      const k = U.clamp(Math.min(r.width / b.w, r.height / b.h), 0.3, (o && o.max) || 1.15);
      V.k = k;
      V.tx = r.width / 2 - (b.x + b.w / 2) * k;
      V.ty = r.height / 2 - (b.y + b.h / 2) * k;
      applyView();
      UI.fitted = true;
    }
    function centreGrid() {
      const r = rect();
      const c = toBoard(r.left + (r.width || 600) / 2, r.top + (r.height || 400) / 2);
      return { x: Math.round(c.x / G), y: Math.round(c.y / G) };
    }
    function ensureVisible(n) {
      const r = rect();
      if (!r.width) return;
      const b = GEO.nodeBox(n);
      const x0 = b.x * V.k + V.tx;
      const y0 = b.y * V.k + V.ty;
      const x1 = (b.x + b.w) * V.k + V.tx;
      const y1 = (b.y + b.h) * V.k + V.ty;
      let dx = 0;
      let dy = 0;
      if (x0 < 12) dx = 12 - x0; else if (x1 > r.width - 12) dx = r.width - 12 - x1;
      if (y0 < 12) dy = 12 - y0; else if (y1 > r.height - 12) dy = r.height - 12 - y1;
      if (dx || dy) { V.tx += dx; V.ty += dy; applyView(); }
    }

    // ---------------------------------------------------------------- drawing the board
    function nodeInner(n, b) {
      const R = root.SDDiagram;
      const shape = R ? R.shape(n.type, 0, 0, b.w, b.h, { label: n.label, sub: n.note || undefined }) : `<rect width="${b.w}" height="${b.h}" rx="10" class="d-n"/>`;
      const ay = b.ay - b.y;
      const pic = n.type === 'client' || n.type === 'user';
      const hx = pic ? b.w / 2 + (n.type === 'user' ? 17 : 21) + 8 : b.w + 1;
      return `<rect class="cv-sel" x="-6" y="-6" width="${b.w + 12}" height="${b.h + 12}" rx="13"/>${shape}` +
        (RO ? '' : `<g class="cv-handle" data-handle="1"><circle cx="${hx}" cy="${ay}" r="9"/><path d="M${hx - 4} ${ay}h8M${hx} ${ay - 4}v8"/></g>`);
    }
    function drawNodes() {
      const ids = new Set(S.nodes.map((n) => n.id));
      for (const [nid, g] of nodeEls) if (!ids.has(nid)) { g.remove(); nodeEls.delete(nid); }
      S.nodes.forEach((n, i) => {
        let g = nodeEls.get(n.id);
        const b = GEO.nodeBox(n);
        if (!g) {
          g = document.createElementNS(SVGNS, 'g');
          g.setAttribute('class', 'cv-node');
          g.setAttribute('data-id', n.id);
          g.setAttribute('tabindex', '0');
          g.setAttribute('role', 'button');
          g.setAttribute('aria-roledescription', 'component');
          nodeEls.set(n.id, g);
        }
        if (LN.children[i] !== g) LN.insertBefore(g, LN.children[i] || null);
        const sig = `${n.type}|${n.label}|${n.note}|${b.w}|${b.h}`;
        if (g._sig !== sig) { g._sig = sig; g.innerHTML = nodeInner(n, b); }
        g.setAttribute('transform', `translate(${b.x} ${b.y})`);
        g.setAttribute('aria-label', nodeAria(n));
        g.classList.toggle('is-sel', isSel('node', n.id));
        g.classList.toggle('is-src', UI.src === n.id);
        g.classList.toggle('is-traced', S.trace.includes(n.id));
        g.classList.toggle('is-last', S.trace.length > 0 && S.trace[S.trace.length - 1] === n.id && UI.mode === 'trace');
      });
    }
    function drawEdges() {
      const boxes = new Map(S.nodes.map((n) => [n.id, GEO.nodeBox(n)]));
      const { per } = GEO.traceSteps(S);
      const spots = GEO.labelPlan(S, boxes, per);
      let vis = '';
      let labs = '';
      let hits = '';
      for (const e of S.edges) {
        const l = GEO.edgeLine(S, e, boxes);
        if (!l) continue;
        const sx = l.x1 + l.dx * 7;
        const sy = l.y1 + l.dy * 7;
        const ex = l.x2 - l.dx * 7;
        const ey = l.y2 - l.dy * 7;
        const p = DR.edgeParts(e, l, per.get(e.id), spots.get(e.id));
        const sel = isSel('edge', e.id) ? ' is-sel' : '';
        vis += `<g class="cv-edge${sel}" data-eid="${e.id}"><path class="cv-esel" d="M${l.x1} ${l.y1}L${l.x2} ${l.y2}"/>${p.line}</g>`;
        if (p.label) labs += `<g class="cv-elab${sel}" data-eid="${e.id}">${p.label}</g>`;
        hits += `<line class="cv-ehit${sel}" data-eid="${e.id}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" tabindex="0" role="button" aria-roledescription="connection" aria-label="${esc(`Connection: ${edgeText(e)}`)}"/>`;
      }
      const act = document.activeElement;
      const fe = act && act.getAttribute && act.closest && act.closest('.cv-hits') ? act.getAttribute('data-eid') : null;
      LE.innerHTML = vis;
      LL.innerHTML = labs;
      LH.innerHTML = hits;
      if (fe) { const h = LH.querySelector(`[data-eid="${fe}"]`); if (h) h.focus({ preventScroll: true }); }
    }
    let raf = 0;
    function drawBoard() { if (raf) { cancelAnimationFrame(raf); raf = 0; } drawEdges(); drawNodes(); paintEmpty(); }
    function drawSoon() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; drawEdges(); drawNodes(); }); }
    function paintSelection() {
      for (const [nid, g] of nodeEls) { g.classList.toggle('is-sel', isSel('node', nid)); g.classList.toggle('is-src', UI.src === nid); }
      for (const g of LE.children) g.classList.toggle('is-sel', isSel('edge', g.getAttribute('data-eid')));
      for (const g of LL.children) g.classList.toggle('is-sel', isSel('edge', g.getAttribute('data-eid')));
      for (const h of LH.children) h.classList.toggle('is-sel', isSel('edge', h.getAttribute('data-eid')));
    }
    function paintEmpty() {
      const box = $('.cv-empty');
      if (!box) return;
      const empty = !S.nodes.length;
      box.hidden = !empty || UI.view === 'list';
      if (!empty) return;
      box.innerHTML = RO
        ? '<p class="cv-empty-title">Nothing drawn yet</p>'
        : `<svg class="cv-empty-art" viewBox="0 0 120 64" aria-hidden="true" focusable="false"><rect x="6" y="20" width="34" height="24" rx="6" class="cv-ea"/><rect x="80" y="20" width="34" height="24" rx="6" class="cv-ea cv-eb"/><path d="M40 32h34" class="cv-el"/><path d="M70 27l6 5-6 5" class="cv-el"/></svg>
          <p class="cv-empty-title">Start with the client</p><p class="cv-empty-text">${coarse() ? 'Tap a component in the strip, then tap the board to place it.' : 'Pick a component, then click the board to place it, or drag it in. With the keyboard, press Enter on a component.'}</p>`;
    }

    // ---------------------------------------------------------------- toolbar, hint, status, counts
    function paintTools() {
      el.dataset.mode = UI.mode;
      el.dataset.view = UI.view;
      el.querySelectorAll('[data-cv="mode"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === UI.mode || (UI.mode === 'place' && b.dataset.m === 'select'))));
      el.querySelectorAll('[data-cv="kind"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === UI.kind)));
      el.querySelectorAll('[data-cv="view"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === UI.view)));
      el.querySelectorAll('[data-cv="pal"]').forEach((b) => b.setAttribute('aria-pressed', String(UI.mode === 'place' && UI.place === b.dataset.type)));
      const u = $('[data-cv="undo"]');
      const r = $('[data-cv="redo"]');
      if (u) u.disabled = !UI.hist.length;
      if (r) r.disabled = !UI.fut.length;
      const x = $('[data-cv="expand"]');
      if (x) {
        x.innerHTML = String(ci(UI.expanded ? 'collapse' : 'expand', 18));
        x.setAttribute('aria-label', UI.expanded ? 'Leave full screen' : 'Full screen');
        x.title = UI.expanded ? 'Leave full screen (Esc)' : 'Full screen';
        x.setAttribute('aria-pressed', String(UI.expanded));
      }
    }
    function paintHint() {
      const p = $('.cv-hint');
      if (!p) return;
      let t = UI.msg;
      if (!t) {
        const V2 = verb();
        if (UI.mode === 'connect') t = UI.src ? `Now ${V2.toLowerCase()} the component the ${UI.kind === 'event' ? 'event goes' : 'call goes'} to · Esc to stop` : `Connect: ${V2.toLowerCase()} the component the ${UI.kind === 'event' ? 'event' : 'call'} starts from`;
        else if (UI.mode === 'trace') t = S.trace.length ? `Step ${S.trace.length}: ${V2.toLowerCase()} the next component on the path · Esc to stop` : `Trace: ${V2.toLowerCase()} the component where the request starts`;
        else if (UI.mode === 'place') t = `${V2} the board to place the ${SHORT[UI.place] || 'component'} · Esc to cancel`;
      }
      p.textContent = t;
      p.hidden = !t || UI.view === 'list';
      p.classList.toggle('is-warn', !!UI.msg);
    }
    function paintStatus(state) {
      const p = $('.cv-status');
      if (!p) return;
      const parts = [U.plural(S.nodes.length, 'component'), U.plural(S.edges.length, 'connection')];
      let s = '';
      if (RO) s = 'Read-only';
      else if (!saveOn) s = 'Not saved';
      else if (state === 'dirty') s = 'Saving…';
      else if (UI.savedAt) s = `Saved ${UI.savedAt}`;
      else if (SD.store && SD.store.data.canvases && SD.store.data.canvases[id]) s = 'Saved in this browser';
      p.textContent = parts.join(' · ') + (s ? ` · ${s}` : '');
    }
    function paintCounts() {
      const set = (tab, text) => { const s = el.querySelector(`[data-tab="${tab}"] .cv-tabn`); if (s) s.textContent = text ? ` ${text}` : ''; };
      set('check', `${checks.filter((c) => S.check[c.key]).length}/${checks.length}`);
      const n = GEO.traceSteps(S).steps.length;
      set('trace', n ? String(n) : '');
      const filled = fields.filter((f) => String(S.notes[f.key] || '').trim()).length;
      set('notes', filled ? String(filled) : '');
    }

    // ---------------------------------------------------------------- actions area: timer and commit
    function paintActions() {
      const box = $('.cv-actions');
      if (!box) return;
      if (MOCK) {
        // The mock round draws its compact clock here (see api.extra()), so it stays visible in full screen.
        if (!box.querySelector('.cv-extra')) box.innerHTML = '<div class="cv-extra" data-testid="cv-extra"></div>';
        return;
      }
      const parts = [];
      if (hasTimer) {
        parts.push(html`<div class="cv-timer${T.running ? ' is-running' : ''}" data-testid="cv-timer"><span class="cv-time nums" role="timer" aria-live="off"></span>
          ${S.committed ? '' : btn({ label: T.running ? 'Pause' : T.base > 0 ? 'Resume' : 'Start', icon: T.running ? 'pause' : 'play', act: 'timer', kind: 'secondary', testid: 'cv-timer-btn', aria: T.running ? 'Pause the timer' : 'Start the timer' })}</div>`);
      }
      if (canCommit) {
        parts.push(S.committed
          ? html`<span class="badge badge-ok cv-committed" data-testid="cv-committed">${icon('check-circle', { size: 14 })}Committed ${timeOf(S.committed)}</span>`
          : btn({ label: 'Commit', icon: 'check', act: 'commit', kind: 'primary', testid: 'cv-commit', title: 'Commit your design and open the model answer' }));
      }
      box.innerHTML = String(html`${parts}`);
      paintTime();
    }
    function paintTime() {
      const t = $('.cv-time');
      if (!t || !task) return;
      const total = task.minutes * 60000;
      const left = total - elapsed();
      const over = left < 0;
      t.textContent = S.committed ? `Took ${U.fmtMinutes(Math.max(1, Math.round(elapsed() / 60000)))}` : over ? `+${mmss(left)}` : mmss(left);
      t.setAttribute('aria-label', S.committed ? `Took ${Math.round(elapsed() / 60000)} minutes` : over ? `Time is up, ${mmss(left)} over` : `${mmss(left)} left of ${task.minutes} minutes`);
      t.parentElement.classList.toggle('is-over', over && !S.committed);
      if (over && T.running && !T.warned) {
        T.warned = true;
        say('Time is up. Finish your thought, then commit.');
        SD.ui.toast('Time is up on the canvas: finish your thought, then commit.', 'warn');
      }
    }
    let tickT = null;
    function timerLoop() {
      if (T.running && !tickT) tickT = setInterval(() => { paintTime(); if (Date.now() % 15000 < 520 && saveOn) saveSoon(); }, 500);
      if (!T.running && tickT) { clearInterval(tickT); tickT = null; }
    }
    function startTimer() { if (T.running || S.committed) return; T.running = true; T.from = clock.now(); timerLoop(); paintActions(); say(`Timer running: ${mmss(task.minutes * 60000 - elapsed())} left.`); }
    function pauseTimer() { if (!T.running) return; T.base = elapsed(); T.running = false; timerLoop(); if (saveOn) { S.minutes = T.base / 60000; saveSoon(); } paintActions(); say(`Timer paused with ${mmss(task.minutes * 60000 - T.base)} left.`); }
    offs.push(clock.onTick(() => paintTime()));

    async function commit(o) {
      if (!canCommit || S.committed) return;
      const empty = !S.nodes.length && !Object.keys(S.notes).some((k) => String(S.notes[k]).trim());
      if (!(o && o.confirm === false)) {
        const ok = await SD.ui.confirm(empty
          ? 'Your canvas and notes are empty. Commit anyway? The model answer opens and an empty attempt is recorded.'
          : 'The model answer opens next to your drawing and the timer stops. You can keep editing afterwards; the commit time is recorded.', { title: 'Commit your design?', ok: 'Commit and show the model' });
        if (!ok || destroyed) return;
      }
      doCommit();
    }
    function doCommit() {
      if (S.committed) return;
      if (T.running) { T.base = elapsed(); T.running = false; timerLoop(); }
      if (hasTimer) S.minutes = T.base / 60000;
      S.committed = CV.isoNow();
      S.at = S.committed;
      saveSoon.cancel();
      persist();
      paintActions();
      say('Committed. The model answer is open next to your drawing.');
      if (typeof ctx.onCommit === 'function') { try { ctx.onCommit({ id, committed: S.committed, minutes: S.minutes }); } catch (e) { console.error(e); } }
      // The host may lock its own fields on commit: draw ours again so the canvas stays editable.
      renderPanels();
      paintInspector();
      if (UI.view === 'list') paintList();
      selectTab('model');
    }
    const form = host.closest ? host.closest('form') : null;
    const onFormSubmit = () => { if (canCommit && !S.committed) doCommit(); };
    if (form) { form.addEventListener('submit', onFormSubmit); offs.push(() => form.removeEventListener('submit', onFormSubmit)); }

    // ---------------------------------------------------------------- selection and editing
    function select(kind, sid, o) {
      const same = (UI.sel && kind && UI.sel.kind === kind && UI.sel.id === sid) || (!UI.sel && !kind);
      UI.sel = kind ? { kind, id: sid } : null;
      if (!same) { paintSelection(); paintInspector(); }
      if (o && o.focus) focusSel();
    }
    function focusSel() {
      if (!UI.sel) { board.focus({ preventScroll: true }); return; }
      const t = UI.sel.kind === 'node' ? nodeEls.get(UI.sel.id) : LH.querySelector(`[data-eid="${UI.sel.id}"]`);
      if (t) t.focus({ preventScroll: true });
      if (UI.sel.kind === 'node') { const n = node(UI.sel.id); if (n) ensureVisible(n); }
    }
    function focusLabel(selectAll) {
      const i = el.querySelector('.cv-inspect [data-cv-in="label"]');
      if (!i) return;
      i.focus({ preventScroll: true });
      if (selectAll) i.select();
    }
    function addNode(type, at, o) {
      if (RO) return null;
      o = o || {};
      if (S.nodes.length >= LIM.nodes) { hint(`The canvas holds up to ${LIM.nodes} components.`); return null; }
      remember();
      const label = (o.label && String(o.label).trim()) || defaultLabel(type);
      const spot = GEO.freeSpot(S, type, at.x, at.y, label);
      const n = M.mkNode(newNodeId(), type, spot.x, spot.y, label, '');
      S.nodes.push(n);
      if (UI.mode === 'place') setMode('select');
      changed({ structural: true });
      select('node', n.id);
      ensureVisible(n);
      say(`${M.typeName(type)} added at column ${n.x}, row ${n.y}.${o.edit ? ' Type its name.' : ''}`);
      if (o.edit) focusLabel(true);
      else if (o.focus) focusSel();
      return n;
    }
    function moveNode(n, x, y) {
      const nx = U.clamp(Math.round(x), -LIM.coord, LIM.coord);
      const ny = U.clamp(Math.round(y), -LIM.coord, LIM.coord);
      if (nx === n.x && ny === n.y) return false;
      n.x = nx;
      n.y = ny;
      return true;
    }
    function removeSel() {
      if (RO || !UI.sel) return;
      if (UI.sel.kind === 'node') {
        const n = node(UI.sel.id);
        if (!n) return;
        const i = S.nodes.indexOf(n);
        remember();
        S.nodes.splice(i, 1);
        S.edges = S.edges.filter((e) => e.from !== n.id && e.to !== n.id);
        S.trace = S.trace.filter((t) => t !== n.id).filter((t, j, a) => j === 0 || a[j - 1] !== t);
        const next = S.nodes[i] || S.nodes[i - 1];
        UI.sel = next ? { kind: 'node', id: next.id } : null;
        changed({ structural: true, trace: true });
        say(`Deleted ${n.label}.`);
        focusSel();
      } else {
        const e = edge(UI.sel.id);
        if (!e) return;
        remember();
        const txt = edgeText(e);
        S.edges = S.edges.filter((x) => x !== e);
        const from = e.from;
        UI.sel = { kind: 'node', id: from };
        changed({ structural: true, trace: true });
        say(`Deleted the connection: ${txt}.`);
        focusSel();
      }
    }
    function connect(from, to, kind, label) {
      if (RO) return null;
      if (from === to) { hint('Pick a different component: a component cannot call itself here.'); return null; }
      const ex = S.edges.find((e) => e.from === from && e.to === to);
      if (ex) { select('edge', ex.id); hint(`Already connected: ${edgeText(ex)}.`); return ex; }
      if (S.edges.length >= LIM.edges) { hint(`The canvas holds up to ${LIM.edges} connections.`); return null; }
      remember();
      const e = { id: `e${++S.eseq}`, from, to, kind: kind === 'event' ? 'event' : 'call', label: String(label || '').trim().slice(0, LIM.edge) };
      S.edges.push(e);
      changed({ structural: true });
      select('edge', e.id);
      say(`Connected: ${edgeText(e)}.`);
      hint('');
      return e;
    }
    function traceAdd(nid) {
      const last = S.trace[S.trace.length - 1];
      if (last === nid) { hint('That is already the last step: pick the next component.'); return; }
      if (last != null && !M.edgeBetween(S, last, nid)) { hint(`${nodeName(node(last))} and ${nodeName(node(nid))} are not connected. Connect them first, or pick a connected component.`); return; }
      if (S.trace.length >= 40) { hint('A trace holds up to 40 steps.'); return; }
      remember();
      S.trace.push(nid);
      hint('');
      changed({ trace: true });
      const st = GEO.traceSteps(S).steps;
      say(st.length ? `Step ${st.length}: ${stepText(st[st.length - 1])}.` : `The request starts at ${nodeName(node(nid))}.`);
    }
    function stepText(s) {
      const a = nodeName(node(s.from));
      const b = nodeName(node(s.to));
      const lab = s.edge.label ? ` (${s.edge.label})` : '';
      if (s.forward) return s.edge.kind === 'event' ? `${a} publishes an event to ${b}${lab}` : `${a} calls ${b}${lab}`;
      return s.edge.kind === 'event' ? `${a} → ${b}, against the event's direction` : `${a} replies to ${b}`;
    }
    function setMode(m) {
      if (RO) return;
      UI.mode = m;
      UI.src = null;
      if (m !== 'place') UI.place = null;
      UI.msg = '';
      paintTools();
      paintHint();
      drawNodes();
      if (m === 'trace') selectTab('trace', { quiet: true });
    }
    function armPlace(type) {
      if (UI.mode === 'place' && UI.place === type) { setMode('select'); return; }
      setMode('place');
      UI.place = type;
      paintTools();
      paintHint();
      say(`${M.typeName(type)} picked. ${verb()} the board to place it.`);
    }
    function setView(v) {
      if (RO || v === UI.view) return;
      UI.view = v;
      const list = $('.cv-list');
      board.hidden = v === 'list';
      $('.cv-zoom').hidden = v === 'list';
      $('.cv-status').hidden = v === 'list';
      $('.cv-hint').hidden = v === 'list' || !$('.cv-hint').textContent;
      $('.cv-empty').hidden = v === 'list' || !!S.nodes.length;
      if (list) list.hidden = v !== 'list';
      if (v === 'list') { setMode('select'); paintList(); } else { drawBoard(); requestAnimationFrame(() => { if (!UI.fitted && S.nodes.length) fit(); }); }
      paintTools();
      say(v === 'list' ? 'List view: components and connections as a form.' : 'Board view.');
    }

    // ---------------------------------------------------------------- inspector
    function paintInspector() {
      const box = $('.cv-inspect');
      if (!box) return;
      const s = UI.sel;
      if (!s || UI.view === 'list') {
        box.innerHTML = String(html`<p class="cv-insp-hint">${icon('info', { size: 16 })}<span>${UI.view === 'list'
          ? 'Edit components and connections in the form below; the board updates as you type.'
          : coarse() ? 'Tap a component to select it, drag to move it, long-press to rename it.' : 'Select a component to rename it, add a note or connect it. Drag to move; double-click to rename.'}</span></p>`);
        return;
      }
      if (s.kind === 'node') {
        const n = node(s.id);
        if (!n) { box.innerHTML = ''; return; }
        const sticky = n.type === 'note';
        box.innerHTML = String(html`<div class="cv-insp" role="group" aria-label="Selected component">
          <span class="cv-insp-type">${raw(palIcon(n.type))}<span>${sticky ? 'Note' : M.typeName(n.type)}</span></span>
          <label class="cv-insp-field"><span class="cv-insp-label">${sticky ? 'Text' : 'Name'}</span>${sticky
            ? html`<textarea class="textarea cv-in" rows="2" data-cv-in="label" maxlength="${LIM.sticky}" data-testid="cv-in-label">${n.label}</textarea>`
            : html`<input class="input cv-in" type="text" data-cv-in="label" value="${n.label}" maxlength="${LIM.label}" autocomplete="off" spellcheck="false" data-testid="cv-in-label">`}</label>
          ${sticky ? '' : html`<label class="cv-insp-field cv-insp-sub"><span class="cv-insp-label">Detail</span><input class="input cv-in" type="text" data-cv-in="note" value="${n.note}" maxlength="${LIM.note}" placeholder="Size or count, e.g. ×3, 20 GB" autocomplete="off" data-testid="cv-in-note"></label>`}
          <span class="cv-insp-acts">${sticky ? '' : btn({ label: 'Connect to…', icon: 'connect', act: 'connect-to', kind: 'secondary', testid: 'cv-connect-to', title: 'Connect to another component (C)' })}
          ${btn({ label: 'Delete', icon: 'trash', act: 'delete', kind: 'ghost', hideLabel: true, testid: 'cv-delete', title: 'Delete (Delete key)', cls: 'cv-danger' })}</span></div>`);
        return;
      }
      const e = edge(s.id);
      if (!e) { box.innerHTML = ''; return; }
      box.innerHTML = String(html`<div class="cv-insp" role="group" aria-label="Selected connection">
        <span class="cv-insp-type cv-insp-path">${ci(e.kind === 'event' ? 'event' : 'call', 18)}<span><strong>${nodeName(node(e.from))}</strong> → <strong>${nodeName(node(e.to))}</strong></span></span>
        <span class="cv-insp-kind" role="group" aria-label="Kind">${btn({ label: 'Call', act: 'edge-kind', attrs: { 'data-k': 'call' }, pressed: e.kind === 'call', kind: 'ghost', testid: 'cv-edge-call', cls: 'cv-seg' })}${btn({ label: 'Event', act: 'edge-kind', attrs: { 'data-k': 'event' }, pressed: e.kind === 'event', kind: 'ghost', testid: 'cv-edge-event', cls: 'cv-seg' })}</span>
        <label class="cv-insp-field"><span class="cv-insp-label">Label</span><input class="input cv-in" type="text" data-cv-in="elabel" value="${e.label}" maxlength="${LIM.edge}" placeholder="QPS, size or action" autocomplete="off" data-testid="cv-in-elabel"></label>
        <span class="cv-insp-acts">${btn({ label: 'Reverse', icon: 'swap', act: 'reverse', kind: 'ghost', hideLabel: true, testid: 'cv-reverse', title: 'Reverse the direction' })}
        ${btn({ label: 'Delete', icon: 'trash', act: 'delete', kind: 'ghost', hideLabel: true, testid: 'cv-delete', title: 'Delete (Delete key)', cls: 'cv-danger' })}</span></div>`);
    }

    // ---------------------------------------------------------------- side panels
    function selectTab(tid) {
      const t = el.querySelector(`[role="tab"][data-tab="${tid}"]`);
      if (!t) return;
      if (t.getAttribute('aria-selected') !== 'true') SD.ui.selectTab(t, false);
      UI.tab = tid;
      revealTab(t);
    }
    /** Scrolls the tab strip sideways (never the page) so the selected tab is in view. */
    function revealTab(t) {
      const list = t.closest('[role="tablist"]');
      if (!list || list.scrollWidth <= list.clientWidth) return;
      const lr = list.getBoundingClientRect();
      const tr = t.getBoundingClientRect();
      if (tr.left < lr.left) list.scrollLeft -= lr.left - tr.left + 8;
      else if (tr.right > lr.right) list.scrollLeft += tr.right - lr.right + 8;
    }
    function renderPanels() {
      if (!showSide) return;
      if (UI.est) { try { UI.est.destroy(); } catch (e) { console.error(e); } UI.est = null; }
      for (const t of tabs) {
        const p = el.querySelector(`[data-panel="${t.id}"]`);
        if (!p) continue;
        if (t.id === 'task') p.innerHTML = String(taskPanel());
        if (t.id === 'notes') p.innerHTML = String(notesPanel());
        if (t.id === 'check') p.innerHTML = String(checkPanel());
        if (t.id === 'trace') p.innerHTML = String(tracePanel());
        if (t.id === 'model') { p.innerHTML = String(modelPanel()); hydrateModel(p); }
      }
      paintCounts();
      paintPhase();
    }
    function taskPanel() {
      if (!task) return '';
      return html`<div class="cv-task">
        ${task.title ? html`<p class="cv-task-title">${task.title}</p>` : ''}
        <p class="cv-badges">${task.first ? SD.ui.badge('Design it first', 'blue', { icon: 'pen' }) : ''}${task.minutes ? SD.ui.badge(`${task.minutes} min`, 'outline', { icon: 'clock' }) : ''}${SD.ui.badge('Self-checked', 'outline', { icon: 'eye' })}</p>
        <div class="prose cv-prose">${raw(task.prompt)}</div>
        <p class="cv-tip">${icon('tip', { size: 16 })}<span>Draw the components on the board, write each phase in <strong>Notes</strong>, then run the <strong>Check</strong> list before you commit.</span></p></div>`;
    }
    function notesPanel() {
      const estOk = !RO && SD.widgets && SD.widgets.has('estimator');
      return html`<div class="cv-notes">${fields.map((f) => {
        const v = S.notes[f.key] || '';
        const fid = `${uid}-n-${f.key}`;
        const now = UI.phase.includes(f.key);
        return html`<div class="cv-note${now ? ' is-now' : ''}" data-note="${f.key}">
          <label class="cv-note-label" for="${fid}">${f.title}${now ? SD.ui.badge('Now', 'blue', { cls: 'cv-now' }) : ''}</label>
          <textarea class="textarea cv-in" id="${fid}" rows="${now ? 4 : 2}" data-cv-in="note-${f.key}" maxlength="${LIM.notes}" placeholder="${f.hint}" ${RO ? raw('readonly') : ''} data-testid="cv-note-${f.key}">${v}</textarea>
          ${f.key === 'est' && estOk ? html`<div class="cv-est">${btn({ label: UI.est ? 'Close the estimator' : 'Open the estimator', icon: 'bolt', act: 'estimator', kind: 'secondary', testid: 'cv-estimator' })}<div class="cv-est-slot"></div></div>` : ''}</div>`;
      })}<p class="cv-fine">Notes save as you type, with the drawing, in this browser.</p></div>`;
    }
    function checkPanel() {
      const done = checks.filter((c) => S.check[c.key]).length;
      return html`<div class="cv-check">
        <div class="cv-check-head"><p class="cv-check-title">Self-review</p>${SD.ui.badge('Self-checked', 'outline', { icon: 'eye' })}<span class="cv-check-n nums" data-testid="cv-check-count">${done} of ${checks.length}</span></div>
        <p class="cv-fine">Tick what your design covers. Nothing here is graded automatically: you check yourself, then compare with the model.</p>
        <ul class="cv-checks" role="list">${checks.map((c, i) => {
          const cid = `${uid}-c-${c.key}`;
          const note = S.cn[c.key] || '';
          return html`${i === CHECKS.length ? html`<li class="cv-check-sep" role="presentation"><span>This task</span></li>` : ''}<li class="cv-ci${S.check[c.key] ? ' is-on' : ''}" data-check="${c.key}">
            <input type="checkbox" id="${cid}" data-cv-check="${c.key}" ${S.check[c.key] ? raw('checked') : ''} ${RO ? raw('disabled') : ''} data-testid="cv-check-${c.key}">
            <label for="${cid}"><span class="cv-ci-title">${c.html ? raw(c.title) : c.title}</span>${c.hint ? html`<span class="cv-ci-hint">${c.hint}</span>` : ''}</label>
            ${RO ? (note ? html`<p class="cv-ci-note-ro">${note}</p>` : '') : html`<button type="button" class="cv-ci-add" data-cv="cnote" data-key="${c.key}" aria-expanded="${note ? 'true' : 'false'}" aria-controls="${cid}-note" title="Add a note">${icon(note ? 'notes' : 'plus', { size: 14 })}<span class="visually-hidden">Note for ${U.textOf(c.title)}</span></button>
            <input class="input cv-in cv-ci-note" type="text" id="${cid}-note" data-cv-in="cn-${c.key}" value="${note}" maxlength="${LIM.cnote}" placeholder="Optional note" aria-label="Note for ${U.textOf(c.title)}"${raw(note ? '' : ' hidden')}>`}</li>`;
        })}</ul></div>`;
    }
    function tracePanel() {
      const { steps } = GEO.traceSteps(S);
      return html`<div class="cv-trace">
        <p class="cv-fine">${RO ? 'The request path through the design, step by step.' : html`Press <strong>Trace</strong> in the toolbar (or T), then ${verb().toLowerCase()} the components in the order a request visits them. Each step is numbered on its connection. Going back along a call is its reply.`}</p>
        ${S.trace.length ? html`<ol class="cv-steps" data-testid="cv-steps"><li class="cv-step0"><span class="cv-stepn" aria-hidden="true">·</span><span>Starts at <strong>${nodeName(node(S.trace[0]))}</strong></span></li>${steps.map((s) => html`<li><span class="cv-stepn nums" aria-hidden="true">${s.n}</span><span>${stepText(s)}</span></li>`)}</ol>`
          : html`<p class="cv-trace-empty">${ci('trace', 16)}No trace yet.</p>`}
        ${RO || !S.trace.length ? '' : html`<div class="btn-row">${btn({ label: 'Remove the last step', icon: 'undo', act: 'trace-pop', kind: 'secondary', testid: 'cv-trace-pop' })}${btn({ label: 'Clear the trace', icon: 'x', act: 'trace-clear', kind: 'ghost', testid: 'cv-trace-clear' })}</div>`}</div>`;
    }
    function modelPanel() {
      if (!S.committed) {
        return html`<div class="cv-locked" data-testid="cv-model-locked">${icon('lock', { size: 22 })}<p class="cv-locked-title">The model answer opens after you commit</p>
          <p class="cv-fine">Design first, then compare: that is what makes the model useful. ${hasTimer ? 'The timer stops when you commit.' : ''}</p>
          ${canCommit ? btn({ label: 'Commit and show the model', icon: 'check', act: 'commit', kind: 'primary', size: 'md', testid: 'cv-commit-2' }) : ''}</div>`;
      }
      const C = SD.C || {};
      const spec = task && task.diagram && C.diagrams ? C.diagrams[task.diagram] : null;
      return html`<div class="cv-model" data-testid="cv-model">
        <p class="cv-model-head">${SD.ui.badge('Model answer', 'blue', { icon: 'eye' })}<span class="cv-fine">Committed ${timeOf(S.committed)}${S.minutes ? `, after ${U.fmtMinutes(Math.max(1, Math.round(S.minutes)))}` : ''}</span>
          ${UI.expanded ? '' : btn({ label: 'Compare side by side', icon: 'expand', act: 'compare', kind: 'secondary', testid: 'cv-compare', cls: 'cv-compare', title: 'Full screen: your drawing next to the model answer' })}</p>
        ${spec ? html`<div class="cv-model-diagram sd-embed" data-diagram="${task.diagram}"></div>` : ''}
        ${task && task.model ? html`<div class="prose cv-prose">${raw(task.model)}</div>` : html`<p class="cv-fine">This task has no written model answer. Compare your drawing with the self-review list.</p>`}
        <p class="cv-tip">${icon('tip', { size: 16 })}<span>Compare one decision at a time: where the model differs, write why in your notes. Your drawing stays editable.</span></p></div>`;
    }
    function hydrateModel(p) { if (S.committed && SD.embeds && SD.embeds.hydrate) { try { SD.embeds.hydrate(p); } catch (e) { console.error(e); } } }
    function paintTrace() { const p = el.querySelector('[data-panel="trace"]'); if (p) p.innerHTML = String(tracePanel()); paintCounts(); }
    function paintPhase() {
      el.querySelectorAll('.cv-note').forEach((d) => {
        const now = UI.phase.includes(d.dataset.note);
        d.classList.toggle('is-now', now);
        const lab = d.querySelector('.cv-note-label');
        const b = lab && lab.querySelector('.cv-now');
        if (now && !b && lab) lab.insertAdjacentHTML('beforeend', String(SD.ui.badge('Now', 'blue', { cls: 'cv-now' })));
        if (!now && b) b.remove();
      });
    }

    // ---------------------------------------------------------------- list view (the accessible alternative)
    function typeOptions(sel) { return ORDER.filter((t) => M.typeOk(t)).map((t) => html`<option value="${t}"${raw(t === sel ? ' selected' : '')}>${t === 'note' ? 'Note' : M.typeName(t)}</option>`); }
    /** Draws the list view; focus goes to `focusQuery` or back to the field that had it. */
    function paintList(focusQuery) {
      const box = $('.cv-list');
      if (!box || UI.view !== 'list') return;
      const act = document.activeElement;
      let keep = null;
      if (act && box.contains(act)) {
        const a = ['data-cv-in', 'data-cv', 'data-cv-add'].find((k) => act.hasAttribute(k));
        if (a) {
          const ref = act.getAttribute('data-id') ? `[data-id="${act.getAttribute('data-id')}"]` : act.getAttribute('data-eid') ? `[data-eid="${act.getAttribute('data-eid')}"]` : '';
          keep = `[${a}="${act.getAttribute(a)}"]${ref}`;
        }
      }
      const nodeOpts = S.nodes.map((n) => html`<option value="${n.id}">${n.label}</option>`);
      box.innerHTML = String(html`<div class="cv-lv">
        <section class="cv-lsec" aria-labelledby="${uid}-lc">
          <h3 class="cv-lh" id="${uid}-lc">Components <span class="badge badge-neutral nums">${S.nodes.length}</span></h3>
          ${S.nodes.length ? html`<ul class="cv-lrows" role="list" data-testid="cv-list-nodes">${S.nodes.map((n, i) => html`<li class="cv-lrow" data-id="${n.id}">
            <span class="cv-ltype">${raw(palIcon(n.type))}<span>${n.type === 'note' ? 'Note' : M.typeName(n.type)}</span></span>
            <label class="visually-hidden" for="${uid}-ll-${n.id}">${n.type === 'note' ? 'Text' : 'Name'} of component ${i + 1}</label>
            <input class="input cv-in" id="${uid}-ll-${n.id}" type="text" data-cv-in="l-label" data-id="${n.id}" value="${n.label}" maxlength="${M.labelMax(n.type)}" autocomplete="off">
            ${n.type === 'note' ? html`<span></span>` : html`<label class="visually-hidden" for="${uid}-ln-${n.id}">Detail of ${n.label}</label><input class="input cv-in" id="${uid}-ln-${n.id}" type="text" data-cv-in="l-note" data-id="${n.id}" value="${n.note}" maxlength="${LIM.note}" placeholder="Detail" autocomplete="off">`}
            <span class="cv-lacts">${btn({ label: `Delete ${n.label}`, icon: 'trash', act: 'l-delete', kind: 'ghost', iconOnly: true, attrs: { 'data-id': n.id }, cls: 'cv-danger' })}</span></li>`)}</ul>` : html`<p class="cv-fine">No components yet.</p>`}
          <div class="cv-ladd" role="group" aria-label="Add a component">
            <label class="cv-lf"><span>Type</span><select class="select" data-cv-add="type" data-testid="cv-add-type">${typeOptions('service')}</select></label>
            <label class="cv-lf cv-lf-grow"><span>Name</span><input class="input" type="text" data-cv-add="label" maxlength="${LIM.label}" placeholder="For example: Redirect service" autocomplete="off" data-testid="cv-add-label"></label>
            ${btn({ label: 'Add component', icon: 'plus', act: 'l-add', kind: 'secondary', testid: 'cv-add-node' })}</div>
        </section>
        <section class="cv-lsec" aria-labelledby="${uid}-le">
          <h3 class="cv-lh" id="${uid}-le">Connections <span class="badge badge-neutral nums">${S.edges.length}</span></h3>
          ${S.edges.length ? html`<ul class="cv-lrows" role="list" data-testid="cv-list-edges">${S.edges.map((e) => html`<li class="cv-lrow cv-lrow-e" data-eid="${e.id}">
            <span class="cv-lpath">${ci(e.kind === 'event' ? 'event' : 'call', 16)}<span><strong>${nodeName(node(e.from))}</strong> → <strong>${nodeName(node(e.to))}</strong></span></span>
            <label class="visually-hidden" for="${uid}-lk-${e.id}">Kind of ${edgeText(e)}</label><select class="select cv-in" id="${uid}-lk-${e.id}" data-cv-in="l-kind" data-eid="${e.id}"><option value="call"${raw(e.kind === 'call' ? ' selected' : '')}>Call</option><option value="event"${raw(e.kind === 'event' ? ' selected' : '')}>Event</option></select>
            <label class="visually-hidden" for="${uid}-lt-${e.id}">Label of ${nodeName(node(e.from))} to ${nodeName(node(e.to))}</label><input class="input cv-in" id="${uid}-lt-${e.id}" type="text" data-cv-in="l-elabel" data-eid="${e.id}" value="${e.label}" maxlength="${LIM.edge}" placeholder="Label" autocomplete="off">
            <span class="cv-lacts">${btn({ label: `Reverse ${nodeName(node(e.from))} to ${nodeName(node(e.to))}`, icon: 'swap', act: 'l-reverse', kind: 'ghost', iconOnly: true, attrs: { 'data-eid': e.id } })}${btn({ label: `Delete the connection ${nodeName(node(e.from))} to ${nodeName(node(e.to))}`, icon: 'trash', act: 'l-edelete', kind: 'ghost', iconOnly: true, attrs: { 'data-eid': e.id }, cls: 'cv-danger' })}</span></li>`)}</ul>` : html`<p class="cv-fine">No connections yet.</p>`}
          ${S.nodes.length > 1 ? html`<div class="cv-ladd" role="group" aria-label="Add a connection">
            <label class="cv-lf"><span>From</span><select class="select" data-cv-add="from" data-testid="cv-add-from">${nodeOpts}</select></label>
            <label class="cv-lf"><span>To</span><select class="select" data-cv-add="to" data-testid="cv-add-to">${S.nodes.map((n, i) => html`<option value="${n.id}"${raw(i === 1 ? ' selected' : '')}>${n.label}</option>`)}</select></label>
            <label class="cv-lf"><span>Kind</span><select class="select" data-cv-add="kind" data-testid="cv-add-kind"><option value="call">Call</option><option value="event"${raw(UI.kind === 'event' ? ' selected' : '')}>Event</option></select></label>
            <label class="cv-lf cv-lf-grow"><span>Label</span><input class="input" type="text" data-cv-add="elabel" maxlength="${LIM.edge}" placeholder="Optional" autocomplete="off" data-testid="cv-add-elabel"></label>
            ${btn({ label: 'Connect', icon: 'connect', act: 'l-connect', kind: 'secondary', testid: 'cv-add-edge' })}</div>` : html`<p class="cv-fine">Add two components to connect them.</p>`}
        </section></div>`);
      const q = focusQuery || keep;
      if (q) {
        const t = box.querySelector(q) || box.querySelector('[data-cv-add="label"]');
        if (t) t.focus({ preventScroll: true });
      }
    }

    // ---------------------------------------------------------------- dialogs: connect, export, help
    async function connectDialog(fromId) {
      const from = node(fromId);
      if (!from) return;
      const others = S.nodes.filter((n) => n.id !== fromId && n.type !== 'note');
      if (!others.length) { hint('Add another component first, then connect them.'); say('Add another component first.'); return; }
      const f = U.uid('cvc');
      let pick = null;
      const body = html`<p class="cv-dlg-from">From <strong>${from.label}</strong></p>
        ${SD.ui.field({ id: `${f}-to`, label: 'To', type: 'select', options: others.map((n) => ({ value: n.id, label: `${n.label} (${M.typeName(n.type).toLowerCase()})` })) })}
        ${SD.ui.segmented({ name: `${f}-kind`, label: 'Kind', options: [{ value: 'call', label: 'Call (solid)' }, { value: 'event', label: 'Event (dashed)' }], value: UI.kind, hideLabel: false })}
        ${SD.ui.field({ id: `${f}-label`, label: 'Label', optional: true, placeholder: 'QPS, size or action', attrs: { maxlength: LIM.edge, autocomplete: 'off' } })}`;
      const v = await SD.ui.dialog({
        title: 'Connect a component', body, testid: 'cv-connect-dialog', size: 'sm', sheet: true,
        actions: [{ label: 'Cancel', value: null }, { label: 'Connect', value: 'ok', kind: 'primary', testid: 'cv-connect-ok', onClick: (d) => { pick = { to: d.querySelector(`#${f}-to`).value, kind: (d.querySelector(`input[name="${f}-kind"]:checked`) || {}).value || 'call', label: d.querySelector(`#${f}-label`).value }; } }],
        onOpen: (d) => { d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input[type="text"], select')) { e.preventDefault(); d.querySelector('[data-testid="cv-connect-ok"]').click(); } }); },
      });
      if (destroyed) return;
      if (v === 'ok' && pick) { connect(fromId, pick.to, pick.kind, pick.label); focusSel(); } else focusSel();
    }
    async function exportDialog() {
      const dark = (SD.ui.theme ? SD.ui.theme() : 'light') === 'dark';
      const f = U.uid('cvx');
      let opt = { colours: dark ? 'theme' : 'light', grid: false };
      const preview = () => CV.svg(S, { label: 'Preview' });
      const body = html`<div class="cv-export">
        <div class="cv-export-prev" data-testid="cv-export-preview">${raw(preview())}</div>
        ${dark ? SD.ui.segmented({ name: `${f}-col`, label: 'Colours', options: [{ value: 'theme', label: 'Dark, as on screen' }, { value: 'light', label: 'Light, for documents' }], value: 'theme', hideLabel: false }) : ''}
        <label class="check-row"><input type="checkbox" id="${f}-grid"><span>Include the blueprint grid</span></label>
        <p class="field-hint">PNG suits slides and chat. SVG stays sharp at any size and opens in a browser or a vector editor. Both include the title and a text description.</p></div>`;
      const v = await SD.ui.dialog({
        title: 'Export the drawing', body, testid: 'cv-export-dialog',
        actions: [{ label: 'Download SVG', value: 'svg', kind: 'secondary', icon: 'download', testid: 'cv-export-svg', onClick: (d) => { opt = readExport(d, f, opt); } },
          { label: 'Download PNG', value: 'png', kind: 'primary', icon: 'download', testid: 'cv-export-png', onClick: (d) => { opt = readExport(d, f, opt); } }],
      });
      if (!v || destroyed) return;
      await doExport(v, opt);
    }
    function readExport(d, f, opt) {
      const c = d.querySelector(`input[name="${f}-col"]:checked`);
      return { colours: c ? c.value : opt.colours, grid: !!(d.querySelector(`#${f}-grid`) || {}).checked };
    }
    async function doExport(kind, o) {
      const x = CV.exportSvg(S, { title: S.title || (task && task.title) || 'Design canvas', colours: o.colours, grid: o.grid, el });
      const name = `${CV.slug(S.title || (task && task.title) || 'design-canvas')}-${U.todayISO()}`;
      if (kind === 'svg') {
        U.download(`${name}.svg`, new Blob([x.svg], { type: 'image/svg+xml' }), 'image/svg+xml');
        say('SVG downloaded.');
        return;
      }
      try {
        const blob = await CV.pngBlob(x.svg, x.w, x.h, 2);
        U.download(`${name}.png`, blob, 'image/png');
        say('PNG downloaded.');
      } catch (e) {
        console.error(e);
        SD.ui.toast(`The PNG could not be made: ${e.message}. Try the SVG instead.`, 'danger');
      }
    }
    function helpDialog() {
      const k = (s) => SD.ui.kbd(s);
      const row = (keys, what) => html`<tr><td>${keys}</td><td>${what}</td></tr>`;
      const body = html`<div class="cv-help">
        <table class="cv-keys"><caption class="visually-hidden">Keyboard shortcuts on the board</caption><thead><tr><th scope="col">Keys</th><th scope="col">What they do</th></tr></thead><tbody>
          ${row(html`${k('Tab')} ${k('Shift')}+${k('Tab')}`, 'Move through the components and connections')}
          ${row(html`${k('Enter')} on a palette item`, 'Add that component to the middle of the board')}
          ${row(html`${k('←')} ${k('↑')} ${k('→')} ${k('↓')}`, 'Move the selected component one grid step (with Shift: five); with nothing selected, pan')}
          ${row(html`${k('Enter')} or ${k('F2')}`, 'Rename the selected item')}
          ${row(html`${k('Delete')} or ${k('Backspace')}`, 'Delete the selected item')}
          ${row(k('C'), 'Connect the selected component to another one, chosen from a list')}
          ${row(k('T'), 'Trace a request; then Enter adds the focused component as the next step')}
          ${row(k('Esc'), 'Cancel the current mode, clear the selection, leave full screen')}
          ${row(html`${k('Ctrl')}+${k('Z')} · ${k('Ctrl')}+${k('Shift')}+${k('Z')}`, 'Undo · redo (⌘ on a Mac)')}
          ${row(html`${k('+')} ${k('−')} ${k('0')}`, 'Zoom in · zoom out · fit the drawing')}
        </tbody></table>
        <h3 class="cv-help-h">Mouse and touch</h3>
        <ul class="cv-help-list"><li>Pick a component, then click or tap the board to place it; with a mouse you can also drag it in.</li>
          <li>Drag a component to move it; drag the empty board to pan; hold Ctrl and scroll, or pinch, to zoom.</li>
          <li>Connect mode: click or tap two components in turn. Or drag from the blue <strong>+</strong> handle of a selected component.</li>
          <li>Double-click a component, or long-press it on a phone, to rename it.</li>
          <li>On a phone, a vertical swipe on the board scrolls the page and a sideways one pans the board; pinch to zoom. <strong>Full screen</strong> gives the whole screen to the board.</li></ul>
        <p class="field-hint">The <strong>List</strong> view shows the same drawing as a form, for screen readers or when dragging is awkward.</p></div>`;
      SD.ui.dialog({ title: 'Canvas: keyboard and touch', body, size: 'lg', testid: 'cv-help-dialog', actions: [{ label: 'Close', value: null, kind: 'primary' }] });
    }

    // ---------------------------------------------------------------- full screen
    let ph = null;
    function setExpanded(on) {
      if (on === UI.expanded) return;
      const shell = document.getElementById('shell');
      const hadFocus = el.contains(document.activeElement) ? document.activeElement : null;
      UI.expanded = on;
      if (on) {
        ph = document.createElement('div');
        ph.className = 'cv-ph';
        ph.style.height = `${el.offsetHeight}px`;
        el.replaceWith(ph);
        document.body.appendChild(el);
        el.classList.add('is-expanded');
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-label', `${S.title || 'Design canvas'}, full screen`);
        if (shell) shell.inert = true;
        document.documentElement.classList.add('cv-lock');
      } else {
        el.classList.remove('is-expanded');
        el.removeAttribute('role');
        el.removeAttribute('aria-modal');
        el.removeAttribute('aria-label');
        if (ph && ph.parentNode) ph.replaceWith(el); else if (host.isConnected) host.appendChild(el);
        ph = null;
        if (shell) shell.inert = false;
        document.documentElement.classList.remove('cv-lock');
      }
      paintTools();
      requestAnimationFrame(() => { if (S.nodes.length) fit(); });
      const back = hadFocus && el.contains(hadFocus) ? hadFocus : $('[data-cv="expand"]');
      if (back) back.focus({ preventScroll: true });
      say(on ? 'Full screen. Press Escape or the button to leave.' : 'Left full screen.');
    }

    // ---------------------------------------------------------------- clicks, inputs, keys
    const onClick = (e) => {
      const b = e.target.closest('[data-cv]');
      if (!b || !el.contains(b) || b.disabled) return;
      const a = b.dataset.cv;
      switch (a) {
        case 'mode': setMode(b.dataset.m === UI.mode && b.dataset.m !== 'select' ? 'select' : b.dataset.m); if (UI.mode !== 'select') say(`${b.dataset.m === 'connect' ? 'Connect' : 'Trace'} mode.`); break;
        case 'kind': UI.kind = b.dataset.k; paintTools(); paintHint(); say(`New connections are ${UI.kind === 'event' ? 'asynchronous events (dashed)' : 'synchronous calls (solid)'}.`); break;
        case 'undo': undo(); break;
        case 'redo': redo(); break;
        case 'view': setView(b.dataset.v); break;
        case 'export': exportDialog(); break;
        case 'expand': setExpanded(!UI.expanded); break;
        case 'compare': setExpanded(true); selectTab('model'); break;
        case 'help': helpDialog(); break;
        case 'zin': zoomAt(V.k * 1.2); break;
        case 'zout': zoomAt(V.k / 1.2); break;
        case 'z100': zoomAt(1); break;
        case 'fit': fit(); break;
        case 'timer': if (T.running) pauseTimer(); else startTimer(); break;
        case 'commit': commit(); break;
        case 'pal': {
          if (UI.justDropped) { UI.justDropped = false; break; }
          if (e.detail === 0) { setMode('select'); addNode(b.dataset.type, centreGrid(), { edit: true }); }
          else armPlace(b.dataset.type);
          break;
        }
        case 'connect-to': if (UI.sel && UI.sel.kind === 'node') connectDialog(UI.sel.id); break;
        case 'delete': removeSel(); break;
        case 'edge-kind': { const ed = UI.sel && edge(UI.sel.id); if (ed && ed.kind !== b.dataset.k) { remember(); ed.kind = b.dataset.k; changed({ structural: true }); say(`Now ${edgeText(ed)}.`); } break; }
        case 'reverse': { const ed = UI.sel && edge(UI.sel.id); if (ed) reverseEdge(ed); break; }
        case 'trace-pop': if (S.trace.length) { remember(); S.trace.pop(); changed({ trace: true }); say('Last step removed.'); } break;
        case 'trace-clear': if (S.trace.length) { remember(); S.trace = []; changed({ trace: true }); say('Trace cleared.'); } break;
        case 'cnote': {
          const i = el.querySelector(`[data-cv-in="cn-${b.dataset.key}"]`);
          if (i) { i.hidden = false; b.setAttribute('aria-expanded', 'true'); i.focus(); }
          break;
        }
        case 'estimator': toggleEstimator(); break;
        case 'l-add': listAddNode(); break;
        case 'l-connect': listAddEdge(); break;
        case 'l-delete': { const n = node(b.dataset.id); if (n) { UI.sel = { kind: 'node', id: n.id }; removeSel(); UI.sel = null; paintList('[data-cv-add="label"]'); } break; }
        case 'l-edelete': { const ed = edge(b.dataset.eid); if (ed) { UI.sel = { kind: 'edge', id: ed.id }; removeSel(); UI.sel = null; paintList('[data-cv-add="elabel"], [data-cv-add="label"]'); } break; }
        case 'l-reverse': { const ed = edge(b.dataset.eid); if (ed) { reverseEdge(ed); paintList(`[data-cv="l-reverse"][data-eid="${ed.id}"]`); } break; }
        default: break;
      }
    };
    function reverseEdge(ed) {
      if (S.edges.some((x) => x.from === ed.to && x.to === ed.from)) { hint('There is already a connection in the other direction.'); return; }
      remember();
      const t = ed.from; ed.from = ed.to; ed.to = t;
      changed({ structural: true });
      say(`Reversed: ${edgeText(ed)}.`);
    }
    function listAddNode() {
      const box = $('.cv-list');
      const type = box.querySelector('[data-cv-add="type"]').value;
      const lab = box.querySelector('[data-cv-add="label"]').value.trim();
      const at = S.nodes.length ? (() => { const last = S.nodes[S.nodes.length - 1]; return { x: last.x + 8, y: last.y }; })() : { x: 6, y: 4 };
      const n = addNode(type, at, { label: lab });
      if (!n) return;
      paintList('[data-cv-add="label"]');
      say(`${M.typeName(type)} “${n.label}” added.`);
    }
    function listAddEdge() {
      const box = $('.cv-list');
      const from = box.querySelector('[data-cv-add="from"]').value;
      const to = box.querySelector('[data-cv-add="to"]').value;
      const kind = box.querySelector('[data-cv-add="kind"]').value;
      const lab = box.querySelector('[data-cv-add="elabel"]').value;
      const e = connect(from, to, kind, lab);
      paintList('[data-cv="l-connect"]');
      if (!e) say(UI.msg || 'Not connected.');
    }
    function toggleEstimator() {
      const slot = el.querySelector('.cv-est-slot');
      if (!slot) return;
      if (UI.est) { try { UI.est.destroy(); } catch (e) { console.error(e); } UI.est = null; slot.innerHTML = ''; }
      else UI.est = SD.widgets.mount(slot, 'estimator', Object.assign({ id: `${id}--est` }, task && task.preset ? { preset: task.preset } : {}), { lessonId: ctx.lessonId || null });
      const b = el.querySelector('[data-cv="estimator"] .btn-label');
      if (b) b.textContent = UI.est ? 'Close the estimator' : 'Open the estimator';
    }
    let labelFrom = null;
    const onInput = (e) => {
      const t = e.target;
      const k = t.getAttribute && t.getAttribute('data-cv-in');
      if (!k || !el.contains(t)) return;
      if (k === 'label' || k === 'note') {
        const n = UI.sel && UI.sel.kind === 'node' ? node(UI.sel.id) : null;
        if (!n) return;
        remember(`${k}:${n.id}`);
        const c = M.mkNode(n.id, n.type, n.x, n.y, k === 'label' ? t.value : n.label, k === 'note' ? t.value : n.note);
        if (k === 'label') n.label = t.value.trim() ? c.label : n.label; else n.note = c.note;
        changed({});
      } else if (k === 'elabel') {
        const ed = UI.sel && edge(UI.sel.id);
        if (!ed) return;
        remember(`elabel:${ed.id}`);
        ed.label = t.value.trim().slice(0, LIM.edge);
        changed({});
      } else if (k.startsWith('note-')) {
        const key = k.slice(5);
        S.notes[key] = String(t.value).slice(0, LIM.notes);
        if (!S.notes[key].trim()) delete S.notes[key];
        S.at = CV.isoNow();
        if (saveOn) saveSoon();
        paintCounts();
        paintStatus('dirty');
      } else if (k.startsWith('cn-')) {
        const key = k.slice(3);
        const v = t.value.trim().slice(0, LIM.cnote);
        if (v) S.cn[key] = v; else delete S.cn[key];
        S.at = CV.isoNow();
        if (saveOn) saveSoon();
        paintStatus('dirty');
      } else if (k === 'l-label' || k === 'l-note') {
        const n = node(t.getAttribute('data-id'));
        if (!n) return;
        remember(`${k}:${n.id}`);
        if (k === 'l-label') { if (t.value.trim()) n.label = M.mkNode(n.id, n.type, 0, 0, t.value, '').label; } else n.note = M.mkNode(n.id, n.type, 0, 0, n.label, t.value).note;
        changed({});
        // Keep the names in the "Add a connection" lists and the connection rows in step.
        el.querySelectorAll(`.cv-list option[value="${n.id}"]`).forEach((o) => { o.textContent = n.label; });
      } else if (k === 'l-elabel') {
        const ed = edge(t.getAttribute('data-eid'));
        if (!ed) return;
        remember(`elabel:${ed.id}`);
        ed.label = t.value.trim().slice(0, LIM.edge);
        changed({});
      }
    };
    const onChange = (e) => {
      const t = e.target;
      if (!el.contains(t)) return;
      const ck = t.getAttribute && t.getAttribute('data-cv-check');
      if (ck) {
        if (t.checked) S.check[ck] = 1; else delete S.check[ck];
        const li = t.closest('.cv-ci');
        if (li) li.classList.toggle('is-on', t.checked);
        const n = el.querySelector('[data-testid="cv-check-count"]');
        if (n) n.textContent = `${checks.filter((c) => S.check[c.key]).length} of ${checks.length}`;
        S.at = CV.isoNow();
        if (saveOn) saveSoon();
        paintCounts();
        paintStatus('dirty');
        return;
      }
      if (t.getAttribute('data-cv-in') === 'l-kind') {
        const ed = edge(t.getAttribute('data-eid'));
        if (ed && ed.kind !== t.value) { remember(); ed.kind = t.value === 'event' ? 'event' : 'call'; changed({}); }
      }
    };
    const onFocusIn = (e) => {
      const t = e.target;
      if (t.getAttribute && t.getAttribute('data-cv-in') === 'label') labelFrom = t.value;
      const g = t.closest && t.closest('.cv-node');
      if (g && board.contains(g)) { select('node', g.getAttribute('data-id')); return; }
      const h = t.closest && t.closest('.cv-ehit');
      if (h && board.contains(h)) select('edge', h.getAttribute('data-eid'));
    };
    const onRootKey = (e) => {
      const t = e.target;
      // Enter in our text fields must not submit a surrounding form (design questions sit inside one).
      if (e.key === 'Enter' && t.tagName === 'INPUT' && isTextField(t) && el.contains(t)) {
        e.preventDefault();
        const k = t.getAttribute('data-cv-in');
        if (k === 'label' || k === 'note' || k === 'elabel') { focusSel(); return; }
        const add = t.getAttribute('data-cv-add');
        if (add === 'label') { listAddNode(); return; }
        if (add === 'elabel') { listAddEdge(); return; }
        return;
      }
      if (e.key === 'Escape' && t.getAttribute && t.getAttribute('data-cv-in') === 'label' && labelFrom != null) {
        const n = UI.sel && node(UI.sel.id);
        if (n && labelFrom !== n.label) { n.label = labelFrom; changed({}); }
        e.preventDefault();
        e.stopPropagation();
        focusSel();
        return;
      }
      if (isTextField(t)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && !e.altKey && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); redo(); return; }
      if (e.key === 'Escape' && !e.defaultPrevented && UI.mode !== 'select') { e.preventDefault(); setMode('select'); say('Select mode.'); return; }
      if (e.key === 'Escape' && UI.expanded && !UI.sel && UI.mode === 'select' && !e.defaultPrevented) { e.preventDefault(); setExpanded(false); }
    };
    function onBoardKey(e) {
      if (UI.view === 'list') return;
      const t = e.target;
      const g = t.closest && t.closest('.cv-node');
      const h = t.closest && t.closest('.cv-ehit');
      if (!(t === board || g || h)) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key;
      const n = g ? node(g.getAttribute('data-id')) : null;
      const ed = h ? edge(h.getAttribute('data-eid')) : null;
      if (k === 'Escape') {
        if (UI.msg) { hint(''); }
        if (UI.mode !== 'select') { setMode('select'); e.preventDefault(); say('Select mode.'); return; }
        if (UI.sel) { select(null); board.focus({ preventScroll: true }); e.preventDefault(); return; }
        return;
      }
      if (k === '+' || k === '=') { zoomAt(V.k * 1.2); e.preventDefault(); return; }
      if (k === '-' || k === '_') { zoomAt(V.k / 1.2); e.preventDefault(); return; }
      if (k === '0') { fit(); e.preventDefault(); return; }
      if (k.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 1;
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (n && !RO) {
          remember(`key:${n.id}`);
          if (moveNode(n, n.x + d[0] * step, n.y + d[1] * step)) { changed({}); ensureVisible(n); say(`${n.label}: column ${n.x}, row ${n.y}.`); }
        } else { V.tx -= d[0] * step * 40; V.ty -= d[1] * step * 40; applyView(); }
        return;
      }
      if (RO) return;
      if ((k === 'Delete' || k === 'Backspace') && (n || ed)) { e.preventDefault(); removeSel(); return; }
      if ((k === 'Enter' || k === ' ') && n && (UI.mode === 'connect' || UI.mode === 'trace')) { e.preventDefault(); tapNode(n.id); return; }
      if ((k === 'Enter' || k === 'F2') && (n || ed)) { e.preventDefault(); if (n) focusLabel(true); else { const i = el.querySelector('[data-cv-in="elabel"]'); if (i) { i.focus(); i.select(); } } return; }
      if ((k === 'c' || k === 'C') && n) { e.preventDefault(); connectDialog(n.id); return; }
      if (k === 't' || k === 'T') { e.preventDefault(); setMode(UI.mode === 'trace' ? 'select' : 'trace'); say(UI.mode === 'trace' ? 'Trace mode: focus a component and press Enter to add it to the path.' : 'Select mode.'); return; }
      if (k === 'v' || k === 'V') { setMode('select'); return; }
    }

    // ---------------------------------------------------------------- pointer: select, move, pan, pinch, place, connect, trace
    const ptrs = new Map();
    let P = null;
    let longT = 0;
    function tapNode(nid) {
      if (UI.mode === 'connect') {
        if (!UI.src) { UI.src = nid; drawNodes(); paintHint(); say(`From ${nodeName(node(nid))}. Now pick the component it goes to.`); return; }
        if (UI.src === nid) { UI.src = null; drawNodes(); paintHint(); return; }
        const from = UI.src;
        UI.src = null;
        connect(from, nid, UI.kind, '');
        drawNodes();
        paintHint();
        return;
      }
      if (UI.mode === 'trace') { traceAdd(nid); drawNodes(); paintHint(); }
    }
    function band(x1, y1, x2, y2) {
      LO.innerHTML = x1 == null ? '' : `<line class="cv-band" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle class="cv-band-dot" cx="${x2}" cy="${y2}" r="4"/>`;
    }
    function nodeAt(clientX, clientY) {
      const hit = document.elementFromPoint(clientX, clientY);
      const g = hit && hit.closest && hit.closest('.cv-node');
      return g && board.contains(g) ? g.getAttribute('data-id') : null;
    }
    function onDown(e) {
      if (UI.view === 'list') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) {
        clearTimeout(longT);
        const [a, b] = Array.from(ptrs.values());
        const r = rect();
        P = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: V.k, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, tx: V.tx, ty: V.ty };
        return;
      }
      if (ptrs.size > 2) return;
      const t = e.target;
      const handle = t.closest && t.closest('.cv-handle');
      const g = t.closest && t.closest('.cv-node');
      const h = t.closest && (t.closest('.cv-ehit') || t.closest('.cv-edge') || t.closest('.cv-elab'));
      const base = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, type: e.pointerType };
      if (!RO && handle && g && UI.mode === 'select') {
        e.preventDefault();
        const n = node(g.getAttribute('data-id'));
        P = Object.assign(base, { kind: 'handle', from: n.id });
        board.setPointerCapture(e.pointerId);
        return;
      }
      if (g) {
        const nid = g.getAttribute('data-id');
        if (RO) { g.focus({ preventScroll: true }); P = Object.assign(base, { kind: 'pan', tx: V.tx, ty: V.ty, nid }); board.setPointerCapture(e.pointerId); return; }
        if (UI.mode === 'connect' || UI.mode === 'trace') { e.preventDefault(); P = Object.assign(base, { kind: 'tap-node', nid }); return; }
        if (UI.mode === 'place') { P = Object.assign(base, { kind: 'tap-bg' }); return; }
        e.preventDefault();
        g.focus({ preventScroll: true });
        select('node', nid);
        const n = node(nid);
        P = Object.assign(base, { kind: 'node', nid, ox: n.x, oy: n.y, pushed: false });
        board.setPointerCapture(e.pointerId);
        if (e.pointerType !== 'mouse') {
          longT = setTimeout(() => { if (P && P.kind === 'node' && !P.moved) { P.long = true; focusLabel(true); say(`Rename ${n.label}.`); } }, 550);
        }
        return;
      }
      if (h) {
        const eid = h.getAttribute('data-eid');
        if (RO) return;
        e.preventDefault();
        const hit = LH.querySelector(`[data-eid="${eid}"]`);
        if (hit) hit.focus({ preventScroll: true });
        select('edge', eid);
        P = Object.assign(base, { kind: 'tap-edge' });
        return;
      }
      if (UI.mode === 'place') { P = Object.assign(base, { kind: 'tap-bg' }); return; }
      P = Object.assign(base, { kind: 'pan', tx: V.tx, ty: V.ty });
      board.setPointerCapture(e.pointerId);
    }
    function onMove(e) {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!P) return;
      if (P.kind === 'pinch') {
        if (ptrs.size < 2) return;
        const [a, b] = Array.from(ptrs.values());
        const r = rect();
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const k = U.clamp(P.k * (d / P.d), 0.3, 2.5);
        const mx = (a.x + b.x) / 2 - r.left;
        const my = (a.y + b.y) / 2 - r.top;
        const bx = (P.mx - P.tx) / P.k;
        const by = (P.my - P.ty) / P.k;
        V.k = k;
        V.tx = mx - bx * k;
        V.ty = my - by * k;
        applyView();
        return;
      }
      if (e.pointerId !== P.id) return;
      const dx = e.clientX - P.sx;
      const dy = e.clientY - P.sy;
      const far = Math.hypot(dx, dy) > (P.type === 'mouse' ? 3 : 8);
      if (!P.moved && far) { P.moved = true; clearTimeout(longT); }
      if (!P.moved) return;
      if (P.kind === 'node' && !P.long) {
        const n = node(P.nid);
        if (!n) return;
        const nx = P.ox + dx / V.k / G;
        const ny = P.oy + dy / V.k / G;
        if (Math.round(nx) !== n.x || Math.round(ny) !== n.y) {
          if (!P.pushed) { remember(); P.pushed = true; }
          moveNode(n, nx, ny);
          drawSoon();
        }
      } else if (P.kind === 'pan') {
        V.tx = P.tx + dx;
        V.ty = P.ty + dy;
        applyView();
      } else if (P.kind === 'handle') {
        const n = node(P.from);
        const b = GEO.nodeBox(n);
        const p = toBoard(e.clientX, e.clientY);
        band(b.ax, b.ay, p.x, p.y);
        const over = nodeAt(e.clientX, e.clientY);
        for (const [nid, g] of nodeEls) g.classList.toggle('is-target', nid === over && nid !== P.from);
      }
    }
    function onUp(e) {
      const had = ptrs.has(e.pointerId);
      ptrs.delete(e.pointerId);
      clearTimeout(longT);
      if (!P || !had) return;
      if (P.kind === 'pinch') { if (ptrs.size < 2) P = null; return; }
      if (e.pointerId !== P.id) return;
      const p = P;
      P = null;
      try { board.releasePointerCapture(e.pointerId); } catch (err) { /* not captured */ }
      if (e.type === 'pointercancel') { if (p.kind === 'node' && p.pushed) changed({}); band(); return; }
      if (p.kind === 'node') {
        if (p.pushed) { changed({}); const n = node(p.nid); if (n) say(`${n.label} moved to column ${n.x}, row ${n.y}.`); }
        return;
      }
      if (p.kind === 'tap-node' && !p.moved) { tapNode(p.nid); return; }
      if (p.kind === 'tap-bg' && !p.moved && UI.mode === 'place') {
        const b = toBoard(e.clientX, e.clientY);
        addNode(UI.place, { x: Math.round(b.x / G), y: Math.round(b.y / G) }, { edit: p.type === 'mouse' });
        return;
      }
      if (p.kind === 'handle') {
        band();
        for (const g of nodeEls.values()) g.classList.remove('is-target');
        const to = nodeAt(e.clientX, e.clientY);
        if (to && to !== p.from) connect(p.from, to, UI.kind, '');
        return;
      }
      if (p.kind === 'pan' && !p.moved) {
        if (p.nid) return;
        if (UI.mode === 'connect' && UI.src) { UI.src = null; drawNodes(); paintHint(); }
        if (UI.msg) hint('');
        if (UI.sel) { select(null); board.focus({ preventScroll: true }); }
      }
    }
    function onWheel(e) {
      if (UI.view === 'list') return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const r = rect();
        zoomAt(V.k * Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
      } else if (UI.expanded) {
        e.preventDefault();
        V.tx -= e.shiftKey ? e.deltaY : e.deltaX;
        V.ty -= e.shiftKey ? 0 : e.deltaY;
        applyView();
      }
    }
    function onDbl(e) {
      if (RO || UI.mode !== 'select') return;
      // Pointer capture during the first click sends dblclick to the board, so look under the pointer as well.
      const g = e.target.closest && e.target.closest('.cv-node');
      const nid = g && board.contains(g) ? g.getAttribute('data-id') : nodeAt(e.clientX, e.clientY);
      if (nid && node(nid)) { e.preventDefault(); select('node', nid); focusLabel(true); }
    }

    // Drag a palette item onto the board (mouse and pen).
    let drag = null;
    function onPalDown(e) {
      const b = e.target.closest('.cv-pal-item');
      if (!b || e.pointerType === 'touch' || e.button !== 0) return;
      drag = { type: b.dataset.type, sx: e.clientX, sy: e.clientY, on: false, ghost: null };
      document.addEventListener('pointermove', onPalMove);
      document.addEventListener('pointerup', onPalUp, { once: true });
    }
    function onPalMove(e) {
      if (!drag) return;
      if (!drag.on && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) {
        drag.on = true;
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'cv-ghost';
        drag.ghost.setAttribute('aria-hidden', 'true');
        drag.ghost.innerHTML = `${palIcon(drag.type)}<span>${esc(SHORT[drag.type] || '')}</span>`;
        document.body.appendChild(drag.ghost);
      }
      if (drag.on) drag.ghost.style.transform = `translate(${e.clientX + 10}px, ${e.clientY + 10}px)`;
    }
    function onPalUp(e) {
      document.removeEventListener('pointermove', onPalMove);
      const d = drag;
      drag = null;
      if (!d || !d.on) return;
      d.ghost.remove();
      UI.justDropped = true;
      setTimeout(() => { UI.justDropped = false; }, 0);
      const r = rect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && !board.hidden) {
        const p = toBoard(e.clientX, e.clientY);
        setMode('select');
        addNode(d.type, { x: Math.round(p.x / G), y: Math.round(p.y / G) }, { edit: true });
      }
    }

    // ---------------------------------------------------------------- wiring
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('keydown', onRootKey);
    el.addEventListener('sd:tab', (e) => { UI.tab = e.detail && e.detail.tab; });
    board.addEventListener('keydown', onBoardKey);
    board.addEventListener('pointerdown', onDown);
    board.addEventListener('pointermove', onMove);
    board.addEventListener('pointerup', onUp);
    board.addEventListener('pointercancel', onUp);
    board.addEventListener('wheel', onWheel, { passive: false });
    board.addEventListener('dblclick', onDbl);
    board.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('.cv-node')) e.preventDefault(); });
    const pal = $('.cv-palette');
    if (pal) pal.addEventListener('pointerdown', onPalDown);
    if (SD.store) {
      offs.push(SD.store.on('flush', () => { if (destroyed) return; if (saveSoon.pending() || T.running) { saveSoon.cancel(); persist(); } }));
      offs.push(SD.store.on('saved', () => { if (destroyed || !UI.ownSave) return; UI.ownSave = false; UI.savedAt = U.fmtTime(Date.now()); paintStatus(); }));
      offs.push(SD.store.on('replaced', () => {
        if (destroyed || !saveOn) return;
        S = CV.get(id) || M.blank();
        if (!S.title && task && task.title) S.title = task.title;
        UI.sel = null; UI.hist = []; UI.fut = [];
        T.base = (S.minutes || 0) * 60000; T.running = false; timerLoop();
        drawBoard(); renderPanels(); paintInspector(); paintActions(); paintTools(); paintStatus(); if (UI.view === 'list') paintList();
      }));
    }
    let ro = null;
    if ('ResizeObserver' in root) {
      let lastW = 0;
      ro = new ResizeObserver(() => { const w = board.clientWidth; if (w && !lastW && S.nodes.length) fit(); lastW = w; });
      ro.observe(board);
    }

    // ---------------------------------------------------------------- first paint
    applyView();
    drawBoard();
    paintTools();
    paintHint();
    paintInspector();
    paintActions();
    renderPanels();
    paintStatus();
    requestAnimationFrame(() => {
      if (destroyed) return;
      if (S.nodes.length) fit();
      const t = el.querySelector('.cv-tabs [role="tab"][aria-selected="true"]');
      if (t) revealTab(t);
    });

    const api = {
      el, id,
      /** The current model (live object). */
      model: () => S,
      data: () => M.compact(S),
      commit: (o) => commit(o),
      isCommitted: () => !!S.committed,
      /** Mock rounds: highlight the note fields of the current phase and open Notes. */
      setPhase(keys) {
        UI.phase = Array.isArray(keys) ? keys.slice() : keys ? [keys] : [];
        paintPhase();
        if (UI.phase.length) {
          selectTab('notes', { quiet: true });
          el.querySelectorAll('.cv-note.is-now textarea').forEach((x) => { x.rows = 4; });
        }
      },
      fit: () => fit(),
      focus: () => board.focus({ preventScroll: true }),
      /** Mock mode: the element in the toolbar where the round draws its compact clock (null in other modes). */
      extra: () => el.querySelector('.cv-extra'),
      /** Leaves full screen (for example before the host re-renders). */
      collapse: () => setExpanded(false),
      flush() { if (saveSoon.pending()) { saveSoon.cancel(); persist(); } },
      destroy() {
        if (destroyed) return;
        if (UI.expanded) setExpanded(false);
        if (T.running) { T.base = elapsed(); T.running = false; }
        timerLoop();
        if (saveSoon.pending() || (hasTimer && T.base / 60000 !== S.minutes)) { saveSoon.cancel(); persist(); }
        destroyed = true;
        if (UI.est) { try { UI.est.destroy(); } catch (e) { console.error(e); } UI.est = null; }
        offs.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });
        if (ro) ro.disconnect();
        if (raf) cancelAnimationFrame(raf);
        clearTimeout(longT);
        clearTimeout(sayT);
        if (pal) pal.removeEventListener('pointerdown', onPalDown);
        document.removeEventListener('pointermove', onPalMove);
        if (drag && drag.ghost) drag.ghost.remove();
      },
    };
    return api;
  }

  // ================================================================== public entry points
  CV.createEditor = createEditor;
  CV.fromDiagram = fromDiagram;
  /** Mounts the editor for a canvas id without the widget frame (the #/canvas/<id> page, reviews, checkpoints).
      task: { title, prompt, minutes, checklist, model, first } (looked up from the id when omitted);
      ctx: { onCommit, lessonId, timer: false (the page has its own countdown), readonly } */
  CV.open = function (el, id, task, ctx) {
    const c = ctx || {};
    const t = task && (task.prompt || task.model || task.checklist) ? task : CV.taskFor(id) || task || null;
    // The canvas of a mock round still in progress opens without Commit (the round commits it when it is scored).
    const a = SD.store && SD.store.data && SD.store.data.mockActive;
    const live = CV.kindOf(String(id)) === 'mock' && a && a.canvas === id;
    return createEditor(el, { id, task: t, ctx: c, mode: c.readonly ? 'view' : live ? 'mock' : 'edit', timer: c.timer });
  };

  SD.widgets.register('canvas', {
    title: 'Design canvas',
    label: 'Self-checked',
    /** config: { id, task: { prompt, minutes, checklist, model, first, title }, readonly, data (stored form), diagram (an arch spec id), timer: false } */
    mount(el, config, ctx) {
      const c = config || {};
      let data = c.data || null;
      if (!data && c.diagram && SD.C && SD.C.diagrams && SD.C.diagrams[c.diagram]) data = M.compact(fromDiagram(SD.C.diagrams[c.diagram]));
      const ro = c.readonly === true || c.readonly === 'true' || (!!data && c.readonly !== false && c.readonly !== 'false');
      const id = c.id || (data ? `view-${U.uid('d')}` : `${(ctx && ctx.lessonId) || 'page'}-canvas`);
      const task = c.task || (c.prompt ? { prompt: c.prompt, minutes: c.minutes, checklist: c.checklist, model: c.model } : null);
      return createEditor(el, { id, task, ctx, mode: ro ? 'view' : 'edit', data, save: !data, timer: c.timer === false || c.timer === 'false' ? false : undefined });
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
