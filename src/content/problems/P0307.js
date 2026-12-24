export default {
  id: "P0307",
  source: "LeetCode 307",
  site: "leetcode",
  num: 307,
  title: "Range Sum Query - Mutable",
  url: "https://leetcode.com/problems/range-sum-query-mutable/",
  difficulty: "Medium",
  tier: 3,
  minutes: 25,
  patterns: ["range-query", "design"],
  module: "m24",

  contract: `<p>Design a class <code>NumArray</code> built from an integer array <code>nums</code>. <code>update(index, val)</code> replaces the value at <code>index</code> with <code>val</code>. <code>sumRange(left, right)</code> returns the sum of the values at positions <code>left</code> to <code>right</code>, both included, as the array stands at that moment. Calls of the two kinds arrive mixed, in any order.</p>`,
  clarify: [
    { q: "Does update replace the value or add to it?", a: "It replaces it. After update(i, 7) the value at i is 7, whatever it was before." },
    { q: "Are both ends of sumRange included?", a: "Yes. 0 ≤ left ≤ right < n, and sumRange(i, i) is the single value at i." },
    { q: "Can a sum overflow an int?", a: "No. At most 3·10⁴ values of absolute value at most 100 give |sum| ≤ 3·10⁶." },
    { q: "Which operation is more frequent?", a: "Nothing is promised: up to 3·10⁴ calls in total, in any mix. A design that is fast for only one of the two operations can meet its worst case." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 3·10⁴ · −100 ≤ <code>nums[i]</code>, <code>val</code> ≤ 100 · 0 ≤ <code>index</code> &lt; n · 0 ≤ <code>left</code> ≤ <code>right</code> &lt; n · at most 3·10⁴ calls to <code>update</code> and <code>sumRange</code></p>`,
  target: `<p>The two simple designs each make one operation O(n): a plain array sums by walking the range, and a prefix-sum array rewrites every later prefix on an update. Here the worst case is 3·10⁴ × 3·10⁴ = 9·10⁸ simple additions, and in one measured run on the course machine the plain array needed only about 0.15 s for 1.5·10⁴ whole-array sums over 3·10⁴ values. So no performance test at these limits can separate it from the tree, and this page has no "too slow" version. The expected design is still O(log n) for both operations, about 16 steps each: it is what the interviewer asks for, and it is what survives Dynamic Range Sum Queries (CSES 1648), where n and q reach 2·10⁵ and the O(n) designs fail.</p>`,
  handExample: {
    input: "nums = [4, -2, 7]; then sumRange(0, 1), update(1, 3), sumRange(0, 2). What do the two sums return?",
    answer: "2, 14",
    accept: ["2, 14", "[2, 14]", "2 14"],
    explain: `<p>The first sum is 4 + (−2) = 2. The update replaces −2 with 3, so the array is [4, 3, 7], and the second sum is 4 + 3 + 7 = 14.</p>`
  },
  six: {
    contract: "A class over an int array: update(i, val) replaces nums[i], sumRange(l, r) returns the inclusive sum; the two calls arrive mixed in any order.",
    constraints: "n ≤ 3·10⁴ and at most 3·10⁴ calls; values within ±100, so sums fit in an int. O(log n) per operation is the expected design.",
    example: "[1, 3, 5]: sumRange(0, 2) → 9; update(1, 2); sumRange(0, 2) → 8.",
    brute: "Keep the array: update O(1), sumRange O(n). Or keep prefix sums: sumRange O(1), update O(n).",
    bottleneck: "One operation always touches O(n) entries. Store sums of nested blocks instead, so that a range is a few blocks and an update changes a few blocks.",
    invariant: "The leaves tree[n..2n−1] hold the values and every internal node v holds tree[2v] + tree[2v+1]. It breaks if an update changes only the leaf, or if the build fills a parent before its children."
  },
  hints: {
    h1: `<p>Each simple design makes one operation cost O(n). What could you store so that a sum is put together from a few precomputed pieces, and an update has to change only a few of them?</p>`,
    h2: `<p>Use a binary tree of sums: the leaves are the values, and every internal node stores the sum of its two children. An update changes one leaf and the nodes above it. A range splits into at most two whole nodes per level. Can you store such a tree in one array, with no node objects?</p>`,
    idea: `<p>Put the leaves at <code>tree[n..2n − 1]</code> and node v's children at <code>2v</code> and <code>2v + 1</code>. Build for v = n − 1 down to 1. <code>update</code>: set the leaf, then recompute every ancestor up to node 1. <code>sumRange</code>: <code>l = left + n</code>, <code>r = right + n + 1</code>; while <code>l &lt; r</code>, take <code>tree[l++]</code> if l is odd and <code>tree[--r]</code> if r is odd, then halve both.</p>`
  },
  steps: [
    { label: "Lay the tree out in one array", html: `<p>Use an <code>int[2n]</code>. Value i lives at <code>tree[n + i]</code>. Node v has children <code>2v</code> and <code>2v + 1</code> and parent <code>v / 2</code>; slot 0 is unused. Node 1 is the root, and the internal nodes are 1 to n − 1.</p>` },
    { label: "Build from the bottom up", html: `<p>Copy the values into the leaves, then fill v = n − 1, n − 2, …, 1 with <code>tree[2v] + tree[2v + 1]</code>. The children of v have larger indices, so they are ready when v is computed.</p>` },
    { label: "Update a leaf and its ancestors", html: `<p>Set <code>tree[n + index] = val</code>, then walk <code>v /= 2</code> until v reaches 0, recomputing each node from its two children. Only the nodes on this path have the changed leaf below them.</p>` },
    { label: "Sum a range by climbing from both ends", html: `<p>Keep the nodes still to add as the half-open run <code>[l, r)</code>, starting with the leaves. If l is odd, it is a right child, so its parent also covers l − 1, which is outside the range: add <code>tree[l]</code> alone and step l right. If r is odd, <code>r − 1</code> is a left child whose parent covers r: add it alone. Now the run consists of whole sibling pairs, which are exactly the parents <code>[l / 2, r / 2)</code>. Repeat until the run is empty.</p>` }
  ],
  correctness: `<p><b>The tree invariant.</b> After every operation, <code>tree[n + i]</code> is the current value at i, and <code>tree[v] = tree[2v] + tree[2v + 1]</code> for every internal node 1 ≤ v ≤ n − 1. The build establishes it, because each node is computed after both its children. An update changes one leaf; the only equalities that can break are those of the nodes whose subtree contains that leaf, which are exactly its ancestors, and recomputing them from the bottom up restores each one using children that are already correct.</p>
<p><b>The query invariant.</b> At the top of each loop pass, the requested sum equals <code>sum</code> + Σ <code>tree[v]</code> for v from l to r − 1. At the start, <code>sum</code> is 0 and the run is the leaves left..right, so it holds. Moving <code>tree[l]</code> or <code>tree[r − 1]</code> into <code>sum</code> keeps the total. After that, l and r are even, so the run splits into sibling pairs (2u, 2u + 1) for u from l / 2 to r / 2 − 1, and by the tree invariant each pair sums to <code>tree[u]</code>; because 2 ≤ l and r ≤ 2n, every such u is an internal node. Halving l and r therefore keeps the total. This argument uses only array indices, so it holds for any n, not just powers of two.</p>
<p><b>Termination.</b> Each pass roughly halves r − l, so after about log₂ n passes the run is empty and <code>sum</code> is the requested sum.</p>`,
  complexity: `<p><b>Time.</b> The build is O(n): n leaf writes and n − 1 additions. An update walks from a leaf to the root, at most ⌊log₂(2n − 1)⌋ + 1 ≈ 16 nodes for n = 3·10⁴, so O(log n). A sum makes at most about 16 passes with at most two additions each, so O(log n). All 3·10⁴ calls together cost under 10⁶ steps.</p>
<p><b>Space.</b> One <code>int[2n]</code>, 240 KB for n = 3·10⁴, with no node objects and no boxing. A recursive segment tree over [0, n − 1] would need up to 4n slots.</p>`,
  traceNote: `<p>For <code>[1, 3, 5]</code> the array is <code>[_, 9, 8, 1, 3, 5]</code>: the leaves are at indices 3 to 5, node 2 covers the values 3 and 5, and node 1 covers everything. In each <code>sumRange</code> row, watch the run <code>[l, r)</code> climb one level per pass while <code>sum so far</code> collects the nodes that stick out at either end.</p>`,
  wrong: [
    {
      id: "w1", label: "Building parents before their children", defect: "update-order",
      find: "for (int v = n - 1; v >= 1; v--) tree[v] = tree[2 * v] + tree[2 * v + 1];",
      replace: "for (int v = 1; v < n; v++) tree[v] = tree[2 * v] + tree[2 * v + 1];",
      why: `<p>Counting upwards computes node 1 first, from nodes 2 and 3, which are still 0 because they are internal nodes that have not been built yet. Only nodes whose children are leaves come out right. With <code>[1, 2, 3, 4]</code>, the whole-array sum reaches node 1 and returns 0 instead of 10. Small arrays can hide it: for n = 3 the sum over everything never reads node 1.</p>`,
      test: { ops: ["NumArray", "sumRange"], a: [[[1, 2, 3, 4]], [0, 3]], e: [null, 10] }
    },
    {
      id: "w2", label: "Treating right as exclusive", defect: "off-by-one",
      find: "r = right + n + 1", replace: "r = right + n",
      why: `<p>The loop works on the half-open run <code>[l, r)</code>, so r must be one past the last leaf. Without the <code>+ 1</code> the value at <code>right</code> is never added: for <code>[1, 3, 5]</code>, <code>sumRange(0, 2)</code> returns 1 + 3 = 4 instead of 9.</p>`,
      test: { ops: ["NumArray", "sumRange"], a: [[[1, 3, 5]], [0, 2]], e: [null, 9] }
    },
    {
      id: "w3", label: "An update that changes only the leaf", defect: "state-leak",
      find: "        for (v /= 2; v >= 1; v /= 2) tree[v] = tree[2 * v] + tree[2 * v + 1];  // every ancestor, upwards\n",
      replace: "",
      why: `<p>The leaf is right, but every node above it still stores the old sum, so the tree invariant is broken. A query that uses a whole internal node gets the stale value: after <code>update(1, 2)</code> on <code>[1, 3, 5]</code>, <code>sumRange(0, 2)</code> adds node 2, which still says 8, and returns 9 instead of 8.</p>`,
      test: { ops: ["NumArray", "update", "sumRange"], a: [[[1, 3, 5]], [1, 2], [0, 2]], e: [null, null, 8] }
    },
    {
      id: "w4", label: "Adding the new value instead of replacing", defect: "contract",
      find: "tree[v] = val;", replace: "tree[v] += val;",
      why: `<p>The contract says <code>update</code> sets the value. Adding treats <code>val</code> as a change, the way a Fenwick tree's <code>add</code> works. After <code>update(1, 2)</code> on <code>[1, 3, 5]</code> the leaf holds 5 instead of 2. With a Fenwick tree the correct call is <code>add(index, val − old)</code>, which needs a stored copy of the old value.</p>`,
      test: { ops: ["NumArray", "update", "sumRange"], a: [[[1, 3, 5]], [1, 2], [1, 1]], e: [null, null, 2] }
    }
  ],
  variations: [
    `<p><b>A Fenwick tree:</b> the same two operations, with <code>add(i, delta)</code> and a prefix query. <code>update</code> keeps a copy of the array, adds <code>val − nums[i]</code> and stores the new value; <code>sumRange</code> is <code>prefix(right + 1) − prefix(left)</code>. Shorter code, but it only works for operations that can be undone, such as sums; minimums need a segment tree.</p>`,
    `<p><b>A recursive segment tree:</b> node v covers [lo, hi] and the query has three cases: no overlap (return 0), full overlap (return the node), or partial overlap (recurse into both halves). It needs up to 4n slots but extends directly to range updates with lazy propagation (lesson 24.4).</p>`,
    `<p><b>Range Sum Query - Immutable (LeetCode 303):</b> no updates at all, so prefix sums answer every query in O(1) and the tree is unnecessary.</p>`,
    `<p><b>Dynamic Range Sum Queries (CSES 1648):</b> the same operations, judge-style, with n and q up to 2·10⁵ and values up to 10⁹. Sums reach 2·10¹⁴, so the tree must hold <code>long</code>, and the O(n) designs run out of time.</p>`
  ],
  explain: `<p>"Both simple designs leave one operation linear: a plain array makes the sum walk the range, and prefix sums make an update rewrite every later prefix. I want both in log n, so I use a segment tree stored in one array of size two n. The leaves at n plus i hold the values, node v has children two v and two v plus one, and each internal node stores the sum of its children. I build from n minus one down to one so children are ready before parents. An update sets the leaf and recomputes every ancestor up to the root. For a sum I keep a half-open run of nodes, starting with the leaves from left to right plus one. If the left end is a right child, its parent would reach outside the range, so I add it alone and step right; the same for the right end. Then the run is whole sibling pairs, so I move up a level by halving both ends. The invariant is that every internal node equals the sum of its two children. Both operations are about sixteen steps here, with two n ints of space. I'd test a single element, two updates to the same index, and a sum that ends at the last index."</p>`,
  followups: [
    { q: "Why are 2n slots enough when n is not a power of two?", a: "The bottom-up query never relies on a complete tree. It only uses tree[u] = tree[2u] + tree[2u + 1] for the nodes it moves to, and that identity holds for every internal node 1 to n − 1. A recursive top-down tree over [0, n − 1] splits segments at the middle instead, and needs up to 4n slots." },
    { q: "How would you support adding a value to every element of a range?", a: "With lazy propagation: each node also stores an addition pending for its whole segment, and it is pushed to the children only when an operation needs to go below that node, so both operations stay O(log n). For sums only, two Fenwick trees also give range add with range sum." }
  ],
  insight: {
    trigger: "Range sums (or minimums) over an array that also receives point updates, mixed in any order.",
    technique: "A segment tree in an int[2n]: leaves at n + i, each internal node the sum of its children; updates climb one path, queries climb from both ends.",
    invariant: "tree[v] == tree[2v] + tree[2v + 1] for every internal node, after every operation.",
    trap: "Building parents before children, updating only the leaf, and losing the last value with an exclusive right end."
  },
  related: ["P0303", "CSES1648", "P0315", "CSES1651"]
};
