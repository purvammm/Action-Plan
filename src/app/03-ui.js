/* UI primitives: icons, modal, toast, confirm, controls, charts and instruction blocks. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h;
  const UI = (AOB.ui = {});

  /* Simple line icons (24×24, stroke = currentColor). Original, minimal paths. */
  const P = {
    today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    journey: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    desires: '<path d="M12 21s-7-4.4-9.2-8.6C1.2 9.3 3 5.5 6.6 5.2c2-.2 3.6.9 5.4 3 1.8-2.1 3.4-3.2 5.4-3 3.6.3 5.4 4.1 3.8 7.2C19 16.6 12 21 12 21z"/>',
    practices: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    self: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    meditation: '<circle cx="12" cy="5.5" r="2.5"/><path d="M12 9v5M6 21c1-3 3-5 6-5s5 2 6 5M3 15c3 0 5-1 9-1s6 1 9 1"/>',
    journal: '<path d="M5 3h11a3 3 0 013 3v15H8a3 3 0 01-3-3z"/><path d="M5 18a3 3 0 013-3h11M9 7h6M9 11h4"/>',
    progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    library: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="M16.5 4.5l3.8-1 3.2 15.5-3.8 1z"/>',
    help: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/>',
    sources: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 001.8 3h10.4a2 2 0 001.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    sunrise: '<path d="M17 18a5 5 0 00-10 0M12 2v7M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M8 6l4-4 4 4"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
    briefcase: '<rect x="2.5" y="7" width="19" height="13" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M2.5 13h19"/>',
    sunset: '<path d="M17 18a5 5 0 00-10 0M12 9V2M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4"/>',
    moon: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11h14V8M10 12h4"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    restart: '<path d="M3 12a9 9 0 103-6.7L3 8"/><path d="M3 3v5h5"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    leaf: '<path d="M5 21c0-9 5-15 15-16-1 10-7 15-15 16z"/><path d="M5 21l8-8"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
    voice: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',
    heart: '<path d="M12 20s-7-4.4-9-8.4C1.5 8.6 3.3 5.5 6.5 5.3c2-.1 3.5.9 5.5 3 2-2.1 3.5-3.1 5.5-3 3.2.2 5 3.3 3.5 6.3-2 4-9 8.4-9 8.4z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>'
  };
  UI.icon = (name, cls) => h('span', { class: 'ico' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', svg: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (P[name] || P.info) + '</svg>' });
  UI.svgIcon = (name) => '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.info) + '</svg>';
  UI.brandMark = () => h('span', { class: 'brand-mark', 'aria-hidden': 'true', svg: '<svg viewBox="0 0 32 32" width="30" height="30"><defs><linearGradient id="bm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8C7FD1"/><stop offset="1" stop-color="#7C9A7E"/></linearGradient></defs><circle cx="16" cy="16" r="15" fill="url(#bm)" opacity=".18"/><path d="M16 6c3.6 4 3.6 9.8 0 14-3.6-4.2-3.6-10 0-14z" fill="none" stroke="#8C7FD1" stroke-width="1.8"/><path d="M8 13c4.8.4 8 4.1 8 9-4.9-.3-8-4.1-8-9zM24 13c-4.8.4-8 4.1-8 9 4.9-.3 8-4.1 8-9z" fill="none" stroke="#7C9A7E" stroke-width="1.8"/><circle cx="16" cy="25.5" r="1.4" fill="#C9A04A"/></svg>' });

  /* ----- Toasts ----- */
  UI.toast = function (msg) {
    const wrap = U.$('#toasts');
    if (!wrap) return;
    const t = h('div', { class: 'toast', role: 'status' }, msg);
    wrap.append(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity 300ms'; }, 2600);
    setTimeout(() => t.remove(), 3000);
  };

  /* ----- Modal with focus trap and Escape ----- */
  UI.modal = function (title, body, opts) {
    opts = opts || {};
    const prev = document.activeElement;
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); if (opts.onClose) opts.onClose(); if (prev && prev.focus) prev.focus(); };
    const head = h('div', { class: 'modal-head' }, h('h2', { id: 'modal-title' }, title), h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: close }, UI.icon('close')));
    const modal = h('div', { class: 'modal' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-title' }, head, body);
    const overlay = h('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay && !opts.persistent) close(); } }, modal);
    function onKey(e) {
      if (e.key === 'Escape' && !opts.persistent) { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        const f = U.$$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', modal).filter((x) => !x.disabled && x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);
    document.body.append(overlay);
    setTimeout(() => { const f = U.$('[autofocus]', modal) || U.$('input, textarea, select, button:not(.icon-btn)', modal) || U.$('button', modal); if (f) f.focus(); }, 30);
    return { close, el: modal };
  };
  UI.confirm = function (title, message, okLabel, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      let done = false;
      const input = opts.typeToConfirm ? h('input', { type: 'text', 'aria-label': 'Type ' + opts.typeToConfirm + ' to confirm', placeholder: 'Type ' + opts.typeToConfirm, autocomplete: 'off' }) : null;
      const ok = h('button', { class: 'btn ' + (opts.danger ? 'danger' : 'primary'), onclick: () => { if (input && input.value.trim().toUpperCase() !== opts.typeToConfirm) { UI.toast('Please type ' + opts.typeToConfirm + ' to confirm.'); return; } done = true; m.close(); resolve(true); } }, okLabel || 'OK');
      const body = h('div', null, h('p', null, message), opts.extra || null, input, h('div', { class: 'btn-row' }, ok, h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Cancel')));
      const m = UI.modal(title, body, { onClose: () => { if (!done) resolve(false); } });
    });
  };

  /* ----- Controls ----- */
  UI.seg = function (options, value, onChange, label) {
    const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label || '' });
    options.forEach((o) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(o.value === value) }, o.label, o.sub ? h('small', null, o.sub) : null);
      b.addEventListener('click', () => {
        U.$$('button', wrap).forEach((x) => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
        onChange(o.value);
      });
      wrap.append(b);
    });
    return wrap;
  };
  UI.chips = function (options, value, onChange, label, multi) {
    const wrap = h('div', { class: 'chips', role: 'group', 'aria-label': label || '' });
    options.forEach((o) => {
      const on = multi ? (value || []).includes(o.value) : o.value === value;
      const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on) }, o.label);
      b.onclick = () => {
        if (multi) { const pressed = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(pressed)); onChange(o.value, pressed); }
        else { U.$$('.chip', wrap).forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); onChange(o.value); }
      };
      wrap.append(b);
    });
    return wrap;
  };
  /* Number scale (e.g., 1–10) as accessible toggle buttons. */
  UI.scale = function (min, max, value, onChange, label, ends) {
    const wrap = h('div', null);
    const row = h('div', { class: 'scale', role: 'group', 'aria-label': label });
    for (let i = min; i <= max; i++) {
      const b = h('button', { type: 'button', 'aria-pressed': String(value === i), 'aria-label': label + ' ' + i }, String(i));
      b.onclick = () => { const was = b.getAttribute('aria-pressed') === 'true'; U.$$('button', row).forEach((x) => x.setAttribute('aria-pressed', 'false')); if (!was) b.setAttribute('aria-pressed', 'true'); onChange(was ? null : i); };
      row.append(b);
    }
    wrap.append(row);
    if (ends) wrap.append(h('div', { class: 'scale-labels' }, h('span', null, ends[0]), h('span', null, ends[1])));
    return wrap;
  };
  UI.field = function (label, input, hint) { return h('label', { class: 'field' }, h('span', null, label), hint ? h('span', { class: 'hint' }, hint) : null, input); };
  /* Auto-saving text controls. Saves while typing (debounced) and on blur, but only if this control was edited,
     so a stale copy of the same field elsewhere on the page can never overwrite newer text. */
  function autosave(el, onInput) {
    let dirty = false;
    const deb = U.debounce(() => { if (!dirty) return; dirty = false; onInput(el.value); }, 350);
    el.addEventListener('input', () => { dirty = true; deb(); });
    el.addEventListener('blur', () => deb.flush());
    return el;
  }
  UI.textarea = function (value, onInput, attrs) {
    const ta = h('textarea', Object.assign({ rows: 3 }, attrs || {}));
    ta.value = value || '';
    return autosave(ta, onInput);
  };
  UI.input = function (value, onInput, attrs) {
    const inp = h('input', Object.assign({ type: 'text' }, attrs || {}));
    inp.value = value || '';
    return autosave(inp, onInput);
  };
  UI.disc = function (summary, body, opts) {
    opts = opts || {};
    const d = h('details', { class: 'disc' + (opts.cls ? ' ' + opts.cls : ''), open: !!opts.open }, h('summary', null, opts.icon ? UI.icon(opts.icon) : null, summary), h('div', { class: 'disc-body' }, body));
    if (opts.id) { d.id = opts.id; if (UI.openSet.has(opts.id)) d.open = true; d.addEventListener('toggle', () => { if (d.open) UI.openSet.add(opts.id); else UI.openSet.delete(opts.id); }); }
    return d;
  };
  UI.openSet = new Set();
  UI.pill = (text, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : '') }, text);
  UI.empty = (text) => h('div', { class: 'chart-empty' }, text);
  UI.pageHead = (title, sub, extra) => h('header', { class: 'page-head' }, h('h1', null, title), sub ? h('p', null, sub) : null, extra || null);
  UI.btn = (label, onClick, cls, icon, attrs) => h('button', Object.assign({ type: 'button', class: 'btn ' + (cls || ''), onclick: onClick }, attrs || {}), icon ? UI.icon(icon) : null, label);
  UI.linkBtn = (label, href, cls, icon) => h('a', { class: 'btn ' + (cls || ''), href }, icon ? UI.icon(icon) : null, label);

  /* Instructions block: what / why / how / duration / example / struggle (+ mini). */
  UI.instructions = function (o, t) {
    t = t || AOB.prog.t;
    if (!o) return null;
    const blk = (title, content, cls) => content ? h('div', { class: 'blk' + (cls ? ' ' + cls : '') }, h('h5', null, title), content) : null;
    const how = Array.isArray(o.how) ? h('ol', null, o.how.map((s) => h('li', null, t(s)))) : (o.how ? h('p', null, t(o.how)) : null);
    return h('div', { class: 'instr' },
      blk('What to do', o.what ? h('p', null, t(o.what)) : null),
      blk('Why', o.why ? h('p', null, t(o.why)) : null),
      blk('How', how),
      blk('How long', o.duration ? h('p', null, t(o.duration)) : null),
      blk('Worked example', o.example ? h('p', null, t(o.example)) : null, 'example'),
      blk('If you struggle', o.struggle ? h('p', null, t(o.struggle)) : null, 'struggle'),
      blk('Minimum version', o.mini ? h('p', null, t(o.mini)) : null, 'mini')
    );
  };

  /* Progress ring */
  UI.ring = function (pct, label) {
    const r = 34, c = 2 * Math.PI * r, off = c * (1 - U.clamp(pct, 0, 1));
    const wrap = h('div', { class: 'ring', role: 'img', 'aria-label': label + ': ' + Math.round(pct * 100) + '%' });
    wrap.innerHTML = '<svg viewBox="0 0 84 84" width="84" height="84"><circle class="track" cx="42" cy="42" r="' + r + '" fill="none" stroke-width="8"/><circle class="bar" cx="42" cy="42" r="' + r + '" fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 42 42)"/><text x="42" y="47" text-anchor="middle" font-size="17">' + Math.round(pct * 100) + '%</text></svg>';
    return wrap;
  };

  /* ----- Charts (inline SVG, built from saved data only) ----- */
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };
  UI.lineChart = function (series, opts) {
    opts = opts || {};
    const W = 640, H = 220, L = 30, R = 10, T = 12, B = 26;
    const xMax = opts.xMax || 60, yMin = opts.yMin || 0, yMax = opts.yMax || 10;
    const has = series.some((se) => se.points.length);
    if (!has) return UI.empty(opts.empty || 'No data yet. Your check-ins will appear here.');
    const X = (x) => L + ((x - 1) / Math.max(1, xMax - 1)) * (W - L - R), Y = (y) => T + (1 - (y - yMin) / (yMax - yMin)) * (H - T - B);
    const svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': opts.label || 'Chart' });
    for (let y = yMin; y <= yMax; y += (opts.yStep || 2)) { svg.append(s('line', { x1: L, x2: W - R, y1: Y(y), y2: Y(y), class: 'grid-line' })); svg.append(s('text', { x: 4, y: Y(y) + 4 }, String(y))); }
    const ticks = opts.xTicks || [1, 7, 14, 21, 30, 40, 50, 60];
    for (const x of ticks) if (x <= xMax) svg.append(s('text', { x: X(x) - 6, y: H - 6 }, String(x)));
    series.forEach((se, i) => {
      const pts = se.points.slice().sort((a, b) => a.x - b.x);
      if (!pts.length) return;
      if (pts.length > 1) svg.append(s('path', { d: pts.map((p, j) => (j ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' '), class: 'l' + (i + 1) }));
      for (const p of pts) svg.append(s('circle', { cx: X(p.x), cy: Y(p.y), r: 3.5, class: 'd' + (i + 1) }));
    });
    const legend = h('div', { class: 'legend', style: { marginTop: '6px' } }, series.map((se, i) => h('span', null, h('span', { class: 'status-dot', style: { background: ['var(--accent)', 'var(--sage-mid)', 'var(--gold-mid)'][i] } }), se.name)));
    return h('div', null, svg, legend);
  };
  UI.barChart = function (bars, opts) {
    opts = opts || {};
    if (!bars.length || bars.every((b) => !b.v)) return UI.empty(opts.empty || 'No data yet.');
    const W = 640, H = 200, L = 34, R = 8, T = 12, B = 30;
    const max = opts.max || Math.max(1, ...bars.map((b) => b.v));
    const bw = (W - L - R) / bars.length;
    const svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': opts.label || 'Bar chart' });
    for (let i = 0; i <= 4; i++) { const y = T + (i / 4) * (H - T - B); svg.append(s('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid-line' })); svg.append(s('text', { x: 2, y: y + 4 }, opts.fmt ? opts.fmt(max * (1 - i / 4)) : String(Math.round(max * (1 - i / 4))))); }
    bars.forEach((b, i) => {
      const bh = (b.v / max) * (H - T - B);
      const x = L + i * bw + bw * 0.18;
      const rect = s('rect', { x: x.toFixed(1), y: (H - B - bh).toFixed(1), width: (bw * 0.64).toFixed(1), height: Math.max(0, bh).toFixed(1), rx: 4, class: 'bar' + (b.alt ? ' alt' : '') });
      rect.append(s('title', {}, b.label + ': ' + (opts.fmt ? opts.fmt(b.v) : b.v)));
      svg.append(rect);
      svg.append(s('text', { x: (L + i * bw + bw / 2 - 10).toFixed(1), y: H - 10 }, b.label));
    });
    return svg;
  };
})();
