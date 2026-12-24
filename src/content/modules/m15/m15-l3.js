// Lesson 15.3 · Balance and ordered sets in practice. Outputs below come from Java 21 runs of the
// files in practice/examples/m15-l3/. The red-black material was checked against the JDK 21 source
// (java/util/TreeMap.java: the class comment, Entry, fixAfterInsertion, deleteEntry,
// EntrySetView.size, buildFromSorted) and against a real TreeMap read with TreeMapColours.java.
// RankTiming.java prints timings, so its output is quoted, not compared.

const sq = (x, y, label, cls = "c-box", w = 40) => `<rect class="${cls}" x="${x - w / 2}" y="${y - 14}" width="${w}" height="28" rx="7"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${label}</text>`;
const line = (x1, y1, x2, y2) => `<path class="ln" d="M ${x1} ${y1 + 14} L ${x2} ${y2 - 14}"/>`;
const tri = (x, y, label) => `<path class="c-mute" d="M ${x} ${y - 18} L ${x - 26} ${y + 20} L ${x + 26} ${y + 20} Z"/><text class="t" x="${x}" y="${y + 14}" text-anchor="middle">${label}</text>`;

const PATH = [1, 2, 3, 4, 5, 6, 7].map((k, i) => [k, 40 + i * 40, 30 + i * 34]);
const BAL = { 4: [490, 40], 2: [420, 120], 6: [560, 120], 1: [385, 200], 3: [455, 200], 5: [525, 200], 7: [595, 200] };
const BAL_LINKS = [[4, 2], [4, 6], [2, 1], [2, 3], [6, 5], [6, 7]];

const RB = { 5100: [300, 30, "B"], 3200: [150, 100, "R"], 7400: [450, 100, "B"], 2100: [70, 170, "B"], 4300: [230, 170, "B"], 6200: [380, 170, "R"], 8500: [520, 170, "R"], 4000: [180, 240, "R"], 4600: [280, 240, "R"] };
const RB_LINKS = [[5100, 3200], [5100, 7400], [3200, 2100], [3200, 4300], [7400, 6200], [7400, 8500], [4300, 4000], [4300, 4600]];

export default {
  id: "m15-l3",
  minutes: 60,
  label: "High priority",
  prereqs: ["m15-l1", "m15-l2", "m08-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A search tree is only as fast as it is short. Keys that arrive in order, like booking IDs, build a tree that is one long path, and every operation crawls along it. Balanced trees repair their shape after every change with rotations, small rearrangements that keep the keys in order. Java's <code>TreeMap</code> and <code>TreeSet</code> are such trees, so their calls are always O(log n). What they cannot do cheaply is count how many keys lie below a value.</p>`,
  analogy: {
    text: `<p>A hanging mobile in the concourse at Bhopal station: when one side grows heavier, you move the point where it hangs from, and it hangs level again. The pieces keep their left-to-right order; only the hanging point changes. A rotation does the same to a tree: it changes which key is on top and keeps the in-order sequence.</p>`,
    limit: `<p>A mobile balances by weight and aims to hang perfectly level. Balanced search trees balance by height and accept a small, bounded tilt (one level for AVL trees, a factor of two for red-black trees), because keeping a tree perfectly balanced after every change would cost too much.</p>`
  },
  how: `<p><b>Degenerate trees.</b> Insert keys in increasing order and each new key is larger than everything so far, so it goes right at every node: the tree is a path (the first diagram). Then search, insert and delete are O(n), and building the tree costs about n²/2 comparisons. <code>Heights.java</code> measures it: 10 000 keys in increasing order make a plain tree of height 9 999 with 49 995 000 comparisons. The same keys in random order give height 29 and an average depth of 15.2, which is fine, but you rarely control the order in which real keys arrive: IDs, timestamps and PNRs mostly increase.</p>
<p><b>Rotations.</b> A right rotation at y lifts its left child x: the shape y(x(A, B), C) becomes x(A, y(B, C)), where A, B and C are whole subtrees (the second diagram). The in-order sequence A, x, B, y, C is the same before and after, so the search-tree invariant survives. Only three links change, O(1) work, but the heights of x and y swap roles. A left rotation is the mirror image. Every balanced binary search tree is built from these two moves.</p>
<p><b>AVL trees.</b> At every node the heights of the two subtrees differ by at most one: the balance factor height(left) − height(right) is −1, 0 or +1. After an insert, walk back up the search path updating heights. At the first node whose factor reaches +2 or −2 there are four cases. Left-left (the new key went into the left child's left subtree): one right rotation. Right-right: one left rotation. Left-right: rotate the left child left, then the node right. Right-left: the mirror image. After an insert one such fix restores the subtree to the height it had before, so nothing above it changes. The visualiser below counts height in nodes (a leaf has height 1, an empty subtree 0), one more than the edge count used elsewhere in this module; the balance factors are the same either way. The fewest nodes an AVL tree of height h can have grow like the Fibonacci numbers, so the height is at most about 1.44 log₂ n. <code>Heights.java</code>: the 10 000 increasing keys give an AVL tree of height 13, the smallest possible, with 9 986 rotations, about one per insert.</p>
<p><b>Red-black trees: why <code>TreeMap</code> guarantees O(log n).</b> The JDK 21 source opens with "A Red-Black tree based NavigableMap implementation" and promises "guaranteed log(n) time cost for the containsKey, get, put and remove operations". Each <code>TreeMap.Entry</code> holds a key, a value, links to its left child, right child and parent, and a <code>boolean color</code>. The tree keeps four properties:</p>
<ol>
<li>Every node is red or black.</li>
<li>The root is black.</li>
<li>A red node has no red child.</li>
<li>Every path from a node down to a null link passes the same number of black nodes, the node's <b>black height</b>.</li>
</ol>
<p>That is all you need for the bound. Let b be the root's black height. By (4) every root-to-null path has exactly b black nodes, and by (3) no two reds are adjacent, so no path is longer than 2b nodes. A subtree of black height b holds at least 2<sup>b</sup> − 1 nodes (each child has black height at least b − 1; induct), so b ≤ log₂(n + 1) and the height is at most 2 log₂(n + 1): about 40 levels for a million keys. To keep the properties, <code>put</code> colours the new node red (<code>fixAfterInsertion</code>). If its parent is red too, then either the uncle is red, and the parent and uncle turn black, the grandparent red, and the check moves two levels up; or the uncle is black, and one or two rotations end the repair. Finally the root is coloured black. <code>remove</code> is lesson 15.1's successor copy (<code>deleteEntry</code>) followed by <code>fixAfterDeletion</code> when a black node was removed. <code>RedBlackCheck.java</code> rewrites this insertion and checks the four properties: the nine trains give the tree of the third diagram, and 1 to 10 000 in increasing order give height 23, within the bound 26.6. A red-black tree tolerates more tilt than an AVL tree, in exchange for fewer rotations per update: at most two for an insert and three for a delete.</p>
<p><b>Two other ways to stay balanced, in a sentence each.</b> A <b>treap</b> gives every key a random priority and keeps the tree a search tree by key and a heap by priority, so its shape is that of a random search tree and its expected height is O(log n) whatever the insertion order (randomisation, lesson 26.4). A <b>skip list</b> keeps the keys in a sorted linked list plus sparser "express" lists above it, promoting each key one level up with probability ½, so a search drops down the levels in O(log n) expected steps; Java's <code>ConcurrentSkipListMap</code> is one.</p>
<p><b><code>TreeMap</code> and <code>TreeSet</code> against <code>HashMap</code>.</b></p>
<table>
<thead><tr><th></th><th><code>TreeMap</code> / <code>TreeSet</code></th><th><code>HashMap</code> / <code>HashSet</code></th></tr></thead>
<tbody>
<tr><td>get, put, remove</td><td>O(log n), guaranteed</td><td>O(1) expected</td></tr>
<tr><td>Iteration order</td><td>Sorted by key</td><td>Unrelated to key order</td></tr>
<tr><td>floor, ceiling, first, last, poll, range views</td><td>Yes, O(log n)</td><td>No</td></tr>
<tr><td>Equal keys decided by</td><td><code>compareTo</code> or the comparator</td><td><code>equals</code> and <code>hashCode</code></td></tr>
<tr><td>A null key</td><td><code>NullPointerException</code> (natural ordering)</td><td>Allowed, once</td></tr>
<tr><td>Memory per entry (compressed references)</td><td>40-byte entry plus the boxed key</td><td>32-byte node plus table slots and the boxed key</td></tr>
<tr><td>10⁶ random <code>Integer</code> puts and gets (<code>RankTiming.java</code>)</td><td>1.6 to 2.1 s</td><td>0.18 to 0.27 s</td></tr>
</tbody>
</table>
<p><b>Range views.</b> <code>headMap(t)</code> holds the keys below t, <code>tailMap(t, true)</code> those from t on, and <code>subMap(a, true, b, false)</code> those in [a, b). They are <i>live views</i>, not copies: in <code>OrderedViews.java</code> a departure put into the map afterwards shows up in an existing <code>subMap</code> view. <code>descendingMap()</code> reverses the order, and <code>pollFirstEntry()</code> removes and returns the smallest entry, which makes a <code>TreeMap</code> a priority queue that can also be searched.</p>
<p><b>Rank queries <code>TreeMap</code> cannot answer.</b> "How many bookings came before minute t?" looks like <code>set.headSet(t).size()</code>, but a view's <code>size()</code> is not stored: in the JDK 21 source, <code>EntrySetView.size()</code> walks an iterator over the view and counts (caching the count until the map changes). That is O(k) for k keys below t. <code>RankTiming.java</code> ran 1 000 such queries on 10⁵ random keys in 1.5 to 2.0 s; the same answers from a Fenwick tree took under 1 ms. "Which key is k-th?" has no O(log n) method at all. Two fixes exist. An <b>order-statistic tree</b> stores every subtree's size in its node (lesson 15.2's Go deeper). Or, when all the keys are known in advance or come from a small range such as the 1 440 minutes of a day, a <b>Fenwick tree</b> indexed by each key's position among all possible keys answers "how many below t" with a prefix sum in O(log n), and an insert or removal is an update of +1 or −1 (<code>RankQueries.java</code>; lesson 24.2 builds it properly).</p>`,
  diagrams: [
    {
      id: "degenerate", title: "Sorted inserts make a path; the same keys can stand balanced",
      alt: "Left: keys 1 to 7 inserted in increasing order into a plain search tree. Each key is the right child of the one before, so the tree is a diagonal path of seven nodes with height 6, and finding 7 takes seven comparisons. Right: the same seven keys in a balanced tree: 4 at the root, 2 and 6 below it, and 1, 3, 5 and 7 as leaves. Its height is 2, so any key is found within three comparisons.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${PATH.slice(1).map(([, x, y], i) => line(PATH[i][1], PATH[i][2], x, y)).join("")}${PATH.map(([k, x, y]) => sq(x, y, k)).join("")}
${BAL_LINKS.map(([a, b]) => line(BAL[a][0], BAL[a][1], BAL[b][0], BAL[b][1])).join("")}${Object.entries(BAL).map(([k, [x, y]]) => sq(x, y, k, "c-hl")).join("")}
<text class="t-s" x="20" y="286">Inserted 1, 2, …, 7: height 6, seven comparisons to reach 7.</text>
<text class="t-s" x="370" y="250">Balanced: height 2, at most</text>
<text class="t-s" x="370" y="268">three comparisons for any key.</text>
</svg>`
    },
    {
      id: "rotation", title: "A rotation changes the shape and keeps the order",
      alt: "Left: node y with left child x and right subtree C; x has subtrees A and B. Right, after a right rotation at y: x is on top with left subtree A and right child y; y has subtrees B and C. An arrow labelled rotate right at y points from left to right, and one labelled rotate left at x points back. Below: the in-order sequence is A, x, B, y, C in both shapes.",
      svg: `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
${line(150, 40, 90, 110)}<path class="ln" d="M 150 54 L 205 92"/>${line(90, 110, 50, 180)}${line(90, 110, 130, 180)}
${sq(150, 40, "y", "c-hl")}${sq(90, 110, "x", "c-alt")}${tri(210, 110, "C")}${tri(50, 180, "A")}${tri(130, 180, "B")}
${line(480, 40, 540, 110)}<path class="ln" d="M 480 54 L 425 92"/>${line(540, 110, 500, 180)}${line(540, 110, 580, 180)}
${sq(480, 40, "x", "c-alt")}${sq(540, 110, "y", "c-hl")}${tri(420, 110, "A")}${tri(500, 180, "B")}${tri(580, 180, "C")}
<path class="ar" d="M 262 70 L 368 70"/><text class="t-s" x="315" y="60" text-anchor="middle">rotate right at y</text>
<path class="ar" d="M 368 110 L 262 110"/><text class="t-s" x="315" y="130" text-anchor="middle">rotate left at x</text>
<text class="t t-b" x="320" y="250" text-anchor="middle">In-order in both shapes: A, x, B, y, C</text>
<text class="t-s" x="320" y="270" text-anchor="middle">B moves from x's right side to y's left side; three links change.</text>
</svg>`
    },
    {
      id: "red-black", title: "The nine trains as a red-black tree, the shape TreeMap holds",
      alt: "The nine train numbers inserted in the order of lesson 15.1 into a red-black tree, the same tree a JDK 21 TreeMap builds. Black nodes: 5100 at the root, 7400, 2100 and 4300. Red nodes: 3200, 6200, 8500, 4000 and 4600. No red node has a red child. Every path from the root to a null link passes exactly two black nodes, for example 5100 and 2100 on the way to 2100's children, and 5100 and 4300 on the way to 4000's children. The height is 3.",
      svg: `<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg">
${RB_LINKS.map(([a, b]) => line(RB[a][0], RB[a][1], RB[b][0], RB[b][1])).join("")}${Object.entries(RB).map(([k, [x, y, c]]) => sq(x, y, `${k} ${c}`, c === "R" ? "c-alt" : "c-box", 84)).join("")}
<text class="t-s" x="20" y="286">B = black, R = red. No red node has a red child, and every path from the root to a null</text>
<text class="t-s" x="20" y="304">link passes two black nodes (5100 and 2100, or 5100 and 4300, or 5100 and 7400): black height 2.</text>
</svg>`
    }
  ],
  example: {
    title: "What balance buys, and what TreeMap answers",
    tabs: [
      { label: "Heights.java", file: "practice/examples/m15-l3/Heights.java",
        output: "n = 10000 keys\nplain tree, increasing order: height  9999, average depth  4999.5, 49,995,000 comparisons\nAVL tree,   increasing order: height    13, average depth    11.4, 123,617 comparisons, 9,986 rotations\nplain tree, random     order: height    29, average depth    15.2, 152,399 comparisons\nAVL tree,   random     order: height    15, average depth    11.7, 121,588 comparisons, 6,941 rotations\nlog2 n = 13.3; AVL bound 1.44 log2 n = 19.1; red-black bound 2 log2(n + 1) = 26.6\n" },
      { label: "RedBlackCheck.java", file: "practice/examples/m15-l3/RedBlackCheck.java",
        output: "nine trains: 5100B(3200R(2100B, 4300B(4000R, 4600R)), 7400B(6200R, 8500R))\n  root black: true, black height 2, height 3\n1..15 in increasing order: black height 3, height 5 (bound 2 log2(n + 1) = 8.0), 9 rotations, 8 recolourings\n  4B(2B(1B, 3B), 8R(6B(5B, 7B), 10B(9B, 12R(11B, 14B(13R, 15R)))))\n1..10000 in increasing order: black height 12, height 23 (bound 2 log2(n + 1) = 26.6), 9976 rotations, 9971 recolourings\n" },
      { label: "OrderedViews.java", file: "practice/examples/m15-l3/OrderedViews.java",
        output: "all, in order:       [05:30, 06:50, 08:45, 10:00, 10:15, 11:40, 14:05, 15:10, 16:55, 18:50]\nfirst and last:      05:30 train 4012, 18:50 train 2950\nheadMap(10:00):      [05:30, 06:50, 08:45]\nsubMap(10:00, 15:00): [10:00, 10:15, 11:40, 14:05]\ntailMap(15:00):      [15:10, 16:55, 18:50]\nafter put(12:30), the same subMap view: [10:00, 10:15, 11:40, 12:30, 14:05]\ndescendingMap():     [18:50, 16:55, 15:10, 14:05, 12:30, 11:40, 10:15, 10:00, 08:45, 06:50, 05:30]\npollFirstEntry():    05:30 train 4012; the first key is now 06:50\nHashMap keys: [nagpur, pune, surat, agra, jhansi, indore, bhopal, itarsi]\nTreeMap keys: [agra, bhopal, indore, itarsi, jhansi, nagpur, pune, surat]\nHashMap.put(null, -1) works: get(null) = -1\nTreeMap.put(null, -1) throws NullPointerException: a null key cannot be compared\n" },
      { label: "RankQueries.java", file: "practice/examples/m15-l3/RankQueries.java",
        output: "after 5 bookings:\n  before 10:00: headSet(t).size() = 2, Fenwick prefix(3) = 2\n  before 05:31: headSet(t).size() = 1, Fenwick prefix(1) = 1\n  before 20:00: headSet(t).size() = 5, Fenwick prefix(10) = 5\n  before 05:30: headSet(t).size() = 0, Fenwick prefix(0) = 0\nafter 10 bookings:\n  before 10:00: headSet(t).size() = 3, Fenwick prefix(3) = 3\n  before 05:31: headSet(t).size() = 1, Fenwick prefix(1) = 1\n  before 20:00: headSet(t).size() = 10, Fenwick prefix(10) = 10\n  before 05:30: headSet(t).size() = 0, Fenwick prefix(0) = 0\n" }
    ],
    note: `<p>Run each with <code>java --source 21 File.java</code>. <b>Heights</b> inserts the same 10 000 keys four ways: the plain tree degenerates on increasing keys and does about n²/2 comparisons, while the AVL tree stays within its bound for both orders at the price of roughly one O(1) rotation per insert. <b>RedBlackCheck</b> is TreeMap's insertion rewritten so that the colours can be printed (B and R); it also checks the four properties. <b>OrderedViews</b> keeps one day of departures from Bhopal in a <code>TreeMap</code> keyed by the minute after midnight: notice that the <code>subMap</code> view made before the <code>put</code> of 12:30 shows the new key, and that the <code>HashMap</code> lists the same station names in an order that has nothing to do with the alphabet. <b>RankQueries</b> answers "how many bookings before t?" twice: with <code>headSet(t).size()</code>, which counts by iterating, and with a Fenwick tree over the 10 booking times compressed to positions 1 to 10, where <code>prefix(i)</code> counts the bookings at positions 1 to i.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Insert 40, 20, 60, 10, 30 and then 25 into an empty AVL tree. Which key is at the root after the last insert?</p>`,
      answer: "30", accept: ["30"],
      explain: `<p>The first five inserts need no rotation: 40(20(10, 30), 60). 25 goes left at 40, right at 20 and left at 30. On the way back up, 30 has factor +1, 20 has −1 (left height 1, right height 2) and 40 has +2: the new key went into the left child's <i>right</i> side, the left-right case. So 20 is rotated left (30 comes up), then 40 is rotated right, and 30 ends at the root: 30(20(10, 25), 40(-, 60)). <code>AvlRotations.java</code> prints <code>insert 25: [left rotation at 20] [right rotation at 40] 30(20(10, 25), 40(-, 60))</code>. A single right rotation at 40 would leave 20 on top with a right side two taller.</p>` },
    { type: "predict", q: `<p><code>ComparatorTrap.java</code> adds four trains to <code>new TreeSet&lt;&gt;(Comparator.comparingInt(Train::fare))</code>: 4012 at ₹450, 2210 at ₹380, 6105 at ₹450 and 1301 at ₹520. What does <code>size()</code> return?</p>`,
      answer: "3", accept: ["3", "three"],
      explain: `<p>A <code>TreeSet</code> decides equality with its comparator, not with <code>equals</code>. 6105 compares equal to 4012 (both ₹450), so <code>add</code> treats it as already present and returns <code>false</code>. The program prints <code>by fare only:      size 3</code>, and with <code>.thenComparingInt(Train::number)</code> as a tie-breaker <code>size 4</code>. A <code>TreeMap</code> with that comparator likewise keeps one entry per fare.</p>` },
    { type: "choose", q: `<p>Bookings for one train keep arriving all day, each at a whole minute from 0 to 1 439, and the seat-release service must answer "how many bookings came before minute t?" 10⁵ times in between. Which structure answers each query and each new booking in O(log n) or better?</p>`,
      options: [
        { t: "A Fenwick tree indexed by minute: add 1 at a booking's minute, and a prefix sum up to t − 1 per query", ok: true, why: "The minutes form a small, known range, so no compression is even needed: 1 440 positions, O(log 1440) per update and per query (lesson 24.2)." },
        { t: "A TreeSet<Integer> of booking minutes and headSet(t).size()", ok: false, why: "The view's size() iterates over the view, O(k); RankTiming.java needed 1.5 to 2.0 s for 1 000 such counts on 10⁵ keys. A set also cannot hold two bookings at the same minute." },
        { t: "A HashMap from minute to count, adding up the counts of the minutes below t", ok: false, why: "Each query walks up to 1 440 minutes or all the entries: O(range) per query, and the map's order is no help." },
        { t: "A sorted ArrayList with binary search", ok: false, why: "Queries are O(log n), but each new booking must be inserted in place, which shifts up to n elements: O(n) per booking." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m15-l3/AvlRotations.java", run: true, output: "insert 40: 40\ninsert 20: 40(20, -)\ninsert 60: 40(20, 60)\ninsert 10: 40(20(10, -), 60)\ninsert 30: 40(20(10, 30), 60)\ninsert 25: [left rotation at 20] [right rotation at 40] 30(20(10, 25), 40(-, 60))\n" },
    { file: "practice/examples/m15-l3/ComparatorTrap.java", run: true, output: "by fare only:      size 3 [Train[number=2210, fare=380], Train[number=4012, fare=450], Train[number=1301, fare=520]]\nfare, then number: size 4 [Train[number=2210, fare=380], Train[number=4012, fare=450], Train[number=6105, fare=450], Train[number=1301, fare=520]]\n" },
    { file: "practice/examples/m15-l3/RankTiming.java", run: true },
    { file: "practice/examples/m15-l3/TreeMapColours.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Treating <code>headMap(t).size()</code> or <code>subMap(a, b).size()</code> as O(1).</p>`, fix: `<p>A view's size is counted by iterating it, O(k). For many rank queries use a Fenwick tree over compressed values (lesson 24.2), or store subtree sizes in your own tree.</p>` },
    { mistake: `<p>A comparator that calls two different objects equal, such as trains compared by fare only.</p>`, fix: `<p><code>TreeSet</code> and <code>TreeMap</code> decide "equal" with the comparator, so the second train with the same fare is silently not added. Break ties with a unique field: <code>Comparator.comparingInt(Train::fare).thenComparingInt(Train::number)</code>.</p>` },
    { mistake: `<p>Assigning the result of <code>floor</code>, <code>ceiling</code>, <code>firstEntry</code> or <code>pollFirst</code> straight to an <code>int</code>.</p>`, fix: `<p>These return <code>null</code> when no key qualifies, and unboxing <code>null</code> throws <code>NullPointerException</code> (RS13#w1). Keep an <code>Integer</code> or the entry, test for <code>null</code>, then use it. (<code>firstKey</code> and <code>lastKey</code> throw <code>NoSuchElementException</code> on an empty map instead.)</p>` },
    { mistake: `<p>Changing a field that the comparator reads while the object is inside a <code>TreeSet</code> or a <code>TreeMap</code> key.</p>`, fix: `<p>The object stays where it was put, now out of order, and later searches walk past it. Remove it, change it, and insert it again; or make keys immutable, for example records.</p>` },
    { mistake: `<p>Writing your own unbalanced search tree for keys that may arrive sorted, such as booking IDs.</p>`, fix: `<p>It degenerates into a path: 9 999 levels and about 5·10⁷ comparisons for 10 000 increasing keys in <code>Heights.java</code>. Use <code>TreeMap</code>, or balance the tree yourself (AVL or red-black).</p>` }
  ],
  production: `<p><b>Red-black trees</b> are the default ordered map in standard libraries: Java's <code>TreeMap</code> and <code>TreeSet</code>, and the GNU C++ library's <code>std::map</code> and <code>std::set</code>. The Linux kernel's documentation of its CFS scheduler describes runnable tasks kept in a time-ordered red-black tree, so picking the next task is a look at the leftmost node. <code>TreeMap</code> is not synchronised; for many threads Java offers <code>ConcurrentSkipListMap</code>, a skip list with the same <code>NavigableMap</code> methods.</p>
<p><b>Skip lists</b> run inside storage systems as well: Redis keeps sorted sets (leaderboards, rate-limit windows) in a skip list together with a hash table, and its links also record how many elements they jump over, which is how <code>ZRANK</code> answers a rank query in O(log n); RocksDB's default memtable, the in-memory buffer of recent writes, is a skip list. <b>Databases</b> use B-trees, which are balanced by construction: nodes split and merge so that every leaf is at the same depth, and auto-increment primary keys, the worst case for a plain search tree, are their everyday diet.</p>
<p><b>Choosing.</b> Use <code>HashMap</code> unless a question involves order between keys, and then <code>TreeMap</code>; measured on the course machine it is about eight times slower for plain puts and gets (<code>RankTiming.java</code>). When a question needs ranks, reach for a Fenwick tree or an order-statistic tree. In Rail Saathi, the coach seat map of this lesson's first problem, a departure board ordered by time and the fare history of lesson 8.6 are all ordered sets that change all day.</p>`,
  deeper: `<p><b>AVL or red-black?</b> An AVL tree's height is at most about 1.44 log₂ n against 2 log₂(n + 1) for red-black, so its searches are slightly shorter. A red-black insert does at most two rotations and a delete at most three, while an AVL delete may rotate at every level on the way up, and recolouring is O(1) amortised. That is why general-purpose libraries pick red-black trees for mixed workloads. Both are O(log n) for everything.</p>
<p><b>Red-black trees are 2-3-4 trees in disguise.</b> Glue every red node to its black parent and you get a tree whose nodes hold one to three keys and whose leaves are all at the same depth, the black height. Rotations and recolourings are that tree's node splits written in binary-tree form. Sedgewick's left-leaning red-black trees restrict the shape further, so that they correspond one to one with 2-3 trees, which makes the code short (see the algs4 reference).</p>
<p><b>The real <code>TreeMap</code> has the same colours.</b> <code>TreeMapColours.java</code> reads a real <code>TreeMap</code>'s private fields with reflection, so it must be run as <code>java --add-opens java.base/java.util=ALL-UNNAMED --source 21 TreeMapColours.java</code>. On JDK 21 it prints <code>nine trains: 5100B(3200R(2100B, 4300B(4000R, 4600R)), 7400B(6200R, 8500R))</code> and <code>1..10000 in increasing order: height 23</code>, the same as <code>RedBlackCheck.java</code>. Without the flag it stops with an <code>InaccessibleObjectException</code>, which is the module system doing its job.</p>
<p><b>Building from sorted data in linear time.</b> <code>new TreeMap&lt;&gt;(sortedMap)</code>, and <code>putAll</code> of a sorted map into an empty <code>TreeMap</code> with the same comparator, call <code>buildFromSorted</code>, which the source calls a "Linear time tree building algorithm from sorted data": "The root is the middlemost element", lesson 15.2's build, with every level black except the deepest, incomplete one, which is red. That is O(n) instead of n separate O(log n) puts.</p>
<p><b>Order statistics on a balanced tree.</b> Store each subtree's size; a rotation changes only the sizes of the two rotated nodes, which are recomputed from their children in O(1). Then rank and select are O(log n) on top of the usual operations. C++ competitive programmers get this from the GNU policy-based <code>tree</code> with <code>tree_order_statistics_node_update</code>; Java programmers usually reach for a Fenwick tree over compressed values instead.</p>`,
  interview: {
    answer: `<p>"A plain search tree costs O(h), and when keys arrive sorted, like IDs or timestamps, h becomes n. Balanced trees keep h at O(log n) by repairing the shape after every update with rotations, which change which node is on top without changing the in-order sequence, so the order is never broken. An AVL tree keeps the two subtree heights of every node within one; after an insert, one single or double rotation at the lowest unbalanced node fixes it, and the height stays under about 1.44 log n. Java's TreeMap is a red-black tree: every node is red or black, a red node never has a red child, and every path down to a null has the same number of black nodes. Those two rules mean the longest path is at most twice the shortest, which caps the height at 2 log of n plus one, so get, put, remove, floor, ceiling, first and last are all O(log n), guaranteed. Against HashMap that's slower, about eight times for plain puts and gets in my measurement, but it keeps order. What it can't do is rank: headMap of x dot size iterates the view, so it's O(k). For 'how many keys below x' I'd use a Fenwick tree over compressed values, or a tree that stores subtree sizes."</p>`,
    followups: [
      { q: "AVL or red-black, and why does Java use red-black?", a: "AVL is more strictly balanced, at most about 1.44 log n against 2 log n, so lookups are a little shorter. Red-black does fewer rotations per update, at most two for an insert and three for a delete, while an AVL delete can rotate on every level. For a general-purpose map with mixed reads and writes, red-black is the usual choice, and both are O(log n)." },
      { q: "How would you get the k-th smallest key in O(log n) in Java?", a: "Not with TreeMap, which keeps no subtree sizes; walking k entries is O(k). If the keys are known in advance, compress them to positions, keep a Fenwick tree of counts, and find the k-th by binary lifting on it. Otherwise write an augmented balanced tree that stores sizes, or use a skip list with spans, as Redis does for ZRANK." }
    ]
  },
  recall: {
    line: "Sorted inserts make a plain BST a path (O(n) per call). Rotations change the shape and keep the in-order. AVL: every balance factor −1, 0 or +1, height ≤ 1.44 log₂ n. Red-black (TreeMap): no red–red, equal black heights, height ≤ 2 log₂(n + 1). TreeMap: O(log n) and ordered views, but no rank: headMap(x).size() is O(k); use a Fenwick tree over compressed values.",
    cards: [
      { front: "Which statement cues point to TreeMap or TreeSet rather than HashMap?", back: "Order questions on data that changes: floor or ceiling, first or last, next or previous, everything in a range, sorted iteration, removing the smallest; or a guaranteed O(log n) per call when keys may arrive sorted." },
      { front: "Name the four red-black properties and the height bound they give.", back: "Every node red or black; the root black; no red node with a red child; the same number of black nodes on every path down to a null. Height ≤ 2 log₂(n + 1)." },
      { front: "What does an AVL tree keep, and how does an insert restore it?", back: "Every node's balance factor height(left) − height(right) is −1, 0 or +1. After an insert, the lowest node at ±2 gets one single rotation (left-left, right-right) or a double one (left-right, right-left). Height ≤ about 1.44 log₂ n." },
      { front: "What does headMap(x).size() cost on a TreeMap, and what answers rank queries instead?", back: "O(k): the view's size is counted by iterating it. Use a Fenwick tree over compressed values, O(log n) per query and update, or a tree that stores subtree sizes." },
      { front: "Java pitfall: a TreeSet of trains with a comparator on fare only?", back: "Two different trains with the same fare compare as equal, so the second is silently not added. Break ties with a unique field: thenComparingInt(Train::number)." }
    ]
  },
  references: [
    { title: "Java SE 21 API: TreeMap (a red-black tree with guaranteed log(n) operations)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 3.3 Balanced Search Trees", url: "https://algs4.cs.princeton.edu/33balanced/" },
    { title: "Java SE 21 API: ConcurrentSkipListMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ConcurrentSkipListMap.html" }
  ],
  quick: [
    { type: "single", q: "Keys 1 to 7 are inserted in increasing order into a plain search tree and, separately, into an AVL tree. What are the two heights, counted in edges?",
      options: [
        { t: "6 and 2", ok: true, why: "The plain tree is a path of seven nodes. The AVL rotations end with 4(2(1, 3), 6(5, 7)), a perfect tree of three levels." },
        { t: "6 and 3", ok: false, why: "Seven keys fit in a perfect tree of height 2, and AVL insertion of 1 to 7 reaches exactly that shape." },
        { t: "2 and 2", ok: false, why: "The plain tree never rebalances: increasing keys always go right." },
        { t: "3 and 2", ok: false, why: "A path of seven nodes has height 6, not 3." }
      ] },
    { type: "short", q: "What is the largest height that the red-black bound 2 log₂(n + 1) allows for a tree of 15 keys?",
      answers: ["8"], why: "2 log₂(16) = 2 × 4 = 8. RedBlackCheck.java reaches height 5 for 1 to 15 inserted in increasing order, well inside the bound." },
    { type: "single", q: "Which of these questions does a TreeMap<Integer, String> answer in O(log n)?",
      options: [
        { t: "The largest key that is at most x (floorKey)", ok: true, why: "One walk from the root of a tree whose height is at most 2 log₂(n + 1)." },
        { t: "How many keys are below x (headMap(x).size())", ok: false, why: "The view's size is counted by iterating over it: O(k)." },
        { t: "The k-th smallest key", ok: false, why: "TreeMap keeps no subtree sizes, so the only way is to iterate k entries." },
        { t: "Whether some value, not key, equals v (containsValue)", ok: false, why: "Values are not ordered in the tree, so containsValue scans every entry: O(n)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Keys are inserted and removed between queries, and the queries are about order: floor or ceiling, first or last, next or previous, a range, sorted output",
      "A worst-case O(log n) per operation is required, or keys may arrive sorted (IDs, timestamps), which would ruin a plain search tree",
      "A changing collection needs its minimum and maximum, or the neighbours of a new value (TreeMap as a multiset with counts)",
      "A design problem keeps things ordered by time, fare or position: seat maps, departure boards, calendars, order books"
    ],
    not: [
      "Not when only membership or counts by key matter: HashMap or HashSet, O(1) expected and several times faster",
      "Not for \"how many keys are below x\" or \"the k-th key\" on changing data: TreeMap keeps no sizes; use a Fenwick tree over compressed values (24.2) or an order-statistic tree",
      "Not when the data is static: a sorted array with binary search (8.2) is smaller and faster",
      "Not when you only ever need the minimum: a PriorityQueue (M12) is simpler and lighter"
    ]
  },
  idea: "Keep a search tree's height logarithmic by repairing its shape after each update with rotations, which preserve the in-order sequence; in Java, use TreeMap or TreeSet and know which questions they answer in O(log n).",
  invariant: "// AVL: |height(left) - height(right)| <= 1 at every node; red-black: no red node has a red child, every path to null has the same number of black nodes",
  correctness: `<p><b>Rotations preserve the order.</b> Before a right rotation at y the in-order sequence is A, x, B, y, C: everything in A is below x, B lies between x and y, and C is above y. After it, x(A, y(B, C)) gives A, x, B, y, C again. Since the in-order sequence still increases, the tree is still a search tree (lesson 15.1's equivalence).</p>
<p><b>One AVL fix suffices after an insert.</b> Let z be the lowest node whose factor becomes +2, with the new key in the left subtree of its left child x (left-left). Before the insert, z leaned left: x had height k + 1 and z.right height k, and both subtrees of x had height k. The insert raised x.left to k + 1, so x reached k + 2 and z's factor reached +2. A right rotation at z makes x the root of the subtree: its left subtree x.left has height k + 1, and z, which now holds x's old right subtree (height k) and z.right (height k), has height k + 1. Every factor is back in range, and the subtree's height is k + 2, exactly what z's was before the insert, so no ancestor sees a change and no further fix is needed. The left-right case first rotates x left, which turns it into the left-left shape, and then finishes the same way.</p>
<p><b>The AVL height bound.</b> Let N(h) be the fewest nodes in an AVL tree of height h (in nodes). One subtree has height h − 1 and the other at least h − 2, so N(h) = N(h − 1) + N(h − 2) + 1, which grows like the Fibonacci numbers, roughly by a factor 1.618 per level. Inverting gives h ≤ about 1.44 log₂ n.</p>
<p><b>The red-black height bound.</b> Claim: a subtree whose root has black height b contains at least 2<sup>b</sup> − 1 nodes. For b = 0 it may be empty. Otherwise each child has black height b or b − 1 (b − 1 if the child is black), so by induction each child's subtree holds at least 2<sup>b−1</sup> − 1 nodes, and with the root that is 2<sup>b</sup> − 1. Hence b ≤ log₂(n + 1). By property 3, at least half the nodes on any root-to-null path are black, so the height is at most 2b ≤ 2 log₂(n + 1). <code>TreeMap</code>'s repairs restore properties 1 to 4 after every update, so every call walks O(log n) nodes.</p>
<p><b>Rank with a Fenwick tree over compressed values.</b> Sort the possible keys and give each its position. Positions preserve order, so "keys below t" are exactly the stored keys whose position is at most lowerBound(t), the number of possible keys below t, and the prefix sum up to that position counts them (<code>RankQueries.java</code> checks it against <code>headSet(t).size()</code>).</p>`,
  cost: `<p><b>Plain search tree.</b> O(h) per call, with h between ⌊log₂ n⌋ and n − 1. Sorted inserts: n²/2 comparisons in total (49 995 000 for 10 000 keys, measured).</p>
<p><b>AVL.</b> Search O(log n). Insert: the walk down, height updates on the way up, and at most one single or double rotation, O(1) each: O(log n). Delete: O(log n), with up to one rotation per level. Each node holds a key, a height and two links: 32 bytes on JDK 21 with compressed references.</p>
<p><b>Red-black (<code>TreeMap</code>, <code>TreeSet</code>).</b> <code>get</code>, <code>put</code>, <code>remove</code>, <code>containsKey</code>, <code>floorKey</code>, <code>ceilingKey</code>, <code>firstKey</code>, <code>pollFirstEntry</code>: O(log n), with height at most 2 log₂(n + 1). An insert rotates at most twice; recolouring may climb O(log n) levels but is O(1) amortised. Each entry is 40 bytes plus the boxed key (16 bytes for an <code>Integer</code> outside the cache) and the value. Views: creating one is O(1), iterating k entries O(log n + k), and <code>size()</code> O(k).</p>
<p><b>Measured</b> (<code>RankTiming.java</code>, Intel Xeon Platinum 8488C, Java 21.0.13, three rounds of three runs): 10⁶ random <code>Integer</code> puts and gets took 0.18 to 0.27 s with <code>HashMap</code> and 1.6 to 2.1 s with <code>TreeMap</code>; 1 000 <code>headSet(t).size()</code> queries on 10⁵ keys took 1.5 to 2.0 s, and the Fenwick tree answered the same queries in 0.2 to 0.7 ms.</p>
<p><b>Fenwick tree over compressed values.</b> Sorting and compressing n keys: O(n log n). Each insert, removal or rank query: O(log n). Memory: one <code>int</code> per position.</p>`,
  template: {
    file: "practice/templates/m15-l3.java",
    varies: `<p>In interviews you rarely write a balanced tree: say "a <code>TreeMap</code>, which is a red-black tree", and use it. What varies is the <b>key</b> (a value, a time, a pair compared field by field with a tie-breaker) and the <b>question</b> (floor, ceiling, first, last, a range view, a count per key for a multiset). Write the AVL code for your P1 library and for follow-up questions about rotations: its <code>rebalance</code> is the same after an insert and after a delete.</p>`
  },
  trace: {
    widget: "tree", engine: "avl",
    input: { values: [10, 20, 30, 40, 50, 25] },
    intro: `<p>Insert 10, 20, 30, 40, 50 and then 25 into an empty AVL tree. Increasing keys are exactly the input that turns a plain tree into a path. Predict each comparison on the way down, each height and balance factor on the way back up, and the rotation when a factor reaches ±2. Heights here count nodes (a leaf has height 1, an empty subtree 0). The last insert needs a double rotation: which two, and which key ends at the root?</p>`,
    second: { input: { values: [50, 30, 70, 20, 40, 35] }, columns: ["value", "node", "balance"],
      intro: `<p>Now insert 50, 30, 70, 20, 40 and 35 by hand. Fill one row each time <code>insert</code> updates a node on the way back up: the value being inserted, the node, and its balance factor <code>height(node.left) - height(node.right)</code> (keep the heights on scrap paper). Which node reaches +2, which of the four cases is it, and which key is at the root at the end?</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in AVL rebalancing",
    code: "static Node rebalance(Node n) {\n    update(n);\n    int b = height(n.left) - height(n.right);\n    if (b > 1) {\n        if ([[1]]) n.left = rotateLeft(n.left);\n        return [[2]];\n    }\n    if (b < -1) {\n        if (balance(n.right) > 0) n.right = [[3]];\n        return rotateLeft(n);\n    }\n    return n;\n}\n\nstatic Node rotateRight(Node y) {\n    Node x = y.left;\n    y.left = [[4]];\n    x.right = y;\n    update([[5]]);\n    update(x);\n    return x;\n}",
    blanks: [
      { answer: "balance(n.left) < 0", options: ["balance(n.left) < 0", "balance(n.left) > 0", "balance(n) < 0"], why: "The left-right case is a left child that leans right (factor below zero); straighten it with a left rotation first. Testing > 0 rotates exactly the left-left case, which then needs no extra rotation and is made worse by one." },
      { answer: "rotateRight(n)", options: ["rotateRight(n)", "rotateLeft(n)", "n.left"], why: "The left side is two taller, so the left child must come up: a right rotation. Returning n.left without rotating loses n and its right subtree." },
      { answer: "rotateRight(n.right)", options: ["rotateRight(n.right)", "rotateLeft(n.right)", "rotateRight(n)"], why: "Right-left: the right child leans left, so rotate it right first to make a straight right-right line, then rotate n left." },
      { answer: "x.right", options: ["x.right", "x.left", "null"], why: "x's right subtree (B) holds the keys between x and y, so it becomes y's new left subtree. x.left stays with x, and null would drop B." },
      { answer: "y", options: ["y", "x"], why: "After the rotation y is below x, and x's new height depends on y's. Updating x first would read y's old height." }
    ]
  },
  ladder: {
    warmup: ["P1382"],
    core: ["RS13", "RS30"],
    stretch: ["P0220", "P0315"],
    disguised: ["P0846"],
    deeper: [
      { title: "CSES 1144 Salary Queries (counts in a value range while values change)", url: "https://cses.fi/problemset/task/1144" },
      { title: "CSES 2163 Josephus Problem II (the k-th remaining element)", url: "https://cses.fi/problemset/task/2163" },
      { title: "CSES 1076 Sliding Window Median (an ordered multiset)", url: "https://cses.fi/problemset/task/1076" }
    ]
  },
  bugs: [{ ref: "RS13#w1" }, { ref: "RS13#w2" }, { ref: "RS13#w4" }],
  whatIf: [
    { q: "What if keys arrive in random order and are never deleted?", a: "A plain search tree is then fine on average (Heights.java: average depth 15.2 for 10⁴ random keys), but nothing guarantees it, and one sorted batch ruins it. Unless you control the order, use TreeMap." },
    { q: "What if you need the k-th smallest or a rank while keys keep changing?", a: "TreeMap cannot do either in O(log n). If the possible keys are known in advance or lie in a small range, keep a Fenwick tree of counts over their positions (24.2); otherwise store subtree sizes in your own balanced tree." },
    { q: "What if many threads read and update the ordered map at once?", a: "TreeMap is not synchronised, and a concurrent update can corrupt it. Use ConcurrentSkipListMap (the same NavigableMap methods, O(log n) expected, no global lock) or wrap the map with Collections.synchronizedSortedMap and accept one lock." },
    { q: "What if the keys are small integers, such as seat numbers 1 to 10⁵?", a: "Membership alone is then a boolean[] or a BitSet in O(1). Questions such as \"the nearest free seat\" still need order: a TreeSet of the free seats, or a segment tree over the seats that finds the nearest free one in O(log n) (M24)." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>TreeMap or HashMap?</b> Both map keys to values. <code>HashMap</code> is O(1) expected and about eight times faster in <code>RankTiming.java</code> (10⁶ puts and gets: 0.18 to 0.27 s against 1.6 to 2.1 s), but its iteration order has nothing to do with key order, and it cannot answer floor, ceiling, first, last or a range. <code>TreeMap</code> costs O(log n) per call, guaranteed, and keeps the keys sorted. The cue is any question that relates keys to each other: "nearest", "next", "before t", "between a and b", "smallest". With none of those in the statement, use <code>HashMap</code>.</p>`
  }
};
