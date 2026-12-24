/* graph.js · the "Graph lab" family: BFS layers, DFS colours, multi-source grid BFS, Kahn's
 * queue, Dijkstra's priority queue with stale entries, the 0-1 BFS deque, Bellman-Ford rounds,
 * Kruskal and Prim, low-links with bridges and cut vertices, Kosaraju's two passes, Hierholzer's
 * Euler path and BFS two-colouring. In every trace the learner predicts which vertex is
 * processed next.
 *
 * This file also defines the shared part W.parts.graph: round nodes and straight edges at fixed
 * positions (a circle for a graph, rows and columns for a grid), node states drawn as patterns
 * and written as words, u and v as rings and tags, directed edges with drawn arrowheads, and a
 * text equivalent in W.parts.describeGraph. See docs/WIDGETS.md, the section on the graph,
 * range and complexity families.
 *
 * Each engine records the steps of the Java method in practice/widgets/graph/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). Long.MAX_VALUE and Integer.MAX_VALUE
 * stand for "not reached" and are drawn as INF. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, enc } = W;
  const { esc, num, plural } = W._h;

  const LMAX = 9223372036854775807;                 // Long.MAX_VALUE as a double (2^63)
  const IMAX = 2147483647;                          // Integer.MAX_VALUE
  const inf = v => (v === LMAX || v === IMAX ? "INF" : num(v));

  // ================================================================ shared part: graph
  const NODE_STATES = { plain: 1, frontier: 1, grey: 1, done: 1, side0: 1, side1: 1, comp0: 1, comp1: 1, comp2: 1, comp3: 1, wall: 1, faded: 1 };
  const EDGE_STATES = { plain: 1, faint: 1, tree: 1, active: 1, back: 1, skip: 1, used: 1, bridge: 1, conflict: 1 };
  const r2 = v => Math.round(v * 100) / 100;
  const s10 = v => (Math.round(v * 100) / 10).toFixed(1);

  /** Node centres in rem: a circle (vertex 0 at the top, then clockwise) or a grid (nodes carry r and c). */
  function graphLayout(sp) {
    const nodes = sp.nodes || [];
    const pos = new Map();
    if (sp.layout === "grid") {
      const D = 2.2, px = D + 0.85, py = D + 0.85, left = 1.3, top = 1.25;
      let rows = 0, cols = 0;
      for (const nd of nodes) { rows = Math.max(rows, nd.r + 1); cols = Math.max(cols, nd.c + 1); }
      for (const nd of nodes) pos.set(nd.id, { x: left + nd.c * px + D / 2, y: top + nd.r * py + D / 2 });
      return { pos, D, w: left + cols * px - 0.85 + 0.3, h: top + rows * py - 0.85 + 0.3, rows, cols, px, py, left, top };
    }
    const n = nodes.length, D = 2.5, mx = 1.15, tagH = 1.25, subH = 1.25;
    const R = n <= 1 ? 0 : Math.max(n <= 3 ? 3.6 : 5, (D + 2.1) / (2 * Math.sin(Math.PI / n)));
    nodes.forEach((nd, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, n);
      pos.set(nd.id, { x: mx + D / 2 + R + R * Math.cos(a), y: tagH + D / 2 + R + R * Math.sin(a) });
    });
    return { pos, D, w: 2 * mx + D + 2 * R, h: tagH + D + 2 * R + subH };
  }

  /**
   * Places each node's sub line and tag next to it: the first of the preferred sides (below,
   * above, right, left) whose box stays on the canvas and clear of every node and of the labels
   * placed before it. Returns Map(id → { sub: { x, y }, tag: { x, y } }) with box centres in rem;
   * the boxes are added to taken, so edge labels can avoid them too.
   */
  function placeNodeText(nodes, lay, taken) {
    const out = new Map();
    const rad = lay.D / 2;
    const clear = (x, y, w, h) => x - w / 2 >= 0.05 && x + w / 2 <= lay.w - 0.05 && y - h / 2 >= 0 && y + h / 2 <= lay.h &&
      !nodes.some(nd => { const p = lay.pos.get(nd.id); return Math.abs(p.x - x) < w / 2 + rad - 0.12 && Math.abs(p.y - y) < h / 2 + rad - 0.12; }) &&
      !taken.some(b => Math.abs(b.x - x) < (b.w + w) / 2 + 0.04 && Math.abs(b.y - y) < (b.h + h) / 2 + 0.02);
    const spots = (p, w, h) => ({
      below: [p.x, p.y + rad + 0.08 + h / 2], above: [p.x, p.y - rad - 0.1 - h / 2],
      right: [p.x + rad + 0.12 + w / 2, p.y], left: [p.x - rad - 0.12 - w / 2, p.y]
    });
    const place = (nd, text, w, order) => {
      const p = lay.pos.get(nd.id), h = 1.02, s = spots(p, w, h);
      let pick = null;
      for (const side of order) { const [x, y] = s[side]; if (clear(x, y, w, h)) { pick = { x, y }; break; } }
      if (!pick) { const [x, y] = s[order[0]]; pick = { x, y }; }
      taken.push({ x: pick.x, y: pick.y, w, h });
      return pick;
    };
    for (const nd of nodes) if (nd.sub) out.set(nd.id, { sub: place(nd, nd.sub, String(nd.sub).length * 0.43 + 0.5, ["below", "above", "right", "left"]) });
    for (const nd of nodes) if (nd.tag) {
      const o = out.get(nd.id) || {};
      o.tag = place(nd, nd.tag, String(nd.tag).length * 0.42 + 0.75, o.sub && o.sub.y < lay.pos.get(nd.id).y ? ["below", "right", "left", "above"] : ["above", "right", "left", "below"]);
      out.set(nd.id, o);
    }
    return out;
  }

  /** Places edge labels along their lines so that they avoid the nodes, the node text and each other. */
  function placeLabels(items, nodes, lay, taken) {
    const boxes = (taken || []).map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
    const hitsNode = (x, y, w, h) => nodes.some(nd => { const p = lay.pos.get(nd.id); return Math.abs(p.x - x) < w / 2 + lay.D / 2 - 0.15 && Math.abs(p.y - y) < h / 2 + lay.D / 2 - 0.15; });
    const hitsBox = (x, y, w, h) => boxes.some(b => Math.abs(b.x - x) < (b.w + w) / 2 + 0.05 && Math.abs(b.y - y) < (b.h + h) / 2 + 0.02);
    for (const it of items) {
      const w = String(it.text).length * 0.47 + 0.55, h = 1.05;
      let best = null;
      for (const t of [0.5, 0.38, 0.62, 0.3, 0.7, 0.44, 0.56]) {
        const x = it.x1 + (it.x2 - it.x1) * t, y = it.y1 + (it.y2 - it.y1) * t;
        if (!hitsNode(x, y, w, h) && !hitsBox(x, y, w, h)) { best = { x, y }; break; }
        if (!best) best = { x, y, fallback: true };
      }
      it.lx = best.x; it.ly = best.y;
      boxes.push({ x: best.x, y: best.y, w, h });
    }
  }

  /**
   * graph(spec, ctx) → a drawing of a graph or a grid. spec: { name, caption, layout: "circle" | "grid",
   * directed, nodes: [{ id, label, sub, state, ring: "u" | "v", tag, source, r, c }], edges: [{ from,
   * to, label, state }], legend: [["node" | "ring" | "edge", state, text]], emptyText }. Node states
   * (each a pattern or fill as well as a colour): plain, frontier, grey, done, side0, side1, comp0-3,
   * wall, faded. Edge states (each a width or dash pattern): plain, faint, tree, active, back, skip,
   * used, bridge, conflict. Nodes whose state, ring or sub changed since ctx.from flash briefly.
   */
  W.parts.graph = function (sp, ctx) {
    ctx = ctx || {};
    const nodes = sp.nodes || [];
    const name = sp.name || "graph";
    const head = `<p class="wg-strip-name">${esc(name)}${sp.caption ? ` <span class="wg-strip-cap">${W._h.rich(sp.caption)}</span>` : ""}</p>`;
    if (!nodes.length) return `<div class="wg-graph is-empty">${head}<p class="wg-empty">${esc(sp.emptyText || "The graph is empty.")}</p></div>`;
    const lay = graphLayout(sp);
    const D = lay.D, rad = D / 2;
    const grid = sp.layout === "grid";
    const has = new Set((sp.edges || []).map(e => e.from + ">" + e.to));
    let lines = "", arrows = "";
    const labels = [];
    for (const e of sp.edges || []) {
      const p = lay.pos.get(e.from), q = lay.pos.get(e.to);
      if (!p || !q) continue;
      const st = EDGE_STATES[e.state] ? e.state : "plain";
      let dx = q.x - p.x, dy = q.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      let ox = 0, oy = 0;
      if (sp.directed && has.has(e.to + ">" + e.from)) { ox = -uy * 0.3; oy = ux * 0.3; }
      const x1 = p.x + ux * rad + ox, y1 = p.y + uy * rad + oy;
      let x2 = q.x - ux * rad + ox, y2 = q.y - uy * rad + oy;
      if (sp.directed) {
        const tx = x2 - ux * 0.04, ty = y2 - uy * 0.04, bx = tx - ux * 0.72, by = ty - uy * 0.72;
        arrows += `<polygon class="wg-garrow st-${st}" points="${s10(tx)},${s10(ty)} ${s10(bx - uy * 0.33)},${s10(by + ux * 0.33)} ${s10(bx + uy * 0.33)},${s10(by - ux * 0.33)}"/>`;
        x2 = bx; y2 = by;
      }
      lines += `<line class="wg-gedge st-${st}" x1="${s10(x1)}" y1="${s10(y1)}" x2="${s10(x2)}" y2="${s10(y2)}"/>`;
      if (e.label != null && e.label !== "") labels.push({ text: e.label, st, x1, y1, x2: sp.directed ? x2 + ux * 0.72 : x2, y2: sp.directed ? y2 + uy * 0.72 : y2 });
    }
    const taken = [];
    const text = placeNodeText(nodes.filter(nd => nd.state !== "wall"), lay, taken);
    placeLabels(labels, nodes.filter(nd => nd.state !== "wall"), lay, taken);
    const fromG = ctx.from && ctx.from.view && ctx.from.view.graph;
    const before = new Map(fromG ? (fromG.nodes || []).map(nd => [nd.id, nd]) : []);
    let html = "";
    if (grid) {
      for (let c = 0; c < lay.cols; c++) html += `<span class="wg-gaxis" style="left:${r2(lay.left + c * lay.px + D / 2)}rem;top:0.15rem">${c}</span>`;
      for (let r = 0; r < lay.rows; r++) html += `<span class="wg-gaxis is-row" style="left:0.45rem;top:${r2(lay.top + r * lay.py + D / 2 - 0.45)}rem">${r}</span>`;
    }
    for (const nd of nodes) {
      const p = lay.pos.get(nd.id);
      const st = NODE_STATES[nd.state] ? nd.state : "plain";
      const old = before.get(nd.id);
      const changed = !ctx.reduced && ctx.from && old && (old.state !== nd.state || (old.ring || "") !== (nd.ring || "") || (old.sub || "") !== (nd.sub || "") || String(old.label) !== String(nd.label));
      const cls = `wg-gnode st-${st}${nd.ring ? " ring-" + esc(nd.ring) : ""}${nd.source ? " is-source" : ""}${grid ? " is-cell" : ""}${changed ? " is-changed" : ""}`;
      html += `<span class="${cls}" style="left:${r2(p.x - rad)}rem;top:${r2(p.y - rad)}rem;width:${D}rem;height:${D}rem"><span class="wg-gnode-label">${esc(nd.label == null ? "" : nd.label)}</span></span>`;
      const at = text.get(nd.id) || {};
      if (nd.tag && at.tag) html += `<span class="wg-gnode-tag${nd.ring ? " ring-" + esc(nd.ring) : ""}" style="left:${r2(at.tag.x)}rem;top:${r2(at.tag.y)}rem">${esc(nd.tag)}</span>`;
      if (nd.sub && at.sub) html += `<span class="wg-gnode-sub" style="left:${r2(at.sub.x)}rem;top:${r2(at.sub.y)}rem">${esc(nd.sub)}</span>`;
    }
    for (const l of labels) html += `<span class="wg-glabel st-${l.st}" style="left:${r2(l.lx)}rem;top:${r2(l.ly)}rem">${esc(l.text)}</span>`;
    const legend = (sp.legend || []).length ? `<ul class="wg-graph-legend">${sp.legend.map(([kind, st, text]) => `<li>${swatch(kind, st)}<span>${W._h.rich(text)}</span></li>`).join("")}</ul>` : "";
    return `<div class="wg-graph" data-graph="${esc(name)}">${head}<div class="wg-scroll" data-wg-scroll="${esc(name)}"><div class="wg-graph-canvas" style="width:${r2(lay.w)}rem;height:${r2(lay.h)}rem">` +
      `<svg class="wg-graph-edges" viewBox="0 0 ${s10(lay.w)} ${s10(lay.h)}" width="100%" height="100%" aria-hidden="true" focusable="false">${lines}${arrows}</svg>${html}</div></div>${legend}</div>`;
  };
  function swatch(kind, st) {
    if (kind === "edge") return `<svg class="wg-geswatch" viewBox="0 0 30 12" width="30" height="12" aria-hidden="true" focusable="false"><line class="wg-gedge st-${esc(st)}" x1="2" y1="6" x2="28" y2="6"/></svg>`;
    if (kind === "ring") return `<span class="wg-gswatch st-plain ring-${esc(st)}" aria-hidden="true"></span>`;
    if (kind === "source") return `<span class="wg-gswatch st-plain is-source" aria-hidden="true"></span>`;
    return `<span class="wg-gswatch st-${esc(st)}${st === "wall" ? " is-cell" : ""}" aria-hidden="true"></span>`;
  }
  /** A plain-text summary of a graph spec, for screen readers: every vertex with its state, and the edges that are not plain. */
  W.parts.describeGraph = function (sp) {
    const nodes = sp.nodes || [];
    if (!nodes.length) return `${sp.name || "Graph"}: empty`;
    const words = {};
    for (const [kind, st, text] of sp.legend || []) words[kind + ":" + st] = String(text).replace(/`/g, "");
    const nodeText = nd => {
      const bits = [];
      if (nd.state && nd.state !== "plain" && words["node:" + nd.state]) bits.push(words["node:" + nd.state]);
      if (nd.ring) bits.push(nd.ring === "u" ? "marked u" : "marked v");
      if (nd.source) bits.push("source");
      if (nd.sub) bits.push(nd.sub);
      return bits.length ? ` (${bits.join(", ")})` : "";
    };
    if (sp.layout === "grid") {
      const rows = [];
      for (const nd of nodes) (rows[nd.r] = rows[nd.r] || []).push(nd.state === "wall" ? "wall" : `${nd.label === "" || nd.label == null ? "not reached" : nd.label}${nodeText(Object.assign({}, nd, { sub: "" }))}`);
      return `${sp.name || "Grid"}, ${plural(rows.length, "row")}: ` + rows.map((r, i) => `row ${i}: ${r.join(", ")}`).join("; ");
    }
    const edges = (sp.edges || []).filter(e => e.state && e.state !== "plain" && e.state !== "faint").map(e => `${e.from} ${sp.directed ? "to" : "and"} ${e.to}${e.label !== "" && e.label != null ? " (" + e.label + ")" : ""}: ${words["edge:" + e.state] || e.state}`);
    return `${sp.name || "Graph"}, ${sp.directed ? "directed" : "undirected"}, ${plural(nodes.length, "vertex", "vertices")}, ${plural((sp.edges || []).length, "edge")}: ` + nodes.map(nd => `${nd.label}${nodeText(nd)}`).join("; ") + (edges.length ? `. Marked edges: ${edges.join("; ")}` : "");
  };

  W.renderer("graph", {
    render(step, ctx) {
      const v = step.view || {};
      const g = v.graph ? W.parts.graph(v.graph, ctx) : "";
      const tables = (v.tables || []).map(t => `<div class="wg-scroll gr-tscroll" data-wg-scroll="${esc(String(t.caption || "table").split(/[:;]/)[0].slice(0, 48))}">${W.parts.table(t)}</div>`).join("");
      const side = W.parts.view({ strips: v.strips, facts: v.facts }, ctx) + tables + W.parts.view({ list: v.list, callout: v.callout }, ctx);
      return `<div class="gr"><div class="gr-pair"><div class="gr-draw">${g}</div><div class="gr-side">${side}</div></div></div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = [];
      if (v.graph) out.push(W.parts.describeGraph(v.graph));
      for (const t of v.tables || []) out.push(W.parts.describe({ table: t }).replace(/\.$/, ""));
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, list: v.list, callout: v.callout });
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ") + ".";
    }
  });

  // ================================================================ helpers for the engines
  const list = a => "[" + a.map(x => (Array.isArray(x) ? list(x) : inf(x))).join(", ") + "]";
  const ekey = (u, v, directed) => (directed ? u + ">" + v : Math.min(u, v) + "-" + Math.max(u, v));
  function adjacency(n, edges, directed) {
    const adj = Array.from({ length: n }, () => []);
    for (const e of edges) {
      adj[e[0]].push(e[1]);
      if (!directed) adj[e[1]].push(e[0]);
    }
    return adj;
  }
  function wadjacency(n, edges, directed) {
    const adj = Array.from({ length: n }, () => []);
    for (const e of edges) {
      adj[e[0]].push([e[1], e[2]]);
      if (!directed) adj[e[1]].push([e[0], e[2]]);
    }
    return adj;
  }
  /** Checks n, the edges (in range, no loops, no repeats, weights in range) and the source. */
  function checkGraph(input, o) {
    const n = input.n, maxN = o.maxN || 10;
    if (!(n >= 1 && n <= maxN)) return { field: "n", message: `n must be from 1 to ${maxN}: the drawing has room for ${maxN} vertices.` };
    const directed = o.directed === "field" ? !!input.directed : !!o.directed;
    const seen = new Set();
    for (let i = 0; i < input.edges.length; i++) {
      const e = input.edges[i], u = e[0], v = e[1];
      const text = `edges[${i}] = [${e.join(", ")}]`;
      if (u < 0 || u >= n || v < 0 || v >= n) return { field: "edges", message: `${text}: the vertices are numbered 0 to ${n - 1}.` };
      if (u === v) return { field: "edges", message: `${text} is a loop; join two different vertices.` };
      const k = ekey(u, v, directed);
      if (seen.has(k)) return { field: "edges", message: `${text} repeats the edge ${directed ? `from ${u} to ${v}` : `between ${u} and ${v}`}; give each edge once.` };
      seen.add(k);
      if (o.weighted && (e[2] < o.minW || e[2] > o.maxW)) return { field: "edges", message: `${text}: the weight must be from ${num(o.minW)} to ${o.maxW}${o.minW === 0 && o.maxW === 1 ? " (0-1 BFS needs weights 0 and 1)" : ""}.` };
    }
    if (o.source && !(input.source >= 0 && input.source < n)) return { field: "source", message: `source must be a vertex from 0 to ${n - 1}.` };
    return null;
  }
  const GLIMITS = { items: 14, abs: 999 };
  /** The adjacency lists as a table, the row of u marked. */
  function adjTable(adj, u, o) {
    o = o || {};
    const marks = {};
    if (u != null && u >= 0) marks[u] = { text: o.uText || "u", tone: "accent" };
    return {
      caption: o.caption || "adj: the loop tries the neighbours in this order",
      head: ["vertex", o.weighted ? "neighbours (weight)" : "neighbours"],
      rows: adj.map((l, i) => [i, l.length ? l.map(x => (Array.isArray(x) ? `${x[0]} (${num(x[1])})` : String(x))).join(", ") : "none"]),
      marks
    };
  }
  /** A strip of one value per vertex, with u and v as pointers. */
  function vstrip(name, values, o) {
    o = o || {};
    const pointers = [];
    if (o.u != null && o.u >= 0) pointers.push({ name: "u", at: o.u, kind: "a" });
    if (o.v != null && o.v >= 0) pointers.push({ name: "v", at: o.v, kind: "b" });
    return { name, caption: o.caption || "", values: values.map(x => (typeof x === "number" ? inf(x) : x)), pointers, marks: o.marks || [], below: o.below || [], belowLabel: o.belowLabel || "", emptyText: o.emptyText || "No vertices." };
  }
  /** A queue, deque or stack as a strip, front (or top) first, with a pointer at the front. */
  function qstrip(name, items, o) {
    o = o || {};
    const text = x => (Array.isArray(x) ? (o.pair ? x.join(",") : list(x)) : inf(x));
    return {
      name, caption: o.caption || "front first", values: items.map(text),
      pointers: items.length && o.front !== false ? [{ name: o.frontName || "front", at: 0, kind: "d" }].concat(o.back && items.length > 1 ? [{ name: "back", at: items.length - 1, kind: "c" }] : []) : [],
      marks: o.marks || [], below: o.below || [], belowLabel: o.belowLabel || "", emptyText: o.emptyText || `The ${name} is empty.`
    };
  }
  const nodeSpec = (n, f) => Array.from({ length: n }, (_, i) => Object.assign({ id: i, label: String(i), state: "plain" }, f(i)));
  const tagFor = (i, u, v, source) => (i === u ? "u" : i === v ? "v" : i === source ? "source" : "");
  const ringFor = (i, u, v) => (i === u ? "u" : i === v ? "v" : "");

  // ================================================================ BFS
  W.engine("graph", "bfs", {
    title: "Breadth-first search: layers and distances",
    code: `static int[] bfs(int n, int[][] edges, boolean directed, int source) {
    List<List<Integer>> adj = adjacency(n, edges, directed);
    int[] dist = new int[n];
    Arrays.fill(dist, -1);
    Deque<Integer> queue = new ArrayDeque<>();
    dist[source] = 0;
    queue.offer(source);
    while (!queue.isEmpty()) {
        int u = queue.poll();
        for (int v : adj.get(u)) {
            if (dist[v] == -1) {
                dist[v] = dist[u] + 1;
                queue.offer(v);
            }
        }
    }
    return dist;
}

static List<List<Integer>> adjacency(int n, int[][] edges, boolean directed) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(e[1]);
        if (!directed) {
            adj.get(e[1]).add(e[0]);
        }
    }
    return adj;
}`,
    example: { n: 6, edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [2, 5]], directed: false, source: 0 },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: "field", source: true }),
    run(input, S) {
      const { n, edges, directed, source } = input;
      const adj = adjacency(n, edges, directed);
      const dist = new Array(n).fill(-1);
      const queue = [], done = new Set(), parent = new Array(n).fill(-1);
      const view = (u, v) => {
        const layers = [];
        dist.forEach((d, i) => { if (d >= 0) (layers[d] = layers[d] || []).push(i); });
        return {
          graph: {
            name: "graph", caption: directed ? "directed: edges point one way" : "undirected", directed,
            nodes: nodeSpec(n, i => ({ state: done.has(i) ? "done" : queue.includes(i) ? "frontier" : "plain", ring: ringFor(i, u, v), tag: tagFor(i, u, v, source), sub: dist[i] >= 0 ? `d = ${dist[i]}` : "" })),
            edges: edges.map(e => ({ from: e[0], to: e[1], state: (u === e[0] && v === e[1]) || (!directed && u === e[1] && v === e[0]) ? "active" : parent[e[1]] === e[0] || (!directed && parent[e[0]] === e[1]) ? "tree" : "plain" })),
            legend: [["node", "plain", "white: not discovered"], ["node", "frontier", "in the queue"], ["node", "done", "polled: finished"], ["ring", "u", "u: the vertex being processed"], ["ring", "v", "v: the neighbour being checked"], ["edge", "tree", "tree edge: how a vertex was discovered"], ["edge", "active", "the edge being checked"]]
          },
          strips: [
            qstrip("queue", queue, { below: queue.map((x, i) => ({ at: i, text: `d${dist[x]}`, tone: "muted" })), belowLabel: "Under each vertex: its dist. The queue never holds more than two neighbouring layers." }),
            vstrip("dist", dist, { u, v, caption: "edges on a shortest path from the source; -1 = not discovered" })
          ],
          tables: [adjTable(adj, u)],
          list: { caption: "BFS layers so far", items: layers.map((l, d) => ({ text: `layer ${d}: ${l.join(", ")}` })) }
        };
      };
      S.set({ invariant: "The queue holds vertices in order of distance: some of layer d at the front, then layer d + 1 behind them. A vertex gets its dist when it is first discovered, and that value is final, because BFS reaches every vertex first along a shortest path." });
      dist[source] = 0;
      queue.push(source);
      S.step("Start at the source", "queue.offer(source);", { queue: queue.slice(), dist: dist.slice() }, {
        note: `dist[${source}] = 0 and the source waits in the queue. Every other vertex has dist -1: not discovered yet.`,
        view: view(-1, -1)
      });
      const opts = ["discover v: dist[v] = dist[u] + 1, then offer v", "skip v: it already has a distance"];
      while (queue.length) {
        const u = queue.shift();
        done.add(u);
        S.step("Take the next vertex from the queue", "int u = queue.poll();", { u, queue: queue.slice(), dist: dist.slice() }, {
          ask: ask.number("Which vertex does `queue.poll()` return next?", u, `The queue is first in, first out: ${u} is at the front${dist[u] > 0 ? `, discovered before the others still waiting` : ""}.`),
          note: `${u} (layer ${dist[u]}) leaves the front of the queue. Its neighbours are tried in the order of adj[${u}]: ${adj[u].length ? adj[u].join(", ") : "it has none"}.`,
          view: view(u, -1)
        });
        for (const v of adj[u]) {
          if (dist[v] !== -1) {
            S.step("Check each neighbour", "if (dist[v] == -1) {", { u, v, queue: queue.slice(), dist: dist.slice() }, {
              ask: ask.choice(`u = ${u} looks at its neighbour v = ${v}. What happens?`, opts, opts[1], `dist[${v}] = ${dist[v]}: ${v} was discovered earlier, so this edge adds nothing.`),
              note: `${v} already has dist ${dist[v]}${v === source ? " (it is the source)" : ""}. A vertex is discovered once, at its smallest distance.`,
              view: view(u, v)
            });
          }
          if (dist[v] === -1) {
            dist[v] = dist[u] + 1;
            parent[v] = u;
            queue.push(v);
            S.step("Check each neighbour", "queue.offer(v);", { u, v, queue: queue.slice(), dist: dist.slice() }, {
              ask: ask.choice(`u = ${u} looks at its neighbour v = ${v}. What happens?`, opts, opts[0], `dist[${v}] was -1, so ${v} is new: dist[${v}] = dist[${u}] + 1 = ${dist[v]}.`),
              note: `${v} joins layer ${dist[v]} and the back of the queue. The edge ${u} - ${v} becomes a tree edge.`,
              view: view(u, v)
            });
          }
        }
      }
      const max = Math.max(...dist);
      const lost = dist.filter(d => d === -1).length;
      S.step("Return the distances", "return dist;", { dist: dist.slice() }, {
        ask: ask.number("The queue is empty, so BFS stops. What is the largest value in `dist`?", max, `The deepest layer is layer ${max}${lost ? `; ${plural(lost, "vertex", "vertices")} stayed at -1` : ""}.`),
        note: `Every vertex reachable from ${source} has its distance${lost ? `; ${plural(lost, "vertex", "vertices")} cannot be reached and keep${lost === 1 ? "s" : ""} -1` : ""}. Each vertex is polled once and each edge checked once from each end it is stored at: O(n + m).`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ DFS with colours
  W.engine("graph", "dfs", {
    title: "Depth-first search: white, grey and black",
    code: `enum Color { WHITE, GREY, BLACK }

static List<List<Integer>> adj;
static Color[] color;
static List<Integer> order;
static boolean directed;
static int backEdges;

static List<Integer> dfsOrder(int n, int[][] edges, boolean isDirected, int source) {
    directed = isDirected;
    adj = adjacency(n, edges, directed);
    color = new Color[n];
    Arrays.fill(color, Color.WHITE);
    order = new ArrayList<>();
    backEdges = 0;
    dfs(source, -1);
    return order;
}

static void dfs(int u, int parent) {
    color[u] = Color.GREY;
    order.add(u);
    for (int v : adj.get(u)) {
        if (color[v] == Color.WHITE) {
            dfs(v, u);
        } else if (color[v] == Color.GREY && (directed || v != parent)) {
            backEdges++;
        }
    }
    color[u] = Color.BLACK;
}

static List<List<Integer>> adjacency(int n, int[][] edges, boolean directed) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(e[1]);
        if (!directed) {
            adj.get(e[1]).add(e[0]);
        }
    }
    return adj;
}`,
    example: { n: 6, edges: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 5], [5, 3]], directed: true, source: 0 },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: "field", source: true }),
    run(input, S) {
      const { n, edges, directed, source } = input;
      const adj = adjacency(n, edges, directed);
      const color = new Array(n).fill("WHITE");
      const order = [], frames = [], parentOf = new Array(n).fill(-1), back = new Set();
      let backEdges = 0;
      const word = { WHITE: "white", GREY: "grey", BLACK: "black" };
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: directed ? "directed" : "undirected", directed,
          nodes: nodeSpec(n, i => ({ state: color[i] === "GREY" ? "grey" : color[i] === "BLACK" ? "done" : "plain", ring: ringFor(i, u, v), tag: tagFor(i, u, v, source), sub: word[color[i]] })),
          edges: edges.map(e => {
            const k = ekey(e[0], e[1], directed);
            const cur = (u === e[0] && v === e[1]) || (!directed && u === e[1] && v === e[0]);
            return { from: e[0], to: e[1], state: cur ? "active" : back.has(k) ? "back" : parentOf[e[1]] === e[0] || (!directed && parentOf[e[0]] === e[1]) ? "tree" : "plain" };
          }),
          legend: [["node", "plain", "white: not visited"], ["node", "grey", "grey: on the call stack"], ["node", "done", "black: finished"], ["ring", "u", "u: the running call"], ["ring", "v", "v: the neighbour being looked at"], ["edge", "tree", "tree edge"], ["edge", "back", "back edge: closes a cycle"], ["edge", "active", "the edge being looked at"]]
        },
        strips: [
          { name: "stack", caption: "the call stack, bottom first: exactly the grey vertices", values: frames.map(String), pointers: frames.length ? [{ name: "top", at: frames.length - 1, kind: "a" }] : [], emptyText: "No call is running." },
          { name: "order", caption: "the order in which vertices turned grey", values: order.map(String), emptyText: "Nothing visited yet." }
        ],
        facts: [["back edges", backEdges, backEdges ? "bad" : ""]],
        tables: [adjTable(adj, u)]
      });
      S.set({ invariant: "Grey vertices are exactly the calls on the stack, from the source to u. A vertex turns black only after every vertex reachable from it through white vertices is black. An edge from u to a grey vertex is a back edge, so it closes a cycle (in an undirected graph, except the edge back to the parent)." });
      S.step("Start with every vertex white", "backEdges = 0;", { color: color.slice(), stack: frames.slice(), order: order.slice() }, {
        note: `Every vertex is white. dfs(${source}) starts the search; neighbours are tried in the order of adj.`,
        view: view(-1, -1)
      });
      const opts = directed
        ? ["go deeper: v is white, so call dfs(v)", "back edge: v is grey, still on the stack", "nothing: v is black, already finished"]
        : ["go deeper: v is white, so call dfs(v)", "back edge: v is grey, still on the stack", "nothing: v is black, already finished", "nothing: v is the parent, the tree edge seen again"];
      let first = true;
      const dfs = (u, parent) => {
        color[u] = "GREY";
        order.push(u);
        frames.push(u);
        parentOf[u] = parent;
        S.step("Visit u: colour it grey", "order.add(u);", { u, color: color.slice(), stack: frames.slice(), order: order.slice() }, {
          ask: first
            ? ask.number("`dfs(source)` starts. Which vertex turns grey first?", u, `The search starts at the source, ${u}.`)
            : ask.number("Which vertex does DFS visit next?", u, `${parent} tries its neighbours in the order of adj[${parent}]; ${u} is the first one still white, so DFS goes deeper there.`),
          note: `${u} turns grey and joins the call stack (depth ${frames.length}). Its neighbours, in order: ${adj[u].length ? adj[u].join(", ") : "none"}.`,
          view: view(u, -1)
        });
        first = false;
        for (const v of adj[u]) {
          const isBack = color[v] === "GREY" && (directed || v !== parent);
          if (color[v] !== "WHITE" && !isBack) {
            const ans = color[v] === "BLACK" ? opts[2] : opts[3];
            S.step("Look at a neighbour that is not white", "if (color[v] == Color.WHITE) {", { u, v, color: color.slice(), stack: frames.slice(), order: order.slice(), backEdges }, {
              ask: ask.choice(`u = ${u} looks at its neighbour v = ${v}. What does DFS do?`, opts, ans, color[v] === "BLACK" ? `${v} is black: everything reachable from it is done, so there is nothing to explore.` : `${v} is grey because it is u's parent: the undirected edge ${v} - ${u} is the tree edge seen from the other end, not a cycle.`),
              note: color[v] === "BLACK" ? `${v} is black, so the edge ${u} ${directed ? "->" : "-"} ${v} leads into finished work${directed ? " (a forward or cross edge)" : " (the other end of an edge already classified)"}.` : `${v} is ${u}'s parent: \`v != parent\` stops DFS from calling this a cycle.`,
              view: view(u, v)
            });
          }
          if (color[v] === "WHITE") dfs(v, u);
          else if (isBack) {
            backEdges++;
            back.add(ekey(u, v, directed));
            S.step("Look at a neighbour that is not white", "backEdges++;", { u, v, color: color.slice(), stack: frames.slice(), order: order.slice(), backEdges }, {
              ask: ask.choice(`u = ${u} looks at its neighbour v = ${v}. What does DFS do?`, opts, opts[1], `${v} is grey: it is on the call stack below ${u}, so ${u} ${directed ? "->" : "-"} ${v} leads back to an ancestor.`),
              note: `A back edge: the stack ${frames.join(", ")} plus ${u} ${directed ? "->" : "-"} ${v} closes the cycle ${frames.slice(frames.indexOf(v)).concat([v]).join(directed ? " -> " : " - ")}.`,
              view: view(u, v)
            });
          }
        }
        color[u] = "BLACK";
        S.step("Finish u: colour it black", "color[u] = Color.BLACK;", { u, color: color.slice(), stack: frames.slice(), order: order.slice() }, {
          ask: ask.number("Which vertex turns black next?", u, `${u} is the top of the stack and has no neighbour left to try, so dfs(${u}) finishes.`),
          note: `${u} is finished and dfs(${u}) returns${frames.length > 1 ? ` to ${frames[frames.length - 2]}` : ""}.`,
          view: view(u, -1)
        });
        frames.pop();
      };
      dfs(source, -1);
      const white = color.filter(c => c === "WHITE").length;
      S.step("Return the visit order", "return order;", { color: color.slice(), order: order.slice(), backEdges }, {
        ask: ask.number("The search is over. How many back edges did DFS find?", backEdges, backEdges ? `Each back edge closes a cycle${directed ? "" : " in the undirected graph"}.` : "No edge reached a grey vertex."),
        note: `order = ${list(order)}. ${backEdges ? `${plural(backEdges, "back edge")}: the graph has a cycle reachable from ${source}.` : `No back edge: no cycle is reachable from ${source}${directed ? ", and the vertices in reverse order of turning black form a topological order" : ""}.`}${white ? ` ${plural(white, "vertex", "vertices")} stayed white: not reachable from ${source}.` : ""}`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ grid BFS (multi-source)
  const cellText = (r, c) => `${r},${c}`;
  const cellAsk = (prompt, r, c, why) => ask.text(prompt, cellText(r, c), why, { accept: [`(${r},${c})`, `[${r},${c}]`, `${r};${c}`] });
  W.engine("graph", "grid-bfs", {
    title: "Multi-source BFS on a grid",
    code: `static int[][] gridBfs(String[] grid) {
    int rows = grid.length, cols = grid[0].length();
    int[][] dist = new int[rows][cols];
    Deque<int[]> queue = new ArrayDeque<>();
    for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
            dist[r][c] = -1;
            if (grid[r].charAt(c) == 'S') {
                dist[r][c] = 0;
                queue.offer(new int[]{r, c});
            }
        }
    }
    int[][] dirs = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
    while (!queue.isEmpty()) {
        int[] cell = queue.poll();
        int r = cell[0], c = cell[1];
        for (int[] d : dirs) {
            int nr = r + d[0], nc = c + d[1];
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
                continue;
            }
            if (grid[nr].charAt(nc) == '#' || dist[nr][nc] != -1) {
                continue;
            }
            dist[nr][nc] = dist[r][c] + 1;
            queue.offer(new int[]{nr, nc});
        }
    }
    return dist;
}`,
    example: { grid: ["S..#", ".#..", "...S"] },
    limits: { len: 6, str: 7 },
    validate: input => {
      const g = input.grid;
      if (!g.length) return { field: "grid", message: "grid needs at least one row." };
      if (!g[0].length) return { field: "grid", message: "The rows need at least one cell." };
      for (let i = 1; i < g.length; i++) if (g[i].length !== g[0].length) return { field: "grid", message: `Every row needs the same length: row 0 has ${g[0].length} cells and row ${i} has ${g[i].length}.` };
      return null;
    },
    run(input, S) {
      const grid = input.grid, rows = grid.length, cols = grid[0].length;
      const dist = Array.from({ length: rows }, () => new Array(cols).fill(0));
      const queue = [], done = new Set(), from = new Map();
      const id = (r, c) => r * cols + c;
      const copy = () => dist.map(row => row.slice());
      const view = (r, c, nr, nc) => {
        const nodes = [], edgesOut = [];
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const wall = grid[y][x] === "#";
          const k = id(y, x);
          nodes.push({ id: k, r: y, c: x, label: wall ? "#" : dist[y][x] >= 0 ? String(dist[y][x]) : "", state: wall ? "wall" : done.has(k) ? "done" : queue.some(q => q[0] === y && q[1] === x) ? "frontier" : "plain", ring: y === r && x === c ? "u" : y === nr && x === nc ? "v" : "", source: grid[y][x] === "S" });
          if (!wall && x + 1 < cols && grid[y][x + 1] !== "#") edgesOut.push([k, id(y, x + 1)]);
          if (!wall && y + 1 < rows && grid[y + 1][x] !== "#") edgesOut.push([k, id(y + 1, x)]);
        }
        const cur = r >= 0 && nr >= 0 ? ekey(id(r, c), id(nr, nc), false) : "";
        const reached = dist.reduce((a, row) => a + row.filter(d => d >= 0).length, 0);
        const open = grid.reduce((a, row) => a + row.split("").filter(ch => ch !== "#").length, 0);
        return {
          graph: {
            name: "grid", caption: "each open cell is a vertex joined to its open neighbours; the number in a cell is its dist", layout: "grid",
            nodes, edges: edgesOut.map(([a, b]) => { const k = ekey(a, b, false); return { from: a, to: b, state: k === cur ? "active" : from.get(b) === a || from.get(a) === b ? "tree" : "faint" }; }),
            legend: [["node", "plain", "open, not reached"], ["node", "frontier", "in the queue"], ["node", "done", "polled"], ["node", "wall", "# wall"], ["source", "source", "double border: an 'S' source"], ["ring", "u", "the cell being processed (r, c)"], ["ring", "v", "the neighbour just discovered (nr, nc)"], ["edge", "tree", "how a cell was reached"]]
          },
          strips: [qstrip("queue", queue, { pair: true, caption: "front first, as row,column", below: queue.map((q, i) => ({ at: i, text: `d${dist[q[0]][q[1]]}`, tone: "muted" })), belowLabel: "Under each cell: its dist." })],
          facts: [["reached", `${reached} of ${open} open cells`], ["sources", grid.reduce((a, row) => a + row.split("").filter(ch => ch === "S").length, 0)]]
        };
      };
      S.set({ invariant: "All sources start in the queue at distance 0, so the queue holds cells in order of distance from the nearest source, at most two neighbouring layers at a time. A cell's dist is set once, when it is first reached, and it is the distance to its nearest source." });
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        dist[r][c] = -1;
        if (grid[r][c] === "S") { dist[r][c] = 0; queue.push([r, c]); }
      }
      S.step("Put every source in the queue", "int[][] dirs = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};", { queue: queue.map(q => q.slice()), dist: copy() }, {
        note: queue.length ? `${plural(queue.length, "source")} start${queue.length === 1 ? "s" : ""} in the queue at distance 0, in reading order. Every other cell has dist -1.` : "There is no 'S' cell, so the queue starts empty and nothing will be reached.",
        view: view(-1, -1, -1, -1)
      });
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      while (queue.length) {
        const cell = queue.shift();
        const r = cell[0], c = cell[1];
        done.add(id(r, c));
        S.step("Take the next cell from the queue", "int r = cell[0], c = cell[1];", { r, c, queue: queue.map(q => q.slice()), dist: copy() }, {
          ask: cellAsk("Which cell does `queue.poll()` return next? Type it as row,column.", r, c, `(${r}, ${c}) is at the front of the queue${dist[r][c] ? `: it was reached before the cells behind it` : ": the sources were offered first, in reading order"}.`),
          note: `(${r}, ${c}) has dist ${dist[r][c]}. It tries up, down, left and right.`,
          view: view(r, c, -1, -1)
        });
        for (const d of dirs) {
          const nr = r + d[0], nc = c + d[1];
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          if (grid[nr][nc] === "#" || dist[nr][nc] !== -1) continue;
          dist[nr][nc] = dist[r][c] + 1;
          from.set(id(nr, nc), id(r, c));
          queue.push([nr, nc]);
          S.step("Discover an open neighbour", "queue.offer(new int[]{nr, nc});", { r, c, nr, nc, queue: queue.map(q => q.slice()), dist: copy() }, {
            ask: cellAsk(`(${r}, ${c}) tries up, down, left, right, skipping walls, the edge of the grid and cells already reached. Which cell does it discover next? Type it as row,column.`, nr, nc, `(${nr}, ${nc}) is ${d[0] < 0 ? "up" : d[0] > 0 ? "down" : d[1] < 0 ? "left" : "right"}, open and not reached yet.`),
            note: `dist[${nr}][${nc}] = dist[${r}][${c}] + 1 = ${dist[nr][nc]}, and (${nr}, ${nc}) joins the back of the queue.`,
            view: view(r, c, nr, nc)
          });
        }
      }
      let lost = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (grid[r][c] !== "#" && dist[r][c] === -1) lost++;
      S.step("Return the distances", "return dist;", { dist: copy() }, {
        ask: ask.number("The queue is empty. How many open cells were never reached (dist -1)?", lost, lost ? "Walls cut them off from every source." : "Every open cell is connected to a source."),
        note: `Each cell is polled at most once and tries 4 neighbours: O(rows × cols). Starting with all sources at once gives the distance to the nearest source in one pass${lost ? `; ${plural(lost, "open cell")} stay${lost === 1 ? "s" : ""} at -1` : ""}.`,
        view: view(-1, -1, -1, -1)
      });
    }
  });

  // ================================================================ Kahn's topological sort
  W.engine("graph", "kahn", {
    title: "Kahn's topological sort with in-degrees",
    code: `static List<Integer> topoOrder(int n, int[][] edges) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    int[] indegree = new int[n];
    for (int[] e : edges) {
        adj.get(e[0]).add(e[1]);
        indegree[e[1]]++;
    }
    Deque<Integer> queue = new ArrayDeque<>();
    for (int i = 0; i < n; i++) {
        if (indegree[i] == 0) {
            queue.offer(i);
        }
    }
    List<Integer> order = new ArrayList<>();
    while (!queue.isEmpty()) {
        int u = queue.poll();
        order.add(u);
        for (int v : adj.get(u)) {
            indegree[v]--;
            if (indegree[v] == 0) {
                queue.offer(v);
            }
        }
    }
    if (order.size() < n) {
        return List.of();
    }
    return order;
}`,
    example: { n: 6, edges: [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5]] },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: true }),
    run(input, S) {
      const { n, edges } = input;
      const adj = adjacency(n, edges, true);
      const indegree = new Array(n).fill(0);
      for (const e of edges) indegree[e[1]]++;
      const queue = [], order = [];
      const removed = new Set();
      let inQueue = false;
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: "directed: u -> v means u must come before v", directed: true,
          nodes: nodeSpec(n, i => ({ state: order.includes(i) ? "done" : queue.includes(i) ? "frontier" : "plain", ring: ringFor(i, u, v), tag: ringFor(i, u, v), sub: `in = ${indegree[i]}` })),
          edges: edges.map(e => ({ from: e[0], to: e[1], state: u === e[0] && v === e[1] ? "active" : removed.has(e[0] + ">" + e[1]) ? "used" : "plain" })),
          legend: [["node", "plain", "waiting for its in-degree to reach 0"], ["node", "frontier", "in the queue: in-degree 0"], ["node", "done", "output"], ["ring", "u", "u: just output"], ["edge", "used", "removed with its source"], ["edge", "active", "the edge being removed"]]
        },
        strips: [
          vstrip("indegree", indegree, { u, v, caption: "edges still coming in from vertices not yet output" }),
          inQueue ? qstrip("queue", queue) : null,
          inQueue ? { name: "order", caption: "the topological order so far", values: order.map(String), emptyText: "Nothing output yet." } : null
        ].filter(Boolean),
        tables: [adjTable(adj, u, { caption: "adj: out-neighbours in edge order" })]
      });
      S.set({ invariant: "indegree[v] counts the edges into v from vertices not yet output. A vertex whose count is 0 has no unfinished prerequisite, so it can come next; outputting it removes its edges. Every vertex in order comes after all of its prerequisites." });
      S.step("Count the in-degrees", "Deque<Integer> queue = new ArrayDeque<>();", { indegree: indegree.slice() }, {
        note: `indegree = ${list(indegree)}: each edge u -> v adds one to v.`,
        view: view(-1, -1)
      });
      for (let i = 0; i < n; i++) if (indegree[i] === 0) queue.push(i);
      inQueue = true;
      S.step("Queue every vertex with in-degree 0", "List<Integer> order = new ArrayList<>();", { indegree: indegree.slice(), queue: queue.slice() }, {
        ask: ask.number("How many vertices start in the queue?", queue.length, queue.length ? `The vertices with in-degree 0: ${queue.join(", ")}.` : "No vertex has in-degree 0: every vertex has a prerequisite, which means a cycle."),
        note: queue.length ? `${queue.join(", ")} ${queue.length === 1 ? "has" : "have"} no prerequisite, so ${queue.length === 1 ? "it can" : "they can"} come first.` : "The queue is empty: a cycle blocks every vertex.",
        view: view(-1, -1)
      });
      while (queue.length) {
        const u = queue.shift();
        order.push(u);
        S.step("Output the next vertex", "order.add(u);", { u, indegree: indegree.slice(), queue: queue.slice(), order: order.slice() }, {
          ask: ask.number("Which vertex does `queue.poll()` return next?", u, `${u} is at the front of the queue.`),
          note: `${u} is output (position ${order.length}). Its edges go next: ${adj[u].length ? adj[u].map(v => `${u} -> ${v}`).join(", ") : "it has none"}.`,
          view: view(u, -1)
        });
        for (const v of adj[u]) {
          indegree[v]--;
          removed.add(u + ">" + v);
          const zero = indegree[v] === 0;
          if (zero) queue.push(v);
          S.step("Remove the edges of u", zero ? "queue.offer(v);" : "indegree[v]--;", { u, v, indegree: indegree.slice(), queue: queue.slice(), order: order.slice() }, {
            ask: ask.number(`${u} is output, so the edge ${u} -> ${v} goes. What is \`indegree[${v}]\` now?`, indegree[v], `It was ${indegree[v] + 1}; one prerequisite of ${v} is done.`),
            note: zero ? `indegree[${v}] reaches 0: every prerequisite of ${v} is output, so ${v} joins the queue.` : `${v} still waits for ${plural(indegree[v], "edge")} from vertices not yet output.`,
            view: view(u, v)
          });
        }
      }
      const okAll = order.length === n;
      const fin = ["yes: order holds every vertex, a topological order", "no: a cycle kept some in-degrees above 0"];
      S.step("Check that every vertex was output", okAll ? "return order;" : "return List.of();", { indegree: indegree.slice(), order: order.slice() }, {
        ask: ask.choice("The queue is empty. Did every vertex make it into `order`?", fin, okAll ? fin[0] : fin[1], okAll ? `order has all ${n} vertices.` : `order has ${order.length} of ${n}; the vertices left (${indegree.map((d, i) => (d > 0 ? i : null)).filter(x => x != null).join(", ")}) wait for each other in a cycle.`),
        note: okAll ? `order = ${list(order)}: every edge points forward in it. Each vertex and each edge is handled once: O(n + m).` : "The method returns an empty list: no topological order exists, because the vertices on a cycle never reach in-degree 0.",
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ weighted helpers
  /** Lexicographic order of int and long arrays, as Arrays::compare (all entries here have one length). */
  const lexCmp = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return a.length - b.length; };
  /** A priority queue kept as a sorted array: with a total order, poll order is the sorted order. */
  function sortedQueue() {
    const a = [];
    return {
      a,
      get size() { return a.length; },
      offer(x) { let i = a.length; while (i > 0 && lexCmp(a[i - 1], x) > 0) i--; a.splice(i, 0, x); },
      poll: () => a.shift(),
      copy: () => a.map(x => x.slice())
    };
  }
  const weightedLegend = extra => [["node", "plain", "not reached"], ["node", "frontier", "has a live entry waiting"], ["node", "done", "settled: distance final"], ["ring", "u", "u: the vertex being processed"], ["ring", "v", "v: the end of the edge being relaxed"], ["edge", "tree", "the best path found so far"], ["edge", "active", "the edge being relaxed"]].concat(extra || []);
  const pqTable = (entries, isStale, o) => ({
    caption: o.caption, head: o.head, emptyText: o.emptyText || "empty",
    rows: entries.map(e => e.map(x => inf(x))),
    marks: Object.fromEntries(entries.map((e, i) => [i, isStale(e) ? { text: o.staleText || "stale", tone: "bad" } : i === 0 ? { text: "next", tone: "accent" } : null]).filter(x => x[1]))
  });

  // ================================================================ Dijkstra with lazy deletion
  W.engine("graph", "dijkstra", {
    title: "Dijkstra with a priority queue and stale entries",
    code: `static long[] dijkstra(int n, int[][] edges, boolean directed, int source) {
    List<List<int[]>> adj = adjacency(n, edges, directed);
    long[] dist = new long[n];
    Arrays.fill(dist, Long.MAX_VALUE);
    PriorityQueue<long[]> pq = new PriorityQueue<>(Arrays::compare);
    dist[source] = 0;
    pq.offer(new long[]{0, source});
    while (!pq.isEmpty()) {
        long[] top = pq.poll();
        long d = top[0];
        int u = (int) top[1];
        if (d > dist[u]) {
            continue;
        }
        for (int[] edge : adj.get(u)) {
            int v = edge[0], w = edge[1];
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                pq.offer(new long[]{dist[v], v});
            }
        }
    }
    return dist;
}

static List<List<int[]>> adjacency(int n, int[][] edges, boolean directed) {
    List<List<int[]>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(new int[]{e[1], e[2]});
        if (!directed) {
            adj.get(e[1]).add(new int[]{e[0], e[2]});
        }
    }
    return adj;
}`,
    example: { n: 5, edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]], directed: true, source: 0 },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: "field", source: true, weighted: true, minW: 0, maxW: 99 }),
    run(input, S) {
      const { n, edges, directed, source } = input;
      const adj = wadjacency(n, edges, directed);
      const dist = new Array(n).fill(LMAX);
      const pq = sortedQueue(), settled = new Set(), parent = new Array(n).fill(-1);
      let staleCount = 0;
      const isStale = e => e[0] > dist[e[1]];
      const vars = extra => Object.assign({}, extra, { dist: dist.slice(), pq: pq.copy(), stale: pq.a.filter(isStale).map(e => e.slice()) });
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: `${directed ? "directed" : "undirected"}; the number on an edge is its weight`, directed,
          nodes: nodeSpec(n, i => ({ state: settled.has(i) ? "done" : pq.a.some(e => e[1] === i && !isStale(e)) ? "frontier" : "plain", ring: ringFor(i, u, v), tag: tagFor(i, u, v, source), sub: `d = ${inf(dist[i])}` })),
          edges: edges.map(e => ({ from: e[0], to: e[1], label: String(e[2]), state: (u === e[0] && v === e[1]) || (!directed && u === e[1] && v === e[0]) ? "active" : parent[e[1]] === e[0] || (!directed && parent[e[0]] === e[1]) ? "tree" : "plain" })),
          legend: weightedLegend()
        },
        strips: [vstrip("dist", dist, { u, v, caption: "the shortest distance found so far; INF = Long.MAX_VALUE, not reached" })],
        facts: [["entries in pq", pq.size], ["stale entries", pq.a.filter(isStale).length, pq.a.some(isStale) ? "warn" : ""], ["settled", settled.size]],
        tables: [pqTable(pq.a, isStale, { caption: "pq: entries [dist, vertex] in poll order", head: ["dist", "vertex"], emptyText: "pq is empty" }), adjTable(adj, u, { weighted: true })]
      });
      S.set({ invariant: "Every settled vertex has its final distance, and each entry [d, v] in pq is the length of a path to v. When an entry comes out with d == dist[u], no shorter path to u can exist (weights are not negative), so u is settled. An entry with d > dist[u] is stale: a shorter path was found after it was offered." });
      dist[source] = 0;
      pq.offer([0, source]);
      S.step("Start at the source", "pq.offer(new long[]{0, source});", vars({}), {
        note: `dist[${source}] = 0 and the entry [0, ${source}] waits in pq. Every other distance is INF.`,
        view: view(-1, -1)
      });
      const opts = ["skip it: d > dist[u], the entry is stale", "settle u: d == dist[u], then relax its edges"];
      while (pq.size) {
        const top = pq.poll();
        const d = top[0], u = top[1];
        S.step("Poll the closest entry", "int u = (int) top[1];", vars({ u, d }), {
          ask: ask.number("Which vertex does `pq.poll()` return next?", u, `[${d}, ${u}] is the smallest entry: pq orders by distance, then by vertex.`),
          note: `The entry [${d}, ${u}] comes out. dist[${u}] = ${inf(dist[u])}.`,
          view: view(u, -1)
        });
        if (d > dist[u]) {
          staleCount++;
          S.step("Skip it if stale, else settle u", "continue;", vars({ u, d }), {
            ask: ask.choice(`The entry [${d}, ${u}] came out. What does Dijkstra do with it?`, opts, opts[0], `dist[${u}] = ${dist[u]} < ${d}: a shorter path to ${u} was found after this entry was offered.`),
            note: `A stale entry: ${u} was settled at ${dist[u]} earlier. Lazy deletion leaves old entries in pq (PriorityQueue has no decrease-key) and skips them here.`,
            view: view(u, -1)
          });
          continue;
        }
        settled.add(u);
        S.step("Skip it if stale, else settle u", "for (int[] edge : adj.get(u)) {", vars({ u, d }), {
          ask: ask.choice(`The entry [${d}, ${u}] came out. What does Dijkstra do with it?`, opts, opts[1], `d = ${d} equals dist[${u}]: the entry is current, and every other path to ${u} is at least as long.`),
          note: `${u} is settled at distance ${d}. Its edges: ${adj[u].length ? adj[u].map(([v, w]) => `${u} -> ${v} (${w})`).join(", ") : "none"}.`,
          view: view(u, -1)
        });
        for (const [v, w] of adj[u]) {
          const old = dist[v];
          if (!(dist[u] + w < dist[v])) {
            S.step("Relax the edges of u", "if (dist[u] + w < dist[v]) {", vars({ u, d, v, w }), {
              ask: ask.number(`Relax the edge ${u} -> ${v} with weight ${w}. What is \`dist[${v}]\` after it?`, dist[v], `dist[${u}] + ${w} = ${dist[u] + w} is not less than dist[${v}] = ${dist[v]}, so nothing changes.`),
              note: `No improvement: ${v} already has a path of length ${dist[v]}${settled.has(v) ? " (it is settled)" : ""}.`,
              view: view(u, v)
            });
          }
          if (dist[u] + w < dist[v]) {
            dist[v] = dist[u] + w;
            parent[v] = u;
            pq.offer([dist[v], v]);
            S.step("Relax the edges of u", "pq.offer(new long[]{dist[v], v});", vars({ u, d, v, w }), {
              ask: ask.number(`Relax the edge ${u} -> ${v} with weight ${w}. What is \`dist[${v}]\` after it?`, dist[v], `dist[${u}] + ${w} = ${dist[v]} < ${inf(old)}, so it improves.`),
              note: `dist[${v}] = ${dist[v]} and the entry [${dist[v]}, ${v}] is offered.${old !== LMAX ? ` The old entry [${old}, ${v}] stays in pq: it is stale now.` : ""}`,
              view: view(u, v)
            });
          }
        }
      }
      S.step("Return the distances", "return dist;", { dist: dist.slice() }, {
        ask: ask.number("pq is empty. How many polled entries were stale?", staleCount, staleCount ? `${plural(staleCount, "entry", "entries")} came out after a shorter path had been found.` : "Every entry was current when it came out."),
        note: `dist = ${list(dist)}. Each edge can offer one entry, so pq holds at most m + 1 entries: O((n + m) log m) time.${dist.includes(LMAX) ? " INF marks vertices the source cannot reach." : ""}`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ 0-1 BFS
  W.engine("graph", "zero-one-bfs", {
    title: "0-1 BFS with a deque",
    code: `static int[] zeroOneBfs(int n, int[][] edges, boolean directed, int source) {
    List<List<int[]>> adj = adjacency(n, edges, directed);
    int[] dist = new int[n];
    Arrays.fill(dist, Integer.MAX_VALUE);
    Deque<Integer> deque = new ArrayDeque<>();
    dist[source] = 0;
    deque.offerFirst(source);
    while (!deque.isEmpty()) {
        int u = deque.pollFirst();
        for (int[] edge : adj.get(u)) {
            int v = edge[0], w = edge[1];
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                if (w == 0) {
                    deque.offerFirst(v);
                } else {
                    deque.offerLast(v);
                }
            }
        }
    }
    return dist;
}

static List<List<int[]>> adjacency(int n, int[][] edges, boolean directed) {
    List<List<int[]>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(new int[]{e[1], e[2]});
        if (!directed) {
            adj.get(e[1]).add(new int[]{e[0], e[2]});
        }
    }
    return adj;
}`,
    example: { n: 5, edges: [[0, 1, 1], [0, 2, 0], [2, 1, 0], [1, 3, 1], [2, 3, 1], [3, 4, 0]], directed: false, source: 0 },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: "field", source: true, weighted: true, minW: 0, maxW: 1 }),
    run(input, S) {
      const { n, edges, directed, source } = input;
      const adj = wadjacency(n, edges, directed);
      const dist = new Array(n).fill(IMAX);
      const deque = [], parent = new Array(n).fill(-1), polled = new Set();
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: `${directed ? "directed" : "undirected"}; every weight is 0 or 1`, directed,
          nodes: nodeSpec(n, i => ({ state: deque.includes(i) ? "frontier" : polled.has(i) ? "done" : "plain", ring: ringFor(i, u, v), tag: tagFor(i, u, v, source), sub: `d = ${inf(dist[i])}` })),
          edges: edges.map(e => ({ from: e[0], to: e[1], label: String(e[2]), state: (u === e[0] && v === e[1]) || (!directed && u === e[1] && v === e[0]) ? "active" : parent[e[1]] === e[0] || (!directed && parent[e[0]] === e[1]) ? "tree" : "plain" })),
          legend: [["node", "plain", "not reached"], ["node", "frontier", "in the deque"], ["node", "done", "polled"], ["ring", "u", "u: just taken from the front"], ["ring", "v", "v: the end of the edge"], ["edge", "tree", "the best path found so far"], ["edge", "active", "the edge being relaxed"]]
        },
        strips: [
          qstrip("deque", deque, { back: true, below: deque.map((x, i) => ({ at: i, text: `d${inf(dist[x])}`, tone: "muted" })), belowLabel: "Under each vertex: its dist. Front to back, the distances never decrease, and they differ by at most 1." }),
          vstrip("dist", dist, { u, v, caption: "INF = Integer.MAX_VALUE, not reached" })
        ],
        tables: [adjTable(adj, u, { weighted: true })]
      });
      S.set({ invariant: "The deque is sorted by dist from front to back, and holds at most two distances, d and d + 1. A 0-edge keeps the distance, so its end goes to the front with the other vertices at d; a 1-edge goes to the back with those at d + 1. This is Dijkstra's order without a heap: O(n + m)." });
      dist[source] = 0;
      deque.unshift(source);
      S.step("Start at the source", "deque.offerFirst(source);", { deque: deque.slice(), dist: dist.slice() }, {
        note: `dist[${source}] = 0 and ${source} is the only vertex in the deque.`,
        view: view(-1, -1)
      });
      const opts = ["push v to the front: a 0-edge, same distance", "push v to the back: a 1-edge, one more", "nothing: dist[v] is already at most dist[u] + w"];
      while (deque.length) {
        const u = deque.shift();
        polled.add(u);
        S.step("Take the vertex at the front", "int u = deque.pollFirst();", { u, deque: deque.slice(), dist: dist.slice() }, {
          ask: ask.number("Which vertex does `deque.pollFirst()` return next?", u, `${u} is at the front of the deque, with the smallest distance waiting (${dist[u]}).`),
          note: `${u} comes off the front with dist ${dist[u]}. Its edges: ${adj[u].length ? adj[u].map(([v, w]) => `${u} -> ${v} (${w})`).join(", ") : "none"}.`,
          view: view(u, -1)
        });
        for (const [v, w] of adj[u]) {
          const old = dist[v];
          if (!(dist[u] + w < dist[v])) {
            S.step("Relax each edge: 0 to the front, 1 to the back", "if (dist[u] + w < dist[v]) {", { u, v, w, deque: deque.slice(), dist: dist.slice() }, {
              ask: ask.choice(`Relax the edge ${u} -> ${v} with weight ${w}. What happens?`, opts, opts[2], `dist[${u}] + ${w} = ${dist[u] + w} is not less than dist[${v}] = ${dist[v]}.`),
              note: `No improvement for ${v}.`,
              view: view(u, v)
            });
          }
          if (dist[u] + w < dist[v]) {
            dist[v] = dist[u] + w;
            parent[v] = u;
            if (w === 0) deque.unshift(v); else deque.push(v);
            S.step("Relax each edge: 0 to the front, 1 to the back", w === 0 ? "deque.offerFirst(v);" : "deque.offerLast(v);", { u, v, w, deque: deque.slice(), dist: dist.slice() }, {
              ask: ask.choice(`Relax the edge ${u} -> ${v} with weight ${w}. What happens?`, opts, w === 0 ? opts[0] : opts[1], `dist[${u}] + ${w} = ${dist[v]} < ${inf(old)}, and the weight is ${w}.`),
              note: `dist[${v}] = ${dist[v]}. ${w === 0 ? `${v} goes to the front: it is as close as ${u}.` : `${v} goes to the back: it is one further than ${u}.`}${old !== IMAX && deque.filter(x => x === v).length > 1 ? ` ${v} is in the deque twice now; the old copy will find nothing to improve.` : ""}`,
              view: view(u, v)
            });
          }
        }
      }
      const far = Math.max(...dist.filter(d => d !== IMAX));
      S.step("Return the distances", "return dist;", { dist: dist.slice() }, {
        ask: ask.number("The deque is empty. What is the largest finite distance?", far, `dist = ${list(dist)}.`),
        note: `The distance to each vertex is the fewest 1-edges on any path to it${dist.includes(IMAX) ? "; INF marks the vertices the source cannot reach" : ""}.`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ Bellman-Ford in rounds
  W.engine("graph", "bellman-ford", {
    title: "Bellman-Ford: round k allows paths of k edges",
    code: `static long[] bellmanFord(int n, int[][] edges, int source, int rounds) {
    long[] dist = new long[n];
    Arrays.fill(dist, Long.MAX_VALUE);
    dist[source] = 0;
    for (int round = 1; round <= rounds; round++) {
        long[] next = dist.clone();
        boolean changed = false;
        for (int[] e : edges) {
            int u = e[0], v = e[1], w = e[2];
            if (dist[u] != Long.MAX_VALUE && dist[u] + w < next[v]) {
                next[v] = dist[u] + w;
                changed = true;
            }
        }
        dist = next;
        if (!changed) {
            break;
        }
    }
    return dist;
}`,
    example: { n: 4, edges: [[0, 1, 4], [0, 2, 1], [2, 1, -2], [1, 3, 2], [2, 3, 5]], source: 0, rounds: 3 },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: true, source: true, weighted: true, minW: -99, maxW: 99 }) || (!(input.rounds >= 1 && input.rounds <= 10) ? { field: "rounds", message: "rounds must be from 1 to 10 (n - 1 rounds are enough when there is no negative cycle)." } : null),
    run(input, S) {
      const { n, edges, source, rounds } = input;
      let dist = new Array(n).fill(LMAX);
      let next = null, cur = -1, round = 0;
      const view = (o) => {
        o = o || {};
        const shown = o.next ? next : dist;
        return {
          graph: {
            name: "graph", caption: "directed; weights may be negative", directed: true,
            nodes: nodeSpec(n, i => ({ state: shown[i] !== LMAX ? "frontier" : "plain", ring: ringFor(i, o.u, o.v), tag: tagFor(i, o.u, o.v, source), sub: `${inf(dist[i])}${o.next && next[i] !== dist[i] ? " > " + inf(next[i]) : ""}` })),
            edges: edges.map((e, k) => ({ from: e[0], to: e[1], label: String(e[2]), state: k === cur ? "active" : "plain" })),
            legend: [["node", "plain", "not reached yet"], ["node", "frontier", "reached: a finite distance"], ["ring", "u", "u: the start of the edge"], ["ring", "v", "v: the end"], ["edge", "active", "the edge being relaxed"]]
          },
          strips: [vstrip("dist", dist, { u: o.u, v: o.v, caption: `after ${round ? "round " + (o.next ? round - 1 : round) : "the start"}: shortest paths with at most that many edges` })].concat(o.next ? [vstrip("next", next, { caption: `round ${round} writes here, reading only dist` })] : []),
          facts: [["round", round ? `${round} of at most ${rounds}` : "not started"], ["changed this round", o.next ? String(!!o.changed) : "-"]],
          list: { caption: "edges, relaxed in this order every round", items: edges.map((e, k) => ({ text: `\`${e[0]} -> ${e[1]}\` weight ${e[2]}`, tone: k === cur ? "accent" : "", mark: k === cur ? "now" : "" })) },
          callout: o.callout
        };
      };
      S.set({ invariant: "After round k, dist[v] is the length of the shortest path from the source to v with at most k edges (INF if none). Round k reads only dist, the result of round k - 1, and writes next; so a path can grow by at most one edge per round. Without a negative cycle, n - 1 rounds give the true distances." });
      dist[source] = 0;
      S.step("Start at the source", "dist[source] = 0;", { dist: dist.slice() }, {
        note: `With 0 edges, only the source is reachable: dist[${source}] = 0, every other distance is INF.`,
        view: view()
      });
      const fin = ["yes: at least one distance improved", "no: dist is final, so the loop stops"];
      const eopts = ["it improves to dist[u] + w", "no change: dist[u] is INF, u is not reached yet", "no change: dist[u] + w is not smaller"];
      let negative = false;
      for (round = 1; round <= rounds; round++) {
        next = dist.slice();
        let changed = false;
        cur = -1;
        const reached = dist.filter(d => d !== LMAX).length;
        S.step("Start a round from a copy of dist", "boolean changed = false;", { round, dist: dist.slice(), next: next.slice(), changed }, {
          ask: ask.number(`Round ${round} starts. How many vertices have a finite distance in \`dist\`?`, reached, `After round ${round - 1}, the vertices reachable with at most ${round - 1} edge${round - 1 === 1 ? "" : "s"} have finite distances.`),
          note: `next starts as a copy of dist. Every edge is relaxed from dist into next, so this round extends paths by at most one edge.`,
          view: view({ next: true, changed })
        });
        edges.forEach((e, k) => {
          cur = k;
          const u = e[0], v = e[1], w = e[2];
          const before = next[v];
          const ok = dist[u] !== LMAX && dist[u] + w < next[v];
          if (!ok) {
            S.step("Relax every edge", "if (dist[u] != Long.MAX_VALUE && dist[u] + w < next[v]) {", { round, u, v, w, dist: dist.slice(), next: next.slice(), changed }, {
              ask: ask.choice(`Round ${round}: relax ${u} -> ${v} with weight ${w}. What happens to \`next[${v}]\`?`, eopts, dist[u] === LMAX ? eopts[1] : eopts[2], dist[u] === LMAX ? `dist[${u}] is INF: ${u} has no path with at most ${round - 1} edge${round - 1 === 1 ? "" : "s"}, so the edge cannot help yet.` : `dist[${u}] + ${w} = ${dist[u] + w} is not less than next[${v}] = ${inf(next[v])}.`),
              note: dist[u] === LMAX ? `${u} is not reached yet (dist[${u}] is INF), so the edge is skipped this round.` : `No improvement: next[${v}] stays ${inf(next[v])}.`,
              view: view({ next: true, u, v, changed })
            });
          }
          if (ok) {
            next[v] = dist[u] + w;
            changed = true;
            S.step("Relax every edge", "changed = true;", { round, u, v, w, dist: dist.slice(), next: next.slice(), changed }, {
              ask: ask.choice(`Round ${round}: relax ${u} -> ${v} with weight ${w}. What happens to \`next[${v}]\`?`, eopts, eopts[0], `dist[${u}] + ${w} = ${next[v]} < next[${v}] = ${inf(before)}.`),
              note: `next[${v}] = ${next[v]}: a path with at most ${round} edges via ${u}.`,
              view: view({ next: true, u, v, changed })
            });
          }
        });
        cur = -1;
        dist = next;
        const markNeg = changed && round >= n;
        if (markNeg) negative = true;
        S.step("End the round", "dist = next;", { round, dist: dist.slice(), changed }, {
          ask: ask.choice(`Round ${round} is over. Did it change anything?`, fin, changed ? fin[0] : fin[1], changed ? "At least one next[v] improved." : "No edge improved anything, so further rounds would not either."),
          note: changed ? `dist = ${list(dist)}: the shortest paths with at most ${round} edges.${round === rounds ? " That was the last round allowed by rounds." : ""}` : `Nothing changed in round ${round}: dist holds the true shortest distances, and the loop stops early.`,
          mark: markNeg ? { tone: "warn", label: `Round ${round} still changed`, text: `With ${n} vertices, a shortest path needs at most ${n - 1} edges. A change in round ${round} means a negative cycle is reachable: some distances can fall forever.` } : undefined,
          view: view({})
        });
        if (!changed) break;
      }
      const reached = dist.filter(d => d !== LMAX).length;
      S.step("Return the distances", "return dist;", { dist: dist.slice() }, {
        ask: ask.number("How many vertices have a finite distance?", reached, `dist = ${list(dist)}.`),
        note: negative ? "A negative cycle is reachable, so these numbers are not shortest distances; Bellman-Ford reports the cycle instead." : `Each round costs O(m), and at most n - 1 rounds are needed: O(n × m).`,
        view: view({})
      });
    }
  });

  // ================================================================ Kruskal with union-find
  W.engine("graph", "kruskal", {
    title: "Kruskal's minimum spanning tree with union-find",
    code: `static long kruskal(int n, int[][] edges) {
    int[][] sorted = edges.clone();
    Arrays.sort(sorted, (a, b) -> Integer.compare(a[2], b[2]));
    int[] parent = new int[n], size = new int[n];
    for (int i = 0; i < n; i++) {
        parent[i] = i;
        size[i] = 1;
    }
    long total = 0;
    List<int[]> taken = new ArrayList<>();
    for (int[] e : sorted) {
        int u = e[0], v = e[1], w = e[2];
        int rootU = find(parent, u), rootV = find(parent, v);
        if (rootU == rootV) {
            continue;
        }
        if (size[rootU] < size[rootV]) {
            int t = rootU;
            rootU = rootV;
            rootV = t;
        }
        parent[rootV] = rootU;
        size[rootU] += size[rootV];
        total += w;
        taken.add(e);
    }
    return total;
}

static int find(int[] parent, int x) {
    if (parent[x] != x) {
        parent[x] = find(parent, parent[x]);
    }
    return parent[x];
}`,
    example: { n: 6, edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [4, 5, 6], [3, 5, 5]] },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: false, weighted: true, minW: -99, maxW: 99 }),
    run(input, S) {
      const { n, edges } = input;
      const sorted = edges.slice().sort((a, b) => a[2] - b[2]);
      const parent = Array.from({ length: n }, (_, i) => i), size = new Array(n).fill(1);
      let total = 0, cur = -1;
      const taken = [], skipped = new Set(), takenSet = new Set();
      const find = x => { if (parent[x] !== x) parent[x] = find(parent[x]); return parent[x]; };
      const rootOf = x => { while (parent[x] !== x) x = parent[x]; return x; };
      const vars = extra => Object.assign({}, extra, { parent: parent.slice(), size: size.slice(), taken: taken.map(e => e.slice()), total });
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: "undirected; the number on an edge is its weight; the line under a vertex is its root", directed: false,
          nodes: nodeSpec(n, i => ({ state: taken.some(e => e[0] === i || e[1] === i) ? "done" : "plain", ring: ringFor(i, u, v), tag: ringFor(i, u, v), sub: `root ${rootOf(i)}` })),
          edges: edges.map(e => ({ from: e[0], to: e[1], label: String(e[2]), state: e === sorted[cur] ? "active" : takenSet.has(e) ? "tree" : skipped.has(e) ? "skip" : "plain" })),
          legend: [["node", "done", "touched by a chosen edge"], ["edge", "tree", "taken: in the tree"], ["edge", "skip", "skipped: it would close a cycle"], ["edge", "active", "the edge being tried"]]
        },
        strips: [
          vstrip("parent", parent, { u, v, caption: "union-find: follow parent to the root" }),
          vstrip("size", size, { caption: "vertices in the tree of each root (other entries are old)" })
        ],
        facts: [["taken", `${taken.length} of ${n - 1} edges`], ["total", total]],
        list: { caption: "edges by weight (Arrays.sort is stable: equal weights keep their order)", items: sorted.map((e, k) => ({ text: `\`${e[0]} - ${e[1]}\` weight ${e[2]}`, tone: k === cur ? "accent" : "", mark: k === cur ? "now" : takenSet.has(e) ? "taken" : skipped.has(e) ? "skipped" : "" })) }
      });
      S.set({ invariant: "taken is a forest that some minimum spanning tree contains. The next edge is the lightest one left; if its ends have different roots, it joins two trees and is safe to take (the cut property); if they share a root, it would close a cycle and is skipped. Union by size keeps trees shallow, and find compresses the path it walks." });
      S.step("Sort the edges by weight", "List<int[]> taken = new ArrayList<>();", vars({}), {
        note: `Every vertex is its own tree. The edges, lightest first: ${sorted.map(e => `${e[0]} - ${e[1]} (${e[2]})`).join(", ") || "none"}.`,
        view: view(-1, -1)
      });
      const opts = ["take it: u and v are in different trees", "skip it: u and v are already connected"];
      sorted.forEach((e, k) => {
        cur = k;
        let u = e[0], v = e[1];
        const w = e[2];
        let rootU = find(u), rootV = find(v);
        if (rootU === rootV) {
          skipped.add(e);
          S.step("Take the edge unless it closes a cycle", "continue;", vars({ u, v, w, rootU, rootV }), {
            ask: ask.choice(`Next edge: ${u} - ${v} with weight ${w}. What does Kruskal do?`, opts, opts[1], `find(${u}) = find(${v}) = ${rootU}: both ends are in one tree already.`),
            note: `Skipped: the tree already joins ${u} and ${v}, so this edge would close a cycle.`,
            view: view(u, v)
          });
          return;
        }
        if (size[rootU] < size[rootV]) { const t = rootU; rootU = rootV; rootV = t; }
        parent[rootV] = rootU;
        size[rootU] += size[rootV];
        total += w;
        taken.push(e);
        takenSet.add(e);
        S.step("Take the edge unless it closes a cycle", "taken.add(e);", vars({ u, v, w, rootU, rootV }), {
          ask: ask.choice(`Next edge: ${u} - ${v} with weight ${w}. What does Kruskal do?`, opts, opts[0], `find(${u}) and find(${v}) are different roots, so the edge joins two trees.`),
          note: `Taken: total = ${total}. Union by size: root ${rootV}'s tree hangs under root ${rootU} (size ${size[rootU]}).`,
          view: view(u, v)
        });
      });
      cur = -1;
      S.step("Return the total weight", "return total;", { taken: taken.map(e => e.slice()), total }, {
        ask: ask.number("Every edge has been tried. What is the total weight of the tree?", total, `The taken edges: ${taken.map(e => `${e[0]} - ${e[1]} (${e[2]})`).join(", ") || "none"}.`),
        note: taken.length === n - 1 ? `${plural(n - 1, "edge")} join all ${n} vertices: a minimum spanning tree. Sorting costs O(m log m); the union-find work is almost O(m).` : `Only ${plural(taken.length, "edge")} for ${n} vertices: the graph is not connected, so this is a minimum spanning forest.`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ Prim with lazy deletion
  W.engine("graph", "prim", {
    title: "Prim's minimum spanning tree with a heap",
    code: `static long prim(int n, int[][] edges, int source) {
    List<List<int[]>> adj = adjacency(n, edges);
    boolean[] inTree = new boolean[n];
    PriorityQueue<int[]> pq = new PriorityQueue<>(Arrays::compare);
    pq.offer(new int[]{0, source, -1});
    long total = 0;
    while (!pq.isEmpty()) {
        int[] top = pq.poll();
        int w = top[0], u = top[1];
        if (inTree[u]) {
            continue;
        }
        inTree[u] = true;
        total += w;
        for (int[] edge : adj.get(u)) {
            int v = edge[0];
            if (!inTree[v]) {
                pq.offer(new int[]{edge[1], v, u});
            }
        }
    }
    return total;
}

static List<List<int[]>> adjacency(int n, int[][] edges) {
    List<List<int[]>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(new int[]{e[1], e[2]});
        adj.get(e[1]).add(new int[]{e[0], e[2]});
    }
    return adj;
}`,
    example: { n: 5, edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 5]], source: 0 },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: false, source: true, weighted: true, minW: -99, maxW: 99 }),
    run(input, S) {
      const { n, edges, source } = input;
      const adj = wadjacency(n, edges, false);
      const inTree = new Array(n).fill(false);
      const pq = sortedQueue();
      const treeEdges = new Set();
      let total = 0, skips = 0;
      const isStale = e => inTree[e[1]];
      const vars = extra => Object.assign({}, extra, { pq: pq.copy(), inTree: inTree.slice(), total });
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: "undirected; the number on an edge is its weight", directed: false,
          nodes: nodeSpec(n, i => ({ state: inTree[i] ? "done" : pq.a.some(e => e[1] === i) ? "frontier" : "plain", ring: ringFor(i, u, v), tag: tagFor(i, u, v, source), sub: inTree[i] ? "in tree" : "" })),
          edges: edges.map(e => ({ from: e[0], to: e[1], label: String(e[2]), state: treeEdges.has(ekey(e[0], e[1], false)) ? "tree" : (u === e[0] && v === e[1]) || (u === e[1] && v === e[0]) ? "active" : "plain" })),
          legend: [["node", "done", "in the tree"], ["node", "frontier", "outside, with an entry in pq"], ["ring", "u", "u: the vertex just polled"], ["ring", "v", "v: the vertex being offered"], ["edge", "tree", "in the tree"], ["edge", "active", "the edge being offered"]]
        },
        facts: [["total", total], ["in the tree", inTree.filter(Boolean).length + " of " + n], ["stale entries", pq.a.filter(isStale).length, pq.a.some(isStale) ? "warn" : ""]],
        tables: [pqTable(pq.a, isStale, { caption: "pq: entries [weight, vertex, from] in poll order", head: ["weight", "vertex", "from"], staleText: "stale: vertex in tree", emptyText: "pq is empty" }), adjTable(adj, u, { weighted: true })]
      });
      S.set({ invariant: "The vertices in the tree are joined by the lightest possible edges: the lightest edge leaving the tree is always safe to add (the cut property). pq holds every edge offered from the tree; an entry whose vertex has joined since then is stale and skipped (lazy deletion)." });
      pq.offer([0, source, -1]);
      S.step("Start from the source", "long total = 0;", vars({}), {
        note: `The entry [0, ${source}, -1] lets the source join first at cost 0 (-1: no tree end).`,
        view: view(-1, -1)
      });
      const opts = ["skip it: u is already in the tree", "add u to the tree with this edge"];
      while (pq.size) {
        const top = pq.poll();
        const w = top[0], u = top[1];
        S.step("Poll the lightest entry", "int w = top[0], u = top[1];", vars({ u, w }), {
          ask: ask.number("Which vertex does `pq.poll()` return next?", u, `[${top.join(", ")}] is the smallest entry: pq orders by weight, then by vertex.`),
          note: `The entry [${top.join(", ")}] comes out: an edge of weight ${w} to ${u}${top[2] >= 0 ? ` from ${top[2]}` : ""}.`,
          view: view(u, -1)
        });
        if (inTree[u]) {
          skips++;
          S.step("Skip it if u is in the tree, else add u", "continue;", vars({ u, w }), {
            ask: ask.choice(`The entry for ${u} (weight ${w}) came out. What does Prim do?`, opts, opts[0], `${u} joined the tree earlier, by a lighter edge.`),
            note: "A stale entry: adding it would close a cycle. Lazy deletion skips it here instead of removing it when the vertex joined.",
            view: view(u, -1)
          });
          continue;
        }
        inTree[u] = true;
        total += w;
        if (top[2] >= 0) treeEdges.add(ekey(top[2], u, false));
        S.step("Skip it if u is in the tree, else add u", "total += w;", vars({ u, w }), {
          ask: ask.choice(`The entry for ${u} (weight ${w}) came out. What does Prim do?`, opts, opts[1], `${u} is outside the tree, and this is the lightest edge leaving the tree.`),
          note: top[2] >= 0 ? `${u} joins by the edge ${top[2]} - ${u} (weight ${w}): total = ${total}.` : `${u} starts the tree.`,
          view: view(u, -1)
        });
        for (const [v, ew] of adj[u]) {
          if (!inTree[v]) {
            pq.offer([ew, v, u]);
            S.step("Offer the edges to outside vertices", "pq.offer(new int[]{edge[1], v, u});", vars({ u, w, v, "edge[1]": ew }), {
              ask: ask.number(`${u} has joined. Which vertex does it offer an entry for next? (adj[${u}] order, skipping vertices in the tree)`, v, `${v} is the next neighbour of ${u} in adj[${u}] that is not in the tree.`),
              note: `[${ew}, ${v}, ${u}] goes into pq: ${v} could join by the edge ${u} - ${v} (weight ${ew}).`,
              view: view(u, v)
            });
          }
        }
      }
      S.step("Return the total weight", "return total;", { inTree: inTree.slice(), total }, {
        ask: ask.number("pq is empty. What is the total weight of the tree?", total, `The tree edges add up to ${total}.`),
        note: `${inTree.every(Boolean) ? `All ${n} vertices joined.` : `Only ${inTree.filter(Boolean).length} of ${n} vertices joined: the others are not connected to ${source}.`} ${plural(skips, "stale entry", "stale entries")} skipped. With a binary heap: O(m log m).`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ low-links: bridges and cut vertices
  W.engine("graph", "low-link", {
    title: "Low-links: bridges and articulation points",
    code: `static List<List<Integer>> adj;
static int[] disc, low;
static int timer;
static List<int[]> bridges;
static Set<Integer> cut;

static List<int[]> criticalConnections(int n, int[][] edges) {
    adj = adjacency(n, edges);
    disc = new int[n];
    low = new int[n];
    Arrays.fill(disc, -1);
    timer = 0;
    bridges = new ArrayList<>();
    cut = new TreeSet<>();
    for (int s = 0; s < n; s++) {
        if (disc[s] == -1) {
            dfs(s, -1);
        }
    }
    return bridges;
}

static void dfs(int u, int parent) {
    disc[u] = low[u] = timer++;
    int children = 0;
    for (int v : adj.get(u)) {
        if (v == parent) {
            continue;
        }
        if (disc[v] == -1) {
            children++;
            dfs(v, u);
            if (low[v] > disc[u]) {
                bridges.add(new int[]{u, v});
            }
            if (parent != -1 && low[v] >= disc[u]) {
                cut.add(u);
            }
            low[u] = Math.min(low[u], low[v]);
        } else {
            low[u] = Math.min(low[u], disc[v]);
        }
    }
    if (parent == -1 && children > 1) {
        cut.add(u);
    }
}

static List<List<Integer>> adjacency(int n, int[][] edges) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(e[1]);
        adj.get(e[1]).add(e[0]);
    }
    return adj;
}`,
    example: { n: 6, edges: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 5], [5, 3]] },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: false }),
    run(input, S) {
      const { n, edges } = input;
      const adj = adjacency(n, edges, false);
      const disc = new Array(n).fill(-1), low = new Array(n).fill(0);
      const bridges = [], cut = new Set(), parentOf = new Array(n).fill(-1), frames = [], backSeen = new Set();
      let timer = 0;
      const vars = extra => Object.assign({}, extra, { disc: disc.slice(), low: low.slice(), bridges: bridges.map(b => b.slice()), cut: enc.set(cut) });
      const isBridge = e => bridges.some(b => (b[0] === e[0] && b[1] === e[1]) || (b[0] === e[1] && b[1] === e[0]));
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: "undirected; under each vertex: disc / low", directed: false,
          nodes: nodeSpec(n, i => ({ state: disc[i] === -1 ? "plain" : frames.includes(i) ? "grey" : "done", ring: ringFor(i, u, v), tag: i === u ? "u" : i === v ? "v" : cut.has(i) ? "cut" : "", sub: disc[i] === -1 ? "" : `${disc[i]} / ${low[i]}` })),
          edges: edges.map(e => ({ from: e[0], to: e[1], label: isBridge(e) ? "bridge" : "", state: (u === e[0] && v === e[1]) || (u === e[1] && v === e[0]) ? "active" : isBridge(e) ? "bridge" : parentOf[e[1]] === e[0] || parentOf[e[0]] === e[1] ? "tree" : backSeen.has(ekey(e[0], e[1], false)) ? "back" : "plain" })),
          legend: [["node", "plain", "not discovered"], ["node", "grey", "on the DFS stack"], ["node", "done", "finished"], ["ring", "u", "u: the running call"], ["ring", "v", "v: the neighbour"], ["edge", "tree", "DFS tree edge"], ["edge", "back", "back edge to an earlier vertex"], ["edge", "bridge", "bridge: removing it disconnects the graph"], ["edge", "active", "the edge being looked at"]]
        },
        strips: [
          vstrip("disc", disc, { u, v, caption: "discovery time; -1 = not discovered" }),
          vstrip("low", low.map((x, i) => (disc[i] === -1 ? "-" : x)), { u, v, caption: "the earliest discovery time the subtree reaches with one back edge" })
        ],
        facts: [["bridges", bridges.length ? bridges.map(b => `${b[0]} - ${b[1]}`).join(", ") : "none yet", bridges.length ? "bad" : ""], ["cut vertices", cut.size ? Array.from(cut).sort((a, b) => a - b).join(", ") : "none yet"]],
        tables: [adjTable(adj, u)]
      });
      S.set({ invariant: "low[u] is the smallest discovery time reachable from u's DFS subtree using tree edges down and at most one back edge up. If a child v has low[v] > disc[u], nothing below v reaches u or above without the edge u - v: it is a bridge. If low[v] >= disc[u] for a child of a non-root u, removing u cuts v's subtree off: u is a cut vertex." });
      S.step("Start with nothing discovered", "cut = new TreeSet<>();", vars({}), {
        note: "disc = -1 marks undiscovered vertices. The DFS starts from every undiscovered vertex in turn, so every component is searched.",
        view: view(-1, -1)
      });
      const bopts = ["a bridge: low[v] > disc[u]", "not a bridge: low[v] <= disc[u]"];
      let firstVisit = true;
      const dfs = (u, parent) => {
        disc[u] = low[u] = timer++;
        frames.push(u);
        parentOf[u] = parent;
        S.step("Discover u: disc = low = the time", "disc[u] = low[u] = timer++;", vars({ u }), {
          ask: parent === -1
            ? ask.number(firstVisit ? "The outer loop starts a DFS at the first undiscovered vertex. Which vertex is that?" : "This component is done. Which vertex does the outer loop discover next?", u, `${u} is the smallest vertex with disc = -1.`)
            : ask.number("Which vertex does DFS discover next?", u, `${parent} tries adj[${parent}] in order; ${u} is the first neighbour not yet discovered (the parent is skipped).`),
          note: `disc[${u}] = low[${u}] = ${disc[u]}. ${parent >= 0 ? `The edge back to the parent ${parent} will be skipped.` : "It is the root of a new DFS tree."}`,
          view: view(u, -1)
        });
        firstVisit = false;
        let children = 0;
        for (const v of adj[u]) {
          if (v === parent) continue;
          if (disc[v] === -1) {
            children++;
            dfs(v, u);
            const bridge = low[v] > disc[u];
            if (bridge) bridges.push([u, v]);
            const cutNow = parent !== -1 && low[v] >= disc[u];
            const newCut = cutNow && !cut.has(u);
            if (cutNow) cut.add(u);
            const oldLow = low[u];
            low[u] = Math.min(low[u], low[v]);
            S.step("Back from a child: bridge, cut and low", ["low[u] = Math.min(low[u], low[v]);", 1], vars({ u, v }), {
              ask: ask.choice(`dfs(${v}) has returned to u = ${u}. Is the edge ${u} - ${v} a bridge?`, bopts, bridge ? bopts[0] : bopts[1], `low[${v}] = ${low[v]} and disc[${u}] = ${disc[u]}.`),
              note: `${bridge ? `Bridge: nothing in ${v}'s subtree reaches ${u} or above another way.` : `Not a bridge: ${v}'s subtree reaches time ${low[v]} by a back edge.`} ${cutNow ? `${u} is a cut vertex${newCut ? "" : " (already known)"}: low[${v}] >= disc[${u}], and ${u} is not the root.` : parent === -1 ? `${u} is the root, so it is checked by its number of children at the end.` : ""} low[${u}] = min(${oldLow}, ${low[v]}) = ${low[u]}.`,
              view: view(u, v)
            });
          } else {
            const oldLow = low[u];
            low[u] = Math.min(low[u], disc[v]);
            backSeen.add(ekey(u, v, false));
            S.step("An edge to an earlier vertex lowers low[u]", "low[u] = Math.min(low[u], disc[v]);", vars({ u, v }), {
              ask: ask.number(`u = ${u} meets ${v}, which is already discovered. What is \`low[${u}]\` after this edge?`, low[u], `low[${u}] = min(${oldLow}, disc[${v}] = ${disc[v]}) = ${low[u]}.`),
              note: disc[v] < disc[u] ? `A back edge up to ${v} (time ${disc[v]}): ${u}'s subtree can reach that far.` : `${v} was discovered after ${u} (it is a descendant), so this is the same back edge seen from the top: low[${u}] does not change.`,
              view: view(u, v)
            });
          }
        }
        if (parent === -1) {
          const isCut = children > 1;
          if (isCut) cut.add(u);
          const ropts = ["yes: the root has more than one DFS child", "no: the root has at most one DFS child"];
          S.step("Check the root", isCut ? ["cut.add(u);", 2] : "if (parent == -1 && children > 1) {", vars({ u, children }), {
            ask: ask.choice(`dfs(${u}) at the root is done. Is ${u} an articulation point?`, ropts, isCut ? ropts[0] : ropts[1], `${u} has ${plural(children, "DFS child", "DFS children")}.`),
            note: isCut ? `Removing ${u} separates its child subtrees, because no edge joins two subtrees of a DFS root.` : `With one child (or none), removing the root leaves the rest connected.`,
            view: view(u, -1)
          });
        }
        frames.pop();
      };
      for (let s = 0; s < n; s++) if (disc[s] === -1) dfs(s, -1);
      S.step("Return the bridges", "return bridges;", vars({}), {
        ask: ask.number("The search is over. How many bridges are there?", bridges.length, bridges.length ? `bridges = ${list(bridges)}.` : "Every edge lies on a cycle."),
        note: `${bridges.length ? `Bridges: ${bridges.map(b => `${b[0]} - ${b[1]}`).join(", ")}.` : "No bridges."} ${cut.size ? `Cut vertices: ${Array.from(cut).sort((a, b) => a - b).join(", ")}.` : "No cut vertices."} One DFS: O(n + m).`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ Kosaraju's strongly connected components
  W.engine("graph", "scc", {
    title: "Kosaraju's strongly connected components",
    code: `static List<List<Integer>> adj, radj;
static boolean[] seen;
static List<Integer> order;
static int[] comp;

static int[] kosaraju(int n, int[][] edges) {
    adj = new ArrayList<>();
    radj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
        radj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(e[1]);
        radj.get(e[1]).add(e[0]);
    }
    seen = new boolean[n];
    order = new ArrayList<>();
    for (int s = 0; s < n; s++) {
        if (!seen[s]) {
            dfs1(s);
        }
    }
    comp = new int[n];
    Arrays.fill(comp, -1);
    int count = 0;
    for (int i = n - 1; i >= 0; i--) {
        int s = order.get(i);
        if (comp[s] == -1) {
            dfs2(s, count);
            count++;
        }
    }
    return comp;
}

static void dfs1(int u) {
    seen[u] = true;
    for (int v : adj.get(u)) {
        if (!seen[v]) {
            dfs1(v);
        }
    }
    order.add(u);
}

static void dfs2(int u, int c) {
    comp[u] = c;
    for (int v : radj.get(u)) {
        if (comp[v] == -1) {
            dfs2(v, c);
        }
    }
}`,
    example: { n: 6, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 4]] },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: true }),
    run(input, S) {
      const { n, edges } = input;
      const adj = adjacency(n, edges, true);
      const radj = Array.from({ length: n }, () => []);
      for (const e of edges) radj[e[1]].push(e[0]);
      const seen = new Array(n).fill(false), order = [], frames = [];
      let comp = null, pass = 1, count = 0, cursor = -1;
      const compState = c => "comp" + (c % 4);
      const view = (u, v) => ({
        graph: {
          name: pass === 1 ? "graph" : "reversed graph",
          caption: pass === 1 ? "pass 1 follows the edges as given" : "pass 2 follows every edge backwards",
          directed: true,
          nodes: nodeSpec(n, i => {
            if (pass === 2 && comp[i] >= 0) return { state: compState(comp[i]), ring: ringFor(i, u, v), tag: ringFor(i, u, v), sub: `comp ${comp[i]}` };
            const fin = order.indexOf(i);
            return { state: pass === 1 ? (frames.includes(i) ? "grey" : fin >= 0 ? "done" : "plain") : "plain", ring: ringFor(i, u, v), tag: ringFor(i, u, v), sub: fin >= 0 ? `finished ${fin + 1}` : "" };
          }),
          edges: edges.map(e => pass === 1
            ? { from: e[0], to: e[1], state: u === e[0] && v === e[1] ? "active" : "plain" }
            : { from: e[1], to: e[0], state: u === e[1] && v === e[0] ? "active" : comp[e[0]] >= 0 && comp[e[0]] === comp[e[1]] ? "tree" : "plain" }),
          legend: pass === 1
            ? [["node", "plain", "not seen"], ["node", "grey", "on the stack"], ["node", "done", "finished"], ["ring", "u", "u: the running call"], ["ring", "v", "v: a neighbour already seen"], ["edge", "active", "the edge being looked at"]]
            : [["node", "plain", "no component yet"], ["node", "comp0", "component 0"], ["node", "comp1", "component 1"], ["node", "comp2", "component 2"], ["node", "comp3", "component 3 (then the patterns repeat)"], ["ring", "u", "u: the running call"], ["edge", "tree", "inside one component"], ["edge", "active", "the edge being looked at"]]
        },
        strips: [
          { name: "order", caption: "pass 1 finishing order; pass 2 reads it from the end", values: order.map(String), pointers: pass === 2 && cursor >= 0 ? [{ name: "i", at: cursor, kind: "c" }] : [], emptyText: "No vertex has finished yet." },
          { name: "stack", caption: "the call stack of this pass, bottom first", values: frames.map(String), pointers: frames.length ? [{ name: "top", at: frames.length - 1, kind: "a" }] : [], emptyText: "No call is running." }
        ].concat(pass === 2 ? [vstrip("comp", comp, { u, v, caption: "the component of each vertex; -1 = not assigned" })] : []),
        tables: [adjTable(pass === 1 ? adj : radj, u, { caption: pass === 1 ? "adj: out-neighbours" : "radj: the reversed edges" })]
      });
      S.set({ invariant: "Pass 1: a vertex finishes only after everything it reaches, so the vertex that finishes last lies in a source component (no edge enters it from another component). Pass 2 on the reversed graph, from the latest finisher still unassigned, can reach only that vertex's own component: every other component it could reach backwards was assigned earlier." });
      S.step("Pass 1: DFS on the graph, record finishing order", "order = new ArrayList<>();", { pass: 1, order: [], stack: [] }, {
        note: "Pass 1 runs DFS from every vertex not yet seen, in order 0, 1, 2, … and lists each vertex when its call finishes.",
        view: view(-1, -1)
      });
      const opts1 = ["go deeper: v is not seen yet", "nothing: v was seen already"];
      const dfs1 = (u, from) => {
        seen[u] = true;
        frames.push(u);
        S.step("Pass 1: DFS on the graph, record finishing order", "seen[u] = true;", { pass: 1, u, order: order.slice(), stack: frames.slice() }, {
          ask: from < 0 ? ask.number("Pass 1 starts a DFS at the first vertex not seen yet. Which vertex is that?", u, `${u} is the smallest vertex not seen.`) : ask.number("Which vertex does pass 1 visit next?", u, `${from} tries adj[${from}] in order; ${u} is the first neighbour not seen yet.`),
          note: `${u} is seen and joins the stack.`,
          view: view(u, -1)
        });
        for (const v of adj[u]) {
          if (seen[v]) {
            S.step("Pass 1: DFS on the graph, record finishing order", "if (!seen[v]) {", { pass: 1, u, v, order: order.slice(), stack: frames.slice() }, {
              ask: ask.choice(`u = ${u} looks at v = ${v}. What does pass 1 do?`, opts1, opts1[1], `${v} is already seen${frames.includes(v) ? " (it is on the stack)" : order.includes(v) ? " (it has finished)" : ""}.`),
              note: `Nothing to do for ${v}.`,
              view: view(u, v)
            });
          }
          if (!seen[v]) dfs1(v, u);
        }
        order.push(u);
        S.step("Pass 1: DFS on the graph, record finishing order", "order.add(u);", { pass: 1, u, order: order.slice(), stack: frames.slice() }, {
          ask: ask.number("Which vertex finishes next and joins `order`?", u, `${u} is the top of the stack and has no unseen neighbour left.`),
          note: `${u} finishes: order = ${list(order)}.`,
          view: view(u, -1)
        });
        frames.pop();
      };
      for (let s = 0; s < n; s++) if (!seen[s]) dfs1(s, -1);
      comp = new Array(n).fill(-1);
      pass = 2;
      S.step("Pass 2: DFS on the reversed graph, latest finisher first", "int count = 0;", { pass: 2, order: order.slice(), comp: comp.slice(), stack: frames.slice() }, {
        ask: ask.number("Pass 1 is done. Which vertex finished last?", order[n - 1], `order = ${list(order)}: the last entry finished last.`),
        note: "Pass 2 walks order from the end and follows the edges backwards (radj).",
        view: view(-1, -1)
      });
      const opts2 = ["pull v into this component: comp[v] is -1", "nothing: v already belongs to a component"];
      const dfs2 = (u, c, root) => {
        comp[u] = c;
        frames.push(u);
        S.step("Pass 2: DFS on the reversed graph, latest finisher first", "comp[u] = c;", { pass: 2, u, order: order.slice(), comp: comp.slice(), stack: frames.slice() }, {
          ask: root ? ask.number(`Which vertex starts component ${c}?`, u, `It is the unassigned vertex that finished latest in pass 1.`) : ask.number(`Which vertex joins component ${c} next?`, u, `${frames[frames.length - 2]} follows its reversed edges in radj order; ${u} is the first one with comp = -1.`),
          note: root ? `${u} starts component ${c}. Everything it reaches backwards that has no component yet belongs to it.` : `${u} can reach ${frames[0]} and be reached from it: comp[${u}] = ${c}.`,
          view: view(u, -1)
        });
        for (const v of radj[u]) {
          if (comp[v] !== -1) {
            S.step("Pass 2: DFS on the reversed graph, latest finisher first", "if (comp[v] == -1) {", { pass: 2, u, v, order: order.slice(), comp: comp.slice(), stack: frames.slice() }, {
              ask: ask.choice(`u = ${u} looks at v = ${v} in the reversed graph. What does pass 2 do?`, opts2, opts2[1], `comp[${v}] = ${comp[v]}.`),
              note: comp[v] === c ? `${v} is already in this component.` : `${v} belongs to component ${comp[v]}, found earlier: the edge ${u} -> ${v} reversed leads out of this component, so it is ignored.`,
              view: view(u, v)
            });
          }
          if (comp[v] === -1) dfs2(v, c, false);
        }
        frames.pop();
      };
      for (let i = n - 1; i >= 0; i--) {
        const s = order[i];
        cursor = i;
        if (comp[s] === -1) { dfs2(s, count, true); count++; }
      }
      cursor = -1;
      S.step("Return the component of each vertex", "return comp;", { order: order.slice(), comp: comp.slice(), count }, {
        ask: ask.number("How many strongly connected components are there?", count, `comp = ${list(comp)}.`),
        note: `${plural(count, "component")}. Two DFS passes and one reversed copy of the graph: O(n + m).`,
        view: view(-1, -1)
      });
    }
  });

  // ================================================================ Hierholzer's Euler path
  function eulerCheck(input) {
    const { n, edges, source } = input;
    const out = new Array(n).fill(0), inn = new Array(n).fill(0);
    for (const e of edges) { out[e[0]]++; inn[e[1]]++; }
    const starts = [], ends = [];
    for (let i = 0; i < n; i++) {
      if (out[i] - inn[i] === 1) starts.push(i);
      else if (inn[i] - out[i] === 1) ends.push(i);
      else if (out[i] !== inn[i]) return `Vertex ${i} has ${out[i]} edges out and ${inn[i]} in; an Euler path needs every vertex balanced, except one start with one extra edge out and one end with one extra edge in.`;
    }
    if (starts.length > 1 || ends.length > 1 || starts.length !== ends.length) return "An Euler path needs at most one vertex with one extra edge out and at most one with one extra edge in.";
    if (starts.length && starts[0] !== source) return `The Euler path must start at ${starts[0]}, the vertex with one more edge out than in: set source to ${starts[0]}.`;
    if (edges.length && !starts.length && out[source] === 0) return `source ${source} has no edges; start at a vertex that has some.`;
    const adj = adjacency(n, edges, false), seen = new Set([source]), stack = [source];
    while (stack.length) for (const v of adj[stack.pop()]) if (!seen.has(v)) { seen.add(v); stack.push(v); }
    for (const e of edges) if (!seen.has(e[0])) return `The edge ${e[0]} -> ${e[1]} cannot be reached from ${source}, so no single path uses every edge.`;
    return null;
  }
  W.engine("graph", "hierholzer", {
    title: "Hierholzer's Euler path with a stack",
    code: `static List<Integer> eulerPath(int n, int[][] edges, int source) {
    List<PriorityQueue<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new PriorityQueue<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).offer(e[1]);
    }
    Deque<Integer> stack = new ArrayDeque<>();
    List<Integer> path = new ArrayList<>();
    stack.push(source);
    while (!stack.isEmpty()) {
        int u = stack.peek();
        if (!adj.get(u).isEmpty()) {
            int v = adj.get(u).poll();
            stack.push(v);
        } else {
            path.add(stack.pop());
        }
    }
    Collections.reverse(path);
    return path;
}`,
    example: { n: 5, edges: [[0, 1], [1, 2], [2, 0], [0, 3], [3, 4], [4, 0], [2, 3]], source: 2 },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: true, source: true }) || eulerCheck(input),
    run(input, S) {
      const { n, edges, source } = input;
      const adj = Array.from({ length: n }, () => []);
      for (const e of edges) adj[e[0]].push(e[1]);
      for (const l of adj) l.sort((a, b) => a - b);
      const used = new Set(), stack = [], path = [];
      let curEdge = "";
      const view = (u, v, done) => ({
        graph: {
          name: "graph", caption: "directed; each vertex follows its smallest unused edge first", directed: true,
          nodes: nodeSpec(n, i => ({ state: stack.includes(i) ? "frontier" : path.includes(i) ? "done" : "plain", ring: ringFor(i, u, v), tag: stack.length && i === stack[0] ? "top" : ringFor(i, u, v), sub: `${adj[i].length} unused` })),
          edges: edges.map(e => ({ from: e[0], to: e[1], state: e[0] + ">" + e[1] === curEdge ? "active" : used.has(e[0] + ">" + e[1]) ? "used" : "plain" })),
          legend: [["node", "frontier", "on the stack"], ["node", "done", "on path (popped)"], ["ring", "u", "u: the top of the stack"], ["ring", "v", "v: just pushed"], ["edge", "used", "used: followed once"], ["edge", "active", "the edge just followed"]]
        },
        strips: [
          { name: "stack", caption: "top first (ArrayDeque order)", values: stack.map(String), pointers: stack.length ? [{ name: "top", at: 0, kind: "a" }] : [], emptyText: "The stack is empty." },
          { name: "path", caption: done ? "reversed: the Euler path" : "vertices popped so far: the path, backwards", values: path.map(String), emptyText: "Nothing popped yet." }
        ],
        facts: [["edges used", `${used.size} of ${edges.length}`]],
        tables: [{ caption: "unused out-edges, smallest first", head: ["vertex", "unused"], rows: adj.map((l, i) => [i, l.length ? l.join(", ") : "none"]), marks: u != null && u >= 0 ? { [u]: { text: "u", tone: "accent" } } : {} }]
      });
      S.set({ invariant: "The stack is a walk from the source along used edges, the top being where the walk is now. A vertex is popped only when all its edges are used, so path collects the walk's dead ends in reverse; splicing the detours in this way is what makes the reversed path use every edge exactly once." });
      stack.unshift(source);
      S.step("Start with the source on the stack", "stack.push(source);", { stack: stack.slice(), path: path.slice() }, {
        note: `The walk starts at ${source}. Each vertex's unused edges are kept in a PriorityQueue, smallest first.`,
        view: view(-1, -1, false)
      });
      while (stack.length) {
        const u = stack[0];
        if (adj[u].length) {
          const v = adj[u].shift();
          used.add(u + ">" + v);
          curEdge = u + ">" + v;
          stack.unshift(v);
          S.step("Follow an unused edge, or pop a dead end", "stack.push(v);", { u, v, stack: stack.slice(), path: path.slice() }, {
            ask: ask.number(`The top of the stack is ${u}. Which vertex moves next: pushed onto the stack, or popped onto path?`, v, `${u} still has an unused edge; the smallest goes to ${v}, so ${v} is pushed.`),
            note: `${u} -> ${v} is used and ${v} is pushed: the walk moves on.`,
            view: view(u, v, false)
          });
        } else {
          path.push(stack.shift());
          curEdge = "";
          S.step("Follow an unused edge, or pop a dead end", "path.add(stack.pop());", { u, stack: stack.slice(), path: path.slice() }, {
            ask: ask.number(`The top of the stack is ${u}. Which vertex moves next: pushed onto the stack, or popped onto path?`, u, `${u} has no unused edge left, so it is popped onto path.`),
            note: `${u} is a dead end: it is popped and added to path. The walk backs up to ${stack.length ? stack[0] : "nothing: the stack is empty"}.`,
            view: view(u, -1, false)
          });
        }
      }
      path.reverse();
      curEdge = "";
      S.step("Reverse path", "Collections.reverse(path);", { stack: stack.slice(), path: path.slice() }, {
        ask: ask.number("path is reversed. At which vertex does the Euler path end?", path[path.length - 1], `path = ${list(path)}.`),
        note: `path = ${list(path)}: ${plural(edges.length, "edge")}, each used once. Every edge is pushed and popped once: O(m log m) with the priority queues.`,
        view: view(-1, -1, true)
      });
    }
  });

  // ================================================================ BFS two-colouring
  W.engine("graph", "bipartite", {
    title: "Is the graph bipartite? Two-colouring with BFS",
    code: `static boolean isBipartite(int n, int[][] edges) {
    List<List<Integer>> adj = adjacency(n, edges);
    int[] color = new int[n];
    Arrays.fill(color, -1);
    Deque<Integer> queue = new ArrayDeque<>();
    boolean ok = true;
    for (int s = 0; s < n && ok; s++) {
        if (color[s] == -1) {
            color[s] = 0;
            queue.offer(s);
        }
        while (!queue.isEmpty() && ok) {
            int u = queue.poll();
            for (int v : adj.get(u)) {
                if (color[v] == -1) {
                    color[v] = 1 - color[u];
                    queue.offer(v);
                } else if (color[v] == color[u]) {
                    ok = false;
                    break;
                }
            }
        }
    }
    return ok;
}

static List<List<Integer>> adjacency(int n, int[][] edges) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) {
        adj.add(new ArrayList<>());
    }
    for (int[] e : edges) {
        adj.get(e[0]).add(e[1]);
        adj.get(e[1]).add(e[0]);
    }
    return adj;
}`,
    example: { n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5]] },
    limits: GLIMITS,
    validate: input => checkGraph(input, { directed: false }),
    run(input, S) {
      const { n, edges } = input;
      const adj = adjacency(n, edges, false);
      const color = new Array(n).fill(-1);
      const queue = [];
      let ok = true, conflict = "";
      const vars = extra => Object.assign({}, extra, { color: color.slice(), queue: queue.slice(), ok });
      const view = (u, v) => ({
        graph: {
          name: "graph", caption: "undirected; under each vertex: its colour", directed: false,
          nodes: nodeSpec(n, i => ({ state: color[i] === 0 ? "side0" : color[i] === 1 ? "side1" : "plain", ring: ringFor(i, u, v), tag: ringFor(i, u, v), sub: color[i] === -1 ? "" : `colour ${color[i]}` })),
          edges: edges.map(e => { const k = ekey(e[0], e[1], false); return { from: e[0], to: e[1], label: k === conflict ? "same colour" : "", state: k === conflict ? "conflict" : (u === e[0] && v === e[1]) || (u === e[1] && v === e[0]) ? "active" : "plain" }; }),
          legend: [["node", "plain", "no colour yet"], ["node", "side0", "colour 0"], ["node", "side1", "colour 1"], ["ring", "u", "u: the vertex being processed"], ["ring", "v", "v: the neighbour"], ["edge", "active", "the edge being checked"], ["edge", "conflict", "both ends the same colour"]]
        },
        strips: [qstrip("queue", queue), vstrip("color", color, { u, v, caption: "-1 = no colour yet" })],
        facts: [["ok", String(ok), ok ? "" : "bad"]],
        tables: [adjTable(adj, u)]
      });
      S.set({ invariant: "Inside each component, every coloured vertex has the colour of its BFS layer's parity: neighbours get opposite colours. The graph is bipartite exactly when no edge joins two vertices of the same colour; such an edge closes a cycle of odd length." });
      S.step("Start with no colours", "boolean ok = true;", vars({}), {
        note: "color = -1 marks uncoloured vertices. Each component starts with colour 0 at its smallest vertex.",
        view: view(-1, -1)
      });
      const opts = ["colour v with the other colour and offer it", "fine: v already has the other colour", "conflict: v has the same colour as u"];
      for (let s = 0; s < n && ok; s++) {
        if (color[s] === -1) {
          color[s] = 0;
          queue.push(s);
          S.step("Start a component with colour 0", "queue.offer(s);", vars({ s }), {
            ask: ask.number("The queue is empty. Which vertex starts the next component with colour 0?", s, `${s} is the smallest vertex with no colour.`),
            note: `${s} gets colour 0 and starts a new BFS.`,
            view: view(s, -1)
          });
        }
        while (queue.length && ok) {
          const u = queue.shift();
          S.step("Take the next vertex from the queue", "int u = queue.poll();", vars({ u }), {
            ask: ask.number("Which vertex does `queue.poll()` return next?", u, `${u} is at the front of the queue.`),
            note: `${u} has colour ${color[u]}; its neighbours must get colour ${1 - color[u]}.`,
            view: view(u, -1)
          });
          for (const v of adj[u]) {
            if (color[v] !== -1 && color[v] !== color[u]) {
              S.step("Colour or check each neighbour", "if (color[v] == -1) {", vars({ u, v }), {
                ask: ask.choice(`u = ${u} looks at v = ${v}. What happens?`, opts, opts[1], `${v} has colour ${color[v]} and ${u} has colour ${color[u]}.`),
                note: `The edge ${u} - ${v} joins the two colours, as it should.`,
                view: view(u, v)
              });
            }
            if (color[v] === -1) {
              color[v] = 1 - color[u];
              queue.push(v);
              S.step("Colour or check each neighbour", "queue.offer(v);", vars({ u, v }), {
                ask: ask.choice(`u = ${u} looks at v = ${v}. What happens?`, opts, opts[0], `${v} had no colour, so it gets 1 - ${color[u]} = ${color[v]}.`),
                note: `${v} gets colour ${color[v]} and joins the queue.`,
                view: view(u, v)
              });
            } else if (color[v] === color[u]) {
              ok = false;
              conflict = ekey(u, v, false);
              S.step("Colour or check each neighbour", "ok = false;", vars({ u, v }), {
                ask: ask.choice(`u = ${u} looks at v = ${v}. What happens?`, opts, opts[2], `${u} and ${v} both have colour ${color[u]}.`),
                note: `Conflict: ${u} and ${v} share colour ${color[u]}, so the BFS paths to them plus this edge form an odd cycle. ok = false, and the loops stop.`,
                mark: { tone: "bad", label: "Odd cycle found", text: `The edge ${u} - ${v} joins two vertices of the same colour: no two-colouring exists.` },
                view: view(u, v)
              });
              break;
            }
          }
        }
      }
      const fin = ["yes: every edge joins colour 0 and colour 1", "no: an edge joins two vertices of the same colour"];
      S.step("Return the answer", "return ok;", { color: color.slice(), ok }, {
        ask: ask.choice("Is the graph bipartite?", fin, ok ? fin[0] : fin[1], ok ? "No edge joined two vertices of the same colour." : `The edge ${conflict.replace("-", " - ")} did.`),
        note: ok ? `The two colours split the vertices into two sides, and every edge crosses between them. O(n + m).` : "The method returns false as soon as one conflict is found.",
        view: view(-1, -1)
      });
    }
  });

  // @@graph-engines-end
})();
