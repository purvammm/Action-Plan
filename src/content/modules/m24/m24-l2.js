// Lesson 24.2 · The Fenwick tree: the lowest set bit, point update and prefix query, why it works,
// counting with a tree over values, and coordinate compression. Outputs were recorded with Java
// 21.0.13 from the files in practice/examples/m24-l2/. The trace inputs were checked with the
// range/fenwick engine.
const TREE = [5, 7, 9, 17, 6, 9, 8, 38];
const TICKETS = [5, 2, 9, 1, 6, 3, 8, 4];
const PX = p => 70 + 62 * (p - 1);
const LEVEL_Y = { 1: 196, 2: 156, 4: 116, 8: 76 };
const ON_PATH = new Set([7, 6, 4]);
const ARRIVALS = [905, 640, 1210, 640, 875, 1005, 590];
const SORTED = [590, 640, 875, 905, 1005, 1210];
const RANKS = [4, 2, 6, 2, 3, 5, 1];
const CX = i => 96 + 74 * i;

export default {
  id: "m24-l2",
  minutes: 60,
  label: "High priority",
  prereqs: ["m24-l1", "m02-l2", "m08-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A Fenwick tree keeps running totals that stay correct while the values change. Each cell stores the total of a short block of positions, and the block sizes come from the binary digits of the cell's index. Any prefix total is then a handful of blocks added together, and a change to one value touches only the handful of blocks that contain it. Both take about log₂ n steps, so 17 steps for 10⁵ values instead of 10⁵.</p>`,
  analogy: {
    text: `<p>A booking clerk at a big station keeps tallies at several levels: one for each counter, one for each pair of counters, one for each group of four, and one for the whole hall. To report the tickets sold at counters 1 to 7, she adds the tally of counters 1 to 4, the tally of 5 and 6, and the tally of counter 7: three numbers, not seven. When counter 3 sells a ticket, she updates only the tallies that include counter 3.</p>`,
    limit: `<p>A real clerk can also report counters 5 to 7 directly from her tallies, but a Fenwick tree only knows prefixes: it gets 5 to 7 by subtracting the total for 1 to 4 from the total for 1 to 7, so it needs an operation that can be undone.</p>`
  },
  how: `<p><b>The job.</b> Keep an array that receives point updates ("position p gains delta") mixed with prefix queries ("the sum of positions 1 to i"), both fast. A prefix array is O(1) per query but O(n) per update; a plain array is the reverse. The Fenwick tree (binary indexed tree) makes both O(log n) with one extra array of n + 1 numbers.</p>
<p><b>The lowest set bit.</b> For i ≥ 1, <code>lowbit(i) = i &amp; -i</code> is the value of i's lowest 1 bit: 12 is 1100 in binary, so lowbit(12) = 4. It works because <code>-i</code> is <code>~i + 1</code> in two's complement: flipping every bit and adding 1 turns the trailing zeros back into zeros and the lowest 1 back into a 1, while every bit above it differs from i (lesson 2.2).</p>
<p><b>What each cell stores.</b> The tree is 1-based: <code>tree[i]</code> holds the sum of the lowbit(i) positions that end at i, that is positions i − lowbit(i) + 1 to i. So <code>tree[6]</code> covers 5..6, <code>tree[7]</code> covers only 7, <code>tree[8]</code> covers 1..8. Index 0 is never used.</p>
<p><b>Prefix query: clear the lowest bit.</b> The sum of positions 1 to i is <code>tree[i]</code> plus the sum of positions 1 to i − lowbit(i). Repeat with <code>i -= i &amp; -i</code> until i is 0. Each step clears one 1 bit, so a query reads at most ⌊log₂ i⌋ + 1 cells; for i = 7 = 0111 it reads 7, 6 and 4, whose blocks 7, 5..6 and 1..4 tile 1..7 with no gap and no overlap.</p>
<p><b>Point update: add the lowest bit.</b> When position p gains delta, every cell whose block contains p must gain it too, and those cells are exactly p, p + lowbit(p), and so on, with <code>i += i &amp; -i</code> until i passes n. For p = 3 that is 3, 4, 8. Each step moves the lowest 1 bit at least one place up, so at most ⌊log₂ n⌋ + 1 cells change.</p>
<p><b>Range sums, and setting a value.</b> The sum of positions l to r is <code>prefix(r) − prefix(l − 1)</code>, which needs subtraction: a Fenwick tree answers ranges only for operations that can be undone (sums, counts, xor). Its update only adds, so to <i>set</i> position p to u, keep the current values in a separate array, add <code>u − value[p]</code> and store the new value.</p>
<p><b>Counting with a tree over values.</b> Index the tree by value instead of by position: <code>add(v, 1)</code> records one element with value v, and <code>prefix(v)</code> counts the elements recorded so far with value at most v. Walk through an array and, before recording each element, ask the tree about the elements already passed: how many of them are smaller, or larger. The direction of the walk decides which side of the current element is in the tree; the query decides smaller or larger. The worked example walks trains in departure order and asks, for each, how many earlier trains arrive strictly later: the elements passed so far, minus those with a value at most its own. Summed over all trains that is the number of inversions, pairs i &lt; j with <code>a[i] &gt; a[j]</code>, in O(n log n) instead of O(n²). Count of Smaller Numbers After Self (315), the lesson's first problem, asks a per-element count on the other side: decide the walk direction and the prefix to ask for before you write any code.</p>
<p><b>Coordinate compression.</b> A tree over values needs small positive indices, but values may be up to 10⁹ or negative. Only their order matters, so replace each value by its rank: sort a copy, remove duplicates, and use <code>Arrays.binarySearch(sorted, 0, m, x) + 1</code>. The +1 matters, because the tree starts at 1. Equal values share a rank, which is how strict and non-strict comparisons are kept apart: <code>prefix(rank)</code> counts values ≤ x, <code>prefix(rank − 1)</code> counts values &lt; x.</p>`,
  diagrams: [
    {
      id: "fenwick-blocks", title: "The block each cell covers, and the cells a prefix query reads",
      alt: "Positions 1 to 8 hold the tickets 5, 2, 9, 1, 6, 3, 8 and 4. Above them, the eight cells of the Fenwick tree are drawn as bars over the positions they cover, stacked by their lowest set bit. Cells 1, 3, 5 and 7 have lowbit 1 and cover one position each, with sums 5, 9, 6 and 8. Cells 2 and 6 have lowbit 2: cell 2 covers positions 1 and 2 with sum 7, cell 6 covers positions 5 and 6 with sum 9. Cell 4 has lowbit 4 and covers positions 1 to 4 with sum 17. Cell 8 has lowbit 8 and covers all eight positions with sum 38. A prefix query up to position 7 reads cells 7, 6 and 4, highlighted, whose blocks tile positions 1 to 7: 8 + 9 + 17 = 34. A dashed line at position 3 crosses cells 3, 4 and 8, the cells an update at position 3 changes.",
      svg: `<svg viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="70" y="24">prefix(7) = t[7] + t[6] + t[4] = 8 + 9 + 17 = 34</text>
<text class="t-s" x="70" y="46">an update at position 3 changes t[3], t[4] and t[8] (the dashed line)</text>
${[[1, "lowbit 1"], [2, "lowbit 2"], [4, "lowbit 4"], [8, "lowbit 8"]].map(([b, t]) => `<text class="t-s" x="4" y="${LEVEL_Y[b] + 19}">${t}</text>`).join("")}
<path class="ln-dash" d="M ${PX(3) + 29} 66 L ${PX(3) + 29} 236"/>
${TREE.map((v, k) => { const i = k + 1, low = i & -i, from = PX(i - low + 1), to = PX(i) + 58; return `<rect class="${ON_PATH.has(i) ? "c-hl" : "c-box"}" x="${from}" y="${LEVEL_Y[low]}" width="${to - from}" height="28" rx="6"/><text class="t-s" x="${(from + to) / 2}" y="${LEVEL_Y[low] + 19}" text-anchor="middle">t[${i}] = ${v}</text>`; }).join("")}
${TICKETS.map((v, k) => `<rect class="c-mute" x="${PX(k + 1)}" y="240" width="58" height="30" rx="6"/><text class="t" x="${PX(k + 1) + 29}" y="260" text-anchor="middle">${v}</text><text class="t-s" x="${PX(k + 1) + 29}" y="290" text-anchor="middle">${k + 1}</text>`).join("")}
<text class="t-s" x="4" y="260">tickets</text>
<text class="t-s" x="4" y="290">position</text>
</svg>`
    },
    {
      id: "compression", title: "Coordinate compression: values become ranks",
      alt: "The arrival times 905, 640, 1210, 640, 875, 1005 and 590 are sorted and their duplicates removed, giving 590, 640, 875, 905, 1005 and 1210. Each arrival is replaced by its position in that list plus one: the ranks are 4, 2, 6, 2, 3, 5 and 1. For example, 875 is at index 2 of the sorted list, so its rank is 3. The two trains arriving at 640 share rank 2. The ranks keep the order of the arrivals and fit in a tree of 7 slots, whatever the size of the original values.",
      svg: `<svg viewBox="0 0 620 220" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="4" y="42">arrival</text>
${ARRIVALS.map((v, i) => `<rect class="${i === 4 ? "c-hl" : "c-box"}" x="${CX(i)}" y="20" width="68" height="34" rx="6"/><text class="t" x="${CX(i) + 34}" y="42" text-anchor="middle">${v}</text>`).join("")}
<text class="t-s" x="4" y="122">sorted</text>
${SORTED.map((v, i) => `<rect class="${i === 2 ? "c-hl" : "c-box"}" x="${CX(i)}" y="100" width="68" height="34" rx="6"/><text class="t" x="${CX(i) + 34}" y="122" text-anchor="middle">${v}</text><text class="t-s" x="${CX(i) + 34}" y="150" text-anchor="middle">index ${i}</text>`).join("")}
<path class="ar" d="M ${CX(4) + 34} 56 L ${CX(2) + 40} 98"/>
<text class="t-s" x="4" y="192">rank</text>
${RANKS.map((v, i) => `<rect class="${i === 4 ? "c-hl" : "c-ok"}" x="${CX(i)}" y="170" width="68" height="34" rx="6"/><text class="t" x="${CX(i) + 34}" y="192" text-anchor="middle">${v}</text>`).join("")}
</svg>`
    }
  ],
  example: {
    title: "Ticket counts on one line, then overtakes counted with compressed arrival times",
    tabs: [
      { label: "FenwickBasics.java", file: "practice/examples/m24-l2/FenwickBasics.java",
        output: "tickets    = [5, 2, 9, 1, 6, 3, 8, 4]  (stations 0..7)\ntree[1..8] = [5, 7, 9, 17, 6, 9, 8, 38]\n  tree[1 (0001)] lowbit 1: stations 0..0 = 5\n  tree[2 (0010)] lowbit 2: stations 0..1 = 7\n  tree[3 (0011)] lowbit 1: stations 2..2 = 9\n  tree[4 (0100)] lowbit 4: stations 0..3 = 17\n  tree[5 (0101)] lowbit 1: stations 4..4 = 6\n  tree[6 (0110)] lowbit 2: stations 4..5 = 9\n  tree[7 (0111)] lowbit 1: stations 6..6 = 8\n  tree[8 (1000)] lowbit 8: stations 0..7 = 38\nprefixSum(5) reads [6 (0110), 4 (0100)] -> 26\nadd(2, +4) updates [3 (0011), 4 (0100), 8 (1000)]\nrangeSum(2, 6) = prefixSum(6) - prefixSum(1) = 38 - 7 = 31\n" },
      { label: "Overtakes.java", file: "practice/examples/m24-l2/Overtakes.java",
        output: "arrivals        = [905, 640, 1210, 640, 875, 1005, 590]\nsorted distinct = [590, 640, 875, 905, 1005, 1210]\nranks           = [4, 2, 6, 2, 3, 5, 1]\ntrain 0 (arrives 905, rank 4): overtakes 0, tree = [0, 0, 0, 1, 0, 0]\ntrain 1 (arrives 640, rank 2): overtakes 1, tree = [0, 1, 0, 2, 0, 0]\ntrain 2 (arrives 1210, rank 6): overtakes 0, tree = [0, 1, 0, 2, 0, 1]\ntrain 3 (arrives 640, rank 2): overtakes 2, tree = [0, 2, 0, 3, 0, 1]\ntrain 4 (arrives 875, rank 3): overtakes 2, tree = [0, 2, 1, 4, 0, 1]\ntrain 5 (arrives 1005, rank 5): overtakes 1, tree = [0, 2, 1, 4, 1, 2]\ntrain 6 (arrives 590, rank 1): overtakes 6, tree = [1, 3, 1, 5, 1, 2]\novertakes per train = [0, 1, 0, 2, 2, 1, 6]\ntotal overtakes = 12, brute force = 12\n" }
    ],
    note: `<p>Run each with <code>java --source 21 FenwickBasics.java</code>. <b>FenwickBasics</b> keeps a 0-based interface, as the visualiser does: <code>add</code> and <code>prefixSum</code> start with <code>i++</code>, so station 5 is cell 6. The listing shows each cell's block, and the two paths: a query up to station 5 reads cells 6 and 4, and an update at station 2 climbs 3, 4, 8. <b>Overtakes</b> compresses the arrival minutes to ranks 1 to 6 and walks the trains in departure order, asking before each insertion how many earlier trains arrive strictly later: <code>j − prefix(rank)</code>. The two trains arriving at 640 share rank 2, so neither overtakes the other, as the strict "earlier" in the definition requires. The brute force over all 21 pairs agrees.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A Fenwick tree has n = 16 cells. Which cells does a prefix query from index 13 read, in order? (Write them separated by commas.)</p>`,
      answer: "13, 12, 8", accept: ["13, 12, 8", "13,12,8", "13 12 8", "[13, 12, 8]"],
      explain: `<p>13 is 1101 in binary. Clearing the lowest 1 gives 1100 = 12, then 1000 = 8, then 0, where the loop stops. The blocks are 13, 9..12 and 1..8, which tile 1..13. <code>LowbitPaths.java</code> prints <code>prefix query from 13 reads [13, 12, 8]</code>; it also shows the update path from 5 with n = 16: <code>[5, 6, 8, 16]</code>.</p>` },
    { type: "choose", q: `<p>Bookings arrive in order with fares up to ₹10⁹. For each booking you must report how many <i>earlier</i> bookings had a strictly <i>lower</i> fare. With fares compressed to ranks 1..m, which loop is right?</p>`,
      options: [
        { t: "Walk from the first booking; before adding booking j, answer prefix(rank[j] − 1)", ok: true, why: "The tree holds exactly the earlier bookings, and ranks 1 to rank − 1 are the strictly lower fares; equal fares share rank[j] and are left out." },
        { t: "Walk from the first booking; before adding booking j, answer prefix(rank[j])", ok: false, why: "That also counts earlier bookings with the same fare, which are not strictly lower." },
        { t: "Walk from the last booking; before adding booking j, answer prefix(rank[j] − 1)", ok: false, why: "Walking from the end puts the later bookings in the tree, so this counts later bookings with lower fares." },
        { t: "Index the tree by the fare itself, with 10⁹ + 1 slots", ok: false, why: "That needs about 8 GB of long values; compression gives the same order in at most n + 1 slots." }
      ] },
    { type: "fixbug", q: `<p>This inversion counter is right for small arrays but prints a negative or too small number for 10⁵ values in decreasing order: <code>InversionOverflow.java</code> prints <code>int counter:  704982704</code> against <code>long counter: 4999950000</code>. Fix the declaration.</p>`,
      code: "int count = 0;\nfor (int j = 0; j < n; j++) {\n    count += j - prefix(tree, rank[j]);\n    add(tree, rank[j], 1);\n}",
      answer: "long count = 0;", accept: ["long count = 0;", "long count = 0", "long count"],
      explain: `<p>A strictly decreasing array of n values has n(n − 1)/2 inversions, 4 999 950 000 for n = 10⁵, above 2³¹ − 1 = 2 147 483 647. The <code>int</code> counter wraps around by 2³² and shows 704 982 704. Each term <code>j − prefix(...)</code> fits in an <code>int</code>; only the running total needs a <code>long</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m24-l2/LowbitPaths.java", run: true, output: "12 & -12 = 4\n13 & -13 = 1\n6 & -6 = 2\n1 & -1 = 1\n0 & -0 = 0\nprefix query from 13 reads [13, 12, 8]\nupdate at 5 (n = 16) changes [5, 6, 8, 16]\n" },
    { file: "practice/examples/m24-l2/InversionOverflow.java", run: true, output: "int counter:  704982704\nlong counter: 4999950000\nn(n - 1)/2:   4999950000\n" }
  ],
  mistakes: [
    { mistake: `<p>Using index 0 in the tree, for example 0-based ranks straight from <code>Arrays.binarySearch</code>.</p>`,
      fix: `<p><code>0 &amp; -0</code> is 0 (<code>LowbitPaths.java</code> prints it), so <code>add</code> with <code>i += i &amp; -i</code> never leaves 0 and loops for ever (P0315#w3). Keep the tree 1-based and convert in one place: rank = search result + 1, or <code>i++</code> at the top of a 0-based method.</p>` },
    { mistake: `<p>Asking <code>prefix(rank)</code> when the question says "strictly smaller".</p>`,
      fix: `<p>Equal values share a rank, so <code>prefix(rank)</code> counts values ≤ x and <code>prefix(rank − 1)</code> counts values &lt; x (P0315#w1). Write down "strict or not" before choosing the query.</p>` },
    { mistake: `<p>Walking in the wrong direction for the side the question asks about.</p>`,
      fix: `<p>The tree holds the elements you have already passed. "Earlier" elements need a walk from the left, "later" elements a walk from the right (P0315#w2 walks the wrong way and counts the wrong side).</p>` },
    { mistake: `<p>Setting a value by calling <code>add(p, u)</code>.</p>`,
      fix: `<p>The tree only adds. A "set position p to u" update must add the change <code>u − value[p]</code> and then store <code>value[p] = u</code> in a separate array, or the old value stays in every block.</p>` },
    { mistake: `<p>Expecting a Fenwick tree to answer a range minimum, or an <code>int</code> to hold a count of pairs.</p>`,
      fix: `<p>A range needs <code>prefix(r) − prefix(l − 1)</code>, and minimums cannot be subtracted: use a segment tree (24.3). Counts of pairs reach n(n − 1)/2, about 5·10⁹ for 10⁵ values: use a <code>long</code> total (<code>InversionOverflow.java</code>).</p>` }
  ],
  production: `<p>Peter Fenwick described the structure in 1994 for cumulative frequency tables in arithmetic coding, a data-compression method in which the coder repeatedly needs "the total frequency of all symbols below this one" while the frequencies change after every symbol: exactly a prefix query mixed with point updates. The same need appears wherever counts by value change and ranks are asked for. A leaderboard over a fixed score range keeps one count per score bucket, so "how many players are below me" is a prefix query and a score change is two point updates. Percentile monitoring over latency buckets works the same way. In Rail Saathi, a waitlist is a Fenwick tree over booking numbers holding 1 for each passenger still waiting: a passenger's position is the prefix count up to their number, and a cancellation or confirmation is one point update, so position queries stay O(log n) while thousands of tickets change state. The trade-off against a segment tree is generality for size: n + 1 numbers and two three-line loops, but only for operations that can be undone.</p>`,
  deeper: `<p><b>Why the update path is exactly the covering cells.</b> Cell j covers p when j − lowbit(j) &lt; p ≤ j. Adding lowbit(j) to j clears a run of 1 bits and sets the next 0 bit, so lowbit grows at least twice as large and the block of the new cell starts no later than the old one: every cell on the path covers p. A cell x strictly between j and j + lowbit(j) has the form j + y with 0 &lt; y &lt; lowbit(j), and its block starts at j + y − lowbit(y) ≥ j ≥ p, so it does not cover p. Cells below p never cover p. Hence the path visits all and only the covering cells.</p>
<p><b>The k-th element.</b> With counts in the tree, "the smallest position whose prefix count reaches k" can be found in one walk down the powers of two, without a binary search over prefix queries: from pos = 0, try pos + 2<sup>j</sup> for j from high to low, and move there when <code>tree[pos + 2^j] &lt; k</code>, subtracting it from k. That is O(log n), and it turns a Fenwick tree into an order-statistic set over a known value range (CSES 1749 List Removals; the template's <code>lowerBound</code>).</p>
<p><b>Prefix maximums.</b> If values only ever increase, the same jumps with <code>Math.max</code> keep prefix maximums, which is enough for many DP transitions over values ("the best chain ending below this height", AtCoder DP Q). Arbitrary range maximums, or values that decrease, need a segment tree.</p>
<p><b>Range updates.</b> A Fenwick tree over the difference array gives range add with point reads, and two such trees give range add with range sums; both appear in lesson 24.4.</p>
<p><b>Two dimensions.</b> A tree of trees, <code>tree[i][j]</code> with nested lowbit loops, answers rectangle sums with point updates in O(log n · log m). For a 1000 × 1000 grid that is a million <code>long</code>s, 8 MB.</p>
<p><b>Merge sort instead.</b> Counting inversions or "smaller after self" also works by counting during merge sort, with no compression. The Fenwick walk is easier to adapt when elements arrive one at a time, or when the question changes from a count to a sum of values.</p>`,
  interview: {
    answer: `<p>"I'd use a Fenwick tree. It's an array of n plus one numbers where cell i stores the sum of the block of positions ending at i whose length is i's lowest set bit, i and minus i in Java. A prefix sum adds a cell and clears that bit, repeatedly, so it reads at most log n cells, and those blocks tile the prefix exactly. A point update adds to the cell and then adds the lowest bit to the index, which visits exactly the cells whose block contains that position. Both are O(log n), and a range sum is prefix of r minus prefix of l minus one. For counting problems, like how many earlier elements are larger, I index the tree by value: I compress the values to ranks one to m with sort, dedupe and binary search plus one, because the tree is one-based, and for each element I query before inserting. The invariant is that the tree holds exactly the elements already passed. That's O(n log n) time, O(n) space, and I keep the total in a long because pair counts reach about five billion."</p>`,
    followups: [
      { q: "Why does the tree start at index 1?", a: "Because 0 & -0 is 0: an update loop at index 0 would add zero forever, and a query loop would never start. With 1-based cells every step changes the lowest set bit, so both loops end after at most log n steps." },
      { q: "When would you use a segment tree instead?", a: "When the operation can't be undone, like a range minimum or gcd, when the merge is custom, or when I need range updates with range queries in general. For sums and counts with point updates, the Fenwick tree is shorter and has smaller constants." }
    ]
  },
  recall: {
    line: "Fenwick: 1-based, tree[i] covers (i − lowbit(i), i] with lowbit = i & −i; prefix: i −= i & −i; add: i += i & −i; range = prefix(r) − prefix(l − 1); over values with compressed ranks (binarySearch + 1); query before insert; long totals.",
    cards: [
      { front: "Which statement cues point to a Fenwick tree?", back: "Point updates mixed with prefix or range sums; or \"for each element, count the earlier or later elements that are smaller or larger\"; or inversions. n and q up to about 2·10⁵." },
      { front: "What does tree[i] hold in a Fenwick tree?", back: "The sum of positions i − lowbit(i) + 1 to i (1-based), where lowbit(i) = i & −i. tree[6] covers 5..6, tree[8] covers 1..8." },
      { front: "The two Fenwick loops and their cost?", back: "prefix(i): for (; i > 0; i −= i & −i) sum += tree[i]. add(i, d): for (; i < tree.length; i += i & −i) tree[i] += d. Each at most ⌊log₂ n⌋ + 1 steps." },
      { front: "Java traps with a Fenwick tree?", back: "Index 0 loops for ever (0 & −0 == 0): ranks are binarySearch + 1. Pair counts need a long (n(n − 1)/2 ≈ 5·10⁹). A set needs add(u − old) and a copy of the values." },
      { front: "Strictly smaller or smaller-or-equal, after compression?", back: "Equal values share a rank: prefix(rank − 1) counts values < x, prefix(rank) counts values ≤ x; \"greater\" is inserted − prefix(rank)." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Fenwick Tree", url: "https://cp-algorithms.com/data_structures/fenwick.html" },
    { title: "USACO Guide (Gold): Point Update Range Sum", url: "https://usaco.guide/gold/PURS" },
    { title: "Java SE 21 API: Arrays.binarySearch(int[], int, int, int)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#binarySearch(int%5B%5D,int,int,int)" }
  ],
  quick: [
    { type: "single", q: "In a 1-based Fenwick tree, which positions does tree[12] cover?",
      options: [
        { t: "9 to 12", ok: true, why: "12 = 1100, lowbit(12) = 4, so the block is the 4 positions ending at 12." },
        { t: "1 to 12", ok: false, why: "That would be a prefix; only powers of two, like tree[8] or tree[16], cover a whole prefix." },
        { t: "12 only", ok: false, why: "Only odd indices have lowbit 1." },
        { t: "8 to 12", ok: false, why: "That is 5 positions; block lengths are always powers of two." }
      ] },
    { type: "short", q: "How many cells does a prefix query from index 15 read? (a number)",
      answers: ["4", "four"], why: "15 = 1111 has four 1 bits, and each step clears one: 15, 14, 12, 8." },
    { type: "single", q: "Which question can a single Fenwick tree with point updates NOT answer in O(log n)?",
      options: [
        { t: "The minimum of positions l to r", ok: true, why: "A range needs prefix(r) − prefix(l − 1), and a minimum cannot be subtracted; use a segment tree." },
        { t: "The sum of positions l to r", ok: false, why: "prefix(r) − prefix(l − 1)." },
        { t: "How many recorded values are at most v", ok: false, why: "A tree over values answers it with prefix(v)." },
        { t: "The xor of positions l to r", ok: false, why: "Xor undoes itself, so prefix(r) ^ prefix(l − 1) works." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Point updates (\"add\", \"set\", \"increment\") mixed with prefix or range sums, n and q up to about 2·10⁵",
      "\"For each element, count the earlier (or later) elements that are smaller (or larger)\"",
      "\"Number of inversions\", or pairs i < j with a[i] > a[j] (or a[i] > 2·a[j])",
      "Counts by value that change, with \"how many are below x\" or \"the k-th smallest so far\"",
      "Values up to 10⁹ or negative inside such counts: compress them first"
    ],
    not: [
      "Not when the array never changes: prefix sums are O(1) per query (24.1)",
      "Not for range minimum, maximum or gcd with updates: they cannot be subtracted; a segment tree (24.3)",
      "Not for range updates with range sums in general: a lazy segment tree (24.4), unless the two-tree trick fits",
      "Not when n is small (a few thousand) and the pattern is unclear: an O(n²) count may be fast enough and simpler"
    ]
  },
  idea: "Store at each index i the sum of the lowbit(i) positions ending at i; a prefix is then a few such blocks found by clearing low bits, and an update touches only the blocks that contain its position, found by adding low bits.",
  invariant: "// tree[i] == nums[i - lowbit(i) + 1] + ... + nums[i]   (1-based; lowbit(i) == i & -i)\n// counting walk: before element j, the tree holds exactly the ranks of the elements already passed",
  correctness: `<p><b>Prefix query.</b> Let i₀ = i and i<sub>t+1</sub> = i<sub>t</sub> − lowbit(i<sub>t</sub>). The cell <code>tree[i<sub>t</sub>]</code> covers (i<sub>t+1</sub>, i<sub>t</sub>], so the cells read cover (i₁, i₀], (i₂, i₁], … down to (0, i<sub>last</sub>]: consecutive, disjoint, and together exactly (0, i]. The loop stops when all bits are cleared, after one step per 1 bit of i.</p>
<p><b>Point update.</b> The cells that must change are those whose block contains p. Starting at j = p (which covers p), the step j → j + lowbit(j) lands on the next cell that covers p, and skips only cells that do not (the argument is in Go deeper). So the loop changes every covering cell once and nothing else, and the invariant <code>tree[i] = Σ block(i)</code> holds again afterwards.</p>
<p><b>Counting walk</b> (loop invariant). <i>Initialisation:</i> before the first element the tree is all zeros, the ranks of no elements. <i>Maintenance:</i> at element j the tree holds the ranks of the j elements before it, so <code>prefix(rank[j])</code> counts those with value ≤ a[j], and j minus that counts those strictly greater; ranks preserve order and give equal values equal ranks, so this is exactly the number of earlier, strictly larger values. Adding rank[j] afterwards makes the tree hold the first j + 1 elements. <i>Termination:</i> every pair i &lt; j is examined once, at its later element j, so the sum of the counts is the number of inversions.</p>`,
  cost: `<p><b>Each operation.</b> A prefix query does one iteration per 1 bit of i, an update one per step of its lowest bit, so each is at most ⌊log₂ n⌋ + 1 iterations: 17 for n = 10⁵, 18 for 2·10⁵, each an array access and an addition. A range sum is two prefix queries.</p>
<p><b>Build.</b> n calls of <code>add</code> cost O(n log n); the linear build (each cell added once into its parent i + lowbit(i)) costs O(n).</p>
<p><b>Counting with compression.</b> <code>clone</code> O(n), <code>Arrays.sort</code> on an <code>int[]</code> O(n log n), one dedupe pass O(n), n binary searches O(log m) each, then n queries and n updates of O(log m): O(n log n) in all, about 3.4·10⁶ tree steps for n = 10⁵. <b>Space:</b> the tree has m + 1 ≤ n + 1 cells (4 bytes each as <code>int</code>, 8 as <code>long</code>) plus the sorted copy: O(n). A segment tree for the same job needs 2n to 4n cells.</p>`,
  template: {
    file: "practice/templates/m24-l2.java",
    varies: `<p>What varies between problems: the <b>index base</b> (judge-style positions are already 1-based; a 0-based array calls <code>add(tree, i + 1, d)</code>); <b>what you store</b> (values for range sums, counts of ranks for counting, a running maximum for DP over values); the <b>walk direction and query side</b> (earlier or later, smaller or larger, strict or not); whether you need <b>compression</b> (values above about 10⁶ or negative); and the <b>types</b> (<code>long</code> cells for sums of values up to 10⁹, a <code>long</code> total for pair counts).</p>`
  },
  trace: {
    widget: "range", engine: "fenwick",
    input: { nums: [2, 7, 1, 8, 2, 8, 1, 8, 2, 8], queries: [["sum", 6], ["add", 4, 5], ["sum", 9], ["sum", 3]] },
    intro: `<p>Tickets at ten stations. The visualiser's methods take 0-based indices and start with <code>i++</code>, so <code>sum(6)</code> means stations 0 to 6 and begins at cell 7. Before each step, predict the next cell from the binary of the current one: clear the lowest 1 bit for a sum, add it for an update. Watch how few cells each operation touches.</p>`,
    second: { input: { nums: [1, 2, 3, 4, 5, 6], queries: [["add", 0, 10], ["sum", 4], ["sum", 5]] },
      columns: ["op", "i", "lowbit"],
      intro: `<p>Now by hand, without the visualiser: one row per cell touched, with the operation, the 1-based cell index i and its lowest set bit. Remember the <code>i++</code> at the start of each method. Check: the update touches three cells, each sum reads two, and the two sums are 25 and 31.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Count the inversions of an array whose values are already ranks 1..m",
    lines: [
      { code: "long[] tree = new long[m + 1];", indent: 0 },
      { code: "long count = 0;", indent: 0 },
      { code: "for (int j = 0; j < n; j++) {", indent: 0 },
      { code: "long atMost = 0;", indent: 1 },
      { code: "for (int i = rank[j]; i > 0; i -= i & -i) atMost += tree[i];", indent: 1 },
      { code: "count += j - atMost;", indent: 1 },
      { code: "for (int i = rank[j]; i < tree.length; i += i & -i) tree[i]++;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return count;", indent: 0 }
    ],
    distractors: [
      { code: "int count = 0;", indent: 0, defect: "overflow", why: "A decreasing array of 10⁵ values has 4 999 950 000 inversions, which wraps an int to 704 982 704 (InversionOverflow.java)." },
      { code: "for (int i = rank[j] - 1; i > 0; i -= i & -i) atMost += tree[i];", indent: 1, defect: "off-by-one", why: "This counts only strictly smaller values, so earlier equal values are treated as larger and counted as inversions." },
      { code: "for (int i = rank[j]; i > 0; i += i & -i) atMost += tree[i];", indent: 1, defect: "invariant", why: "A query must clear the lowest bit and move down; adding it climbs to cells that do not tile the prefix and runs past the end of the array." }
    ]
  },
  ladder: {
    warmup: ["P1649"],
    core: ["P0315", "P0493"],
    stretch: ["P0327"],
    disguised: ["ATDPQ"],
    deeper: [
      { title: "CSES 1144 Salary Queries (counts by value with updates, compressed offline)", url: "https://cses.fi/problemset/task/1144" },
      { title: "CSES 1749 List Removals (the k-th remaining element with a Fenwick walk)", url: "https://cses.fi/problemset/task/1749" },
      { title: "CSES 2169 Nested Ranges Count (sorting plus counting with a tree)", url: "https://cses.fi/problemset/task/2169" }
    ]
  },
  bugs: [{ ref: "P0315#w1" }, { ref: "P0315#w2" }, { ref: "P0315#w3" }],
  whatIf: [
    { q: "What if the values are up to 10⁹, or negative?", a: "Compress them: sort a copy, remove duplicates, rank = binarySearch + 1. Only the order matters for counting, and the tree then has at most n + 1 cells. Indexing by the raw value would need 10⁹ cells." },
    { q: "What if the elements arrive as a stream and must be answered one by one?", a: "The left-to-right walk already answers each element on arrival. Compression needs every value in advance, so either the value range must be small and known (index by value) or you need an ordered structure with ranks, such as a balanced BST that stores subtree sizes." },
    { q: "What if the question counts pairs i < j with a[i] > 2·a[j]?", a: "The tree still holds the values passed, but the query bound is 2·a[j], which may not be one of the values: compute it as a long, find with binary search how many distinct values are at most it, and ask the tree for those above (Reverse Pairs, 493)." },
    { q: "What if updates and queries are on range minimums instead of sums?", a: "A Fenwick tree cannot subtract minimums, so ranges [l, r] are out of reach; use a segment tree. Only prefix minimums with values that only decrease (or prefix maximums that only grow) still work." }
  ],
  contrast: {
    pattern: "divide-conquer",
    text: `<p><b>Fenwick tree or merge sort with counting?</b> Both count inversions and "smaller after self" in O(n log n). Merge sort needs no compression and no extra tree, but it works on the whole array at once and has to carry the original indices through every merge to report per-element answers. The Fenwick walk processes elements one at a time, so it extends to streams, to point updates between queries, and to sums of values instead of counts. Cue: a fixed array and only a total count, either works; elements arriving or changing over time, or per-element answers, the Fenwick tree is simpler. A prefix-sum array is the third look-alike, and the cue there is simply whether anything changes.</p>`
  }
};
