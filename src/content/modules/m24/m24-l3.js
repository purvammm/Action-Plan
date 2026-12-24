// Lesson 24.3 · The segment tree: recursive and iterative versions, point updates and range
// queries, what each node stores and how children merge, descents, and trees over values.
// Outputs were recorded with Java 21.0.13 from the files in practice/examples/m24-l3/. The trace
// inputs were checked with the range/segment-tree engine.
const FREE_TREE = [30, 30, 25, 12, 30, 18, 25, 12, 0, 7, 30, 4, 18, 9, 25];   // nodes 1..15, maximums
const LC = j => 52 + 72 * j;                                                  // leaf centres
const NODES = (() => {
  const out = [];
  const walk = (k, lo, hi, d) => { out.push({ k, lo, hi, d }); if (lo === hi) return; const mid = lo + Math.floor((hi - lo) / 2); walk(2 * k, lo, mid, d + 1); walk(2 * k + 1, mid + 1, hi, d + 1); };
  walk(1, 0, 7, 0);
  return out;
})();
const CENTRE = nd => (LC(nd.lo) + LC(nd.hi)) / 2;
const NY = d => 16 + 80 * d;
const STATE = { 9: "c-hl", 5: "c-hl", 6: "c-hl", 14: "c-hl", 1: "c-alt", 2: "c-alt", 3: "c-alt", 4: "c-alt", 7: "c-alt", 8: "c-mute", 15: "c-mute" };
const BY_K = Object.fromEntries(NODES.map(nd => [nd.k, nd]));

export default {
  id: "m24-l3",
  minutes: 60,
  label: "High priority",
  prereqs: ["m24-l2", "m04-l4", "m14-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A segment tree splits an array into halves, then quarters, and so on down to single positions, and stores a summary of every piece: its sum, its minimum, or whatever the problem needs. A range question is answered by combining a few whole pieces that fit inside the range, and changing one value repairs only the pieces that contain it, one per level. Both take about log₂ n steps. Unlike a Fenwick tree, it works for any summary that can be built from the summaries of two neighbouring pieces, including minimums.</p>`,
  analogy: {
    text: `<p>Rail Saathi's reports are organised like the railway itself: stations report to divisions, divisions to zones, zones to headquarters, and every office keeps the busiest-station figure for everything below it. To find the busiest station between two points on a line, headquarters asks only the few offices whose whole area lies inside the stretch, and one office at the ragged edges on each side. When one station's figure changes, only its division, its zone and headquarters need to update theirs.</p>`,
    limit: `<p>Real railway divisions have uneven, historical boundaries; a segment tree always splits exactly in half, which is what guarantees about log₂ n levels and at most two ragged-edge offices per level.</p>`
  },
  how: `<p><b>The shape.</b> Node 1, the root, covers positions [0, n − 1]. A node covering [lo, hi] with lo &lt; hi has two children, <code>2k</code> covering [lo, mid] and <code>2k + 1</code> covering [mid + 1, hi], with <code>mid = lo + (hi - lo) / 2</code>. A node with lo = hi is a leaf for one position. Every node stores the <i>merge</i> of its children: for sums <code>tree[k] = tree[2k] + tree[2k + 1]</code>. The children's numbers are computed, never stored as pointers, so the whole tree is one array. With this numbering, 4n slots are always enough (for n = 6 the recursive build already writes node 13, so 2n slots throw).</p>
<p><b>Build, O(n).</b> Recurse to the leaves, copy the values, and fill each parent after both of its children. There are 2n − 1 nodes, each computed once.</p>
<p><b>Point update, O(log n).</b> Walk from the root towards the leaf of position i, choosing the child whose range contains i, set the leaf, and recompute each node on the way back up. Only the nodes on that root-to-leaf path contain i, so only they can change.</p>
<p><b>Range query, O(log n).</b> <code>query(k, lo, hi, l, r)</code> has three cases. If [lo, hi] lies outside [l, r], return the <i>identity</i> of the merge, the value that changes nothing (0 for sums, <code>Integer.MIN_VALUE</code> for maximums). If it lies inside, return <code>tree[k]</code> whole without looking below. Otherwise it overlaps partly: ask both children and merge their answers. A node overlaps partly only if it contains the boundary of l or of r inside it, and the nodes of one level are disjoint, so at most two nodes per level overlap partly and at most four are visited. The worked example's query over coaches 1 to 6 uses four whole nodes: [1, 1], [2, 3], [4, 5] and [6, 6].</p>
<p><b>What each node stores, and how children merge.</b> Choose a summary that two neighbours can combine without looking inside. It must be associative, and if it is not commutative the left child's summary goes first.</p>
<table>
<thead><tr><th>Question</th><th>Node stores</th><th>Merge</th><th>Identity</th></tr></thead>
<tbody>
<tr><td>Range sum</td><td>sum</td><td>a + b</td><td>0</td></tr>
<tr><td>Range minimum</td><td>min</td><td>Math.min</td><td>Integer.MAX_VALUE</td></tr>
<tr><td>gcd of a range</td><td>gcd</td><td>gcd(a, b)</td><td>0</td></tr>
<tr><td>How often the minimum occurs</td><td>(min, count)</td><td>the smaller min; add counts on a tie</td><td>(MAX_VALUE, 0)</td></tr>
<tr><td>Best run of consecutive values</td><td>(sum, best prefix, best suffix, best)</td><td>see BestStretch.java</td><td>empty node</td></tr>
</tbody>
</table>
<p><b>Descent: searching instead of summing.</b> "The leftmost coach with at least k free seats" could be a binary search over range maximums, O(log² n). With maximums in the nodes you can walk down instead: at each node go left if the left child's maximum is at least k, else right. That is one root-to-leaf path, O(log n), and the same trick finds the first position where a prefix sum reaches a target.</p>
<p><b>The iterative, bottom-up version.</b> Put the leaves at <code>tree[n + i]</code> and fill <code>v = n − 1</code> down to 1 with the merge of <code>2v</code> and <code>2v + 1</code>, children first. An update sets the leaf and recomputes <code>v /= 2</code> up to 1. A query keeps the half-open run [l, r) of nodes still to add, starting with the leaves l + n and r + n + 1: if l is odd it is a right child whose parent reaches outside the range, so it is added alone and l moves right; if r is odd, r − 1 is a left child and is added alone; then both are halved. It needs only 2n slots and no recursion, and it works for any n, not just powers of two. Use it for point updates with range queries, as in Range Sum Query - Mutable (307), the lesson's first problem; use the recursive version when you need descents or lazy propagation (24.4). For a merge that is not commutative, keep separate left and right accumulators.</p>
<p><b>Segment trees over values.</b> As with the Fenwick tree in 24.2, the index can be a value instead of a position. For "the longest chain ending at x whose previous value lies in [x − k, x − 1]" (Longest Increasing Subsequence II, 2407), keep <code>best[v]</code> in a maximum tree over values, query the range, and update position x. Values above about 10⁶ are compressed first.</p>`,
  diagrams: [
    {
      id: "query-split", title: "A range query splits into whole nodes",
      alt: "A segment tree over the free seats 12, 0, 7, 30, 4, 18, 9, 25 of coaches 0 to 7. Each node holds the maximum of its range: node 1 covers 0 to 7 with 30; nodes 2 and 3 cover 0 to 3 and 4 to 7 with 30 and 25; nodes 4 to 7 cover pairs with 12, 30, 18 and 25; nodes 8 to 15 are the leaves. The query for coaches 1 to 6 splits nodes 1, 2, 3, 4 and 7, which overlap the query only partly. It uses four nodes whole: node 9 for coach 1 with 0, node 5 for coaches 2 and 3 with 30, node 6 for coaches 4 and 5 with 18, and node 14 for coach 6 with 9. Nodes 8 and 15 lie outside and return the identity. Nodes 10 to 13 are never visited. The answer is the maximum of 0, 30, 18 and 9, which is 30.",
      svg: `<svg viewBox="0 0 600 362" xmlns="http://www.w3.org/2000/svg">
${NODES.filter(nd => nd.lo !== nd.hi).map(nd => [2 * nd.k, 2 * nd.k + 1].map(c => `<path class="ln" d="M ${CENTRE(nd)} ${NY(nd.d) + 57} L ${CENTRE(BY_K[c])} ${NY(nd.d + 1)}"/>`).join("")).join("")}
${NODES.map(nd => `<rect class="${STATE[nd.k] || "c-box"}" x="${CENTRE(nd) - 32}" y="${NY(nd.d)}" width="64" height="34" rx="6"/><text class="t-s" x="${CENTRE(nd)}" y="${NY(nd.d) + 22}" text-anchor="middle">#${nd.k} · ${FREE_TREE[nd.k - 1]}</text><text class="t-s" x="${CENTRE(nd)}" y="${NY(nd.d) + 50}" text-anchor="middle">${nd.lo === nd.hi ? "[" + nd.lo + "]" : "[" + nd.lo + ", " + nd.hi + "]"}</text>`).join("")}
<rect class="c-hl" x="20" y="326" width="18" height="14" rx="3"/><text class="t-s" x="44" y="338">used whole</text>
<rect class="c-alt" x="140" y="326" width="18" height="14" rx="3"/><text class="t-s" x="164" y="338">split</text>
<rect class="c-mute" x="220" y="326" width="18" height="14" rx="3"/><text class="t-s" x="244" y="338">outside</text>
<rect class="c-box" x="320" y="326" width="18" height="14" rx="3"/><text class="t-s" x="344" y="338">not visited</text>
<text class="t-s" x="20" y="356">maxFree(1, 6) = max(0, 30, 18, 9) = 30</text>
</svg>`
    },
    {
      id: "merge-runs", title: "What a node stores for the best run, and how two children merge",
      alt: "Two neighbouring nodes of the BestStretch tree. The left node covers days 0 to 3 with net revenues 4, minus 6, 3 and 5: its sum is 6, its best run starting at the left end is 6, its best run ending at the right end is 8, and its best run anywhere is 8. The right node covers days 4 to 7 with minus 2, 7, minus 9 and 6: sum 2, best prefix 5, best suffix 6, best 7. Their parent gets sum 6 plus 2 equals 8; best prefix the larger of 6 and 6 plus 5, which is 11; best suffix the larger of 6 and 2 plus 8, which is 10; and best the largest of 8, 7 and the run crossing the middle, 8 plus 5, which is 13: days 2 to 5, 3, 5, minus 2 and 7.",
      svg: `<svg viewBox="0 0 600 290" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="20" y="16" width="260" height="100" rx="10"/>
<text class="t t-b" x="36" y="42">left: days 0..3</text>
<text class="t-s" x="36" y="62">values 4, −6, 3, 5</text>
<text class="t" x="36" y="84">sum 6 · pre 6</text>
<text class="t" x="36" y="104">suf 8 · best 8</text>
<rect class="c-box" x="320" y="16" width="260" height="100" rx="10"/>
<text class="t t-b" x="336" y="42">right: days 4..7</text>
<text class="t-s" x="336" y="62">values −2, 7, −9, 6</text>
<text class="t" x="336" y="84">sum 2 · pre 5</text>
<text class="t" x="336" y="104">suf 6 · best 7</text>
<path class="ar" d="M 150 118 L 220 158"/><path class="ar" d="M 450 118 L 380 158"/>
<rect class="c-hl" x="60" y="162" width="480" height="116" rx="10"/>
<text class="t t-b" x="76" y="186">parent: days 0..7</text>
<text class="t" x="76" y="208">sum = 6 + 2 = 8</text>
<text class="t" x="76" y="228">pre = max(6, 6 + 5) = 11</text>
<text class="t" x="76" y="248">suf = max(6, 2 + 8) = 10</text>
<text class="t" x="76" y="268">best = max(8, 7, 8 + 5) = 13, a run across the middle</text>
</svg>`
    }
  ],
  example: {
    title: "Free seats per coach: range maximum, updates, a descent, and the iterative tree",
    tabs: [
      { label: "SeatTree.java", file: "practice/examples/m24-l3/SeatTree.java",
        output: "free seats = [12, 0, 7, 30, 4, 18, 9, 25]\ntree[1..15] = [30, 30, 25, 12, 30, 18, 25, 12, 0, 7, 30, 4, 18, 9, 25]\nmaxFree(1, 6) = 30 from [[1, 1] = 0, [2, 3] = 30, [4, 5] = 18, [6, 6] = 9]\nbook 12 in coach 3: path [1, 2, 5, 11], root now 25\nfirst coach with at least 15 free: 3\nfirst coach with at least 26 free: -1\niterative tree agrees on all 36 ranges: true\n" },
      { label: "BestStretch.java", file: "practice/examples/m24-l3/BestStretch.java",
        output: "net      = [4, -6, 3, 5, -2, 7, -9, 6]\nroot     = Node[sum=8, pre=11, suf=10, best=13]\nbest run in days 0..3 = 8\nbest run in days 1..7 = 13\nafter day 6 becomes 4: best run in days 0..7 = 23\n200 random updates, 7200 range checks against brute force: true\n" }
    ],
    note: `<p>Run each with <code>java --source 21 SeatTree.java</code>. <b>SeatTree</b> stores the most free seats of each range. The query over coaches 1 to 6 combines four whole nodes; booking 12 seats in coach 3 repairs the path 1, 2, 5, 11 and the root drops from 30 to 25; the descent then finds coach 3 (18 seats now) as the first with at least 15, and reports −1 for 26 because the root's maximum is only 25. The bottom-up tree in 2n slots gives the same answer for every one of the 36 ranges. <b>BestStretch</b> stores a record of four values per node, so that two neighbours merge without looking inside: the best run either stays in one child or crosses the middle as the left child's best suffix plus the right child's best prefix. A brute-force check over every range after 200 random updates agrees.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>In SeatTree's tree before the booking (n = 8, the node numbers of the diagram), which nodes does <code>maxFree(0, 5)</code> use whole? Write their numbers.</p>`,
      answer: "2, 6", accept: ["2, 6", "2,6", "2 6", "#2, #6", "nodes 2 and 6", "2 and 6"],
      explain: `<p>The root [0, 7] overlaps partly. Its left child, node 2, covers [0, 3], inside the query: used whole (30). The right child, node 3, covers [4, 7] and overlaps partly; its children are node 6, [4, 5], inside (18), and node 7, [6, 7], outside. So the answer max(30, 18) = 30 comes from two whole nodes, 2 and 6.</p>` },
    { type: "choose", q: `<p>Each query asks how many coaches in [l, r] share the smallest number of free seats, with point updates in between. What should each node store?</p>`,
      options: [
        { t: "The pair (minimum, how many positions have it); merge by keeping the smaller minimum and adding the counts when the minimums are equal", ok: true, why: "Two neighbours can be combined from their pairs alone, the merge is associative, and the identity is (Integer.MAX_VALUE, 0)." },
        { t: "Only the minimum, then count the positions equal to it with a scan", ok: false, why: "The scan is O(r − l + 1) per query, which brings back the O(n) cost the tree was meant to remove." },
        { t: "The sum of the range", ok: false, why: "A sum says nothing about how many positions hold the minimum." },
        { t: "A sorted copy of the range at every node", ok: false, why: "That is a merge sort tree: O(n log n) memory and slow updates, built for other questions such as \"how many values are at most x\"." }
      ] },
    { type: "fixbug", q: `<p>This maximum tree is wrong when every value is negative: <code>SegTreeBugs.java</code> prints <code>outside returns 0:         max of [0, 2] = 0</code> for the losses −5, −3, −8, −6, although no day had 0. Fix the outside case.</p>`,
      code: "static int max(int k, int lo, int hi, int l, int r) {\n    if (r < lo || hi < l) return 0;\n    if (l <= lo && hi <= r) return tree[k];\n    int mid = lo + (hi - lo) / 2;\n    return Math.max(max(2 * k, lo, mid, l, r), max(2 * k + 1, mid + 1, hi, l, r));\n}",
      answer: "if (r < lo || hi < l) return Integer.MIN_VALUE;",
      accept: ["if (r < lo || hi < l) return Integer.MIN_VALUE;", "return Integer.MIN_VALUE;", "Integer.MIN_VALUE", "if (r < lo || hi < l) return Integer.MIN_VALUE"],
      explain: `<p>A node outside the range must return the identity of the merge, the value that changes no answer: for <code>Math.max</code> that is <code>Integer.MIN_VALUE</code>, not 0. With it the program prints <code>max of [0, 2] = -3</code>. For a minimum tree the identity is <code>Integer.MAX_VALUE</code>, for sums 0, for gcd 0.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m24-l3/SegTreeBugs.java", run: true, output: "outside returns 0:         max of [0, 2] = 0\noutside returns MIN_VALUE: max of [0, 2] = -3\nrecursive build with 2n slots: Index 12 out of bounds for length 12\nwith 4n slots: root = 6\n" }
  ],
  mistakes: [
    { mistake: `<p>Building the bottom-up tree from v = 1 upwards.</p>`,
      fix: `<p>A parent is computed from its children, which have larger indices, so fill <code>v = n − 1</code> down to 1. Going upwards reads children that are still 0 (P0307#w1).</p>` },
    { mistake: `<p>Updating the leaf and forgetting the ancestors.</p>`,
      fix: `<p>Every node on the path from the leaf to the root contains the changed position; recompute each of them, bottom-up, or later queries read stale sums (P0307#w3).</p>` },
    { mistake: `<p>Mixing inclusive and exclusive ends.</p>`,
      fix: `<p>The recursive query takes inclusive [l, r]; the bottom-up loop works on the half-open run [l + n, r + n + 1). Starting the bottom-up loop at r + n drops the last value (P0307#w2). Write the convention next to the method.</p>` },
    { mistake: `<p>Returning 0 for nodes outside the range of a minimum or maximum tree.</p>`,
      fix: `<p>The outside case must return the merge's identity: <code>Integer.MIN_VALUE</code> for max, <code>Integer.MAX_VALUE</code> for min. With 0, all-negative data gives a maximum of 0 (<code>SegTreeBugs.java</code>).</p>` },
    { mistake: `<p>Allocating 2n slots for the recursive layout.</p>`,
      fix: `<p>With node k's children at 2k and 2k + 1 and splits at the middle, the node numbers grow past 2n whenever n is not a power of two: for n = 6 the build writes node 12 and 13 (<code>SegTreeBugs.java</code>: <code>Index 12 out of bounds for length 12</code>). Use 4n slots, or the bottom-up layout, which needs exactly 2n.</p>` }
  ],
  production: `<p>The idea of a tree whose nodes store a summary of everything below them, merged from their children, runs in operating systems and databases under other names. The Linux kernel's interval trees are red-black trees in which every node also keeps the largest end point in its subtree, recomputed from its children on every insertion and rotation, so that "which intervals overlap this address range?" skips whole subtrees; the memory manager uses them to find the mappings of a page. Counted B-trees keep the number of entries below each internal node for the same reason, so that "what is the rank of this key?" needs no scan of the leaves. Computational-geometry code uses segment trees over compressed coordinates to compute the area covered by many rectangles, one sweep line and one tree update per edge. In Rail Saathi, a segment tree over coaches with the maximum free seats per node finds the first coach that can seat a whole group in O(log n), and a tree over route segments with the minimum free berths per node answers "is there a berth free on every segment from Vadodara to Pune?" with one range minimum. The trade-off against a Fenwick tree: more code and two to four times the memory, in exchange for any associative summary and for searches down the tree.</p>`,
  deeper: `<p><b>Why 4n slots suffice.</b> The recursion halves the range, so the tree has height h = ⌈log₂ n⌉ and every node number is below 2<sup>h + 1</sup>. Since 2<sup>h</sup> &lt; 2n, the numbers stay below 4n. The bottom-up layout avoids the question: its nodes are exactly 1 to 2n − 1.</p>
<p><b>Non-commutative merges, bottom-up.</b> For a merge where order matters (the four-value runs, a matrix product, a string hash), keep <code>resLeft</code> and <code>resRight</code>: nodes taken from the left side are merged on the right of <code>resLeft</code>, nodes from the right side on the left of <code>resRight</code>, and the answer is <code>merge(resLeft, resRight)</code>.</p>
<p><b>Merge sort tree.</b> Store, in each node, its range sorted. "How many values in [l, r] are at most x" is then O(log n) nodes with a binary search each, O(log² n), using O(n log n) memory. Updates are expensive, so it suits static data.</p>
<p><b>Dynamic and persistent trees.</b> When positions go up to 10⁹ and cannot be compressed in advance, create nodes only when an update first reaches them: about 2 log₂(range) new nodes per update. A persistent tree copies only the path an update changes, about log n nodes, so every old version stays queryable; it answers "the k-th smallest value in [l, r]" by comparing two versions.</p>
<p><b>Descents inside a range.</b> "The first position at or after l with value at least k" combines the two ideas: walk the nodes of the query decomposition from left to right and descend into the first one whose maximum is at least k, still O(log n).</p>`,
  interview: {
    answer: `<p>"Since values change and I need range answers, I'd use a segment tree. Node one covers the whole array, and each node covering lo to hi has children for the two halves, so the tree has about log n levels and fits in an array of four n. Every node stores the merge of its children: here the sum. An update walks down to the leaf for that index and recomputes each node on the way back up, so log n nodes change. A query has three cases: a node outside the range returns zero, a node inside returns its stored value without going deeper, and a node that overlaps partly asks both children. At most two nodes per level overlap partly, so a query visits at most four per level, O(log n). The invariant is that every node equals the merge of its children after each operation. Build is O(n), updates and queries are O(log n), memory O(n). If the operation were a minimum instead of a sum, only the merge and the identity would change, which is why I'd pick this over a Fenwick tree when the operation can't be undone."</p>`,
    followups: [
      { q: "How would you find the leftmost index whose value is at least x, with updates?", a: "Store maximums and descend: from the root, go into the left child if its maximum is at least x, otherwise into the right. That's one root-to-leaf path, O(log n), instead of a binary search over range queries, which would be O(log² n)." },
      { q: "Can you do it without recursion?", a: "Yes, the bottom-up version: leaves at n plus i, parents at v over two, an update climbs from the leaf, and a query moves l and r inward, taking a node alone whenever it sticks out of the range. It needs only 2n slots and works for any n, but descents and lazy updates are easier recursively." }
    ]
  },
  recall: {
    line: "Segment tree: node k = [lo, hi], children 2k and 2k + 1 split at mid; tree[k] = merge(children); query: outside → identity, inside → tree[k], partial → both children (≤ 4 nodes per level); update one path; 4n slots recursive, 2n bottom-up; descend for \"first index with …\".",
    cards: [
      { front: "Which cues point to a segment tree rather than a Fenwick tree?", back: "Point updates with range min, max, gcd or a custom summary (counts of the minimum, best run); or \"leftmost position with value ≥ x\"; or a DP over a value range with max. Fenwick only for operations that can be undone." },
      { front: "Invariant of a segment tree?", back: "Node k covers [lo, hi]; its children 2k and 2k + 1 cover [lo, mid] and [mid + 1, hi]; tree[k] == merge(tree[2k], tree[2k + 1]) after every operation." },
      { front: "Why is a segment-tree query O(log n)?", back: "A node is split only if it contains the boundary of l or r inside it; nodes on one level are disjoint, so at most two are split and at most four visited per level, over about log₂ n levels." },
      { front: "Sizes and identities to get right in Java?", back: "Recursive layout: 4n slots (2n throws for n = 6). Bottom-up: 2n, half-open run [l + n, r + n + 1). Outside returns the identity: 0 for sum, Integer.MIN_VALUE for max, Integer.MAX_VALUE for min." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Segment Tree", url: "https://cp-algorithms.com/data_structures/segment_tree.html" },
    { title: "USACO Guide (Gold): Point Update Range Sum, segment trees and binary indexed trees", url: "https://usaco.guide/gold/PURS" },
    { title: "Laaksonen, Competitive Programmer's Handbook, section 9.3: Segment trees", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "At most how many nodes per level does a recursive segment-tree range query visit?",
      options: [
        { t: "4", ok: true, why: "At most two nodes per level overlap the range partly (those holding the boundaries of l and r), and each asks its two children." },
        { t: "2", ok: false, why: "Two is the number of partly overlapping nodes; their children are visited too." },
        { t: "log n", ok: false, why: "log n is the number of levels, not the visits per level." },
        { t: "It depends on the length of the range", ok: false, why: "That is the point of the tree: a long range is covered by a few large nodes, so the bound is the same for every range." }
      ] },
    { type: "short", q: "A bottom-up segment tree has n = 5 leaves. At which index of the tree array is the leaf for position 3? (a number)",
      answers: ["8"], why: "Leaves sit at tree[n + i], so position 3 is at 5 + 3 = 8; its parent is 4 and its grandparent 2." },
    { type: "single", q: "Each node stores (min, count). How do (2, 3) from the left child and (2, 1) from the right child merge?",
      options: [
        { t: "(2, 4)", ok: true, why: "The minimums are equal, so the parent's minimum is 2 and it occurs 3 + 1 times." },
        { t: "(2, 3)", ok: false, why: "That keeps only the left child's count and loses the occurrence on the right." },
        { t: "(4, 4)", ok: false, why: "Minimums are compared, not added." },
        { t: "(2, 1)", ok: false, why: "That keeps only the right child's count." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Update one element\" mixed with range minimum, maximum, gcd or a count of something, n and q up to about 2·10⁵",
      "A summary built from two neighbouring halves: the best run, the longest streak, the number of segments, how often the minimum occurs",
      "\"The leftmost (or first) position whose value is at least x\", with updates: a descent",
      "A DP where the best previous state lies in a range of values (LIS with a bounded difference, heaviest increasing chain)",
      "The interviewer asks for O(log n) per operation and the operation cannot be undone"
    ],
    not: [
      "Not when the array never changes: a sparse table or prefix sums answer in O(1) (24.1)",
      "Not for plain sums or counts with point updates if code length matters: a Fenwick tree is shorter (24.2)",
      "Not for updates that change a whole range: add lazy propagation (24.4)",
      "Not for \"the nearest free seat to s\" by key: a TreeSet with floor and ceiling is enough (15.3)"
    ]
  },
  idea: "Split the index range in halves recursively and store at each node the merge of its children's summaries, so a point update repairs one root-to-leaf path and any range is the merge of O(log n) whole nodes.",
  invariant: "// node k covers [lo, hi]; children 2k = [lo, mid] and 2k + 1 = [mid + 1, hi], mid = lo + (hi - lo) / 2\n// tree[k] == merge(tree[2k], tree[2k + 1]) after every operation; outside nodes return the identity",
  correctness: `<p><b>Build</b> (structural induction). A leaf stores its value. An internal node is computed after both children, which hold the merges of [lo, mid] and [mid + 1, hi], so it holds the merge of [lo, hi].</p>
<p><b>Update.</b> Changing position i can only break the equation of nodes whose range contains i, which are exactly the nodes on the root-to-leaf path the update walks. They are recomputed from the leaf upwards, each from children that are already correct, so the invariant holds again.</p>
<p><b>Query</b> (induction on the node). Claim: <code>query(k, lo, hi, l, r)</code> returns the merge of the positions in [lo, hi] ∩ [l, r], or the identity if that set is empty. Outside: the intersection is empty and the identity is returned. Inside: the intersection is the whole node, whose merge is <code>tree[k]</code> by the invariant. Partial: the intersection is split by mid into the part in the left child and the part in the right child; by the induction hypothesis the two calls return their merges, and merging left then right gives the merge of the union in order, by associativity. At the root this is the merge of exactly [l, r].</p>
<p><b>The O(log n) bound.</b> A node is split only when its range contains l or r strictly inside it (otherwise it is inside or outside). The ranges of one level are disjoint, so at most two nodes per level are split, and only split nodes have their children visited: at most four visits per level.</p>`,
  cost: `<p><b>Build:</b> 2n − 1 nodes, each one merge: O(n). <b>Update:</b> one node per level on the way down and one merge per level on the way up, ⌈log₂ n⌉ + 1 nodes: 19 for n = 2·10⁵. <b>Query:</b> at most four nodes per level, so at most about 4⌈log₂ n⌉ visits, around 70 for n = 2·10⁵, each O(1). <b>Recursion depth</b> is the height, about 18, so the Java stack is never at risk. <b>Memory:</b> 4n cells for the recursive layout (8·10⁵ <code>long</code>s, 6.4 MB, for n = 2·10⁵), 2n for the bottom-up one; a record per node, as in BestStretch, adds an object (header and four fields) behind every array slot, so prefer parallel primitive arrays when n is large. <b>Descent:</b> one path, O(log n), against O(log² n) for binary search over range queries. Compared with a Fenwick tree the asymptotics are the same; the constant is about two to four times larger.</p>`,
  template: {
    file: "practice/templates/m24-l3.java",
    varies: `<p>What varies between problems: the <b>merge and its identity</b> (+ and 0, <code>Math.min</code> and <code>Long.MAX_VALUE</code>, a gcd, a small record); the <b>update</b> (set a value, or add to it); <b>what the index means</b> (a position, or a compressed value for DP over values); <b>recursive or bottom-up</b> (recursive for descents and lazy propagation, bottom-up for short code with point updates); and the <b>search</b>, if any (the first position whose value or prefix reaches a target).</p>`
  },
  trace: {
    widget: "range", engine: "segment-tree",
    input: { nums: [4, 8, 6, 1, 9, 3, 7, 2], queries: [["sum", 2, 6], ["set", 5, 10], ["sum", 0, 5]] },
    intro: `<p>Passengers boarding at eight stations, in a sum tree. Before each step of a query, predict whether the node lies outside [l, r], inside it, or overlaps partly; during the update, predict which child holds the index and the new sum of each node on the way back up. Count how many nodes each query uses whole.</p>`,
    second: { input: { nums: [3, 1, 4, 1, 5], queries: [["sum", 1, 3], ["set", 4, 2]] },
      columns: ["op", "node", "lo", "hi"],
      intro: `<p>Now by hand for n = 5, which is not a power of two: write one row per node visited, with the operation, the node number and its range. Work out each mid with <code>lo + (hi - lo) / 2</code>. Check: the query visits nine nodes and returns 6, and the update walks down three nodes and recomputes two.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the recursive range-sum query in order",
    lines: [
      { code: "static long query(int k, int lo, int hi, int l, int r) {", indent: 0 },
      { code: "if (r < lo || hi < l) return 0;", indent: 1 },
      { code: "if (l <= lo && hi <= r) return tree[k];", indent: 1 },
      { code: "int mid = lo + (hi - lo) / 2;", indent: 1 },
      { code: "return query(2 * k, lo, mid, l, r) + query(2 * k + 1, mid + 1, hi, l, r);", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (l <= lo || hi <= r) return tree[k];", indent: 1, defect: "invariant", why: "With || a node that only overlaps the range is returned whole, so values outside [l, r] are added." },
      { code: "return query(2 * k, lo, mid, l, r) + query(2 * k + 1, mid, hi, l, r);", indent: 1, defect: "off-by-one", why: "The right child covers [mid + 1, hi]; starting it at mid makes both children claim position mid, which is counted twice and breaks the node numbering." },
      { code: "if (r <= lo || hi <= l) return 0;", indent: 1, defect: "off-by-one", why: "A node that touches the range at one end, such as [5, 7] for a query ending at 5, still contains a position of the range; treating it as outside drops that value." }
    ]
  },
  ladder: {
    warmup: ["P0307"],
    core: ["CSES1143"],
    stretch: ["P0673"],
    disguised: ["P2407"],
    deeper: [
      { title: "CSES 1649 Dynamic Range Minimum Queries (minimum tree with point updates)", url: "https://cses.fi/problemset/task/1649" },
      { title: "CSES 1190 Subarray Sum Queries (the best run with updates: four values per node)", url: "https://cses.fi/problemset/task/1190" },
      { title: "CSES 2206 Pizzeria Queries (two trees over a transformed value)", url: "https://cses.fi/problemset/task/2206" }
    ]
  },
  bugs: [{ ref: "P0307#w1" }, { ref: "P0307#w3" }, { ref: "P0307#w2" }],
  whatIf: [
    { q: "What if each update adds a value to a whole range?", a: "A point-update tree would need one update per position, O(n log n) per range. Lazy propagation stores a pending add at the O(log n) nodes that cover the range and passes it down only when needed (lesson 24.4)." },
    { q: "What if the merge is not commutative, such as the best run or a product of 2 × 2 matrices?", a: "The recursive query already merges left before right. In the bottom-up loop, keep a left accumulator and a right accumulator and combine them at the end; merging in arrival order would mix the two sides." },
    { q: "What if positions go up to 10⁹ but only 10⁵ of them are ever used?", a: "If all positions are known in advance, compress them. Otherwise create nodes on demand (a dynamic segment tree), about 2 log₂(10⁹) ≈ 60 new nodes per update at most." },
    { q: "What if you also need where the maximum is?", a: "Store (value, index) pairs and merge by the larger value, breaking ties by the smaller index if the contract asks for the first; or descend from the root towards the child whose maximum equals the node's." }
  ],
  contrast: {
    pattern: "ordered-map",
    text: `<p><b>Segment tree, Fenwick tree or TreeSet?</b> All three give O(log n) operations. A <code>TreeSet</code> or <code>TreeMap</code> searches by <i>key</i>: "the free seat nearest to s" or "the first booking after 10:00" are <code>floor</code> and <code>ceiling</code> calls (lesson 15.3). A segment tree searches by a <i>summary of values over positions</i>: "the first coach with at least 15 free seats" asks about the coaches' values, which no key order captures, so it needs maximums in the nodes and a descent. Between the two trees, the cue is the operation: sums and counts that can be undone fit a Fenwick tree with less code; minimums, maximums, gcds and custom records need the segment tree.</p>`
  }
};
