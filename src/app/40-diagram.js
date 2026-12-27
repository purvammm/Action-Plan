/* 40-diagram.js — GA.diagram.render(spec, {narrow, width}) -> SVG string, from the diagram DSL in docs/AUTHORING.md §7.
 * Pure string output (no DOM), theme colours through CSS variables only, role="img" with <title>/<desc>.
 *
 * `width` is the width the SVG will be shown at (GA.renderDiagram measures the figure). Layouts are computed for that
 * width, so text keeps its nominal size and never renders below 12 px. Without `width`, wide layouts assume 760 px and
 * narrow ones 340 px.
 *
 * Flow diagrams: left to right when every rank fits side by side at a readable size; otherwise (and always when narrow
 * or `direction: tb`) top to bottom. Top-to-bottom layouts split a rank into several rows only when its nodes cannot fit
 * side by side, route long and backward edges in side lanes, and put icons above the label when a node is narrow.
 * Edge labels are placed where they cover no node and no other label. Words wrap at spaces, then after - / . _ :,
 * and are cut mid-word only as a last resort.
 *
 * GA.diagram.layoutFlow(spec, opts) returns the flow geometry (nodes, labels, edges) for tests/unit/diagram.test.mjs;
 * GA.diagram.textWidth(s, fontSize, bold) is the width estimate every layout uses. */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  let UID = 0;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const r1 = (v) => String(Math.round(v * 10) / 10);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------------ text metrics (estimates; no DOM)
  // Advance widths in em, measured for Noto Sans, one of the wider fonts in the UI stack (Segoe UI and SF Pro are equal
  // or narrower), plus a 3% margin, so estimates err towards more room. Bold (600-700) is about 5% wider.
  const CW = {};
  const GROUPS = {
    0.22: "'", 0.26: ' ilj', 0.28: '.,:;!`', 0.32: '()[]f-I', 0.38: 'tr/\\{}"', 0.46: '_csz', 0.53: 'vykxFLJ',
    0.56: '*aeSTYZE0123456789=+<>~^$|≈≤≥≠±×÷₹', 0.61: 'bdghnopquPRKVX', 0.65: 'ABC#', 0.77: 'DGHUNOQ&w%', 0.93: 'mMW@',
    1.0: '—…→←↔⇒✓✗',
  };
  for (const [w, cs] of Object.entries(GROUPS)) for (const c of cs) CW[c] = Number(w);
  function textW(s, fs, bold) {
    let w = 0;
    for (const c of String(s == null ? '' : s)) w += CW[c] != null ? CW[c] : (c.codePointAt(0) >= 0x2000 ? 0.95 : 0.64);
    return w * fs * (bold ? 1.05 : 1) * 1.03;
  }
  /** Pieces of a word that may end a line: after - / . _ : (a lone delimiter stays with its neighbour). */
  function pieces(word) {
    const out = [];
    let cur = '';
    for (const ch of word) { cur += ch; if ('-/._:'.includes(ch) && cur.length > 1) { out.push(cur); cur = ''; } }
    if (cur) out.push(cur);
    return out;
  }
  function wrap(text, maxPx, fs, bold) {
    const words = String(text == null ? '' : text).split(/\s+/).filter(Boolean);
    const fits = (s) => textW(s, fs, bold) <= maxPx;
    const lines = [];
    let cur = '';
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (fits(cand)) { cur = cand; continue; }
      if (fits(w)) { lines.push(cur); cur = w; continue; }
      // a word too long for any line: fill the current line with its leading pieces, then continue on new lines
      let part = cur ? `${cur} ` : '';
      for (const p of pieces(w)) {
        if (fits(part + p)) { part += p; continue; }
        if (part.trim()) lines.push(part.trim());
        part = '';
        if (fits(p)) { part = p; continue; }
        for (const ch of p) { if (part && !fits(part + ch)) { lines.push(part); part = ''; } part += ch; }
      }
      cur = part.trim();
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  /** Width of the widest piece that cannot wrap (a node narrower than this would cut a word). */
  function minPieceW(text, fs, bold) {
    let m = 0;
    for (const w of String(text == null ? '' : text).split(/\s+/).filter(Boolean)) for (const p of pieces(w)) m = Math.max(m, textW(p, fs, bold));
    return m;
  }
  function textBlock(lines, x, y, fs, opts) {
    const o = opts || {};
    const lh = fs * 1.25;
    const start = y - ((lines.length - 1) * lh) / 2;
    return lines.map((l, i) => `<text x="${r1(x)}" y="${r1(start + i * lh)}" font-size="${fs}" text-anchor="${o.anchor || 'middle'}" dominant-baseline="middle" fill="${o.fill || 'var(--fg)'}"${o.weight ? ` font-weight="${o.weight}"` : ''}>${esc(l)}</text>`).join('');
  }

  // ------------------------------------------------------------------ icons (24x24, stroke = currentColor)
  const ICON = {
    doc: '<rect x="7" y="3" width="12" height="15" rx="2"/><rect x="4" y="6" width="12" height="15" rx="2" fill="var(--surface)"/><path d="M7 11h6M7 14h6M7 17h4"/>',
    db: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="11" r=".9"/><circle cx="12" cy="11" r=".9"/><circle cx="15.5" cy="11" r=".9"/><circle cx="8.5" cy="15" r=".9"/><circle cx="12" cy="15" r=".9"/><circle cx="15.5" cy="15" r=".9"/></g>',
    sql: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8"/>',
    tool: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M14.5 7.2a3 3 0 0 0-3.9 3.9l-3.6 3.6a1.2 1.2 0 0 0 1.7 1.7l3.6-3.6a3 3 0 0 0 3.9-3.9l-1.8 1.8-1.6-.3-.3-1.6z"/>',
    guard: '<path d="M12 2.8 4.5 5.6v6c0 4.6 3.1 8.1 7.5 9.6 4.4-1.5 7.5-5 7.5-9.6v-6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    agent: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19.2 3.8v4.1h-4.1"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    model: '<rect x="3" y="5" width="8" height="6" rx="1.8"/><rect x="13" y="5" width="8" height="6" rx="1.8" fill="currentColor" fill-opacity=".25"/><rect x="3" y="13" width="11" height="6" rx="1.8" fill="currentColor" fill-opacity=".25"/><rect x="16" y="13" width="5" height="6" rx="1.8"/>',
    user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>',
    api: '<path d="M8 4c-2 0-3 1-3 3v2.5c0 1.2-.8 2-2 2.5 1.2.5 2 1.3 2 2.5V17c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2.5c0 1.2.8 2 2 2.5-1.2.5-2 1.3-2 2.5V17c0 2-1 3-3 3"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    cache: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M13 7 9.5 12.5h3L11 17l3.5-5.5h-3z" fill="currentColor"/>',
    queue: '<rect x="2.5" y="8" width="5" height="8" rx="1.2"/><rect x="9.5" y="8" width="5" height="8" rx="1.2"/><rect x="16.5" y="8" width="5" height="8" rx="1.2" fill="currentColor" fill-opacity=".25"/>',
    code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    gpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"/>',
    browser: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8.5h18"/><circle cx="6" cy="6.3" r=".7" fill="currentColor"/><circle cx="8.4" cy="6.3" r=".7" fill="currentColor"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.2 2.8 2.8L16.2 9.5"/>',
  };
  function iconSvg(name, x, y, size, color) {
    if (!name || name === 'none' || !ICON[name]) return '';
    const s = size / 24;
    return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s.toFixed(3)})" fill="none" stroke="${color || 'var(--accent)'}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="color:${color || 'var(--accent)'}">${ICON[name]}</g>`;
  }
  function iconStandalone(name) {
    if (!ICON[name]) return '';
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON[name]}</svg>`;
  }
  const hasIcon = (n) => !!(n && n.icon && n.icon !== 'none' && ICON[n.icon]);

  function frame(spec, w, h, body, uid) {
    const t = `dg${uid}-t`, d = `dg${uid}-d`;
    const W = Math.ceil(w - 0.05), H = Math.ceil(h - 0.05);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="${t} ${d}" style="max-width:${Math.ceil(W * 1.15)}px;margin:auto;font-family:var(--font-ui)">` +
      `<title id="${t}">${esc(spec.title || 'Diagram')}</title><desc id="${d}">${esc(spec.alt || '')}</desc>` +
      `<defs>${marker(`ah${uid}`, 'var(--muted)')}${marker(`aa${uid}`, 'var(--accent)')}${marker(`aw${uid}`, 'var(--warn)')}</defs>${body}</svg>`;
  }
  function marker(id, color) { return `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${color}"/></marker>`; }
  function edgeStyle(e, uid) {
    const warn = e.tone === 'warn';
    const st = e.style || 'solid';
    const color = warn ? 'var(--warn)' : st === 'dashed' ? 'var(--accent)' : 'var(--muted)';
    const m = warn ? `aw${uid}` : st === 'dashed' ? `aa${uid}` : `ah${uid}`;
    const dash = st === 'dashed' ? ' stroke-dasharray="7 5"' : st === 'dotted' ? ' stroke-dasharray="2 4"' : '';
    return { attrs: `fill="none" stroke="${color}" stroke-width="1.8"${dash} marker-end="url(#${m})"`, color, text: color === 'var(--muted)' ? 'var(--fg-2)' : color };
  }

  // ------------------------------------------------------------------ flow: graph, ranks, order
  const LABEL_FS = 12;
  const LABEL_MAX = 124;            // edge labels wrap beyond this width
  const PAD = 8;                    // horizontal padding inside a node (6 in narrow layouts)
  const ICON_L = 34;                // room for a left icon (24 px icon plus gap)

  function graphOf(spec) {
    const nodes = (spec.nodes || []).filter((n) => n && n.id != null);
    const idx = {};
    nodes.forEach((n, i) => { idx[n.id] = i; });
    const edges = (spec.edges || []).filter((e) => e && idx[e.from] != null && idx[e.to] != null);
    // back edges: DFS in spec order
    const adj = nodes.map(() => []);
    edges.forEach((e, k) => adj[idx[e.from]].push([idx[e.to], k]));
    const state = nodes.map(() => 0), back = new Set();
    const dfs = (u) => { state[u] = 1; for (const [v, k] of adj[u]) { if (state[v] === 1) back.add(k); else if (!state[v]) dfs(v); } state[u] = 2; };
    nodes.forEach((n, i) => { if (!state[i]) dfs(i); });
    // longest-path ranks over the remaining DAG
    const out = nodes.map(() => []), preds = nodes.map(() => []), indeg = nodes.map(() => 0);
    edges.forEach((e, k) => {
      const a = idx[e.from], b = idx[e.to];
      if (back.has(k) || a === b) return;
      out[a].push(b); preds[b].push(a); indeg[b]++;
    });
    const rank = nodes.map(() => 0);
    const q = [];
    indeg.forEach((d, i) => { if (!d) q.push(i); });
    const deg = indeg.slice();
    while (q.length) { const u = q.shift(); for (const v of out[u]) { rank[v] = Math.max(rank[v], rank[u] + 1); if (--deg[v] === 0) q.push(v); } }
    const nR = Math.max(0, ...rank) + 1;
    const byRank = Array.from({ length: nR }, () => []);
    nodes.forEach((n, i) => byRank[rank[i]].push(i));
    // barycentre ordering (a few sweeps) to reduce crossings; spec order breaks ties
    const pos = [];
    const setPos = (row) => row.forEach((i, k) => { pos[i] = (k + 0.5) / row.length; });
    byRank.forEach(setPos);
    for (let it = 0; it < 4; it++) {
      const down = it % 2 === 0;
      const order = down ? byRank.map((_, r) => r) : byRank.map((_, r) => nR - 1 - r);
      for (const r of order) {
        const row = byRank[r];
        if (row.length < 2) continue;
        const keyed = row.map((i, k) => {
          const nb = down ? preds[i] : out[i];
          return [nb.length ? nb.reduce((s, j) => s + pos[j], 0) / nb.length : pos[i], k, i];
        });
        keyed.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        byRank[r] = keyed.map((x) => x[2]);
        setPos(byRank[r]);
      }
    }
    return { nodes, idx, edges, back, rank, byRank, nR };
  }

  /** Lines and height of a node at width w. mode: 'left' (icon left of text) | 'top' (icon above) | 'none'. */
  function nodeContent(n, w, mode, fs, sfs, pad) {
    const m = hasIcon(n) ? mode : 'none';
    const tw = w - 2 * (pad || PAD) - (m === 'left' ? ICON_L : 0);
    const lines = wrap(n.label, tw, fs, true);
    const subs = n.sub != null && n.sub !== '' ? wrap(n.sub, tw, sfs, false) : [];
    const textH = lines.length * fs * 1.22 + subs.length * sfs * 1.2;
    const h = m === 'top' ? 16 + 28 + textH : Math.max(50, 18 + textH);
    return { mode: m, lines, subs, h, tw, fs, sfs, pad: pad || PAD };
  }
  function nodeMinW(n, mode, fs, sfs, pad) {
    const m = hasIcon(n) ? mode : 'none';
    return Math.max(minPieceW(n.label, fs, true), n.sub != null ? minPieceW(n.sub, sfs, false) : 0, m === 'top' ? 26 : 0) +
      2 * (pad || PAD) + (m === 'left' ? ICON_L : 0) + 1;
  }
  const tooTall = (c) => c.lines.length > 4 || c.subs.length > 3;

  // ------------------------------------------------------------------ geometry helpers
  const overlap = (a, b, pad) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  const overlapArea = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  function cubicAt(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  }
  /** Path as commands [['M',x,y], ['C',x1,y1,x2,y2,x,y], ['L',x,y], ['Q',x1,y1,x,y]] so it can be shifted at the end. */
  function orthoPath(pts, rad) { // rounded orthogonal polyline
    const cmds = [['M', pts[0][0], pts[0][1]]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
      const d1 = Math.hypot(x - px, y - py), d2 = Math.hypot(nx - x, ny - y);
      const r = Math.min(rad, d1 / 2, d2 / 2);
      if (r < 0.5) { cmds.push(['L', x, y]); continue; }
      cmds.push(['L', x - ((x - px) / d1) * r, y - ((y - py) / d1) * r]);
      cmds.push(['Q', x, y, x + ((nx - x) / d2) * r, y + ((ny - y) / d2) * r]);
    }
    const last = pts[pts.length - 1];
    cmds.push(['L', last[0], last[1]]);
    return cmds;
  }
  /** Points along path commands (the curve itself, not its control points), for bounding boxes. */
  function samplePts(cmds) {
    const pts = [];
    let cur = [0, 0];
    for (const c of cmds) {
      if (c[0] === 'M' || c[0] === 'L') { cur = [c[1], c[2]]; pts.push(cur); }
      else if (c[0] === 'Q') { for (let t = 0.25; t <= 1; t += 0.25) { const u = 1 - t; pts.push([u * u * cur[0] + 2 * u * t * c[1] + t * t * c[3], u * u * cur[1] + 2 * u * t * c[2] + t * t * c[4]]); } cur = [c[3], c[4]]; }
      else if (c[0] === 'C') { for (let t = 0.1; t <= 1.0001; t += 0.1) pts.push(cubicAt(cur, [c[1], c[2]], [c[3], c[4]], [c[5], c[6]], t)); cur = [c[5], c[6]]; }
    }
    return pts;
  }
  const pathStr = (cmds, dx, dy) => cmds.map((c) => c[0] + c.slice(1).map((v, i) => r1(v + (i % 2 ? dy : dx))).join(' ')).join(' ');

  /** Place a label at the first candidate centre where it covers no node and no other label. */
  function placeLabel(text, cands, obstacles, placed, bounds) {
    const lines = wrap(text, Math.min(LABEL_MAX, bounds.x1 - bounds.x0 - 12), LABEL_FS, false);
    const w = Math.max(...lines.map((l) => textW(l, LABEL_FS, false))) + 10;
    const h = lines.length * LABEL_FS * 1.25 + 5;
    let best = null, bestCost = Infinity;
    cands.forEach(([cx, cy], ci) => {
      const r = { x: clamp(cx - w / 2, bounds.x0, bounds.x1 - w), y: cy - h / 2, w, h };
      let cost = 0;
      for (const o of obstacles) cost += overlapArea(r, { x: o.x - 3, y: o.y - 3, w: o.w + 6, h: o.h + 6 }) * 4;
      for (const o of placed) cost += overlapArea(r, { x: o.x - 2, y: o.y - 2, w: o.w + 4, h: o.h + 4 }) * 3;
      if (cost + ci * 0.01 < bestCost) { bestCost = cost + ci * 0.01; best = Object.assign(r, { cost }); }
    });
    const lab = Object.assign({ text, lines }, best);
    placed.push(lab);
    return lab;
  }

  // ------------------------------------------------------------------ flow: left to right
  function layoutLR(G, avail) {
    const { nodes, idx, edges, back, rank, byRank, nR } = G;
    const fs = 13.5, sfs = 12, margin = (G.groups || []).length ? 18 : 10, gapN = (G.groups || []).length ? 30 : 18;
    const gaps = new Array(Math.max(0, nR - 1)).fill((G.groups || []).length ? 34 : 26);
    edges.forEach((e, k) => {
      const a = idx[e.from], b = idx[e.to];
      if (a === b || back.has(k) || !e.label || rank[a] >= nR - 1) return;
      const lines = wrap(e.label, LABEL_MAX, LABEL_FS, false);
      gaps[rank[a]] = Math.max(gaps[rank[a]], Math.max(...lines.map((l) => textW(l, LABEL_FS, false))) + 20);
    });
    let tail = 0;
    edges.forEach((e) => { if (e.from === e.to) { const c = rank[idx[e.from]]; if (c < nR - 1) gaps[c] = Math.max(gaps[c], 44); else tail = 36; } });
    const sumGaps = gaps.reduce((s, g) => s + g, 0) + tail;
    const w = Math.min(200, (avail - 2 * margin - sumGaps) / nR);
    if (w < 78) return null;
    const mode = w >= 150 ? 'left' : 'top';
    if (nodes.some((n) => nodeMinW(n, mode, fs, sfs) > w)) return null;
    const content = nodes.map((n) => nodeContent(n, w, mode, fs, sfs));
    if (content.some(tooTall)) return null;
    const colX = [];
    let x = margin;
    for (let c = 0; c < nR; c++) { colX.push(x); x += w + (c < nR - 1 ? gaps[c] : 0); }
    const W = x + tail + margin;
    const colH = byRank.map((r) => r.reduce((s, i) => s + content[i].h, 0) + (r.length - 1) * gapN);
    const Hc = Math.max(...colH);
    const pos = [];
    byRank.forEach((r, c) => { let y = (Hc - colH[c]) / 2; for (const i of r) { pos[i] = { x: colX[c], y, w, h: content[i].h }; y += content[i].h + gapN; } });
    // edges
    const routes = [];
    const lanesAbove = [], lanesBelow = [];
    const outPorts = nodes.map(() => []), inPorts = nodes.map(() => []);
    const kinds = edges.map((e, k) => {
      const a = idx[e.from], b = idx[e.to];
      if (a === b) return 'self';
      if (back.has(k) || rank[b] <= rank[a]) return 'back';
      return rank[b] === rank[a] + 1 ? 'adjacent' : 'long';
    });
    // long forward edges: straight if nothing is in the way, else through a lane above or below the columns between
    const longLane = {};
    edges.forEach((e, k) => {
      if (kinds[k] !== 'long') return;
      const a = idx[e.from], b = idx[e.to], A = pos[a], B = pos[b];
      const p0 = [A.x + A.w, A.y + A.h / 2], p3 = [B.x - 2, B.y + B.h / 2], mx = (p0[0] + p3[0]) / 2;
      const p1 = [mx, p0[1]], p2 = [mx, p3[1]];
      const mids = [];
      for (let c = rank[a] + 1; c < rank[b]; c++) for (const i of byRank[c]) mids.push(pos[i]);
      let blocked = false;
      for (let t = 0.04; t < 1 && !blocked; t += 0.04) {
        const [px, py] = cubicAt(p0, p1, p2, p3, t);
        if (mids.some((q) => px > q.x - 6 && px < q.x + q.w + 6 && py > q.y - 8 && py < q.y + q.h + 8)) blocked = true;
      }
      if (!blocked) return;
      const top = Math.min(...mids.map((q) => q.y)), bottom = Math.max(...mids.map((q) => q.y + q.h));
      const cy = (A.y + A.h / 2 + B.y + B.h / 2) / 2;
      const above = cy - top < bottom - cy;
      const list = above ? lanesAbove : lanesBelow;
      longLane[k] = { above, n: list.length, top, bottom, x0: colX[rank[a] + 1] - 6, x1: colX[rank[b] - 1] + w + 6 };
      list.push(k);
    });
    edges.forEach((e, k) => {
      const a = idx[e.from], b = idx[e.to];
      if (kinds[k] === 'adjacent' || (kinds[k] === 'long' && !longLane[k])) { outPorts[a].push([k, pos[b].y + pos[b].h / 2]); inPorts[b].push([k, pos[a].y + pos[a].h / 2]); }
      else if (kinds[k] === 'long') { const L = longLane[k]; outPorts[a].push([k, L.above ? -1e6 : 1e6]); inPorts[b].push([k, L.above ? -1e6 : 1e6]); }
    });
    const portY = {};
    const spread = (list, P, key) => {
      list.sort((p, q) => p[1] - q[1]);
      list.forEach(([k], j) => { portY[`${key}${k}`] = list.length < 2 ? P.y + P.h / 2 : P.y + P.h * (0.25 + (0.5 * j) / (list.length - 1)); });
    };
    nodes.forEach((n, i) => { spread(outPorts[i], pos[i], 'o'); spread(inPorts[i], pos[i], 'i'); });
    const maxBottom = (c0, c1) => { let m = -Infinity; for (let c = c0; c <= c1; c++) for (const i of byRank[c]) m = Math.max(m, pos[i].y + pos[i].h); return m; };
    let backN = 0;
    edges.forEach((e, k) => {
      const a = idx[e.from], b = idx[e.to], A = pos[a], B = pos[b];
      const kind = kinds[k];
      let cmds, cands;
      if (kind === 'self') {
        const x0 = A.x + A.w, y0 = A.y + A.h / 2;
        cmds = [['M', x0, y0 - 10], ['C', x0 + 34, y0 - 30, x0 + 34, y0 + 30, x0 + 2, y0 + 10]];
        cands = [[A.x + A.w / 2, A.y - 14], [A.x + A.w / 2, A.y + A.h + 14], [A.x + A.w / 2, A.y - 30], [A.x + A.w / 2, A.y + A.h + 30]];
      } else if (kind === 'adjacent' || (kind === 'long' && !longLane[k])) {
        const p0 = [A.x + A.w, portY[`o${k}`]], p3 = [B.x - 2, portY[`i${k}`]], mx = (p0[0] + p3[0]) / 2;
        const p1 = [mx, p0[1]], p2 = [mx, p3[1]];
        cmds = [['M', ...p0], ['C', ...p1, ...p2, ...p3]];
        const gx = A.x + A.w + gaps[rank[a]] / 2;
        cands = [0.5, 0.62, 0.38, 0.72, 0.28].map((t) => cubicAt(p0, p1, p2, p3, t));
        if (kind === 'adjacent') cands = [[gx, cubicAt(p0, p1, p2, p3, 0.5)[1]], ...cands];
      } else if (kind === 'long') {
        const L = longLane[k];
        const ly = L.above ? L.top - 16 - L.n * 12 : L.bottom + 16 + L.n * 12;
        const x0 = A.x + A.w, y0 = portY[`o${k}`], x3 = B.x - 2, y3 = portY[`i${k}`];
        const xa = Math.max(x0 + 8, L.x0), xb = Math.min(x3 - 8, L.x1);
        cmds = [['M', x0, y0], ['C', (x0 + xa) / 2, y0, (x0 + xa) / 2, ly, xa, ly], ['L', xb, ly], ['C', (xb + x3) / 2, ly, (xb + x3) / 2, y3, x3, y3]];
        cands = [[(xa + xb) / 2, ly], [xa + (xb - xa) * 0.3, ly], [xa + (xb - xa) * 0.7, ly]];
      } else { // back edge: under the columns it spans; through a node's side when another node sits below it
        const ly = maxBottom(rank[b], rank[a]) + 20 + backN * 16;
        backN++;
        const lowest = (i) => byRank[rank[i]][byRank[rank[i]].length - 1] === i;
        const pts = [];
        if (lowest(a)) pts.push([A.x + A.w / 2 + 8, A.y + A.h], [A.x + A.w / 2 + 8, ly]);
        else { const gx = A.x + A.w + Math.min(12, (rank[a] < nR - 1 ? gaps[rank[a]] : margin) / 2); pts.push([A.x + A.w, A.y + A.h / 2], [gx, A.y + A.h / 2], [gx, ly]); }
        if (lowest(b)) pts.push([B.x + B.w / 2 - 8, ly], [B.x + B.w / 2 - 8, B.y + B.h + 2]);
        else { const gx = B.x - Math.min(12, (rank[b] > 0 ? gaps[rank[b] - 1] : margin) / 2); pts.push([gx, ly], [gx, B.y + B.h / 2], [B.x - 2, B.y + B.h / 2]); }
        cmds = orthoPath(pts, 10);
        const xa = pts[1][0], xb = pts[pts.length - 2][0];
        cands = [[(xa + xb) / 2, ly], [xa + (xb - xa) * 0.3, ly], [xa + (xb - xa) * 0.7, ly], [(xa + xb) / 2, ly + 14]];
      }
      routes.push({ k, kind, cmds, cands });
    });
    return { dir: 'lr', W, pos, content, routes, fs, sfs, margin };
  }

  // ------------------------------------------------------------------ flow: left to right in bands (wrapped)
  /** A long pipeline that does not fit in one row is wrapped into two to four bands read like lines of text: the last
   * node of a band connects down to the first node of the next. Used only for graphs without long forward edges, with
   * at most two backward edges, and when every band boundary can be crossed without passing through a node. */
  function layoutBands(G, avail) {
    const { nodes, idx, edges, back, rank, byRank, nR } = G;
    if (nR < 4 || (G.groups || []).length) return null;
    const fs = 13.5, sfs = 12, margin = 10, gapN = 18, TRACK = 9;
    const isSelf = (e) => e.from === e.to;
    if (edges.some(isSelf)) return null;
    const fwdLong = edges.some((e, k) => !back.has(k) && rank[idx[e.to]] > rank[idx[e.from]] + 1);
    const nBack = edges.filter((e, k) => back.has(k)).length;
    if (fwdLong || nBack > 2) return null;
    const top = (i) => byRank[rank[i]][0] === i, bottom = (i) => byRank[rank[i]][byRank[rank[i]].length - 1] === i;
    for (let b = 2; b <= 4; b++) {
      const k = Math.ceil(nR / b);
      if (k < 2) break;
      const bandOf = (i) => Math.floor(rank[i] / k);
      const nB = Math.ceil(nR / k);
      let ok = true;
      const kinds = edges.map((e, j) => {
        const a = idx[e.from], t = idx[e.to];
        if (!back.has(j)) {
          if (bandOf(a) === bandOf(t)) return 'adjacent';
          if (!bottom(a) || !top(t)) ok = false;
          return 'down';
        }
        if (bandOf(a) === bandOf(t)) { if (!bottom(a) || !bottom(t)) ok = false; return 'under'; }
        if (!bottom(a) || !top(t)) ok = false;
        return 'lane';
      });
      if (!ok) continue;
      const laneN = kinds.filter((x) => x === 'lane').length;
      const laneW = laneN ? 8 + laneN * TRACK : 0;
      // column gaps per band from in-band edge labels
      const gaps = new Array(Math.max(0, nR - 1)).fill(26);
      edges.forEach((e, j) => {
        if (kinds[j] !== 'adjacent' || !e.label) return;
        const lines = wrap(e.label, LABEL_MAX, LABEL_FS, false);
        gaps[rank[idx[e.from]]] = Math.max(gaps[rank[idx[e.from]]], Math.max(...lines.map((l) => textW(l, LABEL_FS, false))) + 20);
      });
      let maxGapSum = 0;
      for (let band = 0; band < nB; band++) {
        let sum = 0;
        for (let r = band * k; r < Math.min(nR, (band + 1) * k) - 1; r++) sum += gaps[r];
        maxGapSum = Math.max(maxGapSum, sum);
      }
      const w = Math.min(200, (avail - 2 * margin - laneW - maxGapSum) / k);
      if (w < 78) continue;
      const mode = w >= 150 ? 'left' : 'top';
      if (nodes.some((n) => nodeMinW(n, mode, fs, sfs) > w)) continue;
      const content = nodes.map((n) => nodeContent(n, w, mode, fs, sfs));
      if (content.some(tooTall)) continue;
      // tracks in the gap below each band (and above the first band, for lanes entering it)
      const tracks = {};
      for (let g = -1; g < nB; g++) tracks[g] = [];
      edges.forEach((e, j) => {
        const a = idx[e.from], t = idx[e.to];
        if (kinds[j] === 'down' || kinds[j] === 'under') tracks[bandOf(a)].push(`x${j}`);
        if (kinds[j] === 'lane') { tracks[bandOf(a)].push(`x${j}`); tracks[bandOf(t) - 1].push(`n${j}`); }
      });
      const gapLabel = {};
      edges.forEach((e, j) => { if (e.label && kinds[j] !== 'adjacent') { const g = bandOf(idx[e.from]); gapLabel[g] = Math.max(gapLabel[g] || 0, wrap(e.label, LABEL_MAX, LABEL_FS, false).length); } });
      const pos = [];
      const trackY = {};
      let y = tracks[-1].length ? 10 + tracks[-1].length * TRACK : 0;
      tracks[-1].forEach((id, q) => { trackY[id] = y - 8 - q * TRACK; });
      for (let band = 0; band < nB; band++) {
        const r0 = band * k, r1b = Math.min(nR, (band + 1) * k);
        const colH = [];
        for (let r = r0; r < r1b; r++) colH.push(byRank[r].reduce((s, i) => s + content[i].h, 0) + (byRank[r].length - 1) * gapN);
        const bandH = Math.max(...colH);
        let x = margin + laneW;
        for (let r = r0; r < r1b; r++) {
          let yy = y + (bandH - colH[r - r0]) / 2;
          for (const i of byRank[r]) { pos[i] = { x, y: yy, w, h: content[i].h }; yy += content[i].h + gapN; }
          x += w + (r < r1b - 1 ? gaps[r] : 0);
        }
        const gt = y + bandH;
        tracks[band].forEach((id, q) => { trackY[id] = gt + 14 + q * TRACK; });
        y = gt + (band < nB - 1 || tracks[band].length ? 28 + tracks[band].length * TRACK + (gapLabel[band] ? gapLabel[band] * 15 : 0) : 0);
      }
      const W = margin * 2 + laneW + k * w + maxGapSum;
      // routes
      const outP = nodes.map(() => []), inP = nodes.map(() => []);
      edges.forEach((e, j) => { if (kinds[j] === 'adjacent') { const a = idx[e.from], t = idx[e.to]; outP[a].push([j, pos[t].y]); inP[t].push([j, pos[a].y]); } });
      const portY = {};
      const spread = (list, P, key) => { list.sort((p, q) => p[1] - q[1]); list.forEach(([j], q) => { portY[key + j] = list.length < 2 ? P.y + P.h / 2 : P.y + P.h * (0.25 + (0.5 * q) / (list.length - 1)); }); };
      nodes.forEach((n, i) => { spread(outP[i], pos[i], 'o'); spread(inP[i], pos[i], 'i'); });
      const laneX = {};
      let li = 0;
      edges.forEach((e, j) => { if (kinds[j] === 'lane') { laneX[j] = margin + laneW - 8 - li * TRACK; li++; } });
      const routes = edges.map((e, j) => {
        const a = idx[e.from], t = idx[e.to], A = pos[a], B = pos[t];
        let cmds, cands;
        if (kinds[j] === 'adjacent') {
          const p0 = [A.x + A.w, portY[`o${j}`]], p3 = [B.x - 2, portY[`i${j}`]], mx = (p0[0] + p3[0]) / 2;
          const p1 = [mx, p0[1]], p2 = [mx, p3[1]];
          cmds = [['M', ...p0], ['C', ...p1, ...p2, ...p3]];
          cands = [0.5, 0.62, 0.38, 0.72, 0.28].map((tt) => cubicAt(p0, p1, p2, p3, tt));
        } else if (kinds[j] === 'down') {
          const sx = A.x + A.w / 2, tx = B.x + B.w / 2, ty = trackY[`x${j}`];
          cmds = orthoPath([[sx, A.y + A.h], [sx, ty], [tx, ty], [tx, B.y - 2]], 10);
          cands = [[(sx + tx) / 2, ty], [sx + (tx - sx) * 0.3, ty], [sx + (tx - sx) * 0.7, ty]];
        } else if (kinds[j] === 'under') {
          const sx = A.x + A.w / 2 + 8, tx = B.x + B.w / 2 - 8, ty = trackY[`x${j}`];
          cmds = orthoPath([[sx, A.y + A.h], [sx, ty], [tx, ty], [tx, B.y + B.h + 2]], 10);
          cands = [[(sx + tx) / 2, ty], [sx + (tx - sx) * 0.3, ty], [sx + (tx - sx) * 0.7, ty]];
        } else {
          const sx = A.x + A.w / 2, tx = B.x + B.w / 2, ey = trackY[`x${j}`], ny = trackY[`n${j}`], lx = laneX[j];
          cmds = orthoPath([[sx, A.y + A.h], [sx, ey], [lx, ey], [lx, ny], [tx, ny], [tx, B.y - 2]], 10);
          cands = [[(sx + lx) / 2, ey], [(tx + lx) / 2, ny], [sx + (lx - sx) * 0.25, ey]];
        }
        return { k: j, kind: kinds[j], cmds, cands };
      });
      return { dir: 'bands', W, pos, content, routes, fs, sfs, margin, bands: nB };
    }
    return null;
  }

  // ------------------------------------------------------------------ flow: top to bottom
  function layoutTB(G, avail, narrow, extra) {
    const { nodes, idx, edges, back, rank, byRank } = G;
    const fs = narrow ? 13 : 13.5, sfs = 12;
    const hasGroups = (G.groups || []).length > 0;
    const margin = (narrow ? 6 : 10) + (hasGroups ? 10 : 0), gapN = (narrow ? 6 : 14) + (hasGroups ? 12 : 0), LANE = narrow ? 6 : 9, pad = narrow ? 6 : PAD;
    const maxNodeW = narrow ? Math.min(300, avail - 2 * margin) : 230;
    const reserve = (n) => (n ? (narrow ? 6 : 8) + (n - 1) * LANE : 0);
    const selfR = edges.some((e) => e.from === e.to) ? 30 : 0;   // room for self-loops on the right of the nodes
    // lane space depends on which edges need lanes, which depends on the rows the space leaves: iterate to a fixed point
    let laneL = 0, laneR = 0, L = null;
    for (let iter = 0; iter < 5; iter++) {
      L = buildTB(laneL, laneR, iter === 4);
      if (L.pos) break;
      laneL = Math.max(laneL, L.nL); laneR = Math.max(laneR, L.nR);
    }
    return L;

    function buildTB(lanesL, lanesR, force) {
      const innerAll = avail - 2 * margin - reserve(lanesL) - reserve(lanesR) - selfR;
      // rows: one per rank, split only when the rank's nodes cannot sit side by side
      // rows: one per rank, split only when the rank's nodes cannot sit side by side even with 12 px labels
      const rows = [];
      const fitsRow = (r, w, mode, f) => r.every((i) => nodeMinW(nodes[i], mode, f, sfs, pad) <= w && !tooTall(nodeContent(nodes[i], w, mode, f, sfs, pad)));
      for (const r of byRank) {
        let pick = null;
        for (let k = r.length; k >= 1 && !pick; k--) {
          const w = Math.min(maxNodeW, (innerAll - (k - 1) * gapN) / k);
          for (const f of [fs, 12]) {
            const mode = w >= 150 ? 'left' : 'top';
            if (fitsRow(r, w, mode, f)) { pick = { k, w, mode, f }; break; }
            if (mode === 'left' && fitsRow(r, w, 'top', f)) { pick = { k, w, mode: 'top', f }; break; }
          }
        }
        if (!pick) { const w = Math.min(maxNodeW, innerAll); pick = { k: 1, w, mode: w >= 150 ? 'left' : 'top', f: 12 }; }
        const nRows = Math.ceil(r.length / pick.k), per = Math.ceil(r.length / nRows);
        for (let s = 0; s < r.length; s += per) rows.push({ ids: r.slice(s, s + per), w: pick.w, mode: pick.mode, fs: pick.f });
      }
      const content = [];
      const rowOf = [];
      rows.forEach((row, ri) => { row.ids.forEach((i) => { content[i] = nodeContent(nodes[i], row.w, row.mode, row.fs, sfs, pad); rowOf[i] = ri; }); row.h = Math.max(...row.ids.map((i) => content[i].h)); row.total = row.ids.length * row.w + (row.ids.length - 1) * gapN; });
      const contentW = Math.max(...rows.map((row) => row.total));
      const W = Math.min(avail, contentW + 2 * margin + reserve(lanesL) + reserve(lanesR) + selfR);
      const x0 = margin + reserve(lanesL), innerW = W - 2 * margin - reserve(lanesL) - reserve(lanesR) - selfR;
      const cxOf = [];
      rows.forEach((row) => { let x = x0 + (innerW - row.total) / 2; for (const i of row.ids) { cxOf[i] = x + row.w / 2; x += row.w + gapN; } });
      // classify edges by visual row
      const kinds = edges.map((e, k) => {
        const a = idx[e.from], b = idx[e.to];
        if (a === b) return 'self';
        if (!back.has(k) && rowOf[b] === rowOf[a] + 1) return 'adjacent';
        return 'lane';
      });
      const laneEdges = { L: [], R: [] };
      edges.forEach((e, k) => {
        if (kinds[k] !== 'lane') return;
        const a = idx[e.from], b = idx[e.to];
        const isBack = back.has(k) || rowOf[b] <= rowOf[a];
        const mid = (cxOf[a] + cxOf[b]) / 2, c = x0 + innerW / 2;
        const side = mid < c - 1 ? 'L' : mid > c + 1 ? 'R' : (isBack ? 'R' : 'L');
        laneEdges[side].push({ k, a, b, span: Math.abs(rowOf[b] - rowOf[a]), isBack });
      });
      if (!force && (laneEdges.L.length > lanesL || laneEdges.R.length > lanesR)) return { nL: laneEdges.L.length, nR: laneEdges.R.length };
      const laneX = {};
      for (const side of ['L', 'R']) {
        laneEdges[side].sort((p, q) => p.span - q.span || p.k - q.k);
        laneEdges[side].forEach((le, j) => { laneX[le.k] = side === 'L' ? x0 - (narrow ? 4 : 5) - j * LANE : x0 + innerW + selfR + (narrow ? 4 : 5) + j * LANE; });
      }
      // ports on node bottoms (out) and tops (in), ordered by where the edge goes
      const outs = nodes.map(() => []), ins = nodes.map(() => []);
      edges.forEach((e, k) => {
        const a = idx[e.from], b = idx[e.to];
        if (kinds[k] === 'self') return;
        if (kinds[k] === 'adjacent') { outs[a].push([k, cxOf[b]]); ins[b].push([k, cxOf[a]]); }
        else { outs[a].push([k, laneX[k]]); ins[b].push([k, laneX[k]]); }
      });
      const portX = {};
      const spread = (list, i, key) => {
        list.sort((p, q) => p[1] - q[1] || p[0] - q[0]);
        const w = rows[rowOf[i]].w;
        list.forEach(([k], j) => { portX[key + k] = list.length < 2 ? cxOf[i] : cxOf[i] - w / 2 + w * (0.25 + (0.5 * j) / (list.length - 1)); });
      };
      nodes.forEach((n, i) => { spread(outs[i], i, 'o'); spread(ins[i], i, 'i'); });
      // gaps: gap g lies below row g (gap -1 is above the first row); lane exits and entries each take a track
      const nRows = rows.length;
      const exits = {}, entries = {}, labelH = {}, labelN = {}, labelW = {};
      for (let g = -1; g < nRows; g++) { exits[g] = []; entries[g] = []; labelH[g] = 0; }
      edges.forEach((e, k) => {
        const a = idx[e.from], b = idx[e.to];
        if (kinds[k] === 'lane') { exits[rowOf[a]].push(k); entries[rowOf[b] - 1].push(k); }
        if (e.label && (kinds[k] === 'adjacent' || kinds[k] === 'lane')) {
          const g = rowOf[a];
          labelN[g] = (labelN[g] || 0) + 1;
          labelW[g] = (labelW[g] || 0) + Math.min(LABEL_MAX, textW(e.label, LABEL_FS, false)) + 18;
          labelH[g] = Math.max(labelH[g], wrap(e.label, LABEL_MAX, LABEL_FS, false).length * LABEL_FS * 1.25 + 8);
        }
      });
      for (const g of Object.keys(labelN)) if (labelN[g] > 1) labelH[g] = labelH[g] * 1.6;
      for (const g of Object.keys(labelW)) { const need = Math.ceil(labelW[g] / Math.max(80, avail - 2 * margin)); if (need > 1) labelH[g] = Math.max(labelH[g], need * 20 + 8); }
      const TRACK = 8;
      const gapH = {};
      for (let g = -1; g < nRows; g++) {
        const tracks = (exits[g].length + entries[g].length) * TRACK;
        gapH[g] = (g === -1 || g === nRows - 1 ? (tracks ? tracks + 10 : 0) : Math.max(34, 22 + tracks + labelH[g])) + ((extra && extra[g]) || 0);
      }
      // groups need room for their label above their first row
      const groupRows = new Set();
      for (const grp of G.groups || []) { const rs = (grp.nodes || []).map((id) => rowOf[idx[id]]).filter((x) => x != null); if (rs.length) groupRows.add(Math.min(...rs)); }
      for (const g of groupRows) gapH[g - 1] = (gapH[g - 1] || 0) + 22;
      let y = margin + gapH[-1];
      const rowY = [];
      rows.forEach((row, ri) => { rowY[ri] = y; y += row.h + gapH[ri]; });
      const H = y + margin;
      const pos = [];
      rows.forEach((row, ri) => { for (const i of row.ids) pos[i] = { x: cxOf[i] - row.w / 2, y: rowY[ri], w: row.w, h: row.h }; });
      const gapTop = (g) => (g === -1 ? margin : rowY[g] + rows[g].h);
      const gapBottom = (g) => (g === nRows - 1 ? gapTop(g) + gapH[g] : rowY[g + 1]);
      const trackY = {};
      for (let g = -1; g < nRows; g++) {
        const sorted = (list) => list.slice().sort((p, q) => Math.abs(laneX[q] - x0 - innerW / 2) - Math.abs(laneX[p] - x0 - innerW / 2));
        sorted(exits[g]).forEach((k, j) => { trackY[`x${k}`] = gapTop(g) + 9 + j * TRACK; });
        sorted(entries[g]).forEach((k, j) => { trackY[`n${k}`] = gapBottom(g) - 9 - j * TRACK; });
      }
      const routes = [];
      edges.forEach((e, k) => {
        const a = idx[e.from], b = idx[e.to], A = pos[a], B = pos[b];
        let cmds, cands;
        if (kinds[k] === 'self') {
          const xr = A.x + A.w, yc = A.y + A.h / 2;
          cmds = [['M', xr, yc - 10], ['C', xr + 28, yc - 26, xr + 28, yc + 26, xr + 2, yc + 10]];
          const g = rowOf[a];
          cands = [[A.x + A.w * 0.72, gapTop(g) + 16], [A.x + A.w * 0.72, gapBottom(g - 1) - 16], [A.x + A.w / 2, gapTop(g) + 16], [A.x + A.w * 0.28, gapBottom(g - 1) - 16]];
        } else if (kinds[k] === 'adjacent') {
          const p0 = [portX[`o${k}`], A.y + A.h], p3 = [portX[`i${k}`], B.y - 2];
          const my = (gapTop(rowOf[a]) + gapBottom(rowOf[a])) / 2;
          const p1 = [p0[0], my], p2 = [p3[0], my];
          cmds = [['M', ...p0], ['C', ...p1, ...p2, ...p3]];
          cands = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map((t) => cubicAt(p0, p1, p2, p3, t));
          const [mx] = cubicAt(p0, p1, p2, p3, 0.5);
          for (const off of [36, -36, 60, -60]) cands.push([mx + off, my], [mx + off, my - 9], [mx + off, my + 9]);
        } else {
          const lx = laneX[k], sx = portX[`o${k}`], tx = portX[`i${k}`];
          const ey = trackY[`x${k}`], ny = trackY[`n${k}`];
          cmds = orthoPath([[sx, A.y + A.h], [sx, ey], [lx, ey], [lx, ny], [tx, ny], [tx, B.y - 2]], 8);
          cands = [];
          for (const f of [0.5, 0.3, 0.7]) cands.push([sx + (lx - sx) * f, ey], [tx + (lx - tx) * f, ny], [sx + (lx - sx) * f, ey + 12], [tx + (lx - tx) * f, ny - 12]);
          for (let f = 0.25; f < 1; f += 0.25) cands.push([lx, ey + (ny - ey) * f]);
        }
        routes.push({ k, kind: kinds[k], cmds, cands });
      });
      const gapOf = (yy) => { for (let g = -1; g < nRows; g++) if (yy >= gapTop(g) - 1 && yy <= gapBottom(g) + 1) return g; return null; };
      return { dir: 'tb', W, H, pos, content, routes, fs, sfs, margin, rows: rows.map((r) => r.ids), gapOf };
    }
  }

  /** Full flow layout: positions, routes and placed labels, shifted so everything sits inside the frame. */
  function layoutFlow(spec, opts) {
    const narrow = !!(opts && opts.narrow);
    const avail = widthOf(opts, narrow);
    const G = graphOf(spec);
    G.groups = spec.groups || [];
    if (!G.nodes.length) return { dir: 'tb', W: avail, H: 40, nodes: [], labels: [], edges: [], empty: true };
    const wide = !narrow && spec.direction !== 'tb';
    let L = wide ? layoutLR(G, avail) : null;
    if (!L && wide) L = layoutBands(G, avail);
    if (L) return finishFlow(G, L, avail);
    // top to bottom: when a label cannot be placed without covering something, give its gap more room and retry
    const extra = {};
    let F = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      L = layoutTB(G, avail, narrow, extra);
      F = finishFlow(G, L, avail);
      if (!F.crowded.length) break;
      for (const lab of F.crowded) { const g = L.gapOf(lab.cy); if (g != null) extra[g] = (extra[g] || 0) + lab.h + 4; }
    }
    return F;
  }

  function finishFlow(G, L, avail) {
    const rects = L.pos.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h }));
    // groups (drawn behind nodes): dashed boxes around their members with a label on top
    const groups = [];
    for (const g of G.groups) {
      const ps = (g.nodes || []).map((id) => L.pos[G.idx[id]]).filter(Boolean);
      if (!ps.length) continue;
      const gx0 = Math.min(...ps.map((p) => p.x)) - 8, gx1 = Math.max(...ps.map((p) => p.x + p.w)) + 8;
      const lines = wrap(g.label || '', gx1 - gx0 - 16, 12, true);
      const gy0 = Math.min(...ps.map((p) => p.y)) - 10 - lines.length * 15, gy1 = Math.max(...ps.map((p) => p.y + p.h)) + 8;
      groups.push({ label: g.label || '', lines, x: gx0, y: gy0, w: gx1 - gx0, h: gy1 - gy0 });
    }
    // labels: longest routes first get the best spots? No: in spec order, so authors control priority.
    const placed = [];
    const obstacles = rects.concat(groups.map((g) => ({ x: g.x, y: g.y, w: Math.min(g.w, Math.max(...g.lines.map((l) => textW(l, 12, true))) + 20), h: 6 + g.lines.length * 15 })));
    const labels = [], crowded = [];
    const bounds = { x0: L.margin, x1: avail - L.margin };
    for (const r of L.routes) {
      const e = G.edges[r.k];
      if (e.label) {
        const lab = placeLabel(String(e.label), r.cands, obstacles, placed, bounds);
        lab.k = r.k; labels.push(lab);
        if (lab.cost > 0.5) crowded.push({ cy: lab.y + lab.h / 2, h: lab.h });
      }
    }
    // bounding box of everything, then shift into the frame
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const take = (x, y) => { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; };
    for (const p of rects) { take(p.x, p.y); take(p.x + p.w, p.y + p.h); }
    for (const g of groups) { take(g.x, g.y); take(g.x + g.w, g.y + g.h); }
    for (const l of labels) { take(l.x, l.y); take(l.x + l.w, l.y + l.h); }
    for (const r of L.routes) for (const [x, y] of samplePts(r.cmds)) take(x, y);
    const m = L.margin;
    const dx = Math.max(0, 2 - minX), dy = Math.min(m, 8) - minY;
    const W = Math.max(L.W, maxX + dx + 2), H = maxY + dy + Math.min(m, 8);
    const sh = (o) => Object.assign({}, o, { x: o.x + dx, y: o.y + dy });
    return {
      dir: L.dir, W, H, fs: L.fs, sfs: L.sfs, dx, dy, crowded,
      nodes: G.nodes.map((n, i) => Object.assign({ id: n.id, node: n }, sh(rects[i]), { c: L.content[i] })),
      labels: labels.map(sh),
      groups: groups.map(sh),
      edges: L.routes.map((r) => ({ k: r.k, from: G.edges[r.k].from, to: G.edges[r.k].to, kind: r.kind, d: pathStr(r.cmds, dx, dy), e: G.edges[r.k] })),
      rows: L.rows,
    };
  }

  function flow(spec, narrow, uid, opts) {
    const F = layoutFlow(spec, Object.assign({}, opts, { narrow }));
    if (F.empty) {
      const lines = wrap(spec.alt || spec.title || 'Diagram', F.W - 24, 13, false);
      return frame(spec, F.W, lines.length * 16.25 + 20, textBlock(lines, F.W / 2, 10 + (lines.length * 16.25) / 2, 13, { fill: 'var(--muted)' }), uid);
    }
    let body = '';
    for (const g of F.groups) {
      body += `<rect x="${r1(g.x)}" y="${r1(g.y)}" width="${r1(g.w)}" height="${r1(g.h)}" rx="12" fill="var(--accent-soft)" fill-opacity=".45" stroke="var(--accent)" stroke-opacity=".45" stroke-dasharray="5 4"/>`;
      g.lines.forEach((l, i) => { body += `<text x="${r1(g.x + 8)}" y="${r1(g.y + 13 + i * 15)}" font-size="12" font-weight="700" fill="var(--accent-ink)">${esc(l)}</text>`; });
    }
    for (const e of F.edges) body += `<path d="${e.d}" ${edgeStyle(e.e, uid).attrs}/>`;
    for (const n of F.nodes) {
      const c = n.c, nd = n.node;
      const warn = nd.tone === 'warn', accent = nd.tone === 'accent', ok = nd.tone === 'ok', muted = nd.tone === 'muted';
      const fill = accent ? 'var(--accent-soft)' : warn ? 'var(--warn-soft)' : ok ? 'var(--ok-soft)' : muted ? 'var(--surface-2)' : 'var(--surface)';
      const stroke = warn ? 'var(--warn)' : accent ? 'var(--accent)' : ok ? 'var(--ok)' : 'var(--border-strong)';
      body += `<rect x="${r1(n.x)}" y="${r1(n.y)}" width="${r1(n.w)}" height="${r1(n.h)}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${warn || accent || ok ? 1.8 : 1.2}"/>`;
      const ic = warn ? 'var(--warn)' : ok ? 'var(--ok)' : 'var(--accent)';
      const textH = c.lines.length * c.fs * 1.22 + c.subs.length * c.sfs * 1.2;
      let tx, anchor, y;
      if (c.mode === 'left') {
        body += iconSvg(nd.icon, n.x + c.pad, n.y + n.h / 2 - 12, 24, ic);
        tx = n.x + c.pad + ICON_L; anchor = 'start'; y = n.y + (n.h - textH) / 2;
      } else if (c.mode === 'top') {
        body += iconSvg(nd.icon, n.x + n.w / 2 - 11, n.y + 8, 22, ic);
        tx = n.x + n.w / 2; anchor = 'middle'; y = n.y + 8 + 28 + (n.h - 16 - 28 - textH) / 2;
      } else { tx = n.x + n.w / 2; anchor = 'middle'; y = n.y + (n.h - textH) / 2; }
      for (const l of c.lines) { body += `<text x="${r1(tx)}" y="${r1(y + c.fs * 0.61)}" font-size="${c.fs}" font-weight="650" text-anchor="${anchor}" dominant-baseline="middle" fill="var(--fg)">${esc(l)}</text>`; y += c.fs * 1.22; }
      for (const l of c.subs) { body += `<text x="${r1(tx)}" y="${r1(y + c.sfs * 0.6)}" font-size="${c.sfs}" text-anchor="${anchor}" dominant-baseline="middle" fill="var(--muted)">${esc(l)}</text>`; y += c.sfs * 1.2; }
    }
    for (const l of F.labels) {
      const st = edgeStyle(F.edges.find((e) => e.k === l.k).e, uid);
      body += `<rect x="${r1(l.x)}" y="${r1(l.y)}" width="${r1(l.w)}" height="${r1(l.h)}" rx="5" fill="var(--surface)" opacity=".94"/>`;
      body += textBlock(l.lines, l.x + l.w / 2, l.y + l.h / 2, LABEL_FS, { fill: st.text });
    }
    return frame(spec, F.W, F.H, body, uid);
  }

  // ------------------------------------------------------------------ sequence
  function sequence(spec, narrow, uid, opts) {
    const actors = spec.actors || [], steps = spec.steps || [];
    const n = Math.max(actors.length, 1);
    const avail = widthOf(opts, narrow);
    const W = narrow ? avail : Math.min(avail, Math.max(480, n * 190));
    const fs = narrow ? 13 : 13.5, lfs = narrow ? 12.5 : 13, nfs = 12, margin = 8;
    const colW = (W - 2 * margin) / n;
    const boxW = Math.min(colW - 6, 170);
    const xOf = {};
    actors.forEach((a, i) => { xOf[a.id] = margin + colW * (i + 0.5); });
    const heads = actors.map((a) => { const ic = !!ICON[a.icon]; const lines = wrap(a.label, boxW - 12, fs, true); return { a, ic, lines, h: 14 + (ic ? 26 : 0) + lines.length * fs * 1.22 }; });
    const headH = Math.max(46, ...heads.map((x) => x.h));
    const top = 8;
    let body = '';
    for (const hd of heads) {
      const x = xOf[hd.a.id];
      body += `<rect x="${r1(x - boxW / 2)}" y="${top}" width="${r1(boxW)}" height="${r1(headH)}" rx="10" fill="var(--surface)" stroke="var(--border-strong)"/>`;
      if (hd.ic) body += iconSvg(hd.a.icon, x - 10, top + 7, 20);
      const off = hd.ic ? 30 : 0;
      body += textBlock(hd.lines, x, top + off + (headH - off) / 2, fs, { weight: 650 });
    }
    let y = top + headH + 22;
    const rows = [];
    for (const s of steps) {
      const x1 = xOf[s.from], x2 = xOf[s.to];
      if (x1 == null || x2 == null) continue;
      const self = s.from === s.to;
      let side = 'right', maxLW;
      if (self) {
        const right = W - margin - (x1 + 36), left = x1 - 36 - margin;
        side = right >= 90 || right >= left ? 'right' : 'left';
        maxLW = Math.max(60, side === 'right' ? right : left);
      } else maxLW = Math.max(Math.abs(x2 - x1) - 10, Math.min(W - 2 * margin, 190));
      const lines = wrap(s.label || '', maxLW, lfs, false);
      const noteLines = s.note ? wrap(s.note, Math.max(Math.abs(x2 - x1), Math.min(W - 2 * margin, 220)), nfs, false) : [];
      const labelH = lines.length * lfs * 1.25;
      const hgt = labelH + (self ? 30 : 14) + (noteLines.length ? noteLines.length * nfs * 1.2 + 6 : 0);
      rows.push({ s, x1, x2, y, lines, noteLines, labelH, self, side });
      y += hgt + 12;
    }
    const H = y + 4;
    let lifelines = '';
    for (const a of actors) lifelines += `<line x1="${r1(xOf[a.id])}" y1="${r1(top + headH)}" x2="${r1(xOf[a.id])}" y2="${r1(H - 6)}" stroke="var(--border-strong)" stroke-dasharray="3 4"/>`;
    body = lifelines + body;
    for (const r of rows) {
      const st = edgeStyle(r.s, uid);
      const ay = r.y + r.labelH + 5;
      if (r.self) {
        const dir = r.side === 'right' ? 1 : -1;
        body += `<path d="M${r1(r.x1)} ${r1(ay)} h ${28 * dir} v 18 h ${-26 * dir}" ${st.attrs}/>`;
        body += textBlock(r.lines, r.x1 + 34 * dir, r.y + r.labelH / 2, lfs, { anchor: dir > 0 ? 'start' : 'end', fill: st.text });
      } else {
        const dir = r.x2 > r.x1 ? 1 : -1;
        body += `<line x1="${r1(r.x1 + dir * 3)}" y1="${r1(ay)}" x2="${r1(r.x2 - dir * 5)}" y2="${r1(ay)}" ${st.attrs}/>`;
        const lw = Math.max(...r.lines.map((l) => textW(l, lfs, false)));
        const cx = clamp((r.x1 + r.x2) / 2, margin + lw / 2 + 4, W - margin - lw / 2 - 4);
        body += `<rect x="${r1(cx - lw / 2 - 4)}" y="${r1(r.y - 3)}" width="${r1(lw + 8)}" height="${r1(r.labelH + 4)}" rx="4" fill="var(--surface)" opacity=".92"/>`;
        body += textBlock(r.lines, cx, r.y + r.labelH / 2, lfs, { fill: st.text });
      }
      if (r.noteLines.length) {
        const nw = Math.max(...r.noteLines.map((l) => textW(l, nfs, false)));
        const cx = clamp((r.x1 + r.x2) / 2, margin + nw / 2 + 2, W - margin - nw / 2 - 2);
        body += textBlock(r.noteLines, cx, ay + (r.self ? 26 : 10) + ((r.noteLines.length - 1) * nfs * 1.2) / 2 + nfs * 0.6, nfs, { fill: 'var(--muted)' });
      }
    }
    return frame(spec, W, H, body, uid);
  }

  // ------------------------------------------------------------------ stack
  function stack(spec, narrow, uid, opts) {
    const layers = spec.layers || [];
    const avail = widthOf(opts, narrow);
    const W = narrow ? avail : Math.min(avail, 680), fs = narrow ? 13.5 : 15, sfs = narrow ? 12 : 13;
    let y = 8, body = '';
    for (const l of layers) {
      const lines = wrap(l.label, W - 44, fs, true), subs = l.sub ? wrap(l.sub, W - 44, sfs, false) : [];
      const hgt = 22 + lines.length * fs * 1.25 + subs.length * sfs * 1.25;
      const tone = l.tone || '';
      const fill = tone === 'accent' ? 'var(--accent-soft)' : tone === 'warn' ? 'var(--warn-soft)' : tone === 'ok' ? 'var(--ok-soft)' : tone === 'muted' ? 'var(--surface-2)' : 'var(--surface)';
      const stroke = tone === 'accent' ? 'var(--accent)' : tone === 'warn' ? 'var(--warn)' : tone === 'ok' ? 'var(--ok)' : 'var(--border-strong)';
      body += `<rect x="8" y="${r1(y)}" width="${r1(W - 16)}" height="${r1(hgt)}" rx="12" fill="${fill}" stroke="${stroke}"/>`;
      let ty = y + 11 + fs * 0.62;
      for (const ln of lines) { body += `<text x="${r1(W / 2)}" y="${r1(ty)}" font-size="${fs}" font-weight="650" text-anchor="middle" dominant-baseline="middle" fill="var(--fg)">${esc(ln)}</text>`; ty += fs * 1.25; }
      for (const ln of subs) { body += `<text x="${r1(W / 2)}" y="${r1(ty)}" font-size="${sfs}" text-anchor="middle" dominant-baseline="middle" fill="var(--muted)">${esc(ln)}</text>`; ty += sfs * 1.25; }
      y += hgt + 8;
    }
    return frame(spec, W, y, body, uid);
  }

  // ------------------------------------------------------------------ bars
  function bars(spec, narrow, uid, opts) {
    const items = spec.bars || [];
    const avail = widthOf(opts, narrow);
    const W = narrow ? avail : Math.min(avail, 700), fs = 13, vfs = 12.5, margin = 8, BAR = 22;
    const unit = spec.unit ? ` ${spec.unit}` : '';
    const max = Math.max(...items.map((b) => Math.abs(Number(b.value) || 0)), 1e-9);
    const vals = items.map((b) => fmtNum(Number(b.value) || 0) + unit);
    const valW = Math.max(30, ...vals.map((v) => textW(v, vfs, false))) + 10;
    const wantLab = Math.max(0, ...items.map((b) => textW(b.label, fs, false))) + 14;
    const stacked = narrow || wantLab > W * 0.42;       // labels above the bars when a label column would squeeze them
    const labelW = stacked ? 0 : Math.min(W * 0.42, wantLab);
    const barX = stacked ? margin : labelW + 10, barMax = Math.max(40, W - barX - valW - margin);
    let y = 8, body = '';
    items.forEach((b, i) => {
      const v = Number(b.value) || 0;
      let barY;
      if (stacked) {
        const lines = wrap(b.label, W - 2 * margin, fs, false);
        body += textBlock(lines, margin, y + (lines.length * fs * 1.25) / 2, fs, { anchor: 'start' });
        barY = y + lines.length * fs * 1.25 + 3;
        y = barY + BAR + 12;
      } else {
        const lines = wrap(b.label, labelW - 8, fs, false);
        const rowH = Math.max(BAR, lines.length * fs * 1.25);
        body += textBlock(lines, labelW, y + rowH / 2, fs, { anchor: 'end' });
        barY = y + (rowH - BAR) / 2;
        y += rowH + 8;
      }
      const w = Math.max(2, (Math.abs(v) / max) * barMax);
      body += `<rect x="${r1(barX)}" y="${r1(barY)}" width="${r1(w)}" height="${BAR}" rx="5" fill="${b.tone === 'warn' ? 'var(--warn)' : 'var(--accent)'}" fill-opacity="${b.tone === 'muted' ? 0.4 : 0.85}"/>`;
      body += `<text x="${r1(barX + w + 6)}" y="${r1(barY + BAR / 2)}" font-size="${vfs}" dominant-baseline="middle" fill="var(--fg-2)" style="font-variant-numeric:tabular-nums">${esc(vals[i])}</text>`;
      if (b.note) {
        const nl = wrap(b.note, W - barX - margin, 12, false);
        body += textBlock(nl, barX, y - 4 + (nl.length * 15) / 2, 12, { anchor: 'start', fill: 'var(--muted)' });
        y += nl.length * 15 + 2;
      }
    });
    if (spec.caption) { const cl = wrap(spec.caption, W - 2 * margin, 12.5, false); body += textBlock(cl, W / 2, y + 4 + (cl.length * 12.5 * 1.25) / 2, 12.5, { fill: 'var(--muted)' }); y += cl.length * 12.5 * 1.25 + 10; }
    return frame(spec, W, y + 4, body, uid);
  }
  function fmtNum(v) { const a = Math.abs(v); return a >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : a >= 10 ? v.toFixed(1).replace(/\.0$/, '') : a >= 1 ? v.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') : v.toFixed(3).replace(/0+$/, '').replace(/\.$/, ''); }

  // ------------------------------------------------------------------ grid (heatmap)
  function grid(spec, narrow, uid, opts) {
    const rows = spec.rows || [], cols = spec.cols || [], vals = spec.values || [];
    const avail = widthOf(opts, narrow);
    const fs = 12.5;
    const rowLabW = Math.min(avail * (narrow ? 0.36 : 0.3), Math.max(24, ...rows.map((r) => textW(r, fs, false))) + 14);
    const cell = clamp((avail - rowLabW - 16) / Math.max(cols.length, 1), 20, 64);
    const W = Math.min(avail, rowLabW + cols.length * cell + 16);
    const rotate = cell < 46;
    const colLabH = rotate ? Math.min(120, Math.max(...cols.map((c) => textW(c, fs, false)), 10) * 0.77 + 18)
      : Math.max(...cols.map((c) => wrap(c, cell - 4, fs, false).length), 1) * fs * 1.25 + 10;
    let body = '';
    cols.forEach((c, j) => {
      const x = rowLabW + j * cell + cell / 2;
      if (rotate) body += `<text x="${r1(x)}" y="${r1(colLabH - 6)}" font-size="${fs}" fill="var(--fg-2)" text-anchor="start" transform="rotate(-50 ${r1(x)} ${r1(colLabH - 6)})">${esc(c)}</text>`;
      else body += textBlock(wrap(c, cell - 4, fs, false), x, colLabH / 2, fs, { fill: 'var(--fg-2)' });
    });
    const showVals = cell >= 34;
    rows.forEach((r, i) => {
      const y = colLabH + i * cell;
      body += textBlock(wrap(r, rowLabW - 10, fs, false), rowLabW - 8, y + cell / 2, fs, { anchor: 'end', fill: 'var(--fg-2)' });
      (vals[i] || []).forEach((v, j) => {
        const x = rowLabW + j * cell;
        const t = Math.max(0, Math.min(1, Number(v) || 0));
        body += `<rect x="${r1(x + 1)}" y="${r1(y + 1)}" width="${r1(cell - 2)}" height="${r1(cell - 2)}" rx="4" fill="var(--accent)" fill-opacity="${(0.06 + t * 0.9).toFixed(2)}" stroke="var(--border)"/>`;
        if (showVals) body += `<text x="${r1(x + cell / 2)}" y="${r1(y + cell / 2)}" font-size="12" text-anchor="middle" dominant-baseline="middle" fill="${t > 0.55 ? 'var(--accent-fg)' : 'var(--fg)'}">${esc(fmtNum(Number(v) || 0))}</text>`;
      });
    });
    let H = colLabH + rows.length * cell + 8;
    if (spec.caption) { const cl = wrap(spec.caption, W - 16, 12.5, false); body += textBlock(cl, W / 2, H + 4 + (cl.length * 12.5 * 1.25) / 2, 12.5, { fill: 'var(--muted)' }); H += cl.length * 12.5 * 1.25 + 12; }
    return frame(spec, W, H, body, uid);
  }

  // ------------------------------------------------------------------ timeline (Gantt)
  function timeline(spec, narrow, uid, opts) {
    const lanes = spec.lanes || [];
    const avail = widthOf(opts, narrow);
    const W = narrow ? avail : Math.min(avail, 720), fs = narrow ? 12.5 : 13.5, sfs = 12;
    const all = lanes.flatMap((l) => l.segments || []);
    const t0 = Math.min(...all.map((s) => Number(s.from)), 0), t1 = Math.max(...all.map((s) => Number(s.to)), 1);
    const labW = narrow ? 0 : Math.min(W * 0.28, Math.max(...lanes.map((l) => textW(l.label, fs, true)), 30) + 14);
    const x0 = narrow ? 10 : labW + 12, span = W - x0 - 14;
    const X = (t) => x0 + ((Number(t) - t0) / (t1 - t0 || 1)) * span;
    let y = 10, body = '';
    for (const l of lanes) {
      if (narrow) { const ll = wrap(l.label, W - 20, fs, true); body += textBlock(ll, 10, y + (ll.length * fs * 1.25) / 2, fs, { anchor: 'start', weight: 650 }); y += ll.length * fs * 1.25 + 4; }
      else body += textBlock(wrap(l.label, labW - 8, fs, true), labW, y + 15, fs, { anchor: 'end', weight: 600 });
      for (const s of l.segments || []) {
        const xa = X(s.from), xb = X(s.to);
        const tone = s.tone === 'warn' ? 'var(--warn)' : s.tone === 'muted' ? 'var(--muted)' : s.tone === 'ok' ? 'var(--ok)' : 'var(--accent)';
        body += `<rect x="${r1(xa)}" y="${r1(y + 3)}" width="${r1(Math.max(3, xb - xa))}" height="24" rx="6" fill="${tone}" fill-opacity=".85"/>`;
        if (s.label) {
          const lw = textW(s.label, sfs, false);
          if (xb - xa > lw + 8) body += `<text x="${r1((xa + xb) / 2)}" y="${r1(y + 15)}" font-size="${sfs}" text-anchor="middle" dominant-baseline="middle" fill="var(--accent-fg)">${esc(s.label)}</text>`;
          else if (xb + 4 + lw <= W - 4) body += `<text x="${r1(xb + 4)}" y="${r1(y + 15)}" font-size="${sfs}" dominant-baseline="middle" fill="var(--fg-2)">${esc(s.label)}</text>`;
          else body += `<text x="${r1(xa - 4)}" y="${r1(y + 15)}" font-size="${sfs}" text-anchor="end" dominant-baseline="middle" fill="var(--fg-2)">${esc(s.label)}</text>`;
        }
      }
      y += 34;
    }
    body += `<line x1="${r1(x0)}" y1="${r1(y)}" x2="${r1(x0 + span)}" y2="${r1(y)}" stroke="var(--border-strong)"/>`;
    const ticks = narrow ? 4 : 5;
    for (let k = 0; k <= ticks; k++) { const t = t0 + ((t1 - t0) * k) / ticks; const x = X(t); body += `<line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(x)}" y2="${r1(y + 4)}" stroke="var(--border-strong)"/><text x="${r1(x)}" y="${r1(y + 16)}" font-size="12" text-anchor="${k === 0 ? 'start' : k === ticks ? 'end' : 'middle'}" fill="var(--muted)">${esc(fmtNum(t))}</text>`; }
    if (spec.unit) body += `<text x="${r1(x0 + span)}" y="${r1(y + 32)}" font-size="12" text-anchor="end" fill="var(--muted)">${esc(spec.unit)}</text>`;
    return frame(spec, W, y + 38, body, uid);
  }

  // ------------------------------------------------------------------ raw svg (sanitised)
  function rawSvg(spec) {
    let s = String(spec.svg || '');
    s = s.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '');
    if (!/role=/.test(s)) s = s.replace(/<svg\b/, `<svg role="img" aria-label="${esc(spec.alt || spec.title || 'Diagram')}"`);
    s = s.replace(/<svg\b/, '<svg style="width:100%;height:auto;font-family:var(--font-ui)"');
    return s;
  }

  function widthOf(opts, narrow) {
    const w = opts && Number(opts.width);
    return w > 0 ? clamp(w, 240, 1100) : narrow ? 340 : 760;
  }

  GA.diagram = {
    render(spec, opts) {
      const narrow = !!(opts && opts.narrow);
      const uid = ++UID;
      switch (spec && spec.type) {
        case 'flow': return flow(spec, narrow, uid, opts);
        case 'sequence': return sequence(spec, narrow, uid, opts);
        case 'stack': return stack(spec, narrow, uid, opts);
        case 'bars': return bars(spec, narrow, uid, opts);
        case 'grid': return grid(spec, narrow, uid, opts);
        case 'timeline': return timeline(spec, narrow, uid, opts);
        case 'svg': return rawSvg(spec);
        default: {
          const W = widthOf(opts, narrow), lines = wrap((spec && (spec.alt || spec.title)) || 'Diagram', W - 24, 13, false);
          return frame(spec || {}, W, lines.length * 16.25 + 20, textBlock(lines, W / 2, 10 + (lines.length * 16.25) / 2, 13, { fill: 'var(--muted)' }), uid);
        }
      }
    },
    layoutFlow,
    textWidth: textW,
    wrap,
    icon: iconStandalone,
    ICONS: Object.keys(ICON),
  };
})();
