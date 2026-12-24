// Lesson 23.4 · Tree DP and rerooting. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m23-l4/. The trace uses tree/returns with fn "rob" (the pair of 337); the
// lesson's code runs the same transitions over adjacency lists. The first problem, AtCoder DP
// Contest P (Independent Set), is prepared by "counting with states" in words; its transitions are
// left to the learner. Rerooting is in Go deeper, with Reroot.java.

// The rooted order of OrderBug.java's network (edges 0-1, 0-2, 1-3, 1-4, explicit stack from 0).
const ORDER = [0, 2, 1, 4, 3];
const POS = { 0: [300, 46], 1: [200, 120], 2: [400, 120], 3: [140, 194], 4: [260, 194] };
const orderSvg = () => {
  let s = "";
  [[0, 1], [0, 2], [1, 3], [1, 4]].forEach(([a, b]) => { s += `<path class="ln" d="M ${POS[a][0]} ${POS[a][1]} L ${POS[b][0]} ${POS[b][1]}"/>`; });
  for (const v of [0, 1, 2, 3, 4]) s += `<circle class="${v === 0 ? "c-hl" : "c-box"}" cx="${POS[v][0]}" cy="${POS[v][1]}" r="18"/><text class="t" x="${POS[v][0]}" y="${POS[v][1] + 5}" text-anchor="middle">${v}</text>`;
  ORDER.forEach((v, i) => { s += `<rect class="c-box" x="${470 + i * 32}" y="70" width="28" height="30" rx="5"/><text class="t" x="${484 + i * 32}" y="91" text-anchor="middle">${v}</text>`; });
  s += `<path class="ar" d="M 626 116 L 474 116"/>`;
  return s;
};

export default {
  id: "m23-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l7", "m18-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Tree DP keeps a few numbers for every subtree, one for each situation of its top vertex that the vertex above cares about, and fills them from the leaves up. In this lesson the trees arrive as lists of edges with up to 10⁵ vertices, so the order comes from an explicit stack instead of recursion, and the numbers can be costs to minimise or counts to keep modulo a prime. Rerooting then answers the same question for every possible root with one more pass.</p>`,
  analogy: {
    text: `<p>A zonal railway office plans security for its whole network. Each division sends up one short report: "our cheapest plan if our junction has a guard, if it is watched by a guard below it, and if it still needs help from above". Each division wrote its report from its sub-divisions' reports in the same format, so the zonal office decides by reading one line per division instead of every station.</p>`,
    limit: `<p>Real offices pass up much more detail. Three numbers are enough here only because a division is joined to the rest of the network by a single track, so the outside world needs to know nothing about it except the situation at its top station.</p>`
  },
  how: `<p><b>From binary trees to any tree.</b> Lesson 14.7 returned a pair from a recursive call on a <code>TreeNode</code>. Online assessments and judges give a tree as n − 1 undirected edges (x, y), in no particular direction. Store both directions in adjacency lists, choose a root, and give every vertex a parent. A recursive depth-first search on a line of 10⁵ vertices runs out of stack: <code>DeepLine.java</code> prints <code>StackOverflowError</code> for the recursion and the right size for the explicit stack. With an <code>ArrayDeque</code> as the stack, every vertex is appended to an <code>order</code> array after its parent, so reading <code>order</code> backwards visits every child before its parent. The DP becomes arrays indexed by vertex, one array per state.</p>
<p><b>The state is what the parent needs to know.</b> For each problem, write three things in words. What is decided at v? Which facts about v does the decision at v's parent depend on? For each such fact, what is the best value (or the number of ways) for v's subtree? For "no two neighbouring vertices both chosen" (House Robber III on any tree) the parent only needs to know whether v is chosen: <code>take[v] = value[v] + Σ skip[c]</code> and <code>skip[v] = Σ max(take[c], skip[c])</code> over the children c, and a leaf has <code>take = value</code>, <code>skip = 0</code>. The visualiser below traces exactly this pair on a binary tree; the template runs it over adjacency lists by pushing each vertex's pair into its parent.</p>
<p><b>Three states with costs: cameras revisited (968).</b> Lesson 14.7 placed unit-cost inspectors with a greedy rule, "as high as possible". With a cost per station the rule fails: a hub that costs ₹100 next to three stations that cost ₹1 each gets a guard at the hub for ₹100, while guarding the three small stations costs ₹3 (<code>StationGuards.java</code>). The DP keeps three numbers per station v. <code>has[v]</code>: v has a guard. <code>covered[v]</code>: v has no guard but a child has one. <code>needs[v]</code>: neither v nor any child has a guard, so v waits for its parent. In each case everything else in the subtree is watched. Then:</p>
<ul>
<li><code>has[v] = cost[v] + Σ min(has[c], covered[c], needs[c])</code>, because v's guard watches every child anyway;</li>
<li><code>needs[v] = Σ covered[c]</code>, because no child may have a guard and each child must still be watched;</li>
<li><code>covered[v] = Σ min(has[c], covered[c])</code>, plus the cheapest extra cost to make one child take a guard if none chose to; a leaf cannot be covered from below, so its <code>covered</code> is "impossible".</li>
</ul>
<p>The answer is <code>min(has[root], covered[root])</code>, because the root has no parent to wait for. "Impossible" is <code>Long.MAX_VALUE / 4</code>, so adding a few of them cannot overflow. The example checks this against a brute force over every set of stations on 2 000 random networks, and runs a line of 100 000 stations in well under a second.</p>
<p><b>Counting instead of optimising.</b> When the question is "how many valid plans?", the same states work with different arithmetic. A vertex's plans in different states are different plans, so they add up; the children's subtrees are independent, so every combination of their plans is a different plan, and their counts multiply. Counts grow exponentially, so the statement asks for them modulo a prime such as 10⁹ + 7. Keep <code>long</code> values, reduce after every product (two numbers below 10⁹ + 7 multiply to less than 1.1 · 10¹⁸, inside a <code>long</code>), and reduce the final sum as well. Your first problem, AtCoder DP Contest P, counts colourings of a tree this way: decide what each vertex must report about its own colour.</p>
<p><b>Checklist for a new tree DP.</b> (1) Store both directions; root the tree with an explicit stack. (2) Write the states in words: what the parent needs to know. (3) Write each transition and the leaf values. (4) Fill in reverse order. (5) Read the answer at the root over the states it may end in. (6) Compare with a brute force over every subset on small random trees, as <code>StationGuards.java</code> does.</p>`,
  diagrams: [
    {
      id: "order", title: "An explicit stack roots the tree; the order read backwards puts children first",
      alt: "A tree of five stations given as the edges 0–1, 0–2, 1–3 and 1–4, rooted at 0: 0 has children 1 and 2, and 1 has children 3 and 4. The explicit stack starts with 0; popping a vertex appends it to the order and pushes its unvisited neighbours. The order is 0, 2, 1, 4, 3: every vertex comes after its parent. Reading it backwards, 3, 4, 1, 2, 0, visits every child before its parent, which is the order in which the DP pushes each vertex's numbers into its parent.",
      svg: `<svg viewBox="0 0 640 240" xmlns="http://www.w3.org/2000/svg">
${orderSvg()}
<text class="t t-b" x="470" y="56">order</text>
<text class="t-s" x="470" y="136">read backwards:</text>
<text class="t-s" x="470" y="154">3, 4, 1, 2, 0</text>
<text class="t-s" x="470" y="178">children before parents</text>
<text class="t-s" x="20" y="232">The edges came as 0–1, 0–2, 1–3, 1–4 with no direction; the stack gives every station a parent.</text>
</svg>`
    },
    {
      id: "guards", title: "Three numbers per station: why the expensive hub is not guarded",
      alt: "A hub costing 100 rupees joined to three stations costing 1 rupee each. Each small station is a leaf and reports has = 1 (a guard of its own), covered = impossible (it has no child to watch it) and needs = 0 (it waits for the hub). The hub computes has = 100 + 0 + 0 + 0 = 100, because its guard would watch every leaf; needs = impossible, because the leaves cannot be covered from below; and covered = 1 + 1 + 1 = 3, guards at all three leaves, one of which watches the hub. The answer is min(100, 3) = 3. The greedy rule from lesson 14.7, which ignores costs, guards the hub for 100.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
<path class="ln" d="M 190 62 L 80 172"/><path class="ln" d="M 190 62 L 190 172"/><path class="ln" d="M 190 62 L 300 172"/>
<circle class="c-alt" cx="190" cy="56" r="26"/><text class="t" x="190" y="61" text-anchor="middle">₹100</text>
<circle class="c-hl" cx="80" cy="180" r="22"/><text class="t" x="80" y="185" text-anchor="middle">₹1</text>
<circle class="c-hl" cx="190" cy="180" r="22"/><text class="t" x="190" y="185" text-anchor="middle">₹1</text>
<circle class="c-hl" cx="300" cy="180" r="22"/><text class="t" x="300" y="185" text-anchor="middle">₹1</text>
<text class="t t-b" x="370" y="40">the hub</text>
<text class="t-s" x="370" y="62">has = 100 + 0 + 0 + 0 = 100</text>
<text class="t-s" x="370" y="84">needs = impossible: no leaf can</text>
<text class="t-s" x="370" y="102">be watched from below</text>
<text class="t-s" x="370" y="124">covered = 1 + 1 + 1 = 3</text>
<text class="t t-b" x="370" y="152">answer min(100, 3) = 3</text>
<text class="t-s" x="370" y="174">the cost-blind rule of lesson 14.7</text>
<text class="t-s" x="370" y="192">guards the hub and pays 100</text>
<text class="t-s" x="20" y="232">each leaf: has 1, covered impossible, needs 0</text>
</svg>`
    }
  ],
  example: {
    title: "Weighted guards with three states, children first, on networks up to 100 000 stations",
    tabs: [
      { label: "StationGuards.java", file: "practice/examples/m23-l4/StationGuards.java",
        output: "hub 100, three stations of 1: 3, guards as high as possible: 100\nrandom networks: 2000 of 2000 match the brute force\na line of 100000 stations: 33334 guards\n" }
    ],
    note: `<p>Run it with <code>java --source 21 StationGuards.java</code>. <code>cheapest</code> roots the network with an <code>ArrayDeque</code>, then computes <code>has</code>, <code>covered</code> and <code>needs</code> for every station with the children first. The brute force tries all 2<sup>n</sup> sets of stations on 2 000 random trees of up to 12 stations and agrees every time. On the line of 100 000 stations with cost 1 each, the answer is ⌈100 000 / 3⌉ = 33 334, one guard for every three stations, and no recursion is involved.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Four stations in a line, 0 – 1 – 2 – 3, with guard costs ₹1, ₹5, ₹5 and ₹1. Every station needs a guard or a neighbour with one. What is the cheapest daily cost?</p>`,
      answer: "2", accept: ["2", "₹2", "rs 2", "2 rupees"],
      explain: `<p>Guards at stations 0 and 3 cost ₹2: station 0 watches 1, and station 3 watches 2. The rule "as high as possible" would guard 1 and 2 for ₹10. In the table, the leaf 3 reports has 1, covered ∞, needs 0; station 2 then has 5 + 0 = 5, covered 1 (its child guards it) and needs ∞; station 1 has 5 + 1 = 6, covered 5, needs 1; station 0 has 1 + 1 = 2 and covered 6, so the answer is 2. <code>GuardsPath.java</code> prints <code>cheapest: 2</code>.</p>` },
    { type: "choose", q: `<p>CSES Tree Matching: choose the most edges of a tree so that no two chosen edges share a vertex. What should each vertex v report to its parent?</p>`,
      options: [
        { t: "The best matching in v's subtree with v already matched to a child, and the best with v still free", ok: true, why: "The parent can match itself with v only if v is free, so it needs the best value in both situations." },
        { t: "The best matching in v's subtree", ok: false, why: "The parent cannot tell whether v is still free, so it cannot know whether the edge to v may be added." },
        { t: "The number of children of v", ok: false, why: "That says nothing about which children are already matched below." },
        { t: "The best matching and the depth of v's subtree", ok: false, why: "Depth plays no part in the rule, which is only about shared vertices." }
      ] },
    { type: "fixbug", q: `<p>Kiosks on a tree of stations, no two at neighbouring stations, most footfall in total. Each station pushes its pair into its parent, but on the network 0–1, 0–2, 1–3, 1–4 with footfall 3, 2, 1, 4, 5 this returns 3 instead of 12. Fix the loop header.</p>`,
      code: "long[] take = footfall.clone(), skip = new long[n];\nfor (int idx = 0; idx < n; idx++) {\n    int v = order[idx], p = parent[v];\n    if (p < 0) continue;\n    take[p] += skip[v];\n    skip[p] += Math.max(take[v], skip[v]);\n}\nreturn Math.max(take[0], skip[0]);",
      answer: "for (int idx = n - 1; idx >= 0; idx--) {",
      accept: ["for (int idx = n - 1; idx >= 0; idx--) {", "for (int idx = n - 1; idx >= 0; idx--)", "for (int idx = n - 1; idx > 0; idx--)", "for (int idx = n-1; idx >= 0; idx--)"],
      explain: `<p><code>order</code> lists every station after its parent, so the forward loop pushes a station's pair into its parent before the station's own children have pushed theirs: the parent receives unfinished numbers. Reading <code>order</code> backwards finishes every child first. <code>OrderBug.java</code> prints <code>order forwards: 3, order backwards: 12</code>; the 12 is kiosks at 0, 3 and 4.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m23-l4/GuardsPath.java", run: true, output: "cheapest: 2\n" },
    { file: "practice/examples/m23-l4/OrderBug.java", run: true, output: "order forwards: 3, order backwards: 12\n" },
    { file: "practice/examples/m23-l4/DeepLine.java", run: true, output: "recursion: StackOverflowError\nexplicit stack: 100000\n" },
    { file: "practice/examples/m23-l4/Reroot.java", run: true, output: "rerooting: [16, 22, 12, 18, 12, 18, 16, 22]\nBFS from each station: [16, 22, 12, 18, 12, 18, 16, 22]\ncontrol room at station 2, total 12 hops\n" }
  ],
  mistakes: [
    { mistake: `<p>Reading each edge (x, y) as "x is the parent of y".</p>`, fix: `<p>Edges come in any direction, so a child can appear first and the "tree" falls apart (ATDPP#w1 fails on the single edge "2 1"). Store both directions and give every vertex its parent while rooting with the stack.</p>` },
    { mistake: `<p>A recursive DFS on trees of 10⁵ vertices.</p>`, fix: `<p>A line of 10⁵ vertices is 10⁵ nested calls, and with the default stack the JVM throws <code>StackOverflowError</code> (<code>DeepLine.java</code>). Build the order with an explicit <code>ArrayDeque</code> and fill the arrays in reverse.</p>` },
    { mistake: `<p>Processing the order forwards, parents before children.</p>`, fix: `<p>A parent then combines numbers its children have not finished (<code>OrderBug.java</code>: 3 instead of 12). Children first means reading the root order backwards.</p>` },
    { mistake: `<p>Counting with <code>int</code>, or forgetting a reduction.</p>`, fix: `<p>A product of two counts below 10⁹ + 7 needs a <code>long</code> (ATDPP#w2 overflows), and a sum of two reduced counts can still pass the modulus, so reduce the final answer too (ATDPP#w3).</p>` },
    { mistake: `<p>Reusing a greedy rule that was proved for unit costs.</p>`, fix: `<p>"Guards as high as possible" is optimal only when every station costs the same; with costs, the ₹100 hub shows it paying 100 for a ₹3 problem. With weights, keep one value per state and let the DP choose.</p>` }
  ],
  production: `<p>The leaves-up pass is how hierarchical totals are computed everywhere: <code>du</code> adds up directory sizes, and enterprise resource planning systems roll costs up a bill of materials, each assembly's cost from its parts'. Belief propagation, the message-passing method behind many decoders for error-correcting codes and many inference systems, is exact on tree-shaped models, and there it is exactly this lesson in two passes: messages flow from the leaves to a root and back out again, and after both passes every node knows its exact marginal probability. That second pass is rerooting (Go deeper). Choosing where to put a control room, a depot or a server in a tree-shaped network so that the total distance to all stations is smallest is the "tree median" problem, solved for every candidate at once by the same two passes (<code>Reroot.java</code>). The engineering lessons carry over too: real trees are deep and wide, so production code avoids recursion, stores adjacency in flat arrays when n is large, and keeps counts in <code>long</code> with explicit reductions.</p>`,
  deeper: `<p><b>Rerooting: every vertex as the root in O(n).</b> Many tree questions ask for an answer per vertex: the total distance to all others (LeetCode 834), the farthest vertex (CSES 1132), the number of colourings with v black (AtCoder DP Contest V). Running the DP once per root is O(n²). Instead, compute the DP for one root, then move the root across one edge at a time: when the root moves from p to its child c, only the two endpoints change their relationship, so the answer for c follows from p's answer and c's own subtree values in O(1). For the total distance: pass 1 computes <code>size[v]</code> and <code>down[v]</code> (the hops from v to everything below it), so <code>total[root] = down[root]</code>; pass 2 sets <code>total[c] = total[p] − size[c] + (n − size[c])</code>, because the size[c] stations in c's subtree get one hop closer and the other n − size[c] one hop farther.</p>
<pre><code>for (int i = 1; i &lt; n; i++) {                    // pass 2: parents before children
    int c = order[i], p = parent[c];
    total[c] = total[p] - size[c] + (n - size[c]);
}</code></pre>
<p><code>Reroot.java</code> runs both passes on an 8-station network and checks them against a BFS from every station: <code>[16, 22, 12, 18, 12, 18, 16, 22]</code> both ways, so the control room goes to station 2 (or 4), 12 hops in total.</p>
<p><b>When the combine cannot be undone.</b> Moving the root needs "p's answer without c's contribution". With sums you subtract; with maximums or with products modulo a number that has no inverses (AtCoder DP Contest V uses any M), you cannot. Then keep prefix and suffix combinations of each vertex's children, so "everyone except c" is prefix[c − 1] combined with suffix[c + 1], still O(n) in total.</p>
<p><b>Knapsack over a tree.</b> "Choose k vertices whose parents are also chosen" needs <code>dp[v][j]</code> for j chosen vertices in v's subtree, and merging a child is a small knapsack. Bounding each merge by the two subtree sizes makes the whole thing O(n²) rather than O(n³), because every pair of vertices is merged once, at their lowest common ancestor.</p>
<p><b>Beyond trees.</b> Maximum independent set and minimum dominating set are NP-hard on general graphs; trees are easy because a vertex separates its subtree from the rest. Graphs that are "almost trees" (small treewidth) keep this property with bigger states, which is the idea behind dynamic programming on tree decompositions.</p>`,
  interview: {
    answer: `<p>"The tree comes as an edge list, so I'd store both directions, root it at vertex 0 with an explicit stack, and record an order in which every vertex comes after its parent; reading it backwards gives children before parents, without any recursion depth problem. Then I ask what a parent needs to know about a child. For guards that watch their neighbours, a child can be in three situations: it has a guard, it's watched by one of its own children, or it still needs its parent. So I keep three costs per vertex. has is its cost plus the cheapest situation of each child, because its guard watches them anyway. needs is the sum of the children's watched-from-below costs. Watched-from-below is the sum of each child's cheaper of has and covered, plus the cheapest extra to force one child to take a guard, and it's impossible for a leaf. The answer is the root's cheaper of has and covered. It's correct by induction on subtrees, because a subtree only touches the rest through its top vertex, and it's O(n) time and memory. I'd check it against a brute force over all subsets on small random trees, and test a hub that's expensive next to cheap leaves, where the unweighted greedy rule fails."</p>`,
    followups: [
      { q: "How would you count the optimal plans instead of finding the cost?", a: "Keep a count next to each state's cost. When combining, add the counts of the options that tie for the minimum, and multiply the counts of independent children, all modulo the prime if it's asked." },
      { q: "What if you needed the answer for every possible root?", a: "Rerooting: one pass computes the subtree values for root 0, a second pass from the root down moves the root across each edge and fixes the two endpoints in O(1), with prefix and suffix products when the combine can't be undone. O(n) total." }
    ]
  },
  recall: {
    line: "Store both directions, root with an explicit stack, keep one value per state the parent cares about, fill children first, read the root's states; reroot with a second pass from the top.",
    cards: [
      { front: "Which cues point to tree DP on an edge list?", back: "n − 1 edges and \"tree\"; choose vertices or edges with a rule between neighbours, cover every vertex, or count colourings; n up to 10⁵ to 10⁶, so O(n) with no recursion." },
      { front: "Three states for weighted guards (968 with costs)?", back: "has = cost + Σ min(has, covered, needs); needs = Σ covered; covered = Σ min(has, covered) + the cheapest extra to force one child to has (∞ for a leaf); answer min(has, covered) at the root." },
      { front: "How do you get a children-before-parents order without recursion?", back: "Push the root on an ArrayDeque; pop v, append it to order, push its unvisited neighbours with parent = v. Read order backwards." },
      { front: "Rerooting step for the total distance to all vertices?", back: "total[c] = total[p] − size[c] + (n − size[c]): c's subtree gets one closer, everything else one farther. Two passes, O(n)." },
      { front: "Java traps in tree DP on big trees?", back: "Recursion depth 10⁵ throws StackOverflowError; edges in both directions; long for costs and counts; reduce every product and the final sum modulo the prime; INF = Long.MAX_VALUE / 4 so sums cannot overflow." }
    ]
  },
  references: [
    { title: "USACO Guide: DP on Trees, solving for all roots (rerooting)", url: "https://usaco.guide/gold/all-roots" },
    { title: "AtCoder Educational DP Contest P: Independent Set", url: "https://atcoder.jp/contests/dp/tasks/dp_p" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 14: Tree algorithms", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "Tree DP for \"no two neighbours chosen\": v has children with pairs (take, skip) = (4, 6) and (5, 2), and value 3. What is take[v]?",
      options: [
        { t: "11", ok: true, why: "take[v] = 3 + skip of each child = 3 + 6 + 2 = 11: choosing v forbids both children." },
        { t: "12", ok: false, why: "That adds take of the children (3 + 4 + 5); a chosen v forbids its children." },
        { t: "14", ok: false, why: "That adds each child's better value (3 + 6 + 5); that is skip[v] plus v's value, which is not allowed." },
        { t: "11, but only if 3 is the largest value", ok: false, why: "The transition does not compare values; it adds the skips." }
      ] },
    { type: "short", q: "Weighted guards: what is covered[v] for a leaf v, a station with no children? (one word)",
      answers: ["impossible", "infinity", "INF", "∞", "infinite"], why: "covered means a child of v has a guard, and a leaf has no children, so that situation cannot happen; the code uses Long.MAX_VALUE / 4." },
    { type: "single", q: "A tree of 10⁵ vertices is given as an edge list. Which way of ordering the DP is safest in Java?",
      options: [
        { t: "Root it with an explicit ArrayDeque stack, record the visit order, and fill the arrays in reverse order", ok: true, why: "Every child comes before its parent in the reversed order, and the depth lives on the heap, not the call stack." },
        { t: "A recursive DFS from vertex 1", ok: false, why: "A line of 10⁵ vertices is 10⁵ nested calls; DeepLine.java shows StackOverflowError." },
        { t: "Process vertices in index order 1, 2, …, n", ok: false, why: "Vertex numbers say nothing about parents and children." },
        { t: "Treat each edge (x, y) as x → y and sort by x", ok: false, why: "Edges come in any direction (ATDPP#w1); sorting does not make them a rooted tree." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"A tree of n vertices\" given as n − 1 edges, with n up to 10⁵ or more",
      "Choose vertices or edges with a rule between neighbours: no two adjacent, every vertex watched, a matching",
      "\"Count the ways to colour / choose … modulo 10⁹ + 7\" on a tree",
      "An answer is asked \"for every vertex\" or \"for every possible root\" (rerooting)"
    ],
    not: [
      "Not when the graph has cycles: independent set and dominating set are NP-hard on general graphs (or break one cycle by fixing an endpoint's state)",
      "Not when one number per subtree is enough (size, height, a sum): the plain post-order of lesson 14.4",
      "Not when the question is about paths between pairs of vertices with many queries: lowest common ancestors and binary lifting (CSES 1688)",
      "Not when every vertex costs the same and a proved greedy rule exists (unit-cost cameras, lesson 14.7)"
    ]
  },
  idea: "Root the tree, give every vertex one value per state that its parent's decision depends on, and fill those values with every child before its parent.",
  invariant: "// when v is reached in reverse order, every child of v has finished its states and folded them into v",
  correctness: `<p><b>Optimal substructure.</b> A subtree is joined to the rest of the tree only by the edge from its top vertex to the parent. So for a fixed state of the top vertex, which plan is chosen inside the subtree has no effect outside it, apart from what the state already says. Any optimal plan for the whole tree, restricted to the subtree, is therefore a valid plan for that state, and swapping in the best plan for the same state cannot make the whole worse (cut and paste).</p>
<p><b>Induction on the subtree size (weighted guards).</b> Claim: has, covered and needs are the cheapest costs of plans for v's subtree in which v has a guard, v has none but a child does, or neither v nor a child has one, with every other station watched. For a leaf: has = cost, covered is impossible, needs = 0. For an inner vertex, assume the claim for its children. If v has a guard, each child's subtree may be in any state, because v watches the child; the subtrees are independent, so the cheapest is the sum of each child's cheapest state. If neither v nor a child has a guard, every child must be watched from its own children: the sum of covered. If v has no guard but a child does, every child must be watched without v's help (has or covered), and at least one must be has: the sum of the cheaper of the two, plus the smallest extra that turns one child into has. The root has no parent, so it cannot end in needs.</p>
<p><b>Counting.</b> The same induction holds with sums over a vertex's states and products over its independent children, because different states give disjoint sets of plans and independent subtrees combine in every way.</p>
<p><b>The order.</b> The stack appends a vertex only when it is popped, after its parent was popped and pushed it, so every vertex follows its parent in <code>order</code>; reversed, every child precedes its parent, which is all the induction needs.</p>`,
  cost: `<p><b>Time.</b> Rooting pushes and pops each vertex once and scans each adjacency list once: O(n), since a tree has n − 1 edges and the lists hold 2(n − 1) entries. The DP visits each vertex once and each child edge once: O(n). <code>ArrayDeque.push</code> and <code>pop</code> are O(1) amortised.</p>
<p><b>Memory.</b> A few <code>long[n]</code> arrays (8 bytes per vertex each) plus the adjacency. <code>List&lt;List&lt;Integer&gt;&gt;</code> stores every neighbour as a reference to a boxed <code>Integer</code> inside an <code>ArrayList</code>, several times the 4 bytes of an <code>int</code>; for 10⁶ vertices use flat <code>int</code> arrays with offsets (count the degrees, take prefix sums), as the reference solution of the first problem does. No call stack is used, so the depth of the tree costs nothing.</p>
<p><b>Against the alternatives.</b> The brute force over every set of vertices is O(2ⁿ · n), only an oracle for n ≤ 15 or so. Recomputing the DP for every root is O(n²); rerooting is O(n).</p>`,
  template: {
    file: "practice/templates/m23-l4.java",
    varies: `<p>What varies between problems: the <b>states</b> (chosen or not; has a guard, covered, needs; matched or free), the <b>combine</b> over children (sums for optimising independent subtrees, products modulo a prime for counting, max or min over a vertex's options), the <b>leaf values</b> and the "impossible" marker, which states the <b>root</b> may end in, and whether a second, top-down pass is needed for <b>every root</b>.</p>`
  },
  trace: {
    widget: "tree", engine: "returns",
    input: { tree: [2, 7, 3, 1, 1, null, 9], fn: "rob" },
    intro: `<p>House Robber III, the two-state pair: every call returns {skip, take} for its subtree. Before each step, predict the next call or the value it returns. The tree is 2 with children 7 and 3; 7 has two leaves of 1; 3 has a right child 9. Robbing alternate levels gives at most 13; watch the root's pair to see the plan that beats it.</p>`,
    second: { input: { tree: [6, 2, 3, null, 8], fn: "rob" }, columns: ["node", "left", "right", "returns"],
      intro: `<p>Now fill the table for the tree 6 with children 2 and 3, where 2 has a right child 8: one row each time a call returns, with the pairs it received from its left and right children (a missing child gives [0, 0]) and the pair it returns. When the table checks out, read the plan from it: which houses does the best plan rob, and why is 3 not one of them?</p>` }
  },
  completion: {
    type: "parsons",
    title: "Root the tree with an explicit stack, then fill the two states children first",
    lines: [
      { code: "ArrayDeque<Integer> stack = new ArrayDeque<>();", indent: 0 },
      { code: "stack.push(0); seen[0] = true; int k = 0;", indent: 0 },
      { code: "while (!stack.isEmpty()) {", indent: 0 },
      { code: "int v = stack.pop(); order[k++] = v;", indent: 1 },
      { code: "for (int u : adj.get(v)) if (!seen[u]) { seen[u] = true; parent[u] = v; stack.push(u); }", indent: 1 },
      { code: "}", indent: 0 },
      { code: "for (int idx = n - 1; idx >= 0; idx--) {", indent: 0 },
      { code: "int v = order[idx], p = parent[v];", indent: 1 },
      { code: "if (p < 0) continue;", indent: 1 },
      { code: "take[p] += skip[v];", indent: 1 },
      { code: "skip[p] += Math.max(take[v], skip[v]);", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "for (int idx = 0; idx < n; idx++) {", indent: 0, defect: "update-order", why: "Forwards, a parent receives its children's pairs before their own children are folded in (OrderBug.java: 3 instead of 12)." },
      { code: "take[p] += take[v];", indent: 1, defect: "invariant", why: "Choosing p forbids choosing v, so p's take must add v's skip." },
      { code: "for (int u : adj.get(v)) { parent[u] = v; stack.push(u); }", indent: 1, defect: "visited", why: "Without the seen check, every vertex pushes its parent back onto the stack and the loop never ends." }
    ]
  },
  ladder: {
    warmup: ["P0337"],
    core: ["ATDPP", "P0968"],
    stretch: ["ATDPV", "P0834"],
    disguised: ["P0310"],
    deeper: [
      { title: "CSES 1130 Tree Matching (matched or free: two states)", url: "https://cses.fi/problemset/task/1130" },
      { title: "CSES 1132 Tree Distances I (the farthest vertex from every vertex: rerooting)", url: "https://cses.fi/problemset/task/1132" },
      { title: "CSES 1133 Tree Distances II (the total distance from every vertex)", url: "https://cses.fi/problemset/task/1133" }
    ]
  },
  bugs: [{ ref: "ATDPP#w1" }, { ref: "ATDPP#w2" }, { ref: "P0337#w1" }, { ref: "P0337#w3" }],
  whatIf: [
    { q: "What if the network had exactly one cycle (n vertices, n edges)?", a: "Remove one edge (u, v) of the cycle to get a tree, then run the DP twice with u's state fixed in the two ways that respect the removed edge (for independent sets: u not chosen; or u chosen and v not chosen), and take the better result. General graphs stay NP-hard." },
    { q: "What if a guard watched every station up to two tracks away?", a: "The states must say how far the nearest guard below is (0, 1 or 2 tracks) or how far up the nearest unwatched station waits (1 or 2), five states instead of three; the transitions combine distances, still O(n)." },
    { q: "What if the question asked for the answer with every vertex as the root?", a: "Rerooting: compute the subtree values for one root, then move the root across each edge in a top-down pass, using prefix and suffix combinations of the children when the combine cannot be undone. O(n) instead of O(n²)." },
    { q: "What if the tree had 10⁶ vertices and memory was tight?", a: "Replace List<List<Integer>> with flat int arrays: count degrees, take prefix sums as offsets, fill both directions. That removes boxing and per-list overhead; the DP arrays stay O(n)." }
  ],
  contrast: {
    pattern: "tree-dfs",
    text: `<p><b>Plain post-order or tree DP with states?</b> If one number per subtree answers the parent's question, such as a height, a size or a sum, the plain bottom-up recursion of lesson 14.4 (or one array filled in reverse order) is enough. If the parent's choice depends on a choice made at the child, chosen or not, watched or not, matched or free, then one number cannot carry it, and you need one value per state. The cue is a rule between neighbours ("no two adjacent", "every vertex next to a chosen one") or a count of valid colourings.</p>`
  }
};
