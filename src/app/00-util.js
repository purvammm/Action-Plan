/* Utilities: DOM building, dates (local calendar), ids, formatting. */
(function () {
  'use strict';
  const U = (AOB.util = {});

  /* Build DOM elements without innerHTML for any user or content text. */
  U.h = function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    let value;
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'svg') el.innerHTML = v; // trusted, static icon markup only
        else if (k === 'value') value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (k === 'selected') el.selected = !!v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, String(v));
      }
    }
    appendKids(el, children);
    if (value !== undefined) el.value = value;
    return el;
  };
  function appendKids(el, kids) {
    for (const c of kids) {
      if (c === null || c === undefined || c === false || c === true) continue;
      if (Array.isArray(c)) appendKids(el, c);
      else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
  }
  U.frag = (...kids) => { const f = document.createDocumentFragment(); appendKids(f, kids); return f; };
  /* Like Element.replaceChildren, but skips null/false (replaceChildren would print "null"). */
  U.replace = (el, ...kids) => { while (el.firstChild) el.removeChild(el.firstChild); appendKids(el, kids); return el; };
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  U.clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  U.debounce = (fn, ms) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.flush = (...a) => { clearTimeout(t); fn(...a); }; return d; };
  U.plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  U.avg = (arr) => { const a = arr.filter((x) => typeof x === 'number' && !isNaN(x)); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; };
  U.round1 = (n) => (n === null || n === undefined ? null : Math.round(n * 10) / 10);
  U.pct = (n) => Math.round((n || 0) * 100) + '%';

  /* ----- Local calendar dates as "YYYY-MM-DD" (never via toISOString, which is UTC). ----- */
  const pad = (n) => String(n).padStart(2, '0');
  U.toKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  U.fromKey = (k) => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0); };
  U.isKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(String(k)) && !isNaN(U.fromKey(k).getTime());
  U.todayKey = () => U.toKey(U.now());
  U.now = () => (AOB.__fakeNow ? new Date(AOB.__fakeNow) : new Date());
  U.addDays = (k, n) => { const d = U.fromKey(k); d.setDate(d.getDate() + n); return U.toKey(d); };
  U.diffDays = (a, b) => Math.round((U.fromKey(b) - U.fromKey(a)) / 86400000); // b - a
  U.fmtDate = (k, opts) => U.fromKey(k).toLocaleDateString(undefined, opts || { weekday: 'short', day: 'numeric', month: 'short' });
  U.fmtLong = (k) => U.fromKey(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  U.fmtShort = (k) => U.fromKey(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  U.fmtDateTime = (iso) => { try { return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  U.minutesOfDay = (hhmm) => { const [h, m] = String(hhmm || '00:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  U.nowMinutes = () => { const d = U.now(); return d.getHours() * 60 + d.getMinutes(); };
  U.greeting = () => { const h = U.now().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  U.fmtClock = (secs) => { secs = Math.max(0, Math.round(secs)); const m = Math.floor(secs / 60), s = secs % 60; return m + ':' + pad(s); };

  U.download = (filename, text, type) => {
    const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };

  /* Simple word-based search scoring. */
  U.norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  U.score = (text, words) => { const t = U.norm(text); let s = 0; for (const w of words) { if (!w) continue; const i = t.indexOf(w); if (i < 0) return 0; s += 1 + (i < 60 ? 1 : 0); } return s; };

  /* Highlight search words in text, returning DOM nodes (safe). */
  U.highlight = (text, words) => {
    const str = String(text || '');
    if (!words || !words.length) return str;
    const n = U.norm(str);
    const marks = [];
    for (const w of words) { if (!w) continue; let i = n.indexOf(w); while (i >= 0) { marks.push([i, i + w.length]); i = n.indexOf(w, i + w.length); } }
    if (!marks.length) return str;
    marks.sort((a, b) => a[0] - b[0]);
    const out = []; let pos = 0;
    for (const [a, b] of marks) { if (a < pos) continue; out.push(str.slice(pos, a)); out.push(U.h('mark', null, str.slice(a, b))); pos = b; }
    out.push(str.slice(pos));
    return out;
  };
})();
