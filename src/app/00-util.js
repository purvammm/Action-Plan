// Utilities shared by every screen. All app files are concatenated into one
// IIFE by tools/build.mjs, so top-level consts are shared.

const U = (() => {
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

  // h('div', {class: 'card', on: {click: fn}, 'aria-label': 'x'}, child, 'text', [more])
  function h(tag, attrs, ...children) {
    const el = tag === 'svg' || tag === 'path' || tag === 'circle' || tag === 'g' || tag === 'rect' || tag === 'line' || tag === 'text' || tag === 'polyline'
      ? document.createElementNS('http://www.w3.org/2000/svg', tag)
      : document.createElement(tag);
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
      children.unshift(attrs);
      attrs = null;
    }
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.setAttribute('class', Array.isArray(v) ? v.filter(Boolean).join(' ') : v);
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k === 'value' && 'value' in el) el.value = v;
        else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden' || k === 'open') {
          if (v) el.setAttribute(k, '');
          el[k] = !!v;
        } else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    append(el, children);
    return el;
  }
  function append(el, children) {
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false || c === true) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  // html string -> DocumentFragment (trusted, build-generated content only)
  function frag(html) {
    const t = document.createElement('template');
    t.innerHTML = html || '';
    return t.content;
  }
  const raw = (html, tag = 'div', attrs = {}) => h(tag, { ...attrs, html: html || '' });

  // Light inline Markdown for short strings: `code`, **bold**, *italic*, [text](url).
  function inline(s) {
    let out = '';
    const src = String(s ?? '');
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (ch === '`') {
        let n = 0;
        while (src[i + n] === '`') n++;
        const end = src.indexOf('`'.repeat(n), i + n);
        if (end > -1) {
          let code = src.slice(i + n, end);
          if (n > 1) code = code.replace(/^ | $/g, '');
          out += '<code>' + esc(code) + '</code>';
          i = end + n;
          continue;
        }
      }
      if (ch === '*' && src[i + 1] === '*') {
        const end = src.indexOf('**', i + 2);
        if (end > -1) {
          out += '<strong>' + inline(src.slice(i + 2, end)) + '</strong>';
          i = end + 2;
          continue;
        }
      }
      if (ch === '*' && src[i + 1] && src[i + 1] !== ' ') {
        const end = src.indexOf('*', i + 1);
        if (end > -1 && src[end - 1] !== ' ') {
          out += '<em>' + inline(src.slice(i + 1, end)) + '</em>';
          i = end + 1;
          continue;
        }
      }
      if (ch === '[') {
        const m = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(src.slice(i));
        if (m && /^(https:\/\/|#\/)/.test(m[2])) {
          const ext = m[2].startsWith('https://');
          out += `<a href="${esc(m[2])}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${inline(m[1])}</a>`;
          i += m[0].length;
          continue;
        }
      }
      out += esc(ch);
      i++;
    }
    return out;
  }
  const il = (s, tag = 'span', attrs = {}) => h(tag, { ...attrs, html: inline(s) });
  const plain = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const plainInline = (s) => String(s ?? '').replace(/`+/g, '').replace(/\*\*?/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // ---- dates: local calendar days as 'YYYY-MM-DD'; weekday index Monday = 0
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayISO = () => toISO(new Date());
  const parseISO = (s) => {
    const [y, m, d] = String(s).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12);
  };
  const addDays = (iso, n) => {
    const d = parseISO(iso);
    d.setDate(d.getDate() + n);
    return toISO(d);
  };
  const dow = (iso) => (parseISO(iso).getDay() + 6) % 7;
  const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  function fmtDate(iso, style = 'medium') {
    if (!iso) return '';
    const d = parseISO(iso);
    if (style === 'short') return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
    if (style === 'long') return `${DAYS[dow(iso)]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
  }
  const fmtMin = (m) => {
    m = Math.round(m || 0);
    if (m < 60) return `${m} min`;
    const hh = Math.floor(m / 60),
      mm = m % 60;
    return mm ? `${hh} h ${mm} min` : `${hh} h`;
  };
  const fmtHours = (m) => `${(Math.round(((m || 0) / 60) * 10) / 10).toLocaleString('en-GB')} h`;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  function debounce(fn, ms) {
    let t;
    const d = (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
    d.flush = (...a) => {
      clearTimeout(t);
      fn(...a);
    };
    return d;
  }
  let _uid = 0;
  const uid = (p = 'u') => `${p}-${Date.now().toString(36)}-${(++_uid).toString(36)}`;
  const slug = (s) =>
    String(s)
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[`'"’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  function download(name, mime, data) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name, class: 'sr-only' });
    document.body.append(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = h('textarea', { class: 'sr-only', 'aria-hidden': 'true' });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {}
      ta.remove();
      return ok;
    }
  }
  // Deterministic pseudo-random generator and shuffle (mulberry32)
  function rng(seed) {
    let a = typeof seed === 'number' ? seed : hash(String(seed));
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  }
  function shuffle(arr, seed) {
    const a = [...arr];
    const r = rng(seed ?? Date.now());
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reducedMotion = () => {
    const m = document.documentElement.dataset.motion;
    if (m === 'reduce') return true;
    if (m === 'full') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  return { esc, h, append, frag, raw, inline, il, plain, plainInline, toISO, todayISO, parseISO, addDays, dow, diffDays, fmtDate, fmtMin, fmtHours, pct, debounce, uid, slug, download, copyText, rng, hash, shuffle, clamp, plural, $, $$, reducedMotion, MONTHS, DAYS };
})();
const h = U.h;
