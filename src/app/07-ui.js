// UI components, icons, dialogs, toasts, the focus timer, and the simulator host.

const UI = (() => {
  const P = {
    today: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    learn: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8 7h8M8 11h6',
    practice: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
    progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    plan: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 12h3M8 16h3M14 12h2',
    projects: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    interview: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3M9 21h6',
    reference: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z',
    notes: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
    menu: 'M4 6h16M4 12h16M4 18h16',
    close: 'M6 6l12 12M18 6L6 18',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
    sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
    bolt: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
    check: 'M20 6L9 17l-5-5',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
    play: 'M7 4v16l13-8z',
    pause: 'M7 4h4v16H7zM14 4h4v16h-4z',
    step: 'M5 4l10 8-10 8zM19 5v14',
    reset: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
    upload: 'M12 21V9M7 14l5-5 5 5M5 3h14',
    flame: 'M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-3 3 0-3-1-6-4-8 0 3-1 5-3 7s-1 4-1 5c0 4 3 7 7 7z',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    back: 'M19 12H5M11 18l-6-6 6-6',
    external: 'M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',
    flask: 'M9 3h6M10 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4A1.5 1.5 0 0 0 20 19L14 9V3M7 15h10',
    cards: 'M4 7h12a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM7 4h13a1 1 0 0 1 1 1v12',
    sim: 'M3 12h4l3-8 4 16 3-8h4',
    printer: 'M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2M6 14h12v7H6z',
    leaf: 'M12 21v-9M12 13c-4 0-7-3-7-7 4 0 7 3 7 7zM12 12c0-5 3.5-8.5 8.5-8.5 0 5-3.5 8.5-8.5 8.5z',
  };
  function icon(name, cls = '') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (cls) svg.setAttribute('class', cls);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', P[name] || P.leaf);
    svg.append(p);
    return svg;
  }
  // The brand mark: a sprouting leaf in a rounded square.
  function brandMark() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 64 64');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<rect width="64" height="64" rx="15" fill="var(--accent)"/><path d="M32 50V30" stroke="var(--on-accent)" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M32 34c-9 0-15-6-15-15 9 0 15 6 15 15z" fill="var(--on-accent)" opacity=".55"/><path d="M32 30c0-10 7-17 17-17 0 10-7 17-17 17z" fill="var(--on-accent)"/>';
    return s;
  }

  // ---- live announcements for screen readers
  let live;
  function announce(text) {
    if (!live) {
      live = h('div', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
      document.body.append(live);
    }
    live.textContent = '';
    setTimeout(() => (live.textContent = text), 30);
  }

  // ---- toasts
  let toasts;
  function toast(msg, { action, onAction, ms = 4200 } = {}) {
    if (!toasts) {
      toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
      document.body.append(toasts);
    }
    const t = h('div', { class: 'toast' }, h('span', { style: 'flex:1', text: msg }), action ? h('button', { type: 'button', class: 'btn', text: action, on: { click: () => { onAction && onAction(); t.remove(); } } }) : null);
    toasts.append(t);
    setTimeout(() => t.remove(), ms);
  }

  // ---- dialogs (native <dialog>: focus trap and Escape for free)
  function dialog({ title, body, actions = [{ label: 'Close', value: null }], wide = false, onOpen }) {
    return new Promise((resolve) => {
      const id = U.uid('dlg');
      const dlg = h('dialog', { 'aria-labelledby': id, class: wide ? 'wide' : '' });
      const close = (v) => {
        dlg.close();
        dlg.remove();
        resolve(v);
      };
      dlg.append(
        h('div', { class: 'dlg-head' }, h('h2', { id, text: title }), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close dialog', on: { click: () => close(null) } }, icon('close'))),
        h('div', { class: 'dlg-body' }, body),
        h('div', { class: 'dlg-foot' }, actions.map((a) => h('button', { type: 'button', class: `btn ${a.primary ? 'btn-primary' : ''} ${a.danger ? 'btn-danger' : ''}`, text: a.label, disabled: a.disabled, 'data-v': a.id || '', on: { click: () => (a.validate && !a.validate() ? null : close(typeof a.value === 'function' ? a.value() : a.value)) } }))),
      );
      dlg.addEventListener('cancel', (e) => {
        e.preventDefault();
        close(null);
      });
      document.body.append(dlg);
      dlg.showModal();
      onOpen && onOpen(dlg);
    });
  }
  const confirm = (title, message, { ok = 'OK', danger = false } = {}) =>
    dialog({ title, body: typeof message === 'string' ? h('p', { text: message }) : message, actions: [{ label: 'Cancel', value: false }, { label: ok, value: true, primary: !danger, danger }] });
  function confirmTyped(title, message, word) {
    const id = U.uid('typed');
    const input = h('input', { type: 'text', id, autocomplete: 'off', spellcheck: 'false' });
    const body = h('div', null, typeof message === 'string' ? h('p', { text: message }) : message, h('div', { class: 'field' }, h('label', { for: id, text: `Type ${word} to confirm` }), input));
    return dialog({
      title,
      body,
      actions: [{ label: 'Cancel', value: false }, { label: 'Confirm', danger: true, value: () => input.value.trim() === word, validate: () => input.value.trim() === word || (input.focus(), toast(`Type ${word} exactly to confirm.`), false) }],
      onOpen: () => input.focus(),
    });
  }

  // ---- tabs with ARIA and arrow keys. items: [{ label, panel: Node|fn }]
  function tabs(items, { cls = '', label = 'Tabs', onChange } = {}) {
    const base = U.uid('tab');
    const list = h('div', { class: 'tablist', role: 'tablist', 'aria-label': label });
    const wrap = h('div', { class: `tabs ${cls}` }, list);
    const panels = [];
    const btns = items.map((it, i) => {
      const b = h('button', { type: 'button', role: 'tab', id: `${base}-t${i}`, 'aria-controls': `${base}-p${i}`, 'aria-selected': i === 0 ? 'true' : 'false', tabindex: i === 0 ? '0' : '-1', html: U.inline(it.label) });
      b.addEventListener('click', () => select(i, true));
      b.addEventListener('keydown', (e) => {
        const n = items.length;
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % n;
        if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = n - 1;
        if (j != null) {
          e.preventDefault();
          select(j, true);
          btns[j].focus();
        }
      });
      list.append(b);
      const p = h('div', { class: 'tabpanel', role: 'tabpanel', id: `${base}-p${i}`, 'aria-labelledby': `${base}-t${i}`, tabindex: '0', hidden: i !== 0 });
      panels.push(p);
      wrap.append(p);
      return b;
    });
    const filled = new Set();
    function fill(i) {
      if (filled.has(i)) return;
      filled.add(i);
      const c = typeof items[i].panel === 'function' ? items[i].panel() : items[i].panel;
      panels[i].append(c);
      enhance(panels[i]);
    }
    function select(i) {
      btns.forEach((b, k) => {
        b.setAttribute('aria-selected', k === i ? 'true' : 'false');
        b.tabIndex = k === i ? 0 : -1;
        panels[k].hidden = k !== i;
      });
      fill(i);
      onChange && onChange(i);
    }
    if (items.length) fill(0);
    wrap.select = select;
    return wrap;
  }
  // The summary text sits in one span, so inline code inside it wraps as text
  // instead of each fragment becoming its own flex column on a phone.
  const acc = (summary, body, { open = false, cls = '' } = {}) => h('details', { class: `acc ${cls}`, open }, h('summary', null, typeof summary === 'string' ? h('span', { class: 'acc-title', html: U.inline(summary) }) : summary), h('div', { class: 'acc-body' }, body));

  function progress(pct, label) {
    return h('div', null, label ? h('div', { class: 'progress-label' }, h('span', { text: label }), h('span', { class: 'num', text: `${pct}%` })) : null, h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': label || 'Progress' }, h('span', { style: `width:${pct}%` })));
  }
  function ring(pct, { size = 64, stroke = 7, label = '', text } = {}) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/><circle class="ring-value" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(100, pct) / 100)}"/>`;
    return h('span', { class: 'ring', role: 'img', 'aria-label': `${label ? label + ': ' : ''}${pct}%`, style: `width:${size}px;height:${size}px` }, svg, h('span', { class: 'ring-text', style: size < 40 ? 'font-size:.6rem' : '', text: text ?? `${pct}%` }));
  }
  const badge = (text, kind = 'muted', attrs = {}) => h('span', { class: `badge badge-${kind}`, ...attrs, html: U.inline(text) });
  const callout = (kind, html, title) => h('aside', { class: `callout callout-${kind}`, role: 'note' }, h('p', { class: 'callout-title', text: title || { tip: 'Tip', warn: 'Watch out', interview: 'Interview', prod: 'In production', note: 'Note', legacy: 'Legacy, for migration' }[kind] }), h('div', { html }));
  const empty = (text, action) => h('div', { class: 'empty' }, icon('leaf'), h('p', { text }), action || null);
  const pageHead = (eyebrow, title, lead, extra) => h('header', { class: 'page-head' }, eyebrow ? h('p', { class: 'eyebrow', html: U.inline(eyebrow) }) : null, h('h1', { html: U.inline(title) }), lead ? h('p', { class: 'lead', html: lead }) : null, extra || null);
  function kpi(value, label, sub) {
    return h('div', { class: 'kpi' }, h('div', { class: 'stat' }, h('span', { class: 'stat-value num', text: value }), h('span', { class: 'stat-label', text: label }), sub ? h('span', { class: 'small muted', text: sub }) : null));
  }
  function seg(options, value, onChange, label) {
    const g = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    for (const o of options) g.append(h('button', { type: 'button', 'aria-pressed': o.value === value ? 'true' : 'false', text: o.label, on: { click: () => { U.$$('button', g).forEach((b) => b.setAttribute('aria-pressed', 'false')); g.querySelector(`[data-v="${o.value}"]`)?.setAttribute('aria-pressed', 'true'); onChange(o.value); } }, 'data-v': o.value }));
    return g;
  }

  // ---- focus timer: 25 or 50 minutes plus a 5-minute break; logs minutes.
  function timer({ minutes = 25, onLog }) {
    let mode = 'focus';
    let total = minutes * 60;
    let left = total;
    let t = null;
    let lastTick = 0;
    let unlogged = 0;
    const face = h('span', { class: 'timer-face', role: 'timer', 'aria-live': 'off' });
    const status = h('span', { class: 'small muted' });
    const startBtn = h('button', { type: 'button', class: 'btn btn-primary' });
    const draw = () => {
      face.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
      face.classList.toggle('break', mode === 'break');
      status.textContent = mode === 'break' ? 'Break: stand up, look away from the screen.' : t ? 'Focus. Minutes are logged to this session.' : 'Ready.';
      startBtn.replaceChildren(icon(t ? 'pause' : 'play'), document.createTextNode(t ? 'Pause' : left < total ? 'Resume' : mode === 'break' ? 'Start break' : 'Start focus'));
    };
    const flush = () => {
      const m = Math.floor(unlogged / 60);
      if (m > 0 && mode === 'focus') {
        onLog && onLog(m);
        unlogged -= m * 60;
      }
    };
    const tick = () => {
      const now = Date.now();
      const dt = Math.round((now - lastTick) / 1000);
      lastTick = now;
      if (dt <= 0) return;
      left = Math.max(0, left - dt);
      if (mode === 'focus') unlogged += dt;
      if (left === 0) {
        stop();
        flush();
        if (mode === 'focus') {
          mode = 'break';
          total = left = 5 * 60;
          announce('Focus block finished. Take a 5-minute break.');
          toast('Focus block finished. Take a 5-minute break.');
        } else {
          mode = 'focus';
          total = left = minutes * 60;
          announce('Break over.');
        }
      }
      draw();
    };
    function start() {
      lastTick = Date.now();
      t = setInterval(tick, 1000);
      draw();
    }
    function stop() {
      clearInterval(t);
      t = null;
      flush();
      draw();
    }
    startBtn.addEventListener('click', () => (t ? stop() : start()));
    const lenSel = seg([{ value: 25, label: '25 min' }, { value: 50, label: '50 min' }], minutes, (v) => {
      minutes = v;
      if (!t && mode === 'focus') {
        total = left = v * 60;
        draw();
      }
      Store.set('settings.timer', v);
    }, 'Focus length');
    const resetBtn = h('button', { type: 'button', class: 'btn btn-ghost', on: { click: () => { stop(); mode = 'focus'; total = left = minutes * 60; draw(); } } }, icon('reset'), 'Reset');
    draw();
    const el = h('div', { class: 'timer' }, face, h('div', { class: 'btn-row' }, startBtn, resetBtn, lenSel), status);
    el.destroy = () => stop();
    return el;
  }

  function celebrate(text) {
    announce(text || 'Well done.');
    if (U.reducedMotion()) {
      toast(text || 'Well done.');
      return;
    }
    const layer = h('div', { class: 'celebrate', 'aria-hidden': 'true' });
    for (let i = 0; i < 28; i++) {
      const leaf = h('i');
      leaf.style.left = `${Math.random() * 100}%`;
      leaf.style.animationDelay = `${Math.random() * 400}ms`;
      leaf.style.opacity = String(0.5 + Math.random() * 0.5);
      leaf.style.transform = `scale(${0.6 + Math.random()})`;
      layer.append(leaf);
    }
    document.body.append(layer);
    setTimeout(() => layer.remove(), 2200);
    toast(text || 'Well done.');
  }

  // ---- enhance a freshly rendered subtree: highlighting, glossary titles, external links
  function enhance(root) {
    Highlight.apply(root);
    for (const t of root.querySelectorAll('.table-wrap:not([tabindex])')) {
      t.tabIndex = 0;
      t.setAttribute('role', 'region');
      if (!t.hasAttribute('aria-label')) t.setAttribute('aria-label', 'Table (scrolls sideways on narrow screens)');
    }
    for (const a of root.querySelectorAll('a.gloss[data-term]')) {
      if (a.title) continue;
      const g = Data.term(a.dataset.term);
      if (g) a.title = U.plain(g.def).slice(0, 220);
    }
    for (const a of root.querySelectorAll('a[href^="https://"]')) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
  }

  return { icon, brandMark, announce, toast, dialog, confirm, confirmTyped, tabs, acc, progress, ring, badge, callout, empty, pageHead, kpi, seg, timer, celebrate, enhance, P };
})();

// ---------------- simulator host ----------------
const Widgets = (() => {
  const reg = new Map();
  function register(id, def) {
    reg.set(id, def);
  }
  // stepper({ steps:[{title, explain, run()}], onReset(), intervalMs }) -> element with controls
  function stepper({ steps, onReset, intervalMs = 1400, label = 'Simulation' }) {
    let i = -1;
    let timer = null;
    let speed = 1;
    const explain = h('div', { class: 'stepper-explain', 'aria-live': 'polite' }, h('span', { class: 'muted', text: 'Press Play or Step to begin.' }));
    const count = h('span', { class: 'stepper-count' });
    const playBtn = h('button', { type: 'button', class: 'btn btn-sm btn-primary' });
    const stepBtn = h('button', { type: 'button', class: 'btn btn-sm' }, UI.icon('step'), 'Step');
    const resetBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost' }, UI.icon('reset'), 'Reset');
    const speedSel = h('select', { 'aria-label': 'Speed' }, [0.5, 1, 2].map((v) => h('option', { value: String(v), selected: v === 1, text: `${v}×` })));
    const drawCount = () => {
      count.textContent = `Step ${Math.max(0, i + 1)} of ${steps.length}`;
      playBtn.replaceChildren(UI.icon(timer ? 'pause' : 'play'), document.createTextNode(timer ? 'Pause' : 'Play'));
      stepBtn.disabled = i >= steps.length - 1;
    };
    function go(k) {
      if (k >= steps.length) return pause();
      i = k;
      const s = steps[i];
      try {
        s.run && s.run(i);
      } catch (e) {
        console.error(e);
      }
      explain.replaceChildren(h('strong', { html: U.inline(s.title || `Step ${i + 1}`) }), h('span', { html: s.explainHtml || U.inline(s.explain || '') }));
      drawCount();
      if (i >= steps.length - 1) pause();
    }
    function play() {
      if (i >= steps.length - 1) reset();
      timer = setInterval(() => go(i + 1), Math.max(250, intervalMs / speed));
      go(i + 1);
      drawCount();
    }
    function pause() {
      clearInterval(timer);
      timer = null;
      drawCount();
    }
    function reset() {
      pause();
      i = -1;
      onReset && onReset();
      explain.replaceChildren(h('span', { class: 'muted', text: 'Press Play or Step to begin.' }));
      drawCount();
    }
    playBtn.addEventListener('click', () => (timer ? pause() : play()));
    stepBtn.addEventListener('click', () => {
      pause();
      go(i + 1);
    });
    resetBtn.addEventListener('click', reset);
    speedSel.addEventListener('change', () => {
      speed = +speedSel.value;
      if (timer) {
        pause();
        play();
      }
    });
    const el = h('div', { class: 'stepper', role: 'group', 'aria-label': label, tabindex: '-1' }, h('div', { class: 'stepper-controls' }, playBtn, stepBtn, resetBtn, h('label', { class: 'small muted' }, 'Speed ', speedSel), count), explain);
    el.addEventListener('keydown', (e) => {
      if (e.target.closest('select, input, textarea')) return;
      if (e.key === ' ') {
        e.preventDefault();
        timer ? pause() : play();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        pause();
        go(i + 1);
      } else if (e.key === 'r' || e.key === 'R') reset();
    });
    drawCount();
    el.destroy = pause;
    el.reset = reset;
    el.goTo = go;
    el.index = () => i;
    return el;
  }
  function mount(id, el) {
    const def = reg.get(id);
    if (!def) {
      el.append(h('p', { class: 'muted', text: 'This simulator is not available in this build.' }));
      return { destroy() {} };
    }
    const stage = h('div', { class: 'sim-body' });
    el.append(h('section', { class: 'sim', 'aria-labelledby': `sim-${id}-t` }, h('div', { class: 'sim-head' }, h('h3', { id: `sim-${id}-t`, text: def.title }), h('div', { class: 'sim-source', text: def.source || '' })), stage));
    const ctx = {
      data: Data.get().recordings?.[id] || null,
      h,
      inline: U.inline,
      reducedMotion: U.reducedMotion(),
      announce: UI.announce,
      stepper,
      icon: UI.icon,
      load: () => Store.state.widgets[id] || null,
      save: (v) => Store.set(`widgets.${id}`, v),
      go: (r) => Router.go(r),
    };
    try {
      const inst = def.mount(stage, ctx) || {};
      UI.enhance(stage);
      return { destroy: () => inst.destroy && inst.destroy() };
    } catch (e) {
      console.error(e);
      stage.replaceChildren(h('p', { class: 'muted', text: 'The simulator could not start.' }));
      return { destroy() {} };
    }
  }
  const list = () => [...reg.entries()].map(([id, d]) => ({ id, ...d }));
  const has = (id) => reg.has(id);
  return { register, mount, stepper, list, has };
})();
