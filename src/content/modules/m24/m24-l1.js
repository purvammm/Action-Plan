// Lesson 24.1 · Choosing a structure: static versus dynamic data, prefix sums, the sparse table,
// and the decision table for the rest of module 24. Outputs were recorded with Java 21.0.13 from
// the files in practice/examples/m24-l1/. The trace inputs were checked with the
// range/sparse-table engine.
const DELAYS = [4, 0, 12, 7, 3, 18, 5, 9, 2, 6];
const X = i => 60 + 52 * i;

export default {
  id: "m24-l1",
  minutes: 60,
  label: "High priority",
  prereqs: ["m05-l4", "m03-l2", "m02-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some questions about ranges are asked of data that never changes, and others of data that keeps changing. When nothing changes, you can do all the work once, before the first question: a prefix array turns any total into one subtraction, and a sparse table turns any minimum or maximum into two lookups. When values change between questions, those tables go stale after every change, and you need a structure that updates cheaply, which is what the rest of this module builds. This lesson is about telling the cases apart and choosing the simplest structure that fits.</p>`,
  analogy: {
    text: `<p>A printed fare chart against the live departure board at Ahmedabad station. The fare chart is worked out once a year and printed: reading it costs nothing, because all the arithmetic was done in advance. The departure board changes every minute, so nobody prints it; it is kept up to date one change at a time. Static data gets the printed chart. Dynamic data needs the board.</p>`,
    limit: `<p>A printed chart is thrown away and reprinted when fares change, which is exactly the O(n) or O(n log n) rebuild that a Fenwick or segment tree avoids by updating only the few entries a change touches.</p>`
  },
  how: `<p><b>Two questions decide the structure.</b> First: does the array change between queries? If it never does, the data is <i>static</i>, and anything can be precomputed. If updates and queries are mixed, the data is <i>dynamic</i>. A third case sits in between: when every update and every query is known before you answer anything, the problem is <i>offline</i>, and you may process them in whatever order is convenient (lesson 24.4). Second: what is the operation? A sum (or a count, or an xor) can be <i>undone</i>: the sum of a range is a larger sum minus a smaller one. A minimum cannot be undone, but it is <i>idempotent</i>: min(x, x) = x, so counting a value twice does no harm. Maximum, gcd, bitwise AND and OR are idempotent too.</p>
<p><b>Static sums: prefix sums.</b> You know them from lesson 5.4: <code>prefix[i]</code> is the sum of the first i values, and the inclusive range <code>[l, r]</code> is <code>prefix[r + 1] − prefix[l]</code>. O(n) to build, O(1) per query. It works because subtraction removes the part before l. There is no such subtraction for a minimum: knowing the minimum of the first 9 values and of the first 3 says nothing about values 3 to 8.</p>
<p><b>Static minimums: the sparse table.</b> Store the minimum of every block whose length is a power of two. Row 0 is the array itself. Row k holds <code>table[k][i]</code>, the minimum of the 2<sup>k</sup> values starting at i, for every start where the block fits, and it is built from row k − 1 because a block of length 2<sup>k</sup> is two blocks of length 2<sup>k − 1</sup>: <code>table[k][i] = min(table[k − 1][i], table[k − 1][i + 2<sup>k − 1</sup>])</code>. There are ⌊log₂ n⌋ + 1 rows, computed in Java as <code>32 - Integer.numberOfLeadingZeros(n)</code>.</p>
<p><b>A query with two overlapping blocks.</b> For <code>[l, r]</code> of length L = r − l + 1, take the largest k with 2<sup>k</sup> ≤ L, which is <code>31 - Integer.numberOfLeadingZeros(L)</code>, exact integer arithmetic with no logarithm. The block of length 2<sup>k</sup> that starts at l and the one that ends at r (it starts at <code>r - (1 &lt;&lt; k) + 1</code>) both lie inside the range, and because 2<sup>k + 1</sup> &gt; L they leave no gap. Their minimums give the answer in O(1). They usually overlap, which is harmless for a minimum and wrong for a sum: in the worked example, the two blocks for stations 2 to 6 add up to 73 minutes of delay, while the true total is 45.</p>
<p><b>Why updates break both tables.</b> Changing one value changes every later prefix, so a prefix array needs O(n) work per update. In a sparse table, a change at position i affects <code>table[k][j]</code> for every start j from i − 2<sup>k</sup> + 1 to i, up to 2<sup>k</sup> cells on row k and about 2n cells in total. With 10⁵ updates on 2·10⁵ values either way is 10¹⁰ steps. That is the job of the dynamic structures: a Fenwick tree (24.2) and a segment tree (24.3) change O(log n) entries per update and still answer in O(log n).</p>
<p><b>The decision table for this module.</b> Read the operations from the statement, then the sizes:</p>
<table>
<thead><tr><th>Data and operations</th><th>Structure</th><th>Build</th><th>Update</th><th>Query</th><th>Lesson</th></tr></thead>
<tbody>
<tr><td>Static; range sums, counts, xor</td><td>Prefix sums</td><td>O(n)</td><td>rebuild, O(n)</td><td>O(1)</td><td>5.4, 24.1</td></tr>
<tr><td>Static; range min, max, gcd, AND, OR</td><td>Sparse table</td><td>O(n log n)</td><td>rebuild, O(n log n)</td><td>O(1)</td><td>24.1</td></tr>
<tr><td>Range adds first, every read afterwards</td><td>Difference array</td><td>O(n)</td><td>O(1) each</td><td>one O(n) pass, then O(1)</td><td>5.4</td></tr>
<tr><td>Point updates; prefix or range sums, counts by value</td><td>Fenwick tree</td><td>O(n)</td><td>O(log n)</td><td>O(log n)</td><td>24.2</td></tr>
<tr><td>Point updates; range min, max, gcd or a custom merge</td><td>Segment tree</td><td>O(n)</td><td>O(log n)</td><td>O(log n)</td><td>24.3</td></tr>
<tr><td>Range adds; single positions read</td><td>Fenwick tree over the difference array</td><td>O(n)</td><td>O(log n)</td><td>O(log n)</td><td>24.4</td></tr>
<tr><td>Range adds or assignments; range sums or minimums</td><td>Segment tree with lazy propagation</td><td>O(n)</td><td>O(log n)</td><td>O(log n)</td><td>24.4</td></tr>
<tr><td>Values up to 10⁹, or every query known in advance</td><td>Coordinate compression; offline order</td><td>O(n log n) sort</td><td>-</td><td>-</td><td>24.2, 24.4</td></tr>
</tbody>
</table>
<p><b>Simplest first.</b> If two rows fit, pick the one with less code and fewer ways to go wrong: prefix sums before a Fenwick tree, a Fenwick tree before a segment tree, a plain segment tree before a lazy one. Interviewers reward the reason for the choice as much as the code.</p>`,
  diagrams: [
    {
      id: "two-blocks", title: "Two overlapping blocks cover a range",
      alt: "The ten delays 4, 0, 12, 7, 3, 18, 5, 9, 2, 6 at stations 0 to 9. The query covers stations 2 to 6, length 5. The largest power of two not above 5 is 4, so k is 2. The block of length 4 that starts at station 2 covers stations 2 to 5, and the block of length 4 that ends at station 6 covers stations 3 to 6. Together they cover 2 to 6 exactly, and stations 3 to 5 lie in both. For the worst delay the overlap does no harm: the maximum of the two blocks is 18. For a total, stations 3 to 5 would be counted twice: 73 instead of 45.",
      svg: `<svg viewBox="0 0 600 236" xmlns="http://www.w3.org/2000/svg">
<rect class="c-hatch" x="${X(2)}" y="22" width="${X(5) + 48 - X(2)}" height="22" rx="5"/>
<text class="t-s" x="${X(2)}" y="16">block from l: stations 2..5 (max 18)</text>
${DELAYS.map((v, i) => `<rect class="${i >= 2 && i <= 6 ? "c-hl" : "c-box"}" x="${X(i)}" y="58" width="48" height="34" rx="6"/><text class="t" x="${X(i) + 24}" y="80" text-anchor="middle">${v}</text><text class="t-s" x="${X(i) + 24}" y="110" text-anchor="middle">${i}</text>`).join("")}
<rect class="c-dots" x="${X(3)}" y="120" width="${X(6) + 48 - X(3)}" height="22" rx="5"/>
<text class="t-s" x="${X(3)}" y="160">block ending at r: stations 3..6 (max 18)</text>
<text class="t-s" x="8" y="80">delay</text>
<text class="t-s" x="8" y="110">station</text>
<text class="t t-b" x="20" y="194">query [2, 6]: length 5, k = 2 because 4 &lt;= 5 &lt; 8</text>
<text class="t-s" x="20" y="216">max: max(18, 18) = 18, correct. Sum: 40 + 33 = 73, but the true total is 45 (3..5 counted twice).</text>
</svg>`
    },
    {
      id: "decision", title: "Choosing a range structure",
      alt: "A decision tree. The first question is whether the array changes between queries. If it does not, ask whether the operation can be undone, like a sum, a count or an xor: if yes, use prefix sums; if it cannot be undone but overlap is harmless, like min, max or gcd, use a sparse table. If the array changes, ask what one update changes. If it changes one position, use a Fenwick tree for sums or a segment tree for any merge. If it changes a whole range, use a Fenwick tree over the difference array when only single positions are read, or a segment tree with lazy propagation for range queries. A note says: when all updates come before all queries, a difference array is enough, and when every query is known in advance, sorting them can simplify the structure.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
<rect class="c-hl" x="170" y="8" width="300" height="36" rx="8"/>
<text class="t t-b" x="320" y="31" text-anchor="middle">Does the array change between queries?</text>
<path class="ar" d="M 240 46 L 165 82"/><text class="t-s" x="172" y="64">no</text>
<path class="ar" d="M 400 46 L 475 82"/><text class="t-s" x="452" y="64">yes</text>
<rect class="c-box" x="10" y="86" width="300" height="36" rx="8"/>
<text class="t" x="160" y="109" text-anchor="middle">Can the operation be undone?</text>
<rect class="c-box" x="330" y="86" width="300" height="36" rx="8"/>
<text class="t" x="480" y="109" text-anchor="middle">What does one update change?</text>
<path class="ar" d="M 90 124 L 75 160"/><text class="t-s" x="96" y="146">sum, count, xor</text>
<path class="ar" d="M 230 124 L 245 160"/><text class="t-s" x="250" y="146">min, max, gcd</text>
<rect class="c-ok" x="10" y="164" width="140" height="36" rx="8"/><text class="t" x="80" y="187" text-anchor="middle">prefix sums</text>
<rect class="c-ok" x="170" y="164" width="140" height="36" rx="8"/><text class="t" x="240" y="187" text-anchor="middle">sparse table</text>
<path class="ar" d="M 410 124 L 400 160"/><text class="t-s" x="416" y="146">one position</text>
<path class="ar" d="M 550 124 L 560 160"/><text class="t-s" x="566" y="146">a range</text>
<rect class="c-ok" x="330" y="164" width="140" height="54" rx="8"/><text class="t" x="400" y="186" text-anchor="middle">Fenwick (sums)</text><text class="t" x="400" y="206" text-anchor="middle">segment tree</text>
<rect class="c-ok" x="490" y="164" width="140" height="54" rx="8"/><text class="t" x="560" y="186" text-anchor="middle">Fenwick on diffs</text><text class="t" x="560" y="206" text-anchor="middle">lazy segment tree</text>
<rect class="c-mute" x="10" y="236" width="620" height="56" rx="8"/>
<text class="t-s" x="22" y="258">All range updates before all reads: a difference array and one pass, O(n + q).</text>
<text class="t-s" x="22" y="280">Every query known in advance: sort them (offline, 24.4). Huge values: compress them (24.2).</text>
</svg>`
    }
  ],
  example: {
    title: "One month of delays: totals with prefix sums, worst delays with a sparse table",
    tabs: [
      { label: "DelayBoard.java", file: "practice/examples/m24-l1/DelayBoard.java",
        output: "delays = [4, 0, 12, 7, 3, 18, 5, 9, 2, 6]\nprefix = [0, 4, 4, 16, 23, 26, 44, 49, 58, 60, 66]\nmax row 0 = [4, 0, 12, 7, 3, 18, 5, 9, 2, 6]\nmax row 1 = [4, 12, 12, 7, 18, 18, 9, 9, 6]\nmax row 2 = [12, 12, 18, 18, 18, 18, 9]\nmax row 3 = [18, 18, 18]\nstations 2..6: total 45, worst 18 (k = 2, blocks 2..5 and 3..6)\nstations 0..9: total 66, worst 18 (k = 3, blocks 0..7 and 2..9)\nstations 7..8: total 11, worst 9 (k = 1, blocks 7..8 and 7..8)\nstations 4..4: total 3, worst 3 (k = 0, blocks 4..4 and 4..4)\ntwo overlapping blocks used for a sum over 2..6: 73, but the true total is 45\nlevels 4, cells filled above row 0: 19\n" }
    ],
    note: `<p>Run it with <code>java --source 21 DelayBoard.java</code>. The month is over, so the delays are static and both structures are built once. The prefix array answers totals because sums can be subtracted; the sparse table uses <code>Math.max</code> because the board wants the worst delay. Row k has n − 2<sup>k</sup> + 1 entries, one per start whose block fits, so the ten stations need 9 + 7 + 3 = 19 cells above row 0. When the length is a power of two, as for stations 7 to 8, the block from l and the block ending at r are the same block. The last line is the reason a sparse table is not used for sums: the two blocks for 2..6 overlap on stations 3 to 5, whose 28 minutes are counted twice.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>With the delay board's sparse table (rows as printed in the worked example), a query asks for the worst delay on stations 3 to 9. What is k, and at which station does the second block start? Answer as <code>k, start</code>.</p>`,
      answer: "2, 6", accept: ["2, 6", "2,6", "2 6", "k = 2, 6", "k=2, start=6", "k = 2, start = 6"],
      explain: `<p>The length is 7, and the largest power of two not above 7 is 4 = 2<sup>2</sup>, so k = 2 (<code>31 - Integer.numberOfLeadingZeros(7)</code> is 2). The block ending at 9 starts at 9 − 4 + 1 = 6. The two blocks are 3..6 and 6..9, overlapping at station 6, and the answer is <code>max(max[2][3], max[2][6]) = max(18, 9) = 18</code>.</p>` },
    { type: "choose", q: `<p>Rail Saathi's allocation screen shows how many seats are reserved in any range of coaches of a 10⁵-coach fleet. Every booking or cancellation changes one coach, and the screen is read thousands of times a minute between those changes. Which structure fits best?</p>`,
      options: [
        { t: "A prefix-sum array, rebuilt after every booking", ok: false, why: "Each rebuild is O(n) = 10⁵ steps, and bookings arrive all the time; with 10⁵ bookings that is 10¹⁰ steps." },
        { t: "A sparse table of sums with two overlapping blocks", ok: false, why: "Overlapping blocks count some coaches twice, and the table would also need rebuilding after every booking." },
        { t: "A Fenwick tree over the coaches", ok: true, why: "A point update (one coach changes) and a range sum are both O(log n), about 17 steps each, and sums can be undone, so a Fenwick tree is enough (lesson 24.2)." },
        { t: "A difference array, read once at the end of the day", ok: false, why: "The screen must be right between bookings, not only at the end; a difference array only works when all updates come before all reads." }
      ] },
    { type: "fixbug", q: `<p>This build allocates one row too few when n is a power of two, and a query over the whole array then throws. <code>LevelsBug.java</code> prints <code>n = 8: levels needed 4, buggy formula gives 3</code> and <code>query [0, 7]: java.lang.ArrayIndexOutOfBoundsException: Index 3 out of bounds for length 3</code>. Write the corrected line.</p>`,
      code: "int levels = 31 - Integer.numberOfLeadingZeros(n);\nint[][] min = new int[levels][];",
      answer: "int levels = 32 - Integer.numberOfLeadingZeros(n);",
      accept: ["int levels = 32 - Integer.numberOfLeadingZeros(n);", "32 - Integer.numberOfLeadingZeros(n)", "int levels = 32 - Integer.numberOfLeadingZeros(n)", "levels = 32 - Integer.numberOfLeadingZeros(n);"],
      explain: `<p>Rows 0 to K are needed, where 2<sup>K</sup> is the largest power of two not above n, so there are K + 1 rows. <code>31 - Integer.numberOfLeadingZeros(n)</code> is K itself (3 for n = 8), one short: a query of length 8 needs row 3. <code>32 - Integer.numberOfLeadingZeros(n)</code> is K + 1, and the fixed run prints <code>fixed: minimum of [0, 7] = 1</code>. The same off-by-one also hides for other n whenever a query is long enough to need the top row.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m24-l1/LevelsBug.java", run: true, output: "n = 8: levels needed 4, buggy formula gives 3\nquery [0, 7]: java.lang.ArrayIndexOutOfBoundsException: Index 3 out of bounds for length 3\nfixed: minimum of [0, 7] = 1\n" }
  ],
  mistakes: [
    { mistake: `<p>Answering a range <i>sum</i> with the two overlapping blocks of a sparse table.</p>`,
      fix: `<p>The overlap is counted twice: 73 instead of 45 in the worked example. Use prefix sums for anything you can subtract. A sparse table can still sum by splitting the range into disjoint power-of-two blocks, but that is O(log n) per query and only worth it for operations that are neither invertible nor idempotent.</p>` },
    { mistake: `<p>Starting the second block at <code>r - (1 &lt;&lt; k)</code>.</p>`,
      fix: `<p>A block of length 2<sup>k</sup> that ends at r starts at <code>r - (1 &lt;&lt; k) + 1</code>. One position too early misses r itself and reads a value before l when the length is a power of two (CSES1647#w2); for a query starting at 0 it can even read index −1.</p>` },
    { mistake: `<p>Keeping a prefix array or a sparse table and rebuilding it after every update.</p>`,
      fix: `<p>Each rebuild is O(n) or O(n log n), so 10⁵ updates cost 10¹⁰ steps or more. Decide static or dynamic first; if values change between queries, use a Fenwick tree (24.2) or a segment tree (24.3).</p>` },
    { mistake: `<p>Building a Fenwick or segment tree when every update comes before every query.</p>`,
      fix: `<p>That is offline data in disguise: record the updates in a difference array, take one prefix pass, and answer every query from the final array in O(n + q), with no tree and no O(log n) factor.</p>` },
    { mistake: `<p>Filling each row with <code>i + (1 &lt;&lt; k) &lt; n</code>, or reading 1-based positions from the input without converting them.</p>`,
      fix: `<p>A block starting at i ends at i + 2<sup>k</sup> − 1, which fits exactly when <code>i + (1 &lt;&lt; k) &lt;= n</code>; with <code>&lt;</code> the last start of each row keeps Java's default 0 (CSES1647#w3). Subtract 1 from judge-style positions once, as you read them.</p>` }
  ],
  production: `<p>Static range structures are everywhere that data is written once and read many times. Analytics systems precompute aggregates for exactly this reason: a running-total column, a materialised view of daily sums, or a rollup table answers "total between two dates" with a lookup, the prefix-sum idea at database scale. Time-series tools keep several resolutions of the same data; RRDtool, for example, stores consolidated archives with MIN, MAX and AVERAGE functions, so that "the worst value this week" never rescans raw samples. Range-minimum structures sit inside string indexes: a suffix array with its LCP array answers "how long is the common prefix of these two suffixes?" as a range minimum, which full-text and genome indexes use to compare positions quickly. The engineering trade-off is memory. A sparse table over 10⁷ values has 24 rows, about 2.2·10⁸ <code>int</code>s or 900 MB, so large systems use blocks of fixed size with a small table over the block minimums instead. When the data does change, as in Rail Saathi's live seat counts, the same questions move to the dynamic structures of the next lessons.</p>`,
  deeper: `<p><b>Disjoint sparse table.</b> For an operation that is associative but neither idempotent nor invertible (a product of matrices, a string hash), precompute, for every level, the answers from each midpoint outwards. Any query then combines exactly two precomputed values, one on each side of a midpoint, in O(1), with O(n log n) memory.</p>
<p><b>Square-root decomposition.</b> Cut the array into blocks of about √n values and keep one summary per block. A query reads at most two partial blocks and the whole blocks between them, O(√n); an update rewrites one block summary. It is slower than a segment tree but handles awkward operations and is a Tier 4 topic (USACO Guide, Platinum).</p>
<p><b>Range minimum in O(n) preparation.</b> The Fischer–Heun method splits the array into blocks of about (log n)/4 values, answers in-block queries from precomputed tables of block shapes (Cartesian trees), and uses a sparse table only over the block minimums. It reaches O(n) preparation and O(1) queries, which matters in theory and in string indexes over billions of characters, almost never in interviews.</p>
<p><b>Lowest common ancestors.</b> Write the vertices of a rooted tree in the order an Euler tour visits them, with their depths. The lowest common ancestor of two vertices is the shallowest vertex between their first visits: a range minimum over the depths, answered by a sparse table in O(1) after O(n log n) preparation.</p>
<p><b>Positions instead of values.</b> To return where the minimum is, store indices in the table and compare <code>nums[a]</code> with <code>nums[b]</code>; break ties by the smaller index if the contract asks for the first occurrence.</p>`,
  interview: {
    answer: `<p>"Before picking a structure I ask two things: does the array change between queries, and can the operation be undone. Here nothing changes and the operation is a minimum, which can't be subtracted like a sum, but counting a value twice doesn't change a minimum. So I'd build a sparse table: row zero is the array, and row k stores the minimum of every block of length two to the k, made from two blocks of the row below. For a query from l to r, I take the largest power of two that fits in the length, using numberOfLeadingZeros so there's no floating point, and answer with the smaller of the block that starts at l and the block that ends at r. Those two blocks overlap, but together they cover exactly the range. The invariant is that table k i is the minimum of the block starting at i. Building is n log n time and memory, about three million cells for two hundred thousand values, and each query is constant time. If the array could change between queries, I'd switch to a segment tree, because one update would touch up to two n table cells."</p>`,
    followups: [
      { q: "Why not use the same table for range sums?", a: "The two blocks overlap, so the overlap would be counted twice. For static sums I'd use prefix sums, O(1) per query after an O(n) build. A sparse table can sum with disjoint blocks, but that is O(log n) per query." },
      { q: "What if the queries all have the same length k?", a: "Then every query is a sliding window, and a monotonic deque gives all n − k + 1 window minimums in O(n) total with O(k) memory, better than the n log n table." }
    ]
  },
  recall: {
    line: "Static: prefix sums for anything you can subtract, a sparse table for min, max and gcd; table[k][i] = min of 2^k values from i; k = 31 − numberOfLeadingZeros(len); blocks [l, l + 2^k − 1] and [r − 2^k + 1, r]; updates mean a Fenwick or segment tree.",
    cards: [
      { front: "Which two questions decide the range structure?", back: "Does the array change between queries (static, dynamic or offline)? Can the operation be undone (sum, count, xor) or is it only idempotent (min, max, gcd)?" },
      { front: "Sparse table invariant and query?", back: "table[k][i] = min(nums[i .. i + 2^k − 1]). For [l, r]: k = 31 − Integer.numberOfLeadingZeros(r − l + 1), answer min(table[k][l], table[k][r − (1 << k) + 1]); the blocks overlap but cover [l, r]." },
      { front: "Costs of a sparse table for n = 2·10⁵?", back: "18 rows; about 3.1·10⁶ cells built, O(n log n) time and memory (about 13 MB of ints); O(1) per query; an update would touch about 2n cells, so it is for static data only." },
      { front: "Java details for the row count and k?", back: "Rows: 32 − Integer.numberOfLeadingZeros(n) (31 − … is one row short when a query needs the top row). k: 31 − Integer.numberOfLeadingZeros(length). No Math.log needed." },
      { front: "All range updates come before all reads. Which structure?", back: "A difference array: diff[l] += v, diff[r + 1] −= v, then one prefix pass; O(n + q), no tree." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Sparse Table", url: "https://cp-algorithms.com/data_structures/sparse-table.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 9: Range queries", url: "https://cses.fi/book/book.pdf" },
    { title: "Java SE 21 API: Integer.numberOfLeadingZeros", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html#numberOfLeadingZeros(int)" }
  ],
  quick: [
    { type: "single", q: "An array of 2·10⁵ values never changes, and 2·10⁵ queries ask for the largest value in a range. What fits best?",
      options: [
        { t: "A sparse table with Math.max: O(n log n) once, then O(1) per query", ok: true, why: "The data is static and max is idempotent, so two overlapping blocks answer each query." },
        { t: "Prefix maximums: prefixMax[r] compared with prefixMax[l − 1]", ok: false, why: "A maximum cannot be undone: the maximum of the first r values may come from before l." },
        { t: "Scanning each range", ok: false, why: "Up to 4·10¹⁰ steps when the ranges are long." },
        { t: "A lazy segment tree", ok: false, why: "It works, but it is built for range updates; with no updates at all it is far more code for O(log n) instead of O(1)." }
      ] },
    { type: "short", q: "A sparse-table query covers 13 positions. What is k, the exponent of the block length? (a number)",
      answers: ["3"], why: "2³ = 8 ≤ 13 < 16 = 2⁴; in Java, 31 − Integer.numberOfLeadingZeros(13) = 3. The two blocks of length 8 overlap on 3 positions." },
    { type: "multi", q: "Which operations can a sparse table answer with two overlapping blocks?",
      options: [
        { t: "Minimum", ok: true, why: "min(x, x) = x, so the overlap changes nothing." },
        { t: "Greatest common divisor", ok: true, why: "gcd(x, x) = x: idempotent, like min." },
        { t: "Bitwise OR", ok: true, why: "x | x = x." },
        { t: "Sum", ok: false, why: "x + x = 2x: the overlap is counted twice. Use prefix sums." },
        { t: "Number of distinct values", ok: false, why: "Counting distinct values of two overlapping halves cannot be merged from their counts alone." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The array does not change\", \"q queries on a fixed array\", or every update given before any query",
      "Minimum, maximum, gcd, AND or OR of a range, asked up to 10⁵ to 10⁶ times: a sparse table",
      "Range sums or counts on fixed data: prefix sums",
      "n and q both up to about 2·10⁵, so scanning each range (n · q) is far too slow",
      "The statement mixes updates with queries: read the operations, then pick from the decision table"
    ],
    not: [
      "Not when values change between queries: a Fenwick tree (24.2) or a segment tree (24.3)",
      "Not for sums with two overlapping blocks: they double-count; prefix sums instead",
      "Not when every window has the same length: a monotonic deque gives all window minimums in O(n) (11.5)",
      "Not when n is so large that n log n integers do not fit in memory: blocks with a small table, or a segment tree"
    ]
  },
  idea: "Decide first whether the data changes; if it does not, precompute once: prefix sums for operations you can undo, and a table of power-of-two blocks for operations where counting a value twice does no harm.",
  invariant: "// table[k][i] == min(nums[i .. i + 2^k - 1]) for every start i whose block fits;\n// with 2^k <= r - l + 1 < 2^(k+1), [l, l + 2^k - 1] and [r - 2^k + 1, r] cover [l, r] exactly",
  correctness: `<p><b>The table</b> (induction on k). For k = 0, <code>table[0][i] = nums[i]</code>, the minimum of a block of one value. For k ≥ 1, the block <code>[i, i + 2<sup>k</sup> − 1]</code> is the union of <code>[i, i + 2<sup>k − 1</sup> − 1]</code> and <code>[i + 2<sup>k − 1</sup>, i + 2<sup>k</sup> − 1]</code>. Both halves fit in the array whenever the whole block does, so both entries of row k − 1 exist and, by the induction hypothesis, hold the minimums of the halves. The minimum of a union is the smaller of the two minimums.</p>
<p><b>A query.</b> Let L = r − l + 1 and choose k with 2<sup>k</sup> ≤ L &lt; 2<sup>k + 1</sup>. Block A = <code>[l, l + 2<sup>k</sup> − 1]</code> ends at or before r because 2<sup>k</sup> ≤ L; block B = <code>[r − 2<sup>k</sup> + 1, r]</code> starts at or after l for the same reason. So neither block leaves [l, r]. They leave no gap either: 2<sup>k + 1</sup> ≥ L + 1 gives l + 2<sup>k</sup> ≥ r − 2<sup>k</sup> + 1, so B starts no later than one position after A ends. Hence A ∪ B = [l, r], and min(min A, min B) = min [l, r]; positions in both blocks are counted twice, which cannot change a minimum. For a sum the same argument fails at the last step, because x + x ≠ x.</p>
<p><b>Prefix sums.</b> <code>prefix[r + 1]</code> is the sum of positions 0 to r and <code>prefix[l]</code> the sum of positions 0 to l − 1; their difference is exactly positions l to r.</p>`,
  cost: `<p><b>Sparse table build.</b> Row k has n − 2<sup>k</sup> + 1 cells, each one <code>Math.min</code> of two cells of row k − 1. For n = 2·10⁵ there are 18 rows (2<sup>17</sup> = 131 072 ≤ n), and rows 1 to 17 hold 17 · 200 001 − (2<sup>18</sup> − 2) = 3 137 875 cells: O(n log n) time. Memory: those cells plus row 0, about 3.3·10⁶ <code>int</code>s, roughly 13 MB, also O(n log n). Allocating each row at its exact length (<code>new int[n - (1 &lt;&lt; k) + 1]</code>) saves nothing asymptotically but makes an out-of-range start fail loudly.</p>
<p><b>Query.</b> <code>Integer.numberOfLeadingZeros</code> compiles to a single instruction on common hardware; then two array reads and one comparison: O(1). So q queries cost O(q), against O(n · q) for scanning.</p>
<p><b>Prefix sums.</b> One pass of n additions into a <code>long[]</code> of n + 1 slots: O(n) time and space; O(1) per query. <b>Updates</b>, if you tried: one change rewrites up to n prefixes, or up to 2<sup>k</sup> cells on each row k of the table (about 2n in all), so each update is O(n) either way, which is why dynamic data needs the next lessons.</p>`,
  template: {
    file: "practice/templates/m24-l1.java",
    varies: `<p>What varies between problems: the <b>operation</b> in the build and the query (<code>Math.min</code>, <code>Math.max</code>, a gcd, <code>&amp;</code>, <code>|</code>; it must be idempotent for the two-block query); the <b>element type</b> (<code>long</code> rows when values or sums pass 2³¹ − 1); the <b>indexing</b> (judge-style input is 1-based: subtract 1 once as you read); and <b>what you return</b>, the value or its position (store indices and compare the values they point to). For sums, keep the prefix array; for "all updates first", the difference array.</p>`
  },
  trace: {
    widget: "range", engine: "sparse-table",
    input: { nums: [5, 8, 3, 9, 6, 2, 7, 4], queries: [[0, 4], [3, 7], [1, 2]] },
    intro: `<p>Free seats in 8 coaches; the table answers "the tightest coach in a range". Before each step, predict the cell being filled from the two halves in the row above, then, for each query, predict k and the minimum. Watch for the query whose blocks coincide because its length is a power of two.</p>`,
    second: { input: { nums: [4, 9, 2, 7, 5, 8], queries: [[0, 1], [1, 4], [3, 5]] },
      columns: ["l", "r", "k", "answer"],
      intro: `<p>Now a second array by hand, without the visualiser. Build the rows on paper first (row 1 has 5 cells, row 2 has 3), then write one row of the table per query: l, r, the exponent k, and the minimum. Check: the three answers are 4, 2 and 5, and only one of the queries uses row 2.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete the sparse table: rows, the build loop, the half and the second block",
    code: "int n = nums.length;\nint levels = [[1]];\nint[][] table = new int[levels][];\ntable[0] = nums.clone();\nfor (int k = 1; k < levels; k++) {\n    int half = [[2]];\n    table[k] = new int[n - (1 << k) + 1];\n    for (int i = 0; [[3]]; i++)\n        table[k][i] = Math.min(table[k - 1][i], table[k - 1][i + half]);\n}\n// query [l, r]\nint k = 31 - Integer.numberOfLeadingZeros(r - l + 1);\nint second = [[4]];\nint answer = Math.min(table[k][l], table[k][second]);",
    blanks: [
      { answer: "32 - Integer.numberOfLeadingZeros(n)", options: ["32 - Integer.numberOfLeadingZeros(n)", "31 - Integer.numberOfLeadingZeros(n)", "n / 2"], why: "Rows 0 to ⌊log₂ n⌋ are needed: that is 32 − numberOfLeadingZeros(n) rows. The 31 version is one short (LevelsBug.java), and n / 2 wastes memory and leaves rows that no block fits." },
      { answer: "1 << (k - 1)", options: ["1 << (k - 1)", "1 << k", "k - 1"], why: "A block of length 2^k splits into two halves of length 2^(k−1); the right half starts 2^(k−1) after i. With 1 << k the second half would start one whole block too far." },
      { answer: "i + (1 << k) <= n", options: ["i + (1 << k) <= n", "i + (1 << k) < n", "i < n"], why: "The block [i, i + 2^k − 1] fits exactly when i + 2^k ≤ n. With < the last start of each row is never filled (CSES1647#w3); with i < n the loop reads past the end of row k − 1." },
      { answer: "r - (1 << k) + 1", options: ["r - (1 << k) + 1", "r - (1 << k)", "l + (1 << k)"], why: "The block of length 2^k that ends at r starts at r − 2^k + 1. One earlier misses r and can read before l (CSES1647#w2); l + 2^k can start after r's block and leave positions uncovered." }
    ]
  },
  ladder: {
    warmup: ["P0303"],
    core: ["CSES1647", "CSES1646"],
    stretch: ["P0304", "P1109"],
    disguised: ["P0239"],
    deeper: [
      { title: "CSES 1650 Range Xor Queries (static; xor can be undone like a sum)", url: "https://cses.fi/problemset/task/1650" },
      { title: "CSES 1649 Dynamic Range Minimum Queries (the same minimum, now with updates)", url: "https://cses.fi/problemset/task/1649" },
      { title: "CSES 1652 Forest Queries (static 2-D sums)", url: "https://cses.fi/problemset/task/1652" }
    ]
  },
  bugs: [{ ref: "CSES1647#w2" }, { ref: "CSES1647#w3" }, { ref: "CSES1647#w1" }],
  whatIf: [
    { q: "What if a few values change between queries?", a: "A change touches up to 2^k cells on row k, about 2n in all, so the table must be patched or rebuilt in O(n) per change. Use a segment tree: O(log n) per update and per minimum query (lesson 24.3, CSES 1649)." },
    { q: "What if the question asks for range sums instead of minimums?", a: "Overlapping blocks double-count. Prefix sums give O(1) per query after O(n). The sparse table can only sum with disjoint blocks, O(log n) per query." },
    { q: "What if n is 10⁷ and memory is limited to 256 MB?", a: "The table needs 24 rows, about 2.2·10⁸ ints or 900 MB. Split the array into blocks of 32 or 64 values, keep a sparse table over the block minimums only, and scan inside the two end blocks: O(n) memory and a small constant per query." },
    { q: "What if every query has the same length k?", a: "They are sliding windows: a monotonic deque gives all n − k + 1 minimums in O(n) total (lesson 11.5), with O(k) memory instead of O(n log n)." }
  ],
  contrast: {
    pattern: "prefix-sums",
    text: `<p><b>Prefix sums or a sparse table?</b> Both precompute static data so that each query is O(1). The cue that separates them is the operation. If it can be undone (a sum, a count, an xor), one subtraction of two prefixes removes the part before l, and an O(n) array is enough. If it cannot be undone but is idempotent (min, max, gcd, AND, OR), you need the power-of-two blocks, because prefix minimums cannot be "subtracted": the minimum of the first r values may lie before l. Static Range Sum Queries (CSES 1646) is prefix sums; Static Range Minimum Queries (CSES 1647) is a sparse table. If neither property holds, or the data changes, move on to a segment tree.</p>`
  }
};
