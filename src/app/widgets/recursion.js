/* recursion.js · the "Recursion viewer" family: Fibonacci, climbing stairs and grid paths with a
 * memo toggle, fast exponentiation, merge sort, subsets and permutations. Every view shows the
 * call stack with each frame's locals (top first), the recursion tree (calls laid out by depth,
 * return values written under the calls that produced them) and the shared state (memo, arrays,
 * paths). With the memo off, calls that repeat finished work are marked "repeat" and their
 * subtrees hatched; with it on, memo hits are marked and the subtrees they cut off are drawn
 * dashed, in the same places, so the two traces of one input line up.
 *
 * This file also defines the shared part W.parts.tree (heap.js uses it, and so can the tree,
 * trie and range families): a rooted tree with stable positions, see docs/WIDGETS.md §13.
 *
 * Each engine records the steps of the Java method in practice/widgets/recursion/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). The variable "stack" is the call stack,
 * bottom first, exactly as the mirror's hidden frames list records it. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, idiv } = W;
  const { esc, num, fmt, rich } = W._h;

  // ================================================================ shared part: tree
  /**
   * Lays out a forest: nodes [{ id, parent }] in child order → { pos: Map(id → { x, y }), cols, rows }.
   * Subtrees are packed as closely as their contours allow (one column between neighbours on the
   * same level) and each parent sits midway over its first and last child.
   */
  function layoutTree(nodes) {
    const kids = new Map(), roots = [];
    for (const nd of nodes) kids.set(nd.id, []);
    for (const nd of nodes) {
      if (nd.parent == null || !kids.has(nd.parent)) roots.push(nd.id);
      else kids.get(nd.parent).push(nd.id);
    }
    function lay(id) {
      const ks = kids.get(id);
      if (!ks.length) return { rel: [[id, 0]], l: [0], r: [0] };
      const subs = ks.map(lay);
      const accL = subs[0].l.slice(), accR = subs[0].r.slice(), offs = [0];
      for (let i = 1; i < subs.length; i++) {
        const s = subs[i];
        let shift = -Infinity;
        for (let d = 0; d < Math.min(accR.length, s.l.length); d++) shift = Math.max(shift, accR[d] + 1 - s.l[d]);
        offs.push(shift);
        for (let d = 0; d < s.l.length; d++) {
          if (d < accL.length) { accL[d] = Math.min(accL[d], s.l[d] + shift); accR[d] = Math.max(accR[d], s.r[d] + shift); }
          else { accL.push(s.l[d] + shift); accR.push(s.r[d] + shift); }
        }
      }
      const c = (offs[0] + offs[offs.length - 1]) / 2;
      const rel = [[id, 0]];
      subs.forEach((s, i) => { for (const [k, v] of s.rel) rel.push([k, v + offs[i] - c]); });
      return { rel, l: [0].concat(accL.map(v => v - c)), r: [0].concat(accR.map(v => v - c)) };
    }
    const pos = new Map();
    let base = 0, rows = 1;
    const depth = id => { let d = 0; let p = nodes.find(n => n.id === id); while (p && p.parent != null && kids.has(p.parent)) { d++; const pid = p.parent; p = nodes.find(n => n.id === pid); } return d; };
    for (const r of roots) {
      const t = lay(r);
      const min = Math.min(...t.l);
      for (const [k, v] of t.rel) pos.set(k, { x: v - min + base });
      base += Math.max(...t.r) - min + 1;
    }
    for (const nd of nodes) { const d = depth(nd.id); pos.get(nd.id).y = d; rows = Math.max(rows, d + 1); }
    return { pos, cols: Math.max(1, base), rows };
  }
  W.layoutTree = layoutTree;

  const TREE_STATES = { plain: 1, active: 1, waiting: 1, done: 1, memo: 1, repeat: 1, redundant: 1, skipped: 1, sift: 1, swap: 1, removed: 1, child: 1, mark: 1 };
  /**
   * tree(spec, ctx) → a rooted tree drawn by depth, children left to right. spec: { name, caption,
   * nodes: [{ id, parent, label, sub, state, tag }], legend: [[state, text]], emptyText, slot, level }.
   * Hidden nodes (state "hidden") still take part in the layout, so nodes keep their places while a
   * trace reveals them. States: plain, active, waiting, done, memo, repeat, redundant, skipped,
   * sift, swap, child, removed, mark; each has a border style or pattern as well as a colour, and
   * tag and sub carry the words. Nodes that appear since ctx.from fade in (not under reduced motion).
   */
  W.parts.tree = function (sp, ctx) {
    ctx = ctx || {};
    const nodes = sp.nodes || [];
    const name = sp.name || "";
    const head = name || sp.caption ? `<p class="wg-strip-name">${esc(name)}${sp.caption ? ` <span class="wg-strip-cap">${rich(sp.caption)}</span>` : ""}</p>` : "";
    const shown = nodes.filter(n => n.state !== "hidden");
    if (!shown.length) return `<div class="wg-tree is-empty" data-tree="${esc(name)}">${head}<p class="wg-empty">${esc(sp.emptyText || "No calls yet.")}</p></div>`;
    const { pos, cols, rows } = layoutTree(nodes);
    let chars = 2;
    for (const n of nodes) chars = Math.max(chars, String(n.label).length, String(n.sub || "").length * 0.85);
    const slot = Math.max(sp.slot || 3, Math.round((chars * 0.5 + 1.1) * 100) / 100);
    const level = sp.level || 3.9, top = 1.15, nodeH = 2.35;
    const W_ = cols * slot, H_ = rows * level + top - (level - nodeH) + 0.3;
    const cx = id => (pos.get(id).x + 0.5) * slot, cy = id => pos.get(id).y * level + top + nodeH / 2;
    const fromTree = ctx.from && ctx.from.view && ctx.from.view.tree;
    const before = new Set(fromTree ? (fromTree.nodes || []).filter(n => n.state !== "hidden").map(n => n.id) : []);
    const byId = new Map(nodes.map(n => [n.id, n]));
    const s10 = v => (Math.round(v * 100) / 10).toFixed(1);
    let edges = "";
    for (const n of shown) {
      const p = n.parent != null ? byId.get(n.parent) : null;
      if (!p || p.state === "hidden") continue;
      const cls = n.state === "skipped" ? " is-skipped" : n.state === "active" || n.state === "waiting" ? " is-path" : n.state === "repeat" || n.state === "redundant" ? " is-repeat" : "";
      edges += `<line class="wg-tedge${cls}" x1="${s10(cx(p.id))}" y1="${s10(cy(p.id))}" x2="${s10(cx(n.id))}" y2="${s10(cy(n.id))}"/>`;
    }
    const boxW = Math.max(2.4, slot - 0.45);
    const focus = sp.focus != null ? sp.focus : (shown.find(n => n.state === "active" || n.state === "sift") || {}).id;
    let boxes = "";
    for (const n of shown) {
      const st = TREE_STATES[n.state] ? n.state : "plain";
      const anim = !ctx.reduced && ctx.from && fromTree && !before.has(n.id) ? " is-new" : "";
      boxes += `<span class="wg-tnode st-${st}${anim}"${n.id === focus ? " data-focus" : ""} style="left:${(cx(n.id) - boxW / 2).toFixed(2)}rem;top:${(cy(n.id) - nodeH / 2).toFixed(2)}rem;width:${boxW.toFixed(2)}rem">` +
        `${n.tag ? `<span class="wg-tnode-tag">${esc(n.tag)}</span>` : ""}<span class="wg-tnode-label">${esc(n.label)}</span>` +
        `<span class="wg-tnode-sub">${esc(n.sub == null ? "" : n.sub)}</span></span>`;
    }
    if (focus != null) scrollToFocus();
    const legend = (sp.legend || []).length ? `<ul class="wg-tree-legend">${sp.legend.map(([st, text]) => `<li><span class="wg-tswatch st-${esc(st)}" aria-hidden="true"></span>${rich(text)}</li>`).join("")}</ul>` : "";
    return `<div class="wg-tree" data-tree="${esc(name)}">${head}<div class="wg-scroll" data-wg-scroll="${esc(name || "tree")}"><div class="wg-tree-canvas" style="width:${W_.toFixed(2)}rem;height:${H_.toFixed(2)}rem">` +
      `<svg class="wg-tree-edges" viewBox="0 0 ${s10(W_)} ${s10(H_)}" width="100%" height="100%" aria-hidden="true" focusable="false">${edges}</svg>${boxes}</div></div>${legend}</div>`;
  };
  /**
   * After the framework has put a freshly rendered tree on the page, scroll each tree that is
   * wider than its box so that its focused node (the running call, the moving value) is in view.
   * Runs once per render, in a microtask, and only touches trees not yet scrolled.
   */
  let scrollQueued = false;
  function scrollToFocus() {
    if (scrollQueued || typeof document === "undefined" || typeof queueMicrotask !== "function") return;
    scrollQueued = true;
    queueMicrotask(() => {
      scrollQueued = false;
      for (const box of document.querySelectorAll(".wg-tree > .wg-scroll:not([data-scrolled])")) {
        box.setAttribute("data-scrolled", "");
        const node = box.querySelector("[data-focus]");
        if (!node || box.scrollWidth <= box.clientWidth + 1) continue;
        const left = node.offsetLeft + node.offsetWidth / 2 - box.clientWidth / 2;
        box.scrollLeft = Math.max(0, Math.min(left, box.scrollWidth - box.clientWidth));
      }
    });
  }
  /** A plain-text summary of a tree spec, for screen readers. */
  W.parts.describeTree = function (sp) {
    const shown = (sp.nodes || []).filter(n => n.state !== "hidden");
    if (!shown.length) return `${sp.name || "Tree"}: empty`;
    const word = { active: "running", waiting: "waiting", done: "returned", memo: "memo hit", repeat: "repeat", redundant: "repeated work", skipped: "skipped by the memo", sift: "moving", swap: "swapped", child: "compared", removed: "removed", mark: "marked" };
    return `${sp.name || "Tree"}: ` + shown.map(n => `${n.label}${n.sub ? " " + n.sub : ""}${word[n.state] ? " (" + word[n.state] + ")" : ""}`).join(", ");
  };

  // ================================================================ the call tracer
  /**
   * Runs a recursive JavaScript transcription twice: a dry run that only builds the call tree
   * (with the memo off, so every possible call is in it), then the live run that records steps.
   * The live run maps each call onto the dry tree by position (the kth call a frame makes is its
   * kth child), so calls that a memo skips keep their places and can be drawn as skipped.
   */
  function dryTree(body) {
    const nodes = [], open = [];
    const T = {
      dry: true,
      enter(label, o) {
        const id = nodes.length, parent = open.length ? open[open.length - 1] : null;
        nodes.push({ id, parent, label, short: (o && o.short) || label, kids: [], tree: !(o && o.driver) });
        if (parent != null) nodes[parent].kids.push(id);
        open.push(id);
      },
      leave() { open.pop(); },
      step() {},
      top: null, parent: null, depth: 0, frames: []
    };
    body(T);
    // drivers (sortArray, fibonacci, …) are frames but not tree nodes: lift their children
    const keep = nodes.filter(n => n.tree);
    const up = id => { let p = nodes[id].parent; while (p != null && !nodes[p].tree) p = nodes[p].parent; return p; };
    return keep.map(n => ({ id: n.id, parent: up(n.id), label: n.label, short: n.short, kids: n.kids.filter(k => nodes[k].tree) }));
  }

  function liveTracer(S, full, cfg) {
    const byId = new Map(full.map(n => [n.id, n]));
    const roots = full.filter(n => n.parent == null).map(n => n.id);
    const info = new Map(full.map(n => [n.id, { st: "hidden", value: null, tag: "", flag: "" }]));
    const frames = [];                       // { label, node, vars, at, calls, driver }
    const done = new Map();                  // label → value of a finished, non-leaf call
    let rootCalls = 0, calls = 0, maxDepth = 0, hits = 0, repeats = 0;
    const subtree = id => { let c = 1; for (const k of byId.get(id).kids) c += subtree(k); return c; };
    const each = (id, f) => { for (const k of byId.get(id).kids) { f(k); each(k, f); } };
    const T = {
      dry: false,
      frames,
      get top() { return frames[frames.length - 1] || null; },
      get parent() { for (let i = frames.length - 2; i >= 0; i--) if (!frames[i].driver) return frames[i]; return null; },
      get depth() { return frames.length; },
      stats: () => ({ calls, maxDepth, hits, repeats, total: full.length }),
      labels: () => frames.map(f => f.label),
      /** A call starts: push its frame. o: { short, driver, at (the caller's waiting line) }. */
      enter(label, o) {
        o = o || {};
        const caller = frames[frames.length - 1] || null;
        if (caller && o.at) caller.at = o.at;
        let node = null;
        if (!o.driver) {
          let p = null;
          for (let i = frames.length - 1; i >= 0; i--) if (frames[i].node != null) { p = frames[i]; break; }
          node = p ? byId.get(p.node).kids[p.calls++] : roots[rootCalls++];
          if (node == null) throw new Error(`the live run made a call (${label}) that the dry run did not`);
          calls++;
          const nd = info.get(node);
          nd.st = "active";
          const parentFlag = p ? info.get(p.node).flag : "";
          if (parentFlag) nd.flag = "redundant";
          else if (cfg.repeats && byId.get(node).kids.length && done.has(label)) { nd.flag = "repeat"; repeats++; }
        }
        frames.push({ label, node, vars: {}, at: "", calls: 0, driver: !!o.driver });
        maxDepth = Math.max(maxDepth, frames.filter(f => !f.driver).length);
        return node;
      },
      /** The top call returns value (kind "memo" marks a memo hit and skips its dry subtree). */
      leave(value, kind) {
        const f = frames.pop();
        if (f && f.node != null) {
          const nd = info.get(f.node);
          nd.st = kind === "memo" ? "memo" : "done";
          nd.value = value;
          if (kind === "memo") { hits++; each(f.node, k => { info.get(k).st = "skipped"; }); }
          if (byId.get(f.node).kids.length && kind !== "memo") done.set(f.label, value);
        }
        return f;
      },
      /** Is the call with this label a repeat of finished work (memo off)? */
      isRepeat: node => node != null && info.get(node).flag === "repeat",
      saved: node => (node == null ? 0 : subtree(node) - 1),
      /** Records one step: vars plus "stack"; the view is built by cfg.view(T, o). */
      step(subgoal, where, vars, o) {
        o = o || {};
        const top = frames[frames.length - 1];
        if (top) top.vars = Object.assign({}, vars);
        const v = Object.assign({}, vars, { stack: T.labels() });
        return S.step(subgoal, where, v, { ask: o.ask, note: o.note, mark: o.mark, invariant: o.invariant, view: cfg.view(T, o) });
      },
      /** The tree spec at this moment. */
      tree(o) {
        o = o || {};
        const open = new Set(frames.filter(f => f.node != null).map(f => f.node));
        const topNode = (frames.slice().reverse().find(f => f.node != null) || {}).node;
        const hitSkips = new Set();
        if (o.hit && topNode != null) each(topNode, k => hitSkips.add(k));
        return {
          name: cfg.treeName || "Recursion tree",
          caption: cfg.treeCaption || "",
          slot: cfg.slot,
          nodes: full.map(n => {
            const nd = info.get(n.id);
            let st = nd.st;
            if (st === "active" && n.id !== topNode) st = "waiting";
            if (open.has(n.id) && n.id !== topNode) st = "waiting";
            let tag = "", sub = "";
            if (st === "active") tag = "running";
            if (st === "done" || st === "memo") sub = cfg.valueText ? cfg.valueText(nd.value, n) : "= " + fmt(nd.value);
            if (st === "waiting") sub = "waiting";
            if (st === "memo") tag = "memo";
            if (n.id === topNode && o.ret) sub = cfg.valueText ? cfg.valueText(o.ret.value, n) : "= " + fmt(o.ret.value);
            if (n.id === topNode && o.hit) tag = "memo";
            if (hitSkips.has(n.id)) st = "skipped";
            if (st === "skipped") sub = "skipped";
            let shown = st;
            if (nd.flag === "repeat" && st !== "hidden") { shown = st === "active" ? "active" : "repeat"; tag = "repeat"; }
            else if (nd.flag === "redundant" && st !== "hidden" && st !== "active") shown = "redundant";
            if (o.mark === n.id && st !== "hidden") tag = o.markTag || tag;
            return { id: n.id, parent: n.parent, label: n.short, sub, state: shown, tag };
          }),
          legend: cfg.legend
        };
      },
      /** Frames for the stack panel, top first. */
      stackView() {
        return frames.slice().reverse().map((f, i) => ({ label: f.label, vars: cfg.frameText ? cfg.frameText(f.vars, f) : "", top: i === 0, at: i === 0 ? "" : f.at }));
      }
    };
    return T;
  }

  function frameList(list) {
    if (!list || !list.length) return "";
    return `<div class="rc-stack"><p class="wg-strip-name">Call stack <span class="wg-strip-cap">top first</span></p><ol class="rc-frames">${list.map(f =>
      `<li class="rc-frame${f.top ? " is-top" : ""}"><p class="rc-frame-head"><code class="rc-frame-call">${esc(f.label)}</code><span class="rc-frame-state">${f.top ? "running" : "waiting"}</span></p>${f.vars ? `<p class="rc-frame-vars"><code>${esc(f.vars)}</code></p>` : ""}${f.at ? `<p class="rc-frame-at">at <code>${esc(f.at)}</code></p>` : ""}</li>`).join("")}</ol></div>`;
  }

  /** view.board (n-queens): a matrix spec drawn beside the call stack, the tree below them. */
  const boardOf = step => (step && step.view && step.view.board) || null;
  function boardHTML(v, ctx) {
    const b = Object.assign({}, v.board, { prev: boardOf(ctx.prev), from: boardOf(ctx.from) });
    return `<div class="rc-main rc-board">${W.parts.matrix(b, ctx)}${frameList(v.frames)}</div>${v.tree ? W.parts.tree(v.tree, ctx) : ""}`;
  }

  W.renderer("recursion", {
    render(step, ctx) {
      const v = step.view || {};
      const rest = { strips: v.strips, table: v.table, facts: v.facts, list: v.list, callout: v.callout };
      if (v.board && W.parts.matrix) return `<div class="rc">${boardHTML(v, ctx)}${W.parts.view(rest, ctx)}</div>`;
      return `<div class="rc">${v.tree || v.frames ? `<div class="rc-main">${v.tree ? W.parts.tree(v.tree, ctx) : ""}${frameList(v.frames)}</div>` : ""}${W.parts.view(rest, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = [];
      if (v.board && W.parts.describeMatrix) out.push(W.parts.describeMatrix(v.board));
      if (v.frames && v.frames.length) out.push("Call stack, top first: " + v.frames.map(f => f.label + (f.vars ? " (" + f.vars + ")" : "")).join("; "));
      if (v.tree) out.push(W.parts.describeTree(v.tree));
      const rest = W.parts.describe({ strips: v.strips, table: v.table, facts: v.facts, list: v.list, callout: v.callout });
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ") + ".";
    }
  });

  // ================================================================ helpers
  const list = a => "[" + a.map(x => (typeof x === "number" ? String(x) : Array.isArray(x) ? list(x) : String(x))).join(", ") + "]";
  const varsText = (vars, names) => names.filter(k => vars[k] !== undefined).map(k => `${k} = ${fmt(vars[k])}`).join(", ");
  const plural = W._h.plural;
  /** A double for prose: at most 6 significant digits, Unicode minus. */
  const dnum = v => num(Number(Number(v).toPrecision(6)));
  /** Whole results must be typed exactly; others within 0.2 % (three significant figures). */
  const relTol = v => (Number.isInteger(v) ? 0 : Math.max(1e-9, Math.abs(v) * 0.002));

  /**
   * Engines with two recursive calls, an optional memo and a sum (fib, climb, grid-paths): a
   * driver sets up the memo (or leaves it null), then f(args) returns a base case, reuses the memo
   * or calls f(firstArgs) and f(secondArgs) and returns their sum, storing it in the memo first.
   * spec: { title, code, example, limits, validate, names: [first local, second local],
   * paramNames, frameVars, baseWord, empty (the memo's "not computed" value), retGoal, invariant,
   * slot, driver(input, memoOn) → { label, memo, setupWhere, vars(memo), noteOn, noteOff },
   * root(input), rootAsk(input, args), label(args), short(args), vars(args, memo), base(args) →
   * value or null, baseText(args), memoName(args), read(memo, args), write(memo, args, v),
   * firstArgs(args), secondArgs(args), lines: { enter, base, memo, first, second, ret, rootAt,
   * firstAt, secondAt }, memoView(memo, o, memoOn) → view parts }.
   */
  function twoBranch(id, spec) {
    W.engine("recursion", id, {
      title: spec.title,
      code: spec.code,
      example: spec.example,
      limits: spec.limits,
      validate: spec.validate,
      run(input, S) {
        const useMemo = !!input.memo;
        const [A, B] = spec.names;
        function solve(T, memoOn) {
          const d = spec.driver(input, memoOn);
          T.enter(d.label, { driver: true });
          const memo = d.memo;
          T.step("Set up the memo", d.setupWhere, d.vars(memo), {
            note: memoOn ? d.noteOn : d.noteOff,
            memo, args: null
          });
          const f = args => {
            const label = spec.label(args);
            const caller = T.top, callerArgs = caller && caller.args;
            const node = T.enter(label, { short: spec.short(args), at: caller && !caller.driver ? (caller.calls > 0 ? spec.lines.secondAt : spec.lines.firstAt) : spec.lines.rootAt });
            if (!T.dry) T.top.args = args;
            const firstChild = caller && !caller.driver && caller.calls === 1;
            // ---------------- the call starts
            if (!T.dry) {
              let a, mark;
              if (!caller || caller.driver) a = spec.rootAsk(input, args);
              else if (firstChild) a = q1(callerArgs, "call");
              else a = ask.number(`\`${spec.label(callerArgs)}\` makes its second call. How many frames are on the call stack once it starts?`, T.depth, `${spec.label(spec.firstArgs(callerArgs))} and every call it made have returned, so their frames are gone. The stack holds ${T.labels().join(", ")}: ${T.depth} frames.`);
              if (T.isRepeat(node)) {
                const saved = T.saved(node);
                mark = { tone: "warn", label: "Repeated work", text: `\`${label}\` has been computed before. Without a memo it runs its whole subtree again: ${plural(saved, "more call")}. With the memo on, this call would return at once.` };
              }
              T.step("Make the call", spec.lines.enter, spec.vars(args, memo), {
                ask: a, mark,
                note: !caller || caller.driver ? `${d.label.replace(/\(.*$/, "")} calls ${label}: the first frame of the recursion goes on the stack.` : `${spec.label(callerArgs)} calls ${label} and waits for its answer. A new frame with its own ${spec.paramNames} goes on top of the stack.`,
                memo, args
              });
            }
            const bv = spec.base(args);
            if (bv != null) {
              if (!T.dry) T.step("Return a base case", spec.lines.base, Object.assign(spec.vars(args, memo), { returns: bv }), {
                ask: q1(args, "base"),
                note: `${spec.baseText(args)} ${label} returns ${bv} without another call, and its frame leaves the stack.`,
                memo, args, ret: { value: bv }
              });
              T.leave(bv);
              return bv;
            }
            if (memo && spec.read(memo, args) !== spec.empty) {
              const mv = spec.read(memo, args);
              if (!T.dry) T.step("Reuse the memo", spec.lines.memo, Object.assign(spec.vars(args, memo), { returns: mv }), {
                ask: q1(args, "memo"),
                note: `${spec.memoName(args)} = ${mv}: this value was stored when ${label} first finished, so the call returns it at once. The ${plural(T.saved(node), "call")} below it in the full tree never happen.`,
                memo, args, readAt: args, ret: { value: mv }, hit: true
              });
              T.leave(mv, "memo");
              return mv;
            }
            const av = f(spec.firstArgs(args));
            if (!T.dry) T.step("Collect the results", spec.lines.first, Object.assign(spec.vars(args, memo), { [A]: av }), {
              ask: q2(spec.label(spec.firstArgs(args)), av, label, A),
              note: `${spec.label(spec.firstArgs(args))} returned ${av}, so ${A} = ${av} in ${label}'s frame, which is on top of the stack again.`,
              memo, args
            });
            const bv2 = f(spec.secondArgs(args));
            if (!T.dry) T.step("Collect the results", spec.lines.second, Object.assign(spec.vars(args, memo), { [A]: av, [B]: bv2 }), {
              ask: q2(spec.label(spec.secondArgs(args)), bv2, label, B),
              note: `${spec.label(spec.secondArgs(args))} returned ${bv2}, so ${B} = ${bv2}. Both answers are in.`,
              memo, args
            });
            const sum = av + bv2;
            if (memo) spec.write(memo, args, sum);
            if (!T.dry) T.step(spec.retGoal, spec.lines.ret, Object.assign(spec.vars(args, memo), { [A]: av, [B]: bv2, returns: sum }), {
              ask: ask.number(`What does \`${label}\` return?`, sum, `${A} + ${B} = ${av} + ${bv2} = ${sum}.`),
              note: `${label} returns ${A} + ${B} = ${sum}${memo ? ` and stores it in ${spec.memoName(args)} first, so a later call with the same arguments can reuse it` : ""}. Its frame leaves the stack and the value flows up to the caller.`,
              memo, args, wroteAt: memo ? args : null, ret: { value: sum }
            });
            T.leave(sum);
            return sum;
          };
          // q1: what does the call `args` do first? (base, memo or its first call)
          function q1(args, answer) {
            const label = spec.label(args);
            const opts = [`return ${spec.baseWord}: a base case`, `return \`${spec.memoName(args)}\` at once`, `call \`${spec.label(spec.firstArgs(args))}\` first`];
            const right = answer === "base" ? opts[0] : answer === "memo" ? opts[1] : opts[2];
            const why = answer === "base" ? `${spec.baseText(args)} The base case comes first, before the memo is even looked at.`
              : answer === "memo" ? `${spec.memoName(args)} already holds ${spec.read(memo, args)}: ${label} finished once before, so the memo answers at once.`
              : memoOn ? `${label} is not a base case and ${spec.memoName(args)} is still ${spec.empty} (not computed), so it recurses: the first call is ${spec.label(spec.firstArgs(args))}.`
              : `${label} is not a base case, and memo is null, so it recurses: the first call is ${spec.label(spec.firstArgs(args))}.`;
            return ask.choice(`\`${label}\` has started. What does it do first?`, opts, right, why);
          }
          function q2(childLabel, value, label, name) {
            return ask.choice(`\`${childLabel}\` has returned ${value} to \`${label}\`. Which variable of \`${label}\` receives it?`, [`\`${A}\``, `\`${B}\``], `\`${name}\``,
              name === A ? `${childLabel} was the first call, so its answer is stored in ${A}.` : `${childLabel} was the second call, so its answer is stored in ${B}.`);
          }
          return f(spec.root(input));
        }
        const full = dryTree(T => solve(T, false));
        const view = (T, o) => {
          const st = T.stats();
          const facts = [["calls so far", `${st.calls} of ${useMemo ? full.length + " without the memo" : full.length}`], ["deepest stack", `${st.maxDepth} ${st.maxDepth === 1 ? "call" : "calls"}`]];
          if (useMemo) facts.push(["memo hits", st.hits]);
          else facts.push(["repeated calls", st.repeats]);
          const v = { tree: T.tree(), frames: T.stackView(), facts };
          Object.assign(v, spec.memoView(o.memo, o, useMemo));
          return v;
        };
        const T = liveTracer(S, full, {
          repeats: !useMemo,
          slot: spec.slot,
          treeName: "Recursion tree",
          treeCaption: useMemo ? "memo on: dashed calls are the ones the memo skips" : "memo off: hatched calls repeat finished work",
          valueText: v => "= " + v,
          frameText: vars => varsText(vars, spec.frameVars),
          legend: useMemo ? [["active", "running"], ["waiting", "waiting on the stack"], ["done", "returned (= value)"], ["memo", "memo hit"], ["skipped", "skipped by the memo"]]
            : [["active", "running"], ["waiting", "waiting on the stack"], ["done", "returned (= value)"], ["repeat", "repeat of finished work (a memo would stop here)"]],
          view
        });
        S.set({ invariant: spec.invariant });
        solve(T, useMemo);
      }
    });
  }

  /** A 1-D memo drawn as a strip. */
  function memoStrip(memo, o, empty) {
    if (!memo) return { callout: { tone: "info", title: "memo is null.", text: "With the memo off, every call that is not a base case recurses, even when the same call has finished before." } };
    const marks = [];
    if (o.readAt) marks.push({ at: o.readAt.i, text: "read", tone: "ok" });
    if (o.wroteAt) marks.push({ at: o.wroteAt.i, text: "stored", tone: "accent" });
    return { strips: [{ name: "memo", caption: `${empty} = not computed yet`, values: memo.slice(), pointers: [], regions: [], marks }] };
  }

  // ------------------------------------------------------------ fib
  twoBranch("fib", {
    title: "Fibonacci: the call stack, the recursion tree and the memo",
    code: `static int fibonacci(int n, boolean useMemo) {
    int[] memo = null;
    if (useMemo) {
        memo = new int[n + 1];
        Arrays.fill(memo, -1);
    }
    return fib(n, memo);
}

static int fib(int n, int[] memo) {
    if (n <= 1) {
        return n;
    }
    if (memo != null && memo[n] != -1) {
        return memo[n];
    }
    int a = fib(n - 1, memo);
    int b = fib(n - 2, memo);
    if (memo != null) {
        memo[n] = a + b;
    }
    return a + b;
}`,
    example: { n: 4, memo: false },
    limits: { abs: 99 },
    validate: input => (input.n < 0 ? { field: "n", message: "n must be 0 or more." } : null),
    names: ["a", "b"],
    paramNames: "n and locals a and b",
    frameVars: ["n", "a", "b"],
    baseWord: "`n`",
    empty: -1,
    retGoal: "Return a + b",
    invariant: "Each call fib(n) returns the nth Fibonacci number: fib(0) = 0, fib(1) = 1 and fib(n) = fib(n − 1) + fib(n − 2). A frame waits on the stack until both of its calls have returned. With the memo on, memo[k] holds fib(k) once fib(k) has finished, and −1 before.",
    driver: (input, memoOn) => {
      const n = input.n;
      const memo = memoOn ? new Array(n + 1).fill(-1) : null;
      return {
        label: `fibonacci(${n})`, memo,
        setupWhere: memoOn ? "Arrays.fill(memo, -1);" : "int[] memo = null;",
        vars: m => ({ n, useMemo: memoOn, memo: m }),
        noteOn: `memo = new int[${n + 1}], filled with −1. The marker cannot be 0, because fib(0) = 0 is a real answer.`,
        noteOff: "The memo toggle is off, so memo stays null and every call recurses."
      };
    },
    root: input => ({ n: input.n }),
    rootAsk: (input, args) => ask.number("`fibonacci` calls `fib(n, memo)`. Which `n` does the first call get?", args.n, `It passes n = ${args.n} on unchanged.`),
    label: a => `fib(${a.n})`,
    short: a => `fib(${a.n})`,
    vars: (a, memo) => ({ n: a.n, memo }),
    base: a => (a.n <= 1 ? a.n : null),
    baseText: a => `n = ${a.n} and \`n <= 1\` is true, so the base case applies.`,
    memoName: a => `memo[${a.n}]`,
    read: (memo, a) => memo[a.n],
    write: (memo, a, v) => { memo[a.n] = v; },
    firstArgs: a => ({ n: a.n - 1 }),
    secondArgs: a => ({ n: a.n - 2 }),
    lines: { enter: "static int fib(int n, int[] memo) {", base: "return n;", memo: "return memo[n];", first: "int a = fib(n - 1, memo);", second: "int b = fib(n - 2, memo);", ret: "return a + b;", rootAt: "return fib(n, memo);", firstAt: "int a = fib(n - 1, memo);", secondAt: "int b = fib(n - 2, memo);" },
    memoView: (memo, o) => memoStrip(memo, { readAt: o.readAt && { i: o.readAt.n }, wroteAt: o.wroteAt && { i: o.wroteAt.n } }, "−1")
  });

  // ------------------------------------------------------------ climb (LeetCode 70)
  twoBranch("climb", {
    title: "Climbing stairs: ways(i) = ways(i − 1) + ways(i − 2)",
    code: `static int climbStairs(int n, boolean useMemo) {
    int[] memo = useMemo ? new int[n + 1] : null;
    return ways(n, memo);
}

static int ways(int i, int[] memo) {
    if (i <= 2) {
        return i;
    }
    if (memo != null && memo[i] != 0) {
        return memo[i];
    }
    int oneStep = ways(i - 1, memo);
    int twoSteps = ways(i - 2, memo);
    if (memo != null) {
        memo[i] = oneStep + twoSteps;
    }
    return oneStep + twoSteps;
}`,
    example: { n: 5, memo: true },
    limits: { abs: 99 },
    validate: input => (input.n < 1 ? { field: "n", message: "n must be at least 1 (there is at least one stair)." } : null),
    names: ["oneStep", "twoSteps"],
    paramNames: "i and locals oneStep and twoSteps",
    frameVars: ["i", "oneStep", "twoSteps"],
    baseWord: "`i`",
    empty: 0,
    retGoal: "Return the sum",
    invariant: "ways(i) returns the number of ways to climb exactly i stairs with steps of 1 or 2: the last move comes from stair i − 1 or from stair i − 2, so ways(i) = ways(i − 1) + ways(i − 2), with ways(1) = 1 and ways(2) = 2. With the memo on, memo[i] holds ways(i) once it has finished, and 0 before.",
    driver: (input, memoOn) => {
      const n = input.n;
      const memo = memoOn ? new Array(n + 1).fill(0) : null;
      return {
        label: `climbStairs(${n})`, memo,
        setupWhere: "int[] memo = useMemo ? new int[n + 1] : null;",
        vars: m => ({ n, useMemo: memoOn, memo: m }),
        noteOn: `memo = new int[${n + 1}]: Java fills it with 0, and 0 can mean "not computed yet" because every answer is at least 1.`,
        noteOff: "The memo toggle is off, so memo is null and every call recurses."
      };
    },
    root: input => ({ i: input.n }),
    rootAsk: (input, args) => ask.number("`climbStairs` calls `ways(n, memo)`. Which `i` does the first call get?", args.i, `i = n = ${args.i}: the number of stairs still to climb.`),
    label: a => `ways(${a.i})`,
    short: a => `ways(${a.i})`,
    vars: (a, memo) => ({ i: a.i, memo }),
    base: a => (a.i <= 2 ? a.i : null),
    baseText: a => `i = ${a.i} and \`i <= 2\` is true: ${a.i === 1 ? "one stair has one way (a single step)" : "two stairs have two ways (1 + 1 or 2)"}.`,
    memoName: a => `memo[${a.i}]`,
    read: (memo, a) => memo[a.i],
    write: (memo, a, v) => { memo[a.i] = v; },
    firstArgs: a => ({ i: a.i - 1 }),
    secondArgs: a => ({ i: a.i - 2 }),
    lines: { enter: "static int ways(int i, int[] memo) {", base: "return i;", memo: "return memo[i];", first: "int oneStep = ways(i - 1, memo);", second: "int twoSteps = ways(i - 2, memo);", ret: "return oneStep + twoSteps;", rootAt: "return ways(n, memo);", firstAt: "int oneStep = ways(i - 1, memo);", secondAt: "int twoSteps = ways(i - 2, memo);" },
    memoView: (memo, o) => memoStrip(memo, { readAt: o.readAt && { i: o.readAt.i }, wroteAt: o.wroteAt && { i: o.wroteAt.i } }, "0")
  });

  // ------------------------------------------------------------ grid-paths (LeetCode 62)
  twoBranch("grid-paths", {
    title: "Unique paths: paths(r, c) = paths(r − 1, c) + paths(r, c − 1)",
    code: `static int uniquePaths(int m, int n, boolean useMemo) {
    int[][] memo = useMemo ? new int[m][n] : null;
    return paths(m - 1, n - 1, memo);
}

static int paths(int r, int c, int[][] memo) {
    if (r == 0 || c == 0) {
        return 1;
    }
    if (memo != null && memo[r][c] != 0) {
        return memo[r][c];
    }
    int fromAbove = paths(r - 1, c, memo);
    int fromLeft = paths(r, c - 1, memo);
    if (memo != null) {
        memo[r][c] = fromAbove + fromLeft;
    }
    return fromAbove + fromLeft;
}`,
    example: { m: 3, n: 3, memo: false },
    limits: { abs: 99 },
    validate: input => (input.m < 1 ? { field: "m", message: "m must be at least 1." } : input.n < 1 ? { field: "n", message: "n must be at least 1." } : null),
    names: ["fromAbove", "fromLeft"],
    paramNames: "r and c and locals fromAbove and fromLeft",
    frameVars: ["r", "c", "fromAbove", "fromLeft"],
    baseWord: "1",
    empty: 0,
    retGoal: "Return the sum",
    slot: 3.4,
    invariant: "paths(r, c) returns the number of right/down paths from cell (0, 0) to cell (r, c). The last move into (r, c) came from above, (r − 1, c), or from the left, (r, c − 1); the top row and the left column have exactly one path. With the memo on, memo[r][c] holds paths(r, c) once it has finished, and 0 before.",
    driver: (input, memoOn) => {
      const m = input.m, n = input.n;
      const memo = memoOn ? Array.from({ length: m }, () => new Array(n).fill(0)) : null;
      return {
        label: `uniquePaths(${m}, ${n})`, memo,
        setupWhere: "int[][] memo = useMemo ? new int[m][n] : null;",
        vars: mm => ({ m, n, useMemo: memoOn, memo: mm }),
        noteOn: `memo = new int[${m}][${n}], all 0: 0 can mean "not computed yet" because every cell has at least one path.`,
        noteOff: "The memo toggle is off, so memo is null and every call recurses."
      };
    },
    root: input => ({ r: input.m - 1, c: input.n - 1 }),
    rootAsk: (input, args) => {
      const opts = [`\`paths(${args.r}, ${args.c})\``, `\`paths(${input.m}, ${input.n})\``, "`paths(0, 0)`"];
      return ask.choice(`The grid has m = ${input.m} rows and n = ${input.n} columns. Which call does \`uniquePaths\` make?`, Array.from(new Set(opts)), opts[0], `Cells are numbered from 0, so the bottom-right cell is (m − 1, n − 1) = (${args.r}, ${args.c}).`);
    },
    label: a => `paths(${a.r}, ${a.c})`,
    short: a => `(${a.r},${a.c})`,
    vars: (a, memo) => ({ r: a.r, c: a.c, memo }),
    base: a => (a.r === 0 || a.c === 0 ? 1 : null),
    baseText: a => `(${a.r}, ${a.c}) is on the ${a.r === 0 ? "top row" : "left column"}, so \`r == 0 || c == 0\` is true: only one path reaches it.`,
    memoName: a => `memo[${a.r}][${a.c}]`,
    read: (memo, a) => memo[a.r][a.c],
    write: (memo, a, v) => { memo[a.r][a.c] = v; },
    firstArgs: a => ({ r: a.r - 1, c: a.c }),
    secondArgs: a => ({ r: a.r, c: a.c - 1 }),
    lines: { enter: "static int paths(int r, int c, int[][] memo) {", base: "return 1;", memo: "return memo[r][c];", first: "int fromAbove = paths(r - 1, c, memo);", second: "int fromLeft = paths(r, c - 1, memo);", ret: "return fromAbove + fromLeft;", rootAt: "return paths(m - 1, n - 1, memo);", firstAt: "int fromAbove = paths(r - 1, c, memo);", secondAt: "int fromLeft = paths(r, c - 1, memo);" },
    memoView: (memo, o) => {
      if (!memo) return memoStrip(null);
      const marks = {};
      const at = o.readAt || o.wroteAt;
      if (at) marks[at.r] = { text: o.readAt ? `read (${at.r}, ${at.c})` : `stored (${at.r}, ${at.c})`, tone: o.readAt ? "ok" : "accent" };
      return { table: { caption: "memo[r][c] (0 = not computed yet)", head: ["r \\ c"].concat(memo[0].map((_, c) => String(c))), rows: memo.map((row, r) => [r].concat(row)), marks } };
    }
  });

  // ------------------------------------------------------------ pow (LeetCode 50)
  W.engine("recursion", "pow", {
    title: "Fast exponentiation: one recursive call on e / 2",
    code: `static double myPow(double x, int n) {
    long e = n;
    if (e < 0) {
        x = 1 / x;
        e = -e;
    }
    return power(x, e);
}

static double power(double x, long e) {
    if (e == 0) {
        return 1.0;
    }
    double half = power(x, e / 2);
    if (e % 2 == 0) {
        return half * half;
    }
    return half * half * x;
}`,
    example: { x: 2, n: 13 },
    limits: { abs: 9999 },
    validate: input => {
      const x = input.x, n = input.n;
      if (Math.abs(x) > 10) return { field: "x", message: "Keep x between −10 and 10, so that x^n stays readable." };
      if (Math.abs(n) > 64) return { field: "n", message: "Keep n between −64 and 64 (a few calls are enough to see the halving)." };
      if (x === 0 && n < 0) return { field: "x", message: "x = 0 with a negative n would divide by zero." };
      return null;
    },
    run(input, S) {
      const n = input.n;
      const body = (T, x0) => {
        let x = x0;
        T.enter(`myPow(x, ${n})`, { driver: true });
        let e = n;
        T.step("Widen n to a long", "long e = n;", { x, n, e }, {
          note: `e = n = ${n}, now a long. Negating an int fails for Integer.MIN_VALUE (−2147483648 has no positive int), so the widening comes first.`
        });
        if (e < 0) {
          x = 1 / x;
          e = -e;
          T.step("Make the exponent positive", "e = -e;", { x, n, e }, {
            ask: ask.choice(`n = ${n} is negative. What does \`myPow\` do next?`, ["turns x^−e into (1/x)^e: `x = 1 / x` and `e = -e`", "calls `power(x, e)` with the negative e"], "turns x^−e into (1/x)^e: `x = 1 / x` and `e = -e`", "x^−e = (1/x)^e, so the recursion only ever sees e >= 0."),
            note: `x = 1 / ${dnum(x0)} = ${dnum(x)} and e = ${e}: x^${n} is the same as (1/x)^${e}.`
          });
        }
        const power = (ee, first) => {
          const node = T.enter(`power(x, ${ee})`, { short: `e = ${ee}`, at: first ? "return power(x, e);" : "double half = power(x, e / 2);" });
          if (!T.dry) {
            const parentE = first ? null : T.parent && T.parent.args.e;
            T.top.args = { e: ee };
            T.step("Make the call", "static double power(double x, long e) {", { x, e: ee }, {
              ask: first ? ask.number("`myPow` calls `power(x, e)`. Which `e` does the call get?", ee, n < 0 ? `e = −n = ${ee}: the sign went into x.` : `e = n = ${ee}.`)
                : ask.number(`\`power(x, ${parentE})\` calls \`power(x, e / 2)\`. Which \`e\` does the new call get?`, ee, `${parentE} / 2 = ${ee}: long division drops the remainder${parentE % 2 ? " (the odd step is paid for later, with one extra factor x)" : ""}.`),
              note: first ? `power(x, ${ee}) starts with x = ${dnum(x)}.` : `power(x, ${parentE}) needs x^${ee} first, so it calls power(x, ${ee}) and waits. Each call halves e, so there are about log₂(e) + 2 calls in all.`
            });
          }
          if (ee === 0) {
            if (!T.dry) T.step("Return the base case", "return 1.0;", { x, e: ee, returns: 1 }, {
              ask: ask.number("What does `power(x, 0)` return?", 1, "x^0 = 1 for every x: the base case that stops the halving."),
              note: "e = 0: x^0 = 1.0. The recursion stops here and the values flow back up, each frame squaring what it gets.", ret: { value: 1 }
            });
            T.leave(1);
            return 1;
          }
          const half = power(idiv(ee, 2), false);
          const even = ee % 2 === 0;
          const r = even ? half * half : half * half * x;
          if (!T.dry) T.step("Square the half", even ? "return half * half;" : "return half * half * x;", { x, e: ee, half, returns: r }, {
            ask: ask.number(`\`power(x, ${idiv(ee, 2)})\` returned ${dnum(half)} into \`half\`. What does \`power(x, ${ee})\` return?${Number.isInteger(r) ? "" : " (Three significant figures are enough.)"}`, r, even ? `e = ${ee} is even, so x^e = half · half = ${dnum(half)} · ${dnum(half)} = ${dnum(r)}.` : `e = ${ee} is odd, so x^e = half · half · x = ${dnum(half)} · ${dnum(half)} · ${dnum(x)} = ${dnum(r)}.`, relTol(r)),
            note: even ? `e = ${ee} is even: x^${ee} = (x^${idiv(ee, 2)})², one multiplication.` : `e = ${ee} is odd: x^${ee} = (x^${idiv(ee, 2)})² · x, two multiplications.`, ret: { value: r }
          });
          T.leave(r);
          return r;
        };
        return power(e, true);
      };
      const full = dryTree(T => body(T, input.x));
      const T = liveTracer(S, full, {
        treeName: "Calls",
        treeCaption: "one call per halving: a chain, not a tree",
        valueText: v => "= " + dnum(v),
        frameText: vars => varsText(vars, ["e", "half"]),
        legend: [["active", "running"], ["waiting", "waiting on the stack"], ["done", "returned (= value)"]],
        view: (T2) => {
          const st = T2.stats();
          return { tree: T2.tree(), frames: T2.stackView(), facts: [["x", dnum(input.x)], ["n", n], ["calls so far", `${st.calls} of ${full.length}`], ["deepest stack", st.maxDepth]] };
        }
      });
      S.set({ invariant: "power(x, e) returns x^e for e >= 0. It makes one recursive call on e / 2 and squares the result, adding one factor x when e is odd, so the work is O(log e) multiplications instead of e." });
      body(T, input.x);
    }
  });

  // ------------------------------------------------------------ merge-sort (P0912)
  W.engine("recursion", "merge-sort", {
    title: "Merge sort: split down to one value, then merge on the way back",
    code: `static void sortArray(int[] nums) {
    int[] buf = new int[nums.length];
    mergeSort(nums, buf, 0, nums.length);
}

static void mergeSort(int[] nums, int[] buf, int lo, int hi) {
    if (hi - lo < 2) {
        return;
    }
    int mid = lo + (hi - lo) / 2;
    mergeSort(nums, buf, lo, mid);
    mergeSort(nums, buf, mid, hi);
    merge(nums, buf, lo, mid, hi);
}

static void merge(int[] nums, int[] buf, int lo, int mid, int hi) {
    int i = lo, j = mid, k = lo;
    while (i < mid && j < hi) {
        if (nums[i] <= nums[j]) {
            buf[k++] = nums[i++];
        } else {
            buf[k++] = nums[j++];
        }
    }
    while (i < mid) {
        buf[k++] = nums[i++];
    }
    while (j < hi) {
        buf[k++] = nums[j++];
    }
    System.arraycopy(buf, lo, nums, lo, hi - lo);
}`,
    example: { nums: [5, 2, 4, 1] },
    limits: { abs: 99 },
    run(input, S) {
      const N = input.nums.length;
      const body = (T, nums0) => {
        const nums = nums0.slice();
        T.enter("sortArray", { driver: true });
        const buf = new Array(N).fill(0);
        T.step("Set up the buffer", "int[] buf = new int[nums.length];", { nums, buf }, {
          note: `One scratch array of ${N} ints, shared by every merge, so the sort allocates O(n) memory once instead of in every call.`, nums, buf
        });
        const choices = (lo, mid, hi) => [`\`mergeSort(${lo}, ${mid})\` starts`, `\`mergeSort(${mid}, ${hi})\` starts`, `\`merge(${lo}, ${mid}, ${hi})\` starts`];
        const sortCall = (lo, hi, nth) => {
          const caller = T.top;
          const node = T.enter(`mergeSort(${lo}, ${hi})`, { short: `[${lo},${hi})`, at: nth === 0 ? "mergeSort(nums, buf, 0, nums.length);" : nth === 1 ? "mergeSort(nums, buf, lo, mid);" : "mergeSort(nums, buf, mid, hi);" });
          if (!T.dry) {
            T.top.args = { lo, hi };
            let a;
            if (nth === 0) a = ask.number("`sortArray` calls `mergeSort(nums, buf, 0, nums.length)`. What is `hi`?", hi, `hi = nums.length = ${hi}: the range [lo, hi) is half-open, so hi is one past the last index.`);
            else {
              const p = caller.args, opts = choices(p.lo, p.mid, p.hi);
              a = ask.choice(`\`mergeSort(${p.lo}, ${p.hi})\` has mid = ${p.mid}. What happens next?`, opts, opts[nth - 1], nth === 1 ? `The left half [${p.lo}, ${p.mid}) is sorted first.` : `The left half is sorted, so the right half [${p.mid}, ${p.hi}) goes next. The merge waits until both halves are sorted.`);
            }
            T.step("Make the call", "static void mergeSort(int[] nums, int[] buf, int lo, int hi) {", { lo, hi, nums }, {
              ask: a, note: `mergeSort(${lo}, ${hi}) covers nums[${lo}..${hi}) = ${list(nums.slice(lo, hi))}: ${plural(hi - lo, "value")}.`, nums, buf, range: [lo, hi]
            });
          }
          const split = ["return at once: fewer than two values", "split the range at `mid`"];
          if (hi - lo < 2) {
            if (!T.dry) T.step("Split until one value is left", "return;", { lo, hi, nums }, {
              ask: ask.choice(`What does \`mergeSort(${lo}, ${hi})\` do?`, split, split[0], `hi − lo = ${hi - lo}: ${hi - lo === 1 ? "one value is" : "an empty range is"} already sorted, so this is the base case.`),
              note: `${hi - lo === 1 ? `nums[${lo}] = ${nums[lo]} on its own is` : "An empty range is"} sorted. The frame returns at once.`, nums, buf, range: [lo, hi], ret: { value: null }
            });
            T.leave(null);
            return;
          }
          const mid = lo + idiv(hi - lo, 2);
          if (!T.dry) {
            T.top.args.mid = mid;
            T.step("Split until one value is left", "int mid = lo + (hi - lo) / 2;", { lo, hi, mid, nums }, {
              ask: ask.choice(`What does \`mergeSort(${lo}, ${hi})\` do?`, split, split[1], `hi − lo = ${hi - lo}, so the range is split: mid = ${lo} + ${hi - lo} / 2 = ${mid}.`),
              note: `mid = ${lo} + (${hi} − ${lo}) / 2 = ${mid}: the halves are [${lo}, ${mid}) and [${mid}, ${hi}).`, nums, buf, range: [lo, hi], mid
            });
          }
          sortCall(lo, mid, 1);
          sortCall(mid, hi, 2);
          merge(lo, mid, hi);
          T.leave(null);
        };
        const merge = (lo, mid, hi) => {
          const caller = T.top;
          const node = T.enter(`merge(${lo}, ${mid}, ${hi})`, { short: "merge", at: "merge(nums, buf, lo, mid, hi);" });
          if (!T.dry) {
            T.top.args = { lo, mid, hi };
            const opts = choices(lo, mid, hi);
            T.step("Make the call", "static void merge(int[] nums, int[] buf, int lo, int mid, int hi) {", { lo, mid, hi, nums }, {
              ask: ask.choice(`\`mergeSort(${caller.args.lo}, ${caller.args.hi})\` has mid = ${mid}. What happens next?`, opts, opts[2], "Both halves have been sorted by now. The merge runs last, only after both recursive calls have returned (post-order)."),
              note: `merge(${lo}, ${mid}, ${hi}) combines the sorted runs ${list(nums.slice(lo, mid))} and ${list(nums.slice(mid, hi))}.`, nums, buf, range: [lo, hi], mid, merge: true
            });
          }
          let i = lo, j = mid, k = lo;
          const opts = ["`nums[i]` goes to `buf[k]`", "`nums[j]` goes to `buf[k]`"];
          const place = (fromLeft, where, why) => {
            const v = fromLeft ? nums[i] : nums[j];
            const pi = i, pj = j, pk = k;
            if (fromLeft) { buf[k++] = nums[i++]; } else { buf[k++] = nums[j++]; }
            if (!T.dry) T.step("Merge the two runs", where, { lo, mid, hi, i, j, k, nums, buf }, {
              ask: ask.choice(why.prompt(pi, pj), opts, fromLeft ? opts[0] : opts[1], why.text(pi, pj)),
              note: `buf[${pk}] = ${v}. buf[${lo}..${k}) now holds ${k - lo === 1 ? "the smallest value" : `the ${k - lo} smallest values`} of both runs, in order.`, nums, buf, range: [lo, hi], mid, merge: true, ijk: { i, j, k }
            });
          };
          while (i < mid && j < hi) {
            if (nums[i] <= nums[j]) place(true, ["buf[k++] = nums[i++];", 1], {
              prompt: (pi, pj) => `\`nums[i]\` = ${nums[pi]} (i = ${pi}) and \`nums[j]\` = ${nums[pj]} (j = ${pj}). Which value is copied next?`,
              text: (pi, pj) => nums[pi] < nums[pj] ? `${nums[pi]} < ${nums[pj]}: the smaller head goes first.` : `${nums[pi]} = ${nums[pj]}: on a tie \`<=\` takes the left run first, which keeps the sort stable.`
            });
            else place(false, ["buf[k++] = nums[j++];", 1], {
              prompt: (pi, pj) => `\`nums[i]\` = ${nums[pi]} (i = ${pi}) and \`nums[j]\` = ${nums[pj]} (j = ${pj}). Which value is copied next?`,
              text: (pi, pj) => `${nums[pj]} < ${nums[pi]}: the right run's head is smaller.`
            });
          }
          while (i < mid) place(true, ["buf[k++] = nums[i++];", 2], {
            prompt: pi => `The right run is used up (j = hi = ${hi}). Which value is copied next?`,
            text: pi => `Only the left run has values left, so its next value, nums[${pi}] = ${nums[pi]}, is copied.`
          });
          while (j < hi) place(false, ["buf[k++] = nums[j++];", 2], {
            prompt: (pi, pj) => `The left run is used up (i = mid = ${mid}). Which value is copied next?`,
            text: (pi, pj) => `Only the right run has values left, so its next value, nums[${pj}] = ${nums[pj]}, is copied.`
          });
          for (let t = lo; t < hi; t++) nums[t] = buf[t];
          if (!T.dry) T.step("Copy the merged run back", "System.arraycopy(buf, lo, nums, lo, hi - lo);", { lo, mid, hi, nums, buf }, {
            ask: ask.number(`\`System.arraycopy\` copies \`buf[${lo}..${hi})\` back into \`nums\`. What is \`nums[${lo}]\` now?`, nums[lo], `buf[${lo}] holds the smallest value of the whole range, ${nums[lo]}.`),
            note: `nums[${lo}..${hi}) = ${list(nums.slice(lo, hi))} is sorted. The merge's frame and then mergeSort(${lo}, ${hi})'s frame leave the stack.`, nums, buf, range: [lo, hi], mid, merge: true, sorted: true, ret: { value: null }
          });
          T.leave(null);
        };
        sortCall(0, N, 0);
        return nums;
      };
      const full = dryTree(T => body(T, input.nums));
      const T = liveTracer(S, full, {
        treeName: "Recursion tree",
        treeCaption: "[lo,hi) = mergeSort(lo, hi); each range is merged after its two halves",
        valueText: (v, n) => (n.label.startsWith("merge(") ? "merged" : "sorted"),
        frameText: vars => varsText(vars, ["lo", "mid", "hi", "i", "j", "k"]),
        legend: [["active", "running"], ["waiting", "waiting on the stack"], ["done", "returned"]],
        view: (T2, o) => {
          const strips = [];
          if (o.nums) {
            const regions = [];
            if (o.range && o.range[1] > o.range[0]) {
              const [lo, hi] = o.range;
              if (o.merge && o.mid != null && !o.sorted) {
                if (o.mid > lo) regions.push({ from: lo, to: o.mid - 1, label: "left run", shade: "hatch" });
                if (hi > o.mid) regions.push({ from: o.mid, to: hi - 1, label: "right run", shade: "dots" });
              } else regions.push({ from: lo, to: hi - 1, label: o.sorted ? "sorted" : `[${lo}, ${hi})`, shade: o.sorted ? "solid" : "plain" });
            }
            const ptr = [];
            if (o.ijk) { if (o.ijk.i < (o.mid != null ? o.mid : N)) ptr.push({ name: "i", at: o.ijk.i, kind: "a" }); if (o.ijk.j < (o.range ? o.range[1] : N)) ptr.push({ name: "j", at: o.ijk.j, kind: "b" }); }
            else if (o.mid != null && !o.sorted) ptr.push({ name: "mid", at: o.mid, kind: "c" });
            strips.push({ name: "nums", values: o.nums.slice(), pointers: ptr, regions, marks: [] });
            if (o.buf && o.merge) {
              const bReg = o.ijk && o.ijk.k > o.range[0] ? [{ from: o.range[0], to: o.ijk.k - 1, label: "merged", shade: "solid" }] : o.sorted ? [{ from: o.range[0], to: o.range[1] - 1, label: "merged", shade: "solid" }] : [];
              strips.push({ name: "buf", caption: "scratch; only the shaded part is this merge's", values: o.buf.slice(), pointers: o.ijk && o.ijk.k < o.range[1] ? [{ name: "k", at: o.ijk.k, kind: "d" }] : [], regions: bReg, marks: [] });
            }
          }
          const st = T2.stats();
          return { tree: T2.tree(), frames: T2.stackView(), strips, facts: [["calls so far", `${st.calls} of ${full.length}`], ["deepest stack", st.maxDepth]] };
        }
      });
      S.set({ invariant: "mergeSort(lo, hi) sorts nums[lo..hi): a range with fewer than two values is already sorted; otherwise both halves are sorted by recursion, then merged. During a merge, buf[lo..k) holds the k − lo smallest values of both runs in order, and nums[i..mid) and nums[j..hi) are the values not yet taken." });
      body(T, input.nums);
    }
  });

  // ------------------------------------------------------------ subsets (LeetCode 78)
  W.engine("recursion", "subsets", {
    title: "Subsets: choose, explore, un-choose",
    code: `static List<List<Integer>> subsets(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(nums, 0, new ArrayList<>(), result);
    return result;
}

static void backtrack(int[] nums, int start, List<Integer> path, List<List<Integer>> result) {
    result.add(new ArrayList<>(path));
    for (int i = start; i < nums.length; i++) {
        path.add(nums[i]);
        backtrack(nums, i + 1, path, result);
        path.remove(path.size() - 1);
    }
}`,
    example: { nums: [1, 2, 3] },
    limits: { abs: 99 },
    run(input, S) {
      const nums = input.nums, N = nums.length;
      const next = ["choose: `path.add(nums[i])`", "return: the call ends, and its caller un-chooses"];
      const body = T => {
        T.enter("subsets", { driver: true });
        const result = [];
        T.step("Start with no choices", "List<List<Integer>> result = new ArrayList<>();", { nums, result }, {
          note: `Every subset of ${list(nums)} will be recorded in result: one per call of backtrack, ${Math.pow(2, N)} in all.`, path: [], result
        });
        const path = [];
        const bt = (start, at, parentI) => {
          T.enter(`backtrack(${start}, ${list(path)})`, { short: list(path), at });
          if (!T.dry) T.top.args = { start };
          result.push(path.slice());
          if (!T.dry) T.step("Record the path", "result.add(new ArrayList<>(path));", { start, path, result }, {
            ask: parentI == null ? ask.number("`subsets` calls `backtrack(nums, 0, new ArrayList<>(), result)`. What is `start` in the first call?", 0, "The first call may choose from every index, so start = 0.")
              : ask.number(`\`path.add(nums[${parentI}])\` ran, and the loop calls \`backtrack(nums, i + 1, path, result)\`. What is \`start\` in the new call?`, start, `start = i + 1 = ${parentI} + 1 = ${start}: the new call may only choose values after index ${parentI}. Passing start + 1 instead of i + 1 would choose some values twice.`),
            note: `This call's path, ${list(path)}, is a subset: a copy goes into result (${plural(result.length, "subset")} so far). The copy matters: path itself keeps changing.`, path: path.slice(), result, start
          });
          for (let i = start; i < N; i++) {
            path.push(nums[i]);
            if (!T.dry) T.step("Choose", "path.add(nums[i]);", { start, i, path, result }, {
              ask: ask.choice("What happens next?", next, next[0], `i = ${i} < ${N} = nums.length, so the loop chooses nums[${i}] = ${nums[i]}.`),
              note: `Choose nums[${i}] = ${nums[i]}: path = ${list(path)}. Next, explore every subset that continues after index ${i}.`, path: path.slice(), result, start, i
            });
            bt(i + 1, "backtrack(nums, i + 1, path, result);", i);
            const removed = path.pop();
            if (!T.dry) T.step("Un-choose", "path.remove(path.size() - 1);", { start, i, path, result }, {
              ask: ask.choice("What happens next?", next, next[1], `The loop of the call above has run out of indices (i reached ${N}), so that call returns, and this call removes the value it chose.`),
              note: `Un-choose ${removed}: path = ${list(path)} again, exactly as before the choice, so the next choice starts clean.`, path: path.slice(), result, start, i
            });
          }
          T.leave(null);
        };
        bt(0, "backtrack(nums, 0, new ArrayList<>(), result);", null);
        if (!T.dry) T.step("Return every subset", "return result;", { nums, result }, {
          ask: ask.number("The first call has returned. How many subsets does `subsets` return?", result.length, `Each of the ${N} values is either in a subset or not: 2^${N} = ${result.length}.`),
          note: `result holds all ${result.length} subsets, one per node of the decision tree.`, path: [], result
        });
      };
      const full = dryTree(body);
      const T = liveTracer(S, full, {
        treeName: "Decision tree",
        treeCaption: "each node is one call, labelled with its path",
        valueText: () => "recorded",
        frameText: vars => varsText(vars, ["start", "i"]),
        legend: [["active", "running"], ["waiting", "waiting on the stack"], ["done", "returned"]],
        view: (T2, o) => {
          const st = T2.stats();
          return {
            tree: T2.tree(), frames: T2.stackView(),
            strips: [{ name: "nums", values: nums.slice(), pointers: o.i != null ? [{ name: "i", at: o.i, kind: "a" }] : [], regions: o.start != null && o.start < N ? [{ from: o.start, to: N - 1, label: "may choose", shade: "plain" }] : [], marks: [] }],
            facts: [["path", list(o.path || [])], ["subsets recorded", (o.result || []).length], ["calls so far", `${st.calls} of ${full.length}`]]
          };
        }
      });
      S.set({ invariant: "path holds the values chosen so far, in index order, all from nums[0..start). Each call records path once, then for each i from start on: choose nums[i], explore, un-choose. So path is the same after the loop as before it." });
      body(T);
    }
  });

  // ------------------------------------------------------------ permutations (LeetCode 46)
  W.engine("recursion", "permutations", {
    title: "Permutations with a used[] array",
    code: `static List<List<Integer>> permute(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(nums, new boolean[nums.length], new ArrayList<>(), result);
    return result;
}

static void backtrack(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> result) {
    if (path.size() == nums.length) {
        result.add(new ArrayList<>(path));
        return;
    }
    for (int i = 0; i < nums.length; i++) {
        if (used[i]) {
            continue;
        }
        used[i] = true;
        path.add(nums[i]);
        backtrack(nums, used, path, result);
        path.remove(path.size() - 1);
        used[i] = false;
    }
}`,
    example: { nums: [1, 2, 3] },
    limits: { abs: 99 },
    run(input, S) {
      const nums = input.nums, N = nums.length;
      const fact = k => (k <= 1 ? 1 : k * fact(k - 1));
      const next = ["`result.add(...)`: path is full, so it is recorded", "un-choose: `path.remove(...)` and `used[i] = false`"];
      const body = T => {
        T.enter("permute", { driver: true });
        const result = [];
        T.step("Start with no choices", "List<List<Integer>> result = new ArrayList<>();", { nums, result }, {
          note: `Every ordering of ${list(nums)} will be recorded: ${N}! = ${fact(N)} of them${N ? "" : " (the empty ordering)"}.`, path: [], used: new Array(N).fill(false), result
        });
        const used = new Array(N).fill(false), path = [];
        const bt = (at, lastI) => {
          T.enter(`backtrack(${list(path)})`, { short: list(path), at });
          if (path.length === N) {
            result.push(path.slice());
            if (!T.dry) T.step("Record a full path", "result.add(new ArrayList<>(path));", { used, path, result }, {
              ask: lastI == null ? ask.choice("What happens next?", next, next[0], "nums is empty, so the empty path is already full.")
                : ask.choice("What happens next?", next, next[0], `path = ${list(path)} has all ${N} values, so the check \`path.size() == nums.length\` is true.`),
              note: `${list(path)} is a full permutation: a copy goes into result (${result.length} so far), and the call returns.`, path: path.slice(), used: used.slice(), result
            });
            T.leave(null);
            return;
          }
          let lastTried = null;
          for (let i = 0; i < N; i++) {
            if (used[i]) continue;
            const from = lastTried == null ? 0 : lastTried + 1;
            const skipped = [];
            for (let s = from; s < i; s++) if (used[s]) skipped.push(s);
            const how = lastTried == null ? "The loop starts at i = 0 and takes the first index whose used[i] is false" : `The loop goes on after index ${lastTried}, the value it just un-chose, to the next index whose used[i] is false`;
            lastTried = i;
            used[i] = true;
            path.push(nums[i]);
            if (!T.dry) T.step("Choose", "path.add(nums[i]);", { i, used, path, result }, {
              ask: ask.number(`path = ${list(path.slice(0, -1))}. Which value does the loop choose next?`, nums[i], `${how}${skipped.length ? ` (it skips ${skipped.map(s => `index ${s}`).join(" and ")}, already in path)` : ""}: nums[${i}] = ${nums[i]}.`),
              note: `Choose nums[${i}] = ${nums[i]}: used[${i}] = true and path = ${list(path)}.`, path: path.slice(), used: used.slice(), result, i
            });
            bt("backtrack(nums, used, path, result);", i);
            const removed = path.pop();
            used[i] = false;
            if (!T.dry) T.step("Un-choose", "used[i] = false;", { i, used, path, result }, {
              ask: ask.choice("What happens next?", next, next[1], "The call above has returned, so this call undoes both changes it made before trying the next value."),
              note: `Un-choose ${removed}: path = ${list(path)} and used[${i}] = false, so ${removed} can be chosen again in a later position.`, path: path.slice(), used: used.slice(), result, i
            });
          }
          T.leave(null);
        };
        bt("backtrack(nums, new boolean[nums.length], new ArrayList<>(), result);", null);
        if (!T.dry) T.step("Return every permutation", "return result;", { nums, result }, {
          ask: ask.number("The first call has returned. How many permutations does `permute` return?", result.length, `${N} choices for the first place, ${Math.max(N - 1, 0)} for the next, and so on: ${N}! = ${result.length}.`),
          note: `result holds all ${result.length} orderings, one per leaf of the decision tree.`, path: [], used: used.slice(), result
        });
      };
      const full = dryTree(body);
      const T = liveTracer(S, full, {
        treeName: "Decision tree",
        treeCaption: "each node is one call, labelled with its path; the leaves are the permutations",
        valueText: (v, n) => (byLeaf(n) ? "recorded" : "done"),
        frameText: vars => varsText(vars, ["i"]),
        legend: [["active", "running"], ["waiting", "waiting on the stack"], ["done", "returned"]],
        view: (T2, o) => {
          const st = T2.stats();
          return {
            tree: T2.tree(), frames: T2.stackView(),
            strips: [{ name: "nums", caption: "with used[i] below", values: nums.slice(), pointers: o.i != null ? [{ name: "i", at: o.i, kind: "a" }] : [], regions: [], marks: [], below: (o.used || []).map((u, k) => ({ at: k, text: u ? "used" : "free", tone: u ? "bad" : "ok" })) }],
            facts: [["path", list(o.path || [])], ["permutations recorded", (o.result || []).length], ["calls so far", `${st.calls} of ${full.length}`]]
          };
        }
      });
      function byLeaf(n) { return full.find(x => x.id === n.id).kids.length === 0; }
      S.set({ invariant: "used[i] is true exactly for the indices whose values are in path, in the order they were chosen. A call records path when it is full; otherwise it tries each unused value in turn: choose (mark it, add it), explore, un-choose (remove it, unmark it)." });
      body(T);
    }
  });

  // ------------------------------------------------------------ n-queens (LeetCode 51)
  // The board is the shared matrix part (_framework.js) in view.board, drawn beside the call
  // stack; the decision tree below has one node per call of place, labelled with the column of
  // the queen placed just before the call.
  W.engine("recursion", "n-queens", {
    title: "N-Queens: choose a safe square, explore, un-choose",
    code: `static int n;
static List<Integer> queens;
static Set<Integer> cols, diags, antiDiags;
static List<List<String>> solutions;

static List<List<String>> solveNQueens(int size) {
    n = size;
    queens = new ArrayList<>();
    cols = new HashSet<>();
    diags = new HashSet<>();
    antiDiags = new HashSet<>();
    solutions = new ArrayList<>();
    place(0);
    return solutions;
}

static void place(int row) {
    if (row == n) {
        solutions.add(board());
        return;
    }
    for (int col = 0; col < n; col++) {
        if (cols.contains(col) || diags.contains(row - col) || antiDiags.contains(row + col)) {
            continue;
        }
        queens.add(col);
        cols.add(col);
        diags.add(row - col);
        antiDiags.add(row + col);
        place(row + 1);
        queens.removeLast();
        cols.remove(col);
        diags.remove(row - col);
        antiDiags.remove(row + col);
    }
}

static List<String> board() {
    List<String> rows = new ArrayList<>();
    for (int col : queens) {
        char[] line = new char[n];
        Arrays.fill(line, '.');
        line[col] = 'Q';
        rows.add(new String(line));
    }
    return rows;
}`,
    example: { n: 4 },
    limits: { abs: 99 },
    validate: input => (input.n < 1 || input.n > 6 ? { field: "n", message: "n must be from 1 to 6 (n = 6 already takes about 300 steps)." } : null),
    run(input, S) {
      const N = input.n;
      const setText = s => "[" + Array.from(s).sort((a, b) => a - b).map(num).join(", ") + "]";
      const attackedBy = (q, r, c) => q.some((qc, qr) => qc === c || qr - qc === r - c || qr + qc === r + c);
      const why = (q, r, c) => {
        const out = [];
        q.forEach((qc, qr) => {
          if (qc === c) out.push(`column ${c} holds row ${qr}'s queen`);
          else if (qr - qc === r - c) out.push(`(${r}, ${c}) shares row ${qr}'s diagonal (row − col = ${num(r - c)})`);
          else if (qr + qc === r + c) out.push(`(${r}, ${c}) shares row ${qr}'s anti-diagonal (row + col = ${r + c})`);
        });
        return out[0] || "";
      };
      const body = T => {
        T.enter(`solveNQueens(${N})`, { driver: true });
        const queens = [], cols = new Set(), diags = new Set(), anti = new Set(), solutions = [];
        const sets = () => ({ cols: W.enc.set(cols), diags: W.enc.set(diags), antiDiags: W.enc.set(anti) });
        const state = extra => Object.assign({ queens: queens.slice(), cols: new Set(cols), diags: new Set(diags), anti: new Set(anti), solutions: solutions.length }, extra);
        if (!T.dry) T.step("Start with an empty board", "solutions = new ArrayList<>();", Object.assign({ n: N, queens: [] }, sets(), { solutions: [] }), {
          note: `n = ${N}: one queen per row, so each call place(row) puts a queen in its row and calls place(row + 1). The three sets say in O(1) whether a square is attacked: its column, its row − col (a diagonal) and its row + col (an anti-diagonal).`,
          s: state({})
        });
        let prevEvent = "start";               // what the step before this one was: start, choose, unchoose, solution
        const place = (row, at) => {
          T.enter(`place(${row})`, { short: row === 0 ? "start" : `c=${queens[queens.length - 1]}`, at });
          if (row === N) {
            solutions.push(queens.map(c => ".".repeat(c) + "Q" + ".".repeat(N - c - 1)));
            const BASE = ["`row == n`: record the board as a solution, then return", "look for a safe square in row n", "return without recording anything"];
            if (!T.dry) T.step("Record a full board", "solutions.add(board());", { row, queens: queens.slice(), solutions: solutions.map(b => b.slice()) }, {
              ask: ask.choice(`Row ${N - 1}'s queen is placed, so \`place(${N})\` starts with row = ${N} = n. What does it do?`, BASE, BASE[0], `Every row from 0 to ${N - 1} has a queen and no two attack each other, so the board is a solution.`),
              note: `Solution ${solutions.length}: ${solutions[solutions.length - 1].join(" / ")}. The search goes on: the calls below return, and their loops try the remaining columns.`,
              s: state({ solved: true })
            });
            prevEvent = "solution";
            T.leave(null);
            return;
          }
          let from = 0;
          for (let col = 0; col < N; col++) {
            if (cols.has(col) || diags.has(row - col) || anti.has(row + col)) continue;
            const skipped = [];
            for (let c = from; c < col; c++) skipped.push(why(queens, row, c));
            queens.push(col); cols.add(col); diags.add(row - col); anti.add(row + col);
            if (!T.dry) T.step("Choose a safe square", "antiDiags.add(row + col);", Object.assign({ row, col, queens: queens.slice() }, sets()), {
              ask: ask.number(from === 0 ? `\`place(${row})\` starts its loop at col = 0 and takes the first square of row ${row} that no queen attacks. Which column does it choose?` : `Row ${row} took its queen back from column ${from - 1}, and the loop goes on from col = ${from}. Which column does it choose?`, col, `${skipped.length ? skipped.join("; ") + ". " : ""}Column ${col} is free: no queen shares its column, row − col = ${num(row - col)} or row + col = ${row + col}.`),
              note: `Queen in row ${row}, column ${col}: ${col}, ${num(row - col)} and ${row + col} go into cols, diags and antiDiags. Next, place(${row + 1}) looks at row ${row + 1}.`,
              s: state({ row, col, at: [row, col], atText: "new" })
            });
            prevEvent = "choose";
            place(row + 1, "place(row + 1);");
            const cameFrom = prevEvent;
            queens.pop(); cols.delete(col); diags.delete(row - col); anti.delete(row + col);
            const WHY = [`row ${row + 1} has no safe square: a dead end`, "the board was full: a solution was recorded", `row ${row + 1} has tried all its columns`];
            const answer = cameFrom === "choose" ? WHY[0] : cameFrom === "solution" ? WHY[1] : WHY[2];
            if (!T.dry) T.step("Un-choose and try the next column", "antiDiags.remove(row + col);", Object.assign({ row, col, queens: queens.slice() }, sets()), {
              ask: ask.choice(`\`place(${row + 1})\` has returned to row ${row}, which now takes its queen back from column ${col}. Why did place(${row + 1}) return?`, row + 1 === N ? [WHY[1], WHY[0]] : WHY, answer, cameFrom === "choose" ? `place(${row + 1}) found every square of row ${row + 1} attacked, so its loop ended without a choice.` : cameFrom === "solution" ? `row + 1 = ${N} = n: the base case recorded the board and returned at once.` : `place(${row + 1}) un-chose its last queen and had no column left to try, so its loop ended.`),
              note: `${col}, ${num(row - col)} and ${row + col} leave the sets, so the board is exactly as it was before this choice.${col < N - 1 ? ` The loop goes on with column ${col + 1}.` : ` Column ${col} was the last one, so place(${row}) returns too.`}`,
              s: state({ row, col, at: [row, col], atText: "back" })
            });
            prevEvent = "unchoose";
            from = col + 1;
          }
          T.leave(null);
        };
        place(0, "place(0);");
        if (!T.dry) T.step("Return every solution", "return solutions;", { solutions: solutions.map(b => b.slice()) }, {
          ask: ask.number(`Every call has returned. How many solutions does \`solveNQueens(${N})\` return?`, solutions.length, solutions.length ? `The search recorded ${solutions.length === 1 ? "one board" : solutions.length + " boards"}, one per leaf at row = n.` : `No branch reached row ${N}: ${N} queens cannot be placed on a ${N} × ${N} board.`),
          note: `${solutions.length} ${solutions.length === 1 ? "solution" : "solutions"}. The sets make each check O(1), and a branch stops at the first row with no safe square, so the search visits far fewer boards than the ${N}^${N} ways to put one queen in each row.`,
          s: state({ done: true })
        });
      };
      const full = dryTree(body);
      const leafWord = node => (node.kids.length ? "done" : Number(/\d+/.exec(node.label)[0]) === N ? "solution" : "dead end");
      const T = liveTracer(S, full, {
        treeName: "Decision tree",
        treeCaption: "one node per call place(row); a node's label is the column of the queen placed just before the call",
        slot: 3.2,
        valueText: (v, node) => leafWord(node),
        frameText: vars => varsText(vars, ["row", "col"]),
        legend: [["active", "running"], ["waiting", "waiting on the stack"], ["done", "returned: done, dead end or solution"]],
        view: (T2, o) => {
          const s = o.s || {};
          const q = s.queens || [];
          const rows = [], cells = [];
          for (let r = 0; r < N; r++) {
            const row = [], crow = [];
            for (let c = 0; c < N; c++) {
              const queen = q[r] === c;
              let cell = queen ? { shade: "solid", tone: s.solved ? "ok" : "accent" } : r >= q.length && attackedBy(q, r, c) ? { shade: "hatch", muted: true } : {};
              if (s.at && s.at[0] === r && s.at[1] === c) cell = Object.assign({}, cell, { ring: true, sub: s.atText });
              row.push(queen ? "Q" : "");
              crow.push(cell);
            }
            rows.push(row);
            cells.push(crow);
          }
          const st = T2.stats();
          const board = {
            name: "board", caption: `${N} × ${N}; the rows without a queen show which squares are attacked`, rows, cells, corner: "row",
            rowPointers: s.row != null ? [{ name: "row", at: s.row, kind: "a" }] : [], colPointers: s.col != null ? [{ name: "col", at: s.col, kind: "b" }] : [],
            legend: [["solid", "a queen (Q)"], ["hatch", "attacked: a queen shares its column or a diagonal"], ["ring", "the square this step is about"]],
            describe: `Board, ${N} by ${N}: ${q.length ? q.map((c, r) => `row ${r} has its queen in column ${c}`).join(", ") : "no queens"}.${s.at ? ` This step is about row ${s.at[0]}, column ${s.at[1]}.` : ""}`
          };
          return {
            board, tree: T2.tree(), frames: T2.stackView(),
            facts: [["cols", setText(s.cols || [])], ["diags: row − col", setText(s.diags || [])], ["antiDiags: row + col", setText(s.anti || [])], ["solutions", s.solutions || 0], ["calls so far", `${st.calls} of ${full.length}`]]
          };
        }
      });
      S.set({ invariant: "Rows 0..row − 1 hold one queen each, and no two of them attack each other. cols, diags and antiDiags hold exactly their columns, row − col values and row + col values, so a square is safe when its column and both of its diagonal values are free." });
      body(T);
    }
  });
})();
