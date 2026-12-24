// Lesson 13.4 · Ordered structures for intervals. Outputs were recorded with Java 21.0.13 from the
// files in practice/examples/m13-l4/.
const BX = t => 30 + t * 13.5;                // minutes 0..40 of the first diagram
const BOOKED = [[5, 10], [12, 18], [25, 30], [34, 40]];
const NODES = { 50: [300, 40], 20: [160, 110], 70: [440, 110], 10: [90, 180], 40: [230, 180], 60: [370, 180], 80: [510, 180] };
const EDGES = [[50, 20], [50, 70], [20, 10], [20, 40], [70, 60], [70, 80]];
const PATH = new Set([50, 20, 40]);

export default {
  id: "m13-l4",
  minutes: 60,
  label: "High priority",
  prereqs: ["m13-l3", "m08-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>When intervals arrive one at a time and each one needs an answer straight away, you cannot sort them all first. Keep them in a <code>TreeMap</code> sorted by start instead. If the stored intervals never overlap, a new one can only clash with the interval just before it and the one just after it, and the map finds both quickly. When all the questions are known in advance, do the opposite: sort the questions as well and answer them in one sweep.</p>`,
  analogy: {
    text: `<p>A booking register kept in time order at a ticket counter. To check a new booking, the clerk opens the register at its start time and reads only the line just above and the line just below. Nothing further away can clash, because the bookings already written in never overlap one another.</p>`,
    limit: `<p>The clerk flips pages; a <code>TreeMap</code> is a balanced search tree that reaches the right place in about log₂ n steps and has to rebalance itself as bookings are added and removed.</p>`
  },
  how: `<p><b>Why an ordered structure.</b> Sorting and sweeping (lessons 13.1 to 13.3) needs every interval before the first answer. A design question such as "book(start, end) returns whether the booking was accepted" asks after every call, so keep the intervals in a structure that stays sorted: a <code>TreeMap&lt;Integer, Integer&gt;</code> from start to end, a red-black tree in which <code>put</code>, <code>remove</code> and the four neighbour queries each cost O(log n). <code>floorKey(x)</code> is the largest key ≤ x, <code>ceilingKey(x)</code> the smallest ≥ x, <code>lowerKey</code> and <code>higherKey</code> the strict versions (lesson 8.6); each has an <code>…Entry</code> form and returns <code>null</code> when no key qualifies.</p>
<p><b>A calendar without overlaps (LeetCode 729).</b> Keep only accepted bookings, so the stored bookings never overlap; sorted by start they are then also sorted by end. A new half-open booking [s, e) can clash only with two of them (first diagram): <code>floorEntry(s)</code>, the latest booking that starts at or before s, which clashes if it ends after s; and <code>ceilingEntry(s)</code>, the earliest booking that starts at or after s, which clashes if it starts before e. Every booking further left ends before the floor starts, and every booking further right starts after the ceiling does. A booking with the same start is returned by both calls and clashes, which is why floor and ceiling are right here and <code>lowerEntry</code> and <code>higherEntry</code> are not. Touching is fine: a floor that ends exactly at s, or a ceiling that starts exactly at e, does not clash.</p>
<p><b>How the tree finds both neighbours.</b> A search for s starts at the root and goes left when s is smaller than the node's key and right when it is bigger. The last node where the walk went right holds the floor, the largest key below s; the last node where it went left holds the ceiling (second diagram). So one walk from the root to a leaf, at most about 2 log₂ n nodes long in a red-black tree, answers both questions. The trace below shows that walk on a plain search tree of booking starts.</p>
<p><b>Allowing double bookings (LeetCode 731).</b> Now two bookings may overlap but never three. A <code>TreeMap</code> from time to the change in the number of bookings, +1 at each start and −1 at each end, is a sweep line that stays sorted between calls. To book, add both changes, sweep the values in key order with a running sum, and if it ever exceeds the limit, take the two changes out again and refuse. O(n) per call, and the same code works for any limit k. Another way keeps a second list of the double-booked stretches and refuses any booking that overlaps one of them.</p>
<p><b>Disjoint intervals from a stream (LeetCode 352).</b> Numbers arrive one at a time, and at any moment you must report the covered numbers as disjoint ranges in order. Keep a <code>TreeMap</code> from the first number of each range to its last. To add x: <code>floorKey(x)</code> finds the only range that could already contain x; if it ends at x − 1, x extends it on the left; if <code>higherKey(x)</code> is x + 1, that range joins on the right and is removed; then <code>put(start, end)</code>. Every range is created once and removed at most once, so the work is O(log n) amortised per number, and reporting k ranges is O(k).</p>
<p><b>Offline queries by sorting (LeetCode 1851).</b> Sometimes all the queries arrive together, as an array, before any answer is needed. Then you may answer them in the order that suits you, which is the meaning of <i>offline</i>. For "the smallest interval that contains q", sort the intervals by start and the query <i>indices</i> by value, so that each answer can go back to its original position. Sweep the queries upwards: offer every interval that has started by q to a min-heap keyed by size, and poll from the top while it ended before q. An interval that ended before q also ended before every later query, so throwing it away is final: lazy deletion again. The top, if any, is the answer. O((n + m) log n) instead of O(n · m) for checking every interval against every query.</p>
<p><b>Which structure?</b> A <code>TreeMap</code> when intervals arrive or leave online and you need the neighbours of a key or must remove one now. A heap when you only ever read the smallest or largest active item and removals can wait until it reaches the top. Plain sorting and a sweep when everything is known in advance.</p>`,
  diagrams: [
    {
      id: "neighbours", title: "A new booking can only clash with its floor and ceiling",
      alt: "Accepted half-open bookings on a minute scale from 0 to 40: [5, 10), [12, 18), [25, 30) and [34, 40); they never overlap. A new booking [19, 24) arrives. Its floor, the latest booking starting at or before 19, is [12, 18), which ends at 18, not after 19, so no clash. Its ceiling, the earliest booking starting at or after 19, is [25, 30), which starts at 25, not before 24, so no clash. Bookings further left end even earlier and bookings further right start even later, so the new booking is accepted.",
      svg: `<svg viewBox="0 0 600 222" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="8" y="20">Accepted bookings, disjoint and sorted by start</text>
${BOOKED.map(([a, b]) => `<rect class="${a === 12 || a === 25 ? "c-alt" : "c-mute"}" x="${BX(a)}" y="34" width="${BX(b) - BX(a)}" height="24" rx="4"/><text class="t-s" x="${(BX(a) + BX(b)) / 2}" y="50" text-anchor="middle">[${a}, ${b})</text>`).join("")}
<rect class="c-hl" x="${BX(19)}" y="84" width="${BX(24) - BX(19)}" height="24" rx="4"/><text class="t-s" x="${(BX(19) + BX(24)) / 2}" y="100" text-anchor="middle">[19, 24)</text>
<text class="t-s" x="${BX(19) - 4}" y="126" text-anchor="end">floor [12, 18): 18 &lt;= 19, no clash</text>
<text class="t-s" x="${BX(24) + 4}" y="126">ceiling [25, 30): 25 &gt;= 24, no clash</text>
<path class="ln-dash" d="M ${BX(19)} 30 L ${BX(19)} 112"/><path class="ln-dash" d="M ${BX(24)} 30 L ${BX(24)} 112"/>
<text class="t-s" x="8" y="152">Further left, [5, 10) ends before the floor starts;</text>
<text class="t-s" x="8" y="168">further right, [34, 40) starts after the ceiling starts.</text>
<text class="t t-b" x="8" y="194">free = (floor == null || floor.end &lt;= s)</text>
<text class="t t-b" x="8" y="212">&amp;&amp; (ceiling == null || e &lt;= ceiling.start)</text>
</svg>`
    },
    {
      id: "tree-walk", title: "One walk down the tree finds the floor and the ceiling",
      alt: "A search tree of booking starts: root 50, its children 20 and 70, then 10 and 40 under 20, and 60 and 80 under 70. The search for a new start 35 goes left at 50, right at 20 and left at 40, then reaches an empty spot below 40. The last node where it went right is 20, the floor of 35; the last node where it went left is 40, the ceiling of 35.",
      svg: `<svg viewBox="0 0 600 290" xmlns="http://www.w3.org/2000/svg">
${EDGES.map(([a, b]) => `<path class="ln" d="M ${NODES[a][0]} ${NODES[a][1] + 15} L ${NODES[b][0]} ${NODES[b][1] - 15}"/>`).join("")}
<path class="ln-dash" d="M ${NODES[40][0]} ${NODES[40][1] + 15} L 195 235"/>
${Object.entries(NODES).map(([v, [x, y]]) => `<rect class="${PATH.has(+v) ? "c-hl" : "c-box"}" x="${x - 22}" y="${y - 15}" width="44" height="30" rx="15"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${v}</text>`).join("")}
<rect class="c-mute" x="173" y="235" width="44" height="30" rx="15"/><text class="t" x="195" y="255" text-anchor="middle">35</text>
<text class="t-s" x="300" y="228">Walk for a new start 35:</text>
<text class="t-s" x="300" y="246">35 &lt; 50: go left</text>
<text class="t-s" x="300" y="264">35 &gt; 20: go right, so floor = 20</text>
<text class="t-s" x="300" y="282">35 &lt; 40: go left, so ceiling = 40</text>
</svg>`
    }
  ],
  example: {
    title: "Sold seats as ranges, a double-booked inspection car, and offline enquiries",
    tabs: [
      { label: "SoldSeats.java", file: "practice/examples/m13-l4/SoldSeats.java",
        output: "sell 5: [5, 5]\nsell 6: [5, 6]\nsell 1: [1, 1] [5, 6]\nsell 3: [1, 1] [3, 3] [5, 6]\nsell 2: [1, 3] [5, 6]\nsell 9: [1, 3] [5, 6] [9, 9]\nsell 7: [1, 3] [5, 7] [9, 9]\nsell 6: [1, 3] [5, 7] [9, 9]\nsell 8: [1, 3] [5, 9]\n" },
      { label: "DoubleBooking.java", file: "practice/examples/m13-l4/DoubleBooking.java",
        output: "book [10, 20): true\nbook [50, 60): true\nbook [10, 40): true\nbook [5, 15): false\nbook [5, 10): true\nbook [25, 55): true\nbook [30, 52): false\nchanges: {5=1, 10=1, 20=-1, 25=1, 40=-1, 50=1, 55=-1, 60=-1}\n" },
      { label: "ShortestBlock.java", file: "practice/examples/m13-l4/ShortestBlock.java",
        output: "blocks:    [[10, 40], [15, 20], [18, 30], [35, 36], [50, 50]]\nenquiries: [19, 5, 36, 50, 31, 16]\nshortest covering block: [6, -1, 2, 1, 31, 6]\nbrute force agrees: true\n" }
    ],
    note: `<p>Run each with <code>java --source 21 SoldSeats.java</code> (and so on). <b>SoldSeats</b> is the stream of disjoint ranges: seat 2 joins [1, 1] and [3, 3] into one range, and selling seat 6 a second time changes nothing. <b>DoubleBooking</b> keeps +1/−1 changes in a <code>TreeMap</code>: [5, 15) is refused because [10, 15) would hold three bookings, while [5, 10) only touches [10, 20) and is accepted; refused bookings leave no trace in the map. <b>ShortestBlock</b> answers six enquiries offline: it sorts them, sweeps once with a min-heap, and writes each answer back to its original position; enquiry 31 gets the long block [10, 40] because [18, 30] ended one minute earlier.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The calendar holds <code>{10=20, 25=30}</code>, the bookings [10, 20) and [25, 30). A new booking [10, 15) arrives. What do <code>floorEntry(10)</code> and <code>lowerEntry(10)</code> return? Answer as two values, in that order.</p>`,
      answer: "10=20 null", accept: ["10=20 null", "10=20, null", "10=20 and null", "10=20,null"],
      explain: `<p><code>floorEntry</code> includes an equal key, so it returns the booking that starts at 10, and [10, 15) is refused because that booking ends after 10. <code>lowerEntry</code> wants a key strictly below 10 and finds none; <code>higherEntry(10)</code> would skip to 25, so a calendar built on the strict calls accepts the clash (P0729#w3). <code>FloorLower.java</code> prints <code>floorEntry(10) = 10=20, lowerEntry(10) = null</code>.</p>` },
    { type: "fixbug", q: `<p>The sold-seat ranges are <code>{1=3, 5=7}</code>. Selling seat 5 again should change nothing, but this version turns the map into <code>{1=3, 5=5}</code> and loses seats 6 and 7. Fix the first line.</p>`,
      code: "Integer lo = ranges.lowerKey(seat);\nif (lo != null && ranges.get(lo) >= seat) return;\nint start = seat, end = seat;\nif (lo != null && ranges.get(lo) == seat - 1) start = lo;\nInteger hi = ranges.higherKey(seat);\nif (hi != null && hi == seat + 1) end = ranges.remove(hi);\nranges.put(start, end);",
      answer: "Integer lo = ranges.floorKey(seat);",
      accept: ["Integer lo = ranges.floorKey(seat);", "Integer lo = ranges.floorKey(seat)", "lo = ranges.floorKey(seat);"],
      explain: `<p>The range that can contain the seat starts at or before it, and "at" matters: seat 5 is the first seat of [5, 7]. <code>lowerKey(5)</code> returns 1, whose range ends at 3, so the seat looks unsold, and <code>put(5, 5)</code> overwrites [5, 7]. <code>LowerKeyBug.java</code> prints <code>lowerKey: {1=3, 5=5}</code> and <code>floorKey: {1=3, 5=7}</code>.</p>` },
    { type: "choose", q: `<p>10⁵ intervals and 10⁵ queries arrive together as two arrays. For each query you must return the size of the smallest interval that contains it. Which plan fits?</p>`,
      options: [
        { t: "Sort the intervals by start and the query indices by value; sweep the queries with a min-heap by size, polling intervals that ended before the query", ok: true, why: "Offline, each interval is offered and polled at most once: O((n + m) log n), and the indices put every answer back in place." },
        { t: "For every query, scan every interval", ok: false, why: "Correct but 10¹⁰ checks." },
        { t: "A difference array over the coordinates", ok: false, why: "It counts how many intervals cover a point; it cannot say which covering interval is smallest." },
        { t: "Answer the queries in sorted order and return the answers in that order", ok: false, why: "The answers must come back in the original query order; keep the indices and write each answer to its own slot." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m13-l4/FloorLower.java", run: true, output: "floorEntry(10) = 10=20, lowerEntry(10) = null\nceilingEntry(10) = 10=20, higherEntry(10) = 25=30\n" },
    { file: "practice/examples/m13-l4/LowerKeyBug.java", run: true, output: "lowerKey: {1=3, 5=5}\nfloorKey: {1=3, 5=7}\n" },
    { file: "practice/examples/m13-l4/TreeTraps.java", run: true, output: "ends of 1 and 2 (100):  == true, equals true\nends of 3 and 4 (1000): == false, equals true\nTreeSet by start only: add [10, 15] after [10, 20] returns false, size 1\n" }
  ],
  mistakes: [
    { mistake: `<p>Checking only the booking that starts before the new one.</p>`, fix: `<p>A booking that starts later can still begin before the new one ends: after [10, 20), the booking [5, 15) has no floor at all, yet it clashes with its ceiling (P0729#w1). Check both neighbours.</p>` },
    { mistake: `<p>Using <code>lowerEntry</code> and <code>higherEntry</code> for the neighbours.</p>`, fix: `<p>The strict calls skip a booking with exactly the same start, the one clash they must not miss (P0729#w3). Use <code>floorEntry(start)</code> and <code>ceilingEntry(start)</code>.</p>` },
    { mistake: `<p>Refusing a booking that only touches its neighbour.</p>`, fix: `<p>Bookings are half-open, so the floor may end exactly at the new start and the ceiling may start exactly at the new end: test <code>floor.end &gt; start</code> and <code>ceiling.start &lt; end</code> for a clash (P0729#w2 uses &gt;= and &lt;=).</p>` },
    { mistake: `<p>Comparing two ends from the map with <code>==</code>, or keeping intervals in a <code>TreeSet&lt;int[]&gt;</code> ordered by start only.</p>`, fix: `<p><code>map.get(a) == map.get(b)</code> compares <code>Integer</code> objects, which are shared only from −128 to 127; use <code>equals</code> or compare with an <code>int</code>. A <code>TreeSet</code> treats elements that compare as 0 as one element, so a second interval with the same start is silently dropped. <code>TreeTraps.java</code> shows both: <code>==</code> is false for two ends of 1000, and adding [10, 15) after [10, 20) returns false.</p>` },
    { mistake: `<p>Leaving a refused booking's changes in the map of +1/−1 counts, or returning offline answers in sorted order.</p>`, fix: `<p>A tentative change that is not undone counts a booking that does not exist, and later bookings are refused for no reason. In offline processing, sort indices, not the queries themselves, and write each answer to <code>ans[index]</code>.</p>` }
  ],
  production: `<p>Ordered structures for disjoint ranges sit inside many systems. The Linux kernel tracks each process's virtual memory areas, which are non-overlapping address ranges, in the maple tree, a B-tree designed for non-overlapping ranges; finding the area that contains an address is the floor question of this lesson. PostgreSQL can make the database refuse clashing bookings itself: an exclusion constraint such as <code>EXCLUDE USING GIST (room WITH =, during WITH &amp;&amp;)</code> on a range column (with the <code>btree_gist</code> extension for the plain <code>room</code> column) rejects any row whose range overlaps an existing row for the same room, with a GiST index doing the search. Guava's <code>RangeSet</code> keeps disjoint ranges ordered by their lower bounds and coalesces a new range with every range connected to it, which is LeetCode 352 as a library. Memory allocators and file systems keep free space as disjoint extents and merge a freed block with its free neighbours, the same left-and-right merge. Offline processing is the batch-job version: when a day's queries are collected first, sorting them together with the data turns many lookups into one sweep. In Rail Saathi, the booking service would hold each inspection car's calendar in an ordered map, and the coach chart's sold-seat ranges are the stream of disjoint intervals.</p>`,
  deeper: `<p><b>When stored intervals may overlap.</b> Floor and ceiling are enough only because the stored intervals are disjoint. If they may overlap, "find every stored interval that meets [s, e)" needs an <i>interval tree</i>: a balanced search tree by start in which every node also stores the largest end in its subtree, so a whole subtree can be skipped when its largest end is at most s. Queries cost O(log n + k) for k answers. A segment tree over the coordinates (M24) answers counting and maximum questions instead.</p>
<p><b>The depth after every booking.</b> My Calendar III (732) returns the largest overlap after each booking. The map of +1/−1 changes answers it in O(n) per call. For many calls over coordinates up to 10⁹, a segment tree with range add, range maximum and nodes created only when needed answers in O(log C) per call.</p>
<p><b>Why 352 is amortised O(log n).</b> Each <code>addNum</code> does a constant number of map operations, creates at most one range and removes at most one. Removals can never outnumber creations, so the total work over m calls is O(m log m) even though a single call may merge two ranges.</p>
<p><b>Offline as a general tool.</b> Sorting the queries together with the data is the idea behind several stronger techniques: answering "how many distinct values in a[l..r]" for many ranges by sweeping r and keeping a Fenwick tree (CSES 1734), processing deletions backwards as insertions with union-find (M19), and Mo's algorithm, which orders range queries in blocks of √n. Each trades answering in arrival order for a better total cost.</p>
<p><b>Online 1851.</b> If queries had to be answered as they arrive, but the intervals were fixed, you could precompute: sort the intervals by size and give every coordinate the first interval that covers it, skipping coordinates that already have one with a <code>TreeSet</code> of unassigned points or a union-find over the next unassigned point. Each coordinate is assigned once.</p>`,
  interview: {
    answer: `<p>"Bookings are half-open and arrive one at a time, so I need an ordered structure rather than a sort. I keep a TreeMap from the start of each accepted booking to its end, and I only ever store accepted bookings, so the map's bookings never overlap; sorted by start, they're sorted by end too. That means a new booking from s to e can only clash with two of them: floorEntry of s, the last booking starting at or before s, clashes if it ends after s, and ceilingEntry of s, the first one starting at or after s, clashes if it starts before e. Everything further away ends earlier or starts later. I use floor and ceiling rather than lower and higher so that a booking with the same start is caught. If both checks pass I put the booking in and return true. Each call is O(log n) for two lookups and one put on a red-black tree, with O(n) space. I'd test touching bookings on both sides, the same start, a booking that swallows an existing one, and one that fits exactly into a gap."</p>`,
    followups: [
      { q: "How would you allow double booking but not triple booking?", a: "Keep a TreeMap from time to the change in count, +1 at a start and −1 at an end. To book, add both changes, sweep the values in order with a running sum, and if it ever passes 2, undo both changes and return false. O(n) per call; another way keeps a list of the double-booked overlaps and refuses anything that hits one." },
      { q: "What if a booking can be cancelled?", a: "In the no-overlap calendar, remove(start) is O(log n) and keeps the invariant, because removing a booking can't create an overlap. In the counting map, add −1 at the start and +1 at the end again, and drop keys whose change becomes 0." }
    ]
  },
  recall: {
    line: "Online intervals: TreeMap start → end; disjoint stored intervals mean only floorEntry(s) and ceilingEntry(s) can clash. Up to k overlaps: TreeMap of +1/−1 and a sweep. All queries known: sort them with their indices and sweep once.",
    cards: [
      { front: "Which cue points to a TreeMap of intervals rather than sort-and-sweep?", back: "Intervals or numbers arrive one at a time with an answer after each: book(), addNum() then getIntervals(), the nearest booking before or after a time." },
      { front: "Invariant of the no-overlap calendar, and the two checks?", back: "The map holds exactly the accepted bookings, pairwise disjoint. Free when floorEntry(s) is null or ends ≤ s, and ceilingEntry(s) is null or starts ≥ e." },
      { front: "Cost of book() with a TreeMap, and of the +1/−1 map for k overlaps?", back: "Two neighbour lookups and a put: O(log n) each on the red-black tree. The counting map: O(log n) per change plus an O(n) sweep of its values per call." },
      { front: "What does \"offline\" allow in Minimum Interval to Include Each Query?", back: "Answering in any order: sort the query indices by value and the intervals by start, sweep with a min-heap by size and lazy deletion of intervals that ended, then write each answer to ans[index]." },
      { front: "Java trap: lowerEntry versus floorEntry in a calendar?", back: "lowerEntry and higherEntry skip an equal key, so a booking with the same start is missed. Use floorEntry and ceilingEntry, which include it." }
    ]
  },
  references: [
    { title: "Java SE 21 API: TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "Java SE 21 API: NavigableMap (floorEntry, ceilingEntry, lowerEntry, higherEntry)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/NavigableMap.html" },
    { title: "The Linux kernel documentation: Maple Tree", url: "https://docs.kernel.org/core-api/maple_tree.html" }
  ],
  quick: [
    { type: "single", q: "The calendar's bookings never overlap. Why is it enough to check floorEntry(start) and ceilingEntry(start)?",
      options: [
        { t: "Disjoint bookings sorted by start are also sorted by end, so every other booking ends before the floor starts or starts after the ceiling does", ok: true, why: "If neither neighbour clashes, nothing further away can, because it lies even further from the new booking." },
        { t: "A TreeMap only lets you look at two entries per call", ok: false, why: "You can iterate a TreeMap freely; two lookups are enough because of the invariant, not because of the API." },
        { t: "Because bookings are half-open", ok: false, why: "The argument works for closed intervals too, with <= in place of <; what matters is that stored bookings never overlap." }
      ] },
    { type: "short", q: "Which TreeMap method returns the entry with the largest key less than or equal to x? (Write the method name.)",
      answers: ["floorEntry", "floorEntry(x)", "floorKey", "floorKey(x)", "floor"], why: "floorEntry (or floorKey for the key alone) includes an equal key; lowerEntry is the strict version." },
    { type: "single", q: "Minimum Interval to Include Each Query gets all its queries in one array. What does sorting the queries make possible?",
      options: [
        { t: "Sweeping them in increasing order, so an interval dropped because it ended before one query is never needed again", ok: true, why: "Every later query is larger, so a lazily deleted interval stays useless; each interval is offered and polled at most once." },
        { t: "Binary searching each query in the sorted queries", ok: false, why: "The search would find the query, not an interval that contains it." },
        { t: "Returning the answers in sorted order, which the contract allows", ok: false, why: "The answers must follow the original query order, so sort indices and write ans[index]." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A class with book(start, end), addNum(x) or add(range) and an answer after every call: intervals arrive online",
      "Stored intervals never overlap, and you need the one just before or just after a value",
      "\"Return the covered numbers as disjoint intervals\" at any moment of a stream",
      "Many queries about one set of intervals, all given before any answer is needed: offline by sorting"
    ],
    not: [
      "Not when every interval is given at once and asked about once: sort and sweep (13.1 to 13.3)",
      "Not when you only ever need the smallest or largest active item: a heap with lazy deletion is simpler (12.2, 13.3)",
      "Not when stored intervals may overlap and you need all of them that meet a range: an interval tree or a segment tree (M24)"
    ]
  },
  idea: "Keep intervals sorted by start in a TreeMap; because the stored intervals are disjoint, each new one needs only its floor and ceiling neighbours, found in O(log n).",
  invariant: "// calendar maps every accepted start to its end; accepted bookings are pairwise disjoint, so sorted by start they are also sorted by end",
  correctness: `<p><b>Only the neighbours can clash.</b> Invariant: the map holds exactly the accepted bookings, and no two of them overlap. Let the new booking be [s, e), let f = floorEntry(s) and c = ceilingEntry(s). Any stored booking [a, b) with a &lt; f.start ends at b ≤ f.start ≤ s, because it does not overlap f, so it cannot meet [s, e). Any stored booking with a &gt; c.start starts after c.start ≥ s; if c does not clash then c.start ≥ e, so such a booking starts after e. Every other booking is f or c itself, so checking f.end ≤ s and e ≤ c.start decides the question. When both hold, adding [s, e) keeps the bookings disjoint, which maintains the invariant; a refused booking changes nothing.</p>
<p><b>Disjoint ranges from a stream.</b> Invariant: the map holds disjoint ranges, sorted by start, that never touch (end + 1 &lt; next start), and their union is the set of numbers added so far. For a new x, the only range that could contain x is the one with the largest start ≤ x, so the floor check detects "already covered". Otherwise the only ranges that x can touch are that same floor range (if it ends at x − 1) and the range starting at x + 1, which is <code>higherKey(x)</code>. Joining them into [start, end] and removing the right one restores "disjoint and not touching".</p>
<p><b>Offline queries.</b> Invariant: when query q is answered, every interval with start ≤ q has been offered to the heap, and every interval polled so far ended before some earlier or equal query, so before q. The top after the discard loop has start ≤ q and end ≥ q, so it contains q, and no smaller interval contains q: a smaller one with start ≤ q is still in the heap (it would have been polled only if it ended before q) and would be on top. An interval with start &gt; q cannot contain q. So the top's size is the answer, and −1 when the heap is empty.</p>`,
  cost: `<p><b>Calendar.</b> <code>floorEntry</code>, <code>ceilingEntry</code> and <code>put</code> each walk one root-to-leaf path of the red-black tree, whose height is at most about 2 log₂(n + 1): O(log n) per call, O(n) space for n accepted bookings. Each entry is a tree node object with key, value, three links and a colour, plus boxed <code>Integer</code> keys and values outside the −128 to 127 cache. The list version compares with every booking, O(n) per call and O(n²) in total.</p>
<p><b>Counting map (k overlaps).</b> Two <code>merge</code> calls, O(log n) each, then a walk over up to 2n values, O(n): O(n) per call. <b>Stream of ranges.</b> A constant number of O(log n) map calls per number; reporting k ranges walks the map in O(k).</p>
<p><b>Offline queries.</b> Sorting n intervals and m query indices costs O(n log n + m log m); the indices are an <code>Integer[]</code>, because a comparator cannot sort an <code>int[]</code>. Each interval is offered and polled at most once, O(log n) each, and each query does one <code>peek</code>, O(1). Total O((n + m) log(n + m)) time and O(n + m) space.</p>`,
  template: {
    file: "practice/templates/m13-l4.java",
    varies: `<p>What varies between problems: the <b>ends</b> (half-open bookings clash when <code>floor.end &gt; start</code>; closed ranges when <code>floor.end &gt;= start</code>), what the <b>map stores</b> (start → end for disjoint intervals, time → change for counts, start → end of merged ranges for a stream), the <b>limit</b> (no overlap, at most k), and whether the questions are <b>online</b> (a TreeMap) or <b>offline</b> (sort the queries with their indices and sweep).</p>`
  },
  trace: {
    widget: "tree", engine: "bst-insert",
    input: { values: [50, 20, 70, 10, 40, 60, 80, 35] },
    intro: `<p>A <code>TreeMap</code> keeps the starts of the accepted bookings in a search tree (a red-black tree, which also rebalances; this visualiser shows the search part). Here seven bookings were accepted with starts 50, 20, 70, 10, 40, 60 and 80, and then a booking starting at 35 is checked and accepted. Predict every comparison on the way down. For 35, also note the last node where the walk turns right and the last where it turns left: those are its floor and ceiling, the only two bookings it could clash with.</p>`,
    second: { input: { values: [30, 15, 45, 25, 40, 27] }, columns: ["value", "node", "parent"],
      intro: `<p>Now a second calendar without the visualiser: starts 30, 15, 45, 25 and 40, then a new start 27. Fill one row per step of each walk: the value being placed, the node the walk moves to (null at the empty spot) and its parent. Then read off the floor and ceiling of 27 from its walk and check them against the sorted starts.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the stream-of-ranges add in order and indent it",
    lines: [
      { code: "Integer lo = ranges.floorKey(x);", indent: 0 },
      { code: "if (lo != null && ranges.get(lo) >= x) return;", indent: 0 },
      { code: "int start = x, end = x;", indent: 0 },
      { code: "if (lo != null && ranges.get(lo) == x - 1) start = lo;", indent: 0 },
      { code: "Integer hi = ranges.higherKey(x);", indent: 0 },
      { code: "if (hi != null && hi == x + 1) {", indent: 0 },
      { code: "end = ranges.remove(hi);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "ranges.put(start, end);", indent: 0 }
    ],
    distractors: [
      { code: "Integer lo = ranges.lowerKey(x);", indent: 0, defect: "collection-trap", why: "It skips a range that starts at x, so x looks new and put(x, x) overwrites that range: {1=3, 5=7} becomes {1=3, 5=5} when 5 is added again." },
      { code: "if (lo != null && ranges.get(lo) > x) return;", indent: 0, defect: "off-by-one", why: "A range that ends exactly at x already covers it; with > the code goes on and stores a second range [x, x] inside [lo, x]." },
      { code: "if (hi != null && hi == x) {", indent: 0, defect: "off-by-one", why: "higherKey(x) is always above x; the neighbour that touches x starts at x + 1, so with == x the right range never joins and [5, 5] and [6, 7] stay apart." }
    ]
  },
  ladder: {
    warmup: ["P0981"],
    core: ["P0729", "P0731"],
    stretch: ["P0352", "P1851"],
    disguised: ["P0220"],
    deeper: [
      { title: "CSES 1163 Traffic Lights", url: "https://cses.fi/problemset/task/1163" },
      { title: "CSES 1734 Distinct Values Queries (offline)", url: "https://cses.fi/problemset/task/1734" },
      { title: "CSES 1144 Salary Queries", url: "https://cses.fi/problemset/task/1144" }
    ]
  },
  bugs: [{ ref: "P0729#w1" }, { ref: "P0729#w2" }, { ref: "P0729#w3" }],
  whatIf: [
    { q: "What if bookings can be cancelled?", a: "In the no-overlap calendar, remove(start) is O(log n) and cannot break the invariant. In the +1/−1 map, apply the opposite changes and remove keys that reach 0, so the sweep stays short." },
    { q: "What if up to k bookings may overlap, for a k given at construction?", a: "Use the TreeMap of +1/−1 changes with the limit k: O(n) per call. For many calls on coordinates up to 10⁹, a segment tree with range add and range maximum answers in O(log C) (M24)." },
    { q: "What if every booking is known in advance and you only need the ones that clash?", a: "Then nothing is online: sort by start and sweep once, comparing each booking with the latest end so far, O(n log n) in total, with no TreeMap at all (13.1)." },
    { q: "What if the stored intervals may overlap and you need any stored interval that meets [s, e)?", a: "Floor and ceiling no longer suffice, because an interval far to the left may be very long. Use an interval tree, a search tree by start augmented with the largest end in each subtree: O(log n) to find one, O(log n + k) for all k." }
  ],
  contrast: {
    pattern: "heap",
    text: `<p><b>TreeMap or heap?</b> Both give the smallest or largest key in O(log n). A heap answers only "what is on top", and removing anything else costs O(n) with <code>remove(Object)</code>. A <code>TreeMap</code> also answers floor, ceiling and <code>remove(key)</code> in O(log n), at a higher constant cost per operation. If the algorithm only reads the top and removals can wait until an item reaches it, as with expired intervals in Minimum Interval to Include Each Query or ended buildings in the skyline, use a heap with lazy deletion. If you need the neighbours of a key, as in a calendar or a stream of ranges, or must remove an item now, use a <code>TreeMap</code>.</p>`
  }
};
