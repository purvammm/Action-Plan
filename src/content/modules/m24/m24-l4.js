// Lesson 24.4 · Lazy propagation and offline tricks: range add with range sum, the cheaper
// Fenwick forms, coordinate compression of intervals, sorting queries offline, and the CSES
// Range Queries section as stretch practice. Outputs were recorded with Java 21.0.13 from the
// files in practice/examples/m24-l4/. The trace inputs were checked with the
// range/lazy-segment-tree engine.
const LC = j => 52 + 72 * j;
const NODES = (() => {
  const out = [];
  const walk = (k, lo, hi, d) => { out.push({ k, lo, hi, d }); if (lo === hi) return; const mid = lo + Math.floor((hi - lo) / 2); walk(2 * k, lo, mid, d + 1); walk(2 * k + 1, mid + 1, hi, d + 1); };
  walk(1, 0, 7, 0);
  return out;
})();
const BY_K = Object.fromEntries(NODES.map(nd => [nd.k, nd]));
const CENTRE = nd => (LC(nd.lo) + LC(nd.hi)) / 2;
const NY = d => 16 + 80 * d;
// After "add 2 to 0..7" and "add 30 to 2..5" (LazyBookings.java): sums and pending tags.
const SUM = { 1: 136, 2: 68, 3: 68, 4: 4, 5: 64, 6: 64, 7: 4, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0 };
const TAG = { 4: 2, 5: 32, 6: 32, 7: 2 };
const CLS = k => (k === 5 || k === 6 ? "c-hl" : k === 4 || k === 7 ? "c-alt" : k >= 8 ? "c-mute" : "c-box");
const PT = { 100: 60, 250: 210, 400: 360, 700: 560 };

export default {
  id: "m24-l4",
  minutes: 60,
  label: "High priority",
  prereqs: ["m24-l3", "m24-l2", "m13-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Sometimes one update changes a whole range: "add 30 passengers to segments 2 to 5". Changing each position costs the length of the range every time. A lazy segment tree writes the change once on the few nodes that cover the range, as a note for their children, and passes the note down only when a later question needs to look inside. Two more tricks help when the data is awkward: replace huge coordinates by their ranks, and, when every question is known in advance, answer them in whatever order makes the work simplest.</p>`,
  analogy: {
    text: `<p>Rail Saathi's head office decides that every train on the Mumbai–Pune line runs with one extra coach this week. The zonal office writes the change once, on the line's file, instead of on the record of each of its 40 trains. When someone asks about one train, the clerk first copies the pending note into that train's record, and then answers.</p>`,
    limit: `<p>A real clerk can forget to copy the note; the algorithm cannot, because every operation that goes below a node first pushes that node's note to its children, which is the whole correctness argument.</p>`
  },
  how: `<p><b>The problem with range updates.</b> With the trees of 24.2 and 24.3, adding v to every position of [l, r] is r − l + 1 point updates, O(n log n) in the worst case per operation. Mixed with 10⁵ range sums over 2·10⁵ positions that is far too slow.</p>
<p><b>Tags.</b> Give the segment tree a second array, <code>lazy</code>. When an add covers a node's whole range [lo, hi], <i>apply</i> it there and stop: <code>tree[k] += v * (hi - lo + 1)</code>, because every one of its positions gains v, and <code>lazy[k] += v</code>, a note that the node's children still owe this add. Nothing below the node is touched. Adds compose by adding, so a node can hold the total of several pending adds in one number.</p>
<p><b>Push before going below.</b> When an operation has to visit the children of a node, because the node overlaps its range only partly, it first calls <code>push</code>: apply <code>lazy[k]</code> to both children, then clear <code>lazy[k]</code>. The children's sums become correct, and their own tags carry the add further down when needed. A range add then visits the same nodes a range query would, at most four per level, and recomputes each partly covered node from its children on the way back up. A range sum pushes on its way down too, and returns <code>tree[k]</code> for every node inside the range, which already counts every add that reached it.</p>
<p><b>The invariant.</b> <code>tree[k]</code> is the true sum of node k's range, minus only the adds still held as tags at k's ancestors. Pushing on the way down clears those tags along the path, so every node an operation reads is exact. Leaving out one push makes queries read children that never received an add: in <code>LazyBug.java</code>, after adding 5 to all 8 positions, the sum of positions 2 to 4 comes out as 0 instead of 15.</p>
<p><b>Other updates and questions.</b> Range add with range <i>minimum</i>: apply is <code>tree[k] += v</code>, with no length factor, because the minimum of a range rises by exactly v. Range <i>assignment</i> ("set every seat in coaches 3 to 7 to 0"): the tag is "set to x" plus a flag for "no assignment pending", applying it gives <code>tree[k] = x * (hi - lo + 1)</code>, and a new assignment replaces any pending add. Several kinds together need a rule for composing tags in the right order.</p>
<p><b>Cheaper special cases.</b> If ranges are updated but only single positions are read, no lazy tree is needed: keep the difference array of the adds in a Fenwick tree, <code>add(l, v)</code> and <code>add(r + 1, -v)</code>, and the value at k is its starting value plus <code>prefix(k)</code>. If every update comes before every read, a plain difference array and one pass suffice (lesson 5.4). For range add with range sum, two Fenwick trees work too (the template has the formula), shorter but harder to extend.</p>
<p><b>Coordinate compression of intervals.</b> Bookings, squares or calendar events often have coordinates up to 10⁹. Collect every endpoint, sort, remove duplicates, and index the tree by position in that list. Decide what an index means. For closed intervals on integers, index j is the point <code>xs[j]</code>. For half-open intervals [s, e) on a line, index j is the elementary piece <code>[xs[j], xs[j + 1])</code>, and the interval covers indices <code>index(s)</code> to <code>index(e) − 1</code>; counting e itself makes touching intervals overlap (<code>CompressBug.java</code> finds 3 overlapping bookings instead of 2).</p>
<p><b>Offline order.</b> When every query is given before you must answer any, you may answer them in any order, as long as you print the answers in the original one. "How many trains in positions l to r have a delay of at most x?" is hard online, but sorted by x it becomes a sweep: insert positions into a Fenwick tree in increasing order of delay, and when the sweep reaches a query's x, answer it with a range count. Keep each query's index so the answers can be put back. Other orders work the same way: by right end for "distinct values in [l, r]", or in reverse, so that deletions become insertions (RS17 in module 19).</p>
<p><b>CSES Range Queries as stretch practice.</b> After this module, the CSES section works as a ladder: Dynamic Range Sum Queries (Fenwick or segment tree), Hotel Queries (a maximum tree with a descent), Range Updates and Sums (lazy tags that add and assign), Polynomial Queries (tags that add an arithmetic progression) and Distinct Values Queries (offline by right end).</p>`,
  diagrams: [
    {
      id: "lazy-tags", title: "Tags after two range adds: the leaves have not been touched",
      alt: "A segment tree over 8 route segments, all starting at 0, after adding 2 to segments 0 to 7 and then 30 to segments 2 to 5. The root covers 0 to 7 and holds 136. Its children, node 2 for 0 to 3 and node 3 for 4 to 7, hold 68 each and have no tag: the second add pushed the root's tag of 2 down to them, and from them on to their children. Node 5, segments 2 and 3, holds 64 with the tag plus 32, and node 6, segments 4 and 5, holds 64 with the tag plus 32: the second add covered them whole and stopped there. Nodes 4 and 7, segments 0 and 1 and segments 6 and 7, hold 4 with the tag plus 2, pushed down from above. The eight leaves still hold 0, because no operation has gone below nodes 4 to 7 yet; their correct values, 2, 2, 32, 32, 32, 32, 2 and 2, are held as the tags of their parents.",
      svg: `<svg viewBox="0 0 600 372" xmlns="http://www.w3.org/2000/svg">
${NODES.filter(nd => nd.lo !== nd.hi).map(nd => [2 * nd.k, 2 * nd.k + 1].map(c => `<path class="ln" d="M ${CENTRE(nd)} ${NY(nd.d) + 57} L ${CENTRE(BY_K[c])} ${NY(nd.d + 1)}"/>`).join("")).join("")}
${NODES.map(nd => `<rect class="${CLS(nd.k)}" x="${CENTRE(nd) - 32}" y="${NY(nd.d)}" width="64" height="34" rx="6"/><text class="t-s" x="${CENTRE(nd)}" y="${NY(nd.d) + 22}" text-anchor="middle">#${nd.k} · ${SUM[nd.k]}</text><text class="t-s" x="${CENTRE(nd)}" y="${NY(nd.d) + 50}" text-anchor="middle">${nd.lo === nd.hi ? "[" + nd.lo + "]" : "[" + nd.lo + ", " + nd.hi + "]"}${TAG[nd.k] ? " +" + TAG[nd.k] : ""}</text>`).join("")}
<rect class="c-hl" x="20" y="330" width="18" height="14" rx="3"/><text class="t-s" x="44" y="342">covered whole: tagged</text>
<rect class="c-alt" x="200" y="330" width="18" height="14" rx="3"/><text class="t-s" x="224" y="342">tag pushed into it</text>
<rect class="c-mute" x="370" y="330" width="18" height="14" rx="3"/><text class="t-s" x="394" y="342">stale: parent owes it</text>
<text class="t-s" x="20" y="364">"+v" under a node is its pending tag; the sum inside the node already counts it</text>
</svg>`
    },
    {
      id: "compress-intervals", title: "Compressing half-open intervals",
      alt: "Three platform bookings as half-open intervals of minutes: 100 to 400, 250 to 400, and 400 to 700. Their endpoints, sorted without duplicates, are 100, 250, 400 and 700, which cut the line into three elementary pieces: piece 0 from 100 to 250, piece 1 from 250 to 400, piece 2 from 400 to 700. The booking from 100 to 400 covers pieces 0 and 1, the booking from 250 to 400 covers piece 1, and the booking from 400 to 700 covers piece 2. So at most 2 bookings overlap, in piece 1. Treating the end 400 as included would also put the first two bookings in piece 2 and report 3.",
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<rect class="c-hatch" x="${PT[100]}" y="20" width="${PT[400] - PT[100]}" height="22" rx="5"/><text class="t-s" x="${PT[100] + 6}" y="14">[100, 400)</text>
<rect class="c-hatch" x="${PT[250]}" y="58" width="${PT[400] - PT[250]}" height="22" rx="5"/><text class="t-s" x="${PT[250] + 6}" y="52">[250, 400)</text>
<rect class="c-dots" x="${PT[400]}" y="96" width="${PT[700] - PT[400]}" height="22" rx="5"/><text class="t-s" x="${PT[400] + 6}" y="90">[400, 700)</text>
${[100, 250, 400, 700].map(x => `<path class="ln-dash" d="M ${PT[x]} 10 L ${PT[x]} 170"/><text class="t" x="${PT[x]}" y="190" text-anchor="middle">${x}</text>`).join("")}
${[[100, 250, 1], [250, 400, 2], [400, 700, 1]].map(([a, b, c], j) => `<rect class="${c === 2 ? "c-hl" : "c-box"}" x="${PT[a] + 4}" y="132" width="${PT[b] - PT[a] - 8}" height="30" rx="6"/><text class="t-s" x="${(PT[a] + PT[b]) / 2}" y="152" text-anchor="middle">piece ${j}: ${c} booking${c > 1 ? "s" : ""}</text>`).join("")}
<text class="t-s" x="20" y="218">piece j = [xs[j], xs[j + 1]); [s, e) covers pieces index(s) .. index(e) − 1</text>
<text class="t-s" x="20" y="238">counting index(e) too would make [100, 400) and [400, 700) overlap: 3 instead of 2</text>
</svg>`
    }
  ],
  example: {
    title: "Group bookings on route segments with lazy tags, then delay counts answered offline",
    tabs: [
      { label: "LazyBookings.java", file: "practice/examples/m24-l4/LazyBookings.java",
        output: "add 2 to 0..7: root 16, pending tags: node 1: +2\nadd 30 to 2..5: root 136, pending tags: node 4: +2, node 5: +32, node 6: +32, node 7: +2\nadd 6 to 4..4: root 142, pending tags: node 4: +2, node 5: +32, node 7: +2, node 12: +38, node 13: +32\nadd 15 to 1..3: root 187, pending tags: node 5: +47, node 7: +2, node 8: +2, node 9: +17, node 12: +38, node 13: +32\nsum 3..6 = 119, pending tags: node 8: +2, node 9: +17, node 10: +47, node 11: +47, node 12: +38, node 13: +32, node 14: +2, node 15: +2\nplain array = [2, 17, 47, 47, 38, 32, 2, 2]\n20000 random adds and sums agree with the plain array: true\n" },
      { label: "OfflineDelays.java", file: "practice/examples/m24-l4/OfflineDelays.java",
        output: "answered in the order q3 (x = 0, 1 trains marked), q1 (x = 7, 5 trains marked), q0 (x = 10, 5 trains marked), q2 (x = 30, 8 trains marked), q4 (x = 59, 9 trains marked)\nq0: positions 0..9, delay <= 10 -> 5 (brute force 5)\nq1: positions 2..6, delay <= 7 -> 3 (brute force 3)\nq2: positions 4..8, delay <= 30 -> 5 (brute force 5)\nq3: positions 0..4, delay <= 0 -> 1 (brute force 1)\nq4: positions 1..9, delay <= 59 -> 8 (brute force 8)\n" }
    ],
    note: `<p>Run each with <code>java --source 21 LazyBookings.java</code>. <b>LazyBookings</b> prints the pending tags after every operation. The first add tags only the root. The second has to go below the root, so the root's +2 is pushed into nodes 2 and 3, and from there into 4 to 7, while nodes 5 and 6, covered whole, take +30 on top and stop: the leaves are still 0, as in the diagram. The sum over 3..6 pushes tags into the leaves it reads. Pending tags on leaves are harmless: a leaf has no children to pass them to. Then 20 000 random operations are checked against a plain array. <b>OfflineDelays</b> answers five questions about delays in the order of their thresholds x, inserting each train into a Fenwick tree over positions once the threshold reaches its delay, and prints the answers in the original order with a brute-force check.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>In LazyBookings, after the first two bookings (add 2 to segments 0..7, then 30 to 2..5), what is node 5's pending tag? Node 5 covers segments 2 and 3.</p>`,
      answer: "32", accept: ["32", "+32"],
      explain: `<p>The second booking had to go below the root, so the root's tag +2 was pushed into node 2 and then into nodes 4 and 5. Node 5 lies wholly inside 2..5, so it also took +30 and the add stopped there: 2 + 30 = 32. The program prints <code>node 5: +32</code>, and node 5's sum, 64, already counts it.</p>` },
    { type: "choose", q: `<p>All 10⁵ questions "how many trains in positions l..r have a delay of at most x?" are given in one file before any answer is needed; n is 10⁵. Which plan is simplest at the required speed?</p>`,
      options: [
        { t: "Sort the trains by delay and the questions by x; sweep x upwards, inserting positions into a Fenwick tree, and answer each question with a range count", ok: true, why: "Offline order turns a two-condition question into one range count: O((n + q) log n), and the answers are written back by each question's index." },
        { t: "Answer each question by scanning positions l..r", ok: false, why: "Up to 10⁵ × 10⁵ = 10¹⁰ steps." },
        { t: "A sparse table over the delays", ok: false, why: "It gives minimums and maximums of a range, not how many values lie below a threshold." },
        { t: "A segment tree whose nodes store their delays sorted (a merge sort tree)", ok: false, why: "It works online in O(log² n) per question, but with O(n log n) memory and more code; with every question known in advance, the offline sweep is simpler." }
      ] },
    { type: "fixbug", q: `<p>This range-sum query is wrong whenever an earlier add tagged a node above the range: <code>LazyBug.java</code> adds 5 to all 8 positions and then prints <code>sum of 2..4 after adding 5 to 0..7, without push: 0</code>. Add the missing line (it goes before <code>int mid</code>).</p>`,
      code: "static long sum(int k, int lo, int hi, int l, int r) {\n    if (r < lo || hi < l) return 0;\n    if (l <= lo && hi <= r) return tree[k];\n    int mid = lo + (hi - lo) / 2;\n    return sum(2 * k, lo, mid, l, r) + sum(2 * k + 1, mid + 1, hi, l, r);\n}",
      answer: "push(k, lo, hi);", accept: ["push(k, lo, hi);", "push(k, lo, hi)", "push(k,lo,hi);"],
      explain: `<p>The add tagged only the root, so every node below it still holds 0. A query that goes below a node must first push that node's tag to its children; with the push the program prints <code>with push:    15</code>, three positions times 5.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m24-l4/LazyBug.java", run: true, output: "sum of 2..4 after adding 5 to 0..7, without push: 0\nsum of 2..4 after adding 5 to 0..7, with push:    15\n" },
    { file: "practice/examples/m24-l4/CompressBug.java", run: true, output: "coordinates: [100, 250, 400, 700]\nend treated as inclusive: max overlap 3\nend excluded (half-open): max overlap 2\n" }
  ],
  mistakes: [
    { mistake: `<p>Going below a tagged node without pushing its tag first, in the update or in the query.</p>`,
      fix: `<p>The children never receive the add, so later reads are short by it (<code>LazyBug.java</code>: 0 instead of 15). Every branch that visits the children of a node starts with <code>push(k, lo, hi)</code>.</p>` },
    { mistake: `<p>Applying an add to a sum node as <code>tree[k] += v</code>.</p>`,
      fix: `<p>A sum node covers hi − lo + 1 positions, and each gains v: <code>tree[k] += v * (hi - lo + 1)</code>. The bare <code>+= v</code> is right only for a minimum or maximum tree.</p>` },
    { mistake: `<p>In the Fenwick form of range add, cancelling at b instead of b + 1.</p>`,
      fix: `<p>The add holds for positions a to b, so it must stop applying after b: <code>add(a, u)</code> and <code>add(b + 1, -u)</code>. Cancelling at b removes it from position b itself (CSES1651#w2).</p>` },
    { mistake: `<p>Keeping sums and tags in <code>int</code>.</p>`,
      fix: `<p>Values up to 10⁹ plus 2·10⁵ adds of up to 10⁹ reach 2·10¹⁴, and range sums go higher; <code>v * (hi - lo + 1)</code> overflows first. Use <code>long</code> for values, tags and the multiplication (CSES1651#w1).</p>` },
    { mistake: `<p>Compressing half-open intervals as if their ends were included, or answering offline queries in sorted order and printing them that way.</p>`,
      fix: `<p>[s, e) covers pieces index(s) to index(e) − 1; including index(e) makes touching intervals overlap (<code>CompressBug.java</code>: 3 instead of 2). Offline, store each answer at its query's original index and print in input order.</p>` }
  ],
  production: `<p>Range updates on inventory are the everyday case. A berth on a Rail Saathi train is sold per segment: a booking from Ahmedabad to Pune takes the berth on every segment in between, and "is a berth free from Vadodara to Pune?" is the minimum of the free counts over those segments. A lazy segment tree over segments, with "add −1 to a range" and "minimum of a range", keeps both at O(log n) while thousands of bookings and cancellations arrive; the seat-map page reads the same tree. The offline idea is how batch systems are built: databases implement a sort-merge join by sorting both inputs on the key and sweeping them once, instead of answering one random lookup per row, and nightly reports sort their requests before touching the data. Compression has a database counterpart too: columnar formats such as Apache Parquet offer dictionary encoding, which replaces repeated values by small integer codes, so that large, sparse keys take little space. The trade-off throughout is the same as in this lesson: more machinery (tags, sorting, code tables) in exchange for O(log n) or batch speed instead of a pass per operation.</p>`,
  deeper: `<p><b>Composing tags.</b> With both "add v" and "set to x" in one tree, store a tag as an affine map y → a·y + b: add is (1, v), set is (0, x), and applying (a₂, b₂) after (a₁, b₁) gives (a₂a₁, a₂b₁ + b₂). A sum node of length L then becomes a·tree[k] + b·L. CSES 1735 is exactly this. Polynomial Queries (CSES 1736) uses tags that add an arithmetic progression: (first term, step), which also compose by adding.</p>
<p><b>Tags that never move.</b> For adds with sums, you can skip pushing: keep each add's tag at the covering nodes for ever, and on the way down a query adds <code>tag × (overlap length)</code> for every ancestor it passes. It saves the writes of push, and it is the form a persistent tree needs, because nothing old is modified.</p>
<p><b>Beyond lazy tags.</b> "Set every value in [l, r] to min(value, x)" with range sums needs segment tree beats, which keep the largest and second-largest value per node. Offline problems with only queries can use Mo's algorithm, which orders the queries so that two moving pointers travel O(n√q) in total. Both are Tier 4 and rare in interviews.</p>
<p><b>Online, huge coordinates.</b> When queries arrive one at a time with coordinates up to 10⁹ (My Calendar style), compression is impossible; create segment-tree nodes on demand, with lazy tags, about 2 log₂(10⁹) ≈ 60 nodes per operation at most.</p>
<p><b>The two-Fenwick formula.</b> After range adds recorded as a difference array d, the prefix sum up to p is Σ<sub>i≤p</sub> d[i]·(p − i + 1) = (p + 1)·Σ d[i] − Σ i·d[i] for 1-based i. One Fenwick tree keeps d, another keeps i·d[i] (or (i − 1)·d[i] with p in place of p + 1, as the template does).</p>`,
  interview: {
    answer: `<p>"Updates add to whole ranges and queries ask for range sums, so I'd use a segment tree with lazy propagation. Each node stores the sum of its range plus a pending add for its children. When an add covers a node completely, I increase its sum by v times its length, add v to its tag, and stop without going deeper. Whenever an update or a query has to go below a node, I first push its tag: apply it to both children and clear it. Partly covered nodes are recomputed from their children on the way back up. The invariant is that a node's sum is exact except for tags still waiting at its ancestors, and since I push along every path I go down, every node I read is exact. Each operation visits at most four nodes per level, so it's O(log n), with two arrays of four n longs. If the problem only asked for single positions, I'd skip the lazy tree and keep the difference array in a Fenwick tree: add v at l, minus v at r plus one, and the value is the prefix sum."</p>`,
    followups: [
      { q: "How do you handle 'set the range to x' as well as 'add v'?", a: "The tag becomes a pair: an optional assignment and an add. Applying an assignment clears any pending add, and an add on top of an assignment just increases the assigned value. Sums become x times the length plus the add times the length." },
      { q: "What if the coordinates are up to 10⁹?", a: "If all queries are known in advance, compress every endpoint and build the tree over the compressed pieces, minding half-open intervals. If they arrive online, create nodes on demand: a dynamic segment tree with about 60 new nodes per operation at most." }
    ]
  },
  recall: {
    line: "Lazy: apply = tree[k] += v·len, lazy[k] += v; push before going below; inside nodes return tree[k]; O(log n) per range add or sum. Point reads: Fenwick over the difference array (add at l, −v at r + 1). Compress endpoints ([s, e) covers index(s)..index(e) − 1); offline: sort queries, keep their ids.",
    cards: [
      { front: "Which cues point to lazy propagation?", back: "\"Add x to (or set) every element in [l, r]\" mixed with range sums or range minimums, n and q up to about 2·10⁵. If only single positions are read: a Fenwick tree over the difference array instead." },
      { front: "Invariant of a lazy segment tree?", back: "tree[k] is the true sum of k's range except for adds still held as tags at k's ancestors; lazy[k] is an add k has taken but not passed on. Push before visiting children, so every node read is exact." },
      { front: "apply and push for range add with range sum?", back: "apply(k, lo, hi, v): tree[k] += v * (hi − lo + 1); lazy[k] += v. push: apply lazy[k] to both children, then lazy[k] = 0. For a min tree, apply is tree[k] += v." },
      { front: "How do half-open intervals compress?", back: "Collect, sort and dedupe all endpoints; piece j = [xs[j], xs[j + 1]); [s, e) covers pieces index(s) to index(e) − 1. Including index(e) makes touching intervals overlap." },
      { front: "Offline queries: the two rules?", back: "Sort the queries (by threshold, right end, or reversed time) so the structure only ever grows; store each answer at the query's original index and print in input order." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Segment Tree, range updates (lazy propagation)", url: "https://cp-algorithms.com/data_structures/segment_tree.html" },
    { title: "USACO Guide (Platinum): Range Update Range Query", url: "https://usaco.guide/plat/RURQ" },
    { title: "USACO Guide (Silver): Custom Comparators and Coordinate Compression", url: "https://usaco.guide/silver/sorting-custom" }
  ],
  quick: [
    { type: "single", q: "When must a lazy segment tree push a node's tag to its children?",
      options: [
        { t: "Before any update or query visits the node's children", ok: true, why: "That is the only moment the children's values are read or changed; pushing then keeps every node that is read exact." },
        { t: "Immediately, every time a tag is added", ok: false, why: "Then the tree does O(n) work per range update, exactly what tags avoid." },
        { t: "Only at the end, before printing", ok: false, why: "Queries in between would read children that never received the adds." },
        { t: "Never: tags are read only at the root", ok: false, why: "The root's sum is right, but any query that is not the whole array needs exact values below." }
      ] },
    { type: "short", q: "apply(k, lo, hi, v) is called with lo = 3, hi = 7 and v = 4 on a range-sum tree. By how much does tree[k] grow? (a number)",
      answers: ["20"], why: "The node covers 7 − 3 + 1 = 5 positions, each gaining 4: 5 × 4 = 20. Its tag grows by 4." },
    { type: "single", q: "Updates add to ranges, but queries only ever ask for the value at one position. Which structure is the simplest correct choice?",
      options: [
        { t: "A Fenwick tree over the difference array: add(l, v), add(r + 1, −v), value = start + prefix(k)", ok: true, why: "Both operations are O(log n) in a few lines; no tags are needed." },
        { t: "A lazy segment tree with range sums", ok: false, why: "Correct, but several times more code than the question needs." },
        { t: "A sparse table", ok: false, why: "It cannot be updated." },
        { t: "A plain difference array with one pass per query", ok: false, why: "Each pass is O(n), so q queries cost O(n · q) when they are mixed with updates." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Add x to every element in [l, r]\" or \"set every element in [l, r] to x\", mixed with range sums or range minimums",
      "Bookings that take a seat on every segment of a journey, with \"is a seat free on every segment?\" asked in between",
      "Coordinates up to 10⁹ (calendar times, square edges, positions) but at most about 10⁵ distinct ones",
      "Every query given before any answer is needed, with a threshold (\"at most x\") or a second condition: sort the queries",
      "Range updates and only single positions read: a Fenwick tree over the difference array"
    ],
    not: [
      "Not when every update comes before every read: a plain difference array and one pass, O(n + q)",
      "Not for point updates only: the plain segment tree (24.3) or a Fenwick tree (24.2)",
      "Not for static data: prefix sums or a sparse table (24.1)",
      "Not offline order when the next query depends on the previous answer (an \"online\" or encoded input): stay online, with a dynamic or persistent tree"
    ]
  },
  idea: "Apply a range update to the O(log n) nodes that cover the range and leave a tag there for their children, pushed down only when a later operation must go below; when the data is awkward, shrink coordinates to ranks or answer the queries in a convenient order.",
  invariant: "// tree[k] == true sum of k's range, except for adds still held as tags at k's ancestors;\n// lazy[k] == an add k has taken but not passed to its children; push(k) before visiting children",
  correctness: `<p><b>Invariant.</b> For every node k, <code>tree[k]</code> equals the true sum of its range minus, for every proper ancestor a of k, <code>lazy[a]</code> times the length of k's range. In words: a node is exact once all tags above it have been pushed past it.</p>
<p><i>Initialisation:</i> the build makes every node exact and every tag 0.</p>
<p><i>Maintenance.</i> <code>apply(k, v)</code> on a node covered whole adds v·len to <code>tree[k]</code>, so k counts the new add, and adds v to <code>lazy[k]</code>, so the add is recorded as a tag above every descendant of k, as the invariant requires. <code>push(k)</code> moves <code>lazy[k]</code> into both children with <code>apply</code> and clears it: for each child, a tag above it has turned into an amount counted in it, and for each grandchild the same amount is now held by its parent instead of its grandparent. A partly covered node is pushed before its children are visited and recomputed from them afterwards, so it is exact again when the call returns. Nodes outside the range are untouched.</p>
<p><i>Queries.</i> A query starts at the root, which has no ancestors, and pushes every partly covered node before descending. So when it reaches a node inside the range, every ancestor on its path has a zero tag, and by the invariant <code>tree[k]</code> is that node's true sum. The answer is the sum of these disjoint inside nodes, which cover [l, r] exactly, as in lesson 24.3.</p>
<p><b>Offline sweep.</b> Queries sorted by x, items inserted while their key is at most x: when query q is answered, the tree holds exactly the items with key ≤ q.x, so its range count is the answer; storing it at q's original index restores the input order.</p>`,
  cost: `<p><b>Per operation.</b> A range add or range sum visits the same nodes as a segment-tree query, at most four per level, about 4⌈log₂ n⌉ ≈ 72 for n = 2·10⁵; each visit does O(1) work, and <code>push</code> is O(1). So O(log n), against O(n log n) for an add made of point updates. <b>Memory:</b> two arrays of 4n <code>long</code>s, 12.8 MB for n = 2·10⁵. <b>Fenwick forms:</b> range add with point reads is two <code>add</code> calls and one <code>prefix</code>, at most 18 steps each; range add with range sum is four adds and four prefixes over two trees of n + 2 <code>long</code>s. <b>Compression:</b> collecting 2m endpoints, <code>Arrays.sort</code> O(m log m), one dedupe pass, and a binary search per lookup, O(log m). <b>Offline sweep:</b> sorting n items and q queries, O((n + q) log(n + q)), then n Fenwick inserts and 2q prefix queries, O((n + q) log n); sorting <code>Integer[]</code> indices with a comparator boxes them, which is fine at 10⁵ but slower than sorting primitive keys.</p>`,
  template: {
    file: "practice/templates/m24-l4.java",
    varies: `<p>What varies between problems: the <b>tag and how it applies</b> (add with a length factor for sums, without it for minimums, an assignment that replaces pending adds, an affine pair when several kinds mix); the <b>merge</b> (+, <code>Math.min</code>, <code>Math.max</code>); whether a <b>Fenwick form</b> is enough (point reads, or sums only); what a <b>compressed index</b> means (a point, or a half-open piece); and the <b>offline order</b> (by threshold, by right end, reversed) with the original indices kept.</p>`
  },
  trace: {
    widget: "range", engine: "lazy-segment-tree",
    input: { nums: [2, 0, 5, 1, 0, 3], queries: [["add", 0, 5, 10], ["sum", 1, 3], ["add", 3, 5, 4], ["sum", 4, 5]] },
    intro: `<p>Passengers already booked on six segments, then two group bookings and two questions. The first add covers the whole route, so it tags the root and stops. Before each step, predict whether the node lies outside, inside (tag it and stop) or overlaps partly (push its tag down, then visit both children), and predict each child's new sum when a tag is pushed into it. Count the pushes: the first query makes several.</p>`,
    second: { input: { nums: [1, 1, 1, 1], queries: [["add", 0, 2, 5], ["sum", 1, 3]] },
      columns: ["op", "node", "lo", "hi"],
      intro: `<p>Now by hand for four positions: one row per node visited, with the operation, the node number and its range, and mark the rows where a tag is pushed. Check: the add tags nodes 2 and 6, the sum has to push node 2's tag into its children, and the sum is 13.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete apply, push and the range add",
    code: "static void apply(int k, int lo, int hi, long v) {\n    tree[k] += [[1]];\n    lazy[k] += v;\n}\nstatic void push(int k, int lo, int hi) {\n    if (lazy[k] != 0) {\n        int mid = lo + (hi - lo) / 2;\n        apply(2 * k, lo, mid, lazy[k]);\n        apply(2 * k + 1, [[2]], hi, lazy[k]);\n        lazy[k] = [[3]];\n    }\n}\nstatic void add(int k, int lo, int hi, int l, int r, long v) {\n    if (r < lo || hi < l) return;\n    if (l <= lo && hi <= r) { apply(k, lo, hi, v); return; }\n    [[4]];\n    int mid = lo + (hi - lo) / 2;\n    add(2 * k, lo, mid, l, r, v);\n    add(2 * k + 1, mid + 1, hi, l, r, v);\n    tree[k] = tree[2 * k] + tree[2 * k + 1];\n}",
    blanks: [
      { answer: "v * (hi - lo + 1)", options: ["v * (hi - lo + 1)", "v", "v * (hi - lo)"], why: "Every one of the hi − lo + 1 positions gains v. A bare v is right only for a min or max tree, and hi − lo misses one position." },
      { answer: "mid + 1", options: ["mid + 1", "mid", "lo"], why: "The right child covers [mid + 1, hi]; starting it at mid would apply the tag to one position twice." },
      { answer: "0", options: ["0", "v", "lazy[k] / 2"], why: "After the push the children hold the add, so the node owes them nothing; leaving any tag would apply it again at the next push." },
      { answer: "push(k, lo, hi)", options: ["push(k, lo, hi)", "apply(k, lo, hi, v)", "lazy[k] = 0"], why: "The node overlaps the range only partly, so its children are about to be visited and must first receive the node's pending tag. Applying v to the whole node would add it to positions outside [l, r]; clearing the tag would lose it." }
    ]
  },
  ladder: {
    warmup: ["P1094"],
    core: ["CSES1651", "P0699"],
    stretch: ["ATDPW"],
    disguised: ["P0731"],
    deeper: [
      { title: "CSES 1735 Range Updates and Sums (tags that add and assign)", url: "https://cses.fi/problemset/task/1735" },
      { title: "CSES 1736 Polynomial Queries (tags that add an arithmetic progression)", url: "https://cses.fi/problemset/task/1736" },
      { title: "CSES 1734 Distinct Values Queries (offline, sorted by right end)", url: "https://cses.fi/problemset/task/1734" }
    ]
  },
  bugs: [{ ref: "CSES1651#w2" }, { ref: "CSES1651#w1" }, { ref: "CSES1651#w3" }],
  whatIf: [
    { q: "What if an update sets every value in a range to x instead of adding?", a: "The tag becomes \"set to x\" with a flag for \"nothing pending\"; applying it makes the node's sum x times its length, and it replaces any add still pending below. With both kinds, compose them as affine maps (Go deeper)." },
    { q: "What if every update comes before every query?", a: "No tree is needed: record the adds in a difference array, take one prefix pass, and answer from the final array (or from its prefix sums), O(n + q)." },
    { q: "What if the coordinates are up to 10⁹ and the queries arrive online?", a: "Compression needs every coordinate in advance, so it is out. Create nodes on demand, a dynamic segment tree with lazy tags, about 60 new nodes per operation at most; or, for counts of overlaps, a TreeMap of +1/−1 events with a sweep (lesson 13.3)." },
    { q: "What if the question asks for the range minimum after range adds?", a: "The same lazy tree with Math.min as the merge, and apply becomes tree[k] += v without a length factor, because every value in the range rises by v and so does their minimum." }
  ],
  contrast: {
    pattern: "prefix-sums",
    text: `<p><b>Difference array or lazy segment tree?</b> Both handle "add v to [l, r]". A difference array records each add with two marks and needs one O(n) pass before anything can be read, so it fits when every update comes before every read (Car Pooling, Corporate Flight Bookings). As soon as reads and range updates are mixed, a pass per read is O(n · q); then keep the difference array in a Fenwick tree if single positions are read, or use a lazy segment tree if ranges are. The cue is the order of operations in the statement: all updates first, or interleaved.</p>`
  }
};
