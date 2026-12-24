// Lesson 13.1 · Interval fundamentals. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m13-l1/.
const KM = km => 90 + km * 15;   // the kilometre scale of the second diagram
const bar = (from, to, y, cls, label) => {
  const x = KM(from), w = Math.max(6, KM(to) - KM(from));
  return `<rect class="${cls}" x="${from === to ? x - 3 : x}" y="${y}" width="${w}" height="20" rx="4"/><text class="t-s" x="8" y="${y + 15}">${label}</text>`;
};

export default {
  id: "m13-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m07-l2", "m07-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>An interval is a stretch with a start and an end: a booking, a block of track under repair, a range of seat numbers. Before you write any loop, settle two things: whether the end belongs to the interval, and which end you sort by. Sorted by start, a list of intervals can be combined in one pass, because each interval can only touch the last block you built.</p>`,
  analogy: {
    text: `<p>Shading a ruler with a highlighter, moving only from left to right. Each new stretch either continues the patch you are shading or starts a new patch after a gap. Once you have moved past a gap, nothing you shade later can fill it, because you never go back to the left.</p>`,
    limit: `<p>A highlighter does not care whether the mark at 18 belongs to the stretch that ends there; intervals do, and whether [12, 18] and [18, 25] share a point or only touch changes the comparison in the code.</p>`
  },
  how: `<p><b>Two kinds of interval.</b> A <i>closed</i> interval [a, b] contains both a and b. A <i>half-open</i> interval [a, b) contains a but not b. For whole numbers they convert into each other: the closed [3, 7] holds the same numbers as the half-open [3, 8). Their lengths differ by one: b − a + 1 numbers for [a, b], b − a for [a, b). Half-open suits time, where one booking can end at the minute the next one starts; closed suits positions and numbers listed inclusively, such as kilometre posts, seats 12 to 18 or "days 3 to 7". Java's own ranges are half-open: <code>substring(begin, end)</code>, <code>subList(from, to)</code> and <code>Arrays.copyOfRange(a, from, to)</code> all exclude the end. In a problem statement, look for the word "inclusive" and for an example where one interval ends exactly where another starts.</p>
<p><b>The overlap condition.</b> Two intervals are disjoint when one ends before the other starts. For closed [a, b] and [c, d] that is <code>b &lt; c || d &lt; a</code>; negating it (De Morgan) gives the overlap test <code>a &lt;= d &amp;&amp; c &lt;= b</code>: each one starts no later than the other ends. For half-open intervals the test is <code>a &lt; d &amp;&amp; c &lt; b</code>. When they overlap, the common part is [max(a, c), min(b, d)]. A test that only asks whether c lies inside [a, b] misses the case where [c, d] swallows [a, b] completely (first diagram).</p>
<p><b>Overlapping is not the same as mergeable.</b> The half-open [1, 4) and [4, 5) share no point, yet their union is the single interval [1, 5). The closed seat ranges [10, 12] and [13, 15] share no seat either, but together they are one block of seats 10 to 15. Whether such neighbours become one interval depends on what the output means; for blocks of whole numbers the test becomes <code>c &lt;= b + 1</code>. Decide it from the contract, not from habit.</p>
<p><b>Sort by start, or by end?</b> Sort by start when you build a union: merging, inserting, total coverage, "can one person attend all of these". After sorting by start, every interval still to come starts at or after the current one, so once you pass a gap it stays a gap, and only the last block you built can still grow (second diagram). Sort by end when you <i>choose</i> intervals, such as keeping the most non-overlapping ones or stabbing all of them with the fewest points: the interval that ends first leaves the most room (lesson 13.2). A merge that sorts by end is wrong: [[2, 3], [1, 5]] stays in that order, [1, 5] only extends the end of [2, 3], and the point 1 is lost. Write the comparator as <code>Comparator.comparingInt(iv -&gt; iv[0])</code>; the subtraction <code>(x, y) -&gt; x[0] - y[0]</code> overflows when ends are near ±2³¹ (lesson 7.2).</p>
<p><b>Merging (LeetCode 56).</b> Sort a copy by start. For each interval: if the result is non-empty and the interval starts at or before the last block's end, set that end to the larger of the two ends; otherwise append the interval as a new block. The maximum matters because an interval can lie completely inside the block.</p>
<p><b>Inserting (LeetCode 57).</b> When the list is already sorted and disjoint, do not sort it again. Walk it in three phases: copy the intervals that end before the new one starts; absorb every interval that starts at or before the growing end, taking the smaller start and the larger end; copy the rest, which all start after that end. One pass, O(n).</p>
<p><b>Intersections of two lists (LeetCode 986).</b> Two sorted lists of disjoint intervals, one pointer in each. Compute [max of the starts, min of the ends] and report it if it is not empty. Then move the pointer whose interval ends first: that interval cannot meet anything later in the other list, which starts even further right. Each step moves one pointer, so the walk is O(n + m).</p>`,
  diagrams: [
    {
      id: "closed-half-open", title: "Closed intervals that touch overlap; half-open ones do not",
      alt: "Two rows. Top row, closed intervals: [12, 18] and [18, 25] drawn as bars that meet at 18, with a dashed line at 18. Both contain kilometre post 18, so they overlap and merge into [12, 25]. Bottom row, half-open intervals: [12, 18) and [18, 25). The first stops just before 18, so the two only touch and share no point. At the bottom, the two overlap tests: closed a <= d && c <= b; half-open a < d && c < b.",
      svg: `<svg viewBox="0 0 600 262" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="24">Closed [a, b]: both ends belong to it</text>
<rect class="c-hl" x="120" y="36" width="180" height="22" rx="4"/><text class="t" x="210" y="52" text-anchor="middle">[12, 18]</text>
<rect class="c-alt" x="300" y="64" width="210" height="22" rx="4"/><text class="t" x="405" y="80" text-anchor="middle">[18, 25]</text>
<path class="ln-dash" d="M 300 30 L 300 92"/><text class="t-s" x="300" y="106" text-anchor="middle">km 18</text>
<text class="t-s" x="20" y="126">Both contain km 18: they overlap and merge into [12, 25].</text>
<text class="t t-b" x="20" y="154">Half-open [a, b): the end is outside</text>
<rect class="c-hl" x="120" y="166" width="176" height="22" rx="4"/><text class="t" x="208" y="182" text-anchor="middle">[12, 18)</text>
<rect class="c-alt" x="300" y="194" width="210" height="22" rx="4"/><text class="t" x="405" y="210" text-anchor="middle">[18, 25)</text>
<text class="t-s" x="20" y="232">[12, 18) stops just before 18, so the two only touch: no common point.</text>
<text class="t t-b" x="20" y="254">Overlap: closed a &lt;= d &amp;&amp; c &lt;= b · half-open a &lt; d &amp;&amp; c &lt; b</text>
</svg>`
    },
    {
      id: "sort-by-start", title: "After sorting by start, only the last block can still grow",
      alt: "The track works of the worked example sorted by start on a kilometre scale from 0 to 32: [3, 7], [6, 9], [12, 18], [18, 25] and the single post [30, 30], one per row. Below them, the merged blocks [3, 9], [12, 25] and [30, 30]. A dashed line marks the gap between km 9 and km 12: every work after [6, 9] starts at km 12 or later, so nothing can close that gap, and [3, 9] is final.",
      svg: `<svg viewBox="0 0 600 236" xmlns="http://www.w3.org/2000/svg">
${bar(3, 7, 14, "c-box", "[3, 7]")}
${bar(6, 9, 40, "c-box", "[6, 9]")}
${bar(12, 18, 66, "c-box", "[12, 18]")}
${bar(18, 25, 92, "c-box", "[18, 25]")}
${bar(30, 30, 118, "c-box", "[30, 30]")}
<path class="ln-dash" d="M ${KM(9)} 10 L ${KM(9)} 188"/><path class="ln-dash" d="M ${KM(12)} 10 L ${KM(12)} 188"/>
<text class="t-s" x="${(KM(9) + KM(12)) / 2}" y="152" text-anchor="middle">gap</text>
<rect class="c-hl" x="${KM(3)}" y="164" width="${KM(9) - KM(3)}" height="22" rx="4"/>
<rect class="c-hl" x="${KM(12)}" y="164" width="${KM(25) - KM(12)}" height="22" rx="4"/>
<rect class="c-hl" x="${KM(30) - 3}" y="164" width="6" height="22" rx="2"/>
<text class="t-s" x="8" y="180">merged</text>
<text class="t-s" x="90" y="208">Every work after [6, 9] starts at km 12 or later, so the gap stays a gap</text>
<text class="t-s" x="90" y="226">and [3, 9] is final. Only the last block can still grow.</text>
</svg>`
    }
  ],
  example: {
    title: "Track works on one line: merge, insert, intersect",
    tabs: [
      { label: "TrackWorks.java", file: "practice/examples/m13-l1/TrackWorks.java",
        output: "track works: [[18, 25], [3, 7], [12, 18], [6, 9], [30, 30]]\nmerged:      [[3, 9], [12, 25], [30, 30]]\nclosed [12, 18] and [18, 25] overlap: true\nhalf-open [12, 18) and [18, 25) overlap: false\ninsert [8, 13]:  [[3, 25], [30, 30]]\ninsert [26, 28]: [[3, 9], [12, 25], [26, 28], [30, 30]]\nwire works:  [[0, 4], [9, 14], [26, 31]]\nboth crews:  [[3, 4], [9, 9], [12, 14], [30, 30]]\n" }
    ],
    note: `<p>Run it with <code>java --source 21 TrackWorks.java</code>. The works are closed ranges of kilometre posts, so [12, 18] and [18, 25] merge, and the two crews meet at the single post 9. <code>merge</code> sorts a copy, so the caller's list keeps its order. A record is immutable, so extending a block replaces the last element with Java 21's <code>removeLast</code> and <code>add</code>. Inserting [8, 13] absorbs both blocks it touches; inserting [26, 28] absorbs nothing and lands between them. In <code>intersect</code>, the crew whose stretch ends first moves on.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>This merge overwrites the end instead of taking the maximum: <code>last[1] = cur[1];</code>. What does it return for <code>[[6, 8], [1, 9], [2, 4], [10, 10]]</code>?</p>`,
      answer: "[[1, 4], [6, 8], [10, 10]]", accept: ["[[1, 4], [6, 8], [10, 10]]", "[1, 4], [6, 8], [10, 10]", "[1,4] [6,8] [10,10]", "[[1,4],[6,8],[10,10]]"],
      explain: `<p>Sorted by start: [1, 9], [2, 4], [6, 8], [10, 10]. [2, 4] starts inside [1, 9], and overwriting sets the end to 4, so the block shrinks to [1, 4]. Then [6, 8] starts after 4 and becomes a new block, and [10, 10] another. The correct answer is <code>[[1, 9], [10, 10]]</code>. <code>OverwriteEnd.java</code> prints both lines.</p>` },
    { type: "choose", q: `<p>Bookings are half-open, [start, end). Which test says that bookings <code>x</code> and <code>y</code> overlap?</p>`,
      options: [
        { t: "x[0] < y[1] && y[0] < x[1]", ok: true, why: "Each booking starts before the other ends. Touching bookings fail one half of the test, as they should." },
        { t: "x[0] <= y[1] && y[0] <= x[1]", ok: false, why: "That is the closed-interval test: it reports [10, 20) and [20, 30) as overlapping." },
        { t: "y[0] >= x[0] && y[0] < x[1]", ok: false, why: "It only asks whether y starts inside x, and misses the case where y starts earlier and runs into or over x." },
        { t: "Math.max(x[0], y[0]) <= Math.min(x[1], y[1])", ok: false, why: "With <= this is the closed test again; for half-open intervals the common part must have positive length, so it needs <." }
      ] },
    { type: "fixbug", q: `<p>This intersection of two sorted lists of disjoint closed intervals returns <code>[[2, 3]]</code> for <code>a = [[1, 10]]</code> and <code>b = [[2, 3], [5, 6]]</code>, and loses [5, 6]. Fix the line that moves a pointer.</p>`,
      code: "while (i < a.length && j < b.length) {\n    int lo = Math.max(a[i][0], b[j][0]);\n    int hi = Math.min(a[i][1], b[j][1]);\n    if (lo <= hi) out.add(\"[\" + lo + \", \" + hi + \"]\");\n    if (a[i][0] < b[j][0]) i++; else j++;\n}",
      answer: "if (a[i][1] < b[j][1]) i++; else j++;",
      accept: ["if (a[i][1] < b[j][1]) i++; else j++;", "if (a[i][1] < b[j][1]) i++; else j++", "if(a[i][1]<b[j][1]) i++; else j++;"],
      explain: `<p>The interval that is finished is the one that <i>ends</i> first: it cannot meet anything later in the other list. Moving the one that starts first dropped [1, 10] while [5, 6] still needed it. <code>WrongPointer.java</code> prints <code>buggy: [[2, 3]]</code> and <code>fixed: [[2, 3], [5, 6]]</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m13-l1/OverwriteEnd.java", run: true, output: "Math.max:  [[1, 9], [10, 10]]\noverwrite: [[1, 4], [6, 8], [10, 10]]\n" },
    { file: "practice/examples/m13-l1/WrongPointer.java", run: true, output: "buggy: [[2, 3]]\nfixed: [[2, 3], [5, 6]]\n" }
  ],
  mistakes: [
    { mistake: `<p>Using <code>&lt;</code> for closed intervals or <code>&lt;=</code> for half-open ones, so touching intervals are handled the wrong way.</p>`, fix: `<p>Find the contract's word for the ends ("inclusive", "up to but not including") or an example with touching ends, and write it as a comment above the comparison. Merge Intervals is closed: [1, 4] and [4, 5] merge (P0056#w2 fails that test).</p>` },
    { mistake: `<p>Overwriting the end of the last block with the new interval's end.</p>`, fix: `<p>A nested interval has a smaller end, so the block shrinks and points are lost: [[1, 10], [2, 3]] becomes [[1, 3]]. The block is a union, so its end is <code>Math.max(last[1], cur[1])</code>.</p>` },
    { mistake: `<p>Sorting by end for a merge, or not sorting because the examples happen to be sorted.</p>`, fix: `<p>The one-pass merge relies on "nothing later starts further left", which only sorting by start guarantees. Check the constraints: Merge Intervals does not promise sorted input, Insert Interval does.</p>` },
    { mistake: `<p>Adding the caller's row to the result and then changing its end.</p>`, fix: `<p><code>merged.add(cur)</code> stores a reference, so <code>last[1] = …</code> later rewrites the caller's array as well. Add a copy, <code>new int[]{cur[0], cur[1]}</code>, unless the contract says you may change the input.</p>` },
    { mistake: `<p>Testing overlap with only one of the two conditions, such as "the new start lies inside the old interval".</p>`, fix: `<p>That misses an interval that starts earlier and covers the other one. Use both halves, each starts no later than the other ends, or the intersection [max start, min end] and check that it is not empty.</p>` }
  ],
  production: `<p>Half-open ranges are the default in most software because lengths are a subtraction and adjacent ranges share a bound: Java's <code>substring</code> and <code>subList</code>, and PostgreSQL's discrete range types, whose built-in <code>int4range</code>, <code>int8range</code> and <code>daterange</code> are stored in the canonical form [lower, upper). PostgreSQL also has an overlap operator <code>&amp;&amp;</code> for ranges and, since version 14, multiranges with <code>range_agg</code>, which merges many ranges into disjoint ones inside the database. Genome tools work the same way: the BED file format stores features as half-open coordinates, and <code>bedtools merge</code> requires input sorted by chromosome and start, then combines overlapping features in one pass, which is this lesson's merge. Calendar servers answer free-busy queries by combining the busy periods of many events, a merge followed by reading the gaps. In Rail Saathi, merging the day's track works into blocks is what prints the speed-restriction notice, and intersecting two crews' lists finds where both would work on the same kilometre.</p>`,
  deeper: `<p><b>Thirteen ways two intervals can sit.</b> Allen's interval algebra (1983) names every arrangement of two intervals: before, meets, overlaps, starts, during, finishes, equals, and the inverses of the six that are not symmetric. It makes a good test checklist: an overlap test, a merge or an intersection must be right for all thirteen, and "meets" (touching) is the one that separates closed from half-open code.</p>
<p><b>Why half-open wins.</b> Dijkstra's note EWD 831 argues for writing ranges as a ≤ i &lt; b: the length is b − a, two ranges are adjacent exactly when one's upper bound equals the other's lower bound, and the empty range is simply a = b. Splitting [a, b) at m gives [a, m) and [m, b) with no ±1 anywhere, which is why binary search (lesson 8.1) and Java's APIs use it.</p>
<p><b>Ties in the sort.</b> For merging, the order of intervals with equal starts does not matter: the first one starts the block and the others extend it. For containment questions it does: Remove Covered Intervals (1288) sorts by start ascending and, for equal starts, by end descending, so that a covering interval always comes before the intervals it covers; then an interval is covered exactly when its end does not pass the largest end seen so far.</p>
<p><b>Insert in O(log n)?</b> Binary search finds the first interval that ends at or after the new start in O(log n), but the output array still costs O(n) to build. To make inserts cheap, change the structure, not the search: a <code>TreeMap</code> from start to end absorbs neighbours in O(log n) amortised per insert (lesson 13.4).</p>
<p><b>Stabbing queries.</b> "Which intervals contain the point x?" for many points and a fixed set of intervals is answered by an interval tree or a segment tree in O(log n + k) per query (M24), or offline by sorting the points with the interval ends (lesson 13.4).</p>`,
  interview: {
    answer: `<p>"First I'd pin down the ends: the examples show [1, 4] and [4, 5] merging, so these are closed intervals and touching counts as overlapping. Comparing every pair would be quadratic per merge, so I sort a copy by start. Then I sweep once and keep a list of merged blocks. For each interval, if it starts at or before the end of the last block, they overlap and I extend that end to the larger of the two ends; the maximum matters because the interval may sit inside the block. Otherwise there's a gap, and I start a new block. The invariant is that the blocks are disjoint and sorted, and only the last one can still grow, because everything after it starts even further right. That's O(n log n) for the sort and a linear pass, with O(n) space for the copy and the result. I'd test a nested interval, two touching intervals, a single point like [5, 5], and an unsorted input."</p>`,
    followups: [
      { q: "The intervals are already sorted and disjoint, and one new interval arrives. Do you sort again?", a: "No. I copy the intervals that end before the new one starts, absorb the ones that start at or before the growing end with min of starts and max of ends, then copy the rest. That's one O(n) pass; sorting again would cost O(n log n) for nothing." },
      { q: "What if intervals arrive one at a time and you must report the merged list after each?", a: "Re-merging every time is O(n log n) per arrival. I'd keep a TreeMap from start to end of disjoint blocks: floorEntry finds the block that may contain the new start, and I absorb the following blocks while they start at or before the new end. Each block is removed at most once, so it's O(log n) amortised per arrival." }
    ]
  },
  recall: {
    line: "Closed: a ≤ d && c ≤ b; half-open: a < d && c < b. Union questions sort by start and sweep once; only the last block can grow, and its end is a max.",
    cards: [
      { front: "Which cue points to sort-by-start and one sweep?", back: "Overlapping ranges must be combined into disjoint ones: merged list, free or busy time, total coverage, inserting into a sorted list, two schedules' common time." },
      { front: "Overlap test for closed [a, b] and [c, d], and for half-open [a, b) and [c, d)?", back: "Closed: a <= d && c <= b. Half-open: a < d && c < b. Each starts no later (closed) or strictly before (half-open) the other ends." },
      { front: "Invariant of the merge loop?", back: "merged covers byStart[0..i) as disjoint blocks sorted by start with gaps between them; only the last block can still grow, because everything after it starts further right." },
      { front: "Cost of merging n intervals in Java, and why?", back: "O(n log n): Arrays.sort on the int[] rows is TimSort on objects; the pass is O(n) with amortised O(1) ArrayList.add. O(n) space for the copy and the result." },
      { front: "Java trap: the merge comparator (x, y) -> x[0] - y[0]?", back: "The subtraction overflows when starts are near ±2^31 and sorts wrongly. Use Comparator.comparingInt(iv -> iv[0])." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Comparator.comparingInt", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Comparator.html#comparingInt(java.util.function.ToIntFunction)" },
    { title: "E. W. Dijkstra, EWD 831: Why numbering should start at zero (half-open ranges)", url: "https://www.cs.utexas.edu/~EWD/transcriptions/EWD08xx/EWD831.html" },
    { title: "PostgreSQL documentation: Range Types", url: "https://www.postgresql.org/docs/current/rangetypes.html" }
  ],
  quick: [
    { type: "single", q: "Do the closed intervals [3, 7] and [7, 9] overlap?",
      options: [
        { t: "Yes: both contain 7, so a ≤ d and c ≤ b hold", ok: true, why: "3 ≤ 9 and 7 ≤ 7. Closed intervals that touch share their common endpoint." },
        { t: "No: they only touch", ok: false, why: "That is true for the half-open [3, 7) and [7, 9), where 7 is outside the first interval." },
        { t: "Only if they are sorted by start", ok: false, why: "Overlap is a property of the two intervals; sorting only decides which pairs you need to compare." }
      ] },
    { type: "short", q: "After sorting by start, the next interval [c, d] overlaps the last merged block [s, e]. What is the block's new end? (Write it as an expression.)",
      answers: ["Math.max(e, d)", "max(e, d)", "Math.max(d, e)", "max(d, e)"], why: "The block becomes the union [s, max(e, d)]; if [c, d] lies inside the block, d is smaller and the end must stay e." },
    { type: "single", q: "Two sorted lists of disjoint intervals. After comparing a[i] and b[j], which pointer moves?",
      options: [
        { t: "The one whose interval ends first", ok: true, why: "That interval cannot meet anything later in the other list, because later intervals start even further right." },
        { t: "The one whose interval starts first", ok: false, why: "An interval that starts first may still overlap the next interval of the other list; dropping it loses intersections." },
        { t: "Both, every time", ok: false, why: "The interval that ends later may still overlap the next interval of the other list." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Overlapping ranges must be combined: \"merge\", \"union\", \"consolidate\", the disjoint blocks that remain",
      "Free time, busy time or total coverage of several schedules",
      "A new interval must be inserted into a list that is already sorted and disjoint",
      "Two schedules and the stretches they have in common"
    ],
    not: [
      "Not when you must know how many intervals are active at once (rooms, servers, peak load): sweep with events (13.3)",
      "Not when one resource must take as many intervals as possible: greedy by end (13.2)",
      "Not when intervals arrive one at a time with queries in between: keep them in a TreeMap (13.4)",
      "Not \"interval DP\" such as Burst Balloons, where the intervals are index ranges of one sequence (M23)"
    ]
  },
  idea: "Settle whether the ends are inside, sort by start, and sweep once: each interval can only touch the last block built so far.",
  invariant: "// merged covers byStart[0..i) as disjoint blocks sorted by start, with gaps between them; only merged.getLast() can still grow",
  correctness: `<p><b>Merging, as a loop invariant.</b> Claim: after the first i intervals in start order, <code>merged</code> holds disjoint blocks, sorted by start and separated by gaps, whose union is the union of those i intervals. <i>Initialisation:</i> for i = 0 both unions are empty. <i>Maintenance:</i> let the next interval be [c, d] and the last block [s, e]; every earlier interval, and so every block, starts at or before c. If c ≤ e, the interval and the block share a point and s ≤ c, so their union is exactly [s, max(e, d)], which the code stores. If c &gt; e, [c, d] misses the last block, and every earlier block as well, because those end before s ≤ c; appending it keeps the blocks disjoint and sorted, and the gap between e and c is real. <i>Termination:</i> after all n intervals the blocks cover exactly the input's points and no two can be joined, because a gap separates each pair. That is the answer.</p>
<p><b>Why earlier blocks are final.</b> Every interval still to come starts at or after c &gt; e, so none can reach a block that ends at e or earlier. This is the sentence that sorting by end would break.</p>
<p><b>Insertion.</b> Phase 1 copies intervals that end before the new start; they are disjoint from the new interval and from each other. Phase 2 keeps the invariant "[start, end] is the union of the new interval and everything absorbed", and an interval is absorbed exactly when it starts at or before the current end, which, because the list is sorted and disjoint, means it overlaps the growing union. The first interval that starts after the end, and everything after it, is disjoint from the union, so phase 3 copies them unchanged.</p>
<p><b>Intersections.</b> Invariant: every common stretch that involves a[0..i) or b[0..j) has been reported. If a[i] ends first, every later b[k] starts after b[j] ends, which is at or after a[i]'s end, so a[i] meets nothing more and may be dropped; the same holds with the lists swapped. Each common stretch is reported once, at the step where both of its intervals are current.</p>`,
  cost: `<p><b>Merge.</b> <code>intervals.clone()</code> copies n references, O(n). <code>Arrays.sort</code> on an <code>int[][]</code> with a comparator is TimSort on objects: O(n log n) comparisons, each two array reads, and up to n/2 references of temporary buffer. The pass does one comparison per interval and either a <code>Math.max</code> or an <code>ArrayList.add</code> (amortised O(1)); <code>getLast</code> is O(1). <code>toArray(new int[0][])</code> is O(k) for k blocks. Total O(n log n) time and O(n) extra space; for n = 10⁴ that is about 1.4 · 10⁵ comparisons.</p>
<p><b>Insert.</b> One pass over n intervals with O(1) work each: O(n) time and O(n) for the output. <b>Intersections.</b> Each step moves one pointer, so at most n + m steps: O(n + m) time, and the output holds at most n + m − 1 stretches.</p>
<p><b>Against the brute force.</b> Repeatedly finding any overlapping pair and replacing it by its union costs O(n²) per merge and up to n merges, O(n³) in the worst case: about 10¹² steps at n = 10⁴.</p>`,
  template: {
    file: "practice/templates/m13-l1.java",
    varies: `<p>What varies between problems: the <b>ends</b> (closed uses <code>&lt;=</code> in the overlap tests, half-open uses <code>&lt;</code>, and blocks of whole numbers may join when <code>c &lt;= b + 1</code>); the <b>output</b> (the blocks, their total length, the gaps between them, or a single yes or no such as "can one person attend every meeting"); and whether the input is already <b>sorted</b> (insert and intersect skip the sort).</p>`
  },
  trace: {
    widget: "array", engine: "merge-intervals",
    input: { intervals: [[8, 10], [1, 4], [2, 3], [4, 6], [12, 12], [11, 13]] },
    intro: `<p>The intervals are closed. Predict each step: which interval comes first after the sort, and for every interval whether it extends the last block, starts a new one, or changes nothing because it lies inside. Watch [2, 3], which must not shrink the block, and [8, 10] followed by [11, 13]: no point lies between 10 and 11, yet they share none.</p>`,
    second: { input: { intervals: [[3, 5], [0, 2], [5, 9], [10, 11], [1, 2]] }, columns: ["i", "cur", "merged"],
      intro: `<p>Now fill the table for a second input without the visualiser: one row per interval in sorted order, with the merged list after it is handled. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the intersection of two sorted interval lists in order and indent it",
    lines: [
      { code: "List<int[]> out = new ArrayList<>();", indent: 0 },
      { code: "int i = 0, j = 0;", indent: 0 },
      { code: "while (i < a.length && j < b.length) {", indent: 0 },
      { code: "int lo = Math.max(a[i][0], b[j][0]);", indent: 1 },
      { code: "int hi = Math.min(a[i][1], b[j][1]);", indent: 1 },
      { code: "if (lo <= hi) out.add(new int[]{lo, hi});", indent: 1 },
      { code: "if (a[i][1] < b[j][1]) i++; else j++;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return out.toArray(new int[0][]);", indent: 0 }
    ],
    distractors: [
      { code: "if (a[i][0] < b[j][0]) i++; else j++;", indent: 1, defect: "invariant", why: "It drops the interval that starts first, which may still overlap the next interval of the other list: [[1, 10]] against [[2, 3], [5, 6]] loses [5, 6]." },
      { code: "if (lo < hi) out.add(new int[]{lo, hi});", indent: 1, defect: "off-by-one", why: "For closed intervals a common stretch can be a single point, such as [9, 9]; the strict test drops it." },
      { code: "int lo = Math.min(a[i][0], b[j][0]);", indent: 1, defect: "invariant", why: "The intersection starts at the later of the two starts; the smaller start belongs to the union." }
    ]
  },
  ladder: {
    warmup: ["P1288"],
    core: ["P0056", "P0057"],
    stretch: ["P0986"],
    disguised: ["P0763"],
    deeper: [
      { title: "CSES 2168 Nested Ranges Check", url: "https://cses.fi/problemset/task/2168" },
      { title: "CSES 2169 Nested Ranges Count", url: "https://cses.fi/problemset/task/2169" }
    ]
  },
  bugs: [{ ref: "P0056#w1" }, { ref: "P0056#w2" }, { ref: "P0056#w3" }, { ref: "P0057#w1" }],
  whatIf: [
    { q: "What if the intervals arrive one at a time and the merged list is needed after each arrival?", a: "Re-sorting each time costs O(n log n) per arrival. Keep the blocks in a TreeMap from start to end and absorb the neighbours of each new interval: O(log n) amortised per arrival, because each block is removed at most once (lesson 13.4, LeetCode 352)." },
    { q: "What if n is 10⁷ but every coordinate is an integer from 0 to 10⁶?", a: "Skip the sort: mark +1 at each start and −1 just after each end in an array of 10⁶ + 2 slots, take a running sum, and read the blocks off where the count is positive. O(n + C) time with C = 10⁶, a difference array as in lesson 5.4." },
    { q: "What if the intervals are half-open bookings?", a: "The overlap test becomes strict, a < d && c < b. Whether touching bookings form one block depends on the question: for 'busy time' [1, 4) and [4, 5) do join into [1, 5); for 'do any two bookings clash' they do not clash." },
    { q: "What if you need the total length covered instead of the list?", a: "Merge first and add up the block lengths, b − a for half-open or b − a + 1 numbers for closed integer blocks. Adding the lengths of the raw intervals counts overlaps twice. Use long if the total can pass 2³¹ − 1." }
  ],
  contrast: {
    pattern: "sweep-line",
    text: `<p><b>Merge, or sweep with events?</b> A merge tells you which points are covered and by how many disjoint blocks. It does not tell you how many intervals are active at the same moment. For "the fewest rooms" or "the busiest minute", the chain [1, 2], [2, 3], [3, 4] is one merged block of three intervals, yet no point lies in more than two of them; counting the block's size gives 3 instead of 2 (P2406#w3 is exactly that bug). The cue is the question: "combine", "free time", "coverage" call for a merge; "at the same time", "how many at once", "rooms", "peak" call for events sorted by time (lesson 13.3).</p>`
  }
};
