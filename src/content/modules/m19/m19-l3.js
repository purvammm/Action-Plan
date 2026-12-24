// Lesson 19.3 · Union-find as a tool. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m19-l3/.
const R = 19;
const stn = (x, y, label, cls = "c-box") => `<circle class="${cls}" cx="${x}" cy="${y}" r="${R}"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${label}</text>`;
const seg = (x1, y1, x2, y2, year, cls = "ln", dx = 0, dy = -8) => `<path class="${cls}" d="M ${x1} ${y1} L ${x2} ${y2}"/><text class="t-s" x="${(x1 + x2) / 2 + dx}" y="${(y1 + y2) / 2 + dy}" text-anchor="middle">${year}</text>`;
const card = (x, y, w, lines, cls) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${18 * lines.length + 12}" rx="6"/>` + lines.map((l, i) => `<text class="t-s" x="${x + 10}" y="${y + 22 + 18 * i}">${l}</text>`).join("");

export default {
  id: "m19-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m19-l2", "m08-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Sometimes every link carries a number: the year a segment opened, the height of a wall, a price. Sort the links by that number and add them one by one with union-find. The moment two places first share a root, the number on the link you just added is the smallest limit that lets them meet. Along the way, each group's root can also keep a fact about the whole group, such as how many stations it has or how many passengers they serve, updated at every merge.</p>`,
  analogy: {
    text: `<p>A city opens its metro line by line over twenty years. To know in which year two neighbourhoods were first linked, you do not redraw the whole map every year: you note which clusters of neighbourhoods each new line joins, and each cluster's head office keeps one card with its population, adding the other cluster's card whenever two clusters merge. The year printed on the line that first puts both neighbourhoods into one cluster is the answer.</p>`,
    limit: `<p>The cards can only be added together, never split: if lines close again, this bookkeeping cannot follow time forwards, and the problem has to be replayed backwards from the end.</p>`
  },
  how: `<p><b>Links in sorted order.</b> Many questions ask for the smallest limit x such that the links with a value of at most x connect s and t: the earliest year two stations were joined, the lowest water level at which a swimmer can cross, the gentlest maximum gradient of a route. As x grows the set of usable links only grows, so "connected" switches from false to true once and stays true. Sort the links by value, add them one at a time, and after each union check whether s and t share a root. The value of the link that first joins them is the answer.</p>
<p><b>Why that is the best possible value.</b> Every route from s to t has a largest link; the question asks for the route whose largest link is as small as possible, the <i>bottleneck</i> (or minimax) value. When the joining link, with value x, is added, the links added so far contain a route, and none of them is larger than x. Just before it, the links added so far, which include every link smaller than x, did not connect s and t, so every route uses a link of value at least x. No route beats x. A shortest-path algorithm adds the links up; this question takes their maximum, and the sorted order answers it without any heap.</p>
<p><b>Values on the elements.</b> Sometimes the vertices carry the value instead: a station counts once it opens, a cell once the water has reached its height. Then process the elements in order of their value, mark each one active, and unite it with its neighbours that are already active. A link can only be used once both of its ends are active, so its effective value is the larger of its two ends' values, and the same argument applies.</p>
<p><b>Counting components as links arrive.</b> Start with n groups and subtract one for every union that joins two different roots; record the count after each link. Groups only grow, so the size of the largest group only grows too, and a running maximum of <code>size[root]</code> after each real merge tracks it. CSES Road Construction asks for exactly these two numbers after every new road.</p>
<p><b>Extra data per set.</b> A root can carry any fact about its group that is easy to combine from the facts of two groups: a size, a sum (passengers, fares), a minimum or maximum (the smallest station id, the earliest opening year), or a count of special members (stations with a depot). Keep it in an array indexed by element, combine it on every real merge into the root that stays a root, and read it only through <code>find</code>. A list of members can be kept too if you always move the shorter list into the longer one ("small to large"): an element moves only when its group at least doubles, so O(n log n) moves in total.</p>
<p><b>Many questions at once.</b> If several questions "connected using links up to x?" come with different limits and are all known in advance, sort the questions by their limit too and sweep once: before answering a question, add every link whose value is at most its limit (<code>ThresholdQueries.java</code>). Sort the questions' indices, not the questions, so that each answer goes back to its original position.</p>
<p><b>Where this goes next.</b> Kruskal's minimum spanning tree (lesson 20.5) is the same loop: it keeps exactly the links that join two different groups, and the links it keeps contain, for every pair of vertices, a route with the smallest possible bottleneck. The trace of this lesson runs that loop.</p>
<p><b>Only forwards in time.</b> Union-find can merge groups but never split one. If links close over time and every closure is known in advance, ask whether the timeline can be run backwards so that each closure becomes an opening; the module's practice problem is built that way.</p>`,
  diagrams: [
    {
      id: "first-join", title: "Adding segments by year: the year that first joins two stations is the largest year on the best route",
      alt: "Six of Rail Saathi's stations with the opening year on each segment; Ahmedabad and Pune, the two stations asked about, are highlighted: Ahmedabad–Vadodara 1998, Vadodara–Surat 2004, Surat–Mumbai 1995, Mumbai–Nashik 2009, Nashik–Pune 2001, Mumbai–Pune 2015 and Vadodara–Mumbai 2018. The route Ahmedabad, Vadodara, Surat, Mumbai, Nashik, Pune is highlighted; its latest segment opened in 2009. Adding segments in order of year, Ahmedabad and Pune first share a root in 2009, when Mumbai–Nashik opens. The direct Mumbai–Pune segment of 2015 comes later and is not needed.",
      svg: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
${seg(70, 70, 190, 70, "1998", "c-hl")}${seg(190, 70, 310, 70, "2004", "c-hl")}${seg(310, 70, 430, 70, "1995", "c-hl")}
${seg(430, 70, 430, 180, "2009", "c-hl", 26, 4)}${seg(430, 180, 550, 180, "2001", "c-hl")}${seg(430, 70, 550, 180, "2015", "ln-dash", 22, -4)}
<path class="ln-dash" d="M 190 70 Q 310 -6 430 70"/><text class="t-s" x="310" y="24" text-anchor="middle">2018</text>
${stn(70, 70, "Ahm", "c-alt")}${stn(190, 70, "Vad")}${stn(310, 70, "Sur")}${stn(430, 70, "Mum")}${stn(430, 180, "Nas")}${stn(550, 180, "Pun", "c-alt")}
<text class="t-s" x="20" y="226">In order of year, Ahmedabad and Pune first share a root in 2009 (Mumbai–Nashik).</text>
<text class="t-s" x="20" y="246">That is the smallest possible "latest year" of any route; Mumbai–Pune (2015)</text>
<text class="t-s" x="20" y="264">and Vadodara–Mumbai (2018) arrive later and join nothing new.</text>
</svg>`
    },
    {
      id: "root-data", title: "Extra data lives at the root and is combined on a real merge",
      alt: "Before the 2009 segment: one group of 4 stations, Ahmedabad, Vadodara, Surat and Mumbai, whose root card says size 4 and 535 thousand passengers a day, and a group of 2, Pune and Nashik, whose root card says size 2 and 150 thousand. Mumbai–Nashik joins them: the smaller group's root goes under the larger one's, and the surviving root's card becomes size 6 and 685 thousand. The other root's card is no longer read.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
${card(20, 20, 230, ["group of Ahmedabad (root)", "size 4", "riders 535 thousand a day"], "c-hl")}
${card(20, 120, 230, ["group of Pune (root)", "size 2", "riders 150 thousand a day"], "c-alt")}
<path class="ar" d="M 260 62 L 330 98"/><path class="ar" d="M 260 162 L 330 126"/>
<text class="t-s" x="262" y="40">Mumbai–Nashik opens, 2009</text>
${card(345, 70, 235, ["group of Ahmedabad (root)", "size 4 + 2 = 6", "riders 535 + 150 = 685"], "c-hl")}
<text class="t-s" x="345" y="178">Pune's root now points at Ahmedabad's;</text>
<text class="t-s" x="345" y="196">its old card is never read again.</text>
</svg>`
    }
  ],
  example: {
    title: "The year two stations were first joined, the groups after each year, and many questions at once",
    tabs: [
      { label: "OpeningYears.java", file: "practice/examples/m19-l3/OpeningYears.java",
        output: "1995 Surat-Mumbai       joins          groups 7, largest 2 stations (380 thousand a day)\n1998 Ahmedabad-Vadodara joins          groups 6, largest 2 stations (380 thousand a day)\n2001 Pune-Nashik        joins          groups 5, largest 2 stations (380 thousand a day)\n2003 Rajkot-Bhuj        joins          groups 4, largest 2 stations (380 thousand a day)\n2004 Vadodara-Surat     joins          groups 3, largest 4 stations (535 thousand a day)\n2009 Mumbai-Nashik      joins          groups 2, largest 6 stations (685 thousand a day)\n2012 Ahmedabad-Rajkot   joins          groups 1, largest 8 stations (735 thousand a day)\n2015 Mumbai-Pune        already joined groups 1, largest 8 stations (735 thousand a day)\n2018 Vadodara-Mumbai    already joined groups 1, largest 8 stations (735 thousand a day)\nAhmedabad and Pune first connected in 2009\n" },
      { label: "ThresholdQueries.java", file: "practice/examples/m19-l3/ThresholdQueries.java",
        output: "Ahmedabad and Pune by 2005: false\nBhuj and Surat by 2012: true\nAhmedabad and Pune by 2010: true\nNashik and Rajkot by 2011: false\n" }
    ],
    note: `<p>Run each with <code>java --source 21 OpeningYears.java</code> (and so on). <b>OpeningYears</b> sorts a copy of the nine segments by year and adds them in that order. Each root keeps its group's daily passengers in <code>riders</code>, added into the surviving root on every real merge, so the largest group's total is one read through <code>find</code>. Among groups of equal size it reports the one with more passengers. The last two segments join nothing new. <b>ThresholdQueries</b> answers four questions with different years in one sweep: it sorts the question indices by year, adds every segment up to each question's year, and writes each answer back at the question's own index.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Five stations and five segments with opening years: P–Q 2001, Q–R 2010, R–T 2003, P–S 2005, S–T 2008. Adding the segments in order of year, in which year are P and T first connected?</p>`,
      answer: "2008", accept: ["2008", "in 2008"],
      explain: `<p>In order: P–Q (2001), R–T (2003), P–S (2005), then S–T (2008) joins P's group {P, Q, S} with {R, T}. The route P–S–T has latest year 2008; the route P–Q–R–T needs Q–R, which opens only in 2010. <code>ConnectYear.java</code> prints <code>P and T first connected in 2008, by S-T</code>.</p>` },
    { type: "choose", q: `<p>You add links in order of their value with union-find. Which value answers "the smallest limit at which s and t are connected"?</p>`,
      options: [
        { t: "The value of the link whose union first makes find(s) == find(t)", ok: true, why: "The links up to that value contain a route, and the smaller links alone did not connect s and t, so no route has a smaller largest link." },
        { t: "The largest value among all the links in the input", ok: false, why: "Links added after s and t are joined change nothing about that answer; in OpeningYears it would say 2018 instead of 2009." },
        { t: "The sum of the values of the links that joined s's group to t's", ok: false, why: "That is a min-sum question for Dijkstra; this one asks for the largest link on the best route." },
        { t: "The value of the first link added that touches s", ok: false, why: "s may join a group long before that group reaches t; Ahmedabad's first segment opened in 1998." }
      ] },
    { type: "fixbug", q: `<p>Each root keeps its group's daily passengers in <code>riders</code>. Three stations with 10, 20 and 30 thousand riders are joined by <code>union(0, 1)</code> and <code>union(1, 2)</code>, yet <code>riders[find(2)]</code> reports 10 instead of 60. Fix the last line.</p>`,
      code: "int ra = find(a), rb = find(b);\nif (ra == rb) return;\nif (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }\nparent[rb] = ra;\nsize[ra] += size[rb];\nriders[rb] += riders[ra];",
      answer: "riders[ra] += riders[rb];",
      accept: ["riders[ra] += riders[rb];", "riders[ra] += riders[rb]", "riders[ra]+=riders[rb];", "riders[ra] = riders[ra] + riders[rb];"],
      explain: `<p>ra stays the root, so its entry must collect both totals; adding into rb, which has just gone under ra, writes to an entry that is never read again. The root keeps its own 10 for ever. <code>RootData.java</code> prints <code>group total 10</code> for the bug and <code>group total 60</code> for the fix.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m19-l3/ConnectYear.java", run: true, output: "P and T first connected in 2008, by S-T\n" },
    { file: "practice/examples/m19-l3/RootData.java", run: true, output: "riders[rb] += riders[ra]: group total 10\nriders[ra] += riders[rb]: group total 60\n" }
  ],
  mistakes: [
    { mistake: `<p>Combining a group's data into the root that has just gone under, or reading <code>data[x]</code> for a non-root x.</p>`, fix: `<p>The surviving root collects both values (<code>data[ra] += data[rb]</code> after <code>parent[rb] = ra</code>), and every read goes through <code>data[find(x)]</code>. <code>RootData.java</code> loses 50 of 60 thousand passengers with the first mistake.</p>` },
    { mistake: `<p>Counting a merge, or adding the data, when both ends already share a root.</p>`, fix: `<p>Parallel links and links inside one group must change nothing. Return before touching counts or data when <code>ra == rb</code>; counting every union call gives too few groups when a segment appears twice (RS17#w3).</p>` },
    { mistake: `<p>Uniting an element with neighbours that are not active yet.</p>`, fix: `<p>When values sit on the elements, a link becomes usable only when <i>both</i> ends are active. Uniting a new cell with every neighbour joins dry cells too early, so the corners seem connected at time 1 instead of 3 (P0778#w1).</p>` },
    { mistake: `<p>Using a shortest-path or grid DP that adds costs, or that only moves right and down.</p>`, fix: `<p>The question takes the maximum along the route, not the sum, and the best route may turn back up or left: a right-and-down DP returns 17 instead of 16 on a spiral grid (P0778#w2). Sort the links and use union-find, or a Dijkstra whose route value is the maximum.</p>` },
    { mistake: `<p>Sorting the links with <code>(x, y) -&gt; x[2] - y[2]</code>.</p>`, fix: `<p>With values near ±2³¹ the subtraction overflows and the order is wrong. Use <code>Comparator.comparingInt(e -&gt; e[2])</code>, and sort a copy if the caller's array must keep its order.</p>` }
  ],
  production: `<p>Adding links in sorted order with union-find runs inside real software. Felzenszwalb and Huttenlocher's graph-based image segmentation sorts the edges between neighbouring pixels by colour difference and merges regions in that order with a union-find, keeping each region's internal difference at its root to decide the next merge; scikit-image ships it as <code>felzenszwalb</code>. Physics codes measure percolation with the Newman–Ziff method, which adds bonds one at a time to a union-find and records the size of the largest cluster after each one, the "largest group after every link" of this lesson. Single-linkage clustering, which keeps merging the two closest clusters, is Kruskal's loop stopped when k groups remain. Network planners ask the bottleneck question in both directions: the smallest capacity that still connects two data centres, or the flood level at which a region is cut off. At Rail Saathi, the monsoon planning tool sorts track segments by the water level at which they must close and replays the closures backwards, so that each closure becomes a union and the tool can say after which closure a region would lose its last route. The trade-off is memory and order: sorting needs all links up front (O(m log m)), and an online version that answers bottleneck questions as they come needs a heavier structure, such as the Kruskal reconstruction tree in Go deeper.</p>`,
  deeper: `<p><b>The Kruskal reconstruction tree.</b> Run the sorted loop, but on every real merge create a new node whose value is the link's value and whose two children are the two old roots. The result is a binary tree whose leaves are the original vertices. The bottleneck value between s and t is the value of their lowest common ancestor, so after O(m log m) preprocessing each online question costs one LCA query, O(log n) with binary lifting.</p>
<p><b>Bottleneck routes and spanning trees.</b> The route between s and t inside a minimum spanning tree has the smallest possible largest link. This follows from the cut property of lesson 20.5: the first link that joins s's side to t's side in sorted order belongs to the tree and is the lightest link across that cut.</p>
<p><b>Binary search instead.</b> "Connected using links up to x?" is monotone in x, so a binary search over the distinct values with a BFS per probe also works: O((V + E) log V) against O(E log E) for sorting plus union-find. The union-find sweep also yields the answer for every pair along the way, which the binary search does not.</p>
<p><b>Additions and removals mixed.</b> If links appear and disappear in an arbitrary pattern, known in advance, each link is alive during some time intervals. Put each interval on the nodes of a segment tree over time and walk the tree with a rollback union-find (union by size, no compression), uniting on the way down and undoing on the way up: offline dynamic connectivity in O(m log m log n).</p>
<p><b>Small to large, precisely.</b> When two member lists merge, move the shorter into the longer. An element moves only into a list at least as long as its own, so the list that contains it at least doubles each time it moves; that happens at most log₂ n times per element, O(n log n) moves in all.</p>`,
  interview: {
    answer: `<p>"The question is the smallest limit at which the two corners connect, and connectivity only improves as the limit rises, so I'd sort the links by their value and add them with union-find, checking after each union whether the two ends share a root. The value at that moment is the answer. Why it's optimal: when the joining link of value x is added, the links so far form a route with nothing above x, and just before it the smaller links didn't connect them, so every route uses something at least x. If the values are on the cells rather than the links, I'd activate cells in increasing order and unite each with its already-active neighbours. Cost is the sort, O(m log m), plus m near-constant unions; space O(n). Alternatives are a binary search on the limit with a BFS per probe, or Dijkstra where the route value is the maximum instead of the sum; all three are fine, and the union-find version is the shortest. I'd test a grid where the best route goes back up or left, the start being the highest cell, and a one-cell grid."</p>`,
    followups: [
      { q: "How would you answer many such questions with different limits?", a: "Offline: sort the questions by limit too and sweep once, adding every link up to each question's limit before answering it. Online, build a Kruskal reconstruction tree and answer with an LCA query." },
      { q: "What if links close over time instead of opening?", a: "Union-find can't split. If every closure is known in advance, I'd start from the final state, process the closures backwards as unions and record the answers in reverse." }
    ]
  },
  recall: {
    line: "Sort links by value, union in order: the value that first joins s and t is the bottleneck. Count groups and keep data at roots on real merges; read through find. Closures: run time backwards.",
    cards: [
      { front: "Which cue points to union-find over sorted links?", back: "\"The earliest time / lowest level / smallest maximum at which two places become connected\", or \"after each new link, how many groups and how large is the biggest\"." },
      { front: "Why is the value of the first joining link the smallest possible bottleneck?", back: "The links up to it contain a route with nothing larger; the smaller links alone did not connect the two ends, so every route has a link at least that large." },
      { front: "Cost of the sorted-links sweep?", back: "O(m log m) for Arrays.sort on the links plus O(m α(n)) for the unions; O(n) for the union-find and O(m) for the sorted copy." },
      { front: "Java trap with extra data per set?", back: "Add into the surviving root (data[ra] += data[rb] after parent[rb] = ra), skip it when ra == rb, and read data[find(x)], never data[x]." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Kruskal's algorithm with a DSU", url: "https://cp-algorithms.com/graph/mst_kruskal_with_dsu.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 15 (spanning trees and union-find)", url: "https://cses.fi/book/book.pdf" },
    { title: "Felzenszwalb and Huttenlocher, Efficient Graph-Based Image Segmentation (paper and code)", url: "https://cs.brown.edu/people/pfelzens/segment/" }
  ],
  quick: [
    { type: "single", q: "Links arrive one at a time, and after each one you must print the size of the largest group. What does it cost for m links on n elements?",
      options: [
        { t: "O(n + m α(n)): size at the roots, and a running maximum updated after each real merge", ok: true, why: "Groups only grow, so the largest size never goes down, and each merge is near-constant." },
        { t: "O(m · n): recount every group after each link", ok: false, why: "That is the BFS-per-link approach; union-find never needs to recount." },
        { t: "O(m log n): a heap of group sizes", ok: false, why: "Not needed: the maximum can only grow, so one variable is enough." }
      ] },
    { type: "short", q: "Segments with opening years: X–Y 2004, Y–Z 2010, X–Z 2012. In which year were X and Z first connected?",
      answers: ["2010"], why: "Sorted by year, X–Y (2004) and then Y–Z (2010) join X and Z; the direct X–Z segment of 2012 comes later." },
    { type: "single", q: "Why can't a union-find follow segments that close one by one?",
      options: [
        { t: "It can merge groups but has no operation that splits one", ok: true, why: "So closures must be replayed backwards as unions when they are all known in advance." },
        { t: "Path compression would lose the order of the closures", ok: false, why: "Compression changes only the shape of the trees; the missing piece is a split operation." },
        { t: "It can, by setting parent[x] = x for one end of the closed segment", ok: false, why: "That cuts x's whole subtree out of the group, which is wrong whenever another route still connects them." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The earliest time\", \"the lowest level\" or \"the smallest maximum\" at which two places become connected",
      "Links or elements that become usable over time, with \"how many groups?\" or \"largest group?\" after each step",
      "A per-group total, minimum, maximum or count that must stay up to date as groups merge",
      "Many connectivity questions with different limits, all known in advance"
    ],
    not: [
      "Not when a route's cost is the sum of its links: Dijkstra (M20)",
      "Not when links close online and the closures are not known in advance: union-find cannot split",
      "Not when the route itself is needed: search the active links with BFS or DFS"
    ]
  },
  idea: "Add links in order of their value with union-find; the value at which two places first share a root is the smallest limit that connects them, and roots keep each group's totals.",
  invariant: "// after adding every link up to the current one, find(a) == find(b) iff those links connect a and b; data[root] summarises exactly root's group",
  correctness: `<p><b>The sweep invariant.</b> After the links have been added in sorted order up to and including the current one, two elements share a root exactly when those links connect them (lesson 19.1's invariant, applied to a prefix of the sorted order).</p>
<p><b>The first joining value is the bottleneck.</b> Let x be the value of the link after which <code>find(s) == find(t)</code> first holds. <i>Achievable:</i> the links added so far contain a route from s to t, and each of them has a value of at most x, so some route's largest link is at most x. <i>Optimal:</i> just before this link, the links added so far, which include every link with a value below x, did not connect s and t. Any route that used only links below x would have been present then, so every route uses a link of value at least x. Therefore x is the smallest possible largest link. Ties change nothing: links of value x added before the joining one are allowed by the limit x anyway.</p>
<p><b>Values on the elements.</b> A link between u and v is usable at limit x exactly when both ends are active, that is, when max(value(u), value(v)) ≤ x. Activating elements in sorted order and uniting each with its active neighbours adds every link exactly when its effective value is reached, so the same argument applies.</p>
<p><b>Extra data.</b> By induction on merges: initially <code>data[i]</code> is element i's own value and i is a root. A real merge makes ra the root of both groups and sets <code>data[ra]</code> to the combination of the two groups' data, which is the data of the new group; rb is no longer a root and its entry is never read again. A union inside one group returns before changing anything. So for every root r, <code>data[r]</code> summarises exactly r's group.</p>
<p><b>Offline questions.</b> When a question with limit x is answered, exactly the links with a value of at most x have been added, so <code>find(a) == find(b)</code> is the true answer by the sweep invariant; writing it at the question's index restores the input order.</p>`,
  cost: `<p><b>Sorting.</b> <code>edges.clone()</code> is O(m); <code>Arrays.sort</code> with <code>Comparator.comparingInt</code> on the <code>int[]</code> rows is TimSort, O(m log m) comparisons (about 1.7 · 10⁶ for 10⁵ links) and up to m/2 references of buffer.</p>
<p><b>The sweep.</b> One union and at most one pair of finds per link: O(m α(n)). Counting groups and updating a running maximum or a per-root sum are O(1) per merge. Total O(m log m + n), dominated by the sort.</p>
<p><b>Values on the elements.</b> For an n × n grid there are n² elements and at most 2n² neighbour links: sorting the cells is O(n² log n), or O(n²) when the values are a permutation of 0..n² − 1 and you can store the cell of each value in an array, as the grid problem allows.</p>
<p><b>Offline questions.</b> Sorting q question indices as <code>Integer[]</code> (boxed, because a comparator needs objects) is O(q log q); the sweep adds O(m α(n) + q α(n)).</p>
<p><b>Space.</b> O(n) for <code>parent</code>, <code>size</code> and one <code>long[]</code> per kind of extra data (8 bytes per element each), plus O(m) for the sorted copy of the links.</p>
<p><b>Against the alternatives.</b> A BFS from scratch after every new link is O(m (n + m)). Binary search on the limit with a BFS per probe is O((n + m) log m). Dijkstra with the maximum as the route value is O(m log n). All but the first are fine at 10⁵; the sweep is the shortest to write and also counts groups at every step.</p>`,
  template: {
    file: "practice/templates/m19-l3.java",
    varies: `<p>What varies between problems: the <b>value</b> that orders the links (a year, a height, a weight, or the larger value of the two ends when elements carry the values), the <b>stopping test</b> (two given elements share a root, one group remains, a group reaches size k), and the <b>extra data</b> kept at roots (size, sum, minimum, a count of special members), always combined into the surviving root and read through <code>find</code>.</p>`
  },
  trace: {
    widget: "graph", engine: "kruskal",
    input: { n: 5, edges: [[0, 1, 4], [1, 2, 2], [0, 2, 5], [2, 3, 1], [3, 4, 3], [1, 4, 6]] },
    intro: `<p>The engine runs the sorted loop that Kruskal uses: edges from the lightest, each one kept only if its ends have different roots. Predict the sorted order, then for every edge both roots and whether it is taken, and the total of the taken edges. Also note the weight at which vertices 0 and 4 first share a root: that is their bottleneck value.</p>`,
    second: { input: { n: 4, edges: [[0, 1, 3], [1, 2, 3], [2, 3, 1], [0, 3, 2], [1, 3, 5]] }, columns: ["u", "v", "w", "rootU", "rootV", "total"],
      intro: `<p>Fill the table for a second graph without the visualiser: one row per edge in sorted order, with both roots and the running total of the taken edges. Two edges have weight 3; equal weights keep their input order. Then check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks of the bottleneck sweep",
    code: "int[][] byKey = edges.clone();\nArrays.sort(byKey, [[1]]);\nDSU dsu = new DSU(n);\nfor (int[] e : byKey) {\n    dsu.union(e[0], e[1]);\n    if ([[2]]) return [[3]];\n}\nreturn -1;",
    blanks: [
      { answer: "Comparator.comparingInt(e -> e[2])", options: ["Comparator.comparingInt(e -> e[2])", "(x, y) -> x[2] - y[2]", "Comparator.comparingInt(e -> e[0])"], why: "Sort by the value with comparingInt; the subtraction overflows for values near ±2³¹, and e[0] is a vertex, not the value." },
      { answer: "dsu.find(s) == dsu.find(t)", options: ["dsu.find(s) == dsu.find(t)", "dsu.parent[s] == dsu.parent[t]", "e[0] == s && e[1] == t"], why: "Connected means the same root. parent[] may point at a non-root, and the joining edge rarely touches s and t directly (Mumbai–Nashik joins Ahmedabad and Pune)." },
      { answer: "e[2]", options: ["e[2]", "dsu.sets", "e[2] + 1"], why: "The value of the edge that first joins them is the bottleneck; the group count is a different question." }
    ]
  },
  ladder: {
    warmup: ["P1319"],
    core: ["P0778", "P1584"],
    stretch: ["RS17"],
    disguised: ["P1631"],
    deeper: [
      { title: "Codeforces 1213G Path Queries (offline questions sorted by limit)", url: "https://codeforces.com/problemset/problem/1213/G" },
      { title: "AtCoder ABC 120 D Decayed Bridges (closures replayed backwards)", url: "https://atcoder.jp/contests/abc120/tasks/abc120_d" },
      { title: "CSES 1675 Road Reparation (the sorted loop as Kruskal)", url: "https://cses.fi/problemset/task/1675" }
    ]
  },
  bugs: [{ ref: "P0778#w1" }, { ref: "P0778#w2" }, { ref: "P0778#w3" }, { ref: "RS17#w3" }],
  whatIf: [
    { q: "What if a route's cost were the sum of its links' values instead of the largest one?", a: "The sorted sweep no longer applies: a route of many small links can beat one large link, or the reverse. That is a shortest-path question: Dijkstra for non-negative values (M20)." },
    { q: "What if segments close over time instead of opening?", a: "Union-find cannot split groups. If all closures are known in advance, start from the state after the last closure and replay them backwards, each one a union, recording the answers in reverse order. If they are not known in advance, recompute with a search per question or use offline dynamic connectivity." },
    { q: "What if 10⁵ questions ask about different limits?", a: "Sort the question indices by limit and sweep once with the sorted links, as ThresholdQueries.java does: O(m log m + q log q). If the questions arrive online, build a Kruskal reconstruction tree and answer each with an LCA query." },
    { q: "What if the values on the elements repeat or go up to 10⁹?", a: "An array indexed by value no longer works; sort the elements with a comparator instead. Repeats change nothing in the argument: check for the connection after each union, and the first value at which it holds is the answer." }
  ],
  contrast: {
    pattern: "dijkstra",
    text: `<p><b>Sorted union-find or Dijkstra?</b> Look at how a route is scored. If its value is its <i>largest</i> link (the latest year, the highest water level, the steepest gradient), the sorted union-find sweep answers it, and so does a Dijkstra that combines with <code>Math.max</code>; the sweep is shorter. If its value is the <i>sum</i> of its links (minutes, rupees, kilometres), only Dijkstra applies. Swim in Rising Water (778) and Path With Minimum Effort (1631) score by the maximum; Network Delay Time (743) scores by the sum.</p>`
  }
};
