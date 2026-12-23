/* Small DOM and date helpers used everywhere (global U). No dependencies. */
var U = (function () {
  'use strict';
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

  // h('button', { class: 'btn', onclick: fn, 'aria-label': 'x' }, 'text', childNode, [more])
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'dataset') Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; });
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, String(v));
      });
    }
    for (var i = 2; i < arguments.length; i += 1) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // Dates are local calendar dates in YYYY-MM-DD form.
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
  var DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  function dayKey(s) { return DAY_KEYS[parseYmd(s).getDay()]; }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MON = MONTHS.map(function (m) { return m.slice(0, 3); });
  var WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function fmtDate(s, opts) {
    if (!s) return '';
    var d = parseYmd(s);
    opts = opts || {};
    var t = d.getDate() + ' ' + (opts.long ? MONTHS[d.getMonth()] : MON[d.getMonth()]);
    if (opts.year !== false) t += ' ' + d.getFullYear();
    if (opts.weekday) t = WD[d.getDay()].slice(0, opts.long ? 9 : 3) + ' ' + t;
    return t;
  }
  function fmtMinutes(m) { m = Math.round(m || 0); if (m < 60) return m + ' min'; var hh = Math.floor(m / 60); var mm = m % 60; return hh + ' h' + (mm ? ' ' + mm + ' min' : ''); }
  function debounce(fn, ms) { var t; return function () { var a = arguments; var self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); }; }
  function uid(prefix) { return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
  function shuffle(arr, seed) {
    var a = arr.slice();
    var s = seed || Math.floor(Math.random() * 1e9);
    function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }
    for (var i = a.length - 1; i > 0; i -= 1) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function download(name, data, type) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: name, style: 'display:none' });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = h('textarea', { style: 'position:fixed;left:-9999px;top:0', 'aria-hidden': 'true' });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy failed')); } catch (e) { reject(e); }
      ta.remove();
    });
  }
  // ---- additions for the app shell (all exports above are unchanged) ----
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  // plural(1, 'lesson') -> '1 lesson'; plural(3, 'entry', 'entries') -> '3 entries'
  function plural(n, one, many) { return fmtNum(n) + ' ' + (n === 1 ? one : (many || one + 's')); }
  function fmtNum(n) { return typeof n === 'number' && isFinite(n) ? n.toLocaleString('en-GB') : String(n); }
  function pct(x, digits) { return x == null || !isFinite(x) ? '–' : (Math.round(x * 100 * Math.pow(10, digits || 0)) / Math.pow(10, digits || 0)) + '%'; }
  // 'today', 'tomorrow', 'yesterday', 'in 3 days', '4 days ago' (from date a to date b)
  function relDays(from, to) {
    var d = daysBetween(from, to);
    if (d === 0) return 'today';
    if (d === 1) return 'tomorrow';
    if (d === -1) return 'yesterday';
    return d > 0 ? 'in ' + d + ' days' : (-d) + ' days ago';
  }
  function nowIso() { return new Date().toISOString(); }
  // True when a key event comes from a text field, so global shortcuts leave typing alone.
  function isTyping(el) {
    if (!el || !el.tagName) return false;
    var t = el.tagName;
    if (t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable) return true;
    if (t !== 'INPUT') return false;
    return !/^(checkbox|radio|button|submit|reset|range|color|file)$/i.test(el.type || 'text');
  }
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), summary';
  function focusables(root) {
    return $$(FOCUSABLE, root).filter(function (el) { return !el.hidden && el.getClientRects().length > 0 && !el.closest('[hidden], [inert]'); });
  }
  // Plain text from Markdown when the renderer (MD.text) is not loaded.
  function stripMd(md) {
    if (typeof MD !== 'undefined' && MD && typeof MD.text === 'function') { try { return MD.text(md); } catch (e) { /* fall back */ } }
    return String(md == null ? '' : md).replace(/```[\s\S]*?```/g, ' ').replace(/\{\{(?:kbd|term|fact|lesson):([^}]*)\}\}/g, '$1')
      .replace(/\{\{[^}]*\}\}/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>|]/g, '').replace(/\s+/g, ' ').trim();
  }
  function once(fn) { var done = false; var r; return function () { if (!done) { done = true; r = fn.apply(this, arguments); } return r; }; }
  // A short weekday-and-date label: 'Wed 23 Dec' (year added when it differs from `refYear`).
  function fmtDay(s, refYear) { if (!s) return ''; var y = +String(s).slice(0, 4); return fmtDate(s, { weekday: true, year: refYear != null && y !== refYear }); }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'x'; }
  // Calls fn on Enter or Space (for elements that act like buttons).
  function onActivate(el, fn) {
    el.addEventListener('click', fn);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
  }

  return { esc: esc, h: h, append: append, $: $, $$: $$, ymd: ymd, parseYmd: parseYmd, addDays: addDays, daysBetween: daysBetween, dayKey: dayKey,
    fmtDate: fmtDate, fmtMinutes: fmtMinutes, debounce: debounce, uid: uid, shuffle: shuffle, download: download, copyText: copyText, MONTHS: MONTHS, DAY_KEYS: DAY_KEYS,
    clamp: clamp, plural: plural, fmtNum: fmtNum, pct: pct, relDays: relDays, nowIso: nowIso, isTyping: isTyping, focusables: focusables, stripMd: stripMd,
    once: once, fmtDay: fmtDay, slug: slug, onActivate: onActivate, WEEKDAYS: WD };
})();
