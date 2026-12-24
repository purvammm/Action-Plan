// Module 13 · Intervals and sweep lines: module-level content. The lessons live in m13-l1.js …
// m13-l4.js next to this file; the Phase 2 checkpoint (m13-cp) is defined in the outline and run by
// the Session screen. Lab outputs were recorded with Java 21.0.13 on the harness files the build
// writes to labs/m13/P0435/ (P0435.java and StressP0435.java) and on labs/m13/GreedyKeys.java.
// The checkpoint's build tests were checked against reference implementations and the JDK.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0435.java
DSA Mastery in Java · P0435 Non-overlapping Intervals · suite s1ijovwv
Java 21.0.13.1 · 17 tests

FAIL  #1   visible      1.3 ms  remove the middle interval
      input:    intervals = [[1,3],[2,4],[3,5]]
      expected: 1
      actual:   0
FAIL  #2   visible      0.1 ms  three identical intervals
      input:    intervals = [[4,6],[4,6],[4,6]]
      expected: 2
      actual:   0
PASS  #3   visible      0.1 ms  touching intervals do not overlap
...
FAIL  #15  perf         0.1 ms  n = 10^5 random intervals
PASS  #16  perf         0.1 ms  n = 10^5 touching unit intervals, shuffled
FAIL  #17  perf         0.1 ms  n = 10^5 nested intervals

12 of 17 tests did not pass.
Paste this line into the course page:
RESULT P0435 s1ijovwv 5/17 00101011000000010 1x7th1h`;
const GOOD_RUN = `$ java --source 21 P0435.java
DSA Mastery in Java · P0435 Non-overlapping Intervals · suite s1ijovwv
Java 21.0.13.1 · 17 tests

PASS  #1   visible      2.6 ms  remove the middle interval
PASS  #2   visible      0.1 ms  three identical intervals
PASS  #3   visible      0.0 ms  touching intervals do not overlap
PASS  #4   visible      0.1 ms  a long interval and a chain
PASS  #5   visible      0.0 ms  one interval with negative ends
PASS  #6   hidden       0.0 ms  the earliest start is the worst choice
PASS  #7   hidden       0.0 ms  the widest interval
PASS  #8   hidden       0.0 ms  far apart, extreme values
PASS  #9   hidden       0.0 ms  one long interval over a touching chain
PASS  #10  hidden       0.0 ms  every pair overlaps
PASS  #11  hidden       0.1 ms  ten identical intervals
PASS  #12  hidden       0.1 ms  negative chain with one overlap
PASS  #13  hidden       0.0 ms  seven mixed intervals
PASS  #14  hidden       0.1 ms  a staircase of length-2 intervals
PASS  #15  perf        37.5 ms  n = 10^5 random intervals
PASS  #16  perf        66.1 ms  n = 10^5 touching unit intervals, shuffled
PASS  #17  perf        45.3 ms  n = 10^5 nested intervals

All tests passed.
Paste this line into the course page:
RESULT P0435 s1ijovwv 17/17 11111111111111111 15en691

$ java --source 21 StressP0435.java 435 500
Stress test P0435 · seed 435 · 500 random inputs
No difference found in 500 random inputs.
STRESS PASS P0435 500 seed 435`;
const GREEDY_RUN = `$ java --source 21 GreedyKeys.java
Greedy rules against a brute force on 2000 random inputs (seed 13)
earliest end      wrong on 0
earliest start    wrong on 243
    first: trial 8: [[4, 12], [16, 22], [7, 8], [8, 12]] keeps 2, best 3
shortest first    wrong on 52
    first: trial 114: [[6, 9], [11, 15], [7, 13], [5, 7], [12, 20], [7, 12], [11, 19]] keeps 2, best 3
fewest conflicts  wrong on 1
    first: trial 1762: [[8, 15], [3, 4], [16, 23], [3, 8], [17, 22], [12, 16], [15, 22], [4, 12]] keeps 3, best 4
latest start      wrong on 0`;
const PLANTED_RUN = `$ java --source 21 StressP0435.java 435 500
Stress test P0435 · seed 435 · 500 random inputs

Mismatch on trial 86:
  input:        intervals = [[-1,0],[-4,0],[-3,-2]]
  brute force:  1
  your answer:  2
Reproduce it with:  java --source 21 StressP0435.java 435 86
STRESS FAIL P0435 trial 86 seed 435`;

export default {
  id: "m13",

  intro: `<p>Bookings, train stops, track works, sessions, seat ranges: a large share of real scheduling data is intervals, and interval problems reward two decisions taken before any loop. The first is whether an interval's end belongs to it, which fixes every comparison. The second is the sort key, which decides what one pass can prove: sort by start to combine intervals, sort by end to choose them. This module builds on comparators and "sort, then sweep" from module 7 (lessons 7.2 and 7.4), difference arrays from lesson 5.4, lazy deletion in a <code>PriorityQueue</code> from lesson 12.2 and <code>TreeMap</code> boundaries from lesson 8.6. Lesson 13.1 settles closed versus half-open intervals, the overlap condition and the sort key, then merges, inserts and intersects lists. Lesson 13.2 keeps the interval that ends first, proves it with an exchange argument, and shows why greedy on start times fails. Lesson 13.3 replaces pairwise comparisons with +1 and −1 events, gets the tie order at equal times right, finds the fewest rooms, and draws a skyline with a heap. Lesson 13.4 keeps intervals in a <code>TreeMap</code> when they arrive one at a time, and answers a batch of queries offline by sorting them.</p>
<p>The module has no separate practice sessions: each lesson ends with its first problem, and the lab runs <a href="#/problem/P0435">Non-overlapping Intervals</a> end to end on your machine, then pits five greedy rules against a brute force to see which ones a proof can trust.</p>
<p><b>The Phase 2 checkpoint.</b> The module, and Phase 2, ends with the checkpoint, a session of about 60 minutes plus the review block and a two-minute recorded explanation. First come two unseen Rail Saathi problems on one 40-minute clock. They can draw on anything in Phase 2, modules 10 to 13, and like interview questions they do not say which technique they need, so read each statement and its constraints in full and write the technique, with the cue that chose it, in one line before you code. Then comes a 20-minute build: a deque or a binary heap from scratch, with tests. Build the one that is not yet in your P1 library; the other one belongs there already. Passing completes Phase 2.</p>
<p><b>The 20-minute build, precisely.</b> Rules for both options: Java 21; <code>int</code> values in an <code>int[]</code> that starts with capacity 4, so that growth is tested, and doubles when full; no <code>java.util</code> collection inside the structure; every access to an empty structure throws <code>NoSuchElementException</code>. Write the tests in a <code>main</code> method with a small <code>check(boolean ok, String name)</code> helper that prints the name of every failed check (JUnit is fine if your P1 project is set up). You pass when every test below passes and you can state the invariant in one sentence.</p>
<p><i>Option A: a deque on a circular buffer</i>, with <code>addFirst</code>, <code>addLast</code>, <code>pollFirst</code>, <code>pollLast</code>, <code>peekFirst</code>, <code>peekLast</code>, <code>size</code> and <code>isEmpty</code>. Invariant: the items from front to back are <code>a[head]</code>, <code>a[(head + 1) % cap]</code>, …, <code>a[(head + size - 1) % cap]</code>, and every other slot is free. The tests:</p>
<ol>
<li>Empty: <code>size()</code> is 0 and <code>isEmpty()</code> is true, and each of <code>pollFirst</code>, <code>pollLast</code>, <code>peekFirst</code> and <code>peekLast</code> throws <code>NoSuchElementException</code>.</li>
<li>Queue order: <code>addLast</code> 1 to 5, then five <code>pollFirst</code> calls give 1 2 3 4 5.</li>
<li>Stack order at the front: <code>addFirst</code> 1 to 5, then five <code>pollFirst</code> calls give 5 4 3 2 1.</li>
<li><code>addFirst</code> on an empty deque: with head at 0, <code>addFirst(9)</code> moves head to the last slot; <code>peekLast()</code> and then <code>pollLast()</code> return 9.</li>
<li>Wrap without growth: <code>addLast</code> 1, 2, 3; <code>pollFirst</code> twice (1, 2); <code>addLast</code> 4, 5, 6, so the tail wraps past the end of the array; four <code>pollFirst</code> calls give 3 4 5 6, and the capacity is still 4.</li>
<li>Growth while wrapped: <code>addLast</code> 1, 2, 3; <code>pollFirst</code> (1); <code>addLast</code> 4, 5, so the array is full and wrapped; <code>addLast</code> 6, 7, 8, which grows it; seven <code>pollFirst</code> calls give 2 3 4 5 6 7 8.</li>
<li>Mixed ends: <code>addLast(1)</code>, <code>addFirst(0)</code>, <code>addLast(2)</code>, <code>addFirst(-1)</code>; then <code>pollLast()</code> gives 2, <code>pollFirst()</code> gives −1, <code>peekFirst()</code> 0, <code>peekLast()</code> 1, and <code>size()</code> 2.</li>
<li>Random against the JDK: 100 000 operations drawn from <code>new Random(13)</code>, each one of the six operations with a value from −1 000 to 1 000, applied to your deque and to an <code>ArrayDeque&lt;Integer&gt;</code>. On the JDK side call <code>removeFirst</code>, <code>removeLast</code>, <code>getFirst</code> and <code>getLast</code>, which throw <code>NoSuchElementException</code> on an empty deque as yours do (<code>pollFirst</code> and <code>peekFirst</code> would return <code>null</code>). After every operation, the results and the sizes must agree.</li>
</ol>
<p><i>Option B: a binary min-heap</i>, with <code>offer</code>, <code>poll</code>, <code>peek</code>, <code>size</code> and <code>isEmpty</code>. Invariant: <code>heap[(i - 1) / 2] &lt;= heap[i]</code> for every <code>0 &lt; i &lt; size</code>. The tests:</p>
<ol>
<li>Empty: <code>size()</code> is 0 and <code>isEmpty()</code> is true, and <code>peek</code> and <code>poll</code> throw <code>NoSuchElementException</code>.</li>
<li>One item: <code>offer(7)</code>; <code>peek()</code> and then <code>poll()</code> return 7, and the heap is empty again.</li>
<li>Ascending: offer 1 to 10; ten polls give 1 to 10.</li>
<li>Descending: offer 10 down to 1, so every offer sifts up to the root; ten polls give 1 to 10.</li>
<li>Duplicates: offer 5, 1, 5, 1, 3; the polls give 1 1 3 5 5.</li>
<li>Extremes: offer <code>Integer.MAX_VALUE</code>, <code>Integer.MIN_VALUE</code>, 0 and −1; the polls give −2147483648, −1, 0, 2147483647, which fails if any comparison subtracts.</li>
<li>Interleaved: offer 5 and 3, poll (3), offer 4 and 1, then three polls give 1, 4, 5, and the heap is empty.</li>
<li>Random against the JDK: 100 000 operations drawn from <code>new Random(13)</code>, each an offer of a value from −10⁶ to 10⁶, a poll or a peek, applied to your heap and to a <code>PriorityQueue&lt;Integer&gt;</code>. On the JDK side call <code>remove()</code> and <code>element()</code>, which throw on an empty queue (<code>poll()</code> and <code>peek()</code> would return <code>null</code>). Compare every result and the size, and check the heap order of your array after every operation.</li>
</ol>`,

  objectives: [
    "Read from a contract and its examples whether intervals are closed or half-open, and write the overlap test, the intersection and the tie rule that follow from it.",
    "Merge, insert into and intersect lists of intervals in Java 21 with the right sort key, and prove the merge correct with its invariant.",
    "Keep the most non-overlapping intervals or stab all of them with the fewest points by sorting on the end, prove the choice with an exchange argument, and give counterexamples for greedy on start times and on length.",
    "Find the largest number of simultaneous intervals with +1 and −1 events, a difference array or a min-heap of end times, and explain why that number is the fewest rooms.",
    "Build a skyline with a max-heap and lazy deletion, and derive its O(n log n) cost from the Java calls it makes.",
    "Keep intervals that arrive online in a TreeMap for calendars and streams of ranges, and answer a batch of queries offline by sorting them with their indices."
  ],

  quiz: [
    { type: "single", q: "Which pair of intervals overlaps when read as closed intervals but not when read as half-open ones?",
      options: [
        { t: "[2, 5] and [5, 8]", ok: true, why: "Closed, both contain 5. Half-open, [2, 5) stops before 5, so the two only touch." },
        { t: "[2, 5] and [6, 8]", ok: false, why: "No point lies in both under either reading: 5 < 6." },
        { t: "[2, 6] and [4, 8]", ok: false, why: "They share the stretch from 4 to 6 under both readings." },
        { t: "[2, 8] and [3, 4]", ok: false, why: "The second lies inside the first under both readings." }
      ] },
    { type: "short", q: "Merging the closed intervals [[4, 6], [1, 3], [2, 4], [8, 8]]: how many intervals does the merge return?",
      answers: ["2", "two"], why: "Sorted by start: [1, 3], [2, 4], [4, 6], [8, 8]. [2, 4] and then [4, 6] extend the first block to [1, 6] (touching counts for closed intervals); [8, 8] starts a second block." },
    { type: "single", q: "Insert Interval: the list is already sorted and disjoint, and one new interval arrives. What does the best solution cost, and why?",
      options: [
        { t: "O(n): copy what ends before it, absorb what overlaps it, copy the rest, in one pass", ok: true, why: "The order is already there, so no sort is needed, and the output has to be written anyway." },
        { t: "O(n log n), because the list must be sorted again after adding the interval", ok: false, why: "Only the new interval is out of place, and the three-phase pass handles it without sorting." },
        { t: "O(log n), with a binary search for the position", ok: false, why: "The search is O(log n), but building the returned array is O(n)." },
        { t: "O(n²), because every interval may overlap every other", ok: false, why: "The existing intervals are disjoint, so each is compared with the growing merged interval once." }
      ] },
    { type: "multi", q: "In which of these problems is the end of the interval the right sort key?",
      options: [
        { t: "Non-overlapping Intervals (435): the fewest removals", ok: true, why: "Choosing intervals: the one that ends first leaves the most room." },
        { t: "Minimum Number of Arrows to Burst Balloons (452)", ok: true, why: "Stabbing: an arrow at the end of the earliest-ending unburst balloon serves the most later balloons." },
        { t: "Maximum Length of Pair Chain (646)", ok: true, why: "It is activity selection with a strict comparison." },
        { t: "Merge Intervals (56)", ok: false, why: "Combining needs the start order; sorted by end, [[2, 3], [1, 5]] loses the point 1." },
        { t: "Interval List Intersections (986)", ok: false, why: "Both lists are already sorted by start; the pointer of the interval that ends first moves, but nothing is sorted by end." }
      ] },
    { type: "single", q: "Half-open requests [[1, 10], [2, 3], [4, 5]] on one resource. What does greedy by earliest start keep, compared with the best?",
      options: [
        { t: "1 request, while the best keeps 2", ok: true, why: "[1, 10] starts first and overlaps both others. Earliest end keeps [2, 3] and [4, 5]." },
        { t: "2 requests, which is the best", ok: false, why: "That is what earliest end keeps; earliest start takes [1, 10] first." },
        { t: "3 requests", ok: false, why: "[1, 10] overlaps both others, so three can never stay together." },
        { t: "1 request, which is the best", ok: false, why: "[2, 3] and [4, 5] do not overlap, so 2 is possible." }
      ] },
    { type: "order", q: "Put the steps of the exchange argument for earliest-end scheduling in order.",
      items: [
        "Let g be the interval that ends first, and O any largest compatible set",
        "Let o be the interval of O that ends first",
        "Every other interval of O starts at or after o's end, so at or after g's end",
        "So O − o + g has no overlaps and the same size: some best set contains g",
        "Repeat the argument on the intervals that start at or after g's end"
      ],
      why: "The swap needs g's end to be no later than o's, which is why the greedy sorts by end; the induction then applies the same step to what remains." },
    { type: "short", q: "Closed reminder windows [[1, 4], [2, 6], [5, 8], [7, 9], [3, 5], [9, 12]]: what is the fewest number of send minutes so that every window contains one?",
      answers: ["3", "three"], why: "Sorted by end, sends go at 4, 8 and 12. The windows that forced them, [1, 4], [5, 8] and [9, 12], share no minute, so no plan can use fewer (ReminderBatches.java in lesson 13.2)." },
    { type: "short", q: "Closed integer intervals [1, 4] and [4, 6] are swept with −1 events sorted before +1 events at equal times. At which time do you put the end event of [1, 4]?",
      answers: ["5"], why: "r + 1 = 5, the first whole number [1, 4] no longer covers. At time 4 it is still counted, so the two intervals overlap there, as closed intervals should." },
    { type: "multi", q: "n = 10⁵ half-open meetings with times up to 10⁹. Which methods find the fewest rooms in O(n log n)?",
      options: [
        { t: "Sort 2n events by time with −1 before +1 on ties, and take the peak of the running sum", ok: true, why: "The peak is the depth, and the depth is the fewest rooms." },
        { t: "Sort by start and keep a min-heap of end times, reusing the room on top when it is free", ok: true, why: "The heap's final size is the number of rooms; it is the greedy assignment that proves depth rooms are enough." },
        { t: "Sort the starts and the ends separately and walk them with two pointers, taking an end first on ties", ok: true, why: "The count only needs how many have started and how many have ended, not which start belongs to which end." },
        { t: "A difference array indexed by time", ok: false, why: "Times up to 10⁹ would need about 4 GB of int slots; a difference array needs small coordinates." },
        { t: "Merge the meetings and return the most meetings in one merged block", ok: false, why: "A chain of meetings that each overlap only the next is one block, yet needs only 2 rooms." }
      ] },
    { type: "single", q: "The skyline sweep offers each building to a max-heap once and discards ended buildings only when they reach the top. What is the total cost for n buildings?",
      options: [
        { t: "O(n log n): at most n offers and n polls of O(log n) each, plus sorting the edges", ok: true, why: "Lazy deletion bounds the polls by the offers, so the heap work is O(n log n) in total." },
        { t: "O(n²), because the heap may hold many ended buildings at once", ok: false, why: "Ended buildings below the top cost memory, not time: each is polled at most once." },
        { t: "O(n), because peek is O(1)", ok: false, why: "peek is O(1), but each offer and poll is O(log n), and the edges must be sorted." },
        { t: "O(n log n) only if PriorityQueue.remove(Object) is used for ended buildings", ok: false, why: "remove(Object) is O(n) per call, which would make the sweep O(n²); lazy deletion avoids it." }
      ] },
    { type: "match", q: "Match each statement with the technique it points to.",
      pairs: [
        ["Combine overlapping bookings into disjoint blocks", "Sort by start and extend the last block"],
        ["One washing line: accept as many requests as possible", "Sort by end and keep greedily"],
        ["The fewest servers so that overlapping sessions never share one", "+1/−1 events and the peak of the running sum"],
        ["book(start, end) must answer after every call", "TreeMap with floorEntry and ceilingEntry"],
        ["All queries given at once: the smallest interval containing each", "Sort the query indices and sweep with a min-heap"],
        ["The highest fare in force at every moment", "Max-heap with lazy deletion"]
      ],
      why: "Combining uses the start order; choosing for one resource uses the end order; \"how many at once\" counts events; online questions need an ordered map; known queries can be sorted; a maximum over time needs a heap of the active values." },
    { type: "single", q: "A calendar of half-open bookings holds {10=20, 25=30}. What does book(20, 25) return?",
      options: [
        { t: "true: the floor [10, 20) ends at 20 and the ceiling [25, 30) starts at 25, so it only touches both", ok: true, why: "floor.end ≤ start and end ≤ ceiling.start both hold; touching half-open bookings do not clash." },
        { t: "false: it touches [10, 20)", ok: false, why: "[10, 20) does not contain 20, so the two share no moment." },
        { t: "false: the ceiling starts exactly at the new end", ok: false, why: "The new booking stops just before 25, so it does not meet [25, 30)." },
        { t: "It throws, because 20 is a value and not a key", ok: false, why: "floorEntry(20) works for any int: it returns the entry with the largest key ≤ 20, here 10=20." }
      ] },
    { type: "short", q: "The two-seat inspection car of lesson 13.4 has accepted [10, 20), [50, 60) and [10, 40). What does book(5, 15) return?",
      answers: ["false"], why: "From 10 to 15 three bookings would overlap, so the +1/−1 sweep passes the limit of 2, undoes both changes and refuses (DoubleBooking.java)." },
    { type: "single", q: "In Data Stream as Disjoint Intervals, one addNum call can merge two ranges into one. Why is the cost still O(log n) amortised per call?",
      options: [
        { t: "Each call creates at most one range, and a range can be removed only once, so removals never outnumber calls", ok: true, why: "Every call does a constant number of O(log n) map operations plus removals that are paid for by earlier creations." },
        { t: "Because a TreeMap removal is O(1)", ok: false, why: "TreeMap.remove is O(log n); the amortised bound comes from counting removals, not from cheap removals." },
        { t: "Because getIntervals is called rarely", ok: false, why: "getIntervals is O(k) when it is called; the bound on addNum does not depend on it." },
        { t: "It is not: a call can be O(n) because it scans the ranges", ok: false, why: "addNum looks only at the floor and the next higher key; it never scans." }
      ] }
  ],

  lab: {
    title: "Non-overlapping Intervals end to end, then put five greedy rules on trial",
    problem: "P0435",
    files: ["labs/m13/GreedyKeys.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0435">Non-overlapping Intervals</a> (LeetCode 435, the first problem of lesson 13.2) from the empty stub to a verified RESULT line and a passing stress test. Then investigate what a proof buys you: run five greedy rules for "keep the most non-overlapping requests" against a brute force on thousands of random inputs, trace the first counterexample of each wrong rule by hand, and see how rarely the subtlest wrong rule fails. Do this lab after lesson 13.2, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0435.java</code> and <code>StressP0435.java</code> with the buttons on this page, and <code>GreedyKeys.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of P0435 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m13/P0435/</code>, and <code>GreedyKeys.java</code> is in <code>labs/m13/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P0435.java</code></pre><p>12 of the 17 tests fail, but 5 pass, because the stub returns 0 and 0 is the right answer whenever nothing needs removing. A test that the empty stub passes cannot tell a right solution from a wrong one.</p>`,
      `<p>Before running your code, write down the expected answers of the five visible tests: <code>[[1, 3], [2, 4], [3, 5]]</code> gives 1; <code>[[4, 6], [4, 6], [4, 6]]</code> gives 2; <code>[[1, 2], [2, 3]]</code> gives 0, because touching intervals may both stay; <code>[[1, 100], [11, 22], [1, 11], [2, 12]]</code> gives 2; <code>[[-5, -1]]</code> gives 0.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from lesson 13.2 (keep the class name and <code>public int eraseOverlapIntervals(int[][] intervals)</code>). Run both commands, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the P0435 page:</p><pre><code class="language-bash">java --source 21 P0435.java
java --source 21 StressP0435.java 435 500</code></pre>`,
      `<p>Investigation, prediction first. <code>GreedyKeys.java</code> runs five rules on 2 000 random sets of up to 8 half-open requests and compares each with a brute force over all subsets: earliest end, earliest start, shortest first, fewest conflicts (the request that overlaps the fewest others, counted once at the start, ties in input order) and latest start. Before running it, write down which rules you expect never to be wrong, and rank the others by how often you expect them to fail. Then run it:</p><pre><code class="language-bash">java --source 21 GreedyKeys.java</code></pre>`,
      `<p>Trace the first counterexample of earliest start by hand: <code>[[4, 12], [16, 22], [7, 8], [8, 12]]</code>. Write the order the rule uses, what it keeps, and a better choice. Do the same for the first counterexample of shortest first. Then explain in two sentences why latest start is never wrong: what happens to the earliest-end rule if you run time backwards?</p>`,
      `<p>Plant a bug and let the stress test find it. In your solution, sort by the start instead of the end (<code>iv -&gt; iv[0]</code>), run the stress test again, and trace the mismatch it reports. Undo the change afterwards. Optionally, run <code>GreedyKeys</code> with another seed and more inputs, <code>java --source 21 GreedyKeys.java 21 5000</code>; with the course's file, fewest conflicts is wrong on 1 of those 5 000 inputs too, and earliest end and latest start on none.</p><pre><code class="language-bash">java --source 21 StressP0435.java 435 500</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the investigation:</p>
${term(GREEDY_RUN)}
<p>Step 7, sorting by start:</p>
${term(PLANTED_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0435 s1ijovwv 17/17 11111111111111111 15en691</code>, and the stress test with <code>STRESS PASS P0435 500 seed 435</code>; pasting the RESULT line on the P0435 page records the attempt as passed locally. <code>GreedyKeys</code> must report earliest end and latest start wrong on 0, earliest start on 243, shortest first on 52 and fewest conflicts on 1. In your trace for step 6, earliest start takes [4, 12] first, which blocks [7, 8] and [8, 12], and then [16, 22]: 2 requests, while [7, 8], [8, 12] and [16, 22] fit together, because touching is allowed. Shortest first takes [5, 7] (length 2), skips [6, 9], then takes [11, 15] (length 4), which blocks [7, 12], [7, 13], [12, 20] and [11, 19]: 2 requests, while the best keeps [5, 7], [7, 12] and [12, 20]. Latest start is earliest end on the mirrored time line t → −t, so the exchange argument applies unchanged. In step 7, sorted by start, the rule keeps [−4, 0], which blocks both [−3, −2] and [−1, 0]: 2 removals instead of 1.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "error: compilation failed (after a line such as P0435.java:644: error: ';' expected), or every test says threw NoSuchMethodException: No method eraseOverlapIntervals taking 1 arguments in class Solution", fix: "The line number counts from the top of the whole file, so scroll to your class at the bottom. For NoSuchMethodException, keep class Solution and the exact signature public int eraseOverlapIntervals(int[][] intervals); the harness file already imports java.util.*." },
      { problem: "Tests 15 and 16 report TLE (stopped after 2000 ms), test 17 is SKIP, and the RESULT line reads 14/17 11111111111111000 07o6u28.", fix: "Your solution compares every pair of intervals, such as the longest-chain DP, O(n²): about 5 · 10⁹ steps at n = 10⁵. Sort by end and keep greedily, one comparison per interval." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>GreedyKeys.java</code>: replacing its rules gives you a ready harness for testing any greedy rule against a brute force before you trust it.</p>`,
    reflection: "The fewest-conflicts rule was wrong on only 1 of 2 000 random inputs, so a stress test of 500 inputs would most likely have passed it. What convinces you that earliest end is correct, and how would you answer an interviewer who asks \"how do you know your greedy works?\""
  },

  summary: `<p><b>Fundamentals (13.1).</b> Closed [a, b] contains both ends; half-open [a, b) excludes the end. Overlap: closed <code>a &lt;= d &amp;&amp; c &lt;= b</code>, half-open <code>a &lt; d &amp;&amp; c &lt; b</code>; the common part is [max start, min end]. Sort by start to combine, by end to choose. Merge: sort a copy by start, extend the last block with <code>Math.max</code> or start a new one; only the last block can grow. Insert into a sorted list in three phases, O(n). Intersections: two pointers, move the one that ends first. O(n log n) for the sort.</p>
<p><b>Greedy scheduling (13.2).</b> Most compatible intervals on one resource: sort by end, keep when <code>start &gt;= lastEnd</code> (half-open), so 435 returns n − kept. Fewest stabbing points: sort by end, new point at the end when <code>start &gt; last</code> (closed). Proof: exchange the best solution's first interval for the earliest-ending one. Earliest start, shortest first and fewest conflicts all fail; with profits, use DP.</p>
<p><b>Sweep lines (13.3).</b> +1 at the start, −1 at the end, sort by time with −1 first for half-open intervals, put a closed interval's end at r + 1; the running sum counts active intervals and its peak, the depth, is the fewest rooms. Small coordinates: a difference array, O(n + C). A min-heap of end times assigns the rooms. Weighted events check capacities. Skyline: a max-heap of (height, right) with lazy deletion, <code>while</code> the top has ended, O(n log n).</p>
<p><b>Ordered structures (13.4).</b> Online intervals: a <code>TreeMap</code> from start to end; with disjoint stored intervals only <code>floorEntry(s)</code> and <code>ceilingEntry(s)</code> can clash, O(log n). Up to k overlaps: a <code>TreeMap</code> of +1/−1 changes and a sweep, O(n) per call. A stream of numbers into disjoint ranges: merge with the floor and the next higher key, amortised O(log n). Queries known in advance: sort their indices and sweep once.</p>
<p><b>Phase 2 checkpoint.</b> Two unseen problems from modules 10 to 13 on one 40-minute clock, then a deque or a binary heap from scratch with the eight tests listed in the introduction, in 20 minutes. Write the technique and its cue before you code.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Combine overlapping intervals; free or busy time; coverage</td><td>Sort by start, merge into the last block</td><td>Blocks disjoint and sorted; only the last can grow</td><td>O(n log n)</td></tr>
<tr><td>Insert into a sorted, disjoint list</td><td>Three phases: before, absorb, after</td><td>[start, end] is the union of what was absorbed</td><td>O(n)</td></tr>
<tr><td>Common time of two sorted lists</td><td>Two pointers; move the one that ends first</td><td>All stretches involving finished intervals reported</td><td>O(n + m)</td></tr>
<tr><td>One resource: keep the most, or remove the fewest</td><td>Sort by end, keep greedily</td><td>kept is best so far, lastEnd as small as possible</td><td>O(n log n)</td></tr>
<tr><td>Fewest points, arrows or batches that hit every interval</td><td>Sort by end, point at the end</td><td>Every interval so far contains a point</td><td>O(n log n)</td></tr>
<tr><td>How many at once; fewest rooms; peak; capacity</td><td>+1/−1 events (or a difference array, or a min-heap of ends)</td><td>active = intervals containing t</td><td>O(n log n), or O(n + C)</td></tr>
<tr><td>Highest value in force over time (skyline)</td><td>Max-heap with lazy deletion</td><td>Top is alive after the discard loop</td><td>O(n log n)</td></tr>
<tr><td>book() or addNum() with an answer after each call</td><td>TreeMap: floorEntry and ceilingEntry, or +1/−1 changes</td><td>Stored intervals disjoint (or counted)</td><td>O(log n), or O(n) per call</td></tr>
<tr><td>Many queries, all given in advance</td><td>Sort query indices, sweep with a heap</td><td>Heap holds started intervals; top has not ended</td><td>O((n + m) log n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// merge (closed): sort a copy by start
for (int[] cur : byStart)
    if (!merged.isEmpty() &amp;&amp; cur[0] &lt;= merged.getLast()[1]) merged.getLast()[1] = Math.max(merged.getLast()[1], cur[1]);
    else merged.add(new int[]{cur[0], cur[1]});

// most non-overlapping (half-open): sort by end
long lastEnd = Long.MIN_VALUE; int kept = 0;
for (int[] iv : byEnd) if (iv[0] &gt;= lastEnd) { kept++; lastEnd = iv[1]; }

// peak overlap (half-open): events, -1 before +1 on ties
Arrays.sort(events, Comparator.&lt;int[]&gt;comparingInt(e -&gt; e[0]).thenComparingInt(e -&gt; e[1]));
for (int[] e : events) { active += e[1]; peak = Math.max(peak, active); }

// calendar (half-open, stored bookings disjoint)
var f = map.floorEntry(s); var c = map.ceilingEntry(s);
boolean free = (f == null || f.getValue() &lt;= s) &amp;&amp; (c == null || c.getKey() &gt;= e);</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Closed or half-open first: <code>&lt;=</code> or <code>&lt;</code> in overlap tests, <code>&gt;=</code> or <code>&gt;</code> in greedy keeps, r + 1 or e for end events.</li>
<li>Merge: <code>Math.max</code> for the end; add a copy of the row, not the caller's array.</li>
<li>Never <code>(x, y) -&gt; x[0] - y[0]</code>: use <code>Comparator.comparingInt</code>; start "last end" at <code>Long.MIN_VALUE</code>, not 0.</li>
<li>Sweep: −1 before +1 for half-open; the depth is not the size of a merged block.</li>
<li>Skyline: discard with <code>while</code>, not <code>if</code>; <code>PriorityQueue.remove(Object)</code> is O(n).</li>
<li>TreeMap: <code>floorEntry</code>/<code>ceilingEntry</code>, not <code>lowerEntry</code>/<code>higherEntry</code>; never compare two boxed ends with <code>==</code>; a <code>TreeSet&lt;int[]&gt;</code> keyed on start drops equal starts.</li>
<li>Offline: sort indices and write <code>ans[index]</code>.</li>
</ul>
<p><b>Checkpoint build (20 minutes)</b></p>
<p>Deque on a circular buffer or binary min-heap, <code>int[]</code> starting at capacity 4, empty access throws <code>NoSuchElementException</code>. Deque tests: empty, queue order, stack order, addFirst on empty, wrap without growth, growth while wrapped, mixed ends, 100 000 random operations against <code>ArrayDeque</code> with seed 13. Heap tests: empty, one item, ascending, descending, duplicates, extremes, interleaved, 100 000 random operations against <code>PriorityQueue</code> with seed 13 and a heap-order check.</p>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapters 6 (greedy scheduling) and 30 (sweep lines)", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Greedy Algorithms with Sorting", url: "https://usaco.guide/silver/greedy-sorting" },
    { title: "Java SE 21 API: TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "PostgreSQL documentation: Range Types (bounds, overlap and exclusion constraints)", url: "https://www.postgresql.org/docs/current/rangetypes.html" }
  ]
};
