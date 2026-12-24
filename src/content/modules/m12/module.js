// Module 12 · Heaps and priority queues: module-level content. The lessons live in m12-l1.js …
// m12-l4.js next to this file. Lab outputs were recorded with Java 21.0.13 on the harness files the
// build writes to labs/m12/RS10/ (RS10.java and StressRS10.java), with the course's reference solution
// and the two planted versions described in the steps, and on labs/m12/WithdrawTiming.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 RS10.java
DSA Mastery in Java · RS10 Waitlist Confirmation Order · suite s0ykhc07
Java 21.0.13.1 · 17 tests

FAIL  #1   visible      1.1 ms  seats in shuffled order; a senior arrives later
      input:    passengers = [[101,0,1],[102,1,3],[103,0,2]], cancellations = [4,2,6]
      expected: [101,102,103]
      actual:   []
...
PASS  #7   hidden       0.0 ms  every seat is freed before anyone books
...
FAIL  #17  perf         0.1 ms  10^5 passengers, 10^5 seats in 100 distinct minutes

16 of 17 tests did not pass.
Paste this line into the course page:
RESULT RS10 s0ykhc07 1/17 00000010000000000 1hakyv1`;

const GOOD_RUN = `$ java --source 21 RS10.java
DSA Mastery in Java · RS10 Waitlist Confirmation Order · suite s0ykhc07
Java 21.0.13.1 · 17 tests

PASS  #1   visible      3.8 ms  seats in shuffled order; a senior arrives later
PASS  #2   visible      0.1 ms  a seat freed before anyone waits is released
PASS  #3   visible      0.1 ms  booking in the same minute as the seat counts
PASS  #4   visible      0.1 ms  two seats in one minute; ties go to the smaller id
PASS  #5   visible      0.0 ms  more seats than passengers
PASS  #6   hidden       0.1 ms  senior first, then booking order
PASS  #7   hidden       0.0 ms  every seat is freed before anyone books
PASS  #8   hidden       0.0 ms  largest ids and minutes
PASS  #9   hidden       0.0 ms  a senior booked in the seat's minute overtakes
PASS  #10  hidden       0.1 ms  repeated and unsorted seat minutes
PASS  #11  hidden       0.1 ms  everything at minute 0
PASS  #12  hidden       0.1 ms  all seats at the last booking minute
PASS  #13  hidden       0.1 ms  seven passengers, seven seats
PASS  #14  hidden       0.1 ms  a seat at minute 0 and a senior tie
PASS  #15  perf       140.8 ms  10^5 passengers and 10^5 seats at random minutes
PASS  #16  perf        73.4 ms  10^5 passengers all booked at minute 0, 10^5 seats
PASS  #17  perf       125.1 ms  10^5 passengers, 10^5 seats in 100 distinct minutes

All tests passed.
Paste this line into the course page:
RESULT RS10 s0ykhc07 17/17 11111111111111111 1am9ik5

$ java --source 21 StressRS10.java 7 400
Stress test RS10 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS RS10 400 seed 7`;

const REVERSED_RUN = `$ java --source 21 RS10.java
DSA Mastery in Java · RS10 Waitlist Confirmation Order · suite s0ykhc07
Java 21.0.13.1 · 17 tests

FAIL  #1   visible      3.7 ms  seats in shuffled order; a senior arrives later
      input:    passengers = [[101,0,1],[102,1,3],[103,0,2]], cancellations = [4,2,6]
      expected: [101,102,103]
      actual:   [103,102,101]
PASS  #2   visible      0.1 ms  a seat freed before anyone waits is released
PASS  #3   visible      0.2 ms  booking in the same minute as the seat counts
FAIL  #4   visible      0.1 ms  two seats in one minute; ties go to the smaller id
      input:    passengers = [[30,1,0],[10,1,0],[20,1,0]], cancellations = [1,1]
      expected: [10,20]
      actual:   [30,20]
PASS  #5   visible      0.0 ms  more seats than passengers
...
FAIL  #17  perf       142.9 ms  10^5 passengers, 10^5 seats in 100 distinct minutes

11 of 17 tests did not pass.
Paste this line into the course page:
RESULT RS10 s0ykhc07 6/17 01101011001000000 0ime6se

$ java --source 21 StressRS10.java 7 400
Stress test RS10 · seed 7 · 400 random inputs

Mismatch on trial 34:
  input:        passengers = [[16,0,3],[17,0,2]], cancellations = [6,1,3,0,6]
  brute force:  [17,16]
  your answer:  [16,17]
Reproduce it with:  java --source 21 StressRS10.java 7 34
STRESS FAIL RS10 trial 34 seed 7`;

const STRICT_RUN = `$ java --source 21 RS10.java
DSA Mastery in Java · RS10 Waitlist Confirmation Order · suite s0ykhc07
Java 21.0.13.1 · 17 tests

PASS  #1   visible      3.7 ms  seats in shuffled order; a senior arrives later
PASS  #2   visible      0.1 ms  a seat freed before anyone waits is released
FAIL  #3   visible      0.1 ms  booking in the same minute as the seat counts
      input:    passengers = [[7,0,3],[8,1,4]], cancellations = [3]
      expected: [7]
      actual:   []
PASS  #4   visible      0.1 ms  two seats in one minute; ties go to the smaller id
PASS  #5   visible      0.0 ms  more seats than passengers
...
FAIL  #15  perf       112.8 ms  10^5 passengers and 10^5 seats at random minutes
PASS  #16  perf        73.2 ms  10^5 passengers all booked at minute 0, 10^5 seats
FAIL  #17  perf       141.2 ms  10^5 passengers, 10^5 seats in 100 distinct minutes

11 of 17 tests did not pass.
Paste this line into the course page:
RESULT RS10 s0ykhc07 6/17 11011010000000010 0gxyi64

$ java --source 21 StressRS10.java 7 400
Stress test RS10 · seed 7 · 400 random inputs

Mismatch on trial 9:
  input:        passengers = [[5,0,3]], cancellations = [1,3]
  brute force:  [5]
  your answer:  []
Reproduce it with:  java --source 21 StressRS10.java 7 9
STRESS FAIL RS10 trial 9 seed 7`;

const TIMING_RUN = `$ java --source 21 WithdrawTiming.java
n = 100000 waiting, 20000 withdrawals, then every seat handed out
round 1: remove(Object)   1952.5 ms   lazy deletion   61.5 ms   same order: true
round 2: remove(Object)   1635.6 ms   lazy deletion   55.0 ms   same order: true

$ java --source 21 WithdrawTiming.java 200000 40000
n = 200000 waiting, 40000 withdrawals, then every seat handed out
round 1: remove(Object)  10187.9 ms   lazy deletion  162.3 ms   same order: true
round 2: remove(Object)  10426.3 ms   lazy deletion  147.2 ms   same order: true`;

export default {
  id: "m12",

  intro: `<p>A heap answers one question fast, again and again, while the data keeps changing: which item is best right now? That question hides inside a surprising number of interview problems: the next task to run, the k-th largest so far, the median of a stream, the earliest of k sorted lists, the waitlisted passenger who gets the next seat. A heap does each step in O(log n) on a plain array, where a sorted list would pay O(n) per insert. This module builds the heap yourself first (12.1), with its O(n) construction and its proof, and then checks every claim about <code>java.util.PriorityQueue</code> against the JDK 21 source. Lesson 12.2 is the heap at work: comparators with full tie rules, records, the iteration-order trap, and lazy deletion, the standard answer to the missing decrease-key. Lesson 12.3 keeps the k best values in a heap of size k and compares it with quickselect and sorting, with real counts. Lesson 12.4 puts heaps inside algorithms: two heaps for a running median, k-way merges and greedy scheduling.</p>
<p>It builds on heapsort and comparators from module 7 (lessons 7.1 and 7.2), quickselect from lesson 7.4, amortised analysis from lesson 3.4 and the monotonic deque from lesson 11.5. It prepares Dijkstra's and Prim's algorithms (M20), which run on exactly this heap with lazy deletion, the sweep lines of M13 and the greedy proofs of M21. The practice sessions use <a href="#/problem/P0767">Reorganize String</a>, <a href="#/problem/P0621">Task Scheduler</a> and the Rail Saathi original <a href="#/problem/RS10">Waitlist Confirmation Order</a>, the waitlist feature of the capstone route planner.</p>`,

  objectives: [
    "Write a binary min-heap on an int[] from a blank editor (offer with sift-up, poll with sift-down, heapify, heapsort), state its invariant, and prove that heapify makes fewer than n swaps using the sum of the node heights.",
    "Explain how java.util.PriorityQueue implements the same heap in JDK 21 (layout, tie rules, heapify in the collection constructor, remove(Object) in O(n)) and predict what printing or iterating a queue shows.",
    "Write comparators for records with complete tie rules and no subtraction, and replace the missing decrease-key with lazy deletion, stating its invariant and its amortised cost.",
    "Find the k-th largest or the top k with a heap of size k, choosing a min-heap for the largest and a max-heap for the smallest or closest, and choose between a heap, quickselect and sorting from the constraints.",
    "Maintain a running median with two heaps, merge k sorted lists in O(N log k), and recognise the three greedy-scheduling shapes that use a heap.",
    "Test a heap-based solution with the harness and a stress test, find comparator and boundary bugs from their failing patterns, and measure why lazy deletion beats remove(Object) when many items are withdrawn."
  ],

  quiz: [
    { type: "multi", q: "Which of these arrays are valid min-heaps (root at index 0)?",
      options: [
        { t: "[1, 3, 2, 7, 4, 5, 9]", ok: true, why: "Every parent is at most its children: 1 ≤ 3, 2; 3 ≤ 7, 4; 2 ≤ 5, 9. The array is not sorted, and does not need to be." },
        { t: "[2, 2, 2]", ok: true, why: "Equal values satisfy parent ≤ child." },
        { t: "[1, 4, 2, 3]", ok: false, why: "Index 3's parent is (3 − 1) / 2 = 1, and 4 > 3." },
        { t: "[1, 2, 3, 4, 5, 6, 0]", ok: false, why: "Index 6's parent is index 2, and 3 > 0: the minimum is not at the root." },
        { t: "[5, 6, 9, 7]", ok: true, why: "5 ≤ 6 and 5 ≤ 9; index 3's parent is index 1, and 6 ≤ 7." }
      ] },
    { type: "short", q: "At most how many swaps does Floyd's heapify make on an array of 15 values? (a number)",
      answers: ["11", "eleven"], why: "A node sinks at most its height: 1 node of height 3, 2 of height 2, 4 of height 1 and 8 leaves give 3 + 4 + 4 = 11, which is 15 − bitCount(15)." },
    { type: "order", q: "Put the steps of poll() on an array min-heap in order.",
      items: [
        "Save heap[0], the minimum",
        "Move the last element into index 0 and shrink the size by one",
        "While the moved element is bigger than its smaller child, swap them",
        "Return the saved minimum"
      ],
      why: "Moving the last leaf keeps the tree complete; sifting down with the smaller child restores heap order along one path, O(log n); only then is the saved value returned." },
    { type: "single", q: "You have 10⁶ Integers in an ArrayList and need a min-heap of them. What is cheapest in the worst case?",
      options: [
        { t: "new PriorityQueue<>(list)", ok: true, why: "The collection constructor copies the array and heapifies once: O(n), fewer than n swaps." },
        { t: "new PriorityQueue<>() followed by addAll(list)", ok: false, why: "addAll offers the values one by one: O(n log n) in the worst case (17 951 445 swaps for 10⁶ decreasing values)." },
        { t: "Sort the list, then build the queue from it", ok: false, why: "A sorted array is a heap, but the sort already costs O(n log n)." }
      ] },
    { type: "single", q: "The values 5, 1, 4, 2 and 3 are offered, in that order, to an empty PriorityQueue<Integer>. What does System.out.println(pq) print?",
      options: [
        { t: "[1, 2, 4, 5, 3]", ok: true, why: "toString walks the internal array: 2 climbs above 5 to index 1, and 3 stays at index 4 under 2. PrintTrap.java prints this." },
        { t: "[1, 2, 3, 4, 5]", ok: false, why: "That is priority order, which only polling (or sorting a copy) gives." },
        { t: "[5, 1, 4, 2, 3]", ok: false, why: "That is the insertion order; each offer sifts the new value up." }
      ] },
    { type: "multi", q: "Which statements about java.util.PriorityQueue in JDK 21 are true?",
      options: [
        { t: "remove(Object) is O(n), because it first scans the array with equals", ok: true, why: "indexOf is a linear scan; removeAt itself is O(log n)." },
        { t: "new PriorityQueue<>(list) uses natural order even if you wanted another order", ok: true, why: "No constructor takes a collection and a comparator; only a SortedSet or PriorityQueue argument passes its comparator on." },
        { t: "offer(null) throws a NullPointerException", ok: true, why: "The queue cannot order null, so offer rejects it." },
        { t: "Elements with equal priority are polled in the order they were offered", ok: false, why: "Ties are broken arbitrarily: a, b, c, d came out as a, d, c, b in TieOrder.java." },
        { t: "The iterator returns elements in priority order", ok: false, why: "It walks the internal array; the documentation promises no order." }
      ] },
    { type: "single", q: "In a lazy-deletion heap, the entry (595, train 12139) reaches the top, but the map of current times says 12139 now arrives at 625. What should poll do?",
      options: [
        { t: "Pop the entry, ignore it, and look at the new top", ok: true, why: "The entry is stale: the 625 entry offered by the delay is the live one. Each stale entry is popped once, so the cost stays O(log N) amortised." },
        { t: "Return it: it is the smallest entry in the heap", ok: false, why: "It no longer describes the train; returning it gives the wrong train at the wrong time." },
        { t: "Change its minute to 625 and sift it down", ok: false, why: "There is already a live 625 entry, and PriorityQueue has no way to sift an element you changed." },
        { t: "Throw an exception: the map and the heap disagree", ok: false, why: "Disagreement is expected; it is how lazy deletion marks stale entries." }
      ] },
    { type: "short", q: "Requests with the same priority are offered as a, b, c, d to a PriorityQueue whose comparator looks only at the priority. In which order does poll return them? (letters separated by spaces)",
      answers: ["a d c b", "a, d, c, b", "adcb"], why: "Equal elements never move past each other, so each poll moves the last element to the root, where it stays: a, then d, then c, then b. Add a tie-break or a sequence number for first-come order." },
    { type: "single", q: "Rail Saathi needs the 100 stations closest to Nagpur from a stream of 10⁶ distances. Which heap keeps the answer with O(100) memory?",
      options: [
        { t: "A max-heap of size 100 by distance; evict its root when it holds 101", ok: true, why: "The root is the farthest of the 100 kept, the one to evict when a closer station arrives." },
        { t: "A min-heap of size 100 by distance; evict its root when it holds 101", ok: false, why: "That evicts the closest station and ends with the 100 farthest." },
        { t: "A min-heap of all 10⁶ distances, polled 100 times", ok: false, why: "Correct at the end, but O(n) memory and no answer while the stream runs." }
      ] },
    { type: "match", q: "Match each Rail Saathi task with the best method.",
      pairs: [
        ["The 3rd highest fare after every booking, all day", "A min-heap of size 3"],
        ["The median fare of today's 10⁶ tickets, once, all in memory", "Quickselect"],
        ["Every ticket in fare order for a report", "Sort"],
        ["The median delay after every report", "Two heaps"]
      ],
      why: "A running k-th largest is a size-k heap; one rank from data in memory is quickselect, O(n) expected; the whole order is a sort; a running median needs two heaps, because its rank grows with the stream." },
    { type: "short", q: "Two heaps hold low = {9, 4, 2} (a max-heap) and high = {11, 15} (a min-heap). After inserting 10, what is the median? (a number)",
      answers: ["9.5", "9,5"], why: "10 enters low, low's largest (10) moves to high, and the sizes are now 3 and 3, so nothing moves back. The median is (9 + 10) / 2.0 = 9.5." },
    { type: "single", q: "What does merging k sorted lists with N values in total cost with a heap of one cursor per list?",
      options: [
        { t: "O(N log k) time and O(k) heap space", ok: true, why: "Each of the N values is polled once and its successor offered once on a heap that never holds more than k cursors." },
        { t: "O(N log N) time and O(N) space", ok: false, why: "That is putting every value into one heap, which ignores that the lists are sorted." },
        { t: "O(N · k) time", ok: false, why: "That is scanning all k fronts for every output value, or merging the lists one after another." }
      ] },
    { type: "single", q: "In the special-trains schedule (deadlines, one special per day, maximise profit), why is the heap a MIN-heap of the accepted profits?",
      options: [
        { t: "When the accepted requests no longer fit, the least profitable one must be given back, and the min-heap has it on top", ok: true, why: "Dropping the cheapest accepted request restores feasibility at the smallest loss; the exchange property of sets that fit proves it optimal." },
        { t: "So that the most profitable request is run first", ok: false, why: "The order of running does not matter; what matters is which requests are kept." },
        { t: "Because PriorityQueue cannot be a max-heap", ok: false, why: "It can, with Comparator.reverseOrder(); the min-heap is chosen for what it evicts." }
      ] },
    { type: "single", q: "You need the cheapest and the most expensive open booking at any time, and must cancel any booking by id. Which structure fits best?",
      options: [
        { t: "A TreeSet (or TreeMap) with a total-order comparator", ok: true, why: "first(), last() and remove(x) are all O(log n), which a single heap cannot offer." },
        { t: "One PriorityQueue", ok: false, why: "It gives only one end, and cancelling by id is an O(n) remove(Object)." },
        { t: "A sorted ArrayList", ok: false, why: "Both ends are O(1), but every insert and cancel shifts elements: O(n)." }
      ] }
  ],

  lab: {
    title: "Run Waitlist Confirmation Order through the harness, plant two bugs, and time lazy deletion",
    problem: "RS10",
    goal: `<p>Do this lab after practice session 12.p2. Run your <a href="#/problem/RS10">Waitlist Confirmation Order</a> solution on your own machine with the course harness until its RESULT line is accepted, and check it against a brute force with the stress test. Then plant, one at a time, the two bugs this module warns about most for this problem: <code>reversed()</code> at the end of the comparator chain (lesson 12.2) and a strict <code>&lt;</code> where the rules say "booking in the same minute counts". Before each run you predict which tests fail. Finally, an investigation for the variation "passengers can withdraw": time <code>PriorityQueue.remove(Object)</code> against lazy deletion on the same waitlist.</p>`,
    setup: `<p>You need JDK 21 or newer, set up as in the M1 lab (<code>java -version</code> prints the version). Download <code>RS10.java</code> and <code>StressRS10.java</code> with the buttons on this page, and <code>WithdrawTiming.java</code> from the starter files, into one empty folder. The harness downloads contain your saved draft of Waitlist Confirmation Order if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m12/RS10/</code>. Have your solution from practice session 12.p2 ready. If you have not solved it yet, do that first: the lab is about testing a solution, not finding one.</p>`,
    steps: [
      `<p>Check the JDK; the first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, which returns an empty array:</p><pre><code class="language-bash">java --source 21 RS10.java</code></pre><p>Sixteen tests fail. One passes: test 7, "every seat is freed before anyone books", whose answer really is empty. A test whose answer is empty cannot tell a stub from a solution.</p>`,
      `<p>Write down the expected answers of the five visible tests before running your code: <code>[101, 102, 103]</code> (the senior 102 arrives after the first seat), <code>[5]</code> (the seat at minute 3 is released), <code>[7]</code> (booking in the seat's minute counts), <code>[10, 20]</code> (two seats in one minute, ties to the smaller id) and <code>[1]</code> (more seats than passengers).</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of <b>both</b> files with your solution (keep <code>public int[] confirmationOrder(int[][] passengers, int[] cancellations)</code>, and do not paste import lines). In <code>StressRS10.java</code> replace only that class: the <code>class Brute</code> after it must stay. Run both commands and paste the RESULT line into the "Run it locally" box on the Waitlist Confirmation Order page:</p><pre><code class="language-bash">java --source 21 RS10.java
java --source 21 StressRS10.java 7 400</code></pre>`,
      `<p>Plant bug 1 in both files: make your priority reverse <i>all three</i> keys. If your comparator is <code>comparingInt((int[] p) -&gt; p[1]).reversed().thenComparingInt(p -&gt; p[2]).thenComparingInt(p -&gt; p[0])</code>, move <code>.reversed()</code> to the very end of the chain; if you wrote the comparison by hand, flip the booking-time and id comparisons. Seniors still come first. Before running, predict which of the five visible tests fail and whether the stress test notices. Then run both commands, and reproduce the stress failure with the command it prints; trace its two-passenger input by hand.</p>`,
      `<p>Undo bug 1. Plant bug 2 in both files: admit only passengers who booked strictly <i>before</i> the seat's minute, for example <code>byBooking[next][2] &lt; time</code> instead of <code>&lt;=</code> in the admission loop. Predict which visible test fails, then run both commands again.</p>`,
      `<p>Undo bug 2 and run both commands from step 4 once more: you should be back at 17/17.</p>`,
      `<p>The investigation. <code>WithdrawTiming.java</code> puts 100 000 waitlisted passengers into a <code>PriorityQueue</code> with the RS10 order, lets 20 000 of them withdraw, then hands out seats to everyone left. One version calls <code>remove(Object)</code> for each withdrawal; the other puts the withdrawn ids in a <code>HashSet</code> and skips them when they reach the top. Predict the ratio between the two times, and how each time changes when both numbers double. Then run:</p><pre><code class="language-bash">java --source 21 WithdrawTiming.java
java --source 21 WithdrawTiming.java 200000 40000</code></pre><p>The second command takes about half a minute.</p>`,
      `<p>Log the lab as an insight card for Waitlist Confirmation Order: the trigger is "seats freed at given minutes go to the best passenger waiting at that minute", the technique "sort both lists, admit with a pointer, poll a heap whose comparator is the full tie rule", and the trap "reversed() at the end of the chain, and &lt; where the same minute counts: both pass the stub-like tests and fail most of the rest".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines must not). Step 2, the stub (lines cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, <code>reversed()</code> at the end of the chain: two visible tests fail, the order inside each group is reversed, and the stress test finds a two-passenger counterexample on trial 34 (lines cut):</p>
${term(REVERSED_RUN)}
<p>Step 6, the strict <code>&lt;</code>: the visible test "booking in the same minute as the seat counts" fails, and the stress test fails on trial 9 (lines cut):</p>
${term(STRICT_RUN)}
<p>Step 8, the timing run:</p>
${term(TIMING_RUN)}`,
    verify: `<p>A correct solution must end with exactly <code>RESULT RS10 s0ykhc07 17/17 11111111111111111 1am9ik5</code> and the stress test with <code>STRESS PASS RS10 400 seed 7</code>; paste the RESULT line on the Waitlist Confirmation Order page to record the attempt as "Passed (local run)". Bug 1 must print <code>RESULT RS10 s0ykhc07 6/17 01101011001000000 0ime6se</code> and fail the stress test on trial 34; bug 2 must print <code>RESULT RS10 s0ykhc07 6/17 11011010000000010 0gxyi64</code> and fail on trial 9. These lines do not depend on how your code looks, only on the rule it implements, because every order here is total and the answers are therefore unique. In the timing run, every round must say <code>same order: true</code>; <code>remove(Object)</code> should be about 30 times slower than lazy deletion at the default size and about 5 to 6 times slower again after doubling both numbers (O(n · w) predicts 4), while lazy deletion grows only about 2.5 to 3 times (O((n + w) log n)).</p>`,
    fixes: [
      { problem: "RS10.java: error: class, interface, enum, or record expected (pointing at an import line), then error: compilation failed", fix: "You pasted an import line together with your class at the bottom of the file. Imports may only appear at the top, and the harness already imports java.util.*, java.util.function.*, java.util.stream.* and java.util.concurrent.*, so delete the line." },
      { problem: "StressRS10.java stops with Exception in thread \"main\" java.lang.ClassNotFoundException: Brute", fix: "You replaced everything from class Solution to the end of the file and deleted class Brute, the stress test's oracle. Download the file again (or copy it from labs/m12/RS10/) and replace only the Solution class." },
      { problem: "All 14 small tests pass but perf tests 15 to 17 show TLE", fix: "If the times are close to the limit, the machine is slow or busy: run java -DlimitFactor=3 --source 21 RS10.java, close other programs, or run it twice (the first run includes JIT warm-up). If they stop at the limit, your solution scans all passengers for every seat, O(n · m) (RS10#w4); admit passengers into a heap with a pointer instead." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder with your solution and the two planted versions: they are good material for the retry of this problem.</p>`,
    reflection: "Both planted bugs passed 6 of the 17 tests, including three of the five visible ones, and both were caught by tiny stress inputs of one or two passengers. Which of your own hand-written tests would have caught each bug, and what test will you now add for every comparator with tie rules and every \"at the same minute\" boundary?",
    files: ["labs/m12/WithdrawTiming.java"]
  },

  summary: `<p><b>The binary heap (12.1).</b> A complete binary tree in an array: children of i at <code>2i + 1</code> and <code>2i + 2</code>, parent at <code>(i − 1) / 2</code>. Invariant: parent ≤ children, so the minimum is at index 0; nothing else is sorted. <code>offer</code>: write at the end, sift up while the parent is bigger. <code>poll</code>: take the root, move the last leaf up, sift down to the <i>smaller</i> child. Both O(log n); <code>peek</code> O(1). Heapify from <code>n / 2 − 1</code> down to 0 is O(n): a node sinks at most its height, and the heights add up to n − bitCount(n) (999 988 swaps for 10⁶ decreasing values, against 17 951 445 for n offers). Heapsort: heapify, then n − 1 times swap the root to the end and sift down; a min-heap leaves the array descending. <code>PriorityQueue</code> (JDK 21) is this min-heap in an <code>Object[]</code>, with hole-based sifts, ties that never move, heapify in the collection constructor and in <code>removeIf</code>, and an O(n) <code>remove(Object)</code> (scan, then <code>removeAt</code> sifts down or up).</p>
<p><b>PriorityQueue in practice (12.2).</b> The comparator is the whole rule: <code>comparingInt(...).thenComparing(...)</code>, a tie-break or a sequence number for a total order, never subtraction, and <code>reversed()</code> only right after the key it flips. Equal priorities come out in no promised order (a, d, c, b). Records make good elements; never change a key while the element is inside. No decrease-key: offer a new entry, keep current priorities in a map, and skip stale entries at the top; N offers cost O(N log N) in all and O(N) memory. Printing or iterating shows the internal array; poll a copy or sort one.</p>
<p><b>Top k (12.3).</b> A min-heap of size k keeps the k largest; its root is the k-th largest. Fill to k, then replace the root only when <code>x &gt; peek()</code>. O(n log k) time, O(k) space, works on streams and leaves the input alone. For the k smallest or closest, a max-heap of size k. Quickselect is O(n) expected for one answer in memory (2.1·10⁶ comparisons at n = 10⁶ against 1.0·10⁶ for the heap at k = 10 and 8.4·10⁶ at k = 10⁵); a sort costs 18.6·10⁶.</p>
<p><b>Heaps inside algorithms (12.4).</b> Running median: a max-heap <code>low</code> and a min-heap <code>high</code>, every value of low ≤ every value of high, sizes equal or low one bigger; median from the tops with <code>2.0</code> and <code>long</code>. k-way merge: one cursor per list, O(N log k). Greedy scheduling: admit-then-pick (1834, RS10, 502), keep the choices you could change and repair with the heap (special trains, 871), most-remaining-first with a cooldown (767, 621). Lazy deletion, measured: 20 000 withdrawals from a waitlist of 10⁵ took about 1.6 to 2.0 s with <code>remove(Object)</code> and about 60 ms with a <code>HashSet</code> of withdrawn ids.</p>`,

  cheatsheet: `<p><b>Which tool, from the statement</b></p>
<table>
<thead><tr><th>Cue</th><th>Use</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Repeatedly take the smallest / largest while items arrive</td><td><code>PriorityQueue</code> (min) or <code>Comparator.reverseOrder()</code> (max)</td><td>O(log n) per offer and poll</td></tr>
<tr><td>Build a heap from known values</td><td><code>new PriorityQueue&lt;&gt;(collection)</code> (natural order) or your heapify</td><td>O(n)</td></tr>
<tr><td>Priorities change, items are cancelled</td><td>Lazy deletion: new entry + map of current priority</td><td>O(log N) amortised, O(N) memory</td></tr>
<tr><td>The k largest, the k-th largest, a stream</td><td>Min-heap of size k</td><td>O(n log k), O(k)</td></tr>
<tr><td>The k smallest or closest</td><td>Max-heap of size k</td><td>O(n log k), O(k)</td></tr>
<tr><td>One k-th value, all data in memory</td><td>Quickselect (7.4)</td><td>O(n) expected</td></tr>
<tr><td>Median after every value</td><td>Two heaps</td><td>O(log n) add, O(1) median</td></tr>
<tr><td>Merge k sorted lists</td><td>Heap of one cursor per list</td><td>O(N log k)</td></tr>
<tr><td>Best available task as time passes</td><td>Sort by arrival, pointer, heap of available</td><td>O(n log n)</td></tr>
<tr><td>Both ends, delete any item, neighbours</td><td><code>TreeSet</code> / <code>TreeMap</code> (M15)</td><td>O(log n)</td></tr>
</tbody>
</table>
<p><b>Invariants</b></p>
<ul>
<li>Heap: <code>heap[(i - 1) / 2] &lt;= heap[i]</code>; children <code>2i + 1</code>, <code>2i + 2</code>; heapify <code>for (start = n / 2 - 1; start &gt;= 0; start--)</code>.</li>
<li>Lazy deletion: each live key has exactly one entry whose priority equals <code>live.get(key)</code>; others are stale.</li>
<li>Top k: the heap holds the k largest so far; the root is the k-th largest.</li>
<li>Two heaps: <code>max(low) &lt;= min(high)</code>, <code>low.size() - high.size()</code> is 0 or 1.</li>
<li>k-way merge: the heap holds the first unread value of every non-empty list.</li>
</ul>
<p><b>Templates in short</b></p>
<pre><code>// sift-down in a min-heap of size n
while (2 * i + 1 &lt; n) {
    int c = 2 * i + 1;
    if (c + 1 &lt; n &amp;&amp; a[c + 1] &lt; a[c]) c++;
    if (a[i] &lt;= a[c]) break;
    swap(a, i, c); i = c;
}
// lazy poll
while (!pq.isEmpty() &amp;&amp; !isLive(pq.peek())) pq.poll();
// top k largest
if (heap.size() &lt; k) heap.offer(x); else if (x &gt; heap.peek()) { heap.poll(); heap.offer(x); }
// running median
low.offer(x); high.offer(low.poll()); if (high.size() &gt; low.size()) low.offer(high.poll());</code></pre>
<p><b>PriorityQueue costs (JDK 21):</b> <code>offer</code>, <code>poll</code>, <code>remove()</code> O(log n) · <code>peek</code>, <code>size</code> O(1) · <code>remove(Object)</code>, <code>contains</code> O(n) · <code>new PriorityQueue&lt;&gt;(collection)</code>, <code>removeIf</code> O(n) · <code>addAll</code> n offers.</p>
<p><b>Traps:</b> a max-heap for the k largest · <code>(a, b) -&gt; b - a</code> · <code>reversed()</code> at the end of a chain · expecting first-come order among ties · <code>println(pq)</code> to check the order · changing a key inside the heap · <code>new PriorityQueue&lt;&gt;(list)</code> with a custom order in mind · unboxing <code>peek()</code> of an empty queue · <code>/ 2</code> instead of <code>/ 2.0</code> for a median · comparing with <code>peek()</code> before the heap holds k · heapify top-down.</p>`,

  references: [
    { title: "Java SE 21 API: java.util.PriorityQueue", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" },
    { title: "OpenJDK 21 source: PriorityQueue.java", url: "https://github.com/openjdk/jdk21u/blob/master/src/java.base/share/classes/java/util/PriorityQueue.java" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): 2.4 Priority queues", url: "https://algs4.cs.princeton.edu/24pq/" },
    { title: "Laaksonen, Competitive Programmer's Handbook (CSES book)", url: "https://cses.fi/book/book.pdf" }
  ]
};
