/* dp.js · the "DP table builder" family (BRIEF A8 widget 11): 1-D tables, 2-D tables, a state
 * machine by day, bitmask and digit tables. Every view is a board: the state written in words above
 * the table, the cells filled so far, the cell just filled with arrows from the cells it read, and
 * (while the learner predicts the next cell) that cell marked "?" with arrows from the cells it will
 * read. The swap between the two layers is pure CSS (dp.css: .wg:has(.wg-ask)), so the framework is
 * unchanged. Where the problem has one, the trace ends with the reconstruction of the answer path,
 * and where it applies, with the space-reduced method (one or two rows, or two variables), which is
 * the second method of the displayed code: its last state is the last step.
 *
 * Each engine records the steps of the Java method in practice/widgets/dp/<engine>.java
 * (tools/verify-widgets.mjs checks that they match; each mirror's main also checks that the
 * space-reduced method returns the same answer as the table). Board format: docs/WIDGETS.md,
 * section "The DP table builder". */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask } = W;
  const { esc, num, rich } = W._h;

  // ================================================================ the board
  /*
   * view.board = {
   *   state: { name: "ways[i]", text: "…" } | null (not named yet),
   *   tables: [{ id, title, caption, corner, arcs, colHead: [label | { main, sub }],
   *              rows: [{ head: label | { main, sub }, cells: [text], shades: [shade], info }] }],
   *   focus: { t, cells: [[r, c], …], deps: [{ t, r, c, label }], text },   the cell just filled
   *   next:  { t, cells, deps, label }      the cell predicted next (linked by tracer().finish())
   *   path:  { t, cells: [[r, c], …] }      a reconstruction walk, drawn with arrows
   *   legend: [[shade, text]], facts: [[label, value]], note: text
   * }
   * Shades (each a pattern or border as well as a colour): base, sentinel, unused, path, kept,
   * dropped, window, best, tight. Text "" draws an empty cell (not computed yet).
   */
  const CH = 2.5, HEAD_H = 1.55, ARC_MIN = 0.9;
  const GAP_ROW = 0.3, GAP_GRID = 0.9;              // grids need room between cells for the arrowheads
  const SHADES = { base: 1, sentinel: 1, unused: 1, blocked: 1, path: 1, kept: 1, dropped: 1, window: 1, best: 1, tight: 1 };
  const r2 = v => Math.round(v * 100) / 100;
  const s10 = v => (Math.round(v * 100) / 10).toFixed(1);
  const headText = h => (h == null ? "" : typeof h === "object" ? [h.main, h.sub].filter(x => x != null && x !== "").join(" ") : String(h));
  const headHTML = h => (h != null && typeof h === "object"
    ? `<span class="dp-h-main">${esc(h.main == null || h.main === "" ? "\u00a0" : h.main)}</span><span class="dp-h-sub">${esc(h.sub == null ? "" : h.sub)}</span>`
    : `<span class="dp-h-main">${esc(h == null ? "" : h)}</span>`);

  function layout(t) {
    const rows = t.rows || [];
    const ncol = Math.max(0, ...rows.map(r => (r.cells || []).length), (t.colHead || []).length);
    let chars = 1;
    for (const r of rows) for (const x of r.cells || []) chars = Math.max(chars, String(x == null ? "" : x).length);
    for (const h of t.colHead || []) chars = Math.max(chars, ...headText(h).split(" ").map(s => s.length));
    const subs = rows.some(r => (r.subs || []).some(x => x != null && x !== ""));
    const cw = Math.max(2.5, r2(0.6 * chars + 1.15 + (subs ? 0.7 : 0)));
    let hchars = String(t.corner || "").length * 0.8;
    for (const r of rows) hchars = Math.max(hchars, headText(r.head).length);
    const hw = hchars ? Math.max(2.4, r2(0.56 * hchars + 1.1)) : 0;
    const top = t.colHead && t.colHead.length ? HEAD_H : 0;
    const gx = t.arcs ? GAP_ROW : GAP_GRID, gy = t.arcs ? GAP_ROW + 0.15 : GAP_GRID;
    const x = c => hw + (hw ? Math.max(gx, 0.4) : 0) + c * (cw + gx);
    const y = r => top + r * (CH + gy);
    const width = Math.max(2.6, x(ncol) - gx + 0.1);
    const bodyH = Math.max(CH, y(rows.length) - gy);
    return { rows, ncol, cw, hw, top, x, y, width, bodyH };
  }
  const centre = (L, r, c) => [L.x(c) + L.cw / 2, L.y(r) + CH / 2];
  /** The point where the ray from the centre of cell (r, c) towards (tx, ty) leaves the cell. */
  function edge(L, r, c, tx, ty, pad) {
    const [cx, cy] = centre(L, r, c);
    const dx = tx - cx, dy = ty - cy, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const hx = L.cw / 2 + pad, hy = CH / 2 + pad;
    const t = Math.min(ux ? hx / Math.abs(ux) : Infinity, uy ? hy / Math.abs(uy) : Infinity);
    return [cx + ux * t, cy + uy * t];
  }
  function head(x, y, ux, uy) {
    const l = 0.5, w = 0.24;
    const bx = x - ux * l, by = y - uy * l;
    return `<polygon points="${s10(x)},${s10(y)} ${s10(bx - uy * w)},${s10(by + ux * w)} ${s10(bx + uy * w)},${s10(by - ux * w)}"/>`;
  }
  /** An arrow from cell a to cell b: an arc under the row for 1-D tables, otherwise a straight line. */
  function arrow(L, t, a, b, cls, rank) {
    if (t.arcs && a[0] === b[0]) {
      const yb = L.y(a[0]) + CH + 0.06, dir = a[1] < b[1] ? 1 : -1, k = rank || 0;
      // nested arcs: a longer arc (higher rank) starts further out and ends further in, so none cross
      const x1 = L.x(a[1]) + L.cw / 2 + dir * 0.2, x2 = L.x(b[1]) + L.cw / 2 - dir * Math.max(-0.45, 0.4 - 0.32 * k);
      const depth = Math.min(ARC_MIN + 0.32 * Math.abs(b[1] - a[1]), 3.2);
      const cx = (x1 + x2) / 2, cy = yb + depth * 2;            // quadratic control point (the curve reaches depth)
      const ux = x2 - cx, uy = yb - cy, len = Math.hypot(ux, uy) || 1;
      return `<g class="${cls}"><path d="M${s10(x1)},${s10(yb)} Q${s10(cx)},${s10(cy)} ${s10(x2)},${s10(yb)}"/>${head(x2, yb, ux / len, uy / len)}</g>`;
    }
    const [bx, by] = centre(L, b[0], b[1]);
    const [ax, ay] = centre(L, a[0], a[1]);
    const [x1, y1] = edge(L, a[0], a[1], bx, by, 0.02);
    const [x2, y2] = edge(L, b[0], b[1], ax, ay, 0.1);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    return `<g class="${cls}"><line x1="${s10(x1)}" y1="${s10(y1)}" x2="${s10(x2)}" y2="${s10(y2)}"/>${head(x2, y2, (x2 - x1) / len, (y2 - y1) / len)}</g>`;
  }
  const arcDepth = (t, deps, cells) => {
    let d = 0;
    if (!t.arcs) return 0;
    for (const dep of deps || []) for (const c of cells || []) if (dep.r === c[0]) d = Math.max(d, Math.min(ARC_MIN + 0.32 * Math.abs(c[1] - dep.c), 3.2));
    return d;
  };
  const ring = (L, r, c, cls, extra) => `<span class="${cls}" style="left:${r2(L.x(c) - 0.16)}rem;top:${r2(L.y(r) - 0.16)}rem;width:${r2(L.cw + 0.32)}rem;height:${r2(CH + 0.32)}rem">${extra || ""}</span>`;

  function drawTable(t, b, ctx) {
    const L = layout(t);
    const fromB = ctx && ctx.prev && ctx.prev.view && ctx.prev.view.board;
    const prevT = fromB && (fromB.tables || []).find(x => x.id === t.id);
    const focus = b.focus && b.focus.t === t.id ? b.focus : null;
    const next = b.next && b.next.t === t.id ? b.next : null;
    const path = b.path && b.path.t === t.id ? b.path : null;
    const depth = Math.max(arcDepth(t, focus && focus.deps, focus && focus.cells), arcDepth(t, next && next.deps, next && next.cells), path && t.arcs ? 1.2 : 0);
    const H = L.bodyH + (depth ? depth + 0.35 : 0.15);
    const out = [];
    if (t.corner) out.push(`<span class="dp-corner" style="left:0;top:0;width:${L.hw}rem;height:${HEAD_H - 0.2}rem">${esc(t.corner)}</span>`);
    (t.colHead || []).forEach((h, c) => out.push(`<span class="dp-ch" style="left:${L.x(c)}rem;top:0;width:${L.cw}rem;height:${HEAD_H - 0.2}rem">${headHTML(h)}</span>`));
    L.rows.forEach((row, r) => {
      if (L.hw) out.push(`<span class="dp-rh${row.info ? " is-info" : ""}" style="left:0;top:${r2(L.y(r))}rem;width:${L.hw}rem;height:${CH}rem">${headHTML(row.head)}</span>`);
      (row.cells || []).forEach((v, c) => {
        const text = v == null ? "" : String(v);
        const shade = row.shades && row.shades[c];
        const old = prevT && prevT.rows[r] && prevT.rows[r].cells ? prevT.rows[r].cells[c] : undefined;
        const changed = !row.info && prevT && old !== undefined && String(old == null ? "" : old) !== text && text !== "";
        const cls = "dp-cell" + (row.info ? " is-info" : "") + (text === "" && !row.info ? " is-blank" : "") + (shade && SHADES[shade] ? " sh-" + shade : "") + (changed && !ctx.reduced ? " is-new" : "");
        const sub = row.subs && row.subs[c] != null && row.subs[c] !== "" ? `<span class="dp-sub">${esc(row.subs[c])}</span>` : "";
        out.push(`<span class="${cls}${sub ? " has-sub" : ""}" style="left:${r2(L.x(c))}rem;top:${r2(L.y(r))}rem;width:${L.cw}rem;height:${CH}rem">${esc(text)}${sub}</span>`);
      });
    });
    // the layers: now (focus and its arrows), next (the prediction target), path (a walk)
    let svg = "", over = "";
    const band = (bd, cls) => {
      if (!bd || bd.t !== t.id || bd.to < bd.from) return "";
      const x0 = L.x(bd.from) - 0.22, x1 = L.x(bd.to) + L.cw + 0.22, y0 = L.y(bd.r) - 0.22;
      return `<span class="dp-band ${cls}" style="left:${r2(x0)}rem;top:${r2(y0)}rem;width:${r2(x1 - x0)}rem;height:${r2(CH + 0.44)}rem"></span>`;
    };
    if (b.focus) over += band(b.focus.band, "dp-l-now");
    if (b.next) over += band(b.next.band, "dp-l-next");
    for (const e of (b.focus && b.focus.extra) || []) if (e.t === t.id) over += ring(L, e.r, e.c, "dp-mark dp-l-now");
    for (const e of (b.next && b.next.extra) || []) if (e.t === t.id) over += ring(L, e.r, e.c, "dp-mark dp-l-next");
    if (path && path.cells.length) {
      for (let k = 0; k + 1 < path.cells.length; k++) svg += arrow(L, t, path.cells[k], path.cells[k + 1], "dp-a-path");
    }
    const ranked = (deps, main) => (deps || []).filter(d => (d.t == null || d.t === t.id) && !d.ring).map(d => ({ d, span: Math.abs(d.c - main[1]) + Math.abs(d.r - main[0]) * 100 })).sort((x, y) => x.span - y.span);
    if (focus) {
      const main = focus.cells && focus.cells[0];
      if (main) ranked(focus.deps, main).forEach(({ d }, k) => { svg += arrow(L, t, [d.r, d.c], main, "dp-a-now dp-l-now", k); });
      for (const d of focus.deps || []) if (d.t == null || d.t === t.id) over += ring(L, d.r, d.c, "dp-dep dp-l-now");
      for (const c of focus.cells || []) over += ring(L, c[0], c[1], "dp-focus dp-l-now");
    }
    if (next) {
      const main = next.cells && next.cells[0];
      if (main) ranked(next.deps, main).forEach(({ d }, k) => { svg += arrow(L, t, [d.r, d.c], main, "dp-a-next dp-l-next", k); });
      for (const d of next.deps || []) if (d.t == null || d.t === t.id) over += ring(L, d.r, d.c, "dp-dep dp-l-next");
      for (const c of next.cells || []) over += ring(L, c[0], c[1], "dp-target dp-l-next", '<span class="dp-q">?</span>');
    }
    const name = t.title || t.id;
    if (!L.ncol) return `<div class="dp-table is-empty" data-table="${esc(t.id)}"><p class="wg-strip-name">${esc(name)}</p><p class="wg-empty">${esc(t.emptyText || "The table has no cells: the input is empty.")}</p></div>`;
    const headLine = `<p class="wg-strip-name">${esc(name)}${t.caption ? ` <span class="wg-strip-cap">${rich(t.caption)}</span>` : ""}</p>`;
    return `<div class="dp-table" data-table="${esc(t.id)}">${headLine}<div class="wg-scroll" data-wg-scroll="${esc(name)} table"><div class="dp-canvas" style="width:${r2(L.width)}rem;height:${r2(H)}rem">` +
      `${out.join("")}<svg class="dp-arrows" viewBox="0 0 ${s10(L.width)} ${s10(H)}" width="100%" height="100%" aria-hidden="true" focusable="false">${svg}</svg>${over}</div></div></div>`;
  }

  const LEGEND = {
    base: "base case", sentinel: "no way found yet", unused: "not used", blocked: "blocked cell", path: "on the answer path", kept: "kept by the space-reduced method",
    dropped: "not kept", window: "in reach", best: "best so far", tight: "equal to n so far"
  };
  function board(b, ctx) {
    const st = b.state;
    const stateLine = st
      ? `<p class="dp-state"><span class="dp-state-k">State</span> <code>${esc(st.name)}</code> = ${rich(st.text)}</p>`
      : `<p class="dp-state is-open"><span class="dp-state-k">State</span> <code>${esc((b.stateName || "dp"))}</code> = ? <span class="dp-state-hint">${esc(b.stateHint || "the next question asks what each cell means")}</span></p>`;
    const tables = `<div class="dp-tables">${(b.tables || []).map(t => drawTable(t, b, ctx)).join("")}</div>`;
    const used = new Set();
    for (const t of b.tables || []) for (const r of t.rows || []) for (const s of r.shades || []) if (s && SHADES[s]) used.add(s);
    if (b.path && b.path.cells && b.path.cells.length) used.add("path");
    const hasBand = !!((b.focus && b.focus.band) || (b.next && b.next.band)), hasMark = !!((b.focus && (b.focus.extra || []).length) || (b.next && (b.next.extra || []).length));
    const legendItems = (b.legend || []).filter(([s]) => used.has(s) || s === "blank" || s === "arrow" || (s === "band" && hasBand) || (s === "mark" && hasMark)).concat(Array.from(used).filter(s => !(b.legend || []).some(([x]) => x === s)).map(s => [s, LEGEND[s]]));
    const legend = legendItems.length ? `<ul class="dp-legend">${legendItems.map(([s, text]) => `<li><span class="dp-sw sw-${esc(s)}" aria-hidden="true"></span>${rich(text)}</li>`).join("")}</ul>` : "";
    const nowText = b.focus && b.focus.text ? b.focus.text : "";
    const nextText = b.next ? nextCaption(b.next) : "";
    const kicker = (b.focus && b.focus.kicker) || "Filled";
    const caps = nowText || nextText ? `<div class="dp-caps"><p class="dp-cap dp-l-now">${nowText ? `<b>${esc(kicker)}</b> ${rich(nowText)}` : ""}</p>${nextText ? `<p class="dp-cap dp-l-next"><b>Predict</b> ${rich(nextText)}</p>` : ""}</div>` : "";
    return `<div class="dp-board${b.next ? " has-next" : ""}">${stateLine}${tables}${caps}${legend}</div>`;
  }
  const codeish = t => (/[[\]()]/.test(t) ? "`" + t + "`" : t);
  function nextCaption(n) {
    const deps = (n.deps || []).filter(d => !d.ring).map(d => codeish(d.label));
    const rings = (n.deps || []).filter(d => d.ring).length;
    const list = deps.length > 2 ? deps.slice(0, -1).join(", ") + " and " + deps[deps.length - 1] : deps.join(" and ");
    return `${codeish(n.label)}${deps.length ? `: the arrows come from ${list}.` : rings ? ": the dashed cells are the ones it reads." : "."}`;
  }
  function describeBoard(b) {
    const out = [];
    out.push(b.state ? `State: ${b.state.name} = ${b.state.text}` : `State: ${b.stateName || "dp"} not named yet`);
    for (const t of b.tables || []) {
      const cols = (t.colHead || []).map(headText);
      const rows = (t.rows || []).map(r => {
        const cells = (r.cells || []).map((v, c) => `${cols[c] != null && cols[c] !== "" ? cols[c] + ": " : ""}${v === "" || v == null ? "blank" : v}${r.shades && r.shades[c] && LEGEND[r.shades[c]] ? " (" + LEGEND[r.shades[c]] + ")" : ""}`);
        return `${headText(r.head) || "row"}: ${cells.join(", ")}`;
      });
      out.push(`Table ${t.title || t.id}${t.caption ? " (" + t.caption + ")" : ""}. ${rows.join("; ")}`);
    }
    if (b.focus && b.focus.text) out.push("Just filled: " + b.focus.text);
    if (b.next) out.push("Next to predict: " + nextCaption(b.next));
    if (b.path && b.path.cells && b.path.cells.length) out.push(`Answer path through ${b.path.cells.length} cells`);
    return out.join(". ").replace(/`/g, "");
  }

  /*
   * A table wider than its box scrolls sideways (phones). After each render the box is scrolled so
   * that the cell just filled is in view, and when the learner's focus enters a question, so that
   * the cell being predicted ("?") is. Scrolling is instant, so it needs no reduced-motion case.
   */
  let scrollQueued = false, focusHook = false;
  function scrollToCell(box, el) {
    if (!el || box.scrollWidth <= box.clientWidth + 1) return;
    const r = el.getBoundingClientRect(), bx = box.getBoundingClientRect();
    box.scrollLeft = Math.max(0, Math.min(box.scrollWidth - box.clientWidth, box.scrollLeft + (r.left + r.width / 2) - (bx.left + bx.width / 2)));
  }
  function keepInView() {
    if (scrollQueued || typeof document === "undefined" || typeof queueMicrotask !== "function") return;
    scrollQueued = true;
    queueMicrotask(() => {
      scrollQueued = false;
      for (const box of document.querySelectorAll(".dp-table > .wg-scroll:not([data-dp-scrolled])")) {
        box.setAttribute("data-dp-scrolled", "");
        scrollToCell(box, box.querySelector(".dp-focus") || box.querySelector(".dp-band"));
      }
    });
    if (focusHook) return;
    focusHook = true;
    document.addEventListener("focusin", e => {
      const t = e.target, wg = t && t.closest && t.closest(".wg-ask") && t.closest(".wg");
      if (!wg || !wg.querySelector(".dp-board.has-next")) return;
      for (const box of wg.querySelectorAll(".dp-table > .wg-scroll")) scrollToCell(box, box.querySelector(".dp-target") || box.querySelector(".dp-band.dp-l-next"));
    });
  }

  W.renderer("dp", {
    render(step, ctx) {
      keepInView();
      const v = step.view || {};
      const rest = { strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout };
      return `<div class="dp">${v.board ? board(v.board, ctx) : ""}${W.parts.view(rest, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout });
      return (v.board ? describeBoard(v.board) + ". " : "") + (rest !== "." ? rest : "");
    }
  });

  // ================================================================ engine helpers
  /**
   * Wraps S.step and remembers the steps, so that finish() can give every step the cell the next
   * step fills (view.board.next): the board shows it while the learner predicts that step.
   */
  function tracer(S) {
    const list = [];
    return {
      step(subgoal, where, vars, o) { const s = S.step(subgoal, where, vars, o); list.push(s); return s; },
      finish() {
        for (let k = 0; k + 1 < list.length; k++) {
          const b = list[k].view && list[k].view.board, nb = list[k + 1].view && list[k + 1].view.board;
          const f0 = nb && nb.focus;
          if (!b || !f0 || f0.preview === false) continue;
          const f = f0.preview || f0;                     // a walk previews the cell it leaves, not the one it reaches
          const cells = f.cells || [];
          if (!cells.length && !f.band && !(f.extra && f.extra.length)) continue;
          if (!(b.tables || []).some(t => t.id === (f.t || f0.t))) continue;
          b.next = { t: f.t || f0.t, cells: cells.slice(0, 1).concat(f.all ? cells.slice(1) : []), deps: (f.deps || []).slice(), label: f.label || "", band: f.band || null, extra: (f.extra || []).slice() };
        }
      }
    };
  }
  const list = a => "[" + a.join(", ") + "]";
  const range = n => Array.from({ length: n }, (_, i) => i);
  const plural = W._h.plural;
  /** Choice options for the state question: the right sentence first in the data, shuffled by a fixed order. */
  function stateAsk(prompt, right, wrong, why, order) {
    const opts = [right].concat(wrong);
    const ord = order || [1, 0, 2, 3, 4].filter(i => i < opts.length);
    return ask.choice(prompt, ord.map(i => opts[i]), right, why);
  }
  /** A 1-D table: info rows (inputs) above one DP row; columns are indices. */
  function rowTable(id, o) {
    const cells = o.values.map((v, i) => (o.filled && !o.filled[i] ? "" : o.text ? o.text(v, i) : String(v)));
    const shades = o.values.map((v, i) => (o.shade ? o.shade(v, i) : null));
    const rows = (o.info || []).map(r => ({ head: r.head, cells: r.cells.map(String), info: true })).concat([{ head: (o.info || []).length ? o.head || id : "", cells, shades }]);
    return { id, title: o.title || id, caption: o.caption || "", arcs: true, colHead: o.colHead || range(o.values.length).map(String), rows };
  }
  /** The row index of the DP row in a rowTable (after its info rows). */
  const dpRow = o => (o.info || []).length;
  /** A 2-D table with row and column headers. */
  function gridTable(id, o) {
    const rows = o.values.map((row, r) => ({
      head: o.rowHead[r],
      cells: row.map((v, c) => (o.filled && !o.filled[r][c] ? "" : o.text ? o.text(v, r, c) : String(v))),
      shades: row.map((v, c) => (o.shade ? o.shade(v, r, c) : null)),
      subs: o.sub ? row.map((v, c) => o.sub(r, c)) : null
    }));
    return { id, title: o.title || id, caption: o.caption || "", corner: o.corner || "", colHead: o.colHead, rows };
  }
  const grid = (m, n, v) => Array.from({ length: m }, () => new Array(n).fill(v));

  // ================================================================ climb (LeetCode 70)
  W.engine("dp", "climb", {
    title: "Climbing stairs as a table: ways[i] = ways[i - 1] + ways[i - 2]",
    code: `static int climbStairs(int n) {
    int[] ways = new int[n + 1];
    ways[0] = 1;
    ways[1] = 1;
    for (int i = 2; i <= n; i++) {
        ways[i] = ways[i - 1] + ways[i - 2];
    }
    return ways[n];
}

static int climbStairsTwoVariables(int n) {
    int prev = 1;
    int cur = 1;
    for (int i = 2; i <= n; i++) {
        int next = prev + cur;
        prev = cur;
        cur = next;
    }
    return cur;
}`,
    example: { n: 5 },
    limits: { abs: 15 },
    validate: input => (input.n < 1 ? { field: "n", message: "n must be at least 1: the staircase has at least one stair." } : null),
    run(input, S) {
      const n = input.n;
      const T = tracer(S);
      const ways = new Array(n + 1).fill(0), filled = new Array(n + 1).fill(false);
      const STATE = { name: "ways[i]", text: "the number of different ways to reach step i from the bottom, climbing 1 or 2 steps at a time" };
      const tab = (o) => rowTable("ways", { values: ways, filled, caption: "one cell per step, from the bottom (0) to the top (n)", shade: (v, i) => (o && o.dropped && i < n - 1 ? "dropped" : o && o.dropped ? "kept" : i < 2 && filled[i] ? "base" : null) });
      const cell = i => [0, i];
      const dep = (i, label) => ({ t: "ways", r: 0, c: i, label: label || `ways[${i}]` });
      const bd = (o) => Object.assign({ state: o && o.open ? null : STATE, stateName: "ways[i]", tables: [tab(o)] }, o && o.board);
      S.set({ invariant: "Every filled cell `ways[j]` is final: it counts every way to reach step j." });
      T.step("Read the input", "int[] ways = new int[n + 1];", { n }, {
        invariant: "Nothing is computed yet.",
        note: `The staircase has n = ${n} ${n === 1 ? "stair" : "stairs"}. The table gets one cell for every step from 0, the bottom, to ${n}, the top.`,
        view: { board: bd({ open: true }) }
      });
      T.step("Name the state", "int[] ways = new int[n + 1];", { n, ways }, {
        ask: stateAsk("The method fills `ways` from index 0 upwards and returns `ways[n]`. Which sentence says what `ways[i]` holds?",
          "`ways[i]` = the number of ways to reach step i from the bottom",
          ["`ways[i]` = the number of ways to climb from step i to the top", "`ways[i]` = the fewest moves that reach step i"],
          "The loop builds each cell from the two cells below it and the answer is `ways[n]`, so each cell counts the ways to reach that step from the bottom. It counts, so it is not a fewest-moves table."),
        note: `Java fills a new int array with zeros. ${n + 1} cells: the blank ones are not computed yet.`,
        view: { board: bd() }
      });
      ways[0] = 1; filled[0] = true;
      T.step("Set the base cases", "ways[0] = 1;", { n, ways }, {
        ask: ask.number("How many ways are there to stand on step 0, before any move?", 1, "Exactly one: the empty climb with no moves. Every climb starts from it."),
        note: "`ways[0]` = 1: the empty climb. It makes the formula right for step 2, which can be reached by one 2-step from the bottom.",
        view: { board: bd({ board: { focus: { t: "ways", cells: [cell(0)], label: "ways[0]", text: "`ways[0]` = 1, the empty climb." } } }) }
      });
      ways[1] = 1; filled[1] = true;
      T.step("Set the base cases", "ways[1] = 1;", { n, ways }, {
        ask: ask.number("How many ways are there to reach step 1?", 1, "Only one: a single 1-step. A 2-step would overshoot."),
        note: "`ways[1]` = 1: a single 1-step. Every other cell follows from the two cells before it.",
        view: { board: bd({ board: { focus: { t: "ways", cells: [cell(1)], label: "ways[1]", text: "`ways[1]` = 1, one 1-step." } } }) }
      });
      for (let i = 2; i <= n; i++) {
        ways[i] = ways[i - 1] + ways[i - 2]; filled[i] = true;
        T.step("Fill the table", "ways[i] = ways[i - 1] + ways[i - 2];", { i, ways }, {
          ask: ask.number(`What is \`ways[${i}]\`?`, ways[i], `The last move into step ${i} is a 1-step from step ${i - 1} (${ways[i - 1]} ways) or a 2-step from step ${i - 2} (${ways[i - 2]} ways): ${ways[i - 1]} + ${ways[i - 2]} = ${ways[i]}.`),
          note: `ways[${i}] = ways[${i - 1}] + ways[${i - 2}] = ${ways[i - 1]} + ${ways[i - 2]} = ${ways[i]}.`,
          view: { board: bd({ board: { focus: { t: "ways", cells: [cell(i)], deps: [dep(i - 1), dep(i - 2)], label: `ways[${i}]`, text: `\`ways[${i}]\` = ${ways[i - 1]} + ${ways[i - 2]} = ${ways[i]}.` } } }) }
        });
      }
      T.step("Return the answer", "return ways[n];", { n, ways }, {
        ask: ask.number("What does `climbStairs` return?", ways[n], `The top is step ${n}, so the answer is \`ways[${n}]\` = ${ways[n]}.`),
        note: `There are ${ways[n]} ways to climb ${plural(n, "stair")}. The table used ${n + 1} cells.`,
        view: { board: bd({ board: { focus: { t: "ways", cells: [cell(n)], preview: false, kicker: "Answer", label: `ways[${n}]`, text: `the answer is \`ways[${n}]\` = ${ways[n]}.` } } }) }
      });
      let prev = 1, cur = 1;
      for (let i = 2; i <= n; i++) { const next = prev + cur; prev = cur; cur = next; }
      T.step("Keep only two values", "return cur;", { prev, cur }, {
        invariant: "After each pass of the loop, `prev` = ways[i − 1] and `cur` = ways[i]: each cell needs only the two before it.",
        ask: ask.number("`climbStairsTwoVariables` runs the same recurrence but keeps only two numbers. After its loop, `cur` holds `ways[n]`. What does `prev` hold?", prev, `\`prev\` is the cell before the last, \`ways[${n - 1}]\` = ${prev}.`),
        note: `The space-reduced method returns the same answer, ${cur}, with two variables instead of ${n + 1} cells: O(1) memory instead of O(n). The hatched cells are the ones it never keeps.`,
        view: { board: bd({ dropped: true, board: { focus: { t: "ways", cells: [], preview: false, kicker: "Kept", label: "prev, cur", text: `\`prev\` = ways[${n - 1}] = ${prev} and \`cur\` = ways[${n}] = ${cur}: the only cells the method keeps.` } } }) }
      });
      T.finish();
    }
  });
  // ================================================================ min-cost-climb (LeetCode 746)
  W.engine("dp", "min-cost-climb", {
    title: "Min cost climbing stairs: dp[i] = the cheapest way to stand on step i",
    code: `static int minCostClimbingStairs(int[] cost) {
    int n = cost.length;
    int[] dp = new int[n + 1];
    for (int i = 2; i <= n; i++) {
        dp[i] = Math.min(dp[i - 1] + cost[i - 1], dp[i - 2] + cost[i - 2]);
    }
    return dp[n];
}

static int minCostTwoVariables(int[] cost) {
    int prev = 0;
    int cur = 0;
    for (int i = 2; i <= cost.length; i++) {
        int next = Math.min(cur + cost[i - 1], prev + cost[i - 2]);
        prev = cur;
        cur = next;
    }
    return cur;
}`,
    example: { cost: [1, 100, 1, 1, 1, 100, 1, 1, 100, 1] },
    limits: { len: 12, abs: 999 },
    validate: input => (input.cost.length < 2 ? { field: "cost", message: "cost needs at least two steps (LeetCode 746)." } : input.cost.some(c => c < 0) ? { field: "cost", message: "Costs cannot be negative." } : null),
    run(input, S) {
      const cost = input.cost, n = cost.length;
      const T = tracer(S);
      const dp = new Array(n + 1).fill(0), filled = new Array(n + 1).fill(false);
      const STATE = { name: "dp[i]", text: "the least total cost to stand on step i (step n is the top); paying `cost[j]` lets you leave step j" };
      const info = [{ head: "cost", cells: cost.map(String).concat(["top"]) }];
      const tab = o => rowTable("dp", { values: dp, filled, info, head: "dp", colHead: range(n + 1).map(String), caption: "one cell per step; the top is step n",
        shade: (v, i) => (o && o.dropped ? (i >= n - 1 ? "kept" : "dropped") : i < 2 && filled[i] ? "base" : null) });
      const R = dpRow({ info });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[i]", tables: [tab(o)] }, o && o.board);
      const dep = (j, label) => ({ t: "dp", r: R, c: j, label: label || `dp[${j}]` });
      S.set({ invariant: "Every filled cell `dp[j]` is final: the cheapest total cost of any climb that ends on step j." });
      T.step("Read the input", "int n = cost.length;", { n }, {
        invariant: "Nothing is computed yet.",
        note: `${n} steps with a cost each, and the top above step ${n - 1}. Paying a step's cost lets you climb 1 or 2 steps from it.`,
        view: { board: bd({ open: true }) }
      });
      filled[0] = filled[1] = true;
      T.step("Name the state", "int[] dp = new int[n + 1];", { n, dp }, {
        ask: stateAsk("The method reads `dp[i - 1]` and `dp[i - 2]` to fill `dp[i]` and returns `dp[n]`. Which sentence says what `dp[i]` holds?",
          "`dp[i]` = the least total cost to stand on step i",
          ["`dp[i]` = the cost of step i", "`dp[i]` = the least cost to climb from step i to the top"],
          "Each cell is built from the two cells below it and the answer is the top cell, `dp[n]`: so `dp[i]` is the cheapest way to arrive at step i."),
        note: "`dp[0]` and `dp[1]` stay 0: the climb may start on step 0 or on step 1 for free. The blank cells are not computed yet.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[R, 0], [R, 1]], all: true, label: "dp[0], dp[1]", text: "`dp[0]` = `dp[1]` = 0: either start is free." } } }) }
      });
      for (let i = 2; i <= n; i++) {
        const one = dp[i - 1] + cost[i - 1], two = dp[i - 2] + cost[i - 2];
        dp[i] = Math.min(one, two); filled[i] = true;
        const where = i === n ? "the top" : `step ${i}`;
        T.step("Fill the table", "dp[i] = Math.min(dp[i - 1] + cost[i - 1], dp[i - 2] + cost[i - 2]);", { i, dp }, {
          ask: ask.number(`What is \`dp[${i}]\`, the cheapest way to stand on ${where}?`, dp[i], `From step ${i - 1}: ${dp[i - 1]} + ${cost[i - 1]} = ${one}. From step ${i - 2}: ${dp[i - 2]} + ${cost[i - 2]} = ${two}. The smaller is ${dp[i]}.`),
          note: `dp[${i}] = min(dp[${i - 1}] + cost[${i - 1}], dp[${i - 2}] + cost[${i - 2}]) = min(${one}, ${two}) = ${dp[i]}.`,
          view: { board: bd({ board: { focus: { t: "dp", cells: [[R, i]], deps: [dep(i - 1), dep(i - 2)], label: `dp[${i}]`, text: `\`dp[${i}]\` = min(${dp[i - 1]} + ${cost[i - 1]}, ${dp[i - 2]} + ${cost[i - 2]}) = ${dp[i]}.` } } }) }
        });
      }
      T.step("Return the answer", "return dp[n];", { n, dp }, {
        ask: ask.number("What does `minCostClimbingStairs` return?", dp[n], `The top is step ${n}, so the answer is \`dp[${n}]\` = ${dp[n]}.`),
        note: `The cheapest climb to the top costs ${dp[n]}.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[R, n]], preview: false, kicker: "Answer", label: `dp[${n}]`, text: `the answer is \`dp[${n}]\` = ${dp[n]}.` } } }) }
      });
      let prev = 0, cur = 0;
      for (let i = 2; i <= n; i++) { const next = Math.min(cur + cost[i - 1], prev + cost[i - 2]); prev = cur; cur = next; }
      T.step("Keep only two values", "return cur;", { prev, cur }, {
        invariant: "Before step i is computed, `prev` = dp[i − 2] and `cur` = dp[i − 1].",
        ask: ask.number("`minCostTwoVariables` keeps only `prev` and `cur`. After its loop, `cur` = `dp[n]`. What is `prev`?", prev, `\`prev\` is \`dp[${n - 1}]\` = ${prev}.`),
        note: `Each cell reads only the two cells before it, so two variables give the same answer, ${cur}: O(1) memory instead of O(n). The hatched cells are never kept.`,
        view: { board: bd({ dropped: true, board: { focus: { t: "dp", cells: [], preview: false, kicker: "Kept", label: "prev, cur", text: `\`prev\` = dp[${n - 1}] = ${prev} and \`cur\` = dp[${n}] = ${cur}.` } } }) }
      });
      T.finish();
    }
  });

  // ================================================================ house-robber (LeetCode 198)
  W.engine("dp", "house-robber", {
    title: "House robber: best[i] = max(best[i - 1], best[i - 2] + nums[i])",
    code: `static int rob(int[] nums) {
    int n = nums.length;
    int[] best = new int[n];
    best[0] = nums[0];
    if (n == 1) {
        return best[0];
    }
    best[1] = Math.max(nums[0], nums[1]);
    for (int i = 2; i < n; i++) {
        int take = best[i - 2] + nums[i];
        int skip = best[i - 1];
        best[i] = Math.max(take, skip);
    }
    return best[n - 1];
}

static int robTwoVariables(int[] nums) {
    int prev = 0;
    int cur = 0;
    for (int x : nums) {
        int next = Math.max(cur, prev + x);
        prev = cur;
        cur = next;
    }
    return cur;
}`,
    example: { nums: [2, 7, 9, 3, 1] },
    limits: { len: 12, abs: 400 },
    validate: input => (!input.nums.length ? { field: "nums", message: "There must be at least one house (LeetCode 198)." } : input.nums.some(x => x < 0) ? { field: "nums", message: "Amounts of money cannot be negative." } : null),
    run(input, S) {
      const nums = input.nums, n = nums.length;
      const T = tracer(S);
      const best = new Array(n).fill(0), filled = new Array(n).fill(false);
      const STATE = { name: "best[i]", text: "the most money from houses 0 to i, never robbing two neighbours" };
      const info = [{ head: "nums", cells: nums.map(String) }];
      const R = dpRow({ info });
      const tab = o => rowTable("best", { values: best, filled, info, head: "best", caption: "one cell per house",
        shade: (v, i) => (o && o.dropped ? (i >= n - 2 ? "kept" : "dropped") : i < 2 && filled[i] ? "base" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "best[i]", tables: [tab(o)] }, o && o.board);
      const dep = (j, label) => ({ t: "best", r: R, c: j, label: label || `best[${j}]` });
      S.set({ invariant: "Every filled cell `best[j]` is final: the most money from houses 0 to j with no two neighbours robbed." });
      T.step("Read the input", "int n = nums.length;", { n }, {
        invariant: "Nothing is computed yet.",
        note: `${plural(n, "house")} in a row. Robbing two neighbours sets off the alarm.`,
        view: { board: bd({ open: true }) }
      });
      T.step("Name the state", "int[] best = new int[n];", { n, best }, {
        ask: stateAsk("The method returns `best[n - 1]`, and `best[i]` is the larger of `take` and `skip`. Which sentence says what `best[i]` holds?",
          "`best[i]` = the most money from houses 0 to i, with no two neighbours robbed",
          ["`best[i]` = the most money when house i itself is robbed", "`best[i]` = the money in house i"],
          "`best[i]` may skip house i (the `skip` option), so it is the best over the whole prefix 0 to i, not only the plans that rob house i."),
        note: "One cell per house. The blank cells are not computed yet.",
        view: { board: bd() }
      });
      best[0] = nums[0]; filled[0] = true;
      T.step("Set the base cases", "best[0] = nums[0];", { n, best }, {
        ask: ask.number("With only house 0, what is the most money?", best[0], `Rob it: ${nums[0]}.`),
        note: `best[0] = nums[0] = ${nums[0]}.`,
        view: { board: bd({ board: { focus: { t: "best", cells: [[R, 0]], deps: [], label: "best[0]", text: `\`best[0]\` = ${nums[0]}.` } } }) }
      });
      if (n === 1) {
        T.step("Return the answer", "return best[0];", { n, best }, {
          ask: ask.number("There is only one house. What does `rob` return?", best[0]),
          note: `The only plan is to rob house 0: ${best[0]}.`,
          view: { board: bd({ board: { focus: { t: "best", cells: [[R, 0]], preview: false, kicker: "Answer", label: "best[0]", text: `the answer is \`best[0]\` = ${best[0]}.` } } }) }
        });
      } else {
        best[1] = Math.max(nums[0], nums[1]); filled[1] = true;
        T.step("Set the base cases", "best[1] = Math.max(nums[0], nums[1]);", { n, best }, {
          ask: ask.number("With houses 0 and 1 only (neighbours), what is the most money?", best[1], `Only one of them can be robbed: max(${nums[0]}, ${nums[1]}) = ${best[1]}.`),
          note: `best[1] = max(${nums[0]}, ${nums[1]}) = ${best[1]}.`,
          view: { board: bd({ board: { focus: { t: "best", cells: [[R, 1]], deps: [], label: "best[1]", text: `\`best[1]\` = max(${nums[0]}, ${nums[1]}) = ${best[1]}.` } } }) }
        });
        for (let i = 2; i < n; i++) {
          const take = best[i - 2] + nums[i], skip = best[i - 1];
          best[i] = Math.max(take, skip); filled[i] = true;
          T.step("Fill the table", "best[i] = Math.max(take, skip);", { i, take, skip, best }, {
            ask: ask.number(`House ${i} holds ${nums[i]}. What is \`best[${i}]\`?`, best[i], `Rob it: take = best[${i - 2}] + ${nums[i]} = ${take}. Skip it: skip = best[${i - 1}] = ${skip}. The larger is ${best[i]}.`),
            note: `take = ${take}, skip = ${skip}: best[${i}] = ${best[i]}${take > skip ? ", robbing house " + i : take === skip ? " either way" : ", skipping house " + i}.`,
            view: { board: bd({ board: { focus: { t: "best", cells: [[R, i]], deps: [dep(i - 1, `best[${i - 1}]`), dep(i - 2, `best[${i - 2}]`)], label: `best[${i}]`, text: `take = ${best[i - 2]} + ${nums[i]} = ${take}, skip = ${skip}: \`best[${i}]\` = ${best[i]}.` } } }) }
          });
        }
        T.step("Return the answer", "return best[n - 1];", { n, best }, {
          ask: ask.number("What does `rob` return?", best[n - 1], `The whole street is houses 0 to ${n - 1}: \`best[${n - 1}]\` = ${best[n - 1]}.`),
          note: `The most money without robbing two neighbours is ${best[n - 1]}.`,
          view: { board: bd({ board: { focus: { t: "best", cells: [[R, n - 1]], preview: false, kicker: "Answer", label: `best[${n - 1}]`, text: `the answer is \`best[${n - 1}]\` = ${best[n - 1]}.` } } }) }
        });
      }
      let prev = 0, cur = 0;
      for (const x of nums) { const next = Math.max(cur, prev + x); prev = cur; cur = next; }
      T.step("Keep only two values", "return cur;", { prev, cur }, {
        invariant: "Before house x, `cur` = the best for the houses before it and `prev` = the best without the last of them.",
        ask: ask.number("`robTwoVariables` keeps only `prev` and `cur`. After its loop, `cur` = `best[n - 1]`. What is `prev`?", prev, n > 1 ? `\`prev\` is \`best[${n - 2}]\` = ${prev}.` : "With one house, `prev` is still 0: there is no house before it."),
        note: `Each cell reads only the two cells before it, so two variables give the same answer, ${cur}: O(1) memory instead of O(n).`,
        view: { board: bd({ dropped: true, board: { focus: { t: "best", cells: [], preview: false, kicker: "Kept", label: "prev, cur", text: n > 1 ? `\`prev\` = best[${n - 2}] = ${prev} and \`cur\` = best[${n - 1}] = ${cur}.` : `\`cur\` = best[0] = ${cur}.` } } }) }
      });
      T.finish();
    }
  });

  // ================================================================ kadane (LeetCode 53)
  W.engine("dp", "kadane", {
    title: "Kadane's algorithm as DP: the best subarray that ends here",
    code: `static int maxSubArray(int[] nums) {
    int cur = nums[0];
    int best = nums[0];
    for (int i = 1; i < nums.length; i++) {
        cur = Math.max(nums[i], cur + nums[i]);
        best = Math.max(best, cur);
    }
    return best;
}`,
    example: { nums: [-2, 1, -3, 4, -1, 2, 1, -5] },
    limits: { len: 12, abs: 99 },
    validate: input => (!input.nums.length ? { field: "nums", message: "nums needs at least one number (LeetCode 53)." } : null),
    run(input, S) {
      const nums = input.nums, n = nums.length;
      const T = tracer(S);
      const hist = new Array(n).fill(0), filled = new Array(n).fill(false);
      let bestAt = -1;
      const STATE = { name: "cur", text: "after index i, the largest sum of a subarray that ends exactly at index i (the row shows it for every i so far)" };
      const info = [{ head: "nums", cells: nums.map(String) }];
      const R = dpRow({ info });
      const tab = () => rowTable("cur", { values: hist, filled, info, head: "cur", caption: "cur at each index: the best sum ending there",
        shade: (v, i) => (i === bestAt ? "best" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "cur", tables: [tab()], legend: [["best", "where `best` was reached"]] }, o && o.board);
      const facts = (cur, best) => [["cur", cur == null ? "-" : num(cur)], ["best", best == null ? "-" : num(best)]];
      S.set({ invariant: "After index i, `cur` is the largest sum of a subarray ending at i, and `best` the largest sum of any subarray of nums[0..i]." });
      T.step("Read the input", "int cur = nums[0];", {}, {
        invariant: "Nothing is computed yet.",
        note: `${plural(n, "number")}. A subarray is a run of neighbours; the method looks for the run with the largest sum.`,
        view: { board: bd({ open: true }), facts: facts(null, null) }
      });
      let cur = nums[0];
      hist[0] = cur; filled[0] = true;
      T.step("Name the state", "int cur = nums[0];", { cur }, {
        ask: stateAsk("`cur` starts as `nums[0]`; later `cur = Math.max(nums[i], cur + nums[i])`. Which sentence says what `cur` holds after index i?",
          "the largest sum of a subarray that ends exactly at index i",
          ["the largest sum of any subarray of nums[0..i]", "the sum of nums[0..i]"],
          "`cur` either extends the run that ends at i − 1 or starts fresh at i, so it always ends at i. The best over all ends is kept separately in `best`."),
        note: `The only subarray that ends at index 0 is [${nums[0]}], so cur = ${cur}.`,
        view: { board: bd({ board: { focus: { t: "cur", cells: [[R, 0]], label: "cur at 0", text: `cur = nums[0] = ${cur}.` } } }), facts: facts(cur, null) }
      });
      let best = nums[0];
      bestAt = 0;
      T.step("Start at index 0", "int best = nums[0];", { cur, best }, {
        ask: ask.number("What is `best` after this line?", best, "So far only one subarray exists, [nums[0]]."),
        note: `best = ${best}.`,
        view: { board: bd({ board: { focus: { t: "cur", cells: [[R, 0]], label: "cur at 0", text: `best = ${best}.` } } }), facts: facts(cur, best) }
      });
      const opts = ["`best` keeps its value", "`best` becomes `cur`"];
      for (let i = 1; i < n; i++) {
        const ext = cur + nums[i];
        const was = cur;
        cur = Math.max(nums[i], ext);
        hist[i] = cur; filled[i] = true;
        T.step("Extend or start fresh", "cur = Math.max(nums[i], cur + nums[i]);", { i, cur, best }, {
          ask: ask.number(`\`nums[${i}]\` = ${num(nums[i])}. What is \`cur\`, the best sum of a subarray ending at index ${i}?`, cur, `Start fresh: ${num(nums[i])}. Extend the run ending at ${i - 1}: ${num(was)} + ${num(nums[i])} = ${num(ext)}. The larger is ${num(cur)}.`),
          note: ext >= nums[i] ? `Extending wins: ${num(was)} + ${num(nums[i])} = ${num(ext)}.` : `Starting fresh wins: the run ending at ${i - 1} has a negative sum (${num(was)}), so it only drags nums[${i}] down.`,
          view: { board: bd({ board: { focus: { t: "cur", cells: [[R, i]], deps: [{ t: "cur", r: R, c: i - 1, label: "cur at " + (i - 1) }, { t: "cur", r: R - 1, c: i, label: `nums[${i}]` }], label: `cur at ${i}`, text: `cur = max(${num(nums[i])}, ${num(was)} + ${num(nums[i])}) = ${num(cur)}.` } } }), facts: facts(cur, best) }
        });
        const old = best;
        best = Math.max(best, cur);
        if (best !== old) bestAt = i;
        T.step("Keep the best", "best = Math.max(best, cur);", { i, cur, best }, {
          ask: ask.choice(`\`cur\` = ${num(cur)} and \`best\` = ${num(old)}. What does this line do?`, opts, best !== old ? opts[1] : opts[0], best !== old ? `${num(cur)} is larger than ${num(old)}.` : `${num(cur)} is not larger than ${num(old)}.`),
          note: best !== old ? `A new best: the subarray ending at index ${i} sums to ${num(best)}.` : `best stays ${num(best)}.`,
          view: { board: bd({ board: { focus: { t: "cur", cells: [[R, i]], label: `cur at ${i}`, text: `best = max(${num(old)}, ${num(cur)}) = ${num(best)}.` } } }), facts: facts(cur, best) }
        });
      }
      T.step("Return the answer", "return best;", { cur, best }, {
        ask: ask.number("What does `maxSubArray` return?", best, "`best` is the largest of all the `cur` values: the best subarray may end anywhere."),
        note: `The largest subarray sum is ${num(best)}. The code never stores the whole row: each \`cur\` reads only the one before it, so one variable is enough (the row is drawn for the explanation).`,
        view: { board: bd({ board: { focus: { t: "cur", cells: [[R, bestAt]], preview: false, kicker: "Answer", label: "best", text: `the answer is best = ${num(best)}, reached at index ${bestAt}.` } } }), facts: facts(cur, best) }
      });
      T.finish();
    }
  });

  // ================================================================ coin-change (LeetCode 322)
  W.engine("dp", "coin-change", {
    title: "Coin change: the fewest coins for every amount",
    code: `static int coinChange(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, amount + 1);
    dp[0] = 0;
    for (int a = 1; a <= amount; a++) {
        for (int c : coins) {
            if (c <= a) {
                dp[a] = Math.min(dp[a], dp[a - c] + 1);
            }
        }
    }
    return dp[amount] > amount ? -1 : dp[amount];
}`,
    example: { coins: [1, 3, 4], amount: 6 },
    limits: { len: 4, abs: 12 },
    validate: input => (input.amount < 0 ? { field: "amount", message: "amount cannot be negative." } : input.coins.some(c => c < 1) ? { field: "coins", message: "Every coin must be worth at least 1." } : !input.coins.length ? { field: "coins", message: "Give at least one coin." } : null),
    run(input, S) {
      const coins = input.coins, amount = input.amount;
      const T = tracer(S);
      const INF = amount + 1;
      const dp = new Array(amount + 1).fill(0);
      let state = "zero";                                        // zero → filled with the sentinel → dp[0] set
      const STATE = { name: "dp[a]", text: "the fewest coins that add up to exactly a, using each coin as often as you like" };
      const tab = () => rowTable("dp", { values: dp, filled: dp.map(() => state !== "zero"), head: "dp", caption: `amounts 0 to ${amount}; ${INF} = amount + 1 means no way found yet`,
        text: v => String(v), shade: (v, a) => (state !== "zero" && v === INF ? "sentinel" : a === 0 && state === "set" ? "base" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[a]", tables: [tab()], legend: [["sentinel", `${INF} = amount + 1: no way found yet`]] }, o && o.board);
      const facts = [["coins", list(coins)], ["amount", amount]];
      S.set({ invariant: "For every amount below a, `dp` is final; `dp[a]` is the best over the coins tried so far." });
      T.step("Read the input", "int[] dp = new int[amount + 1];", { coins, amount }, {
        invariant: "Nothing is computed yet.",
        note: `Coins ${list(coins)}, each usable any number of times, and the amount ${amount}.`,
        view: { board: bd({ open: true }), facts }
      });
      T.step("Name the state", "int[] dp = new int[amount + 1];", { amount, dp }, {
        ask: stateAsk("The method returns `dp[amount]` and updates `dp[a]` from `dp[a - c] + 1`. Which sentence says what `dp[a]` holds?",
          "`dp[a]` = the fewest coins that add up to exactly a",
          ["`dp[a]` = the number of ways to make a", "`dp[a]` = the fewest coins that add up to at most a"],
          "`dp[a - c] + 1` adds one coin c to a best way of making a − c, and the minimum keeps the fewest: so `dp[a]` counts coins for exactly a. Counting the ways would add, not take a minimum (that is LeetCode 518)."),
        note: `${amount + 1} cells, one per amount from 0 to ${amount}, all 0 for now.`,
        view: { board: bd(), facts }
      });
      dp.fill(INF); state = "fill";
      T.step("Mark every amount unreached", "Arrays.fill(dp, amount + 1);", { amount, dp }, {
        ask: ask.number("What value does every cell hold after `Arrays.fill`?", INF, `amount + 1 = ${INF}: more coins than any real answer needs (every coin is worth at least 1), so it works as "no way found yet" and \`+ 1\` cannot overflow.`),
        note: `Every cell is ${INF}, which no real answer reaches.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: range(amount + 1).map(a => [0, a]), all: true, label: "every cell", text: `every cell is ${INF}.` } } }), facts }
      });
      dp[0] = 0; state = "set";
      T.step("Set the base case", "dp[0] = 0;", { amount, dp }, {
        ask: ask.number("How many coins make the amount 0?", 0, "None: the empty set of coins."),
        note: "dp[0] = 0: no coins. Every other amount is built from a smaller one by adding one coin.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[0, 0]], label: "dp[0]", text: "`dp[0]` = 0." } } }), facts }
      });
      for (let a = 1; a <= amount; a++) {
        for (const c of coins) {
          if (c <= a) {
            const before = dp[a], cand = dp[a - c] + 1;
            dp[a] = Math.min(dp[a], cand);
            const fromInf = dp[a - c] === INF;
            T.step("Try each coin as the last one", "dp[a] = Math.min(dp[a], dp[a - c] + 1);", { a, c, dp }, {
              ask: ask.number(`Amount a = ${a}, last coin c = ${c}. What is \`dp[${a}]\` after this line?`, dp[a], fromInf ? `\`dp[${a - c}]\` is ${INF} (unreached), so ${cand} cannot beat ${before}: \`dp[${a}]\` stays ${dp[a]}.` : `\`dp[${a - c}] + 1\` = ${dp[a - c]} + 1 = ${cand}, against ${before} so far: the smaller is ${dp[a]}.`),
              note: cand < before ? `Coin ${c} on top of a best way to make ${a - c} gives ${cand} ${cand === 1 ? "coin" : "coins"}: better than ${before === INF ? "nothing" : before}.` : `Coin ${c} gives ${cand}, no better than ${before}.`,
              view: { board: bd({ board: { focus: { t: "dp", cells: [[0, a]], deps: [{ t: "dp", r: 0, c: a - c, label: `dp[${a - c}]` }], label: `dp[${a}]`, text: `coin ${c}: min(${before}, dp[${a - c}] + 1 = ${cand}) = ${dp[a]}.` } } }), facts: facts.concat([["a", a], ["c", c]]) }
            });
          }
        }
      }
      const ans = dp[amount] > amount ? -1 : dp[amount];
      T.step("Return the answer", "return dp[amount] > amount ? -1 : dp[amount];", { amount, dp }, {
        ask: ask.number("What does `coinChange` return?", ans, ans < 0 ? `\`dp[${amount}]\` is still ${INF}: no combination of the coins makes ${amount}, so the method returns −1.` : `\`dp[${amount}]\` = ${ans}.`),
        note: ans < 0 ? `The amount ${amount} cannot be made from ${list(coins)}.` : `${amount} needs ${plural(ans, "coin")}. The table is one row already, so there is nothing to reduce; looping over amounts outside and coins inside lets a coin repeat (the unbounded case).`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[0, amount]], label: `dp[${amount}]`, text: ans < 0 ? `\`dp[${amount}]\` = ${INF}: unreachable, return −1.` : `the answer is \`dp[${amount}]\` = ${ans}.` } } }), facts }
      });
      T.finish();
    }
  });

  // ================================================================ two strings: shared parts
  const lettersOnly = input => {
    for (const f of ["a", "b"]) if (!/^[A-Za-z0-9]*$/.test(input[f])) return { field: f, message: `${f} may contain only letters and digits (no spaces).` };
    return null;
  };
  const prefixHeads = s => [{ main: "", sub: "0" }].concat(Array.from(s, (ch, k) => ({ main: ch, sub: String(k + 1) })));
  const q = ch => `'${ch}'`;
  const onPath = (path, r, c) => path.some(p => p[0] === r && p[1] === c);

  // ================================================================ lcs (LeetCode 1143)
  W.engine("dp", "lcs", {
    title: "Longest common subsequence: fill the table, then walk back",
    code: `static String longestCommonSubsequence(String a, String b) {
    int n = a.length(), m = b.length();
    int[][] dp = new int[n + 1][m + 1];
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= m; j++) {
            boolean match = a.charAt(i - 1) == b.charAt(j - 1);
            if (match) {
                dp[i][j] = dp[i - 1][j - 1] + 1;
            } else {
                dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
    }
    StringBuilder out = new StringBuilder();
    int i = n, j = m;
    while (i > 0 && j > 0) {
        if (a.charAt(i - 1) == b.charAt(j - 1)) {
            out.insert(0, a.charAt(i - 1));
            i--;
            j--;
        } else if (dp[i - 1][j] >= dp[i][j - 1]) {
            i--;
        } else {
            j--;
        }
    }
    return out.toString();
}

static int lcsTwoRows(String a, String b) {
    int m = b.length();
    int[] prev = new int[m + 1];
    int[] cur = new int[m + 1];
    for (int i = 1; i <= a.length(); i++) {
        for (int j = 1; j <= m; j++) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) {
                cur[j] = prev[j - 1] + 1;
            } else {
                cur[j] = Math.max(prev[j], cur[j - 1]);
            }
        }
        int[] t = prev;
        prev = cur;
        cur = t;
    }
    return prev[m];
}`,
    example: { a: "abcde", b: "ace" },
    limits: { str: 6 },
    validate: lettersOnly,
    run(input, S) {
      const a = input.a, b = input.b, n = a.length, m = b.length;
      const T = tracer(S);
      const dp = grid(n + 1, m + 1, 0), filled = grid(n + 1, m + 1, false);
      const path = [];
      const STATE = { name: "dp[i][j]", text: "the length of a longest common subsequence of the first i letters of `a` and the first j letters of `b`" };
      const rowHead = prefixHeads(a), colHead = prefixHeads(b);
      const tab = o => gridTable("dp", { values: dp, filled, rowHead, colHead, caption: "rows: the first i letters of a; columns: the first j letters of b",
        shade: (v, r, c) => (o && o.dropped ? (r >= n - 1 ? "kept" : "dropped") : onPath(path, r, c) ? "path" : (r === 0 || c === 0) && filled[r][c] ? "base" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[i][j]", tables: [tab(o)], path: path.length > 1 && !(o && o.dropped) ? { t: "dp", cells: path.slice() } : null }, o && o.board);
      const D = (r, c, label) => ({ t: "dp", r, c, label: label || `dp[${r}][${c}]` });
      const facts = extra => [["a", `"${a}"`], ["b", `"${b}"`]].concat(extra || []);
      S.set({ invariant: "When cell (i, j) is filled, the cells above it, to its left and diagonally above-left already hold their final values." });
      T.step("Read the input", "int n = a.length(), m = b.length();", { n, m }, {
        invariant: "Nothing is computed yet.",
        note: `a = "${a}" has ${plural(n, "letter")} and b = "${b}" has ${plural(m, "letter")}. A subsequence keeps letters in order but may skip some.`,
        view: { board: bd({ open: true }), facts: facts() }
      });
      for (let r = 0; r <= n; r++) filled[r][0] = true;
      for (let c = 0; c <= m; c++) filled[0][c] = true;
      T.step("Name the state", "int[][] dp = new int[n + 1][m + 1];", { n, m, dp }, {
        ask: stateAsk("The table has n + 1 rows and m + 1 columns, and the method fills `dp[i][j]` from the cells above and to the left. Which sentence says what `dp[i][j]` holds?",
          "`dp[i][j]` = the LCS length of the first i letters of `a` and the first j letters of `b`",
          ["`dp[i][j]` = 1 when `a[i]` equals `b[j]`, otherwise 0", "`dp[i][j]` = the LCS length of `a` from index i and `b` from index j"],
          "Row 0 and column 0 stand for empty prefixes, and the answer is the corner `dp[n][m]`: so each cell is about the prefixes a[0..i) and b[0..j)."),
        note: "Row 0 and column 0 stay 0: an empty prefix has nothing in common with anything.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[0, 0]], label: "row 0 and column 0", text: "row 0 and column 0 are 0, the empty prefixes." } } }), facts: facts() }
      });
      for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= m; j++) {
          const match = a[i - 1] === b[j - 1];
          const up = dp[i - 1][j], left = dp[i][j - 1], diag = dp[i - 1][j - 1];
          dp[i][j] = match ? diag + 1 : Math.max(up, left);
          filled[i][j] = true;
          const prompt = `\`a[${i - 1}]\` = ${q(a[i - 1])} and \`b[${j - 1}]\` = ${q(b[j - 1])}. What is \`dp[${i}][${j}]\`?`;
          T.step("Fill the table", match ? "dp[i][j] = dp[i - 1][j - 1] + 1;" : "dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);", { i, j, match, dp }, {
            ask: ask.number(prompt, dp[i][j], match ? `The letters match, so they pair up: the diagonal plus one, ${diag} + 1 = ${dp[i][j]}.` : `The letters differ, so one of them is left out: the larger of up (${up}) and left (${left}) is ${dp[i][j]}.`),
            note: match ? `${q(a[i - 1])} = ${q(b[j - 1])}: dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${dp[i][j]}.` : `${q(a[i - 1])} and ${q(b[j - 1])} differ: dp[${i}][${j}] = max(dp[${i - 1}][${j}], dp[${i}][${j - 1}]) = max(${up}, ${left}) = ${dp[i][j]}.`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], deps: match ? [D(i - 1, j - 1)] : [D(i - 1, j), D(i, j - 1)], label: `dp[${i}][${j}]`,
              preview: { cells: [[i, j]], deps: [D(i - 1, j - 1), D(i - 1, j), D(i, j - 1)], label: `dp[${i}][${j}]` },
              text: match ? `${q(a[i - 1])} = ${q(b[j - 1])}: diagonal ${diag} + 1 = ${dp[i][j]}.` : `${q(a[i - 1])} and ${q(b[j - 1])} differ: max(up ${up}, left ${left}) = ${dp[i][j]}.` } } }), facts: facts() }
          });
        }
      }
      let out = "";
      let i = n, j = m;
      path.push([i, j]);
      T.step("Walk back from the corner", "int i = n, j = m;", { i, j, out, dp }, {
        ask: ask.number("The walk back starts at the corner, `dp[n][m]`. How long is the longest common subsequence?", dp[n][m], `The corner covers both whole strings: \`dp[${n}][${m}]\` = ${dp[n][m]}.`),
        note: `The walk retraces the choices: a diagonal step keeps a matching letter, up or left drops a letter. It collects ${plural(dp[n][m], "letter")}.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], preview: false, kicker: "Walk", label: `dp[${n}][${m}]`, text: `the walk starts at dp[${n}][${m}] = ${dp[n][m]}.` } } }), facts: facts([["out", `"${out}"`]]) }
      });
      const OPTS = ["diagonal: keep the letter", "up: `i--`", "left: `j--`"];
      while (i > 0 && j > 0) {
        const fi = i, fj = j, la = a[i - 1], lb = b[j - 1];
        const prompt = `The walk is at (${fi}, ${fj}): \`a[${fi - 1}]\` = ${q(la)} and \`b[${fj - 1}]\` = ${q(lb)}. Which way does it go?`;
        const pv = { cells: [[fi, fj]], deps: [D(fi - 1, fj - 1), D(fi - 1, fj), D(fi, fj - 1)], label: `the move from (${fi}, ${fj})` };
        let where, answer, why, text;
        if (la === lb) {
          out = la + out; i--; j--;
          where = ["j--;", 1]; answer = OPTS[0];
          why = `The letters match, so ${q(la)} is in the LCS: keep it and move diagonally.`;
          text = `${q(la)} matches: keep it, out = "${out}".`;
        } else if (dp[i - 1][j] >= dp[i][j - 1]) {
          i--;
          where = ["i--;", 2]; answer = OPTS[1];
          why = `The letters differ, and up (${dp[fi - 1][fj]}) >= left (${dp[fi][fj - 1]}): drop ${q(la)}. On a tie the code goes up.`;
          text = `${q(la)} and ${q(lb)} differ; up ${dp[fi - 1][fj]} >= left ${dp[fi][fj - 1]}: drop ${q(la)}.`;
        } else {
          j--;
          where = ["j--;", 2]; answer = OPTS[2];
          why = `The letters differ, and left (${dp[fi][fj - 1]}) > up (${dp[fi - 1][fj]}): drop ${q(lb)}.`;
          text = `${q(la)} and ${q(lb)} differ; left ${dp[fi][fj - 1]} > up ${dp[fi - 1][fj]}: drop ${q(lb)}.`;
        }
        path.push([i, j]);
        T.step("Walk back from the corner", where, { i, j, out, dp }, {
          ask: ask.choice(prompt, OPTS, answer, why),
          note: la === lb ? `${q(la)} goes to the front of out: "${out}".` : `The walk moves to (${i}, ${j}); the LCS keeps its length there.`,
          view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], preview: pv, kicker: "Walk", label: `dp[${i}][${j}]`, text } } }), facts: facts([["out", `"${out}"`]]) }
        });
      }
      T.step("Return the answer", "return out.toString();", { i, j, out, dp }, {
        ask: out.length ? ask.text("The walk has reached row 0 or column 0. What string does the method return?", out, `The letters kept on the diagonal steps, in order: "${out}".`, { exact: true }) : ask.number("The walk has reached row 0 or column 0. How many letters does the returned string have?", 0, "The strings have no letter in common."),
        note: out.length ? `"${out}" is a longest common subsequence: ${plural(out.length, "letter")}, as \`dp[${n}][${m}]\` promised. Other LCSs of the same length may exist; the tie rule picks this one.` : "The answer is the empty string.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], preview: false, kicker: "Walk", label: "the end of the walk", text: `the walk ends at (${i}, ${j}): out = "${out}".` } } }), facts: facts([["out", `"${out}"`]]) }
      });
      const prev = n >= 1 ? dp[n].slice() : new Array(m + 1).fill(0), cur = n >= 1 ? dp[n - 1].slice() : new Array(m + 1).fill(0);
      T.step("Keep only two rows", "return prev[m];", { prev, cur }, {
        invariant: "Row i reads only row i − 1 and the cell to its left in row i, so two rows of m + 1 cells are enough.",
        ask: ask.number("`lcsTwoRows` swaps `prev` and `cur` after every row. After its loop, `prev` holds one row of the table. Which row i?", n, n ? `The last row it computed, row ${n}; \`cur\` holds the row before it.` : "With an empty a no row is computed, so prev is still row 0."),
        note: `Two rows give the same length, ${dp[n][m]}, with O(m) memory instead of O(n·m). They cannot rebuild the string: the walk back needs the rows that were thrown away.`,
        view: { board: bd({ dropped: true, board: { focus: { t: "dp", cells: [], preview: false, kicker: "Kept", label: "prev, cur", text: n ? `\`prev\` = row ${n} and \`cur\` = row ${n - 1}: the only rows kept.` : "`prev` = row 0." } } }), facts: facts() }
      });
      T.finish();
    }
  });

  // ================================================================ edit-distance (LeetCode 72)
  W.engine("dp", "edit-distance", {
    title: "Edit distance: replace, delete and insert arrows, then the operations",
    code: `static int minDistance(String a, String b) {
    int n = a.length(), m = b.length();
    int[][] dp = new int[n + 1][m + 1];
    for (int i = 0; i <= n; i++) {
        dp[i][0] = i;
    }
    for (int j = 0; j <= m; j++) {
        dp[0][j] = j;
    }
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= m; j++) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) {
                dp[i][j] = dp[i - 1][j - 1];
            } else {
                dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));
            }
        }
    }
    List<String> ops = new ArrayList<>();
    int i = n, j = m;
    while (i > 0 || j > 0) {
        String op;
        if (i > 0 && j > 0 && a.charAt(i - 1) == b.charAt(j - 1)) {
            op = "keep " + a.charAt(i - 1);
            i--;
            j--;
        } else if (i > 0 && j > 0 && dp[i][j] == dp[i - 1][j - 1] + 1) {
            op = "replace " + a.charAt(i - 1) + " by " + b.charAt(j - 1);
            i--;
            j--;
        } else if (i > 0 && dp[i][j] == dp[i - 1][j] + 1) {
            op = "delete " + a.charAt(i - 1);
            i--;
        } else {
            op = "insert " + b.charAt(j - 1);
            j--;
        }
        ops.add(0, op);
    }
    return dp[n][m];
}

static int minDistanceTwoRows(String a, String b) {
    int m = b.length();
    int[] prev = new int[m + 1];
    int[] cur = new int[m + 1];
    for (int j = 0; j <= m; j++) {
        prev[j] = j;
    }
    for (int i = 1; i <= a.length(); i++) {
        cur[0] = i;
        for (int j = 1; j <= m; j++) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) {
                cur[j] = prev[j - 1];
            } else {
                cur[j] = 1 + Math.min(prev[j - 1], Math.min(prev[j], cur[j - 1]));
            }
        }
        int[] t = prev;
        prev = cur;
        cur = t;
    }
    return prev[m];
}`,
    example: { a: "horse", b: "ros" },
    limits: { str: 6 },
    validate: lettersOnly,
    run(input, S) {
      const a = input.a, b = input.b, n = a.length, m = b.length;
      const T = tracer(S);
      const dp = grid(n + 1, m + 1, 0), filled = grid(n + 1, m + 1, false);
      const path = [];
      const STATE = { name: "dp[i][j]", text: "the fewest operations (insert, delete, replace a letter) that turn the first i letters of `a` into the first j letters of `b`" };
      const rowHead = prefixHeads(a), colHead = prefixHeads(b);
      const tab = o => gridTable("dp", { values: dp, filled, rowHead, colHead, caption: "rows: the first i letters of a; columns: the first j letters of b",
        shade: (v, r, c) => (o && o.dropped ? (r >= n - 1 ? "kept" : "dropped") : onPath(path, r, c) ? "path" : (r === 0 || c === 0) && filled[r][c] ? "base" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[i][j]", tables: [tab(o)], path: path.length > 1 && !(o && o.dropped) ? { t: "dp", cells: path.slice() } : null,
        legend: [["arrow", "diagonal: replace (or keep a match); up: delete a letter of a; left: insert a letter of b"]] }, o && o.board);
      const D = (r, c, label) => ({ t: "dp", r, c, label: label || `dp[${r}][${c}]` });
      const facts = extra => [["a", `"${a}"`], ["b", `"${b}"`]].concat(extra || []);
      S.set({ invariant: "When cell (i, j) is filled, the cells above it, to its left and diagonally above-left already hold their final values." });
      T.step("Read the input", "int n = a.length(), m = b.length();", { n, m }, {
        invariant: "Nothing is computed yet.",
        note: `Turn a = "${a}" into b = "${b}" with as few single-letter operations as possible: insert, delete or replace.`,
        view: { board: bd({ open: true }), facts: facts() }
      });
      T.step("Name the state", "int[][] dp = new int[n + 1][m + 1];", { n, m, dp }, {
        ask: stateAsk("The method returns `dp[n][m]` and fills each cell from the cells above, to the left and diagonally above-left. Which sentence says what `dp[i][j]` holds?",
          "`dp[i][j]` = the fewest operations that turn the first i letters of `a` into the first j letters of `b`",
          ["`dp[i][j]` = the number of letters where `a` and `b` differ up to index i", "`dp[i][j]` = the fewest operations that turn `a` from index i into `b` from index j"],
          "Row 0 and column 0 stand for empty prefixes and the answer is the corner, so each cell is about the prefixes a[0..i) and b[0..j)."),
        note: "Every cell is 0 for now. The blank cells are not computed yet.",
        view: { board: bd(), facts: facts() }
      });
      for (let r = 0; r <= n; r++) { dp[r][0] = r; filled[r][0] = true; }
      T.step("Set the base cases", "dp[i][0] = i;", { i: n, dp }, {
        ask: ask.number(`The first loop fills column 0. What is \`dp[${n}][0]\`?`, n, `Turning all ${plural(n, "letter")} of a into the empty string takes ${plural(n, "delete")}.`),
        note: "Column 0: the empty prefix of b, reached from i letters by i deletes.",
        view: { board: bd({ board: { focus: { t: "dp", cells: range(n + 1).map(r => [r, 0]), all: true, label: "column 0", text: "column 0: dp[i][0] = i deletes." } } }), facts: facts() }
      });
      for (let c = 0; c <= m; c++) { dp[0][c] = c; filled[0][c] = true; }
      T.step("Set the base cases", "dp[0][j] = j;", { j: m, dp }, {
        ask: ask.number(`The second loop fills row 0. What is \`dp[0][${m}]\`?`, m, `Building ${plural(m, "letter")} of b from nothing takes ${plural(m, "insert")}.`),
        note: "Row 0: the empty prefix of a, turned into j letters by j inserts.",
        view: { board: bd({ board: { focus: { t: "dp", cells: range(m + 1).map(c => [0, c]), all: true, label: "row 0", text: "row 0: dp[0][j] = j inserts." } } }), facts: facts() }
      });
      for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= m; j++) {
          const match = a[i - 1] === b[j - 1];
          const diag = dp[i - 1][j - 1], up = dp[i - 1][j], left = dp[i][j - 1];
          dp[i][j] = match ? diag : 1 + Math.min(diag, Math.min(up, left));
          filled[i][j] = true;
          T.step("Fill the table", match ? "dp[i][j] = dp[i - 1][j - 1];" : "dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));", { i, j, dp }, {
            ask: ask.number(`\`a[${i - 1}]\` = ${q(a[i - 1])} and \`b[${j - 1}]\` = ${q(b[j - 1])}. What is \`dp[${i}][${j}]\`?`, dp[i][j], match ? `The letters match: keep the letter for free, the diagonal value ${diag}.` : `They differ: 1 + the smallest of replace (diagonal ${diag}), delete (up ${up}) and insert (left ${left}) = ${dp[i][j]}.`),
            note: match ? `${q(a[i - 1])} = ${q(b[j - 1])}: no operation, dp[${i}][${j}] = ${diag}.` : `1 + min(${diag}, ${up}, ${left}) = ${dp[i][j]}.`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], deps: match ? [D(i - 1, j - 1, "keep")] : [D(i - 1, j - 1, "replace"), D(i - 1, j, "delete"), D(i, j - 1, "insert")], label: `dp[${i}][${j}]`,
              preview: { cells: [[i, j]], deps: [D(i - 1, j - 1, `dp[${i - 1}][${j - 1}]`), D(i - 1, j, `dp[${i - 1}][${j}]`), D(i, j - 1, `dp[${i}][${j - 1}]`)], label: `dp[${i}][${j}]` },
              text: match ? `${q(a[i - 1])} = ${q(b[j - 1])}: keep, diagonal ${diag}.` : `1 + min(replace ${diag}, delete ${up}, insert ${left}) = ${dp[i][j]}.` } } }), facts: facts() }
          });
        }
      }
      const ops = [];
      let i = n, j = m;
      path.push([i, j]);
      T.step("Walk back to the operations", "int i = n, j = m;", { i, j, ops, dp }, {
        ask: ask.number("The walk back starts at the corner. How many operations turn a into b?", dp[n][m], `The corner covers both whole words: \`dp[${n}][${m}]\` = ${dp[n][m]}.`),
        note: "The walk retraces which option produced each cell, so it names the operations, keeps included.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], preview: false, kicker: "Walk", label: `dp[${n}][${m}]`, text: `the walk starts at dp[${n}][${m}] = ${dp[n][m]}.` } } }), facts: facts([["ops", list(ops)]]) }
      });
      const OPTS = ["keep", "replace", "delete", "insert"];
      while (i > 0 || j > 0) {
        const fi = i, fj = j;
        let op, kind, why;
        if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
          op = "keep " + a[i - 1]; kind = "keep"; i--; j--;
          why = `The letters match (${q(a[fi - 1])}), so the cell came from the diagonal for free.`;
        } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
          op = "replace " + a[i - 1] + " by " + b[j - 1]; kind = "replace"; i--; j--;
          why = `dp[${fi}][${fj}] = ${dp[fi][fj]} is the diagonal ${dp[fi - 1][fj - 1]} + 1: replace ${q(a[fi - 1])} by ${q(b[fj - 1])}. The code checks replace before delete and insert.`;
        } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
          op = "delete " + a[i - 1]; kind = "delete"; i--;
          why = fj === 0 ? `Column 0: only deletes are left.` : `Not a match and not the diagonal + 1, but up ${dp[fi - 1][fj]} + 1 = ${dp[fi][fj]}: delete ${q(a[fi - 1])}.`;
        } else {
          op = "insert " + b[j - 1]; kind = "insert"; j--;
          why = fi === 0 ? `Row 0: only inserts are left.` : `Only the left cell gives ${dp[fi][fj]}: ${dp[fi][fj - 1]} + 1, so insert ${q(b[fj - 1])}.`;
        }
        ops.unshift(op);
        path.push([i, j]);
        const la = fi > 0 ? `\`a[${fi - 1}]\` = ${q(a[fi - 1])}` : "a is used up", lb = fj > 0 ? `\`b[${fj - 1}]\` = ${q(b[fj - 1])}` : "b is used up";
        T.step("Walk back to the operations", "ops.add(0, op);", { i, j, op, ops, dp }, {
          ask: ask.choice(`The walk is at (${fi}, ${fj}) with \`dp\` = ${dp[fi][fj]}: ${la}, ${lb}. Which operation does it take?`, OPTS, kind, why),
          note: `${op}: the walk moves to (${i}, ${j}).`,
          view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], kicker: "Walk", label: `dp[${i}][${j}]`, text: `${op}.`,
            preview: { cells: [[fi, fj]], deps: [fi > 0 && fj > 0 ? D(fi - 1, fj - 1) : null, fi > 0 ? D(fi - 1, fj) : null, fj > 0 ? D(fi, fj - 1) : null].filter(Boolean), label: `the move from (${fi}, ${fj})` } } } }), facts: facts([["ops", list(ops)]]) }
        });
      }
      const real = ops.filter(o => !o.startsWith("keep")).length;
      T.step("Return the answer", "return dp[n][m];", { ops, dp }, {
        ask: ask.number("What does `minDistance` return?", dp[n][m], `The corner, \`dp[${n}][${m}]\` = ${dp[n][m]}: the operations other than keep.`),
        note: `${plural(real, "operation")}: ${ops.filter(o => !o.startsWith("keep")).join(", ") || "none, the words are equal"}.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[n, m]], preview: false, kicker: "Answer", label: `dp[${n}][${m}]`, text: `the answer is dp[${n}][${m}] = ${dp[n][m]}.` } } }), facts: facts([["ops", list(ops)]]) }
      });
      const prev = dp[n].slice(), cur = n >= 1 ? dp[n - 1].slice() : new Array(m + 1).fill(0);
      T.step("Keep only two rows", "return prev[m];", { prev, cur }, {
        invariant: "Row i reads only row i − 1 and the cell to its left in row i, so two rows of m + 1 cells are enough.",
        ask: ask.number("`minDistanceTwoRows` swaps `prev` and `cur` after every row. After its loop, `prev` holds one row of the table. Which row i?", n, n ? `The last row it computed, row ${n}; \`cur\` holds row ${n - 1}.` : "With an empty a the loop never runs, so prev is still row 0."),
        note: `Two rows give the same distance, ${dp[n][m]}, with O(m) memory instead of O(n·m). Naming the operations needs the full table.`,
        view: { board: bd({ dropped: true, board: { focus: { t: "dp", cells: [], preview: false, kicker: "Kept", label: "prev, cur", text: n ? `\`prev\` = row ${n} and \`cur\` = row ${n - 1}.` : "`prev` = row 0." } } }), facts: facts() }
      });
      T.finish();
    }
  });

  // ================================================================ knapsack (0/1)
  W.engine("dp", "knapsack", {
    title: "0/1 knapsack: the best value for every item count and capacity",
    code: `static int knapsack(int[] weights, int[] values, int capacity) {
    int n = weights.length;
    int[][] dp = new int[n + 1][capacity + 1];
    for (int i = 1; i <= n; i++) {
        for (int w = 0; w <= capacity; w++) {
            int skip = dp[i - 1][w];
            dp[i][w] = skip;
            if (weights[i - 1] <= w) {
                int take = values[i - 1] + dp[i - 1][w - weights[i - 1]];
                dp[i][w] = Math.max(skip, take);
            }
        }
    }
    List<Integer> items = new ArrayList<>();
    int w = capacity;
    for (int i = n; i >= 1; i--) {
        boolean taken = dp[i][w] != dp[i - 1][w];
        if (taken) {
            items.add(i - 1);
            w -= weights[i - 1];
        }
    }
    return dp[n][capacity];
}

static int knapsackOneRow(int[] weights, int[] values, int capacity) {
    int[] best = new int[capacity + 1];
    for (int i = 0; i < weights.length; i++) {
        for (int w = capacity; w >= weights[i]; w--) {
            best[w] = Math.max(best[w], values[i] + best[w - weights[i]]);
        }
    }
    return best[capacity];
}`,
    example: { weights: [1, 3, 4], values: [15, 20, 30], capacity: 4 },
    limits: { len: 4, abs: 99 },
    validate: input => {
      if (input.weights.length !== input.values.length) return { field: "values", message: "weights and values need the same number of items." };
      if (!input.weights.length) return { field: "weights", message: "Give at least one item." };
      if (input.weights.some(x => x < 1)) return { field: "weights", message: "Every weight must be at least 1." };
      if (input.values.some(x => x < 0)) return { field: "values", message: "Values cannot be negative." };
      if (input.capacity < 0 || input.capacity > 7) return { field: "capacity", message: "capacity must be between 0 and 7, so the table stays readable." };
      return null;
    },
    run(input, S) {
      const wt = input.weights, val = input.values, cap = input.capacity, n = wt.length;
      const T = tracer(S);
      const dp = grid(n + 1, cap + 1, 0), filled = grid(n + 1, cap + 1, false);
      const path = [];
      const STATE = { name: "dp[i][w]", text: "the largest total value from the first i items whose weights add up to at most w (each item used at most once)" };
      const rowHead = range(n + 1).map(i => ({ main: String(i), sub: i ? `${wt[i - 1]}/${val[i - 1]}` : "none" }));
      const colHead = range(cap + 1).map(String);
      const tab = o => gridTable("dp", { values: dp, filled, rowHead, colHead, corner: "i \\ w", caption: "row i: the first i items (weight/value of item i − 1); column w: the capacity",
        shade: (v, r, c) => (o && o.dropped ? (r === n ? "kept" : "dropped") : onPath(path, r, c) ? "path" : r === 0 && filled[r][c] ? "base" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[i][w]", tables: [tab(o)], path: path.length > 1 && !(o && o.dropped) ? { t: "dp", cells: path.slice() } : null }, o && o.board);
      const D = (r, c, label) => ({ t: "dp", r, c, label: label || `dp[${r}][${c}]` });
      const items0 = range(n).map(k => `${k}: ${wt[k]}/${val[k]}`).join(", ");
      const facts = extra => [["items (weight/value)", items0], ["capacity", cap]].concat(extra || []);
      S.set({ invariant: "Row i − 1 is final before row i starts: every cell of row i reads only row i − 1." });
      T.step("Read the input", "int n = weights.length;", { n, capacity: cap }, {
        invariant: "Nothing is computed yet.",
        note: `${plural(n, "item")} (weight/value: ${items0}) and a knapsack that holds a weight of ${cap}. Each item is taken once or not at all.`,
        view: { board: bd({ open: true }), facts: facts() }
      });
      for (let c = 0; c <= cap; c++) filled[0][c] = true;
      T.step("Name the state", "int[][] dp = new int[n + 1][capacity + 1];", { n, capacity: cap, dp }, {
        ask: stateAsk("Row i of the table is built only from row i − 1, and the method returns `dp[n][capacity]`. Which sentence says what `dp[i][w]` holds?",
          "`dp[i][w]` = the best value from the first i items with total weight at most w",
          ["`dp[i][w]` = the best value when item i is taken and the weight is exactly w", "`dp[i][w]` = the best value from item i onwards with w weight left"],
          "Each row adds one more item to the choices, and the column is the capacity: row n, column capacity is the whole problem."),
        note: "Row 0 stays 0: with no items the value is 0 for every capacity.",
        view: { board: bd({ board: { focus: { t: "dp", cells: range(cap + 1).map(c => [0, c]), all: true, label: "row 0", text: "row 0 is 0: no items, no value." } } }), facts: facts() }
      });
      for (let i = 1; i <= n; i++) {
        for (let w = 0; w <= cap; w++) {
          const skip = dp[i - 1][w];
          dp[i][w] = skip;
          filled[i][w] = true;
          const head = `Item ${i - 1} weighs ${wt[i - 1]} and is worth ${val[i - 1]}; capacity w = ${w}.`;
          if (wt[i - 1] > w) {
            T.step("Fill the table", "dp[i][w] = skip;", { i, w, skip, dp }, {
              ask: ask.number(`${head} What is \`dp[${i}][${w}]\`?`, skip, `The item does not fit (${wt[i - 1]} > ${w}), so the row above decides: skip = dp[${i - 1}][${w}] = ${skip}.`),
              note: `Item ${i - 1} does not fit: dp[${i}][${w}] = dp[${i - 1}][${w}] = ${skip}.`,
              view: { board: bd({ board: { focus: { t: "dp", cells: [[i, w]], deps: [D(i - 1, w, "skip")], label: `dp[${i}][${w}]`, text: `too heavy: skip = ${skip}.` } } }), facts: facts() }
            });
          }
          if (wt[i - 1] <= w) {
            const take = val[i - 1] + dp[i - 1][w - wt[i - 1]];
            dp[i][w] = Math.max(skip, take);
            T.step("Fill the table", "dp[i][w] = Math.max(skip, take);", { i, w, take, skip, dp }, {
              ask: ask.number(`${head} What is \`dp[${i}][${w}]\`?`, dp[i][w], `skip = dp[${i - 1}][${w}] = ${skip}; take = ${val[i - 1]} + dp[${i - 1}][${w - wt[i - 1]}] = ${take}. The larger is ${dp[i][w]}.`),
              note: `skip = ${skip}, take = ${val[i - 1]} + ${dp[i - 1][w - wt[i - 1]]} = ${take}: dp[${i}][${w}] = ${dp[i][w]}.`,
              view: { board: bd({ board: { focus: { t: "dp", cells: [[i, w]], deps: [D(i - 1, w, "skip"), D(i - 1, w - wt[i - 1], "take")], label: `dp[${i}][${w}]`, text: `max(skip ${skip}, take ${val[i - 1]} + ${dp[i - 1][w - wt[i - 1]]} = ${take}) = ${dp[i][w]}.` } } }), facts: facts() }
            });
          }
        }
      }
      const items = [];
      let w = cap;
      path.push([n, w]);
      T.step("Walk back to the items", "int w = capacity;", { w, items, dp }, {
        ask: ask.number("The walk back starts at `dp[n][capacity]`. What is the best total value?", dp[n][cap], `The corner covers every item and the full capacity: ${dp[n][cap]}.`),
        note: "Going up the rows, a cell that differs from the cell above means its item was taken.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[n, w]], preview: false, kicker: "Walk", label: `dp[${n}][${cap}]`, text: `the walk starts at dp[${n}][${cap}] = ${dp[n][cap]}.` } } }), facts: facts([["items", list(items)]]) }
      });
      const YN = ["Yes: `taken` is true", "No: `taken` is false"];
      for (let i = n; i >= 1; i--) {
        const taken = dp[i][w] !== dp[i - 1][w];
        T.step("Walk back to the items", "boolean taken = dp[i][w] != dp[i - 1][w];", { i, w, taken, items, dp }, {
          ask: ask.choice(`The walk is at row ${i}, w = ${w}. Was item ${i - 1} taken?`, YN, taken ? YN[0] : YN[1], taken ? `dp[${i}][${w}] = ${dp[i][w]} differs from dp[${i - 1}][${w}] = ${dp[i - 1][w]}: without item ${i - 1} the value would be lower.` : `dp[${i}][${w}] = dp[${i - 1}][${w}] = ${dp[i][w]}: the first ${i - 1} items already give this value.`),
          note: taken ? `Item ${i - 1} is in the knapsack.` : `Item ${i - 1} is left out; the walk goes straight up.`,
          view: { board: bd({ board: { focus: { t: "dp", cells: [[i, w]], deps: [D(i - 1, w, "the cell above")], kicker: "Walk", label: `row ${i}`, preview: { cells: [[i, w]], deps: [D(i - 1, w)], label: `dp[${i}][${w}] against the cell above` }, text: `${dp[i][w]} ${taken ? "differs from" : "equals"} the cell above (${dp[i - 1][w]}).` } } }), facts: facts([["items", list(items)]]) }
        });
        if (taken) {
          items.push(i - 1);
          w -= wt[i - 1];
          T.step("Walk back to the items", "w -= weights[i - 1];", { i, w, taken, items, dp }, {
            ask: ask.number(`Item ${i - 1} (weight ${wt[i - 1]}) is taken. What is \`w\` now?`, w, `${w + wt[i - 1]} − ${wt[i - 1]} = ${w}: the capacity left for the first ${i - 1} items.`),
            note: `The walk continues in row ${i - 1} at w = ${w}.`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[i - 1, w]], preview: false, kicker: "Walk", label: `dp[${i - 1}][${w}]`, text: `item ${i - 1} taken; w = ${w}.` } } }), facts: facts([["items", list(items)]]) }
          });
        }
        path.push([i - 1, w]);
      }
      T.step("Return the answer", "return dp[n][capacity];", { w, items, dp }, {
        ask: ask.number("What does `knapsack` return?", dp[n][cap], `\`dp[${n}][${cap}]\` = ${dp[n][cap]}, made of items ${list(items.slice().reverse())}.`),
        note: `The best value is ${dp[n][cap]}${items.length ? ` with items ${list(items.slice().reverse())}` : " with no item"}.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[n, cap]], preview: false, kicker: "Answer", label: `dp[${n}][${cap}]`, text: `the answer is dp[${n}][${cap}] = ${dp[n][cap]}.` } } }), facts: facts([["items", list(items)]]) }
      });
      const best = new Array(cap + 1).fill(0);
      for (let k = 0; k < n; k++) for (let x = cap; x >= wt[k]; x--) best[x] = Math.max(best[x], val[k] + best[x - wt[k]]);
      T.step("Keep only one row", "return best[capacity];", { best }, {
        invariant: "After item i, `best` equals row i + 1 of the table: w runs downwards, so `best[w - weights[i]]` still holds the previous row.",
        ask: ask.number("`knapsackOneRow` updates one row in place, with w running downwards. After its loops, `best` equals one row of the table. Which row i?", n, `Row ${n}: each pass over the items turns the row into the next one.`),
        note: `One row gives the same answer, ${best[cap]}, with O(capacity) memory. w must run downwards: upwards, \`best[w - weights[i]]\` would already include item i, so an item could be taken twice (the unbounded knapsack, as in coin change). One row cannot name the items: that walk needs every row.`,
        view: { board: bd({ dropped: true, board: { focus: { t: "dp", cells: [], preview: false, kicker: "Kept", label: "best", text: `\`best\` = row ${n}.` } } }), facts: facts() }
      });
      T.finish();
    }
  });

  // ================================================================ grids: shared parts
  const gridValidate = (o) => input => {
    const g = input.grid;
    if (!g.length || !g[0].length) return { field: "grid", message: "The grid needs at least one row and one column." };
    if (g.length > 5 || g.some(r => r.length > 5)) return { field: "grid", message: "Use at most 5 rows and 5 columns, so the table stays readable." };
    if (g.some(r => r.length !== g[0].length)) return { field: "grid", message: "Every row needs the same number of cells." };
    if (o.binary && g.some(r => r.some(x => x !== 0 && x !== 1))) return { field: "grid", message: "Use 0 for an open cell and 1 for a blocked cell." };
    if (!o.binary && g.some(r => r.some(x => x < 0))) return { field: "grid", message: "Costs cannot be negative." };
    return null;
  };
  const idxHeads = k => range(k).map(String);

  // ================================================================ unique-paths (LeetCode 62, 63)
  W.engine("dp", "unique-paths", {
    title: "Paths in a grid with obstacles: above plus left",
    code: `static int uniquePaths(int[][] grid) {
    int m = grid.length, n = grid[0].length;
    int[][] dp = new int[m][n];
    for (int r = 0; r < m; r++) {
        for (int c = 0; c < n; c++) {
            if (grid[r][c] == 1) {
                dp[r][c] = 0;
            } else if (r == 0 && c == 0) {
                dp[r][c] = 1;
            } else {
                int up = r > 0 ? dp[r - 1][c] : 0;
                int left = c > 0 ? dp[r][c - 1] : 0;
                dp[r][c] = up + left;
            }
        }
    }
    int r = m - 1, c = n - 1;
    while (dp[r][c] > 0 && (r > 0 || c > 0)) {
        if (r > 0 && dp[r - 1][c] > 0) {
            r--;
        } else {
            c--;
        }
    }
    return dp[m - 1][n - 1];
}

static int uniquePathsOneRow(int[][] grid) {
    int n = grid[0].length;
    int[] row = new int[n];
    row[0] = 1;
    for (int[] cells : grid) {
        for (int c = 0; c < n; c++) {
            if (cells[c] == 1) {
                row[c] = 0;
            } else if (c > 0) {
                row[c] += row[c - 1];
            }
        }
    }
    return row[n - 1];
}`,
    example: { grid: [[0, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 0]] },
    limits: { len: 5, abs: 1 },
    validate: gridValidate({ binary: true }),
    run(input, S) {
      const g = input.grid, m = g.length, n = g[0].length;
      const T = tracer(S);
      const dp = grid(m, n, 0), filled = grid(m, n, false);
      const path = [];
      const STATE = { name: "dp[r][c]", text: "the number of paths from the top-left cell (0, 0) to cell (r, c) that move only right or down and avoid blocked cells" };
      const tab = o => gridTable("dp", { values: dp, filled, rowHead: idxHeads(m), colHead: idxHeads(n), corner: "r \\ c", caption: "one cell per grid cell",
        shade: (v, r, c) => (o && o.dropped ? (r === m - 1 ? "kept" : "dropped") : g[r][c] === 1 ? "blocked" : onPath(path, r, c) ? "path" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[r][c]", tables: [tab(o)], path: path.length > 1 && !(o && o.dropped) ? { t: "dp", cells: path.slice() } : null, legend: [["blocked", "blocked cell (1 in the grid)"]] }, o && o.board);
      const D = (r, c, label) => ({ t: "dp", r, c, label: label || `dp[${r}][${c}]` });
      S.set({ invariant: "Rows above r and the cells left of c in row r are final: every path into (r, c) arrives from above or from the left." });
      T.step("Read the input", "int m = grid.length, n = grid[0].length;", { m, n }, {
        invariant: "Nothing is computed yet.",
        note: `A ${m} by ${n} grid; the hatched cells are blocked. A path starts at (0, 0), ends at (${m - 1}, ${n - 1}) and moves only right or down.`,
        view: { board: bd({ open: true }) }
      });
      T.step("Name the state", "int[][] dp = new int[m][n];", { m, n, dp }, {
        ask: stateAsk("The method fills the table row by row and returns `dp[m - 1][n - 1]`. Which sentence says what `dp[r][c]` holds?",
          "`dp[r][c]` = the number of right/down paths from (0, 0) to (r, c)",
          ["`dp[r][c]` = the number of paths from (r, c) to the bottom-right corner", "`dp[r][c]` = the length of the shortest path to (r, c)"],
          "Each cell adds the cell above and the cell to its left, the cells a path comes from, and the answer sits at the bottom-right corner."),
        note: "One cell per grid cell, all 0 for now.",
        view: { board: bd() }
      });
      for (let r = 0; r < m; r++) {
        for (let c = 0; c < n; c++) {
          filled[r][c] = true;
          if (g[r][c] === 1) {
            dp[r][c] = 0;
            T.step("Fill the table", "dp[r][c] = 0;", { r, c, dp }, {
              ask: ask.number(`Cell (${r}, ${c}) is blocked. How many paths reach it?`, 0, "No path may pass through a blocked cell."),
              note: `(${r}, ${c}) is blocked: 0 paths, so it adds nothing to its neighbours.`,
              view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], label: `dp[${r}][${c}]`, text: `blocked: dp[${r}][${c}] = 0.` } } }) }
            });
          } else if (r === 0 && c === 0) {
            dp[r][c] = 1;
            T.step("Fill the table", "dp[r][c] = 1;", { r, c, dp }, {
              ask: ask.number("How many paths reach the start cell (0, 0)?", 1, "One: the path that has not moved yet."),
              note: "dp[0][0] = 1: the empty path. Every other count is built from it.",
              view: { board: bd({ board: { focus: { t: "dp", cells: [[0, 0]], label: "dp[0][0]", text: "the start: dp[0][0] = 1." } } }) }
            });
          } else {
            const up = r > 0 ? dp[r - 1][c] : 0, left = c > 0 ? dp[r][c - 1] : 0;
            dp[r][c] = up + left;
            const deps = [];
            if (r > 0) deps.push(D(r - 1, c, "up"));
            if (c > 0) deps.push(D(r, c - 1, "left"));
            T.step("Fill the table", "dp[r][c] = up + left;", { r, c, up, left, dp }, {
              ask: ask.number(`What is \`dp[${r}][${c}]\`?`, dp[r][c], `From above: ${r > 0 ? up : "none (row 0)"}; from the left: ${c > 0 ? left : "none (column 0)"}. Together ${dp[r][c]}.`),
              note: `dp[${r}][${c}] = up ${up} + left ${left} = ${dp[r][c]}.`,
              view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], deps, label: `dp[${r}][${c}]`, text: `up ${up} + left ${left} = ${dp[r][c]}.` } } }) }
            });
          }
        }
      }
      let r = m - 1, c = n - 1;
      path.push([r, c]);
      T.step("Walk back along one path", "int r = m - 1, c = n - 1;", { r, c, dp }, {
        ask: ask.number("How many paths reach the bottom-right corner?", dp[m - 1][n - 1], `\`dp[${m - 1}][${n - 1}]\` = ${dp[m - 1][n - 1]}.`),
        note: dp[m - 1][n - 1] > 0 ? "The walk back follows one of these paths: it goes up whenever the cell above has paths, otherwise left." : "No path reaches the corner, so there is nothing to walk back.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], preview: false, kicker: "Walk", label: "the corner", text: `${dp[m - 1][n - 1]} paths end here.` } } }) }
      });
      const OPTS = ["up: `r--`", "left: `c--`"];
      while (dp[r][c] > 0 && (r > 0 || c > 0)) {
        const fr = r, fc = c;
        const pv = { cells: [[fr, fc]], deps: [fr > 0 ? D(fr - 1, fc) : null, fc > 0 ? D(fr, fc - 1) : null].filter(Boolean), label: `the move from (${fr}, ${fc})` };
        if (r > 0 && dp[r - 1][c] > 0) {
          r--;
          path.push([r, c]);
          T.step("Walk back along one path", "r--;", { r, c, dp }, {
            ask: ask.choice(`The walk is at (${fr}, ${fc}). Which way does it go?`, OPTS, OPTS[0], `The cell above holds ${dp[fr - 1][fc]} > 0 paths, and the code tries up first.`),
            note: `Up to (${r}, ${c}).`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], preview: pv, kicker: "Walk", label: `dp[${r}][${c}]`, text: `up to (${r}, ${c}).` } } }) }
          });
        } else {
          c--;
          path.push([r, c]);
          T.step("Walk back along one path", "c--;", { r, c, dp }, {
            ask: ask.choice(`The walk is at (${fr}, ${fc}). Which way does it go?`, OPTS, OPTS[1], fr === 0 ? "Row 0 has no cell above: only left is possible." : `The cell above holds 0 paths (blocked or cut off), so the paths come from the left.`),
            note: `Left to (${r}, ${c}).`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], preview: pv, kicker: "Walk", label: `dp[${r}][${c}]`, text: `left to (${r}, ${c}).` } } }) }
          });
        }
      }
      T.step("Return the answer", "return dp[m - 1][n - 1];", { r, c, dp }, {
        ask: ask.number("What does `uniquePaths` return?", dp[m - 1][n - 1], "The count in the bottom-right corner."),
        note: dp[m - 1][n - 1] > 0 ? `${plural(dp[m - 1][n - 1], "path")}; the shaded walk is one of them.` : "0: the corner cannot be reached.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[m - 1, n - 1]], preview: false, kicker: "Answer", label: "the answer", text: `the answer is dp[${m - 1}][${n - 1}] = ${dp[m - 1][n - 1]}.` } } }) }
      });
      const row = new Array(n).fill(0);
      row[0] = 1;
      for (const cells of g) for (let k = 0; k < n; k++) { if (cells[k] === 1) row[k] = 0; else if (k > 0) row[k] += row[k - 1]; }
      T.step("Keep only one row", "return row[n - 1];", { row }, {
        invariant: "Before cell c of a grid row is updated, `row[c]` still holds the count from the row above and `row[c - 1]` the new count to its left.",
        ask: ask.number("`uniquePathsOneRow` updates one row in place, from left to right. After its loops, `row` equals one row of the table. Which row r?", m - 1, `The last row, row ${m - 1}.`),
        note: `One row gives the same count, ${row[n - 1]}, with O(n) memory: \`row[c] += row[c - 1]\` adds the left neighbour to the value from above. The walk back needs the full table.`,
        view: { board: bd({ dropped: true, board: { focus: { t: "dp", cells: [], preview: false, kicker: "Kept", label: "row", text: `\`row\` = row ${m - 1} of the table.` } } }) }
      });
      T.finish();
    }
  });

  // ================================================================ min-path-sum (LeetCode 64)
  W.engine("dp", "min-path-sum", {
    title: "Minimum path sum: the cheaper of above and left, plus this cell",
    code: `static int minPathSum(int[][] grid) {
    int m = grid.length, n = grid[0].length;
    int[][] dp = new int[m][n];
    for (int r = 0; r < m; r++) {
        for (int c = 0; c < n; c++) {
            if (r == 0 && c == 0) {
                dp[r][c] = grid[0][0];
            } else if (r == 0) {
                dp[r][c] = dp[r][c - 1] + grid[r][c];
            } else if (c == 0) {
                dp[r][c] = dp[r - 1][c] + grid[r][c];
            } else {
                dp[r][c] = Math.min(dp[r - 1][c], dp[r][c - 1]) + grid[r][c];
            }
        }
    }
    int r = m - 1, c = n - 1;
    while (r > 0 || c > 0) {
        if (c == 0 || (r > 0 && dp[r - 1][c] <= dp[r][c - 1])) {
            r--;
        } else {
            c--;
        }
    }
    return dp[m - 1][n - 1];
}

static int minPathSumOneRow(int[][] grid) {
    int n = grid[0].length;
    int[] best = new int[n];
    for (int r = 0; r < grid.length; r++) {
        for (int c = 0; c < n; c++) {
            if (r == 0 && c == 0) {
                best[c] = grid[0][0];
            } else if (r == 0) {
                best[c] = best[c - 1] + grid[r][c];
            } else if (c == 0) {
                best[c] = best[c] + grid[r][c];
            } else {
                best[c] = Math.min(best[c], best[c - 1]) + grid[r][c];
            }
        }
    }
    return best[n - 1];
}`,
    example: { grid: [[1, 3, 1], [1, 5, 1], [4, 2, 1]] },
    limits: { len: 5, abs: 99 },
    validate: gridValidate({ binary: false }),
    run(input, S) {
      const g = input.grid, m = g.length, n = g[0].length;
      const T = tracer(S);
      const dp = grid(m, n, 0), filled = grid(m, n, false);
      const path = [];
      const STATE = { name: "dp[r][c]", text: "the smallest sum of the cells on a right/down path from (0, 0) to (r, c), both ends included" };
      const tab = o => gridTable("dp", { values: dp, filled, rowHead: idxHeads(m), colHead: idxHeads(n), corner: "r \\ c", caption: "small numbers: the grid cell's own cost",
        sub: (r, c) => "+" + g[r][c],
        shade: (v, r, c) => (o && o.dropped ? (r === m - 1 ? "kept" : "dropped") : onPath(path, r, c) ? "path" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[r][c]", tables: [tab(o)], path: path.length > 1 && !(o && o.dropped) ? { t: "dp", cells: path.slice() } : null }, o && o.board);
      const D = (r, c, label) => ({ t: "dp", r, c, label: label || `dp[${r}][${c}]` });
      S.set({ invariant: "Rows above r and the cells left of c in row r are final: the cheapest path into (r, c) arrives from above or from the left." });
      T.step("Read the input", "int m = grid.length, n = grid[0].length;", { m, n }, {
        invariant: "Nothing is computed yet.",
        note: `A ${m} by ${n} grid of costs (the small numbers). A path from the top-left to the bottom-right moves only right or down and pays for every cell it visits.`,
        view: { board: bd({ open: true }) }
      });
      T.step("Name the state", "int[][] dp = new int[m][n];", { m, n, dp }, {
        ask: stateAsk("The method fills the table row by row and returns `dp[m - 1][n - 1]`. Which sentence says what `dp[r][c]` holds?",
          "`dp[r][c]` = the smallest sum of a right/down path from (0, 0) to (r, c)",
          ["`dp[r][c]` = the number of paths from (0, 0) to (r, c)", "`dp[r][c]` = the smallest sum of a path from (r, c) to the corner"],
          "Each cell takes the cheaper of the cells above and to the left, where a path comes from, and adds its own cost; the answer is the bottom-right cell."),
        note: "One cell per grid cell. The blank cells are not computed yet.",
        view: { board: bd() }
      });
      for (let r = 0; r < m; r++) {
        for (let c = 0; c < n; c++) {
          filled[r][c] = true;
          let where, deps, why, text;
          if (r === 0 && c === 0) {
            dp[r][c] = g[0][0]; where = "dp[r][c] = grid[0][0];"; deps = [];
            why = "The path starts here and pays for this cell."; text = `the start: dp[0][0] = ${g[0][0]}.`;
          } else if (r === 0) {
            dp[r][c] = dp[r][c - 1] + g[r][c]; where = "dp[r][c] = dp[r][c - 1] + grid[r][c];"; deps = [D(r, c - 1, "left")];
            why = `Row 0 is reached only from the left: ${dp[r][c - 1]} + ${g[r][c]} = ${dp[r][c]}.`; text = `left ${dp[r][c - 1]} + ${g[r][c]} = ${dp[r][c]}.`;
          } else if (c === 0) {
            dp[r][c] = dp[r - 1][c] + g[r][c]; where = "dp[r][c] = dp[r - 1][c] + grid[r][c];"; deps = [D(r - 1, c, "up")];
            why = `Column 0 is reached only from above: ${dp[r - 1][c]} + ${g[r][c]} = ${dp[r][c]}.`; text = `up ${dp[r - 1][c]} + ${g[r][c]} = ${dp[r][c]}.`;
          } else {
            dp[r][c] = Math.min(dp[r - 1][c], dp[r][c - 1]) + g[r][c]; where = "dp[r][c] = Math.min(dp[r - 1][c], dp[r][c - 1]) + grid[r][c];"; deps = [D(r - 1, c, "up"), D(r, c - 1, "left")];
            why = `The cheaper of up (${dp[r - 1][c]}) and left (${dp[r][c - 1]}) is ${Math.min(dp[r - 1][c], dp[r][c - 1])}; plus this cell's ${g[r][c]} gives ${dp[r][c]}.`;
            text = `min(up ${dp[r - 1][c]}, left ${dp[r][c - 1]}) + ${g[r][c]} = ${dp[r][c]}.`;
          }
          T.step("Fill the table", where, { r, c, dp }, {
            ask: ask.number(`Cell (${r}, ${c}) costs ${g[r][c]}. What is \`dp[${r}][${c}]\`?`, dp[r][c], why),
            note: `dp[${r}][${c}] = ${dp[r][c]}.`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], deps, label: `dp[${r}][${c}]`, text } } }) }
          });
        }
      }
      let r = m - 1, c = n - 1;
      path.push([r, c]);
      T.step("Walk back along the cheapest path", "int r = m - 1, c = n - 1;", { r, c, dp }, {
        ask: ask.number("The walk back starts at the bottom-right corner. What is the smallest path sum?", dp[m - 1][n - 1], `\`dp[${m - 1}][${n - 1}]\` = ${dp[m - 1][n - 1]}.`),
        note: "The walk back steps to whichever neighbour, above or left, gave the smaller value (above on a tie).",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], preview: false, kicker: "Walk", label: "the corner", text: `the cheapest path costs ${dp[m - 1][n - 1]}.` } } }) }
      });
      const OPTS = ["up: `r--`", "left: `c--`"];
      while (r > 0 || c > 0) {
        const fr = r, fc = c;
        const pv = { cells: [[fr, fc]], deps: [fr > 0 ? D(fr - 1, fc) : null, fc > 0 ? D(fr, fc - 1) : null].filter(Boolean), label: `the move from (${fr}, ${fc})` };
        if (c === 0 || (r > 0 && dp[r - 1][c] <= dp[r][c - 1])) {
          r--;
          path.push([r, c]);
          T.step("Walk back along the cheapest path", "r--;", { r, c, dp }, {
            ask: ask.choice(`The walk is at (${fr}, ${fc}). Which way does it go?`, OPTS, OPTS[0], fc === 0 ? "Column 0 has no cell to the left: only up." : `Up (${dp[fr - 1][fc]}) <= left (${dp[fr][fc - 1]}): the path came from above.`),
            note: `Up to (${r}, ${c}).`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], preview: pv, kicker: "Walk", label: `dp[${r}][${c}]`, text: `up to (${r}, ${c}).` } } }) }
          });
        } else {
          c--;
          path.push([r, c]);
          T.step("Walk back along the cheapest path", "c--;", { r, c, dp }, {
            ask: ask.choice(`The walk is at (${fr}, ${fc}). Which way does it go?`, OPTS, OPTS[1], fr === 0 ? "Row 0 has no cell above: only left." : `Left (${dp[fr][fc - 1]}) < up (${dp[fr - 1][fc]}): the path came from the left.`),
            note: `Left to (${r}, ${c}).`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[r, c]], preview: pv, kicker: "Walk", label: `dp[${r}][${c}]`, text: `left to (${r}, ${c}).` } } }) }
          });
        }
      }
      T.step("Return the answer", "return dp[m - 1][n - 1];", { r, c, dp }, {
        ask: ask.number("What does `minPathSum` return?", dp[m - 1][n - 1], "The value in the bottom-right corner."),
        note: `The cheapest path costs ${dp[m - 1][n - 1]}: ${path.slice().reverse().map(([pr, pc]) => g[pr][pc]).join(" + ")}.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[m - 1, n - 1]], preview: false, kicker: "Answer", label: "the answer", text: `the answer is dp[${m - 1}][${n - 1}] = ${dp[m - 1][n - 1]}.` } } }) }
      });
      const best = new Array(n).fill(0);
      for (let rr = 0; rr < m; rr++) for (let cc = 0; cc < n; cc++) {
        if (rr === 0 && cc === 0) best[cc] = g[0][0];
        else if (rr === 0) best[cc] = best[cc - 1] + g[rr][cc];
        else if (cc === 0) best[cc] = best[cc] + g[rr][cc];
        else best[cc] = Math.min(best[cc], best[cc - 1]) + g[rr][cc];
      }
      T.step("Keep only one row", "return best[n - 1];", { best }, {
        invariant: "While row r is updated, `best[0..c)` holds row r and `best[c..n)` still holds row r − 1.",
        ask: ask.number("`minPathSumOneRow` overwrites one row from left to right. After its loops, `best` equals one row of the table. Which row r?", m - 1, `The last row, row ${m - 1}.`),
        note: `One row gives the same sum, ${best[n - 1]}, with O(n) memory: before \`best[c]\` is overwritten it still holds the value from above. The walk back needs the full table.`,
        view: { board: bd({ dropped: true, board: { focus: { t: "dp", cells: [], preview: false, kicker: "Kept", label: "best", text: `\`best\` = row ${m - 1} of the table.` } } }) }
      });
      T.finish();
    }
  });

  // ================================================================ lis (LeetCode 300)
  /** Arrays.binarySearch(a, from, to, key) exactly as the JDK does it (binarySearch0). */
  function binarySearch(a, from, to, key) {
    let low = from, high = to - 1;
    while (low <= high) {
      const mid = (low + high) >>> 1, v = a[mid];
      if (v < key) low = mid + 1;
      else if (v > key) high = mid - 1;
      else return mid;
    }
    return -(low + 1);
  }
  W.engine("dp", "lis", {
    title: "Longest increasing subsequence: the O(n²) table, then the tails array",
    code: `static int lengthOfLIS(int[] nums) {
    int n = nums.length;
    int[] dp = new int[n];
    int best = 0;
    for (int i = 0; i < n; i++) {
        dp[i] = 1;
        for (int j = 0; j < i; j++) {
            if (nums[j] < nums[i] && dp[j] + 1 > dp[i]) {
                dp[i] = dp[j] + 1;
            }
        }
        best = Math.max(best, dp[i]);
    }
    int[] seq = new int[best];
    int need = best;
    for (int j = n - 1; j >= 0; j--) {
        if (dp[j] == need && (need == best || nums[j] < seq[need])) {
            need--;
            seq[need] = nums[j];
        }
    }
    return best;
}

static int lengthOfLISTails(int[] nums) {
    int[] tails = new int[nums.length];
    int len = 0;
    for (int x : nums) {
        int pos = Arrays.binarySearch(tails, 0, len, x);
        if (pos < 0) {
            pos = -(pos + 1);
        }
        tails[pos] = x;
        if (pos == len) {
            len++;
        }
    }
    return len;
}`,
    example: { nums: [10, 9, 2, 5, 3, 7, 101, 18] },
    limits: { len: 10, abs: 999 },
    run(input, S) {
      const nums = input.nums, n = nums.length;
      const T = tracer(S);
      const dp = new Array(n).fill(0), filled = new Array(n).fill(false);
      const chosen = [];                                         // indices of the rebuilt LIS, in walk order
      const tails = new Array(n).fill(0);
      let len = 0, phase = "table", seqSet = [];
      const STATE = { name: "dp[i]", text: "the length of the longest strictly increasing subsequence that ends with `nums[i]`" };
      const TSTATE = { name: "tails[k]", text: "the smallest value that ends a strictly increasing subsequence of length k + 1 among the numbers seen so far" };
      const info = [{ head: "nums", cells: nums.map(String) }];
      const R = dpRow({ info });
      const dpTab = () => rowTable("dp", { values: dp, filled, info, head: "dp", caption: "dp[i]: the longest increasing subsequence ending at i",
        shade: (v, i) => (chosen.includes(i) ? "path" : null) });
      const tailTab = () => rowTable("tails", { values: tails, filled: tails.map((v, k) => k < len), head: "tails", caption: `tails[0..len) with len = ${len}` });
      const bd = o => Object.assign({ state: o && o.open ? null : phase === "tails" ? TSTATE : STATE, stateName: phase === "tails" ? "tails[k]" : "dp[i]",
        tables: phase === "tails" ? [dpTab(), tailTab()] : [dpTab()], path: chosen.length > 1 ? { t: "dp", cells: chosen.slice().reverse().map(j => [R, j]) } : null }, o && o.board);
      const seqStrip = need => ({ name: "seq", caption: "filled from the right", values: seqSet.map(v => (v == null ? "" : v)) });
      S.set({ invariant: "Before index i, every `dp[j]` with j < i is final." });
      T.step("Read the input", "int n = nums.length;", { n }, {
        invariant: "Nothing is computed yet.",
        note: `${plural(n, "number")}. A subsequence keeps the order but may skip numbers; it must increase strictly.`,
        view: { board: bd({ open: true }) }
      });
      T.step("Name the state", "int[] dp = new int[n];", { n, dp }, {
        ask: stateAsk("The inner loop looks at every `j < i` with `nums[j] < nums[i]` and sets `dp[i] = dp[j] + 1`. Which sentence says what `dp[i]` holds?",
          "`dp[i]` = the length of the longest increasing subsequence that ends at index i",
          ["`dp[i]` = the length of the longest increasing subsequence of nums[0..i]", "`dp[i]` = the number of values before i that are smaller than `nums[i]`"],
          "`nums[i]` is appended to a subsequence ending at a smaller value, so the subsequence ends at i. That is why the answer is the largest cell, `best`, not the last one."),
        note: "One cell per index, filled from left to right.",
        view: { board: bd() }
      });
      let best = 0;
      for (let i = 0; i < n; i++) {
        dp[i] = 1;
        let from = -1;
        for (let j = 0; j < i; j++) if (nums[j] < nums[i] && dp[j] + 1 > dp[i]) { dp[i] = dp[j] + 1; from = j; }
        best = Math.max(best, dp[i]);
        filled[i] = true;
        const cands = range(i).filter(j => nums[j] < nums[i]);
        const deps = cands.map(j => ({ t: "dp", r: R, c: j, label: `dp[${j}]`, ring: j !== from }));
        T.step("Fill the table", "best = Math.max(best, dp[i]);", { i, dp, best }, {
          ask: ask.number(`\`nums[${i}]\` = ${nums[i]}. What is \`dp[${i}]\`?`, dp[i], from < 0 ? "No earlier value is smaller, so the subsequence is nums[i] alone: 1." : `The smaller earlier values are at ${list(cands)}; the longest of them is dp[${from}] = ${dp[from]}, so dp[${i}] = ${dp[from]} + 1 = ${dp[i]}.`),
          note: from < 0 ? `Nothing before index ${i} is smaller than ${nums[i]}: dp[${i}] = 1.` : `${nums[i]} extends the subsequence that ends at index ${from}: dp[${i}] = ${dp[i]}. best = ${best}.`,
          view: { board: bd({ board: { focus: { t: "dp", cells: [[R, i]], deps, label: `dp[${i}]`,
            preview: { cells: [[R, i]], deps: range(i).map(j => ({ t: "dp", r: R, c: j, label: `dp[${j}]`, ring: true })), label: `dp[${i}] (it reads every cell before it)` },
            text: from < 0 ? `no smaller value before: dp[${i}] = 1.` : `dp[${from}] + 1 = ${dp[i]} (smaller values at ${list(cands)}).` } } }), facts: [["best", best]] }
        });
      }
      seqSet = new Array(best).fill(null);
      const seq = new Array(best).fill(0);
      let need = best;
      let start = n - 1;
      for (let j = n - 1; j >= 0; j--) {
        if (dp[j] === need && (need === best || nums[j] < seq[need])) {
          const was = need;
          need--;
          seq[need] = nums[j];
          seqSet[need] = nums[j];
          chosen.push(j);
          T.step("Walk back to one LIS", "seq[need] = nums[j];", { j, need, seq, dp }, {
            ask: ask.number(`The walk needs an element with \`dp[j]\` = ${was}${was === best ? "" : ` and a value below ${seq[was]}`}. Scanning j down from ${start}, which index j does it take?`, j, `The first such j from the right is ${j}: dp[${j}] = ${dp[j]}, nums[${j}] = ${nums[j]}.`),
            note: `nums[${j}] = ${nums[j]} goes to seq[${need}].${need ? "" : " The subsequence is complete."}`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[R, j]], kicker: "Walk", label: `dp[${j}]`, preview: { cells: [[R, start]], deps: [], label: `the scan from index ${start}` }, text: `take index ${j} (dp = ${dp[j]}): seq[${need}] = ${nums[j]}.` } } }), strips: [seqStrip(need)], facts: [["best", best], ["need", need]] }
          });
          start = j - 1;
        }
      }
      T.step("Return the answer", "return best;", { best, seq, dp }, {
        ask: ask.number("What does `lengthOfLIS` return?", best, `The largest dp value: ${best}.`),
        note: best ? `One longest increasing subsequence is ${list(seq)}. The table takes O(n²) time: every cell reads all the cells before it.` : "The array is empty, so the answer is 0.",
        view: { board: bd({ board: { focus: chosen.length ? { t: "dp", cells: [[R, chosen[0]]], preview: false, kicker: "Answer", label: "best", text: `best = ${best}; seq = ${list(seq)}.` } : null } }), strips: [seqStrip(0)], facts: [["best", best]] }
      });
      phase = "tails";
      T.step("Build the tails array", "int len = 0;", { tails: tails.slice(), len }, {
        invariant: "`tails[0..len)` is strictly increasing, and `tails[k]` is the smallest value that ends an increasing subsequence of length k + 1 seen so far.",
        ask: stateAsk("The second method keeps `tails` and `len` and puts each x at the first position whose value is >= x. Which sentence says what `tails[k]` holds?",
          "`tails[k]` = the smallest value that ends an increasing subsequence of length k + 1 so far",
          ["`tails[k]` = the k-th element of a longest increasing subsequence", "`tails[k]` = `dp[k]` from the first method"],
          "Replacing a larger tail by x never shortens anything and leaves more room to grow, so `tails` is not itself a subsequence of nums: only its length matters."),
        note: "The table is gone: this method keeps one value per length and finds each position by binary search, O(n log n) in total.",
        view: { board: bd() }
      });
      for (const x of nums) {
        let pos = binarySearch(tails, 0, len, x);
        if (pos < 0) pos = -(pos + 1);
        const old = pos < len ? tails[pos] : null;
        tails[pos] = x;
        const ext = pos === len;
        T.step("Build the tails array", "tails[pos] = x;", { x, pos, tails: tails.slice(), len }, {
          invariant: "`tails[0..len)` is strictly increasing, and `tails[k]` is the smallest value that ends an increasing subsequence of length k + 1 seen so far.",
          ask: ask.number(`x = ${x}, and \`tails[0..len)\` = ${list(tails.slice(0, len).map((v, k) => (k === pos ? old : v)))}. Which position \`pos\` does x take?`, pos, ext ? `Every tail is below ${x}, so pos = len = ${len}: x makes a longer subsequence.` : `The first tail >= ${x} is tails[${pos}] = ${old}: x replaces it, a smaller end for length ${pos + 1}.`),
          note: ext ? `${x} extends the longest subsequence: len becomes ${len + 1} on the next line.` : `${x} replaces ${old} at position ${pos}; len stays ${len}.`,
          view: { board: bd({ board: { focus: { t: "tails", cells: [[0, pos]], label: `tails[${pos}]`, text: ext ? `x = ${x} goes to the end: pos = ${pos}.` : `x = ${x} replaces ${old}: pos = ${pos}.` } } }), facts: [["x", x], ["len", len]] }
        });
        if (ext) len++;
      }
      T.step("Return the length", "return len;", { tails: tails.slice(), len }, {
        invariant: "`tails[0..len)` is strictly increasing, and `tails[k]` is the smallest value that ends an increasing subsequence of length k + 1.",
        ask: ask.number("What does `lengthOfLISTails` return?", len, `len = ${len}, the same as the table's best.`),
        note: `Both methods give ${len}. tails = ${list(tails.slice(0, len))} need not be a subsequence of nums; the walk over dp gave a real one, ${list(seq)}.`,
        view: { board: bd(), facts: [["len", len]] }
      });
      T.finish();
    }
  });

  // ================================================================ word-break (LeetCode 139)
  W.engine("dp", "word-break", {
    title: "Word break: can the prefix of length i be split into words?",
    code: `static boolean wordBreak(String s, List<String> dict) {
    Set<String> words = new HashSet<>(dict);
    int n = s.length();
    boolean[] can = new boolean[n + 1];
    can[0] = true;
    for (int i = 1; i <= n; i++) {
        for (int j = i - 1; j >= 0; j--) {
            String word = s.substring(j, i);
            if (can[j] && words.contains(word)) {
                can[i] = true;
                break;
            }
        }
    }
    return can[n];
}`,
    example: { s: "applepie", dict: ["apple", "pie", "app"] },
    limits: { len: 8, str: 12 },
    validate: input => {
      if (!/^[a-z]+$/.test(input.s)) return { field: "s", message: "s needs at least one letter, lower-case a to z only." };
      if (input.dict.some(w => !/^[a-z]+$/.test(w))) return { field: "dict", message: "Every word needs at least one letter, lower-case a to z only." };
      return null;
    },
    run(input, S) {
      const s = input.s, dict = input.dict, n = s.length;
      const T = tracer(S);
      const set = new Set(dict);
      const can = new Array(n + 1).fill(false), filled = new Array(n + 1).fill(false);
      const STATE = { name: "can[i]", text: "true when the first i letters, s[0..i), can be split into dictionary words" };
      const info = [{ head: "letter", cells: [""].concat(Array.from(s)) }];
      const R = dpRow({ info });
      const tab = () => rowTable("can", { values: can, filled, info, head: "can", caption: "column i: the cut after the first i letters", text: v => (v ? "T" : "F"), shade: (v, i) => (filled[i] && v ? "best" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "can[i]", tables: [tab()], legend: [["best", "T: true, the prefix splits (F: false)"]] }, o && o.board);
      const facts = extra => [["dictionary", list(Array.from(set).sort())]].concat(extra || []);
      S.set({ invariant: "When i is reached, every `can[j]` with j < i is final." });
      T.step("Read the input", "int n = s.length();", { n, words: W.enc.set(set) }, {
        invariant: "Nothing is computed yet.",
        note: `s = "${s}" (${plural(n, "letter")}) and a dictionary of ${plural(set.size, "word")}, kept in a HashSet for fast lookups.`,
        view: { board: bd({ open: true }), facts: facts() }
      });
      T.step("Name the state", "boolean[] can = new boolean[n + 1];", { n, can }, {
        ask: stateAsk("The method returns `can[n]` and sets `can[i]` when some `can[j]` is true and `s.substring(j, i)` is a word. Which sentence says what `can[i]` holds?",
          "`can[i]` = the first i letters can be split into dictionary words",
          ["`can[i]` = s[i] starts a dictionary word", "`can[i]` = the letters from i to the end can be split into words"],
          "`s.substring(j, i)` is the last word of a split of s[0..i), and the rest, s[0..j), must split too: `can[j]`. So each cell is about a prefix."),
        note: "Java fills a new boolean array with false. The blank cells are not computed yet.",
        view: { board: bd(), facts: facts() }
      });
      can[0] = true; filled[0] = true;
      T.step("Set the base case", "can[0] = true;", { n, can }, {
        ask: ask.choice("Can the empty prefix (i = 0) be split into words?", ["Yes: `can[0]` = true", "No: `can[0]` = false"], "Yes: `can[0]` = true", "It is the split with no words at all. Every real split starts from it."),
        note: "can[0] = true: the empty split. A word that starts at the beginning of s needs it.",
        view: { board: bd({ board: { focus: { t: "can", cells: [[R, 0]], label: "can[0]", text: "`can[0]` = true, the empty prefix." } } }), facts: facts() }
      });
      const OPTS = ["`can[i]` becomes true", "`can[i]` stays false"];
      for (let i = 1; i <= n; i++) {
        let found = -1, word = "";
        const tried = [];
        for (let j = i - 1; j >= 0; j--) {
          const w = s.substring(j, i);
          if (can[j]) tried.push(j);
          if (can[j] && set.has(w)) { found = j; word = w; can[i] = true; break; }
        }
        filled[i] = true;
        const prefix = s.slice(0, i);
        const pv = { cells: [[R, i]], deps: range(i).filter(j => can[j]).map(j => ({ t: "can", r: R, c: j, label: `can[${j}]` })), label: `can[${i}]` };
        if (found >= 0) {
          T.step("Fill the table", "can[i] = true;", { i, j: found, word, can }, {
            ask: ask.choice(`Can the prefix "${prefix}" (i = ${i}) be split into words?`, OPTS, OPTS[0], `"${word}" = s[${found}..${i}) is a word, and can[${found}] is true${found ? ` ("${s.slice(0, found)}" splits)` : " (the empty prefix)"}.`),
            note: `Last word "${word}" after the cut at ${found}: can[${i}] = true, and the inner loop stops.`,
            view: { board: bd({ board: { focus: { t: "can", cells: [[R, i]], deps: tried.map(j => ({ t: "can", r: R, c: j, label: `can[${j}]`, ring: j !== found })), label: `can[${i}]`, preview: pv, text: `"${word}" after cut ${found}: true.` } } }), facts: facts([["word", `"${word}"`]]) }
          });
        } else {
          T.step("Fill the table", S.line("break;") + 2, { i, can }, {
            ask: ask.choice(`Can the prefix "${prefix}" (i = ${i}) be split into words?`, OPTS, OPTS[1], tried.length ? `The cuts with can[j] true are ${list(tried)}, and none leaves a dictionary word: ${tried.map(j => `"${s.substring(j, i)}"`).join(", ")}.` : "No earlier cut can be split, so no last word can follow one."),
            note: `Every j was tried: can[${i}] stays false.`,
            view: { board: bd({ board: { focus: { t: "can", cells: [[R, i]], deps: tried.map(j => ({ t: "can", r: R, c: j, label: `can[${j}]`, ring: true })), label: `can[${i}]`, preview: pv, text: tried.length ? `no word fits after the cuts ${list(tried)}: false.` : "no cut to build on: false." } } }), facts: facts() }
          });
        }
      }
      T.step("Return the answer", "return can[n];", { n, can }, {
        ask: ask.choice("What does `wordBreak` return?", ["true", "false"], String(can[n]), `\`can[${n}]\` covers the whole string: ${can[n]}.`),
        note: can[n] ? `"${s}" splits into dictionary words.` : `"${s}" cannot be split into dictionary words.`,
        view: { board: bd({ board: { focus: { t: "can", cells: [[R, n]], preview: false, kicker: "Answer", label: `can[${n}]`, text: `the answer is \`can[${n}]\` = ${can[n]}.` } } }), facts: facts() }
      });
      T.finish();
    }
  });

  // ================================================================ interval (LeetCode 486, 877)
  W.engine("dp", "interval", {
    title: "Interval DP over lengths: the best lead in a take-an-end game",
    code: `static int bestLead(int[] values) {
    int n = values.length;
    int[][] dp = new int[n][n];
    for (int i = 0; i < n; i++) {
        dp[i][i] = values[i];
    }
    for (int len = 2; len <= n; len++) {
        for (int i = 0; i + len - 1 < n; i++) {
            int j = i + len - 1;
            dp[i][j] = Math.max(values[i] - dp[i + 1][j], values[j] - dp[i][j - 1]);
        }
    }
    return dp[0][n - 1];
}`,
    example: { values: [1, 5, 2, 4] },
    limits: { len: 6, abs: 99 },
    validate: input => (!input.values.length ? { field: "values", message: "values needs at least one number." } : null),
    run(input, S) {
      const v = input.values, n = v.length;
      const T = tracer(S);
      const dp = grid(n, n, 0), filled = grid(n, n, false);
      const STATE = { name: "dp[i][j]", text: "the largest lead (own points minus the opponent's) that the player to move can force when only `values[i..j]` is left" };
      const heads = range(n).map(k => ({ main: num(v[k]), sub: String(k) }));
      const tab = () => gridTable("dp", { values: dp, filled, rowHead: heads, colHead: heads, corner: "i \\ j", caption: "row i, column j: the interval values[i..j]; the hatched half has i > j",
        text: x => num(x), shade: (x, r, c) => (r > c ? "unused" : r === c && filled[r][c] ? "base" : null) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[i][j]", tables: [tab()], legend: [["unused", "not an interval (i > j)"]] }, o && o.board);
      const D = (r, c, label) => ({ t: "dp", r, c, label: label || `dp[${r}][${c}]` });
      S.set({ invariant: "When dp[i][j] is filled, every shorter interval is final: dp[i + 1][j] and dp[i][j - 1] are one shorter." });
      T.step("Read the input", "int n = values.length;", { n }, {
        invariant: "Nothing is computed yet.",
        note: `Two players take turns removing a number from either end of ${list(v.map(num))} and keep what they take. Both play as well as possible.`,
        view: { board: bd({ open: true }) }
      });
      T.step("Name the state", "int[][] dp = new int[n][n];", { n, dp }, {
        ask: stateAsk("The method takes `values[i] - dp[i + 1][j]` or `values[j] - dp[i][j - 1]` and returns `dp[0][n - 1]`. Which sentence says what `dp[i][j]` holds?",
          "`dp[i][j]` = the best lead the player to move can force on `values[i..j]`",
          ["`dp[i][j]` = the most points the first player can collect from `values[i..j]`", "`dp[i][j]` = the sum of `values[i..j]`"],
          "After you take an end, the opponent moves on the shorter interval and gets that interval's lead over you, so your lead is what you took minus theirs. A lead, not a total, makes that subtraction work."),
        note: "Only the cells with i <= j are intervals; the rest stays unused.",
        view: { board: bd() }
      });
      for (let i = 0; i < n; i++) { dp[i][i] = v[i]; filled[i][i] = true; }
      T.step("Fill length 1", "dp[i][i] = values[i];", { i: n - 1, dp }, {
        ask: ask.number(`The first loop fills the diagonal. What is \`dp[${n - 1}][${n - 1}]\`?`, v[n - 1], `One number left: the player to move takes it, a lead of ${num(v[n - 1])}.`),
        note: "dp[i][i] = values[i]: with one number left, the mover takes it.",
        view: { board: bd({ board: { focus: { t: "dp", cells: range(n).map(k => [k, k]), all: true, label: "the diagonal", text: "the diagonal: dp[i][i] = values[i]." } } }) }
      });
      for (let len = 2; len <= n; len++) {
        for (let i = 0; i + len - 1 < n; i++) {
          const j = i + len - 1;
          const left = v[i] - dp[i + 1][j], right = v[j] - dp[i][j - 1];
          dp[i][j] = Math.max(left, right);
          filled[i][j] = true;
          T.step("Fill by length", "dp[i][j] = Math.max(values[i] - dp[i + 1][j], values[j] - dp[i][j - 1]);", { len, i, j, dp }, {
            ask: ask.number(`Left: ${list(v.slice(i, j + 1).map(num))} (i = ${i}, j = ${j}). What is \`dp[${i}][${j}]\`?`, dp[i][j], `Take the left end: ${num(v[i])} − dp[${i + 1}][${j}] (${num(dp[i + 1][j])}) = ${num(left)}. Take the right end: ${num(v[j])} − dp[${i}][${j - 1}] (${num(dp[i][j - 1])}) = ${num(right)}. The larger is ${num(dp[i][j])}.`),
            note: `dp[${i}][${j}] = max(${num(left)}, ${num(right)}) = ${num(dp[i][j])}: ${left >= right ? "take the left end" : "take the right end"}.`,
            view: { board: bd({ board: { focus: { t: "dp", cells: [[i, j]], deps: [D(i + 1, j, "take left"), D(i, j - 1, "take right")], label: `dp[${i}][${j}]`, text: `max(${num(v[i])} − ${num(dp[i + 1][j])}, ${num(v[j])} − ${num(dp[i][j - 1])}) = ${num(dp[i][j])}.` } } }) }
          });
        }
      }
      const lead = dp[0][n - 1];
      T.step("Return the answer", "return dp[0][n - 1];", { n, dp }, {
        ask: ask.number("What does `bestLead` return?", lead, `The whole row of numbers is values[0..${n - 1}]: \`dp[0][${n - 1}]\` = ${num(lead)}.`),
        note: `The first player can force a lead of ${num(lead)}, so they ${lead >= 0 ? "win (LeetCode 486 counts a tie as a win)" : "lose"}. Filling by length guarantees that both shorter intervals are ready.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[0, n - 1]], preview: false, kicker: "Answer", label: `dp[0][${n - 1}]`, text: `the answer is dp[0][${n - 1}] = ${num(lead)}.` } } }) }
      });
      T.finish();
    }
  });

  // ================================================================ stock-cooldown (LeetCode 309)
  W.engine("dp", "stock-cooldown", {
    title: "Stock with a cooldown: three states, one column per day",
    code: `static int maxProfit(int[] prices) {
    int hold = -prices[0];
    int sold = Integer.MIN_VALUE;
    int rest = 0;
    for (int i = 1; i < prices.length; i++) {
        int newHold = Math.max(hold, rest - prices[i]);
        int newSold = hold + prices[i];
        int newRest = Math.max(rest, sold);
        hold = newHold;
        sold = newSold;
        rest = newRest;
    }
    return Math.max(sold, rest);
}`,
    example: { prices: [1, 2, 3, 0, 2] },
    limits: { len: 8, abs: 999 },
    validate: input => (!input.prices.length ? { field: "prices", message: "prices needs at least one day." } : input.prices.some(p => p < 0) ? { field: "prices", message: "Prices cannot be negative." } : null),
    run(input, S) {
      const prices = input.prices, n = prices.length;
      const T = tracer(S);
      const MIN = -2147483648;
      const H = { hold: new Array(n).fill(null), sold: new Array(n).fill(null), rest: new Array(n).fill(null) };
      const ROW = { hold: 1, sold: 2, rest: 3 };
      const STATES = { name: "hold, sold, rest", text: "after day i, the best profit of any plan that ends the day holding a share (`hold`), that sold on day i (`sold`), or that holds nothing and did not sell on day i (`rest`)" };
      const cell = x => (x == null ? "" : x === MIN ? "none" : num(x));
      const tab = () => ({ id: "days", title: "states by day", caption: "one column per day; a plan moves along the arrows", corner: "day",
        colHead: range(n).map(String),
        rows: [{ head: "price", cells: prices.map(String), info: true }].concat(["hold", "sold", "rest"].map(k => ({ head: k, cells: H[k].map(cell), shades: H[k].map(x => (x === MIN ? "sentinel" : null)) }))) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATES, stateName: "hold, sold, rest", stateHint: "the next question asks what the states mean", tables: [tab()], legend: [["sentinel", "none: no plan can be in this state (Integer.MIN_VALUE in the code)"]] }, o && o.board);
      const D = (k, day, why) => ({ t: "days", r: ROW[k], c: day, label: `${k} on day ${day}${why ? ` (${why})` : ""}` });
      const fmtV = x => (x === MIN ? "Integer.MIN_VALUE" : num(x));
      S.set({ invariant: "After day i, `hold`, `sold` and `rest` are the best profits of the plans that end day i in each state." });
      T.step("Read the input", "int hold = -prices[0];", {}, {
        invariant: "Nothing is computed yet.",
        note: `Prices for ${plural(n, "day")}. You may buy and sell many times, hold at most one share, and after a sale you must wait a day before buying again.`,
        view: { board: bd({ open: true }) }
      });
      let hold = -prices[0];
      H.hold[0] = hold;
      T.step("Name the states", "int hold = -prices[0];", { hold }, {
        ask: stateAsk("`hold` starts at `-prices[0]` and later becomes `Math.max(hold, rest - prices[i])`. Which sentence says what `hold` means after day i?",
          "the best profit so far of a plan that ends day i holding a share",
          ["the price at which the current share was bought", "the profit if the share is sold on day i"],
          "Buying costs the price, so on day 0 the best plan that holds a share is at −prices[0]. Later it either keeps yesterday's share or buys today from `rest`."),
        note: `On day 0 the only way to hold a share is to buy it: hold = −${prices[0]}.`,
        view: { board: bd({ board: { focus: { t: "days", cells: [[1, 0]], label: "hold on day 0", text: `hold = −prices[0] = ${num(hold)}.` } } }) }
      });
      let sold = MIN;
      H.sold[0] = sold;
      const SOLD0 = ["0: nothing was earned", "`Integer.MIN_VALUE`: no plan can sell on day 0"];
      T.step("Start on day 0", "int sold = Integer.MIN_VALUE;", { hold, sold }, {
        ask: ask.choice("What does `sold` start at?", SOLD0, SOLD0[1], "Selling needs a share bought earlier, and day 0 has no earlier day. The value only takes part in `Math.max`, so the minimum means \"never pick this\"."),
        note: "sold = Integer.MIN_VALUE: impossible on day 0. It is never added to, so it cannot overflow.",
        view: { board: bd({ board: { focus: { t: "days", cells: [[2, 0]], label: "sold on day 0", text: "sold on day 0: none." } } }) }
      });
      let rest = 0;
      H.rest[0] = rest;
      T.step("Start on day 0", "int rest = 0;", { hold, sold, rest }, {
        ask: ask.number("What is `rest` on day 0, the best profit while holding nothing?", 0, "Do nothing: profit 0."),
        note: "rest = 0: no share and nothing done.",
        view: { board: bd({ board: { focus: { t: "days", cells: [[3, 0]], label: "rest on day 0", text: "rest = 0." } } }) }
      });
      for (let i = 1; i < n; i++) {
        const p = prices[i];
        const newHold = Math.max(hold, rest - p);
        H.hold[i] = newHold;
        T.step("Fill the next day", "int newHold = Math.max(hold, rest - prices[i]);", { i, newHold, hold, sold, rest }, {
          ask: ask.number(`Day ${i}, price ${p}. What is \`newHold\`?`, newHold, `Keep yesterday's share: ${num(hold)}. Buy today from rest: ${num(rest)} − ${p} = ${num(rest - p)}. The larger is ${num(newHold)}.`),
          note: `newHold = max(${num(hold)}, ${num(rest)} − ${p}) = ${num(newHold)}.`,
          view: { board: bd({ board: { focus: { t: "days", cells: [[1, i]], deps: [D("hold", i - 1, "keep"), D("rest", i - 1, "buy")], label: `hold on day ${i}`, text: `max(keep ${num(hold)}, buy ${num(rest)} − ${p}) = ${num(newHold)}.` } } }) }
        });
        const newSold = hold + p;
        H.sold[i] = newSold;
        T.step("Fill the next day", "int newSold = hold + prices[i];", { i, newHold, newSold, hold, sold, rest }, {
          ask: ask.number(`What is \`newSold\`, selling on day ${i} at ${p}?`, newSold, `Sell the share held yesterday: ${num(hold)} + ${p} = ${num(newSold)}.`),
          note: `newSold = ${num(hold)} + ${p} = ${num(newSold)}.`,
          view: { board: bd({ board: { focus: { t: "days", cells: [[2, i]], deps: [D("hold", i - 1, "sell")], label: `sold on day ${i}`, text: `sell: ${num(hold)} + ${p} = ${num(newSold)}.` } } }) }
        });
        const newRest = Math.max(rest, sold);
        H.rest[i] = newRest;
        T.step("Fill the next day", "int newRest = Math.max(rest, sold);", { i, newHold, newSold, newRest, hold, sold, rest }, {
          ask: ask.number(`What is \`newRest\`, holding nothing on day ${i} without selling?`, newRest, `Stay out: ${num(rest)}. Or sit out the cooldown after yesterday's sale: ${sold === MIN ? "impossible" : num(sold)}. The larger is ${num(newRest)}.`),
          note: `newRest = max(${num(rest)}, ${fmtV(sold)}) = ${num(newRest)}. Then the three new values replace the old ones.`,
          view: { board: bd({ board: { focus: { t: "days", cells: [[3, i]], deps: [D("rest", i - 1, "stay out"), D("sold", i - 1, "cool down")], label: `rest on day ${i}`, text: `max(stay ${num(rest)}, cool down ${sold === MIN ? "none" : num(sold)}) = ${num(newRest)}.` } } }) }
        });
        hold = newHold; sold = newSold; rest = newRest;
      }
      const ans = Math.max(sold, rest);
      T.step("Return the answer", "return Math.max(sold, rest);", { hold, sold, rest }, {
        ask: ask.number("What does `maxProfit` return?", ans, `End without a share: the larger of sold (${fmtV(sold)}) and rest (${num(rest)}) is ${num(ans)}. Holding a share at the end is never best.`),
        note: `The best profit is ${num(ans)}. The code keeps only yesterday's column, three variables, because each day reads only the day before; the table is drawn for the explanation.`,
        view: { board: bd({ board: { focus: { t: "days", cells: [[sold >= rest ? 2 : 3, n - 1]], preview: false, kicker: "Answer", label: "the answer", text: `the answer is max(sold, rest) = ${num(ans)}.` } } }) }
      });
      T.finish();
    }
  });

  // ================================================================ bitmask-paths (Held–Karp)
  W.engine("dp", "bitmask-paths", {
    title: "Held–Karp: dp[mask][last] for a tour through every city",
    code: `static int shortestTour(int[][] cost) {
    int n = cost.length;
    int full = (1 << n) - 1;
    int[][] dp = new int[1 << n][n];
    for (int[] row : dp) {
        Arrays.fill(row, Integer.MAX_VALUE);
    }
    dp[1][0] = 0;
    for (int mask = 1; mask <= full; mask++) {
        for (int last = 0; last < n; last++) {
            if (dp[mask][last] == Integer.MAX_VALUE) {
                continue;
            }
            for (int next = 0; next < n; next++) {
                if ((mask & (1 << next)) != 0) {
                    continue;
                }
                int nextMask = mask | (1 << next);
                dp[nextMask][next] = Math.min(dp[nextMask][next], dp[mask][last] + cost[last][next]);
            }
        }
    }
    int best = Integer.MAX_VALUE;
    for (int last = 1; last < n; last++) {
        best = Math.min(best, dp[full][last] + cost[last][0]);
    }
    return best;
}`,
    example: { cost: [[0, 2, 9, 10], [1, 0, 6, 4], [15, 7, 0, 8], [6, 3, 12, 0]] },
    limits: { len: 4, abs: 99 },
    validate: input => {
      const c = input.cost, n = c.length;
      if (n < 2) return { field: "cost", message: "A tour needs at least two cities." };
      if (c.some(r => r.length !== n)) return { field: "cost", message: "cost must be square: one row and one column per city." };
      if (c.some(r => r.some(x => x < 0))) return { field: "cost", message: "Costs cannot be negative." };
      return null;
    },
    run(input, S) {
      const cost = input.cost, n = cost.length, full = (1 << n) - 1;
      const T = tracer(S);
      const MAX = 2147483647;
      let dp = grid(1 << n, n, 0);
      let started = false;
      const masks = range(1 << n).filter(m => m & 1);             // only routes that contain city 0 can be reached
      const rowOf = m => masks.indexOf(m);
      const bin = m => m.toString(2).padStart(n, "0");
      const set = m => "{" + range(n).filter(c => m & (1 << c)).join(", ") + "}";
      const STATE = { name: "dp[mask][last]", text: "the cheapest route that starts at city 0, visits exactly the cities in `mask` (bit c is city c) and ends at city `last`" };
      const dpTab = () => ({ id: "dp", title: "dp", caption: "rows: masks that contain city 0, in binary (city 0 is the rightmost bit)", corner: "mask \\ last", colHead: range(n).map(String),
        rows: masks.map(m => ({ head: { main: bin(m), sub: String(m) },
          cells: range(n).map(c => (!started || dp[m][c] === MAX ? "" : String(dp[m][c]))),
          shades: range(n).map(c => (!(m & (1 << c)) || (c === 0 && m !== 1) ? "unused" : null)) })) });
      const costTab = () => ({ id: "cost", title: "cost", caption: "cost[from][to]", corner: "from \\ to", colHead: range(n).map(String),
        rows: range(n).map(r => ({ head: String(r), cells: cost[r].map(String), info: true })) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[mask][last]", tables: [dpTab(), costTab()], legend: [["unused", "never a state: last is not in mask, or the route is back at city 0 too early"], ["mark", "the cost this step adds"]] }, o && o.board);
      const D = (m, c, label) => ({ t: "dp", r: rowOf(m), c, label: label || `dp[${m}][${c}]` });
      S.set({ invariant: "When mask is reached by the outer loop, every route to it came from a smaller mask (one city fewer), so dp[mask][*] is final." });
      T.step("Read the input", "int full = (1 << n) - 1;", { n, full }, {
        invariant: "Nothing is computed yet.",
        note: `${n} cities and a cost for every ordered pair. full = ${full} (binary ${bin(full)}) is the mask of all cities.`,
        view: { board: bd({ open: true }) }
      });
      T.step("Name the state", "int[][] dp = new int[1 << n][n];", { n, full, dp }, {
        ask: stateAsk("The table has one row per subset of cities (`1 << n` rows) and one column per city. Which sentence says what `dp[mask][last]` holds?",
          "`dp[mask][last]` = the cheapest route from city 0 through exactly the cities in `mask`, ending at `last`",
          ["`dp[mask][last]` = the cost of the edge from `mask` to `last`", "`dp[mask][last]` = the cheapest route through the cities not in `mask`"],
          "The row is the set of cities visited so far, as bits, and the column is where the route stands. Knowing both is enough to continue: the order of the earlier cities no longer matters."),
        note: `${1 << n} rows by ${n} columns; only the ${masks.length} rows that contain city 0 can ever be reached, so only they are drawn.`,
        view: { board: bd() }
      });
      dp = grid(1 << n, n, MAX);
      dp[1][0] = 0;
      started = true;
      T.step("Start at city 0", "dp[1][0] = 0;", { n, full, dp }, {
        ask: ask.number("Every cell is now `Integer.MAX_VALUE` (not reached) except one. What is `dp[1][0]`, the route that has only visited city 0?", 0, "The route starts at city 0 and has not moved: cost 0. mask 1 is binary 0001, the set {0}."),
        note: "dp[1][0] = 0. The blank cells hold Integer.MAX_VALUE: not reached yet.",
        view: { board: bd({ board: { focus: { t: "dp", cells: [[rowOf(1), 0]], label: "dp[1][0]", text: "dp[1][0] = 0: at city 0, nothing else visited." } } }) }
      });
      for (let mask = 1; mask <= full; mask++) {
        for (let last = 0; last < n; last++) {
          if (dp[mask][last] === MAX) continue;
          for (let next = 0; next < n; next++) {
            if ((mask & (1 << next)) !== 0) continue;
            const nextMask = mask | (1 << next);
            const before = dp[nextMask][next], cand = dp[mask][last] + cost[last][next];
            dp[nextMask][next] = Math.min(before, cand);
            T.step("Extend a route by one city", "dp[nextMask][next] = Math.min(dp[nextMask][next], dp[mask][last] + cost[last][next]);", { mask, last, next, dp }, {
              ask: ask.number(`The route ${set(mask)} ending at ${last} costs ${dp[mask][last]}. It goes on to city ${next} (cost[${last}][${next}] = ${cost[last][next]}). What is \`dp[${nextMask}][${next}]\` now?`, dp[nextMask][next], `${dp[mask][last]} + ${cost[last][next]} = ${cand}${before === MAX ? ", and the cell was not reached before" : `, against ${before} so far`}: the smaller is ${dp[nextMask][next]}.`),
              note: cand < before ? `A cheaper way to stand at ${next} having visited ${set(nextMask)}: ${cand}.` : `${cand} is no better than ${before}.`,
              view: { board: bd({ board: { focus: { t: "dp", cells: [[rowOf(nextMask), next]], deps: [D(mask, last, `dp[${mask}][${last}]`)], extra: [{ t: "cost", r: last, c: next }], label: `dp[${nextMask}][${next}]`, text: `${set(mask)} at ${last}, then ${next}: min(${before === MAX ? "not reached" : before}, ${dp[mask][last]} + ${cost[last][next]}) = ${dp[nextMask][next]}.` } } }), facts: [["mask", `${mask} = ${bin(mask)}`], ["last", last], ["next", next]] }
            });
          }
        }
      }
      let best = MAX, bestLast = 1;
      for (let last = 1; last < n; last++) {
        const before = best, cand = dp[full][last] + cost[last][0];
        best = Math.min(best, cand);
        if (cand < before) bestLast = last;
        T.step("Close the tour", "best = Math.min(best, dp[full][last] + cost[last][0]);", { last, best, dp }, {
          ask: ask.number(`The route through every city ends at ${last} (dp[${full}][${last}] = ${dp[full][last]}) and returns to city 0 (cost[${last}][0] = ${cost[last][0]}). What is \`best\` now?`, best, `${dp[full][last]} + ${cost[last][0]} = ${cand}${before === MAX ? "; best had no value yet" : `, against ${before}`}: ${best}.`),
          note: `Closing at ${last} costs ${cand}; best = ${best}.`,
          view: { board: bd({ board: { focus: { t: "dp", cells: [[rowOf(full), last]], extra: [{ t: "cost", r: last, c: 0 }], label: `dp[${full}][${last}]`, text: `${dp[full][last]} + ${cost[last][0]} back to 0 = ${cand}; best = ${best}.` } } }), facts: [["best", best]] }
        });
      }
      T.step("Return the answer", "return best;", { best, dp }, {
        ask: ask.number("What does `shortestTour` return?", best, `The cheapest of the closed tours: ${best}.`),
        note: `The cheapest tour costs ${best}. The table has 2^n · n cells and each is extended n ways: O(2^n · n²) time, against (n − 1)! orders for brute force.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[rowOf(full), bestLast]], preview: false, kicker: "Answer", label: "best", text: `the answer is best = ${best}, closing the tour from city ${bestLast}.` } } }), facts: [["best", best]] }
      });
      T.finish();
    }
  });

  // ================================================================ digit (LeetCode 902)
  W.engine("dp", "digit", {
    title: "Digit DP: numbers at most n built from a digit set",
    code: `static int atMostNGivenDigitSet(String[] digits, int n) {
    String s = String.valueOf(n);
    int k = s.length(), d = digits.length;
    int count = 0;
    for (int len = 1; len < k; len++) {
        count += (int) Math.pow(d, len);
    }
    boolean tight = true;
    for (int pos = 0; pos < k && tight; pos++) {
        char limit = s.charAt(pos);
        tight = false;
        for (String digit : digits) {
            char c = digit.charAt(0);
            if (c < limit) {
                count += (int) Math.pow(d, k - 1 - pos);
            } else if (c == limit) {
                tight = true;
            } else {
                break;
            }
        }
    }
    if (tight) {
        count++;
    }
    return count;
}`,
    example: { digits: ["1", "3", "5", "7"], n: 357 },
    limits: { len: 9, abs: 99999 },
    validate: input => {
      const ds = input.digits;
      if (!ds.length) return { field: "digits", message: "Give at least one digit." };
      if (ds.some(x => !/^[1-9]$/.test(x))) return { field: "digits", message: "Each entry must be one digit from 1 to 9, for example 1, 3, 5." };
      for (let i = 1; i < ds.length; i++) if (ds[i] <= ds[i - 1]) return { field: "digits", message: "List the digits once each, from smallest to largest (as in LeetCode 902)." };
      if (input.n < 1) return { field: "n", message: "n must be at least 1." };
      return null;
    },
    run(input, S) {
      const digits = input.digits, n = input.n;
      const s = String(n), k = s.length, d = digits.length;
      const T = tracer(S);
      const cells = digits.map(() => new Array(k).fill(""));
      const shades = digits.map(() => new Array(k).fill(null));
      const STATE = { name: "tight", text: "true while the digits placed so far equal the first digits of n, so the next digit is limited by n's digit; once a smaller digit is placed, every later position is free" };
      const tab = () => ({ id: "digits", title: "choices", caption: "column: a position of n (its digit on top); row: a digit of the set", corner: "digit \\ n",
        colHead: Array.from(s, (ch, p) => ({ main: ch, sub: "pos " + p })),
        rows: digits.map((dg, r) => ({ head: dg, cells: cells[r].slice(), shades: shades[r].slice() })) });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "tight", tables: [tab()], legend: [["tight", "= : the same digit as n, still tight"]] }, o && o.board);
      const facts = (count, tight) => [["n", n], ["digits", list(digits)], ["count", count]].concat(tight == null ? [] : [["tight", String(tight)]]);
      S.set({ invariant: "`count` holds every number at most n that is shorter than n, or that left the tight state at an earlier position." });
      T.step("Read the input", "int k = s.length(), d = digits.length;", { s, k, d }, {
        invariant: "Nothing is counted yet.",
        note: `n = ${n} has k = ${plural(k, "digit")}; the set has d = ${plural(d, "digit")}, each usable any number of times.`,
        view: { board: bd({ open: true }), facts: facts(0) }
      });
      let count = 0;
      for (let len = 1; len < k; len++) {
        count += Math.pow(d, len);
        if (len === k - 1) {
          const parts = range(k - 1).map(l => `${d}^${l + 1}`).join(" + ");
          T.step("Count the shorter numbers", "count += (int) Math.pow(d, len);", { len, count }, {
            ask: ask.number(`How many numbers with fewer than ${k} digits can the set make?`, count, `Every shorter number is below n: ${parts} = ${count}.`),
            note: `${count} numbers have 1 to ${k - 1} digits: ${parts}.`,
            view: { board: bd({ open: true }), facts: facts(count) }
          });
        }
      }
      let tight = true;
      T.step("Name the state", "boolean tight = true;", { count, tight }, {
        ask: stateAsk("The walk over n's digits sets `tight = true` only when n's digit is in the set, and stops when `tight` is false. Which sentence says what `tight` means?",
          "the number built so far still equals n's first digits, so the next digit may not exceed n's",
          ["the number built so far is already smaller than n", "every digit of n is in the set"],
          "While the prefix equals n's prefix, n's digit is the limit. A smaller digit at this position frees all later positions, and those numbers are counted at once."),
        note: "Before the first digit, the empty prefix equals n's empty prefix: tight.",
        view: { board: bd(), facts: facts(count, tight) }
      });
      const OPTS = ["`tight = true`: copy n's digit and go on", "`break`: this digit and the rest are too big"];
      for (let pos = 0; pos < k && tight; pos++) {
        const limit = s[pos];
        tight = false;
        for (let r = 0; r < d; r++) {
          const digit = digits[r], c = digit[0];
          if (c < limit) {
            const add = Math.pow(d, k - 1 - pos);
            count += add;
            cells[r][pos] = "+" + add; shades[r][pos] = null;
            T.step("Walk the digits of n", "count += (int) Math.pow(d, k - 1 - pos);", { pos, digit, tight, count }, {
              ask: ask.number(`Position ${pos}: n has ${q(limit)} here and the prefix so far equals n's. Placing ${q(c)} instead: how many numbers does that add to \`count\`?`, add, `${q(c)} < ${q(limit)}, so the number is already below n: the ${plural(k - 1 - pos, "position")} after it are free, ${d}^${k - 1 - pos} = ${add}.`),
              note: `count = ${count}.`,
              view: { board: bd({ board: { focus: { t: "digits", cells: [[r, pos]], label: `${c} at position ${pos}`, text: `${q(c)} < ${q(limit)}: + ${d}^${k - 1 - pos} = ${add}.` } } }), facts: facts(count, tight) }
            });
          } else if (c === limit) {
            tight = true;
            cells[r][pos] = "="; shades[r][pos] = "tight";
            T.step("Walk the digits of n", "tight = true;", { pos, digit, tight, count }, {
              ask: ask.choice(`Position ${pos}: n has ${q(limit)} here. What happens with the set's digit ${q(c)}?`, OPTS, OPTS[0], `${q(c)} equals n's digit: the prefix can still equal n's, so the walk goes on to the next position.`),
              note: `Still tight after position ${pos}.`,
              view: { board: bd({ board: { focus: { t: "digits", cells: [[r, pos]], label: `${c} at position ${pos}`, text: `${q(c)} = ${q(limit)}: still tight.` } } }), facts: facts(count, tight) }
            });
          } else {
            cells[r][pos] = "stop";
            T.step("Walk the digits of n", "break;", { pos, digit, tight, count }, {
              ask: ask.choice(`Position ${pos}: n has ${q(limit)} here. What happens with the set's digit ${q(c)}?`, OPTS, OPTS[1], `${q(c)} > ${q(limit)}: a tight number cannot use it, and the digits are sorted, so none after it can either.`),
              note: tight ? `The loop stops; n's digit was found, so the walk goes on.` : `The loop stops, and n's digit ${q(limit)} was not in the set: the walk ends here.`,
              view: { board: bd({ board: { focus: { t: "digits", cells: [[r, pos]], label: `${c} at position ${pos}`, text: `${q(c)} > ${q(limit)}: stop.` } } }), facts: facts(count, tight) }
            });
            break;
          }
        }
      }
      if (tight) {
        count++;
        T.step("Count n itself", "count++;", { tight, count }, {
          ask: ask.number("The walk stayed tight to the end: n is made of digits from the set. What is `count` now?", count, `n itself counts too: ${count - 1} + 1 = ${count}.`),
          note: `n = ${n} is counted: ${count}.`,
          view: { board: bd(), facts: facts(count, tight) }
        });
      }
      T.step("Return the answer", "return count;", { tight, count }, {
        ask: ask.number("What does `atMostNGivenDigitSet` return?", count, `${count} numbers from 1 to ${n} use only the digits ${list(digits)}.`),
        note: `${count} in total. The state is just (position, tight): once a number drops below n, all its later positions are free, so they are counted with one power of d instead of one by one.`,
        view: { board: bd(), facts: facts(count, tight) }
      });
      T.finish();
    }
  });

  // ================================================================ deque-optimised (RS24)
  W.engine("dp", "deque-optimised", {
    title: "A monotonic deque keeps the cheapest station in reach",
    code: `static long cheapestHops(int[] fees, int k) {
    int n = fees.length;
    long[] dp = new long[n];
    dp[0] = fees[0];
    ArrayDeque<Integer> deque = new ArrayDeque<>();
    deque.addLast(0);
    for (int i = 1; i < n; i++) {
        while (deque.peekFirst() < i - k) {
            deque.pollFirst();
        }
        dp[i] = dp[deque.peekFirst()] + fees[i];
        while (!deque.isEmpty() && dp[deque.peekLast()] >= dp[i]) {
            deque.pollLast();
        }
        deque.addLast(i);
    }
    return dp[n - 1];
}`,
    example: { fees: [2, 7, 3, 9, 1, 8, 4], k: 2 },
    limits: { len: 10, abs: 99 },
    validate: input => {
      if (!input.fees.length) return { field: "fees", message: "fees needs at least one station." };
      if (input.fees.some(x => x < 0)) return { field: "fees", message: "Fees cannot be negative." };
      if (input.k < 1) return { field: "k", message: "k must be at least 1: a hop covers 1 to k stations." };
      return null;
    },
    run(input, S) {
      const fees = input.fees, k = input.k, n = fees.length;
      const T = tracer(S);
      const dp = new Array(n).fill(0), filled = new Array(n).fill(false);
      let deque = [];
      let reach = null;                                         // [lo, hi] of the window for station i
      const STATE = { name: "dp[i]", text: "the cheapest total fee of a trip from station 0 that stops at station i (every hop moves 1 to k stations forward)" };
      const info = [{ head: "fees", cells: fees.map(String) }];
      const R = dpRow({ info });
      const tab = () => rowTable("dp", { values: dp, filled, info, head: "dp", caption: `one cell per station; a hop covers 1 to ${k} stations` });
      const band = () => (reach ? { t: "dp", r: R, from: reach[0], to: reach[1], label: `in reach of ${reach[1] + 1}` } : null);
      const at = (label, more) => ({ board: { focus: Object.assign({ t: "dp", cells: [], band: band(), label }, more || {}) } });
      const strip = () => ({ name: "deque", caption: "station indices, front first; their dp values below increase from front to back", values: deque.slice(),
        below: deque.map((st, at) => ({ at, text: String(dp[st]), tone: "muted" })), belowLabel: "dp of each station in the deque",
        pointers: deque.length ? [{ name: "front", at: 0, kind: "a" }] : [], emptyText: "The deque is empty." });
      const bd = o => Object.assign({ state: o && o.open ? null : STATE, stateName: "dp[i]", tables: [tab()], legend: [["band", "the k stations in reach of station i"]] }, o && o.board);
      S.set({ invariant: "After the front is trimmed, the deque holds stations from [i − k, i − 1] in index order with increasing dp values, so its front is the cheapest station in reach." });
      T.step("Read the input", "int n = fees.length;", { n, k }, {
        invariant: "Nothing is computed yet.",
        note: `${plural(n, "station")} with a fee each; a hop goes 1 to ${k} stations forward and the trip pays the fee of every station it stops at.`,
        view: { board: bd({ open: true }), strips: [strip()] }
      });
      T.step("Name the state", "long[] dp = new long[n];", { n, k, dp }, {
        ask: stateAsk("The method sets `dp[i]` to the smallest dp among the k stations before i plus `fees[i]`, and returns `dp[n - 1]`. Which sentence says what `dp[i]` holds?",
          "`dp[i]` = the cheapest total fee of a trip from station 0 that stops at station i",
          ["`dp[i]` = the cheapest fee among stations i − k to i", "`dp[i]` = the cheapest total fee from station i to the last station"],
          "A trip to i makes its last hop from a station in [i − k, i − 1] and then pays fees[i]; the answer is the last station's cell."),
        note: "A long array: the totals can grow past an int for long trips (they cannot here, but the habit matters).",
        view: { board: bd(), strips: [strip()] }
      });
      dp[0] = fees[0]; filled[0] = true;
      deque = [0];
      T.step("Start at station 0", "deque.addLast(0);", { dp, deque: deque.slice() }, {
        ask: ask.number("What is `dp[0]`?", fees[0], "The trip starts at station 0 and pays its fee."),
        note: `dp[0] = ${fees[0]}, and station 0 is the only one in the deque.`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[R, 0]], label: "dp[0]", text: `dp[0] = fees[0] = ${fees[0]}.` } } }), strips: [strip()] }
      });
      for (let i = 1; i < n; i++) {
        reach = [Math.max(0, i - k), i - 1];
        while (deque[0] < i - k) {
          const gone = deque.shift();
          T.step("Drop stations out of reach", "deque.pollFirst();", { i, deque: deque.slice(), dp }, {
            ask: ask.number(`Station i = ${i} can be reached only from stations ${Math.max(0, i - k)} to ${i - 1}. The front station ${gone} is too far back and leaves. Which station is at the front now?`, deque[0], `After ${gone} leaves, the front is station ${deque[0]}.`),
            note: `Station ${gone} is more than ${k} stations behind ${i}: it can never be used again.`,
            view: { board: bd(at("the front of the deque")), strips: [strip()] }
          });
        }
        const front = deque[0];
        dp[i] = dp[front] + fees[i]; filled[i] = true;
        T.step("Hop from the cheapest station in reach", "dp[i] = dp[deque.peekFirst()] + fees[i];", { i, deque: deque.slice(), dp }, {
          ask: ask.number(`The front of the deque is station ${front}. What is \`dp[${i}]\`?`, dp[i], `The cheapest station in reach is the front: dp[${front}] + fees[${i}] = ${dp[front]} + ${fees[i]} = ${dp[i]}.`),
          note: `dp[${i}] = dp[${front}] + ${fees[i]} = ${dp[i]}, without scanning the window.`,
          view: { board: bd({ board: { focus: { t: "dp", cells: [[R, i]], deps: [{ t: "dp", r: R, c: front, label: `dp[${front}] (the front)` }], band: band(), label: `dp[${i}]`, text: `dp[${front}] + fees[${i}] = ${dp[front]} + ${fees[i]} = ${dp[i]}.` } } }), strips: [strip()] }
        });
        while (deque.length && dp[deque[deque.length - 1]] >= dp[i]) {
          const gone = deque.pop();
          T.step("Keep the deque increasing", "deque.pollLast();", { i, deque: deque.slice(), dp }, {
            ask: deque.length ? ask.number(`The back station ${gone} has dp = ${dp[gone]} >= dp[${i}] = ${dp[i]}, so it leaves. Which station is at the back now?`, deque[deque.length - 1], `Station ${deque[deque.length - 1]} is the new back.`)
              : ask.number(`The back station ${gone} has dp = ${dp[gone]} >= dp[${i}] = ${dp[i]}, so it leaves. How many stations are left in the deque?`, 0, "It was the last one: the deque is empty."),
            note: `Station ${gone} is no cheaper than ${i} and leaves the window earlier, so it can never be the best again.`,
            view: { board: bd(at("the back of the deque")), strips: [strip()] }
          });
        }
        deque.push(i);
        T.step("Keep the deque increasing", "deque.addLast(i);", { i, deque: deque.slice(), dp }, {
          ask: ask.number(`Station ${i} joins at the back. How many stations does the deque hold now?`, deque.length, `The deque is ${list(deque)}.`),
          note: `deque = ${list(deque)}, dp values ${list(deque.map(st => dp[st]))}: increasing from front to back.`,
          view: { board: bd(at("the deque")), strips: [strip()] }
        });
      }
      reach = null;
      T.step("Return the answer", "return dp[n - 1];", { dp, deque: deque.slice() }, {
        ask: ask.number("What does `cheapestHops` return?", dp[n - 1], `The last station: dp[${n - 1}] = ${dp[n - 1]}.`),
        note: `The cheapest trip costs ${dp[n - 1]}. Scanning k cells for every station would be O(n·k); every station enters and leaves the deque at most once, so this is O(n).`,
        view: { board: bd({ board: { focus: { t: "dp", cells: [[R, n - 1]], preview: false, kicker: "Answer", label: `dp[${n - 1}]`, text: `the answer is dp[${n - 1}] = ${dp[n - 1]}.` } } }), strips: [strip()] }
      });
      T.finish();
    }
  });

})();
