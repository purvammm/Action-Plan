/* range.js · the "Range-query visualiser" family: a segment tree with node ranges, update paths
 * and query decomposition; a Fenwick tree with lowest-set-bit jumps (the index in binary under
 * each cell); a sparse table of overlapping power-of-two blocks; and a lazy segment tree whose
 * tags are pushed down on demand. The trees use the shared part W.parts.tree (recursion.js);
 * every node is drawn with its sum as the label and its range [lo, hi] under it.
 *
 * Each engine records the steps of the Java method in practice/widgets/range/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). The segment trees record "op", the running
 * query's kind, on every step, and the whole tree array (4n entries; unused ones stay 0). */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, idiv } = W;
  const { esc, num, plural } = W._h;

  W.renderer("range", {
    render(step, ctx) {
      const v = step.view || {};
      const tree = v.tree ? (W.parts.tree ? W.parts.tree(v.tree, ctx) : `<p class="wg-empty">${esc(W.parts.describe({ caption: "" }))}</p>`) : "";
      return `<div class="rq">${tree ? `<div class="rq-tree">${tree}</div>` : ""}<div class="rq-rest">${W.parts.view({ strips: v.strips, facts: v.facts, list: v.list, callout: v.callout }, ctx)}</div></div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = [];
      if (v.tree && W.parts.describeTree) out.push(W.parts.describeTree(v.tree));
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, list: v.list, callout: v.callout });
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ") + ".";
    }
  });

  // ------------------------------------------------------------ shared helpers
  const list = a => "[" + a.map(num).join(", ") + "]";
  const range = (lo, hi) => (lo === hi ? `[${lo}]` : `[${lo}, ${hi}]`);
  /** The nodes a recursive build creates, in node order: [{ node, lo, hi }]. */
  function segNodes(n) {
    const out = [];
    const walk = (node, lo, hi) => {
      out.push({ node, lo, hi });
      if (lo === hi) return;
      const mid = lo + idiv(hi - lo, 2);
      walk(2 * node, lo, mid);
      walk(2 * node + 1, mid + 1, hi);
    };
    if (n > 0) walk(1, 0, n - 1);
    return out.sort((a, b) => a.node - b.node);
  }
  function build(tree, nums, node, lo, hi) {
    if (lo === hi) { tree[node] = nums[lo]; return; }
    const mid = lo + idiv(hi - lo, 2);
    build(tree, nums, 2 * node, lo, mid);
    build(tree, nums, 2 * node + 1, mid + 1, hi);
    tree[node] = tree[2 * node] + tree[2 * node + 1];
  }
  /**
   * The tree spec. marks: Map(node → state word) for the nodes classified in this query; cur: the
   * node being visited; labelOf/subOf customise the text. States: active (visiting), waiting
   * (partial overlap or on the update path), memo (inside: used whole), skipped (outside),
   * sift (changed on the way up).
   */
  function treeSpec(nodes, tree, o) {
    const marks = o.marks || new Map();
    const TAG = { inside: "inside", outside: "outside", split: "split", path: "path", changed: "changed", leaf: "set", pushed: "pushed" };
    const STATE = { inside: "memo", outside: "skipped", split: "waiting", path: "waiting", changed: "sift", leaf: "sift", pushed: "child" };
    return {
      name: "segment tree", caption: "node k has children 2k and 2k + 1; each node holds the sum of its range",
      nodes: nodes.map(nd => {
        const m = marks.get(nd.node);
        const cur = nd.node === o.cur;
        return { id: nd.node, parent: nd.node > 1 ? idiv(nd.node, 2) : null, label: num(tree[nd.node]), sub: (o.subOf ? o.subOf(nd) : range(nd.lo, nd.hi)), state: cur ? "active" : m ? STATE[m] : "plain", tag: cur ? (m ? TAG[m] : "node " + nd.node) : m ? TAG[m] : "" };
      }),
      legend: o.legend,
      slot: 3.2
    };
  }
  const queryLegend = [["active", "the node being visited"], ["waiting", "split: partial overlap"], ["memo", "inside [l, r]: its sum is used whole"], ["skipped", "outside [l, r]: returns 0"]];
  const updateLegend = [["active", "the node being visited"], ["waiting", "on the path down"], ["sift", "changed"]];
  const queryList = (queries, cur) => ({ caption: "queries", items: queries.map((q, k) => ({ text: `\`${q[0]}(${q.slice(1).join(", ")})\``, tone: k === cur ? "accent" : "", mark: k === cur ? "now" : k < cur ? "done" : "" })) });
  function checkQueries(input, shapes) {
    const n = input.nums.length;
    if (!n) return { field: "nums", message: "nums needs at least one value." };
    for (let k = 0; k < input.queries.length; k++) {
      const q = input.queries[k];
      const e = shapes(q, n);
      if (e) return { field: "queries", message: `queries[${k}] = [${q.map(x => (typeof x === "string" ? `'${x}'` : x)).join(", ")}]: ${e}` };
    }
    return null;
  }
  const inRange = (i, n) => i >= 0 && i < n;
  const lrCheck = (l, r, n) => (inRange(l, n) && inRange(r, n) && l <= r ? null : `l and r must satisfy 0 <= l <= r <= ${n - 1}.`);

  // ================================================================ segment tree
  W.engine("range", "segment-tree", {
    title: "Segment tree: node ranges, update paths and query decomposition",
    code: `record Query(String op, int a, int b) { }

static long[] tree;
static int n;

static List<Long> process(int[] nums, Query[] queries) {
    n = nums.length;
    tree = new long[4 * n];
    build(nums, 1, 0, n - 1);
    List<Long> results = new ArrayList<>();
    for (Query q : queries) {
        if (q.op().equals("set")) {
            update(1, 0, n - 1, q.a(), q.b());
        } else {
            long result = query(1, 0, n - 1, q.a(), q.b());
            results.add(result);
        }
    }
    return results;
}

static void build(int[] nums, int node, int lo, int hi) {
    if (lo == hi) {
        tree[node] = nums[lo];
        return;
    }
    int mid = lo + (hi - lo) / 2;
    build(nums, 2 * node, lo, mid);
    build(nums, 2 * node + 1, mid + 1, hi);
    tree[node] = tree[2 * node] + tree[2 * node + 1];
}

static void update(int node, int lo, int hi, int i, int value) {
    if (lo == hi) {
        tree[node] = value;
        return;
    }
    int mid = lo + (hi - lo) / 2;
    if (i <= mid) {
        update(2 * node, lo, mid, i, value);
    } else {
        update(2 * node + 1, mid + 1, hi, i, value);
    }
    tree[node] = tree[2 * node] + tree[2 * node + 1];
}

static long query(int node, int lo, int hi, int l, int r) {
    if (r < lo || hi < l) {
        return 0;
    }
    if (l <= lo && hi <= r) {
        return tree[node];
    }
    int mid = lo + (hi - lo) / 2;
    return query(2 * node, lo, mid, l, r) + query(2 * node + 1, mid + 1, hi, l, r);
}`,
    example: { nums: [5, 2, 7, 1, 3, 4], queries: [["sum", 1, 4], ["set", 2, 0], ["sum", 0, 3]] },
    limits: { len: 8, items: 6, abs: 999 },
    validate: input => checkQueries(input, (q, n) => (q[0] === "sum" ? lrCheck(q[1], q[2], n) : inRange(q[1], n) ? null : `i must be an index from 0 to ${n - 1}.`)),
    run(input, S) {
      const nums = input.nums.slice(), queries = input.queries, n = nums.length;
      const tree = new Array(4 * n).fill(0);
      const nodes = segNodes(n);
      let marks = new Map(), qi = -1, l = -1, r = -1, at = -1, pieces = [];
      const results = [];
      const view = (o) => {
        o = o || {};
        const q = queries[qi];
        const regions = [];
        if (q && q[0] === "sum") regions.push({ from: l, to: r, label: `query [${l}, ${r}]`, shade: "hatch" });
        if (o.node != null) regions.push({ from: o.lo, to: o.hi, label: `node ${o.node}: ${range(o.lo, o.hi)}`, shade: "dots" });
        return {
          tree: treeSpec(nodes, tree, { marks, cur: o.node, legend: q && q[0] === "set" ? updateLegend : queryLegend }),
          strips: [{ name: "nums", caption: "the array now", values: nums.map(num), pointers: q && q[0] === "set" ? [{ name: "i", at, kind: "c" }] : [], regions }],
          facts: [["query", q ? `${q[0]}(${q.slice(1).join(", ")})` : "none yet"]].concat(q && q[0] === "sum" ? [["pieces so far", pieces.length ? pieces.map(p => `${range(p.lo, p.hi)} = ${num(p.v)}`).join(" + ") : "none"], ["sum so far", num(pieces.reduce((a, p) => a + p.v, 0))]] : []).concat(results.length ? [["results", list(results)]] : []),
          list: queryList(queries, qi)
        };
      };
      S.set({ invariant: "tree[node] is the sum of nums over the node's range [lo, hi], and the children split it at mid = lo + (hi - lo) / 2. A query adds whole nodes that lie inside [l, r] and returns 0 for nodes outside it; only nodes that overlap partly are split, at most two per level, so a query visits O(log n) nodes." });
      build(tree, nums, 1, 0, n - 1);
      S.step("Build the tree", "build(nums, 1, 0, n - 1);", { tree: tree.slice() }, {
        note: `${plural(nodes.length, "node")} for ${plural(n, "value")}. The root, node 1, holds the total ${num(tree[1])}.`,
        view: view()
      });
      const qopts = ["outside [l, r]: return 0", "inside [l, r]: return tree[node]", "partial overlap: ask both children"];
      const dopts = ["left child: i <= mid", "right child: i > mid"];
      const update = (node, lo, hi, i, value) => {
        if (lo === hi) {
          tree[node] = value;
          nums[i] = value;
          marks.set(node, "leaf");
          S.step("Update: walk down to the leaf", "tree[node] = value;", { op: "set", node, lo, hi, i, value, tree: tree.slice() }, {
            ask: ask.number(`The path reaches the leaf for index ${i}. Which node is it?`, node, `Each step down doubles the node number (plus 1 for a right child), so the leaf for ${i} is node ${node}.`),
            note: `Leaf ${node} covers ${range(lo, hi)}: tree[${node}] = ${num(value)}. Its ancestors still hold old sums.`,
            view: view({ node, lo, hi })
          });
          return;
        }
        const mid = lo + idiv(hi - lo, 2);
        marks.set(node, "path");
        S.step("Update: walk down to the leaf", "if (i <= mid) {", { op: "set", node, lo, hi, mid, i, value, tree: tree.slice() }, {
          ask: ask.choice(`Node ${node} covers ${range(lo, hi)}. Which child holds index ${i}?`, dopts, i <= mid ? dopts[0] : dopts[1], `mid = ${lo} + (${hi} - ${lo}) / 2 = ${mid}, and ${i} ${i <= mid ? "<=" : ">"} ${mid}.`),
          note: `mid = ${mid}: the left child ${2 * node} covers ${range(lo, mid)} and the right child ${2 * node + 1} covers ${range(mid + 1, hi)}.`,
          view: view({ node, lo, hi })
        });
        if (i <= mid) update(2 * node, lo, mid, i, value);
        else update(2 * node + 1, mid + 1, hi, i, value);
        const old = tree[node];
        tree[node] = tree[2 * node] + tree[2 * node + 1];
        marks.set(node, "changed");
        S.step("Update: recompute the sums on the way up", ["tree[node] = tree[2 * node] + tree[2 * node + 1];", 2], { op: "set", node, lo, hi, i, value, tree: tree.slice() }, {
          ask: ask.number(`Back at node ${node} ${range(lo, hi)}: \`tree[node] = tree[${2 * node}] + tree[${2 * node + 1}]\`. What is it now?`, tree[node], `${num(tree[2 * node])} + ${num(tree[2 * node + 1])} = ${num(tree[node])}.`),
          note: `tree[${node}] goes from ${num(old)} to ${num(tree[node])}. Only the ${plural(Math.ceil(Math.log2(Math.max(2, n))) + 1, "node")} on the path change: O(log n).`,
          view: view({ node, lo, hi })
        });
      };
      const query = (node, lo, hi, ql, qr) => {
        if (qr < lo || hi < ql) {
          marks.set(node, "outside");
          S.step("Query: split [l, r] into nodes", "return 0;", { op: "sum", node, lo, hi, l: ql, r: qr, tree: tree.slice() }, {
            ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the query is [${ql}, ${qr}]. What does \`query\` do here?`, qopts, qopts[0], `${range(lo, hi)} does not overlap [${ql}, ${qr}].`),
            note: `Node ${node} is outside the query: it adds 0.`,
            view: view({ node, lo, hi })
          });
          return 0;
        }
        if (ql <= lo && hi <= qr) {
          marks.set(node, "inside");
          pieces.push({ lo, hi, v: tree[node] });
          S.step("Query: split [l, r] into nodes", "return tree[node];", { op: "sum", node, lo, hi, l: ql, r: qr, tree: tree.slice() }, {
            ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the query is [${ql}, ${qr}]. What does \`query\` do here?`, qopts, qopts[1], `${range(lo, hi)} lies inside [${ql}, ${qr}].`),
            note: `Node ${node} lies inside the query, so its sum ${num(tree[node])} is used whole, without visiting its children.`,
            view: view({ node, lo, hi })
          });
          return tree[node];
        }
        marks.set(node, "split");
        S.step("Query: split [l, r] into nodes", ["int mid = lo + (hi - lo) / 2;", 3], { op: "sum", node, lo, hi, l: ql, r: qr, tree: tree.slice() }, {
          ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the query is [${ql}, ${qr}]. What does \`query\` do here?`, qopts, qopts[2], `${range(lo, hi)} overlaps [${ql}, ${qr}] only partly.`),
          note: `Node ${node} overlaps the query partly: the answer is the left child's part plus the right child's part.`,
          view: view({ node, lo, hi })
        });
        const mid = lo + idiv(hi - lo, 2);
        return query(2 * node, lo, mid, ql, qr) + query(2 * node + 1, mid + 1, hi, ql, qr);
      };
      queries.forEach((q, k) => {
        qi = k; marks = new Map(); pieces = [];
        if (q[0] === "set") {
          at = q[1]; l = r = -1;
          update(1, 0, n - 1, q[1], q[2]);
        } else {
          at = -1; l = q[1]; r = q[2];
          const result = query(1, 0, n - 1, q[1], q[2]);
          results.push(result);
          S.step("Answer the query", "results.add(result);", { op: "sum", result, results: results.slice(), tree: tree.slice() }, {
            ask: ask.number(`What does \`query(1, 0, ${n - 1}, ${l}, ${r})\` return?`, result, `${pieces.map(p => num(p.v)).join(" + ") || "0"} = ${num(result)}.`),
            note: `sum(${l}, ${r}) = ${num(result)}, from ${plural(pieces.length, "whole node")}: ${pieces.map(p => range(p.lo, p.hi)).join(", ") || "none"}.`,
            view: view()
          });
        }
      });
      qi = queries.length; marks = new Map(); pieces = [];
      S.step("Return the answers", "return results;", { results: results.slice(), tree: tree.slice() }, {
        ask: ask.number("All queries are done. What does the root, `tree[1]`, hold?", tree[1], `The root covers the whole array: ${nums.map(num).join(" + ")} = ${num(tree[1])}.`),
        note: `results = ${list(results)}. Each update and each query costs O(log n); the build costs O(n).`,
        view: view()
      });
    }
  });

  // ================================================================ Fenwick tree
  const bin = (i, bits) => i.toString(2).padStart(bits, "0");
  W.engine("range", "fenwick", {
    title: "Fenwick tree: lowest-set-bit jumps",
    code: `record Query(String op, int i, int delta) { }

static List<Long> process(int[] nums, Query[] queries) {
    long[] tree = new long[nums.length + 1];
    for (int k = 0; k < nums.length; k++) {
        add(tree, k, nums[k]);
    }
    List<Long> results = new ArrayList<>();
    for (Query q : queries) {
        if (q.op().equals("add")) {
            add(tree, q.i(), q.delta());
        } else {
            results.add(prefixSum(tree, q.i()));
        }
    }
    return results;
}

static void add(long[] tree, int i, int delta) {
    for (i++; i < tree.length; i += i & -i) {
        tree[i] += delta;
    }
}

static long prefixSum(long[] tree, int i) {
    long sum = 0;
    for (i++; i > 0; i -= i & -i) {
        sum += tree[i];
    }
    return sum;
}`,
    example: { nums: [3, 1, 4, 1, 5, 9, 2, 6], queries: [["sum", 6], ["add", 2, 5], ["sum", 3]] },
    limits: { len: 12, items: 6, abs: 999 },
    validate: input => checkQueries(input, (q, n) => (inRange(q[1], n) ? null : `i must be an index from 0 to ${n - 1}.`)),
    run(input, S) {
      const nums = input.nums.slice(), queries = input.queries, n = nums.length;
      const tree = new Array(n + 1).fill(0);
      const bits = Math.max(1, n.toString(2).length);
      let qi = -1, jumps = [], cur = -1, sumNow = null;
      const results = [];
      const view = () => {
        const q = queries[qi];
        const low = cur > 0 ? cur & -cur : 0;
        return {
          strips: [
            { name: "nums", caption: "the array now (0-based)", values: nums.map(num), pointers: q ? [{ name: q[0] === "sum" ? "up to" : "i", at: q[1], kind: "c" }] : [], regions: cur > 0 ? [{ from: cur - low, to: cur - 1, label: `tree[${cur}] covers ${low === 1 ? "1 value" : low + " values"}`, shade: "hatch" }] : [] },
            { name: "tree", caption: "1-based: tree[i] sums the lowbit(i) values that end at index i - 1 of nums", values: tree.slice(1).map(num), base: 1, pointers: cur > 0 ? [{ name: "i", at: cur - 1, kind: "a" }] : [], below: tree.slice(1).map((_, k) => ({ at: k, text: bin(k + 1, bits), tone: k + 1 === cur ? "ok" : "muted" })), belowLabel: "Under each cell: its index in binary. lowbit(i) = i & -i is the lowest 1." }
          ],
          facts: [["query", q ? `${q[0]}(${q.slice(1).join(", ")})` : "build"], ["i", cur > 0 ? `${cur} = ${bin(cur, bits)}` : "-"], ["lowbit", cur > 0 ? `${low} = ${bin(low, bits)}` : "-"]].concat(sumNow != null ? [["sum", num(sumNow)]] : []).concat(results.length ? [["results", list(results)]] : []),
          list: { caption: q ? (q[0] === "sum" ? "indices read so far (i -= i & -i)" : "indices updated so far (i += i & -i)") : "queries", items: q ? jumps.map(j => ({ text: `${j} = ${bin(j, bits)}${q[0] === "sum" ? `, tree[${j}] = ${num(tree[j])}` : ""}` })) : queries.map(x => ({ text: `\`${x[0]}(${x.slice(1).join(", ")})\`` })) }
        };
      };
      S.set({ invariant: "tree[i] holds the sum of nums over the lowbit(i) indices ending at i (1-based). A prefix sum up to i adds tree[i] and drops the lowest set bit of i until i is 0; an add at i updates tree[i] and adds the lowest set bit until i passes n. Either way at most log2(n) + 1 cells: O(log n)." });
      const add = (i, delta, tracing) => {
        let first = true;
        for (i++; i < tree.length; i += i & -i) {
          const prev = jumps.length ? jumps[jumps.length - 1] : null;
          tree[i] += delta;
          if (tracing) {
            cur = i; jumps.push(i);
            S.step("Add: climb by the lowest set bit", "tree[i] += delta;", { op: "add", i, lowbit: i & -i, delta, tree: tree.slice() }, {
              ask: first ? ask.number(`\`add(tree, ${i - 1}, ${num(delta)})\` starts with \`i++\`. Which index of tree is updated first?`, i, `The 0-based index ${i - 1} is ${i} in the 1-based tree.`) : ask.number(`i was ${prev} = ${bin(prev, bits)}; \`i += i & -i\` adds its lowest set bit. Which index is updated next?`, i, `${prev} + ${prev & -prev} = ${i} (${bin(i, bits)}).`),
              note: `tree[${i}] += ${num(delta)}, so it is ${num(tree[i])}: it covers ${range(i - (i & -i), i - 1)} of nums, which includes index ${queries[qi][1]}.`,
              view: view()
            });
            first = false;
          }
        }
      };
      const prefixSum = i => {
        let sum = 0, first = true;
        for (i++; i > 0; i -= i & -i) {
          const prev = jumps.length ? jumps[jumps.length - 1] : null;
          sum += tree[i];
          cur = i; jumps.push(i); sumNow = sum;
          S.step("Sum: descend by the lowest set bit", "sum += tree[i];", { op: "sum", i, lowbit: i & -i, sum, tree: tree.slice() }, {
            ask: first ? ask.number(`\`prefixSum(tree, ${i - 1})\` starts with \`i++\`. Which index of tree is read first?`, i, `The 0-based index ${i - 1} is ${i} in the 1-based tree.`) : ask.number(`i was ${prev} = ${bin(prev, bits)}; \`i -= i & -i\` drops its lowest set bit. Which index is read next?`, i, `${prev} - ${prev & -prev} = ${i} (${bin(i, bits)}).`),
            note: `sum += tree[${i}] = ${num(tree[i])}, covering ${range(i - (i & -i), i - 1)}: sum = ${num(sum)}.${i - (i & -i) === 0 ? " Dropping the last set bit gives 0, so the loop ends and prefixSum returns sum." : ""}`,
            view: view()
          });
          first = false;
        }
        return sum;
      };
      for (let k = 0; k < n; k++) add(k, nums[k], false);
      S.step("Build: add each value", "List<Long> results = new ArrayList<>();", { tree: tree.slice() }, {
        note: `The build calls add once per value (those steps are not shown): O(n log n). tree = ${list(tree.slice(1))} for indices 1 to ${n}.`,
        view: view()
      });
      queries.forEach((q, k) => {
        qi = k; jumps = []; cur = -1; sumNow = null;
        if (q[0] === "add") { nums[q[1]] += q[2]; add(q[1], q[2], true); }
        else results.push(prefixSum(q[1]));
      });
      qi = queries.length; jumps = []; cur = -1; sumNow = null;
      const lastSum = results.length ? results[results.length - 1] : null;
      S.step("Return the answers", "return results;", { results: results.slice(), tree: tree.slice() }, {
        ask: lastSum != null ? ask.number("All queries are done. What was the answer to the last prefix query?", lastSum, `results = ${list(results)}.`) : ask.number("All queries are done. How many prefix queries were answered?", 0, "There was no sum query."),
        note: `results = ${list(results)}. A Fenwick tree needs only n + 1 longs and two short loops; a range sum [l, r] is prefixSum(r) - prefixSum(l - 1).`,
        view: view()
      });
    }
  });

  // ================================================================ sparse table
  W.engine("range", "sparse-table", {
    title: "Sparse table: range minimum with overlapping blocks",
    code: `static int[] rangeMin(int[] nums, int[][] queries) {
    int n = nums.length;
    int levels = 1;
    while ((1 << levels) <= n) {
        levels++;
    }
    int[][] table = new int[levels][n];
    table[0] = nums.clone();
    for (int j = 1; j < levels; j++) {
        for (int i = 0; i + (1 << j) <= n; i++) {
            table[j][i] = Math.min(table[j - 1][i], table[j - 1][i + (1 << (j - 1))]);
        }
    }
    int[] answers = new int[queries.length];
    for (int q = 0; q < queries.length; q++) {
        int l = queries[q][0], r = queries[q][1];
        int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);
        int answer = Math.min(table[k][l], table[k][r - (1 << k) + 1]);
        answers[q] = answer;
    }
    return answers;
}`,
    example: { nums: [5, 2, 7, 1, 3, 4, 6], queries: [[1, 4], [4, 6], [2, 2]] },
    limits: { len: 10, items: 6, abs: 999 },
    validate: input => {
      if (!input.nums.length) return { field: "nums", message: "nums needs at least one value." };
      for (let k = 0; k < input.queries.length; k++) { const e = lrCheck(input.queries[k][0], input.queries[k][1], input.nums.length); if (e) return { field: "queries", message: `queries[${k}] = [${input.queries[k].join(", ")}]: ${e}` }; }
      return null;
    },
    run(input, S) {
      const nums = input.nums, queries = input.queries, n = nums.length;
      let levels = 1;
      while ((1 << levels) <= n) levels++;
      const table = Array.from({ length: levels }, () => new Array(n).fill(0));
      let filled = 0;
      const copy = () => table.map(r => r.slice());
      const view = (o) => {
        o = o || {};
        const regions = [];
        if (o.fill) regions.push({ from: o.i, to: o.i + (1 << o.j) - 1, label: `table[${o.j}][${o.i}] covers ${1 << o.j}`, shade: "hatch" });
        if (o.q) {
          regions.push({ from: o.l, to: o.l + (1 << o.k) - 1, label: `block from l`, shade: "hatch" });
          regions.push({ from: o.r - (1 << o.k) + 1, to: o.r, label: `block ending at r`, shade: "dots" });
        }
        const rows = [];
        for (let j = 0; j < levels; j++) {
          const width = n - (1 << j) + 1;
          if (width <= 0) continue;
          const marks = [];
          if (o.fill && j === o.j) marks.push({ at: o.i, text: "new", tone: "accent" });
          if (o.fill && j === o.j - 1) { marks.push({ at: o.i, text: "left half", tone: "warn" }); marks.push({ at: o.i + (1 << (o.j - 1)), text: "right half", tone: "warn" }); }
          if (o.q && o.k != null && j === o.k) { marks.push({ at: o.l, text: "from l", tone: "accent" }); if (o.r - (1 << o.k) + 1 !== o.l) marks.push({ at: o.r - (1 << o.k) + 1, text: "to r", tone: "accent" }); else marks[marks.length - 1].text = "from l = to r"; }
          const ready = j === 0 || (o.done || 0) > j || (o.fill && j < o.j) || o.q || o.end;
          rows.push({ name: `row ${j}`, caption: `minimum of ${1 << j} value${j ? "s" : ""} starting at i`, values: table[j].slice(0, width).map((x, i) => (ready || (o.fill && j === o.j && i <= o.i) ? num(x) : "")), marks });
        }
        return {
          strips: [{ name: "nums", caption: "", values: nums.map(num), regions }].concat(rows),
          facts: [["levels", levels]].concat(o.q ? [["query", `[${o.l}, ${o.r}], length ${o.r - o.l + 1}`], ["k", o.k != null ? `${o.k}: blocks of ${1 << o.k}` : "-"]].concat(o.answer != null ? [["answer", num(o.answer)]] : []) : [])
        };
      };
      S.set({ invariant: "table[j][i] is the minimum of the 2^j values nums[i .. i + 2^j - 1], built from two halves of length 2^(j - 1) in row j - 1. A query [l, r] picks the largest k with 2^k <= r - l + 1; the block from l and the block ending at r both have length 2^k, overlap, and together cover [l, r]." });
      table[0] = nums.slice();
      S.step("Row 0 is the array itself", "table[0] = nums.clone();", { levels, table: copy() }, {
        note: `${plural(levels, "row")}: row j holds blocks of length 2^j, as long as a block fits (2^j <= ${n}).`,
        view: view({ done: 1 })
      });
      for (let j = 1; j < levels; j++) {
        for (let i = 0; i + (1 << j) <= n; i++) {
          const a = table[j - 1][i], b = table[j - 1][i + (1 << (j - 1))];
          table[j][i] = Math.min(a, b);
          filled++;
          S.step("Fill row j from two halves in row j - 1", "table[j][i] = Math.min(table[j - 1][i], table[j - 1][i + (1 << (j - 1))]);", { j, i, table: copy() }, {
            ask: ask.number(`\`table[${j}][${i}]\` is the minimum of nums[${i} .. ${i + (1 << j) - 1}], from two halves in row ${j - 1}. What is it?`, table[j][i], `min(table[${j - 1}][${i}] = ${num(a)}, table[${j - 1}][${i + (1 << (j - 1))}] = ${num(b)}) = ${num(table[j][i])}.`),
            note: `table[${j}][${i}] = ${num(table[j][i])}.`,
            view: view({ fill: true, j, i })
          });
        }
      }
      const answers = new Array(queries.length).fill(0);
      queries.forEach((qq, q) => {
        const l = qq[0], r = qq[1];
        const k = 31 - Math.clz32(r - l + 1);
        S.step("Answer a query with two overlapping blocks", "int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);", { l, r, k, table: copy() }, {
          ask: ask.number(`The query [${l}, ${r}] has length ${r - l + 1}. What is k, the largest exponent with 2^k <= ${r - l + 1}?`, k, `2^${k} = ${1 << k} <= ${r - l + 1} < ${1 << (k + 1)}.`),
          note: `Two blocks of length ${1 << k}: one starting at ${l}, one ending at ${r}${(1 << k) === r - l + 1 ? " (here they are the same block)" : ""}.`,
          view: view({ q: true, l, r, k })
        });
        const answer = Math.min(table[k][l], table[k][r - (1 << k) + 1]);
        answers[q] = answer;
        S.step("Answer a query with two overlapping blocks", "answers[q] = answer;", { l, r, k, answer, table: copy() }, {
          ask: ask.number(`What is the minimum of nums[${l} .. ${r}]?`, answer, `min(table[${k}][${l}] = ${num(table[k][l])}, table[${k}][${r - (1 << k) + 1}] = ${num(table[k][r - (1 << k) + 1])}) = ${num(answer)}.`),
          note: `answer = ${num(answer)}. The overlap counts some values twice, which is harmless for min (but would be wrong for a sum).`,
          view: view({ q: true, l, r, k, answer })
        });
      });
      S.step("Return the answers", "return answers;", { answers: answers.slice(), table: copy() }, {
        ask: ask.number("How many table cells did the build fill, rows 1 and up?", filled, `Row j has n - 2^j + 1 cells: ${filled} in total, O(n log n).`),
        note: `answers = ${list(answers)}. The table costs O(n log n) time and memory once; every query is O(1). The array must not change: a sparse table is for static data.`,
        view: view({ end: true })
      });
    }
  });

  // ================================================================ lazy segment tree
  W.engine("range", "lazy-segment-tree", {
    title: "Lazy segment tree: range add, range sum",
    code: `record Query(String op, int l, int r, int v) { }

static long[] tree, lazy;
static int n;

static List<Long> process(int[] nums, Query[] queries) {
    n = nums.length;
    tree = new long[4 * n];
    lazy = new long[4 * n];
    build(nums, 1, 0, n - 1);
    List<Long> results = new ArrayList<>();
    for (Query q : queries) {
        if (q.op().equals("add")) {
            add(1, 0, n - 1, q.l(), q.r(), q.v());
        } else {
            long result = sum(1, 0, n - 1, q.l(), q.r());
            results.add(result);
        }
    }
    return results;
}

static void build(int[] nums, int node, int lo, int hi) {
    if (lo == hi) {
        tree[node] = nums[lo];
        return;
    }
    int mid = lo + (hi - lo) / 2;
    build(nums, 2 * node, lo, mid);
    build(nums, 2 * node + 1, mid + 1, hi);
    tree[node] = tree[2 * node] + tree[2 * node + 1];
}

static void apply(int node, int lo, int hi, long v) {
    tree[node] += v * (hi - lo + 1);
    lazy[node] += v;
}

static void push(int node, int lo, int hi) {
    if (lazy[node] != 0) {
        int mid = lo + (hi - lo) / 2;
        apply(2 * node, lo, mid, lazy[node]);
        apply(2 * node + 1, mid + 1, hi, lazy[node]);
        lazy[node] = 0;
    }
}

static void add(int node, int lo, int hi, int l, int r, int v) {
    if (r < lo || hi < l) {
        return;
    }
    if (l <= lo && hi <= r) {
        apply(node, lo, hi, v);
        return;
    }
    push(node, lo, hi);
    int mid = lo + (hi - lo) / 2;
    add(2 * node, lo, mid, l, r, v);
    add(2 * node + 1, mid + 1, hi, l, r, v);
    tree[node] = tree[2 * node] + tree[2 * node + 1];
}

static long sum(int node, int lo, int hi, int l, int r) {
    if (r < lo || hi < l) {
        return 0;
    }
    if (l <= lo && hi <= r) {
        return tree[node];
    }
    push(node, lo, hi);
    int mid = lo + (hi - lo) / 2;
    return sum(2 * node, lo, mid, l, r) + sum(2 * node + 1, mid + 1, hi, l, r);
}`,
    example: { nums: [1, 2, 3, 4, 5], queries: [["add", 0, 2, 5], ["sum", 1, 3], ["add", 2, 4, 1], ["sum", 0, 4]] },
    limits: { len: 8, items: 6, abs: 999 },
    validate: input => checkQueries(input, (q, n) => lrCheck(q[1], q[2], n)),
    run(input, S) {
      const nums = input.nums.slice(), queries = input.queries, n = nums.length;
      const tree = new Array(4 * n).fill(0), lazy = new Array(4 * n).fill(0);
      const nodes = segNodes(n);
      const actual = nums.slice();
      let marks = new Map(), qi = -1, pieces = [];
      const results = [];
      const vars = extra => Object.assign({}, extra, { tree: tree.slice(), lazy: lazy.slice() });
      const view = o => {
        o = o || {};
        const q = queries[qi];
        const regions = q ? [{ from: q[1], to: q[2], label: `${q[0]} [${q[1]}, ${q[2]}]`, shade: "hatch" }] : [];
        if (o.node != null) regions.push({ from: o.lo, to: o.hi, label: `node ${o.node}: ${range(o.lo, o.hi)}`, shade: "dots" });
        const spec = treeSpec(nodes, tree, { marks, cur: o.node, legend: [["active", "the node being visited"], ["waiting", "split: partial overlap"], ["memo", "inside: whole node used or tagged"], ["skipped", "outside: untouched"], ["child", "just received a pushed tag"], ["sift", "sum recomputed"]], subOf: nd => `${range(nd.lo, nd.hi)}${lazy[nd.node] ? " +" + num(lazy[nd.node]) : ""}` });
        spec.caption = "each node holds the sum of its range; +v under a node is a pending tag for its children";
        spec.slot = 3.6;
        return {
          tree: spec,
          strips: [{ name: "the array now", caption: "every add applied (the tree may still hold some of it as tags)", values: actual.map(num), regions }],
          facts: [["query", q ? `${q[0]}(${q.slice(1).join(", ")})` : "none"], ["pending tags", nodes.filter(nd => lazy[nd.node]).map(nd => `node ${nd.node}: +${num(lazy[nd.node])}`).join(", ") || "none"]].concat(q && q[0] === "sum" ? [["sum so far", num(pieces.reduce((a, p) => a + p, 0))]] : []).concat(results.length ? [["results", list(results)]] : []),
          list: queryList(queries, qi)
        };
      };
      S.set({ invariant: "tree[node] is the true sum of the node's range, counting every add that reached the node; lazy[node] is an add the node has taken but not yet passed to its children. Before any update or query goes below a node, push hands its tag to both children, so everything below is correct when it is read." });
      build(tree, nums, 1, 0, n - 1);
      S.step("Build the tree", "build(nums, 1, 0, n - 1);", vars({}), {
        note: `${plural(nodes.length, "node")}; no tags yet. The root holds the total ${num(tree[1])}.`,
        view: view()
      });
      const aopts = ["outside [l, r]: return at once", "inside [l, r]: apply the add here and stop", "partial overlap: push the tag down, then visit both children"];
      const sopts = ["outside [l, r]: return 0", "inside [l, r]: return tree[node]", "partial overlap: push the tag down, then ask both children"];
      const apply = (node, lo, hi, v) => { tree[node] += v * (hi - lo + 1); lazy[node] += v; };
      const push = (node, lo, hi, op) => {
        if (lazy[node] !== 0) {
          const mid = lo + idiv(hi - lo, 2);
          const tag = lazy[node];
          apply(2 * node, lo, mid, tag);
          apply(2 * node + 1, mid + 1, hi, tag);
          lazy[node] = 0;
          marks.set(2 * node, "pushed"); marks.set(2 * node + 1, "pushed");
          S.step("Push a tag down to the children", "lazy[node] = 0;", vars({ op, node, lo, hi }), {
            ask: ask.number(`Node ${node} has the tag +${num(tag)} and the ${op} has to go below it. What is \`tree[${2 * node}]\` (it covers ${range(lo, mid)}) after the push?`, tree[2 * node], `It grows by ${num(tag)} × ${mid - lo + 1} values: ${num(tree[2 * node] - tag * (mid - lo + 1))} + ${num(tag * (mid - lo + 1))} = ${num(tree[2 * node])}.`),
            note: `Both children take +${num(tag)}: tree[${2 * node}] = ${num(tree[2 * node])}, tree[${2 * node + 1}] = ${num(tree[2 * node + 1])}, and their own tags grow. lazy[${node}] = 0.`,
            view: view({ node, lo, hi })
          });
        }
      };
      const add = (node, lo, hi, l, r, v) => {
        const vv = { op: "add", node, lo, hi, l, r, v };
        if (r < lo || hi < l) {
          marks.set(node, "outside");
          S.step("Add: cover [l, r] with whole nodes", ["return;", 2], vars(vv), {
            ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the add is to [${l}, ${r}]. What does \`add\` do here?`, aopts, aopts[0], `${range(lo, hi)} does not overlap [${l}, ${r}].`),
            note: `Node ${node} is untouched.`,
            view: view({ node, lo, hi })
          });
          return;
        }
        if (l <= lo && hi <= r) {
          apply(node, lo, hi, v);
          marks.set(node, "inside");
          S.step("Add: cover [l, r] with whole nodes", "apply(node, lo, hi, v);", vars(vv), {
            ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the add is to [${l}, ${r}]. What does \`add\` do here?`, aopts, aopts[1], `${range(lo, hi)} lies inside [${l}, ${r}].`),
            note: `tree[${node}] += ${num(v)} × ${hi - lo + 1} = ${num(tree[node])}, and lazy[${node}] = ${num(lazy[node])}: the children are not visited now.`,
            view: view({ node, lo, hi })
          });
          return;
        }
        marks.set(node, "split");
        S.step("Add: cover [l, r] with whole nodes", ["push(node, lo, hi);", 1], vars(vv), {
          ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the add is to [${l}, ${r}]. What does \`add\` do here?`, aopts, aopts[2], `${range(lo, hi)} overlaps [${l}, ${r}] only partly.`),
          note: `Node ${node} overlaps the add partly: ${lazy[node] ? `its tag +${num(lazy[node])} goes down first, then ` : ""}both children are visited.`,
          view: view({ node, lo, hi })
        });
        push(node, lo, hi, "add");
        const mid = lo + idiv(hi - lo, 2);
        add(2 * node, lo, mid, l, r, v);
        add(2 * node + 1, mid + 1, hi, l, r, v);
        tree[node] = tree[2 * node] + tree[2 * node + 1];
        marks.set(node, "changed");
        S.step("Add: recompute the sums on the way up", ["tree[node] = tree[2 * node] + tree[2 * node + 1];", 2], vars({ op: "add", node, lo, hi }), {
          ask: ask.number(`Back at node ${node} ${range(lo, hi)}. What is \`tree[${node}] = tree[${2 * node}] + tree[${2 * node + 1}]\` now?`, tree[node], `${num(tree[2 * node])} + ${num(tree[2 * node + 1])} = ${num(tree[node])}.`),
          note: `tree[${node}] = ${num(tree[node])}.`,
          view: view({ node, lo, hi })
        });
      };
      const sum = (node, lo, hi, l, r) => {
        const vv = { op: "sum", node, lo, hi, l, r };
        if (r < lo || hi < l) {
          marks.set(node, "outside");
          S.step("Sum: split [l, r] into nodes", "return 0;", vars(vv), {
            ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the sum is over [${l}, ${r}]. What does \`sum\` do here?`, sopts, sopts[0], `${range(lo, hi)} does not overlap [${l}, ${r}].`),
            note: `Node ${node} adds 0.`,
            view: view({ node, lo, hi })
          });
          return 0;
        }
        if (l <= lo && hi <= r) {
          marks.set(node, "inside");
          pieces.push(tree[node]);
          S.step("Sum: split [l, r] into nodes", "return tree[node];", vars(vv), {
            ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the sum is over [${l}, ${r}]. What does \`sum\` do here?`, sopts, sopts[1], `${range(lo, hi)} lies inside [${l}, ${r}].`),
            note: `tree[${node}] = ${num(tree[node])} already counts every add that reached it${lazy[node] ? ` (its own tag +${num(lazy[node])} is only for its children)` : ""}.`,
            view: view({ node, lo, hi })
          });
          return tree[node];
        }
        marks.set(node, "split");
        S.step("Sum: split [l, r] into nodes", ["push(node, lo, hi);", 2], vars(vv), {
          ask: ask.choice(`Node ${node} covers ${range(lo, hi)}; the sum is over [${l}, ${r}]. What does \`sum\` do here?`, sopts, sopts[2], `${range(lo, hi)} overlaps [${l}, ${r}] only partly.`),
          note: `Node ${node} overlaps partly. ${lazy[node] ? `Its children are out of date by +${num(lazy[node])}, so the tag goes down first.` : "It has no tag, so push does nothing."}`,
          view: view({ node, lo, hi })
        });
        push(node, lo, hi, "sum");
        const mid = lo + idiv(hi - lo, 2);
        return sum(2 * node, lo, mid, l, r) + sum(2 * node + 1, mid + 1, hi, l, r);
      };
      queries.forEach((q, k) => {
        qi = k; marks = new Map(); pieces = [];
        if (q[0] === "add") {
          for (let i = q[1]; i <= q[2]; i++) actual[i] += q[3];
          add(1, 0, n - 1, q[1], q[2], q[3]);
        } else {
          const result = sum(1, 0, n - 1, q[1], q[2]);
          results.push(result);
          S.step("Answer the sum", "results.add(result);", vars({ op: "sum", result, results: results.slice() }), {
            ask: ask.number(`What does \`sum(1, 0, ${n - 1}, ${q[1]}, ${q[2]})\` return?`, result, `${pieces.map(num).join(" + ") || "0"} = ${num(result)}; check it against the array: ${actual.slice(q[1], q[2] + 1).map(num).join(" + ")}.`),
            note: `sum(${q[1]}, ${q[2]}) = ${num(result)}.`,
            view: view()
          });
        }
      });
      qi = queries.length; marks = new Map(); pieces = [];
      S.step("Return the answers", "return results;", vars({ results: results.slice() }), {
        ask: ask.number("All queries are done. What does the root, `tree[1]`, hold?", tree[1], `The root counts every add: ${actual.map(num).join(" + ")} = ${num(tree[1])}.`),
        note: `results = ${list(results)}. ${nodes.some(nd => lazy[nd.node]) ? "Some tags are still pending: they will be pushed only if a later query needs to go below them." : "No tags are pending."} Each add and each sum is O(log n).`,
        view: view()
      });
    }
  });
})();
