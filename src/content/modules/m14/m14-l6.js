// Lesson 14.6 · Ancestors and distances. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m14-l6/.

// Diagram helpers: a tree in LeetCode's level order, drawn in in-order columns, one row per depth.
function shape(level) {
  if (!level.length || level[0] == null) return [];
  const mk = (val, depth) => ({ val, depth, left: null, right: null });
  const root = mk(level[0], 0), all = [root], queue = [root];
  for (let i = 1; i < level.length; i += 2) {
    const p = queue.shift();
    if (level[i] != null) { p.left = mk(level[i], p.depth + 1); all.push(p.left); queue.push(p.left); }
    if (i + 1 < level.length && level[i + 1] != null) { p.right = mk(level[i + 1], p.depth + 1); all.push(p.right); queue.push(p.right); }
  }
  let col = 0;
  (function walk(n) { if (!n) return; walk(n.left); n.col = col++; walk(n.right); })(root);
  return all;
}
function drawTree(level, o) {
  const all = shape(level), r = o.r || 17;
  const X = n => o.x + n.col * o.dx, Y = n => o.y + n.depth * o.dy;
  const edges = all.flatMap(n => [n.left, n.right].filter(Boolean).map(c => `<path class="ln" d="M ${X(n)} ${Y(n)} L ${X(c)} ${Y(c)}"/>`)).join("");
  const nodes = all.map(n => {
    const note = o.note ? o.note(n.val) : "";
    return `<circle class="${o.cls ? o.cls(n.val) : "c-box"}" cx="${X(n)}" cy="${Y(n)}" r="${r}"/><text class="t" x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle">${n.val}</text>` +
      (note ? `<text class="t-s t-b" x="${X(n) + r + 2}" y="${Y(n) - r + 8}">${note}</text>` : "");
  }).join("");
  return edges + nodes;
}

const NET = [5, 2, 8, 1, 4, null, 9, null, null, 3];
const REPORT = { 5: "2", 2: "2", 8: "null", 1: "1 (p)", 4: "3", 9: "null", 3: "3 (q)" };
const RING = { 4: 0, 3: 1, 2: 1, 1: 2, 5: 2, 8: 3, 9: 4 };
const RING_CLS = ["c-hl", "c-alt", "c-ok", "c-box", "c-mute"];
const PATH = [{ v: "(empty)", s: 0 }, { v: 6, s: 6 }, { v: -2, s: 4 }, { v: 4, s: 8 }, { v: 2, s: 10 }];

export default {
  id: "m14-l6",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l4", "m14-l3", "m05-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>The lowest common ancestor of two nodes is the deepest node that has both of them below it, or is one of them: the junction where their paths from the root split. One bottom-up pass finds it if every call reports what it found in its subtree. Questions about distance can run upwards through parents, which a <code>TreeNode</code> cannot see, so you first record each node's parent and then search outwards as in any graph. Sums along downward paths reuse the prefix sums of lesson 5.4, kept for the path from the root to the current node.</p>`,
  analogy: {
    text: `<p>Two trains leave the hub for two different termini. The last station both routes share, where the tracks part, is the lowest common ancestor of the two termini. If one terminus lies on the other train's route, that terminus is itself the junction. The distance between two stations is the number of stops from one up to the junction and down to the other.</p>`,
    limit: `<p>On a printed map you can trace a route backwards from a terminus to the hub; a <code>TreeNode</code> has no link to its parent, so the code either finds the junction from the top, by asking each branch what it holds, or first builds the missing parent links.</p>`
  },
  how: `<p><b>Definitions.</b> In this lesson a node counts as one of its own ancestors. The <i>lowest common ancestor</i> (LCA) of p and q is the deepest node whose subtree contains both; if p is an ancestor of q, the LCA is p. The <i>distance</i> between two nodes is the number of edges on the path between them, which climbs from one to the LCA and descends to the other: <code>depth(p) + depth(q) − 2 · depth(lca)</code>.</p>
<p><b>What does each call report?</b> LeetCode 236 needs one sentence: "<code>lca(node)</code> returns <code>null</code> if node's subtree holds neither p nor q; the one it holds if it holds exactly one, or node itself if node is p or q; and their LCA if it holds both." The code follows. For <code>null</code>, or when the call stands on p or q, return <code>node</code> at once. Otherwise ask both children. If both reports are non-null, p and q lie on different sides, so this node is where their paths split: return it. Otherwise return whichever report is non-null, which is either a target found below or an answer found deeper; if both are <code>null</code>, so is the result (first diagram).</p>
<p><b>Why it is correct.</b> There are two shapes. If p and q sit in different subtrees of some node x, the call on each of x's children holds exactly one target and reports it, so x returns itself, and every ancestor of x hears x from one side and <code>null</code> from the other and passes it up. If q lies inside p's subtree, the call on p returns p without looking below it, and that is right, because p's subtree holds q, so p is the LCA; every ancestor of p again hears p from one side only. The full induction is in the correctness section. The early return depends on the promise that both nodes are in the tree: if q might be missing, a call standing on p cannot tell, and the method must count the targets it has really seen instead.</p>
<p><b>Two wrong turns.</b> Searching each side again from every node ("is p below my left child? is q?") is correct but costs O(n) per node, O(n²) in total on a chain (P0236#w3). Walking down by comparing values works only for a binary search tree (lesson 15.2, LeetCode 235); in an ordinary tree values say nothing about positions (P0236#w2).</p>
<p><b>With parent links.</b> If every node knows its parent, the two paths up to the root are two linked lists that merge at the LCA, the shape of lesson 10.4's intersection problem. Lift the deeper node until both have the same depth, then lift both one step at a time until they meet. That is O(depth) per query after an O(n) pass that records parents and depths, and it is the idea behind binary lifting in Go deeper.</p>
<p><b>Nodes at distance k (863).</b> The nodes two edges from a target include its grandparent and its sibling, so the search must be able to go up. Make one traversal that fills a <code>HashMap&lt;TreeNode, TreeNode&gt;</code> with each node's parent; <code>TreeNode</code> does not override <code>equals</code>, so the map compares nodes by identity, which is what you want. Now every node has up to three neighbours, left, right and parent, and the tree is an undirected graph. Search outwards from the target in rounds, with the level sizes of lesson 14.3: after k rounds the queue holds exactly the nodes at distance k (second diagram). Two details matter. Edges now go both ways, so a <code>seen</code> set is required; without it a node's child walks straight back up to it (P0863#w2, and the second Try it task). And searching only below the target misses everything reached through the parent (P0863#w1).</p>
<p><b>Path sums with prefix sums on a tree (437).</b> Let <code>prefix(x)</code> be the sum of the values from the root down to x. A downward path that starts at a and ends at its descendant b has sum <code>prefix(b) − prefix(parent of a)</code>, the tree form of lesson 5.4's identity. So while a depth-first search stands at b, the paths ending at b correspond to the prefixes earlier on the root-to-b path whose value is <code>prefix(b) − k</code>. Keep those prefixes in a <code>HashMap</code> that holds the current path only: insert a node's prefix when the search enters it and remove it when the search leaves, so that a prefix from another branch can never match (third diagram). Seed the map with the empty prefix 0, which lets a path start at the root; look up before inserting the current prefix, which matters when k is 0; and use <code>long</code>, because 1 000 values of 10⁹ overflow an <code>int</code>. The worked example uses this for the longest downward run with a given fare total, storing the shallowest depth of each prefix; practice session 2 asks you to count such paths instead.</p>
<p><b>What it costs.</b> The LCA pass is O(n) time and O(h) stack. The parent map and the round search are O(n) time and memory: each node enters the queue once, and <code>HashMap</code> and <code>HashSet</code> operations are O(1) expected. The prefix-sum search is O(n) expected time with a map of at most h + 1 entries, against O(n · h) for trying every start node, which is O(n²) on a chain.</p>`,
  diagrams: [
    {
      id: "reports", title: "Each lca call reports what its subtree holds",
      alt: "The network 5 with children 2 and 8; 2 has children 1 and 4; 4 has a left child 3; 8 has a right child 9. The targets are p = 1 and q = 3. Beside each node, its call's report: 1 reports 1, it is p; 3 reports 3, it is q; 4 passes 3 up; 2 hears 1 from the left and 3 from the right and returns itself, 2, the junction; 9 and 8 report null; the root 5 hears 2 from the left and null from the right and passes 2 up. The answer is 2.",
      svg: `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
${drawTree(NET, { x: 40, y: 40, dx: 52, dy: 60, cls: v => v === 2 ? "c-hl" : [1, 3].includes(v) ? "c-alt" : "c-box", note: v => "= " + REPORT[v] })}
<text class="t t-b" x="420" y="44">p = 1, q = 3</text>
<text class="t-s" x="420" y="70">a call on p or q reports itself</text>
<text class="t-s" x="420" y="92">reports from both sides: this</text>
<text class="t-s" x="420" y="108">node is the junction</text>
<text class="t-s" x="420" y="130">one report: pass it up</text>
<text class="t-s" x="420" y="152">none: report null</text>
<text class="t-s" x="8" y="270">2 hears 1 from the left and 3 from the right, so it returns itself; 5 passes 2 up.</text>
</svg>`
    },
    {
      id: "rings", title: "Parent links turn the tree into a graph: rings around a station",
      alt: "The same network with station 4 failed. Stations are shaded by their distance from 4: 4 itself at distance 0; its child 3 and its parent 2 at distance 1; 1, the other child of 2, and 5, the parent of 2, at distance 2; 8 at distance 3; 9 at distance 4. Reaching 2, 1, 5, 8 and 9 needs the parent links, which a TreeNode does not have, so a first pass records them in a HashMap.",
      svg: `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
${drawTree(NET, { x: 40, y: 40, dx: 52, dy: 60, cls: v => RING_CLS[RING[v]], note: v => "d=" + RING[v] })}
<text class="t t-b" x="420" y="44">failed station: 4</text>
<text class="t-s" x="420" y="70">d=1: 3 (child), 2 (parent)</text>
<text class="t-s" x="420" y="92">d=2: 1 (via 2), 5 (via 2)</text>
<text class="t-s" x="420" y="114">d=3: 8</text>
<text class="t-s" x="420" y="136">d=4: 9</text>
<text class="t-s" x="8" y="252">Neighbours are left, right and parent. Search in rounds, and mark each station</text>
<text class="t-s" x="8" y="270">seen when it is queued, or a child walks straight back up to its parent.</text>
</svg>`
    },
    {
      id: "path-prefix", title: "A downward path's sum is a difference of two prefix sums on the path",
      alt: "The path from the root down to a station: the empty prefix with sum 0, then 6, −2, 4 and 2, with prefix sums 0, 6, 4, 8 and 10. Looking for a run that ends at 2 and adds up to 4, the search asks the map for 10 − 4 = 6, finds the prefix 6 at the root, and so the run is −2, 4, 2. The map holds only the prefixes of the current path; a prefix is removed when the search leaves its station.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="12" y="24">the root-to-node path, with prefix sums</text>
${PATH.map((p, i) => `<rect class="${i === 1 ? "c-alt" : i >= 2 ? "c-hl" : "c-mute"}" x="${12 + i * 112}" y="40" width="100" height="40" rx="6"/><text class="t" x="${62 + i * 112}" y="65" text-anchor="middle">${p.v}</text><text class="t-s" x="${62 + i * 112}" y="100" text-anchor="middle">prefix ${p.s}</text>`).join("")}
${[0, 1, 2, 3].map(i => `<path class="ar" d="M ${112 + i * 112} 60 L ${122 + i * 112} 60"/>`).join("")}
<text class="t t-b" x="12" y="136">at station 2: prefix 10, target 4, look up 10 − 4 = 6</text>
<text class="t" x="12" y="162">6 is the prefix at the root, so −2, 4, 2 adds up to 10 − 6 = 4.</text>
<text class="t-s" x="12" y="190">The map holds the prefixes of this path only: each is inserted on entry and removed on exit,</text>
<text class="t-s" x="12" y="208">so a prefix from another branch can never match. The empty prefix 0 lets a run start at the root.</text>
</svg>`
    }
  ],
  example: {
    title: "Junctions and distances, then rings and fare runs after a disruption",
    tabs: [
      { label: "Junctions.java", file: "practice/examples/m14-l6/Junctions.java",
        output: "stations 3 and 9: junction 5, by parent links 5, distance 5\nstations 1 and 3: junction 2, by parent links 2, distance 3\nstations 4 and 3: junction 4, by parent links 4, distance 1\n" },
      { label: "Disruption.java", file: "practice/examples/m14-l6/Disruption.java",
        output: "rings around station 4: [[4], [3, 2], [1, 5], [8], [9]]\nrings around station 9 up to 2 stops: [[9], [8], [5]]\nlongest run with fares adding up to 4: 3 stations\nlongest run with fares adding up to 9: 2 stations\nlongest run with fares adding up to 7: 0 stations\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. In <code>Junctions</code> the recursive report and the parent-link walk agree on every pair; station 4 is the junction of 4 and 3 because 3 lies below it, and their distance is one stop. In <code>Disruption</code> the rings around 4 reach 2, 1, 5, 8 and 9 only through parent links. In the fare network (6 with children −2 and 3; −2 with children 4 and 1; 4 with a child 2; 1 with a child 5; 3 with a child −1) the longest run adding up to 4 is −2, 4, 2, found when the lookup for 10 − 4 meets the root's prefix 6; another three-station run, −2, 1, 5, ties with it. No downward run adds up to 7, and 0 stations says so. The map stores the shallowest depth of each prefix, so a call removes a prefix only if it was the one that added it.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The tree is 1 with children 2 and 3; 2 has children 4 and 5; 4 has a left child 7. With p = 4 and q = 7, what does <code>lca(root, p, q)</code> return, and how many calls on real nodes does it make?</p>`,
      answer: "4 after 5 calls", accept: ["4 after 5 calls", "4, 5", "4 5", "4 and 5", "4; 5", "4 in 5 calls", "4, 5 calls"],
      explain: `<p>The calls on 1, 2 and 4 happen first, and the call on 4 stands on p, so it returns 4 without visiting 7. Then 2 asks 5 (null) and passes 4 up, and 1 asks 3 (null) and passes 4 up: five calls on real nodes, and 7 is never visited. The answer is right because 4's subtree contains 7. <code>LcaReports.java</code> prints <code>lca(4, 7) = 4 after 5 calls on nodes</code>.</p>` },
    { type: "choose", q: `<p>The ring search runs on the tree 1 with children 2 and 3, from the target 2, for k = 2, using the neighbours left, right and parent but with <i>no</i> seen set. What does it return, and why?</p>`,
      options: [
        { t: "[2, 3]: from 1, the search walks back down to 2, the target itself", ok: true, why: "Round 1 reaches 1 through the parent link. Round 2 offers all of 1's neighbours, including 2, which it came from. With a seen set the answer is [3]." },
        { t: "[3]: the parent link is used only once", ok: false, why: "Nothing in the search remembers which links were used; only a seen set stops it from walking back." },
        { t: "[1]: the search stops at the root", ok: false, why: "1 is at distance 1; the search continues to distance 2." },
        { t: "It runs forever", ok: false, why: "It runs exactly k rounds, so it ends, but with wrong nodes; on larger k the queue would also grow quickly." }
      ] },
    { type: "write", q: `<p>In one or two sentences: why must the prefix-sum search remove a node's prefix from the map when it leaves the node?</p>`,
      answer: `The map must hold only the prefixes of the current root-to-node path. A prefix left behind belongs to a station in another branch, and a later lookup could match it and report a "path" that jumps between branches, which is not a downward path.`,
      explain: `<p>Without the removal the map holds every prefix seen so far, and the identity <code>sum(a..b) = prefix(b) − prefix(parent of a)</code> only holds when a is an ancestor of b. Removing on exit is the backtracking step that keeps the map equal to the path; with counts, decrement on exit and remove the key at 0.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m14-l6/LcaReports.java", run: true, output: "lca(4, 7) = 4 after 5 calls on nodes\n" },
    { file: "practice/examples/m14-l6/NoSeenSet.java", run: true, output: "without seen: [2, 3]\nwith seen:    [3]\n" },
    { file: "practice/examples/m14-l6/Lifting.java", run: true, output: "table: 11 levels x 2000 stations, deepest station at depth 15\nlca agrees with walking up on 10000 of 10000 queries\n7th ancestor of station 893: jumping 232, walking 232\n" }
  ],
  mistakes: [
    { mistake: `<p>Returning only the left report when it is non-null, without asking the right side.</p>`, fix: `<p>When p is on the left and q on the right, the node itself is the answer, which only shows when both reports are non-null (P0236#w1). Get both reports first, then decide.</p>` },
    { mistake: `<p>Walking down by comparing values, as in a search tree.</p>`, fix: `<p>In an ordinary binary tree a value says nothing about where its node is (P0236#w2). Use the reports, or parent links; keep the value walk for binary search trees (LeetCode 235).</p>` },
    { mistake: `<p>Searching both sides again from every node to see where p and q are.</p>`, fix: `<p>Each search is O(n), so the total is O(n²) on a chain (P0236#w3). One post-order pass in which every call reports what it found is O(n).</p>` },
    { mistake: `<p>Searching for distance-k nodes only below the target, or with parent links but without a seen set.</p>`, fix: `<p>Distances run through parents (P0863#w1 misses them); once parent links exist, edges go both ways, and without <code>seen</code> the search walks back (P0863#w2). Record parents first, then search in rounds and mark a node when it is queued.</p>` },
    { mistake: `<p>In the prefix-sum search: never removing a prefix, inserting before looking up, or summing in <code>int</code>.</p>`, fix: `<p>Remove (or decrement) on exit so that only the current path is in the map; look up <code>sum − k</code> before inserting <code>sum</code>, or k = 0 counts an empty path; use <code>long</code> for the sums.</p>` }
  ],
  production: `<p>Lowest common ancestors answer "where do these two split?" in real systems. Git's <code>git merge-base</code> finds the best common ancestor of two commits, the snapshot a three-way merge compares both branches against; commit history is a graph with merges rather than a tree, but the question is the same. Phylogenetics uses the LCA of two species in a tree of life to date their split, and network routing on tree-shaped topologies, such as spanning trees in Ethernet switching, sends a packet up to the common ancestor and down again. File paths have parent links built in: the common prefix of <code>/srv/rail/zones/west</code> and <code>/srv/rail/zones/east/pune</code> is their LCA, <code>/srv/rail/zones</code>, and the relative path between them climbs to it and descends, the distance formula of this lesson. Parent maps are the usual way to add upward links to data that only points down, such as a JSON document or an organisation chart stored as nested records. In Rail Saathi, the junction of two journeys decides where through-passengers change trains, and the rings around a failed station decide which stations get a disruption notice first.</p>`,
  deeper: `<p><b>Binary lifting.</b> For many LCA queries on a fixed tree, precompute <code>up[j][v]</code>, the 2<sup>j</sup>-th ancestor of v, from <code>up[j][v] = up[j − 1][up[j − 1][v]]</code>: O(n log n) time and memory. A k-th ancestor jumps by the set bits of k, O(log n). For an LCA, lift the deeper node to the other's depth; if they are now equal, that is the answer; otherwise, for j from the top down, jump both whenever <code>up[j][a] != up[j][b]</code>, which keeps them just below the junction, and finish with one parent step. <code>Lifting.java</code> builds the table for 2 000 stations (11 levels) and checks 10 000 random queries against walking up one parent at a time. LeetCode 1483 and CSES 1687 and 1688 are direct exercises.</p>
<p><b>Faster queries.</b> An Euler tour writes a node every time the walk passes it, 2n − 1 entries; the LCA of u and v is the shallowest node between their first occurrences, a range-minimum query that a sparse table answers in O(1) after O(n log n) preparation (M24). Tarjan's offline algorithm answers a batch of known queries in one pass with union-find (M19), in nearly linear time.</p>
<p><b>Distances without parent links.</b> Nodes at distance k can also be found with one recursion that returns the distance from the target, or −1 if the target is not below: a node whose child reports distance d collects the nodes at depth k − d − 1 on its other side, and the target collects its own subtree at depth k. It uses no maps, but every offset is a chance for an off-by-one error (P0863#w3), so the parent map is the safer interview answer.</p>
<p><b>Which nodes does an LCA query need?</b> The recursive method returns a reference into the tree, never a value, and it relies on p and q being present. LeetCode's variants with missing targets or many targets change exactly that contract: count how many targets were really seen, or return the LCA of a set by reporting any target found.</p>`,
  interview: {
    answer: `<p>"I'll do one post-order pass in which every call reports what it found in its subtree. My function returns null if the subtree holds neither p nor q, returns p or q if it holds just that one, or if the current node is p or q, and returns the lowest common ancestor once it holds both. So: if the node is null, p or q, I return it straight away. Otherwise I get the left report and the right report. If both are non-null, p and q are on different sides and this node is where their paths split, so I return it. Otherwise I return whichever report isn't null. The early return at p is correct because the problem guarantees both nodes exist: if q is under p, p is the answer anyway. The proof is induction on the subtree: each child's report is correct, and the three cases cover every way the targets can be placed. It's O(n) time, every node at most once, and O(h) stack. If I needed distances, I'd add that the distance between p and q is depth p plus depth q minus twice the depth of the LCA."</p>`,
    followups: [
      { q: "What if p or q might not be in the tree?", a: "The early return at p is no longer safe, because a call on p cannot tell whether q is below it. I'd search the whole tree, count the targets I actually saw, and return the candidate only if the count is two." },
      { q: "What if there are 10⁵ LCA queries on the same tree?", a: "O(n) per query would be 10¹⁰ steps. I'd record depths and parents once and build a binary lifting table, up[j][v] for the 2^j-th ancestor: O(n log n) preparation and O(log n) per query. An Euler tour with a sparse table gets each query to O(1)." }
    ]
  },
  recall: {
    line: "lca: return node if null, p or q; ask both sides; both non-null means split here, else pass up the non-null one. Distance-k: parent map, then rounds with a seen set. Path sums: prefix map of the current path, insert on entry, remove on exit.",
    cards: [
      { front: "Which cues point to this lesson's three tools?", back: "\"Lowest common ancestor\", \"where two routes split\": the report recursion. \"Distance k from a node\", \"spreads to parents too\": parent map plus rounds. \"Paths may start anywhere going down\" with a target sum: prefix sums of the current path." },
      { front: "What does lca(node) report?", back: "null if its subtree holds neither target; the target it holds (or node, if node is a target); the LCA once both have been found. Both children non-null means node is the LCA." },
      { front: "Costs: LCA once, distance-k, prefix-sum paths?", back: "LCA: O(n) time, O(h) stack. Distance-k: O(n) time and memory for the parent map, the seen set and the queue. Prefix-sum paths: O(n) expected with at most h + 1 map entries, against O(n · h) brute force." },
      { front: "Java pitfalls in these three?", back: "A HashMap<TreeNode, TreeNode> compares nodes by identity (TreeNode has no equals), which is right here; mark seen when queuing; prefix sums in long, the map seeded with 0, look up before inserting, remove on exit." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Lowest Common Ancestor, binary lifting", url: "https://cp-algorithms.com/graph/lca_binary_lifting.html" },
    { title: "USACO Guide: Binary Jumping", url: "https://usaco.guide/plat/binary-jump" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 18: Tree queries", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "During lca(root, p, q), a call on node x receives a non-null report from its left child and null from its right child. What does it return?",
      options: [
        { t: "The left child's report", ok: true, why: "Everything that was found lies on the left; that report is either one target or the answer found deeper, and either way it belongs higher up." },
        { t: "x itself", ok: false, why: "x is the answer only when both sides report something, or when x is p or q." },
        { t: "null", ok: false, why: "Something was found below x; returning null would lose it." },
        { t: "The left child node, whatever its report", ok: false, why: "The report may come from much deeper, for example the LCA itself; x must pass the report on, not its child." }
      ] },
    { type: "short", q: "Station a is at depth 4, station b at depth 6, and their lowest common ancestor is at depth 1. How many edges apart are a and b?",
      answers: ["8", "eight"], why: "depth(a) + depth(b) − 2 · depth(lca) = 4 + 6 − 2 = 8: three edges up from a to the junction and five down to b." },
    { type: "single", q: "Why does the distance-k search need a seen set, when a tree has no cycles?",
      options: [
        { t: "With parent links every edge can be walked both ways, so a child would walk straight back to its parent", ok: true, why: "The added parent edges make the tree an undirected graph; seen stops the search from going back the way it came." },
        { t: "To stop it from running forever on a cycle", ok: false, why: "There is no cycle; without seen the search still ends after k rounds, but with wrong and repeated nodes." },
        { t: "It does not need one", ok: false, why: "From the target's parent the search would offer the target again, and from the target its parent again." },
        { t: "Because HashMap needs it", ok: false, why: "The parent map is separate; seen is about the search revisiting nodes." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Lowest common ancestor\", \"the deepest node with both below it\", \"where two paths from the root split\"",
      "\"Distance k\", \"within k steps\", \"spreads to neighbours including the parent\", \"time to infect the whole tree\"",
      "A sum along a path that \"need not start at the root or end at a leaf\" but goes downwards",
      "Many queries about ancestors on one fixed tree: binary lifting"
    ],
    not: [
      "Not when the tree is a binary search tree: walk down by comparing p and q with the node's value, O(h) (M15)",
      "Not when every path starts at the root: pass the remaining sum down (14.4)",
      "Not when the question is per level from the root: plain level order without parent links (14.3)"
    ]
  },
  idea: "Let every call report what its subtree holds and the junction reveals itself where two reports meet; add parent links when distances must climb; keep prefix sums for the current path only.",
  invariant: "// lca(node) == null (neither below), the target it holds, or the LCA (both below); the prefix map holds exactly the prefixes of root..current path",
  correctness: `<p><b>The LCA report, by induction on the size of the subtree S of node.</b> Claim: the call returns <code>null</code> if S holds neither p nor q; the target it holds if it holds exactly one; the LCA of p and q if it holds both. <i>Base:</i> S is empty: <code>null</code>, correct. <i>Node is p (or q):</i> it returns node. If S holds only that target, the report is that target, as claimed. If S also holds the other target, then node is an ancestor of it, so node is their LCA, as claimed. <i>Otherwise</i> node is neither target, and every target in S lies in one of the two child subtrees, where the hypothesis applies. If both targets are on one side, that side reports their LCA and the other side reports <code>null</code>, and the call passes the LCA up. If one target is on each side, both reports are non-null; node is a common ancestor, and no deeper node is, because each deeper node lies inside one child subtree, which holds only one target; so node is the LCA and is returned. If exactly one target is in S, exactly one side reports it and it is passed up. If none is, both report <code>null</code>. Every case matches the claim, so the call on the root, whose subtree holds both targets, returns their LCA.</p>
<p><b>The rings, as a loop invariant.</b> At the start of round d the queue holds exactly the nodes at distance d from the target that have not been seen earlier, and <code>seen</code> holds every node at distance at most d. Each node at distance d + 1 is a neighbour (child or parent) of some node at distance d, and is not seen yet, so it is queued in round d exactly once. Because a tree has exactly one path between two nodes, a node's distance is the round in which it is first reached.</p>
<p><b>Prefix sums on the path.</b> Invariant: when the search enters b, the map holds the prefixes of the root-to-parent-of-b path, plus the empty prefix 0. A downward path ending at b starts at some ancestor a of b (or at b), and its sum is <code>prefix(b) − prefix(parent of a)</code>, so it adds up to k exactly when the prefix <code>prefix(b) − k</code> occurs at the parent of a, which the map holds. Inserting b's prefix before visiting the children and removing it afterwards keeps the invariant for every call, and a prefix from another branch is never in the map when a lookup happens.</p>`,
  cost: `<p><b>LCA.</b> Each node is visited at most once, with O(1) work: O(n) time, O(h) stack. A batch of q queries this way costs O(q · n); binary lifting costs O(n log n) once and O(log n) per query. <b>Parent links.</b> One traversal and n <code>HashMap.put</code> calls, O(n) expected; each map entry with its <code>TreeNode</code> key costs about 40–50 bytes. <b>Rings.</b> Each node is offered to the <code>ArrayDeque</code> once and polled once, and each of its at most three neighbours is tested with <code>HashSet.add</code>, O(1) expected: O(n) time and memory.</p>
<p><b>Prefix-sum paths.</b> One visit per node with one lookup, one insertion and one removal, O(1) expected each: O(n) expected time. The map holds at most h + 1 entries, the prefixes of one path, plus O(h) stack. Trying every start node and walking down from it costs the sum of all subtree sizes, O(n · h): O(n²) on a chain.</p>`,
  template: {
    file: "practice/templates/m14-l6.java",
    varies: `<p>What varies between problems: for ancestors, the <b>contract of the report</b> (present targets, possibly missing targets, a set of targets); for distances, the <b>neighbours</b> (left, right, parent) and <b>what each round records</b> (the ring at k, or the number of rounds until the queue empties, as in an infection that spreads); for path sums, <b>what the map stores per prefix</b> (a count for "how many paths", the shallowest depth for "the longest path"), with the matching undo step on exit.</p>`
  },
  trace: {
    widget: "tree", engine: "lca",
    input: { tree: [5, 2, 8, 1, 4, null, 9, null, null, 3], p: 1, q: 3 },
    intro: `<p>Each call reports what its subtree holds: <code>null</code>, p, q, or the junction. Before every return, predict the report from the two children's reports alone. Watch 2, which hears 1 from the left and 3 from the right, and then the root, which only passes 2 on.</p>`,
    second: { input: { tree: [10, 16, 5, 3, 8, 12, null, null, 4, 7], p: 16, q: 7 }, columns: ["node", "left", "right", "returns"],
      intro: `<p>Now trace a second tree by hand: 10 with children 16 and 5; 16 with children 3 and 8; 5 with a left child 12; 3 with a right child 4; 8 with a left child 7. Here p = 16 is an ancestor of q = 7. Decide which calls run at all, and which one stops early. Then check your table.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the lowest-common-ancestor report in order and indent it",
    lines: [
      { code: "static TreeNode lca(TreeNode node, TreeNode p, TreeNode q) {", indent: 0 },
      { code: "if (node == null || node == p || node == q) return node;", indent: 1 },
      { code: "TreeNode left = lca(node.left, p, q);", indent: 1 },
      { code: "TreeNode right = lca(node.right, p, q);", indent: 1 },
      { code: "if (left != null && right != null) return node;", indent: 1 },
      { code: "return left != null ? left : right;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (left != null) return left;", indent: 1, defect: "recursion", why: "Placed before the right call, it returns before the right side has been asked, so it can never see that p and q split at this node." },
      { code: "if (p.val < node.val && q.val < node.val) return lca(node.left, p, q);", indent: 1, defect: "wrong-technique", why: "Comparing values only works in a binary search tree; in an ordinary tree the values say nothing about where the nodes are." },
      { code: "if (node.val == p.val || node.val == q.val) return node;", indent: 1, defect: "contract", why: "The contract compares nodes, not values; with repeated values a different node holding the same value would be reported." }
    ]
  },
  ladder: {
    warmup: ["P0235"],
    core: ["P0236", "P0863"],
    stretch: ["P0437"],
    disguised: ["P2385"],
    deeper: [
      { title: "CSES 1687 Company Queries I (k-th ancestor with binary lifting)", url: "https://cses.fi/problemset/task/1687" },
      { title: "CSES 1688 Company Queries II (lowest common ancestor)", url: "https://cses.fi/problemset/task/1688" },
      { title: "CSES 1135 Distance Queries", url: "https://cses.fi/problemset/task/1135" }
    ]
  },
  bugs: [{ ref: "P0236#w1" }, { ref: "P0236#w2" }, { ref: "P0863#w1" }, { ref: "P0863#w2" }],
  whatIf: [
    { q: "What if p or q might be missing from the tree?", a: "The early return at a target is no longer safe. Visit the whole tree, count the targets actually found, and return the candidate only when both were seen." },
    { q: "What if there are 10⁵ LCA queries on one tree of 10⁵ nodes?", a: "O(n) per query is 10¹⁰ steps. Record parents and depths once and build a binary lifting table: O(n log n) preparation and O(log n) per query; an Euler tour with a sparse table gives O(1) per query." },
    { q: "What if you need how long until a fault spreads from one node to the whole tree, one edge per minute?", a: "It is the same parent map and round search; the answer is the number of rounds until the queue is empty, minus one: the largest distance from the start (LeetCode 2385)." },
    { q: "What if the path sums must be counted for paths that may also go up and down, through a bend?", a: "Prefix sums on one path no longer cover them. Split each path at its highest node and combine information from the two sides, as in tree DP (14.7) or, for large inputs, centroid decomposition." }
  ],
  contrast: {
    pattern: "bst",
    text: `<p><b>Any binary tree, or a search tree?</b> In a binary search tree the LCA is found by walking down from the root: if p and q are both smaller than the node, go left; if both are larger, go right; otherwise this node is the split. That is O(h) with no recursion stack, and it uses only values. In an ordinary binary tree the values carry no information about position, so the walk is wrong (P0236#w2), and you need the report recursion or parent links. The cue is the word "search" or a guarantee that left values are smaller and right values larger.</p>`
  }
};
