/* UI components (global UI), shared by the core views and round 2. Every function returns DOM nodes.
   Accessible patterns (WAI-ARIA APG): dialogs use the native <dialog> with showModal (focus stays inside,
   Esc closes, focus returns to the opener); tabs use roving focus with arrow keys; accordions use buttons
   with aria-expanded; progress bars use role="progressbar"; rings are role="img" with a text label.
   The visual motif (stacked building blocks and dotted delivery routes) is drawn as inline SVG here. */
var UI = (function () {
  'use strict';
  var h = U.h;
  var seq = 0;
  function nid(p) { seq += 1; return (p || 'ui') + '-' + seq; }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgFrom(markup) {
    var t = document.createElement('template');
    t.innerHTML = markup.trim();
    return t.content.firstChild;
  }

  // ---------------------------------------------------------------- icons (24 x 24, stroke = currentColor)
  var DOTS = ' stroke-dasharray="0.5 3.4"';
  var ICONS = {
    today: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.7" fill="currentColor" stroke="none"/>',
    plan: '<circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.6 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.4"' + DOTS + '/>',
    learn: '<path d="M5 4.5h11.5a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11.5M9 8.5h6"/>',
    practice: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M8 12.5l2.7 2.7L16.5 9"/>',
    projects: '<rect x="3.5" y="13" width="7.5" height="7.5" rx="1.8"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.8"/><rect x="8.25" y="3.5" width="7.5" height="7.5" rx="1.8"/>',
    interview: '<path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8 9h8M8 12.5h5"/>',
    reference: '<path d="M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v15.5l-7.5-4.5-7.5 4.5V5A1.5 1.5 0 0 1 6 3.5z"/>',
    progress: '<path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6.5" rx="1"/><rect x="10.5" y="7" width="3" height="10.5" rx="1"/><rect x="15.5" y="4" width="3" height="13.5" rx="1"/>',
    notes: '<path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3.5V9h5.5M8 13h8M8 16.5h5"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
    more: '<circle cx="6" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    bolt: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    chevLeft: '<path d="M15 6l-6 6 6 6"/>',
    timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 9.5v4l2.5 2M9.5 3h5"/>',
    play: '<path d="M8 5.5v13l10-6.5z"/>',
    pause: '<path d="M9 5.5v13M15 5.5v13"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
    download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
    upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14"/>',
    print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7.5" rx="2"/><path d="M7 14h10v6H7z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    flame: '<path d="M12 21a6 6 0 0 0 6-6c0-3.5-2.5-5.5-3.5-8.5-1.5 2-2 3.5-2.5 5-1-1-1.5-2-1.5-3.5C8 9.5 6 12 6 15a6 6 0 0 0 6 6z"/>',
    cards: '<rect x="7" y="3.5" width="12.5" height="16" rx="2.5"/><path d="M4.5 7v11.5A2.5 2.5 0 0 0 7 21h8.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.3v.2"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    lab: '<path d="M9.5 3.5h5M10.5 3.5v5.2L5 18a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5.5-9.3V3.5M7.5 15h9"/>',
    quiz: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.7M12 16.8v.3"/>',
    flag: '<path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11"/>',
    undo: '<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9.5a4.5 4.5 0 0 1 0 9H12"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    edit: '<path d="M15.5 4.5l4 4L9 19H5v-4z"/>',
    list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1"/><circle cx="4.8" cy="12" r="1"/><circle cx="4.8" cy="17.5" r="1"/>',
    rest: '<path d="M5 12h14"/>',
    partial: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor"/>',
    missed: '<circle cx="12" cy="12" r="7.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
    skip: '<path d="M6 6l6 6-6 6M13 6l6 6-6 6"/>',
    route: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h4a3 3 0 0 0 3-3V9a3 3 0 0 1 3-3h0"' + DOTS + '/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z"/><path d="M8.5 12l2.4 2.4 4.6-4.8"/>'
  };
  function iconMarkup(name, cls) {
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.info) + '</svg>';
  }
  function icon(name, cls) { return svgFrom(iconMarkup(name, cls)); }

  // Module icon: three stacked blocks and a dotted route; the arrangement varies with the module number.
  var LAYOUTS = [
    [[6, 21, 12], [22, 21, 12], [14, 7, 12]],
    [[7, 22, 11], [15, 13, 11], [23, 4, 11]],
    [[6, 21, 12], [6, 7, 12], [22, 21, 12]],
    [[5, 21, 10], [16, 21, 10], [16, 9, 10]]
  ];
  function moduleIcon(num, opts) {
    opts = opts || {};
    var n = Math.max(1, +num || 1);
    var lay = LAYOUTS[(n - 1) % LAYOUTS.length];
    var solid = (n - 1) % 3;
    var blocks = lay.map(function (b, i) { return '<rect class="mi-block' + (i === solid ? ' is-solid' : '') + '" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[2] + '" rx="2.5"/>'; }).join('');
    var a = lay[0];
    var c = lay[2];
    var route = '<path class="mi-route" d="M' + (a[0] + a[2] / 2) + ' ' + (a[1] + a[2] / 2) + ' Q 4 4 ' + (c[0] + c[2] / 2) + ' ' + (c[1] + c[2] / 2) + '"/>';
    return svgFrom('<svg class="mod-icon' + (opts.done ? ' is-done' : '') + '" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect class="mi-bg" x="0.5" y="0.5" width="39" height="39" rx="11"/>' + route + blocks + '</svg>');
  }

  // A wider motif for empty states and the welcome screen: block stacks joined by dotted routes.
  function motif() {
    return svgFrom('<svg class="motif" viewBox="0 0 132 64" aria-hidden="true" focusable="false">' +
      '<path class="mf-route" d="M20 46 C 40 20, 56 20, 66 34 S 96 54, 112 22"/>' +
      '<rect class="mf-block" x="6" y="42" width="16" height="16" rx="3.5"/><rect class="mf-block is-accent" x="14" y="26" width="16" height="16" rx="3.5"/>' +
      '<rect class="mf-block" x="58" y="34" width="16" height="16" rx="3.5"/>' +
      '<rect class="mf-block" x="102" y="38" width="16" height="16" rx="3.5"/><rect class="mf-block is-accent" x="104" y="22" width="16" height="16" rx="3.5"/><rect class="mf-block" x="98" y="6" width="16" height="16" rx="3.5"/>' +
      '<circle class="mf-stop" cx="66" cy="34" r="2.6"/></svg>');
  }

  // ---------------------------------------------------------------- small pieces
  function badge(text, kind, iconName) {
    return h('span', { class: 'badge' + (kind ? ' badge-' + kind : '') }, iconName ? icon(iconName) : null, text);
  }

  // UI.button('Save', { kind: 'primary'|'ghost'|'danger', size: 'sm'|'lg', icon, href, onClick, ariaLabel, title, id, disabled })
  function button(label, o) {
    o = o || {};
    var cls = 'btn' + (o.kind ? ' btn-' + o.kind : '') + (o.size ? ' btn-' + o.size : '') + (o.iconOnly ? ' btn-icon' : '') + (o.className ? ' ' + o.className : '');
    var kids = [o.icon ? icon(o.icon) : null, o.iconOnly ? null : label];
    var attrs = { class: cls, 'aria-label': o.ariaLabel || (o.iconOnly ? label : null), title: o.title || (o.iconOnly ? label : null), id: o.id };
    var el;
    if (o.href) { attrs.href = o.href; if (o.download) attrs.download = o.download; el = h('a', attrs, kids); }
    else {
      attrs.type = o.type || 'button';
      attrs.disabled = !!o.disabled;
      if (o.pressed !== undefined) attrs['aria-pressed'] = o.pressed ? 'true' : 'false';
      el = h('button', attrs, kids);
    }
    if (o.onClick) el.addEventListener('click', function (e) { if (o.href) e.preventDefault(); o.onClick(e); });
    return el;
  }

  function pageHead(o) {
    o = o || {};
    return h('header', { class: 'page-head' },
      o.eyebrow ? h('p', { class: 'eyebrow' }, o.eyebrow) : null,
      h('h1', { id: o.id || null }, o.title),
      o.lede ? (o.lede.nodeType ? o.lede : h('p', { class: 'lede' }, o.lede)) : null,
      o.actions && o.actions.length ? h('div', { class: 'page-actions' }, o.actions) : null);
  }

  // UI.section({ title, id, meta, level }, child, child…) -> <section>
  function section(o) {
    o = o || {};
    var hid = o.id || nid('sec');
    var kids = Array.prototype.slice.call(arguments, 1);
    return h('section', { class: 'section' + (o.className ? ' ' + o.className : ''), 'aria-labelledby': hid },
      h('div', { class: 'section-head' }, h('h' + (o.level || 2), { id: hid }, o.title), o.meta ? (o.meta.nodeType ? o.meta : h('span', { class: 'muted' }, o.meta)) : null),
      kids);
  }

  function stat(label, value, sub, o) {
    o = o || {};
    return h('div', { class: 'stat' + (o.card ? ' card' : '') },
      h('span', { class: 'stat-label' }, label),
      h('span', { class: 'stat-value' }, value, o.unit ? h('span', { class: 'unit' }, o.unit) : null),
      sub ? h('span', { class: 'stat-sub' }, sub) : null);
  }

  // value 0..1; o: { label (accessible name, required), text (shown on the right), valueText, small, ok }
  function progressBar(value, o) {
    o = o || {};
    var v = U.clamp(+value || 0, 0, 1);
    var pct = Math.round(v * 100);
    var fill = h('div', { class: 'pbar-fill' });
    fill.style.width = pct + '%';
    return h('div', { class: 'pbar' + (o.small ? ' pbar-sm' : '') + (o.ok ? ' pbar-ok' : '') },
      o.showLabel === false ? null : h('div', { class: 'pbar-top' }, h('span', null, o.label || 'Progress'), h('span', { class: 'pbar-value' }, o.text != null ? o.text : pct + '%')),
      h('div', { class: 'pbar-track', role: 'progressbar', 'aria-label': o.label || 'Progress', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-valuetext': o.valueText || (o.text != null ? String(o.text) : pct + '%') }, fill));
  }

  // A progress ring with a dotted "delivery route" track. o: { size, stroke, label, text, sub, large }
  function progressRing(value, o) {
    o = o || {};
    var size = o.size || 84;
    var stroke = o.stroke || 7;
    var r = (size - stroke) / 2 - 1;
    var c = 2 * Math.PI * r;
    var v = U.clamp(+value || 0, 0, 1);
    var cx = size / 2;
    var text = o.text != null ? String(o.text) : Math.round(v * 100) + '%';
    var svg = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true" focusable="false">' +
      '<circle class="ring-track" cx="' + cx + '" cy="' + cx + '" r="' + r + '" stroke-width="3" stroke-dasharray="0.01 ' + (stroke + 1) + '"/>' +
      (v > 0 ? '<circle class="ring-fill" cx="' + cx + '" cy="' + cx + '" r="' + r + '" stroke-width="' + stroke + '" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + (c * (1 - v)).toFixed(2) + '"/>' : '') + '</svg>';
    var el = h('div', { class: 'ring' + (o.large ? ' ring-lg' : ''), role: 'img', 'aria-label': (o.label || 'Progress') + ': ' + text + (o.sub ? ' ' + o.sub : '') });
    el.appendChild(svgFrom(svg));
    el.appendChild(h('div', { class: 'ring-text', 'aria-hidden': 'true' }, h('span', { class: 'ring-value' }, text), o.sub ? h('span', { class: 'ring-sub' }, o.sub) : null));
    return el;
  }

  // o: { title, body, actions: [{ label, href | onClick, primary }], compact, level, motif: false }
  function emptyState(o) {
    o = o || {};
    return h('div', { class: 'empty' + (o.compact ? ' empty-compact' : '') },
      o.motif === false ? null : motif(),
      o.title ? h('h' + (o.level || 2), null, o.title) : null,
      o.body ? (o.body.nodeType ? o.body : h('p', null, o.body)) : null,
      o.actions && o.actions.length ? h('div', { class: 'row' }, o.actions.map(function (a) {
        return button(a.label, { href: a.href, onClick: a.onClick, kind: a.primary ? 'primary' : null, size: 'sm' });
      })) : null);
  }

  var STATUS = {
    done: ['Done', 'check', 'st-done'], partial: ['In progress', 'partial', 'st-partial'], skipped: ['Tested out', 'skip', 'st-skipped'],
    missed: ['Missed', 'missed', 'st-missed'], rest: ['Rest day', 'rest', 'st-rest'], todo: ['To do', 'clock', 'st-todo'], today: ['Today', 'today', 'st-partial']
  };
  // A status with an icon and a word (never colour alone).
  function statusLabel(st, text) {
    var s = STATUS[st] || STATUS.todo;
    return h('span', { class: 'status ' + s[2] }, icon(s[1]), text || s[0]);
  }

  // o: { caption, head: [..], rows: [[cell, ..]], numeric: [colIndex], label, className }; cells: text or Node
  function table(o) {
    var t = h('table', { class: 'tbl' + (o.className ? ' ' + o.className : '') });
    if (o.caption) t.appendChild(h('caption', null, o.caption));
    var num = o.numeric || [];
    t.appendChild(h('thead', null, h('tr', null, (o.head || []).map(function (c, i) { return h('th', { scope: 'col', class: num.indexOf(i) >= 0 ? 'num' : null }, c); }))));
    t.appendChild(h('tbody', null, (o.rows || []).map(function (r) {
      return h('tr', null, r.map(function (c, i) { return h(i === 0 && o.rowHeaders ? 'th' : 'td', { scope: i === 0 && o.rowHeaders ? 'row' : null, class: num.indexOf(i) >= 0 ? 'num' : null }, c); }));
    })));
    return h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': o.label || o.caption || 'Table' }, t);
  }

  function field(label, control, hint, o) {
    o = o || {};
    if (!control.id) control.id = nid('f');
    var hintEl = null;
    if (hint) { hintEl = h('p', { class: 'hint', id: control.id + '-hint' }, hint); control.setAttribute('aria-describedby', control.id + '-hint'); }
    return h('div', { class: 'field' + (o.className ? ' ' + o.className : '') }, h('label', { for: control.id }, label), control, hintEl);
  }

  // A toggle button with role="switch". o: { label, checked, onChange(bool), id, describedBy }
  function switchBtn(o) {
    var b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': o.checked ? 'true' : 'false', id: o.id || null, 'aria-describedby': o.describedBy || null },
      h('span', { class: 'switch-track', 'aria-hidden': 'true' }), h('span', { class: 'switch-label' }, o.label));
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      if (o.onChange) o.onChange(on);
    });
    return b;
  }

  // A radio group drawn as a segmented control. o: { legend, name, options: [{ value, label }], value, onChange, hideLegend }
  function segmented(o) {
    var name = o.name || nid('seg');
    var seg = h('div', { class: 'seg' });
    o.options.forEach(function (opt) {
      var inp = h('input', { type: 'radio', name: name, value: String(opt.value), checked: String(opt.value) === String(o.value) });
      inp.addEventListener('change', function () { if (inp.checked && o.onChange) o.onChange(opt.value); });
      seg.appendChild(h('label', null, inp, h('span', null, opt.label)));
    });
    return h('fieldset', { class: 'field' }, h('legend', { class: o.hideLegend ? 'visually-hidden' : null }, o.legend), seg);
  }

  // ---------------------------------------------------------------- dialogs
  /* UI.dialog({ title, body: Node | string, actions: [{ label, primary, danger, ghost, value, onClick(api) -> false keeps it open, disabled, id }],
                 onClose(value), wide, className, dismissible = true, initialFocus: element | selector, describedBy })
     -> { el, body, close(value), promise, setBusy(bool) }. Esc and the close button resolve with null. */
  function dialog(o) {
    o = o || {};
    var tid = nid('dlg');
    var dlg = h('dialog', { class: 'dlg' + (o.wide ? ' dlg-wide' : '') + (o.className ? ' ' + o.className : ''), 'aria-labelledby': tid, 'aria-describedby': o.describedBy || null });
    var closeBtn = o.dismissible === false ? null : button('Close', { iconOnly: true, icon: 'close', kind: 'ghost', size: 'sm', className: 'dlg-close' });
    var body = h('div', { class: 'dlg-body' });
    if (o.body != null) U.append(body, typeof o.body === 'string' ? h('p', null, o.body) : o.body);
    dlg.appendChild(h('div', { class: 'dlg-head' }, h('h2', { id: tid }, o.title || ''), closeBtn));
    dlg.appendChild(body);
    var api;
    var resolveFn;
    var promise = new Promise(function (res) { resolveFn = res; });
    var closed = false;
    var opener = document.activeElement;
    var foot = null;
    if (o.actions && o.actions.length) {
      foot = h('div', { class: 'dlg-foot' });
      o.actions.forEach(function (a) {
        var b = button(a.label, { kind: a.primary ? 'primary' : a.danger ? 'danger' : a.ghost ? 'ghost' : null, id: a.id, disabled: a.disabled, icon: a.icon });
        b.addEventListener('click', function () {
          if (a.onClick && a.onClick(api, b) === false) return;
          close(a.value !== undefined ? a.value : a.label);
        });
        foot.appendChild(b);
      });
      dlg.appendChild(foot);
    }
    function close(value) {
      if (closed) return;
      closed = true;
      try { if (dlg.open) dlg.close(); } catch (e) { /* already closed */ }
      dlg.remove();
      if (o.onClose) { try { o.onClose(value); } catch (e) { if (window.console) console.error(e); } }
      if (opener && opener.focus && document.contains(opener)) { try { opener.focus({ preventScroll: true }); } catch (e) { opener.focus(); } }
      resolveFn(value === undefined ? null : value);
    }
    if (closeBtn) closeBtn.addEventListener('click', function () { close(null); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); if (o.dismissible !== false) close(null); });
    dlg.addEventListener('mousedown', function (e) { dlg._downOnBackdrop = e.target === dlg; });
    dlg.addEventListener('click', function (e) { if (e.target === dlg && dlg._downOnBackdrop && o.dismissible !== false && o.backdropClose !== false) close(null); });
    document.body.appendChild(dlg);
    if (typeof dlg.showModal === 'function') { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } } else dlg.setAttribute('open', '');
    var first = typeof o.initialFocus === 'string' ? dlg.querySelector(o.initialFocus) : o.initialFocus;
    if (!first) first = body.querySelector('input:not([type="hidden"]), select, textarea') || (foot && (foot.querySelector('.btn-primary') || foot.querySelector('.btn'))) || closeBtn;
    if (first) { try { first.focus({ preventScroll: false }); } catch (e) { first.focus(); } }
    api = { el: dlg, body: body, foot: foot, close: close, promise: promise, isOpen: function () { return !closed; } };
    return api;
  }

  // Resolves true when confirmed. o: { title, body, confirmLabel, cancelLabel, danger }
  function confirmDialog(o) {
    o = o || {};
    var d = dialog({ title: o.title || 'Are you sure?', body: o.body, wide: o.wide,
      actions: [{ label: o.cancelLabel || 'Cancel', value: false }, { label: o.confirmLabel || 'Confirm', value: true, primary: !o.danger, danger: !!o.danger }] });
    return d.promise.then(function (v) { return v === true; });
  }

  // ---------------------------------------------------------------- toasts
  // UI.toast('Saved', { kind: 'ok'|'info'|'warn'|'bad', action: { label, onClick }, timeout })
  function toast(message, o) {
    if (typeof o === 'string') o = { kind: o };
    o = o || {};
    var root = document.getElementById('toasts');
    if (!root) return { close: function () {} };
    var kind = o.kind || 'info';
    var el = h('div', { class: 'toast toast-' + kind },
      kind === 'ok' ? icon('check') : kind === 'bad' || kind === 'warn' ? icon('warn') : null,
      h('span', { class: 'toast-msg' }, String(message)));
    var timer = null;
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      el.remove();
    }
    if (o.action) {
      el.appendChild(button(o.action.label, { size: 'sm', onClick: function () { close(); o.action.onClick(); } }));
    }
    el.appendChild(button('Dismiss', { iconOnly: true, icon: 'close', size: 'sm', className: 'toast-close', onClick: close }));
    var ms = o.timeout != null ? o.timeout : (o.action ? 9000 : 4500);
    function arm() { clearTimeout(timer); if (ms > 0) timer = setTimeout(close, ms); }
    el.addEventListener('mouseenter', function () { clearTimeout(timer); });
    el.addEventListener('mouseleave', arm);
    el.addEventListener('focusin', function () { clearTimeout(timer); });
    el.addEventListener('focusout', arm);
    while (root.children.length >= 3) root.removeChild(root.firstChild);
    root.appendChild(el);
    arm();
    return { el: el, close: close };
  }

  // ---------------------------------------------------------------- tabs (APG: automatic activation)
  /* UI.tabs({ label, tabs: [{ id, label, render(panel) }], selected: id, onChange(id) }) -> element
     Panels render the first time they are shown. element.selectTab(id) switches from code. */
  function tabs(o) {
    var wrap = h('div', { class: 'tabs-wrap' });
    var list = h('div', { class: 'tabs', role: 'tablist', 'aria-label': o.label || 'Sections' });
    wrap.appendChild(list);
    var items = (o.tabs || []).map(function (t) {
      var tid = nid('tab');
      var pid = nid('panel');
      var b = h('button', { type: 'button', class: 'tab', role: 'tab', id: tid, 'aria-controls': pid, 'aria-selected': 'false', tabindex: '-1' }, t.label);
      var p = h('div', { class: 'tabpanel', role: 'tabpanel', id: pid, 'aria-labelledby': tid, tabindex: '0', hidden: true });
      list.appendChild(b);
      wrap.appendChild(p);
      return { t: t, b: b, p: p, rendered: false };
    });
    function select(i, focus) {
      if (i < 0 || i >= items.length) return;
      items.forEach(function (it, j) {
        var on = i === j;
        it.b.setAttribute('aria-selected', on ? 'true' : 'false');
        it.b.tabIndex = on ? 0 : -1;
        it.p.hidden = !on;
        if (on && !it.rendered) { it.rendered = true; if (it.t.render) { var r = it.t.render(it.p); if (r && r.nodeType) it.p.appendChild(r); } else if (it.t.content) U.append(it.p, it.t.content); }
      });
      if (focus) items[i].b.focus();
      if (o.onChange) o.onChange(items[i].t.id);
    }
    items.forEach(function (it, i) { it.b.addEventListener('click', function () { select(i, false); }); });
    list.addEventListener('keydown', function (e) {
      var i = items.findIndex(function (it) { return it.b === document.activeElement; });
      if (i < 0) return;
      var n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % items.length;
      else if (e.key === 'ArrowLeft') n = (i - 1 + items.length) % items.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = items.length - 1;
      if (n === null) return;
      e.preventDefault();
      select(n, true);
    });
    var start = Math.max(0, items.findIndex(function (it) { return it.t.id === o.selected; }));
    var silent = o.onChange;
    o.onChange = null;
    select(start, false);
    o.onChange = silent;
    wrap.selectTab = function (id) { select(items.findIndex(function (it) { return it.t.id === id; }), false); };
    return wrap;
  }

  // ---------------------------------------------------------------- accordion
  /* UI.accordion({ items: [{ id, title, meta, open, render(panel) | content }], level: 3, className, onToggle(id, open) })
     Panels render immediately (so printing shows every section), unless o.lazy is true. */
  function accordion(o) {
    var root = h('div', { class: 'acc' + (o.className ? ' ' + o.className : '') });
    (o.items || []).forEach(function (it) {
      var bid = nid('accb');
      var pid = nid('accp');
      var open = !!it.open;
      var btn = h('button', { type: 'button', class: 'acc-btn', id: bid, 'aria-expanded': open ? 'true' : 'false', 'aria-controls': pid },
        icon('chev', 'chev'), h('span', { class: 'acc-title' }, it.title), it.meta ? h('span', { class: 'acc-meta' }, it.meta) : null);
      var panel = h('div', { class: 'acc-panel', id: pid, hidden: !open });
      var rendered = false;
      function fill() {
        if (rendered) return;
        rendered = true;
        if (it.render) { var r = it.render(panel); if (r && r.nodeType) panel.appendChild(r); } else if (it.content) U.append(panel, it.content);
      }
      if (open || !o.lazy) fill();
      btn.addEventListener('click', function () {
        var now = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', now ? 'true' : 'false');
        panel.hidden = !now;
        if (now) fill();
        if (o.onToggle) o.onToggle(it.id, now);
      });
      root.appendChild(h('div', { class: 'acc-item', 'data-id': it.id || null }, h('h' + (o.level || 3), { class: 'acc-head' }, btn), panel));
    });
    return root;
  }

  function announce(text) {
    var a = document.getElementById('announcer');
    if (!a) return;
    a.textContent = '';
    setTimeout(function () { a.textContent = String(text); }, 30);
  }

  var api = { icon: icon, iconMarkup: iconMarkup, ICONS: ICONS, moduleIcon: moduleIcon, motif: motif, badge: badge, button: button, pageHead: pageHead, section: section,
    stat: stat, progressBar: progressBar, progressRing: progressRing, emptyState: emptyState, statusLabel: statusLabel, table: table, field: field,
    switch: switchBtn, segmented: segmented, dialog: dialog, confirm: confirmDialog, toast: toast, tabs: tabs, accordion: accordion, announce: announce, svgFrom: svgFrom, SVGNS: SVGNS };
  return api;
})();

// The renderers and widgets call App.toast(message[, opts]).
App.toast = function (message, opts) { return UI.toast(message, opts); };
