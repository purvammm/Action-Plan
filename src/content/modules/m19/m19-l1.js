// Lesson 19.1 · Disjoint sets from scratch. Outputs were recorded with Java 21.0.13 from the files
// in practice/examples/m19-l1/.
const R = 17;                                                            // node radius in the diagrams
const node = (x, y, label, cls = "c-box") => `<circle class="${cls}" cx="${x}" cy="${y}" r="${R}"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${label}</text>`;
const up = (x1, y1, x2, y2, cls = "ar") => {                             // arrow from a child to its parent
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
  const a = (R + 2) / d, b = (R + 6) / d;
  return `<path class="${cls}" d="M ${(x1 + dx * a).toFixed(1)} ${(y1 + dy * a).toFixed(1)} L ${(x2 - dx * b).toFixed(1)} ${(y2 - dy * b).toFixed(1)}"/>`;
};
const cell = (x, y, v, cls = "c-box") => `<rect class="${cls}" x="${x}" y="${y}" width="40" height="30" rx="5"/><text class="t" x="${x + 20}" y="${y + 20}" text-anchor="middle">${v}</text>`;

export default {
  id: "m19-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m18-l2", "m03-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Union-find keeps things in groups that only ever merge, and answers "are these two in the same group?" almost instantly. Every group is a little tree with one leader at the top. To find someone's group you climb to the leader; to merge two groups, one leader starts reporting to the other. Two small habits, putting the smaller group under the bigger one and shortening the climb each time you make it, keep every question close to constant time.</p>`,
  analogy: {
    text: `<p>Think of Rail Saathi's regional offices after a series of mergers. Every office reports to a parent office, and the head office of a region reports to nobody. To learn which region a station belongs to, ask its office, which asks its parent, until someone answers "I am the head office". When two regions merge, the smaller region's head office starts reporting to the larger one's, and nothing else is reorganised. After you have climbed a long chain once, you tell every office on the way the head office's number, so nobody has to climb that far again.</p>`,
    limit: `<p>Real organisations also split regions and move offices around; union-find can only merge, and its reporting lines say nothing about who works with whom: they are not the track segments of the network.</p>`
  },
  how: `<p><b>The job.</b> A <i>disjoint-set</i> structure, usually called <i>union-find</i>, keeps n elements split into groups that never overlap and only ever merge. It supports two operations. <code>find(x)</code> returns the representative of x's group, one element that names the whole group. <code>union(a, b)</code> merges the groups of a and b into one. Two elements are in the same group exactly when <code>find</code> returns the same representative for both. The elements are the numbers 0 to n − 1; station codes, emails or grid cells get a number first.</p>
<p><b>One tree per group.</b> Store one array, <code>parent</code>. Each group is a tree whose links point upwards, and its <i>root</i>, the element with <code>parent[r] == r</code>, is the representative. <code>find(x)</code> follows <code>parent</code> from x until it reaches a root. <code>union(a, b)</code> finds both roots and, if they differ, points one root at the other, so two trees become one. At the start <code>parent[i] = i</code>: n trees with one node each. A tree link only says "same group". It is not an edge of the input graph, and the trees usually look nothing like the network (first diagram).</p>
<p><b>Why the naive version is slow.</b> If <code>union</code> always hangs a's root under b's root, the trees can turn into a chain: <code>union(0, 1)</code>, <code>union(0, 2)</code>, <code>union(0, 3)</code> and so on build 0 → 1 → 2 → 3 → …, and every later <code>find(0)</code> walks the whole chain. The second tab of the worked example counts the parent links that each version follows. On 16 384 elements this sequence costs the naive version 8 191 steps per operation, about n / 2, so the whole run is quadratic.</p>
<p><b>Union by size.</b> Keep <code>size[r]</code>, the number of elements in the tree of root r, and always hang the root of the smaller tree under the root of the larger one. An element gets one level deeper only when its tree is hung under a tree at least as large, so the tree that contains it at least doubles in size each time. A tree cannot hold more than n elements, so no element is ever more than ⌊log₂ n⌋ links below its root: 14 for 16 384, 16 for 10⁵, 19 for 10⁶. Every <code>find</code> is then O(log n) in the worst case. <i>Union by rank</i> is the same idea with an upper bound on the height instead of the size. Size is the more useful of the two, because it also answers "how big is this group?".</p>
<p><b>Path compression.</b> <code>find</code> walks the whole path to the root anyway, so it can point every node on that path straight at the root on the way back (full compression, the recursive version), or point each node at its grandparent while it climbs (<i>path halving</i>, a loop with the same guarantees). Only the shape of the tree changes: every element keeps its root, and the next <code>find</code> from any node on that path is short (second diagram). Compression alone already gives O(log n) amortised per operation: a long path is paid for once and is then flat.</p>
<p><b>Both together: near-constant amortised cost.</b> With union by size and path compression, any sequence of m operations on n elements costs O(m α(n)) time in total (Tarjan, 1975). α(n) is the inverse of the Ackermann function, a function that grows so fast that α(n) is at most 4 for any n that could ever be stored in a computer. "Amortised" matters here: one particular <code>find</code> can still walk ⌊log₂ n⌋ links, but the total over all the operations is at most a small constant per operation. On the two sequences of the worked example, union by size alone caps the height at 14, compression alone makes repeated finds cost one step, and with both every operation costs half a step on average.</p>
<p><b>Counting groups.</b> Start a counter at n and decrease it only when <code>union</code> joins two <i>different</i> roots. A union of two elements that are already together changes nothing, so it must not change the count either.</p>
<p><b>In Java.</b> Two <code>int[]</code> arrays of length n take 8n bytes, under 1 MB for 10⁵ elements, and beat a <code>HashMap&lt;Integer, Integer&gt;</code>, which boxes every key and value. For string keys, map each key to an int id once with a <code>HashMap&lt;String, Integer&gt;</code> and then work with ints. The recursive <code>find</code> is safe together with union by size, because the depth stays below 20. Without union by size, a chain of 10⁵ elements makes it throw <code>StackOverflowError</code> with Java's default stack (<code>DeepFind.java</code>), which is why the template uses the halving loop.</p>`,
  diagrams: [
    {
      id: "uf-forest", title: "The parent array is a forest: one tree per group",
      alt: "The parent array of the worked example after its seven segments: index 0 to 8 holds 0, 0, 0, 0, 0, 4, 6, 6, 8. Below it the forest it encodes. Root 0, Ahmedabad, has children 1 Vadodara, 2 Surat, 3 Mumbai and 4 Pune, and 4 has the child 5 Nashik. Root 6, Rajkot, has the child 7 Jamnagar. Root 8, Bhuj, stands alone. Roots point to themselves. The groups are the trees: 6, 2 and 1 stations.",
      svg: `<svg viewBox="0 0 600 330" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="34">parent</text>
${[0, 0, 0, 0, 0, 4, 6, 6, 8].map((v, i) => cell(70 + i * 56, 14, v, v === i ? "c-hl" : "c-box") + `<text class="t-s" x="${90 + i * 56}" y="62" text-anchor="middle">${i}</text>`).join("")}
<text class="t-s" x="70" y="84">highlighted: roots, where parent[i] == i</text>
${up(70, 200, 160, 130)}${up(130, 200, 160, 130)}${up(190, 200, 160, 130)}${up(250, 200, 160, 130)}${up(250, 270, 250, 200)}
${node(160, 130, "0", "c-hl")}${node(70, 200, "1")}${node(130, 200, "2")}${node(190, 200, "3")}${node(250, 200, "4")}${node(250, 270, "5")}
${up(390, 200, 390, 130)}${node(390, 130, "6", "c-hl")}${node(390, 200, "7")}
${node(520, 130, "8", "c-hl")}
<text class="t-s" x="160" y="312" text-anchor="middle">Ahmedabad's group: 6 stations</text>
<text class="t-s" x="390" y="312" text-anchor="middle">Rajkot's: 2</text>
<text class="t-s" x="520" y="312" text-anchor="middle">Bhuj: 1</text>
</svg>`
    },
    {
      id: "uf-compress", title: "Union by size keeps trees short; path compression flattens a path once it is walked",
      alt: "Left: two trees, one of size 4 rooted at A and one of size 2 rooted at B. Union by size hangs B under A, so only B's 2 elements end up one level deeper; hanging A under B instead would push A's 4 elements down. Right: a path e to d to c to b to the root a before find(e). After find(e) with full compression, b, c, d and e all point straight at a.",
      svg: `<svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="8" y="20">union by size</text>
${up(40, 115, 90, 55)}${up(90, 115, 90, 55)}${up(140, 115, 90, 55)}${node(90, 55, "A", "c-hl")}${node(40, 115, "")}${node(90, 115, "")}${node(140, 115, "")}
<text class="t-s" x="90" y="152" text-anchor="middle">size 4</text>
${up(230, 115, 230, 55)}${node(230, 55, "B", "c-alt")}${node(230, 115, "", "c-alt")}
<text class="t-s" x="230" y="152" text-anchor="middle">size 2</text>
${up(30, 245, 90, 190)}${up(75, 245, 90, 190)}${up(120, 245, 90, 190)}${up(175, 245, 90, 190)}${up(175, 295, 175, 245)}
${node(90, 190, "A", "c-hl")}${node(30, 245, "")}${node(75, 245, "")}${node(120, 245, "")}${node(175, 245, "B", "c-alt")}${node(175, 295, "", "c-alt")}
<text class="t-s" x="210" y="252">B goes under A: only</text><text class="t-s" x="210" y="270">B's 2 elements get</text><text class="t-s" x="210" y="288">one level deeper</text>
<text class="t t-b" x="330" y="20">path compression: find(e)</text>
<text class="t-s" x="330" y="44">before</text>
${up(350, 250, 350, 190)}${up(350, 190, 350, 130)}${up(350, 130, 350, 70)}${up(350, 70, 410, 70)}
${node(410, 70, "a", "c-hl")}${node(350, 70, "b")}${node(350, 130, "c")}${node(350, 190, "d")}${node(350, 250, "e", "c-alt")}
<text class="t-s" x="480" y="44">after</text>
${up(460, 130, 520, 70)}${up(500, 190, 520, 70)}${up(540, 190, 520, 70)}${up(580, 130, 520, 70)}
${node(520, 70, "a", "c-hl")}${node(460, 130, "b")}${node(500, 190, "c")}${node(540, 190, "d")}${node(580, 130, "e", "c-alt")}
<text class="t-s" x="440" y="262">every node on the path</text><text class="t-s" x="440" y="280">now points at the root</text>
</svg>`
    }
  ],
  example: {
    title: "Station groups as segments open, and what each optimisation saves",
    tabs: [
      { label: "StationGroups.java", file: "practice/examples/m19-l1/StationGroups.java",
        output: "Ahmedabad-Vadodara   joined          groups 8\nVadodara-Surat       joined          groups 7\nRajkot-Jamnagar      joined          groups 6\nSurat-Mumbai         joined          groups 5\nPune-Nashik          joined          groups 4\nMumbai-Ahmedabad     already joined  groups 4\nMumbai-Pune          joined          groups 3\nparent = [0, 0, 0, 0, 0, 4, 6, 6, 8]\nsizes at the roots: Ahmedabad 6, Rajkot 2, Bhuj 1\nfind(Nashik) walks Nashik -> Pune -> Ahmedabad and returns Ahmedabad\nparent = [0, 0, 0, 0, 0, 0, 6, 6, 8]\nSurat and Nashik connected: true; Surat and Jamnagar connected: false\n" },
      { label: "FindCost.java", file: "practice/examples/m19-l1/FindCost.java",
        output: "n = 16384\nA: union(0, k) for k = 1 .. n-1, then find(x) for every x (32767 operations)\n  naive               height 16383   steps 268,402,689   per operation  8191.25\n  union by size       height     1   steps      16,383   per operation     0.50\n  path compression    height 16382   steps      65,528   per operation     2.00\n  size + compression  height     1   steps      16,383   per operation     0.50\nB: union(i, i + s) for s = 1, 2, 4, ..., then 16384 finds of the deepest element (32767 operations)\n  naive               height    14   steps     262,114   per operation     8.00\n  union by size       height    14   steps     229,376   per operation     7.00\n  path compression    height    13   steps      40,968   per operation     1.25\n  size + compression  height    14   steps      16,397   per operation     0.50\n" }
    ],
    note: `<p>Run each with <code>java --source 21 StationGroups.java</code> (and so on). <b>StationGroups</b> builds nine stations' groups segment by segment. Mumbai–Ahmedabad finds both ends under the same root and changes nothing; that is the moment a segment closes a cycle. The parent array is the forest of the first diagram, and one <code>find(Nashik)</code> rewires Nashik straight to Ahmedabad. <b>FindCost</b> runs two sequences on four versions and counts parent links followed, so its numbers are exact and the same on every machine. Sequence A builds a chain for the naive version; union by size never lets a tree grow taller than 1 here. Sequence B merges equal trees level by level, the worst case for union by size: the height reaches log₂ 16 384 = 14 and every find of the deepest element pays all 14 links, until compression flattens the path after the first walk. "Height" is measured before the finds.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Union by size (on a tie, b's root goes under a's) with full path compression, on six elements: <code>union(0, 1)</code>, <code>union(2, 3)</code>, <code>union(1, 3)</code>, <code>union(4, 5)</code>, then one <code>find(3)</code>. Write the parent array after the <code>find</code>, as six numbers.</p>`,
      answer: "0 0 0 0 4 4", accept: ["0 0 0 0 4 4", "0, 0, 0, 0, 4, 4", "[0, 0, 0, 0, 4, 4]", "[0,0,0,0,4,4]", "0,0,0,0,4,4"],
      explain: `<p><code>union(0, 1)</code> hangs 1 under 0 and <code>union(2, 3)</code> hangs 3 under 2. <code>union(1, 3)</code> finds roots 0 and 2, both of size 2, so 2 goes under 0: the array is <code>[0, 0, 0, 2, 4, 4]</code> after <code>union(4, 5)</code>, and 3 sits two links below its root. <code>find(3)</code> walks 3 → 2 → 0 and points 3 straight at 0. <code>PredictParent.java</code> prints both arrays.</p>` },
    { type: "choose", q: `<p>After many unions, which test tells you correctly whether stations a and b are in the same group?</p>`,
      options: [
        { t: "find(a) == find(b)", ok: true, why: "Two elements are in one group exactly when they have the same root, and find returns the root." },
        { t: "parent[a] == parent[b]", ok: false, why: "parent is only the next link up. In the first diagram parent[5] is 4 and parent[3] is 0, yet Nashik and Mumbai are in the same group (P0547#w1 counts groups this way)." },
        { t: "size[a] == size[b]", ok: false, why: "size is meaningful only at roots, and two different groups can have the same size anyway." },
        { t: "a and b were passed to union together at some point", ok: false, why: "Groups connect through chains: a and b can share a group without ever appearing in the same union call." }
      ] },
    { type: "fixbug", q: `<p>This <code>union</code> runs on three stations. After <code>union(0, 1)</code> and then <code>union(1, 0)</code> it reports 1 component and a group of size 4, although station 2 is on its own and the group has 2 stations. Add the missing line (it goes right after the two finds).</p>`,
      code: "void union(int a, int b) {\n    int ra = find(a), rb = find(b);\n    if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }\n    parent[rb] = ra;\n    size[ra] += size[rb];\n    components--;\n}",
      answer: "if (ra == rb) return;",
      accept: ["if (ra == rb) return;", "if(ra==rb)return;", "if (ra == rb) return", "if (rb == ra) return;"],
      explain: `<p>When a and b already share a root, <code>parent[rb] = ra</code> is harmless (the root points at itself), but <code>size[ra] += size[rb]</code> doubles the size and <code>components--</code> counts a merge that never happened. <code>SameRootGuard.java</code> prints <code>components 1, size of 0's group 4</code> without the check and <code>components 2, size of 0's group 2</code> with it. Counting every call instead of every real merge is P0547#w3.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m19-l1/PredictParent.java", run: true, output: "after the unions: [0, 0, 0, 2, 4, 4]\nafter find(3):    [0, 0, 0, 0, 4, 4]\n" },
    { file: "practice/examples/m19-l1/SameRootGuard.java", run: true, output: "without the check: components 1, size of 0's group 4\nwith the check:    components 2, size of 0's group 2\n" },
    { file: "practice/examples/m19-l1/DeepFind.java", run: true, output: "recursive find on a chain of 100000: StackOverflowError\niterative find (path halving) on the same chain: root 99999\n" }
  ],
  mistakes: [
    { mistake: `<p>Linking the elements instead of their roots: <code>parent[b] = a</code>.</p>`, fix: `<p>If b is not a root, this cuts b (and everything below it) out of its old group, so elements that were connected stop being connected. Always find both roots first and link one root to the other (P0684#w3 fails on a triangle this way).</p>` },
    { mistake: `<p>Comparing or counting with <code>parent[]</code> instead of <code>find</code>.</p>`, fix: `<p><code>parent[x]</code> is one link up, not the representative. Count roots with <code>parent[i] == i</code>, or compare <code>find(a) == find(b)</code>; counting distinct values of <code>parent</code> gives too many groups (P0547#w1).</p>` },
    { mistake: `<p>Decreasing the group count (or adding sizes) on every <code>union</code> call.</p>`, fix: `<p>Only a union of two different roots merges anything. Return early when <code>ra == rb</code>, and let <code>union</code> return a boolean so callers can count real merges (P0547#w3).</p>` },
    { mistake: `<p>A recursive <code>find</code> without union by size on large inputs.</p>`, fix: `<p>A chain of 10⁵ elements makes the recursion 10⁵ calls deep and Java throws <code>StackOverflowError</code> (<code>DeepFind.java</code>). Use union by size, which keeps the depth at most 16 for 10⁵, and prefer the iterative halving loop, which needs no stack at all.</p>` },
    { mistake: `<p>Skipping both optimisations because "the tests are small".</p>`, fix: `<p>The naive version is quadratic on a chain: 8 191 steps per operation at n = 16 384 in <code>FindCost.java</code>, and P0547#w2 runs out of time on the perf test. The two optimisations are four extra lines.</p>` }
  ],
  production: `<p>Union-find runs wherever a system keeps "these belong together" up to date as evidence arrives and never has to split a group again. Image libraries label connected regions of pixels with a two-pass scan whose provisional labels are merged in a union-find; OpenCV's connected-components function offers SAUF, whose name stands for "scan plus array-based union-find". Compilers for ML-family languages infer types by unifying type variables in a union-find, and Steensgaard's pointer analysis runs in almost linear time because it merges abstract memory locations the same way. Customer-data and fraud systems merge records that share an email, a phone number or a card, which is Accounts Merge (721) at a larger scale. Kruskal's minimum spanning tree (module 20) uses it for network design and single-linkage clustering. In Java, JGraphT ships a <code>UnionFind</code> class with union by rank and path compression. The trade-offs are the ones this lesson lists: no split or delete, no paths, 8 bytes per element in two <code>int[]</code> arrays, and no thread safety. Distributed graph engines such as Spark GraphX find components by label propagation instead, because one parent array does not spread well across machines. In Rail Saathi, the capstone route planner uses a union-find to answer "can these two stations reach each other on today's open segments?" before it runs any shortest-path search.</p>`,
  deeper: `<p><b>The height bound, precisely.</b> Claim: with union by size, a tree of height h has at least 2ʰ elements. A one-node tree has height 0 and 1 = 2⁰ element. A union that makes the height grow hangs a tree of height h − 1 (at least 2ʰ⁻¹ elements, by induction) under a root whose tree is at least as large, so the result has at least 2 · 2ʰ⁻¹ = 2ʰ elements. Hence h ≤ log₂ n. Union by rank satisfies the same claim with rank in place of height.</p>
<p><b>The α(n) bound.</b> Tarjan proved in 1975 that union by rank with path compression costs O(m α(m, n)) for m operations on n elements, and Fredman and Saks showed in 1989 that no structure for this problem does better in the cell-probe model, so the bound is tight. Tarjan and van Leeuwen (1984) showed that path halving and path splitting, which need only one pass, have the same bound. Compression alone gives O(m log₍₁₊ₘ/ₙ₎ n), which is O(log n) amortised per operation when m ≈ n.</p>
<p><b>Undo instead of compress.</b> Union by size <i>without</i> compression changes exactly two array cells per union, so a stack of those changes can roll unions back in reverse order. This "rollback union-find" answers offline dynamic connectivity, where edges are added and removed, in O(log n) per operation with a segment tree over time.</p>
<p><b>Values on the links.</b> A weighted union-find stores, for each element, a value relative to its parent (a ratio, a difference, a parity bit); <code>find</code> composes the values along the path while it compresses. It answers "x / y = ?" from given ratios (LeetCode 399) and checks bipartiteness online by storing the parity of the path length.</p>`,
  interview: {
    answer: `<p>"Because the groups only ever merge and the questions are 'same group?', I'd use union-find. Each group is a tree stored in a parent array, and its root is the representative: find walks up to the root, and union finds both roots and, if they differ, hangs one under the other. The invariant is that two elements share a root exactly when the links seen so far connect them, and the group count drops by one only on a real merge. I'd add the two standard optimisations: union by size, which hangs the smaller tree under the larger, so depth is at most log₂ n; and path compression, which points the nodes on a walked path at the root. Together any m operations cost O(m α(n)), where α is the inverse Ackermann function, at most 4 in practice, so it's effectively constant per operation. Space is two int arrays. I'd write find as a loop with path halving so a long chain can't overflow the stack, and test a union inside one group, a self-link and a chain."</p>`,
    followups: [
      { q: "Why does union by size give a log₂ n bound on the depth?", a: "An element only gets deeper when its tree is hung under a tree at least as large, so its tree at least doubles each time. Sizes can't exceed n, so that happens at most log₂ n times." },
      { q: "Can you remove an element from its group, or split a group?", a: "Not efficiently: the structure only merges. If all removals are known in advance, process time backwards so removals become unions; otherwise use rollback union-find offline, or recompute with a BFS." }
    ]
  },
  recall: {
    line: "parent[] forest, root = representative; union links ROOTS, smaller under larger; find compresses; count drops only on a real merge; O(α(n)) amortised.",
    cards: [
      { front: "Which statement cue points to union-find?", back: "Groups that only merge, links arriving one at a time with \"same group?\" or \"how many groups?\" questions in between, or an equivalence such as \"shares an email with\"." },
      { front: "Invariant of a union-find?", back: "The parent links form one tree per group; find(a) == find(b) exactly when the links so far connect a and b; the group count equals the number of roots." },
      { front: "Cost with union by size and path compression, and what α(n) is?", back: "O(α(n)) amortised per operation, O(m α(n)) for m operations; α is the inverse Ackermann function, at most 4 for any realistic n. Each optimisation alone gives O(log n)." },
      { front: "Java trap in a recursive find?", back: "Without union by size a chain of 10⁵ elements throws StackOverflowError. Use union by size (depth ≤ log₂ n) and an iterative find with path halving." },
      { front: "Why must union return early when ra == rb?", back: "Otherwise size[ra] doubles and the group count drops for a merge that never happened." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Disjoint Set Union", url: "https://cp-algorithms.com/data_structures/disjoint_set_union.html" },
    { title: "Sedgewick and Wayne, Algorithms 4th ed., section 1.5: Union-Find", url: "https://algs4.cs.princeton.edu/15uf/" },
    { title: "Tarjan (1975), Efficiency of a Good But Not Linear Set Union Algorithm, JACM 22(2)", url: "https://dl.acm.org/doi/10.1145/321879.321884" }
  ],
  quick: [
    { type: "single", q: "With union by size, what is the greatest possible depth of an element among n = 1 024 elements?",
      options: [
        { t: "10", ok: true, why: "Each extra level at least doubles the element's tree, so the depth is at most log₂ 1 024 = 10." },
        { t: "1 023", ok: false, why: "That is the naive chain; union by size never lets a larger tree go under a smaller one." },
        { t: "1", ok: false, why: "Merging equal trees level by level reaches depth 10, as sequence B of FindCost.java shows for 16 384 elements (depth 14)." },
        { t: "4", ok: false, why: "That is the bound on α(n), the amortised cost with path compression added, not the depth of a tree." }
      ] },
    { type: "short", q: "n stations start in their own groups and k unions join two different roots (the other unions find a shared root). How many groups are left? (Write it as an expression.)",
      answers: ["n - k", "n-k", "n − k"], why: "Each real merge turns two roots into one, and a union inside one group changes nothing." },
    { type: "single", q: "Which find keeps the near-constant amortised cost and can never overflow the stack?",
      options: [
        { t: "A loop with path halving: parent[x] = parent[parent[x]]; x = parent[x];", ok: true, why: "Halving has the same O(α(n)) bound as full compression and needs no recursion." },
        { t: "A loop that follows parent to the root and changes nothing", ok: false, why: "Without compression the cost is O(log n) per find even with union by size." },
        { t: "The recursive full compression, called on a tree built without union by size", ok: false, why: "A chain of 10⁵ elements makes the recursion 10⁵ deep: StackOverflowError." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Groups that only ever merge: \"connected\", \"same province\", \"same network\", \"shares an email with\", \"declared equal\"",
      "Links arrive one at a time and \"same group?\" or \"how many groups?\" is asked between them",
      "The number of components or the size of each, with n and the number of links up to 10⁵ or 10⁶",
      "Cycle detection in an undirected graph while its edges are being read"
    ],
    not: [
      "Not when you need a path, a distance or the order of a route: BFS or DFS over adjacency lists (M18)",
      "Not when links are removed online: union-find cannot split (offline, reverse time; lesson 19.3)",
      "Not for directed reachability (\"can a reach b?\"): union-find ignores direction; use BFS, DFS or strongly connected components"
    ]
  },
  idea: "Keep every group as a tree of parent pointers whose root names the group; find climbs to the root, and union hangs the smaller root under the larger.",
  invariant: "// parent links form one tree per group; find(a) == find(b) exactly when the links so far connect a and b; sets == number of roots",
  correctness: `<p><b>The invariant</b> has three parts. (1) Following <code>parent</code> from any element ends at a root. (2) Two elements have the same root exactly when the unions so far connect them, directly or through a chain. (3) For every root r, <code>size[r]</code> is the number of elements in r's tree, and <code>sets</code> is the number of roots.</p>
<p><i>Initialisation.</i> <code>parent[i] = i</code> makes n one-node trees: every element is its own root, no two elements are connected, every size is 1 and <code>sets = n</code>.</p>
<p><i>Maintenance: union(a, b).</i> Let ra and rb be the two roots. If ra == rb, a and b are already connected, nothing changes, and the invariant still holds. Otherwise <code>parent[rb] = ra</code> makes rb a child of ra. Every element of rb's tree now ends at ra, so it shares a root with every element of ra's tree; all other trees are untouched. The pairs connected after the union are exactly the pairs connected before plus every pair across the two groups, which is what (2) now says. <code>size[ra]</code> gains <code>size[rb]</code> and one root disappears, so (3) holds. The link must join two roots: <code>parent[b] = a</code> for a non-root b would cut b's subtree off from its old root and break (2).</p>
<p><i>Maintenance: find(x).</i> Compression and halving only replace <code>parent[y]</code> by another ancestor of y in the same tree (the root, or the grandparent). Every element keeps its root, so (2) and (3) are unchanged; only depths shrink.</p>
<p><i>Termination.</i> After the last operation, <code>find(a) == find(b)</code> answers "connected?" by (2), and <code>sets</code> is the number of groups by (3).</p>
<p><b>The depth bound.</b> With union by size a tree of height h has at least 2ʰ elements: true for one node, and a union that raises the height to h hangs a tree of height h − 1, with at least 2ʰ⁻¹ elements, under a root whose tree is at least as large. So no element is more than ⌊log₂ n⌋ links below its root.</p>`,
  cost: `<p><b>Setup.</b> Two <code>int[]</code> arrays filled in O(n) time, 8n bytes of space: 800 KB for 10⁵ elements.</p>
<p><b>One find.</b> One step per link on the path. With union by size alone, at most ⌊log₂ n⌋ links (16 for 10⁵, 19 for 10⁶), so O(log n) in the worst case. With path compression or halving as well, O(α(n)) amortised: any m operations on n elements cost O(m α(n)) in total, and α(n) ≤ 4 in practice. A single find can still cost O(log n); the amortised bound is about the total.</p>
<p><b>One union.</b> Two finds plus O(1) work for the comparison, the link, the size and the count.</p>
<p><b>A whole run.</b> n elements and m links: O(n + m α(n)) time and O(n) space, which behaves like linear time for every input size you will meet. The naive version is O(n) per operation, O(n²) in total on a chain.</p>
<p><b>Stack.</b> The recursive find uses O(depth) stack frames: at most about 20 with union by size. The halving loop uses O(1).</p>
<p><b>Keys that are not ints.</b> Mapping strings to ids with a <code>HashMap&lt;String, Integer&gt;</code> costs O(1) expected per lookup plus O(length) to hash the string, and roughly 50 bytes per distinct key for the entry and the boxed <code>Integer</code>; after that the union-find itself works on ints.</p>
<p><b>Against BFS or DFS.</b> One traversal also finds components in O(n + m), but it has to be redone after new links arrive: q questions interleaved with the links cost O(q (n + m)), against O((m + q) α(n)) with union-find.</p>`,
  template: {
    file: "practice/templates/m19-l1.java",
    varies: `<p>What varies between problems: the <b>elements</b> (vertices 0..n − 1 or 1..n, grid cells numbered <code>r * cols + c</code>, accounts, ids given to strings by <code>idOf</code>), what counts as a <b>link</b> (an edge, a 1 in a matrix, a shared value), and what you <b>read at the end</b>: <code>sets()</code>, <code>sizeOf</code>, <code>connected</code>, or the members grouped by <code>find</code>. The <code>DSU</code> class itself does not change.</p>`
  },
  trace: {
    widget: "trie-uf", engine: "union-find",
    input: { n: 6, unions: [[0, 1], [2, 3], [1, 3], [4, 5], [5, 3], [0, 2]] },
    intro: `<p>Predict each step before it happens: both roots, which root goes under which, and the new count. Watch <code>[1, 3]</code>, where two trees of size 2 meet; <code>[5, 3]</code>, where the find from 3 compresses a path and the larger tree is on the second argument's side; and <code>[0, 2]</code>, a union inside one set.</p>`,
    second: { input: { n: 5, unions: [[3, 4], [0, 1], [1, 4], [2, 2], [0, 3]] }, columns: ["a", "b", "rootA", "rootB", "components"],
      intro: `<p>Now fill the table for a second input without the visualiser: one row per union, with both roots after the finds and the number of sets afterwards. The pair <code>[2, 2]</code> links an element to itself. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put union by size in order and indent it",
    lines: [
      { code: "boolean union(int a, int b) {", indent: 0 },
      { code: "int ra = find(a), rb = find(b);", indent: 1 },
      { code: "if (ra == rb) return false;", indent: 1 },
      { code: "if (size[ra] < size[rb]) {", indent: 1 },
      { code: "int t = ra; ra = rb; rb = t;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "parent[rb] = ra;", indent: 1 },
      { code: "size[ra] += size[rb];", indent: 1 },
      { code: "sets--;", indent: 1 },
      { code: "return true;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "parent[b] = a;", indent: 1, defect: "invariant", why: "It links the elements instead of the roots: if b is not a root, b's subtree leaves its old group (P0684#w3)." },
      { code: "if (parent[a] == parent[b]) return false;", indent: 1, defect: "invariant", why: "parent is one link up, not the root; two elements of one group can have different parents, so this misses real \"already together\" cases." },
      { code: "size[rb] += size[ra];", indent: 1, defect: "invariant", why: "It adds to the root that has just gone under, so the surviving root's size is wrong and later unions compare the wrong sizes." }
    ]
  },
  ladder: {
    warmup: ["P1971"],
    core: ["P0547", "P1319"],
    stretch: ["P0947"],
    disguised: ["P0990"],
    deeper: [
      { title: "CSES 1676 Road Construction (count and largest group after every road)", url: "https://cses.fi/problemset/task/1676" },
      { title: "AtCoder Library Practice Contest A: Disjoint Set Union", url: "https://atcoder.jp/contests/practice2/tasks/practice2_a" },
      { title: "CP-Algorithms: DSU problem list", url: "https://cp-algorithms.com/data_structures/disjoint_set_union.html#practice-problems" }
    ]
  },
  bugs: [{ ref: "P0547#w1" }, { ref: "P0547#w3" }, { ref: "P0547#w2" }, { ref: "P0684#w3" }],
  whatIf: [
    { q: "What if segments can also close again, in any order, while questions arrive?", a: "Union-find cannot split a group. If every closure is known in advance, process time backwards so that closures become unions (lesson 19.3 and the module's practice problem); if not, rerun a BFS per question or use a rollback union-find offline." },
    { q: "What if the question asks for a route between two stations, not just whether one exists?", a: "Union-find only stores \"same group\"; its tree links are not track segments. Build adjacency lists and run a BFS (fewest segments) or DFS from one station, keeping the parent of each visited vertex to rebuild the route." },
    { q: "What if the elements are strings such as emails or station codes?", a: "Give each distinct string an int id the first time you see it, with a HashMap<String, Integer>, then run the int union-find. A HashMap<String, String> parent map works too but boxes and hashes on every step." },
    { q: "What if the links are directed, as in \"a can send to b\"?", a: "Union-find treats every link as two-way, so it answers the wrong question. Directed reachability needs BFS or DFS, and \"mutually reachable\" groups need strongly connected components (M25)." }
  ],
  contrast: {
    pattern: "graph-traversal",
    text: `<p><b>Union-find or BFS/DFS?</b> Both count components in near-linear time on a graph given up front, so pick by the questions. If links arrive over time with "same group?" questions in between, or you only need membership and sizes, union-find answers each in O(α(n)) without building adjacency lists or starting a new search. If you need a route, a distance, a traversal order or directed reachability, or the graph is a grid you will search anyway, BFS or DFS is simpler. Number of Provinces (547) works either way; Number of Islands (200) is usually a DFS; Redundant Connection (684) is natural for union-find, because the edge arrives at the moment its ends are already joined.</p>`
  }
};
