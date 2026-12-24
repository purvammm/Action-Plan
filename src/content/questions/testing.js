// testing.js · interview questions on testing and debugging (AUTHORING §6). Every number quoted as
// "a recorded run", "a recorded check" or "a recorded experiment" comes from a program in
// practice/banks/questions-b/ (rerun all of them with: node practice/banks/questions-b/verify.mjs);
// each claim about the JDK was checked against the JDK 21 source (SourceFactsB.java) or a JDK 21 run.
// Timings vary by machine and are quoted as ranges seen over several runs.
export default [
  // ---------------------------------------------------------------- choosing tests
  {
    id: "te-edge-cases-first", category: "testing", module: "m01", lesson: "m01-l3", difficulty: 1, frequency: "very common", must: 26,
    q: "Which edge cases do you test first, and why those?",
    answer: `<p>The ones that hit the edges of my code, not just of the input. Before running anything, I go through a short list and keep what the contract allows: empty input and one element (loops that never run, the starting value of the answer), two elements (the smallest case with a pair or a comparison), duplicates and all values equal (ties, &lt; against ≤), negatives and zero (sums that fall, empty ranges), the largest values (overflow), and sorted and reverse-sorted input (the last window, the worst case). I pick first the ones that exercise the first and last iteration and every place where I chose between &lt; and ≤.</p>
<p>A recorded experiment shows why. I planted eight realistic bugs in a function for the largest total of k consecutive hours, where values can be negative. The statement's example caught only 3 of them. The all-negative test alone caught 7, because it exposes a wrong starting value and any skipped window. Only the maximum-values test caught an <code>int</code> running sum. Nine small tests from the list caught all eight.</p>`,
    why: `<p>Bugs cluster at boundaries: the first and last iterations, the empty case, the starting value of an accumulator, the comparison that decides ties, and the largest value a type can hold. A typical example sits in the middle of the input space and touches none of these, which is why a solution can pass the example and fail most hidden tests. Each item on the list targets a boundary that a common bug crosses: all-negative input exposes "best starts at 0", a single element exposes loops that start at index 1, and maximum values expose <code>int</code> sums. Writing each expected output by hand before running keeps the check honest.</p>`,
    followups: [
      { q: "How many tests do you run aloud in an interview?", a: "Usually two or three: one normal case traced step by step, then the one or two edge cases most likely to break this particular code, such as an empty input or a case whose answer uses the last element. I say why I chose each one." },
      { q: "What do you do when the contract rules a case out, such as 'n ≥ 1'?", a: "Skip it and say so, because testing inputs the contract forbids wastes time; if the code would crash on such an input, I note the assumption in a comment." }
    ]
  },
  {
    id: "te-stress-test", category: "testing", module: "m01", lesson: "m01-l3", difficulty: 2, frequency: "common", must: 27,
    q: "What is a stress test, and when would you write one?",
    answer: `<p>A stress test runs my solution and a slow but plainly correct version, the brute-force oracle, on many small random inputs from a fixed seed, and stops at the first input where they disagree. That input is a failing test I can trace by hand. I write one when my code passes the given tests but I am unsure of an invariant, when there are too many edge cases to list, after I have optimised a working brute force, and in an OA when hidden tests fail and I cannot see them.</p>
<p>Two choices make it work: small sizes and small value ranges. In a recorded run, a two-pointer count of fare pairs within a budget used &lt; where ≤ belonged. With values from 0 to 4 and up to 8 fares, the stress test failed on the very first trial; with values up to 10<sup>9</sup> it ran 100 000 trials without a failure, because a pair summing exactly to the budget almost never occurs. Small ranges make ties, duplicates and boundary sums common, and keep the failing input short enough to trace.</p>`,
    why: `<p>It replaces "I could not think of a failing case" with a systematic search over thousands of cases, and the oracle supplies expected answers that would be too tedious to work out by hand. The oracle must be written independently and as simply as possible, so that it cannot share the fast version's bug. A fixed seed makes every failure reproducible: <code>java.util.Random</code>'s algorithm is fixed by its specification, so the same seed gives the same inputs on every JVM. Its limits matter too: small random inputs rarely reach overflow or the time limit, so a stress test complements the edge-case list and a maximum-size test; it does not replace them.</p>`,
    followups: [
      { q: "What if no brute force exists?", a: "Check properties instead: the output is sorted and is a permutation of the input, a returned path is valid and has the claimed cost, or two different methods agree, such as Bellman–Ford against Dijkstra on small graphs." },
      { q: "How do you find bugs that only appear at large sizes?", a: "With separate tests: a maximum-size input for time, the largest values for overflow, and deep shapes, such as a long path or a skewed tree, for recursion depth." }
    ]
  },
  {
    id: "te-test-aloud", category: "testing", module: "m01", lesson: "m01-l4", difficulty: 1, frequency: "very common",
    q: "How do you test your code aloud in an interview without running it?",
    answer: `<p>I pick a small input that exercises the interesting part of the loop, usually the example plus one edge case, and trace the code line by line, not the idea. I keep a small table of the variables that carry the invariant, one row per iteration, and say each update as it happens: "right is 3, the window has two late trains, k is 1, so left moves to 2". At the end I compare with the expected output I wrote before tracing. Then I name the edge cases I would run next and why, and confirm the complexity.</p>
<p>The discipline is to read what I wrote, not what I meant: the actual comparison, the actual loop bound, the actual order of "record, then update". Most interview bugs, such as an off-by-one, a stale variable or an update in the wrong order, show up in the first two or three rows of such a trace.</p>`,
    why: `<p>Tracing turns the code into concrete states that can be checked against the invariant, which is far more reliable than rereading it, because rereading tends to confirm what you intended. The choice of input matters: it should reach every branch at least once and touch both ends of the array, yet be small enough to finish in a minute or two. Interviewers score this step on its own: they watch whether you can find your own bug, which is what they would expect from you at work.</p>`,
    followups: [
      { q: "What do you do when the trace shows a bug?", a: "Say so, find the first row where a variable is wrong, and fix the cause there rather than the symptom at the end. Then trace again from that row, not from the start." },
      { q: "How do you trace recursion aloud?", a: "With the contract: say what each call returns, trace the base case, then trace one level, using the contract for the inner calls instead of expanding them all." }
    ]
  },
  {
    id: "te-first-wrong-state", category: "testing", module: "m01", lesson: "m01-l2", difficulty: 2, frequency: "common",
    q: "Your solution gives a wrong answer on a test. How do you debug it?",
    answer: `<p>First I make the failure small and reproducible: the failing input, shrunk if I can, and the expected output worked out by hand or from a brute force. Then I look for the first wrong state, not the wrong output. I print or trace the variables that carry the invariant at each step and find the first step where they differ from what the invariant says they should be. The bug is in the code that ran just before that step.</p>
<p>Then I form one hypothesis, change one thing, and rerun the failing test together with the earlier tests. I name the kind of bug (off-by-one, update order, overflow, state not reset) and look for the same mistake elsewhere in the code. The failing input becomes a permanent test.</p>`,
    why: `<p>The output is the end of a long chain of states; the first wrong state is where the chain breaks. Finding it turns debugging from guessing into a search: the invariant says what each state should be, so you can check the states in order, or bisect over the steps, until you reach the first violation. Fixing there fixes the cause; patching the output fixes one symptom and leaves the bug waiting for another input. Logging each bug's category, as this course's defect log does, shows which kinds you make most often, so you can check for those first next time.</p>`,
    followups: [
      { q: "Where do you print debug output in a judge-style program?", a: "To <code>System.err</code>, so that it does not mix with the answer on standard output, and I remove it before submitting, because printing can be slow." },
      { q: "What if the bug only shows on a large input?", a: "Suspect overflow, the time limit or recursion depth first. Otherwise shrink the large input step by step, keeping a version that still fails, until it is small enough to trace." }
    ]
  },
  {
    id: "te-tle", category: "testing", module: "m02", lesson: "m02-l4", difficulty: 2, frequency: "common",
    q: "Your solution is correct but exceeds the time limit. What do you check?",
    answer: `<p>First the complexity against the constraints: n = 2·10<sup>5</sup> with an O(n²) idea is 4·10<sup>10</sup> steps, which needs a different algorithm, not tuning. If the algorithm fits, I look for hidden linear calls inside loops: <code>remove(0)</code> and <code>add(0, x)</code> on an <code>ArrayList</code> shift every element, <code>contains</code> on a list scans it, <code>substring</code> and <code>s += c</code> copy, and <code>PriorityQueue.remove(Object)</code> scans the heap. In a recorded run, 200 000 calls of <code>ArrayList.remove(0)</code> took about 1.4 s against under 1 ms with <code>ArrayDeque.pollFirst</code>, and 50 000 <code>ArrayList.contains</code> checks took about 0.8 s against about 3 ms with a <code>HashSet</code>.</p>
<p>Then input and output: <code>Scanner</code> and one <code>println</code> per line are slow for 10<sup>5</sup> lines or more, so I read with a <code>BufferedReader</code> and collect the output in a <code>StringBuilder</code>. Finally, an accidental infinite loop, or a recursion that re-solves the same subproblems because a memo is missing, also shows up as a time-out.</p>`,
    why: `<p>A time-out is usually a cost-model error: some operation costs more than the analysis assumed. The JDK 21 source shows why the usual suspects are linear: <code>ArrayList</code> closes the gap after a removal with <code>System.arraycopy</code>, and its <code>contains</code> is <code>indexOf(o) &gt;= 0</code>, a loop that calls <code>equals</code> on every element. Inside a loop over n items, each of these turns the algorithm into O(n²) without the analysis noticing. Timing the program on a maximum-size input before submitting catches all of them.</p>`,
    followups: [
      { q: "How do you check the speed before submitting?", a: "Generate a maximum-size input with a worst-case shape (sorted, all equal, a long path) and time the program on it; if it takes more than about half the limit locally, it is at risk." },
      { q: "Can a correct O(n log n) solution still time out in Java?", a: "Yes, through constant factors: boxing in <code>HashMap&lt;Integer, Integer&gt;</code>, deep recursion and slow I/O can make it miss a tight limit. Primitive arrays and fast I/O usually close the gap." }
    ]
  },
  {
    id: "te-small-pass-large-fail", category: "testing", module: "m02", lesson: "m02-l1", difficulty: 2, frequency: "common",
    q: "A solution passes the small tests but gives wrong answers on the large ones. What do you suspect first?",
    answer: `<p>Overflow, first. Small tests rarely push a sum or a product past 2<sup>31</sup> − 1. In a recorded run, the <code>int</code> sum of 200 000 values of 10<sup>9</sup> came out as 552 894 464 instead of 2·10<sup>14</sup>; two such values still fit, 2 000 000 000, but three already wrapped to −1 294 967 296. A product of two values below 10<sup>9</sup> + 7 overflows an <code>int</code> too: <code>(x * y) % MOD</code> gave −191 651 326 instead of 72. So I check every sum, product and midpoint against the largest values, and cast to <code>long</code> before multiplying.</p>
<p>Then the other size-dependent bugs: arrays sized by a constant smaller than the real n, an INF such as 10<sup>9</sup> that a real answer can exceed, recursion that overflows the stack on deep inputs (a runtime error rather than a wrong answer), and time-outs reported as failures on judges that stop at the first failing test.</p>`,
    why: `<p>Java's integer arithmetic wraps around silently, so an overflow produces a plausible-looking wrong number rather than an error. Whether it happens depends on the size of the values, not on the logic, which is why small tests cannot catch it and why "maximum values" is on the edge-case list. The fix is to choose types from the constraints before coding: if n times the largest value can exceed about 2.1·10<sup>9</sup>, the accumulator must be a <code>long</code>. <code>Math.addExact</code> and <code>Math.multiplyExact</code> throw instead of wrapping, which helps while testing.</p>`,
    followups: [
      { q: "Is <code>long</code> always enough?", a: "Up to about 9.2·10<sup>18</sup>. Products of two values near 10<sup>18</sup>, or sums of many such values, need <code>Math.multiplyHigh</code>, <code>BigInteger</code> or a modular formulation." },
      { q: "Why does <code>(lo + hi) / 2</code> belong on this list?", a: "Because lo + hi overflows once both are above about 10<sup>9</sup>, as in a binary search on an answer up to 2·10<sup>9</sup>; <code>lo + (hi - lo) / 2</code> avoids it." }
    ]
  },
  {
    id: "te-separating-test", category: "testing", module: "m01", lesson: "m01-l3", difficulty: 2, frequency: "occasional",
    q: "What is a separating test, and how do you shrink a failing input down to one?",
    answer: `<p>A separating test is a small input on which the correct solution and the buggy one give different answers. It is the test you want for a bug: short enough to trace by hand, and it pins down exactly what the bug gets wrong. This course gives one for every wrong version of every problem, for example [1] with k = 0 for counting subarrays by prefix sums with the insert before the query.</p>
<p>To get one from a large failing input, I shrink it greedily: try removing each element, keep any removal after which it still fails, and repeat until nothing can be removed; then try lowering each value. In a recorded run, a failing input of 30 fares with a budget of 17 shrank to just [13, 4], a pair whose sum equals the budget exactly, which named the bug at once: &lt; used where ≤ belonged. The same shrinking cut a failing sequence of 10 operations on an LRU cache down to 5.</p>`,
    why: `<p>Shrinking works because most bugs need only a few specific elements to show; the rest of a random input is noise that makes the trace longer. Each accepted removal keeps the property "the two versions disagree", so the final input still fails, and since no single removal works any more, every remaining element matters. This is the idea behind delta debugging and the shrinking step of property-based testing tools. A shrunk input also makes the best regression test, because it fails for one reason only.</p>`,
    followups: [
      { q: "What if removing an element makes the input invalid, such as an edge to a removed vertex?", a: "Shrink in units that keep it valid: remove whole edges, or a vertex together with its edges, or lower n and drop everything that refers above it, and check validity before each test." },
      { q: "How do you choose a separating test for a bug you already understand?", a: "Find the smallest input that reaches the faulty line with values that make it matter: for an off-by-one at the end, an input whose answer uses the last element; for a tie rule, two equal values." }
    ]
  },
  // ---------------------------------------------------------------- common bugs and how tests find them
  {
    id: "te-assertions", category: "testing", module: "m01", lesson: "m01-l3", difficulty: 1, frequency: "occasional",
    q: "How do you use assertions to catch a bug while testing?",
    answer: `<p>I write the invariant as an <code>assert</code> statement at the point where it must hold, for example "the heap order holds" after each operation, or "the window is valid" after the shrink loop, and run the tests with assertions enabled. The program then stops at the first operation that breaks the invariant, with my message, instead of producing a wrong answer much later. Java skips <code>assert</code> statements unless the JVM runs with <code>-ea</code>: <code>java -ea --source 21 File.java</code>.</p>
<p>A recorded run with a min-heap whose sift-down ignored the right child: without <code>-ea</code> it returned the fares in the order 10, 20, 25, 30, 35, 40, 15, 50, and the heap check was evaluated 0 times; with <code>-ea</code> it stopped with "heap order broken after operation 9", the very first poll, and printed the broken array.</p>`,
    why: `<p>An assertion moves the failure from the output to the first wrong state, which is where the bug is. Because the JVM does not even evaluate the condition when assertions are disabled, an expensive check such as an O(n) scan of the heap costs nothing in a normal run, so it can stay in the code. Two cautions: never put side effects inside an <code>assert</code>, since they disappear without <code>-ea</code>, and never use assertions to validate input in production code, since they can be switched off; throw an exception for that.</p>`,
    followups: [
      { q: "Would you use assertions in an interview?", a: "Rarely in the code itself, but stating the invariant as a comment above the loop is the same idea, and it guides the trace. In local practice and inside a stress test they are cheap and very effective." },
      { q: "What is a good invariant to assert in a binary search?", a: "That every index below lo fails the test and every index from hi on passes it. Checking it on small arrays catches a wrong update such as lo = mid at once." }
    ]
  },
  {
    id: "te-off-by-one", category: "testing", module: "m01", lesson: "m01-l2", difficulty: 1, frequency: "very common",
    q: "How do you catch off-by-one errors before running the code?",
    answer: `<p>I fix one convention per variable and check the two ends of every loop. For ranges I prefer half-open intervals [lo, hi): the length is hi − lo, an empty range is lo == hi, and adjacent ranges share an end point without overlapping. Then for each loop I ask three questions: what is the first value of the index, what is the last, and what happens when the loop runs zero times? Writing the invariant ("everything before i is processed") answers them, because it says exactly which indices have been handled when the loop stops.</p>
<p>Then I test the sizes where off-by-ones show: n = 0, 1 and 2, an answer that uses the first element, and one that uses the last. In the recorded experiment with eight planted bugs in a k-hour window function, the two off-by-one bugs, a loop that stopped at n − 1 and one that started at k + 1, were both caught by "two elements with k = 1" and by increasing input, whose best window is the last one; the statement's example caught only one of them.</p>`,
    why: `<p>Off-by-one errors come from mixing conventions, inclusive in one place and exclusive in another, so the cure is to pick one and check the boundary cases against it. The small sizes matter because an off-by-one changes behaviour only at the edges: with n = 0 the loop must not run, with n = 1 it must run exactly once, and with n = 2 the first and last iterations are different. Counting fenceposts helps too: the stations from i to j inclusive number j − i + 1, the gaps between them j − i.</p>`,
    followups: [
      { q: "Why is <code>for (int i = 0; i &lt;= n; i++)</code> over an array a red flag?", a: "With i reaching n it reads a[n], one past the end, and throws <code>ArrayIndexOutOfBoundsException</code>; with a prefix array of size n + 1 the same bound is correct. The bound must match the array it indexes." },
      { q: "How do you avoid off-by-ones in binary search?", a: "Use one template with a stated invariant, such as first true index in [lo, hi) with hi = mid and lo = mid + 1, and never mix it with a closed-interval version in the same function." }
    ]
  },
  {
    id: "te-visited-timing", category: "testing", module: "m18", lesson: "m18-l3", difficulty: 2, frequency: "common",
    q: "In BFS, does it matter whether you mark a vertex visited when you queue it or when you poll it?",
    answer: `<p>Yes. Marking when queueing means each vertex enters the queue once. Marking when polling lets a vertex be queued once by every neighbour that discovers it before it is polled, which wastes time and, if the distance is written at discovery, can give wrong distances. In a recorded run on an open 1000 × 1000 grid, marking on queueing queued 1 000 000 cells and marking on polling 1 998 001. On a complete graph of 2 000 stations the gap was 2 000 against 1 999 001 queue entries.</p>
<p>The wrong answer needs only three vertices. In the triangle s, a, b, where s links to a and b and a links to b, a version that marks on polling and sets dist[v] = dist[u] + 1 at every discovery gives b the distance 2, because a, polled before b, discovers b again. The recorded run printed [0, 1, 2] for it and [0, 1, 1] for the mark-when-queued version. So I mark visited at the moment I set the distance and queue the vertex.</p>`,
    why: `<p>BFS's correctness rests on each vertex being discovered first along a shortest route, and that first discovery fixing its distance. Marking on queueing makes the first discovery final, so the queue holds each vertex once and the work is O(V + E). Marking on polling still polls each vertex's first copy in the right order, but its later copies cost time, up to O(E) queue entries, and any data written at discovery can be overwritten by a later, longer route from a vertex in the same layer. A grid hides the wrong distance because it is bipartite, so two cells in the same layer are never adjacent; the triangle exposes it.</p>`,
    followups: [
      { q: "Is the rule the same for Dijkstra?", a: "No. In Dijkstra a vertex is final when it is polled, not when it is first reached, because a cheaper route may still appear. So you push it again when its distance drops and skip stale entries when polling." },
      { q: "And for DFS?", a: "Mark on entry, before exploring the neighbours; otherwise a cycle sends the search round and round, and a recursive version overflows the stack." }
    ]
  },
  {
    id: "te-backtracking-copy", category: "testing", module: "m17", lesson: "m17-l1", difficulty: 1, frequency: "common",
    q: "Your subsets solution returns the right number of lists, but every list is empty. Why?",
    answer: `<p>Because it adds the live path list itself to the result, <code>out.add(path)</code>, instead of a copy. Every entry in the result refers to the same <code>ArrayList</code>, and backtracking removes each element after exploring it, so by the time the search finishes that one list is empty and the result shows it eight times. For [1, 2, 3], a recorded run printed eight empty lists with <code>out.add(path)</code>, and [[], [3], [2], [2, 3], [1], [1, 3], [1, 2], [1, 2, 3]] with <code>out.add(new ArrayList&lt;&gt;(path))</code>.</p>
<p>I test for it by checking the actual contents of the result, not just its size, and by thinking about aliasing whenever a mutable object goes into a collection: the same trap appears with an <code>int[]</code> or a <code>StringBuilder</code> added to a list and then changed.</p>`,
    why: `<p>In Java, adding an object to a collection stores a reference, not a snapshot. Backtracking deliberately mutates one shared path (add, recurse, remove) to avoid copying at every step, so a snapshot must be taken at the moment a solution is recorded. The copy costs O(length) per solution, which is the cost of the output anyway. The bug's signature, the right count with identical contents, points straight at aliasing, which is why naming defect categories helps: it is a state-leak bug, not a logic error in the search.</p>`,
    followups: [
      { q: "Why does the count come out right even with the bug?", a: "The search still reaches every leaf and calls <code>add</code> once per subset; only the contents are shared. Counting tests pass, which is why the size alone is a weak check." },
      { q: "How would you avoid copying a path for each solution?", a: "Usually you cannot if you must return every solution, since the output is that large. If you only need to count or check solutions, record nothing and keep the single mutable path." }
    ]
  },
  {
    id: "te-generator", category: "testing", module: "m01", lesson: "m01-l3", difficulty: 2, frequency: "occasional",
    q: "How do you write a good random input generator for a stress test?",
    answer: `<p>Small and valid. Sizes from 0 up to about 8, so that the empty and one-element cases come up often and a failing input stays traceable. Values from a tiny range, such as 0 to 4 or −3 to 3, so that ties, duplicates, zeros and exact sums are common. Every input must satisfy the contract, for example a connected graph, distinct values or a sorted array, or the test reports "bugs" in inputs the problem never gives. And a fixed seed, printed with any failure, so that it can be replayed.</p>
<p>The value range matters more than people expect. In a recorded run, a stress test against a ≤-for-&lt; bug failed on the first trial with values 0 to 4, and passed 100 000 trials with values up to 10<sup>9</sup>. I also mix in structured cases on purpose (sorted, reversed, all equal), because uniform random inputs rarely produce them.</p>`,
    why: `<p>A bug shows only on inputs that reach its boundary, such as two equal values or a sum exactly at a limit. The chance of hitting that boundary at random grows sharply as the value range shrinks: with 5 values a pair sums to a given budget often, while with 10<sup>9</sup> values almost never. Small sizes do the same for the size boundaries and keep the counterexample readable. Generating only valid inputs matters because the oracle and the solution may legitimately disagree outside the contract.</p>`,
    followups: [
      { q: "How do you generate a random tree, or a connected graph?", a: "For a tree, give each vertex i from 1 to n − 1 a parent chosen at random from 0 to i − 1, then relabel with a shuffle. For a connected graph, start from such a tree and add random extra edges." },
      { q: "How do you know when the generator is too narrow?", a: "Plant a few bugs you know, such as an off-by-one, a missing tie case or an <code>int</code> overflow, and check that the stress test finds them. One that only a maximum-values test can find tells you the generator needs a separate large-values mode." }
    ]
  },
  {
    id: "te-oracle", category: "testing", module: "m01", lesson: "m01-l3", difficulty: 2, frequency: "occasional",
    q: "What makes a good brute-force oracle, and what do you do when no brute force exists?",
    answer: `<p>A good oracle is slow, short and plainly correct: it follows the definition in the statement, such as "try every pair", "try every subset" or "simulate every step", with no cleverness to get wrong. It must be written independently of the fast solution, ideally before it, because an oracle adapted from the fast code shares its bugs. In the recorded checks, the oracles were things like "every subarray", "every subset of 8 slots" and "a breadth-first search over single edits" for edit distance.</p>
<p>When no brute force exists or it is too slow even for tiny inputs, I check properties instead. Output properties: a sorted result is a permutation of the input and non-decreasing; a returned path uses real edges and has the claimed cost. Metamorphic relations: reversing every edge and swapping start and target leaves an undirected distance unchanged, and adding the same value to every element shifts a window maximum by that value. Or a second, different algorithm, such as Bellman–Ford against Dijkstra on small graphs.</p>`,
    why: `<p>The oracle's job is to be right with as little reasoning as possible, so that a disagreement almost certainly blames the fast solution. That is why it should follow the definition literally and why its slowness does not matter on inputs of size 8. Property checks are weaker than an oracle, since a wrong answer can still satisfy them, but they need no second implementation, and together they catch most bugs: an incorrect answer usually breaks some property, and the properties that are hardest to satisfy by accident (validity plus optimal cost) come close to a full check.</p>`,
    followups: [
      { q: "What if the oracle and the solution disagree because the oracle is wrong?", a: "It happens. Work the failing input by hand; it is small by construction. Fix whichever is wrong, and keep the input as a test for both." },
      { q: "Can the oracle be the reference solution of an easier version?", a: "Yes: an O(n²) DP as the oracle for an O(n log n) one, as the recorded LIS check did on 2 000 random arrays, or the unweighted case as an oracle for a weighted solution given equal weights." }
    ]
  },
  {
    id: "te-checker", category: "testing", module: "m20", lesson: "m20-l1", difficulty: 2, frequency: "occasional",
    q: "How do you test a problem where many answers are valid, such as any topological order?",
    answer: `<p>With a checker instead of an expected output: a function that takes the input and the produced answer and decides whether the answer is valid. For a topological order, it checks that the answer has every task exactly once and that for every prerequisite edge u→v, u comes before v. For "any shortest path", it checks that consecutive vertices are linked and that the cost equals the true shortest distance from a reference. Comparing outputs exactly would fail correct solutions that simply chose differently.</p>
<p>A recorded run shows why exact comparison does not work. On 1 000 random DAGs, Kahn's algorithm and the DFS finishing order produced different orders on all 1 000, yet the checker accepted both every time. For the tasks 3→1 and 2→0 it accepted [2, 3, 0, 1], [2, 0, 3, 1] and [3, 2, 1, 0], and rejected [1, 3, 0, 2], where 1 comes before its prerequisite 3.</p>`,
    why: `<p>The contract defines a set of valid answers, and the checker tests membership in that set, which is exactly what correctness means here. A good checker verifies two things: validity (the answer is the right kind of object and satisfies every constraint) and optimality where the problem asks for it (the cost equals the best cost, computed by a reference or a brute force). When no valid answer exists, as with a cycle, the checker must also confirm that the solution reports "impossible" exactly when the reference does.</p>`,
    followups: [
      { q: "How do LeetCode-style judges handle 'return in any order'?", a: "By comparing in a canonical form, for example sorting the list of results before comparing, or with a checker; this course's harness marks such problems with an unordered or checker comparison." },
      { q: "What is the risk in writing a checker?", a: "That it is too lenient, for example checking that the order contains every task but not the edges. Test the checker itself on a few wrong answers to see it reject them." }
    ]
  },
  // ---------------------------------------------------------------- performance, output, recursion, designs and reviews
  {
    id: "te-perf-test", category: "testing", module: "m03", lesson: "m03-l2", difficulty: 2, frequency: "common",
    q: "How do you check that a solution is fast enough before you submit it?",
    answer: `<p>I count, then I measure. Counting: plug the largest n into the complexity and compare with about 10<sup>8</sup> simple steps a second. Measuring: generate an input at the maximum size with the worst shape for my code, run it locally and time it; if it takes more than about half the limit, it is at risk on a judge. The shape matters as much as the size: sorted or reversed input for anything quicksort-like, all values equal for partitions and ties, a long path or a skewed tree for recursion, and a star or a complete graph for anything that scans neighbours.</p>
<p>Recorded runs show how much the shape can change. A quickselect with the first element as pivot needed 150 004 999 comparisons on 20 000 sorted values, against 86 050 with a random pivot. A two-way partition on 20 000 equal values was just as bad, even with a random pivot. A sliding-window maximum with a lazily cleaned heap held 1 000 entries on decreasing input and all 1 000 000 on increasing input.</p>`,
    why: `<p>Random inputs are average cases, and average cases hide the worst ones: a random array is almost never sorted, and a random graph is rarely a long path. Judges include such cases on purpose, because they separate an algorithm whose worst case fits from one whose average case does. So a performance test should be adversarial for the specific algorithm: think about which input maximises the work in the inner loop or the depth of the recursion, and build exactly that. Timing locally also exposes the constant factors, such as boxing and I/O, that the complexity hides.</p>`,
    followups: [
      { q: "Your local run takes 900 ms against a 1-second limit. Is that safe?", a: "No. Judges differ in speed and load, and the first run includes JIT warm-up. Look for a constant-factor fix (primitive arrays, fast I/O, fewer objects) or a better algorithm." },
      { q: "How do you generate a worst case for a hash map?", a: "Keys whose hash codes collide, such as strings built from the colliding pairs 'Aa' and 'BB'. Java's tree bins keep such lookups at O(log n) for comparable keys, but the slowdown is still measurable." }
    ]
  },
  {
    id: "te-output-format", category: "testing", module: "m02", lesson: "m02-l6", difficulty: 1, frequency: "occasional",
    q: "Your output looks right but a judge-style checker rejects it. What do you check?",
    answer: `<p>The exact format first: one answer per line or space-separated, the spelling and case of words such as "YES" or "Yes", a newline at the end, no debug lines left on standard output, and the number of answers when the input has several test cases. Then numbers. A double printed with <code>println</code> may come out as 0.30000000000000004 for 0.1 + 0.2, which an exact comparison rejects, so I print with the required precision, for example <code>printf("%.6f%n", x)</code>.</p>
<p>And the locale. <code>String.format</code> uses the machine's default locale, so the same code prints different text on different machines: in a recorded run, <code>String.format("%.2f", 1234.5)</code> printed 1234,50 with a German default and 1234.50 with Indian English or <code>Locale.ROOT</code>. For machine-read output I always pass <code>Locale.ROOT</code>, or format integers myself.</p>`,
    why: `<p>Judges compare text, so anything that changes the characters changes the verdict, even when the value is right. The JDK 21 source shows where the locale comes from: <code>String.format(format, args)</code> builds a <code>new Formatter()</code>, and that constructor takes <code>Locale.getDefault(Locale.Category.FORMAT)</code>. A developer machine set to a language that writes decimals with a comma therefore produces output that a dot-expecting checker rejects. Doubles print their shortest round-trip form with <code>println</code>, which exposes binary rounding that a fixed-precision format hides.</p>`,
    followups: [
      { q: "Why read all input at once rather than line by line with <code>Scanner</code>?", a: "Speed and robustness: a <code>BufferedReader</code> with a tokenizer is many times faster on large inputs, and reading tokens rather than lines copes with values split across lines in unexpected ways." },
      { q: "What goes wrong with several test cases in one input?", a: "State that is not reset between cases, such as a static array or a global counter, makes the second case wrong while the first passes; reset it per case or allocate it per case." }
    ]
  },
  {
    id: "te-recursion-bugs", category: "testing", module: "m04", lesson: "m04-l2", difficulty: 1, frequency: "common",
    q: "What are the usual bugs in recursive functions, and how do you test for them?",
    answer: `<p>Four come up again and again: a base case that is missing or returns the wrong value, a recursive result that is computed but not used, a call that does not move towards a base case, and shared state changed by one branch and not restored for the next. The dropped result is the sneakiest because it compiles. In a recorded run, a recursive binary search that called itself without <code>return</code> found 30 in [10, 20, 30, 40, 50], the first midpoint, but returned −1 for 40 and for 10.</p>
<p>So I test the base cases directly (null, empty, one element), then inputs where the answer comes from the deepest call, such as a target at either end of the array or a leaf at the bottom of the tree, because those are the results that must travel back up through every return. For shared state I check that the function leaves it as it found it, for example that the path list is empty again after a backtracking call.</p>`,
    why: `<p>A recursive function is correct when its contract holds for the base cases and every call combines its children's results correctly; each bug breaks one of those two parts. A dropped result breaks the combine step only when the answer comes from below, so a test where the answer is found at the top passes while every other test fails, which is why the choice of test matters. Java helps a little, since a non-void method that can finish without returning a value does not compile, but an unconditional <code>return -1</code> at the end silences that check.</p>`,
    followups: [
      { q: "How do you catch recursion that is too deep before submitting?", a: "Test the deepest shape the constraints allow, such as a list or a skewed tree of 10<sup>5</sup> nodes. If it overflows the default stack, convert the recursion to a loop with an explicit stack, or run it on a thread with a bigger stack." },
      { q: "How do you test a memoised recursion?", a: "Compare it with the plain recursion on small inputs, and check that the memo key contains every argument that affects the result; a missing argument makes different states share one answer." }
    ]
  },
  {
    id: "te-interviewer-bug", category: "testing", module: "m01", lesson: "m01-l4", difficulty: 1, frequency: "common",
    q: "The interviewer says, 'I think there's a bug in your code.' What do you do?",
    answer: `<p>I thank them, and I do not start editing at random. I ask whether they have an input in mind; if they give one, I trace it aloud. If not, I take my own small test and trace it line by line with the variables written down, looking for the first state that differs from what the invariant says. While tracing I check the usual suspects for this kind of code: loop bounds and &lt; against ≤, the order of "check, then update", the starting value of the answer, overflow, and empty or one-element input.</p>
<p>When I find it, I say what the bug is and why it happens before I change anything, make the smallest fix, and re-trace the case that failed plus one edge case. If I cannot find it in a couple of minutes, I say which parts I have checked and ask for a hint about where to look.</p>`,
    why: `<p>The interviewer is now scoring testing and debugging, and communication, more than the original solution: whether you can find a bug methodically rather than by guessing. A systematic trace against the invariant both finds the bug and shows your reasoning, while random edits risk adding new bugs and suggest you do not know why the code works. Fixing only after explaining makes the fix credible, and re-tracing proves it.</p>`,
    followups: [
      { q: "What if, after tracing, you believe the code is correct?", a: "Say so politely, with the trace as evidence, and ask which input they were thinking of; sometimes the remark is a test of how you defend a correct solution." },
      { q: "How do you fix a bug without breaking something else?", a: "Change one thing, then re-run the failing case and the earlier passing tests aloud, at least the example and one edge case." }
    ]
  },
  {
    id: "te-design-tests", category: "testing", module: "m27", lesson: "m27-l1", difficulty: 2, frequency: "occasional",
    q: "How do you test a design problem such as an LRU cache?",
    answer: `<p>With sequences of operations rather than single inputs. I write a few by hand that hit each rule: a get that refreshes a key so that a different key is evicted, a put that updates an existing key, eviction at capacity 1, and a get for a missing key. Then I run random sequences of operations against a simple model and compare every result. For an LRU cache the model can be a <code>LinkedHashMap</code> in access order whose <code>removeEldestEntry</code> returns true above the capacity; the JDK documents that mode as well suited to LRU caches.</p>
<p>Small parameters make it effective. In a recorded run with capacity 2 and keys 0 to 3, random sequences of 10 operations caught a planted bug, a get that did not refresh its key, on the fifth sequence, and shrinking cut the failing sequence to five operations: put(0,3) put(1,14) get(0) put(3,38) get(0), where the model returns 3 3 and the buggy cache 3 −1.</p>`,
    why: `<p>A design's correctness is a property of operation sequences: the state after each operation must match the specification. A model that is obviously correct, even if slow, plays the role of a brute-force oracle, and random sequences explore orders of operations that hand-written tests miss. A tiny capacity and a tiny key range make collisions between operations, such as refreshing a key just before an eviction, frequent. Checking an internal invariant after each operation (the map and the list hold the same keys, the size never exceeds the capacity) catches bugs that the outputs have not shown yet.</p>`,
    followups: [
      { q: "What would you use as a model for an LFU cache?", a: "A plain list of (key, value, count, last-used time) entries, scanned on every operation to find the entry to evict: O(n) per operation, but obviously correct for a dozen entries." },
      { q: "How do you test thread safety if the design must be concurrent?", a: "Mostly by design review, since tests rarely catch races: one lock around both structures or a concurrent library class. Stress runs with many threads can find some races, but they cannot prove their absence." }
    ]
  },
  {
    id: "te-mutation", category: "testing", module: "m01", lesson: "m01-l3", difficulty: 2, frequency: "occasional",
    q: "How do you know your tests are good enough?",
    answer: `<p>By checking whether they catch bugs I know are there: plant small, realistic mistakes in a correct solution, such as &lt; for ≤, a loop bound off by one, an <code>int</code> where a <code>long</code> belongs or a wrong starting value, and see which tests fail. A test set that lets a planted bug through is missing a case. This is mutation testing, and it measures the tests rather than the code.</p>
<p>A recorded experiment with eight planted bugs in a k-hour window function: the statement's example caught 3 of the 8, the all-negative test alone 7, and nine small tests from the edge-case list all 8. A random stress test with values from −5 to 5 caught 7, but never the <code>int</code> running sum, because small values cannot overflow; only the maximum-values test did. Each kind of test covers bugs the others miss.</p>`,
    why: `<p>Passing tests show only that the code agrees with the tests; they say nothing about the bugs the tests never probe. A planted bug is a bug you know exists, so whether the tests catch it is a direct measure of their power. Coverage, the lines executed, is a weaker measure: the overflow bug runs every line on every test and still passes them all unless one test uses large values. Mutations also show which tests carry the most weight, which is how the edge-case list earns its order.</p>`,
    followups: [
      { q: "Which mutants are worth planting by hand?", a: "The ones from your own defect log: the bugs you have actually made, such as a wrong loop bound, an update in the wrong order, a missing reset or an <code>int</code> overflow." },
      { q: "If a mutant changes nothing on any input, what does that mean?", a: "That it is equivalent to the original, so no test can catch it, for example changing &lt; to ≤ in a comparison that never sees equal values. Check it by reasoning, and leave it out of the count." }
    ]
  },
  {
    id: "te-review-ai-code", category: "testing", module: "m28", lesson: "m28-l3", difficulty: 2, frequency: "occasional",
    q: "In a round where an AI assistant is allowed, how do you check the code it suggests?",
    answer: `<p>Exactly as I would check a colleague's pull request, with more suspicion. I restate the contract first, then read the suggestion against it: does it handle the empty input, duplicates, ties and the largest values, and is its complexity what the constraints need? Before running it, I write the expected outputs for a few tests from the edge-case list, then run them, together with any existing test suite. If the change is non-trivial, I compare it with a brute force on small random inputs, and I trace one case by hand to make sure I understand every line I am about to accept.</p>
<p>The common failure is code that passes the visible example and fails a boundary. In the recorded mutation experiment, three of eight plausible bugs, including a wrong starting value and an <code>int</code> sum, passed the statement's example; only the edge-case tests caught them. So I never accept a suggestion because it looks right or because the example passes, and I say aloud what I checked and what I rejected.</p>`,
    why: `<p>Generated code is fluent, so it reads as correct whether or not it is, and reading alone mostly confirms what you expect to see. Tests whose expected outputs you wrote yourself, before running, are an independent check; a brute-force comparison is a stronger one. Interviewers in such rounds are judging whether you stay in control: you plan, you verify, you can explain every line, and you notice when the suggestion is subtly wrong. Where AI tools are not allowed, using one can disqualify a candidate, so the practice runs in this course stay without them except in this simulated round.</p>`,
    followups: [
      { q: "What do you do if the suggestion is faster but you cannot see why it is correct?", a: "Do not accept it yet. Ask for, or work out, the invariant; test it against the brute force; and if it still cannot be explained, keep the version you can defend." },
      { q: "How do you ask the assistant a useful question?", a: "With the contract, the constraints and the exact failing input, not 'fix my code'. Then treat the answer as a hypothesis to test, not a fact." }
    ]
  }
];
