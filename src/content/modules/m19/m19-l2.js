// Lesson 19.2 · Connectivity problems. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m19-l2/.
const R = 17;
const vtx = (x, y, label, cls = "c-box") => `<circle class="${cls}" cx="${x}" cy="${y}" r="${R}"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${label}</text>`;
const edge = (x1, y1, x2, y2, num, cls = "ln") => `<path class="${cls}" d="M ${x1} ${y1} L ${x2} ${y2}"/><text class="t-s" x="${(x1 + x2) / 2 + 8}" y="${(y1 + y2) / 2 - 6}">${num}</text>`;
const CX = i => 70 + i * 64;                                             // cell centres of the swap diagram
const GROUP = [0, 1, 1, 0, 2, 1, 2, 0];                                  // group of each position
const GCLS = ["c-hl", "c-alt", "c-mute"];
const slot = (i, y, letter) => `<rect class="${GCLS[GROUP[i]]}" x="${CX(i) - 24}" y="${y}" width="48" height="32" rx="6"/><text class="t" x="${CX(i)}" y="${y + 21}" text-anchor="middle">${letter}</text>`;
const arc = (i, j) => `<path class="ln" d="M ${CX(i)} 66 Q ${(CX(i) + CX(j)) / 2} ${58 - 9 * Math.abs(j - i)} ${CX(j)} 66"/>`;

export default {
  id: "m19-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m19-l1", "m18-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many problems that never say "graph" are really asking which things end up in the same group: cities in provinces, accounts that share an email, variables declared equal, positions whose letters can be swapped. Decide what the things are and what links them, let union-find build the groups, then answer from the groups. A link between two things that are already in one group is special: in a network it is the link that closes a cycle.</p>`,
  analogy: {
    text: `<p>A lost-luggage desk at Mumbai Central receives notes such as "these two bags belong to the same passenger". The clerks merge the two piles each note mentions. A note about two bags that are already in one pile adds nothing new, and in a network that note would be a redundant cable. At closing time each pile is one passenger's luggage.</p>`,
    limit: `<p>The desk may also hear "these two bags are from different passengers"; union-find can only store "same", so such facts have to be checked against the finished piles, which is exactly the trap in the equations problem.</p>`
  },
  how: `<p><b>Model before you code.</b> Three questions turn a statement into union-find: what are the <i>elements</i>, what is a <i>link</i>, and what does the question ask about the <i>groups</i>? Then give the elements ids 0 to n − 1. The problems of this lesson differ only in those three answers:</p>
<table>
<thead><tr><th>Problem</th><th>Elements</th><th>A link</th><th>Read-out</th></tr></thead>
<tbody>
<tr><td>Number of Provinces (547)</td><td>cities</td><td>a 1 in the upper half of the matrix</td><td>the number of groups</td></tr>
<tr><td>Redundant Connection (684)</td><td>vertices 1 to n</td><td>an edge, in input order</td><td>an edge whose ends already share a root</td></tr>
<tr><td>Accounts Merge (721)</td><td>accounts, or emails</td><td>an email listed by a second account</td><td>the emails of each group</td></tr>
<tr><td>Satisfiability of Equality Equations (990)</td><td>the 26 letters</td><td>an equation <code>x==y</code></td><td>no <code>x!=y</code> inside one group</td></tr>
<tr><td>Smallest String With Swaps (1202)</td><td>string positions</td><td>a swap pair</td><td>each group's letters, sorted, written back in position order</td></tr>
</tbody>
</table>
<p><b>Cycles in an undirected graph.</b> Read the edges one at a time. If an edge's two ends already have the same root, the earlier edges already connect them, so this edge plus that earlier route forms a cycle; <code>union</code> returns false for it. Every other edge joins two different groups and lowers the count by one. So the edges form a forest exactly when no edge is rejected, and a tree on n vertices exactly when no edge is rejected and n − 1 edges are accepted (first diagram). Redundant Connection builds on this check; which of the edges on the cycle its contract wants, and why the check finds that one, is for you to work out on the problem page.</p>
<p><b>Choosing the elements: accounts or emails.</b> In Accounts Merge either choice works. With accounts as elements, keep a map from each email to the first account that listed it, and unite every later account that lists the email with that first owner. With emails as elements, give every distinct email an id and unite each account's emails with its first one. Both cost one map lookup and at most one union per email; they differ only in how each person's emails are collected at the end. The name is never a key: two people may share one, so it is output data only.</p>
<p><b>Two kinds of constraint.</b> The equations problem mixes "same" (<code>==</code>) and "different" (<code>!=</code>). Union-find can only store "same", so apply every <code>==</code> first, then check every <code>!=</code> against the finished groups. Checking a <code>!=</code> as soon as it is read is wrong, because a later <code>==</code> can still join its two sides. The second rule list in <code>FareZones.java</code> passes the one-pass check and is contradictory.</p>
<p><b>Free rearrangement inside a group.</b> In Smallest String With Swaps a pair can be swapped any number of times, so swaps chain: the positions of one group can hold their letters in any order at all. No letter can leave its group, though. The smallest string therefore sorts each group's letters and writes them back into that group's positions from left to right (second diagram).</p>
<p><b>When BFS or DFS is simpler.</b> Union-find answers membership questions; a search answers route questions. Use a BFS or DFS when the graph is given up front and you need a path, a distance, a traversal order or directed reachability, or when the input is a grid you will search anyway, as in Number of Islands (200). Use union-find when links arrive over time with questions in between, when only the groups and their sizes matter, or when the elements are not naturally a graph, such as accounts or equations. On a fixed graph both are near-linear: <code>TwoWays.java</code> finds the same 2 groups both ways, and only the BFS can print a route.</p>`,
  diagrams: [
    {
      id: "closing-edge", title: "An edge whose ends already share a root closes a cycle",
      alt: "Five vertices A to E. Edges arrive in the order 1: A–B, 2: C–D, 3: B–C, 4: D–E, 5: B–D. Edges 1 to 4 each join two different groups, so after them all five vertices are one group. Edge 5, drawn dashed, joins B and D, which already share a root because B–C–D connects them; adding it would close the cycle B, C, D. A tree on 5 vertices has exactly 4 edges, and the fifth is always rejected.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
${edge(70, 70, 190, 70, "1")}${edge(310, 70, 310, 180, "2")}${edge(190, 70, 310, 70, "3")}${edge(310, 180, 430, 180, "4")}
<path class="ln-dash" d="M 190 70 L 310 180"/><text class="t t-b" x="230" y="146">5</text>
${vtx(70, 70, "A")}${vtx(190, 70, "B", "c-alt")}${vtx(310, 70, "C", "c-alt")}${vtx(310, 180, "D", "c-alt")}${vtx(430, 180, "E")}
<text class="t-s" x="360" y="44">edges 1 to 4: different roots, joined</text>
<text class="t-s" x="360" y="62">after edge 4: one group of 5</text>
<text class="t-s" x="20" y="226">edge 5, B–D: find(B) == find(D), since B–C–D already connects them;</text>
<text class="t-s" x="20" y="244">union returns false, and the edge would close the cycle B, C, D.</text>
</svg>`
    },
    {
      id: "swap-groups", title: "Swap pairs make groups of positions; each group is sorted on its own",
      alt: "The rake SGBAHSGA at positions 0 to 7 with swap pairs 0–3, 1–2, 3–7, 4–6 and 2–5 drawn as arcs. They make three groups of positions: {0, 3, 7} holding S, A, A; {1, 2, 5} holding G, B, S; and {4, 6} holding H, G. Sorting each group's letters and writing them back from left to right gives A at 0, B at 1, G at 2, A at 3, G at 4, S at 5, H at 6 and S at 7: ABGAGSHS.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
${arc(0, 3)}${arc(1, 2)}${arc(3, 7)}${arc(4, 6)}${arc(2, 5)}
${"SGBAHSGA".split("").map((c, i) => slot(i, 66, c) + `<text class="t-s" x="${CX(i)}" y="${116}" text-anchor="middle">${i}</text>`).join("")}
${"ABGAGSHS".split("").map((c, i) => slot(i, 136, c)).join("")}
<text class="t-s" x="20" y="194">positions 0, 3, 7 hold S, A, A; sorted: A, A, S</text>
<text class="t-s" x="20" y="214">positions 1, 2, 5 hold G, B, S; sorted: B, G, S. Positions 4, 6 hold H, G; sorted: G, H</text>
<text class="t-s" x="20" y="234">written back from left to right: ABGAGSHS</text>
</svg>`
    }
  ],
  example: {
    title: "Fare-zone rules, the smallest coach order, and union-find against BFS",
    tabs: [
      { label: "FareZones.java", file: "practice/examples/m19-l2/FareZones.java",
        output: "Surat = Navsari, Vadodara = Anand, Surat != Vadodara, Bharuch = Ankleshwar, Navsari != Bharuch\n  two passes: consistent\n  one pass:   consistent\nSurat != Anand, Surat = Bharuch, Bharuch = Vadodara, Vadodara = Anand\n  two passes: contradiction at \"Surat != Anand\"\n  one pass:   consistent\n" },
      { label: "CoachOrder.java", file: "practice/examples/m19-l2/CoachOrder.java",
        output: "rake SGBAHSGA, swaps [[0, 3], [1, 2], [3, 7], [4, 6], [2, 5]]\n  positions [0, 3, 7] get AAS\n  positions [1, 2, 5] get BGS\n  positions [4, 6] get GH\nsmallest order: ABGAGSHS\n" },
      { label: "TwoWays.java", file: "practice/examples/m19-l2/TwoWays.java",
        output: "union-find: 2 groups; Kota and Patna together: true\nBFS:        2 groups; a route from Kota to Patna: Kota - Jaipur - Agra - Delhi - Lucknow - Kanpur - Patna\n" }
    ],
    note: `<p>Run each with <code>java --source 21 FareZones.java</code> (and so on). <b>FareZones</b> gives every station name an id the first time it appears, then checks two rule lists in two ways. In the second list the only <code>!=</code> rule comes first, before the three <code>=</code> rules that join Surat to Anand through Bharuch and Vadodara, so only the two-pass check sees the contradiction. <b>CoachOrder</b> is the swap problem: the groups come out in the order of their first position because a <code>LinkedHashMap</code> keeps insertion order, and each group is filled from the find of every position, never from <code>parent[i]</code>. <b>TwoWays</b> counts the same network with union-find and with a BFS; only the BFS, which remembers where it came from, can print the route.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Station-code rules, in this order: <code>NDLS != CNB</code>, <code>NDLS = AGC</code>, <code>LKO != AGC</code>, <code>CNB = LKO</code>, <code>AGC = LKO</code>. The correct check applies every <code>=</code> first and then reports the first <code>!=</code> rule, in input order, that falls inside one group. What does it report? Type the rule, or <code>consistent</code>.</p>`,
      answer: "NDLS != CNB", accept: ["NDLS != CNB", "NDLS!=CNB", "ndls != cnb"],
      explain: `<p>The three <code>=</code> rules join NDLS, AGC, CNB and LKO into one zone, so both <code>!=</code> rules are contradicted, and the first of them in input order is <code>NDLS != CNB</code>. A one-pass check finds nothing: when <code>NDLS != CNB</code> is read no rule has been applied yet, and when <code>LKO != AGC</code> is read only NDLS and AGC are together. <code>EquationCheck.java</code> prints <code>two passes: NDLS != CNB</code> and <code>one pass: consistent</code>.</p>` },
    { type: "choose", q: `<p>Rail Saathi's planner gets a fixed list of 10⁵ track segments and must print the stations of a route with the fewest segments between two given stations. Which tool fits?</p>`,
      options: [
        { t: "A BFS over adjacency lists from the first station, keeping where each station was reached from", ok: true, why: "BFS reaches stations in order of the number of segments, and the parent links rebuild the route: O(V + E)." },
        { t: "A union-find over the segments, then follow parent[] from one station to the other", ok: false, why: "The union-find tree links only say \"same group\"; they are not segments, so following them prints a path that may not exist on the network." },
        { t: "A DFS from the first station that stops when it reaches the second", ok: false, why: "A DFS finds some route, but not necessarily the one with the fewest segments." },
        { t: "Sort the segments, then add them to a union-find until the two stations connect", ok: false, why: "That finds when they connect, which answers a bottleneck question (lesson 19.3), not which stations the route passes." }
      ] },
    { type: "fixbug", q: `<p>The swap problem with the rake <code>DCBA</code> and the swaps <code>[0, 1]</code>, <code>[2, 3]</code>, <code>[1, 3]</code> should give <code>ABCD</code>, but this grouping loop (after the unions) gives <code>BCDA</code>. Fix the line inside the loop.</p>`,
      code: "Map<Integer, List<Integer>> positions = new LinkedHashMap<>();\nfor (int i = 0; i < n; i++)\n    positions.computeIfAbsent(parent[i], r -> new ArrayList<>()).add(i);",
      answer: "positions.computeIfAbsent(find(i), r -> new ArrayList<>()).add(i);",
      accept: ["positions.computeIfAbsent(find(i), r -> new ArrayList<>()).add(i);", "positions.computeIfAbsent(find(i), r -> new ArrayList<>()).add(i)", "positions.computeIfAbsent(find(i),r->new ArrayList<>()).add(i);"],
      explain: `<p>After the three unions the array is <code>[0, 0, 0, 2]</code>: position 3 still points at 2, which went under 0 in the last union and is no longer a root. Grouped by <code>parent[i]</code>, position 3 forms a group of its own, so A stays at the end. Grouped by <code>find(i)</code>, all four positions share the root 0. <code>GroupByParent.java</code> prints <code>BCDA</code> and <code>ABCD</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m19-l2/EquationCheck.java", run: true, output: "two passes: NDLS != CNB\none pass:   consistent\n" },
    { file: "practice/examples/m19-l2/GroupByParent.java", run: true, output: "grouped by parent[i]: BCDA\ngrouped by find(i):   ABCD\n" }
  ],
  mistakes: [
    { mistake: `<p>Testing each "different" constraint as soon as it is read.</p>`, fix: `<p>A later "same" link can still join its two sides. Apply all "same" links first, then check all "different" pairs; <code>FareZones.java</code> shows a list that only the two-pass check rejects.</p>` },
    { mistake: `<p>Merging accounts by name.</p>`, fix: `<p>Different people can share a name; only a shared email proves two accounts belong together. Grouping by name merges the two Devs of the test into one person (P0721#w1). The name is output, never a key.</p>` },
    { mistake: `<p>Attaching each new item to the first existing group that it touches.</p>`, fix: `<p>An item can touch two groups that already exist, and then those groups must merge. A list of groups with "add to the first match" never merges two of them, so a bridging account leaves one person split in two (P0721#w2). That merge is exactly what <code>union</code> does.</p>` },
    { mistake: `<p>Treating "both ends have been seen before" as "both ends are connected".</p>`, fix: `<p>In <code>[[1, 2], [3, 4], [2, 3], [1, 4]]</code> the edge [2, 3] has two seen ends in different groups and closes nothing (P0684#w2). Only equal roots mean connected.</p>` },
    { mistake: `<p>Reading a group's members from <code>parent[i]</code> after the unions.</p>`, fix: `<p>Not every element points straight at its root; only <code>find(i)</code> is the representative. Group by <code>find(i)</code> (the try-it above, and P0547#w1 for counts).</p>` }
  ],
  production: `<p>The modelling step is most of the work in real systems too. Customer-data platforms resolve identities by merging records that share an email, a phone number or a device, which is Accounts Merge at the scale of millions of records; fraud teams group accounts that share cards or devices the same way to find rings. Compilers solve "same type" equations during type inference with a union-find, and check the "different" facts afterwards, like the equations problem. Chip layout tools group touching wire shapes into electrical nets before checking that no two nets short. Ethernet networks must not contain loops, so switches run the Spanning Tree Protocol to block redundant links; that is a distributed protocol, not a union-find, but the rule is the same as in Redundant Connection: a link between two parts that are already connected is the one to switch off. At Rail Saathi, duplicate passenger profiles that share a phone number or an email are merged before loyalty points are added up, and the batch job is a union-find over profiles with a map from each contact detail to its first profile. The trade-off to state at work is that union-find keeps only the groups: once two profiles are merged it cannot say which shared detail linked them, so systems that must explain or undo a merge also store the links themselves.</p>`,
  deeper: `<p><b>Why swaps reach every order.</b> Take a spanning tree of a group's positions. Choose any leaf, bring the letter that should end there along the tree path with swaps, then remove the leaf and repeat on the smaller tree. Every permutation of the group is therefore reachable, so the smallest string takes the best arrangement of each group on its own: the group's letters in sorted order, written into its positions from left to right.</p>
<p><b>Directed redundant edges.</b> Redundant Connection II (685) gives a rooted tree with one extra <i>directed</i> edge. Now a vertex may have two parents, so there are three cases: a vertex with two incoming edges and no cycle, a cycle and no such vertex, or both. Count in-degrees first, tentatively drop one of the two incoming edges, and use union-find on the rest to see whether a cycle remains.</p>
<p><b>Rows and columns as elements.</b> In Most Stones Removed (947) you can unite stones that share a row or a column, which is O(n²) pairs, or make every row and every column an element (columns shifted by 10 001) and unite each stone's row with its column: n unions. Every group of k stones can be reduced to one, so the answer is stones minus groups that contain a stone.</p>
<p><b>Order constraints are not equivalences.</b> "a &lt; b" is not symmetric or transitive in the way "a == b" is, so union-find does not apply. A set of "before" constraints is consistent exactly when the directed graph they form has no cycle, which a topological sort decides (module 20).</p>`,
  interview: {
    answer: `<p>"Before writing code I'd model it: the elements are the accounts, a link is an email that two accounts share, and the question is the members of each group. That's connectivity with groups that only merge, so I'd use union-find. I keep a map from each email to the first account that listed it; when another account lists the same email, I union the two accounts. The invariant is that two accounts share a root exactly when a chain of shared emails links them. Then I collect each email under the root of its first owner, sort the emails of each group and put the name in front. The name is never a key, because two people can share one. Cost: one map lookup and at most one near-constant union per email, plus sorting, so O(E log E) for E emails, and O(E) space. I'd test the same name with no shared email, an account that bridges two earlier groups, and an email listed twice. If the question had asked for the chain of accounts that links two of them, I'd build the graph and run a BFS instead."</p>`,
    followups: [
      { q: "Why not attach each account to the first group that shares an email?", a: "Because an account can share emails with two groups that already exist, and then those groups must become one. A list of groups never merges two of them; union does." },
      { q: "When would you use DFS instead of union-find here?", a: "When the graph is fixed and I also need routes, an order or directed reachability. For pure grouping either works in near-linear time; union-find also copes with accounts arriving one at a time." }
    ]
  },
  recall: {
    line: "Model first: elements, links, read-out. Cycle edge = equal roots. \"Different\" constraints after all \"same\" ones. Swaps: sort each group. Routes need BFS/DFS.",
    cards: [
      { front: "Which cue points to union-find in a problem that never says \"graph\"?", back: "Things are \"the same\" when they share any one value, directly or through a chain: accounts sharing an email, variables declared equal, positions joined by swaps." },
      { front: "How does union-find detect a cycle in an undirected graph?", back: "An edge whose two ends already have the same root closes a cycle: the earlier edges connect them already. union returns false for exactly those edges." },
      { front: "Equality and inequality constraints: what order of work?", back: "Apply every \"same\" link first, then check each \"different\" pair against the finished groups. Checking early misses later links." },
      { front: "Java trap when collecting the members of each group?", back: "Group by find(i), not parent[i]; a LinkedHashMap keeps the groups in the order of their first element." }
    ]
  },
  references: [
    { title: "USACO Guide: Disjoint Set Union", url: "https://usaco.guide/gold/dsu" },
    { title: "CP-Algorithms: DSU applications (components, cycles, offline queries)", url: "https://cp-algorithms.com/data_structures/disjoint_set_union.html#applications-and-various-improvements" },
    { title: "Java SE 21 API: Map.putIfAbsent", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Map.html#putIfAbsent(K,V)" }
  ],
  quick: [
    { type: "single", q: "Variables a, b, c with the rules a == b, b != c, c == a. Can all three hold?",
      options: [
        { t: "No: a == b and c == a put all three in one group, so b != c is contradicted", ok: true, why: "The two-pass check unites a, b and c, then finds b and c under the same root." },
        { t: "Yes: when b != c is read, b and c are in different groups", ok: false, why: "That is the one-pass mistake; c == a comes later and joins them." },
        { t: "Yes: no variable appears in two equations", ok: false, why: "a appears in two equations, and that is how b and c end up in one group." }
      ] },
    { type: "short", q: "Smallest String With Swaps: s = \"cbda\" and pairs [0, 2] and [1, 3]. What is the smallest string?",
      answers: ["cadb"], why: "Group {0, 2} holds c and d, which stay c, d; group {1, 3} holds b and a, which become a, b. Writing them back gives c a d b." },
    { type: "match", q: "Match each problem with its elements in a union-find model.",
      pairs: [
        ["Number of Provinces (547)", "Cities"],
        ["Accounts Merge (721)", "Accounts (or emails)"],
        ["Satisfiability of Equality Equations (990)", "The 26 letters"],
        ["Smallest String With Swaps (1202)", "Positions of the string"]
      ],
      why: "The elements are what the groups are made of; the links are a 1 in the matrix, a shared email, an == equation and a swap pair." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Items belong together when they share any one value, directly or through a chain (an email, a row, a declared equality)",
      "\"Can be swapped any number of times\" between given pairs: groups of positions that can be freely rearranged",
      "A graph that \"started as a tree\" plus one extra edge, or \"is it still a tree / forest?\"",
      "Constraints of the form \"same\" and \"different\" that must all hold"
    ],
    not: [
      "Not when the answer is a route, a distance or a visiting order: BFS or DFS (TwoWays.java)",
      "Not for one-way links or an extra directed edge (685): in-degrees first, or a directed search",
      "Not for order constraints such as \"a before b\" or \"a < b\": a topological sort (M20)"
    ]
  },
  idea: "Name the elements and the links, let union-find build the groups, and read the answer from the groups.",
  invariant: "// after the links read so far, find(a) == find(b) exactly when those links connect a and b; groups are read only through find",
  correctness: `<p><b>The shared invariant</b> is lesson 19.1's: after the links read so far, two elements share a root exactly when those links connect them. Each problem adds one argument about its read-out.</p>
<p><b>Cycle detection.</b> If an edge (u, v) arrives when <code>find(u) == find(v)</code>, the earlier edges contain a route from u to v, and that route plus (u, v) is a cycle. If instead every edge joins two different roots, each edge lowers the group count by exactly one, so m edges leave n − m groups; a graph with a cycle would need some edge inside one group, namely the cycle's last edge to arrive, because its ends were already connected by the cycle's other edges. So "no edge rejected" is exactly "the edges form a forest".</p>
<p><b>Same and different constraints.</b> The groups after all "same" links are the classes of the smallest equivalence relation that contains those links: union-find computes exactly the chains. If a "different" pair lies inside one class, a chain of "same" rules forces the two to be equal, so the rules cannot all hold. If no "different" pair does, give every class its own value; then every "same" rule holds inside its class and every "different" rule joins two classes with different values. So the two-pass check is correct, and a one-pass check is not, because a class can still grow after a "different" pair has been tested.</p>
<p><b>Swaps.</b> Inside a group every permutation is reachable (Go deeper), and no swap moves a letter to another group. The smallest string is decided position by position from the left: the best letter for a group's leftmost position is the smallest letter of that group, for its next position the next smallest, and so on, which is the sorted fill. Choices in different groups do not interact.</p>`,
  cost: `<p><b>Provinces (547).</b> Reading the upper half of the n × n matrix is n(n − 1)/2 cells, each at most one union: O(n² α(n)) time, O(n) extra space.</p>
<p><b>Cycle detection (684).</b> One find pair per edge: O(m α(n)) for m edges, O(n) space for two <code>int[]</code> arrays.</p>
<p><b>Accounts (721).</b> With E emails in A accounts: one <code>HashMap</code> lookup per email (O(1) expected, plus O(length) to hash the string) and at most one union, then sorting each person's emails, O(E log E) comparisons of strings. Space O(E) for the map; <code>putIfAbsent</code> returns the earlier owner in the same call, so each email costs one lookup, not two.</p>
<p><b>Equations (990).</b> 26 elements, two passes over m rules: O(m) time and O(1) space.</p>
<p><b>Swaps (1202).</b> O((n + p) α(n)) for n positions and p pairs, then sorting each group's letters: O(n log n) in total, or O(n) with a count of 26 letters per group. The <code>LinkedHashMap</code> of groups holds n boxed positions.</p>
<p><b>BFS instead.</b> Adjacency lists as <code>List&lt;List&lt;Integer&gt;&gt;</code> cost O(V + E) to build and O(V + E) to search, with boxing for every neighbour entry; an <code>ArrayDeque&lt;Integer&gt;</code> queue adds O(V). Similar time to union-find, more memory, and it answers route questions.</p>`,
  template: {
    file: "practice/templates/m19-l2.java",
    varies: `<p>What varies between problems: the <b>elements</b> and how they become ids (vertex numbers, <code>idOf</code> for strings, positions), the <b>links</b> (an edge, a repeated email through a first-owner map, an equation, a swap pair), and the <b>read-out</b>: <code>firstEdgeClosingCycle</code>, <code>groups</code> for members, <code>consistent</code> for same/different constraints, or <code>sets</code> for a count.</p>`
  },
  trace: {
    widget: "trie-uf", engine: "union-find",
    input: { n: 5, unions: [[0, 1], [1, 2], [3, 4], [2, 3], [1, 3]] },
    intro: `<p>Read the pairs as edges arriving one at a time. Predict, for each edge, both roots and whether it joins two groups or closes a cycle, and the number of groups afterwards. Which edge is the first one whose ends already share a root?</p>`,
    second: { input: { n: 6, unions: [[0, 1], [2, 3], [4, 5], [1, 2], [3, 0], [5, 4]] }, columns: ["a", "b", "rootA", "rootB", "components"],
      intro: `<p>Fill the table for a second edge list without the visualiser: the roots of both ends and the group count after each edge. Mark the edges that would close a cycle. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the smallest-string-with-swaps read-out in order and indent it",
    lines: [
      { code: "for (int[] s : swaps) union(s[0], s[1]);", indent: 0 },
      { code: "Map<Integer, List<Integer>> positions = new LinkedHashMap<>();", indent: 0 },
      { code: "for (int i = 0; i < n; i++)", indent: 0 },
      { code: "positions.computeIfAbsent(find(i), r -> new ArrayList<>()).add(i);", indent: 1 },
      { code: "char[] out = new char[n];", indent: 0 },
      { code: "for (List<Integer> group : positions.values()) {", indent: 0 },
      { code: "char[] letters = new char[group.size()];", indent: 1 },
      { code: "for (int k = 0; k < letters.length; k++) letters[k] = s.charAt(group.get(k));", indent: 1 },
      { code: "Arrays.sort(letters);", indent: 1 },
      { code: "for (int k = 0; k < letters.length; k++) out[group.get(k)] = letters[k];", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return new String(out);", indent: 0 }
    ],
    distractors: [
      { code: "positions.computeIfAbsent(parent[i], r -> new ArrayList<>()).add(i);", indent: 1, defect: "invariant", why: "parent[i] can be a non-root, so one group splits into several: BCDA instead of ABCD in the try-it." },
      { code: "for (int k = 0; k < letters.length; k++) out[k] = letters[k];", indent: 1, defect: "invariant", why: "It writes the sorted letters to positions 0, 1, 2, … instead of the group's own positions, so groups overwrite each other." },
      { code: "for (int[] s : swaps) parent[s[0]] = s[1];", indent: 0, defect: "invariant", why: "Linking positions instead of roots can cut a position out of the group it already joined." }
    ]
  },
  ladder: {
    warmup: ["P0990"],
    core: ["P0684", "P0721"],
    stretch: ["P0947"],
    disguised: ["P1202"],
    deeper: [
      { title: "Codeforces 277A Learning Languages (choose the elements)", url: "https://codeforces.com/problemset/problem/277/A" },
      { title: "Codeforces 25D Roads not only in Berland (redundant edges, then reconnect)", url: "https://codeforces.com/problemset/problem/25/D" },
      { title: "AtCoder ABC 049 D Connectivity (two kinds of links at once)", url: "https://atcoder.jp/contests/abc049/tasks/arc065_b" }
    ]
  },
  bugs: [{ ref: "P0684#w1" }, { ref: "P0684#w2" }, { ref: "P0721#w1" }, { ref: "P0721#w2" }],
  whatIf: [
    { q: "What if the extra edge were directed, in a tree with a root?", a: "A vertex may now have two parents as well as a cycle. Count in-degrees, set aside one of a doubled vertex's two incoming edges, and use union-find on the rest to see whether a cycle remains (Redundant Connection II, 685)." },
    { q: "What if you had to print the cycle itself, not only the edge that closes it?", a: "Union-find forgets routes. After finding the closing edge (u, v), run a BFS from u to v over the edges accepted before it, which form a forest, and add (u, v); or find the cycle directly with a DFS that keeps parent pointers." },
    { q: "What if the rules were \"a < b\" instead of \"a == b\"?", a: "Order is not an equivalence, so groups are the wrong model. The rules are consistent exactly when the directed graph of \"before\" edges has no cycle: a topological sort (M20)." },
    { q: "What if accounts arrive one at a time and \"same person?\" can be asked at any moment?", a: "Union-find handles that online: give each new email an id or first owner, union on a repeat, and answer with find(a) == find(b). Only the full merged lists need a final pass." }
  ],
  contrast: {
    pattern: "graph-traversal",
    text: `<p><b>Union-find or a search?</b> Ask what the answer is made of. If it is made of groups (how many, who is in which, are these two together, is this rule set consistent), union-find needs no adjacency lists and handles links that arrive over time. If it is made of routes (a path, the fewest steps, an order of visits, who can reach whom along one-way links), use BFS or DFS. Accounts Merge and Equality Equations are group questions; Word Ladder (127) and Shortest Path in Binary Matrix (1091) are route questions. <code>TwoWays.java</code> shows the line: both methods count 2 groups, only the BFS prints Kota – Jaipur – Agra – Delhi – Lucknow – Kanpur – Patna.</p>`
  }
};
