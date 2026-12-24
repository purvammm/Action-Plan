/* linked-list.js · the "Linked-list pointer board" family: iterative reversal, merging two
 * sorted lists behind a dummy head, Floyd's cycle detection with the distances that prove where
 * the cycle starts (μ, λ and the meeting point), the middle node and removing the nth node from
 * the end. Nodes are boxes with their next arrows; pointers (prev, curr, next, slow, fast, …) are
 * labelled tags above the node they point at; null is a box of its own.
 *
 * This file also defines the shared part W.parts.chain (docs/WIDGETS.md §13): nodes on a grid,
 * next arrows (straight along a row, curved between rows, U-shaped below a row for links that
 * go back), null boxes, pointer tags and braces.
 *
 * Each engine records the steps of the Java method in practice/widgets/linked-list/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). reverse and merge record each pointer as the
 * list that starts at its node (so every link is checked); floyd, middle and remove-nth record
 * the index of the node (positions are what those algorithms are about). */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask } = W;
  const { esc, rich, uid, plural, num } = W._h;

  // ================================================================ shared part: chain
  const CW = 4.4, NH = 2.3, TAG = 1.2, BELOW = 2.1, BRACE = 1.7;
  /** Geometry of a chain spec: box centres in rem, row tops, canvas size. */
  function chainGeometry(sp) {
    const nodes = sp.nodes || [], nulls = sp.nulls || [];
    const boxes = nodes.map(n => Object.assign({ kind: "node" }, n)).concat(nulls.map(n => Object.assign({ kind: "null", label: "null" }, n)));
    const byId = new Map(boxes.map(b => [b.id, b]));
    const tags = new Map();
    for (const p of sp.pointers || []) { if (p.at == null || !byId.has(p.at)) continue; if (!tags.has(p.at)) tags.set(p.at, []); tags.get(p.at).push(p); }
    let minX = Infinity, maxX = -Infinity, rows = 1;
    for (const b of boxes) { minX = Math.min(minX, b.x); maxX = Math.max(maxX, b.x); rows = Math.max(rows, (b.y || 0) + 1); }
    if (!boxes.length) { minX = 0; maxX = 0; }
    let chars = 2;
    for (const b of boxes) chars = Math.max(chars, String(b.label).length);
    const NW = Math.max(2.5, Math.round((chars * 0.62 + 1) * 100) / 100);
    const cw = Math.max(CW, NW + 1.7);
    const rowTop = [], rowTag = [], rowBelow = [];
    let y0 = 0;
    for (let r = 0; r < rows; r++) {
      const inRow = boxes.filter(b => (b.y || 0) === r);
      rowTag[r] = Math.max(0, ...inRow.map(b => (tags.get(b.id) || []).length)) * TAG + 0.3;
      const back = (sp.links || []).some(l => l.route === "below" && byId.has(l.from) && (byId.get(l.from).y || 0) === r);
      const braces = (sp.braces || []).some(br => (br.y || 0) === r);
      rowBelow[r] = (back ? BELOW : 0.4) + (braces ? BRACE : 0);
      rowTop[r] = y0;
      y0 += rowTag[r] + NH + rowBelow[r];
    }
    const cx = b => (b.x - minX + 0.5) * cw;
    const cy = b => rowTop[b.y || 0] + rowTag[b.y || 0] + NH / 2;
    return { boxes, byId, tags, NW, cw, rows, rowTop, rowTag, rowBelow, width: (maxX - minX + 1) * cw, height: y0, cx, cy, minX };
  }
  const CHAIN_STATES = { plain: 1, dummy: 1, removed: 1, mark: 1, active: 1, cycle: 1 };
  /**
   * chain(spec, ctx) → linked nodes. spec: { name, caption, nodes: [{ id, x, y, label, sub, state }],
   * nulls: [{ id, x, y }], links: [{ from, to, route: "auto" | "below", dashed, tone, shift }],
   * pointers: [{ name, at, kind }], braces: [{ from, to, y, label }], legend }. x and y are grid
   * columns and rows; a link to a null box is drawn like any other. shift moves a straight link
   * along a row that many rem above (negative) or below the centre line, so that a doubly linked
   * list can draw next above and prev below. Pointer tags that moved since
   * ctx.from slide (not under reduced motion); states plain, dummy, removed, mark, active, cycle.
   */
  W.parts.chain = function (sp, ctx) {
    ctx = ctx || {};
    const name = sp.name || "";
    const head = name || sp.caption ? `<p class="wg-strip-name">${esc(name)}${sp.caption ? ` <span class="wg-strip-cap">${rich(sp.caption)}</span>` : ""}</p>` : "";
    const g = chainGeometry(sp);
    if (!g.boxes.length) return `<div class="wg-chain is-empty" data-chain="${esc(name)}">${head}<p class="wg-empty">${esc(sp.emptyText || "The list is empty.")}</p></div>`;
    const s10 = v => (Math.round(v * 100) / 10).toFixed(1);
    const mid = "wgm-" + uid("a");
    const fromSpec = ctx.from && ctx.from.view && ctx.from.view.chain;
    const fromG = fromSpec && !ctx.reduced ? chainGeometry(fromSpec) : null;
    let paths = "";
    for (const l of sp.links || []) {
      const a = g.byId.get(l.from), b = g.byId.get(l.to);
      if (!a || !b) continue;
      const ax = g.cx(a), ay = g.cy(a), bx = g.cx(b), by = g.cy(b);
      const hw = (bb => (bb.kind === "null" ? 1.25 : g.NW / 2));
      let d;
      if (l.route === "below") {
        const low = g.rowTop[a.y || 0] + g.rowTag[a.y || 0] + NH + BELOW - 0.5;
        if (a.id === b.id) d = `M ${s10(ax + 0.45)} ${s10(ay + NH / 2)} C ${s10(ax + 1.6)} ${s10(low)}, ${s10(ax - 1.6)} ${s10(low)}, ${s10(ax - 0.45)} ${s10(ay + NH / 2 + 0.12)}`;
        else d = `M ${s10(ax)} ${s10(ay + NH / 2)} C ${s10(ax)} ${s10(low)}, ${s10(bx)} ${s10(low)}, ${s10(bx)} ${s10(by + NH / 2 + 0.12)}`;
      } else if ((a.y || 0) === (b.y || 0)) {
        const dir = bx >= ax ? 1 : -1, sh = Number(l.shift) || 0;     // shift: rem above (−) or below (+) the centre line
        d = `M ${s10(ax + dir * hw(a))} ${s10(ay + sh)} L ${s10(bx - dir * (hw(b) + 0.12))} ${s10(by + sh)}`;
      } else {
        const x1 = ax + hw(a), x2 = bx - hw(b) - 0.12, dx = Math.max(0.8, (x2 - x1) / 2);
        d = `M ${s10(x1)} ${s10(ay)} C ${s10(x1 + dx)} ${s10(ay)}, ${s10(x2 - dx)} ${s10(by)}, ${s10(x2)} ${s10(by)}`;
      }
      paths += `<path class="wg-clink${l.dashed ? " is-dashed" : ""}${l.tone ? " tone-" + esc(l.tone) : ""}" d="${d}" marker-end="url(#${mid}${l.tone === "accent" ? "-a" : ""})"/>`;
    }
    let braces = "", braceLabels = "";
    for (const br of sp.braces || []) {
      const r = br.y || 0;
      const x1 = (br.from - g.minX) * g.cw + 0.35, x2 = (br.to - g.minX + 1) * g.cw - 0.35;
      const yb = g.rowTop[r] + g.rowTag[r] + NH + g.rowBelow[r] - BRACE + 0.25;
      braces += `<path class="wg-cbrace" d="M ${s10(x1)} ${s10(yb)} L ${s10(x1)} ${s10(yb + 0.35)} L ${s10(x2)} ${s10(yb + 0.35)} L ${s10(x2)} ${s10(yb)}"/>`;
      braceLabels += `<span class="wg-cbrace-label" style="left:${((x1 + x2) / 2).toFixed(2)}rem;top:${(yb + 0.5).toFixed(2)}rem">${rich(br.label)}</span>`;
    }
    let boxes = "";
    for (const b of g.boxes) {
      const left = g.cx(b) - (b.kind === "null" ? 1.25 : g.NW / 2), top = g.cy(b) - NH / 2;
      if (b.kind === "null") boxes += `<span class="wg-cnull" style="left:${left.toFixed(2)}rem;top:${(top + 0.35).toFixed(2)}rem">null</span>`;
      else {
        const st = CHAIN_STATES[b.state] ? b.state : "plain";
        boxes += `<span class="wg-cnode st-${st}" style="left:${left.toFixed(2)}rem;top:${top.toFixed(2)}rem;width:${g.NW.toFixed(2)}rem"><span class="wg-cnode-val">${esc(b.label)}</span>${b.sub != null && b.sub !== "" ? `<span class="wg-cnode-sub">${esc(b.sub)}</span>` : ""}</span>`;
      }
      const list = g.tags.get(b.id) || [];
      list.forEach((p, i) => {
        const tx = g.cx(b), ty = g.cy(b) - NH / 2 - (list.length - i) * TAG;
        let anim = "", style = `left:${tx.toFixed(2)}rem;top:${ty.toFixed(2)}rem`;
        if (fromG) {
          const old = (fromSpec.pointers || []).find(q => q.name === p.name);
          const ob = old && old.at != null ? fromG.byId.get(old.at) : null;
          if (ob && ob.id !== b.id) {
            const ol = fromG.tags.get(ob.id) || [], oi = ol.findIndex(q => q.name === p.name);
            const ox = fromG.cx(ob), oy = fromG.cy(ob) - NH / 2 - (ol.length - oi) * TAG;
            anim = " is-moved";
            style += `;--mx:${(ox - tx).toFixed(2)}rem;--my:${(oy - ty).toFixed(2)}rem`;
          } else if (!old) anim = " is-new";
        }
        boxes += `<span class="wg-ptr wg-ctag kind-${esc(p.kind || "a")}${anim}" style="${style}">${esc(p.name)}<span class="wg-ptr-arrow" aria-hidden="true"></span></span>`;
      });
    }
    const legend = (sp.legend || []).length ? `<p class="wg-strip-legend">${sp.legend.map(rich).join(" · ")}</p>` : "";
    return `<div class="wg-chain" data-chain="${esc(name)}">${head}<div class="wg-scroll" data-wg-scroll="${esc(name || "list")}"><div class="wg-chain-canvas" style="width:${g.width.toFixed(2)}rem;height:${g.height.toFixed(2)}rem">` +
      `<svg class="wg-chain-svg" viewBox="0 0 ${s10(g.width)} ${s10(g.height)}" width="100%" height="100%" aria-hidden="true" focusable="false"><defs><marker id="${mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" markerUnits="strokeWidth" orient="auto-start-reverse"><path class="wg-cmarker" d="M0 0L10 5L0 10z"/></marker><marker id="${mid}-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" markerUnits="strokeWidth" orient="auto-start-reverse"><path class="wg-cmarker is-accent" d="M0 0L10 5L0 10z"/></marker></defs>${paths}${braces}</svg>` +
      `${boxes}${braceLabels}</div></div>${legend}</div>`;
  };
  /** A plain-text summary of a chain spec, for screen readers. */
  W.parts.describeChain = function (sp) {
    const g = chainGeometry(sp);
    const name = b => (b.kind === "null" ? "null" : `${b.label}${b.sub ? " (" + b.sub + ")" : ""}`);
    const nodes = g.boxes.filter(b => b.kind === "node").sort((a, b) => (a.y || 0) - (b.y || 0) || a.x - b.x);
    const links = nodes.map(b => { const l = (sp.links || []).find(k => k.from === b.id); const t = l && g.byId.get(l.to); return `${name(b)} points to ${t ? name(t) : "nothing drawn"}`; });
    const ptrs = (sp.pointers || []).map(p => `${p.name} at ${p.at == null ? "nothing" : g.byId.get(p.at) ? name(g.byId.get(p.at)) : "null"}`);
    return `${sp.name || "List"}: ${links.join("; ") || "empty"}${ptrs.length ? ". Pointers: " + ptrs.join(", ") : ""}`;
  };

  W.renderer("linked-list", {
    render(step, ctx) {
      const v = step.view || {};
      if (v.side) return `<div class="ll"><div class="ll-side">${v.chain ? W.parts.chain(v.chain, ctx) : ""}${v.table ? W.parts.table(v.table) : ""}</div>${W.parts.view({ strips: v.strips, facts: v.facts, list: v.list, callout: v.callout }, ctx)}</div>`;
      return `<div class="ll">${v.chain ? W.parts.chain(v.chain, ctx) : ""}${W.parts.view({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout }, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout });
      return (v.chain ? W.parts.describeChain(v.chain) + ". " : "") + (rest !== "." ? rest : "");
    }
  });

  // ================================================================ helpers
  const list = a => (a == null ? "null" : "[" + a.join(", ") + "]");
  /** The values from node p along next[] (an index array, −1 = null); null when p is −1. */
  function chainOf(vals, next, p, guard) {
    if (p < 0) return null;
    const out = [], seen = new Set();
    for (let q = p; q >= 0 && !seen.has(q); q = next[q]) { if (guard) seen.add(q); out.push(vals[q]); }
    return out;
  }
  const nullOr = (vals, p) => (p < 0 ? "null" : String(vals[p]));
  const valueAsk = (prompt, vals, p, why) => ask.text(prompt + " Type its value, or null.", nullOr(vals, p), why, { accept: p < 0 ? ["none"] : [] });
  const indexAsk = (prompt, p, why) => (p == null || p < 0 ? ask.text(prompt + " Type its index, or null.", "null", why, { accept: ["none"] }) : ask.text(prompt + " Type its index, or null.", String(p), why));
  const nonEmpty = name => input => (input[name].length ? null : { field: name, message: `${name} needs at least one node.` });

  // ------------------------------------------------------------ reverse (LeetCode 206)
  W.engine("linked-list", "reverse", {
    title: "Reversing a list with prev, curr and next",
    code: `static ListNode reverseList(ListNode head) {
    ListNode prev = null, curr = head;
    while (curr != null) {
        ListNode next = curr.next;
        curr.next = prev;
        prev = curr;
        curr = next;
    }
    return prev;
}`,
    example: { list: [1, 2, 3, 4] },
    limits: { len: 8, abs: 999 },
    run(input, S) {
      const vals = input.list, n = vals.length;
      const next = vals.map((_, i) => (i + 1 < n ? i + 1 : -1));
      const flipped = new Set();
      const ch = p => chainOf(vals, next, p);
      const view = (st, o) => {
        o = o || {};
        const nodes = vals.map((v, i) => ({ id: i, x: i, y: 0, label: String(v), sub: `#${i}`, state: i === st.curr ? "active" : "plain" }));
        const nulls = [], links = [], ptrs = [];
        let left = false, right = false;
        for (let i = 0; i < n; i++) {
          if (next[i] >= 0) links.push({ from: i, to: next[i], tone: flipped.has(i) ? "accent" : "" });
          else if (flipped.has(i)) { links.push({ from: i, to: "nullL", tone: "accent" }); left = true; }
          else { links.push({ from: i, to: "nullR" }); right = true; }
        }
        const at = (p, side) => { if (p >= 0) return p; if (side === "L") left = true; else right = true; return side === "L" ? "nullL" : "nullR"; };
        if (st.head != null) ptrs.push({ name: "head", at: at(st.head, "R"), kind: "x" });
        ptrs.push({ name: "prev", at: at(st.prev, "L"), kind: "a" });
        ptrs.push({ name: "curr", at: at(st.curr, "R"), kind: "b" });
        if (st.next !== undefined) ptrs.push({ name: "next", at: at(st.next, "R"), kind: "c" });
        if (left || n === 0) nulls.push({ id: "nullL", x: -1, y: 0 });
        if (right) nulls.push({ id: "nullR", x: n, y: 0 });
        const k = flipped.size, braces = [];
        if (k > 0) braces.push({ from: 0, to: k - 1, label: "reversed part" });
        if (k < n) braces.push({ from: k, to: n - 1, label: "not yet reversed" });
        return {
          chain: { name: "list", caption: "#i is each node's original position", nodes, nulls, links, pointers: ptrs, braces, emptyText: "The list is empty: head is null." },
          facts: [["prev", list(ch(st.prev))], ["curr", list(ch(st.curr))]].concat(st.next !== undefined ? [["next", list(ch(st.next))]] : []).concat(o.facts || [])
        };
      };
      S.set({ invariant: "prev heads the part already reversed (the nodes before curr, now pointing backwards) and curr heads the part not yet reversed, still in its original order. The variables show each pointer as the list that starts at its node." });
      const head = n ? 0 : -1;
      let prev = -1, curr = head;
      S.step("Set up the pointers", "ListNode prev = null, curr = head;", { head: ch(head), prev: ch(prev), curr: ch(curr) }, {
        note: n ? `prev = null (nothing is reversed yet) and curr = head, the node holding ${vals[0]}.` : "The list is empty, so curr = head = null and the loop never runs.",
        view: view({ head, prev, curr })
      });
      while (curr >= 0) {
        const nx = next[curr];
        S.step("Save the rest", "ListNode next = curr.next;", { head: ch(head), prev: ch(prev), curr: ch(curr), next: ch(nx) }, {
          ask: valueAsk(`\`curr\` is on the node holding ${vals[curr]}. Which node does \`ListNode next = curr.next;\` save?`, vals, nx, nx < 0 ? "curr is the last node, so curr.next is null." : `curr.next is the node after it, holding ${vals[nx]}. It must be saved now: the next line overwrites curr.next.`),
          note: nx < 0 ? "next = null: curr is the last node of the rest." : `next = the node holding ${vals[nx]}. Without this copy, the rest of the list would be lost once curr.next changes.`,
          view: view({ head, prev, curr, next: nx })
        });
        next[curr] = prev;
        flipped.add(curr);
        S.step("Turn the link around", "curr.next = prev;", { head: ch(head), prev: ch(prev), curr: ch(curr), next: ch(nx) }, {
          ask: valueAsk(`\`curr.next = prev;\` runs. Which node does the node holding ${vals[curr]} point to now?`, vals, prev, prev < 0 ? "prev is null, so this node becomes the end of the reversed list." : `prev is the node holding ${vals[prev]}, so the arrow now points back to it.`),
          note: prev < 0 ? `The node holding ${vals[curr]} now points to null: it will be the last node of the reversed list.` : `The node holding ${vals[curr]} now points back to ${vals[prev]}. The reversed part has grown by one node, but prev and curr have not moved yet.`,
          view: view({ head, prev, curr, next: nx })
        });
        prev = curr;
        curr = nx;
        S.step("Move both pointers", "curr = next;", { head: ch(head), prev: ch(prev), curr: ch(curr), next: ch(nx) }, {
          ask: valueAsk("`prev = curr;` and `curr = next;` run. Which node is `curr` on now?", vals, curr, curr < 0 ? "next was null, so curr becomes null and the loop will stop." : `curr takes the saved next: the node holding ${vals[curr]}.`),
          note: curr < 0 ? `prev is on ${vals[prev]}, the old tail, and curr is null: every link has been turned.` : `prev moves onto ${vals[prev]} and curr onto ${vals[curr]}, the start of the rest.`,
          view: view({ head, prev, curr, next: nx })
        });
      }
      S.step("Return the new head", "return prev;", { head: ch(head), prev: ch(prev), curr: ch(curr) }, {
        ask: valueAsk("The loop has ended. Which node does `reverseList` return?", vals, prev, prev < 0 ? "The list was empty, so prev is still null." : `prev is on the old tail, holding ${vals[prev]}: the head of the reversed list.`),
        note: prev < 0 ? "The empty list reversed is the empty list." : `The method returns ${list(ch(prev))}. head still points at the node holding ${vals[0]}, which is now the last node.`,
        view: view({ head, prev, curr })
      });
    }
  });

  // ------------------------------------------------------------ merge (LeetCode 21)
  W.engine("linked-list", "merge", {
    title: "Merging two sorted lists behind a dummy head",
    code: `static ListNode mergeTwoLists(ListNode list1, ListNode list2) {
    ListNode dummy = new ListNode();
    ListNode tail = dummy;
    while (list1 != null && list2 != null) {
        if (list1.val <= list2.val) {
            tail.next = list1;
            list1 = list1.next;
        } else {
            tail.next = list2;
            list2 = list2.next;
        }
        tail = tail.next;
    }
    tail.next = (list1 != null) ? list1 : list2;
    return dummy.next;
}`,
    example: { a: [1, 3, 5], b: [2, 3, 4] },
    limits: { len: 6, abs: 999 },
    validate: input => {
      for (const f of ["a", "b"]) for (let i = 1; i < input[f].length; i++) if (input[f][i] < input[f][i - 1]) return { field: f, message: `${f} must be sorted from smallest to largest.` };
      return null;
    },
    run(input, S) {
      const A = input.a, B = input.b;
      const ids = [], vals = {}, next = {};
      A.forEach((v, i) => { const id = "a" + i; ids.push(id); vals[id] = v; next[id] = i + 1 < A.length ? "a" + (i + 1) : null; });
      B.forEach((v, i) => { const id = "b" + i; ids.push(id); vals[id] = v; next[id] = i + 1 < B.length ? "b" + (i + 1) : null; });
      vals.d = 0; next.d = null;
      // columns: the rank of each node in the final merged order (ties: list1 first)
      const rank = {};
      { let i = 0, j = 0, r = 1; while (i < A.length || j < B.length) { if (j >= B.length || (i < A.length && A[i] <= B[j])) rank["a" + i++] = r++; else rank["b" + j++] = r++; } }
      const ch = p => { if (p == null) return null; const out = []; for (let q = p; q != null; q = next[q]) out.push(vals[q]); return out; };
      const taken = (l1, l2) => { const out = []; for (let p = next.d; p != null && p !== l1 && p !== l2; p = next[p]) out.push(vals[p]); return out; };
      const ref = t => (t === "d" ? "dummy" : vals[t]);
      const view = st => {
        const nodes = [{ id: "d", x: 0, y: 1, label: "0", sub: "dummy", state: "dummy" }];
        for (const id of ids) nodes.push({ id, x: rank[id], y: id[0] === "a" ? 0 : 2, label: String(vals[id]), sub: id[0] === "a" ? "list1" : "list2", state: id === st.tail ? "active" : "plain" });
        const links = [], nulls = [];
        const nullFor = id => { const nid = "n-" + id, b = id === "d" ? { x: 1, y: 1 } : { x: rank[id] + 1, y: id[0] === "a" ? 0 : 2 }; if (!nulls.some(z => z.id === nid)) nulls.push({ id: nid, x: b.x, y: b.y }); return nid; };
        for (const id of ["d"].concat(ids)) {
          if (next[id] != null) links.push({ from: id, to: next[id], tone: id === "d" || (next[id][0] !== id[0]) || st.merged.has(id) ? "accent" : "" });
          else if (id === "d" || id === "a" + (A.length - 1) || id === "b" + (B.length - 1)) links.push({ from: id, to: nullFor(id) });
        }
        const ptrs = [{ name: "dummy", at: "d", kind: "x" }, { name: "tail", at: st.tail, kind: "c" }];
        ptrs.push({ name: "list1", at: st.l1 != null ? st.l1 : A.length ? nullFor("a" + (A.length - 1)) : nullFor("d"), kind: "a" });
        ptrs.push({ name: "list2", at: st.l2 != null ? st.l2 : B.length ? nullFor("b" + (B.length - 1)) : nullFor("d"), kind: "b" });
        return {
          chain: { name: "nodes", caption: "top: list1's nodes, bottom: list2's, placed in merged order; links drawn in accent belong to the merged list", nodes, nulls, links, pointers: ptrs },
          facts: [["list1", list(ch(st.l1))], ["list2", list(ch(st.l2))], ["merged", list(st.mergedVals)]]
        };
      };
      S.set({ invariant: "dummy.next … tail is the sorted merge of every node taken so far, and each of those nodes is <= every node still in list1 and list2. Ties take list1 first, which keeps equal values in order." });
      let l1 = A.length ? "a0" : null, l2 = B.length ? "b0" : null, tail = "d";
      const mergedSet = new Set();
      const vars = (extra) => Object.assign({ list1: ch(l1), list2: ch(l2), tail: ref(tail) }, extra);
      S.step("Set up the dummy head", "ListNode tail = dummy;", vars({ merged: taken(l1, l2) }), {
        note: "dummy is a node before the first real node, so taking the first value needs no special case. tail marks the end of the merged list.",
        view: view({ l1, l2, tail, merged: mergedSet, mergedVals: [] })
      });
      const opts = ["take `list1`'s head", "take `list2`'s head"];
      while (l1 != null && l2 != null) {
        const v1 = vals[l1], v2 = vals[l2];
        const prompt = `\`list1.val\` = ${v1} and \`list2.val\` = ${v2}. What does the loop do?`;
        if (v1 <= v2) {
          next[tail] = l1;
          mergedSet.add(tail);
          l1 = next[l1];
          S.step("Take the smaller head", ["list1 = list1.next;", 1], vars({ merged: taken(l1, l2) }), {
            ask: ask.choice(prompt, opts, opts[0], v1 < v2 ? `${v1} < ${v2}, so list1's head comes next.` : `${v1} = ${v2}: on a tie \`<=\` takes list1 first.`),
            note: `tail.next = the node holding ${v1}, and list1 moves on to ${list(ch(l1))}. The rest of list1 still hangs off the taken node until it is relinked.`,
            view: view({ l1, l2, tail, merged: mergedSet, mergedVals: taken(l1, l2) })
          });
        } else {
          next[tail] = l2;
          mergedSet.add(tail);
          l2 = next[l2];
          S.step("Take the smaller head", ["list2 = list2.next;", 1], vars({ merged: taken(l1, l2) }), {
            ask: ask.choice(prompt, opts, opts[1], `${v2} < ${v1}, so list2's head comes next.`),
            note: `tail.next = the node holding ${v2}, and list2 moves on to ${list(ch(l2))}.`,
            view: view({ l1, l2, tail, merged: mergedSet, mergedVals: taken(l1, l2) })
          });
        }
        tail = next[tail];
        S.step("Move the tail", "tail = tail.next;", vars({ merged: taken(l1, l2) }), {
          ask: ask.number("`tail = tail.next;` runs. Which value does `tail` hold now?", vals[tail], "tail moves onto the node it just linked, the new end of the merged list."),
          note: `tail is on ${vals[tail]}: merged so far = ${list(taken(l1, l2))}.`,
          view: view({ l1, l2, tail, merged: mergedSet, mergedVals: taken(l1, l2) })
        });
      }
      const rest = l1 != null ? l1 : l2;
      next[tail] = rest;
      mergedSet.add(tail);
      const restOpts = ["attach the rest of `list1`", "attach the rest of `list2`", "attach null: both lists are used up"];
      S.step("Attach the rest", "tail.next = (list1 != null) ? list1 : list2;", vars({ merged: ch(next.d) }), {
        ask: ask.choice(`The loop has ended: list1 = ${list(ch(l1))} and list2 = ${list(ch(l2))}. What does the next line do?`, restOpts, l1 != null ? restOpts[0] : l2 != null ? restOpts[1] : restOpts[2], rest == null ? "Both lists are empty, so tail.next = null." : "At most one list has nodes left, and they are already sorted and all >= the merged part, so the whole rest is attached in one link."),
        note: rest == null ? "Nothing is left to attach." : `One link attaches ${list(ch(rest))}: no loop over the leftovers is needed.`,
        view: view({ l1, l2, tail, merged: new Set(["d"].concat(ids)), mergedVals: ch(next.d) || [] })
      });
      const retOpts = ["`dummy.next`: the first real node", "`dummy`: the node holding 0", "`tail`: the last node taken"];
      S.step("Return the merged list", "return dummy.next;", vars({ returns: ch(next.d) }), {
        ask: ask.choice("Which node does `mergeTwoLists` return?", retOpts, retOpts[0], "dummy is only a helper in front of the list; the merged list starts at dummy.next."),
        note: `The method returns ${list(ch(next.d))}. No node was copied: the merge only relinked the existing nodes.`,
        view: view({ l1, l2, tail, merged: new Set(["d"].concat(ids)), mergedVals: ch(next.d) || [] })
      });
    }
  });

  // ------------------------------------------------------------ floyd (LeetCode 141 and 142)
  W.engine("linked-list", "floyd", {
    title: "Floyd's cycle detection and where the cycle starts",
    code: `static ListNode detectCycle(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
        if (slow == fast) {
            ListNode p = head;
            while (p != slow) {
                p = p.next;
                slow = slow.next;
            }
            return p;
        }
    }
    return null;
}`,
    example: { list: [3, 2, 0, -4, 7, 9], pos: 2 },
    limits: { len: 10, abs: 999 },
    validate: input => {
      const n = input.list.length, pos = input.pos;
      if (pos !== -1 && (pos < 0 || pos >= n)) return { field: "pos", message: n ? `pos must be -1 (no cycle) or an index from 0 to ${n - 1}.` : "The list is empty, so pos must be -1." };
      return null;
    },
    run(input, S) {
      const vals = input.list, n = vals.length, pos = input.pos;
      const next = vals.map((_, i) => (i + 1 < n ? i + 1 : pos));
      const mu = pos, lambda = pos >= 0 ? n - pos : 0;
      const ix = p => (p < 0 ? null : p);
      let moves = 0, meet = null;
      const view = (st, o) => {
        o = o || {};
        const nodes = vals.map((v, i) => ({ id: i, x: i, y: 0, label: String(v), sub: `#${i}`, state: meet != null && i === meet ? "mark" : pos >= 0 && i >= pos ? "cycle" : "plain" }));
        const links = [], nulls = [];
        for (let i = 0; i < n; i++) {
          if (i + 1 < n) links.push({ from: i, to: i + 1 });
          else if (pos >= 0) links.push({ from: i, to: pos, route: "below", tone: "accent" });
          else { links.push({ from: i, to: "null" }); nulls.push({ id: "null", x: n, y: 0 }); }
        }
        const at = p => { if (p >= 0) return p; if (!nulls.length) nulls.push({ id: "null", x: n, y: 0 }); return "null"; };
        const ptrs = [{ name: "slow", at: at(st.slow), kind: "a" }];
        if (st.fast !== undefined) ptrs.push({ name: "fast", at: at(st.fast), kind: "b" });
        if (st.p !== undefined) ptrs.push({ name: "p", at: at(st.p), kind: "d" });
        const braces = [];
        if (pos > 0) braces.push({ from: 0, to: pos - 1, label: pos > 1 ? `μ = ${mu} before the cycle` : `μ = ${mu}` });   // a one-node brace has room for the short label only
        if (pos >= 0) braces.push({ from: pos, to: n - 1, label: `λ = ${lambda} in the cycle` });
        const facts = [["moves k", moves]];
        if (pos >= 0) facts.push(["μ (tail length)", mu], ["λ (cycle length)", lambda]);
        else facts.push(["cycle", "none: the last node points to null"]);
        if (meet != null) facts.push(["met at", `#${meet}`]);
        return {
          chain: { name: "list", caption: pos >= 0 ? `the last node links back to #${pos}` : "no cycle", nodes, nulls, links, pointers: ptrs, braces, emptyText: "The list is empty: head is null." },
          facts, callout: o.callout
        };
      };
      S.set({ invariant: "After k moves slow is k nodes from the head and fast 2k. Once both are in the cycle, the gap from fast forward to slow shrinks by one node per move, so they must meet. In phase 2, p (from the head) and slow (from the meeting point) are the same number of moves, μ, from the first node of the cycle." });
      const head = n ? 0 : -1;
      let slow = head, fast = head;
      S.step("Start both at the head", "ListNode slow = head, fast = head;", { slow: ix(slow), fast: ix(fast) }, {
        note: n ? (pos >= 0 ? `The cycle starts at #${pos}: μ = ${mu} nodes come before it and λ = ${lambda} nodes form it. The algorithm does not know these numbers; it finds the start with two pointers.` : "This list has no cycle: its last node points to null.") : "The list is empty, so fast is null and the loop never runs.",
        view: view({ slow, fast })
      });
      while (fast >= 0 && next[fast] >= 0) {
        const wraps = pos >= 0 && (fast === n - 1 || next[fast] === n - 1);
        slow = next[slow];
        fast = next[next[fast]];
        moves++;
        const met = slow === fast;
        if (met) meet = slow;
        S.step("Move slow 1 and fast 2", "fast = fast.next.next;", { slow: ix(slow), fast: ix(fast) }, {
          ask: indexAsk("slow moves 1 node and fast moves 2. Where does `fast` land?", fast, fast < 0 ? "fast.next was the last node, so fast.next.next is null: fast falls off the end." : `Two links on from where it was, following the arrows${wraps ? " (one of them is the last node's link back into the cycle)" : ""}: #${fast}.`),
          note: met ? `slow and fast are both on #${slow} after k = ${moves} ${moves === 1 ? "move" : "moves"}: they meet. slow has walked ${moves} nodes and fast ${2 * moves}.` : fast < 0 ? `fast has fallen off the end after ${moves} ${moves === 1 ? "move" : "moves"}.` : `After k = ${moves} ${moves === 1 ? "move" : "moves"}, slow is on #${slow} and fast on #${fast}.`,
          view: view({ slow, fast })
        });
        if (met) {
          let p = head;
          const off = ((moves - mu) % lambda + lambda) % lambda;
          S.step("Meet, then restart p at the head", "ListNode p = head;", { slow: ix(slow), fast: ix(fast), p: ix(p) }, {
            ask: ask.number(`slow and fast met on #${slow}, and p starts at the head. How many moves will p and slow make, one node at a time, before they stand on the same node?`, mu, `Exactly μ = ${mu}, the number of nodes before the cycle: see the proof below.`),
            note: `Phase 2. p starts at the head; slow stays where they met. Both now move one node at a time.`,
            view: view({ slow, fast, p }, { callout: { tone: "info", title: "Why μ moves:", text: `They met after k = ${moves} moves. Then fast had walked k = ${moves} nodes more than slow, all inside the cycle, so k is a whole number of laps: a multiple of λ = ${lambda}. slow is k − μ = ${moves - mu} nodes past the cycle's start${moves - mu >= lambda ? ` (${off} after the laps)` : ""}. After μ = ${mu} more moves it is k nodes past the start, a whole number of laps, so it is back on the start, #${pos}. p, starting μ nodes before the start, gets there after the same μ moves.` } })
          });
          while (p !== slow) {
            p = next[p];
            slow = next[slow];
            S.step("Walk p and slow together", ["slow = slow.next;", 2], { slow: ix(slow), fast: ix(fast), p: ix(p) }, {
              ask: ask.number("p and slow each move one node. Which index is `p` on now?", p, `p walks along the tail from the head, one node per move: #${p}.`),
              note: p === slow ? `p and slow are both on #${p}, the first node of the cycle.` : `p is on #${p} and slow on #${slow}.`,
              view: view({ slow, fast, p })
            });
          }
          S.step("Return the cycle start", "return p;", { slow: ix(slow), fast: ix(fast), p: ix(p) }, {
            ask: ask.number("`p == slow`, so the inner loop ends. Which index does `detectCycle` return?", p, `p stopped on #${p}: the node where the cycle starts, μ = ${mu} nodes from the head.`),
            note: `The cycle starts at #${p} (value ${vals[p]}). Phase 1 took ${moves} ${moves === 1 ? "move" : "moves"} and phase 2 took μ = ${mu}: O(n) time and O(1) extra memory.`,
            view: view({ slow, fast, p })
          });
          return;
        }
      }
      const endOpts = ["return null: there is no cycle", "return slow: the middle of the list"];
      S.step("Report no cycle", "return null;", { slow: ix(slow), fast: ix(fast) }, {
        ask: ask.choice(n ? "fast cannot take two more steps: it or the node after it is null. What does the method do?" : "head is null. What does the method do?", endOpts, endOpts[0], "A list with a cycle never ends, so fast reaching null proves there is no cycle."),
        note: "fast reached the end of the list, so there is no cycle and the method returns null.",
        view: view({ slow, fast })
      });
    }
  });

  // ------------------------------------------------------------ middle (LeetCode 876)
  W.engine("linked-list", "middle", {
    title: "The middle node with slow and fast pointers",
    code: `static ListNode middleNode(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
    }
    return slow;
}`,
    example: { list: [1, 2, 3, 4, 5, 6] },
    limits: { len: 10, abs: 999 },
    run(input, S) {
      const vals = input.list, n = vals.length;
      const next = vals.map((_, i) => (i + 1 < n ? i + 1 : -1));
      const ix = p => (p < 0 ? null : p);
      let moves = 0;
      const view = st => {
        const nodes = vals.map((v, i) => ({ id: i, x: i, y: 0, label: String(v), sub: `#${i}`, state: st.done && i === st.slow ? "mark" : "plain" }));
        const links = vals.map((_, i) => ({ from: i, to: i + 1 < n ? i + 1 : "null" }));
        const nulls = [{ id: "null", x: n, y: 0 }];
        const at = p => (p >= 0 ? p : "null");
        return {
          chain: { name: "list", caption: "#i is each node's position", nodes, nulls, links, pointers: [{ name: "slow", at: at(st.slow), kind: "a" }, { name: "fast", at: at(st.fast), kind: "b" }] },
          facts: [["n", n], ["moves", moves], ["slow walked", `${moves} ${moves === 1 ? "node" : "nodes"}`], ["fast walked", `${2 * moves} nodes`]]
        };
      };
      S.set({ invariant: "After k moves slow is on #k and fast on #2k (or null past the end). The loop stops when fast cannot take two more steps, which happens when 2k >= n − 1, so slow ends on #⌊n / 2⌋: the middle, or the second of the two middles when n is even." });
      const head = n ? 0 : -1;
      let slow = head, fast = head;
      S.step("Start both at the head", "ListNode slow = head, fast = head;", { slow: ix(slow), fast: ix(fast) }, {
        note: n ? `Both pointers start on #0. fast moves twice as fast, so when it reaches the end, slow is halfway.` : "The list is empty: both pointers are null.",
        view: view({ slow, fast })
      });
      const opts = ["yes: `fast` and `fast.next` are not null, so the loop runs", "no: the loop ends and `slow` is returned"];
      const condWhy = () => (fast < 0 ? "fast is null." : next[fast] < 0 ? `fast is on #${fast}, the last node, so fast.next is null.` : `fast is on #${fast} and fast.next on #${next[fast]}: two more steps are possible.`);
      while (fast >= 0 && next[fast] >= 0) {
        S.step("Check the loop condition", "while (fast != null && fast.next != null) {", { slow: ix(slow), fast: ix(fast) }, {
          ask: ask.choice("Does the loop run again?", opts, opts[0], condWhy()),
          note: `fast on #${fast} can still take two steps.`,
          view: view({ slow, fast })
        });
        slow = next[slow];
        fast = next[next[fast]];
        moves++;
        S.step("Move slow 1 and fast 2", "fast = fast.next.next;", { slow: ix(slow), fast: ix(fast) }, {
          ask: indexAsk("slow moves 1 node and fast moves 2. Where is `fast` now?", fast, fast < 0 ? `fast was on #${2 * moves - 2}; two steps on is past the last node: null.` : `Two steps on: #${fast}.`),
          note: `slow on #${slow}, fast on ${fast < 0 ? "null" : "#" + fast}.`,
          view: view({ slow, fast })
        });
      }
      S.step("Check the loop condition", "return slow;", { slow: ix(slow), fast: ix(fast) }, {
        ask: ask.choice("Does the loop run again?", opts, opts[1], condWhy()),
        note: n ? `The method returns slow, #${slow} (value ${vals[slow]}). With n = ${n}, ${n % 2 ? "that is the exact middle" : `there are two middles, #${n / 2 - 1} and #${n / 2}, and this loop gives the second`}.` : "The list is empty, so the method returns null.",
        view: view({ slow, fast, done: true })
      });
    }
  });

  // ------------------------------------------------------------ remove-nth (LeetCode 19)
  W.engine("linked-list", "remove-nth", {
    title: "Removing the nth node from the end with a gap of n",
    code: `static ListNode removeNthFromEnd(ListNode head, int n) {
    ListNode dummy = new ListNode(0, head);
    ListNode lead = dummy, trail = dummy;
    for (int i = 0; i < n; i++) {
        lead = lead.next;
    }
    while (lead.next != null) {
        lead = lead.next;
        trail = trail.next;
    }
    trail.next = trail.next.next;
    return dummy.next;
}`,
    example: { list: [1, 2, 3, 4, 5], n: 2 },
    limits: { len: 9, abs: 999 },
    validate: input => {
      const L = input.list.length;
      if (!L) return { field: "list", message: "list needs at least one node." };
      if (input.n < 1 || input.n > L) return { field: "n", message: `n must be from 1 to ${L} (the length of the list).` };
      return null;
    },
    run(input, S) {
      const vals = input.list, L = vals.length, N = input.n;
      // index -1 is the dummy; nodes 0..L-1; next[] uses -2 for null
      const nxt = new Map([[-1, 0]]);
      vals.forEach((_, i) => nxt.set(i, i + 1 < L ? i + 1 : -2));
      const ref = p => (p === -1 ? "dummy" : p === -2 ? null : p);
      const chain = () => { const out = []; for (let q = nxt.get(-1); q !== -2; q = nxt.get(q)) out.push(vals[q]); return out.length ? out : null; };
      let removed = null;
      const view = (st, o) => {
        o = o || {};
        const nodes = [{ id: -1, x: 0, y: 0, label: "0", sub: "dummy", state: "dummy" }].concat(vals.map((v, i) => ({ id: i, x: i + 1, y: 0, label: String(v), sub: `#${i}`, state: i === removed ? "removed" : i === o.target ? "mark" : "plain" })));
        const links = [];
        for (const [from, to] of nxt) {
          const skip = to >= 0 && to - from > 1;
          links.push({ from, to: to === -2 ? "null" : to, route: skip ? "below" : "auto", tone: skip ? "accent" : "", dashed: from === removed });
        }
        const ptrs = [{ name: "trail", at: st.trail, kind: "a" }, { name: "lead", at: st.lead, kind: "b" }];
        const braces = [];
        if (st.lead !== st.trail && st.lead >= 0) braces.push({ from: st.trail + 1, to: st.lead + 1, label: `gap: lead is ${st.lead - st.trail} ahead` });
        return {
          chain: { name: "list", caption: "dummy sits before #0, so removing the head needs no special case", nodes, nulls: [{ id: "null", x: L + 1, y: 0 }], links, pointers: ptrs, braces },
          facts: [["n", N], ["length", L], ["target", `#${L - N} (value ${vals[L - N]})`]]
        };
      };
      S.set({ invariant: "After the first loop, lead is exactly n nodes ahead of trail, and the second loop keeps that gap. When lead is on the last node, trail is n + 1 nodes from the end: just before the node to remove." });
      let lead = -1, trail = -1;
      S.step("Start both at the dummy", "ListNode lead = dummy, trail = dummy;", { n: N, lead: ref(lead), trail: ref(trail) }, {
        note: `dummy is a node in front of head. The node to remove is the ${N === 1 ? "last" : `${N}th from the end`}, #${L - N}.`,
        view: view({ lead, trail })
      });
      for (let i = 0; i < N; i++) {
        lead = nxt.get(lead);
        S.step("Open a gap of n nodes", ["lead = lead.next;", 1], { n: N, i, lead: ref(lead), trail: ref(trail) }, {
          ask: ask.number(`i = ${i}: \`lead = lead.next;\` runs. Which index is \`lead\` on now?`, lead, `lead started on the dummy, before #0, and has moved ${i + 1} ${i ? "nodes" : "node"}: #${lead}.`),
          note: `lead is ${i + 1} ${i ? "nodes" : "node"} ahead of trail.`,
          view: view({ lead, trail })
        });
      }
      while (nxt.get(lead) !== -2) {
        lead = nxt.get(lead);
        trail = nxt.get(trail);
        S.step("Walk until lead is the last node", "trail = trail.next;", { n: N, lead: ref(lead), trail: ref(trail) }, {
          ask: ask.number("lead and trail each move one node. Which index is `trail` on now?", trail, `trail follows lead at the same distance, ${N}: #${trail}.`),
          note: nxt.get(lead) === -2 ? `lead is on the last node, so trail, ${N} behind, is just before the target.` : `lead on #${lead}, trail on #${trail}.`,
          view: view({ lead, trail }, { target: L - N })
        });
      }
      const target = nxt.get(trail);
      nxt.set(trail, nxt.get(target));
      removed = target;
      S.step("Unlink the target", "trail.next = trail.next.next;", { n: N, lead: ref(lead), trail: ref(trail), list: chain() }, {
        ask: ask.number("`trail.next = trail.next.next;` runs. Which value is removed from the list?", vals[target], `trail.next was #${target}, holding ${vals[target]}; now trail skips over it.`),
        note: `#${target} (value ${vals[target]}) is no longer reachable from dummy. Its own next link still exists, drawn dashed, but nothing points to it.`,
        view: view({ lead, trail })
      });
      const res = chain();
      S.step("Return the new head", "return dummy.next;", { n: N, lead: ref(lead), trail: ref(trail), returns: res }, {
        ask: ask.text("Which value is first in the list that the method returns? Type it, or null if the list is empty.", res ? String(res[0]) : "null", target === 0 ? (res ? "The old head was removed, so dummy.next is the node after it: returning head would be wrong here." : "The only node was removed, so dummy.next is null.") : "dummy.next is the first real node; it is still the old head.", { accept: res ? [] : ["none"] }),
        note: `The method returns ${list(res)}.${target === 0 ? " Returning head instead of dummy.next would bring back the removed node." : ""}`,
        view: view({ lead, trail })
      });
    }
  });

  // ------------------------------------------------------------ lru (LeetCode 146)
  // A doubly linked list with two sentinels beside its map: next links are drawn above the centre
  // line and prev links below it (the chain part's shift), the map is a table beside the list
  // (view.side), and the node a step touches is marked.
  const LRU_OP = /^(put -?\d{1,2} -?\d{1,3}|get -?\d{1,2})$/;
  W.engine("linked-list", "lru", {
    title: "An LRU cache: a hash map and a doubly linked list with sentinels",
    code: `class LRUCache {
    private static final class Node {
        int key, value;
        Node prev, next;
        Node(int key, int value) {
            this.key = key;
            this.value = value;
        }
    }

    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0);

    public LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    public int get(int key) {
        Node node = map.get(key);
        if (node == null) {
            return -1;
        }
        unlink(node);
        pushFront(node);
        return node.value;
    }

    public void put(int key, int value) {
        Node node = map.get(key);
        if (node != null) {
            node.value = value;
            unlink(node);
            pushFront(node);
            return;
        }
        if (map.size() == capacity) {
            Node lru = tail.prev;
            unlink(lru);
            map.remove(lru.key);
        }
        Node fresh = new Node(key, value);
        map.put(key, fresh);
        pushFront(fresh);
    }

    private void unlink(Node node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    private void pushFront(Node node) {
        node.next = head.next;
        node.prev = head;
        head.next.prev = node;
        head.next = node;
    }
}`,
    example: { capacity: 2, ops: ["put 1 10", "put 2 20", "get 1", "put 3 30", "get 2", "put 1 15", "get 3", "get 1"] },
    limits: { len: 12, str: 12, abs: 99 },
    validate: input => {
      if (input.capacity < 1 || input.capacity > 5) return { field: "capacity", message: "capacity must be from 1 to 5, so that the list fits on the screen." };
      if (!input.ops.length) return { field: "ops", message: "ops needs at least one operation, for example ['put 1 10', 'get 1']." };
      for (let i = 0; i < input.ops.length; i++) if (!LRU_OP.test(input.ops[i])) return { field: "ops", message: `ops[${i}] = "${input.ops[i]}": write "put 1 10" (a key from -99 to 99 and a value from -999 to 999) or "get 1", with single spaces.` };
      return null;
    },
    run(input, S) {
      const cap = input.capacity, ops = input.ops;
      const head = { key: 0, value: 0, prev: null, next: null }, tail = { key: 0, value: 0, prev: null, next: null };
      head.next = tail;
      tail.prev = head;
      const map = new Map();
      const unlink = node => { node.prev.next = node.next; node.next.prev = node.prev; };
      const pushFront = node => { node.next = head.next; node.prev = head; head.next.prev = node; head.next = node; };
      const order = () => { const out = []; for (let p = head.next; p !== tail; p = p.next) out.push(p); return out; };
      const keys = () => order().map(nd => nd.key);
      const values = () => W.enc.map(new Map(Array.from(map.entries()).map(([k, nd]) => [k, nd.value])));
      const label = nd => `${nd.key}=${nd.value}`;
      let cur = -1;
      const view = o => {
        o = o || {};
        const list = order();
        const ids = ["head"].concat(list.map(nd => "k" + nd.key), ["tail"]);
        const nodes = [{ id: "head", x: 0, y: 0, label: "head", sub: "sentinel", state: "dummy" }]
          .concat(list.map((nd, i) => ({ id: "k" + nd.key, x: i + 1, y: 0, label: label(nd), sub: `#${i}`, state: nd.key === o.touched ? "active" : "plain" })))
          .concat([{ id: "tail", x: list.length + 1, y: 0, label: "tail", sub: "sentinel", state: "dummy" }]);
        if (o.evicted) nodes.push({ id: "gone", x: list.length + 1, y: 1, label: label(o.evicted), sub: "evicted", state: "removed" });
        const links = [];
        for (let i = 0; i + 1 < ids.length; i++) {
          links.push({ from: ids[i], to: ids[i + 1], shift: -0.42 });
          links.push({ from: ids[i + 1], to: ids[i], shift: 0.42, tone: "accent" });
        }
        const rows = values().$map;
        const marks = {};
        rows.forEach(([k], i) => { if (k === o.key) marks[i] = { text: o.tag || "this op", tone: o.tone || "accent" }; });
        return {
          side: true,
          chain: { name: "list", caption: "key=value, most recently used first; upper arrows: next, lower arrows (accent): prev", nodes, links, pointers: [{ name: "head.next", at: ids[1], kind: "a" }, { name: "tail.prev", at: ids[ids.length - 2], kind: "b" }], emptyText: "The list is empty." },
          table: { caption: "map: each key and its node (shown by the node's value)", head: ["key", "node value"], rows, marks, emptyText: "empty" },
          list: { caption: "ops", items: ops.map((op, i) => ({ text: `\`${op}\``, tone: i === cur ? "accent" : "", mark: i === cur ? "now" : i < cur ? "done" : "" })) },
          facts: [["capacity", cap], ["cached", map.size], ["returns", o.returns == null ? "-" : num(o.returns)]]
        };
      };
      const PUT = ["update its value and move its node to the front", "add a new node at the front", "evict the least recently used key, then add a new node at the front"];
      S.set({ invariant: "map holds exactly the cached keys, each with its node. The list runs from the most recently used key (head.next) to the least recently used (tail.prev). The sentinels mean that unlink and pushFront never meet null, and each operation is O(1)." });
      S.step("Create the cache with two sentinels", "tail.prev = head;", { capacity: cap, list: [], map: values() }, {
        note: `capacity = ${cap}. head and tail hold no key: between them the list is empty. Because they are always there, every real node has a prev and a next, so no operation needs a null check.`,
        view: view({})
      });
      ops.forEach((op, idx) => {
        cur = idx;
        const parts = op.split(" ");
        const key = Number(parts[1]);
        if (parts[0] === "get") {
          const node = map.get(key) || null;
          const prompt = `\`get(${key})\` runs. What does it return? Type −1 if ${key} is not cached.`;
          if (!node) {
            S.step("Get: look up, then move to the front", "return -1;", { op, key, list: keys(), map: values(), returns: -1 }, {
              ask: ask.number(prompt, -1, `${key} is not a key of map, so get returns −1, and the list does not change.`),
              note: `${key} is not cached: get returns −1 in O(1), and the order stays as it was.`,
              view: view({ returns: -1 })
            });
            return;
          }
          unlink(node);
          pushFront(node);
          S.step("Get: look up, then move to the front", "return node.value;", { op, key, list: keys(), map: values(), returns: node.value }, {
            ask: ask.number(prompt, node.value, `map gives ${key}'s node in O(1), and it holds ${node.value}.`),
            note: `get returns ${node.value}. Reading ${key} makes it the most recently used key, so its node is unlinked and pushed to the front: the list is now ${keys().join(", ")}.`,
            view: view({ touched: key, key, tag: "read", tone: "ok", returns: node.value })
          });
          return;
        }
        const value = Number(parts[2]);
        const prompt = `\`put(${key}, ${value})\` runs, and the cache holds ${map.size} of ${cap} ${cap === 1 ? "key" : "keys"}: ${map.size ? keys().join(", ") : "none"}. What does put do?`;
        const node = map.get(key) || null;
        if (node) {
          node.value = value;
          unlink(node);
          pushFront(node);
          S.step("Put: update, or evict and insert", "return;", { op, key, list: keys(), map: values() }, {
            ask: ask.choice(prompt, PUT, PUT[0], `${key} is cached already, so put changes the value in its node and moves the node to the front. No key is added, so nothing is evicted.`),
            note: `${key} now holds ${value} and is the most recently used key: ${keys().join(", ")}.`,
            view: view({ touched: key, key, tag: "updated" })
          });
          return;
        }
        let evicted = null;
        if (map.size === cap) {
          const lru = tail.prev;
          unlink(lru);
          map.delete(lru.key);
          evicted = lru;
          S.step("Put: update, or evict and insert", "map.remove(lru.key);", { op, key, evicted: lru.key, list: keys(), map: values() }, {
            ask: ask.choice(prompt, PUT, PUT[2], `${key} is new and the cache is full, so the least recently used key goes first: tail.prev is ${lru.key}. Its node is unlinked, and map.remove(lru.key) needs the key stored in the node, which is why each node keeps its key.`),
            note: `${lru.key} is evicted: its node is out of the list and its key out of the map.`,
            view: view({ evicted: { key: lru.key, value: lru.value } })
          });
        }
        const fresh = { key, value, prev: null, next: null };
        map.set(key, fresh);
        pushFront(fresh);
        const last = tail.prev;
        S.step("Put: update, or evict and insert", "pushFront(fresh);", { op, key, list: keys(), map: values() }, {
          ask: evicted ? ask.number(`${evicted.key} is gone, and a new node for ${key} goes to the front. Which key is now the least recently used, at tail.prev?`, last.key, `The order is ${keys().join(", ")}, most recent first, so tail.prev is ${last.key}.`)
            : ask.choice(prompt, PUT, PUT[1], `${key} is new, and the cache has room (${map.size - 1} of ${cap}), so a new node is put in the map and pushed to the front.`),
          note: `${key} = ${value} is the most recently used key: ${keys().join(", ")}.`,
          view: view({ touched: key, key, tag: "new" })
        });
      });
    }
  });
})();
