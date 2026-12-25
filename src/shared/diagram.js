/* SDDiagram: diagram specs (docs/DIAGRAMS.md) to inline SVG strings.
   Pure and deterministic: no DOM, no randomness, no clocks; the same spec and width give the same string.
   Runs as a classic script in the page and in Node (import the file for its side effect, then read
   globalThis.SDDiagram). Colours come only from the --d-* theme variables, through classes defined in a
   small <style> inside each SVG; every var() has a light-theme fallback so exported SVG files still render.
   Layout works in CSS pixels for the width it is given, so text keeps its nominal size (12 px and up);
   when a diagram cannot fit, it is shrunk down to an 11 px text floor at most, and the SVG carries
   data-min-width so the page can scroll it sideways instead. */
(function (root) {
  'use strict';

  // ================================================================== basics
  const KINDS = ['arch', 'seq', 'state', 'class', 'bars', 'timeline', 'grid', 'ring', 'stack', 'tree', 'raw'];
  const TONES = ['default', 'accent', 'muted', 'hot', 'ok', 'warn'];
  const TONE_VAR = { accent: '--d-accent', muted: '--d-muted', hot: '--d-hot', ok: '--d-ok', warn: '--d-warn' };
  const LIGHT = {
    '--d-ink': '#0f172a', '--d-line': '#475569', '--d-fill': '#ffffff', '--d-fill-2': '#f1f5f9', '--d-accent': '#1d4ed8',
    '--d-muted': '#64748b', '--d-hot': '#b91c1c', '--d-ok': '#15803d', '--d-warn': '#b45309', '--d-region': '#eff6ff',
  };
  const FLOOR = 11;           // minimum effective text size in CSS px
  const FS = { label: 13.5, sub: 12, edge: 12, small: 12, note: 12, title: 15, mono: 12, group: 12 };
  const LH = { label: 17, sub: 15, edge: 15, note: 15.5, mono: 16 };

  const isObj = (x) => x != null && typeof x === 'object' && !Array.isArray(x);
  const isArr = Array.isArray;
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const isInt = (x) => Number.isInteger(x);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const str = (x) => (x == null ? '' : String(x));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return str(s).replace(/[&<>"']/g, (c) => ESC[c]); }
  /** Number for SVG output: 0.1 px precision, no "-0". */
  function f(n) { const r = Math.round(n * 10) / 10; return r === 0 || Object.is(r, -0) ? '0' : String(r); }
  function safeId(s) { return str(s).replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'diagram'; }
  const toneOf = (t) => (t && TONE_VAR[t] ? t : 'default');
  function cv(name) { return `var(${name},${LIGHT[name]})`; }

  // ================================================================== text measurement
  // Advance widths in 1/500 em (two base-36 digits per character): the per-character maximum of
  // Noto Sans, Inter (close to SF Pro), Roboto, Open Sans, Ubuntu and Selawik (Segoe UI metrics),
  // measured in Chromium at 400, 600 and 700. Kerning is ignored, so estimates run a little wide.
  const EXT = '–—‘’“”•…·×÷±≈≠≤≥→←↑↓↔⇒⇐⇄µ₹€£¥°²³½¼¾∞√∑ΔλπσΩ✓✗✕★⚠©®™§«»′″∈∪∩⌘│─ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝßàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿıŁłŒœŠšŽžőűĀāēīōū¡¿⁄∕';
  const WT = [
    '3t3y5t9a8jbxb43j4r4u7o9i3q5z3q5r8j7y7y8c8l81847y83843q3q9i9i9i7adj9891a1a5827pa5ab4q7o8t7icmakav8sav8s8j8ha694d78z8y8j4l5q4l9i6u587t8k7a8k7u5d8k8l3l3l7f3td08l8f8k8k5r765l8l74ax7d746w5d7o5d9i94dw3a3a5t5t6ydu3q9i9i9i8q8q8q8qcucub6b6i7cucu8d8o7y8t837y5y5d5lcycld8ea8d8r9t81938jawbtbt8de3e1cdcdar8j7a7a385o8d8d8ddh8d8d989898989898dga1828282824q4q4q4qakavavavavavava6a6a6a68y8s7t7t7t7t7t7tc47a7u7u7u7u3l3l3l3l8l8f8f8f8f8f8f8l8l8l8l74743l7u40dtd68j768j6w8f8l987t7u3l8f8l3y7a6c8d',
    '3u4d6h9q8wcrbl3s4y4y7m9q3w643y638v7y858j8y888f7y8e8f3w3w9q9q9q7pdua19ca3a98f7za7ai557r9i7ud1b1az8yaz9a8w8qaea1dn9g9d8q5663569q6y4m868p7k8p845v8p8x4141864ede8x8j8p8p6475668x7nbj7s7m725v7o5v9q8udw3r3r6c6c6adw429q9q9q8z8z8z8zcxcxbwbwiacxcx8d8z7y928d7y605h5nd9d1dhej8s9fa3879w8wawbwbw8de6e1cdc8bv8p8b8b3u6o8d8d8dd98d8da1a1a1a1a1a1dwa38f8f8f8f55555555b1azazazazazazaeaeaeae9d9h868686868686ch7k84848484414141418x8j8j8j8j8j8j8x8x8x8x7m7m418952e3df8w758q728j8xa18684418j8x4d7p688d',
    '3u4k6v9q92d1bt4355557l9u3z67416691808c8m958c8l808j8l3z3z9u9u9u7we0a19ca3aa8g83a8an5f7t9j7vdbbbb28zb29a928uaia1dz9p9l8t5663569u6y518e8t7q8t885v8t9549498m4edn958m8t8t6b7866957xbw817x7a647o649u8rdw41416v6v5ydw479u9u9u94949494cycyc9c9ibcycy8d967y978h80625m5odfd8dmel909ya68kae94axbxbx8de7e1cec5bv8q8l8l487a8d8d8dd58d8da1a1a1a1a1a1e4a38g8g8g8g5f5f5f5fbbb2b2b2b2b2b2aiaiaiai9l9w8e8e8e8e8e8ecr7q8888888849494949958m8m8m8m8m8m959595957x7x498b52eadl92788t7a8m95a18e88498m954k7w678d',
  ];
  const WIDTHS = (() => {
    const chars = [];
    for (let c = 32; c < 127; c++) chars.push(String.fromCharCode(c));
    for (const ch of EXT) chars.push(ch);
    const m = new Map();
    chars.forEach((ch, i) => m.set(ch, WT.map((t) => parseInt(t.substr(i * 2, 2), 36) / 500)));
    return m;
  })();
  function charEm(ch, wi) {
    const e = WIDTHS.get(ch);
    if (e) return e[wi];
    const cp = ch.codePointAt(0);
    if ((cp >= 0x300 && cp < 0x370) || cp === 0x200b || cp === 0xfe0f) return 0;      // combining marks, ZWSP, VS16
    if (cp >= 0x1f000) return 1.25;                                                    // emoji
    if ((cp >= 0x1100 && cp < 0x1200) || (cp >= 0x2e80 && cp < 0xa500) || (cp >= 0xac00 && cp < 0xd7a4) || (cp >= 0xf900 && cp < 0xfb00) || (cp >= 0xff00 && cp < 0xff61)) return 1.02;
    if (cp >= 0x900 && cp < 0xe00) return 0.66;                                        // Indic scripts
    return [0.64, 0.67, 0.69][wi];
  }
  /** Estimated width in px of text in the system UI font (slightly pessimistic, deterministic). */
  function measure(text, size, weight) {
    const s = str(text);
    const px = isNum(size) && size > 0 ? size : FS.label;
    const w = isNum(Number(weight)) ? Number(weight) : (weight === 'bold' ? 700 : 400);
    // Weight → mix of the 400/600/700 tables.
    let a, b, t;
    if (w <= 400) { a = 0; b = 0; t = 0; } else if (w < 600) { a = 0; b = 1; t = (w - 400) / 200; } else if (w < 700) { a = 1; b = 2; t = (w - 600) / 100; } else { a = 2; b = 2; t = 0; }
    let em = 0;
    for (const ch of s) em += charEm(ch, a) * (1 - t) + charEm(ch, b) * t;
    if (w > 700) em *= 1 + Math.min(0.06, (w - 700) / 3000);
    return em * px;
  }
  const MONO_EM = 0.61;
  function measureMono(text, size) {
    let em = 0;
    for (const ch of str(text)) {
      const cp = ch.codePointAt(0);
      em += cp < 0x2e80 ? ((cp >= 0x300 && cp < 0x370) ? 0 : MONO_EM) : (cp >= 0x1f000 ? 1.25 : 1.02);
    }
    return em * (size || FS.mono);
  }
  const mw = (t, size, weight, mono) => (mono ? measureMono(t, size) : measure(t, size, weight));

  // ================================================================== wrapping
  /** Splits on real newlines and on a literal backslash-n (YAML plain scalars keep "\n" as two characters). */
  function paragraphs(text) { return str(text).replace(/\r/g, '').split(/\n|\\n/).map((s) => s.replace(/\s+/g, ' ').trim()); }
  function splitLong(word, maxW, size, weight, mono) {
    // Breaks an over-long token after "/", "-", "_", ".", "," or ":" where possible, else between characters.
    const parts = [];
    let cur = '';
    for (const ch of word) { cur += ch; if ('/-_.,:'.includes(ch)) { parts.push(cur); cur = ''; } }
    if (cur) parts.push(cur);
    const out = [];
    let line = '';
    for (const p of parts) {
      if (line && mw(line + p, size, weight, mono) > maxW) { out.push(line); line = p; } else line += p;
    }
    if (line) out.push(line);
    const fin = [];
    for (const p of out) {
      if (mw(p, size, weight, mono) <= maxW) { fin.push(p); continue; }
      let c = '';
      for (const ch of p) { if (c && mw(c + ch, size, weight, mono) > maxW) { fin.push(c); c = ch; } else c += ch; }
      if (c) fin.push(c);
    }
    return fin;
  }
  function greedy(ws, maxW, size, weight, mono) {
    const lines = [];
    let cur = '';
    for (const w of ws) {
      const t = cur ? `${cur} ${w}` : w;
      if (!cur || mw(t, size, weight, mono) <= maxW) cur = t;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  /** Best split of words into two lines (smallest widest line). */
  function balanced2(ws, size, weight, mono) {
    let best = null;
    for (let i = 1; i < ws.length; i++) {
      const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' ');
      const w = Math.max(mw(a, size, weight, mono), mw(b, size, weight, mono));
      if (!best || w < best.w - 0.01) best = { lines: [a, b], w };
    }
    return best;
  }
  /**
   * Lays text out in at most maxLines lines. A line longer than prefW is wrapped (two lines are balanced);
   * lines may grow to maxW. Forced breaks (\n) are kept. Returns { lines, w, fits }: fits is false when the
   * text needs more than maxLines lines or a line wider than maxW.
   */
  function wrapText(text, o) {
    const size = o.size, weight = o.weight || 400, mono = !!o.mono;
    const maxLines = o.maxLines || 2, maxW = o.maxW || 1e9, prefW = Math.min(o.prefW || maxW, maxW);
    const W = (t) => mw(t, size, weight, mono);
    const paras = paragraphs(text);
    const lines = [];
    let fits = true;
    paras.forEach((p, pi) => {
      const room = Math.max(1, maxLines - lines.length - (paras.length - pi - 1));
      if (!p) { lines.push(''); return; }
      const w1 = W(p);
      if (w1 <= prefW) { lines.push(p); return; }
      let ws = p.split(' ').filter(Boolean);
      if (ws.some((w) => W(w) > maxW)) ws = ws.flatMap((w) => (W(w) > maxW ? splitLong(w, maxW, size, weight, mono) : [w]));
      if (room === 1 || ws.length === 1) {
        if (w1 <= maxW) { lines.push(p); return; }
        const gm = greedy(ws, maxW, size, weight, mono);
        lines.push(...gm);
        if (gm.length > room) fits = false;
        return;
      }
      const gp = greedy(ws, prefW, size, weight, mono);
      if (gp.length <= 2) {
        const b = balanced2(ws, size, weight, mono);
        if (b.w <= maxW) { lines.push(...b.lines); return; }
      }
      if (gp.length <= room) { lines.push(...gp); return; }
      const gm = greedy(ws, maxW, size, weight, mono);
      const use = gm.length === 2 ? balanced2(ws, size, weight, mono).lines : gm;
      lines.push(...use);
      if (use.length > room) fits = false;
    });
    if (lines.length > maxLines) fits = false;
    const w = lines.length ? Math.max(...lines.map(W)) : 0;
    if (w > maxW + 0.5) fits = false;
    return { lines, w, fits };
  }

  // ================================================================== SVG helpers
  function attrs(o) {
    let s = '';
    for (const k in o) {
      const v = o[k];
      if (v == null || v === false || v === '') continue;
      s += ` ${k}="${typeof v === 'number' ? f(v) : esc(v)}"`;
    }
    return s;
  }
  const el = (tag, o, inner) => (inner == null ? `<${tag}${attrs(o)}/>` : `<${tag}${attrs(o)}>${inner}</${tag}>`);
  const g = (cls, inner, extra) => (inner ? `<g${attrs(Object.assign({ class: cls }, extra || {}))}>${inner}</g>` : '');
  /** One line of text; y is the vertical centre of the line. */
  function txt(x, cy, s, o) {
    const size = o.size || FS.label;
    return `<text${attrs({ x, y: cy + size * 0.35, 'font-size': size, 'font-weight': o.weight && o.weight !== 400 ? o.weight : null, 'text-anchor': o.anchor && o.anchor !== 'start' ? o.anchor : null, class: o.cls || 'd-t', 'font-style': o.italic ? 'italic' : null })}>${esc(s)}</text>`;
  }
  /** Lines centred on (cx, cy) with a line height. */
  function block(cx, cy, lines, o) {
    const lh = o.lh || (o.size || FS.label) * 1.25;
    const top = cy - ((lines.length - 1) * lh) / 2;
    return lines.map((l, i) => txt(cx, top + i * lh, l, o)).join('');
  }
  function pathD(pts) { return pts.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join(''); }
  /** Orthogonal polyline with rounded corners. */
  function roundedPath(pts, r) {
    if (pts.length < 3) return pathD(pts);
    let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
      const rr = Math.min(r, l1 / 2, l2 / 2);
      if (rr < 0.5) { d += `L${f(b.x)} ${f(b.y)}`; continue; }
      const p1 = { x: b.x + ((a.x - b.x) / l1) * rr, y: b.y + ((a.y - b.y) / l1) * rr };
      const p2 = { x: b.x + ((c.x - b.x) / l2) * rr, y: b.y + ((c.y - b.y) / l2) * rr };
      d += `L${f(p1.x)} ${f(p1.y)}Q${f(b.x)} ${f(b.y)} ${f(p2.x)} ${f(p2.y)}`;
    }
    const z = pts[pts.length - 1];
    return `${d}L${f(z.x)} ${f(z.y)}`;
  }
  const rectsHit = (a, b, m) => a.x < b.x + b.w + (m || 0) && b.x < a.x + a.w + (m || 0) && a.y < b.y + b.h + (m || 0) && b.y < a.y + a.h + (m || 0);
  const inflate = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });
  /** Does the axis-aligned or sloped segment p→q cross the rectangle r? (Liang–Barsky clipping.) */
  function segHitsRect(p, q, r) {
    let t0 = 0, t1 = 1;
    const dx = q.x - p.x, dy = q.y - p.y;
    const tests = [[-dx, p.x - r.x], [dx, r.x + r.w - p.x], [-dy, p.y - r.y], [dy, r.y + r.h - p.y]];
    for (const [pp, qq] of tests) {
      if (Math.abs(pp) < 1e-9) { if (qq < 0) return false; continue; }
      const t = qq / pp;
      if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return t1 - t0 > 1e-6;
  }
  function segsCross(a, b, c, d) {
    const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
    return ((d1 > 0.01 && d2 < -0.01) || (d1 < -0.01 && d2 > 0.01)) && ((d3 > 0.01 && d4 < -0.01) || (d3 < -0.01 && d4 > 0.01));
  }
  function polyLen(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return l; }
  /** Point and direction at distance t along a polyline. */
  function pointAt(pts, t) {
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + l >= t || i === pts.length - 1) {
        const u = l ? clamp((t - acc) / l, 0, 1) : 0;
        return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, dx: l ? (b.x - a.x) / l : 1, dy: l ? (b.y - a.y) / l : 0, seg: i - 1 };
      }
      acc += l;
    }
    return { x: pts[0].x, y: pts[0].y, dx: 1, dy: 0, seg: 0 };
  }
  function simplify(pts) {
    const out = [];
    for (const p of pts) {
      const last = out[out.length - 1];
      if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) continue;
      out.push({ x: p.x, y: p.y });
    }
    // drop collinear middle points
    for (let i = out.length - 2; i >= 1; i--) {
      const a = out[i - 1], b = out[i], c = out[i + 1];
      if ((Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - c.x) < 0.01) || (Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - c.y) < 0.01)) {
        const back = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
        if (back >= 0) out.splice(i, 1);
      }
    }
    return out;
  }
  function bboxOf(rects) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rects) { if (!r) continue; x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
    return x0 === Infinity ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // ================================================================== style and defs
  const C = (n) => cv(n);
  const TC = (fallbackVar) => `var(--sdd-c,${C(fallbackVar)})`;
  function styleCss() {
    const tones = Object.keys(TONE_VAR).map((t) => `.d-tone-${t}{--sdd-c:${C(TONE_VAR[t])}}`).join('');
    return [
      `.sdd{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;fill:${C('--d-ink')}}`,
      `.sdd text{stroke:none}`,
      `.d-t,.d-text{fill:${C('--d-ink')}}`, `.d-m,.d-muted{fill:${C('--d-muted')}}`, `.d-line{stroke:${C('--d-line')}}`,
      `.d-a{fill:${C('--d-accent')}}`, `.d-tc{fill:${TC('--d-ink')}}`, `.d-tm{fill:${TC('--d-muted')}}`,
      `.d-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace}`,
      `.d-n{fill:${C('--d-fill')};stroke:${TC('--d-line')};stroke-width:1.5}`,
      `.d-n2{fill:${C('--d-fill-2')};stroke:${TC('--d-line')};stroke-width:1.5}`,
      `.d-bg{fill:${C('--d-fill')}}`, `.d-bg2{fill:${C('--d-fill-2')}}`,
      `.d-s{fill:none;stroke:${TC('--d-line')};stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}`,
      `.d-sf{fill:${C('--d-fill')};stroke:${TC('--d-line')};stroke-width:1.5;stroke-linejoin:round}`,
      `.d-f{fill:${TC('--d-line')}}`, `.d-fa{fill:${TC('--d-accent')}}`,
      `.d-tint{fill:${TC('--d-accent')};fill-opacity:.1}`, `.d-tint2{fill:${TC('--d-accent')};fill-opacity:.2}`,
      `.d-tintw{fill:${C('--d-warn')};fill-opacity:.12}`, `.d-tint3{fill:${TC('--d-accent')};fill-opacity:.05}`,
      `.d-ic{fill:none;stroke:${TC('--d-line')};stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round}`,
      `.d-ib{fill:${C('--d-fill')};stroke:${TC('--d-line')};stroke-width:1.2}`,
      `.d-grp{fill:${C('--d-region')};stroke:${TC('--d-accent')};stroke-opacity:.45;stroke-width:1}`,
      `.d-grp-t{fill:${TC('--d-accent')}}`,
      `.d-dash{stroke-dasharray:6 4}`, `.d-dash2{stroke-dasharray:3.5 3}`, `.d-dot{stroke-dasharray:1.5 3}`,
      `.d-thin{stroke-width:1.15}`, `.d-bold{stroke-width:2.25}`,
      `.d-halo{fill:none;stroke:${TC('--d-hot')};stroke-width:1.5;stroke-dasharray:4 3}`,
      `.d-life{fill:none;stroke:${C('--d-muted')};stroke-width:1;stroke-dasharray:4 4}`,
      `.d-grid-l{fill:none;stroke:${C('--d-accent')};stroke-opacity:.07;stroke-width:1}`,
      `.d-axis{fill:none;stroke:${C('--d-muted')};stroke-width:1}`, `.d-gl{fill:none;stroke:${C('--d-muted')};stroke-opacity:.25;stroke-width:1}`,
      `.d-step{fill:${C('--d-accent')}}`, `.d-step-t{fill:${C('--d-fill')}}`,
      `.d-mk{fill:${TC('--d-hot')}}`, `.d-mk-t{fill:${C('--d-fill')}}`,
      `.d-mk-s{fill:none;stroke:${C('--d-fill')};stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}`,
      `.d-ink-f{fill:${C('--d-ink')}}`, `.d-nofill{fill:none}`,
      `.d-note0{fill:${C('--d-fill-2')}}`, `.d-note-o{stroke:${TC('--d-line')};stroke-opacity:.6;stroke-width:1}`,
      `.d-pill-mark{fill:${C('--d-fill')};stroke:${TC('--d-hot')};stroke-width:1;stroke-dasharray:3 2}`,
      `.d-mark-l{fill:none;stroke:${C('--d-accent')};stroke-width:1.2;stroke-dasharray:5 4}`,
      `.d-mark-p{fill:${C('--d-fill')};stroke:${C('--d-accent')};stroke-width:1}`,
      `.d-cell0{fill:none;stroke:${C('--d-muted')};stroke-opacity:.45;stroke-width:1;stroke-dasharray:3 3}`,
      `.d-arc{fill:none;stroke:${TC('--d-accent')};stroke-width:11;stroke-opacity:.38;stroke-linecap:butt}`,
      `.d-ringnode{fill:${TC('--d-accent')};stroke:${C('--d-fill')};stroke-width:2.5}`,
      `.d-swatch{fill:${TC('--d-accent')};fill-opacity:.35;stroke:${TC('--d-accent')};stroke-width:1.2}`,
      `.d-bar{fill:${C('--d-accent')};fill-opacity:.2;stroke:${C('--d-accent')};stroke-width:1.2}`,
      `.d-bar-a{fill:${C('--d-accent')}}`, `.d-bar-m{fill:${C('--d-muted')};fill-opacity:.3;stroke:${C('--d-muted')};stroke-width:1}`,
      `.d-bar-s{fill:${TC('--d-accent')}}`, `.d-bar-t{fill:${C('--d-fill')}}`,
      `.d-hatch{stroke:${C('--d-fill')};stroke-width:2;stroke-opacity:.7}`,
      `.d-frame{fill:none;stroke:${TC('--d-line')};stroke-width:1.2}`, `.d-frame-tag{fill:${C('--d-fill-2')};stroke:${TC('--d-line')};stroke-width:1.2}`,
      tones,
      `.d-tone-muted .d-lbl{fill:${C('--d-muted')}}`,
      `.d-tone-accent>.d-n,.d-tone-accent>.d-sf,.d-tone-accent>.d-n2,.d-tone-hot>.d-n,.d-tone-hot>.d-sf,.d-tone-hot>.d-n2{stroke-width:2}`,
    ].join('');
  }
  let STYLE_CACHE = null;
  const style = () => (STYLE_CACHE || (STYLE_CACHE = `<style>${styleCss()}</style>`));

  // ================================================================== node types (canvas palette) and shapes
  const NODE_TYPES = {
    client: { name: 'Client', desc: 'A phone, browser or other device that calls the system.', group: 'People and devices' },
    user: { name: 'User', desc: 'A person using the product.', group: 'People and devices' },
    dns: { name: 'DNS', desc: 'Resolves names to IP addresses.', group: 'Edge' },
    cdn: { name: 'CDN', desc: 'Edge servers that cache content close to users.', group: 'Edge' },
    lb: { name: 'Load balancer', desc: 'Spreads requests across healthy servers.', group: 'Edge' },
    gateway: { name: 'API gateway', desc: 'One entry point for routing, authentication and rate limits.', group: 'Edge' },
    service: { name: 'Service', desc: 'An application service, usually stateless.', group: 'Compute' },
    worker: { name: 'Worker', desc: 'Processes jobs or messages in the background.', group: 'Compute' },
    scheduler: { name: 'Scheduler', desc: 'Starts jobs at set times: cron and delayed tasks.', group: 'Compute' },
    cache: { name: 'Cache', desc: 'An in-memory store for hot data, such as Valkey.', group: 'Data' },
    db: { name: 'Database', desc: 'The durable store of record, such as PostgreSQL.', group: 'Data' },
    objstore: { name: 'Object store', desc: 'Files and blobs stored by key, such as S3-compatible storage.', group: 'Data' },
    search: { name: 'Search index', desc: 'Full-text or vector search, such as OpenSearch.', group: 'Data' },
    queue: { name: 'Queue', desc: 'Holds messages until a consumer takes them.', group: 'Messaging' },
    log: { name: 'Log', desc: 'An append-only stream that consumers replay by offset, such as Kafka.', group: 'Messaging' },
    external: { name: 'External service', desc: 'A third party outside your control: a bank, APNs, an SMS provider.', group: 'Other' },
    box: { name: 'Box', desc: 'A generic component.', group: 'Other' },
    note: { name: 'Note', desc: 'A sticky note for an assumption or a remark.', group: 'Other' },
  };
  const ICON_OF = { dns: 'globe', search: 'search', worker: 'gear', scheduler: 'clock', gateway: 'shield', cache: 'bolt' };

  // Small glyphs drawn in a 20 × 20 box centred on (x, y).
  function glyph(name, x, y, cls) {
    const c = cls || 'd-ic';
    const P = (d) => `<path d="${d}" class="${c}"/>`;
    const t = (dx, dy) => `${f(x + dx)} ${f(y + dy)}`;
    switch (name) {
      case 'globe': return `<circle cx="${f(x)}" cy="${f(y)}" r="5.6" class="${c}"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="2.4" ry="5.6" class="${c}"/>${P(`M${t(-5.6, 0)}H${f(x + 5.6)}`)}`;
      case 'search': return `<circle cx="${f(x - 1.2)}" cy="${f(y - 1.2)}" r="3.6" class="${c}"/>${P(`M${t(1.5, 1.5)}L${t(5, 5)}`)}`;
      case 'clock': return `<circle cx="${f(x)}" cy="${f(y)}" r="5.6" class="${c}"/>${P(`M${t(0, -3.4)}V${f(y)}L${t(2.6, 1.6)}`)}`;
      case 'shield': return P(`M${t(0, -6)}L${t(5, -4)}V${f(y + 0.6)}C${t(5, 3.6)} ${t(2.6, 5.2)} ${t(0, 6.2)}C${t(-2.6, 5.2)} ${t(-5, 3.6)} ${t(-5, 0.6)}V${f(y - 4)}Z`) + P(`M${t(-2.2, 0.2)}L${t(-0.5, 2)}L${t(2.6, -1.6)}`);
      case 'gear': {
        let d = '';
        for (let i = 0; i < 8; i++) {
          const a0 = (i * Math.PI) / 4;
          const pts = [[a0 - 0.2, 6], [a0 + 0.2, 6], [a0 + 0.36, 4.4], [a0 + Math.PI / 4 - 0.36, 4.4]];
          for (const [a, r] of pts) d += `${d ? 'L' : 'M'}${f(x + Math.sin(a) * r)} ${f(y - Math.cos(a) * r)}`;
        }
        return `${P(`${d}Z`)}<circle cx="${f(x)}" cy="${f(y)}" r="1.9" class="${c}"/>`;
      }
      case 'bolt': return `<path d="M${t(1.4, -6.5)}L${t(-3.8, 0.8)}H${f(x - 0.4)}L${t(-1.4, 6.5)}L${t(3.8, -0.8)}H${f(x + 0.4)}Z" class="d-fa"/>`;
      case 'check': return P(`M${t(-3, 0.2)}L${t(-0.8, 2.6)}L${t(3.2, -2.4)}`);
      default: return '';
    }
  }

  // Each shape: pad (text insets), size(tw, th) → { w, h }, ay(w, h) (anchor: where east/west edges attach),
  // text(b) → { cx, cy, w } (text centre and available width), draw(b) → SVG, port(b, side, off) → point.
  const RP = (b, side, off) => {
    switch (side) {
      case 'n': return { x: b.x + b.w / 2 + off, y: b.y };
      case 's': return { x: b.x + b.w / 2 + off, y: b.y + b.h };
      case 'e': return { x: b.x + b.w, y: b.y + b.ay + off };
      default: return { x: b.x, y: b.y + b.ay + off };
    }
  };
  const rectRange = (r) => (b, side) => (side === 'n' || side === 's' ? [-b.w / 2 + r + 3, b.w / 2 - r - 3] : [-b.ay + r + 3, b.h - b.ay - r - 3]);
  function rectShape(r, px, py, cls, extraW) {
    const ew = extraW || 0;
    return {
      size: (tw, th) => ({ w: tw + 2 * px + ew, h: th + 2 * py }),
      ay: (w, h) => h / 2,
      text: (b) => ({ cx: b.x + (b.w - ew) / 2, cy: b.y + b.h / 2, w: b.w - 2 * px - ew }),
      draw: (b) => el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: r, class: cls }),
      port: RP,
      range: rectRange(r),
    };
  }
  function cylinder(tinted) {
    const RY = (w) => clamp(w * 0.075, 5, 8);
    return {
      size: (tw, th) => { const w = tw + 28; return { w, h: th + 20 + 2 * RY(w) }; },
      ay: (w, h) => (h + RY(w)) / 2,
      text: (b) => { const ry = RY(b.w); return { cx: b.x + b.w / 2, cy: b.y + (b.h + ry) / 2, w: b.w - 24 }; },
      draw: (b) => {
        const ry = RY(b.w), rx = b.w / 2, x = b.x, y = b.y, w = b.w, h = b.h;
        const body = `M${f(x)} ${f(y + ry)}V${f(y + h - ry)}A${f(rx)} ${f(ry)} 0 0 0 ${f(x + w)} ${f(y + h - ry)}V${f(y + ry)}`;
        const fillD = `M${f(x)} ${f(y + ry)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + w)} ${f(y + ry)}V${f(y + h - ry)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x)} ${f(y + h - ry)}Z`;
        let s = `<path d="${fillD}" class="d-bg"/>`;
        if (tinted) s += `<path d="${fillD}" class="d-tint"/>`;
        s += `<path d="${body}" class="d-s"/>`;
        s += `<ellipse cx="${f(x + rx)}" cy="${f(y + ry)}" rx="${f(rx)}" ry="${f(ry)}" class="${tinted ? 'd-n' : 'd-n2'}"/>`;
        if (tinted) s += `<ellipse cx="${f(x + rx)}" cy="${f(y + ry)}" rx="${f(rx)}" ry="${f(ry)}" class="d-tint2"/>`;
        return s;
      },
      port: (b, side, off) => {
        const ry = RY(b.w), rx = b.w / 2;
        const k = Math.sqrt(Math.max(0, 1 - (off / rx) ** 2));
        if (side === 'n') return { x: b.x + rx + off, y: b.y + ry - ry * k };
        if (side === 's') return { x: b.x + rx + off, y: b.y + b.h - ry + ry * k };
        return RP(b, side, off);
      },
      range: (b, side) => { const ry = RY(b.w); return side === 'n' || side === 's' ? [-b.w / 2 + 10, b.w / 2 - 10] : [-b.ay + 2 * ry + 2, b.h - b.ay - ry - 3]; },
    };
  }
  const FUN = { slant: 0.19, spout: 7, tc: 0.46 };
  const funnel = {
    size: (tw, th) => {
      const hb = th + 24;
      const frac = (FUN.tc * hb + th / 2) / hb;
      return { w: Math.max(96, (tw + 20) / (1 - 2 * FUN.slant * frac)), h: hb + FUN.spout };
    },
    ay: (w, h) => (h - FUN.spout) * FUN.tc,
    text: (b) => {
      const hb = b.h - FUN.spout;
      return { cx: b.x + b.w / 2, cy: b.y + hb * FUN.tc, w: b.w * (1 - 2 * FUN.slant * 0.8) - 16 };
    },
    draw: (b) => {
      const hb = b.h - FUN.spout, s = b.w * FUN.slant, sw = Math.max(14, b.w * 0.16), x = b.x, y = b.y;
      const d = `M${f(x)} ${f(y)}H${f(x + b.w)}L${f(x + b.w - s)} ${f(y + hb)}H${f(x + s)}Z`;
      return `<rect x="${f(x + b.w / 2 - sw / 2)}" y="${f(y + hb - 1)}" width="${f(sw)}" height="${f(FUN.spout + 1)}" rx="1.5" class="d-n"/><path d="${d}" class="d-n" stroke-linejoin="round"/>`;
    },
    port: (b, side, off) => {
      const hb = b.h - FUN.spout, s = b.w * FUN.slant;
      if (side === 'e' || side === 'w') {
        const py = b.y + b.ay + off;
        const inset = s * clamp((py - b.y) / hb, 0, 1);
        return { x: side === 'e' ? b.x + b.w - inset : b.x + inset, y: py };
      }
      if (side === 's') { const sw = Math.max(14, b.w * 0.16); return { x: b.x + b.w / 2 + clamp(off, -sw / 2 + 2, sw / 2 - 2), y: b.y + b.h }; }
      return RP(b, side, off);
    },
    range: (b, side) => (side === 'n' ? [-b.w / 2 + 8, b.w / 2 - 8] : side === 's' ? [0, 0] : [-b.ay + 4, b.h - FUN.spout - b.ay - 6]),
  };
  // Cloud outline in a 100 × 64 box.
  const CLOUD = 'M24 62C11 62 3 54 3 44C3 34 11 27.5 21 27C23.5 14 35 5 50 5C63 5 72.5 12.5 75.5 22.5C77 22.1 78.6 22 80 22C90.5 22 97 30.5 97 41C97 53 89 62 77 62Z';
  const cloud = {
    size: (tw, th) => ({ w: Math.max(92, (tw + 14) / 0.74), h: Math.max(56, (th + 12) / 0.56) }),
    ay: (w, h) => h * 0.61,
    text: (b) => ({ cx: b.x + b.w / 2, cy: b.y + b.h * 0.61, w: b.w * 0.74 - 10 }),
    draw: (b) => {
      const sx = b.w / 100, sy = b.h / 64;
      const d = CLOUD.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (m, a, c) => `${f(b.x + a * sx)} ${f(b.y + c * sy)}`);
      return `<path d="${d}" class="d-n" stroke-linejoin="round"/>`;
    },
    port: (b, side, off) => {
      if (side === 'e') return { x: b.x + b.w * 0.97, y: b.y + b.ay + off };
      if (side === 'w') return { x: b.x + b.w * 0.03, y: b.y + b.ay + off };
      if (side === 's') return { x: b.x + b.w / 2 + off, y: b.y + b.h * (62 / 64) };
      const u = clamp(off / (b.w * 0.42), -1, 1);
      return { x: b.x + b.w / 2 + off, y: b.y + b.h * (0.08 + 0.3 * u * u) };
    },
    range: (b, side) => (side === 'n' || side === 's' ? [-b.w * 0.26, b.w * 0.26] : [-b.h * 0.12, b.h * 0.18]),
  };
  const bucket = {
    size: (tw, th) => ({ w: (tw + 24) / 0.8, h: th + 30 }),
    ay: (w, h) => (h + 5.5) / 2,
    text: (b) => ({ cx: b.x + b.w / 2, cy: b.y + (b.h + 5.5) / 2, w: b.w * 0.8 - 18 }),
    draw: (b) => {
      const ry = 5.5, x = b.x, y = b.y, w = b.w, h = b.h, inset = w * 0.1;
      const body = `M${f(x)} ${f(y + ry)}L${f(x + inset)} ${f(y + h - 4)}A${f(w / 2 - inset)} 4 0 0 0 ${f(x + w - inset)} ${f(y + h - 4)}L${f(x + w)} ${f(y + ry)}`;
      return `<path d="${body}Z" class="d-bg"/><path d="${body}" class="d-s"/><ellipse cx="${f(x + w / 2)}" cy="${f(y + ry)}" rx="${f(w / 2)}" ry="${ry}" class="d-n2"/>`;
    },
    port: (b, side, off) => {
      if (side === 'e' || side === 'w') {
        const py = b.y + b.ay + off;
        const inset = b.w * 0.1 * clamp((py - b.y - 5.5) / (b.h - 9.5), 0, 1);
        return { x: side === 'e' ? b.x + b.w - inset : b.x + inset, y: py };
      }
      const k = Math.sqrt(Math.max(0, 1 - (off / (b.w / 2)) ** 2));
      if (side === 'n') return { x: b.x + b.w / 2 + off, y: b.y + 5.5 - 5.5 * k };
      return { x: b.x + b.w / 2 + off, y: b.y + b.h - 4 + 4 * Math.sqrt(Math.max(0, 1 - (off / (b.w * 0.4)) ** 2)) };
    },
    range: (b, side) => (side === 'n' ? [-b.w / 2 + 10, b.w / 2 - 10] : side === 's' ? [-b.w * 0.3, b.w * 0.3] : [-b.ay + 12, b.h - b.ay - 8]),
  };
  const QUEUE_DECO = 30;
  function stripes(b, logStyle) {
    const x0 = b.x + b.w - QUEUE_DECO + 4, top = b.y + 8, h = b.h - 16;
    let s = '';
    if (!logStyle) {
      for (let i = 0; i < 3; i++) s += `<rect x="${f(x0 + i * 7)}" y="${f(top)}" width="4.5" height="${f(h)}" rx="1.5" class="d-f" fill-opacity=".55"/>`;
    } else {
      const bh = 4, gap = Math.max(3, (h - 3 * bh) / 2);
      for (let i = 0; i < 3; i++) s += `<rect x="${f(x0 - 2 + i * 3.5)}" y="${f(top + h / 2 - (3 * bh + 2 * gap) / 2 + i * (bh + gap))}" width="15" height="${bh}" rx="1.5" class="d-f" fill-opacity=".55"/>`;
    }
    return s;
  }
  function queueShape(logStyle) {
    const base = rectShape(7, 13, 11, 'd-n', QUEUE_DECO - 4);
    return Object.assign({}, base, { draw: (b) => base.draw(b) + `<path d="M${f(b.x + b.w - QUEUE_DECO)} ${f(b.y + 6)}V${f(b.y + b.h - 6)}" class="d-s d-thin" stroke-opacity=".5"/>` + stripes(b, logStyle) });
  }
  /** Sticky note outline: folded corner; neutral by default, tinted by tone. */
  function noteOutline(b, tone) {
    const k = 9, x = b.x, y = b.y, w = b.w, h = b.h;
    const d = `M${f(x)} ${f(y)}H${f(x + w - k)}L${f(x + w)} ${f(y + k)}V${f(y + h)}H${f(x)}Z`;
    return `<path d="${d}" class="d-bg"/><path d="${d}" class="${toneOf(tone) === 'default' ? 'd-note0' : 'd-tint'} d-note-o"/><path d="M${f(x + w - k)} ${f(y)}V${f(y + k)}H${f(x + w)}" class="d-note-o d-nofill"/>`;
  }
  const noteShape = {
    size: (tw, th) => ({ w: tw + 24, h: th + 18 }),
    ay: (w, h) => h / 2,
    text: (b) => ({ cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w - 20 }),
    draw: (b) => noteOutline(b, b.tone),
    port: RP,
    range: rectRange(4),
  };
  // Pictograms with the label underneath: anchor at the icon's centre.
  function picto(kind) {
    const IW = kind === 'user' ? 30 : 38, IH = 30, GAP = 6;
    return {
      size: (tw, th) => ({ w: Math.max(IW + 10, tw + 6), h: IH + GAP + th }),
      ay: () => IH / 2,
      text: (b) => ({ cx: b.x + b.w / 2, cy: b.y + IH + GAP + (b.h - IH - GAP) / 2, w: b.w }),
      draw: (b) => {
        const cx = b.x + b.w / 2, y = b.y;
        if (kind === 'user') {
          return `<circle cx="${f(cx)}" cy="${f(y + 7.5)}" r="6.5" class="d-n"/><path d="M${f(cx - 11.5)} ${f(y + 29.5)}V${f(y + 26)}C${f(cx - 11.5)} ${f(y + 19.5)} ${f(cx - 6)} ${f(y + 16.5)} ${f(cx)} ${f(y + 16.5)}C${f(cx + 6)} ${f(y + 16.5)} ${f(cx + 11.5)} ${f(y + 19.5)} ${f(cx + 11.5)} ${f(y + 26)}V${f(y + 29.5)}Z" class="d-n"/>`;
        }
        return `<rect x="${f(cx - 19)}" y="${f(y + 2)}" width="30" height="20" rx="2.5" class="d-n"/><path d="M${f(cx - 4)} ${f(y + 22)}V${f(y + 26.5)}M${f(cx - 10)} ${f(y + 26.5)}H${f(cx + 2)}" class="d-s"/><rect x="${f(cx + 6)}" y="${f(y + 8)}" width="13" height="21" rx="2.5" class="d-n"/><path d="M${f(cx + 10.5)} ${f(y + 25.5)}H${f(cx + 14.5)}" class="d-s"/>`;
      },
      port: (b, side, off) => {
        const cx = b.x + b.w / 2;
        if (side === 'e') return { x: cx + IW / 2 + 1, y: b.y + IH / 2 + off };
        if (side === 'w') return { x: cx - IW / 2 - 1, y: b.y + IH / 2 + off };
        if (side === 'n') return { x: cx + off, y: b.y - 1 };
        return { x: cx + off, y: b.y + b.h + 1 };
      },
      range: (b, side) => (side === 'e' || side === 'w' ? [-IH / 2 + 6, IH / 2 - 6] : side === 'n' ? [-IW / 2 + 6, IW / 2 - 6] : [-b.w / 2 + 6, b.w / 2 - 6]),
      picto: { IW, IH },
    };
  }
  const SHAPES = {
    service: rectShape(10, 14, 11, 'd-n'),
    gateway: rectShape(10, 14, 11, 'd-n'),
    worker: rectShape(10, 14, 11, 'd-n'),
    scheduler: rectShape(10, 14, 11, 'd-n'),
    dns: rectShape(10, 14, 11, 'd-n'),
    search: rectShape(10, 14, 11, 'd-n'),
    box: rectShape(3, 13, 10, 'd-n'),
    external: rectShape(4, 14, 11, 'd-n2 d-dash'),
    cache: cylinder(true),
    db: cylinder(false),
    objstore: bucket,
    lb: funnel,
    cdn: cloud,
    queue: queueShape(false),
    log: queueShape(true),
    note: noteShape,
    user: picto('user'),
    client: picto('client'),
    // Not arch types: used by state and seq.
    state: rectShape(13, 16, 11, 'd-n'),
    pill: rectShape(14, 14, 9, 'd-n'),
  };
  const MIN_SIZE = { service: [92, 44], gateway: [92, 44], worker: [92, 44], scheduler: [92, 44], dns: [80, 44], search: [92, 44], box: [72, 40], external: [92, 44], cache: [84, 52], db: [84, 52], objstore: [84, 52], queue: [104, 44], log: [104, 44], note: [72, 36], state: [84, 40], pill: [60, 30] };

  /**
   * Measures a node: label (up to 2 lines, shrinking to 12 px if needed), optional sub-label, and the
   * shape size. M = metrics: { prefW, maxW, subLines }. Returns { w, h, ay, lines, sub, fs, fits }.
   */
  function measureNode(type, label, sub, M, extra) {
    const shape = SHAPES[type] || SHAPES.box;
    const prefW = M.prefW, maxW = M.maxW;
    let fs = (extra && extra.fs) || FS.label, wr;
    const minFs = 12;
    for (;;) {
      wr = wrapText(label, { size: fs, weight: 600, prefW, maxW, maxLines: (extra && extra.maxLines) || 2 });
      if (wr.fits || fs <= minFs) break;
      fs = Math.max(minFs, fs - 0.5);
    }
    let fits = wr.fits;
    let sw = null;
    if (sub) {
      sw = wrapText(sub, { size: FS.sub, prefW: Math.max(prefW, wr.w), maxW, maxLines: M.subLines || 1 });
      if (!sw.fits) {
        sw = wrapText(sub, { size: FS.sub, prefW: maxW, maxW, maxLines: M.subLines || 1 });
        if (!sw.fits) fits = false;
      }
    }
    const lh = fs * 1.26;
    const tw = Math.max(wr.w, sw ? sw.w : 0);
    const th = wr.lines.length * lh + (sw ? 3 + sw.lines.length * LH.sub : 0);
    const sz = shape.size(tw, th);
    const min = MIN_SIZE[type] || [0, 0];
    const w = Math.ceil(Math.max(sz.w, M.name === 'tight' ? Math.min(min[0], 76) : min[0], (extra && extra.minW) || 0));
    const h = Math.ceil(Math.max(sz.h, min[1]));
    return { type, w, h, ay: shape.ay(w, h), lines: wr.lines, sub: sw ? sw.lines : [], fs, lh, tw, th, fits };
  }

  function nodeText(b, m, shape, toneCls) {
    const t = shape.text(b);
    const top = t.cy - m.th / 2;
    let s = '';
    m.lines.forEach((l, i) => { s += txt(t.cx, top + m.lh * (i + 0.5), l, { size: m.fs, weight: 600, anchor: 'middle', cls: `d-t d-lbl${toneCls || ''}` }); });
    const subTop = top + m.lines.length * m.lh + 3;
    m.sub.forEach((l, i) => { s += txt(t.cx, subTop + LH.sub * (i + 0.5), l, { size: FS.sub, anchor: 'middle', cls: 'd-m' }); });
    return s;
  }
  function pillBadge(x, y, text, o) {
    const w = measure(text, FS.small, 700) + 12, h = 18;
    const bx = o && o.anchor === 'end' ? x - w : o && o.anchor === 'middle' ? x - w / 2 : x;
    return { svg: `<rect x="${f(bx)}" y="${f(y - h / 2)}" width="${f(w)}" height="${h}" rx="9" class="d-n" stroke-width="1.2"/>${txt(bx + w / 2, y, text, { size: FS.small, weight: 700, anchor: 'middle', cls: 'd-tc' })}`, box: { x: bx, y: y - h / 2, w, h } };
  }
  /** Tone marker: "!" for hot and warn, a tick for ok (never colour alone). */
  function toneMarker(tone, x, y) {
    if (tone !== 'hot' && tone !== 'warn') return '';
    const inner = tone === 'ok' ? `<path d="M${f(x - 3.2)} ${f(y + 0.2)}L${f(x - 0.9)} ${f(y + 2.6)}L${f(x + 3.4)} ${f(y - 2.4)}" class="d-mk-s"/>`
      : `<path d="M${f(x)} ${f(y - 4)}V${f(y + 0.8)}" class="d-mk-s"/><circle cx="${f(x)}" cy="${f(y + 3.6)}" r="1.15" class="d-mk-t"/>`;
    return `<g class="d-tone-${tone}"><circle cx="${f(x)}" cy="${f(y)}" r="7.5" class="d-mk"/>${inner}</g>`;
  }
  /** Draws a node (outline, icon, text, badge, tone marker) in box b = { x, y, w, h, ay }. */
  function drawNode(type, b, m, o) {
    const shape = SHAPES[type] || SHAPES.box;
    const tone = toneOf(o && o.tone);
    let s = '';
    if (tone === 'hot') {
      if (shape.picto) s += `<circle cx="${f(b.x + b.w / 2)}" cy="${f(b.y + b.ay)}" r="${f(shape.picto.IW / 2 + 6)}" class="d-halo"/>`;
      else s += `<rect x="${f(b.x - 4.5)}" y="${f(b.y - 4.5)}" width="${f(b.w + 9)}" height="${f(b.h + 9)}" rx="13" class="d-halo"/>`;
    }
    s += shape.draw(Object.assign({}, b, { tone }));
    if (o && o.final) s += `<rect x="${f(b.x + 3.5)}" y="${f(b.y + 3.5)}" width="${f(b.w - 7)}" height="${f(b.h - 7)}" rx="9.5" class="d-s d-thin"/>`;
    const icon = ICON_OF[type];
    if (icon) {
      const iy = type === 'cache' ? b.y + clamp(b.w * 0.075, 5, 8) * 0.45 : b.y;
      s += `<circle cx="${f(b.x + 15)}" cy="${f(iy)}" r="9.5" class="d-ib"/>${glyph(icon, b.x + 15, iy)}`;
    }
    s += nodeText(b, m, shape, '');
    let badgeBox = null;
    if (o && o.badge) {
      const pb = pillBadge(b.x + b.w - 8, b.y, str(o.badge), { anchor: 'middle' });
      s += pb.svg;
      badgeBox = pb.box;
    }
    if (shape.picto) s += toneMarker(tone, b.x + b.w / 2 + shape.picto.IW / 2 + 2, b.y + 2);
    else s += toneMarker(tone, b.x + b.w - 2, b.y + b.h - 2);
    return { svg: `<g class="d-node d-${esc(type)}${tone !== 'default' ? ` d-tone-${tone}` : ''}">${s}</g>`, badgeBox };
  }

  // ================================================================== grid engine (arch, state, class)
  const DV = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } };
  const SWAP_SIDE = { n: 'w', w: 'n', s: 'e', e: 's' };
  const DENSITY = {
    wide: { name: 'wide', prefW: 150, maxW: 230, subLines: 1, gx: 64, gy: 52, gpad: 16, stub: 14, emptyW: 72, emptyH: 44 },
    compact: { name: 'compact', prefW: 112, maxW: 200, subLines: 2, gx: 46, gy: 46, gpad: 13, stub: 12, emptyW: 48, emptyH: 34 },
    tight: { name: 'tight', prefW: 80, maxW: 170, subLines: 2, gx: 30, gy: 40, gpad: 10, stub: 10, emptyW: 30, emptyH: 28 },
  };
  const AH = 9;           // arrowhead length
  const GROUP_TOP = 24;   // room for a group's label inside its top edge

  /** Measures an edge label (and step badge) for pills. */
  function measureEdgeLabel(label, step, maxW) {
    const st = step != null && step !== '' ? str(step) : '';
    if (!label && !st) return null;
    const wr = label ? wrapText(label, { size: FS.edge, weight: 500, prefW: maxW, maxW: Math.max(maxW, 60), maxLines: 3 }) : { lines: [], w: 0 };
    const bw = st ? Math.max(19, measure(st, FS.small, 700) + 9) : 0;
    const pw = wr.lines.length ? wr.w + 12 : 0;
    const h = wr.lines.length ? Math.max(19, wr.lines.length * LH.edge + 5) : 19;
    return { lines: wr.lines, step: st, bw, pw, w: pw + (bw && pw ? bw + 3 : bw), h };
  }

  function gridEngine(model, D, budget) {
    const budgetW = isNum(budget) && budget > 0 ? budget - 2 * MARGIN - 8 : Infinity;
    const items = model.items, edges = model.edges, groups = model.groups || [];
    let nC = 1, nR = 1;
    for (const it of items) { nC = Math.max(nC, it.col + it.cs); nR = Math.max(nR, it.row + it.rs); }
    for (const e of edges) for (const v of e.via || []) { nC = Math.max(nC, v[0] + 1); nR = Math.max(nR, v[1] + 1); }
    const gx = new Array(Math.max(0, nC - 1)).fill(D.gx), gy = new Array(Math.max(0, nR - 1)).fill(D.gy);
    const problems = [];

    // Gutter needs: labels of straight edges between neighbouring cells, and group paddings.
    for (const e of edges) {
      if (!(e.lab || e.extraW) || e.from === e.to || e.curve) continue;
      const A = items[e.from], B = items[e.to];
      if (!A || !B) continue;
      const lw = e.lab ? e.lab.w : 0, lh = e.lab ? e.lab.h : 0;
      const L = A.col <= B.col ? A : B, R = L === A ? B : A;
      if (A.row === B.row && A.rs === 1 && B.rs === 1 && R.col === L.col + L.cs && L.col + L.cs - 1 < gx.length) {
        const k = L.col + L.cs - 1;
        gx[k] = Math.max(gx[k], lw + (e.extraW || 0) + 2 * D.stub + AH + 8);
      }
      const T = A.row <= B.row ? A : B, U = T === A ? B : A;
      if (A.col === B.col && A.cs === 1 && B.cs === 1 && U.row === T.row + T.rs && T.row + T.rs - 1 < gy.length) {
        const k = T.row + T.rs - 1;
        gy[k] = Math.max(gy[k], lh + (e.extraH || 0) + 2 * D.stub + AH + 6);
      }
    }
    const gInfo = groups.map((gr) => {
      const mem = gr.members.map((i) => items[i]).filter(Boolean);
      if (!mem.length) return null;
      return { c0: Math.min(...mem.map((m) => m.col)), c1: Math.max(...mem.map((m) => m.col + m.cs - 1)), r0: Math.min(...mem.map((m) => m.row)), r1: Math.max(...mem.map((m) => m.row + m.rs - 1)) };
    });
    // Nesting: a group whose members are a subset of another's sits inside it.
    const depthOut = groups.map(() => 0);
    groups.forEach((a, i) => groups.forEach((b, j) => {
      if (i === j || !gInfo[i] || !gInfo[j]) return;
      const A = new Set(a.members), B = new Set(b.members);
      if (A.size < B.size && [...A].every((x) => B.has(x))) depthOut[j] = Math.max(depthOut[j], depthOut[i] + 1);
    }));
    const padOf = (i) => D.gpad + depthOut[i] * 12;
    const depthIn = groups.map((a, i) => groups.some((b, j) => {
      if (i === j) return false;
      const A = new Set(a.members), B = new Set(b.members);
      return A.size < B.size && [...A].every((x) => B.has(x));
    }) ? 1 : 0);
    const needX = new Array(gx.length).fill(0), needY = new Array(gy.length).fill(0);
    gInfo.forEach((gi, i) => {
      if (!gi) return;
      const p = padOf(i);
      if (gi.c0 > 0) needX[gi.c0 - 1] += p;
      if (gi.c1 < nC - 1) needX[gi.c1] += p;
      if (gi.r0 > 0) needY[gi.r0 - 1] += p + GROUP_TOP;
      if (gi.r1 < nR - 1) needY[gi.r1] += p;
    });
    needX.forEach((n, k) => { if (n) gx[k] = Math.max(gx[k], n + 22); });
    needY.forEach((n, k) => { if (n) gy[k] = Math.max(gy[k], n + 22); });

    if (model.estimate) {
      // Lower bound of the width: placement only (routing and label room can only add to it).
      const pl = place();
      const gr = groupRects(pl).filter(Boolean).map((x) => x.r);
      return { estimate: bboxOf(pl.boxes.concat(gr)).w + 2 * MARGIN };
    }
    let geo = null;
    for (let pass = 0; pass < 5; pass++) {
      geo = place();
      geo.gRects = groupRects(geo);
      routeAll(geo);
      const fails = placeLabels(geo);
      geo.fails = fails.filter((fl) => !fl.soft);
      // Labels that only fit across another line, or beside their own, get more room in the first passes.
      const todo = pass < 2 ? fails : geo.fails;
      if (!todo.length || pass === 4) break;
      let grew = false;
      for (const fl of todo) grew = widen(geo, fl) || grew;
      if (!grew) break;
    }
    for (const fl of geo.fails) problems.push(fl.msg);
    return finish(geo, geo.gRects);

    // ---------------------------------------------------------------- placement
    function place() {
      const colW = new Array(nC).fill(0), rowA = new Array(nR).fill(0), rowB = new Array(nR).fill(0);
      for (const it of items) if (it.cs === 1) colW[it.col] = Math.max(colW[it.col], it.w);
      for (const it of items) if (it.rs === 1) { rowA[it.row] = Math.max(rowA[it.row], it.ay); rowB[it.row] = Math.max(rowB[it.row], it.h - it.ay); }
      for (let c = 0; c < nC; c++) if (!colW[c]) colW[c] = D.emptyW;
      for (let r = 0; r < nR; r++) if (!rowA[r] && !rowB[r]) { rowA[r] = D.emptyH / 2; rowB[r] = D.emptyH / 2; }
      // Spanning items widen the columns and rows they cover when needed.
      for (const it of items) {
        if (it.cs > 1) {
          const tot = sum(colW.slice(it.col, it.col + it.cs)) + sum(gx.slice(it.col, it.col + it.cs - 1));
          if (tot < it.w) for (let c = it.col; c < it.col + it.cs; c++) colW[c] += (it.w - tot) / it.cs;
        }
        if (it.rs > 1) {
          const tot = sum(rowA.slice(it.row, it.row + it.rs)) + sum(rowB.slice(it.row, it.row + it.rs)) + sum(gy.slice(it.row, it.row + it.rs - 1));
          if (tot < it.h) for (let r = it.row; r < it.row + it.rs; r++) { rowA[r] += (it.h - tot) / it.rs / 2; rowB[r] += (it.h - tot) / it.rs / 2; }
        }
      }
      const colX = [], rowY = [];
      let x = 0;
      for (let c = 0; c < nC; c++) { colX.push(x); x += colW[c] + (c < nC - 1 ? gx[c] : 0); }
      let y = 0;
      for (let r = 0; r < nR; r++) { rowY.push(y); y += rowA[r] + rowB[r] + (r < nR - 1 ? gy[r] : 0); }
      const gridW = x, gridH = y;
      const boxes = items.map((it) => {
        const x0 = colX[it.col], x1 = colX[it.col + it.cs - 1] + colW[it.col + it.cs - 1];
        const sh = SHAPES[it.shape] || SHAPES.box;
        let w = it.w, h = it.h, ay = it.ay, by;
        if (it.cs > 1 && !sh.picto) w = Math.max(w, x1 - x0);
        if (it.rs === 1) by = rowY[it.row] + rowA[it.row] - ay;
        else {
          const y0 = rowY[it.row], y1 = rowY[it.row + it.rs - 1] + rowA[it.row + it.rs - 1] + rowB[it.row + it.rs - 1];
          if (!sh.picto && it.kind !== 'note') { h = Math.max(h, y1 - y0); }
          ay = it.kind === 'class' ? h / 2 : sh.ay(w, h);
          by = (y0 + y1) / 2 - h / 2;
        }
        if (w !== it.w && it.rs === 1) ay = it.kind === 'class' ? h / 2 : sh.ay(w, h);
        return { x: (x0 + x1) / 2 - w / 2, y: by, w, h, ay, it };
      });
      const cellX = (c) => colX[c] + colW[c] / 2;
      const cellY = (r) => rowY[r] + rowA[r];
      const laneX = [], laneY = [];
      for (let c = 0; c < nC - 1; c++) laneX.push(colX[c] + colW[c] + gx[c] / 2);
      for (let r = 0; r < nR - 1; r++) laneY.push(rowY[r] + rowA[r] + rowB[r] + gy[r] / 2);
      return { colX, colW, rowY, rowA, rowB, gridW, gridH, boxes, cellX, cellY, laneX, laneY, routes: [], labels: [], extras: [] };
    }

    // ---------------------------------------------------------------- routing
    function portPt(b, side, off) { return (SHAPES[b.it.shape] || SHAPES.box).port(b, side, off || 0); }
    function rangeOf(b, side) { return (SHAPES[b.it.shape] || SHAPES.box).range(b, side); }
    function obstacles(geo) { return geo.boxes.map((b, i) => ({ r: inflate(b, 5), i })); }
    function routeAll(geo) {
      const order = edges.map((e, i) => i).filter((i) => items[edges[i].from] && items[edges[i].to]);
      const aligned = (e) => { const A = items[e.from], B = items[e.to]; return A.row === B.row || A.col === B.col ? 0 : 1; };
      order.sort((a, b) => {
        const ea = edges[a], eb = edges[b];
        const fa = ea.port ? 0 : 1, fb = eb.port ? 0 : 1;
        if (fa !== fb) return fa - fb;
        const la = aligned(ea), lb = aligned(eb);
        if (la !== lb) return la - lb;
        const da = Math.abs(items[ea.from].col - items[ea.to].col) + Math.abs(items[ea.from].row - items[ea.to].row);
        const db = Math.abs(items[eb.from].col - items[eb.to].col) + Math.abs(items[eb.from].row - items[eb.to].row);
        return da - db || a - b;
      });
      geo.obs = obstacles(geo);
      geo.sideUse = new Map();
      geo.soft = (geo.gRects || []).filter(Boolean).map((gr) => gr.tab);
      const loops = [];
      geo.loopSide = new Map();
      for (const i of order) {
        const e = edges[i];
        if (e.from !== e.to) continue;
        loops.push(i);
        const side = e.port ? e.port[0] : loopSide(geo, e.from);
        geo.loopSide.set(i, side);
        const k = `${e.from}:${side}`;
        geo.sideUse.set(k, (geo.sideUse.get(k) || 0) + 30);
      }
      for (const i of order) {
        const e = edges[i];
        if (e.from === e.to) continue;
        const r = routeOne(geo, e);
        geo.routes[i] = r;
        if (r.sa) bump(geo, e.from, r.sa); if (r.sb) bump(geo, e.to, r.sb);
      }
      distributePorts(geo);
      separateLanes(geo);
      for (const i of loops) geo.routes[i] = selfLoop(geo, edges[i], geo.loopSide.get(i));
      for (const it of model.markers || []) geo.extras.push(initialMarker(geo, it));
    }
    /** The side of an item with the fewest edges heading that way: where its self-loop goes. */
    function loopSide(geo, idx) {
      const b = geo.boxes[idx];
      const demand = { n: 0, s: 0, e: 0, w: 0 };
      for (const e of edges) {
        if (e.from === e.to || (e.from !== idx && e.to !== idx)) continue;
        const o = geo.boxes[e.from === idx ? e.to : e.from];
        if (!o) continue;
        const dx = o.x + o.w / 2 - (b.x + b.w / 2), dy = o.y + o.ay - (b.y + b.ay);
        if (Math.abs(dx) * b.h >= Math.abs(dy) * b.w) demand[dx > 0 ? 'e' : 'w']++; else demand[dy > 0 ? 's' : 'n']++;
        if (e.port) demand[e.from === idx ? e.port[0] : e.port[1]] += 2;
      }
      let best = 'n';
      for (const sd of ['n', 's', 'e', 'w']) if (demand[sd] < demand[best]) best = sd;
      return best;
    }
    function bump(geo, item, side) { const k = `${item}:${side}`; geo.sideUse.set(k, (geo.sideUse.get(k) || 0) + 1); }
    function usage(geo, item, side) { return geo.sideUse.get(`${item}:${side}`) || 0; }

    function relSides(A, B) {
      const sa = [], sb = [];
      if (B.x >= A.x + A.w + 2) { sa.push('e'); sb.push('w'); }
      if (B.x + B.w <= A.x - 2) { sa.push('w'); sb.push('e'); }
      if (B.y >= A.y + A.h + 2) { sa.push('s'); sb.push('n'); }
      if (B.y + B.h <= A.y - 2) { sa.push('n'); sb.push('s'); }
      return sa.length ? { sa, sb } : { sa: ['n', 'e', 's', 'w'], sb: ['n', 'e', 's', 'w'] };
    }
    function routeOne(geo, e) {
      const A = geo.boxes[e.from], B = geo.boxes[e.to];
      if (e.curve) return curved(geo, e, A, B);
      if (e.via && e.via.length) return viaRoute(geo, e, A, B);
      let pairs;
      if (e.port) pairs = [[e.port[0], e.port[1]]];
      else { const r = relSides(A, B); pairs = []; for (const a of r.sa) for (const b of r.sb) pairs.push([a, b]); }
      let best = evalPairs(geo, e, A, B, pairs, !!e.port);
      if ((!best || best.score >= 1e4) && !e.port) {
        const all = [];
        for (const a of 'nesw') for (const b of 'nesw') all.push([a, b]);
        const b2 = evalPairs(geo, e, A, B, all, true);
        if (b2 && (!best || b2.score < best.score)) best = b2;
      }
      return best || straightFallback(e, A, B);
    }
    function straightFallback(e, A, B) {
      const S = { x: A.x + A.w / 2, y: A.y + A.ay }, E = { x: B.x + B.w / 2, y: B.y + B.ay };
      return { pts: [S, E], type: 'raw', score: 1e9 };
    }
    function lanesBetween(vals, a, b, outer) {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      const out = [(a + b) / 2];
      for (const v of vals) if (v > lo - 1 && v < hi + 1) out.push(v);
      if (outer) { for (const v of vals) out.push(v); out.push(outer[0], outer[1]); }
      return [...new Set(out.map((v) => Math.round(v * 10) / 10))];
    }
    function buildRoute(A, sa, B, sb, offA, offB, type, lane) {
      const S = portPt(A, sa, offA), E = portPt(B, sb, offB);
      const da = DV[sa], db = DV[sb];
      const S1 = { x: S.x + da.x * D.stub, y: S.y + da.y * D.stub }, E1 = { x: E.x + db.x * D.stub, y: E.y + db.y * D.stub };
      let mid;
      if (type === 'direct') mid = [];
      else if (type === 'L1') mid = [{ x: E1.x, y: S1.y }];
      else if (type === 'L2') mid = [{ x: S1.x, y: E1.y }];
      else if (type === 'HVH') mid = [{ x: lane, y: S1.y }, { x: lane, y: E1.y }];
      else mid = [{ x: S1.x, y: lane }, { x: E1.x, y: lane }];
      if (type === 'direct') {
        // Ends that miss each other by a pixel or two are lined up, so the line stays straight.
        const hor = sa === 'e' || sa === 'w';
        if (hor && Math.abs(S.y - E.y) < 3) { const y = (S.y + E.y) / 2; S.y = E.y = S1.y = E1.y = y; }
        if (!hor && Math.abs(S.x - E.x) < 3) { const x = (S.x + E.x) / 2; S.x = E.x = S1.x = E1.x = x; }
      }
      const pts = simplify([S, S1, ...mid, E1, E]);
      return { pts, S, E, sa, sb, type, lane };
    }
    function validRoute(r) {
      const p = r.pts;
      if (p.length < 2) return false;
      const dir = (a, b) => ({ x: Math.sign(Math.round(b.x - a.x)), y: Math.sign(Math.round(b.y - a.y)) });
      for (let i = 1; i < p.length; i++) if (Math.abs(p[i].x - p[i - 1].x) > 0.5 && Math.abs(p[i].y - p[i - 1].y) > 0.5) return false;
      const d0 = dir(p[0], p[1]), da = DV[r.sa];
      if (d0.x !== da.x || d0.y !== da.y) return false;
      const dl = dir(p[p.length - 2], p[p.length - 1]), db = DV[r.sb];
      if (dl.x !== -db.x || dl.y !== -db.y) return false;
      for (let i = 2; i < p.length; i++) {
        const a = dir(p[i - 2], p[i - 1]), b = dir(p[i - 1], p[i]);
        if (a.x === -b.x && a.y === -b.y && (a.x || a.y)) return false;
      }
      return true;
    }
    function ptsBox(p) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of p) { if (q.x < x0) x0 = q.x; if (q.y < y0) y0 = q.y; if (q.x > x1) x1 = q.x; if (q.y > y1) y1 = q.y; }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    function scoreRoute(geo, e, r, A, B) {
      const p = r.pts;
      let s = polyLen(p) + (p.length - 2) * 40;
      const rb = inflate(ptsBox(p), 12);
      for (const o of geo.obs) {
        if (!rectsHit(rb, o.r)) continue;
        const own = o.i === e.from || o.i === e.to;
        for (let i = 1; i < p.length; i++) {
          if (own && (i === 1 || i === p.length - 1)) continue;
          if (own) { if (segHitsRect(p[i - 1], p[i], inflate(geo.boxes[o.i], 1))) s += 1e4; continue; }
          if (segHitsRect(p[i - 1], p[i], o.r)) s += 1e4;
          else if (segHitsRect(p[i - 1], p[i], inflate(o.r, 6))) s += 25;
        }
      }
      if (!e.port) s += usage(geo, e.from, r.sa) * 36 + usage(geo, e.to, r.sb) * 36;
      for (const t of geo.soft || []) for (let i = 1; i < p.length; i++) if (segHitsRect(p[i - 1], p[i], t)) s += 120;
      geo.routes.forEach((q, qi) => {
        if (!q || !q.pts) return;
        if (!q.bb) q.bb = ptsBox(q.pts);
        if (!rectsHit(rb, q.bb, 4)) return;
        const qe = edges[qi];
        for (let i = 1; i < p.length; i++) for (let j = 1; j < q.pts.length; j++) {
          const a = p[i - 1], b = p[i], c = q.pts[j - 1], d = q.pts[j];
          if (segsCross(a, b, c, d)) s += 45;
          else if (overlapLen(a, b, c, d) > 4) {
            // Segments leaving the same side of the same node are spread apart later by the ports.
            const sameStart = i === 1 && ((j === 1 && qe.from === e.from && q.sa === r.sa) || (j === q.pts.length - 1 && qe.to === e.from && q.sb === r.sa));
            const sameEnd = i === p.length - 1 && ((j === 1 && qe.from === e.to && q.sa === r.sb) || (j === q.pts.length - 1 && qe.to === e.to && q.sb === r.sb));
            s += sameStart || sameEnd ? 60 : 150;
          }
        }
      });
      return s;
    }
    function evalPairs(geo, e, A, B, pairs, wideLanes) {
      let best = null;
      const outerX = [-26, geo.gridW + 26], outerY = [-26, geo.gridH + 26];
      for (const [sa, sb] of pairs) {
        const hA = sa === 'e' || sa === 'w', hB = sb === 'e' || sb === 'w';
        const S = portPt(A, sa, 0), E = portPt(B, sb, 0);
        const types = [];
        if (hA === hB) {
          types.push(['direct']);
          if (hA) for (const x of lanesBetween(geo.laneX, S.x, E.x, wideLanes ? outerX : null)) types.push(['HVH', x]);
          else for (const y of lanesBetween(geo.laneY, S.y, E.y, wideLanes ? outerY : null)) types.push(['VHV', y]);
        } else types.push([hA ? 'L1' : 'L2']);
        for (const [type, lane] of types) {
          const r = buildRoute(A, sa, B, sb, 0, 0, type, lane);
          if (type === 'direct' && r.pts.length !== 2) continue;
          if (!validRoute(r)) continue;
          r.score = scoreRoute(geo, e, r, A, B);
          if (!best || r.score < best.score - 0.01) best = r;
        }
      }
      return best;
    }
    function overlapLen(a, b, c, d) {
      if (Math.abs(a.x - b.x) < 0.5 && Math.abs(c.x - d.x) < 0.5 && Math.abs(a.x - c.x) < 3) {
        return Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) - Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y));
      }
      if (Math.abs(a.y - b.y) < 0.5 && Math.abs(c.y - d.y) < 0.5 && Math.abs(a.y - c.y) < 3) {
        return Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) - Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x));
      }
      return 0;
    }
    function curved(geo, e, A, B) {
      const ac = { x: A.x + A.w / 2, y: A.y + A.ay }, bc = { x: B.x + B.w / 2, y: B.y + B.ay };
      const dx = bc.x - ac.x, dy = bc.y - ac.y;
      const hor = Math.abs(dx) >= Math.abs(dy);
      const sa = e.port ? e.port[0] : hor ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
      const sb = e.port ? e.port[1] : hor ? (dx > 0 ? 'w' : 'e') : (dy > 0 ? 'n' : 's');
      // The curve bulges to the left of its direction of travel (upwards for left to right); its ends move
      // a little along the node sides towards the bulge, so a straight edge between the same nodes stays clear.
      const S0 = portPt(A, sa, 0), E0 = portPt(B, sb, 0);
      const len0 = Math.hypot(E0.x - S0.x, E0.y - S0.y) || 1;
      const nx = (E0.y - S0.y) / len0, ny = -(E0.x - S0.x) / len0;
      const shift = (b, side) => { const [lo, hi] = rangeOf(b, side); return clamp((side === 'e' || side === 'w' ? ny : nx) * 10, lo, hi); };
      const S = portPt(A, sa, shift(A, sa)), E = portPt(B, sb, shift(B, sb));
      const len = Math.hypot(E.x - S.x, E.y - S.y) || 1;
      const k = clamp(Number(e.curve) || 0, 0, 1) * len;   // control offset: the curve's apex is half of it
      const Q = { x: (S.x + E.x) / 2 + nx * k, y: (S.y + E.y) / 2 + ny * k };
      const pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push({ x: (1 - t) ** 2 * S.x + 2 * (1 - t) * t * Q.x + t * t * E.x, y: (1 - t) ** 2 * S.y + 2 * (1 - t) * t * Q.y + t * t * E.y }); }
      return { pts, S, E, Q, sa, sb, type: 'curve' };
    }
    function viaRoute(geo, e, A, B) {
      const W = e.via.map(([c, r]) => ({ x: geo.cellX(c), y: geo.cellY(r) }));
      const face = (b, p) => {
        const c = { x: b.x + b.w / 2, y: b.y + b.ay };
        const dx = p.x - c.x, dy = p.y - c.y;
        if (Math.abs(dx) > b.w / 2 && Math.abs(dx) * b.h >= Math.abs(dy) * b.w) return dx > 0 ? 'e' : 'w';
        return dy > 0 ? 's' : 'n';
      };
      const sa = e.port ? e.port[0] : face(A, W[0]), sb = e.port ? e.port[1] : face(B, W[W.length - 1]);
      const S = portPt(A, sa, 0), E = portPt(B, sb, 0);
      const S1 = { x: S.x + DV[sa].x * D.stub, y: S.y + DV[sa].y * D.stub }, E1 = { x: E.x + DV[sb].x * D.stub, y: E.y + DV[sb].y * D.stub };
      const pts = [S, S1];
      let horiz = sa === 'e' || sa === 'w';
      let cur = S1;
      const go = (p) => {
        if (Math.abs(p.x - cur.x) > 0.5 && Math.abs(p.y - cur.y) > 0.5) pts.push(horiz ? { x: p.x, y: cur.y } : { x: cur.x, y: p.y });
        else horiz = Math.abs(p.y - cur.y) <= 0.5;
        pts.push(p);
        cur = p;
      };
      for (const p of W) go(p);
      const endH = sb === 'e' || sb === 'w';
      if (Math.abs(E1.x - cur.x) > 0.5 && Math.abs(E1.y - cur.y) > 0.5) pts.push(endH ? { x: cur.x, y: E1.y } : { x: E1.x, y: cur.y });
      pts.push(E1, E);
      return { pts: simplify(pts), S, E, sa, sb, type: 'via' };
    }
    function selfLoop(geo, e, prefer) {
      const b = geo.boxes[e.from];
      const lab = e.lab;
      let best = null;
      const sides = [prefer || 'n'].concat(['n', 's', 'e', 'w'].filter((x) => x !== prefer));
      for (const side of sides) {
        const L = 24, half = side === 'n' || side === 's' ? Math.min(14, b.w / 4) : Math.min(11, b.h / 4);
        const P1 = portPt(b, side, -half), P2 = portPt(b, side, half);
        const d = DV[side];
        const C1 = { x: P1.x + d.x * L * 1.35 - (d.y ? 6 : 0), y: P1.y + d.y * L * 1.35 - (d.x ? 6 : 0) };
        const C2 = { x: P2.x + d.x * L * 1.35 + (d.y ? 6 : 0), y: P2.y + d.y * L * 1.35 + (d.x ? 6 : 0) };
        const apex = { x: (P1.x + P2.x) / 2 + d.x * L, y: (P1.y + P2.y) / 2 + d.y * L };
        let lb = null;
        if (lab) {
          const gap = 6;
          if (side === 'n') lb = { x: apex.x - lab.w / 2, y: apex.y - gap - lab.h, w: lab.w, h: lab.h };
          else if (side === 's') lb = { x: apex.x - lab.w / 2, y: apex.y + gap, w: lab.w, h: lab.h };
          else if (side === 'e') lb = { x: apex.x + gap, y: apex.y - lab.h / 2, w: lab.w, h: lab.h };
          else lb = { x: apex.x - gap - lab.w, y: apex.y - lab.h / 2, w: lab.w, h: lab.h };
        }
        const loopBox = bboxOf([{ x: Math.min(P1.x, P2.x, apex.x) - 4, y: Math.min(P1.y, P2.y, apex.y) - 4, w: Math.abs(P1.x - P2.x) + Math.abs(apex.x - P1.x) + 8, h: Math.abs(P1.y - P2.y) + Math.abs(apex.y - P1.y) + 8 }]);
        let s = (side === prefer ? 0 : 30 + usage(geo, e.from, side) * 40) + sides.indexOf(side) * 3;
        for (const o of geo.boxes) {
          if (o === b) continue;
          if (rectsHit(loopBox, o, 4)) s += 1e4;
          if (lb && rectsHit(lb, o, 4)) s += 1e4;
        }
        for (const q of geo.routes) if (q && q.pts) for (let i = 1; i < q.pts.length; i++) {
          if (lb && segHitsRect(q.pts[i - 1], q.pts[i], lb)) s += 60;
          if (segHitsRect(q.pts[i - 1], q.pts[i], loopBox)) s += 200;
        }
        if (!best || s < best.score) best = { score: s, side, P1, P2, C1, C2, apex, lb, type: 'loop', pts: [P1, apex, P2] };
      }
      return best;
    }
    function initialMarker(geo, idx) {
      const b = geo.boxes[idx];
      let best = null;
      for (const side of ['w', 'n', 's', 'e']) {
        const P = portPt(b, side, 0), d = DV[side];
        const dot = { x: P.x + d.x * 30, y: P.y + d.y * 30 };
        const box = { x: Math.min(dot.x, P.x) - 8, y: Math.min(dot.y, P.y) - 8, w: Math.abs(dot.x - P.x) + 16, h: Math.abs(dot.y - P.y) + 16 };
        let s = usage(geo, idx, side) * 50 + ['w', 'n', 's', 'e'].indexOf(side) * 4;
        for (const o of geo.boxes) if (o !== b && rectsHit(box, o, 2)) s += 1e4;
        for (const q of geo.routes) if (q && q.pts) for (let i = 1; i < q.pts.length; i++) if (segHitsRect(q.pts[i - 1], q.pts[i], box)) s += 80;
        if (!best || s < best.score) best = { score: s, side, P, dot, box };
      }
      return { kind: 'initial', ...best };
    }

    // Spreads several edges that share a node side, ordered so they do not cross near the node.
    function distributePorts(geo) {
      const att = new Map();
      geo.routes.forEach((r, i) => {
        if (!r || !r.sa || r.type === 'curve' || r.type === 'loop' || r.type === 'raw') return;
        const e = edges[i];
        for (const end of [0, 1]) {
          const item = end ? e.to : e.from, side = end ? r.sb : r.sa;
          const k = `${item}:${side}`;
          if (!att.has(k)) att.set(k, []);
          att.get(k).push({ i, end, item, side });
        }
      });
      const off = new Map();
      for (const list of att.values()) {
        if (list.length < 2) continue;
        const { item, side } = list[0];
        const b = geo.boxes[item];
        const hor = side === 'e' || side === 'w';
        const key = (a) => {
          const p = geo.routes[a.i].pts;
          const seq = a.end ? p.slice().reverse() : p;
          // First point where the route turns away from the side's axis; else the far end.
          for (let j = 2; j < seq.length; j++) {
            if (hor && Math.abs(seq[j].y - seq[0].y) > 0.5) return seq[j].y + (seq[j].x - seq[0].x) * 1e-3 * Math.sign(seq[j].y - seq[0].y);
            if (!hor && Math.abs(seq[j].x - seq[0].x) > 0.5) return seq[j].x + (seq[j].y - seq[0].y) * 1e-3 * Math.sign(seq[j].x - seq[0].x);
          }
          const z = seq[seq.length - 1];
          return hor ? z.y : z.x;
        };
        const sorted = list.map((a) => ({ a, k: key(a) })).sort((p, q) => p.k - q.k || p.a.i - q.a.i).map((x) => x.a);
        const [lo, hi] = rangeOf(b, side);
        const n = sorted.length;
        const sp = Math.min(16, Math.max(6, (hi - lo) / Math.max(1, n - 1)));
        sorted.forEach((a, j) => { off.set(`${a.i}:${a.end}`, clamp((j - (n - 1) / 2) * sp, lo, hi)); });
      }
      // Keep straight edges straight: a lone end adopts the offset of the shared end.
      geo.routes.forEach((r, i) => {
        if (!r || r.type !== 'direct') return;
        const k0 = `${i}:0`, k1 = `${i}:1`;
        const e = edges[i];
        const n0 = (att.get(`${e.from}:${r.sa}`) || []).length, n1 = (att.get(`${e.to}:${r.sb}`) || []).length;
        if (off.has(k0) && n1 < 2) { const [lo, hi] = rangeOf(geo.boxes[e.to], r.sb); off.set(k1, clamp(off.get(k0), lo, hi)); }
        else if (off.has(k1) && n0 < 2) { const [lo, hi] = rangeOf(geo.boxes[e.from], r.sa); off.set(k0, clamp(off.get(k1), lo, hi)); }
      });
      geo.routes.forEach((r, i) => {
        if (!r || !r.sa || r.type === 'curve' || r.type === 'loop' || r.type === 'raw') return;
        const oa = off.get(`${i}:0`) || 0, ob = off.get(`${i}:1`) || 0;
        if (!oa && !ob) return;
        const e = edges[i];
        const A = geo.boxes[e.from], B = geo.boxes[e.to];
        if (r.type === 'via') { geo.routes[i] = Object.assign(viaRouteOff(geo, e, A, B, r, oa, ob), { score: r.score }); return; }
        let type = r.type, lane = r.lane;
        let nr = buildRoute(A, r.sa, B, r.sb, oa, ob, type, lane);
        if (type === 'direct' && nr.pts.length !== 2) {
          const hor = r.sa === 'e' || r.sa === 'w';
          type = hor ? 'HVH' : 'VHV';
          lane = hor ? (r.S.x + r.E.x) / 2 : (r.S.y + r.E.y) / 2;
          nr = buildRoute(A, r.sa, B, r.sb, oa, ob, type, lane);
        }
        if (validRoute(nr)) geo.routes[i] = Object.assign(nr, { score: r.score, oa, ob });
      });
    }
    function viaRouteOff(geo, e, A, B, r, oa, ob) {
      const save = e.port;
      e.port = [r.sa, r.sb];
      const base = viaRoute(geo, e, A, B);
      e.port = save;
      const S = portPt(A, r.sa, oa), E = portPt(B, r.sb, ob);
      const pts = base.pts.slice();
      const fix = (i, P, side) => {
        const hor = side === 'e' || side === 'w';
        pts[i] = P;
        const j = i === 0 ? 1 : pts.length - 2;
        if (hor) pts[j] = { x: pts[j].x, y: P.y }; else pts[j] = { x: P.x, y: pts[j].y };
      };
      fix(0, S, r.sa);
      fix(pts.length - 1, E, r.sb);
      return { pts: simplify(pts), S, E, sa: r.sa, sb: r.sb, type: 'via' };
    }
    // Moves middle segments of different edges apart when they run on top of each other.
    function separateLanes(geo) {
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        geo.routes.forEach((r, i) => {
          if (!r || (r.type !== 'HVH' && r.type !== 'VHV')) return;
          const p = r.pts;
          if (p.length < 4) return;
          const mi = p.findIndex((q, j) => j > 0 && j < p.length - 1 && (r.type === 'HVH' ? Math.abs(q.x - r.lane) < 0.6 : Math.abs(q.y - r.lane) < 0.6));
          if (mi < 1 || mi >= p.length - 1) return;
          const a = p[mi], b = p[mi + 1];
          if (!b) return;
          let clash = false;
          geo.routes.forEach((q, j) => {
            if (j === i || !q || !q.pts || clash) return;
            for (let k = 1; k < q.pts.length; k++) if (overlapLen(a, b, q.pts[k - 1], q.pts[k]) > 3) { clash = true; break; }
          });
          if (!clash) return;
          const e = edges[i];
          const A = geo.boxes[e.from], B = geo.boxes[e.to];
          for (const delta of [10, -10, 20, -20]) {
            const nr = buildRoute(A, r.sa, B, r.sb, r.oa || 0, r.ob || 0, r.type, r.lane + delta);
            if (!validRoute(nr)) continue;
            const s = scoreRoute(geo, e, nr, A, B);
            if (s < 1e4) { geo.routes[i] = Object.assign(nr, { score: s, oa: r.oa, ob: r.ob }); moved = true; break; }
          }
        });
        if (!moved) break;
      }
    }

    // ---------------------------------------------------------------- labels
    function placeLabels(geo) {
      const fails = [];
      geo.labels = [];
      const blockers = geo.boxes.map((b) => inflate(b, 3));
      for (const gr of geo.gRects || []) if (gr) blockers.push(inflate(gr.tab, 2));
      for (const it of geo.boxes) if (it.it.badgeBox) blockers.push(it.it.badgeBox);
      for (const x of geo.extras) if (x && x.box) blockers.push(x.box);
      const placed = [];
      // Self-loop labels first: their place is fixed by the loop.
      edges.forEach((e, i) => {
        const r = geo.routes[i];
        if (!r || r.type !== 'loop' || !e.lab) return;
        placed.push(r.lb);
        geo.labels[i] = { box: r.lb, lab: e.lab };
      });
      const order = edges.map((e, i) => i).sort((a, b) => (edges[b].lab ? edges[b].lab.w : 0) - (edges[a].lab ? edges[a].lab.w : 0) || a - b);
      for (const i of order) {
        const e = edges[i], r = geo.routes[i];
        if (!e.lab || !r || r.type === 'loop') continue;
        const res = findSpot(geo, e, r, blockers, placed);
        if (res.box) {
          placed.push(res.box);
          geo.labels[i] = { box: res.box, lab: e.lab, soft: res.soft };
          if ((res.soft || res.beside) && res.target) fails.push({ i, soft: true, at: res.target, ideal: res.ideal, need: { w: e.lab.w, h: e.lab.h }, msg: '' });
        }
        else fails.push({ i, at: res.target, seg: res.seg, need: res.need, msg: `${e.name} label "${e.labelText}" collides with ${res.hit || 'other parts'}; move the nodes apart, set labelAt or shorten the label` });
      }
      return fails;
    }
    function findSpot(geo, e, r, blockers, placed) {
      const pts = r.pts;
      const L = polyLen(pts);
      const lw = e.lab.w, lh = e.lab.h;
      // Preferred position: labelAt along the whole edge, else the middle of the longest straight run.
      let target, ideal = null;
      if (e.labelAt != null) target = clamp(Number(e.labelAt), 0, 1) * L;
      else if (r.type === 'curve') target = L / 2;
      else {
        // The middle of the longest straight run; but when one end of the edge shares its node side with
        // other edges, prefer the run at the quieter end so the label stays clearly with its own edge.
        const segs = [];
        let acc = 0;
        for (let i = 1; i < pts.length; i++) {
          const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
          const hor = Math.abs(pts[i].y - pts[i - 1].y) < 0.5;
          segs.push({ l, mid: acc + l / 2, need: (hor ? lw : lh) + 2 * AH + 8, hor, x: (pts[i].x + pts[i - 1].x) / 2, y: (pts[i].y + pts[i - 1].y) / 2 });
          acc += l;
        }
        let best = segs[0];
        for (const sg of segs) if (sg.l > best.l + 8) best = sg;
        target = best.mid;
        ideal = best;
        const crowdA = r.sa ? usage(geo, e.from, r.sa) : 0, crowdB = r.sb ? usage(geo, e.to, r.sb) : 0;
        if (segs.length > 1 && crowdA !== crowdB) {
          const quiet = crowdA > crowdB ? segs[segs.length - 1] : segs[0];
          ideal = quiet;
          if (quiet.l >= quiet.need) target = quiet.mid;
        }
      }
      const headEnd = e.head ? AH + 2 : 2, headStart = e.tail ? AH + 2 : 2;
      const boxAt = (p, perp) => {
        const hor = Math.abs(p.dx) >= Math.abs(p.dy);
        let cx = p.x, cy = p.y;
        if (perp) { if (hor) cy += perp * (lh / 2 + 4); else cx += perp * (lw / 2 + 5); }
        return { x: cx - lw / 2, y: cy - lh / 2, w: lw, h: lh };
      };
      const hitName = (bx) => {
        for (const b of geo.boxes) if (rectsHit(bx, inflate(b, 3))) return `node "${b.it.id}"`;
        return null;
      };
      const ok = (bx) => !blockers.some((b) => rectsHit(bx, b)) && !placed.some((b) => rectsHit(bx, b, 2));
      const crossings = (bx) => {
        let n = 0;
        geo.routes.forEach((q) => {
          if (!q || !q.pts || q === r) return;
          if (!q.bb) q.bb = ptsBox(q.pts);
          if (!rectsHit(bx, q.bb, 1)) return;
          for (let k = 1; k < q.pts.length; k++) if (segHitsRect(q.pts[k - 1], q.pts[k], bx)) n++;
        });
        for (const gr of geo.gRects || []) {
          if (!gr) continue;
          // Labels keep 5 px away from group borders, inside or outside.
          const R = inflate(gr.r, -5), O = inflate(gr.r, 5);
          const inside = bx.x >= R.x && bx.y >= R.y && bx.x + bx.w <= R.x + R.w && bx.y + bx.h <= R.y + R.h;
          if (!inside && rectsHit(bx, O)) n++;
        }
        return n;
      };
      let soft = null;
      const step = 4;
      const N = Math.ceil(L / step) + 1;
      for (let k = 0; k <= N; k++) {
        for (const sgn of k ? [1, -1] : [1]) {
          const t = target + sgn * k * step;
          const p = pointAt(pts, t);
          const hor = Math.abs(p.dx) >= Math.abs(p.dy);
          const ext = hor ? lw / 2 : lh / 2;
          if (r.type !== 'curve' && (t < ext + headStart || t > L - ext - headEnd)) continue;
          const bx = boxAt(p, 0);
          if (!ok(bx)) continue;
          const c = crossings(bx);
          if (!c) return { box: bx };
          if (!soft || c < soft.c) soft = { box: bx, c };
        }
        if (soft && k * step > 60) break;
      }
      // Beside the line.
      for (let k = 0; k <= N; k += 2) {
        for (const sgn of k ? [1, -1] : [1]) {
          const t = clamp(target + sgn * k * step, 0, L);
          const p = pointAt(pts, t);
          for (const perp of [-1, 1]) {
            const bx = boxAt(p, perp);
            if (ok(bx) && !crossings(bx)) return { box: bx, beside: true, target: pointAt(pts, target), ideal };
          }
        }
      }
      if (soft) return { box: soft.box, soft: true, target: pointAt(pts, target), ideal };
      const p = pointAt(pts, target);
      return { box: null, target: p, seg: p.seg, hit: hitName(boxAt(p, 0)), need: { w: lw, h: lh } };
    }
    // Wider column gutters must keep the grid inside the width; taller row gutters are always fine.
    function growX(geo, k, add) {
      if (add <= 0 || geo.gridW + add > budgetW) return false;
      gx[k] += add;
      return true;
    }
    function widen(geo, fl) {
      const p = fl.at;
      if (!p) return false;
      const hor = Math.abs(p.dx) >= Math.abs(p.dy);
      if (fl.soft && fl.ideal && fl.ideal.l < fl.ideal.need) {
        // The label's own quiet run is too short: lengthen it by widening the gutter it crosses.
        const id = fl.ideal, lanes = id.hor ? geo.laneX : geo.laneY, gut = id.hor ? gx : gy;
        let k = -1, bestD = Infinity;
        lanes.forEach((v, j) => { const d = Math.abs(v - (id.hor ? id.x : id.y)); if (d < bestD) { bestD = d; k = j; } });
        if (k < 0 || gut[k] > 260) return false;
        const add = Math.min(90, id.need - id.l + 4);
        if (id.hor) return growX(geo, k, add);
        gut[k] += add;
        return true;
      }
      if (fl.soft) {
        const lanes = hor ? geo.laneX : geo.laneY, gut = hor ? gx : gy;
        let k = -1, bestD = Infinity;
        lanes.forEach((v, j) => { const d = Math.abs(v - (hor ? p.x : p.y)); if (d < bestD) { bestD = d; k = j; } });
        if (k < 0 || bestD > gut[k]) return false;
        const want = (hor ? fl.need.w * 2 : fl.need.h * 2) + 2 * D.stub + AH + 8;
        if (gut[k] >= want || gut[k] > 260) return false;
        const add = Math.min(want, gut[k] + 90) - gut[k];
        if (hor) return growX(geo, k, add);
        gut[k] += add;
        return true;
      }
      if (hor) {
        let k = -1, bestD = Infinity;
        geo.laneX.forEach((x, j) => { const d = Math.abs(x - p.x); if (d < bestD) { bestD = d; k = j; } });
        if (k < 0) return false;
        const add = Math.min(90, fl.need.w + 2 * D.stub + AH + 8 - gx[k]);
        if (add <= 2) { gx[k] += 24; return gx[k] < 400; }
        gx[k] += add;   // a label that collides with a node: room wins over the width budget
        return true;
      }
      let k = -1, bestD = Infinity;
      geo.laneY.forEach((y, j) => { const d = Math.abs(y - p.y); if (d < bestD) { bestD = d; k = j; } });
      if (k < 0) return false;
      const add = Math.min(60, fl.need.h + 2 * D.stub + AH + 6 - gy[k]);
      if (add <= 2) { gy[k] += 18; return gy[k] < 300; }
      gy[k] += add;
      return true;
    }

    // ---------------------------------------------------------------- groups and output
    function groupRects(geo) {
      return groups.map((gr, i) => {
        const mem = gr.members.map((j) => geo.boxes[j]).filter(Boolean);
        if (!mem.length) return null;
        const bb = bboxOf(mem.map((b) => (b.it.badgeBox ? bboxOf([b, b.it.badgeBox]) : b)));
        const p = padOf(i);
        const r = { x: bb.x - p, y: bb.y - p - GROUP_TOP, w: bb.w + 2 * p, h: bb.h + 2 * p + GROUP_TOP };
        const tw = gr.label ? measure(gr.label, FS.group, 600) + 24 : 0;
        if (tw > r.w) r.w = tw;
        const tab = { x: r.x + 6, y: r.y + 3, w: tw ? tw - 10 : 0, h: tw ? 21 : 0 };
        return { r, gr, i, tab, inner: depthIn[i] > 0 };
      });
    }
    function finish(geo, gRects) {
      // Group overlap checks: non-members inside a group, partial overlaps between groups.
      gRects.forEach((g1) => {
        if (!g1) return;
        geo.boxes.forEach((b, j) => {
          if (g1.gr.members.includes(j) || b.it.kind === 'note') return;
          if (rectsHit(g1.r, b, -2)) problems.push(`group "${g1.gr.label}" covers node "${b.it.id}", which is not one of its nodes; move the node out or add it to the group`);
        });
      });
      gRects.forEach((a, i) => gRects.forEach((b, j) => {
        if (!a || !b || j <= i) return;
        const A = new Set(a.gr.members), B = new Set(b.gr.members);
        const nested = [...A].every((x) => B.has(x)) || [...B].every((x) => A.has(x));
        if (!nested && rectsHit(a.r, b.r, -1)) problems.push(`groups "${a.gr.label}" and "${b.gr.label}" overlap; a group must contain another completely or stay apart`);
      }));
      return { geo, gRects, problems, D };
    }
  }

  // ---------------------------------------------------------------- drawing edges
  function arrowHead(tip, dx, dy, style) {
    const L = style === 'tri' ? 13 : style === 'open' ? 9 : AH, hw = style === 'tri' ? 7 : style === 'open' ? 4.6 : 4.4;
    const bx = tip.x - dx * L, by = tip.y - dy * L, nx = -dy, ny = dx;
    if (style === 'open') return { svg: `<path d="M${f(bx + nx * hw)} ${f(by + ny * hw)}L${f(tip.x)} ${f(tip.y)}L${f(bx - nx * hw)} ${f(by - ny * hw)}" class="d-s"/>`, back: 0.5 };
    if (style === 'tri') return { svg: `<path d="M${f(tip.x)} ${f(tip.y)}L${f(bx + nx * hw)} ${f(by + ny * hw)}L${f(bx - nx * hw)} ${f(by - ny * hw)}Z" class="d-sf"/>`, back: L };
    if (style === 'diamond' || style === 'diamond-o') {
      const DL = 17, DW = 6.2;
      const mx = tip.x - dx * DL / 2, my = tip.y - dy * DL / 2, ex = tip.x - dx * DL, ey = tip.y - dy * DL;
      return { svg: `<path d="M${f(tip.x)} ${f(tip.y)}L${f(mx + nx * DW)} ${f(my + ny * DW)}L${f(ex)} ${f(ey)}L${f(mx - nx * DW)} ${f(my - ny * DW)}Z" class="${style === 'diamond' ? 'd-f' : 'd-sf'}" ${style === 'diamond' ? `stroke-linejoin="round"` : ''}/>`, back: DL };
    }
    if (style === 'dot') return { svg: `<circle cx="${f(tip.x)}" cy="${f(tip.y)}" r="4" class="d-f"/>`, back: 3 };
    return { svg: `<path d="M${f(tip.x)} ${f(tip.y)}L${f(bx + nx * hw)} ${f(by + ny * hw)}L${f(bx - nx * hw)} ${f(by - ny * hw)}Z" class="d-f"/>`, back: L - 1 };
  }
  const KIND_CLS = { call: '', event: ' d-dash', return: ' d-dash2 d-thin', data: '', dependency: ' d-dash', implementation: ' d-dash' };
  /** SVG for a routed edge: line, heads, and its label pill. */
  function drawEdge(r, e, lab) {
    const tone = toneOf(e.tone);
    const cls = `d-s${KIND_CLS[e.kind] || ''}${tone === 'accent' || tone === 'hot' ? ' d-bold' : ''}`;
    let pts = r.pts.map((p) => ({ x: p.x, y: p.y }));
    let heads = '';
    const cut = (atEnd, back) => {
      if (pts.length < 2 || !back) return;
      const i = atEnd ? pts.length - 1 : 0, j = atEnd ? pts.length - 2 : 1;
      const a = pts[j], b = pts[i];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      const k = Math.min(back, l - 0.5) / (l || 1);
      pts[i] = { x: b.x - (b.x - a.x) * k, y: b.y - (b.y - a.y) * k };
    };
    let d;
    if (r.type === 'curve') {
      const S = r.S, E = r.E, Q = r.Q;
      const ex = E.x - Q.x, ey = E.y - Q.y, el2 = Math.hypot(ex, ey) || 1;
      const sx = S.x - Q.x, sy = S.y - Q.y, sl2 = Math.hypot(sx, sy) || 1;
      let E2 = E, S2 = S;
      if (e.head) { const h = arrowHead(E, ex / el2, ey / el2, e.head); heads += h.svg; E2 = { x: E.x - (ex / el2) * h.back, y: E.y - (ey / el2) * h.back }; }
      if (e.tail) { const h = arrowHead(S, sx / sl2, sy / sl2, e.tail); heads += h.svg; S2 = { x: S.x - (sx / sl2) * h.back, y: S.y - (sy / sl2) * h.back }; }
      d = `M${f(S2.x)} ${f(S2.y)}Q${f(Q.x)} ${f(Q.y)} ${f(E2.x)} ${f(E2.y)}`;
    } else if (r.type === 'loop') {
      const { P1, P2, C1, C2 } = r;
      const tx = P2.x - C2.x, ty = P2.y - C2.y, tl = Math.hypot(tx, ty) || 1;
      let P2b = P2;
      if (e.head) { const h = arrowHead(P2, tx / tl, ty / tl, e.head); heads += h.svg; P2b = { x: P2.x - (tx / tl) * h.back, y: P2.y - (ty / tl) * h.back }; }
      d = `M${f(P1.x)} ${f(P1.y)}C${f(C1.x)} ${f(C1.y)} ${f(C2.x)} ${f(C2.y)} ${f(P2b.x)} ${f(P2b.y)}`;
    } else {
      if (e.head && pts.length >= 2) {
        const a = pts[pts.length - 2], b = pts[pts.length - 1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const h = arrowHead(b, (b.x - a.x) / l, (b.y - a.y) / l, e.head);
        heads += h.svg;
        cut(true, h.back);
      }
      if (e.tail && pts.length >= 2) {
        const a = pts[1], b = pts[0], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const h = arrowHead(b, (b.x - a.x) / l, (b.y - a.y) / l, e.tail);
        heads += h.svg;
        cut(false, h.back);
      }
      d = r.type === 'raw' ? pathD(pts) : roundedPath(pts, 7);
    }
    let s = `<path d="${d}" class="${cls}"/>${heads}`;
    let top = '';
    if (lab) top = drawPill(lab.box, lab.lab, tone);
    return { line: g(`d-edge${tone !== 'default' ? ` d-tone-${tone}` : ''}`, s), top: top ? g(`d-elabel${tone !== 'default' ? ` d-tone-${tone}` : ''}`, top) : '' };
  }
  function stepBadge(cx, cy, n) {
    const w = Math.max(19, measure(n, FS.small, 700) + 9);
    return `<rect x="${f(cx - w / 2)}" y="${f(cy - 9.5)}" width="${f(w)}" height="19" rx="9.5" class="d-step"/>${txt(cx, cy, n, { size: FS.small, weight: 700, anchor: 'middle', cls: 'd-step-t' })}`;
  }
  /** Label pill (with an optional step badge on its left) in box b. */
  function drawPill(b, lab, tone) {
    let s = '';
    let x = b.x;
    const cy = b.y + b.h / 2;
    if (lab.step) { s += stepBadge(x + lab.bw / 2, cy, lab.step); x += lab.bw + 3; }
    if (lab.lines.length) {
      const w = lab.pw;
      const mark = tone === 'hot' || tone === 'warn';
      s += `<rect x="${f(x)}" y="${f(b.y)}" width="${f(w)}" height="${f(b.h)}" rx="${f(Math.min(9.5, b.h / 2))}" class="${mark ? 'd-pill-mark' : 'd-bg'}"/>`;
      s += block(x + w / 2, cy, lab.lines, { size: FS.edge, weight: 500, anchor: 'middle', lh: LH.edge, cls: tone === 'default' || tone === 'muted' ? (tone === 'muted' ? 'd-m' : 'd-t') : 'd-tc' });
    }
    return s;
  }

  // ================================================================== arch, state and class models
  const EDGE_KINDS = ['call', 'event', 'data', 'return'];
  const DIRS = ['forward', 'both', 'none'];
  const LABEL_W = { wide: 150, compact: 120, tight: 92 };
  const MAX_CELL = 60;   // positions beyond this are invalid (validation says so) and get auto-placed
  const okCell = (c, r) => isInt(c) && isInt(r) && c >= 0 && r >= 0 && c <= MAX_CELL && r <= MAX_CELL;
  function cellOf(n) {
    if (isArr(n.at) && n.at.length >= 2 && okCell(n.at[0], n.at[1])) return [n.at[0], n.at[1]];
    if (okCell(n.col, n.row)) return [n.col, n.row];
    return null;
  }
  function spanOf(n) {
    if (isArr(n.span) && n.span.length >= 2 && isInt(n.span[0]) && isInt(n.span[1]) && n.span[0] >= 1 && n.span[1] >= 1) return [Math.min(n.span[0], 12), Math.min(n.span[1], 12)];
    return [1, 1];
  }
  /** Gives items without a valid position the next free cell after the placed ones (row-major). */
  function autoPlace(list) {
    const used = new Set();
    for (const it of list) if (it.col != null) for (let c = it.col; c < it.col + it.cs; c++) for (let r = it.row; r < it.row + it.rs; r++) used.add(`${c},${r}`);
    const maxC = Math.max(2, ...list.filter((x) => x.col != null).map((x) => x.col + x.cs));
    let k = 0;
    for (const it of list) {
      if (it.col != null) continue;
      while (used.has(`${k % maxC},${Math.floor(k / maxC)}`)) k++;
      it.col = k % maxC; it.row = Math.floor(k / maxC); it.cs = 1; it.rs = 1;
      used.add(`${it.col},${it.row}`);
    }
  }
  const tSide = (s, t) => (t ? SWAP_SIDE[s] || s : s);
  function normPort(p, t) {
    if (!isArr(p) || p.length < 2) return null;
    const a = String(p[0]), b = String(p[1]);
    if (!DV[a] || !DV[b]) return null;
    return [tSide(a, t), tSide(b, t)];
  }
  function normVia(v, t) {
    if (!isArr(v)) return null;
    const out = v.filter((p) => isArr(p) && p.length >= 2 && okCell(p[0], p[1])).slice(0, 12).map((p) => (t ? [p[1], p[0]] : [p[0], p[1]]));
    return out.length ? out : null;
  }
  function placeItems(list, t) {
    for (const it of list) {
      if (it.col == null) continue;
      if (t) { [it.col, it.row] = [it.row, it.col]; [it.cs, it.rs] = [it.rs, it.cs]; }
    }
    autoPlace(list);
  }

  function archModel(spec, D, t) {
    const items = [];
    const idx = new Map();
    (isArr(spec.nodes) ? spec.nodes : []).forEach((n, i) => {
      if (!isObj(n)) return;
      const type = NODE_TYPES[n.type] ? n.type : 'box';
      const m = measureNode(type, n.label != null ? n.label : n.id, n.sub, D, type === 'note' ? { weight: 400, fs: FS.note, maxLines: 6 } : null);
      const cell = cellOf(n), span = spanOf(n);
      const it = { id: str(n.id), kind: 'node', type, shape: type, col: cell ? cell[0] : null, row: cell ? cell[1] : null, cs: span[0], rs: span[1], w: m.w, h: m.h, ay: m.ay, m, tone: n.tone, badge: n.badge, index: i };
      if (n.badge) it.badgeW = measure(str(n.badge), FS.small, 700) + 12;
      items.push(it);
      if (n.id != null && !idx.has(str(n.id))) idx.set(str(n.id), items.length - 1);
    });
    (isArr(spec.notes) ? spec.notes : []).forEach((n, i) => {
      if (!isObj(n)) return;
      const m = measureNode('note', n.text, null, { prefW: Math.min(D.prefW + 20, 170), maxW: 210 }, { weight: 400, fs: FS.note, maxLines: 7 });
      const cell = cellOf(n);
      items.push({ id: `note ${i + 1}`, kind: 'note', type: 'note', shape: 'note', col: cell ? cell[0] : null, row: cell ? cell[1] : null, cs: 1, rs: 1, w: m.w, h: m.h, ay: m.ay, m, tone: n.tone, index: i });
    });
    placeItems(items, t);
    const edges = [];
    (isArr(spec.edges) ? spec.edges : []).forEach((e, i) => {
      if (!isObj(e)) return;
      const from = idx.get(str(e.from)), to = idx.get(str(e.to));
      if (from == null || to == null) return;
      const kind = EDGE_KINDS.includes(e.kind) ? e.kind : 'call';
      const dir = DIRS.includes(e.dir) ? e.dir : (kind === 'data' ? 'none' : 'forward');
      const hs = kind === 'return' ? 'open' : 'fill';
      edges.push({
        i, from, to, kind, tone: e.tone,
        head: dir === 'forward' || dir === 'both' ? hs : null, tail: dir === 'both' ? hs : null,
        lab: measureEdgeLabel(e.label, e.step, LABEL_W[D.name]), labelText: str(e.label), labelAt: isNum(e.labelAt) ? e.labelAt : null,
        curve: isNum(e.curve) && e.curve > 0 ? e.curve : 0, via: normVia(e.via, t), port: normPort(e.port, t),
        name: `edge ${i + 1} (${str(e.from)} → ${str(e.to)})`,
      });
    });
    const groups = (isArr(spec.groups) ? spec.groups : []).filter(isObj).map((gr) => ({ label: str(gr.label), tone: gr.tone, members: (isArr(gr.nodes) ? gr.nodes : []).map((id) => idx.get(str(id))).filter((x) => x != null) }));
    return { items, edges, groups };
  }

  function stateModel(spec, D, t) {
    const items = [];
    const idx = new Map();
    const markers = [];
    (isArr(spec.states) ? spec.states : []).forEach((s, i) => {
      if (!isObj(s)) return;
      const m = measureNode('state', s.label != null ? s.label : s.id, s.sub, D);
      const cell = cellOf(s), span = spanOf(s);
      items.push({ id: str(s.id), kind: 'state', type: 'state', shape: 'state', col: cell ? cell[0] : null, row: cell ? cell[1] : null, cs: span[0], rs: span[1], w: m.w + (s.final ? 8 : 0), h: m.h + (s.final ? 6 : 0), ay: (m.h + (s.final ? 6 : 0)) / 2, m, tone: s.tone, final: !!s.final, index: i });
      if (s.id != null && !idx.has(str(s.id))) idx.set(str(s.id), items.length - 1);
      if (s.initial) markers.push(items.length - 1);
    });
    placeItems(items, t);
    const edges = [];
    (isArr(spec.transitions) ? spec.transitions : []).forEach((e, i) => {
      if (!isObj(e)) return;
      const from = idx.get(str(e.from)), to = idx.get(str(e.to));
      if (from == null || to == null) return;
      edges.push({
        i, from, to, kind: 'call', tone: e.tone, head: 'fill', tail: null,
        lab: measureEdgeLabel(e.label, null, LABEL_W[D.name]), labelText: str(e.label), labelAt: isNum(e.labelAt) ? e.labelAt : null,
        curve: isNum(e.curve) && e.curve > 0 ? e.curve : 0, via: normVia(e.via, t), port: normPort(e.port, t),
        name: `transition ${i + 1} (${str(e.from)} → ${str(e.to)})`,
      });
    });
    return { items, edges, groups: [], markers };
  }

  const STEREOTYPES = ['class', 'interface', 'abstract', 'enum', 'record', 'sealed'];
  const REL_KINDS = ['inheritance', 'implementation', 'association', 'aggregation', 'composition', 'dependency'];
  function measureClass(c) {
    const name = str(c.name != null ? c.name : c.id);
    const stereo = STEREOTYPES.includes(c.stereotype) && c.stereotype !== 'class' ? `«${c.stereotype}»` : '';
    const fields = (isArr(c.fields) ? c.fields : []).map(str), methods = (isArr(c.methods) ? c.methods : []).map(str);
    const nameW = measure(name, FS.label, 700), stW = stereo ? measure(stereo, FS.sub) : 0;
    const memW = Math.max(0, ...fields.map((x) => measureMono(x, FS.mono)), ...methods.map((x) => measureMono(x, FS.mono)));
    const w = Math.ceil(Math.max(128, nameW + 32, stW + 32, memW + 26));
    const head = 10 + (stereo ? LH.sub : 0) + 18 + 9;
    const fh = fields.length ? fields.length * LH.mono + 12 : 0, mh = methods.length ? methods.length * LH.mono + 12 : 0;
    return { name, stereo, fields, methods, w, h: Math.ceil(head + fh + mh), head, fh, mh, italic: c.stereotype === 'abstract' };
  }
  SHAPES.classbox = Object.assign({}, rectShape(5, 12, 10, 'd-n'), { range: (b, side) => (side === 'n' || side === 's' ? [-b.w / 2 + 12, b.w / 2 - 12] : [-b.h / 2 + 10, b.h / 2 - 10]) });
  function classModel(spec, D, t) {
    const items = [];
    const idx = new Map();
    (isArr(spec.classes) ? spec.classes : []).forEach((c, i) => {
      if (!isObj(c)) return;
      const cm = measureClass(c);
      const cell = cellOf(c), span = spanOf(c);
      items.push({ id: str(c.id), kind: 'class', type: 'classbox', shape: 'classbox', col: cell ? cell[0] : null, row: cell ? cell[1] : null, cs: span[0], rs: span[1], w: cm.w, h: cm.h, ay: cm.h / 2, cm, tone: c.tone, index: i });
      if (c.id != null && !idx.has(str(c.id))) idx.set(str(c.id), items.length - 1);
    });
    placeItems(items, t);
    const edges = [];
    (isArr(spec.relations) ? spec.relations : []).forEach((e, i) => {
      if (!isObj(e)) return;
      const from = idx.get(str(e.from)), to = idx.get(str(e.to));
      if (from == null || to == null) return;
      const kind = REL_KINDS.includes(e.kind) ? e.kind : 'association';
      const nav = e.navigable === true;
      let head = null, tail = null;
      if (kind === 'inheritance' || kind === 'implementation') head = 'tri';
      else if (kind === 'dependency') head = 'open';
      else if (nav) head = 'open';
      if (kind === 'aggregation') tail = 'diamond-o';
      if (kind === 'composition') tail = 'diamond';
      const mults = { from: e.fromMult != null ? str(e.fromMult) : '', to: e.toMult != null ? str(e.toMult) : '' };
      const decoW = (x) => (x === 'diamond' || x === 'diamond-o' ? 17 : x === 'tri' ? 13 : x ? 9 : 0);
      const mW = (t) => (t ? measure(t, FS.small) + 10 : 0);
      const extraW = decoW(head) + decoW(tail) + mW(mults.from) + mW(mults.to) + 10;
      const extraH = decoW(head) + decoW(tail) + (mults.from ? 16 : 0) + (mults.to ? 16 : 0);
      edges.push({
        i, from, to, kind, tone: e.tone, head, tail, mults, extraW, extraH,
        lab: measureEdgeLabel(e.label, null, LABEL_W[D.name]), labelText: str(e.label), labelAt: isNum(e.labelAt) ? e.labelAt : null,
        curve: isNum(e.curve) && e.curve > 0 ? e.curve : 0, via: normVia(e.via, t), port: normPort(e.port, t),
        name: `relation ${i + 1} (${str(e.from)} → ${str(e.to)})`,
      });
    });
    // Multiplicities need a little more room in the gutters.
    return { items, edges, groups: [] };
  }

  function drawClassBox(b, cm, tone) {
    let s = `<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" rx="5" class="d-n"/>`;
    s += `<path d="M${f(b.x + 0.75)} ${f(b.y + cm.head)}V${f(b.y + 5)}Q${f(b.x + 0.75)} ${f(b.y + 0.75)} ${f(b.x + 5)} ${f(b.y + 0.75)}H${f(b.x + b.w - 5)}Q${f(b.x + b.w - 0.75)} ${f(b.y + 0.75)} ${f(b.x + b.w - 0.75)} ${f(b.y + 5)}V${f(b.y + cm.head)}Z" class="d-bg2"/>`;
    let y = b.y + 10;
    const cx = b.x + b.w / 2;
    if (cm.stereo) { s += txt(cx, y + LH.sub / 2, cm.stereo, { size: FS.sub, anchor: 'middle', cls: 'd-m' }); y += LH.sub; }
    s += txt(cx, y + 9, cm.name, { size: FS.label, weight: 700, anchor: 'middle', italic: cm.italic });
    y = b.y + cm.head;
    const sep = (yy) => `<path d="M${f(b.x)} ${f(yy)}H${f(b.x + b.w)}" class="d-s d-thin"/>`;
    s += sep(y);
    const mem = (list) => { let out = ''; list.forEach((m, i) => { out += txt(b.x + 13, y + 6 + LH.mono * (i + 0.5), m, { size: FS.mono, cls: 'd-t d-mono' }); }); return out; };
    if (cm.fields.length) { s += mem(cm.fields); y += cm.fh; if (cm.methods.length) s += sep(y); }
    if (cm.methods.length) s += mem(cm.methods);
    return `<g class="d-node d-class${toneOf(tone) !== 'default' ? ` d-tone-${toneOf(tone)}` : ''}">${s}${toneMarker(toneOf(tone), b.x + b.w - 2, b.y + b.h - 2)}</g>`;
  }

  /** Draws a grid-engine result. */
  function drawGridScene(res, model, spec, D) {
    const { geo, gRects } = res;
    let back = '', lines = '', nodes = '', top = '';
    const bounds = [];
    if (spec.grid === true) back += `<rect x="${f(-D.gx / 2)}" y="${f(-D.gy / 2)}" width="${f(geo.gridW + D.gx)}" height="${f(geo.gridH + D.gy)}" class="d-gridbg"/>`;
    for (const gr of gRects) {
      if (!gr) continue;
      const tone = toneOf(gr.gr.tone);
      const dash = tone === 'warn' || tone === 'hot';
      let s = `<rect x="${f(gr.r.x)}" y="${f(gr.r.y)}" width="${f(gr.r.w)}" height="${f(gr.r.h)}" rx="14" class="d-grp${dash ? ' d-dash' : ''}"/>`;
      if (gr.inner || tone !== 'default') s += `<rect x="${f(gr.r.x)}" y="${f(gr.r.y)}" width="${f(gr.r.w)}" height="${f(gr.r.h)}" rx="14" class="d-tint3"/>`;
      if (gr.gr.label) s += txt(gr.r.x + 13, gr.r.y + 14, gr.gr.label, { size: FS.group, weight: 600, cls: 'd-grp-t' });
      back += g(`d-group${tone !== 'default' ? ` d-tone-${tone}` : ''}`, s);
      bounds.push(gr.r);
    }
    geo.routes.forEach((r, i) => {
      if (!r) return;
      const e = model.edges[i];
      const lab = geo.labels[i];
      const d = drawEdge(r, e, lab);
      lines += d.line; top += d.top;
      for (const p of r.pts) bounds.push({ x: p.x - 3, y: p.y - 3, w: 6, h: 6 });
      if (r.type === 'loop') bounds.push({ x: Math.min(r.C1.x, r.C2.x) - 2, y: Math.min(r.C1.y, r.C2.y) - 2, w: Math.abs(r.C1.x - r.C2.x) + 4, h: Math.abs(r.C1.y - r.C2.y) + 4 });
      if (lab) bounds.push(lab.box);
      if (e.mults && (e.mults.from || e.mults.to)) {
        const mt = multLabels(r, e, geo);
        top += mt.svg;
        bounds.push(...mt.boxes);
      }
    });
    for (const x of geo.extras) {
      if (!x || x.kind !== 'initial') continue;
      const d = DV[x.side];
      const tip = x.P;
      const h = arrowHead(tip, -d.x, -d.y, 'fill');
      const from = { x: x.dot.x - d.x * 6, y: x.dot.y - d.y * 6 };
      lines += `<g class="d-edge"><circle cx="${f(x.dot.x)}" cy="${f(x.dot.y)}" r="6" class="d-ink-f"/><path d="M${f(from.x)} ${f(from.y)}L${f(tip.x + d.x * h.back)} ${f(tip.y + d.y * h.back)}" class="d-s"/>${h.svg}</g>`;
      bounds.push(x.box);
    }
    geo.boxes.forEach((b) => {
      const it = b.it;
      bounds.push(b);
      if (it.kind === 'class') { nodes += drawClassBox(b, it.cm, it.tone); return; }
      const dn = drawNode(it.type, b, it.m, { tone: it.tone, badge: it.badge, final: it.final });
      nodes += dn.svg;
      if (dn.badgeBox) bounds.push(dn.badgeBox);
      if (toneOf(it.tone) === 'hot') bounds.push(inflate(b, 6));
    });
    return { body: back + lines + nodes + top, bounds };
  }
  /** Multiplicity texts beside the two ends of a class relation, clear of the boxes and the label. */
  function multLabels(r, e, geo) {
    let svg = '';
    const boxes = [];
    const pts = r.pts;
    const ends = [];
    if (e.mults.from) ends.push({ t: e.mults.from, at: 0, deco: e.tail });
    if (e.mults.to) ends.push({ t: e.mults.to, at: 1, deco: e.head });
    const L = polyLen(pts);
    for (const end of ends) {
      const d = (end.deco === 'diamond' || end.deco === 'diamond-o' ? 17 : end.deco === 'tri' ? 13 : end.deco ? 9 : 0) + 5;
      const p = pointAt(pts, end.at ? L - d : d);
      const ux = end.at ? -p.dx : p.dx, uy = end.at ? -p.dy : p.dy;
      const w = measure(end.t, FS.small) + 2, h = 14;
      const hor = Math.abs(p.dx) >= Math.abs(p.dy);
      const along = hor ? w / 2 : h / 2;
      const bx0 = p.x + ux * along, by0 = p.y + uy * along;
      let best = null;
      for (const sgn of [-1, 1]) {
        const cx = hor ? bx0 : bx0 + sgn * (w / 2 + 5), cy = hor ? by0 + sgn * (h / 2 + 3) : by0;
        const bx = { x: cx - w / 2, y: cy - h / 2, w, h };
        let sc = 0;
        for (const b of geo.boxes) if (rectsHit(bx, b, 1)) sc += 100;
        for (const lb of geo.labels) if (lb && rectsHit(bx, lb.box, 1)) sc += 50;
        for (const bb of boxes) if (rectsHit(bx, bb, 1)) sc += 50;
        for (const q of geo.routes) if (q && q.pts && q !== r) for (let k = 1; k < q.pts.length; k++) if (segHitsRect(q.pts[k - 1], q.pts[k], bx)) sc += 10;
        if (!best || sc < best.s) best = { s: sc, bx, cx, cy };
      }
      boxes.push(best.bx);
      svg += txt(best.cx, best.cy, end.t, { size: FS.small, anchor: 'middle', cls: 'd-t' });
    }
    return { svg, boxes };
  }

  // ================================================================== seq
  const FRAMES = ['loop', 'alt', 'opt', 'par', 'critical'];
  const MSG_KINDS = ['call', 'return', 'event', 'lost'];
  const SEQ_MODES = {
    wide: { name: 'wide', labelW: 330, prefW: 130, maxW: 190, gap: 26, noteW: 240 },
    compact: { name: 'compact', labelW: 170, prefW: 104, maxW: 160, gap: 18, noteW: 180 },
    tight: { name: 'tight', labelW: 104, prefW: 78, maxW: 130, gap: 12, noteW: 140, inlineTime: true, noteOut: 18 },
  };
  function seqLayout(spec, M, X) {
    const actors = (isArr(spec.actors) ? spec.actors : []).filter(isObj);
    const idx = new Map();
    actors.forEach((a, i) => { if (a.id != null && !idx.has(str(a.id))) idx.set(str(a.id), i); });
    const n = actors.length;
    const heads = actors.map((a) => {
      const type = NODE_TYPES[a.type] && a.type !== 'note' ? a.type : 'service';
      return { type, m: measureNode(type, a.label != null ? a.label : a.id, null, { prefW: M.prefW, maxW: M.maxW }, { fs: 13 }) };
    });
    const numbered = spec.numbered === true;
    let counter = 0;
    // Steps as a tree of rows (frames keep their children).
    const problems = [];
    function prep(steps, depth, path) {
      const out = [];
      (isArr(steps) ? steps : []).forEach((st, k) => {
        if (!isObj(st)) return;
        const where = `${path}${k + 1}`;
        if (st.frame != null) {
          const fr = { t: 'frame', kind: FRAMES.includes(st.frame) ? st.frame : 'opt', label: str(st.label), depth, where, steps: prep(st.steps, depth + 1, `${where}.`), tone: st.tone };
          if (isObj(st.else)) fr.elseLabel = str(st.else.label), fr.elseSteps = prep(st.else.steps, depth + 1, `${where}.else.`);
          out.push(fr);
        } else if (st.note != null) {
          const over = (isArr(st.over) ? st.over : st.over != null ? [st.over] : []).map((id) => idx.get(str(id))).filter((x) => x != null);
          out.push({ t: 'note', text: str(st.note), over: over.length ? over : [0], tone: st.tone, where });
        } else if (st.divider != null) {
          out.push({ t: 'divider', text: str(st.divider), where });
        } else {
          const a = idx.get(str(st.from)), b = idx.get(str(st.to));
          if (a == null || b == null) return;
          const kind = MSG_KINDS.includes(st.kind) ? st.kind : 'call';
          const num = numbered || st.num === true ? String(++counter) : '';
          const wr = st.label != null && st.label !== '' ? wrapText(st.label, { size: FS.edge, weight: 500, prefW: M.labelW, maxW: M.labelW + 40, maxLines: 3 }) : { lines: [], w: 0 };
          const bw = num ? Math.max(19, measure(num, FS.small, 700) + 9) : 0;
          out.push({ t: 'msg', a, b, kind, tone: st.tone, lines: wr.lines, lw: wr.w + (wr.lines.length ? 12 : 0) + (bw ? bw + 3 : 0), lh: wr.lines.length ? Math.max(19, wr.lines.length * LH.edge + 4) : (bw ? 19 : 0), num, bw, time: st.time != null ? str(st.time) : '', delay: st.delay === true, self: a === b, where });
        }
      });
      return out;
    }
    const tree = prep(spec.steps, 0, '');
    // Horizontal constraints between lifelines.
    const gap = new Array(Math.max(0, n - 1)).fill(0);
    for (let i = 0; i < n - 1; i++) gap[i] = (heads[i].m.w + heads[i + 1].m.w) / 2 + M.gap;
    const cons = [];
    let rightNeed = 0, leftNeed = 0;
    (function collect(list) {
      for (const r of list) {
        if (r.t === 'frame') { collect(r.steps); if (r.elseSteps) collect(r.elseSteps); continue; }
        if (r.t === 'msg') {
          if (r.self) {
            const need = 34 + 8 + r.lw + 10;
            if (r.a < n - 1) cons.push([r.a, r.a + 1, need]); else rightNeed = Math.max(rightNeed, need);
          } else cons.push([Math.min(r.a, r.b), Math.max(r.a, r.b), r.lw + 30]);
        }
        if (r.t === 'note') {
          const lo = Math.min(...r.over), hi = Math.max(...r.over);
          if (lo === hi) {
            const nw = Math.min(M.noteW, measure(r.text, FS.note) + 22);
            r.single = nw;
            if (lo > 0) cons.push([lo - 1, lo, nw / 2 + heads[lo - 1].m.w / 2 + 10]); else leftNeed = Math.max(leftNeed, nw / 2);
            if (lo < n - 1) cons.push([lo, lo + 1, nw / 2 + heads[lo + 1].m.w / 2 + 10]); else rightNeed = Math.max(rightNeed, nw / 2);
          }
        }
      }
    })(tree);
    cons.sort((p, q) => (p[1] - p[0]) - (q[1] - q[0]));
    for (let pass = 0; pass < 2; pass++) for (const [a, b, need] of cons) {
      const have = sum(gap.slice(a, b));
      if (have < need) for (let k = a; k < b; k++) gap[k] += (need - have) / (b - a);
    }
    const xs = [0];
    for (let i = 0; i < n - 1; i++) xs.push(xs[i] + gap[i]);
    // Headers.
    const headH = Math.max(0, ...heads.map((h) => h.m.h));
    let body = '';
    const bounds = [];
    let y = headH + 18;
    const frames = [], msgs = [], notes = [], divs = [];
    (function walk(list, parent) {
      for (const r of list) {
        if (r.t === 'frame') {
          y += parent ? 2 : 6;
          const fr = { r, top: y, depth: r.depth };
          y += 26;
          walk(r.steps, fr);
          if (r.elseSteps) { fr.elseY = y + 2; y += 26; walk(r.elseSteps, fr); }
          y += 8;
          fr.bottom = y;
          frames.push(fr);
          y += parent ? 6 : 10;
        } else if (r.t === 'note') {
          const lo = Math.min(...r.over), hi = Math.max(...r.over);
          const w = lo === hi ? r.single : xs[hi] - xs[lo] + 2 * (M.noteOut || 28);
          const wr = wrapText(r.text, { size: FS.note, prefW: w - 20, maxW: w - 20, maxLines: 8 });
          const h = wr.lines.length * LH.note + 14;
          const cx = (xs[lo] + xs[hi]) / 2;
          notes.push({ r, box: { x: cx - w / 2, y: y + 2, w, h }, lines: wr.lines });
          y += h + 14;
        } else if (r.t === 'divider') {
          divs.push({ r, y: y + 12 });
          y += 34;
        } else {
          const top = y;
          if (r.self) {
            const ay = top + Math.max(r.lh, 14) / 2 + 2;
            msgs.push({ r, y: ay, y2: ay + 18 });
            y = Math.max(top + r.lh + 6, ay + 18) + 14;
          } else {
            const ay = top + r.lh + 5;
            msgs.push({ r, y: ay, y2: ay + (r.delay ? 16 : 0) });
            y = ay + (r.delay ? 16 : 0) + 15 + (M.inlineTime && r.time ? 12 : 0);
          }
        }
      }
    })(tree, null);
    const bottom = y + 6;
    // Frame extents from their contents.
    const extent = (list) => {
      let lo = Infinity, hi = -Infinity;
      for (const r of list) {
        if (r.t === 'msg') {
          const a = xs[r.a], b = xs[r.b];
          if (r.self) { lo = Math.min(lo, a - 8); hi = Math.max(hi, a + 34 + 8 + r.lw); } else { lo = Math.min(lo, a, b); hi = Math.max(hi, a, b); }
        } else if (r.t === 'note') {
          const nb = notes.find((x) => x.r === r);
          if (nb) { lo = Math.min(lo, nb.box.x); hi = Math.max(hi, nb.box.x + nb.box.w); }
        } else if (r.t === 'frame') {
          const fr = frames.find((x) => x.r === r);
          if (fr) { lo = Math.min(lo, fr.x0); hi = Math.max(hi, fr.x1); }
        }
      }
      return [lo, hi];
    };
    frames.sort((p, q) => q.depth - p.depth);
    for (const fr of frames) {
      let [lo, hi] = extent(fr.r.steps.concat(fr.r.elseSteps || []));
      if (lo === Infinity) { lo = xs[0]; hi = xs[n - 1] || xs[0]; }
      fr.x0 = lo - 22;
      fr.x1 = hi + 22;
      const tagW = measure(fr.r.kind, FS.small, 700) + 18;
      const need = tagW + (fr.r.label ? measure(`[${fr.r.label}]`, FS.small) + 16 : 0) + 8;
      if (fr.x1 - fr.x0 < need) fr.x1 = fr.x0 + need;
      fr.tagW = tagW;
    }
    frames.sort((p, q) => p.depth - q.depth || p.top - q.top);
    // Draw: frames (back), lifelines, headers, notes, messages, labels.
    let back = '', mid = '', top = '';
    for (const fr of frames) {
      const tone = toneOf(fr.r.tone);
      let s = `<rect x="${f(fr.x0)}" y="${f(fr.top)}" width="${f(fr.x1 - fr.x0)}" height="${f(fr.bottom - fr.top)}" rx="4" class="d-frame"/>`;
      const th = 19;
      s += `<path d="M${f(fr.x0)} ${f(fr.top + 4)}Q${f(fr.x0)} ${f(fr.top)} ${f(fr.x0 + 4)} ${f(fr.top)}H${f(fr.x0 + fr.tagW)}V${f(fr.top + th - 6)}L${f(fr.x0 + fr.tagW - 6)} ${f(fr.top + th)}H${f(fr.x0)}Z" class="d-frame-tag"/>`;
      s += txt(fr.x0 + 8, fr.top + th / 2, fr.r.kind, { size: FS.small, weight: 700, cls: 'd-t' });
      if (fr.r.label) s += txt(fr.x0 + fr.tagW + 8, fr.top + th / 2, `[${fr.r.label}]`, { size: FS.small, cls: 'd-t' });
      if (fr.elseY != null) {
        s += `<path d="M${f(fr.x0)} ${f(fr.elseY)}H${f(fr.x1)}" class="d-s d-thin d-dash"/>`;
        s += txt(fr.x0 + 8, fr.elseY + 12, `[${fr.r.elseLabel || 'else'}]`, { size: FS.small, cls: 'd-t' });
      }
      back += g(`d-frame-g${tone !== 'default' ? ` d-tone-${tone}` : ''}`, s);
      bounds.push({ x: fr.x0, y: fr.top, w: fr.x1 - fr.x0, h: fr.bottom - fr.top });
    }
    actors.forEach((a, i) => {
      const hm = heads[i].m;
      const b = { x: xs[i] - hm.w / 2, y: headH - hm.h, w: hm.w, h: hm.h, ay: hm.ay };
      mid += `<path d="M${f(xs[i])} ${f(headH + 2)}V${f(bottom)}" class="d-life"/>`;
      top += drawNode(heads[i].type, b, hm, { tone: a.tone }).svg;
      bounds.push(b);
    });
    bounds.push({ x: xs[0], y: bottom, w: 1, h: 1 });
    for (const nb of notes) {
      top += drawNote(nb.box, nb.lines, nb.r.tone);
      bounds.push(nb.box);
    }
    for (const dv of divs) {
      const x0 = Math.min(xs[0] - 30, ...frames.map((fr) => fr.x0)), x1 = Math.max(xs[n - 1] + 30, ...frames.map((fr) => fr.x1));
      const w = measure(dv.r.text, FS.small, 600) + 20;
      const cx = (xs[0] + xs[n - 1]) / 2;
      mid += `<path d="M${f(x0)} ${f(dv.y - 1.5)}H${f(x1)}M${f(x0)} ${f(dv.y + 1.5)}H${f(x1)}" class="d-s d-thin" stroke-opacity=".6"/>`;
      top += `<rect x="${f(cx - w / 2)}" y="${f(dv.y - 10)}" width="${f(w)}" height="20" rx="10" class="d-n2" stroke-width="1"/>${txt(cx, dv.y, dv.r.text, { size: FS.small, weight: 600, anchor: 'middle' })}`;
      bounds.push({ x: x0, y: dv.y - 10, w: x1 - x0, h: 20 });
    }
    for (const mg of msgs) {
      const r = mg.r;
      const tone = toneOf(r.tone);
      const cls = `d-s${r.kind === 'event' ? ' d-dash' : r.kind === 'return' ? ' d-dash2 d-thin' : ''}${tone === 'accent' || tone === 'hot' ? ' d-bold' : ''}`;
      const headStyle = r.kind === 'return' ? 'open' : 'fill';
      let s = '', lab = '';
      if (r.self) {
        const x = xs[r.a];
        const pts = [{ x: x + 1, y: mg.y }, { x: x + 34, y: mg.y }, { x: x + 34, y: mg.y2 }, { x: x + 1, y: mg.y2 }];
        const h = arrowHead(pts[3], -1, 0, headStyle);
        pts[3] = { x: pts[3].x + h.back, y: pts[3].y };
        s += `<path d="${roundedPath(pts, 6)}" class="${cls}"/>${h.svg}`;
        const lb = { x: x + 34 + 8, y: (mg.y + mg.y2) / 2 - r.lh / 2, w: r.lw, h: r.lh };
        if (r.lines.length || r.num) lab = drawPill(lb, { lines: r.lines, step: r.num, bw: r.bw, pw: r.lw - (r.bw ? r.bw + 3 : 0) }, tone);
        bounds.push(lb, { x, y: mg.y, w: 36, h: mg.y2 - mg.y });
      } else {
        const xa = xs[r.a], xb = xs[r.b];
        const dir = Math.sign(xb - xa);
        let xe = xb, ye = mg.y2;
        if (r.kind === 'lost') { xe = xa + (xb - xa) * 0.62; ye = mg.y + (mg.y2 - mg.y) * 0.62; }
        const len = Math.hypot(xe - xa, ye - mg.y) || 1;
        const ux = (xe - xa) / len, uy = (ye - mg.y) / len;
        const tip = { x: xe - dir * (r.kind === 'lost' ? 0 : 1), y: ye };
        const h = arrowHead(tip, ux, uy, headStyle);
        s += `<path d="M${f(xa + dir)} ${f(mg.y)}L${f(tip.x - ux * h.back)} ${f(tip.y - uy * h.back)}" class="${cls}"/>${h.svg}`;
        if (r.kind === 'lost') s += `<circle cx="${f(tip.x + ux * 6)}" cy="${f(tip.y + uy * 6)}" r="4.5" class="d-f"/>`;
        if (r.lines.length || r.num) {
          const cx = (xa + (r.kind === 'lost' ? xe : xb)) / 2;
          const lb = { x: cx - r.lw / 2, y: mg.y - 5 - r.lh, w: r.lw, h: r.lh };
          lab = drawPill(lb, { lines: r.lines, step: r.num, bw: r.bw, pw: r.lw - (r.bw ? r.bw + 3 : 0) }, tone);
          bounds.push(lb);
        }
      }
      mid += g(`d-msg${tone !== 'default' ? ` d-tone-${tone}` : ''}`, s);
      if (lab) top += g(`d-elabel${tone !== 'default' ? ` d-tone-${tone}` : ''}`, lab);
    }
    // Time annotations at the left of everything (or under the arrow's start in the tight layout).
    const timed = msgs.filter((m) => m.r.time);
    if (timed.length && M.inlineTime) {
      for (const m of timed) {
        const x0 = Math.min(xs[m.r.a], xs[m.r.b]) + 5;
        top += txt(x0, m.y2 + 11, m.r.time, { size: FS.small, cls: 'd-m' });
        bounds.push({ x: x0, y: m.y2 + 4, w: measure(m.r.time, FS.small), h: 14 });
      }
    } else if (timed.length) {
      const left = bboxOf(bounds).x - 12;
      for (const m of timed) {
        top += txt(left, m.y, m.r.time, { size: FS.small, anchor: 'end', cls: 'd-m' });
        top += `<path d="M${f(left + 4)} ${f(m.y)}H${f(left + 9)}" class="d-axis"/>`;
        const w = measure(m.r.time, FS.small);
        bounds.push({ x: left - w, y: m.y - 8, w, h: 16 });
      }
    }
    return { body: back + mid + top, bounds, problems, minFont: FS.small };
  }

  function drawNote(b, lines, tone) {
    const t = toneOf(tone);
    const x = b.x, y = b.y, w = b.w, h = b.h;
    let s = noteOutline(b, t);
    s += block(x + 10, y + h / 2, lines, { size: FS.note, lh: LH.note, cls: t === 'muted' ? 'd-m' : 'd-t' });
    s += toneMarker(t, x + w - 2, y + h - 2);
    return g(`d-note${t !== 'default' ? ` d-tone-${t}` : ''}`, s);
  }

  // ================================================================== numbers and units
  const TIME_U = { ns: 1, 'µs': 1e3, us: 1e3, μs: 1e3, ms: 1e6, s: 1e9, sec: 1e9, min: 6e10, h: 3.6e12 };
  const TIME_ORDER = [['ns', 1], ['µs', 1e3], ['ms', 1e6], ['s', 1e9]];
  const BYTE_U = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15 };
  const BYTE_ORDER = [['B', 1], ['KB', 1e3], ['MB', 1e6], ['GB', 1e9], ['TB', 1e12], ['PB', 1e15]];
  function groupDigits(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  /** Plain number: thousands separators, at most 3 significant decimals for small values. */
  function fmtNum(v) {
    if (!isNum(v)) return '';
    const neg = v < 0, a = Math.abs(v);
    let s;
    if (a >= 1000) s = groupDigits(String(Math.round(a)));
    else if (a >= 100) s = String(Math.round(a * 10) / 10);
    else if (a >= 1) s = String(Math.round(a * 100) / 100);
    else if (a === 0) s = '0';
    else s = String(Number(a.toPrecision(3)));
    return (neg ? '−' : '') + s;
  }
  function withUnit(n, u) { return !u ? n : (u === '%' || u === '×' || u === 'x' ? `${n}${u === 'x' ? '×' : u}` : `${n} ${u}`); }
  /** Formats a value in a unit, moving time and byte values to a readable unit (120000000 ns → 120 ms). */
  function fmtValue(v, unit) {
    const u = str(unit);
    if (!isNum(v)) return '';
    const fam = has(TIME_U, u) && u !== 'min' && u !== 'h' ? [TIME_U, TIME_ORDER] : has(BYTE_U, u) ? [BYTE_U, BYTE_ORDER] : null;
    if (fam && v !== 0) {
      const base = v * fam[0][u];
      let pick = fam[1][0];
      for (const p of fam[1]) if (Math.abs(base) >= p[1]) pick = p;
      return withUnit(fmtNum(base / pick[1]), pick[0]);
    }
    return withUnit(fmtNum(v), u);
  }
  /** Display unit for a whole linear axis, chosen from its largest value: { div, u }. */
  function axisUnit(maxV, unit) {
    const u = str(unit);
    const fam = has(TIME_U, u) && u !== 'min' && u !== 'h' ? [TIME_U, TIME_ORDER] : has(BYTE_U, u) ? [BYTE_U, BYTE_ORDER] : null;
    if (!fam || !maxV) return { div: 1, u };
    const base = maxV * fam[0][u];
    let pick = fam[1][0];
    for (const p of fam[1]) if (base >= p[1]) pick = p;
    return { div: pick[1] / fam[0][u], u: pick[0] };
  }
  function niceStep(range, ticks) {
    const raw = range / Math.max(1, ticks);
    const p = 10 ** Math.floor(Math.log10(raw));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
    return 10 * p;
  }
  function linearTicks(lo, hi, maxTicks) {
    const step = niceStep(hi - lo || 1, maxTicks);
    const t0 = Math.floor(lo / step) * step, t1 = Math.ceil(hi / step - 1e-9) * step;
    const out = [];
    for (let v = t0; v <= t1 + step * 1e-6; v += step) out.push(Math.round(v / step) * step);
    return { ticks: out, lo: t0, hi: t1 };
  }

  const BAR_TONES = { default: 'd-bar', accent: 'd-bar-a', muted: 'd-bar-m', hot: 'd-bar-s', ok: 'd-bar-s', warn: 'd-bar-s' };
  const SERIES_TONES = ['accent', 'default', 'warn', 'ok', 'muted', 'hot'];
  function barRect(x, y, w, h, tone, pat) {
    const t = toneOf(tone);
    const cls = BAR_TONES[t];
    const rr = Math.min(3, h / 2, w / 2);
    let s = `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(w, 0.5))}" height="${f(h)}" rx="${f(rr)}" class="${cls}"/>`;
    if (pat) s += `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(w, 0.5))}" height="${f(h)}" rx="${f(rr)}" fill="url(#${pat})"/>`;
    return t === 'default' ? s : g(`d-tone-${t}`, s);
  }

  // ================================================================== bars
  function barsLayout(spec, width, stacked, X) {
    const bars = (isArr(spec.bars) ? spec.bars : []).filter(isObj);
    const series = isArr(spec.series) && spec.series.length ? spec.series.map(str) : null;
    const log = spec.scale === 'log';
    const unit = str(spec.unit);
    const W = Math.round(clamp(width - 2 * MARGIN, 244, 744));
    const vals = bars.map((b) => (series ? series.map((_, k) => (isArr(b.values) && isNum(b.values[k]) ? b.values[k] : null)) : [isNum(b.value) ? b.value : null]));
    const flat = vals.flat().filter((v) => isNum(v));
    const pos = flat.filter((v) => v > 0);
    let lo, hi, ticks, scaleX;
    // Value labels decide the room at the right of the plot.
    const disp = bars.map((b, i) => vals[i].map((v, k) => (k === 0 && !series && b.display != null ? str(b.display) : series && isArr(b.display) && b.display[k] != null ? str(b.display[k]) : fmtValue(v, unit))));
    const valW = Math.max(30, ...disp.flat().map((t) => measure(t, FS.small, 600))) + 8;
    const labW = stacked ? 0 : Math.min(W * 0.42, Math.max(...bars.map((b) => wrapText(b.label, { size: FS.sub, weight: 500, prefW: W * 0.38, maxW: W * 0.42, maxLines: 2 }).w), 40));
    const plotX = stacked ? 8 : labW + 18, plotW = Math.max(60, W - plotX - valW - 22);
    if (log) {
      const mn = pos.length ? Math.min(...pos) : 1, mx = pos.length ? Math.max(...pos) : 10;
      let a = Math.floor(Math.log10(mn)), b = Math.ceil(Math.log10(mx));
      if (10 ** a === mn) a -= 1;
      if (b <= a) b = a + 1;
      lo = a; hi = b;
      const decades = b - a;
      const every = Math.max(1, Math.ceil(decades / Math.max(2, Math.floor(plotW / 62))));
      ticks = [];
      let last = a;
      for (let k = a; k <= b; k += every) { ticks.push(10 ** k); last = k; }
      if (last < b && b - last >= Math.max(1, every / 2)) ticks.push(10 ** b);
      scaleX = (v) => (v > 0 ? clamp((Math.log10(v) - lo) / (hi - lo), 0, 1) * plotW : 0);
    } else {
      const mx = flat.length ? Math.max(0, ...flat) : 1;
      const lt = linearTicks(0, mx || 1, Math.max(2, Math.min(6, Math.floor(plotW / 70))));
      lo = 0; hi = lt.hi; ticks = lt.ticks;
      scaleX = (v) => clamp(v / (hi || 1), 0, 1) * plotW;
    }
    const nS = series ? series.length : 1;
    const barH = series ? 13 : 16, sGap = 4;
    const groupH = nS * barH + (nS - 1) * sGap;
    let y = 0;
    let body = '';
    const bounds = [];
    let pat = null;
    if (series && nS > 1) { pat = `${X.pid}-hatch`; X.defs.add('hatch'); }
    if (series) {
      // Legend on top.
      let lx = plotX;
      series.forEach((name, k) => {
        const tw = measure(name, FS.small) + 30;
        if (lx + tw > W && lx > plotX) { lx = plotX; y += 20; }
        body += barRect(lx, y + 3, 16, 10, SERIES_TONES[k % SERIES_TONES.length], k % 2 === 1 ? pat : null) + txt(lx + 22, y + 8, name, { size: FS.small, cls: 'd-t' });
        lx += tw;
      });
      y += 26;
    }
    const top = y;
    const rowsSvg = [];
    const bands = [];
    bars.forEach((b, i) => {
      const lw = wrapText(b.label, { size: FS.sub, weight: 500, prefW: stacked ? W - 16 : labW, maxW: stacked ? W - 16 : labW, maxLines: 2 });
      const lh = lw.lines.length * LH.sub;
      let rowH, by;
      if (stacked) { rowH = lh + 4 + groupH + 12; by = y + lh + 4; }
      else { rowH = Math.max(lh, groupH) + 12; by = y + (rowH - groupH) / 2; }
      bands.push([by - 4, by + groupH + 4]);
      let s = '';
      if (stacked) s += block(plotX, y + lh / 2, lw.lines, { size: FS.sub, weight: 500, lh: LH.sub, cls: 'd-t' });
      else s += block(labW + 4, y + rowH / 2, lw.lines, { size: FS.sub, weight: 500, lh: LH.sub, anchor: 'end', cls: 'd-t' });
      vals[i].forEach((v, k) => {
        const tone = series ? (b.tone && nS === 1 ? b.tone : SERIES_TONES[k % SERIES_TONES.length]) : b.tone;
        const yy = by + k * (barH + sGap);
        const w = isNum(v) ? Math.max(2, scaleX(v)) : 0;
        if (isNum(v)) s += barRect(plotX, yy, w, barH, tone, series && k % 2 === 1 ? pat : null);
        const label = disp[i][k];
        if (label) {
          const tw = measure(label, FS.small, 600);
          s += txt(plotX + w + 6, yy + barH / 2, label, { size: FS.small, weight: 600, cls: 'd-t' });
          const mt = toneOf(b.tone);
          if (!series && (mt === 'hot' || mt === 'warn' || mt === 'ok')) s += toneMarker(mt, plotX + w + 6 + tw + 11, yy + barH / 2);
        }
      });
      rowsSvg.push(s);
      y += rowH;
    });
    const plotBottom = y + 2;
    // Grid lines and ticks.
    let axis = '';
    const tickY = plotBottom + 14;
    let lastEnd = -Infinity;
    const au = log ? null : axisUnit(flat.length ? Math.max(...flat) : 0, unit);
    ticks.forEach((tv) => {
      const x = plotX + scaleX(tv);
      // Stacked rows have their labels inside the plot: grid lines then cross only the bars' bands.
      axis += stacked ? `<path d="${bands.map((bd) => `M${f(x)} ${f(bd[0])}V${f(bd[1])}`).join('')}M${f(x)} ${f(plotBottom - 4)}V${f(plotBottom)}" class="d-gl"/>` : `<path d="M${f(x)} ${f(top - 4)}V${f(plotBottom)}" class="d-gl"/>`;
      const t = log ? fmtValue(tv, unit) : withUnit(fmtNum(tv / au.div), au.u);
      const tw = measure(t, FS.small);
      const x0 = clamp(x - tw / 2, plotX - 10, W - tw);
      if (x0 > lastEnd + 6) { axis += txt(x0 + tw / 2, tickY, t, { size: FS.small, anchor: 'middle', cls: 'd-m' }); lastEnd = x0 + tw; }
    });
    axis += stacked ? `<path d="M${f(plotX)} ${f(plotBottom)}H${f(plotX + plotW)}" class="d-axis"/>` : `<path d="M${f(plotX)} ${f(top - 4)}V${f(plotBottom)}" class="d-axis"/>`;
    if (log) axis += txt(W, tickY + 18, 'log scale', { size: FS.small, anchor: 'end', cls: 'd-m' });
    body += axis + rowsSvg.join('');
    bounds.push({ x: 0, y: 0, w: W, h: tickY + (log ? 26 : 8) });
    body += legend(spec.legend, 0, tickY + (log ? 34 : 20), W, bounds);
    return { body, bounds, minFont: FS.small, w: W };
  }

  /** Legend row(s): a swatch and the tone's name for each entry. */
  function legend(list, x0, y0, W, bounds) {
    if (!isArr(list) || !list.length) return '';
    let x = x0, y = y0, s = '';
    for (const it of list) {
      if (!isObj(it)) continue;
      const t = toneOf(it.tone);
      const name = str(it.label);
      const w = measure(name, FS.small) + 34;
      if (x + w > x0 + W && x > x0) { x = x0; y += 22; }
      const mark = !it.plain;
      s += `<g class="d-legend${t !== 'default' ? ` d-tone-${t}` : ''}"><rect x="${f(x)}" y="${f(y - 7)}" width="16" height="14" rx="3" class="${t === 'default' ? 'd-n' : 'd-swatch'}"/>${mark && (t === 'hot' || t === 'warn') ? `<path d="M${f(x + 8)} ${f(y - 3.5)}V${f(y + 1.2)}" class="d-mk-s"/><circle cx="${f(x + 8)}" cy="${f(y + 3.8)}" r="1.1" class="d-mk-t"/>` : ''}${txt(x + 22, y, name, { size: FS.small, cls: 'd-t' })}</g>`;
      bounds.push({ x, y: y - 9, w: w - 8, h: 18 });
      x += w + 6;
    }
    return s;
  }

  // ================================================================== timeline
  function timelineLayout(spec, width, stacked) {
    const rows = (isArr(spec.rows) ? spec.rows : []).filter(isObj);
    const marks = (isArr(spec.marks) ? spec.marks : []).filter(isObj);
    const unit = str(spec.unit);
    const W = Math.round(clamp(width - 2 * MARGIN, 244, 744));
    const segsOf = (r) => (isArr(r.segments) ? r.segments.filter(isObj) : isNum(r.start) && isNum(r.end) ? [{ start: r.start, end: r.end, label: r.text, tone: r.tone }] : []);
    const all = rows.flatMap(segsOf);
    const lo0 = Math.min(0, ...all.map((s) => s.start).filter(isNum));
    const hi0 = Math.max(...all.map((s) => s.end).filter(isNum), ...marks.map((m) => m.at).filter(isNum), lo0 + 1);
    const labW = stacked ? 0 : Math.min(W * 0.36, Math.max(40, ...rows.map((r) => wrapText(r.label, { size: FS.sub, weight: 500, prefW: W * 0.32, maxW: W * 0.36, maxLines: 2 }).w)));
    const plotX = stacked ? 6 : labW + 16, plotW = Math.max(80, W - plotX - 12);
    const lt = linearTicks(lo0, hi0, Math.max(2, Math.min(8, Math.floor(plotW / 64))));
    const lo = lt.lo, hi = lt.hi;
    const X = (v) => plotX + ((v - lo) / (hi - lo || 1)) * plotW;
    let y = 0;
    const bounds = [];
    let body = '';
    // Mark labels on top, staggered when they would overlap.
    const markRows = [];
    const markInfo = marks.map((m) => {
      const t = str(m.label);
      const w = measure(t, FS.small, 600) + 12;
      const cx = clamp(X(m.at), w / 2, W - w / 2);
      let row = 0;
      while ((markRows[row] || []).some((iv) => cx - w / 2 < iv[1] + 6 && cx + w / 2 > iv[0] - 6)) row++;
      (markRows[row] = markRows[row] || []).push([cx - w / 2, cx + w / 2]);
      return { m, t, w, cx, row };
    });
    const markH = markRows.length * 24;
    y = markH + (markH ? 8 : 0);
    const top = y;
    const segH = 18;
    let rowsSvg = '', over = '';
    const problems = [];
    const bands = [];
    rows.forEach((r, i) => {
      const lw = wrapText(r.label, { size: FS.sub, weight: 500, prefW: stacked ? W - 12 : labW, maxW: stacked ? W - 12 : labW, maxLines: 2 });
      const lh = lw.lines.length * LH.sub;
      const rowH = stacked ? lh + 4 + segH + 12 : Math.max(lh, segH) + 12;
      const sy = stacked ? y + lh + 4 : y + (rowH - segH) / 2;
      bands.push([sy - 4, sy + segH + 4]);
      if (stacked) rowsSvg += block(plotX, y + lh / 2, lw.lines, { size: FS.sub, weight: 500, lh: LH.sub, cls: 'd-t' });
      else rowsSvg += block(labW + 2, y + rowH / 2, lw.lines, { size: FS.sub, weight: 500, lh: LH.sub, anchor: 'end', cls: 'd-t' });
      const segs = segsOf(r);
      const below = [];
      segs.forEach((sg, k) => {
        if (!isNum(sg.start) || !isNum(sg.end)) return;
        const x0 = X(sg.start), x1 = Math.max(X(sg.end), x0 + 2);
        const tone = sg.tone != null ? sg.tone : r.tone;
        rowsSvg += barRect(x0, sy, x1 - x0, segH, tone);
        const t = sg.label != null ? str(sg.label) : '';
        if (t) {
          const tw = measure(t, FS.small, 600);
          const tt = toneOf(tone);
          const solid = tt !== 'default' && tt !== 'muted';
          const next = segs[k + 1] && isNum(segs[k + 1].start) ? X(segs[k + 1].start) : plotX + plotW + 12;
          if (tw + 10 <= x1 - x0) rowsSvg += txt((x0 + x1) / 2, sy + segH / 2, t, { size: FS.small, weight: 600, anchor: 'middle', cls: solid ? 'd-bar-t' : 'd-t' });
          else if (x1 + 6 + tw <= next - 4) rowsSvg += txt(x1 + 6, sy + segH / 2, t, { size: FS.small, weight: 600, cls: 'd-t' });
          else below.push({ t, tw, cx: (x0 + x1) / 2 });
        }
        const mt = toneOf(tone);
        if (mt === 'hot' || mt === 'warn') rowsSvg += toneMarker(mt, x1 - 1, sy);
      });
      // Labels that do not fit go under the bar, on up to three staggered lines with short leaders.
      let lines = 0;
      if (below.length) {
        const used = [];
        for (const b of below) {
          const x0 = clamp(b.cx - b.tw / 2, plotX - 4, plotX + plotW + 8 - b.tw);
          let ln = 0;
          while ((used[ln] || []).some((iv) => x0 < iv[1] + 8 && x0 + b.tw > iv[0] - 8)) ln++;
          if (ln > 2) { problems.push(`row ${i + 1} (${str(r.label)}) segment "${b.t}" has no room for its label; put it on its own row or shorten it`); continue; }
          (used[ln] = used[ln] || []).push([x0, x0 + b.tw]);
          const ly = sy + segH + 11 + ln * 16;
          rowsSvg += `<path d="M${f(b.cx)} ${f(sy + segH + 1)}V${f(ly - 6)}" class="d-s d-thin" stroke-opacity=".6"/>`;
          over += `<rect x="${f(x0 - 3)}" y="${f(ly - 7.5)}" width="${f(b.tw + 6)}" height="15" rx="3" class="d-bg"/>${txt(x0 + b.tw / 2, ly, b.t, { size: FS.small, weight: 600, anchor: 'middle', cls: 'd-t' })}`;
          lines = Math.max(lines, ln + 1);
        }
      }
      y += rowH + (lines ? lines * 16 + 4 : 0);
    });
    const bottom = y + 2;
    // Axis.
    let axis = '';
    for (const tv of lt.ticks) {
      const x = X(tv);
      axis += stacked ? `<path d="${bands.map((bd) => `M${f(x)} ${f(bd[0])}V${f(bd[1])}`).join('')}M${f(x)} ${f(bottom - 4)}V${f(bottom)}" class="d-gl"/>` : `<path d="M${f(x)} ${f(top - 4)}V${f(bottom)}" class="d-gl"/>`;
      axis += txt(x, bottom + 14, fmtNum(tv), { size: FS.small, anchor: 'middle', cls: 'd-m' });
    }
    axis += `<path d="M${f(plotX)} ${f(bottom)}H${f(plotX + plotW)}" class="d-axis"/>`;
    if (unit) axis += txt(plotX + plotW, bottom + 32, unit === 'min' ? 'minutes' : unit, { size: FS.small, anchor: 'end', cls: 'd-m' });
    let mk = '';
    for (const mi of markInfo) {
      const x = X(mi.m.at);
      const ly = mi.row * 24 + 9;
      mk += `<path d="M${f(x)} ${f(ly + 9)}V${f(bottom)}" class="d-mark-l"/>`;
      mk += `<rect x="${f(mi.cx - mi.w / 2)}" y="${f(ly - 9.5)}" width="${f(mi.w)}" height="19" rx="9.5" class="d-mark-p"/>${txt(mi.cx, ly, mi.t, { size: FS.small, weight: 600, anchor: 'middle', cls: 'd-a' })}`;
    }
    body = axis + rowsSvg + mk + over;
    bounds.push({ x: 0, y: 0, w: W, h: bottom + (unit ? 40 : 22) });
    body += legend(spec.legend, 0, bottom + (unit ? 52 : 34), W, bounds);
    return { body, bounds, minFont: FS.small, w: W, problems };
  }

  // ================================================================== grid (square and hex)
  function cellText(label, sub, maxW, maxH) {
    // Fits a label (and sub) into a cell, shrinking from 13.5 px to 12 px, then reports.
    for (let fs = FS.label; fs >= 12; fs -= 0.5) {
      const wl = wrapText(label, { size: fs, weight: 600, prefW: maxW, maxW, maxLines: 2 });
      const ws = sub ? wrapText(sub, { size: FS.sub, prefW: maxW, maxW, maxLines: 2 }) : { lines: [], w: 0, fits: true };
      const h = wl.lines.length * fs * 1.26 + (ws.lines.length ? 2 + ws.lines.length * LH.sub : 0);
      if ((wl.fits && ws.fits && h <= maxH) || fs <= 12) return { fs, l: wl.lines, s: ws.lines, w: Math.max(wl.w, ws.w), h, fits: wl.fits && ws.fits && h <= maxH };
    }
    return null;
  }
  function gridLayout(spec, width, X) {
    const cols = isInt(spec.cols) && spec.cols > 0 ? Math.min(spec.cols, 40) : 1, rows = isInt(spec.rows) && spec.rows > 0 ? Math.min(spec.rows, 40) : 1;
    const hex = spec.hex === true;
    const cells = new Map();
    (isArr(spec.cells) ? spec.cells : []).forEach((c) => { const at = isObj(c) ? cellOf(c) : null; if (at && !cells.has(`${at[0]},${at[1]}`)) cells.set(`${at[0]},${at[1]}`, c); });
    const W = Math.max(200, width - 2 * MARGIN);
    const problems = [];
    // Natural content size.
    let needW = 40, needH = 22;
    for (const c of cells.values()) {
      const t = cellText(str(c.label), c.sub, 150, 100);
      if (t) { needW = Math.max(needW, t.w); needH = Math.max(needH, t.h); }
    }
    let body = '';
    const bounds = [];
    if (!hex) {
      const gap = 5;
      const maxCW = (W - 4 - (cols - 1) * gap) / cols;
      const cw = Math.max(Math.min(Math.max(84, needW + 30), maxCW), Math.min(needW + 12, 170), 30), ch = Math.max(Math.min(cw * 0.72, 64), needH + 16, 36);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * (cw + gap), y = r * (ch + gap);
        const cell = cells.get(`${c},${r}`);
        if (!cell) { body += `<rect x="${f(x)}" y="${f(y)}" width="${f(cw)}" height="${f(ch)}" rx="6" class="d-cell0"/>`; continue; }
        body += drawCell('rect', { x, y, w: cw, h: ch }, cell, cw - 12, ch - 8, problems, `cell [${c}, ${r}]`);
      }
      bounds.push({ x: 0, y: 0, w: cols * cw + (cols - 1) * gap, h: rows * ch + (rows - 1) * gap });
    } else {
      // Pointy-top hexagons; odd rows shift right by half a cell.
      const fitR = (W - 6) / ((cols + 0.5) * Math.sqrt(3));
      const R = Math.max(26, Math.min(Math.max(needW / 1.4 + 10, needH / 1.05 + 10, 38), Math.max(fitR, 26)));
      const hw = Math.sqrt(3) * R, gap = 3;
      const keys = [...cells.keys()];
      for (const k of keys) {
        const [c, r] = k.split(',').map(Number);
        const cx = hw / 2 + c * (hw + gap) + (r % 2 ? (hw + gap) / 2 : 0) + 3, cy = R + r * (1.5 * R + gap * 0.87) + 3;
        const cell = cells.get(k);
        body += drawCell('hex', { cx, cy, R }, cell, hw * 0.78, R * 1.05, problems, `cell [${c}, ${r}]`);
        bounds.push({ x: cx - hw / 2 - 2, y: cy - R - 2, w: hw + 4, h: 2 * R + 4 });
      }
      if (!keys.length) bounds.push({ x: 0, y: 0, w: 10, h: 10 });
    }
    const bb = bboxOf(bounds);
    body += legend(spec.legend, bb.x, bb.y + bb.h + 22, Math.max(bb.w, Math.min(W, 420)), bounds);
    return { body, bounds, problems, minFont: FS.small };
  }
  function drawCell(kind, geo, cell, maxW, maxH, problems, where) {
    const tone = toneOf(cell.tone);
    const t = cellText(str(cell.label), cell.sub, maxW, maxH);
    if (t && !t.fits) problems.push(`${where} label "${str(cell.label)}" does not fit in its cell even at 12 px; shorten it`);
    let shape, cx, cy, halo = '';
    if (kind === 'rect') {
      const { x, y, w, h } = geo;
      cx = x + w / 2; cy = y + h / 2;
      shape = `x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="6"`;
      shape = `<rect ${shape} class="d-n"/>${tone !== 'default' ? `<rect ${shape} class="d-tint"/>` : ''}`;
      if (tone === 'hot') halo = `<rect x="${f(x + 3)}" y="${f(y + 3)}" width="${f(w - 6)}" height="${f(h - 6)}" rx="4" class="d-halo"/>`;
    } else {
      cx = geo.cx; cy = geo.cy;
      const pts = [];
      for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; pts.push(`${f(cx + Math.sin(a) * geo.R)} ${f(cy - Math.cos(a) * geo.R)}`); }
      const d = `M${pts.join('L')}Z`;
      shape = `<path d="${d}" class="d-n" stroke-linejoin="round"/>${tone !== 'default' ? `<path d="${d}" class="d-tint"/>` : ''}`;
      if (tone === 'hot') {
        const p2 = [];
        for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; p2.push(`${f(cx + Math.sin(a) * (geo.R - 5))} ${f(cy - Math.cos(a) * (geo.R - 5))}`); }
        halo = `<path d="M${p2.join('L')}Z" class="d-halo"/>`;
      }
    }
    let s = shape + halo;
    if (t) {
      const top = cy - t.h / 2;
      t.l.forEach((l, i) => { s += txt(cx, top + t.fs * 1.26 * (i + 0.5), l, { size: t.fs, weight: 600, anchor: 'middle', cls: 'd-t d-lbl' }); });
      const st = top + t.l.length * t.fs * 1.26 + 2;
      t.s.forEach((l, i) => { s += txt(cx, st + LH.sub * (i + 0.5), l, { size: FS.sub, anchor: 'middle', cls: 'd-m' }); });
    }
    if (tone === 'hot' || tone === 'warn' || tone === 'ok') s += kind === 'rect' ? toneMarker(tone, geo.x + geo.w - 9, geo.y + 9) : toneMarker(tone, cx + geo.R * 0.5, cy - geo.R * 0.62);
    return g(`d-cell${tone !== 'default' ? ` d-tone-${tone}` : ''}`, s);
  }

  // ================================================================== ring
  const GROUP_TONES = ['accent', 'ok', 'warn', 'hot', 'muted'];
  function ringLayout(spec, width, X) {
    const nodes = (isArr(spec.nodes) ? spec.nodes : []).filter((n) => isObj(n) && isNum(n.at));
    const keys = (isArr(spec.keys) ? spec.keys : []).filter((k) => isObj(k) && isNum(k.at));
    const arcs = spec.arcs === true;
    const groupsSeen = [];
    for (const n of nodes) { const gname = n.group != null ? str(n.group) : str(n.label != null ? n.label : n.id); if (!groupsSeen.includes(gname)) groupsSeen.push(gname); }
    const toneFor = (n) => (n.tone && TONE_VAR[n.tone] ? n.tone : GROUP_TONES[groupsSeen.indexOf(n.group != null ? str(n.group) : str(n.label != null ? n.label : n.id)) % GROUP_TONES.length]);
    const nodeLabW = Math.max(16, ...nodes.map((n) => measure(str(n.label != null ? n.label : n.id), 13, 700)));
    const R = clamp((Math.min(width, 520) - 2 * (nodeLabW + 30)) / 2, 72, 132);
    const cx = 0, cy = 0;
    const pt = (deg, r) => { const a = (deg * Math.PI) / 180; return { x: cx + Math.sin(a) * r, y: cy - Math.cos(a) * r }; };
    let body = '';
    const bounds = [{ x: -R - 8, y: -R - 8, w: 2 * R + 16, h: 2 * R + 16 }];
    if (!arcs) body += `<circle cx="0" cy="0" r="${f(R)}" class="d-s" stroke-opacity=".7"/>`;
    const sorted = nodes.map((n, i) => ({ n, i, a: ((n.at % 360) + 360) % 360 })).sort((p, q) => p.a - q.a || p.i - q.i);
    const arcPath = (a0, a1, r) => {
      let span = a1 - a0;
      if (span <= 0) span += 360;
      const p0 = pt(a0, r), p1 = pt(a0 + span, r);
      if (span >= 359.9) return `M${f(p0.x)} ${f(p0.y)}A${f(r)} ${f(r)} 0 1 1 ${f(pt(a0 + 180, r).x)} ${f(pt(a0 + 180, r).y)}A${f(r)} ${f(r)} 0 1 1 ${f(p0.x)} ${f(p0.y)}`;
      return `M${f(p0.x)} ${f(p0.y)}A${f(r)} ${f(r)} 0 ${span > 180 ? 1 : 0} 1 ${f(p1.x)} ${f(p1.y)}`;
    };
    if (arcs && sorted.length) {
      sorted.forEach((s, k) => {
        const prev = sorted[(k - 1 + sorted.length) % sorted.length];
        body += g(`d-tone-${toneFor(s.n)}`, `<path d="${arcPath(prev.a, s.a, R)}" class="d-arc"/>`);
      });
    }
    // Keys: walk clockwise to the owning node.
    const ownerOf = (a) => { for (const s of sorted) if (s.a >= a) return s; return sorted[0]; };
    const labels = [];
    keys.forEach((k, ki) => {
      const a = ((k.at % 360) + 360) % 360;
      const p = pt(a, R);
      const own = sorted.length ? ownerOf(a) : null;
      if (own && spec.walk !== false) {
        let span = own.a - a; if (span < 0) span += 360;
        if (span > 4) {
          const r2 = R - 13 - (ki % 3) * 6;
          const endA = own.a - Math.min(4, span / 3);
          const pe = pt(endA, r2), pb = pt(endA - 2, r2);
          const dx = pe.x - pb.x, dy = pe.y - pb.y, l = Math.hypot(dx, dy) || 1;
          const h = arrowHead(pe, dx / l, dy / l, 'open');
          body += `<g class="d-walk"><path d="${arcPath(a + 1.5, endA, r2)}" class="d-s d-thin d-dash2" stroke-opacity=".8"/>${h.svg}</g>`;
        }
      }
      body += `<path d="M${f(p.x)} ${f(p.y - 6)}L${f(p.x + 6)} ${f(p.y)}L${f(p.x)} ${f(p.y + 6)}L${f(p.x - 6)} ${f(p.y)}Z" class="d-n" stroke-width="1.4"/>`;
      labels.push({ a, r: R + 19, text: str(k.label), size: FS.small, weight: 400, cls: 'd-m' });
    });
    sorted.forEach((s) => {
      const p = pt(s.a, R);
      const tone = toneFor(s.n);
      body += g(`d-tone-${tone}`, `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="7.5" class="d-ringnode"/>${toneOf(s.n.tone) === 'hot' ? `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="12" class="d-halo"/>` : ''}`);
      labels.push({ a: s.a, r: R + 20, text: str(s.n.label != null ? s.n.label : s.n.id), size: 13, weight: 700, cls: 'd-t' });
    });
    // Spread labels that would overlap (by angle, per circle).
    for (const inside of [false, true]) {
      const L = labels.filter((l) => !!l.inside === inside).sort((p, q) => p.a - q.a);
      for (let pass = 0; pass < 40; pass++) {
        let moved = false;
        for (let i = 0; i < L.length; i++) {
          const a = L[i], b = L[(i + 1) % L.length];
          if (a === b) continue;
          const ba = boxOfLabel(a, pt), bb = boxOfLabel(b, pt);
          if (rectsHit(ba, bb, 3)) {
            let d = b.a - a.a; if (d < 0) d += 360;
            if (d > 180) continue;
            a.a -= 1.2; b.a += 1.2; moved = true;
          }
        }
        if (!moved) break;
      }
    }
    for (const l of labels) {
      const p = pt(l.a, l.r);
      const anchor = Math.abs(Math.sin((l.a * Math.PI) / 180)) < 0.28 ? 'middle' : (Math.sin((l.a * Math.PI) / 180) > 0) !== !!l.inside ? 'start' : 'end';
      body += txt(p.x, p.y, l.text, { size: l.size, weight: l.weight, anchor, cls: l.cls });
      bounds.push(boxOfLabel(l, pt));
    }
    const bb = bboxOf(bounds);
    if (arcs || nodes.some((n) => n.group != null)) {
      const list = groupsSeen.map((gname, i) => ({ tone: GROUP_TONES[i % GROUP_TONES.length], label: gname, plain: true }));
      const extra = isArr(spec.legend) ? spec.legend : [];
      body += legend(list.concat(extra), bb.x, bb.y + bb.h + 20, Math.max(bb.w, 300), bounds);
    } else body += legend(spec.legend, bb.x, bb.y + bb.h + 20, Math.max(bb.w, 300), bounds);
    return { body, bounds, minFont: FS.small, problems: [] };
  }
  function boxOfLabel(l, pt) {
    const p = pt(l.a, l.r);
    const w = measure(l.text, l.size, l.weight), h = l.size + 4;
    const s = Math.sin((l.a * Math.PI) / 180);
    const anchor = Math.abs(s) < 0.28 ? 'middle' : (s > 0) !== !!l.inside ? 'start' : 'end';
    const x = anchor === 'middle' ? p.x - w / 2 : anchor === 'start' ? p.x : p.x - w;
    return { x, y: p.y - h / 2, w, h };
  }

  // ================================================================== stack
  function stackLayout(spec, width) {
    const layers = (isArr(spec.layers) ? spec.layers : []).filter(isObj);
    const side = (isArr(spec.side) ? spec.side : []).filter((x) => isObj(x) && isInt(x.from) && isInt(x.to) && x.from >= 0 && x.to >= 0 && x.from < layers.length && x.to < layers.length && x.from !== x.to);
    const avail = Math.max(240, width - 2 * MARGIN);
    // Lanes: arrows whose layer ranges overlap get different lanes; ranges that only touch share one.
    const laneOf = [];
    const lanes = [];
    side.map((x, i) => ({ i, lo: Math.min(x.from, x.to), hi: Math.max(x.from, x.to) })).sort((p, q) => (p.hi - p.lo) - (q.hi - q.lo) || p.lo - q.lo || p.i - q.i).forEach((o) => {
      let k = 0;
      while ((lanes[k] || []).some((x) => o.lo < x.hi && x.lo < o.hi)) k++;
      (lanes[k] = lanes[k] || []).push(o);
      laneOf[o.i] = k;
    });
    const nL = lanes.length;
    const onLeft = (k) => nL > 1 && k % 2 === 1;
    const labMax = clamp((avail - 220) / Math.max(1, Math.min(nL, 2)) - 40, 64, 150);
    const sideLab = side.map((x) => (x.label ? wrapText(x.label, { size: FS.edge, weight: 500, prefW: labMax, maxW: labMax, maxLines: 3 }) : { lines: [], w: 0 }));
    // Lane positions outward from the stack: each lane leaves room for its own labels.
    const laneW = lanes.map((list) => Math.max(0, ...list.map((o) => (sideLab[o.i].lines.length ? sideLab[o.i].w + 12 : 0))));
    const off = [];
    let accR = 22, accL = 22;
    lanes.forEach((_, k) => {
      if (onLeft(k)) { off[k] = accL; accL += 8 + laneW[k] + 16; } else { off[k] = accR; accR += 8 + laneW[k] + 16; }
    });
    const rightW = nL ? accR - 14 : 0, leftW = nL > 1 ? accL - 14 : 0;
    const maxStack = Math.max(170, Math.min(520, avail - rightW - leftW));
    const ms = layers.map((l) => measureNode('box', l.label, l.sub, { prefW: maxStack - 32, maxW: maxStack - 32, subLines: 2 }));
    const SW = Math.max(Math.min(220, maxStack), Math.min(maxStack, Math.max(0, ...ms.map((m) => m.tw + 36))));
    let y = 0;
    let body = '';
    const bounds = [];
    const mids = [], hs = [];
    const problems = [];
    layers.forEach((l, i) => {
      const m = ms[i];
      if (!m.fits) problems.push(`layer ${i + 1} label "${str(l.label)}" does not fit; shorten it`);
      const h = Math.max(46, m.th + 22);
      const tone = toneOf(l.tone);
      const b = { x: 0, y, w: SW, h, ay: h / 2 };
      let sv = `<rect x="0" y="${f(y)}" width="${f(SW)}" height="${f(h)}" rx="8" class="d-n"/>${tone !== 'default' && tone !== 'muted' ? `<rect x="0" y="${f(y)}" width="${f(SW)}" height="${f(h)}" rx="8" class="d-tint"/>` : ''}`;
      if (tone === 'hot') sv += `<rect x="-4.5" y="${f(y - 4.5)}" width="${f(SW + 9)}" height="${f(h + 9)}" rx="12" class="d-halo"/>`;
      sv += nodeText(b, m, SHAPES.box, '');
      sv += toneMarker(tone, SW - 2, y + h - 2);
      body += g(`d-layer${tone !== 'default' ? ` d-tone-${tone}` : ''}`, sv);
      mids.push(y + h / 2);
      hs.push(h);
      bounds.push(b);
      y += h + 8;
    });
    side.forEach((x, i) => {
      const k = laneOf[i];
      const left = onLeft(k);
      const hi = Math.max(x.from, x.to);
      // Where two arrows in one lane meet at a layer, the upper one ends above its middle and the lower one starts below it.
      const shared = (layer) => side.some((o, j) => j !== i && laneOf[j] === k && (Math.min(o.from, o.to) === layer || Math.max(o.from, o.to) === layer));
      const yAt = (layer) => mids[layer] + (shared(layer) ? (layer === hi ? -7 : 7) : 0);
      const y1 = yAt(x.from), y2 = yAt(x.to);
      const tone = toneOf(x.tone);
      const edgeX = left ? -1 : SW + 1, lx = left ? -off[k] : SW + off[k];
      const pts = [{ x: edgeX, y: y1 }, { x: lx, y: y1 }, { x: lx, y: y2 }, { x: edgeX, y: y2 }];
      const h = arrowHead(pts[3], left ? 1 : -1, 0, 'fill');
      pts[3] = { x: pts[3].x + (left ? -h.back : h.back), y: pts[3].y };
      let sv = `<circle cx="${f(edgeX)}" cy="${f(y1)}" r="2.6" class="d-f"/><path d="${roundedPath(pts, 7)}" class="d-s${tone === 'accent' || tone === 'hot' ? ' d-bold' : ''}"/>${h.svg}`;
      const lab = sideLab[i];
      if (lab.lines.length) {
        const lw = lab.w + 12, lh = Math.max(19, lab.lines.length * LH.edge + 4);
        const lb = { x: left ? lx - 8 - lw : lx + 8, y: (y1 + y2) / 2 - lh / 2, w: lw, h: lh };
        sv += drawPill(lb, { lines: lab.lines, step: '', bw: 0, pw: lw }, tone);
        bounds.push(lb);
      }
      body += g(`d-side${tone !== 'default' ? ` d-tone-${tone}` : ''}`, sv);
      bounds.push({ x: Math.min(edgeX, lx) - 2, y: Math.min(y1, y2), w: Math.abs(lx - edgeX) + 4, h: Math.abs(y2 - y1) });
    });
    return { body, bounds, minFont: FS.small, problems };
  }

  // ================================================================== tree
  function treeLayout(spec, width, mode) {
    const indented = mode === 'indented', compact = mode === 'compact';
    const nodes = [];
    const problems = [];
    (function walk(n, depth, parent) {
      if (!isObj(n) || depth > 12) return;
      const me = { n, depth, parent, kids: [] };
      const m = measureNode('box', n.label, n.sub, { prefW: indented ? Math.min(220, width - depth * 24 - 40) : compact ? 112 : 132, maxW: indented ? Math.max(120, width - depth * 24 - 30) : 170, subLines: 3 });
      if (!m.fits) problems.push(`tree node "${str(n.label)}" does not fit; shorten its label or sub`);
      me.m = m;
      me.w = Math.max(indented ? 40 : compact ? 40 : 52, m.tw + (compact ? 16 : 22));
      me.h = Math.max(32, m.th + 14);
      nodes.push(me);
      if (parent) parent.kids.push(me);
      (isArr(n.children) ? n.children : []).forEach((c) => walk(c, depth + 1, me));
    })(spec.root, 0, null);
    if (!nodes.length) return { body: '', bounds: [{ x: 0, y: 0, w: 10, h: 10 }], minFont: FS.small, problems };
    let body = '', lines = '';
    const bounds = [];
    if (!indented) {
      const levelH = [];
      for (const nd of nodes) levelH[nd.depth] = Math.max(levelH[nd.depth] || 0, nd.h);
      const vgap = compact ? 30 : 34, hgap = compact ? 8 : 14;
      const levelY = [];
      let yy = 0;
      levelH.forEach((h, d) => { levelY[d] = yy; yy += h + vgap; });
      // Contour-based tidy layout: x is the node's centre relative to its subtree origin.
      const lay = (nd) => {
        if (!nd.kids.length) { nd.rel = 0; return { L: [-nd.w / 2], R: [nd.w / 2] }; }
        const cs = nd.kids.map(lay);
        let accL = cs[0].L.slice(), accR = cs[0].R.slice();
        const offs = [0];
        for (let i = 1; i < cs.length; i++) {
          let shift = -Infinity;
          for (let d = 0; d < Math.min(accR.length, cs[i].L.length); d++) shift = Math.max(shift, accR[d] - cs[i].L[d] + hgap);
          offs.push(shift);
          for (let d = 0; d < cs[i].L.length; d++) {
            if (d < accR.length) accR[d] = Math.max(accR[d], cs[i].R[d] + shift); else { accR.push(cs[i].R[d] + shift); accL.push(cs[i].L[d] + shift); }
          }
        }
        const mid = (offs[0] + offs[offs.length - 1]) / 2;
        nd.kids.forEach((k, i) => { k.rel = offs[i] - mid; });
        return { L: [-nd.w / 2, ...accL.map((v) => v - mid)], R: [nd.w / 2, ...accR.map((v) => v - mid)] };
      };
      lay(nodes[0]);
      (function abs(nd, x) { nd.cx = x; for (const k of nd.kids) abs(k, x + k.rel); })(nodes[0], 0);
      for (const nd of nodes) { nd.x = nd.cx - nd.w / 2; nd.y = levelY[nd.depth] + (levelH[nd.depth] - nd.h) / 2; }
      for (const nd of nodes) {
        if (!nd.kids.length) continue;
        const yb = nd.y + nd.h, ym = levelY[nd.depth] + levelH[nd.depth] + vgap / 2;
        let d = `M${f(nd.cx)} ${f(yb)}V${f(ym)}`;
        const xs = nd.kids.map((k) => k.cx);
        if (nd.kids.length > 1) d += `M${f(Math.min(...xs))} ${f(ym)}H${f(Math.max(...xs))}`;
        else if (Math.abs(xs[0] - nd.cx) > 0.5) d += `H${f(xs[0])}`;
        for (const k of nd.kids) d += `M${f(k.cx)} ${f(ym)}V${f(k.y)}`;
        lines += `<path d="${d}" class="d-s"/>`;
      }
    } else {
      let y = 0;
      for (const nd of nodes) { nd.x = nd.depth * 24; nd.y = y; nd.cx = nd.x + nd.w / 2; y += nd.h + 8; }
      for (const nd of nodes) {
        if (!nd.kids.length) continue;
        const x = nd.x + 12;
        const last = nd.kids[nd.kids.length - 1];
        let d = `M${f(x)} ${f(nd.y + nd.h)}V${f(last.y + last.h / 2 - 6)}Q${f(x)} ${f(last.y + last.h / 2)} ${f(x + 6)} ${f(last.y + last.h / 2)}H${f(last.x)}`;
        for (const k of nd.kids) if (k !== last) d += `M${f(x)} ${f(k.y + k.h / 2)}H${f(k.x)}`;
        lines += `<path d="${d}" class="d-s"/>`;
      }
    }
    for (const nd of nodes) {
      const tone = toneOf(nd.n.tone);
      const b = { x: nd.x, y: nd.y, w: nd.w, h: nd.h, ay: nd.h / 2 };
      let s = `<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" rx="8" class="${nd.depth === 0 ? 'd-n2' : 'd-n'}"/>${tone !== 'default' && tone !== 'muted' ? `<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" rx="8" class="d-tint"/>` : ''}`;
      if (tone === 'hot') s += `<rect x="${f(b.x - 4)}" y="${f(b.y - 4)}" width="${f(b.w + 8)}" height="${f(b.h + 8)}" rx="11" class="d-halo"/>`;
      const t = { cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
      const top = t.cy - nd.m.th / 2;
      nd.m.lines.forEach((l, i) => { s += txt(indented ? b.x + 11 : t.cx, top + nd.m.lh * (i + 0.5), l, { size: nd.m.fs, weight: 600, anchor: indented ? 'start' : 'middle', cls: 'd-t d-lbl' }); });
      nd.m.sub.forEach((l, i) => { s += txt(indented ? b.x + 11 : t.cx, top + nd.m.lines.length * nd.m.lh + 3 + LH.sub * (i + 0.5), l, { size: FS.sub, anchor: indented ? 'start' : 'middle', cls: 'd-m' }); });
      s += toneMarker(tone, b.x + b.w - 2, b.y + b.h - 2);
      body += g(`d-tnode${tone !== 'default' ? ` d-tone-${tone}` : ''}`, s);
      bounds.push(b);
    }
    return { body: lines + body, bounds, minFont: FS.small, problems };
  }

  // ================================================================== raw
  // Element rules apply to the whole text; attribute rules only inside tags; CSS rules inside <style> and style="".
  const RAW_ELEMENTS = [
    [/<script/i, 'contains <script>'],
    [/<foreignObject/i, 'contains <foreignObject>'],
    [/<!DOCTYPE|<!ENTITY/i, 'contains a DOCTYPE or ENTITY declaration'],
    [/<\?/, 'contains a processing instruction (<?…?>)'],
    [/<(iframe|object|embed|img|image|audio|video|canvas|link|meta|base|form|input|button|textarea)\b/i, 'contains an element that loads or embeds content'],
  ];
  const RAW_ATTRS = [
    [/\son[a-z]+\s*=/i, 'has an on…= event attribute'],
    [/\s(?:xlink:)?href\s*=\s*(?!["']\s*#)/i, 'has an href or xlink:href that does not start with #'],
    [/url\(\s*(?!["']?\s*#)/i, 'has a url(…) that points outside the drawing (only url(#id) is allowed)'],
    [/attributeName\s*=\s*["']?\s*(?:xlink:)?href/i, 'animates an href'],
    [/javascript:|vbscript:/i, 'contains a javascript: or vbscript: URL'],
  ];
  const RAW_CSS = [
    [/url\(\s*(?!["']?\s*#)/i, 'has a url(…) that points outside the drawing (only url(#id) is allowed)'],
    [/@import|expression\s*\(|behavior\s*:|javascript:/i, 'contains @import, expression(), behavior or javascript: in CSS'],
  ];
  const COLOR_PROPS = /^(?:fill|stroke|stop-color|flood-color|lighting-color|color)$/i;
  const COLOR_OK = /^(?:none|transparent|currentColor|inherit|var\(--d-[a-z0-9-]+(?:\s*,\s*[^)]+)?\)|url\(#[^)]+\))$/i;
  function rawCheck(svgText) {
    const errors = [];
    const s = str(svgText).trim();
    if (!s) return { errors: ['raw: svg is missing (a complete <svg viewBox="…">…</svg> element)'] };
    if (!/^<svg[\s>]/i.test(s) || !/<\/svg>$/i.test(s)) errors.push('raw: svg must be one complete <svg …>…</svg> element');
    for (const [re, msg] of RAW_ELEMENTS) if (re.test(s)) errors.push(`raw: svg ${msg}`);
    const tags = s.match(/<[a-zA-Z][^>]*>/g) || [];
    const css = [...s.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
    const styleAttrs = [];
    for (const t of tags) for (const m of t.matchAll(/\sstyle\s*=\s*(["'])([^"']*)\1/gi)) styleAttrs.push(m[2]);
    const attrText = tags.join('\n');
    for (const [re, msg] of RAW_ATTRS) if (re.test(attrText)) errors.push(`raw: svg ${msg}`);
    for (const [re, msg] of RAW_CSS) if (css.concat(styleAttrs).some((c) => re.test(c))) errors.push(`raw: svg ${msg}`);
    const open = s.match(/^<svg\b([^>]*)>/i);
    const vb = open && open[1].match(/viewBox\s*=\s*["']\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
    if (!vb) errors.push('raw: the <svg> element needs a viewBox="minX minY width height"');
    // Colours: presentation attributes, style="" declarations and CSS declarations.
    const bad = new Set();
    for (const t of tags) for (const m of t.matchAll(/\s([a-z-]+)\s*=\s*(["'])([^"']*)\2/gi)) if (COLOR_PROPS.test(m[1]) && !COLOR_OK.test(m[3].trim())) bad.add(`${m[1]}="${m[3].trim()}"`);
    for (const block of css.concat(styleAttrs)) for (const m of block.matchAll(/(?:^|[;{\s])([a-z-]+)\s*:\s*([^;}]+)/gi)) if (COLOR_PROPS.test(m[1]) && !COLOR_OK.test(m[2].trim())) bad.add(`${m[1]}: ${m[2].trim()}`);
    if (bad.size) errors.push(`raw: use only var(--d-…) colours (or none, currentColor, url(#id)); found ${[...bad].slice(0, 4).join(', ')}${bad.size > 4 ? ', …' : ''}`);
    return { errors, s, open, vb: vb ? vb.slice(1, 5).map(Number) : null };
  }

  // ================================================================== scenes, variants and the SVG wrapper
  const MARGIN = 8;
  function gridVariants(spec, width, build) {
    const scroll = spec.narrow === 'scroll';
    const order = width < 560
      ? [['wide', 0], ['compact', 0], ['wide', 1], ['compact', 1], ['tight', 0], ['tight', 1]]
      : [['wide', 0], ['compact', 0], ['tight', 0], ['wide', 1], ['compact', 1], ['tight', 1]];
    return order.filter((v) => !(scroll && v[1])).map(([d, t]) => {
      const D = DENSITY[d];
      let model = null;
      const fn = () => {
        model = model || build(spec, D, !!t);
        const res = gridEngine(model, D, width);
        const sc = drawGridScene(res, model, spec, D);
        sc.problems = res.problems;
        sc.minFont = FS.small;
        sc.layout = `${d}${t ? ' transposed' : ''}`;
        return sc;
      };
      fn.estimate = () => { model = model || build(spec, D, !!t); return gridEngine(Object.assign({}, model, { estimate: true }), D, width).estimate; };
      return fn;
    });
  }
  const BUILDERS = { arch: archModel, state: stateModel, class: classModel };
  function variantsFor(spec, width, X) {
    const k = spec.kind;
    if (BUILDERS[k]) return gridVariants(spec, width, BUILDERS[k]);
    if (k === 'seq') return ['wide', 'compact', 'tight'].map((m) => () => Object.assign(seqLayout(spec, SEQ_MODES[m], X), { layout: m }));
    if (k === 'bars' || k === 'timeline') {
      const fn = k === 'bars' ? barsLayout : timelineLayout;
      const labels = (isArr(k === 'bars' ? spec.bars : spec.rows) ? (k === 'bars' ? spec.bars : spec.rows) : []).filter(isObj).map((b) => measure(str(b.label), FS.sub, 500));
      const W = clamp(width, 260, 760);
      const stack = spec.narrow !== 'scroll' && width < 520 && Math.max(0, ...labels) > W * 0.3;
      return [() => Object.assign(fn(spec, width, stack, X), { layout: stack ? 'stacked' : 'columns' })];
    }
    if (k === 'grid') return [() => Object.assign(gridLayout(spec, width, X), { layout: spec.hex === true ? 'hex' : 'square' })];
    if (k === 'ring') return [() => Object.assign(ringLayout(spec, width, X), { layout: 'ring' })];
    if (k === 'stack') return [() => Object.assign(stackLayout(spec, width), { layout: 'stack' })];
    if (k === 'tree') {
      const v = ['tidy', 'compact'].map((m) => () => Object.assign(treeLayout(spec, width, m), { layout: m === 'tidy' ? 'tidy' : 'tidy compact' }));
      if (spec.narrow !== 'scroll') v.push(() => Object.assign(treeLayout(spec, width, 'indented'), { layout: 'indented' }));
      return v;
    }
    return [];
  }
  function finalize(sc) {
    const bb = bboxOf(sc.bounds);
    const x0 = Math.floor(bb.x - MARGIN), y0 = Math.floor(bb.y - MARGIN);
    const w = Math.ceil(bb.x + bb.w + MARGIN) - x0, h = Math.ceil(bb.y + bb.h + MARGIN) - y0;
    return Object.assign(sc, { x0, y0, w, h });
  }
  const SHRINK_OK = 0.94;
  /**
   * Picks the first layout (in order of preference) that fits the width with at most 6% shrinking and text
   * at 11 px or more; otherwise the one that needs the least shrinking (the page then scrolls it).
   */
  function sceneFor(spec, width, X) {
    const vs = variantsFor(spec, width, X);
    const need = Math.max(SHRINK_OK, FLOOR / FS.small);
    let best = null, bestEst = null;
    const run = (v) => { X.defs = new Set(); const sc = finalize(v()); sc.defs = X.defs; return sc; };
    for (const v of vs) {
      if (v.estimate) {
        const est = v.estimate();
        if (!bestEst || est < bestEst.est) bestEst = { v, est };
        if (width / est < need - 1e-9) continue;   // cannot fit even before routing
      }
      const sc = run(v);
      const scale = Math.min(1, width / sc.w);
      if (scale >= Math.max(SHRINK_OK, FLOOR / (sc.minFont || FS.small)) - 1e-9) return sc;
      if (!best || sc.w < best.w) best = sc;
    }
    if (bestEst && (!best || bestEst.est < best.w)) {
      const sc = run(bestEst.v);
      if (!best || sc.w < best.w) best = sc;
    }
    return best;
  }
  function defsFor(pid, set) {
    let s = '';
    if (set.has('grid')) s += `<pattern id="${pid}-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" class="d-grid-l"/></pattern>`;
    if (set.has('hatch')) s += `<pattern id="${pid}-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" class="d-hatch"/></pattern>`;
    return s ? `<defs>${s}</defs>` : '';
  }
  function svgOpen(spec, w, h, x0, y0, extra) {
    const kind = safeId(spec.kind);
    return `<svg xmlns="http://www.w3.org/2000/svg" class="sdd sdd-${kind}" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" width="100%" style="max-width:${f(w)}px" role="img" aria-labelledby="${extra.tid} ${extra.did}" data-kind="${kind}" data-min-width="${extra.minW}"${extra.layout ? ` data-layout="${esc(extra.layout)}"` : ''}>`;
  }
  function render(spec, opts) {
    if (!isObj(spec)) throw new Error('SDDiagram.render: the spec must be an object');
    if (!KINDS.includes(spec.kind)) throw new Error(`SDDiagram.render: unknown kind "${str(spec.kind)}" (${KINDS.join(', ')})`);
    const o = isObj(opts) ? opts : {};
    const width = isNum(o.width) && o.width > 0 ? o.width : 960;
    const pid = safeId(spec.id) + (o.uid != null ? `-${safeId(o.uid)}` : '');
    const tid = `${pid}-title`, did = `${pid}-desc`;
    const head = `<title id="${tid}">${esc(str(spec.title))}</title><desc id="${did}">${esc(str(spec.alt))}</desc>`;
    if (spec.kind === 'raw') return renderRaw(spec, { tid, did, head });
    const X = { pid, defs: new Set() };
    if (spec.grid === true && BUILDERS[spec.kind]) X.grid = true;
    const sc = sceneFor(spec, width, X);
    let { x0, y0, w, h } = sc;
    let title = '';
    if (o.title === true && str(spec.title)) {
      // A visible title (class d-title: the page then hides its own title above the figure).
      const tw = measure(spec.title, FS.title, 700);
      y0 -= 30; h += 30;
      if (tw + 2 * MARGIN > w) w = Math.ceil(tw + 2 * MARGIN);
      title = txt(x0 + MARGIN, y0 + MARGIN + 9, str(spec.title), { size: FS.title, weight: 700, cls: 'd-t d-title' });
    }
    if (sc.body.includes('class="d-gridbg"')) sc.defs.add('grid');
    const body = sc.body.replace(/class="d-gridbg"/g, `fill="url(#${pid}-grid)"`);
    const minW = Math.ceil((w * FLOOR) / (sc.minFont || FS.small));
    return `${svgOpen(spec, w, h, x0, y0, { tid, did, minW, layout: sc.layout })}${head}${style()}${defsFor(pid, sc.defs)}${title}${body}</svg>`;
  }
  function renderRaw(spec, ids) {
    const chk = rawCheck(spec.svg);
    // Colour mistakes still draw; anything unsafe or unparseable does not (the page shows the title and alt).
    const blocking = chk.errors.filter((m) => !/^raw: use only var/.test(m));
    if (blocking.length) throw new Error(`SDDiagram.render: ${str(spec.id)} raw SVG was not drawn: ${blocking[0].replace(/^raw: /, '')}`);
    const [vx, vy, vw, vh] = chk.vb;
    const inner = chk.s.replace(/^<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
    const keep = (chk.open[1].match(/\spreserveAspectRatio\s*=\s*["'][^"']*["']/i) || [''])[0];
    const minW = Math.ceil((vw * FLOOR) / FS.small);
    return `<svg xmlns="http://www.w3.org/2000/svg" class="sdd sdd-raw" viewBox="${f(vx)} ${f(vy)} ${f(vw)} ${f(vh)}"${keep} width="100%" style="max-width:${f(vw)}px" role="img" aria-labelledby="${ids.tid} ${ids.did}" data-kind="raw" data-min-width="${minW}">${ids.head}${style()}${inner}</svg>`;
  }

  // ================================================================== validation
  const COMMON_F = ['id', 'kind', 'title', 'alt', 'caption', 'narrow', 'legend'];
  const KIND_F = {
    arch: ['nodes', 'edges', 'groups', 'notes', 'grid'], seq: ['actors', 'steps', 'numbered'], state: ['states', 'transitions', 'grid'],
    class: ['classes', 'relations', 'grid'], bars: ['scale', 'unit', 'bars', 'series'], timeline: ['unit', 'rows', 'marks'],
    grid: ['cols', 'rows', 'cells', 'hex'], ring: ['nodes', 'keys', 'arcs', 'walk'], stack: ['layers', 'side'], tree: ['root'], raw: ['svg'],
  };
  const F = {
    node: ['id', 'type', 'label', 'sub', 'at', 'span', 'tone', 'badge'],
    edge: ['from', 'to', 'kind', 'label', 'step', 'dir', 'tone', 'via', 'curve', 'labelAt', 'port'],
    group: ['label', 'nodes', 'tone'], note: ['at', 'text', 'tone'],
    actor: ['id', 'label', 'type', 'tone'], msg: ['from', 'to', 'label', 'kind', 'tone', 'time', 'delay', 'num'], snote: ['note', 'over', 'tone'],
    divider: ['divider'], frame: ['frame', 'label', 'steps', 'else', 'tone'], else: ['label', 'steps'],
    state: ['id', 'label', 'sub', 'at', 'span', 'initial', 'final', 'tone'], transition: ['from', 'to', 'label', 'tone', 'via', 'curve', 'labelAt', 'port'],
    class: ['id', 'name', 'stereotype', 'fields', 'methods', 'at', 'span', 'tone'],
    relation: ['from', 'to', 'kind', 'fromMult', 'toMult', 'label', 'navigable', 'tone', 'via', 'curve', 'labelAt', 'port'],
    bar: ['label', 'value', 'values', 'display', 'tone'], row: ['label', 'start', 'end', 'tone', 'segments', 'text'], segment: ['start', 'end', 'label', 'tone'],
    mark: ['at', 'label'], cell: ['at', 'label', 'sub', 'tone'], legend: ['tone', 'label'], rnode: ['id', 'label', 'at', 'group', 'tone'],
    key: ['label', 'at', 'tone'], layer: ['label', 'sub', 'tone'], side: ['from', 'to', 'label', 'tone'], tnode: ['label', 'sub', 'tone', 'children'],
  };
  function validate(spec, opts) {
    const o = isObj(opts) ? opts : {};
    const id = isObj(spec) && spec.id != null && str(spec.id).trim() ? str(spec.id) : '(no id)';
    const out = [];
    const warns = [];
    const E = (msg) => { const m = `${id}: ${msg}`; if (!out.includes(m)) out.push(m); };
    const Wn = (msg) => { const m = `${id}: ${msg}`; if (!warns.some((x) => x.msg === m)) warns.push({ msg: m, level: 'warn' }); };
    if (!isObj(spec)) return [`${id}: a diagram spec must be a mapping with id, kind, title and alt`];
    if (spec.id == null || !str(spec.id).trim()) E('missing id (unique across the course, starting with the page id, such as m03-l4-aside)');
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(str(spec.id))) E(`id "${str(spec.id)}" must be lower case letters, digits and hyphens`);
    if (spec.kind == null) { E(`missing kind; use one of ${KINDS.join(', ')}`); return out; }
    if (!KINDS.includes(spec.kind)) { E(`unknown kind "${str(spec.kind)}"; use one of ${KINDS.join(', ')}`); return out; }
    if (!str(spec.title).trim()) E('missing title (a short title, used as the SVG <title>)');
    if (!str(spec.alt).trim()) E('missing alt (1–4 sentences for screen readers: what the diagram shows and the point it makes)');
    else if ((str(spec.alt).match(/[.!?](\s|$)/g) || []).length > 5) Wn('alt is longer than 4 sentences; keep it to the point');
    if (spec.narrow != null && !['transpose', 'scroll'].includes(spec.narrow)) E(`narrow "${str(spec.narrow)}" is not transpose or scroll`);
    const allowed = COMMON_F.concat(KIND_F[spec.kind]);
    unknown(spec, allowed, 'the spec', E);
    const tone = (t, where) => { if (t != null && !TONES.includes(t)) E(`${where} has unknown tone "${str(t)}"; use ${TONES.join(', ')}`); };
    const list = (v, name, need) => {
      if (v == null) { if (need) E(`missing ${name} (a list)`); return []; }
      if (!isArr(v)) { E(`${name} must be a list`); return []; }
      if (need && !v.length) E(`${name} is empty`);
      return v;
    };
    if (spec.legend != null) list(spec.legend, 'legend', false).forEach((x, i) => {
      if (!isObj(x)) { E(`legend entry ${i + 1} must be a mapping { tone, label }`); return; }
      unknown(x, F.legend, `legend entry ${i + 1}`, E);
      tone(x.tone, `legend entry ${i + 1}`);
      if (!str(x.label).trim()) E(`legend entry ${i + 1} needs a label that names what the tone means`);
    });
    const V = KIND_CHECK[spec.kind];
    if (V) V(spec, { E, Wn, tone, list });
    // Layout checks at a wide and a phone width.
    if (!out.length || o.layout === true) {
      for (const width of [960, 640, 360]) {
        let sc;
        try {
          if (spec.kind === 'raw') break;
          sc = sceneFor(spec, width, { pid: safeId(spec.id), defs: new Set() });
        } catch (err) { E(`could not be laid out at ${width} px: ${err && err.message ? err.message : err}`); break; }
        if (!sc) continue;
        for (const p of sc.problems || []) E(p);
        if (width !== 960 && sc.w > width && (sc.minFont || FS.small) * (width / sc.w) < FLOOR) {
          Wn(width === 360
            ? `at 360 px wide it needs ${sc.w} px, so phones scroll it sideways (${sc.layout} layout); fewer columns or shorter labels avoid that`
            : `in a 640 px lesson column it needs ${sc.w} px and scrolls sideways (${sc.layout} layout); use fewer columns, shorter labels or narrow: transpose`);
        }
      }
    }
    return o.warnings === true ? out.concat(warns) : out;
  }
  function unknown(obj, allowed, where, E) {
    for (const k of Object.keys(obj)) {
      if (allowed.includes(k) || k.startsWith('_') || k.startsWith('x-')) continue;
      const near = allowed.find((a) => a.toLowerCase() === k.toLowerCase() || lev(a, k) <= 2);
      E(`${where} has an unknown field "${k}"${near ? ` (did you mean "${near}"?)` : `; known fields: ${allowed.join(', ')}`}`);
    }
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const validCell = (at) => isArr(at) && at.length === 2 && isInt(at[0]) && isInt(at[1]) && at[0] >= 0 && at[1] >= 0;
  const labelOf = (x) => (x && x.id != null ? str(x.id) : '?');
  /** Checks positions on the grid: valid, unique, no overlapping spans. */
  function cellsCheck(things, E, opts) {
    const occ = new Map();
    things.forEach(({ x, name }) => {
      if (x.at == null && !(isInt(x.col) && isInt(x.row))) { E(`${name} has no position: add at: [col, row] (zero-based)`); return; }
      if (x.at == null) { E(`${name} uses col/row; write at: [${x.col}, ${x.row}]`); return; }
      if (!validCell(x.at)) { E(`${name} at must be [col, row] with whole numbers from 0 (it is ${JSON.stringify(x.at)})`); return; }
      let cs = 1, rs = 1;
      if (x.span != null) {
        if (!opts.span || !validCell(x.span) || x.span[0] < 1 || x.span[1] < 1) { E(`${name} span must be [cols, rows], each 1 or more (it is ${JSON.stringify(x.span)})`); }
        else [cs, rs] = x.span;
      }
      if (x.at[0] > 60 || x.at[1] > 60) { E(`${name} at ${JSON.stringify(x.at)} is far outside a readable grid`); return; }
      for (let c = x.at[0]; c < x.at[0] + cs; c++) for (let r = x.at[1]; r < x.at[1] + rs; r++) {
        const k = `${c},${r}`;
        if (occ.has(k)) { const o = occ.get(k); E(`${name} overlaps ${o.name} at [${c}, ${r}]${cs > 1 || rs > 1 || o.span ? ' (spans count)' : ''}`); }
        else occ.set(k, { name: name.replace(/^(\w+) \d+ \((.*)\)$/, '$1 "$2"'), span: cs > 1 || rs > 1 });
      }
    });
    return occ;
  }
  function edgeCommon(e, name, ids, ctx, kindList, what) {
    const { E, tone } = ctx;
    if (e.from == null) E(`${name} has no from`); else if (!ids.has(str(e.from))) E(`${name} starts at missing ${what} "${str(e.from)}"`);
    if (e.to == null) E(`${name} has no to`); else if (!ids.has(str(e.to))) E(`${name} points to missing ${what} "${str(e.to)}"`);
    if (kindList && e.kind != null && !kindList.includes(e.kind)) E(`${name} has unknown kind "${str(e.kind)}"; use ${kindList.join(', ')}`);
    tone(e.tone, name);
    if (e.labelAt != null && (!isNum(e.labelAt) || e.labelAt < 0 || e.labelAt > 1)) E(`${name} labelAt must be a number from 0 to 1`);
    if (e.curve != null && (!isNum(e.curve) || e.curve < 0 || e.curve > 1)) E(`${name} curve must be a number from 0 to 1`);
    if (e.port != null && (!isArr(e.port) || e.port.length !== 2 || !e.port.every((s) => ['n', 'e', 's', 'w'].includes(s)))) E(`${name} port must be [fromSide, toSide] with sides n, e, s or w`);
    if (e.via != null) {
      if (!isArr(e.via) || !e.via.length || !e.via.every(validCell)) E(`${name} via must be a list of [col, row] cells`);
    }
    if (e.label != null && typeof e.label === 'object') E(`${name} label must be text`);
    else if (e.label != null && str(e.label).trim()) {
      const wr = wrapText(e.label, { size: FS.edge, weight: 500, prefW: LABEL_W.wide, maxW: LABEL_W.wide + 40, maxLines: 3 });
      if (!wr.fits) E(`${name} label is too long for an edge (at most 3 short lines); move the detail into the caption or a note`);
    }
  }
  function viaCheck(e, name, occ, E) {
    if (!isArr(e.via)) return;
    for (const v of e.via) if (validCell(v) && occ.has(`${v[0]},${v[1]}`)) E(`${name} waypoint [${v[0]}, ${v[1]}] is on ${occ.get(`${v[0]},${v[1]}`).name}; waypoints must be empty cells`);
  }
  function labelFits(type, label, sub, name, E, extra) {
    if (label == null || !str(label).trim()) return;
    const forced = paragraphs(label).length;
    if (forced > ((extra && extra.maxLines) || 2)) E(`${name} label has ${forced} lines; use at most ${(extra && extra.maxLines) || 2}`);
    const m = measureNode(type, label, sub, DENSITY.wide, extra);
    if (!m.fits) E(`${name} label${sub ? ' or sub' : ''} does not fit: at most ${(extra && extra.maxLines) || 2} lines of about ${Math.round(DENSITY.wide.maxW / 7)} characters${sub ? ', sub one line' : ''}, even at 12 px; shorten it`);
  }
  const KIND_CHECK = {
    arch(spec, ctx) {
      const { E, tone, list } = ctx;
      const nodes = list(spec.nodes, 'nodes', true);
      const ids = new Set();
      const things = [];
      nodes.forEach((n, i) => {
        const name = `node ${i + 1}${isObj(n) && n.id != null ? ` (${str(n.id)})` : ''}`;
        if (!isObj(n)) { E(`${name} must be a mapping`); return; }
        unknown(n, F.node, name, E);
        if (n.id == null || !str(n.id).trim()) E(`${name} has no id`);
        else if (ids.has(str(n.id))) E(`duplicate node id "${str(n.id)}"`);
        else ids.add(str(n.id));
        if (n.type == null) E(`${name} has no type; use one of ${Object.keys(NODE_TYPES).join(', ')}`);
        else if (!NODE_TYPES[n.type]) E(`${name} has unknown type "${str(n.type)}"; use one of ${Object.keys(NODE_TYPES).join(', ')}`);
        if (n.label == null || !str(n.label).trim()) E(`${name} has no label`);
        else labelFits(NODE_TYPES[n.type] ? n.type : 'box', n.label, n.sub, name, E, n.type === 'note' ? { weight: 400, fs: FS.note, maxLines: 6 } : null);
        if (n.sub != null && paragraphs(n.sub).length > 1) E(`${name} sub must be one line`);
        if (n.badge != null && str(n.badge).length > 10) E(`${name} badge "${str(n.badge)}" is longer than 10 characters; badges are short tags such as ×3 or SPOF`);
        tone(n.tone, name);
        things.push({ x: n, name });
      });
      const notes = list(spec.notes, 'notes', false);
      notes.forEach((n, i) => {
        const name = `note ${i + 1}`;
        if (!isObj(n)) { E(`${name} must be a mapping { at, text }`); return; }
        unknown(n, F.note, name, E);
        if (!str(n.text).trim()) E(`${name} has no text`);
        tone(n.tone, name);
        things.push({ x: n, name: `${name} (${str(n.text).slice(0, 24)})` });
      });
      const occ = cellsCheck(things, E, { span: true });
      list(spec.edges, 'edges', false).forEach((e, i) => {
        const name = `edge ${i + 1}${isObj(e) ? ` (${str(e.from)} → ${str(e.to)})` : ''}`;
        if (!isObj(e)) { E(`${name} must be a mapping`); return; }
        unknown(e, F.edge, name, E);
        edgeCommon(e, name, ids, ctx, EDGE_KINDS, 'node');
        if (e.dir != null && !DIRS.includes(e.dir)) E(`${name} dir must be forward, both or none`);
        if (e.step != null && !((isInt(e.step) && e.step >= 0) || (typeof e.step === 'string' && e.step.length <= 3))) E(`${name} step must be a whole number (the request-trace badge)`);
        if (e.from != null && e.from === e.to) E(`${name} goes from a node to itself; arch edges need two different nodes`);
        viaCheck(e, name, occ, E);
      });
      list(spec.groups, 'groups', false).forEach((gr, i) => {
        const name = `group ${i + 1}${isObj(gr) && gr.label ? ` (${str(gr.label)})` : ''}`;
        if (!isObj(gr)) { E(`${name} must be a mapping { label, nodes }`); return; }
        unknown(gr, F.group, name, E);
        if (!str(gr.label).trim()) E(`${name} has no label`);
        if (!isArr(gr.nodes) || !gr.nodes.length) E(`${name} needs nodes: [ids]`);
        else gr.nodes.forEach((nid) => { if (!ids.has(str(nid))) E(`${name} lists missing node "${str(nid)}"`); });
        tone(gr.tone, name);
      });
      if (spec.grid != null && typeof spec.grid !== 'boolean') E('grid must be true or false');
    },
    state(spec, ctx) {
      const { E, tone, list } = ctx;
      const states = list(spec.states, 'states', true);
      const ids = new Set();
      const things = [];
      states.forEach((s, i) => {
        const name = `state ${i + 1}${isObj(s) && s.id != null ? ` (${str(s.id)})` : ''}`;
        if (!isObj(s)) { E(`${name} must be a mapping`); return; }
        unknown(s, F.state, name, E);
        if (s.id == null || !str(s.id).trim()) E(`${name} has no id`);
        else if (ids.has(str(s.id))) E(`duplicate state id "${str(s.id)}"`);
        else ids.add(str(s.id));
        if (s.label == null || !str(s.label).trim()) E(`${name} has no label`);
        else labelFits('state', s.label, s.sub, name, E);
        tone(s.tone, name);
        for (const b of ['initial', 'final']) if (s[b] != null && typeof s[b] !== 'boolean') E(`${name} ${b} must be true or false`);
        things.push({ x: s, name });
      });
      const occ = cellsCheck(things, E, { span: true });
      list(spec.transitions, 'transitions', false).forEach((e, i) => {
        const name = `transition ${i + 1}${isObj(e) ? ` (${str(e.from)} → ${str(e.to)})` : ''}`;
        if (!isObj(e)) { E(`${name} must be a mapping`); return; }
        unknown(e, F.transition, name, E);
        edgeCommon(e, name, ids, ctx, null, 'state');
        viaCheck(e, name, occ, E);
      });
    },
    class(spec, ctx) {
      const { E, tone, list } = ctx;
      const classes = list(spec.classes, 'classes', true);
      const ids = new Set();
      const things = [];
      classes.forEach((c, i) => {
        const name = `class ${i + 1}${isObj(c) && c.id != null ? ` (${str(c.id)})` : ''}`;
        if (!isObj(c)) { E(`${name} must be a mapping`); return; }
        unknown(c, F.class, name, E);
        if (c.id == null || !str(c.id).trim()) E(`${name} has no id`);
        else if (ids.has(str(c.id))) E(`duplicate class id "${str(c.id)}"`);
        else ids.add(str(c.id));
        if (!str(c.name).trim()) E(`${name} has no name`);
        if (c.stereotype != null && !STEREOTYPES.includes(c.stereotype)) E(`${name} has unknown stereotype "${str(c.stereotype)}"; use ${STEREOTYPES.join(', ')}`);
        for (const k of ['fields', 'methods']) if (c[k] != null && (!isArr(c[k]) || c[k].some((x) => typeof x === 'object'))) E(`${name} ${k} must be a list of text lines`);
        for (const k of ['fields', 'methods']) if (isArr(c[k])) c[k].forEach((x) => { if (str(x).length > 64) E(`${name} ${k.slice(0, -1)} "${str(x).slice(0, 30)}…" is longer than 64 characters; shorten the signature`); });
        tone(c.tone, name);
        things.push({ x: c, name });
      });
      cellsCheck(things, E, { span: true });
      list(spec.relations, 'relations', false).forEach((e, i) => {
        const name = `relation ${i + 1}${isObj(e) ? ` (${str(e.from)} → ${str(e.to)})` : ''}`;
        if (!isObj(e)) { E(`${name} must be a mapping`); return; }
        unknown(e, F.relation, name, E);
        edgeCommon(e, name, ids, ctx, REL_KINDS, 'class');
        if (e.kind == null) E(`${name} has no kind; use ${REL_KINDS.join(', ')}`);
        if (e.navigable != null && typeof e.navigable !== 'boolean') E(`${name} navigable must be true or false`);
        if (e.from != null && e.from === e.to) E(`${name} relates a class to itself; draw a self-association as a field instead`);
      });
    },
    seq(spec, ctx) {
      const { E, tone, list } = ctx;
      const actors = list(spec.actors, 'actors', true);
      const ids = new Set();
      actors.forEach((a, i) => {
        const name = `actor ${i + 1}${isObj(a) && a.id != null ? ` (${str(a.id)})` : ''}`;
        if (!isObj(a)) { E(`${name} must be a mapping`); return; }
        unknown(a, F.actor, name, E);
        if (a.id == null || !str(a.id).trim()) E(`${name} has no id`);
        else if (ids.has(str(a.id))) E(`duplicate actor id "${str(a.id)}"`);
        else ids.add(str(a.id));
        if (!str(a.label).trim()) E(`${name} has no label`);
        if (a.type != null && (!NODE_TYPES[a.type] || a.type === 'note')) E(`${name} has unknown type "${str(a.type)}"; use one of the arch node types`);
        tone(a.tone, name);
      });
      if (spec.numbered != null && typeof spec.numbered !== 'boolean') E('numbered must be true or false');
      let n = 0;
      const walk = (steps, where) => {
        (isArr(steps) ? steps : []).forEach((st, i) => {
          const name = `step ${where}${i + 1}`;
          n++;
          if (!isObj(st)) { E(`${name} must be a mapping`); return; }
          if (st.frame != null) {
            unknown(st, F.frame, `${name} (frame)`, E);
            if (!FRAMES.includes(st.frame)) E(`${name} has unknown frame "${str(st.frame)}"; use ${FRAMES.join(', ')}`);
            if (!isArr(st.steps) || !st.steps.length) E(`${name} (${str(st.frame)} frame) needs steps`);
            walk(st.steps, `${where}${i + 1}.`);
            if (st.else != null) {
              if (st.frame !== 'alt' && st.frame !== 'par') E(`${name}: only alt and par frames have else`);
              if (!isObj(st.else) || !isArr(st.else.steps) || !st.else.steps.length) E(`${name} else needs { label, steps }`);
              else { unknown(st.else, F.else, `${name} else`, E); walk(st.else.steps, `${where}${i + 1}.else.`); }
            }
            tone(st.tone, name);
          } else if (st.note != null) {
            unknown(st, F.snote, `${name} (note)`, E);
            const over = isArr(st.over) ? st.over : st.over != null ? [st.over] : [];
            if (!over.length) E(`${name} (note) needs over: [actorIds]`);
            over.forEach((a) => { if (!ids.has(str(a))) E(`${name} note is over missing actor "${str(a)}"`); });
            tone(st.tone, name);
          } else if (st.divider != null) {
            unknown(st, F.divider, `${name} (divider)`, E);
          } else {
            const mn = `${name} (${str(st.from)} → ${str(st.to)})`;
            unknown(st, F.msg, mn, E);
            if (st.from == null || st.to == null) E(`${name} is not a message, note, divider or frame (a message needs from and to)`);
            else {
              if (!ids.has(str(st.from))) E(`${mn} starts at missing actor "${str(st.from)}"`);
              if (!ids.has(str(st.to))) E(`${mn} points to missing actor "${str(st.to)}"`);
            }
            if (st.kind != null && !MSG_KINDS.includes(st.kind)) E(`${mn} has unknown kind "${str(st.kind)}"; use ${MSG_KINDS.join(', ')}`);
            tone(st.tone, mn);
            for (const b of ['delay', 'num']) if (st[b] != null && typeof st[b] !== 'boolean') E(`${mn} ${b} must be true or false`);
          }
        });
      };
      if (!isArr(spec.steps) || !spec.steps.length) E('missing steps (a list of messages, notes, dividers and frames)');
      walk(spec.steps, '');
      if (n > 80) E(`has ${n} steps; split it into smaller diagrams`);
    },
    bars(spec, ctx) {
      const { E, tone, list } = ctx;
      if (spec.scale != null && !['log', 'linear'].includes(spec.scale)) E(`scale "${str(spec.scale)}" is not log or linear`);
      const series = spec.series != null ? (isArr(spec.series) && spec.series.length ? spec.series : (E('series must be a list of names'), null)) : null;
      list(spec.bars, 'bars', true).forEach((b, i) => {
        const name = `bar ${i + 1}${isObj(b) && b.label != null ? ` (${str(b.label)})` : ''}`;
        if (!isObj(b)) { E(`${name} must be a mapping`); return; }
        unknown(b, F.bar, name, E);
        if (!str(b.label).trim()) E(`${name} has no label`);
        if (series) {
          if (!isArr(b.values) || b.values.length !== series.length) E(`${name} needs values: a list of ${series.length} numbers (one per series)`);
          else if (b.values.some((v) => !isNum(v))) E(`${name} values must be numbers`);
          else if (spec.scale === 'log' && b.values.some((v) => v <= 0)) E(`${name}: a log scale needs values above 0`);
        } else {
          if (!isNum(b.value)) E(`${name} needs a numeric value`);
          else if (b.value < 0) E(`${name} value must not be negative`);
          else if (spec.scale === 'log' && b.value <= 0) E(`${name}: a log scale needs values above 0`);
        }
        tone(b.tone, name);
      });
    },
    timeline(spec, ctx) {
      const { E, tone, list } = ctx;
      list(spec.rows, 'rows', true).forEach((r, i) => {
        const name = `row ${i + 1}${isObj(r) && r.label != null ? ` (${str(r.label)})` : ''}`;
        if (!isObj(r)) { E(`${name} must be a mapping`); return; }
        unknown(r, F.row, name, E);
        if (!str(r.label).trim()) E(`${name} has no label`);
        if (r.segments != null) {
          if (!isArr(r.segments) || !r.segments.length) E(`${name} segments must be a list`);
          else r.segments.forEach((sg, k) => {
            const sn = `${name} segment ${k + 1}`;
            if (!isObj(sg)) { E(`${sn} must be a mapping { start, end }`); return; }
            unknown(sg, F.segment, sn, E);
            if (!isNum(sg.start) || !isNum(sg.end)) E(`${sn} needs numeric start and end`);
            else if (sg.end < sg.start) E(`${sn} ends before it starts`);
            tone(sg.tone, sn);
          });
        } else if (!isNum(r.start) || !isNum(r.end)) E(`${name} needs numeric start and end (or segments)`);
        else if (r.end < r.start) E(`${name} ends before it starts`);
        tone(r.tone, name);
      });
      list(spec.marks, 'marks', false).forEach((m, i) => {
        const name = `mark ${i + 1}`;
        if (!isObj(m)) { E(`${name} must be a mapping { at, label }`); return; }
        unknown(m, F.mark, name, E);
        if (!isNum(m.at)) E(`${name} needs a numeric at`);
        if (!str(m.label).trim()) E(`${name} has no label`);
      });
    },
    grid(spec, ctx) {
      const { E, tone, list } = ctx;
      for (const k of ['cols', 'rows']) if (!isInt(spec[k]) || spec[k] < 1 || spec[k] > 40) E(`${k} must be a whole number from 1 to 40`);
      if (spec.hex != null && typeof spec.hex !== 'boolean') E('hex must be true or false');
      const seen = new Map();
      list(spec.cells, 'cells', false).forEach((c, i) => {
        const name = `cell ${i + 1}${isObj(c) && c.label != null ? ` (${str(c.label)})` : ''}`;
        if (!isObj(c)) { E(`${name} must be a mapping`); return; }
        unknown(c, F.cell, name, E);
        if (!validCell(c.at)) { E(`${name} at must be [col, row] with whole numbers from 0`); return; }
        if (isInt(spec.cols) && isInt(spec.rows) && (c.at[0] >= spec.cols || c.at[1] >= spec.rows)) E(`${name} at [${c.at[0]}, ${c.at[1]}] is outside the ${spec.cols} × ${spec.rows} grid`);
        const k = `${c.at[0]},${c.at[1]}`;
        if (seen.has(k)) E(`${name} is on the same cell as ${seen.get(k)} [${k.replace(',', ', ')}]`); else seen.set(k, name);
        tone(c.tone, name);
      });
    },
    ring(spec, ctx) {
      const { E, tone, list } = ctx;
      const ids = new Set();
      list(spec.nodes, 'nodes', true).forEach((n, i) => {
        const name = `ring node ${i + 1}${isObj(n) && n.label != null ? ` (${str(n.label)})` : ''}`;
        if (!isObj(n)) { E(`${name} must be a mapping`); return; }
        unknown(n, F.rnode, name, E);
        if (!str(n.label).trim()) E(`${name} has no label`);
        if (!isNum(n.at) || n.at < 0 || n.at >= 360) E(`${name} at must be degrees from 0 (top) up to 360, clockwise`);
        if (n.id != null) { if (ids.has(str(n.id))) E(`duplicate ring node id "${str(n.id)}"`); ids.add(str(n.id)); }
        tone(n.tone, name);
      });
      list(spec.keys, 'keys', false).forEach((k, i) => {
        const name = `key ${i + 1}${isObj(k) && k.label != null ? ` (${str(k.label)})` : ''}`;
        if (!isObj(k)) { E(`${name} must be a mapping`); return; }
        unknown(k, F.key, name, E);
        if (!str(k.label).trim()) E(`${name} has no label`);
        if (!isNum(k.at) || k.at < 0 || k.at >= 360) E(`${name} at must be degrees from 0 up to 360`);
        tone(k.tone, name);
      });
      for (const b of ['arcs', 'walk']) if (spec[b] != null && typeof spec[b] !== 'boolean') E(`${b} must be true or false`);
    },
    stack(spec, ctx) {
      const { E, tone, list } = ctx;
      const layers = list(spec.layers, 'layers', true);
      layers.forEach((l, i) => {
        const name = `layer ${i + 1}`;
        if (!isObj(l)) { E(`${name} must be a mapping`); return; }
        unknown(l, F.layer, name, E);
        if (!str(l.label).trim()) E(`${name} has no label`);
        tone(l.tone, name);
      });
      list(spec.side, 'side', false).forEach((s, i) => {
        const name = `side arrow ${i + 1}`;
        if (!isObj(s)) { E(`${name} must be a mapping { from, to, label }`); return; }
        unknown(s, F.side, name, E);
        for (const k of ['from', 'to']) if (!isInt(s[k]) || s[k] < 0 || s[k] >= layers.length) E(`${name} ${k} must be a layer number from 0 to ${Math.max(0, layers.length - 1)}`);
        if (s.from === s.to) E(`${name} starts and ends on the same layer`);
        tone(s.tone, name);
      });
    },
    tree(spec, ctx) {
      const { E, tone } = ctx;
      if (!isObj(spec.root)) { E('missing root (a mapping with label and children)'); return; }
      let count = 0;
      const walk = (n, path, depth) => {
        count++;
        const name = `tree node ${path}`;
        if (!isObj(n)) { E(`${name} must be a mapping`); return; }
        unknown(n, F.tnode, name, E);
        if (!str(n.label).trim()) E(`${name} has no label`);
        tone(n.tone, name);
        if (depth > 12) { E(`${name} is deeper than 12 levels`); return; }
        if (n.children != null && !isArr(n.children)) E(`${name} children must be a list`);
        (isArr(n.children) ? n.children : []).forEach((c, i) => walk(c, `${path}.${i + 1}`, depth + 1));
      };
      walk(spec.root, 'root', 0);
      if (count > 120) E(`has ${count} nodes; split the tree`);
    },
    raw(spec, ctx) {
      for (const msg of rawCheck(spec.svg).errors) ctx.E(msg);
    },
  };

  // ================================================================== canvas helpers
  /** SVG for one node in the lesson style, drawn into the box (x, y, w, h). */
  function shape(type, x, y, w, h, opts) {
    const o = isObj(opts) ? opts : {};
    const t = NODE_TYPES[type] ? type : 'box';
    const sh = SHAPES[t];
    const b = { x: Number(x) || 0, y: Number(y) || 0, w: Math.max(8, Number(w) || 0), h: Math.max(8, Number(h) || 0) };
    b.ay = sh.ay(b.w, b.h);
    const room = Math.max(20, sh.text(b).w);
    const note = t === 'note';
    const m = measureNode(t, str(o.label), o.sub, { prefW: room, maxW: room, subLines: 2 }, note ? { weight: 400, fs: FS.note, maxLines: 6 } : null);
    if (!m.fits) {
      // A fixed box (the canvas): cut what does not fit and end the last line with an ellipsis.
      const cut = (lines, n, size, weight) => {
        const out = lines.slice(0, n);
        if (lines.length > n || out.some((l) => measure(l, size, weight) > room)) {
          let last = out[out.length - 1] || '';
          while (last && measure(`${last}…`, size, weight) > room) last = last.slice(0, -1).trimEnd();
          out[out.length - 1] = `${last}…`;
        }
        return out;
      };
      m.lines = cut(m.lines, note ? 6 : 2, m.fs, note ? 400 : 600);
      m.sub = m.sub.length ? cut(m.sub, 1, FS.sub, 400) : [];
      m.th = m.lines.length * m.lh + (m.sub.length ? 3 + m.sub.length * LH.sub : 0);
    }
    return drawNode(t, b, m, { tone: o.tone, badge: o.badge }).svg;
  }
  /** Natural size of a node for a label (the lesson layout's wide density). */
  function nodeSize(type, opts) {
    const o = isObj(opts) ? opts : {};
    const t = NODE_TYPES[type] ? type : 'box';
    const m = measureNode(t, str(o.label != null ? o.label : NODE_TYPES[t].name), o.sub, DENSITY.wide, t === 'note' ? { weight: 400, fs: FS.note, maxLines: 6 } : null);
    return { w: m.w, h: m.h };
  }
  /** SVG for one straight edge in the lesson style, with its label pill and step badge. */
  function arrow(x1, y1, x2, y2, opts) {
    const o = isObj(opts) ? opts : {};
    const kind = EDGE_KINDS.includes(o.kind) ? o.kind : 'call';
    const dir = DIRS.includes(o.dir) ? o.dir : (kind === 'data' ? 'none' : 'forward');
    const hs = kind === 'return' ? 'open' : 'fill';
    const e = { kind, tone: o.tone, head: dir === 'forward' || dir === 'both' ? hs : null, tail: dir === 'both' ? hs : null };
    const pts = [{ x: Number(x1) || 0, y: Number(y1) || 0 }, { x: Number(x2) || 0, y: Number(y2) || 0 }];
    const lab = measureEdgeLabel(o.label, o.step, 150);
    let lb = null;
    if (lab) {
      const p = pointAt(pts, polyLen(pts) / 2);
      lb = { box: { x: p.x - lab.w / 2, y: p.y - lab.h / 2, w: lab.w, h: lab.h }, lab };
    }
    const d = drawEdge({ pts, type: 'raw' }, e, lb);
    return d.line + d.top;
  }
  /** <defs> for a canvas or page: arrow markers per tone, UML markers, grid and hatch patterns, and the style. */
  function defs(prefix) {
    const p = safeId(prefix || 'sdd');
    let s = '';
    for (const t of ['default'].concat(Object.keys(TONE_VAR))) {
      const id = t === 'default' ? `${p}-arrow` : `${p}-arrow-${t}`;
      const wrap = (x) => (t === 'default' ? x : `<g class="d-tone-${t}">${x}</g>`);
      s += `<marker id="${id}" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">${wrap('<path d="M0 1L10 5L0 9Z" class="d-f"/>')}</marker>`;
      s += `<marker id="${id}-open" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">${wrap('<path d="M1 1L9.5 5L1 9" class="d-s"/>')}</marker>`;
    }
    s += `<marker id="${p}-tri" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1 1L13 7L1 13Z" class="d-sf"/></marker>`;
    s += `<marker id="${p}-diamond" viewBox="0 0 18 12" refX="17" refY="6" markerWidth="18" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1 6L9 1L17 6L9 11Z" class="d-f"/></marker>`;
    s += `<marker id="${p}-diamond-o" viewBox="0 0 18 12" refX="17" refY="6" markerWidth="18" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1 6L9 1L17 6L9 11Z" class="d-sf"/></marker>`;
    s += `<marker id="${p}-dot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse"><circle cx="5" cy="5" r="4" class="d-f"/></marker>`;
    return `<defs>${style()}${s}${defsFor(p, new Set(['grid', 'hatch'])).replace(/^<defs>|<\/defs>$/g, '')}</defs>`;
  }

  // ================================================================== public API
  const nodeTypes = {};
  for (const [k, v] of Object.entries(NODE_TYPES)) {
    const m = nodeSize(k, { label: v.name });
    nodeTypes[k] = Object.freeze({ type: k, name: v.name, desc: v.desc, group: v.group, w: m.w, h: m.h });
  }
  Object.freeze(nodeTypes);
  const api = {
    version: '1.0',
    kinds: Object.freeze(KINDS.slice()),
    tones: Object.freeze(TONES.slice()),
    nodeTypes,
    shapes: nodeTypes,
    render,
    validate,
    measure,
    shape,
    arrow,
    defs,
    nodeSize,
    floor: FLOOR,
    _internal: { wrapText, fmtValue, measureMono, rawCheck, variants: (spec, width) => variantsFor(spec, width || 960, { pid: 'v', defs: new Set() }).map((v) => { const sc = finalize(v()); return { layout: sc.layout, w: sc.w, h: sc.h }; }), layout: (spec, width) => { const sc = sceneFor(spec, width || 960, { pid: safeId(spec && spec.id), defs: new Set() }); return { w: sc.w, h: sc.h, layout: sc.layout, minFont: sc.minFont, problems: sc.problems || [] }; } },
  };
  root.SDDiagram = Object.assign(root.SDDiagram || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : window);
