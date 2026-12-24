/* tree.js · the "Tree lab" family: traversals with the explicit stack or queue, bottom-up return
 * values with a "what does this call return?" panel, BST insert and delete, AVL inserts with
 * heights, balance factors and rotations, the BST iterator, rebuilding a tree from preorder and
 * inorder, and the lowest common ancestor. Every view draws the tree with round nodes and straight
 * edges, laid out from the level-order input in in-order columns (a node's left subtree is always
 * to its left, its right subtree to its right), with the stack, queue or call stack beside it.
 *
 * This file also defines the shared part W.parts.roundTree (trie-uf.js and sorting.js use it):
 * round nodes on a grid joined by straight edges, with a binary (in-order columns), tidy (n-ary)
 * or fixed layout; nodes that change place slide there, new ones fade in. See docs/WIDGETS.md §15.
 *
 * Each engine records the steps of the Java method in practice/widgets/tree/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). A tree is recorded in LeetCode's level-order
 * form ("tree"), a node by its value, a stack or queue as ArrayDeque iterates it (top or front
 * first) and the call stack as "stack", bottom first. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask } = W;
  const { esc, num, rich, plural } = W._h;

  // ================================================================ shared part: roundTree
  /** In-order columns for a binary forest: nodes [{ id, parent, side: "L" | "R" }] → { pos: Map(id → { x, y }), cols, rows }. */
  function layoutBinary(nodes) {
    const info = new Map(nodes.map(n => [n.id, { L: null, R: null }]));
    const roots = [];
    for (const n of nodes) {
      const p = n.parent != null ? info.get(n.parent) : null;
      if (!p) roots.push(n.id); else p[n.side === "R" ? "R" : "L"] = n.id;
    }
    const pos = new Map();
    let x = 0, rows = 1;
    const walk = (id, d) => {
      if (id == null || pos.has(id)) return;
      const e = info.get(id);
      walk(e.L, d + 1);
      pos.set(id, { x: x++, y: d });
      rows = Math.max(rows, d + 1);
      walk(e.R, d + 1);
    };
    for (const r of roots) walk(r, 0);
    return { pos, cols: Math.max(1, x), rows };
  }
  W.layoutBinary = layoutBinary;
  /** An n-ary forest: W.layoutTree (recursion.js) when it is there, else leaves left to right. */
  function layoutTidy(nodes) {
    if (typeof W.layoutTree === "function") return W.layoutTree(nodes);
    const kids = new Map(nodes.map(n => [n.id, []])), roots = [];
    for (const n of nodes) { if (n.parent != null && kids.has(n.parent)) kids.get(n.parent).push(n.id); else roots.push(n.id); }
    const pos = new Map();
    let x = 0, rows = 1;
    const walk = (id, d) => {
      rows = Math.max(rows, d + 1);
      const ks = kids.get(id);
      if (!ks.length) { pos.set(id, { x: x++, y: d }); return; }
      ks.forEach(k => walk(k, d + 1));
      pos.set(id, { x: (pos.get(ks[0]).x + pos.get(ks[ks.length - 1]).x) / 2, y: d });
    };
    roots.forEach(r => walk(r, 0));
    return { pos, cols: Math.max(1, x), rows };
  }
  function rtLayout(sp) {
    const nodes = sp.nodes || [];
    if (nodes.length && nodes.every(n => typeof n.x === "number")) {
      const byId = new Map(nodes.map(n => [n.id, n]));
      const depth = n => { let d = 0, p = n; while (p.parent != null && byId.has(p.parent) && d < 64) { d++; p = byId.get(p.parent); } return d; };
      const pos = new Map();
      let cols = 1, rows = 1;
      for (const n of nodes) {
        const y = typeof n.y === "number" ? n.y : depth(n);
        pos.set(n.id, { x: n.x, y });
        cols = Math.max(cols, n.x + 1);
        rows = Math.max(rows, y + 1);
      }
      return { pos, cols, rows };
    }
    return sp.layout === "tidy" ? layoutTidy(nodes) : layoutBinary(nodes);
  }
  /** Where every node of a spec is drawn, in rem. */
  function rtGeom(sp) {
    const shown = (sp.nodes || []).filter(n => n.state !== "hidden");
    const L = rtLayout(sp);
    const D = sp.size || 2.25;
    const slot = sp.slot || (sp.layout === "tidy" ? 2.75 : 1.75);
    const hasTag = shown.some(n => n.tag), hasSub = shown.some(n => n.sub != null && n.sub !== "");
    const level = sp.level || D + 0.8 + (hasTag ? 0.85 : 0) + (hasSub ? 0.85 : 0);
    let half = D / 2;
    for (const n of shown) {
      if (n.tag) half = Math.max(half, (String(n.tag).length * 0.37 + 0.75) / 2);
      if (n.sub != null && n.sub !== "") half = Math.max(half, (String(n.sub).length * 0.43 + 0.5) / 2);
    }
    const padX = Math.max(0.2, half - slot / 2) + 0.15;
    const top = hasTag ? 1.05 : 0.2, bottom = hasSub ? 1.1 : 0.25;
    const at = id => { const p = L.pos.get(id); return p ? { x: padX + (p.x + 0.5) * slot, y: top + p.y * level + D / 2 } : null; };
    return { at, D, width: 2 * padX + L.cols * slot, height: top + (L.rows - 1) * level + D + bottom, pos: L.pos };
  }
  const RT_STATES = { plain: 1, active: 1, path: 1, stack: 1, done: 1, new: 1, mark: 1, bad: 1, skipped: 1, removed: 1, match: 1 };
  const RT_WORDS = { active: "current", path: "on the path", stack: "waiting", done: "done", new: "new", mark: "marked", bad: "out of balance", skipped: "not visited", removed: "removed", match: "match" };
  const findRT = (step, name) => (step && step.view && (step.view.trees || []).find(t => t.name === name)) || null;
  const r2 = v => (Math.round(v * 100) / 100).toFixed(2);
  const s10 = v => (Math.round(v * 100) / 10).toFixed(1);
  /**
   * roundTree(spec, ctx) → round nodes joined by straight edges. spec: { name, caption, layout:
   * "binary" (in-order columns; nodes give parent and side "L" | "R") | "tidy" (n-ary, children in
   * the order of nodes), nodes: [{ id, parent, side, label, sub, tag, state, ring, edge, x?, y? }],
   * arrows (edges point at the parent), legend: [[state, text]], ringWord, emptyText, focus, size,
   * slot, level }. Nodes that all give x (and optionally y) keep those places. Hidden nodes (state
   * "hidden") still take their places, so a trace can reveal them without moving anything. States:
   * plain, active, path, stack, done, new, mark, bad, skipped, removed, match; each has a border
   * style or a pattern as well as a colour, and tag (above) and sub (below) carry the words.
   * ring draws a second ring (the end of a word in a trie). A node that moved since ctx.from
   * slides from its old place; new nodes and edges fade in (not under reduced motion).
   */
  W.parts.roundTree = function (sp, ctx) {
    ctx = ctx || {};
    const name = sp.name || "";
    const head = name || sp.caption ? `<p class="wg-strip-name">${esc(name)}${sp.caption ? ` <span class="wg-strip-cap">${rich(sp.caption)}</span>` : ""}</p>` : "";
    const nodes = sp.nodes || [];
    const shown = nodes.filter(n => n.state !== "hidden");
    if (!shown.length) return `<div class="rt is-empty" data-rtree="${esc(name)}">${head}<p class="wg-empty">${esc(sp.emptyText || "The tree is empty.")}</p></div>`;
    const g = rtGeom(sp);
    const byId = new Map(shown.map(n => [n.id, n]));
    const fromSp = !ctx.reduced && ctx.from ? findRT(ctx.from, name) : null;
    let og = null, oldShown = null, oldEdges = null;
    if (fromSp) {
      og = rtGeom(fromSp);
      oldShown = new Set((fromSp.nodes || []).filter(n => n.state !== "hidden").map(n => n.id));
      oldEdges = new Set((fromSp.nodes || []).filter(n => n.state !== "hidden" && n.parent != null).map(n => n.parent + ">" + n.id));
    }
    const moved = new Map();
    if (og) for (const n of shown) {
      if (!oldShown.has(n.id)) continue;
      const a = og.at(n.id), b = g.at(n.id);
      if (a && b && (Math.abs(a.x - b.x) > 0.01 || Math.abs(a.y - b.y) > 0.01)) moved.set(n.id, { dx: a.x - b.x, dy: a.y - b.y });
    }
    const D = g.D;
    let edges = "";
    for (const n of shown) {
      const p = n.parent != null ? byId.get(n.parent) : null;
      if (!p) continue;
      const a = g.at(p.id), b = g.at(n.id);
      const onPath = n.edge === "path" || (!n.edge && /^(active|path)$/.test(n.state) && /^(active|path)$/.test(p.state));
      const fresh = og && (!oldEdges.has(p.id + ">" + n.id) || moved.has(n.id) || moved.has(p.id));
      const cls = "rt-edge" + (onPath ? " is-path" : "") + (n.edge === "dashed" ? " is-dashed" : "") + (fresh ? " is-new" : "");
      if (sp.arrows) {
        const dx = a.x - b.x, dy = a.y - b.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        const ex = a.x - ux * (D / 2 + 0.06), ey = a.y - uy * (D / 2 + 0.06);
        const bx = ex - ux * 0.5, by = ey - uy * 0.5, px = -uy * 0.24, py = ux * 0.24;
        edges += `<g class="${cls}"><line x1="${s10(b.x)}" y1="${s10(b.y)}" x2="${s10(bx)}" y2="${s10(by)}"/><polygon class="rt-arrow" points="${s10(ex)},${s10(ey)} ${s10(bx + px)},${s10(by + py)} ${s10(bx - px)},${s10(by - py)}"/></g>`;
      } else edges += `<line class="${cls}" x1="${s10(a.x)}" y1="${s10(a.y)}" x2="${s10(b.x)}" y2="${s10(b.y)}"/>`;
    }
    const focus = sp.focus != null ? sp.focus : (shown.find(n => n.state === "active") || {}).id;
    let boxes = "";
    for (const n of shown) {
      const c = g.at(n.id);
      const st = RT_STATES[n.state] ? n.state : "plain";
      const label = n.label == null ? "" : String(n.label);
      const mv = moved.get(n.id);
      const anim = mv ? " is-moved" : og && !oldShown.has(n.id) ? " is-new" : "";
      const style = `left:${r2(c.x - D / 2)}rem;top:${r2(c.y - D / 2)}rem;width:${D}rem;height:${D}rem` + (mv ? `;--tx:${r2(mv.dx)}rem;--ty:${r2(mv.dy)}rem` : "");
      boxes += `<span class="rt-node st-${st}${n.ring ? " is-ring" : ""}${label.length >= 3 ? " is-long" : ""}${anim}"${n.id === focus ? " data-focus" : ""} style="${style}">` +
        `${n.tag ? `<span class="rt-tag">${esc(n.tag)}</span>` : ""}<span class="rt-label">${esc(label)}</span>${n.sub != null && n.sub !== "" ? `<span class="rt-sub">${esc(n.sub)}</span>` : ""}</span>`;
    }
    if (focus != null) scrollToFocus();
    const legend = (sp.legend || []).length ? `<ul class="rt-legend">${sp.legend.map(([st, text]) => `<li><span class="rt-swatch ${st === "ring" ? "st-plain is-ring" : "st-" + esc(st)}" aria-hidden="true"></span>${rich(text)}</li>`).join("")}</ul>` : "";
    return `<div class="rt" data-rtree="${esc(name)}">${head}<div class="wg-scroll" data-wg-scroll="${esc(name || "tree")}"><div class="rt-canvas" style="width:${r2(g.width)}rem;height:${r2(g.height)}rem">` +
      `<svg class="rt-edges" viewBox="0 0 ${s10(g.width)} ${s10(g.height)}" width="100%" height="100%" aria-hidden="true" focusable="false">${edges}</svg>${boxes}</div></div>${legend}</div>`;
  };
  /** After a render, scroll each round tree that is wider than its box so that its focused node is in view. */
  let scrollQueued = false;
  function scrollToFocus() {
    if (scrollQueued || typeof document === "undefined" || typeof queueMicrotask !== "function") return;
    scrollQueued = true;
    queueMicrotask(() => {
      scrollQueued = false;
      for (const box of document.querySelectorAll(".rt > .wg-scroll:not([data-scrolled])")) {
        box.setAttribute("data-scrolled", "");
        const node = box.querySelector("[data-focus]");
        if (!node || box.scrollWidth <= box.clientWidth + 1) continue;
        const left = node.offsetLeft + node.offsetWidth / 2 - box.clientWidth / 2;
        box.scrollLeft = Math.max(0, Math.min(left, box.scrollWidth - box.clientWidth));
      }
    });
  }
  /** The same tree in words, level by level: each node with its marks and its children. */
  W.parts.describeRoundTree = function (sp) {
    const name = sp.name || "Tree";
    const shown = (sp.nodes || []).filter(n => n.state !== "hidden");
    if (!shown.length) return `${name}: ${sp.emptyText || "empty"}`;
    const ids = new Set(shown.map(n => n.id));
    const kids = new Map();
    for (const n of shown) if (n.parent != null && ids.has(n.parent)) { if (!kids.has(n.parent)) kids.set(n.parent, []); kids.get(n.parent).push(n); }
    const { pos } = rtLayout(sp);
    const order = shown.slice().sort((a, b) => pos.get(a.id).y - pos.get(b.id).y || pos.get(a.id).x - pos.get(b.id).x);
    const label = n => (n.label == null || n.label === "" ? "(root)" : String(n.label));
    const parts = order.map(n => {
      const words = [n.tag, RT_WORDS[n.state], n.sub, n.ring ? sp.ringWord || "ringed" : ""].filter(Boolean);
      let t = label(n) + (words.length ? ` (${words.join(", ")})` : "");
      const ks = kids.get(n.id) || [];
      if (sp.layout === "tidy") { if (ks.length) t += `: ${ks.length === 1 ? "child" : "children"} ${ks.map(label).join(", ")}`; }
      else {
        const l = ks.find(k => k.side !== "R"), r = ks.find(k => k.side === "R");
        if (l || r) t += ": " + [l ? `left ${label(l)}` : "", r ? `right ${label(r)}` : ""].filter(Boolean).join(", ");
      }
      return t;
    });
    return `${name}: ${parts.join("; ")}`;
  };

  // ================================================================ family helpers
  /**
   * at(sig, snippet, nth) → the line of the nth match of snippet inside the method (or class) whose
   * first line contains sig: an exact trimmed match first, then a substring. Without a snippet, the
   * line of sig itself. Several methods share lines such as "return result;".
   */
  function lineFinder(code) {
    const lines = code.split("\n");
    return function at(sig, snippet, nth) {
      const start = lines.findIndex(l => l.includes(sig));
      if (start < 0) throw new Error(`no line of the code contains "${sig}"`);
      if (snippet == null) return start + 1;
      const indent = lines[start].match(/^ */)[0];
      let end = lines.length - 1;
      for (let i = start + 1; i < lines.length; i++) if (lines[i] === indent + "}") { end = i; break; }
      const want = String(snippet).trim();
      let hits = [];
      for (let i = start; i <= end; i++) if (lines[i].trim() === want) hits.push(i + 1);
      if (!hits.length) for (let i = start; i <= end; i++) if (lines[i].includes(want)) hits.push(i + 1);
      if (nth == null && hits.length > 1) throw new Error(`"${want}" matches lines ${hits.join(", ")} after "${sig}": give the occurrence`);
      const k = (nth || 1) - 1;
      if (!hits[k]) throw new Error(`"${want}" occurs ${hits.length} time(s) after "${sig}"`);
      return hits[k];
    };
  }
  /** LeetCode's level order → { root, nodes }; node ids are indices into the array, as main's build() reads it. */
  function fromLevel(a) {
    const nodes = [];
    if (!a.length || a[0] == null) return { root: null, nodes };
    const mk = i => { const n = { id: "n" + i, val: a[i], left: null, right: null }; nodes.push(n); return n; };
    const root = mk(0), q = [root];
    let i = 1;
    while (q.length && i < a.length) {
      const n = q.shift();
      if (a[i] != null) { n.left = mk(i); q.push(n.left); }
      i++;
      if (i < a.length && a[i] != null) { n.right = mk(i); q.push(n.right); }
      i++;
    }
    return { root, nodes };
  }
  /** A friendly message when a level-order array does not describe a tree, else null. */
  function levelProblem(a, field) {
    if (!a.length) return null;
    if (a[0] == null) return { field, message: `${field}[0] is null. Write an empty tree as [ ].` };
    let slots = 2, i = 1;           // free child slots of the nodes read so far
    for (; i < a.length; i++) {
      if (slots === 0) break;
      slots--;
      if (a[i] != null) slots += 2;
    }
    for (let j = i; j < a.length; j++) if (a[j] != null) return { field, message: `${field}[${j}] = ${a[j]} has no parent. In level order each value after the root fills the next free child slot of a node above it, and null children have no slots.` };
    return null;
  }
  function bstProblem(root, field) {
    const vals = [];
    (function walk(n) { if (!n) return; walk(n.left); vals.push(n.val); walk(n.right); })(root);
    for (let i = 1; i < vals.length; i++) {
      if (vals[i] === vals[i - 1]) return { field, message: `${field} holds ${vals[i]} twice. These search trees keep distinct values.` };
      if (vals[i] < vals[i - 1]) return { field, message: `${field} is not a binary search tree: in order, ${vals[i - 1]} comes before ${vals[i]}. Every left subtree must hold smaller values and every right subtree bigger ones.` };
    }
    return null;
  }
  /** The tree in LeetCode's level-order form, trailing nulls removed (the mirrors' serialize). */
  function serialize(root) {
    const out = [], q = [root];
    for (let i = 0; i < q.length; i++) {
      const n = q[i];
      if (!n) { out.push(null); continue; }
      out.push(n.val);
      q.push(n.left, n.right);
    }
    while (out.length && out[out.length - 1] == null) out.pop();
    return out;
  }
  const val = n => (n ? n.val : null);
  const topFirst = st => st.slice().reverse().map(n => n.val);
  const nums = a => "[" + a.map(x => (x == null ? "null" : Array.isArray(x) ? nums(x) : num(x))).join(", ") + "]";
  const heightOf = n => (n ? 1 + Math.max(heightOf(n.left), heightOf(n.right)) : 0);
  const sizeOf = n => (n ? 1 + sizeOf(n.left) + sizeOf(n.right) : 0);
  const name = n => (n ? num(n.val) : "null");
  /** The drawing of a binary tree: deco(node) → { state, tag, sub, edge }; o.x(node) fixes columns. */
  function treeSpec(root, deco, o) {
    o = o || {};
    const nodes = [];
    (function walk(n, parent, side) {
      if (!n) return;
      const d = (deco && deco(n)) || {};
      const nd = Object.assign({ id: n.id, parent: parent ? parent.id : null, side, label: num(n.val), state: "plain" }, d);
      if (o.x) nd.x = o.x(n);
      nodes.push(nd);
      walk(n.left, n, "L");
      walk(n.right, n, "R");
    })(root, null, null);
    return Object.assign({ name: "tree", layout: "binary", nodes, emptyText: "The tree is empty." }, o.spec || {});
  }
  /** Columns for search trees: the rank of each value among every value the trace will hold. */
  function rankOf(values) {
    const sorted = Array.from(new Set(values)).sort((a, b) => a - b);
    const m = new Map(sorted.map((v, i) => [v, i]));
    return v => m.get(v);
  }
  const SIGN = b => (b > 0 ? "+" + b : b < 0 ? "\u2212" + -b : "0");

  // ================================================================ the renderer
  /** A stack (or queue) drawn as a column beside the tree: { name, caption, items (top or front first), ends: [first, last], out: { text, word }, fresh, emptyText }. */
  function column(sp) {
    const items = sp.items || [];
    const ends = sp.ends || ["top", ""];
    const out = sp.out ? `<li class="tl-item is-out"><span class="tl-val">${esc(sp.out.text)}</span><span class="tl-end">${esc(sp.out.word)}</span></li>` : "";
    const rows = items.map((t, i) => {
      const end = i === 0 ? ends[0] : i === items.length - 1 ? ends[1] : "";
      return `<li class="tl-item${i === 0 ? " is-first" : ""}${(sp.fresh || []).includes(i) ? " is-fresh" : ""}"><span class="tl-val">${esc(t)}</span>${end ? `<span class="tl-end">${esc(end)}</span>` : ""}</li>`;
    }).join("");
    return `<div class="tl-col"><p class="wg-strip-name">${esc(sp.name)}${sp.caption ? ` <span class="wg-strip-cap">${rich(sp.caption)}</span>` : ""}</p>${items.length || out ? `<ol class="tl-items">${out}${rows}</ol>` : ""}${items.length ? "" : `<p class="wg-empty">${esc(sp.emptyText || "Empty.")}</p>`}</div>`;
  }
  const columnText = sp => `${sp.name}, ${(sp.ends || ["top"])[0]} first: ${(sp.items || []).length ? sp.items.join(", ") : "empty"}${sp.out ? ` (${sp.out.word} ${sp.out.text})` : ""}`;
  /** The "what does this call return?" panel: { call, rows: [[name, value]], formula, result, frames: [{ label, text }] (waiting, top first), note }. */
  function callPanel(c) {
    const rows = (c.rows || []).map(([k, v]) => `<div class="tl-cv"><dt><code>${esc(k)}</code></dt><dd><code>${esc(v)}</code></dd></div>`).join("");
    const result = c.result != null ? `<div class="tl-cv is-result"><dt>returns</dt><dd><code>${esc(c.result)}</code></dd></div>` : c.formula ? `<div class="tl-cv is-pending"><dt>returns</dt><dd><code>${esc(c.formula)}</code></dd></div>` : "";
    const frames = (c.frames || []).length ? `<p class="tl-cap">Waiting for it, top first</p><ol class="tl-frames">${c.frames.map(f => `<li><code>${esc(f.label)}</code>${f.text ? ` <span class="tl-ftext">${esc(f.text)}</span>` : ""}</li>`).join("")}</ol>` : "";
    return `<div class="tl-calls"><p class="wg-strip-name">What does this call return?</p>${c.call ? `<div class="tl-call"><p class="tl-call-head"><code>${esc(c.call)}</code><span class="tl-run">running</span></p>${rows || result ? `<dl class="tl-cvs">${rows}${result}</dl>` : ""}</div>` : `<p class="wg-empty">${esc(c.empty || "No call is running.")}</p>`}${frames}</div>`;
  }
  const callText = c => (c.call ? `Running ${c.call}${(c.rows || []).length ? ": " + c.rows.map(([k, v]) => `${k} = ${v}`).join(", ") : ""}${c.result != null ? `; it returns ${c.result}` : ""}` : c.empty || "No call is running") + ((c.frames || []).length ? `. Waiting: ${c.frames.map(f => f.label + (f.text ? " " + f.text : "")).join("; ")}` : "");

  W.renderer("tree", {
    render(step, ctx) {
      const v = step.view || {};
      const trees = (v.trees || []).map(t => W.parts.roundTree(t, ctx)).join("");
      const side = (v.columns || []).map(column).join("") + (v.calls ? callPanel(v.calls) : "");
      const rest = W.parts.view({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout }, ctx);
      return `<div class="tl"><div class="tl-main${side ? " has-side" : ""}"><div class="tl-trees">${trees}</div>${side ? `<div class="tl-side">${side}</div>` : ""}</div>${rest}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = (v.trees || []).map(W.parts.describeRoundTree);
      for (const c of v.columns || []) out.push(columnText(c));
      if (v.calls) out.push(callText(v.calls));
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout });
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ") + ".";
    }
  });

  // Displayed Java of each mirror (practice/widgets/tree/<engine>.java, written by .work/tsort/splice-code.mjs).
  const CODE = {
    "avl": `static class Node {
    int val;
    int height = 1;
    Node left, right;

    Node(int val) {
        this.val = val;
    }
}

static Node insertAll(int[] values) {
    Node root = null;
    for (int value : values) {
        root = insert(root, value);
    }
    return root;
}

static Node insert(Node node, int value) {
    if (node == null) {
        return new Node(value);
    }
    if (value < node.val) {
        node.left = insert(node.left, value);
    } else if (value > node.val) {
        node.right = insert(node.right, value);
    } else {
        return node;
    }
    update(node);
    int balance = height(node.left) - height(node.right);
    if (balance > 1 && value < node.left.val) {
        return rotateRight(node);
    }
    if (balance < -1 && value > node.right.val) {
        return rotateLeft(node);
    }
    if (balance > 1) {
        node.left = rotateLeft(node.left);
        return rotateRight(node);
    }
    if (balance < -1) {
        node.right = rotateRight(node.right);
        return rotateLeft(node);
    }
    return node;
}

static Node rotateRight(Node y) {
    Node x = y.left;
    y.left = x.right;
    x.right = y;
    update(y);
    update(x);
    return x;
}

static Node rotateLeft(Node x) {
    Node y = x.right;
    x.right = y.left;
    y.left = x;
    update(x);
    update(y);
    return y;
}

static int height(Node n) {
    return n == null ? 0 : n.height;
}

static void update(Node n) {
    n.height = 1 + Math.max(height(n.left), height(n.right));
}`,
    "bst-delete": `static TreeNode deleteNode(TreeNode root, int key) {
    TreeNode parent = null;
    TreeNode node = root;
    while (node != null && node.val != key) {
        parent = node;
        if (key < node.val) {
            node = node.left;
        } else {
            node = node.right;
        }
    }
    if (node == null) {
        return root;
    }
    if (node.left != null && node.right != null) {
        TreeNode successorParent = node;
        TreeNode successor = node.right;
        while (successor.left != null) {
            successorParent = successor;
            successor = successor.left;
        }
        node.val = successor.val;
        parent = successorParent;
        node = successor;
    }
    TreeNode child = node.left != null ? node.left : node.right;
    if (parent == null) {
        return child;
    }
    if (parent.left == node) {
        parent.left = child;
    } else {
        parent.right = child;
    }
    return root;
}`,
    "bst-insert": `static TreeNode insertAll(int[] values) {
    TreeNode root = null;
    for (int value : values) {
        if (root == null) {
            root = new TreeNode(value);
        } else {
            insert(root, value);
        }
    }
    return root;
}

static void insert(TreeNode root, int value) {
    TreeNode parent = null;
    TreeNode node = root;
    while (node != null) {
        parent = node;
        if (value < node.val) {
            node = node.left;
        } else if (value > node.val) {
            node = node.right;
        } else {
            return;
        }
    }
    if (value < parent.val) {
        parent.left = new TreeNode(value);
    } else {
        parent.right = new TreeNode(value);
    }
}`,
    "bst-iterator": `static class BSTIterator {
    private final Deque<TreeNode> stack = new ArrayDeque<>();

    BSTIterator(TreeNode root) {
        pushLeft(root);
    }

    boolean hasNext() {
        return !stack.isEmpty();
    }

    int next() {
        TreeNode node = stack.pop();
        pushLeft(node.right);
        return node.val;
    }

    private void pushLeft(TreeNode node) {
        while (node != null) {
            stack.push(node);
            node = node.left;
        }
    }
}

static List<Integer> inorder(TreeNode root) {
    BSTIterator it = new BSTIterator(root);
    List<Integer> out = new ArrayList<>();
    while (it.hasNext()) {
        out.add(it.next());
    }
    return out;
}`,
    "build-pre-in": `static int preIndex;
static Map<Integer, Integer> indexOf;

static TreeNode buildTree(int[] preorder, int[] inorder) {
    preIndex = 0;
    indexOf = new HashMap<>();
    for (int i = 0; i < inorder.length; i++) {
        indexOf.put(inorder[i], i);
    }
    TreeNode root = build(preorder, 0, inorder.length - 1);
    return root;
}

static TreeNode build(int[] preorder, int lo, int hi) {
    if (lo > hi) {
        return null;
    }
    int rootVal = preorder[preIndex++];
    TreeNode root = new TreeNode(rootVal);
    int mid = indexOf.get(rootVal);
    root.left = build(preorder, lo, mid - 1);
    root.right = build(preorder, mid + 1, hi);
    return root;
}`,
    "lca": `static TreeNode lca(TreeNode node, TreeNode p, TreeNode q) {
    if (node == null || node == p || node == q) {
        return node;
    }
    TreeNode left = lca(node.left, p, q);
    TreeNode right = lca(node.right, p, q);
    if (left != null && right != null) {
        return node;
    }
    return left != null ? left : right;
}`,
    "returns": `// 104 · the height: the number of nodes on the longest path down from node
static int height(TreeNode node) {
    if (node == null) {
        return 0;
    }
    int left = height(node.left);
    int right = height(node.right);
    return 1 + Math.max(left, right);
}

// 543 · the diameter: the longest path in edges, kept in a global best
static int best;

static int diameter(TreeNode root) {
    best = 0;
    depth(root);
    return best;
}

static int depth(TreeNode node) {
    if (node == null) {
        return 0;
    }
    int left = depth(node.left);
    int right = depth(node.right);
    best = Math.max(best, left + right);
    return 1 + Math.max(left, right);
}

// 110 · balanced: check returns the height, or -1 as soon as a subtree is unbalanced
static boolean isBalanced(TreeNode root) {
    int height = check(root);
    return height != -1;
}

static int check(TreeNode node) {
    if (node == null) {
        return 0;
    }
    int left = check(node.left);
    if (left == -1) {
        return -1;
    }
    int right = check(node.right);
    if (right == -1) {
        return -1;
    }
    if (Math.abs(left - right) > 1) {
        return -1;
    }
    return 1 + Math.max(left, right);
}

// 124 · maximum path sum: gain returns the best path going down from node
static int maxPathSum(TreeNode root) {
    best = Integer.MIN_VALUE;
    gain(root);
    return best;
}

static int gain(TreeNode node) {
    if (node == null) {
        return 0;
    }
    int left = Math.max(0, gain(node.left));
    int right = Math.max(0, gain(node.right));
    best = Math.max(best, node.val + left + right);
    return node.val + Math.max(left, right);
}

// 337 · house robber III: robPair returns {best without node, best with node}
static int rob(TreeNode root) {
    int[] pair = robPair(root);
    return Math.max(pair[0], pair[1]);
}

static int[] robPair(TreeNode node) {
    if (node == null) {
        return new int[] {0, 0};
    }
    int[] left = robPair(node.left);
    int[] right = robPair(node.right);
    int skip = Math.max(left[0], left[1]) + Math.max(right[0], right[1]);
    int take = node.val + left[0] + right[0];
    return new int[] {skip, take};
}`,
    "traversal": `static List<Integer> preorder(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    Deque<TreeNode> stack = new ArrayDeque<>();
    if (root != null) {
        stack.push(root);
    }
    while (!stack.isEmpty()) {
        TreeNode node = stack.pop();
        result.add(node.val);
        if (node.right != null) {
            stack.push(node.right);
        }
        if (node.left != null) {
            stack.push(node.left);
        }
    }
    return result;
}

static List<Integer> inorder(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    Deque<TreeNode> stack = new ArrayDeque<>();
    TreeNode node = root;
    while (node != null || !stack.isEmpty()) {
        while (node != null) {
            stack.push(node);
            node = node.left;
        }
        node = stack.pop();
        result.add(node.val);
        node = node.right;
    }
    return result;
}

static List<Integer> postorder(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    Deque<TreeNode> stack = new ArrayDeque<>();
    TreeNode node = root;
    TreeNode last = null;
    while (node != null || !stack.isEmpty()) {
        while (node != null) {
            stack.push(node);
            node = node.left;
        }
        TreeNode top = stack.peek();
        if (top.right != null && top.right != last) {
            node = top.right;
        } else {
            stack.pop();
            result.add(top.val);
            last = top;
        }
    }
    return result;
}

static List<List<Integer>> levelOrder(TreeNode root) {
    List<List<Integer>> result = new ArrayList<>();
    Deque<TreeNode> queue = new ArrayDeque<>();
    if (root != null) {
        queue.offer(root);
    }
    while (!queue.isEmpty()) {
        int size = queue.size();
        List<Integer> level = new ArrayList<>();
        for (int k = 0; k < size; k++) {
            TreeNode node = queue.poll();
            level.add(node.val);
            if (node.left != null) {
                queue.offer(node.left);
            }
            if (node.right != null) {
                queue.offer(node.right);
            }
        }
        result.add(level);
    }
    return result;
}`
  };
  // End of the displayed Java.

  // ------------------------------------------------------------ traversal (LeetCode 144, 94, 145, 102)
  W.engine("tree", "traversal", {
    title: "Traversals with the explicit stack or queue",
    code: CODE.traversal,
    example: { tree: [1, 2, 3, 4, 5, null, 6], order: "in" },
    limits: { len: 15, abs: 99 },
    validate: input => levelProblem(input.tree, "tree"),
    run(input, S) {
      const { root } = fromLevel(input.tree);
      const at = lineFinder(CODE.traversal);
      const order = input.order;
      const visit = new Map();
      const result = [];
      let most = 0;
      const legendFor = q => [["active", "the node of this step"], ["stack", q ? "in the queue" : "on the stack"], ["done", "visited (#k: k-th visit)"]];
      /** o: { focus, focusTag, waiting (nodes, top or front first), out: { node, word }, fresh: [indices], levels, level } */
      const view = (o) => {
        o = o || {};
        const q = order === "level";
        const wait = new Set((o.waiting || []).map(n => n.id));
        most = Math.max(most, (o.waiting || []).length);
        const tree = treeSpec(root, n => {
          let state = visit.has(n.id) ? "done" : wait.has(n.id) ? "stack" : "plain", tag = "";
          if (o.focus && n.id === o.focus.id) { state = "active"; tag = o.focusTag || "node"; }
          return { state, tag, sub: visit.has(n.id) ? "#" + visit.get(n.id) : "" };
        }, { spec: { caption: q ? "level by level, left to right" : "in-order columns: left subtree on the left", legend: legendFor(q) } });
        const col = {
          name: q ? "queue" : "stack", caption: q ? "front first" : "top first", items: (o.waiting || []).map(n => num(n.val)),
          ends: q ? ["front", "back"] : ["top", ""], out: o.out ? { text: num(o.out.node.val), word: o.out.word } : null, fresh: o.fresh || [],
          emptyText: q ? "The queue is empty." : "The stack is empty."
        };
        let strip;
        if (q) {
          const vals = [], regions = [];
          (o.levels || []).forEach((lv, k) => { if (lv.length) regions.push({ from: vals.length, to: vals.length + lv.length - 1, label: `level ${k}`, shade: k % 2 ? "dots" : "hatch" }); vals.push(...lv); });
          if (o.level && o.level.length) { regions.push({ from: vals.length, to: vals.length + o.level.length - 1, label: "this level", shade: "plain" }); vals.push(...o.level); }
          strip = { name: "result", caption: "the levels found so far", values: vals.map(num), regions, emptyText: "result is empty." };
        } else strip = { name: "result", caption: "values in visit order", values: result.map(num), emptyText: "result is empty." };
        return { trees: [tree], columns: [col], strips: [strip], facts: [["visited", `${visit.size} of ${sizeOf(root)}`], [q ? "largest queue so far" : "largest stack so far", most], ["tree height", heightOf(root)]] };
      };
      const mark = n => { result.push(n.val); visit.set(n.id, result.length); };

      if (order === "pre") {
        const sig = "static List<Integer> preorder(";
        S.set({ invariant: "Preorder visits a node before both of its subtrees. The stack holds the roots of the subtrees still to visit; the right child is pushed before the left one, so the left subtree comes off the stack first." });
        const st = [];
        if (root) st.push(root);
        S.step("Start with the root on the stack", at(sig, "while (!stack.isEmpty()) {"), { stack: topFirst(st), result: result.slice() }, {
          note: root ? `The stack starts with the root, ${name(root)}. Each pass pops one node, visits it and pushes its children.` : "The tree is empty, so the stack stays empty and the loop never runs.",
          view: view({ waiting: st.slice().reverse() })
        });
        while (st.length) {
          const node = st.pop();
          mark(node);
          S.step("Pop and visit", at(sig, "result.add(node.val);"), { node: node.val, stack: topFirst(st), result: result.slice() }, {
            ask: ask.number("Which value does `stack.pop()` return?", node.val, `The top of the stack is ${name(node)}: the node pushed last.`),
            note: `${name(node)} comes off the stack and is visited: result = ${nums(result)}.`,
            view: view({ focus: node, waiting: st.slice().reverse(), out: { node, word: "popped" } })
          });
          const kidsText = `${name(node)} has ${node.left && node.right ? `left child ${name(node.left)} and right child ${name(node.right)}` : node.left ? `only a left child, ${name(node.left)}` : `only a right child, ${name(node.right)}`}`;
          if (node.right) {
            st.push(node.right);
            S.step("Push the children, right first", at(sig, "stack.push(node.right);"), { node: node.val, stack: topFirst(st), result: result.slice() }, {
              ask: ask.number(`${kidsText}. Which value is pushed now?`, node.right.val, "The right child goes on first, so that it comes off after the whole left subtree."),
              note: `${name(node.right)} is pushed${node.left ? `; the left child goes on top of it next` : ""}.`,
              view: view({ focus: node, waiting: st.slice().reverse(), fresh: [0] })
            });
          }
          if (node.left) {
            st.push(node.left);
            S.step("Push the children, right first", at(sig, "stack.push(node.left);"), { node: node.val, stack: topFirst(st), result: result.slice() }, {
              ask: ask.number(`${kidsText}. Which value is pushed now?`, node.left.val, node.right ? "The left child goes on last, so it is on top and is visited next." : "There is no right child, so the left child is the only push."),
              note: `${name(node.left)} is on top: it is the next node to visit.`,
              view: view({ focus: node, waiting: st.slice().reverse(), fresh: [0] })
            });
          }
        }
        finish(sig, "Return the visit order", { stack: [], result: result.slice() });
      } else if (order === "in") {
        const sig = "static List<Integer> inorder(";
        S.set({ invariant: "The stack holds the nodes whose left subtree is being visited; each one is visited when it comes off the stack, and then its right subtree starts. So the values come out as left subtree, node, right subtree: sorted order for a search tree." });
        const st = [];
        let node = root;
        S.step("Start at the root", at(sig, "while (node != null || !stack.isEmpty()) {"), { node: val(node), stack: [], result: [] }, {
          note: root ? `node starts at the root, ${name(root)}, and the stack is empty.` : "The tree is empty: node is null and the stack is empty, so the loop never runs.",
          view: view({ focus: node, waiting: [] })
        });
        while (node || st.length) {
          while (node) {
            const was = node;
            st.push(node);
            node = node.left;
            S.step("Push the left spine", at(sig, "node = node.left;"), { node: val(node), stack: topFirst(st), result: result.slice() }, {
              ask: ask.number("`node` is not null. Which value is pushed onto the stack?", was.val, `node is ${name(was)}, so it is pushed before its left subtree is visited.`),
              note: `${name(was)} is pushed and node moves to its left child: ${node ? name(node) : "null, so the left spine ends here"}.`,
              view: view({ focus: node || was, focusTag: node ? "node" : "pushed", waiting: st.slice().reverse(), fresh: [0] })
            });
          }
          node = st.pop();
          mark(node);
          S.step("Pop and visit, then go right", at(sig, "result.add(node.val);"), { node: node.val, stack: topFirst(st), result: result.slice() }, {
            ask: ask.number("`node` is null, so the inner loop stops. Which value does `stack.pop()` return?", node.val, `The top of the stack is ${name(node)}: its left subtree is finished.`),
            note: `${name(node)} is visited: result = ${nums(result)}. Next, node = node.right = ${name(node.right)}${node.right ? "" : ", so the next pass pops again"}.`,
            view: view({ focus: node, waiting: st.slice().reverse(), out: { node, word: "popped" } })
          });
          node = node.right;
        }
        finish(sig, "Return the visit order", { node: null, stack: [], result: result.slice() });
      } else if (order === "post") {
        const sig = "static List<Integer> postorder(";
        S.set({ invariant: "A node is visited only after both of its subtrees. The stack holds the nodes still waiting for that; the top is only peeked until its right subtree is done, that is, until it has no right child or its right child was the last node visited (last)." });
        const st = [];
        let node = root, last = null;
        S.step("Start at the root", at(sig, "while (node != null || !stack.isEmpty()) {"), { node: val(node), last: null, stack: [], result: [] }, {
          note: root ? `node starts at the root, ${name(root)}; last (the node visited most recently) is null.` : "The tree is empty, so the loop never runs.",
          view: view({ focus: node, waiting: [] })
        });
        const opts = ["`node = top.right`: its right subtree comes first", "pop `top` and visit it"];
        while (node || st.length) {
          while (node) {
            const was = node;
            st.push(node);
            node = node.left;
            S.step("Push the left spine", at(sig, "node = node.left;"), { node: val(node), last: val(last), stack: topFirst(st), result: result.slice() }, {
              ask: ask.number("`node` is not null. Which value is pushed onto the stack?", was.val, `node is ${name(was)}: it waits on the stack until both of its subtrees are done.`),
              note: `${name(was)} is pushed and node moves to its left child: ${node ? name(node) : "null"}.`,
              view: view({ focus: node || was, focusTag: node ? "node" : "pushed", waiting: st.slice().reverse(), fresh: [0] })
            });
          }
          const top = st[st.length - 1];
          const prompt = `\`top\` = ${name(top)}: its right child is ${name(top.right)} and \`last\` = ${name(last)}. What happens?`;
          if (top.right && top.right !== last) {
            node = top.right;
            S.step("Go right, or visit the top", at(sig, "node = top.right;"), { top: top.val, node: node.val, last: val(last), stack: topFirst(st), result: result.slice() }, {
              ask: ask.choice(prompt, opts, opts[0], `${name(top)} has a right child that has not been visited, so its right subtree must be done before ${name(top)} itself.`),
              note: `${name(top)} stays on the stack; node moves to its right child, ${name(node)}.`,
              view: view({ focus: top, focusTag: "top", waiting: st.slice().reverse() })
            });
          } else {
            st.pop();
            mark(top);
            last = top;
            S.step("Go right, or visit the top", at(sig, "last = top;"), { top: top.val, node: null, last: last.val, stack: topFirst(st), result: result.slice() }, {
              ask: ask.choice(prompt, opts, opts[1], top.right ? `The right child, ${name(top.right)}, is last: the node visited just before, so the right subtree is done.` : `${name(top)} has no right child, so both of its subtrees are done.`),
              note: `${name(top)} is popped and visited: result = ${nums(result)}. last = ${name(top)}.`,
              view: view({ focus: top, focusTag: "last", waiting: st.slice().reverse(), out: { node: top, word: "popped" } })
            });
          }
        }
        finish(sig, "Return the visit order", { node: null, last: val(last), stack: [], result: result.slice() });
      } else {
        const sig = "static List<List<Integer>> levelOrder(";
        S.set({ invariant: "At the start of each pass of the while loop the queue holds exactly one level, left to right. Polling a node offers its children to the back, so the next level builds up behind the current one." });
        const qu = [], levels = [];
        if (root) qu.push(root);
        S.step("Start with the root in the queue", at(sig, "while (!queue.isEmpty()) {"), { queue: qu.map(n => n.val), result: [] }, {
          note: root ? `The queue starts with the root, ${name(root)}: level 0 on its own.` : "The tree is empty, so the queue stays empty and the loop never runs.",
          view: view({ waiting: qu.slice(), levels })
        });
        while (qu.length) {
          const size = qu.length;
          const level = [];
          S.step("Start a level", at(sig, "List<Integer> level = new ArrayList<>();"), { size, level: [], queue: qu.map(n => n.val), result: levels.map(l => l.slice()) }, {
            ask: ask.number("A new pass of the while loop starts. What is `size = queue.size()`?", size, `The queue holds exactly level ${levels.length}: ${plural(size, "node")}.`),
            note: `size = ${size}: the for loop will poll exactly the ${plural(size, "node")} of level ${levels.length}, even though children join the queue behind them.`,
            view: view({ waiting: qu.slice(), levels, level })
          });
          for (let k = 0; k < size; k++) {
            const node = qu.shift();
            level.push(node.val);
            visit.set(node.id, visit.size + 1);
            const base = () => ({ size, k, node: node.val, level: level.slice(), queue: qu.map(n => n.val), result: levels.map(l => l.slice()) });
            S.step("Poll and visit", at(sig, "level.add(node.val);"), base(), {
              ask: ask.number("Which value does `queue.poll()` return?", node.val, `The front of the queue is ${name(node)}: the oldest node in it.`),
              note: `${name(node)} leaves the front and joins this level: level = ${nums(level)}.`,
              view: view({ focus: node, waiting: qu.slice(), out: { node, word: "polled" }, levels, level })
            });
            const kids = `${name(node)} has ${node.left && node.right ? `children ${name(node.left)} and ${name(node.right)}` : node.left ? `only a left child, ${name(node.left)}` : `only a right child, ${name(node.right)}`}`;
            if (node.left) {
              qu.push(node.left);
              S.step("Offer the children, left first", at(sig, "queue.offer(node.left);"), base(), {
                ask: ask.number(`${kids}. Which value joins the back of the queue now?`, node.left.val, "The left child is offered first, so each level comes out left to right."),
                note: `${name(node.left)} joins the back of the queue, behind the rest of this level.`,
                view: view({ focus: node, waiting: qu.slice(), fresh: [qu.length - 1], levels, level })
              });
            }
            if (node.right) {
              qu.push(node.right);
              S.step("Offer the children, left first", at(sig, "queue.offer(node.right);"), base(), {
                ask: ask.number(`${kids}. Which value joins the back of the queue now?`, node.right.val, node.left ? "The right child follows the left one." : "There is no left child, so the right child is the only offer."),
                note: `${name(node.right)} joins the back of the queue.`,
                view: view({ focus: node, waiting: qu.slice(), fresh: [qu.length - 1], levels, level })
              });
            }
          }
          levels.push(level.slice());
          S.step("Close the level", at(sig, "result.add(level);"), { size, level: level.slice(), queue: qu.map(n => n.val), result: levels.map(l => l.slice()) }, {
            ask: ask.number("The for loop has polled the whole level. How many nodes wait in the queue now?", qu.length, qu.length ? `Exactly the next level: ${nums(qu.map(n => n.val))}.` : "None: this was the last level."),
            note: `level ${levels.length - 1} = ${nums(level)} is added to result. ${qu.length ? `The queue now holds level ${levels.length}.` : "The queue is empty, so the while loop ends."}`,
            view: view({ waiting: qu.slice(), levels })
          });
        }
        S.step("Return the levels", at(sig, "return result;"), { queue: [], result: levels.map(l => l.slice()) }, {
          ask: ask.number("How many levels does `result` hold?", levels.length, levels.length ? `One list per level, from the root (level 0) down to level ${levels.length - 1}: the tree's height.` : "The tree is empty, so there are no levels."),
          note: levels.length ? `result = ${nums(levels)}. Every node was offered once and polled once: O(n) time, and the queue never holds more than the widest level.` : "result is empty.",
          view: view({ waiting: [], levels })
        });
      }
      function finish(sig, goal, vars) {
        const n = result.length;
        S.step(goal, at(sig, "return result;"), vars, {
          ask: n ? ask.number("The loop has ended. Which value was visited last?", result[n - 1], `result = ${nums(result)}.`) : ask.number("How many values does `result` hold?", 0, "The tree is empty."),
          note: n ? `result = ${nums(result)}: every node was pushed once and popped once, so the traversal is O(n), and the stack never held more than ${plural(most, "node")}.` : "The tree is empty, so result is empty.",
          view: view({ waiting: [] })
        });
      }
    }
  });

  // ------------------------------------------------------------ returns (LeetCode 104, 543, 110, 124, 337)
  const RETURNS = {
    height: { sig: "static int height(TreeNode node) {", call: "height", formula: "1 + Math.max(left, right)", leftLine: "int left = height(node.left);", rightLine: "int right = height(node.right);", retLine: "return 1 + Math.max(left, right);",
      invariant: "height(node) is the number of nodes on the longest path down from node, and 0 for null. A call can only answer once both children have answered: 1 + Math.max(left, right). The answers flow up from the leaves." },
    diameter: { sig: "static int depth(TreeNode node) {", driver: "static int diameter(TreeNode root) {", label: "diameter(root)", call: "depth", formula: "1 + Math.max(left, right)", leftLine: "int left = depth(node.left);", rightLine: "int right = depth(node.right);", retLine: "return 1 + Math.max(left, right);",
      invariant: "depth(node) returns the height of node's subtree, and on the way it updates best with left + right: the longest path, in edges, that turns at node. The diameter may avoid the root, which is why best is a global and not the return value." },
    balanced: { sig: "static int check(TreeNode node) {", driver: "static boolean isBalanced(TreeNode root) {", label: "isBalanced(root)", call: "check", formula: "1 + Math.max(left, right), or -1", leftLine: "int left = check(node.left);", rightLine: "int right = check(node.right);", retLine: "return 1 + Math.max(left, right);",
      invariant: "check(node) returns the height of a balanced subtree, or −1 as soon as some subtree below is unbalanced (its two heights differ by more than 1). −1 is passed straight up, so one bad subtree ends the whole check." },
    "max-path": { sig: "static int gain(TreeNode node) {", driver: "static int maxPathSum(TreeNode root) {", label: "maxPathSum(root)", call: "gain", formula: "node.val + Math.max(left, right)", leftLine: "int left = Math.max(0, gain(node.left));", rightLine: "int right = Math.max(0, gain(node.right));", retLine: "return node.val + Math.max(left, right);",
      invariant: "gain(node) returns the best sum of a path that starts at node and goes down one side (a negative side counts as 0: the path stops instead). best holds the best path that turns at some node already finished: node.val + left + right." },
    rob: { sig: "static int[] robPair(TreeNode node) {", driver: "static int rob(TreeNode root) {", label: "rob(root)", call: "robPair", formula: "{skip, take}", leftLine: "int[] left = robPair(node.left);", rightLine: "int[] right = robPair(node.right);", retLine: "return new int[] {skip, take};",
      invariant: "robPair(node) returns {skip, take}: the most money from node's subtree without robbing node, and with robbing it. take = node.val + left[0] + right[0] (the children must be skipped); skip = the better of each child's pair, added." }
  };
  W.engine("tree", "returns", {
    title: "What does this call return? Bottom-up values in a tree",
    code: CODE.returns,
    example: { tree: [3, 9, 20, null, null, 15, 7], fn: "height" },
    limits: { len: 15, abs: 99 },
    validate: input => {
      const p = levelProblem(input.tree, "tree");
      if (p) return p;
      const vals = input.tree.filter(x => x != null);
      if (input.fn === "max-path" && !vals.length) return { field: "tree", message: "max-path needs at least one node (LeetCode 124 promises a non-empty tree)." };
      if (input.fn === "rob" && vals.some(x => x < 0)) return { field: "tree", message: "rob needs amounts of 0 or more: each node is the money in a house." };
      return null;
    },
    run(input, S) {
      const { root } = fromLevel(input.tree);
      const fn = input.fn, F = RETURNS[fn];
      const at = lineFinder(CODE.returns);
      const frames = [];                               // { label, node, vars }
      const answer = new Map();                        // node id → returned value
      let best = fn === "max-path" ? -2147483648 : 0;
      const isPair = fn === "rob";
      const show = x => (Array.isArray(x) ? x.map(num).join(",") : x === true || x === false ? String(x) : num(x));
      const labels = () => frames.map(f => f.label);
      S.set({ invariant: F.invariant });
      const view = (o) => {
        o = o || {};
        const top = frames[frames.length - 1];
        const open = new Set(frames.filter(f => f.node).map(f => f.node.id));
        const tree = treeSpec(root, n => {
          let state = answer.has(n.id) ? "done" : open.has(n.id) ? "stack" : "plain", tag = "", sub = answer.has(n.id) ? "= " + show(answer.get(n.id)) : open.has(n.id) ? "waiting" : "";
          if (fn === "balanced" && answer.get(n.id) === -1) { state = "bad"; tag = "unbalanced"; }
          if (top && top.node && n.id === top.node.id) { state = "active"; tag = "running"; sub = o.ret != null ? "= " + show(o.ret) : "running"; if (o.ret === -1 && fn === "balanced") tag = "unbalanced"; }
          return { state, tag, sub };
        }, { spec: { caption: "each finished call writes its answer under its node", legend: [["active", "running call"], ["stack", "waiting on the call stack"], ["done", "returned (= its answer)"]].concat(fn === "balanced" ? [["bad", "returned -1: unbalanced below"]] : []) } });
        const rows = [];
        if (top) for (const k of ["left", "right", "skip", "take", "height", "pair"]) if (top.vars[k] !== undefined) rows.push([k, isPair || Array.isArray(top.vars[k]) ? W._h.fmt(top.vars[k]) : show(top.vars[k])]);
        const calls = {
          call: top ? top.label : null,
          rows,
          formula: top && top.node ? F.formula : null,
          result: o.ret != null ? (isPair ? W._h.fmt(o.ret) : show(o.ret)) : null,
          frames: frames.slice(0, -1).reverse().map(f => ({ label: f.label, text: ["left", "right"].filter(k => f.vars[k] !== undefined).map(k => `${k} = ${isPair ? W._h.fmt(f.vars[k]) : show(f.vars[k])}`).join(", ") })),
          empty: "No call is running."
        };
        const facts = [["calls on nodes so far", calls_], ["deepest stack", deepest]];
        if (fn === "diameter" || fn === "max-path") facts.unshift(["best", best === -2147483648 ? "Integer.MIN_VALUE" : num(best), "accent"]);
        return { trees: [tree], calls, facts, callout: o.callout };
      };
      let calls_ = 0, deepest = 0;
      const enter = (label, node) => { frames.push({ label, node, vars: {} }); if (node) calls_++; deepest = Math.max(deepest, frames.length); };
      const step = (goal, line, vars, o) => {
        frames[frames.length - 1] && Object.assign(frames[frames.length - 1].vars, vars);
        const all = Object.assign({}, vars, { stack: labels() });
        return S.step(goal, line, all, { ask: o.ask, note: o.note, view: view(o) });
      };
      const leave = () => frames.pop();
      let asked = false;                                // has a step been recorded yet (the first one must not ask)
      const callAsk = node => {
        if (!asked) { asked = true; return null; }
        return ask.number("Which node does the next call run on? Type its value.", node.val, frames.length > 1 && frames[frames.length - 2].node
          ? `${frames[frames.length - 2].label} calls ${node === frames[frames.length - 2].node.left ? "its left child first" : "its right child, now that the left side has answered"}.`
          : `The first call is on the root, ${name(node)}.`);
      };
      const parentLabel = () => frames[frames.length - 1].label;
      // one recursive transcription per fn
      function height(node) {
        if (node) { enter(`height(${node.val})`, node); step("Call on a node", F.sig, { node: node.val }, { ask: callAsk(node), note: `${parentLabel()} starts. It cannot answer until both children have answered.` }); }
        if (!node) {
          if (!frames.length) { asked = true; S.step("Return to the caller", at(F.sig, "return 0;"), { returns: 0, stack: [] }, { note: "The tree is empty: height(null) returns 0 at once.", view: view({}) }); }
          return 0;
        }
        const left = height(node.left);
        if (node.left) step("Collect the children's answers", at(F.sig, F.leftLine), { node: node.val, left }, { ask: ask.number(`What does \`height(node.left)\` return to ${parentLabel()}?`, left, `The left subtree of ${name(node)} has height ${left}.`), note: `left = ${left}. Next, ${parentLabel()} asks its right child.` });
        const right = height(node.right);
        if (node.right) step("Collect the children's answers", at(F.sig, F.rightLine), { node: node.val, left, right }, { ask: ask.number(`What does \`height(node.right)\` return to ${parentLabel()}?`, right, `The right subtree of ${name(node)} has height ${right}.`), note: `right = ${right}. Both answers are in.` });
        const ret = 1 + Math.max(left, right);
        answer.set(node.id, ret);
        step("Return to the caller", at(F.sig, F.retLine), { node: node.val, left, right, returns: ret }, { ask: ask.number(`What does ${parentLabel()} return?`, ret, `1 + Math.max(${left}, ${right}) = ${ret}.`), note: `${parentLabel()} returns ${ret}${!node.left && !node.right ? ": a leaf, both children null (0)" : ""}. Its frame leaves the stack and the value flows up.`, ret });
        leave();
        return ret;
      }
      function depth(node) {
        if (node) { enter(`depth(${node.val})`, node); step("Call on a node", F.sig, { node: node.val, best }, { ask: callAsk(node), note: `${parentLabel()} starts: it will return its height and offer left + right to best.` }); }
        if (!node) return 0;
        const left = depth(node.left);
        if (node.left) step("Collect the children's answers", at(F.sig, F.leftLine), { node: node.val, left, best }, { ask: ask.number(`What does \`depth(node.left)\` return to ${parentLabel()}?`, left, `The left subtree of ${name(node)} has height ${left}.`), note: `left = ${left}.` });
        const right = depth(node.right);
        if (node.right) step("Collect the children's answers", at(F.sig, F.rightLine), { node: node.val, left, right, best }, { ask: ask.number(`What does \`depth(node.right)\` return to ${parentLabel()}?`, right, `The right subtree of ${name(node)} has height ${right}.`), note: `right = ${right}.` });
        const before = best;
        best = Math.max(best, left + right);
        const ret = 1 + Math.max(left, right);
        answer.set(node.id, ret);
        step("Return to the caller", at(F.sig, F.retLine), { node: node.val, left, right, best, returns: ret }, {
          ask: best !== before ? ask.number(`left + right = ${left} + ${right} is a path through ${name(node)}. What is \`best\` now?`, best, `Math.max(${before}, ${left + right}) = ${best}.`) : ask.number(`What does ${parentLabel()} return?`, ret, `1 + Math.max(${left}, ${right}) = ${ret}.`),
          note: `The path through ${name(node)} has ${left} + ${right} = ${left + right} edges, so best = ${best}${best !== before ? " (new best)" : ""}. ${parentLabel()} returns its height, ${ret}.`, ret
        });
        leave();
        return ret;
      }
      function check(node) {
        if (node) { enter(`check(${node.val})`, node); step("Call on a node", F.sig, { node: node.val }, { ask: callAsk(node), note: `${parentLabel()} starts: it returns its height, or −1 if anything below it is unbalanced.` }); }
        if (!node) return 0;
        const left = check(node.left);
        if (node.left) step("Collect the children's answers", at(F.sig, F.leftLine), { node: node.val, left }, { ask: ask.number(`What does \`check(node.left)\` return to ${parentLabel()}?`, left, left === -1 ? "The left subtree is unbalanced somewhere, so it returned −1." : `The left subtree is balanced, with height ${left}.`), note: left === -1 ? "left = −1: there is no need to look at the right side." : `left = ${left}.` });
        if (left === -1) {
          answer.set(node.id, -1);
          step("Return to the caller", at(F.sig, "return -1;", 1), { node: node.val, left, returns: -1 }, { ask: ask.number(`What does ${parentLabel()} return?`, -1, "left is −1, and −1 is passed straight up."), note: `${parentLabel()} returns −1 at once: the right subtree is never checked.`, ret: -1 });
          leave();
          return -1;
        }
        const right = check(node.right);
        if (node.right) step("Collect the children's answers", at(F.sig, F.rightLine), { node: node.val, left, right }, { ask: ask.number(`What does \`check(node.right)\` return to ${parentLabel()}?`, right, right === -1 ? "The right subtree is unbalanced somewhere, so it returned −1." : `The right subtree is balanced, with height ${right}.`), note: `right = ${right}.` });
        if (right === -1) {
          answer.set(node.id, -1);
          step("Return to the caller", at(F.sig, "return -1;", 2), { node: node.val, left, right, returns: -1 }, { ask: ask.number(`What does ${parentLabel()} return?`, -1, "right is −1, and −1 is passed straight up."), note: `${parentLabel()} returns −1.`, ret: -1 });
          leave();
          return -1;
        }
        if (Math.abs(left - right) > 1) {
          answer.set(node.id, -1);
          step("Return to the caller", at(F.sig, "return -1;", 3), { node: node.val, left, right, returns: -1 }, { ask: ask.number(`What does ${parentLabel()} return?`, -1, `|${left} − ${right}| = ${Math.abs(left - right)} > 1: this node is unbalanced.`), note: `The heights ${left} and ${right} differ by more than 1, so ${name(node)} is where the tree is unbalanced: ${parentLabel()} returns −1.`, ret: -1 });
          leave();
          return -1;
        }
        const ret = 1 + Math.max(left, right);
        answer.set(node.id, ret);
        step("Return to the caller", at(F.sig, F.retLine), { node: node.val, left, right, returns: ret }, { ask: ask.number(`What does ${parentLabel()} return?`, ret, `|${left} − ${right}| <= 1, so it is balanced here and returns 1 + Math.max(${left}, ${right}) = ${ret}.`), note: `${parentLabel()} is balanced and returns its height, ${ret}.`, ret });
        leave();
        return ret;
      }
      function gain(node) {
        if (node) { enter(`gain(${node.val})`, node); step("Call on a node", F.sig, { node: node.val, best }, { ask: callAsk(node), note: `${parentLabel()} starts: it returns the best downward path from ${name(node)}.` }); }
        if (!node) return 0;
        const left = Math.max(0, gain(node.left));
        if (node.left) step("Collect the children's answers", at(F.sig, F.leftLine), { node: node.val, left, best }, { ask: ask.number(`What is \`left = Math.max(0, gain(node.left))\` in ${parentLabel()}?`, left, `gain(${name(node.left)}) returned ${answer.get(node.left.id)}${answer.get(node.left.id) < 0 ? ", which is negative, so the path does not go that way: 0" : ""}.`), note: `left = ${left}.` });
        const right = Math.max(0, gain(node.right));
        if (node.right) step("Collect the children's answers", at(F.sig, F.rightLine), { node: node.val, left, right, best }, { ask: ask.number(`What is \`right = Math.max(0, gain(node.right))\` in ${parentLabel()}?`, right, `gain(${name(node.right)}) returned ${answer.get(node.right.id)}${answer.get(node.right.id) < 0 ? ", which is negative: 0" : ""}.`), note: `right = ${right}.` });
        const before = best;
        best = Math.max(best, node.val + left + right);
        const ret = node.val + Math.max(left, right);
        answer.set(node.id, ret);
        step("Return to the caller", at(F.sig, F.retLine), { node: node.val, left, right, best, returns: ret }, {
          ask: best !== before ? ask.number(`The path that turns at ${name(node)} sums node.val + left + right = ${num(node.val)} + ${left} + ${right}. What is \`best\` now?`, best, `Math.max(${before === -2147483648 ? "Integer.MIN_VALUE" : num(before)}, ${num(node.val + left + right)}) = ${num(best)}.`) : ask.number(`What does ${parentLabel()} return?`, ret, `node.val + Math.max(left, right) = ${num(node.val)} + ${Math.max(left, right)} = ${num(ret)}.`),
          note: `A path turning at ${name(node)} sums ${num(node.val + left + right)}, so best = ${num(best)}${best !== before ? " (new best)" : ""}. A parent can only use one side, so ${parentLabel()} returns ${num(ret)}.`, ret
        });
        leave();
        return ret;
      }
      function robPair(node) {
        if (node) { enter(`robPair(${node.val})`, node); step("Call on a node", F.sig, { node: node.val }, { ask: callAsk(node), note: `${parentLabel()} starts: it returns {skip, take} for its subtree.` }); }
        if (!node) return [0, 0];
        const left = robPair(node.left);
        if (node.left) step("Collect the children's answers", at(F.sig, F.leftLine), { node: node.val, left: left.slice() }, { ask: ask.number(`robPair(node.left) returned its pair. What is \`Math.max(left[0], left[1])\`, the most the left subtree can give?`, Math.max(left[0], left[1]), `left = {${left[0]}, ${left[1]}}: skip ${left[0]} or take ${left[1]}.`), note: `left = {${left[0]}, ${left[1]}}.` });
        const right = robPair(node.right);
        if (node.right) step("Collect the children's answers", at(F.sig, F.rightLine), { node: node.val, left: left.slice(), right: right.slice() }, { ask: ask.number(`robPair(node.right) returned its pair. What is \`Math.max(right[0], right[1])\`?`, Math.max(right[0], right[1]), `right = {${right[0]}, ${right[1]}}.`), note: `right = {${right[0]}, ${right[1]}}.` });
        const skip = Math.max(left[0], left[1]) + Math.max(right[0], right[1]);
        const take = node.val + left[0] + right[0];
        answer.set(node.id, [skip, take]);
        step("Return to the caller", at(F.sig, F.retLine), { node: node.val, left: left.slice(), right: right.slice(), skip, take, returns: [skip, take] }, {
          ask: ask.number(`What is \`take = node.val + left[0] + right[0]\` for ${name(node)}?`, take, `Robbing ${name(node)} means skipping both children: ${num(node.val)} + ${left[0]} + ${right[0]} = ${take}.`),
          note: `skip = ${Math.max(left[0], left[1])} + ${Math.max(right[0], right[1])} = ${skip} (each child at its best) and take = ${take}. ${parentLabel()} returns {${skip}, ${take}}.`, ret: [skip, take]
        });
        leave();
        return [skip, take];
      }
      if (fn === "height") height(root);
      else if (fn === "balanced") {
        enter(F.label, null);
        const h = check(root);
        const ok = h !== -1;
        const opts = ["`true`: every subtree is balanced", "`false`: some subtree is unbalanced"];
        const a = asked ? ask.choice("`check(root)` has returned. What does `isBalanced` return?", opts, ok ? opts[0] : opts[1], ok ? `check returned the height ${h}, not −1.` : "check returned −1.") : null;
        step("Return the answer", at(F.driver, "int height = check(root);"), { height: h, returns: ok }, { ask: a, note: ok ? `check(root) = ${h}: the tree is balanced, and its height is ${h}.` : "check(root) = −1: somewhere a node's two subtree heights differ by more than 1." });
        leave();
      } else if (fn === "rob") {
        enter(F.label, null);
        const pair = robPair(root);
        const a = asked ? ask.number("`robPair(root)` returned its pair. What does `rob` return?", Math.max(pair[0], pair[1]), `The better of skip ${pair[0]} and take ${pair[1]}.`) : null;
        step("Return the better of the pair", at(F.driver, "int[] pair = robPair(root);"), { pair: pair.slice(), returns: Math.max(pair[0], pair[1]) }, { ask: a, note: root ? `pair = {${pair[0]}, ${pair[1]}}: the most money is ${Math.max(pair[0], pair[1])}, ${pair[1] >= pair[0] ? "robbing" : "skipping"} the root.` : "The tree is empty: there is nothing to rob." });
        leave();
      } else {
        enter(F.label, null);
        best = fn === "max-path" ? -2147483648 : 0;
        asked = true;
        step("Reset the global best", at(F.driver, fn === "max-path" ? "best = Integer.MIN_VALUE;" : "best = 0;"), { best }, { note: fn === "max-path" ? "best starts at Integer.MIN_VALUE, below any real path sum, because every value may be negative." : "best starts at 0: an empty tree or a single node has no edges." });
        if (fn === "diameter") depth(root); else gain(root);
        step("Return the global best", at(F.driver, "return best;"), { best, returns: best }, { ask: ask.number(`The recursion is done. What does \`${fn === "diameter" ? "diameter" : "maxPathSum"}\` return?`, best, "It returns best, not the root's own answer: the best path may turn at any node."), note: `best = ${num(best)}. ${fn === "diameter" ? "The root's own return value is only its height." : "The root's return value is only the best path that starts at the root."}` });
        leave();
      }
    }
  });

  // ------------------------------------------------------------ bst-insert
  W.engine("tree", "bst-insert", {
    title: "BST inserts: compare, walk down, attach a leaf",
    code: CODE["bst-insert"],
    example: { values: [8, 3, 10, 1, 6, 14, 4] },
    limits: { len: 12, abs: 99 },
    run(input, S) {
      const values = input.values;
      const at = lineFinder(CODE["bst-insert"]);
      const x = rankOf(values);
      const ALL = "static TreeNode insertAll(", INS = "static void insert(";
      let root = null, compares = 0, done = 0;
      const mk = v => ({ id: "v" + v, val: v, left: null, right: null });
      S.set({ invariant: "Every node's left subtree holds smaller values and its right subtree bigger ones. So the search for a value goes left or right at each node and ends at the one empty spot where the value belongs; a value already in the tree is not added again." });
      const view = (o) => {
        o = o || {};
        const path = new Set((o.path || []).map(n => n.id));
        const tree = treeSpec(root, n => {
          let state = path.has(n.id) ? "path" : "plain", tag = "";
          if (o.parent && n.id === o.parent.id) { state = "active"; tag = "parent"; }
          if (o.node && n.id === o.node.id) { state = "active"; tag = "node"; }
          if (o.fresh && n.id === o.fresh.id) { state = "new"; tag = "new"; }
          return { state, tag };
        }, { x: n => x(n.val), spec: { caption: "columns in sorted order: every value has its place from the start", legend: [["active", "node and parent"], ["path", "compared on the way down"], ["new", "the new leaf"]] } });
        return {
          trees: [tree],
          strips: [{ name: "values", caption: "inserted left to right", values: values.map(num), pointers: o.k != null ? [{ name: "value", at: o.k, kind: "a" }] : [], regions: done ? [{ from: 0, to: done - 1, label: "inserted", shade: "cross" }] : [] }],
          facts: [["size", sizeOf(root)], ["height", heightOf(root)], ["comparisons so far", compares]].concat(o.value != null ? [["value", num(o.value), "accent"]] : []),
          callout: o.callout
        };
      };
      S.step("Start with an empty tree", at(ALL, "TreeNode root = null;"), { tree: [] }, { note: `${plural(values.length, "value")} to insert, left to right.`, view: view({}) });
      const walkOpts = ["`node = node.left`: the value is smaller", "`node = node.right`: the value is bigger", "`return`: the value is already in the tree"];
      values.forEach((value, k) => {
        if (!root) {
          root = mk(value);
          done = k + 1;
          S.step("Make the first value the root", at(ALL, "root = new TreeNode(value);"), { value, tree: serialize(root) }, {
            ask: ask.number("The tree is empty. Which value becomes the root?", value, "The first value inserted always becomes the root; later values only add leaves below it."),
            note: `${num(value)} is the root. Every later value starts its search here.`,
            view: view({ fresh: root, k, value })
          });
          return;
        }
        let parent = null, node = root;
        const path = [];
        while (node) {
          parent = node;
          path.push(node);
          compares++;
          const prompt = `Insert \`value\` = ${num(value)}. It meets \`node.val\` = ${num(node.val)}. Which line runs?`;
          if (value < node.val) {
            node = node.left;
            S.step("Compare and walk down", at(INS, "node = node.left;"), { value, parent: parent.val, node: val(node), tree: serialize(root) }, {
              ask: ask.choice(prompt, walkOpts, walkOpts[0], `${num(value)} < ${num(parent.val)}, so the value belongs in the left subtree.`),
              note: `${num(value)} < ${num(parent.val)}: go left. node = ${node ? num(node.val) : "null: the empty spot is found"}.`,
              view: view({ path, parent, node, k, value })
            });
          } else if (value > node.val) {
            node = node.right;
            S.step("Compare and walk down", at(INS, "node = node.right;"), { value, parent: parent.val, node: val(node), tree: serialize(root) }, {
              ask: ask.choice(prompt, walkOpts, walkOpts[1], `${num(value)} > ${num(parent.val)}, so the value belongs in the right subtree.`),
              note: `${num(value)} > ${num(parent.val)}: go right. node = ${node ? num(node.val) : "null: the empty spot is found"}.`,
              view: view({ path, parent, node, k, value })
            });
          } else {
            done = k + 1;
            S.step("Compare and walk down", at(INS, "return;"), { value, parent: parent.val, node: node.val, tree: serialize(root) }, {
              ask: ask.choice(prompt, walkOpts, walkOpts[2], `${num(value)} = ${num(node.val)}: the value is already there.`),
              note: `${num(value)} is already in the tree, so insert returns without adding a node, as TreeSet.add does.`,
              view: view({ path, node, k, value, callout: { tone: "info", title: "Duplicate.", text: `${num(value)} is already in the tree, so nothing changes.` } })
            });
            return;
          }
        }
        const leaf = mk(value);
        const sideOpts = ["`parent.left = new TreeNode(value)`", "`parent.right = new TreeNode(value)`"];
        const left = value < parent.val;
        if (left) parent.left = leaf; else parent.right = leaf;
        done = k + 1;
        S.step("Attach the new leaf", at(INS, left ? "parent.left = new TreeNode(value);" : "parent.right = new TreeNode(value);"), { value, parent: parent.val, node: null, tree: serialize(root) }, {
          ask: ask.choice(`\`node\` is null below \`parent\` = ${num(parent.val)}. Which link gets the new node?`, sideOpts, left ? sideOpts[0] : sideOpts[1], `${num(value)} ${left ? "<" : ">"} ${num(parent.val)}.`),
          note: `${num(value)} becomes the ${left ? "left" : "right"} child of ${num(parent.val)}, at depth ${path.length}. ${path.length} ${path.length === 1 ? "comparison" : "comparisons"}: an insert costs the height of the tree.`,
          view: view({ path, parent, fresh: leaf, k, value })
        });
      });
    }
  });

  // ------------------------------------------------------------ bst-delete (LeetCode 450)
  W.engine("tree", "bst-delete", {
    title: "BST delete with the in-order successor",
    code: CODE["bst-delete"],
    example: { tree: [8, 3, 10, 1, 6, null, 14, null, null, 4, 7], key: 3 },
    limits: { len: 15, abs: 99 },
    validate: input => levelProblem(input.tree, "tree") || bstProblem(fromLevel(input.tree).root, "tree"),
    run(input, S) {
      let { root } = fromLevel(input.tree);
      const key = input.key;
      const at = lineFinder(CODE["bst-delete"]);
      const SIG = "static TreeNode deleteNode(";
      S.set({ invariant: "The tree stays a search tree. A node with at most one child is replaced by that child. A node with two children takes the value of its in-order successor, the smallest value in its right subtree, which has no left child; then that successor node is the one unlinked." });
      const view = (o) => {
        o = o || {};
        const path = new Set((o.path || []).map(n => n.id));
        const tree = treeSpec(o.root !== undefined ? o.root : root, n => {
          let state = path.has(n.id) ? "path" : "plain", tag = "";
          if (o.parent && n.id === o.parent.id) { state = "path"; tag = "parent"; }
          if (o.succ && n.id === o.succ.id) { state = "mark"; tag = "successor"; }
          if (o.node && n.id === o.node.id) { state = o.gone ? "removed" : "active"; tag = o.nodeTag || "node"; }
          if (o.child && n.id === o.child.id) { state = "new"; tag = "child"; }
          return { state, tag };
        }, { spec: { caption: "in-order columns: sorted left to right", legend: [["active", "node"], ["path", "searched"], ["mark", "the in-order successor"], ["new", "moves up"]] } });
        return { trees: [tree], facts: [["key", num(key), "accent"], ["size", sizeOf(o.root !== undefined ? o.root : root)], ["height", heightOf(o.root !== undefined ? o.root : root)]], callout: o.callout };
      };
      let parent = null, node = root;
      const path = [];
      S.step("Search for the key", at(SIG, "while (node != null && node.val != key) {"), { key, node: val(node), parent: null, tree: serialize(root) }, {
        note: root ? `The search for ${num(key)} starts at the root, ${name(root)}.` : "The tree is empty: node is null at once.",
        view: view({ node })
      });
      const goOpts = ["`node = node.left`", "`node = node.right`"];
      while (node && node.val !== key) {
        parent = node;
        path.push(node);
        const left = key < node.val;
        node = left ? node.left : node.right;
        S.step("Search for the key", at(SIG, left ? "node = node.left;" : "node = node.right;"), { key, node: val(node), parent: parent.val, tree: serialize(root) }, {
          ask: ask.choice(`\`key\` = ${num(key)} and \`node.val\` = ${num(parent.val)}. Which way does the search go?`, goOpts, left ? goOpts[0] : goOpts[1], `${num(key)} ${left ? "<" : ">"} ${num(parent.val)}.`),
          note: `${num(key)} ${left ? "<" : ">"} ${num(parent.val)}, so the search goes ${left ? "left" : "right"}: node = ${name(node)}.`,
          view: view({ path, parent, node })
        });
      }
      const afterOpts = ["return `root` unchanged: the key is not in the tree", "find the in-order successor: the node has two children", "unlink the node: it has at most one child"];
      const afterAsk = (k, why) => ask.choice(node ? `\`node.val\` = ${num(key)}: the key is found. What does deleteNode do next?` : "`node` is null. What does deleteNode do next?", afterOpts, afterOpts[k], why);
      if (!node) {
        S.step("Stop if the key is missing", at(SIG, "return root;", 1), { key, node: null, parent: val(parent), tree: serialize(root) }, {
          ask: afterAsk(0, `The search fell off the tree below ${name(parent)}, so ${num(key)} is not in it.`),
          note: `${num(key)} is not in the tree. deleteNode returns the root unchanged.`,
          view: view({ path, parent, callout: { tone: "info", title: "Not found.", text: `No node holds ${num(key)}.` } })
        });
        return;
      }
      let first = true;
      if (node.left && node.right) {
        let sp = node, succ = node.right;
        S.step("Find the in-order successor", at(SIG, "TreeNode successor = node.right;"), { key, node: node.val, parent: val(parent), successor: succ.val, tree: serialize(root) }, {
          ask: afterAsk(1, `${num(key)} has two children, ${name(node.left)} and ${name(node.right)}: unlinking it would leave two subtrees with one free link.`),
          note: `The successor is the smallest value bigger than ${num(key)}: the leftmost node of the right subtree. The search starts at node.right = ${name(succ)}.`,
          view: view({ path, node, parent, succ })
        });
        first = false;
        const route = [];
        while (succ.left) {
          route.push(succ);
          sp = succ;
          succ = succ.left;
          S.step("Find the in-order successor", at(SIG, "successor = successor.left;"), { key, node: node.val, parent: val(parent), successor: succ.val, tree: serialize(root) }, {
            ask: ask.number(`\`successor\` = ${name(sp)} has a left child. Which value does \`successor\` move to?`, succ.val, `successor = successor.left = ${name(succ)}: smaller, and still bigger than ${num(key)}.`),
            note: `successor = ${name(succ)}${succ.left ? "; it still has a left child" : ", which has no left child: it is the successor"}.`,
            view: view({ path: path.concat(route), node, parent, succ })
          });
        }
        node.val = succ.val;
        S.step("Copy the successor up", at(SIG, "node.val = successor.val;"), { key, node: node.val, parent: val(parent), successor: succ.val, tree: serialize(root) }, {
          ask: ask.number(`\`node.val = successor.val\` runs. Which value does the node that held ${num(key)} hold now?`, succ.val, `The successor's value, ${name(succ)}: it is bigger than everything on the left and smaller than everything else on the right.`),
          note: `The node keeps its place but now holds ${num(succ.val)}; ${num(key)} is gone. Two nodes hold ${num(succ.val)} for a moment, so the successor node is unlinked next.`,
          view: view({ path, node, nodeTag: "node (copied)", parent, succ })
        });
        parent = sp;
        node = succ;
      }
      const child = node.left || node.right;
      const removed = node;
      if (!parent) {
        root = child;
        S.step("Unlink the node", at(SIG, "return child;"), { key, node: node.val, parent: null, child: val(child), tree: serialize(child) }, {
          ask: first ? afterAsk(2, `${num(key)} has ${child ? "one child" : "no children"}.`) : ask.choice("The node is the root. What does deleteNode return?", ["`child`", "`root`"], "`child`", "The root itself goes, so its only child (or null) is the new root."),
          note: `The root goes, so deleteNode returns its ${child ? `child, ${name(child)}, as the new root` : "child: null, the tree is now empty"}.`,
          view: view({ root: child, child, callout: { tone: "info", title: "New root.", text: child ? `${name(child)} is the root now.` : "The tree is empty now." } })
        });
        return;
      }
      const wasLeft = parent.left === node;
      if (wasLeft) parent.left = child; else parent.right = child;
      const linkOpts = ["`parent.left = child`", "`parent.right = child`"];
      S.step("Unlink the node", at(SIG, wasLeft ? "parent.left = child;" : "parent.right = child;"), { key, node: removed.val, parent: parent.val, child: val(child), tree: serialize(root) }, {
        ask: first ? afterAsk(2, `${num(key)} has ${child ? `one child, ${name(child)}` : "no children"}.`) : ask.choice(`The successor node is ${wasLeft ? "the left" : "the right"} child of ${name(parent)}. Which link skips it?`, linkOpts, wasLeft ? linkOpts[0] : linkOpts[1], `It hangs off ${name(parent)}.${wasLeft ? "left" : "right"}, and its only possible child is a right one.`),
        note: `${name(parent)}.${wasLeft ? "left" : "right"} = ${child ? name(child) : "null"}: the node is unlinked${child ? ` and ${name(child)} moves up into its place` : ""}. The tree has ${plural(sizeOf(root), "node")}.`,
        view: view({ parent, child })
      });
    }
  });

  // ------------------------------------------------------------ avl
  W.engine("tree", "avl", {
    title: "AVL inserts: heights, balance factors and rotations",
    code: CODE.avl,
    example: { values: [30, 10, 20, 40, 50] },
    limits: { len: 10, abs: 99 },
    run(input, S) {
      const values = input.values;
      const at = lineFinder(CODE.avl);
      const x = rankOf(values);
      const ALL = "static Node insertAll(", INS = "static Node insert(Node node, int value) {";
      const h = n => (n ? n.height : 0);
      const update = n => { n.height = 1 + Math.max(h(n.left), h(n.right)); };
      let rotations = 0;
      const rotR = y => { const t = y.left; y.left = t.right; t.right = y; update(y); update(t); rotations++; return t; };
      const rotL = t => { const y = t.right; t.right = y.left; y.left = t; update(t); update(y); rotations++; return y; };
      let root = null, treeRoot = null;
      S.set({ invariant: "Every node stores its height (a leaf has height 1). After an insert, each node on the way back up updates its height and its balance factor height(left) − height(right). In an AVL tree every factor is −1, 0 or +1; a +2 or −2 is fixed at once by one or two rotations." });
      const legend = [["active", "node (this call)"], ["path", "waiting for its call to return"], ["bad", "balance factor +2 or −2"], ["mark", "rises in the rotation"], ["new", "the new leaf"]];
      const view = (o) => {
        o = o || {};
        const r = o.whole || treeRoot;
        const path = new Set((o.path || []).map(n => n.id));
        const tree = treeSpec(r, n => {
          let state = path.has(n.id) ? "path" : "plain", tag = "";
          if (o.fresh && n.id === o.fresh.id) { state = "new"; tag = "new"; }
          if (o.node && n.id === o.node.id) { state = "active"; tag = o.tag || "node"; }
          if (o.bad && n.id === o.bad.id) { state = "bad"; tag = o.tag || "bf " + SIGN(o.balance); }
          if (o.rise && n.id === o.rise.id) { state = "mark"; tag = "rises"; }
          return { state, tag, sub: "h" + n.height };
        }, { x: n => x(n.val), spec: { caption: "under each node: its stored height h", legend } });
        const facts = [["size", sizeOf(r)], ["height", h(r)], ["rotations so far", rotations]];
        if (o.value != null) facts.unshift(["value", num(o.value), "accent"]);
        if (o.balance != null) facts.push(["balance of " + num(o.node ? o.node.val : o.bad.val), SIGN(o.balance), Math.abs(o.balance) > 1 ? "bad" : "ok"]);
        if (o.factors) facts.push(["balance factors", factors(r)]);
        return { trees: [tree], facts, callout: o.callout };
      };
      const factors = r => { const out = []; (function walk(n) { if (!n) return; walk(n.left); out.push(`${num(n.val)}: ${SIGN(h(n.left) - h(n.right))}`); walk(n.right); })(r); return out.join(", ") || "none"; };
      S.step("Start with an empty tree", at(ALL, "Node root = null;"), { tree: [] }, { note: `${plural(values.length, "value")} to insert. The tree is rebalanced after every insert.`, view: view({}) });
      const walkOpts = ["`node.left = insert(node.left, value)`", "`node.right = insert(node.right, value)`", "`return node`: it is already there"];
      const rotOpts = ["a right rotation", "a left rotation", "left-right: rotate the left child left, then the node right", "right-left: rotate the right child right, then the node left"];
      let prevNode = null, stack = [], fresh = null;
      function insert(node, value) {
        if (node) {
          const a = prevNode ? ask.choice(`\`value\` = ${num(value)} and \`node.val\` = ${num(prevNode.val)}. Which call runs?`, walkOpts, prevNode.left === node ? walkOpts[0] : walkOpts[1], `${num(value)} ${prevNode.left === node ? "<" : ">"} ${num(prevNode.val)}.`)
            : ask.number(`Insert \`value\` = ${num(value)}. Which node does \`insert\` compare it with first?`, node.val, "Every insert starts at the root.");
          S.step("Walk down by comparing", INS, { value, node: node.val, tree: serialize(treeRoot) }, {
            ask: a,
            note: `insert(${num(node.val)}, ${num(value)}) runs: ${num(value)} ${value < node.val ? "<" : value > node.val ? ">" : "="} ${num(node.val)}.`,
            view: view({ node, path: stack, value })
          });
          prevNode = node;
        }
        if (!node) { fresh = { id: "v" + value, val: value, height: 1, left: null, right: null }; return fresh; }
        stack.push(node);
        if (value < node.val) node.left = insert(node.left, value);
        else if (value > node.val) node.right = insert(node.right, value);
        else {
          S.step("Walk down by comparing", at(INS, "return node;", 1), { value, node: node.val, tree: serialize(treeRoot) }, {
            ask: ask.choice(`\`value\` = ${num(value)} and \`node.val\` = ${num(node.val)}. What does insert do?`, walkOpts, walkOpts[2], "The values are equal: AVL trees here keep distinct values."),
            note: `${num(value)} is already in the tree: insert returns the node unchanged, and the calls above only recheck their heights.`,
            view: view({ node, path: stack.slice(0, -1), value })
          });
          stack.pop();
          return node;
        }
        stack.pop();
        update(node);
        const balance = h(node.left) - h(node.right);
        const came = fresh && (node.left === fresh || node.right === fresh) ? fresh : null;
        S.step("Update the height and balance", at(INS, "int balance = height(node.left) - height(node.right);"), { value, node: node.val, height: node.height, balance, tree: serialize(treeRoot) }, {
          ask: ask.number(`Back in insert(${num(node.val)}): what is its balance factor, \`height(node.left) - height(node.right)\`?`, balance, `height(left) = ${h(node.left)} and height(right) = ${h(node.right)}: ${h(node.left)} − ${h(node.right)} = ${SIGN(balance)}.`),
          note: `${came ? `${num(value)} is linked as the ${node.left === came ? "left" : "right"} child of ${num(node.val)}. ` : ""}height(${num(node.val)}) = ${node.height} and its balance factor is ${SIGN(balance)}${Math.abs(balance) > 1 ? ": out of balance, so a rotation follows" : ": fine"}.`,
          view: view(Math.abs(balance) > 1 ? { bad: node, balance, path: stack, fresh: came, value } : { node, balance, path: stack, fresh: came, value })
        });
        fresh = null;
        const rotAsk = k => ask.choice(`The balance factor of ${num(node.val)} is ${SIGN(balance)} and \`value\` = ${num(value)} went ${balance > 1 ? "left" : "right"}, then ${(balance > 1 ? value < node.left.val : value < node.right.val) ? "left" : "right"}. Which fix applies?`, rotOpts, rotOpts[k],
          ["Left-left: one right rotation lifts the left child.", "Right-right: one left rotation lifts the right child.", "Left-right: rotating the left child left first makes it a left-left case.", "Right-left: rotating the right child right first makes it a right-right case."][k]);
        const rotVars = rot => ({ value, node: node.val, balance, rotation: rot, tree: serialize(treeRoot) });
        if (balance > 1 && value < node.left.val) {
          S.step("Rotate when the balance is off", at(INS, "return rotateRight(node);", 1), rotVars("right"), { ask: rotAsk(0), note: `A right rotation: ${num(node.left.val)} rises to take ${num(node.val)}'s place and ${num(node.val)} becomes its right child.`, view: view({ bad: node, balance, tag: "rotate right", rise: node.left, path: stack, value }) });
          return rotR(node);
        }
        if (balance < -1 && value > node.right.val) {
          S.step("Rotate when the balance is off", at(INS, "return rotateLeft(node);", 1), rotVars("left"), { ask: rotAsk(1), note: `A left rotation: ${num(node.right.val)} rises to take ${num(node.val)}'s place and ${num(node.val)} becomes its left child.`, view: view({ bad: node, balance, tag: "rotate left", rise: node.right, path: stack, value }) });
          return rotL(node);
        }
        if (balance > 1) {
          S.step("Rotate when the balance is off", at(INS, "node.left = rotateLeft(node.left);"), rotVars("left-right"), { ask: rotAsk(2), note: `First, a left rotation at ${num(node.left.val)} lifts ${num(node.left.right.val)}.`, view: view({ bad: node, balance, tag: "left-right", rise: node.left.right, path: stack, value }) });
          const lifted = node.left.right;
          node.left = rotL(node.left);
          S.step("Rotate when the balance is off", at(INS, "node.left = rotateLeft(node.left);"), rotVars("left-right"), {
            ask: ask.number(`The first rotation of the left-right case has run. Which value is \`node.left\` now?`, lifted.val, `${num(lifted.val)} rose above its old parent.`),
            note: `Now ${num(node.val)}'s left side is a straight left-left line, so one right rotation at ${num(node.val)} finishes the fix.`,
            view: view({ bad: node, balance, tag: "rotate right next", rise: node.left, path: stack, value })
          });
          return rotR(node);
        }
        if (balance < -1) {
          S.step("Rotate when the balance is off", at(INS, "node.right = rotateRight(node.right);"), rotVars("right-left"), { ask: rotAsk(3), note: `First, a right rotation at ${num(node.right.val)} lifts ${num(node.right.left.val)}.`, view: view({ bad: node, balance, tag: "right-left", rise: node.right.left, path: stack, value }) });
          const lifted = node.right.left;
          node.right = rotR(node.right);
          S.step("Rotate when the balance is off", at(INS, "node.right = rotateRight(node.right);"), rotVars("right-left"), {
            ask: ask.number(`The first rotation of the right-left case has run. Which value is \`node.right\` now?`, lifted.val, `${num(lifted.val)} rose above its old parent.`),
            note: `Now ${num(node.val)}'s right side is a straight right-right line, so one left rotation at ${num(node.val)} finishes the fix.`,
            view: view({ bad: node, balance, tag: "rotate left next", rise: node.right, path: stack, value })
          });
          return rotL(node);
        }
        return node;
      }
      values.forEach(value => {
        treeRoot = root;
        prevNode = null; stack = []; fresh = null;
        const before = rotations;
        root = insert(root, value);
        treeRoot = root;
        S.step("The value is in and the tree is balanced", at(ALL, "root = insert(root, value);"), { value, tree: serialize(root) }, {
          ask: ask.number("This insert is done. Which value is at the root now?", root.val, rotations > before ? "The rotations may have lifted a new value to the top." : "No rotation reached the root."),
          note: `${rotations > before ? `${plural(rotations - before, "rotation")} rebalanced the tree. ` : ""}Height ${h(root)} for ${plural(sizeOf(root), "node")}: an AVL tree of n nodes is never taller than about 1.44 log2 n, so every insert is O(log n).`,
          view: view({ whole: root, factors: true, value })
        });
      });
    }
  });

  // ------------------------------------------------------------ bst-iterator (LeetCode 173)
  W.engine("tree", "bst-iterator", {
    title: "The BST iterator: in order with O(h) memory",
    code: CODE["bst-iterator"],
    example: { tree: [7, 3, 15, null, null, 9, 20] },
    limits: { len: 15, abs: 99 },
    validate: input => levelProblem(input.tree, "tree") || bstProblem(fromLevel(input.tree).root, "tree"),
    run(input, S) {
      const { root } = fromLevel(input.tree);
      const at = lineFinder(CODE["bst-iterator"]);
      const st = [], out = [], given = new Map();
      let most = 0;
      S.set({ invariant: "The stack holds the left spine of the part of the tree not yet returned, smallest on top. So the top is always the next value in sorted order, and the stack never holds more than h nodes, where h is the height." });
      const view = (o) => {
        o = o || {};
        most = Math.max(most, st.length);
        const on = new Set(st.map(n => n.id));
        const tree = treeSpec(root, n => {
          let state = given.has(n.id) ? "done" : on.has(n.id) ? "stack" : "plain", tag = "";
          if (o.focus && n.id === o.focus.id) { state = "active"; tag = o.tag || "node"; }
          return { state, tag, sub: given.has(n.id) ? "#" + given.get(n.id) : "" };
        }, { spec: { caption: "sorted left to right", legend: [["active", "node"], ["stack", "on the stack"], ["done", "returned (#k: k-th call of next)"]] } });
        return {
          trees: [tree],
          columns: [{ name: "stack", caption: "top first", items: topFirst(st).map(num), ends: ["top", ""], out: o.popped ? { text: num(o.popped.val), word: "popped" } : null, fresh: o.pushed ? [0] : [], emptyText: "The stack is empty." }],
          strips: [{ name: "out", caption: "what next() has returned", values: out.map(num), emptyText: "Nothing returned yet." }],
          facts: [["stack size", st.length], ["largest so far", most], ["tree height h", heightOf(root)]]
        };
      };
      const IT = "BSTIterator(TreeNode root) {", NEXT = "int next() {", PUSH = "private void pushLeft(TreeNode node) {";
      S.step("Build the iterator", IT, { stack: [] }, { note: "The constructor pushes the left spine of the whole tree: the root, its left child, and so on down.", view: view({}) });
      const pushLeft = (node, from) => {
        while (node) {
          st.push(node);
          S.step("Push the left spine", at(PUSH, "stack.push(node);"), { node: node.val, stack: topFirst(st) }, {
            ask: ask.number(from ? `pushLeft(node.right) runs for ${name(from)}. Which value is pushed now?` : "The constructor calls pushLeft(root). Which value is pushed now?", node.val, st.length > 1 && st[st.length - 2].left === node ? `${name(node)} is the left child of the node pushed before it.` : `pushLeft starts at ${name(node)}.`),
            note: `${name(node)} is pushed; pushLeft moves to its left child, ${name(node.left)}.`,
            view: view({ focus: node, tag: "pushed", pushed: true })
          });
          node = node.left;
        }
      };
      pushLeft(root, null);
      while (st.length) {
        const node = st.pop();
        S.step("Pop the next smallest", at(NEXT, "TreeNode node = stack.pop();"), { node: node.val, stack: topFirst(st) }, {
          ask: ask.number("`hasNext()` is true, so the driver calls `next()`. Which value does `stack.pop()` return?", node.val, `The top of the stack, ${name(node)}, is the smallest value not yet returned.`),
          note: `${name(node)} is popped. Before returning it, next() pushes the left spine of its right subtree${node.right ? `, which starts at ${name(node.right)}` : ": empty here"}.`,
          view: view({ focus: node, popped: node })
        });
        pushLeft(node.right, node);
        out.push(node.val);
        given.set(node.id, out.length);
        S.step("Return its value", at(NEXT, "return node.val;"), { node: node.val, returns: node.val, stack: topFirst(st) }, {
          ask: ask.number(`\`pushLeft(node.right)\` is done. How many nodes are on the stack now?`, st.length, st.length ? `${nums(topFirst(st))}, top first.` : "None: every value has been returned."),
          note: `next() returns ${name(node)}. The stack holds ${plural(st.length, "node")}, never more than the height: O(h) memory, and each node is pushed and popped once, so next() is O(1) on average.`,
          view: view({ focus: node, tag: "returned" })
        });
      }
      S.step("Return every value in order", at("static List<Integer> inorder(", "return out;"), { out: out.slice(), stack: [] }, {
        ask: ask.number("`hasNext()` is false. How many values does `out` hold?", out.length, out.length ? "One per node, in sorted order." : "The tree is empty."),
        note: out.length ? `out = ${nums(out)}: sorted, because the iterator walks in order.` : "The tree is empty, so hasNext() is false at once.",
        view: view({})
      });
    }
  });

  // ------------------------------------------------------------ build-pre-in (LeetCode 105)
  W.engine("tree", "build-pre-in", {
    title: "Rebuilding a tree from preorder and inorder",
    code: CODE["build-pre-in"],
    example: { preorder: [3, 9, 20, 15, 7], inorder: [9, 3, 15, 20, 7] },
    limits: { len: 12, abs: 99 },
    validate: input => {
      const P = input.preorder, I = input.inorder;
      if (P.length !== I.length) return { field: "inorder", message: `preorder has ${P.length} values and inorder ${I.length}: both list the same tree, so they need the same length.` };
      if (new Set(I).size !== I.length) return { field: "inorder", message: "inorder repeats a value. The index map needs distinct values." };
      const pos = new Map(I.map((v, i) => [v, i]));
      const miss = P.find(v => !pos.has(v));
      if (miss !== undefined) return { field: "preorder", message: `${miss} is in preorder but not in inorder.` };
      if (new Set(P).size !== P.length) return { field: "preorder", message: "preorder repeats a value." };
      let k = 0, bad = null;
      (function b(lo, hi) {
        if (lo > hi || bad) return;
        const v = P[k++], m = pos.get(v);
        if (m < lo || m > hi) { bad = v; return; }
        b(lo, m - 1); b(m + 1, hi);
      })(0, I.length - 1);
      return bad != null ? { field: "inorder", message: `These two orders do not describe one tree: ${bad} comes too late in preorder for its place in inorder.` } : null;
    },
    run(input, S) {
      const P = input.preorder, I = input.inorder, n = P.length;
      const at = lineFinder(CODE["build-pre-in"]);
      const TOP = "static TreeNode buildTree(", B = "static TreeNode build(";
      const indexOf = new Map(I.map((v, i) => [v, i]));
      // the final tree first, for stable places: column = inorder index, row = depth
      const depth = new Map();
      { let k = 0; (function b(lo, hi, d) { if (lo > hi) return; const v = P[k++]; depth.set(v, d); const m = indexOf.get(v); b(lo, m - 1, d + 1); b(m + 1, hi, d + 1); })(0, n - 1, 0); }
      const made = new Map(), linked = new Map();          // value → node, child value → { parent, side }
      const frames = ["buildTree"], fr = [];
      let preIndex = 0, calls = 0;
      S.set({ invariant: "build(lo, hi) builds the subtree whose inorder values are inorder[lo..hi]. Preorder lists a root before its subtrees, so the next unused preorder value, preorder[preIndex], is that subtree's root; its inorder index mid splits the range into lo..mid − 1 (left) and mid + 1..hi (right)." });
      const view = (o) => {
        o = o || {};
        const nodes = I.map((v, i) => {
          const nd = made.get(v), l = linked.get(v);
          let state = nd ? "done" : "hidden", tag = "";
          if (nd && fr.some(f => f.root === v)) state = "stack";
          if (o.root === v) { state = "active"; tag = "root"; }
          return { id: "v" + v, x: i, y: depth.get(v), parent: l ? "v" + l.parent : null, side: l ? l.side : null, label: num(v), state, tag };
        });
        const tree = { name: "tree", layout: "binary", nodes, caption: "each node sits in the column of its inorder index", legend: [["active", "the root just made"], ["stack", "waiting for its subtrees"], ["done", "built"]], emptyText: "No node yet." };
        const regs = o.lo != null && o.lo <= o.hi ? [{ from: o.lo, to: o.hi, label: `lo..hi`, shade: "hatch" }] : [];
        return {
          trees: [tree],
          strips: [
            { name: "preorder", caption: "a root comes before its subtrees", values: P.map(num), pointers: preIndex < n ? [{ name: "preIndex", at: preIndex, kind: "a" }] : [], regions: preIndex ? [{ from: 0, to: preIndex - 1, label: "used", shade: "cross" }] : [], emptyText: "preorder is empty." },
            { name: "inorder", caption: "left subtree, root, right subtree", values: I.map(num), pointers: o.mid != null ? [{ name: "mid", at: o.mid, kind: "c" }] : [], regions: regs, emptyText: "inorder is empty." }
          ],
          columns: [{ name: "call stack", caption: "top first", items: frames.slice().reverse(), ends: ["top", ""], emptyText: "No calls." }],
          facts: [["preIndex", preIndex], ["nodes built", `${made.size} of ${n}`], ["calls on non-empty ranges", calls]]
        };
      };
      S.step("Map each value to its inorder index", at(TOP, "TreeNode root = build(preorder, 0, inorder.length - 1);"), { preIndex: 0, indexOf: W.enc.map(indexOf), stack: frames.slice() }, {
        note: n ? `indexOf finds any value's inorder position in O(1), so each call splits its range without a search. The first call builds inorder[0..${n - 1}].` : "Both arrays are empty: build(0, −1) returns null at once.",
        view: view({ lo: 0, hi: n - 1 })
      });
      function build(lo, hi, parentVal, side) {
        if (lo > hi) return null;
        const rootVal = P[preIndex++];
        const mid = indexOf.get(rootVal);
        made.set(rootVal, true);
        calls++;
        frames.push(`build(${lo}, ${hi})`);
        fr.push({ root: rootVal });
        S.step("Take the next preorder value as the root", at(B, "int mid = indexOf.get(rootVal);"), { lo, hi, preIndex, rootVal, mid, stack: frames.slice() }, {
          ask: ask.number(`\`build(${lo}, ${hi})\` starts. Which value becomes its root?`, rootVal, `preorder[${preIndex - 1}] = ${num(rootVal)}: the next unused preorder value.`),
          note: `rootVal = ${num(rootVal)} and preIndex moves on to ${preIndex}. Its inorder index is mid = ${mid}, so the left subtree is inorder[${lo}..${mid - 1}] (${mid - lo} ${mid - lo === 1 ? "value" : "values"}) and the right subtree inorder[${mid + 1}..${hi}] (${hi - mid}).`,
          view: view({ root: rootVal, lo, hi, mid })
        });
        const l = build(lo, mid - 1, rootVal, "L");
        if (l != null) linked.set(l, { parent: rootVal, side: "L" });
        const r = build(mid + 1, hi, rootVal, "R");
        if (r != null) linked.set(r, { parent: rootVal, side: "R" });
        const sub = [];
        { const q = [rootVal]; const kids = v => { const out = [null, null]; for (const [c, e] of linked) if (e.parent === v) out[e.side === "L" ? 0 : 1] = c; return out; }; for (let i = 0; i < q.length; i++) { if (q[i] == null) { sub.push(null); continue; } sub.push(q[i]); const [a, b] = kids(q[i]); q.push(a, b); } while (sub.length && sub[sub.length - 1] == null) sub.pop(); }
        S.step("Return the subtree", at(B, "return root;"), { lo, hi, preIndex, rootVal, mid, subtree: sub, stack: frames.slice() }, {
          ask: ask.number(`\`build(${lo}, ${hi})\` has built both of its subtrees. What is \`preIndex\` now?`, preIndex, `Each node of this subtree used one preorder value: preIndex moved past all ${hi - lo + 1} of them.`),
          note: `build(${lo}, ${hi}) returns the subtree rooted at ${num(rootVal)}: ${nums(sub)}.`,
          view: view({ root: rootVal, lo, hi, mid })
        });
        frames.pop();
        fr.pop();
        return rootVal;
      }
      const top = build(0, n - 1, null, null);
      const whole = [];
      { const q = [top]; const kids = v => { const out = [null, null]; for (const [c, e] of linked) if (e.parent === v) out[e.side === "L" ? 0 : 1] = c; return out; }; for (let i = 0; i < q.length; i++) { if (q[i] == null) { whole.push(null); continue; } whole.push(q[i]); const [a, b] = kids(q[i]); q.push(a, b); } while (whole.length && whole[whole.length - 1] == null) whole.pop(); }
      S.step("Return the rebuilt tree", at(TOP, "TreeNode root = build(preorder, 0, inorder.length - 1);"), { preIndex, tree: whole, stack: frames.slice() }, {
        ask: n ? ask.number("The first call has returned. Which value is the root of the whole tree?", P[0], "The first preorder value is always the root.") : ask.number("How many nodes does the rebuilt tree have?", 0, "Both arrays are empty."),
        note: n ? `tree = ${nums(whole)}. Each value was handled once, with an O(1) map look-up: O(n) time.` : "The tree is empty.",
        view: view({})
      });
    }
  });

  // ------------------------------------------------------------ lca (LeetCode 236)
  W.engine("tree", "lca", {
    title: "Lowest common ancestor: what each call returns",
    code: CODE.lca,
    example: { tree: [3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], p: 5, q: 1 },
    limits: { len: 15, abs: 99 },
    validate: input => {
      const pr = levelProblem(input.tree, "tree");
      if (pr) return pr;
      const vals = input.tree.filter(v => v != null);
      if (new Set(vals).size !== vals.length) return { field: "tree", message: "The values must be distinct, so that p and q name one node each." };
      if (!vals.includes(input.p)) return { field: "p", message: `p = ${input.p} is not in the tree.` };
      if (!vals.includes(input.q)) return { field: "q", message: `q = ${input.q} is not in the tree.` };
      return null;
    },
    run(input, S) {
      const { root, nodes } = fromLevel(input.tree);
      const P = nodes.find(n => n.val === input.p), Q = nodes.find(n => n.val === input.q);
      const at = lineFinder(CODE.lca);
      const SIG = "static TreeNode lca(";
      const frames = [], answer = new Map();
      let calls = 0, deepest = 0;
      S.set({ invariant: "lca(node) returns p or q if node is one of them, null if node's subtree holds neither, and the lowest common ancestor once p and q have come back from different sides. A call that stands on p or q returns at once without looking below: if the other one is under it, it is still the answer." });
      const view = (o) => {
        o = o || {};
        const top = frames[frames.length - 1];
        const open = new Set(frames.map(f => f.node.id));
        const tree = treeSpec(root, n => {
          let state = answer.has(n.id) ? "done" : open.has(n.id) ? "stack" : "plain", tag = n === P && n === Q ? "p, q" : n === P ? "p" : n === Q ? "q" : "";
          let sub = answer.has(n.id) ? "= " + name(answer.get(n.id)) : open.has(n.id) ? "waiting" : "";
          if (top && n.id === top.node.id) { state = "active"; sub = o.ret !== undefined ? "= " + name(o.ret) : "running"; }
          if (o.found && n === o.found) { state = "mark"; tag = "ancestor"; }
          return { state, tag, sub };
        }, { spec: { caption: "under each finished call: what it returned", legend: [["active", "running call"], ["stack", "waiting on the call stack"], ["done", "returned"], ["mark", "the lowest common ancestor"]] } });
        const rows = [];
        if (top) for (const k of ["left", "right"]) if (top.vars[k] !== undefined) rows.push([k, top.vars[k] == null ? "null" : num(top.vars[k])]);
        return {
          trees: [tree],
          calls: { call: top ? top.label : null, rows, formula: top ? "p, q, node, left, right or null" : null, result: o.ret !== undefined ? name(o.ret) : null, frames: frames.slice(0, -1).reverse().map(f => ({ label: f.label, text: ["left", "right"].filter(k => f.vars[k] !== undefined).map(k => `${k} = ${f.vars[k] == null ? "null" : num(f.vars[k])}`).join(", ") })) },
          facts: [["p", num(input.p), "accent"], ["q", num(input.q), "accent"], ["calls on nodes so far", calls], ["deepest stack", deepest]]
        };
      };
      const step = (goal, line, vars, o) => {
        Object.assign(frames[frames.length - 1].vars, vars);
        return S.step(goal, line, Object.assign({}, vars, { stack: frames.map(f => f.label) }), { ask: o.ask, note: o.note, view: view(o) });
      };
      const retOpts = ["`node`: it is p or q", "`node`: p and q came back from different sides", "`left`: only the left side found one", "`right`: only the right side found one", "`null`: neither p nor q is below"];
      let first = true;
      function lca(node) {
        if (node) {
          frames.push({ label: `lca(${node.val})`, node, vars: {} });
          calls++;
          deepest = Math.max(deepest, frames.length);
          const caller = frames[frames.length - 2];
          step("Call on a node", SIG, { node: node.val }, {
            ask: first ? null : ask.number("Which node does the next call run on? Type its value.", node.val, `${caller.label} calls its ${caller.node.left === node ? "left" : "right"} child.`),
            note: `${frames[frames.length - 1].label} starts.${node === P || node === Q ? ` ${name(node)} is ${node === P && node === Q ? "both p and q" : node === P ? "p" : "q"}.` : ""}`
          });
          first = false;
        }
        if (!node || node === P || node === Q) {
          if (node) {
            answer.set(node.id, node);
            step("Return p or q where it stands", at(SIG, "return node;", 1), { node: node.val, returns: node.val }, {
              ask: ask.choice(`What does lca(${num(node.val)}) return?`, retOpts, retOpts[0], `node is ${node === P ? "p" : "q"}, so the call returns it without looking below.`),
              note: `lca(${num(node.val)}) returns ${name(node)} at once. Its subtree is never searched.`, ret: node
            });
            frames.pop();
          }
          return node;
        }
        const left = lca(node.left);
        if (node.left) step("Collect the children's answers", at(SIG, "TreeNode left = lca(node.left, p, q);"), { node: node.val, left: val(left) }, {
          ask: ask.text(`What does \`lca(node.left, p, q)\` return to lca(${num(node.val)})? Type a value, or null.`, left ? String(left.val) : "null", left ? `It found ${name(left)} in the left subtree.` : "Neither p nor q is in the left subtree."),
          note: `left = ${name(left)}.`
        });
        const right = lca(node.right);
        if (node.right) step("Collect the children's answers", at(SIG, "TreeNode right = lca(node.right, p, q);"), { node: node.val, left: val(left), right: val(right) }, {
          ask: ask.text(`What does \`lca(node.right, p, q)\` return to lca(${num(node.val)})? Type a value, or null.`, right ? String(right.val) : "null", right ? `It found ${name(right)} in the right subtree.` : "Neither p nor q is in the right subtree."),
          note: `right = ${name(right)}.`
        });
        if (left && right) {
          answer.set(node.id, node);
          step("Return to the caller", at(SIG, "return node;", 2), { node: node.val, left: val(left), right: val(right), returns: node.val }, {
            ask: ask.choice(`left = ${name(left)} and right = ${name(right)}. What does lca(${num(node.val)}) return?`, retOpts, retOpts[1], "Both sides found one, so this is the lowest node with p and q below it."),
            note: `p and q are on different sides of ${name(node)}: it is the lowest common ancestor, and every call above passes it up.`, ret: node, found: node
          });
          frames.pop();
          return node;
        }
        const ret = left || right;
        answer.set(node.id, ret);
        step("Return to the caller", at(SIG, "return left != null ? left : right;"), { node: node.val, left: val(left), right: val(right), returns: val(ret) }, {
          ask: ask.choice(`left = ${name(left)} and right = ${name(right)}. What does lca(${num(node.val)}) return?`, retOpts, left ? retOpts[2] : right ? retOpts[3] : retOpts[4], left ? "Only the left side found something; pass it up." : right ? "Only the right side found something; pass it up." : "Neither side found p or q."),
          note: `lca(${num(node.val)}) returns ${name(ret)}${ret && frames.length === 1 ? ": the answer" : ""}.`, ret
        });
        frames.pop();
        return ret;
      }
      lca(root);
    }
  });
})();
