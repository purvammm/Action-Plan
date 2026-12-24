// Lesson 13.3 · Sweep lines with events. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m13-l3/.
const SESSIONS = [[0, 5], [2, 6], [5, 9], [6, 8], [8, 12], [9, 10]];
const ST = t => 60 + t * 42;                  // minutes 0..12 of the first diagram
const COUNT = [[0, 2, 1], [2, 5, 2], [5, 6, 2], [6, 8, 2], [8, 9, 2], [9, 10, 2], [10, 12, 1]];
const SX = t => 40 + t * 36;                  // minutes 0..15 of the second diagram
const PROFILE = [[1, 2, 30], [2, 4, 50], [4, 5, 30], [5, 6, 20], [6, 8, 40], [8, 9, 20], [10, 14, 30]];
const POINTS = [[1, 30], [2, 50], [4, 30], [5, 20], [6, 40], [8, 20], [9, 0], [10, 30], [14, 0]];

export default {
  id: "m13-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m13-l1", "m05-l4", "m12-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Instead of comparing intervals with each other, walk along time and count. Each interval becomes two events: +1 where it starts and −1 where it stops. Sort the events and keep a running total: at every moment it tells you how many intervals are active, and its highest value answers "how many rooms", "how many at once" or "is the car ever over capacity".</p>`,
  analogy: {
    text: `<p>The counter at a car park barrier. Every car that drives in adds one, every car that drives out takes one away, and the display always shows how many cars are inside. The busiest moment of the day is simply the highest number the display ever showed.</p>`,
    limit: `<p>The barrier sees the cars in the order they arrive; with a list of intervals you must sort the events yourself, and when a car leaves in the same minute as another arrives, you have to decide which click comes first.</p>`
  },
  how: `<p><b>Events.</b> A half-open interval [s, e) becomes two events, (s, +1) and (e, −1). Sort the 2n events by time and add each change to a running sum <code>active</code>. After the events at time t, <code>active</code> is the number of intervals that contain t, and its maximum over the sweep is the <i>depth</i>: the largest number of intervals that share a moment (first diagram). Nothing is compared pairwise, so the cost is the sort, O(n log n).</p>
<p><b>The tie order at equal times.</b> When one interval ends at t and another starts at t, the order of their two events decides the answer. For half-open intervals they do not overlap, so the −1 must come first: sort by time, then by the change, with <code>Comparator.&lt;int[]&gt;comparingInt(e -&gt; e[0]).thenComparingInt(e -&gt; e[1])</code>, because −1 &lt; +1. For closed intervals [l, r] they do overlap at t; the clean fix for whole numbers is to put the end event at r + 1, the first moment the interval no longer covers, and keep −1 first. In the worked example the same six sessions give a peak of 2 with ends first, 3 with starts first, and 3 when read as closed. Without a tie rule, <code>Arrays.sort</code> keeps equal times in input order, so the bug shows up only for some inputs.</p>
<p><b>Two sorted arrays instead of events.</b> The count only needs how many intervals have started and how many have ended by each moment, not which start belongs to which end. So you may copy the starts and the ends into two <code>int</code> arrays, sort both, and walk them with two pointers: take the next start while it is strictly before the next end (ends first on ties), otherwise take the next end. Same O(n log n), no event objects. Both arrays must be sorted; sorting only one pairs the wrong values.</p>
<p><b>A difference array when coordinates are small.</b> If the times are whole numbers in a small range, such as the 1 440 minutes of a day, skip the sort: <code>diff[s]++</code> and <code>diff[e]--</code> for half-open intervals, <code>diff[r + 1]--</code> for closed ones, then one running sum gives the count at every coordinate (lesson 5.4). O(n + C) time and C + 1 slots. No tie rule is needed, because all the changes at one coordinate are applied together before you read it. The trace below uses this form.</p>
<p><b>The fewest rooms equal the depth.</b> To give every interval a room (a server, a group, a machine) so that overlapping intervals never share one, you need exactly the depth. At least the depth: at the deepest moment, that many intervals pairwise overlap, so they need different rooms. At most the depth: take the intervals in order of start and reuse any room whose last interval has already ended; a new room opens only when every open room is busy at the new start, and then all of those intervals and the new one contain that moment. A min-heap of end times runs that assignment: if the earliest end is at or before the next start, reuse that room (<code>poll</code>), then <code>offer</code> the new end; the heap's size at the end is the number of rooms. Divide Intervals Into Minimum Number of Groups (2406) asks the same question for closed intervals.</p>
<p><b>Weighted events: car pooling revisited.</b> Car Pooling (1094) is the same sweep with weights: a trip adds its passengers at the pick-up point and removes them at the drop-off point, and passengers leave before new ones board at the same point, so −1 events come first again. The answer is whether the running sum ever exceeds the capacity. In lesson 5.4 it was a difference-array problem, because the locations run only from 0 to 1 000; the event sweep works for any coordinates.</p>
<p><b>The skyline: a heap with lazy deletion.</b> In The Skyline Problem (218), each building [left, right, height] covers [left, right), and the outline at x is the height of the tallest building that covers x. Counting is not enough: the sweep must know the maximum of the active set while buildings enter and leave. A max-heap of (height, right) gives the maximum in O(1), but <code>PriorityQueue.remove(Object)</code> costs O(n). So remove lazily (lesson 12.2): at each distinct x, offer the buildings that start at x, then poll while the top has already ended (right ≤ x). Ended buildings below the top stay in the heap until they reach it, which is harmless because only the top is read. Report [x, height] whenever the height changes (second diagram). Each building is offered once and polled at most once: O(n log n).</p>`,
  diagrams: [
    {
      id: "events", title: "Six sessions, their +1 and −1 events, and the running count",
      alt: "Six half-open sessions on a minute scale from 0 to 12: [0, 5), [2, 6), [5, 9), [6, 8), [8, 12) and [9, 10). Below them, the running count of open sessions as a step chart: 1 from 0 to 2, then 2 until minute 10, then 1 until 12, then 0. A dashed line at minute 5 marks a tie: the −1 of [0, 5) is processed before the +1 of [5, 9), so the count goes 2, 1, 2 and never reaches 3. The peak is 2.",
      svg: `<svg viewBox="0 0 600 296" xmlns="http://www.w3.org/2000/svg">
${SESSIONS.map(([a, b], k) => `<text class="t-s" x="8" y="${36 + k * 22}">[${a}, ${b})</text><rect class="c-box" x="${ST(a)}" y="${24 + k * 22}" width="${ST(b) - ST(a)}" height="16" rx="3"/>`).join("")}
<path class="ln-dash" d="M ${ST(5)} 18 L ${ST(5)} 160"/><path class="ln-dash" d="M ${ST(5)} 186 L ${ST(5)} 262"/>
<text class="t-s" x="8" y="176">Minute 5: the −1 of [0, 5) comes before the +1 of [5, 9), so the count stays at 2.</text>
<text class="t-s" x="8" y="214">active</text>
${COUNT.map(([a, b, c]) => `<rect class="c-hl" x="${ST(a)}" y="${262 - c * 24}" width="${ST(b) - ST(a)}" height="${c * 24}"/><text class="t" x="${(ST(a) + ST(b)) / 2}" y="${256 - c * 24}" text-anchor="middle">${c}</text>`).join("")}
<path class="ln" d="M ${ST(0)} 262 L ${ST(12)} 262"/>
${[0, 2, 5, 6, 8, 9, 10, 12].map(t => `<text class="t-s" x="${ST(t)}" y="280" text-anchor="middle">${t}</text>`).join("")}
<text class="t t-b" x="${ST(12)}" y="294" text-anchor="end">peak 2</text>
</svg>`
    },
    {
      id: "skyline", title: "The fare profile: key points only where the highest rule in force changes",
      alt: "The surcharge in force over minutes 0 to 15 as a step outline, with each step labelled by its value: 30 from minute 1, 50 from 2, 30 from 4, 20 from 5, 40 from 6, 20 from 8, 0 from 9, 30 from 10 and 0 from 14. A dot marks each change, and the key points [minute, extra] are listed below: [1, 30], [2, 50], [4, 30], [5, 20], [6, 40], [8, 20], [9, 0], [10, 30], [14, 0]. The rules [10, 12) and [12, 14) both add 30, so there is no key point at minute 12.",
      svg: `<svg viewBox="0 0 600 290" xmlns="http://www.w3.org/2000/svg">
${PROFILE.map(([a, b, h]) => `<rect class="c-hl" x="${SX(a)}" y="${220 - h * 3}" width="${SX(b) - SX(a)}" height="${h * 3}"/><text class="t-s" x="${(SX(a) + SX(b)) / 2}" y="${212 - h * 3}" text-anchor="middle">${h}</text>`).join("")}
<path class="ln" d="M ${SX(0)} 220 L ${SX(15)} 220"/>
${POINTS.map(([x, h]) => `<circle class="c-alt" cx="${SX(x)}" cy="${220 - h * 3}" r="4"/>`).join("")}
${[0, 5, 10, 15].map(t => `<text class="t-s" x="${SX(t)}" y="238" text-anchor="middle">${t}</text>`).join("")}
<text class="t-s" x="40" y="260">Key points: ${POINTS.map(([x, h]) => `[${x}, ${h}]`).join(" ")}</text>
<text class="t-s" x="40" y="280">[10, 12) and [12, 14) both add ₹30, so the outline stays flat: no key point at 12.</text>
</svg>`
    }
  ],
  example: {
    title: "Peak sessions on the booking app, and the surge-fare profile",
    tabs: [
      { label: "PeakSessions.java", file: "practice/examples/m13-l3/PeakSessions.java",
        output: "sessions: [0, 5) [2, 6) [5, 9) [6, 8) [8, 12) [9, 10)\npeak, -1 before +1 at equal minutes: 2\npeak, +1 before -1 at equal minutes: 3\nread as closed [login, logout], end event at logout + 1: 3\ndifference array, open per minute 0..12: [1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 0], peak 2\nservers from a min-heap of logout minutes: 2\n" },
      { label: "FareProfile.java", file: "practice/examples/m13-l3/FareProfile.java",
        output: "rules [from, to, extra]: [[1, 5, 30], [2, 4, 50], [3, 9, 20], [6, 8, 40], [10, 12, 30], [12, 14, 30]]\nprofile: [[1, 30], [2, 50], [4, 30], [5, 20], [6, 40], [8, 20], [9, 0], [10, 30], [14, 0]]\nbrute force agrees: true\nheap entries: 6 offered, 6 discarded at the top\n" }
    ],
    note: `<p>Run each with <code>java --source 21 PeakSessions.java</code> (and so on). <b>PeakSessions</b> computes one peak four ways. Ends before starts gives 2; starts before ends counts a logout and a login in the same minute as overlapping and gives 3, which is also the right answer if the sessions were closed. The difference array and the min-heap agree with the correct sweep. <b>FareProfile</b> is the skyline in another story: the heap holds {extra, to} with the highest extra on top, ended rules are discarded only when they reach the top, and a brute force over every minute agrees. All six entries are discarded exactly once, which is the amortised argument in numbers.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The event sweep, with −1 before +1 at equal times, runs on <code>[[1, 4], [4, 6], [2, 4], [6, 9]]</code> twice: reading them as half-open, and as closed with each end event at r + 1. What are the two peaks? Answer as two numbers.</p>`,
      answer: "2 3", accept: ["2 3", "2, 3", "2 and 3", "2,3"],
      explain: `<p>Half-open: [1, 4) and [2, 4) overlap (peak 2); at time 4 both end before [4, 6) starts, and at 6 [4, 6) ends before [6, 9) starts. Closed: [1, 4], [2, 4] and [4, 6] all contain 4, so the peak is 3. <code>TieOrder.java</code> prints <code>half-open: 2</code> and <code>closed: 3</code>.</p>` },
    { type: "fixbug", q: `<p>This fare profile returns <code>[[0, 20], [1, 60], [3, 40], [6, 20]]</code> for the rules <code>[[0, 4, 20], [1, 3, 60], [2, 6, 40]]</code>: the profile never returns to 0. Fix the line that discards ended rules.</p>`,
      code: "for (int x : edges) {\n    while (next < rules.length && rules[next][0] <= x) {\n        inForce.offer(new int[]{rules[next][2], rules[next][1]});\n        next++;\n    }\n    if (!inForce.isEmpty() && inForce.peek()[1] <= x) inForce.poll();\n    int extra = inForce.isEmpty() ? 0 : inForce.peek()[0];\n    ...\n}",
      answer: "while (!inForce.isEmpty() && inForce.peek()[1] <= x) inForce.poll();",
      accept: ["while (!inForce.isEmpty() && inForce.peek()[1] <= x) inForce.poll();", "while (!inForce.isEmpty() && inForce.peek()[1] <= x) inForce.poll()", "while(!inForce.isEmpty()&&inForce.peek()[1]<=x) inForce.poll();"],
      explain: `<p>At x = 6 the top is (40, ends 6) and it is discarded, but the rule (20, ends 4) is now on top and has ended too. With <code>if</code> it stays and the profile reports 20 after minute 6. Several entries can have ended by the same x, so discard while the top has ended. <code>IfDiscard.java</code> prints the <code>while</code> version, <code>[[0, 20], [1, 60], [3, 40], [6, 0]]</code>, and the <code>if</code> version above (the same bug is P0218#w2).</p>` },
    { type: "choose", q: `<p>n = 10⁵ intervals with integer ends up to 10⁹. You need the largest number of them that share a moment. Which approach fits?</p>`,
      options: [
        { t: "Sort 2n events by time, ends before starts on ties, and keep a running sum", ok: true, why: "O(n log n) time and O(n) space, whatever the size of the coordinates." },
        { t: "A difference array indexed by time", ok: false, why: "10⁹ + 1 ints is about 4 GB. A difference array needs a small coordinate range, or coordinate compression first." },
        { t: "Merge the intervals and report the largest number of intervals in one block", ok: false, why: "A chain [1, 2], [2, 3], [3, 4] is one block of 3 intervals, but at most 2 share a point (P2406#w3)." },
        { t: "For each interval, count the intervals that overlap it", ok: false, why: "That is O(n²), about 10¹⁰ checks, and the count for one interval is not the depth: its neighbours may not overlap each other." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m13-l3/TieOrder.java", run: true, output: "half-open: 2\nclosed:    3\n" },
    { file: "practice/examples/m13-l3/IfDiscard.java", run: true, output: "while: [[0, 20], [1, 60], [3, 40], [6, 0]]\nif:    [[0, 20], [1, 60], [3, 40], [6, 20]]\n" }
  ],
  mistakes: [
    { mistake: `<p>Sorting events by time only, or with +1 before −1, for half-open intervals.</p>`, fix: `<p>An end and a start at the same time are then counted as overlapping: [1, 4] and [5, 8] in Divide Intervals Into Minimum Number of Groups become 2 groups (P2406#w2), and Car Pooling reports an over-full car (P1094#w2). Add <code>.thenComparingInt(e -&gt; e[1])</code> so that −1 sorts first.</p>` },
    { mistake: `<p>Putting the end event of a closed interval [l, r] at r.</p>`, fix: `<p>The interval still contains r, so it must still be counted there. Put the end event at r + 1 and keep −1 first (P2406#w1 shows [1, 5] and [5, 8] counted as disjoint).</p>` },
    { mistake: `<p>Counting the intervals in the largest merged block instead of the depth.</p>`, fix: `<p>A merged block can be a long chain where no point lies in more than two intervals. Rooms, groups and peaks are about one moment, so count with events.</p>` },
    { mistake: `<p>Discarding ended entries from the skyline heap with <code>if</code> instead of <code>while</code>, or keeping a building at x = right.</p>`, fix: `<p>Several buildings can end by the same x, and a building covers [left, right), so discard while <code>peek()[1] &lt;= x</code> (P0218#w2 uses <code>if</code>, P0218#w1 uses <code>&lt;</code>).</p>` },
    { mistake: `<p>Sorting events with <code>(a, b) -&gt; a[0] - b[0]</code>, or allocating a difference array for coordinates up to 10⁹.</p>`, fix: `<p>The subtraction overflows for coordinates near ±2³¹ (P0218#w3 is that bug in the skyline). Use <code>Comparator.comparingInt</code>. Use a difference array only when the coordinate range fits in memory; otherwise sort the events.</p>` }
  ],
  production: `<p>Peak concurrency from logs is this sweep: the most simultaneous sessions, database connections, phone calls or licences in use, computed from start and end timestamps to size a server pool or a licence contract. In SQL, which you already write, it is a running sum over a union of events: one row (start_time, +1) and one row (end_time, −1) per session, then <code>SUM(delta) OVER (ORDER BY ts, delta)</code>, where the second sort key is exactly the tie rule. Capacity checks in booking and logistics systems sweep the same way with weights: seats on each segment of a route, load on each leg of a delivery. Computational geometry generalises the idea to sweeping a line across the plane with an ordered structure of the objects it currently crosses; the Bentley–Ottmann algorithm for segment intersections and the area of a union of rectangles work this way, and plane sweeps of this kind are standard in GIS map overlays and in design-rule checks of chip layouts. Discrete-event simulators keep their future events in a priority queue ordered by time with explicit tie-breaking, the same decision this lesson makes about ends and starts. In Rail Saathi, the peak number of open sessions in the Tatkal hour sizes the app servers, and the surge-fare profile is a skyline.</p>`,
  deeper: `<p><b>Why ends first never overstates.</b> Within one time t, the −1 events come first, so every partial sum there is at most the count just before t; the +1 events then raise it to the true count at t. Every partial sum is therefore at most some true count, and after the last event at each time it equals the true count, so the largest partial sum is exactly the depth.</p>
<p><b>Rooms as colours.</b> Intervals that overlap must get different rooms, which is colouring the interval graph. Interval graphs are perfect: the fewest colours equals the largest clique, and a clique of intervals is a set that shares one point (any pairwise-overlapping intervals have a common point). The start-order assignment above is the greedy colouring that achieves it.</p>
<p><b>Which room?</b> To report a room for each interval, keep a min-heap of (end, room id) for busy rooms. If the problem also wants the lowest-numbered free room, keep a second min-heap of free room ids and move rooms between the heaps as they free up (Meeting Rooms III, 2402, with a twist: meetings that find no room wait).</p>
<p><b>Other skylines.</b> A <code>TreeMap&lt;Integer, Integer&gt;</code> from height to count works as a multiset with O(log n) removal, so ended buildings can leave at once instead of lazily (lesson 13.4). Divide and conquer also works: split the buildings, build two skylines, and merge them like merge sort, O(n log n).</p>
<p><b>Packing events into longs.</b> An event (t, change) can be stored as one <code>long</code>, <code>((long) t &lt;&lt; 1) | (change &gt; 0 ? 1 : 0)</code>, so that a plain <code>Arrays.sort(long[])</code> puts ends before starts at equal t without any comparator or boxed objects. Decode with <code>&gt;&gt; 1</code> and <code>&amp; 1</code>.</p>
<p><b>Further.</b> The depth after every insertion, online, needs a segment tree with range add and range maximum (My Calendar III, M24). The area of a union of rectangles sweeps x while a segment tree over y counts covered length (CSES 1741).</p>`,
  interview: {
    answer: `<p>"Every interval needs a room, and two overlapping ones can't share, so the answer is the largest number of intervals that are active at the same moment. I turn each interval into two events, plus one at the start and minus one at the end, and sort them by time. These are half-open, so an interval that ends at t and one that starts at t don't overlap, and at equal times I put the minus one first. Then I sweep, keep a running sum, and return its maximum. The invariant is that after the events up to time t, the sum is exactly the number of intervals containing t. It's optimal because at the peak those intervals pairwise overlap, so that many rooms are needed, and assigning rooms in order of start never opens one more than that. Cost is O(n log n) for the sort and O(n) for the sweep. A min-heap of end times gives the same number and also says which room to reuse. If the times were minutes of one day, I'd use a difference array of 1 441 slots instead and skip the sort."</p>`,
    followups: [
      { q: "How would you also return the room for each interval?", a: "Sort by start and keep a min-heap of (end, room id) for busy rooms. For each interval, if the top's end is at or before its start, reuse that room id, otherwise open a new one; then push (end, id). Same O(n log n)." },
      { q: "The intervals are closed. What changes?", a: "Touching intervals now overlap at the shared point. With integer ends I put each end event at r + 1 and keep the minus ones first; for real-valued ends I'd sort plus ones before minus ones at equal times instead." }
    ]
  },
  recall: {
    line: "+1 at the start, −1 at the end, sort by time with −1 first for half-open (end at r + 1 for closed), running sum; its peak is the fewest rooms. Small coordinates: difference array. Max of the active set: heap with lazy deletion.",
    cards: [
      { front: "Which cue points to a sweep with +1 and −1 events?", back: "\"How many at the same time\": the fewest rooms, servers or groups, the busiest moment, whether a capacity is ever exceeded." },
      { front: "Tie rule for half-open intervals when an end and a start share a time?", back: "Process the −1 first (thenComparingInt(e -> e[1])), because [a, t) and [t, b) do not overlap. For closed integer intervals, put the end at r + 1 and still process −1 first." },
      { front: "Invariant of the event sweep?", back: "After all events with time ≤ t, active is the number of intervals that contain t; best is the largest active seen." },
      { front: "Cost of the event sweep, the difference array and the heap version?", back: "Events: O(n log n) sort of 2n int[] objects plus O(n). Difference array: O(n + C) with C + 1 slots. Min-heap of ends: n offers and at most n polls, O(n log n)." },
      { front: "Java trap in the skyline heap?", back: "PriorityQueue.remove(Object) is O(n), so delete lazily; and discard with while (several entries may have ended), not if." }
    ]
  },
  references: [
    { title: "Java SE 21 API: PriorityQueue (remove(Object) is linear time)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 30 (sweep line algorithms)", url: "https://cses.fi/book/book.pdf" },
    { title: "CP-Algorithms: Search for a pair of intersecting segments (a sweep line)", url: "https://cp-algorithms.com/geometry/intersecting_segments.html" }
  ],
  quick: [
    { type: "single", q: "Half-open intervals [1, 5) and [5, 9). At time 5 the sweep meets (5, −1) and (5, +1). Which order gives the right count?",
      options: [
        { t: "The −1 first", ok: true, why: "[1, 5) no longer contains 5 when [5, 9) starts, so the count must not reach 2 at 5." },
        { t: "The +1 first", ok: false, why: "That counts the two intervals as overlapping at 5; it is the right order only for closed intervals." },
        { t: "Either, because the final count at 5 is the same", ok: false, why: "The final count is the same, but the running maximum is not: +1 first records a peak of 2 that never existed." }
      ] },
    { type: "short", q: "Closed integer interval [l, r]. At which time do you put its −1 event if −1 events sort first? (Write it as an expression.)",
      answers: ["r + 1", "r+1", "right + 1", "right+1"], why: "r + 1 is the first whole number the interval no longer covers, so at r it is still counted." },
    { type: "single", q: "Why does the skyline use lazy deletion instead of PriorityQueue.remove(Object)?",
      options: [
        { t: "remove(Object) searches the heap's array, O(n) per call, so n removals would cost O(n²)", ok: true, why: "Lazy deletion leaves ended buildings in place and polls them only when they reach the top: each one at most once, O(log n)." },
        { t: "remove(Object) throws an exception when the element is not the top", ok: false, why: "It removes any element; the problem is its linear cost, not an exception." },
        { t: "Lazy deletion keeps the heap smaller", ok: false, why: "It keeps it larger, because ended entries stay until they surface; that costs memory, not correctness." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"How many at the same time\": the fewest rooms, servers, groups or vehicles so that overlapping intervals never share one",
      "The busiest moment, the peak load, or the first time a count goes over a limit",
      "Weighted intervals and a capacity: passengers on a route, load on a link",
      "The highest (or lowest) value in force over time, such as a skyline or a price profile"
    ],
    not: [
      "Not when one resource must take as many intervals as possible: greedy by end (13.2)",
      "Not when you only need the union or the free time: merge (13.1)",
      "Not when intervals arrive online with a question after each one: a TreeMap of changes (13.4) or a segment tree (M24)"
    ]
  },
  idea: "Replace every interval by a +1 at its start and a −1 at its end; sorted by time, with ends first on ties for half-open intervals, the running sum is the number of active intervals.",
  invariant: "// after all events with time <= t: active == number of intervals that contain t, best == max(active) so far",
  correctness: `<p><b>The sweep.</b> Invariant: after all events with time at most t, <code>active</code> equals the number of intervals with s ≤ t &lt; e. <i>Initialisation:</i> before any event, no interval has started and <code>active</code> = 0. <i>Maintenance:</i> an interval [s, e) contributes +1 from its start event at s and −1 from its end event at e, so after the events up to t its net contribution is 1 exactly when s ≤ t &lt; e. Within one time the −1 events come first, so no partial sum is larger than a true count (Go deeper). <i>Termination:</i> <code>best</code> is the largest true count, the depth.</p>
<p><b>Rooms equal the depth.</b> Lower bound: at a moment covered by D intervals, those D intervals pairwise overlap, so D rooms are needed. Upper bound: process intervals by start and reuse a room whose last interval ended at or before the new start. If a new start s opens room k + 1, then all k open rooms hold intervals that started at or before s and end after s, so s lies in k + 1 intervals and k + 1 ≤ D. The min-heap version is this assignment: its top is the room that frees first, and if even that one is busy, every room is.</p>
<p><b>Lazy deletion in the skyline.</b> Invariant: after the discard loop at x, every building with left ≤ x &lt; right is in the heap, and the top is one of them. Every such building was offered when x reached its left. The discard loop removes tops that have ended until the top is alive (or the heap is empty); entries below the top may have ended, but they cannot be the maximum of the living ones, because the living top is at least as tall. So the top's height is the outline on [x, next x), and a key point is due exactly when that height differs from the previous one.</p>`,
  cost: `<p><b>Events.</b> Building 2n <code>int[2]</code> events is O(n) time and about 2n small objects. <code>Arrays.sort</code> with a two-key comparator is TimSort on objects, O(n log n): about 3.5 · 10⁶ comparisons for n = 10⁵. The sweep is O(n). Space O(n). With two sorted <code>int</code> arrays instead, the sorts are dual-pivot quicksorts on primitives and there are no event objects.</p>
<p><b>Difference array.</b> O(n) updates plus an O(C) running sum, and C + 1 or C + 2 <code>int</code> slots: 4 MB for C = 10⁶. Better than sorting when C is close to n or smaller; impossible for C = 10⁹.</p>
<p><b>Heap versions.</b> Fewest rooms: the sort is O(n log n), then each interval does at most one <code>poll</code> and one <code>offer</code>, O(log n) each, with boxed <code>Integer</code> ends. Skyline: the <code>TreeSet</code> of up to 2n edges costs O(n log n) to build, each building is offered once and polled at most once, O(log n) each, and <code>peek</code> is O(1): O(n log n) in total. Removing ended buildings with <code>remove(Object)</code> instead would make each removal O(n) and the whole O(n²).</p>`,
  template: {
    file: "practice/templates/m13-l3.java",
    varies: `<p>What varies between problems: the <b>change</b> of each event (1 for a count, the number of passengers for a capacity), the <b>end</b> (e for half-open, r + 1 for closed integers, or +1 first for closed reals), the <b>reading</b> (the maximum, the first time it passes a limit, the moments where it changes), and the <b>structure</b>: a counter when you need how many, a heap or a <code>TreeMap</code> when you need the largest active value.</p>`
  },
  trace: {
    widget: "array", engine: "difference-array",
    input: { n: 10, updates: [[1, 4, 1], [3, 6, 1], [6, 8, 1], [2, 3, 1]] },
    intro: `<p>Four crews are on duty in whole hours, closed ranges of hour slots: [1, 4], [3, 6], [6, 8] and [2, 3]. Each update adds 1 to its slots. Predict where each −1 goes (one past the range, because the ranges are closed), then the running count at every hour. The largest value is the number of crews on duty at the busiest hour, which is also the fewest rest rooms they would need.</p>`,
    second: { input: { n: 8, updates: [[0, 2, 1], [2, 5, 1], [5, 7, 1], [1, 1, 1]] }, columns: ["i", "running"],
      intro: `<p>Now a second roster without the visualiser. First write the difference array on paper, then fill one row per hour with the running count. Hours 2 and 5 are shared by two touching ranges: closed ranges count both. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the peak of half-open sessions in order and indent it",
    lines: [
      { code: "int[][] events = new int[2 * n][];", indent: 0 },
      { code: "for (int i = 0; i < n; i++) {", indent: 0 },
      { code: "events[2 * i] = new int[]{sessions[i][0], +1};", indent: 1 },
      { code: "events[2 * i + 1] = new int[]{sessions[i][1], -1};", indent: 1 },
      { code: "}", indent: 0 },
      { code: "Arrays.sort(events, Comparator.<int[]>comparingInt(e -> e[0]).thenComparingInt(e -> e[1]));", indent: 0 },
      { code: "int active = 0, peak = 0;", indent: 0 },
      { code: "for (int[] e : events) {", indent: 0 },
      { code: "active += e[1];", indent: 1 },
      { code: "peak = Math.max(peak, active);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return peak;", indent: 0 }
    ],
    distractors: [
      { code: "Arrays.sort(events, Comparator.<int[]>comparingInt(e -> e[0]).thenComparingInt(e -> -e[1]));", indent: 0, defect: "update-order", why: "Starts sort before ends at equal times, so a logout and a login in the same minute count as overlapping: the worked example reports 3 instead of 2." },
      { code: "events[2 * i + 1] = new int[]{sessions[i][1] + 1, -1};", indent: 1, defect: "off-by-one", why: "r + 1 is for closed intervals; on half-open sessions it keeps each session open one minute too long." },
      { code: "Arrays.sort(events, (a, b) -> a[0] - b[0]);", indent: 0, defect: "overflow", why: "No tie rule, so equal times keep input order, and the subtraction overflows for times near ±2³¹." }
    ]
  },
  ladder: {
    warmup: ["P1109"],
    core: ["P2406"],
    stretch: ["P0218"],
    disguised: ["P1094"],
    deeper: [
      { title: "CSES 1164 Room Allocation", url: "https://cses.fi/problemset/task/1164" },
      { title: "CSES 1740 Intersection Points", url: "https://cses.fi/problemset/task/1740" },
      { title: "CSES 1741 Area of Rectangles", url: "https://cses.fi/problemset/task/1741" }
    ]
  },
  bugs: [{ ref: "P2406#w1" }, { ref: "P2406#w2" }, { ref: "P1094#w2" }, { ref: "P0218#w2" }],
  whatIf: [
    { q: "What if the coordinates go up to 10⁹?", a: "A difference array would need 10⁹ slots, so sort the 2n events instead, or compress the coordinates first (sort the distinct times and index them). O(n log n) either way." },
    { q: "What if intervals arrive one at a time and you need the depth after each?", a: "Re-sorting every time is O(n log n) per arrival. Keep a TreeMap of +1/−1 changes and sweep it, O(n) per arrival (My Calendar III), or a segment tree with range add and range maximum for O(log C) (M24)." },
    { q: "What if you must say which room each interval gets?", a: "Sort by start and keep a min-heap of (end, room id); reuse the room on top if it is free by the start, otherwise open a new id. For \"lowest free room number\" add a second heap of free ids (LeetCode 2402)." },
    { q: "What if each interval carries a weight, such as passengers?", a: "Add the weight instead of 1 at the start and subtract it at the end. The tie rule stays: people leave before others board. Compare the running sum with the capacity (LeetCode 1094)." }
  ],
  contrast: {
    pattern: "intervals",
    text: `<p><b>Fewest rooms, or most intervals in one room?</b> Same input, two questions, two techniques. "Every meeting must happen; how many rooms?" counts overlaps with a sweep, and the answer is the depth. "One room; how many meetings can it hold?" chooses a subset with the earliest-end greedy of lesson 13.2. For the half-open meetings [1, 4), [2, 5), [3, 6) and [7, 8), serving all four needs 3 rooms, because three of them share the time from 3 to 4, while one room can hold at most 2 of them, [1, 4) and [7, 8). Read whether every interval must be served or some may be dropped: that decides it.</p>`
  }
};
