// Lesson 14.7 · Tree DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m14-l7/.

// Diagram helpers: a tree in LeetCode's level order, drawn in in-order columns, one row per depth.
function shape(level) {
  if (!level.length || level[0] == null) return [];
  const mk = (val, depth, id) => ({ val, depth, id, left: null, right: null });
  const root = mk(level[0], 0, 0), all = [root], queue = [root];
  for (let i = 1; i < level.length; i += 2) {
    const p = queue.shift();
    if (level[i] != null) { p.left = mk(level[i], p.depth + 1, i); all.push(p.left); queue.push(p.left); }
    if (i + 1 < level.length && level[i + 1] != null) { p.right = mk(level[i + 1], p.depth + 1, i + 1); all.push(p.right); queue.push(p.right); }
  }
  let col = 0;
  (function walk(n) { if (!n) return; walk(n.left); n.col = col++; walk(n.right); })(root);
  return all;
}
// cls and note receive the node's index in the level-order array, so equal values stay apart.
function drawTree(level, o) {
  const all = shape(level), r = o.r || 17;
  const X = n => o.x + n.col * o.dx, Y = n => o.y + n.depth * o.dy;
  const edges = all.flatMap(n => [n.left, n.right].filter(Boolean).map(c => `<path class="ln" d="M ${X(n)} ${Y(n)} L ${X(c)} ${Y(c)}"/>`)).join("");
  const nodes = all.map(n => {
    const note = o.note ? o.note(n.id) : "";
    const label = o.label ? o.label(n.id, n.val) : n.val;
    return `<circle class="${o.cls ? o.cls(n.id) : "c-box"}" cx="${X(n)}" cy="${Y(n)}" r="${r}"/><text class="t" x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle">${label}</text>` +
      (note ? `<text class="t-s t-b" x="${X(n) + r + 2}" y="${Y(n) - r + 8}">${note}</text>` : "");
  }).join("");
  return edges + nodes;
}

const GAIN_TREE = [-5, 8, 1, 6, -2, -9];
const GAIN = { 0: "gain 9", 1: "gain 14", 2: "gain 1", 3: "gain 6", 4: "gain −2", 5: "gain −9" };
const STALLS = [8, 3, 6, 4, 9, null, 2, null, null, 7, 1];
const PAIRS = { 0: "{19, 23}", 1: "{13, 11}", 2: "{2, 6}", 3: "{0, 4}", 4: "{8, 9}", 6: "{0, 2}", 9: "{0, 7}", 10: "{0, 1}" };
const STALL_TAKEN = [0, 3, 4, 6];   // level-order indices of the stations with stalls in the best plan: 8, 4, 9, 2
const NET7 = [1, 2, 3, 4, 5, null, 6, null, null, 7];
const STATE = { 0: "C", 1: "I", 2: "I", 3: "U", 4: "I", 6: "U", 9: "U" };

export default {
  id: "m14-l7",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l4", "m04-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Tree DP means that every call returns a small, fixed set of numbers about its subtree, computed from its children's numbers in one pass from the leaves up. The question of this module becomes sharper: what must a call return so that its parent can make its own decision? Sometimes one number is enough, such as the best path going down. Sometimes the parent needs one best answer for each possible situation of the child: with a stall at the child's station or without, covered or not.</p>`,
  analogy: {
    text: `<p>Planning festival stalls across Rail Saathi's branch lines, where two linked stations cannot both host a stall because they share staff. Each station master reports two numbers to the master above: the best total footfall for their own area if their station hosts a stall, and if it does not. With those two numbers from each branch, the master above can decide about their own station without knowing anything else about the stations below.</p>`,
    limit: `<p>Real station masters would negotiate; the method works only because a subtree touches the rest of the network through a single edge, so one fact about its top station, stall or no stall, is all the outside world needs to know about it.</p>`
  },
  how: `<p><b>From one return value to a few states.</b> In lesson 14.4 a call returned one number, such as a height, and a field kept the answer. Tree DP makes the return value a small record with one entry per <i>state</i> of the subtree's root that the parent's decision depends on. The method of the DP modules (M22 and M23) applies unchanged: write the state in words, the transition, the base case for <code>null</code>, the evaluation order and where the answer is. On a tree the order is free: a post-order recursion finishes every child before its parent.</p>
<p><b>Why a few numbers are enough.</b> A subtree is joined to the rest of the tree by one edge, the one from its root to the parent. So the best plan inside the subtree depends on the outside only through what happens at that edge: whether the root is chosen, covered or used by a path. For each such situation the best plan inside is independent of everything outside, which is the optimal substructure that makes DP correct. The states are exactly those situations.</p>
<p><b>One state with a global: maximum path sum (124).</b> This is the diameter of lesson 14.4 with weights that can be negative. "<code>gain(node)</code> returns the largest sum of a path that starts at node and goes down along one side, possibly just node itself." A child's gain is used only when it helps, <code>Math.max(0, gain(child))</code>, so a negative branch is dropped and the path stops. The path that bends at the node, <code>node.val + left + right</code>, is complete, so it updates <code>best</code>. Two details decide correctness. <code>best</code> must start at <code>Integer.MIN_VALUE</code>, not 0, because a path has at least one node and every value can be negative (P0124#w2). And the call must return one arm, not the bent path (P0124#w1, the same bug as P0543#w1). The visualiser traces exactly this method.</p>
<p><b>Two states: House Robber III (337).</b> The festival problem of the analogy, with money in houses. Choosing a node forbids its children, so the parent needs to know the child's best both ways: "<code>plan(node)</code> returns (skip, take): the best total in node's subtree when node is not chosen, and when it is." Transitions: <code>take = node.val + left.skip + right.skip</code>, because both children must then be skipped; <code>skip = left.best + right.best</code>, because each child is then free. <code>null</code> gives (0, 0), and the answer is the better of the root's two numbers. Two tempting shortcuts fail. Taking alternate levels misses plans that mix levels: on the line 2, 1, 1, 9 the best is 2 + 9 = 11, but either set of alternate levels gives at most 10 (P0337#w1). And when a node is skipped, its children are free, not forced to be chosen (P0337#w3).</p>
<p><b>Why the pair beats the direct recursion.</b> The direct recursion says "rob this node and recurse into the grandchildren, or skip it and recurse into the children". It solves each subtree once from its parent and again from its grandparent, so the work grows like the Fibonacci numbers with the depth: on a chain of 30 stations it makes 7 049 153 calls, where the pair version makes 61 (the worked example). A <code>HashMap&lt;TreeNode, Integer&gt;</code> memo also fixes it, at the cost of boxing; returning the pair needs no memo at all, because each subtree's answer is computed once and handed straight to the one parent that needs it (P0337#w2 is the slow version).</p>
<p><b>Three states: cameras (968).</b> Rail Saathi's ticket inspectors: an inspector at a station also covers the station above and the stations directly below, and every station must be covered by the fewest inspectors. After its subtree is settled, a station is in one of three states: UNCOVERED (it relies on its parent), COVERED (by a child, without an inspector of its own) or INSPECTOR. The rules, applied from the leaves up: if a child is UNCOVERED, place an inspector here; otherwise, if a child has an inspector, this station is COVERED; otherwise it is UNCOVERED and the parent must help. A <code>null</code> child counts as COVERED, because it needs nobody and offers nothing; counting it as UNCOVERED puts an inspector at every leaf (the third Try it task). At the end, an UNCOVERED root needs one more inspector. Placing inspectors as high as possible is safe by an exchange argument: a leaf's inspector can always move to the leaf's parent, which covers everything the leaf's inspector did and more. The worked example checks the rules against a brute force over every set of stations on 2 000 random networks.</p>
<p><b>Choosing what a call returns: a checklist.</b> (1) Write what the parent must decide about itself. (2) List what the parent needs to know about a child to decide, and return one best value for each case. (3) If the answer can bend or sit anywhere, keep a field or return it as an extra value. (4) Write the base case for <code>null</code> in every state, and check it on a leaf. (5) Before trusting the states, compare with a brute force on small random trees, as <code>Inspectors.java</code> does.</p>
<p><b>The bridge to M23.</b> Lesson 23.4 returns to 337 and 968 with the general form dp[v][s] for a state s of v, combines children by sums, maximums or a knapsack over children, counts instead of maximising (AtCoder DP Contest P, independent sets counted modulo 10⁹ + 7), and adds rerooting, which answers the question for every possible root in O(n).</p>`,
  diagrams: [
    {
      id: "gains", title: "One state and a global: a negative branch is dropped",
      alt: "The tree −5 with children 8 and 1; 8 has children 6 and −2; 1 has a left child −9. Each node is labelled with its gain, the best downward path from it: 6 has gain 6; −2 has gain −2, which its parent clips to 0; 8 has gain 8 + 6 = 14; −9 has gain −9, clipped to 0; 1 has gain 1; −5 has gain −5 + 14 = 9. The best path bends at 8: 6, 8, with sum 14. The path through the root, 6, 8, −5, 1, sums only to 10, so best stays 14, and the root's own gain, 9, is not the answer.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
${drawTree(GAIN_TREE, { x: 40, y: 40, dx: 56, dy: 64, cls: i => i === 1 ? "c-hl" : i === 3 ? "c-hl" : [4, 5].includes(i) ? "c-mute" : "c-box", note: i => GAIN[i] })}
<text class="t t-b" x="410" y="44">best = 14, bending at 8</text>
<text class="t-s" x="410" y="68">8 + max(0, 6) + max(0, −2) = 14</text>
<text class="t-s" x="410" y="92">at the root: −5 + 14 + 1 = 10</text>
<text class="t-s" x="410" y="116">the root returns 9: one arm only</text>
<text class="t-s" x="410" y="140">best starts at Integer.MIN_VALUE:</text>
<text class="t-s" x="410" y="158">a path needs at least one node</text>
<text class="t-s" x="8" y="248">Shaded nodes have negative gains; their parents clip them to 0 and the path stops instead.</text>
</svg>`
    },
    {
      id: "pairs", title: "Two states: every call returns {skip, take}",
      alt: "The festival network: 8 at the hub with children 3 and 6; 3 has children 4 and 9; 9 has children 7 and 1; 6 has a right child 2. Each station is labelled with its pair: 4 returns {0, 4}; 7 returns {0, 7}; 1 returns {0, 1}; 9 returns {8, 9}; 3 returns {13, 11}; 2 returns {0, 2}; 6 returns {2, 6}; 8 returns {19, 23}. The best plan, 23, puts stalls at 8, 4, 9 and 2, which are highlighted. take = node.val + left.skip + right.skip; skip = left.best + right.best.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${drawTree(STALLS, { x: 40, y: 40, dx: 50, dy: 62, cls: i => STALL_TAKEN.includes(i) ? "c-hl" : "c-box", note: i => PAIRS[i] })}
<text class="t t-b" x="470" y="44">{skip, take}</text>
<text class="t-s" x="470" y="68">take = val + left.skip</text>
<text class="t-s" x="470" y="84">+ right.skip</text>
<text class="t-s" x="470" y="108">skip = left.best</text>
<text class="t-s" x="470" y="124">+ right.best</text>
<text class="t-s" x="470" y="148">null returns {0, 0}</text>
<text class="t-s" x="8" y="272">The hub returns {19, 23}, so the best plan takes the hub; then 3 and 6 are skipped, which frees</text>
<text class="t-s" x="8" y="290">4 and 9 below 3 and 2 below 6 (highlighted): 8 + 4 + 9 + 2 = 23.</text>
</svg>`
    },
    {
      id: "states", title: "Three states: inspectors placed as high as possible",
      alt: "A network of seven stations: the hub with children A and B; A has children C and D; D has a left child E; B has a right child F. After the leaves-up pass, the leaves C, E and F are UNCOVERED, so their parents A, D and B get inspectors; the hub hears inspectors from both children and is COVERED. Three inspectors in total, which a brute force over all sets of stations confirms.",
      svg: `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
${drawTree(NET7, { x: 40, y: 40, dx: 56, dy: 60, label: (i) => ({ 0: "hub", 1: "A", 2: "B", 3: "C", 4: "D", 6: "F", 9: "E" })[i], cls: i => STATE[i] === "I" ? "c-hl" : STATE[i] === "U" ? "c-alt" : "c-box", note: i => STATE[i] })}
<text class="t t-b" x="430" y="44">U = uncovered, relies on</text>
<text class="t t-b" x="430" y="62">its parent</text>
<text class="t-s" x="430" y="86">C = covered from below</text>
<text class="t-s" x="430" y="106">I = inspector here</text>
<text class="t-s" x="430" y="130">a null child counts as C</text>
<text class="t-s" x="8" y="252">Leaves report U, so A, D and B take inspectors; the hub hears I and is covered.</text>
<text class="t-s" x="8" y="270">Three inspectors, the brute-force minimum. An inspector at a leaf could always move up.</text>
</svg>`
    }
  ],
  example: {
    title: "Festival stalls with two states, inspectors with three",
    tabs: [
      { label: "FestivalStalls.java", file: "practice/examples/m14-l7/FestivalStalls.java",
        output: "network: skip the hub 19, stall at the hub 23, best 23\nline 2-1-1-9: best 11, alternate levels 10\nchain of 30: 44 with 61 calls, direct recursion 44 with 7049153 calls\n" },
      { label: "Inspectors.java", file: "practice/examples/m14-l7/Inspectors.java",
        output: "network of 7 stations: 3 inspectors, brute force 3\nstates with null as covered:   2000 of 2000 networks match the brute force\nstates with null as uncovered: 149 of 2000 networks match the brute force\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. In <code>FestivalStalls</code> the record <code>Plan(skip, take)</code> is the return value; the network's best plan, 23, puts stalls at the hub 8, at 4 and 9 below 3, and at 2 below 6. Alternate levels lose on the line 2, 1, 1, 9 because the best plan uses depths 0 and 3. The direct recursion and the pair agree on the chain of 30, at 7 049 153 calls against 61. <code>Inspectors</code> compares the three-state rules with a brute force over every set of stations on 2 000 random networks of up to 12 stations: all agree, while the same rules with <code>null</code> counted as uncovered agree on only 149.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The network is 5 with children 1 and 2; 1 has a left child 9; 2 has a right child 3. What does <code>plan(root)</code> return, as (skip, take)?</p>`,
      answer: "(12, 17)", accept: ["(12, 17)", "12, 17", "{12, 17}", "[12, 17]", "skip=12, take=17", "Plan[skip=12, take=17]", "12 17"],
      explain: `<p>The leaves give 9 → (0, 9) and 3 → (0, 3). Then 1 → (skip = 9, take = 1 + 0 = 1) and 2 → (skip = 3, take = 2 + 0 = 2). At the root, skip = max(9, 1) + max(3, 2) = 12 and take = 5 + 9 + 3 = 17: the root's take uses its children's skips, which still include the grandchildren 9 and 3. The answer is 17. <code>RootPair.java</code> prints <code>Plan[skip=12, take=17]</code>.</p>` },
    { type: "choose", q: `<p>Stations get stalls, no two linked stations both, and the total footfall is maximised. What must each call return so that its parent can decide?</p>`,
      options: [
        { t: "The best total for its subtree with a stall at its own station, and without one", ok: true, why: "The parent's choice depends on whether the child's station is used, so it needs the child's best under both conditions." },
        { t: "The best total for its subtree", ok: false, why: "The parent cannot tell whether that total uses the child's station, so it cannot know whether its own stall is allowed." },
        { t: "The list of stations chosen in its subtree", ok: false, why: "That is far more than needed and costs O(n) per call; two numbers carry everything the parent needs." },
        { t: "The best total and the height of its subtree", ok: false, why: "The height plays no part in the constraint, which is only about linked stations." }
      ] },
    { type: "fixbug", q: `<p>These inspector rules place 3 inspectors on a line of three stations, where 1 inspector at the middle station is enough. Fix the base case.</p>`,
      code: "static int place(TreeNode node) {\n    if (node == null) return UNCOVERED;\n    int l = place(node.left), r = place(node.right);\n    if (l == UNCOVERED || r == UNCOVERED) { placed++; return INSPECTOR; }\n    if (l == INSPECTOR || r == INSPECTOR) return COVERED;\n    return UNCOVERED;\n}",
      answer: "if (node == null) return COVERED;",
      accept: ["if (node == null) return COVERED;", "if (node == null) return COVERED", "return COVERED;", "COVERED"],
      explain: `<p>A missing child needs no inspector and covers nothing, so it must not force its parent to take one. With <code>UNCOVERED</code>, every station with a missing child gets an inspector: the leaf, the middle station (its right child is missing) and the root. <code>LineOfThree.java</code> prints 3 and then 1.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m14-l7/RootPair.java", run: true, output: "Plan[skip=12, take=17]\n" },
    { file: "practice/examples/m14-l7/LineOfThree.java", run: true, output: "null as UNCOVERED: 3 inspectors\nnull as COVERED:   1 inspector\n" }
  ],
  mistakes: [
    { mistake: `<p>Returning the path that bends at a node from <code>gain</code>, or adding both arms even when they are negative.</p>`, fix: `<p>The parent can extend only one arm (P0124#w1), and a negative arm makes every path through it worse (P0124#w3). Return <code>node.val + Math.max(left, right)</code> with each side clipped at 0, and record the bent path in <code>best</code>.</p>` },
    { mistake: `<p>Starting the global best at 0 in a maximum path sum.</p>`, fix: `<p>A path has at least one node, so a tree of negative values has a negative answer; starting at 0 reports a path that does not exist (P0124#w2 returns 0 for <code>[-3]</code>). Start at <code>Integer.MIN_VALUE</code>.</p>` },
    { mistake: `<p>Choosing alternate levels, or forcing the children to be chosen when a node is skipped.</p>`, fix: `<p>The best plan can mix levels (P0337#w1), and a skipped node leaves each child free: <code>skip = left.best + right.best</code>, not <code>left.take + right.take</code> (P0337#w3).</p>` },
    { mistake: `<p>The direct recursion that tries the grandchildren for "take" and the children for "skip", without states or a memo.</p>`, fix: `<p>Every subtree is solved again from its grandparent, and the calls grow like the Fibonacci numbers with the depth (P0337#w2). Return a pair, so each subtree is solved once.</p>` },
    { mistake: `<p>Writing the base case for <code>null</code> without checking it in every state.</p>`, fix: `<p>Ask what an empty subtree needs and offers in each state: (0, 0) for stalls, "covered" for inspectors, gain 0 but never a candidate for <code>best</code> in a path sum. Then check a single leaf by hand.</p>` }
  ],
  production: `<p>Tree DP runs inside tools you use daily. Compilers choose machine instructions for an expression tree with a bottom-up dynamic programme that keeps, for every node, the cheapest way to compute its value into each kind of location, register, memory or constant; this is the tree-tiling method of Aho, Ganapathi and Tjiang (1989), and code-generator generators such as iburg are built on it. Phylogenetics computes the likelihood of a tree of species with Felsenstein's pruning algorithm, which keeps one probability for each possible DNA letter at each node and combines the children's values from the leaves up: four states per node. Placing monitors on a network so that every node is watched by itself or a neighbour is the minimum dominating set problem, which is NP-hard on general graphs but solved in linear time on trees by exactly the three-state rules of this lesson. In Rail Saathi the festival plan and the inspector rota are both computed in one pass over the branch-line tree.</p>`,
  deeper: `<p><b>Cameras as a full DP.</b> The greedy rules have a DP behind them with three numbers per node: the fewest inspectors for the subtree if the node has one, if it is covered by a child without having one, and if it is not covered but everything below it is. The transitions take minimums over the children's numbers. The DP proves the greedy optimal, and it generalises to weighted versions (an inspector costs more at some stations), where the greedy no longer applies.</p>
<p><b>Knapsack on a tree.</b> "Choose k nodes so that every chosen node's parent is also chosen" needs dp[v][j] for j chosen nodes in v's subtree, and combining two children is a small knapsack. Bounding each merge by the product of the two subtree sizes makes the total O(n²) over the whole tree, not O(n³), because every pair of nodes is combined once, at their lowest common ancestor.</p>
<p><b>Counting instead of maximising.</b> AtCoder DP Contest P counts the ways to colour a tree white and black with no two adjacent black nodes. It is the stalls DP with sums and products in place of maximums: white(v) = product of (white(c) + black(c)), black(v) = product of white(c), modulo 10⁹ + 7.</p>
<p><b>Deep trees without recursion.</b> Level order lists every parent before its children, so the reverse of a level order lists every child before its parent, a valid evaluation order for any bottom-up DP. Fill an array or a map in that order and the DP runs in O(n) with no recursion at all, which removes the stack question of lesson 14.1 (<code>planIterative</code> in the template).</p>
<p><b>Rerooting.</b> To answer for every possible root, compute the DP for one root, then move the root across each edge and update the two endpoints' values in O(1) from what is already known, O(n) in total. LeetCode 834 and CSES 1133 are the standard examples, covered in lesson 23.4.</p>`,
  interview: {
    answer: `<p>"Robbing a node forbids its children, so the parent needs two facts about each child. I'll write a helper that returns a pair for a subtree: skip, the most money if the subtree's root is not robbed, and take, the most if it is. For null it's zero and zero. For a node, take is its value plus both children's skip values, because the children can't be robbed then; skip is the better of each child's two values, added, because the children are free. The answer is the larger of the root's pair. Correctness is optimal substructure: a subtree only touches the rest of the tree through its root, so given the root's choice, the best plan inside is independent of everything outside, and induction on the subtree gives the pair. Each node is visited once, so it's O(n) time and O(h) stack. The direct recursion, rob this node plus the grandchildren or skip it plus the children, recomputes subtrees and grows exponentially with the depth, so the pair is what makes it linear. I'd test a single house, a chain where alternate levels fail, such as 2, 1, 1, 9, and zeros."</p>`,
    followups: [
      { q: "How would you also return which houses to rob?", a: "Keep the pairs, then walk down from the root: rob the root if take ≥ skip; a robbed node's children are skipped; a skipped node's children each choose the better of their own pair. That's a second O(n) pass, the usual reconstruction step of a DP." },
      { q: "What if the tree is a chain of 10⁵ houses on a judge with the default stack?", a: "The recursion would be 10⁵ calls deep. I'd list the nodes in level order and process them in reverse, children before parents, storing each node's pair in an array or map. Same O(n), no recursion." }
    ]
  },
  recall: {
    line: "Return one best value per state of the subtree's root that the parent's decision depends on; null gets a base value in every state; post-order fills them in O(n).",
    cards: [
      { front: "Which cue points to tree DP with several states?", back: "A choice at each node constrained by its neighbours (no two linked nodes both chosen, every node covered), or a best path whose values can be negative. The parent's decision depends on what happened at the child." },
      { front: "States and transitions of House Robber III?", back: "plan(node) = (skip, take). take = val + left.skip + right.skip; skip = max(left) + max(right); null = (0, 0); answer max(root.skip, root.take)." },
      { front: "Cost of the pair version against the direct recursion?", back: "Pair: O(n) time, O(h) stack, each subtree solved once. Direct recursion (grandchildren for take, children for skip): exponential in the depth, 7 049 153 calls on a chain of 30." },
      { front: "Java pitfalls in tree DP?", back: "best = Integer.MIN_VALUE when values can be negative; a record for the states reads better than int[]; long when sums can pass 2³¹ − 1; recursion depth n on chains." }
    ]
  },
  references: [
    { title: "USACO Guide: DP on Trees, introduction", url: "https://usaco.guide/gold/dp-trees" },
    { title: "AtCoder Educational DP Contest P: Independent Set", url: "https://atcoder.jp/contests/dp/tasks/dp_p" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 14: Tree algorithms", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "In the maximum path sum, why must best start at Integer.MIN_VALUE rather than 0?",
      options: [
        { t: "A path has at least one node, so when every value is negative the answer is negative", ok: true, why: "Starting at 0 would report the sum of an empty path, which the contract does not allow." },
        { t: "To avoid overflow in node.val + left + right", ok: false, why: "That sum is small here; MIN_VALUE is about the empty path, not overflow." },
        { t: "Because gain can return MIN_VALUE", ok: false, why: "gain returns node.val plus non-negative arms, never MIN_VALUE." },
        { t: "It makes no difference", ok: false, why: "For the tree [-3] the answer is −3, and starting at 0 returns 0." }
      ] },
    { type: "short", q: "In House Robber III, what pair (skip, take) does plan return for a leaf whose value is 7?",
      answers: ["(0, 7)", "0, 7", "{0, 7}", "[0, 7]", "0 7"], why: "Both children are null, (0, 0). skip = 0 + 0 = 0; take = 7 + 0 + 0 = 7." },
    { type: "single", q: "In the inspector rules, what state does a null child report?",
      options: [
        { t: "COVERED: it needs no inspector and offers no coverage", ok: true, why: "It must neither force its parent to take an inspector nor pretend to cover it." },
        { t: "UNCOVERED", ok: false, why: "Then every station with a missing child gets an inspector, three on a line of three stations where one is enough." },
        { t: "INSPECTOR", ok: false, why: "Then every leaf would think it is covered by an inspector that does not exist." },
        { t: "It depends on the parent's state", ok: false, why: "The base case is fixed; the parent's state is decided from the children's reports, not the other way round." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Choose a set of nodes with a rule between neighbours: \"no two directly linked\", \"every node covered by a neighbour\"",
      "The best or heaviest path anywhere in the tree when values can be negative",
      "The answer for a subtree depends on a choice made at its root, so one number per subtree is not enough",
      "\"Minimum number of cameras, guards, monitors\" on a tree"
    ],
    not: [
      "Not when the tree is a line: plain 1-D DP over an array (LeetCode 198, M22)",
      "Not when the constraint links arbitrary nodes rather than tree edges: on general graphs such problems are often NP-hard",
      "Not when one quantity per subtree is enough, such as a height or a size: the plain bottom-up recursion of 14.4"
    ]
  },
  idea: "Give every subtree a small record with one best value for each state of its root that matters to the parent, built from the children's records in one post-order pass.",
  invariant: "// plan(node) == (best total in node's subtree with node not chosen, best total with node chosen); plan(null) == (0, 0)",
  correctness: `<p><b>Optimal substructure.</b> A subtree is joined to the rest of the tree only by the edge from its root to the parent. For the stalls problem, the constraint "no two linked stations" involves that edge only through whether the subtree's root is chosen. So, once that choice is fixed, any valid plan for the whole tree restricted to the subtree is a valid plan for the subtree, and replacing it with the best plan for the subtree under the same choice keeps the whole plan valid and does not make it worse. That is why one best value per state is enough.</p>
<p><b>Induction on the size of the subtree.</b> Claim: <code>plan(node)</code> returns the true best totals with node skipped and with node taken. The empty subtree has total 0 either way. For a node, by the hypothesis the children's pairs are correct. If node is taken, both children must be skipped and their subtrees are otherwise independent, so the best is <code>node.val + left.skip + right.skip</code>. If node is skipped, each child may be taken or not, independently, so the best is the sum of each child's better value. Both lines are exactly the transitions.</p>
<p><b>Maximum path sum.</b> Every path has one highest node. By induction <code>gain</code> returns the best downward path from each child, so the best path bending at a node is its value plus each child's gain clipped at 0, because a path may stop instead of taking a negative branch. <code>best</code> sees that value at every node and takes only values of real non-empty paths, so it ends as the maximum.</p>
<p><b>Inspectors, by exchange.</b> Take any optimal placement and a deepest leaf with an inspector; move that inspector to the leaf's parent. Everything the leaf's inspector covered, the leaf and its parent, is still covered, and the parent's inspector also covers more. Repeating this gives an optimal placement in which no leaf has an inspector unless the tree is a single node, and the same argument one level up gives the "as high as possible" rules. The brute-force comparison in <code>Inspectors.java</code> checks the rules on 2 000 random networks.</p>`,
  cost: `<p><b>Time.</b> Each call does O(1) work apart from its two recursive calls and is made once per node and once per null child, so O(n) for all three problems. Creating a <code>Plan</code> record per call is an allocation of about 24 bytes, cheap next to the recursion. <b>Stack.</b> O(h), so O(n) for a chain; the reverse-level-order version uses an <code>ArrayList</code> of n nodes and a <code>HashMap</code> of n entries on the heap instead, also O(n) time.</p>
<p><b>Against the alternatives.</b> The direct recursion without states solves each subtree from its parent and from its grandparent, so on a chain its call count T(n) = T(n − 1) + T(n − 2) + O(1) grows like the Fibonacci numbers: 7 049 153 calls for 30 stations against 61 for the pair. A <code>HashMap&lt;TreeNode, Integer&gt;</code> memo brings it back to O(n) with about 50 bytes per entry. The brute force for inspectors tries 2<sup>n</sup> sets of stations, usable only as a test oracle for n ≤ 12 or so.</p>`,
  template: {
    file: "practice/templates/m14-l7.java",
    varies: `<p>What varies between problems: the <b>states</b> (chosen or not; uncovered, covered or chosen; for weighted paths, the single best arm plus a global <code>best</code> that starts at <code>Integer.MIN_VALUE</code>), the <b>combine</b> (sums for independent subtrees, maximums or minimums over choices, products for counting), the <b>base case</b> in each state, and where the <b>answer</b> is (the root's best state, or the global). For deep trees, evaluate in reverse level order.</p>`
  },
  trace: {
    widget: "tree", engine: "returns",
    input: { tree: [-5, 8, 1, 6, -2, -9], fn: "max-path" },
    intro: `<p>This is the maximum path sum: <code>gain(node)</code> returns the best path that starts at node and goes down one side, with a negative side clipped to 0, and <code>best</code> keeps the best path that bends at any node. Before each return, predict the gain and whether <code>best</code> changes. Watch the root: its value is negative, its own gain is 9, and the answer stays elsewhere.</p>`,
    second: { input: { tree: [7, 2, 4, 5, null, 1, null, null, 3], fn: "rob" }, columns: ["node", "left", "right", "returns"],
      intro: `<p>Now trace the two-state pair by hand: 7 with children 2 and 4; 2 has a left child 5, which has a right child 3; 4 has a left child 1. Each call returns {skip, take}. Write a row for every step, then say which houses the best plan robs. Then check your table.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the two-state plan in order and indent it",
    lines: [
      { code: "record Plan(int skip, int take) {}", indent: 0 },
      { code: "static Plan plan(TreeNode node) {", indent: 0 },
      { code: "if (node == null) return new Plan(0, 0);", indent: 1 },
      { code: "Plan l = plan(node.left), r = plan(node.right);", indent: 1 },
      { code: "int take = node.val + l.skip() + r.skip();", indent: 1 },
      { code: "int skip = Math.max(l.skip(), l.take()) + Math.max(r.skip(), r.take());", indent: 1 },
      { code: "return new Plan(skip, take);", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "int skip = l.take() + r.take();", indent: 1, defect: "invariant", why: "A skipped node leaves its children free; forcing them to be taken loses plans in which a child is better skipped." },
      { code: "int take = node.val + l.take() + r.take();", indent: 1, defect: "contract", why: "Taking the node forbids its children, so it must add their skip values." },
      { code: "if (node == null) return new Plan(0, Integer.MIN_VALUE);", indent: 1, defect: "edge-case", why: "An empty subtree can always be 'taken' as nothing; MIN_VALUE overflows when added and poisons every parent." }
    ]
  },
  ladder: {
    warmup: ["P0337"],
    core: ["P0124", "P0968"],
    stretch: ["ATDPP"],
    disguised: ["P0979"],
    deeper: [
      { title: "CSES 1130 Tree Matching", url: "https://cses.fi/problemset/task/1130" },
      { title: "AtCoder DP Contest V: Subtree (rerooting)", url: "https://atcoder.jp/contests/dp/tasks/dp_v" }
    ]
  },
  bugs: [{ ref: "P0124#w1" }, { ref: "P0124#w2" }, { ref: "P0337#w1" }, { ref: "P0337#w3" }],
  whatIf: [
    { q: "What if the plan must also be printed, not only its value?", a: "Keep each node's pair (in a map, or recompute), then walk down from the root: take the root if take ≥ skip; a taken node's children are skipped; a skipped node's children each pick their own better state. A second O(n) pass." },
    { q: "What if two stalls may not be within two stops of each other, not just one?", a: "The parent then needs to know whether the child or a grandchild is used: three states per node (chosen, a child chosen, neither), with the transitions written the same way. More constraints mean more states, not a new method." },
    { q: "What if the network is not a tree but has a cycle?", a: "A subtree no longer meets the rest through one edge, so the states stop being independent. For a single cycle, fix the choice at one node of the cycle and solve the rest twice, as in LeetCode 213; for general graphs such problems are often NP-hard." },
    { q: "What if the tree is a chain of 10⁵ stations on the default stack?", a: "The recursion is 10⁵ calls deep. Evaluate in reverse level order, children before parents, storing each node's states in an array or map: the same O(n), no recursion." }
  ],
  contrast: {
    pattern: "greedy",
    text: `<p><b>Tree DP or a greedy rule?</b> Some tree problems have a greedy that works, such as the inspectors placed as high as possible, provable by an exchange argument. Others have a greedy that looks right and fails, such as stalls on alternate levels. The test is the same as in M21: write the exchange argument, and if you cannot, compare the greedy with a brute force on small random trees. When in doubt, the DP with one best value per state is always correct, and here it costs the same O(n).</p>`
  }
};
