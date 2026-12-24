// Lesson 13.2 · Greedy interval scheduling. Outputs were recorded with Java 21.0.13 from the files
// in practice/examples/m13-l2/.
const T = t => 130 + t * 7.4;   // minute scale of the first diagram (0..60)
const bar = (a, b, y, cls) => `<rect class="${cls}" x="${T(a)}" y="${y}" width="${T(b) - T(a)}" height="18" rx="4"/>`;
const req = (a, b, y) => `<text class="t-s" x="8" y="${y + 14}">[${a}, ${b})</text>${bar(a, b, y, "c-box")}`;
const X = t => 40 + t * 5.2;    // abstract time scale of the second diagram (0..100)
const blk = (a, b, y, cls, label) => `<rect class="${cls}" x="${X(a)}" y="${y}" width="${X(b) - X(a)}" height="22" rx="4"/><text class="t" x="${(X(a) + X(b)) / 2}" y="${y + 16}" text-anchor="middle">${label}</text>`;

export default {
  id: "m13-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m13-l1", "m07-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>One resource, many requests that each need it for a stretch of time, and you want to accept as many as possible. Always take the request that finishes first among those that still fit, then repeat. Finishing first leaves the most time for everything after it, and a short swap argument proves that this simple rule is never worse than any cleverer plan.</p>`,
  analogy: {
    text: `<p>Planning a day at a film festival with one ticket at a time: of the shows you could still reach, pick the one that lets you out of the hall soonest. However long or early a show starts, what matters for the rest of the day is when you are free again.</p>`,
    limit: `<p>At a festival you might prefer a longer, better film; the moment requests carry different values, the earliest-finish rule no longer gives the best total, and the problem needs dynamic programming instead.</p>`
  },
  how: `<p><b>The problem.</b> One resource, such as a washing line, a track possession or a meeting room, and n requests, each a half-open interval [start, end). Choose the largest set of requests that pairwise do not overlap. This is <i>activity selection</i>. The same question hides behind other wordings: the fewest requests to remove so that the rest do not overlap is n minus the largest compatible set (LeetCode 435), and the longest chain of pairs where each starts after the previous one ends is the largest compatible set again (646).</p>
<p><b>The rule: earliest end first.</b> Sort by end. Walk the intervals and keep one whenever it starts at or after the end of the last interval kept; otherwise skip it. One comparison per interval, so the whole method is the O(n log n) sort plus an O(n) pass. Start the "last end" below every possible start (<code>Integer.MIN_VALUE</code>, or a <code>long</code> at <code>Long.MIN_VALUE</code>), because starts can be negative.</p>
<p><b>Why the end, and not the start or the length.</b> Three natural rules, tried on the same five requests (first diagram): the earliest start keeps [0, 60) and blocks everything else, 1 request; the shortest first keeps [13, 18), which straddles two others, 2 requests; the earliest end keeps 3, the best possible. Rules that look at the start or the length say nothing about how much room an interval leaves for the rest; the end says exactly that. Even "the request with the fewest conflicts" fails, only more rarely: the module lab finds it wrong on 1 of 2 000 random inputs, which is why a passing stress test is not a proof.</p>
<p><b>The exchange argument.</b> Let g be the interval that ends first, and take any best solution O. Look at O's first interval o, by end. Every other interval of O starts at or after o's end, and g ends no later than o, so all of them also start at or after g's end. Replacing o by g therefore gives a solution of the same size that contains g (second diagram). So some best solution keeps g. After keeping g, the intervals that can still join are exactly those that start at or after g's end, and the same argument applies to them. By induction the greedy keeps as many intervals as the best solution.</p>
<p><b>Stabbing with the fewest points (LeetCode 452).</b> Each interval must contain at least one chosen point, such as one arrow per balloon or one batch of reminders per passenger window. Sort by end again; when an interval is not yet stabbed, place a point at its end, the latest moment that still serves it, and skip every interval that contains that point. The intervals that forced a new point are pairwise disjoint, and each needs its own point, so no plan uses fewer: the greedy proves its own optimality. These are closed intervals, so an interval that starts exactly at the point is stabbed: test <code>start &gt; last</code> for a new point.</p>
<p><b>Read the ends every time.</b> Non-overlapping Intervals treats [1, 2] and [2, 3] as compatible, so keep with <code>start &gt;= lastEnd</code>. Maximum Length of Pair Chain needs the next pair to start strictly after the previous one ends, so keep with <code>start &gt; lastEnd</code>. Balloons that only touch share an arrow. The greedy is the same; the comparison changes.</p>
<p><b>When greedy on start times works after all.</b> The sort key alone is not the rule; the rule is what you keep on a conflict. Sorting by start and, on each conflict, keeping the interval that ends earlier is correct, because it always holds the earliest-ending interval of the current clash. Sorting by start descending, taking the latest start first, is also correct: it is the earliest-end rule with time running backwards. What fails is keeping the interval that starts first.</p>`,
  diagrams: [
    {
      id: "three-rules", title: "Three greedy rules on the same five requests",
      alt: "Five half-open requests on a minute scale from 0 to 60: [0, 60), [5, 15), [13, 18), [16, 26) and [30, 40). Below, what each rule keeps. Earliest end keeps [5, 15), [16, 26) and [30, 40): 3 requests, the best possible. Earliest start keeps only [0, 60), which overlaps all the others: 1 request. Shortest first keeps [13, 18), which overlaps both [5, 15) and [16, 26), and then [30, 40): 2 requests.",
      svg: `<svg viewBox="0 0 600 262" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="8" y="18">Requests, half-open [start, end)</text>
${req(0, 60, 30)}${req(5, 15, 54)}${req(13, 18, 78)}${req(16, 26, 102)}${req(30, 40, 126)}
<text class="t t-b" x="8" y="166">What each rule keeps</text>
<text class="t-s" x="8" y="190">earliest end: 3</text>${bar(5, 15, 176, "c-hl")}${bar(16, 26, 176, "c-hl")}${bar(30, 40, 176, "c-hl")}
<text class="t-s" x="8" y="218">earliest start: 1</text>${bar(0, 60, 204, "c-alt")}
<text class="t-s" x="8" y="246">shortest first: 2</text>${bar(13, 18, 232, "c-alt")}${bar(30, 40, 232, "c-alt")}
</svg>`
    },
    {
      id: "exchange", title: "The exchange argument: swap the best solution's first interval for g",
      alt: "Top row: g, the interval that ends first of all. Middle row: a best solution O with intervals o, o2 and o3; o is its first interval by end and ends later than g. Every later interval of O starts after o ends, and so after g ends. Bottom row: O with o replaced by g, still without overlaps and with the same number of intervals.",
      svg: `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="36">greedy</text>${blk(8, 30, 20, "c-hl", "g")}
<text class="t-s" x="8" y="96">best O</text>${blk(22, 46, 80, "c-alt", "o")}${blk(50, 70, 80, "c-box", "o2")}${blk(76, 96, 80, "c-box", "o3")}
<path class="ln-dash" d="M ${X(30)} 14 L ${X(30)} 112"/><path class="ln-dash" d="M ${X(46)} 74 L ${X(46)} 112"/>
<text class="t-s" x="${X(30)}" y="130" text-anchor="middle">g ends</text><text class="t-s" x="${X(46) + 4}" y="130">o ends later</text>
<text class="t-s" x="8" y="176">O − o + g</text>${blk(8, 30, 160, "c-hl", "g")}${blk(50, 70, 160, "c-box", "o2")}${blk(76, 96, 160, "c-box", "o3")}
<text class="t-s" x="40" y="214">o2 starts after o ends, so after g ends: same size, no overlap.</text>
</svg>`
    }
  ],
  example: {
    title: "One washing line, and the fewest reminder batches",
    tabs: [
      { label: "WashingLine.java", file: "practice/examples/m13-l2/WashingLine.java",
        output: "requests: [0, 60) [5, 15) [13, 18) [16, 26) [30, 40)\nearliest end   keeps 3: [5, 15) [16, 26) [30, 40)\nearliest start keeps 1: [0, 60)\nshortest first keeps 2: [13, 18) [30, 40)\ntemplate maxKept: 3, brute force: 3, so the fewest refusals is 2\n" },
      { label: "ReminderBatches.java", file: "practice/examples/m13-l2/ReminderBatches.java",
        output: "windows: [[1, 4], [2, 6], [5, 8], [7, 9], [3, 5], [9, 12]]\nsend at minutes [4, 8, 12]: 3 batches\nwindows that forced a send: [[1, 4], [5, 8], [9, 12]], pairwise disjoint, so every plan needs 3\n" }
    ],
    note: `<p>Run each with <code>java --source 21 WashingLine.java</code> (and so on). <b>WashingLine</b> runs one generic greedy with three keys and checks the earliest-end template against a brute force over all 32 subsets. The requests are half-open, so a rake may start the minute the previous one leaves. <b>ReminderBatches</b> is the stabbing version on closed windows: each send goes at the deadline of the earliest window not yet served, and the windows that forced a send share no minute, which proves that 3 batches is the minimum.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The earliest-end greedy runs on <code>[[1, 4], [3, 5], [4, 7], [6, 8], [7, 9]]</code> twice: first reading the intervals as half-open (keep when <code>start &gt;= lastEnd</code>), then as closed (keep when <code>start &gt; lastEnd</code>). How many does it keep each time? Answer as two numbers.</p>`,
      answer: "3 2", accept: ["3 2", "3, 2", "3 and 2", "3,2"],
      explain: `<p>Sorted by end the order is unchanged. Half-open: keep [1, 4]; [3, 5] starts before 4; [4, 7] starts exactly at 4 and is kept; [6, 8] starts before 7; [7, 9] starts at 7 and is kept: 3. Closed: [4, 7] shares the point 4 with [1, 4] and is skipped, [6, 8] is kept, [7, 9] shares 7 with it: 2. <code>TouchRule.java</code> prints <code>half-open: 3 kept</code> and <code>closed: 2 kept</code>.</p>` },
    { type: "choose", q: `<p>Which sentence is the step that makes the exchange argument work?</p>`,
      options: [
        { t: "g ends no later than o, so every other interval of the best solution, which starts after o ends, also starts after g ends", ok: true, why: "That is what makes the swap safe: replacing o by g cannot create an overlap, and the size stays the same." },
        { t: "g is the shortest interval, so it overlaps the fewest others", ok: false, why: "Length is not the key; the shortest interval can straddle two compatible ones, as [13, 18) does in the worked example." },
        { t: "g starts first, so it never overlaps anything to its left", ok: false, why: "Starting first says nothing about how far g reaches to the right; [0, 60) starts first and blocks everything." },
        { t: "Sorting by end makes every interval compatible with the next one", ok: false, why: "Sorting changes the order, not the intervals; the loop still has to skip the ones that overlap." }
      ] },
    { type: "fixbug", q: `<p>The fewest arrows for balloons given as closed intervals. With <code>[[-2147483646, -2147483645], [2147483646, 2147483647]]</code> this returns 1 instead of 2. Fix the sort line.</p>`,
      code: "int[][] sorted = points.clone();\nArrays.sort(sorted, (a, b) -> a[1] - b[1]);\nint count = 0;\nlong arrow = Long.MIN_VALUE;\nfor (int[] p : sorted) {\n    if (p[0] > arrow) {\n        count++;\n        arrow = p[1];\n    }\n}",
      answer: "Arrays.sort(sorted, Comparator.comparingInt(a -> a[1]));",
      accept: ["Arrays.sort(sorted, Comparator.comparingInt(a -> a[1]));", "Arrays.sort(sorted, (a, b) -> Integer.compare(a[1], b[1]));", "Arrays.sort(sorted, Comparator.comparingInt(a -> a[1]))", "Arrays.sort(sorted,(a,b)->Integer.compare(a[1],b[1]));"],
      explain: `<p>−2147483645 − 2147483647 overflows to a positive number, so the comparator claims the first balloon ends later. The sort puts the far-right balloon first, its arrow at 2147483647 seems to burst the other one too, and the answer is 1. <code>Comparator.comparingInt</code> compares with <code>Integer.compare</code> and cannot overflow. <code>ArrowsOverflow.java</code> prints <code>subtraction: 1</code> and <code>comparingInt: 2</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m13-l2/TouchRule.java", run: true, output: "half-open: 3 kept\nclosed:    2 kept\n" },
    { file: "practice/examples/m13-l2/ArrowsOverflow.java", run: true, output: "subtraction: 1\ncomparingInt: 2\n" }
  ],
  mistakes: [
    { mistake: `<p>Sorting by start and keeping whatever starts first.</p>`, fix: `<p>A long early interval blocks many short ones: for [[1, 10], [2, 3], [4, 5]] it deletes 2 instead of 1 (P0435#w1). Sort by end, or sort by start and on each conflict keep the interval that ends earlier.</p>` },
    { mistake: `<p>Using the same comparison for every interval problem: <code>&gt;=</code> where touching is a conflict, or <code>&gt;</code> where touching is allowed.</p>`, fix: `<p>Non-overlapping Intervals allows [1, 2] with [2, 3] (<code>&gt;=</code>; P0435#w2 uses <code>&gt;</code>), Pair Chain does not (<code>&gt;</code>), and balloons that touch share an arrow (<code>start &gt; arrow</code> for a new arrow). Write the reason next to the comparison.</p>` },
    { mistake: `<p>Starting the last end at 0.</p>`, fix: `<p>Starts can be negative, and an interval such as [−5, −1] then looks as if it clashes with a kept interval that does not exist (P0435#w3). Start below every possible start: <code>Integer.MIN_VALUE</code>, a <code>long</code> at <code>Long.MIN_VALUE</code>, or keep the first interval explicitly.</p>` },
    { mistake: `<p>Sorting with <code>(a, b) -&gt; a[1] - b[1]</code> when the ends span the whole <code>int</code> range.</p>`, fix: `<p>Minimum Number of Arrows allows ends from −2³¹ to 2³¹ − 1, so the subtraction overflows and the order is wrong. Use <code>Comparator.comparingInt(a -&gt; a[1])</code>.</p>` },
    { mistake: `<p>Returning the number kept when the question asks for the number removed, or the reverse.</p>`, fix: `<p>Name the variable after what it counts (<code>kept</code>), and turn it into the answer in the return line: <code>n − kept</code> removals for 435, <code>kept</code> itself for a chain.</p>` }
  ],
  production: `<p>Earliest-finish-first is the textbook rule for unit-value requests on one resource, and it appears wherever a single resource is booked from a list known in advance: an engineering possession of one stretch of track, a test rig, an operating theatre, a recording studio, a ground-station antenna that can follow one satellite pass at a time. The stabbing version is batching: sending notifications in the fewest batches so that every message goes out inside its window, or running a clean-up job the fewest times so that every request's deadline window contains a run. Real schedulers rarely stop there, because requests carry priorities, revenue or penalties; then the greedy is no longer optimal, and systems switch to weighted interval scheduling (dynamic programming over the requests sorted by end) or to integer programming solvers. Knowing which assumption the greedy needs, unit values and one resource, is what lets you spot that switch. In Rail Saathi, the depot's single washing line takes the most rakes per night with this rule, and journey reminders go out in the fewest batches with the stabbing rule.</p>`,
  deeper: `<p><b>"Greedy stays ahead".</b> A second proof compares the two solutions step by step: if the greedy picks g₁, g₂, … and a best solution, sorted by end, is o₁, o₂, …, then by induction end(g_k) ≤ end(o_k) for every k. The base case holds because g₁ ends first of all; for the step, o_{k+1} starts after end(o_k) ≥ end(g_k), so it was still available to the greedy, which picked something ending no later. If the best solution had more intervals, its next one would also have been available to the greedy, a contradiction.</p>
<p><b>A min–max equality.</b> For intervals on a line, the largest number of pairwise disjoint intervals equals the smallest number of points that stab them all. The stabbing greedy proves it constructively: its points and the intervals that forced them have the same count. In graph terms, interval graphs are perfect, so their largest independent set equals their smallest clique cover.</p>
<p><b>Values break the greedy.</b> With a profit on each request (LeetCode 1235), sort by end and let best[i] be the best profit using the first i requests: best[i] = max(best[i − 1], profit[i] + best[p(i)]), where p(i), the last request ending at or before request i starts, comes from a binary search over the ends. O(n log n), and the argument is optimal substructure, not an exchange (M22).</p>
<p><b>k resources.</b> With k identical washing lines, sort by end and give each request to the line that became free most recently but not after the request starts, found with <code>TreeMap.floorKey</code> on a multiset of free times; if none is free, refuse it. The exchange argument extends to this choice (CSES 1632, Movie Festival II).</p>
<p><b>Fewest conflicts is wrong, but rarely.</b> Taking the request that overlaps the fewest others looks clever and passes most tests: the lab's random search with 2 000 inputs catches it once. Counterexamples need several layers of overlapping requests, which random small inputs seldom produce. An exchange argument either exists or it does not, so prove the rule before trusting it.</p>`,
  interview: {
    answer: `<p>"Removing the fewest intervals is the same as keeping the most that don't overlap, so I'll compute the largest compatible set and return n minus it. Touching intervals are compatible here, so I read them as half-open. I sort by end, because the interval that finishes first leaves the most room for the rest. Then I walk once with lastEnd starting below every start, and keep an interval whenever its start is at least lastEnd, moving lastEnd to its end. The correctness argument is an exchange: take any best solution and its first interval by end; swapping it for the earliest-ending interval can't create an overlap, because everything after it starts after an even later end. So some best solution agrees with my first choice, and the rest is the same problem on what's left. It's O(n log n) for the sort and O(n) for the pass, with O(n) space for the sorted copy. Sorting by start fails: one long early interval would block three short ones. I'd test touching intervals, identical intervals, negative coordinates and one interval covering a chain."</p>`,
    followups: [
      { q: "Why does sorting by start fail, and can it ever work?", a: "Keeping whatever starts first can keep [1, 10] and lose [2, 3] and [4, 5]. It works only with a different conflict rule: sort by start, and when the next interval overlaps the one you hold, keep whichever ends earlier. That always holds the earliest-ending interval of the clash, which is the same greedy in disguise." },
      { q: "What if each interval had a profit and you wanted the most profit, not the most intervals?", a: "Then the greedy fails: one valuable long interval can beat three cheap short ones. I'd sort by end and do a DP where best[i] is the max of skipping interval i or taking it plus best at the last interval ending before it starts, found by binary search. That's O(n log n)." }
    ]
  },
  recall: {
    line: "Most non-overlapping or fewest removals: sort by end, keep when start ≥ lastEnd (half-open). Fewest stabbing points: sort by end, new point at the end when start > last. Proof: exchange the first interval.",
    cards: [
      { front: "Which cue points to greedy-by-end interval scheduling?", back: "One resource, unit-value requests, and the most that can be accepted, or the fewest to remove so that the rest do not overlap, or the fewest points that stab every interval." },
      { front: "Invariant of the earliest-end loop?", back: "No choice among the intervals seen so far keeps more than kept, and none that keeps that many ends earlier than lastEnd." },
      { front: "The exchange argument in one sentence?", back: "Swap the best solution's first interval o for the earliest-ending g: g ends no later than o, so everything after o still fits; same size, so some best solution contains g." },
      { front: "Cost of greedy interval scheduling in Java?", back: "O(n log n) for Arrays.sort on the int[] rows (TimSort with a comparator) plus an O(n) pass; O(n) extra space for the sorted copy." },
      { front: "Java trap in Minimum Number of Arrows to Burst Balloons?", back: "Ends span the whole int range, so (a, b) -> a[1] - b[1] overflows. Use Comparator.comparingInt(a -> a[1]), and start the last arrow at Long.MIN_VALUE or keep the first balloon explicitly." }
    ]
  },
  references: [
    { title: "USACO Guide: Greedy Algorithms with Sorting (the scheduling problem)", url: "https://usaco.guide/silver/greedy-sorting" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 6 (greedy algorithms: scheduling)", url: "https://cses.fi/book/book.pdf" },
    { title: "Java SE 21 API: Arrays.sort with a Comparator", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#sort(T%5B%5D,java.util.Comparator)" }
  ],
  quick: [
    { type: "single", q: "To keep the most non-overlapping intervals on one resource, which interval does the greedy take first?",
      options: [
        { t: "The one that ends first", ok: true, why: "It leaves the most room for the rest, and the exchange argument shows some best solution contains it." },
        { t: "The one that starts first", ok: false, why: "A long early interval can block many short ones: [[1, 10], [2, 3], [4, 5]]." },
        { t: "The shortest one", ok: false, why: "A short interval can straddle two compatible ones, as [13, 18) does between [5, 15) and [16, 26)." }
      ] },
    { type: "short", q: "n intervals, and the earliest-end greedy keeps k of them. What does Non-overlapping Intervals (435) return? (Write it as an expression.)",
      answers: ["n - k", "n-k", "n − k"], why: "The fewest removals is everything that the largest compatible set does not keep." },
    { type: "single", q: "For the fewest arrows on closed balloon intervals, when does the loop shoot a new arrow?",
      options: [
        { t: "When the balloon's start is greater than the last arrow's position", ok: true, why: "A balloon that starts exactly at the arrow contains it, because the intervals are closed." },
        { t: "When the balloon's start is greater than or equal to the last arrow's position", ok: false, why: "That shoots a second arrow for balloons that only touch, such as [1, 2] and [2, 3], which one arrow at 2 bursts." },
        { t: "When the balloon's end is greater than the last arrow's position", ok: false, why: "After sorting by end every later end is at least the arrow, so this would shoot an arrow for every balloon." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "One resource (a room, a line, a machine) and the most requests it can take, or the fewest to remove so that the rest do not overlap",
      "A chain of pairs where each must start after the previous one ends",
      "The fewest points, arrows, checks or batches so that every interval contains one",
      "Every request is worth the same, and n is up to 10⁵, so a DP over pairs is too slow"
    ],
    not: [
      "Not when every request must be served and you choose the number of rooms: count overlaps with a sweep (13.3)",
      "Not when requests carry profits or weights: weighted interval scheduling needs DP with binary search (M22)",
      "Not when you combine overlapping intervals into blocks: sort by start and merge (13.1)"
    ]
  },
  idea: "Sort by end and keep every interval that fits after the last one kept, because the interval that finishes first leaves the most room.",
  invariant: "// no choice among byEnd[0..i) keeps more than kept intervals, and none that keeps that many ends before lastEnd",
  correctness: `<p><b>Greedy choice (exchange argument).</b> Let g be an interval with the smallest end, and let O be any largest set of pairwise non-overlapping intervals. Order O by end and let o be its first interval. Every other interval of O starts at or after o's end, because it does not overlap o and ends later. Since g ends no later than o, those intervals also start at or after g's end, so O − {o} + {g} has no overlaps and the same size. Some largest set therefore contains g.</p>
<p><b>Optimal substructure.</b> Once g is kept, an interval can join only if it starts at or after g's end; every other interval overlaps g. What remains is the same problem on those intervals, and by the same argument it is safe to keep the one among them that ends first.</p>
<p><b>The loop, as an invariant.</b> Claim: after processing byEnd[0..i), kept is the size of a largest compatible set among those intervals, and lastEnd is the smallest last end that a compatible set of that size can have. <i>Initialisation:</i> nothing processed, kept = 0 and lastEnd lies below every start. <i>Maintenance:</i> let x be the next interval; it ends at or after every interval before it. If x starts at or after lastEnd, it fits after the set that ends at lastEnd, so kept + 1 intervals are possible, and no more, because removing x from any compatible set leaves a set among byEnd[0..i). Every set of size kept + 1 must contain x, so its last end is x's end, which the code stores. If x starts before lastEnd, a set of size kept + 1 would contain x, and without x it would be a set of size kept whose intervals all end at or before x's start, which is earlier than lastEnd: impossible, because lastEnd is the smallest such end. A set of size kept that uses x ends at x's end, no earlier than lastEnd, so kept and lastEnd both stay as they are. <i>Termination:</i> kept is the size of a largest compatible set, and n − kept is the fewest removals.</p>
<p><b>Stabbing.</b> The intervals that forced a new point are pairwise disjoint: each one starts after the previous point, which is the previous forcing interval's end. Disjoint intervals need different points, so every plan uses at least as many points as the greedy places, and the greedy's points stab everything, because a skipped interval contains the current point.</p>`,
  cost: `<p><b>Time.</b> <code>intervals.clone()</code> is O(n). <code>Arrays.sort</code> on the rows with <code>Comparator.comparingInt</code> is TimSort on objects, O(n log n) comparisons: about 1.7 · 10⁶ for n = 10⁵. The pass is one comparison and at most two assignments per interval, O(n). Total O(n log n).</p>
<p><b>Space.</b> O(n): the cloned array of references and TimSort's buffer of up to n/2 references. The pass itself uses two variables.</p>
<p><b>Against the alternatives.</b> Trying every subset is O(2ⁿ · n²). The DP "longest chain ending at interval i" over intervals sorted by start compares every pair, O(n²): about 5 · 10⁹ steps at n = 10⁵, which the module lab's harness stops at its 2-second limit (P0435#w4).</p>`,
  template: {
    file: "practice/templates/m13-l2.java",
    varies: `<p>What varies between problems: the <b>comparison</b> (<code>start &gt;= lastEnd</code> when touching is allowed, <code>&gt;</code> when it is not), the <b>update</b> (count a kept interval, or place a stabbing point at the end), and the <b>return</b> (kept, n − kept, or the number of points). The sort key, the end, does not vary.</p>`
  },
  trace: {
    widget: "array", engine: "interval-schedule",
    input: { intervals: [[0, 6], [1, 3], [2, 5], [3, 4], [4, 7], [6, 9], [8, 9]] },
    intro: `<p>Touching intervals are compatible here. Predict each step: the first interval after sorting by end, the starting value of <code>end</code>, and for each interval whether it is kept or removed. Watch [3, 4] after [1, 3], and the two intervals that end at 9: the stable sort keeps them in input order.</p>`,
    second: { input: { intervals: [[5, 8], [1, 2], [2, 4], [3, 6], [7, 9]] }, columns: ["i", "end", "kept", "removed"],
      intro: `<p>Now fill the table for a second input without the visualiser: one row per interval in order of end, with the last kept end and both counters after the decision. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the fewest-points (stabbing) greedy in order and indent it",
    lines: [
      { code: "int[][] byEnd = points.clone();", indent: 0 },
      { code: "Arrays.sort(byEnd, Comparator.comparingInt(p -> p[1]));", indent: 0 },
      { code: "int arrows = 0;", indent: 0 },
      { code: "long last = Long.MIN_VALUE;", indent: 0 },
      { code: "for (int[] p : byEnd) {", indent: 0 },
      { code: "if (p[0] > last) {", indent: 1 },
      { code: "arrows++;", indent: 2 },
      { code: "last = p[1];", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return arrows;", indent: 0 }
    ],
    distractors: [
      { code: "Arrays.sort(byEnd, (a, b) -> a[1] - b[1]);", indent: 0, defect: "overflow", why: "With ends near ±2³¹ the subtraction overflows and the order is wrong: two far-apart balloons get one arrow." },
      { code: "if (p[0] >= last) {", indent: 1, defect: "off-by-one", why: "A closed interval that starts exactly at the last arrow already contains it; >= shoots a second arrow for [1, 2] and [2, 3]." },
      { code: "last = p[0];", indent: 2, defect: "greedy", why: "An arrow at the start serves fewer later intervals than one at the end: for [[1, 4], [2, 5]] it needs 2 arrows instead of 1." }
    ]
  },
  ladder: {
    warmup: ["P0646"],
    core: ["P0435", "P0452"],
    stretch: ["P1288"],
    disguised: ["P0763"],
    deeper: [
      { title: "CSES 1629 Movie Festival", url: "https://cses.fi/problemset/task/1629" },
      { title: "CSES 1632 Movie Festival II", url: "https://cses.fi/problemset/task/1632" },
      { title: "CSES 1140 Projects (weighted, with DP)", url: "https://cses.fi/problemset/task/1140" }
    ]
  },
  bugs: [{ ref: "P0435#w1" }, { ref: "P0435#w2" }, { ref: "P0435#w3" }],
  whatIf: [
    { q: "What if each request has a profit and the goal is the most profit?", a: "The exchange breaks: g may be cheap and o valuable. Sort by end and use DP, best[i] = max(best[i − 1], profit[i] + best[p(i)]), with p(i) found by binary search over the ends: O(n log n) (LeetCode 1235, M22)." },
    { q: "What if there are k identical resources instead of one?", a: "Still sort by end, but keep a multiset of the times at which each resource becomes free; give each request to the resource freed most recently at or before its start (TreeMap.floorKey), or refuse it. O(n log k) (CSES 1632)." },
    { q: "What if every request must be served and you choose how many resources to open?", a: "That is a different question: the answer is the largest number of requests active at one moment, found with a sweep over start and end events or a min-heap of end times (lesson 13.3)." },
    { q: "What if the intervals are closed, so touching ones clash?", a: "Keep with start > lastEnd instead of >=. Nothing else changes; the exchange argument does not depend on how touching is treated, only on using the same rule everywhere." }
  ],
  contrast: {
    pattern: "dp-1d",
    text: `<p><b>Greedy or DP?</b> The earliest-end greedy needs two assumptions: every request is worth the same, and there is one resource. If the statement gives each interval a profit, a weight or a length to maximise ("the most total minutes", "the highest fare total"), one long valuable interval can beat several short ones and the exchange argument fails; use DP over the intervals sorted by end with a binary search for the last compatible one (Maximum Profit in Job Scheduling, 1235). If the statement only counts intervals, as in 435, 452 and 646, the greedy is correct and the DP is an O(n²) detour.</p>`
  }
};
