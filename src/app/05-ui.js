/* UI kit (B7): icons, toasts, dialogs, confirm, tabs, progress bar and ring, badges, page header,
 * empty state, celebration, segmented control, form field and the focus timer (B5).
 * Everything returns plain DOM nodes and is keyboard-operable. Learner text is always set with
 * textContent; strings passed as dialog bodies or toast messages are treated as text, never HTML.
 * Owned by shell-core. API: src/APP-SPEC.md, "Shared services". */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const U = App.util;
  const ui = (App.ui = App.ui || {});
  const reduced = () => (App.prefersReducedMotion ? App.prefersReducedMotion() : false);

  // ---------------------------------------------------------------- icons (24 x 24, stroke = currentColor)
  const ICONS = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    bolt: '<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    chevronLeft: '<path d="m15 6-6 6 6 6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    today: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
    learn: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>',
    practice: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    progress: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
    more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
    plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h3M13.5 14h3M7.5 17.5h3"/>',
    projects: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A2 2 0 0 1 10.5 3.5h3a2 2 0 0 1 2 2V7M3 12.5h18"/>',
    interview: '<path d="M20.5 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4.3A8 8 0 1 1 20.5 11.5z"/><path d="M8.5 10h7M8.5 13.5h4.5"/>',
    reference: '<path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4-7 4V4.5A1.5 1.5 0 0 1 6.5 3z"/>',
    notes: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="m14.5 7.5 3 3"/>',
    settings: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M18.5 6.5l1.5-1.5"/>',
    external: '<path d="M14 4h6v6M20 4l-8.5 8.5M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
    warn: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.3v.1"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V13M12 16.3v.1"/>',
    party: '<path d="M4 20 8.5 7.5l8 8z"/><path d="M13 4.5c1.5 1 1.5 2.6.5 3.6M18 9c1.3-.8 2.7-.5 3.5.5M16 3.5v.1M20.5 5.5v.1M19.5 13.5v.1"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
    inbox: '<path d="M3.5 13.5 6 5h12l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z"/><path d="M3.5 13.5H9l1 2h4l1-2h5.5"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M10 20v-5.5h4V20"/>',
    lab: '<path d="M9.5 3.5h5M10.5 3.5v6L5 19a1.3 1.3 0 0 0 1.1 2h11.8a1.3 1.3 0 0 0 1.1-2l-5.5-9.5v-6"/><path d="M7.5 15h9"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.2-2.4 3.7M12 17.2v.1"/>',
    terminal: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="m7 10 3 2.5L7 15M12.5 15.5h4.5"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.1M9.3 10h.1M12.6 10h.1M15.9 10h.1M18 10h.1M7.5 14h9"/>',
    dot: '<circle cx="12" cy="12" r="3.5" fill="currentColor"/>',
    circle: '<circle cx="12" cy="12" r="7.5"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  };
  const iconCache = {};
  /** icon('search') -> <svg class="icon">, hidden from assistive technology. */
  function icon(name, size) {
    if (!iconCache[name]) {
      const t = document.createElement('template');
      t.innerHTML = `<svg class="icon icon-${name}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ICONS.dot}</svg>`;
      iconCache[name] = t.content.firstChild;
    }
    const el = iconCache[name].cloneNode(true);
    if (size) { el.setAttribute('width', size); el.setAttribute('height', size); }
    return el;
  }
  ui.icon = icon;
  ui.ICONS = ICONS;

  // ---------------------------------------------------------------- focus helpers
  const FOCUSABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, iframe, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
  const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
  ui.focusables = (root) => App.$$(FOCUSABLE, root).filter((el) => !el.closest('[inert]') && visible(el));
  /** Focus an element without scrolling the page; makes non-focusable targets focusable first. */
  ui.focus = (el) => {
    if (!el) return;
    if (!el.matches(FOCUSABLE) && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  };

  // ---------------------------------------------------------------- toasts
  let toastRegion = null;
  function topDialog() { const open = App.$$('dialog[open]'); return open.length ? open[open.length - 1] : null; }
  function toastHost() {
    if (!toastRegion) toastRegion = h('div.toasts', { role: 'status', 'aria-live': 'polite', 'aria-relevant': 'additions text' });
    // While a modal dialog is open everything outside it is inert, so toasts live inside the top dialog.
    const parent = topDialog() || document.body;
    if (toastRegion.parentNode !== parent) parent.appendChild(toastRegion);
    return toastRegion;
  }
  ui._rehomeToasts = () => { if (toastRegion && toastRegion.isConnected) toastHost(); };
  const TOAST_ICON = { ok: 'check', warn: 'warn', bad: 'alert', info: 'info', celebrate: 'party' };

  /** toast(msg, {action: {label, fn}, kind: ok|warn|bad|info, timeout}) -> {close()} */
  function toast(msg, opts = {}) {
    const host = toastHost();
    const kind = opts.kind || 'info';
    const el = h('div.toast.toast-' + kind, kind === 'bad' ? { role: 'alert' } : null);
    let timer = null;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      el.classList.add('toast-out');
      setTimeout(() => el.remove(), reduced() ? 0 : 180);
    };
    const ms = opts.timeout != null ? opts.timeout : opts.action || kind === 'bad' || kind === 'warn' ? 9000 : 5000;
    const arm = () => { clearTimeout(timer); if (ms > 0) timer = setTimeout(close, ms); };
    el.append(h('span.toast-icon', icon(opts.icon || TOAST_ICON[kind] || 'info', 18)), h('span.toast-msg', String(msg == null ? '' : msg)));
    if (opts.action && opts.action.label) {
      el.appendChild(h('button.toast-action', { type: 'button', onclick: () => { close(); try { opts.action.fn && opts.action.fn(); } catch (e) { console.error(e); } } }, opts.action.label));
    }
    el.appendChild(h('button.toast-close', { type: 'button', 'aria-label': 'Dismiss notification', onclick: close }, icon('close', 16)));
    el.addEventListener('mouseenter', () => clearTimeout(timer));
    el.addEventListener('mouseleave', arm);
    el.addEventListener('focusin', () => clearTimeout(timer));
    el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) arm(); });
    const items = host.querySelectorAll('.toast:not(.toast-out)');
    if (items.length >= 3) items[0].remove();
    host.appendChild(el);
    arm();
    return { close, el };
  }
  ui.toast = toast;

  // ---------------------------------------------------------------- modal base (native <dialog>)
  const canModal = typeof window.HTMLDialogElement === 'function' && typeof document.createElement('dialog').showModal === 'function';
  const stack = [];
  /** Low-level modal: {content: Node, className, label, labelledby, dismissible, initialFocus(el), onClose(value)} -> {el, close(value)} */
  function modal(o) {
    const opener = document.activeElement;
    const dlg = h('dialog.dialog', { class: o.className, 'aria-labelledby': o.labelledby || null, 'aria-label': o.labelledby ? null : (o.label || 'Dialog') });
    if (!canModal) { dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); }
    const box = h('div.dialog-box', o.content);
    dlg.appendChild(box);
    let done = false;
    const close = (value, co) => {
      if (done) return;
      done = true;
      const restore = co && co.restoreFocus === false ? false : o.restoreFocus !== false;
      const i = stack.indexOf(api);
      if (i >= 0) stack.splice(i, 1);
      if (toastRegion && toastRegion.parentNode === dlg) document.body.appendChild(toastRegion);
      const finish = () => {
        try { if (dlg.open && dlg.close) dlg.close(); } catch (e) { /* already closed */ }
        dlg.remove();
        if (!stack.length) document.documentElement.classList.remove('modal-open');
        ui._rehomeToasts();
        if (restore) {
          if (opener && opener.isConnected && opener !== document.body) ui.focus(opener);
          else if (App.layout && App.layout.main) ui.focus(App.$('h1', App.layout.main) || App.layout.main);
        }
        if (o.onClose) { try { o.onClose(value); } catch (e) { console.error(e); } }
      };
      if (reduced() || !dlg.isConnected) finish();
      else { dlg.classList.add('dialog-out'); setTimeout(finish, 140); }
    };
    const api = { el: dlg, box, close };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (o.dismissible !== false) close(null); });
    dlg.addEventListener('close', () => { if (!done) close(null); });
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !canModal) { e.preventDefault(); if (o.dismissible !== false) close(null); return; }
      if (e.key !== 'Tab') return;
      const f = ui.focusables(dlg);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dlg.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !dlg.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    });
    // A click on the backdrop lands on the <dialog> element itself (the box fills it).
    dlg.addEventListener('mousedown', (e) => { dlg._downOnBackdrop = e.target === dlg; });
    dlg.addEventListener('click', (e) => { if (e.target === dlg && dlg._downOnBackdrop && o.dismissible !== false) close(null); });
    document.body.appendChild(dlg);
    document.documentElement.classList.add('modal-open');
    if (canModal) dlg.showModal(); else dlg.setAttribute('open', '');
    stack.push(api);
    ui._rehomeToasts();
    const target = (o.initialFocus && o.initialFocus(dlg)) || ui.focusables(box)[0] || box;
    ui.focus(target);
    return api;
  }
  ui.modal = modal;
  ui.closeAll = (co) => { for (const m of stack.slice().reverse()) m.close(null, co); };
  ui.isModalOpen = () => stack.length > 0;

  /** dialog({title, body: Node|string, actions: [{label, primary, danger, value, fn}], dismissible, wide, sheet, className, onOpen(ctx)})
   *  -> Promise resolving with the chosen action's value (its label when it has no value), or null when dismissed.
   *  An action's fn(ctx) may return false (or a Promise of false) to keep the dialog open. */
  function dialog(o = {}) {
    let api;
    const p = new Promise((resolve) => {
      const id = U.uid('dlg');
      const actions = o.actions || [{ label: 'Close', primary: true }];
      const body = o.body == null ? null : o.body instanceof Node ? o.body : h('p', String(o.body));
      const head = h('div.dialog-head',
        h('h2.dialog-title', { id: id + '-t' }, o.title || ''),
        o.dismissible === false ? null : h('button.icon-btn.dialog-close', { type: 'button', 'aria-label': 'Close dialog', onclick: () => api.close(null) }, icon('close')));
      const ctx = { close: (v) => api.close(v === undefined ? null : v), body: null, dialog: null };
      const btns = actions.map((a) => h('button.btn', {
        type: 'button', class: a.primary ? (a.danger ? 'btn-danger btn-solid' : 'btn-primary') : a.danger ? 'btn-danger' : '',
        disabled: a.disabled ? true : null, dataset: a.id ? { action: a.id } : undefined,
        onclick: async (e) => {
          const b = e.currentTarget;
          let r;
          if (a.fn) {
            b.disabled = true;
            try { r = await a.fn(ctx); } catch (err) { console.error(err); r = false; }
            b.disabled = false;
            if (r === false) return;
          }
          api.close('value' in a ? a.value : r !== undefined ? r : a.label);
        },
      }, a.label));
      const content = h('div.dialog-inner', head, body ? h('div.dialog-body', body) : null, btns.length ? h('div.dialog-actions', btns) : null);
      api = modal({
        content, labelledby: id + '-t', className: [o.wide ? 'dialog-wide' : '', o.sheet ? 'dialog-sheet' : '', o.className || ''].join(' ').trim() || null,
        dismissible: o.dismissible, onClose: resolve, restoreFocus: o.restoreFocus,
        initialFocus: (dlg) => {
          const b = dlg.querySelector('.dialog-body');
          const field = b && (b.querySelector('[autofocus]') || b.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea'));
          if (field) return field;
          const primary = btns.find((x, i) => actions[i].primary && !actions[i].danger && !x.disabled);
          return primary || btns[0] || null;
        },
      });
      ctx.body = body; ctx.dialog = api.el; ctx.buttons = btns;
      if (o.onOpen) { try { o.onOpen(ctx); } catch (e) { console.error(e); } }
    });
    p.close = (v) => api && api.close(v === undefined ? null : v);
    return p;
  }
  ui.dialog = dialog;

  /** confirm(text|Node, {title, ok, cancel, danger, typeToConfirm: 'RESET'}) -> Promise<boolean> */
  ui.confirm = function confirm(text, o = {}) {
    const body = h('div.stack', text instanceof Node ? text : h('p', String(text)));
    let input = null;
    if (o.typeToConfirm) {
      const id = U.uid('confirm');
      input = h('input', { id, type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-describedby': id + '-hint' });
      body.appendChild(h('div.field', h('label', { for: id }, `Type ${o.typeToConfirm} to confirm`), input, h('p.hint', { id: id + '-hint' }, 'The button is enabled when the word matches exactly.')));
    }
    return dialog({
      title: o.title || 'Are you sure?', body,
      actions: [{ label: o.cancel || 'Cancel', value: false }, { label: o.ok || 'Continue', value: true, primary: true, danger: !!o.danger, disabled: !!input }],
      onOpen: (ctx) => {
        if (!input) return;
        const okBtn = ctx.buttons[1];
        input.addEventListener('input', () => { okBtn.disabled = input.value.trim() !== o.typeToConfirm; });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !okBtn.disabled) okBtn.click(); });
      },
    }).then((v) => v === true);
  };

  // ---------------------------------------------------------------- tabs (ARIA tablist, arrows, Home/End)
  /** tabs([{id, label, render() -> Node}], {label, selected, onChange(id)}) -> Node. Panels render on first view. */
  ui.tabs = function tabs(list, o = {}) {
    const base = o.idPrefix || U.uid('tabs');
    const wrap = h('div.tabs');
    const bar = h('div.tablist', { role: 'tablist', 'aria-label': o.label || 'Tabs' });
    const panels = [];
    const btns = list.map((t, i) => {
      const b = h('button.tab', { type: 'button', role: 'tab', id: `${base}-t${i}`, 'aria-controls': `${base}-p${i}`, 'aria-selected': 'false', tabindex: '-1', dataset: { tab: t.id || String(i) } }, t.label);
      b.addEventListener('click', () => select(i, false));
      panels.push(h('div.tabpanel', { role: 'tabpanel', id: `${base}-p${i}`, 'aria-labelledby': b.id, tabindex: '0', hidden: true }));
      return b;
    });
    let cur = -1;
    function select(i, focus) {
      if (i === cur) { if (focus) btns[i].focus(); return; }
      cur = i;
      btns.forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; panels[j].hidden = j !== i; });
      const p = panels[i];
      if (!p.dataset.rendered) {
        p.dataset.rendered = '1';
        try {
          const out = list[i].render ? list[i].render(p) : list[i].content;
          if (out instanceof Node) p.appendChild(out); else if (out != null) p.textContent = String(out);
        } catch (e) { console.error(e); p.appendChild(h('p.error', 'This tab could not be shown.')); }
        if (App.code && App.code.enhance) App.code.enhance(p);
      }
      if (App.code && App.code.markScrollable) App.code.markScrollable(p);
      if (focus) btns[i].focus();
      if (o.onChange) { try { o.onChange(list[i].id, i); } catch (e) { console.error(e); } }
    }
    bar.addEventListener('keydown', (e) => {
      const k = e.key;
      let n = null;
      if (k === 'ArrowRight') n = (cur + 1) % btns.length;
      else if (k === 'ArrowLeft') n = (cur - 1 + btns.length) % btns.length;
      else if (k === 'Home') n = 0;
      else if (k === 'End') n = btns.length - 1;
      if (n == null) return;
      e.preventDefault();
      select(n, true);
    });
    bar.append(...btns);
    wrap.append(bar, ...panels);
    const start = Math.max(0, list.findIndex((t) => t.id != null && t.id === o.selected));
    if (list.length) {
      const prev = o.onChange; o.onChange = null; select(start, false); o.onChange = prev;
    }
    wrap.select = (id) => { const i = list.findIndex((t) => t.id === id); if (i >= 0) select(i, false); };
    return wrap;
  };

  // ---------------------------------------------------------------- progress bar, ring, badge
  const pctOf = (v) => U.clamp(Math.round(Number(v) || 0), 0, 100);
  /** bar(pct, label, {kind: ok|warn|bad, caption: bool|string, valueText}) -> Node (role=progressbar) */
  ui.bar = function bar(pct, label, o = {}) {
    const v = pctOf(pct);
    const el = h('div.progress-bar', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(v), 'aria-valuetext': o.valueText || `${v}%`, 'aria-label': label || 'Progress', class: o.kind ? 'progress-' + o.kind : null },
      h('span.progress-fill', { style: { width: v + '%' } }));
    if (!o.caption) return el;
    return h('div.bar-wrap', h('div.bar-head', { 'aria-hidden': 'true' }, h('span', typeof o.caption === 'string' ? o.caption : label), h('span.tnum', o.valueText || v + '%')), el);
  };
  /** ring(pct, label, {size, stroke, text, caption}) -> Node (role=img with the label and value as its name) */
  ui.ring = function ring(pct, label, o = {}) {
    const v = pctOf(pct);
    const size = o.size || 64;
    const sw = o.stroke || Math.max(4, Math.round(size / 10));
    const r = (size - sw) / 2;
    const c = 2 * Math.PI * r;
    const el = h('div.ring', { role: 'img', 'aria-label': `${label || 'Progress'}: ${o.text || v + '%'}`, style: { width: size + 'px', height: size + 'px' } });
    el.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true" focusable="false"><circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" fill="none"/><circle class="ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v / 100)).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
    el.appendChild(h('span.ring-value.tnum', { 'aria-hidden': 'true', style: { fontSize: Math.max(11, Math.round(size / 4.2)) + 'px' } }, o.text != null ? String(o.text) : v + '%'));
    if (!o.caption) return el;
    return h('div.ring-wrap', el, h('span.ring-caption', { 'aria-hidden': 'true' }, typeof o.caption === 'string' ? o.caption : label));
  };
  /** badge(text, kind: ok|warn|bad|info|accent|neutral) -> <span class="badge"> */
  ui.badge = (text, kind) => h('span.badge', { class: kind ? 'badge-' + kind : null }, text);

  // ---------------------------------------------------------------- page header, empty state, field, segmented control
  /** pageHeader({title, kicker, lead, actions: Node|Node[], meta: Node, back: {href, label}}) -> <header class="page-header"> */
  ui.pageHeader = function pageHeader(o = {}) {
    return h('header.page-header',
      o.back ? h('a.back-link', { href: o.back.href }, icon('chevronLeft', 18), o.back.label || 'Back') : null,
      o.kicker ? h('p.kicker', o.kicker) : null,
      h('div.page-title-row', h('h1', o.title || ''), o.actions ? h('div.page-actions', o.actions) : null),
      o.lead ? (o.lead instanceof Node ? h('div.lead', o.lead) : h('p.lead', o.lead)) : null,
      o.meta ? h('div.page-meta', o.meta) : null);
  };
  /** empty(text, {title, icon, action: {label, href} | {label, fn}}) -> <div class="empty"> */
  ui.empty = function empty(text, o = {}) {
    let action = null;
    if (o.action && o.action.href) action = h('a.btn.btn-primary', { href: o.action.href }, o.action.label);
    else if (o.action && o.action.fn) action = h('button.btn.btn-primary', { type: 'button', onclick: o.action.fn }, o.action.label);
    return h('div.empty', h('span.empty-icon', icon(o.icon || 'inbox', 28)), o.title ? h('p.empty-title', o.title) : null, h('p.empty-text', text), action);
  };
  /** field({label, input, hint}) -> <div class="field"> with label and hint wired up. */
  ui.field = function field(o) {
    const input = o.input;
    if (!input.id) input.id = U.uid('f');
    let hint = null;
    if (o.hint) { hint = h('p.hint', { id: input.id + '-hint' }, o.hint); input.setAttribute('aria-describedby', hint.id); }
    return h('div.field', h('label', { for: input.id }, o.label), input, hint);
  };
  /** seg({label, name, options: [{value, label}], value, onChange(value)}) -> radio group styled as a segmented control. */
  ui.seg = function seg(o) {
    const name = o.name || U.uid('seg');
    const g = h('div.seg', { role: 'radiogroup', 'aria-label': o.label });
    for (const opt of o.options) {
      const id = U.uid(name);
      const input = h('input', { type: 'radio', name, id, value: String(opt.value), checked: String(opt.value) === String(o.value) });
      input.addEventListener('change', () => { if (input.checked && o.onChange) o.onChange(opt.value); });
      g.appendChild(h('label.seg-opt', { for: id }, input, h('span', opt.label)));
    }
    return g;
  };

  // ---------------------------------------------------------------- celebration (small; none under reduced motion)
  ui.celebrate = function celebrate(text) {
    toast(text, { kind: 'celebrate', timeout: 6000 });
    App.emit('celebrate', { text });
    if (reduced()) return;
    const layer = h('div.confetti', { 'aria-hidden': 'true' });
    const colours = ['var(--accent)', 'var(--ok)', 'var(--warn)', 'var(--info)', '#db2777', '#7c3aed'];
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const dist = 90 + Math.random() * 110;
      const p = h('i');
      p.style.setProperty('--x', Math.round(Math.cos(a) * dist) + 'px');
      p.style.setProperty('--y', Math.round(Math.sin(a) * dist * 0.7 + 60) + 'px');
      p.style.setProperty('--r', Math.round(Math.random() * 540 - 270) + 'deg');
      p.style.setProperty('--d', Math.round(Math.random() * 120) + 'ms');
      p.style.background = colours[i % colours.length];
      if (i % 3 === 0) p.style.borderRadius = '50%';
      layer.appendChild(p);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 1600);
  };

  // ---------------------------------------------------------------- focus timer (B5): 25 or 50 minutes, then a 5-minute break
  // One timer for the whole app, so it keeps running while the learner moves between the session and its lesson.
  const T = { phase: 'idle', running: false, minutes: 25, breakMinutes: 5, startedAt: 0, acc: 0, key: null, onDone: null, route: null, label: '', iv: null };
  const subs = new Set();
  const elapsed = () => T.acc + (T.running ? Date.now() - T.startedAt : 0);
  const total = () => (T.phase === 'break' ? T.breakMinutes : T.minutes) * 60000;
  const remaining = () => Math.max(0, total() - elapsed());
  function emitT() {
    for (const fn of Array.from(subs)) { try { if (fn() === false) subs.delete(fn); } catch (e) { console.error(e); subs.delete(fn); } }
    App.emit('timer', snapshot());
  }
  function snapshot() { return { phase: T.phase, running: T.running, minutes: T.minutes, remainingMs: remaining(), elapsedMs: elapsed(), key: T.key, route: T.route, label: T.label }; }
  function loop() { clearInterval(T.iv); T.iv = setInterval(tick, 1000); }
  function report(minutes, completed) {
    if (minutes < 1) return;
    try {
      if (T.onDone) T.onDone(minutes, { completed, key: T.key });
      else if (App.plan && App.plan.logMinutes) App.plan.logMinutes(minutes);
    } catch (e) { console.error(e); }
    App.emit('timer-done', { minutes, completed, key: T.key });
  }
  function tick() {
    if (!T.running) return;
    if (remaining() > 0) { emitT(); return; }
    if (T.phase === 'focus') {
      const m = T.minutes;
      T.phase = 'break'; T.acc = 0; T.startedAt = Date.now();
      report(m, true);
      toast(`Focus block finished: ${m} minutes logged. Take a ${T.breakMinutes}-minute break.`, { kind: 'ok', action: { label: 'Skip break', fn: () => timer.skipBreak() } });
    } else {
      T.phase = 'idle'; T.running = false; T.acc = 0; clearInterval(T.iv);
      toast('Break over. Start another focus block when you are ready.', { kind: 'info' });
    }
    emitT();
  }
  const timer = {
    state: snapshot,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    start(minutes, ctx = {}) {
      if (T.phase === 'focus' && T.running) return;
      Object.assign(T, { phase: 'focus', running: true, minutes: minutes || 25, acc: 0, startedAt: Date.now(), key: ctx.key || null, onDone: ctx.onDone || null, route: ctx.route || location.hash || null, label: ctx.label || '' });
      loop(); emitT();
    },
    pause() { if (!T.running) return; T.acc += Date.now() - T.startedAt; T.running = false; clearInterval(T.iv); emitT(); },
    resume() { if (T.running || T.phase === 'idle') return; T.startedAt = Date.now(); T.running = true; loop(); emitT(); },
    /** Stop the focus block; logs the whole minutes so far (rounded) unless log === false. */
    stop(log = true) {
      const was = T.phase;
      const m = Math.round(elapsed() / 60000);
      T.phase = 'idle'; T.running = false; clearInterval(T.iv);
      if (was === 'focus' && log) report(m, false);
      T.acc = 0; emitT();
      return was === 'focus' ? m : 0;
    },
    skipBreak() { if (T.phase !== 'break') return; T.phase = 'idle'; T.running = false; T.acc = 0; clearInterval(T.iv); emitT(); },
    fmt(ms) { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; },
    _tick: tick,
  };
  App.timer = timer;

  /** timer({minutes: 25|50, onDone(minutes, {completed}), key, label}) -> Node.
   *  onDone receives the focused minutes when a block finishes, or the elapsed whole minutes when the learner stops early.
   *  Without onDone the minutes go to today's log. Re-rendering with the same key re-attaches to the running timer. */
  ui.timer = function timerView(o = {}) {
    const st = App.store.state;
    const key = o.key || 'default';
    let choice = [25, 50].includes(o.minutes) ? o.minutes : (st && st.settings && st.settings.timerMinutes) || 25;
    if (T.phase !== 'idle' && T.key === key && o.onDone) T.onDone = o.onDone;
    const id = U.uid('timer');
    const phaseEl = h('span.timer-phase');
    const timeEl = h('span.timer-time.tnum', { role: 'timer', 'aria-labelledby': id + '-l' });
    const fill = h('span.progress-fill');
    const meter = h('div.progress-bar.timer-bar', { 'aria-hidden': 'true' }, fill);
    const seg = ui.seg({
      label: 'Focus block length', options: [{ value: 25, label: '25 min' }, { value: 50, label: '50 min' }], value: choice,
      onChange: (v) => { choice = Number(v); if (App.store.state) App.store.update((s) => { s.settings.timerMinutes = choice; }, { what: 'settings', silent: true }); update(); },
    });
    const btnStart = h('button.btn.btn-primary', { type: 'button', onclick: () => {
      if (T.phase === 'idle') timer.start(choice, { key, onDone: o.onDone, label: o.label || '', route: location.hash });
      else if (T.running) timer.pause(); else timer.resume();
    } });
    const btnStop = h('button.btn', { type: 'button', onclick: () => { const m = timer.stop(true); toast(m >= 1 ? `Stopped: ${m} ${m === 1 ? 'minute' : 'minutes'} logged.` : 'Stopped. Less than a minute, so nothing was logged.', { kind: m >= 1 ? 'ok' : 'info' }); } }, icon('stop', 18), 'Stop and log');
    const btnSkip = h('button.btn', { type: 'button', onclick: () => timer.skipBreak() }, 'Skip break');
    const note = h('p.timer-note.muted');
    const root = h('section.timer', { 'aria-labelledby': id + '-l' },
      h('div.timer-head', h('h2.timer-title', { id: id + '-l' }, o.title || 'Focus timer'), seg),
      h('div.timer-face', phaseEl, timeEl), meter,
      h('div.row.timer-actions', btnStart, btnStop, btnSkip), note);
    function setBtn(b, ic, label) { b.replaceChildren(icon(ic, 18), label); }
    function update() {
      if (!root.isConnected && root.dataset.mounted) return false; // unsubscribe once removed from the page
      if (root.isConnected) root.dataset.mounted = '1';
      const mine = T.phase === 'idle' || T.key === key;
      const s = snapshot();
      const idle = s.phase === 'idle';
      root.dataset.phase = s.phase;
      phaseEl.textContent = idle ? 'Ready' : s.phase === 'break' ? (s.running ? 'Break' : 'Break, paused') : s.running ? 'Focus' : 'Paused';
      timeEl.textContent = timer.fmt(idle ? choice * 60000 : s.remainingMs);
      const tot = idle ? 1 : (s.phase === 'break' ? T.breakMinutes : T.minutes) * 60000;
      fill.style.width = (idle ? 0 : Math.min(100, (1 - s.remainingMs / tot) * 100)) + '%';
      App.$$('input', seg).forEach((x) => { x.disabled = !idle; });
      btnStart.hidden = s.phase === 'break';
      if (idle) setBtn(btnStart, 'play', 'Start focus');
      else if (s.running) setBtn(btnStart, 'pause', 'Pause'); else setBtn(btnStart, 'play', 'Resume');
      btnStop.hidden = s.phase !== 'focus';
      btnSkip.hidden = s.phase !== 'break';
      note.textContent = !mine && !idle ? `This timer was started from another screen${T.label ? ` (${T.label})` : ''}; its minutes are logged there.`
        : s.phase === 'break' ? 'Stand up, drink some water, look away from the screen.'
          : `Focus for ${idle ? choice : T.minutes} minutes, then take a ${T.breakMinutes}-minute break. ${o.onDone ? 'The minutes are logged to this session.' : 'The minutes are logged to today.'}`;
      return true;
    }
    subs.add(update);
    update();
    return root;
  };
})();
