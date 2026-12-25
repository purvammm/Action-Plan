/* The design canvas, part 1 (BRIEF A8 #9, ARCHITECTURE §8.2): the drawing model and its compact stored form,
   geometry, SVG drawing with SDDiagram.shape and SDDiagram.arrow (so drawings look like lesson diagrams),
   export as standalone SVG and PNG, the shared clock (tests can advance it) and the SD.canvas helpers that
   other screens use (list, get, remove, svg, title, taskFor, newId). The editor is in 68a-w-canvas-editor.js.

   Stored form, canvases[id] (ARCHITECTURE §8.2, plus optional fields marked +):
     { v: 1, n: [[id, type, x, y, label, note?]], e: [[fromId, toId, "call" | "event", label?]],
       notes: { req, est, api, data, deep, wrap (+ fail, region, deep2 in senior mocks) }, check: { [itemKey]: 1 },
       committed: ISO | null, minutes (elapsed timer minutes),
       + t: title, + at: ISO of the last change, + tr: [nodeIds] (the traced request), + cn: { [itemKey]: "note" } }
   x and y are grid steps (20 px) of the node's anchor point: the point where its east and west edges attach. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw, esc } = U;

  const G = 20;                  // grid step in board pixels
  const LIM = { nodes: 60, edges: 120, label: 60, note: 48, sticky: 180, edge: 40, notes: 2500, cnote: 160, coord: 400 };
  const KINDS = ['call', 'event'];
  const SVGNS = 'http://www.w3.org/2000/svg';
  const D = () => root.SDDiagram || null;

  /** Self-review checklist (A8 #9), labelled "Self-checked"; task items follow as t1, t2, … */
  const CHECKS = [
    { key: 'req', title: 'Requirements', hint: 'Scope, non-goals and targets with numbers: availability, latency, scale' },
    { key: 'num', title: 'Numbers', hint: 'Peak QPS, storage and bandwidth, and the number that drives the design' },
    { key: 'spof', title: 'Single points of failure', hint: 'Every component on the main path has a replica, a standby or a fallback' },
    { key: 'data', title: 'Data model against access patterns', hint: 'Keys and indexes serve the main reads and writes' },
    { key: 'cons', title: 'Consistency per feature', hint: 'Strong where money or uniqueness needs it, eventual elsewhere, and said out loud' },
    { key: 'fail', title: 'Failures', hint: 'What users see when each component fails; retries, time-outs and idempotency' },
    { key: 'obs', title: 'Observability', hint: 'Metrics, logs and traces on the main path, and the alert that pages someone' },
    { key: 'sec', title: 'Security', hint: 'Authentication, authorisation, abuse limits and protection of personal data' },
    { key: 'cost', title: 'Cost', hint: 'The biggest cost and one way to cut it' },
  ];
  /** Phase notes. `senior` fields appear only in the 60-minute senior mock. */
  const NOTE_FIELDS = [
    { key: 'req', title: 'Requirements', hint: 'Users and journeys, features, non-goals, and targets such as 99.9% and p99 under 200 ms' },
    { key: 'est', title: 'Estimates', hint: 'Peak QPS, storage over five years, bandwidth, cache size. Which number drives the design?' },
    { key: 'api', title: 'API', hint: 'Calls or messages with inputs and outputs, idempotency keys, pagination' },
    { key: 'data', title: 'Data model', hint: 'Tables or documents, keys and indexes, chosen from the access patterns' },
    { key: 'deep', title: 'Deep dives', hint: 'The hardest parts: the mechanism, the numbers and the alternatives you rejected' },
    { key: 'fail', title: 'Failure modes', hint: 'What fails first, what users see and how the system recovers', senior: true },
    { key: 'region', title: 'Multi-region and cost', hint: 'Where the data lives, what fails over (RPO and RTO) and what it costs a month', senior: true },
    { key: 'deep2', title: 'Second deep dive', hint: 'The area the interviewer picked', senior: true },
    { key: 'wrap', title: 'Wrap-up', hint: 'A one-minute summary: the design, its main trade-off and what you would do next' },
  ];
  const NOTE_KEYS = NOTE_FIELDS.map((f) => f.key);

  // ------------------------------------------------------------------ clock (tests advance it)
  const tickers = new Set();
  const clock = {
    offset: 0,
    /** Milliseconds since the epoch, plus any test offset. */
    now() { return Date.now() + clock.offset; },
    /** Test hook: moves every canvas and mock clock forward by ms and redraws them at once. */
    advance(ms) { clock.offset += Number(ms) || 0; clock.tick(); },
    tick() { for (const fn of Array.from(tickers)) { try { fn(); } catch (e) { console.error(e); } } },
    onTick(fn) { tickers.add(fn); return () => tickers.delete(fn); },
  };
  const isoNow = () => new Date(clock.now()).toISOString();

  // ------------------------------------------------------------------ the model
  const str = (s, max) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  const multi = (s, max) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
  const types = () => (D() && D().nodeTypes) || {};
  const typeOk = (t) => Object.prototype.hasOwnProperty.call(types(), t);
  const typeName = (t) => (types()[t] && types()[t].name) || 'Component';
  const int = (v) => U.clamp(Math.round(Number(v) || 0), -LIM.coord, LIM.coord);

  function blank() {
    return { nodes: [], edges: [], trace: [], notes: {}, check: {}, cn: {}, committed: null, minutes: 0, title: '', at: null, seq: 0, eseq: 0 };
  }
  function labelMax(type) { return type === 'note' ? LIM.sticky : LIM.label; }
  /** A clean node: { id, type, x, y, label, note }. */
  function mkNode(id, type, x, y, label, note) {
    const t = typeOk(type) ? type : 'box';
    const lab = t === 'note' ? multi(label, LIM.sticky) : str(label, LIM.label);
    return { id: String(id), type: t, x: int(x), y: int(y), label: lab || (t === 'note' ? 'Note' : typeName(t)), note: t === 'note' ? '' : str(note, LIM.note) };
  }
  /** Stored form → model. Ignores anything malformed. */
  function expand(c) {
    const m = blank();
    if (!c || typeof c !== 'object') return m;
    const seen = new Set();
    for (const r of Array.isArray(c.n) ? c.n : []) {
      if (!Array.isArray(r) || r[0] == null || seen.has(String(r[0])) || m.nodes.length >= LIM.nodes) continue;
      const n = mkNode(r[0], r[1], r[2], r[3], r[4], r[5]);
      seen.add(n.id);
      m.nodes.push(n);
    }
    const pairs = new Set();
    for (const r of Array.isArray(c.e) ? c.e : []) {
      if (!Array.isArray(r) || m.edges.length >= LIM.edges) continue;
      const from = String(r[0]);
      const to = String(r[1]);
      if (from === to || !seen.has(from) || !seen.has(to) || pairs.has(`${from}>${to}`)) continue;
      pairs.add(`${from}>${to}`);
      m.edges.push({ id: `e${++m.eseq}`, from, to, kind: KINDS.includes(r[2]) ? r[2] : 'call', label: str(r[3], LIM.edge) });
    }
    if (c.notes && typeof c.notes === 'object') for (const k of NOTE_KEYS) if (c.notes[k]) m.notes[k] = multi(c.notes[k], LIM.notes);
    if (c.check && typeof c.check === 'object') for (const k of Object.keys(c.check)) if (c.check[k] && /^[a-z0-9]{1,8}$/.test(k)) m.check[k] = 1;
    if (c.cn && typeof c.cn === 'object') for (const k of Object.keys(c.cn)) if (/^[a-z0-9]{1,8}$/.test(k) && str(c.cn[k], LIM.cnote)) m.cn[k] = str(c.cn[k], LIM.cnote);
    if (Array.isArray(c.tr)) m.trace = c.tr.map(String).filter((id) => seen.has(id)).slice(0, 40);
    m.committed = typeof c.committed === 'string' ? c.committed : null;
    m.minutes = Number.isFinite(Number(c.minutes)) ? Math.max(0, Number(c.minutes)) : 0;
    m.title = str(c.t, 120);
    m.at = typeof c.at === 'string' ? c.at : null;
    m.seq = m.nodes.reduce((mx, n) => Math.max(mx, parseInt(n.id, 36) || 0), 0);
    return m;
  }
  /** Model → stored form (compact arrays; empty parts left out). */
  function compact(m) {
    const c = { v: 1, n: m.nodes.map((n) => (n.note ? [n.id, n.type, n.x, n.y, n.label, n.note] : [n.id, n.type, n.x, n.y, n.label])), e: m.edges.map((e) => (e.label ? [e.from, e.to, e.kind, e.label] : [e.from, e.to, e.kind])) };
    const notes = {};
    for (const k of NOTE_KEYS) if (m.notes[k] && String(m.notes[k]).trim()) notes[k] = multi(m.notes[k], LIM.notes);
    if (Object.keys(notes).length) c.notes = notes;
    if (Object.keys(m.check).length) c.check = Object.assign({}, m.check);
    c.committed = m.committed || null;
    if (m.minutes > 0) c.minutes = Math.round(m.minutes * 100) / 100;
    if (m.title) c.t = m.title;
    if (m.at) c.at = m.at;
    if (m.trace.length) c.tr = m.trace.slice();
    const cn = {};
    for (const k of Object.keys(m.cn)) if (str(m.cn[k], LIM.cnote)) cn[k] = str(m.cn[k], LIM.cnote);
    if (Object.keys(cn).length) c.cn = cn;
    return c;
  }
  const isEmpty = (m) => !m.nodes.length && !Object.keys(m.notes).some((k) => String(m.notes[k] || '').trim()) && !Object.keys(m.check).length && !Object.keys(m.cn).length && !m.committed && !(m.minutes > 0);
  const nodeById = (m, id) => m.nodes.find((n) => n.id === id) || null;
  const edgeBetween = (m, a, b) => m.edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a)) || null;

  // ------------------------------------------------------------------ geometry
  const sizeCache = new Map();
  /** Box size of a node for its label (the lesson layout's wide density), even pixels. */
  function nodeSize(n) {
    const key = `${n.type}|${n.label}|${n.note || ''}`;
    let s = sizeCache.get(key);
    if (s) return s;
    const R = D();
    const base = types()[n.type] || { w: 92, h: 44 };
    let m = { w: base.w, h: base.h };
    if (R) { try { m = R.nodeSize(n.type, { label: n.label || typeName(n.type), sub: n.note || undefined }); } catch (e) { /* keep the base size */ } }
    const w = U.clamp(m.w, Math.min(base.w, 120), n.type === 'note' ? 210 : 236);
    s = { w: Math.ceil(w / 2) * 2, h: Math.ceil(m.h / 2) * 2 };
    if (sizeCache.size > 600) sizeCache.clear();
    sizeCache.set(key, s);
    return s;
  }
  /** Where east and west edges attach, measured from the top of the box (mirrors the renderer's shapes). */
  function anchorY(type, w, h) {
    switch (type) {
      case 'client': case 'user': return 15;
      case 'lb': return (h - 7) * 0.46;
      case 'cache': case 'db': return (h + U.clamp(w * 0.075, 5, 8)) / 2;
      case 'objstore': return (h + 5.5) / 2;
      case 'cdn': return h * 0.61;
      default: return h / 2;
    }
  }
  /** Box of a node in board pixels: { x, y, w, h, ax, ay } (ax, ay = the anchor point). */
  function nodeBox(n) {
    const s = nodeSize(n);
    const ax = n.x * G;
    const ay = n.y * G;
    const top = ay - anchorY(n.type, s.w, s.h);
    return { x: ax - s.w / 2, y: top, w: s.w, h: s.h, ax, ay };
  }
  /** The box edges stop at: pictograms use the icon (the label sits underneath), funnels and clouds are inset. */
  function clipBox(n, b, dy) {
    if (n.type === 'client' || n.type === 'user') {
      const iw = n.type === 'user' ? 34 : 42;
      const icon = { x: b.ax - iw / 2, y: b.y - 1, w: iw, h: 32 };
      return dy > 0.6 ? { x: icon.x, y: b.y, w: iw, h: b.h + 1 } : icon;
    }
    if (n.type === 'lb') { const i = b.w * 0.08; return { x: b.x + i, y: b.y, w: b.w - 2 * i, h: b.h }; }
    if (n.type === 'cdn') { const i = b.w * 0.03; return { x: b.x + i, y: b.y + b.h * 0.06, w: b.w - 2 * i, h: b.h * 0.91 }; }
    return b;
  }
  function exitPoint(b, px, py, dx, dy) {
    let t = Infinity;
    if (dx > 1e-9) t = Math.min(t, (b.x + b.w - px) / dx);
    if (dx < -1e-9) t = Math.min(t, (b.x - px) / dx);
    if (dy > 1e-9) t = Math.min(t, (b.y + b.h - py) / dy);
    if (dy < -1e-9) t = Math.min(t, (b.y - py) / dy);
    if (!Number.isFinite(t) || t < 0) t = 0;
    return { x: px + dx * t, y: py + dy * t };
  }
  /** Straight segment for an edge, clipped at both boxes; parallel pairs (a→b and b→a) are offset. → { x1, y1, x2, y2, len } | null */
  function edgeLine(m, e, boxes) {
    const a = nodeById(m, e.from);
    const b = nodeById(m, e.to);
    if (!a || !b) return null;
    const A = boxes ? boxes.get(a.id) : nodeBox(a);
    const B = boxes ? boxes.get(b.id) : nodeBox(b);
    let dx = B.ax - A.ax;
    let dy = B.ay - A.ay;
    const L = Math.hypot(dx, dy);
    if (L < 1) return null;
    dx /= L; dy /= L;
    let ox = 0;
    let oy = 0;
    if (m.edges.some((x) => x.from === e.to && x.to === e.from)) { ox = -dy * 7; oy = dx * 7; }
    const p = exitPoint(clipBox(a, A, dy), A.ax + ox, A.ay + oy, dx, dy);
    const q = exitPoint(clipBox(b, B, -dy), B.ax + ox, B.ay + oy, -dx, -dy);
    const x1 = p.x + dx * 3;
    const y1 = p.y + dy * 3;
    const x2 = q.x - dx * 4;
    const y2 = q.y - dy * 4;
    const len = (x2 - x1) * dx + (y2 - y1) * dy;
    if (len < 6) return null;
    return { x1, y1, x2, y2, len, dx, dy };
  }
  /** Size of an edge's label pill (text plus the step badge), as the renderer draws it, slightly generous. */
  function labelSize(label, step) {
    const R = D();
    const t = label ? (R ? R.measure(label, 12, 500) : label.length * 7) + 18 : 0;
    const s = step ? 12 + 7 * String(step).length : 0;
    return { w: t + s + (t && s ? 3 : 0), h: 20 };
  }
  /** Where an edge's label goes: on the line, or beside it (above, or right of a vertical line) when the visible line
      is too short for the pill, so the arrow never disappears under its label. → { x, y, beside } */
  function labelSpot(l, size, boxes, placed) {
    const cx = (l.x1 + l.x2) / 2;
    const cy = (l.y1 + l.y2) / 2;
    if (size.w + 18 <= l.len) return { x: cx, y: cy, beside: false };
    let nx = -l.dy;
    let ny = l.dx;
    if (ny > 1e-6 || (Math.abs(ny) <= 1e-6 && nx < 0)) { nx = -nx; ny = -ny; }
    const off = Math.abs(nx) * size.w / 2 + Math.abs(ny) * size.h / 2 + 5;
    const a = { x: cx + nx * off, y: cy + ny * off, beside: true };
    if (!boxes && !placed) return a;
    // Take the other side when it covers less of the components and of the labels already placed.
    const b = { x: cx - nx * off, y: cy - ny * off, beside: true };
    const rects = (boxes ? Array.from(boxes.values()) : []).concat(placed || []);
    const cover = (p) => {
      let s = 0;
      for (const o of rects) {
        const w = Math.min(p.x + size.w / 2, o.x + o.w) - Math.max(p.x - size.w / 2, o.x);
        const h = Math.min(p.y + size.h / 2, o.y + o.h) - Math.max(p.y - size.h / 2, o.y);
        if (w > 0 && h > 0) s += w * h;
      }
      return s;
    };
    return cover(b) + 1 < cover(a) ? b : a;
  }
  /** Label spots of every labelled edge: labels that fit on their line first, then the ones beside short lines,
      each avoiding the components and the labels placed before it. → Map(edgeId → { x, y, beside, w, h }) */
  function labelPlan(m, boxes, per) {
    const plan = new Map();
    const placed = [];
    const later = [];
    const put = (e, at, size) => { plan.set(e.id, Object.assign(at, { w: size.w, h: size.h })); placed.push({ x: at.x - size.w / 2, y: at.y - size.h / 2, w: size.w, h: size.h }); };
    for (const e of m.edges) {
      const st = per.get(e.id);
      if (!e.label && !st) continue;
      const l = edgeLine(m, e, boxes);
      if (!l) continue;
      const size = labelSize(e.label, st && st.join(','));
      const at = labelSpot(l, size);
      if (at.beside) later.push({ e, l, size }); else put(e, at, size);
    }
    for (const { e, l, size } of later) put(e, labelSpot(l, size, boxes, placed), size);
    return plan;
  }
  /** Steps of the traced request: [{ n, from, to, edge, forward }] and the step numbers per edge id. */
  function traceSteps(m) {
    const steps = [];
    const per = new Map();
    for (let i = 0; i + 1 < m.trace.length; i++) {
      const from = m.trace[i];
      const to = m.trace[i + 1];
      const e = edgeBetween(m, from, to);
      if (!e) continue;
      const n = steps.length + 1;
      steps.push({ n, from, to, edge: e, forward: e.from === from });
      if (!per.has(e.id)) per.set(e.id, []);
      per.get(e.id).push(n);
    }
    return { steps, per };
  }
  /** Bounding box of everything drawn, with padding. */
  function bounds(m, pad) {
    const p = pad == null ? 32 : pad;
    if (!m.nodes.length) return { x: -p, y: -p, w: 320 + 2 * p, h: 200 + 2 * p };
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
    const boxes = new Map(m.nodes.map((n) => [n.id, nodeBox(n)]));
    for (const b of boxes.values()) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
    for (const at of labelPlan(m, boxes, traceSteps(m).per).values()) {
      x0 = Math.min(x0, at.x - at.w / 2 - 4); x1 = Math.max(x1, at.x + at.w / 2 + 4); y0 = Math.min(y0, at.y - 14); y1 = Math.max(y1, at.y + 14);
    }
    return { x: Math.floor(x0 - p), y: Math.floor(y0 - p), w: Math.ceil(x1 - x0 + 2 * p), h: Math.ceil(y1 - y0 + 2 * p) };
  }
  /** A free spot for a new node near (x, y) grid steps, so it does not sit on another node. */
  function freeSpot(m, type, x, y, label) {
    const probe = (gx, gy) => {
      const b = nodeBox({ type, x: gx, y: gy, label: label || typeName(type), note: '' });
      return !m.nodes.some((n) => { const o = nodeBox(n); return b.x < o.x + o.w + 14 && o.x < b.x + b.w + 14 && b.y < o.y + o.h + 14 && o.y < b.y + b.h + 14; });
    };
    if (probe(x, y)) return { x, y };
    for (let r = 1; r <= 8; r++) {
      // Candidates on ring r, nearest first, preferring right and below (reading order of a design).
      const ring = [];
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) ring.push([i, j]);
      ring.sort((a, b) => (Math.hypot(a[0] * 1.6, a[1]) - Math.hypot(b[0] * 1.6, b[1])) || (b[0] - a[0]) || (b[1] - a[1]));
      for (const [i, j] of ring) { const gx = x + i * 7; const gy = y + j * 4; if (probe(gx, gy)) return { x: gx, y: gy }; }
    }
    return { x, y };
  }

  // ------------------------------------------------------------------ drawing
  /** The renderer's style, once in <head>, so thumbnails and palette icons are styled without their own copy. */
  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('cv-sdd-style') || !D()) return;
    const m = /<style>([\s\S]*?)<\/style>/.exec(D().defs('cvs'));
    if (!m) return;
    const s = document.createElement('style');
    s.id = 'cv-sdd-style';
    s.textContent = m[1];
    document.head.appendChild(s);
  }
  /** SVG for one node at its place (no interaction layer). */
  function nodeSvg(n, b) {
    const R = D();
    const inner = R ? R.shape(n.type, 0, 0, b.w, b.h, { label: n.label, sub: n.note || undefined }) : `<rect width="${b.w}" height="${b.h}" rx="10" class="d-n"/>`;
    return `<g transform="translate(${f1(b.x)} ${f1(b.y)})">${inner}</g>`;
  }
  const f1 = (v) => String(Math.round(v * 10) / 10);
  /** SVG for one edge (with trace step numbers and the accent tone on traced edges). */
  /** SVG for one edge as { line, label }: the arrow, and its label pill (drawn later, above the components, so a
      component never hides it). Traced edges get the step numbers and the accent tone. */
  function edgeParts(e, l, steps, spot) {
    const R = D();
    if (!R || !l) return { line: '', label: '' };
    const o = { kind: e.kind === 'event' ? 'event' : 'call', label: e.label || undefined };
    if (steps && steps.length) { o.step = steps.join(','); o.tone = 'accent'; }
    if (!o.label && !o.step) return { line: R.arrow(l.x1, l.y1, l.x2, l.y2, o), label: '' };
    const at = spot || labelSpot(l, labelSize(o.label, o.step));
    const line = R.arrow(l.x1, l.y1, l.x2, l.y2, { kind: o.kind, tone: o.tone });
    // The renderer's pill, taken from a long dummy line centred on the spot (on the line, or beside a short one).
    const pill = /<g class="d-elabel[\s\S]*$/.exec(R.arrow(at.x - 400, at.y, at.x + 400, at.y, o));
    return { line, label: pill ? pill[0] : '' };
  }
  function edgeSvg(e, l, steps) { const p = edgeParts(e, l, steps); return p.line + p.label; }
  /** Everything drawn, in board coordinates: lines, then components, then the edge labels on top. */
  function drawingSvg(m) {
    const boxes = new Map(m.nodes.map((n) => [n.id, nodeBox(n)]));
    const { per } = traceSteps(m);
    const spots = labelPlan(m, boxes, per);
    let lines = '';
    let labels = '';
    for (const e of m.edges) { const p = edgeParts(e, edgeLine(m, e, boxes), per.get(e.id), spots.get(e.id)); lines += p.line; labels += p.label; }
    let nodes = '';
    for (const n of m.nodes) nodes += nodeSvg(n, boxes.get(n.id));
    return lines + nodes + labels;
  }
  /** A plain-text description of the drawing (exports, screen readers, thumbnails). */
  function describe(m) {
    if (!m.nodes.length) return 'An empty canvas.';
    const byId = new Map(m.nodes.map((n) => [n.id, n]));
    const comps = m.nodes.map((n) => (n.type === 'note' ? `a note "${n.label}"` : `${n.label} (${typeName(n.type).toLowerCase()})`));
    const conns = m.edges.map((e) => `${byId.get(e.from).label} ${e.kind === 'event' ? 'sends events to' : 'calls'} ${byId.get(e.to).label}${e.label ? ` (${e.label})` : ''}`);
    return `${U.plural(m.nodes.length, 'component')}: ${comps.join(', ')}.${conns.length ? ` ${U.plural(conns.length, 'connection')}: ${conns.join('; ')}.` : ''}`;
  }

  // ------------------------------------------------------------------ export
  const DVARS = ['--d-ink', '--d-line', '--d-fill', '--d-fill-2', '--d-accent', '--d-muted', '--d-hot', '--d-ok', '--d-warn', '--d-region'];
  const LIGHT = { '--d-ink': '#0f172a', '--d-line': '#475569', '--d-fill': '#ffffff', '--d-fill-2': '#f1f5f9', '--d-accent': '#1d4ed8', '--d-muted': '#64748b', '--d-hot': '#b91c1c', '--d-ok': '#15803d', '--d-warn': '#b45309', '--d-region': '#eff6ff' };
  /** The diagram colours of the current theme as concrete values (from el's computed style), or the light set. */
  function palette(el, mode) {
    if (mode === 'light' || typeof getComputedStyle === 'undefined' || !el) return Object.assign({}, LIGHT);
    const cs = getComputedStyle(el);
    const out = {};
    for (const v of DVARS) out[v] = cs.getPropertyValue(v).trim() || LIGHT[v];
    return out;
  }
  /** Replaces var(--d-…, fallback) with concrete colours (repeatedly, for nested fallbacks). */
  function resolveVars(svg, pal) {
    let out = svg;
    for (let i = 0; i < 3; i++) out = out.replace(/var\(\s*(--d-[a-z0-9-]+)\s*,\s*(#[0-9a-fA-F]{3,8}|rgba?\([^()]*\))\s*\)/g, (mm, name, fb) => pal[name] || fb);
    return out;
  }
  /** The renderer colours toned items through a custom property (.d-tone-accent { --sdd-c: … }). For a standalone file,
      turn each rule that reads it into a plain rule plus one rule per tone, so no var() is left. */
  function flattenTones(svg) {
    return svg.replace(/<style>([\s\S]*?)<\/style>/, (all, css0) => {
      const tones = {};
      let css = css0.replace(/\.d-tone-([a-z]+)\{--sdd-c:([^;{}]+)\}/g, (m, t, c) => { tones[t] = c.trim(); return ''; });
      const sub = (body, v) => body.replace(/var\(--sdd-c,\s*([^()]+?)\)/g, (m, fb) => v || fb.trim());
      css = css.replace(/([^{}]+)\{([^{}]*var\(--sdd-c,[^{}]*)\}/g, (m, sel, body) => {
        const parts = sel.split(',').map((s) => s.trim()).filter(Boolean);
        const toned = Object.keys(tones).map((t) => {
          const sels = parts.flatMap((s) => (s.startsWith('.') ? [`.d-tone-${t} ${s}`, `.d-tone-${t}${s}`] : [`.d-tone-${t} ${s}`]));
          return `${sels.join(',')}{${sub(body, tones[t])}}`;
        }).join('');
        return `${sel}{${sub(body, '')}}${toned}`;
      });
      return `<style>${css}</style>`;
    });
  }
  /** A standalone SVG file of the drawing: { svg, w, h }. o: { title, colours: "theme" | "light", grid, el } */
  function exportSvg(m, o) {
    o = o || {};
    const R = D();
    const pal = palette(o.el, o.colours);
    const b = bounds(m, 36);
    const title = str(o.title || m.title || 'Design canvas', 120);
    const head = 34;
    const x = b.x;
    const y = b.y - head;
    const w = Math.max(240, b.w);
    const h = b.h + head;
    const grid = o.grid
      ? `<pattern id="cvx-g" width="${G}" height="${G}" patternUnits="userSpaceOnUse" x="0" y="0"><path d="M${G} 0H0V${G}" fill="none" stroke="${pal['--d-accent']}" stroke-opacity=".08"/></pattern><pattern id="cvx-G" width="${G * 5}" height="${G * 5}" patternUnits="userSpaceOnUse" x="0" y="0"><path d="M${G * 5} 0H0V${G * 5}" fill="none" stroke="${pal['--d-accent']}" stroke-opacity=".14"/></pattern>`
      : '';
    const defs = R ? R.defs('cvx').replace('</defs>', `${grid}</defs>`) : `<defs>${grid}</defs>`;
    const body = [
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${pal['--d-fill']}"/>`,
      o.grid ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cvx-g)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cvx-G)"/>` : '',
      `<text x="${x + 18}" y="${y + 24}" font-size="15" font-weight="700" fill="${pal['--d-ink']}">${esc(title)}</text>`,
      drawingSvg(m),
    ].join('');
    const svg = `<svg xmlns="${SVGNS}" class="sdd" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="cvx-title cvx-desc" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif">` +
      `<title id="cvx-title">${esc(title)}</title><desc id="cvx-desc">${esc(describe(m))}</desc>${defs}${body}</svg>`;
    return { svg: flattenTones(resolveVars(svg, pal)), w, h };
  }
  /** PNG bytes of an exported SVG (drawn at `scale`, 2 by default). → Promise<Blob> */
  function pngBlob(svg, w, h, scale) {
    const k = Math.min(scale || 2, 4096 / Math.max(w, h));
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k));
          c.height = Math.max(1, Math.round(h * k));
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The image could not be encoded as PNG.'))), 'image/png');
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('The drawing could not be turned into an image.')); };
      img.src = url;
    });
  }
  const slug = (s) => String(s || 'canvas').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'canvas';

  // ------------------------------------------------------------------ storage and lookups
  const data = () => (SD.store && SD.store.data) || {};
  function get(id) {
    const c = data().canvases && data().canvases[id];
    return c ? expand(c) : null;
  }
  /** Writes a model (or deletes the entry when it is empty and was never committed). */
  function put(id, m) {
    if (!SD.store || !id) return false;
    const empty = isEmpty(m);
    if (empty && !(data().canvases && data().canvases[id])) return false;
    SD.store.update((d) => {
      d.canvases = d.canvases || {};
      if (empty) delete d.canvases[id];
      else d.canvases[id] = compact(m);
    }, { canvas: id });
    return true;
  }
  const C = () => SD.C || {};
  /** Kind of canvas by id: "task" (a design question: <quizId>--<questionId>), "mock", "sketch". */
  function kindOf(id) {
    if (/^mock-/.test(id)) return 'mock';
    if (/--/.test(id) || /^m\d\d-(review|checkpoint)/.test(id)) return 'task';
    return 'sketch';
  }
  function mockOf(id) {
    const rid = String(id).replace(/^mock-/, '');
    const done = (data().mocks || []).find((x) => x && (x.canvas === id || x.id === rid));
    if (done) return done;
    const a = data().mockActive;
    return a && (a.canvas === id || a.id === rid) ? a : null;
  }
  /** Where a canvas came from: { label, href } or null. */
  function sourceOf(id) {
    if (kindOf(id) === 'mock') return { label: 'Timed mock round', href: '#/interview/mock' };
    const quizId = String(id).split('--')[0];
    const m = /^(m\d\d-l\d+)-(tryit|quick)$/.exec(quizId);
    if (m) {
      const info = SD.sessions && SD.sessions.lessonInfo ? SD.sessions.lessonInfo(m[1]) : null;
      return { label: info ? `Lesson ${info.num} ${info.title}` : m[1], href: SD.quiz && SD.quiz.routeFor ? SD.quiz.routeFor(quizId) : `#/learn/${m[1].slice(0, 3)}/${m[1]}` };
    }
    const lb = /^(m\d\d-lab)/.exec(quizId);
    if (lb) return { label: (C().labs && C().labs[lb[1]] && C().labs[lb[1]].title) || 'Lab', href: `#/lab/${lb[1]}` };
    const r = /^(m\d\d-review)/.exec(quizId);
    if (r) return { label: (C().reviews && C().reviews[r[1]] && C().reviews[r[1]].title) || 'Review', href: `#/review/${r[1]}` };
    const k = /^(m\d\d-checkpoint)/.exec(quizId);
    if (k) return { label: (C().checkpoints && C().checkpoints[k[1]] && C().checkpoints[k[1]].title) || 'Checkpoint', href: `#/checkpoint/${k[1]}` };
    if (SD.quiz && SD.quiz.titleFor && /--/.test(id)) return { label: SD.quiz.titleFor(quizId), href: SD.quiz.routeFor(quizId) };
    return null;
  }
  /** The task (prompt, minutes, checklist, model) behind a canvas id, looked up in the course, or null. */
  function taskFor(id) {
    const s = String(id || '');
    if (kindOf(s) === 'mock') {
      const mk = mockOf(s);
      const p = mk && SD.mock && SD.mock.promptById ? SD.mock.promptById(mk.prompt) : null;
      return p ? { title: p.title, prompt: p.prompt, checklist: p.checklist || [], model: mk.finishedAt ? p.sde2 : null } : null;
    }
    const [quizId, qid] = s.split('--');
    const fromQ = (q, title) => (q ? { title: title || '', prompt: q.prompt || q.q || '', minutes: q.minutes, checklist: q.checklist || [], model: q.model || '', first: !!q.first } : null);
    const findQ = (list) => (Array.isArray(list) ? list.find((q) => q && q.id === qid && (q.type === 'design' || q.type === 'open')) : null);
    let m = /^(m\d\d-l\d+)-(tryit|quick)$/.exec(quizId);
    if (m) {
      const l = C().lessons && C().lessons[m[1]];
      return l ? fromQ(findQ(l[m[2]]), l.title) : null;
    }
    m = /^(m\d\d)-quiz$/.exec(quizId);
    if (m) {
      const mod = (C().modules || []).find((x) => x.id === m[1]);
      return mod ? fromQ(findQ(mod.quiz), mod.title) : null;
    }
    m = /^(m\d\d-lab)/.exec(quizId);
    if (m) {
      const lab = C().labs && C().labs[m[1]];
      return lab ? fromQ(findQ(lab.tryit), lab.title) : null;
    }
    m = /^(m\d\d-review)/.exec(quizId);
    if (m) {
      const r = C().reviews && C().reviews[m[1]];
      if (!r) return null;
      return fromQ(findQ(r.quiz), r.title) || (r.miniround ? fromQ(r.miniround, r.miniround.title || r.title) : null);
    }
    m = /^(m\d\d-checkpoint)/.exec(quizId);
    if (m) {
      const k = C().checkpoints && C().checkpoints[m[1]];
      if (!k) return null;
      return fromQ(findQ(k.test && k.test.questions), k.title) || (k.practical ? fromQ(k.practical, k.practical.title || k.title) : null);
    }
    return null;
  }
  /** A readable title for a saved canvas. */
  function titleFor(id, c) {
    const m = c ? (c.t != null ? { title: c.t } : expand(c)) : get(id);
    if (m && m.title) return m.title;
    const t = taskFor(id);
    if (t && t.title) return t.title;
    if (t && t.prompt) { const p = U.textOf(t.prompt); return p.length > 70 ? `${p.slice(0, 67)}…` : p; }
    const src = sourceOf(id);
    if (src) return src.label;
    return 'Sketch';
  }

  SD.canvas = Object.assign(SD.canvas || {}, {
    G, LIM, CHECKS, NOTE_FIELDS, KINDS, clock, isoNow,
    model: { blank, mkNode, expand, compact, isEmpty, nodeById, edgeBetween, typeOk, typeName, labelMax },
    geo: { nodeSize, nodeBox, anchorY, edgeLine, traceSteps, bounds, freeSpot, labelSize, labelSpot, labelPlan },
    draw: { ensureStyle, nodeSvg, edgeSvg, edgeParts, drawingSvg, describe },
    exportSvg, pngBlob, palette, resolveVars, slug,
    get, put, kindOf, sourceOf, taskFor, title: titleFor,
    /** Saved canvases, newest first: [{ id, title, kind, nodes, edges, committed, updatedAt, minutes, href, from }]. */
    list() {
      const cs = data().canvases || {};
      return Object.keys(cs).filter((id) => cs[id] && typeof cs[id] === 'object').map((id) => {
        const c = cs[id];
        return {
          id, title: titleFor(id, c), kind: kindOf(id), nodes: Array.isArray(c.n) ? c.n.length : 0, edges: Array.isArray(c.e) ? c.e.length : 0,
          committed: c.committed || null, updatedAt: c.at || c.committed || null, minutes: Number(c.minutes) || 0,
          href: `#/canvas/${encodeURIComponent(id)}`, from: sourceOf(id),
        };
      }).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    },
    /** Deletes a saved canvas. */
    remove(id) {
      if (!SD.store || !(data().canvases && data().canvases[id])) return false;
      SD.store.update((d) => { delete d.canvases[id]; }, { canvas: id, removed: true });
      return true;
    },
    /** A new id for a free sketch ("sketch-…"); nothing is stored until the learner draws. */
    newId() { return `sketch-${clock.now().toString(36)}`; },
    /** Inline SVG preview of a saved canvas (or a model) that follows the theme: thumbnails and read-only views. */
    svg(idOrModel, o) {
      o = o || {};
      ensureStyle();
      const m = typeof idOrModel === 'string' ? get(idOrModel) || blank() : idOrModel && idOrModel.nodes ? idOrModel : expand(idOrModel);
      const b = bounds(m, 24);
      const label = o.label ? `${o.label}: ${describe(m)}` : `${titleFor(typeof idOrModel === 'string' ? idOrModel : '', null)}: ${describe(m)}`;
      const empty = m.nodes.length ? '' : `<text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + 4}" font-size="13" text-anchor="middle" class="d-m">Nothing drawn yet</text>`;
      // Never larger than the drawing's natural size: a two-box sketch stays small in a wide frame.
      return `<svg xmlns="${SVGNS}" class="sdd cv-thumb" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" width="100%"${o.height ? ` height="${Number(o.height)}"` : ''} style="max-width:${b.w}px;margin:0 auto" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(label.slice(0, 600))}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" class="d-bg"/>${m.nodes.length ? drawingSvg(m) : empty}</svg>`;
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
