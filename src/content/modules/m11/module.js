// Module 11 · Stacks, queues, deques and monotonic structures: module-level content. The lessons
// live in m11-l1.js … m11-l6.js next to this file. Lab outputs were recorded with Java 21.0.13 on the
// harness files written to labs/m11/RS09/ (RS09.java and StressRS09.java, the stub as shipped and a
// correct solution pasted in) and on labs/m11/StackChoice.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 RS09.java
DSA Mastery in Java · RS09 Overtaking Trains · suite s1fjdb4l
Java 21.0.13.1 · 18 tests

FAIL  #1   visible      0.7 ms  the evening departures
      input:    arrival = [600,540,570,480,720,700]
      expected: [1,3,3,-1,5,-1]
      actual:   [0,0,0,0,0,0]
FAIL  #2   visible      0.1 ms  arrivals in departure order: nobody is overtaken
      input:    arrival = [100,200,300]
      expected: [-1,-1,-1]
      actual:   [0,0,0]
...
FAIL  #16  perf         0.2 ms  n = 10^5 random arrival times
FAIL  #17  perf         0.2 ms  n = 10^5 trains arriving in departure order (nobody overtaken)
FAIL  #18  perf         0.1 ms  n = 10^5 trains with the same arrival time

18 of 18 tests did not pass.
Paste this line into the course page:
RESULT RS09 s1fjdb4l 0/18 000000000000000000 0lckv2v`;
const GOOD_RUN = `$ java --source 21 RS09.java
DSA Mastery in Java · RS09 Overtaking Trains · suite s1fjdb4l
Java 21.0.13.1 · 18 tests

PASS  #1   visible      0.8 ms  the evening departures
PASS  #2   visible      0.1 ms  arrivals in departure order: nobody is overtaken
PASS  #3   visible      0.0 ms  each train overtaken by the next
PASS  #4   visible      0.0 ms  equal arrival times never overtake
PASS  #5   visible      0.0 ms  one train
PASS  #6   hidden       0.0 ms  two trains arriving at minute 0
PASS  #7   hidden       0.0 ms  the extreme times
PASS  #8   hidden       0.0 ms  one fast train overtakes everyone
PASS  #9   hidden       0.0 ms  a slower train after the overtaker
PASS  #10  hidden       0.0 ms  a repeating pattern
PASS  #11  hidden       0.1 ms  the last train overtakes three
PASS  #12  hidden       0.1 ms  two equal trains wait for the same overtaker
PASS  #13  hidden       0.1 ms  alternating times
PASS  #14  hidden       0.1 ms  a mixed timetable
PASS  #15  hidden       0.0 ms  repeated times and a late fast train
PASS  #16  perf         8.2 ms  n = 10^5 random arrival times
PASS  #17  perf         3.8 ms  n = 10^5 trains arriving in departure order (nobody overtaken)
PASS  #18  perf         0.9 ms  n = 10^5 trains with the same arrival time

All tests passed.
Paste this line into the course page:
RESULT RS09 s1fjdb4l 18/18 111111111111111111 0nmsbm9

$ java --source 21 StressRS09.java 9 600
Stress test RS09 · seed 9 · 600 random inputs
No difference found in 600 random inputs.
STRESS PASS RS09 600 seed 9`;
const CHOICE_RUN = `$ java --source 21 StackChoice.java
Java 21.0.13.1, 2000000 trains
random: 2000000 pushes, 1999984 pops, 1999984 trains overtaken
    ArrayDeque<Integer>    36.1 ms
    Stack<Integer>         32.3 ms
    LinkedList<Integer>    31.8 ms
    int[] stack            19.5 ms
ordered: 2000000 pushes, 0 pops, 0 trains overtaken
    ArrayDeque<Integer>    23.9 ms
    Stack<Integer>         24.0 ms
    LinkedList<Integer>    15.0 ms
    int[] stack             4.1 ms

$ java -XX:+UseParallelGC --source 21 StackChoice.java
Java 21.0.13.1, 2000000 trains
random: 2000000 pushes, 1999984 pops, 1999984 trains overtaken
    ArrayDeque<Integer>    30.3 ms
    Stack<Integer>         31.3 ms
    LinkedList<Integer>    30.5 ms
    int[] stack            20.9 ms
ordered: 2000000 pushes, 0 pops, 0 trains overtaken
    ArrayDeque<Integer>    15.3 ms
    Stack<Integer>         11.9 ms
    LinkedList<Integer>    17.6 ms
    int[] stack             6.2 ms`;
const SMALL_HEAP_RUN = `$ java -Xmx256m --source 21 StackChoice.java
Java 21.0.13.1, 2000000 trains
random: 2000000 pushes, 1999984 pops, 1999984 trains overtaken
    ArrayDeque<Integer>    31.3 ms
    Stack<Integer>         29.2 ms
    LinkedList<Integer>    31.8 ms
    int[] stack            19.9 ms
ordered: 2000000 pushes, 0 pops, 0 trains overtaken
    ArrayDeque<Integer>    31.9 ms
    Stack<Integer>         42.6 ms
    LinkedList<Integer>   452.0 ms
    int[] stack             4.0 ms`;

export default {
  id: "m11",

  intro: `<p>Choosing the right processing order is half of many problems. A stack hands back the newest item, a queue the oldest, a deque either end, and a priority queue the best by a key; once you know which order a problem needs, the algorithm is often a short loop around the right container. This module builds the containers and then the two "monotonic" structures that interviewers love: a stack or a deque kept in sorted order, so that every item enters and leaves once and a scan that looks quadratic runs in O(n). It builds on the amortised analysis of lesson 3.4, the fixed and variable windows of module 6, the stack-based string processing of 9.4 and the node-and-pointer thinking of module 10.</p>
<p>Lesson 11.1 builds a stack and a circular-buffer queue and deque on arrays, a queue from two stacks with its amortised proof, and checks against the JDK 21 source and a real measurement why <code>ArrayDeque</code> is the Java default. Lesson 11.2 covers stack patterns: matching, stacks that remember a minimum or a pending increment, and expression evaluation with an operator stack. Lesson 11.3 states the monotonic stack invariant (the stack holds the unresolved items in sorted order) and proves the O(n) bound; 11.4 applies it to the histogram, the maximal rectangle, spans, convoys and the contribution technique, where equal values need a careful tie rule. Lesson 11.5 turns the stack into a monotonic deque for window extremes, a limit on max − min, 862 revisited and a first look at DP optimisations, and 11.6 bridges to graphs with the BFS queue and ends with the question that runs through the whole module: which order does this problem need? Two practice sessions follow: <a href="#/problem/P0155">Min Stack</a> after 11.3, and two unnamed problems after 11.6, where you decide the processing order before coding. The lab runs one of those, Overtaking Trains, end to end and then measures four stack implementations inside your own scan.</p>`,

  objectives: [
    "Build an array stack, a circular-buffer queue and deque, and a queue from two stacks in Java 21, and prove that the two-stack queue is O(1) amortised with the aggregate or the potential method.",
    "Explain, from the JDK 21 source and a measurement you ran, why ArrayDeque is the default stack and queue in Java, what Stack and LinkedList cost instead, and when an int[] stack or ring is faster still.",
    "Write the stack patterns from a blank editor: bracket matching with its invariant, a min stack, RPN evaluation and infix evaluation with an operator stack.",
    "State the monotonic stack invariant, derive the O(n) bound from \"each index is pushed once and popped at most once\", and choose the comparison for next, previous, strict and non-strict questions.",
    "Solve histogram, maximal-rectangle, span, convoy and contribution problems with monotonic stacks, breaking ties between equal values so that every subarray is counted exactly once.",
    "Use a monotonic deque for window maxima and minima, for the longest subarray within a limit and for 862, and recognise the same deque inside a DP transition.",
    "Choose a stack, a queue, a deque or a priority queue from the order a problem needs, and write BFS that marks vertices when they are discovered."
  ],

  quiz: [
    { type: "single", q: "A ring-buffer deque has capacity 6, head = 4 and size = 3. At which index does addFirst write?",
      options: [
        { t: "3", ok: true, why: "The new front is one slot before head, wrapped: (4 − 1 + 6) % 6 = 3." },
        { t: "1", ok: false, why: "That is (head + size) % 6, the slot where addLast writes." },
        { t: "−1, so it throws", ok: false, why: "(head − 1) % cap goes negative only when head is 0; here head − 1 = 3 is already in range. Adding cap first keeps every head safe." },
        { t: "5", ok: false, why: "Slot 5 holds the second item: the items are in slots 4, 5 and 0." }
      ] },
    { type: "short", q: "A queue built from two stacks runs push 1, push 2, pop, push 3, pop, pop. How many items are moved from in to out in total?",
      answers: ["3"], why: "The first pop moves 1 and 2; the second pop finds out non-empty and moves nothing; the third pop moves 3. Three moves, one per item, which is the amortised argument in miniature." },
    { type: "multi", q: "Which statements about ArrayDeque in JDK 21 are true?",
      options: [
        { t: "push adds at the head and offer adds at the tail", ok: true, why: "push is addFirst and offer is offerLast; mixing them on one deque mixes stack and queue order." },
        { t: "poll returns null on an empty deque", ok: true, why: "poll and peek return null; pop, remove and element throw NoSuchElementException." },
        { t: "It accepts null elements", ok: false, why: "Nulls are prohibited: every free cell of its array is null, so a null can only mean \"empty\"." },
        { t: "Once it has 64 or more slots it grows by 50%", ok: true, why: "grow uses a jump of oldCapacity + 2 below 64 slots and oldCapacity >> 1 above." },
        { t: "Its methods are synchronized, like Stack's", ok: false, why: "ArrayDeque is not thread-safe; Stack's pop and peek are synchronized because it extends Vector." }
      ] },
    { type: "short", q: "What does an RPN evaluator with Java long arithmetic return for the tokens 6 2 3 + − ?",
      answers: ["1"], why: "+ pops 3 and 2 and pushes 5; − pops 5 (right) and 6 (left) and pushes 6 − 5 = 1." },
    { type: "single", q: "A min stack keeps a second stack of minimums. Why must it push onto that stack when val <= its top, not only when val < its top?",
      options: [
        { t: "A repeated minimum must be recorded once per copy, or popping one copy loses the minimum while the other copy is still on the stack", ok: true, why: "After push 2, push 2, pop, the strict version has no 2 left among the minimums although a 2 remains (P0155#w1)." },
        { t: "So that the second stack always has the same size as the first", ok: false, why: "That is the pair-per-item variant; the <= variant keeps fewer entries." },
        { t: "Because < cannot compare Integer objects", ok: false, why: "< unboxes both sides; the trap with Integer objects is ==, not <." }
      ] },
    { type: "multi", q: "Which statements about the next-greater scan with a monotonic stack are true?",
      options: [
        { t: "The total number of pops over the whole scan is at most n", ok: true, why: "Each index is pushed once and can be popped only once." },
        { t: "A single step can pop more than one index", ok: true, why: "One big value can answer a whole block of waiting indices, which is why the pop is a while loop." },
        { t: "The waiting values never increase from the bottom to the top of the stack", ok: true, why: "A smaller value below a larger later one would already have been answered by it." },
        { t: "The scan is O(n log n) because of the inner loop", ok: false, why: "The inner loop's total is bounded by n pops, so the scan is O(n)." },
        { t: "Indices left on the stack at the end have no greater element to their right", ok: true, why: "Nothing after them was bigger, or they would have been popped." }
      ] },
    { type: "short", q: "Daily Temperatures on [30, 35, 32, 31, 40]: write the number of days each day waits for a strictly warmer one, separated by spaces.",
      answers: ["1 3 2 1 0", "1, 3, 2, 1, 0", "[1, 3, 2, 1, 0]"], why: "35 answers 30 after 1 day; 40 answers 31, 32 and 35, waiting 1, 2 and 3 days; 40 itself keeps 0." },
    { type: "short", q: "What is the sum of the minimums of all subarrays of [3, 1, 2]?",
      answers: ["9"], why: "By contribution: 3 owns 1 subarray (3), 1 owns 2 × 2 = 4 (4), 2 owns 1 (2): 3 + 4 + 2 = 9. Listing them gives 3 + 1 + 2 + 1 + 1 + 1 = 9." },
    { type: "match", q: "Match each problem with the element its monotonic-stack solution fixes as \"the limiting one\".",
      pairs: [
        ["Largest Rectangle in Histogram", "the lowest bar of the rectangle"],
        ["Sum of Subarray Minimums", "the minimum of each subarray"],
        ["Car Fleet", "the front train (slowest) of each convoy"],
        ["Online Stock Span", "today's price against earlier, lower ones"]
      ],
      why: "Each solution asks how far an element reaches before something beats it: the nearest lower bars, the nearest smaller values, the convoy ahead, the previous higher price." },
    { type: "single", q: "In the contribution technique, which tie rule counts each subarray of [2, 2] exactly once?",
      options: [
        { t: "Nearest strictly smaller on one side, nearest smaller-or-equal on the other", ok: true, why: "Then only one copy of a repeated minimum owns each subarray: 2 × 1 + 2 × 2 = 6." },
        { t: "Nearest strictly smaller on both sides", ok: false, why: "Both copies extend over each other and both claim [2, 2]: 8 (P0907#w1)." },
        { t: "Nearest smaller-or-equal on both sides", ok: false, why: "Each copy stops at the other and nobody claims [2, 2]: 4 (P0907#w2)." }
      ] },
    { type: "short", q: "Write the maximum of every window of size 2 in [9, 3, 5, 8, 2], separated by spaces.",
      answers: ["9 5 8 8", "9, 5, 8, 8", "[9, 5, 8, 8]"], why: "The windows are [9, 3], [3, 5], [5, 8] and [8, 2]; the deque front gives 9, 5, 8 and 8." },
    { type: "single", q: "Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit (1438): why two deques?",
      options: [
        { t: "One keeps the window's maximum at its front and the other the minimum, so max − min is two O(1) reads", ok: true, why: "A decreasing deque gives the maximum and an increasing one the minimum; each index enters and leaves each once." },
        { t: "One holds the left half of the window and the other the right half", ok: false, why: "Both deques cover the whole window; they differ in which values they keep." },
        { t: "One for the current window and one for the best window so far", ok: false, why: "The best answer is a single length; it needs no deque." }
      ] },
    { type: "order", q: "Put the steps of breadth-first search from a source in order.",
      items: [
        "Fill dist with −1, set dist[source] = 0 and offer the source",
        "Poll the front vertex u",
        "For each neighbour v of u with dist[v] == −1, set dist[v] = dist[u] + 1 and offer v",
        "Repeat from the poll until the queue is empty"
      ],
      why: "Marking at discovery (setting dist before offering) makes the first distance final and puts every vertex in the queue once." },
    { type: "single", q: "Every minute, fire spreads from each burning cell of a grid to its four neighbours. Several cells burn at the start. Which approach finds the minute when the last cell catches fire?",
      options: [
        { t: "Multi-source BFS: put every burning cell in the queue with distance 0, then spread", ok: true, why: "The layers are the minutes, and each distance is to the nearest starting fire: O(rows × cols)." },
        { t: "A separate BFS from each burning cell, keeping the minimum per cell", ok: false, why: "Correct but up to (number of fires) × (cells) work; one multi-source BFS does it at once." },
        { t: "Dijkstra with a PriorityQueue", ok: false, why: "Every step costs one minute, so a plain queue already processes cells in time order; the heap only adds a log factor." },
        { t: "Depth-first search from each fire", ok: false, why: "DFS does not visit cells in order of distance, so the first visit is not the earliest minute." }
      ] },
    { type: "match", q: "Match each cue with the technique it points to.",
      pairs: [
        ["The next warmer day for every day", "Monotonic stack"],
        ["The maximum of every window of k days", "Monotonic deque"],
        ["Are the brackets properly nested?", "Stack of expected closers"],
        ["Fewest changes between two stations", "BFS with a queue"],
        ["Cheapest fare between two stations", "Priority queue (Dijkstra)"],
        ["Sum over all subarrays of the minimum", "Contribution with two monotonic stacks"]
      ],
      why: "Next greater or smaller for every index is a stack; extremes of a sliding window a deque; nesting a plain stack; equal-cost steps a queue; different costs a heap; sums over all subarrays the contribution technique." }
  ],

  lab: {
    title: "Overtaking Trains end to end, then measure the stack inside your own scan",
    problem: "RS09",
    files: ["labs/m11/StackChoice.java"],
    goal: `<p>Run the course harness for <a href="#/problem/RS09">Overtaking Trains</a> (RS09, an original problem in practice session 2) from the empty stub to a verified RESULT line and a passing stress test. Then investigate the claim of lesson 11.1 on your own machine: the same scan with <code>ArrayDeque</code>, <code>Stack</code>, <code>LinkedList</code> and an <code>int[]</code> as the stack, on a timetable where the stack stays shallow and one where it holds every train. Predict first, measure, and decide what you would say in an interview. Do this lab after practice session 2, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>RS09.java</code> and <code>StressRS09.java</code> with the buttons on this page, and <code>StackChoice.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of RS09 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m11/RS09/</code>, and <code>StackChoice.java</code> is in <code>labs/m11/</code>. The timing program runs in 128 MB of heap, well inside the default on any laptop.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 RS09.java</code></pre><p>All 18 tests fail. The stub returns a fresh <code>int[]</code>, full of zeros, and every expected answer contains −1 somewhere, so even "nobody is overtaken" fails. This is the default-value trap of lesson 11.3 in its purest form.</p>`,
      `<p>Before running your code, write down the expected answers of the five visible tests: <code>[600, 540, 570, 480, 720, 700]</code> gives <code>[1, 3, 3, -1, 5, -1]</code>; <code>[100, 200, 300]</code> gives <code>[-1, -1, -1]</code>; <code>[500, 400, 300]</code> gives <code>[1, 2, -1]</code>; <code>[300, 300, 300]</code> gives <code>[-1, -1, -1]</code> (equal times never overtake); <code>[42]</code> gives <code>[-1]</code>.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from practice session 2 (keep the class name and <code>public int[] firstOvertaker(int[] arrival)</code>). Run both commands, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the RS09 page:</p><pre><code class="language-bash">java --source 21 RS09.java
java --source 21 StressRS09.java 9 600</code></pre>`,
      `<p>Investigation, prediction first. <code>StackChoice.java</code> runs the overtaking scan on 2 000 000 trains twice: with random arrival times, and with arrivals in departure order, where nobody is overtaken. Before running it, write down three predictions: how many pushes and how many pops each timetable causes; which of the four stacks is fastest; and whether <code>ArrayDeque</code> beats <code>LinkedList</code> on both timetables. Then run it:</p><pre><code class="language-bash">java --source 21 StackChoice.java</code></pre>`,
      `<p>Run it again with another garbage collector and compare the "ordered" rows with the first run:</p><pre><code class="language-bash">java -XX:+UseParallelGC --source 21 StackChoice.java</code></pre><p>Then read "Why the deep-stack timing favoured LinkedList" in lesson 11.1's Go deeper section, and check whether your numbers tell the same story.</p>`,
      `<p>Now give the JVM a small heap, as a container or a crowded server would. Predict first: which class will suffer most on the ordered timetable, and why? Then run:</p><pre><code class="language-bash">java -Xmx256m --source 21 StackChoice.java</code></pre>`,
      `<p>Optional: paste the body of your own <code>firstOvertaker</code> into <code>withArrayDeque</code> (keep the method name), and change the declaration in the copies for <code>Stack</code> and <code>LinkedList</code>. If your solution boxes indices differently, or stores pairs, the numbers move; the push and pop counts must not.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Steps 5 and 6, the investigation:</p>
${term(CHOICE_RUN)}
<p>Step 7, a small heap:</p>
${term(SMALL_HEAP_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT RS09 s1fjdb4l 18/18 111111111111111111 0nmsbm9</code>, and the stress test with <code>STRESS PASS RS09 600 seed 9</code>; pasting the RESULT line on the RS09 page records the attempt as passed locally. In <code>StackChoice</code>, the counts must read <code>random: 2000000 pushes, 1999984 pops, 1999984 trains overtaken</code> and <code>ordered: 2000000 pushes, 0 pops, 0 trains overtaken</code>: one push per train, never more pops than pushes, which is the O(n) argument of lesson 11.3 in numbers. The times should show the same pattern as the recorded run: on the random timetable the three boxed stacks are within about 20% of each other and the <code>int[]</code> takes about a third less time, because the other three box 2 million indices per scan; on the ordered timetable, with the default collector, <code>LinkedList</code> is the fastest of the three classes, and with <code>-XX:+UseParallelGC</code> the gap closes. With <code>-Xmx256m</code> the ordered <code>LinkedList</code> row jumps to hundreds of milliseconds (446 and 452 ms in two recorded runs) while <code>ArrayDeque</code> stays near 31 ms: two million live 24-byte nodes keep a small heap's collector busy. The <code>int[]</code> stack is the fastest in every row.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "Every test says threw NoSuchMethodException: No method firstOvertaker taking 1 arguments in class Solution, and the RESULT line reads 0/18.", fix: "The harness looks for the exact signature. Keep class Solution and public int[] firstOvertaker(int[] arrival) with one parameter; a renamed method or an extra parameter is not found." },
      { problem: "RESULT RS09 s1fjdb4l 11/18 111010111010010110 00heqru, with test 4 (equal arrival times) failing, and the stress test reports STRESS FAIL RS09 trial 35 seed 9 on arrival = [0,0].", fix: "Your comparison pops on >=, so a train due at the same minute counts as overtaking. The contract says strictly earlier: pop only while arrival[top] > arrival[i] (RS09#w1)." },
      { problem: "Tests 17 and 18 report TLE (stopped after 300 ms) and the RESULT line reads 16/18 111111111111111100.", fix: "Your solution scans the later trains for every train, O(n²): when nobody is overtaken no scan stops early, about 5·10⁹ comparisons for 10⁵ trains. Keep a stack of trains still waiting, as in lesson 11.3; each train is pushed once and popped at most once." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>StackChoice.java</code>: changing its scan body turns it into a quick benchmark for any stack-based solution you write later.</p>`,
    reflection: "Your measurements decide which stack class is fastest for your scan, and the answer changed with the timetable, the garbage collector and the heap size. If an interviewer asks why you used ArrayDeque and not Stack or LinkedList, which reasons would you give that do not depend on a stopwatch, and when would you reach for an int[] instead?"
  },

  summary: `<p><b>Building them (11.1).</b> Move indices, not items. Stack: <code>a[0..size)</code>. Ring buffer: items <code>a[head], a[(head + 1) % cap], …</code>; back at <code>(head + size) % cap</code>; new front at <code>(head − 1 + cap) % cap</code> (Java's <code>%</code> keeps the sign); <code>size</code> tells full from empty; grow by copying in queue order. Queue from two stacks: push onto in; pop and peek from out, refilled only when empty; O(1) amortised (each item ≤ 4 stack operations; potential 2 × |in|). <code>ArrayDeque</code>: one array, nulls forbidden, push/pop at the head, offer/poll tail to head; about 5 bytes per item against <code>LinkedList</code>'s 24; measured faster as a queue and to iterate, not always as a deep stack; <code>int[]</code> beats all three.</p>
<p><b>Stack patterns (11.2).</b> Most recent unfinished thing first. Brackets: push the needed closer, a closer must equal the top, end empty; counters fail on <code>([)]</code>. Augmented stacks store a minimum or a pending increment per slot. RPN: pop the right operand first. Infix: reduce stacked operators of greater or equal precedence before pushing; <code>(</code> pushes, <code>)</code> reduces back. O(n).</p>
<p><b>Monotonic stack (11.3).</b> The stack holds unresolved indices in sorted order; an arriving value answers the block it beats on top. Each index pushed once, popped at most once: ≤ 2n operations, O(n). Next greater: pop while <code>&lt;</code>; previous greater: pop while <code>&lt;=</code>, read the top. Fill answers with −1; circular: 2n steps, push only in the first n.</p>
<p><b>Applications (11.4).</b> Fix the limiting element. Histogram: increasing stack, height-0 bar at n, width <code>i − left − 1</code>; 85 is one histogram per row. Span: (value, span) pairs. Convoys: sort, compare <code>double</code> times. Contribution: <code>arr[i] × (i − p) × (q − i)</code>, one boundary strict and one not; <code>long</code> before multiplying.</p>
<p><b>Monotonic deque (11.5).</b> Drop dominated indices at the back (<code>nums[back] &lt;= nums[i]</code>), add i, drop expired at the front (<code>front &lt;= i − k</code>), read the front. Indices, not values. Two deques for max − min ≤ limit; 862's deque of starts with increasing prefix sums; the same deque speeds up DP over the last k states.</p>
<p><b>Processing order (11.6).</b> Same loop, different container: newest (stack), oldest (queue), both ends (deque), best by key (<code>PriorityQueue</code>, O(log n)). BFS: queue, mark at discovery, at most two layers, O(V + E); several sources start together; 0/1 weights use a deque, other weights Dijkstra.</p>`,

  cheatsheet: `<p><b>Choosing by order</b></p>
<table>
<thead><tr><th>The problem needs</th><th>Structure</th><th>Java 21</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Newest first: nesting, undo, DFS</td><td>Stack</td><td><code>ArrayDeque</code> push / pop / peek</td><td>O(1)</td></tr>
<tr><td>Oldest first: arrival order, levels, fewest steps</td><td>Queue</td><td><code>ArrayDeque</code> offer / poll / peek</td><td>O(1)</td></tr>
<tr><td>Both ends; 0-1 BFS</td><td>Deque</td><td>offerFirst / offerLast / pollFirst / pollLast</td><td>O(1)</td></tr>
<tr><td>Best by a key: cheapest, earliest deadline</td><td>Priority queue</td><td><code>PriorityQueue</code> with a <code>Comparator</code></td><td>O(log n)</td></tr>
<tr><td>Next or previous greater or smaller, for every index</td><td>Monotonic stack</td><td><code>ArrayDeque</code> of indices</td><td>O(n) total</td></tr>
<tr><td>Max or min of every window; best of the last k states</td><td>Monotonic deque</td><td><code>ArrayDeque</code> of indices</td><td>O(n) total</td></tr>
<tr><td>Sum over all subarrays of min or max</td><td>Contribution</td><td>two monotonic passes, <code>long</code>, modulo</td><td>O(n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// ring buffer: items a[head], a[(head + 1) % cap], ..., size of them
a[(head + size) % cap] = x; size++;                 // addLast
head = (head - 1 + cap) % cap; a[head] = x; size++; // addFirst
x = a[head]; head = (head + 1) % cap; size--;       // pollFirst

// queue from two stacks: refill only when out is empty
if (out.isEmpty()) while (!in.isEmpty()) out.push(in.pop());

// brackets
if (c is an opener) st.push(closer(c));
else if (st.isEmpty() || st.pop() != c) return false;
... return st.isEmpty();

// next greater (indices), answers default -1
while (!st.isEmpty() &amp;&amp; a[st.peek()] &lt; a[i]) next[st.pop()] = i;
st.push(i);

// histogram, i = 0..n with h = 0 at n
while (!st.isEmpty() &amp;&amp; heights[st.peek()] &gt;= h) {
    int height = heights[st.pop()], left = st.isEmpty() ? -1 : st.peek();
    best = Math.max(best, (long) height * (i - left - 1)); }
st.push(i);

// window maximum
while (!dq.isEmpty() &amp;&amp; a[dq.peekLast()] &lt;= a[i]) dq.pollLast();
dq.offerLast(i);
if (dq.peekFirst() &lt;= i - k) dq.pollFirst();
if (i &gt;= k - 1) res[i - k + 1] = a[dq.peekFirst()];

// BFS: mark at discovery
dist[s] = 0; q.offer(s);
while (!q.isEmpty()) { int u = q.poll();
    for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; q.offer(v); } }</code></pre>
<p><b>Comparisons</b></p>
<table>
<thead><tr><th>Question</th><th>Pop while</th></tr></thead>
<tbody>
<tr><td>next strictly greater / greater or equal</td><td><code>a[top] &lt; a[i]</code> / <code>a[top] &lt;= a[i]</code></td></tr>
<tr><td>next strictly smaller / smaller or equal</td><td><code>a[top] &gt; a[i]</code> / <code>a[top] &gt;= a[i]</code></td></tr>
<tr><td>previous strictly greater (read the top after)</td><td><code>a[top] &lt;= a[i]</code></td></tr>
<tr><td>contribution, minimums: left strictly smaller / right smaller or equal</td><td><code>&gt;=</code> from the left / <code>&gt;</code> from the right</td></tr>
</tbody>
</table>
<p><b>Traps</b></p>
<ul>
<li><code>(head − 1) % cap</code> is −1 at head 0; add cap first. Tell full from empty with a size.</li>
<li><code>push</code> is the front, <code>offer</code> the back; <code>poll</code> and <code>pop</code> both take the front.</li>
<li>Check <code>isEmpty()</code> before <code>pop()</code>; <code>poll() != c</code> unboxes null into a NullPointerException.</li>
<li><code>while</code>, not <code>if</code>, around monotonic pops; fill answers with −1; store indices.</li>
<li>Expire the deque front with <code>&lt;= i − k</code>; ties in contribution sums: one side strict.</li>
<li><code>(long)</code> before the first multiplication; cast to <code>double</code> before dividing times.</li>
<li>BFS marks at discovery; weighted edges need Dijkstra; 0/1 weights a deque.</li>
</ul>`,

  references: [
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" },
    { title: "OpenJDK 21 source: ArrayDeque.java", url: "https://github.com/openjdk/jdk21u/blob/master/src/java.base/share/classes/java/util/ArrayDeque.java" },
    { title: "CP-Algorithms: Minimum stack / minimum queue", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" },
    { title: "USACO Guide: Stacks (nearest smaller element)", url: "https://usaco.guide/gold/stacks" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 8 (nearest smaller elements, sliding window minimum)", url: "https://cses.fi/book/book.pdf" }
  ]
};
