/* Learn kit (shell-learn, files 30–39): helpers shared by the Learn, quiz, try-it, flashcard, review and
 * checkpoint screens; downloads and a store-only ZIP writer (App.download, App.zip); a countdown for
 * timed tasks; and small fallbacks for the shell-core UI kit (App.ui, App.code) that are used only while
 * those are missing. Course content (App.C) is trusted HTML built at build time. Learner text (notes,
 * answers, custom cards) is always set with textContent or input values, never as HTML. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const U = App.util;
  const L = (App.learn = App.learn || {});
  const C = () => App.C;
  const st = () => App.store.state;
  L.C = C;
  L.st = st;

  // ------------------------------------------------------------------ content lookups
  L.mod = (mid) => ((C() && C().modules) || []).find((m) => m.id === mid) || null;
  L.lesson = (id) => ((C() && C().lessons) || {})[id] || null;
  L.lab = (id) => ((C() && C().labs) || {})[id] || null;
  L.phase = (pid) => ((C() && C().phases) || []).find((p) => p.id === pid) || null;
  L.question = (id) => ((C() && C().questions) || {})[id] || null;
  L.kindOf = (id) => (/^l\d/.test(id) ? 'lesson' : /^lab/.test(id) ? 'lab' : /^rev/.test(id) ? 'review' : /^cp/.test(id) ? 'checkpoint' : 'other');
  /** Module that lists a plan item (lesson, lab, review or checkpoint id). */
  L.moduleOf = (id) => {
    const x = L.lesson(id) || L.lab(id);
    if (x) return x.module;
    for (const m of C().modules) if ((m.plan || []).flat().includes(id)) return m.id;
    return null;
  };
  L.sessionFor = (id) => (C().sessions || []).find((s) => (s.refs || []).includes(id)) || null;
  L.itemRoute = (id, mid) => {
    const k = L.kindOf(id);
    mid = mid || L.moduleOf(id);
    if (k === 'review') return `#/review/${id}`;
    if (k === 'checkpoint') return `#/checkpoint/${id}`;
    return `#/learn/${mid}/${id}`;
  };
  L.itemTitle = (id) => {
    const k = L.kindOf(id);
    if (k === 'lesson') { const l = L.lesson(id); return l ? `${l.n} ${l.title}` : `Lesson ${id.slice(1)}`; }
    if (k === 'lab') { const b = L.lab(id); return b ? `Lab: ${b.title}` : `Lab ${id.slice(3)}`; }
    if (k === 'review') return (C().reviews[id] || {}).title || id;
    if (k === 'checkpoint') return (C().checkpoints[id] || {}).title || id;
    return id;
  };
  L.itemAvailable = (id) => { const k = L.kindOf(id); return k === 'lesson' ? !!L.lesson(id) : k === 'lab' ? !!L.lab(id) : k === 'review' ? !!C().reviews[id] : k === 'checkpoint' ? !!C().checkpoints[id] : false; };
  /** Every plan item in course order: [{id, kind, module, route, title, available}] */
  let itemsCache = null;
  L.courseItems = () => {
    if (itemsCache && itemsCache.c === C()) return itemsCache.items;
    const items = [];
    for (const m of C().modules) for (const id of (m.plan || []).flat()) items.push({ id, kind: L.kindOf(id), module: m.id, route: L.itemRoute(id, m.id), title: L.itemTitle(id), available: L.itemAvailable(id) });
    itemsCache = { c: C(), items };
    return items;
  };

  // ------------------------------------------------------------------ learner state lookups
  L.lessonState = (lid) => { const x = st().lessons[lid]; return x && x.done ? 'done' : x && x.visitedAt ? 'started' : 'new'; };
  L.labInfo = (id) => {
    const lab = L.lab(id);
    const x = st().labs[id] || {};
    const total = lab ? lab.steps.length : 0;
    const done = Object.keys(x.steps || {}).filter((k) => x.steps[k] && Number(k) < total).length;
    return { verified: !!x.verified, done, total, state: x.verified ? 'done' : done ? 'started' : 'new' };
  };
  L.attemptsFor = (kind, ref) => (st().attempts || []).filter((a) => a && a.kind === kind && (ref == null || a.ref === ref));
  L.STATUS = { done: ['Done', 'ok', 'check'], started: ['In progress', 'info', 'dot'], new: ['Not started', 'neutral', 'circle'] };
  /** Status as a badge with an icon and words (never colour alone). */
  L.statusBadge = (state, words) => {
    const [label, kind, ic] = L.STATUS[state] || L.STATUS.new;
    const b = L.ui.badge(words || label, kind);
    const i = L.icon(ic, 14);
    if (i) b.prepend(i);
    return b;
  };

  // ------------------------------------------------------------------ formatting
  L.fmtDuration = (ms) => { const s = Math.max(0, Math.round((ms || 0) / 1000)); const m = Math.floor(s / 60); return m ? `${m} min ${s % 60} s` : `${s} s`; };
  L.fmtDay = (iso) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
  L.fmtWhen = (iso) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  L.plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  L.pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  /** A stable seed for App.util.shuffle from any string (its generator works modulo 233280). */
  L.hashSeed = (s) => { let x = 7; for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) % 233280; return x; };
  /** Course strings that the build did not render (check-list items, rubric levels): escape, then `code` and **bold**. */
  L.inline = (s) => App.esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  L.LABEL_KIND = { Core: 'accent', 'High priority': 'warn', 'Good to know': 'info' };

  // ------------------------------------------------------------------ trusted course HTML
  /** Content headings start at h5 for "###"; inside a part (h2) they become h3, h4 … so levels never skip. */
  function normaliseHeadings(root, top) {
    const hs = root.querySelectorAll('h1, h2, h3, h4, h5, h6');
    if (!hs.length) return;
    const min = Math.min(...Array.from(hs, (x) => Number(x.tagName[1])));
    const shift = min - top;
    if (!shift) return;
    hs.forEach((x) => {
      const y = document.createElement('h' + U.clamp(Number(x.tagName[1]) - shift, 2, 6));
      for (const a of Array.from(x.attributes)) y.setAttribute(a.name, a.value);
      while (x.firstChild) y.appendChild(x.firstChild);
      x.replaceWith(y);
    });
  }
  /** Course HTML (from App.C) in a div.prose; headings are renumbered to start at opts.top (3). */
  L.prose = (html, cls, opts = {}) => {
    const el = h('div.prose', { class: cls || null });
    el.innerHTML = html || '';
    if (opts.top !== false) normaliseHeadings(el, opts.top || 3);
    return el;
  };
  L.inlineHtml = (html, tag = 'span', cls) => { const el = h(tag, { class: cls || null }); el.innerHTML = html || ''; return el; };

  // ------------------------------------------------------------------ shell-core kit, with small fallbacks
  const has = (ns, fn) => !!(App[ns] && typeof App[ns][fn] === 'function');
  const fb = {};
  L.icon = (name, size) => (has('ui', 'icon') ? App.ui.icon(name, size) : null);
  L.focus = (el) => {
    if (!el) return;
    if (has('ui', 'focus')) return App.ui.focus(el);
    if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
    try { el.focus({ preventScroll: false }); } catch (e) { el.focus(); }
  };
  L.ui = {
    toast: (msg, o) => (has('ui', 'toast') ? App.ui.toast(msg, o) : fb.toast(msg, o)),
    dialog: (o) => (has('ui', 'dialog') ? App.ui.dialog(o) : fb.dialog(o)),
    confirm: (t, o) => (has('ui', 'confirm') ? App.ui.confirm(t, o) : fb.dialog({ title: (o && o.title) || 'Are you sure?', body: h('p', String(t)), actions: [{ label: (o && o.cancel) || 'Cancel', value: false }, { label: (o && o.ok) || 'Continue', value: true, primary: true }] }).then((v) => v === true)),
    tabs: (list, o) => (has('ui', 'tabs') ? App.ui.tabs(list, o) : fb.tabs(list, o)),
    badge: (text, kind) => (has('ui', 'badge') ? App.ui.badge(text, kind) : h('span.badge', { class: kind ? 'badge-' + kind : null }, text)),
    bar: (pct, label, o) => (has('ui', 'bar') ? App.ui.bar(pct, label, o) : fb.bar(pct, label)),
    ring: (pct, label, o) => (has('ui', 'ring') ? App.ui.ring(pct, label, o) : fb.ring(pct, label)),
    pageHeader: (o) => (has('ui', 'pageHeader') ? App.ui.pageHeader(o) : fb.pageHeader(o)),
    empty: (text, o) => (has('ui', 'empty') ? App.ui.empty(text, o) : h('div.empty', h('p.empty-text', text))),
    setToc: (list) => (has('ui', 'setToc') ? App.ui.setToc(list) : null),
    celebrate: (text) => (has('ui', 'celebrate') ? App.ui.celebrate(text) : fb.toast(text, { kind: 'ok' })),
  };

  let toastHost = null;
  fb.toast = (msg, o = {}) => {
    if (!toastHost) { toastHost = h('div.toasts', { role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastHost); }
    const el = h('div.toast', { class: 'toast-' + (o.kind || 'info') }, h('span.toast-msg', String(msg)));
    const close = () => el.remove();
    if (o.action) el.appendChild(h('button.toast-action', { type: 'button', onclick: () => { close(); o.action.fn && o.action.fn(); } }, o.action.label));
    el.appendChild(h('button.toast-close', { type: 'button', 'aria-label': 'Dismiss notification', onclick: close }, '×'));
    toastHost.appendChild(el);
    setTimeout(close, o.action ? 9000 : 5000);
    return { close, el };
  };
  fb.dialog = (o = {}) => new Promise((resolve) => {
    const id = U.uid('dlg');
    const acts = o.actions || [{ label: 'Close', primary: true }];
    const d = h('dialog.dialog', { 'aria-labelledby': id }, h('div.dialog-box', h('h2.dialog-title', { id }, o.title || ''), o.body instanceof Node ? o.body : h('p', String(o.body || '')),
      h('div.dialog-actions', acts.map((a) => h('button.btn', { type: 'button', class: a.primary ? 'btn-primary' : null, onclick: () => { if (a.fn) a.fn(); close('value' in a ? a.value : a.label); } }, a.label)))));
    let done = false;
    const opener = document.activeElement;
    const close = (v) => { if (done) return; done = true; try { d.close(); } catch (e) { /* closed */ } d.remove(); if (opener && opener.focus) opener.focus(); resolve(v); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
    document.body.appendChild(d);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  });
  fb.tabs = (list, o = {}) => {
    const id = U.uid('tabs');
    const bar = h('div.tablist', { role: 'tablist', 'aria-label': o.label || 'Tabs' });
    const wrap = h('div.tabs', bar);
    const btns = [];
    const pans = [];
    list.forEach((t, i) => {
      const b = h('button.tab', { type: 'button', role: 'tab', id: `${id}-t${i}`, 'aria-controls': `${id}-p${i}`, 'aria-selected': String(i === 0), tabindex: i === 0 ? '0' : '-1', onclick: () => select(i) }, t.label);
      const p = h('div.tabpanel', { role: 'tabpanel', id: `${id}-p${i}`, 'aria-labelledby': b.id, tabindex: '0', hidden: i !== 0 });
      const out = t.render ? t.render(p) : null;
      if (out instanceof Node) p.appendChild(out);
      btns.push(b); pans.push(p); bar.appendChild(b); wrap.appendChild(p);
    });
    function select(i, focus) { btns.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; pans[j].hidden = i !== j; }); if (focus) btns[i].focus(); }
    bar.addEventListener('keydown', (e) => {
      const i = btns.indexOf(document.activeElement);
      if (i < 0) return;
      const n = { ArrowRight: (i + 1) % btns.length, ArrowLeft: (i - 1 + btns.length) % btns.length, Home: 0, End: btns.length - 1 }[e.key];
      if (n == null) return;
      e.preventDefault();
      select(n, true);
    });
    return wrap;
  };
  fb.bar = (pct, label) => { const v = U.clamp(Math.round(pct || 0), 0, 100); return h('div.progress-bar', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(v), 'aria-label': label || 'Progress' }, h('span.progress-fill', { style: { width: v + '%' } })); };
  fb.ring = (pct, label) => {
    const v = U.clamp(Math.round(pct || 0), 0, 100);
    const r = 26;
    const c = 2 * Math.PI * r;
    const el = h('div.ring', { role: 'img', 'aria-label': `${label || 'Progress'}: ${v}%` });
    el.innerHTML = `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" focusable="false"><circle class="ring-track" cx="32" cy="32" r="${r}" stroke-width="6" fill="none"/><circle class="ring-fill" cx="32" cy="32" r="${r}" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v / 100)).toFixed(2)}" transform="rotate(-90 32 32)"/></svg><span class="ring-value tnum" aria-hidden="true">${v}%</span>`;
    return el;
  };
  fb.pageHeader = (o = {}) => h('header.page-header', o.back ? h('a.back-link', { href: o.back.href }, '← ', o.back.label || 'Back') : null, o.kicker ? h('p.kicker', o.kicker) : null,
    h('div.page-title-row', h('h1', o.title || ''), o.actions ? h('div.page-actions', o.actions) : null),
    o.lead ? (o.lead instanceof Node ? h('div.lead', o.lead) : h('p.lead', o.lead)) : null, o.meta ? h('div.page-meta', o.meta) : null);

  /** Copy text to the clipboard (falls back to a hidden textarea where the Clipboard API is unavailable). */
  L.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = h('textarea', { 'aria-hidden': 'true', style: { position: 'fixed', top: '0', left: '-9999px' } });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
      return ok;
    }
  };
  function copyBtn(get, what) {
    const label = h('span', 'Copy');
    return h('button.btn.btn-sm.btn-ghost.copy-btn', { type: 'button', onclick: async () => { const ok = await L.copy(get()); label.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => { label.textContent = 'Copy'; }, 1600); } }, label, h('span.visually-hidden', ' ' + what));
  }
  fb.enhance = (root) => {
    const blocks = root.matches && root.matches('.code') ? [root] : App.$$('.code', root);
    for (const block of blocks) {
      if (block.dataset.enhanced) continue;
      block.dataset.enhanced = '1';
      const code = block.querySelector('code');
      if (!code) continue;
      block.insertBefore(h('div.code-bar', h('span.code-label', block.dataset.file || (block.dataset.lang || 'text').toUpperCase()), copyBtn(() => code.textContent, 'code')), block.firstChild);
    }
  };
  fb.terminal = ({ cmd, out, note, prompt, exit }) => {
    const el = h('div.terminal');
    el.appendChild(h('div.term-line', h('span.term-prompt', { 'aria-hidden': 'true' }, prompt || '$'), h('code.term-cmd', cmd), copyBtn(() => cmd, 'command')));
    if (out != null && out !== '') el.appendChild(h('pre.term-out', { tabindex: '0', 'aria-label': 'Output' }, h('code', out)));
    if (exit != null && Number(exit) !== 0) el.appendChild(h('p.term-exit', h('span.badge.badge-warn', `exit code ${exit}`)));
    if (note) el.appendChild(h('p.term-note', note));
    return el;
  };
  L.code = {
    terminal: (o) => (has('code', 'terminal') ? App.code.terminal(o) : fb.terminal(o)),
    enhance: (root) => { if (!root) return; if (has('code', 'enhance')) App.code.enhance(root); else fb.enhance(root); },
    /** A code block in the shared .code markup (text is set as text, never HTML). opts.file labels it with a path. */
    block: (text, lang, opts = {}) => h('div.code', { dataset: { lang: lang || 'text', ...(opts.file ? { file: opts.file } : {}) } }, h('pre', h('code', { class: 'lang-' + (lang || 'text') }, String(text == null ? '' : text)))),
  };
  /** Enhance code blocks once the node is in the page (copy buttons and highlighting by shell-core). */
  L.enhanceLater = (node) => L.afterAttach(node, () => L.code.enhance(node));

  /** Revision mode: App.isRevision() (settings.revision) or the html.revision class. The router renders the
   *  screen again when it changes ('revision' event), so screens read it once while rendering. */
  L.isRevision = () => document.documentElement.classList.contains('revision') || !!(typeof App.isRevision === 'function' && App.isRevision());

  // ------------------------------------------------------------------ page lifecycle
  /** Run fn once node is attached to the document (route handlers return nodes before the router inserts them). */
  L.afterAttach = (node, fn) => {
    let n = 0;
    const tick = () => {
      if (node.isConnected) { try { fn(); } catch (e) { console.error(e); } return; }
      if (++n > 40) return;
      if (n < 3) queueMicrotask(tick); else setTimeout(tick, 25);
    };
    queueMicrotask(tick);
  };
  const leavers = [];
  /** Run fn when the screen is left (observers, timers, key handlers). Uses the router's App.onLeave;
   *  without it, fn runs on the first route change after node has left the page. */
  L.onLeave = (node, fn) => {
    if (typeof App.onLeave === 'function') { App.onLeave(fn); return; }
    leavers.push({ node, fn });
  };
  App.on('route', () => setTimeout(() => {
    for (let i = leavers.length - 1; i >= 0; i--) {
      if (leavers[i].node.isConnected) continue;
      const x = leavers.splice(i, 1)[0];
      try { x.fn(); } catch (e) { console.error(e); }
    }
  }, 0));

  /** Feed the "On this page" list once the page is in the document (ids must exist). */
  L.toc = (node, list) => L.afterAttach(node, () => L.ui.setToc(list && list.length ? list : null));

  // ------------------------------------------------------------------ building blocks
  /** A numbered part of a page: <section id> with an h2 "n. Title". */
  L.section = ({ id, n, title, cls, level = 2, rev }, ...kids) => {
    const hid = id + '-h';
    return h('section.part', { id, class: [cls, rev].filter(Boolean).join(' ') || null, 'aria-labelledby': hid },
      h('h' + level, { id: hid, class: 'part-title' }, n != null ? h('span.part-n', `${n}.`) : null, n != null ? ' ' : null, title), ...kids);
  };
  /** Button that shows and hides a region (aria-expanded). el.setOpen(bool) for revision mode and print. */
  L.disclosure = ({ label, openLabel, content, cls, revOpen }) => {
    const id = U.uid('disc');
    const region = h('div.disclosure-body', { id, hidden: true }, content);
    const text = h('span', label);
    const btn = h('button.btn.btn-sm.disclosure-btn', { type: 'button', 'aria-expanded': 'false', 'aria-controls': id }, text);
    const wrap = h('div.disclosure', { class: cls || null, dataset: revOpen ? { revOpen: '1' } : undefined }, btn, region);
    const set = (open) => { btn.setAttribute('aria-expanded', String(open)); region.hidden = !open; text.textContent = open ? openLabel || 'Hide' : label; wrap.classList.toggle('is-open', open); };
    btn.addEventListener('click', () => { set(region.hidden); if (!region.hidden) L.code.enhance(region); });
    wrap.setOpen = set;
    return wrap;
  };
  /** Previous and next item in course order (lessons, labs, reviews and checkpoints in this build). */
  L.prevNext = (id) => {
    const items = L.courseItems().filter((x) => x.available);
    const i = items.findIndex((x) => x.id === id);
    const prev = i > 0 ? items[i - 1] : null;
    const next = i >= 0 && i < items.length - 1 ? items[i + 1] : null;
    const link = (x, dir) => h('a.pn-link', { href: x.route, rel: dir, class: 'pn-' + dir },
      h('span.pn-dir', dir === 'prev' ? [L.icon('chevronLeft', 16), 'Previous'] : ['Next', L.icon('chevron', 16)]), h('span.pn-title', x.title));
    return h('nav.prev-next', { 'aria-label': 'Previous and next in the course' }, prev ? link(prev, 'prev') : h('span.pn-empty'), next ? link(next, 'next') : h('span.pn-empty'));
  };
  L.extLink = (r) => h('a.ext', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.title, h('span.visually-hidden', ' (opens in a new tab)'));
  L.refList = (refs) => h('ul.refs', (refs || []).map((r) => {
    let host = '';
    try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
    return h('li', L.extLink(r), host ? h('span.ref-host', ' · ' + host) : null);
  }));
  L.notFound = (what, back) => h('div.page', L.ui.pageHeader({ kicker: 'Learn', title: what }), h('p', 'This part of the course is not in this build.'), h('p', h('a', { href: back || '#/learn' }, 'Go to all modules')));

  /** Countdown for timed tasks (a 10-minute walk-through, a 25-minute test). Separate from the focus timer. */
  L.countdown = ({ minutes, label, onDone }) => {
    const total = Math.max(1, Math.round(minutes || 10)) * 60;
    let left = total;
    let iv = null;
    const id = U.uid('cd');
    const time = h('span.cd-time.tnum', { id: id + '-t', role: 'timer', 'aria-labelledby': id + '-l ' + id + '-t' });
    const live = h('span.visually-hidden', { 'aria-live': 'polite' });
    const fill = h('span.progress-fill');
    const bar = h('div.progress-bar.cd-bar', { 'aria-hidden': 'true' }, fill);
    const startBtn = h('button.btn.btn-primary.btn-sm', { type: 'button' }, 'Start');
    const resetBtn = h('button.btn.btn-sm', { type: 'button' }, 'Reset');
    const el = h('div.countdown', h('span.cd-label', { id: id + '-l' }, label || 'Timer'), time, bar, h('div.row.cd-actions', startBtn, resetBtn), live);
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    const paint = () => { time.textContent = fmt(left); fill.style.width = ((1 - left / total) * 100).toFixed(1) + '%'; el.classList.toggle('is-over', left <= 0); };
    const stop = () => { clearInterval(iv); iv = null; startBtn.textContent = left > 0 ? (left < total ? 'Resume' : 'Start') : 'Start'; };
    const tick = () => {
      if (!el.isConnected) { stop(); return; }
      left -= 1;
      if (left === Math.floor(total / 2)) live.textContent = 'Half the time is gone.';
      if (left === 60) live.textContent = 'One minute left.';
      if (left <= 0) { left = 0; stop(); live.textContent = 'Time is up.'; if (onDone) { try { onDone(); } catch (e) { console.error(e); } } }
      paint();
    };
    startBtn.addEventListener('click', () => {
      if (iv) { stop(); live.textContent = 'Paused.'; return; }
      if (left <= 0) left = total;
      iv = setInterval(tick, 1000);
      startBtn.textContent = 'Pause';
      live.textContent = `${Math.ceil(left / 60)} minutes on the clock.`;
    });
    resetBtn.addEventListener('click', () => { stop(); left = total; paint(); live.textContent = 'Timer reset.'; });
    paint();
    el.stop = stop;
    return el;
  };

  // ------------------------------------------------------------------ downloads and ZIP
  /** Download text, bytes or a Blob as a file. Returns the file name. */
  App.download = function download(name, data, type) {
    const t = type || (/\.json$/i.test(name) ? 'application/json' : /\.zip$/i.test(name) ? 'application/zip' : 'text/plain;charset=utf-8');
    const blob = data instanceof Blob ? data : new Blob([data == null ? '' : data], { type: t });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name, rel: 'noopener', style: { display: 'none' } });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
    return name;
  };

  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  /** CRC-32 (IEEE 802.3, as ZIP uses) of a Uint8Array. */
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  App.crc32 = crc32;
  /** Store-only ZIP (no compression) of {path: text | Uint8Array} → Blob. UTF-8 names; shell scripts keep
   *  their execute bit (Unix mode in the external attributes), so ./verify.sh runs after unzip. */
  App.zip = function zip(files, opts = {}) {
    const enc = new TextEncoder();
    const d = opts.date || new Date();
    const time = ((d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2)) & 0xffff;
    const date = (((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
    const parts = [];
    const central = [];
    let offset = 0;
    const entries = Object.entries(files || {});
    if (entries.length > 0xffff) throw new Error('Too many files for a ZIP without ZIP64.');
    for (const [rawPath, content] of entries) {
      const path = String(rawPath).replace(/\\/g, '/').replace(/^\/+/, '');
      const name = enc.encode(path);
      const data = typeof content === 'string' ? enc.encode(content) : content instanceof Uint8Array ? content : new Uint8Array(content || []);
      const crc = crc32(data);
      const exec = /\.(sh|bash)$/i.test(path) || /(^|\/)(mvnw|gradlew)$/.test(path);
      const mode = exec ? 0o100755 : 0o100644;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);        // version needed: 2.0
      lh.setUint16(6, 0x0800, true);    // flags: names are UTF-8
      lh.setUint16(8, 0, true);         // method: stored
      lh.setUint16(10, time, true);
      lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true);
      lh.setUint16(28, 0, true);
      parts.push(lh, name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, (3 << 8) | 20, true); // made by: Unix, 2.0
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, time, true);
      ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true);
      ch.setUint16(30, 0, true);
      ch.setUint16(32, 0, true);
      ch.setUint16(34, 0, true);
      ch.setUint16(36, 0, true);
      ch.setUint32(38, (mode << 16) >>> 0, true);
      ch.setUint32(42, offset, true);
      central.push(ch, name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((a, x) => a + x.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(4, 0, true);
    end.setUint16(6, 0, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    end.setUint16(20, 0, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  };

  const LANG_BY_EXT = { yaml: 'yaml', yml: 'yaml', sh: 'bash', bash: 'bash', json: 'json', java: 'java', py: 'python', go: 'go', xml: 'xml', properties: 'properties', ps1: 'powershell', toml: 'toml', sql: 'sql', ini: 'ini', md: 'text', txt: 'text' };
  L.langOf = (path) => {
    const base = String(path).split('/').pop();
    if (/^Dockerfile/.test(base) || /\.dockerfile$/i.test(base)) return 'dockerfile';
    const m = /\.([a-z0-9]+)$/i.exec(base);
    return (m && LANG_BY_EXT[m[1].toLowerCase()]) || 'text';
  };
  const byteLen = (s) => new TextEncoder().encode(String(s || '')).length;
  const fmtBytes = (n) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
  /** Paths of the course files under a folder (App.C.files keys, for example labs/m01-…/verify.sh). */
  L.filesUnder = (folder) => {
    const pre = String(folder || '').replace(/\/+$/, '') + '/';
    return Object.keys(C().files || {}).filter((k) => k.startsWith(pre)).sort((a, b) => a.localeCompare(b, 'en'));
  };
  /** Every file of a folder, each downloadable on its own and all together as a .zip. */
  L.downloads = (folder) => {
    const pre = String(folder || '').replace(/\/+$/, '') + '/';
    const base = pre.split('/').filter(Boolean).pop() || 'files';
    const files = C().files || {};
    const paths = L.filesUnder(folder);
    if (!paths.length) return h('p.muted', `The files in ${folder} are not included in this build. They are in the course repository.`);
    const total = paths.reduce((a, p) => a + byteLen(files[p]), 0);
    const zipBtn = h('button.btn.btn-primary.zip-btn', { type: 'button' }, L.icon('download', 18), `Download all as ${base}.zip`);
    zipBtn.addEventListener('click', () => {
      const entries = {};
      for (const p of paths) entries[base + '/' + p.slice(pre.length)] = files[p];
      App.download(base + '.zip', App.zip(entries), 'application/zip');
      L.ui.toast(`Downloading ${base}.zip with ${L.plural(paths.length, 'file')}. Unzip it and run the scripts from inside the folder.`, { kind: 'ok' });
    });
    const rows = paths.map((p) => {
      const rel = p.slice(pre.length);
      const view = h('details.file-view', h('summary', 'View', h('span.visually-hidden', ' ' + rel)));
      view.addEventListener('toggle', () => {
        if (!view.open || view.dataset.ready) return;
        view.dataset.ready = '1';
        const block = L.code.block(files[p], L.langOf(rel));
        view.appendChild(block);
        L.code.enhance(view);
      });
      return h('li.file-row',
        h('code.file-path', rel),
        h('span.file-size.tnum', fmtBytes(byteLen(files[p]))),
        h('button.btn.btn-sm.file-dl', { type: 'button', onclick: () => App.download(rel.split('/').pop(), files[p]) }, 'Download', h('span.visually-hidden', ' ' + rel)),
        view);
    });
    return h('div.downloads',
      h('div.row.downloads-head', zipBtn, h('p.muted.downloads-note', `${L.plural(paths.length, 'file')}, ${fmtBytes(total)}. The same files are in the course repository under `, h('code', folder), '.')),
      h('ul.file-list', rows));
  };
})();
