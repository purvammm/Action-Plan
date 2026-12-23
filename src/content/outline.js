// outline.js · the course structure as data: phases, modules, sessions, lessons, practice
// sessions, checkpoints and the home module of every core problem. Content files
// (src/content/modules/mNN.js and src/content/problems/<ID>.js) fill in the details.
// IDs: lessons "m05-l4", practice "m05-p2", diagnostic "m01-diag", checkpoint "m09-cp",
// assessment "m28-oa"; problems "P0560" (LeetCode 560), "CSES1192", "ATDPA" (AtCoder
// Educational DP Contest A), "RS01" (original Rail Saathi problems).

export const phases = [
  { id: 0, title: "Foundations", modules: ["m01", "m02", "m03", "m04"], sessions: 21,
    focus: "The practice method, tracing, testing, thinking aloud, Java for DSA (including everyday bit operations), complexity, recursion",
    checkpoint: "A 20-minute test (tracing, complexity, Java pitfalls) and one timed easy-medium problem with a short write-up" },
  { id: 1, title: "Arrays, strings and searching", modules: ["m05", "m06", "m07", "m08", "m09"], sessions: 38,
    focus: "In-place arrays, hashing, prefix sums, two pointers, sliding windows, sorting, binary search, strings",
    checkpoint: "Two unnamed easy-medium problems in 40 minutes and two templates from a blank editor" },
  { id: 2, title: "Linear structures", modules: ["m10", "m11", "m12", "m13"], sessions: 26,
    focus: "Linked lists, stacks and queues, monotonic stack and deque, heaps, intervals and sweep lines",
    checkpoint: "Two timed problems and a deque or heap built from scratch with tests" },
  { id: 3, title: "Trees and search", modules: ["m14", "m15", "m16", "m17"], sessions: 24,
    focus: "Binary trees, BSTs and ordered sets, tries, backtracking",
    checkpoint: "Two timed problems (tree recursion, backtracking) and a hand trace that explains a recursion's return value" },
  { id: 4, title: "Graphs", modules: ["m18", "m19", "m20"], sessions: 21,
    focus: "Modelling, traversal, grids, state spaces, union-find, topological order, shortest paths, spanning trees",
    checkpoint: "Two timed problems and a justified choice of shortest-path algorithm for five scenarios" },
  { id: 5, title: "Greedy and dynamic programming", modules: ["m21", "m22", "m23"], sessions: 23,
    focus: "Greedy proofs, DP as state design, from 1-D to bitmask, digit and game DP",
    checkpoint: "One DP designed from scratch, one timed greedy or backtracking problem, and a recorded explanation" },
  { id: 6, title: "Advanced topics and interview mode", modules: ["m24", "m25", "m26", "m27", "m28"], sessions: 22,
    focus: "Range-query structures, advanced graphs, bit tricks, maths, string matching, randomisation, design problems, unfamiliar code",
    checkpoint: "The final OA simulation and the final mock interview scored on the rubric" }
];

// Lesson: { id, num, title, pattern, first, brief }. "first" is the lesson's first problem
// (guided with a worked start in Phases 0–2; an unguided 15-minute warm-up from Phase 3).
// Practice: { id, title, problems, brief }. Order of "sessions" is the order in the plan.
export const modules = [
  // ---------------------------------------------------------------- Phase 0
  { id: "m01", num: 1, phase: 0, title: "How to practise, trace, test and explain", label: "Core",
    brief: "The method comes first, because it decides whether the rest of the course builds skill or only familiarity.",
    lessons: [
      { id: "m01-l1", num: "1.1", title: "The practice method and why it works", pattern: "method", first: "P0001",
        brief: "The problem-solving stages named explicitly (reinterpret the prompt, look for related problems, search for an approach, evaluate it, implement, evaluate the implementation), the six questions mapped onto them, the time ladder and hint levels, retries from a blank editor, insight cards and the defect log; why rereading and watching solution videos feel productive but build recognition rather than recall; the integrity rule (no AI assistants in practice, OAs or mocks, except the explicit simulation in M28)." },
      { id: "m01-l2", num: "1.2", title: "Reading and tracing code", pattern: "method", first: "P0027",
        brief: "Trace tables for loops, predicting output, a mental model of Java execution (stack frames, heap objects, references, aliasing such as int[] b = a), tracing before writing; the learner's own LeetCode 34 midpoint bug (int mid = left = (right - left) / 2;) as the first \"lesson from my bug\"." },
      { id: "m01-l3", num: "1.3", title: "Testing your own code", pattern: "method", first: "P0724",
        brief: "The edge-case checklist (empty, one element, two elements, duplicates, all equal, negatives, zero, maximum values and overflow, sorted and reverse-sorted input), writing expected outputs before running, brute-force oracles, random stress testing, assertions, and the local harness." },
      { id: "m01-l4", num: "1.4", title: "Explaining while you code", pattern: "method", first: "P0392",
        brief: "The interview protocol (clarify, examples, brute force, improve, code, test aloud, complexity), a think-aloud script with phrases for each step, taking hints gracefully, recovering from a mistake, why being watched lowers performance and how practising under mild observation reduces the effect." }
    ],
    practice: [],
    diagnostic: { id: "m01-diag", title: "Baseline diagnostic", problems: ["RS01", "P1679"],
      brief: "One tracing task, then an easy and an easy-medium problem on the time ladder, all logged with defect categories; the results seed the first retry queue and the weakest-pattern list." },
    sessions: ["m01-l1", "m01-l2", "m01-l3", "m01-l4", "m01-diag"],
    home: ["P0001", "P0027", "P0724", "P0392", "P1679", "RS01"] },

  { id: "m02", num: 2, phase: 0, title: "Java for DSA", label: "Core",
    brief: "The Java knowledge that decides whether a correct idea becomes accepted code.",
    lessons: [
      { id: "m02-l1", num: "2.1", title: "Numbers that bite", pattern: "java", first: "P0007",
        brief: "int and long ranges, overflow in sums, products and (lo + hi) / 2, Math.addExact in tests, integer division and rounding, % with negative numbers and Math.floorMod, char arithmetic (c - 'a'), Integer.MAX_VALUE as a sentinel and how adding to it overflows." },
      { id: "m02-l2", num: "2.2", title: "Bits for everyday code", pattern: "bits", first: "P0231",
        brief: "Two's complement, masks and shifts (>> versus >>>), testing, setting and clearing a bit, x & (x - 1) and the lowest set bit, Integer.bitCount, subsets of a small set as an int mask, and XOR tricks; enough for tries over bits, Fenwick trees, N-Queens masks and bitmask DP later." },
      { id: "m02-l3", num: "2.3", title: "Arrays and strings in memory", pattern: "java", first: "P0344",
        brief: "Primitive versus object arrays and their default values, Arrays.fill, copyOf and shallow clone, 2-D arrays as arrays of arrays, String immutability, StringBuilder, toCharArray, why += in a loop is quadratic, the cost of substring." },
      { id: "m02-l4", num: "2.4", title: "Collections and what they cost", pattern: "java", first: "P1207",
        brief: "ArrayList and amortised growth, ArrayDeque instead of Stack and LinkedList, HashMap and HashSet, LinkedHashMap, TreeMap and TreeSet (floorKey, ceilingKey, headMap, pollFirst), PriorityQueue with comparators; the cost of boxing; the Integer cache and == (map.get(a) == map.get(b) works for small values and fails for large ones); list.remove(int) versus remove(Object); comparator subtraction overflow; mutating a key after insertion; a cost table for every operation used in the course." },
      { id: "m02-l5", num: "2.5", title: "Clean interview Java", pattern: "java", first: "P1496",
        brief: "Records for pairs and states (record Cell(int r, int c) {}) as hash keys, helper methods, naming, early returns, var where it helps, sequenced collections (getFirst, getLast, reversed), pattern-matching switch; all course code at the Java 21 language level, with Java 25 conveniences (compact source files, instance main, IO.println) labelled \"local only\"." },
      { id: "m02-l6", num: "2.6", title: "Judge-style programs", pattern: "io", first: "CSES1068",
        brief: "BufferedReader with StringTokenizer and a byte-buffer reader, PrintWriter or one StringBuilder for output, reading until end of input, multiple test cases, why Scanner times out on large inputs; deep recursion and StackOverflowError, iterative rewrites, and running the solution on a thread with a larger stack where a judge allows it." }
    ],
    practice: [],
    sessions: ["m02-l1", "m02-l2", "m02-l3", "m02-l4", "m02-l5", "m02-l6"],
    home: ["P0007", "P0231", "P0344", "P1207", "P1496", "CSES1068"] },

  { id: "m03", num: 3, phase: 0, title: "Complexity you can derive", label: "Core",
    brief: "Complexity is a reasoning tool for choosing an approach, not a label added at the end.",
    lessons: [
      { id: "m03-l1", num: "3.1", title: "Counting work", pattern: "complexity", first: "P0217",
        brief: "Operations as a function of input size, Big O, Θ and Ω, dominant terms, best, worst and average cases, why constants matter in practice but not in the notation." },
      { id: "m03-l2", num: "3.2", title: "Constraints to target complexity", pattern: "complexity", first: "P0881",
        brief: "The table (n ≤ 10 allows n!, n ≤ 20 allows 2ⁿ, n ≤ 500 allows n³, n ≤ 5,000 allows n², n up to about 10⁶ needs n log n or n, larger needs log n or O(1)), roughly how many simple operations Java manages per second on a judge, reading value ranges for long and modulo hints." },
      { id: "m03-l3", num: "3.3", title: "Recurrences", pattern: "recursion", first: "P0509",
        brief: "Recursion trees, the common shapes (T(n) = 2T(n/2) + n, T(n) = T(n − 1) + n, T(n) = 2T(n − 1)), a lite master theorem, and the cost of memoised recursion as states times transitions." },
      { id: "m03-l4", num: "3.4", title: "Amortised and space analysis", pattern: "complexity", first: "P1047",
        brief: "Dynamic-array doubling with the aggregate and potential methods, why a monotonic stack and a two-pointer scan are O(n) overall, recursion stack space, hidden copies (substring, clone, sorting a copy) and output size." }
    ],
    practice: [
      { id: "m03-p1", title: "Complexity practice: ten snippets and one problem chosen for its constraints", problems: ["P0287"],
        brief: "Derive the complexity of 10 short Java snippets, predict how each scales, compare with timings recorded from real runs at growing n, then solve one problem chosen for its constraints." }
    ],
    sessions: ["m03-l1", "m03-l2", "m03-l3", "m03-l4", "m03-p1"],
    home: ["P0217", "P0881", "P0509", "P1047", "P0287"] },

  { id: "m04", num: 4, phase: 0, title: "Recursion, the call stack and induction", label: "Core",
    brief: "Recursion underpins trees, backtracking, divide and conquer and DP, so it gets its own module.",
    lessons: [
      { id: "m04-l1", num: "4.1", title: "The call stack", pattern: "recursion", first: "P0070",
        brief: "Frames, parameters, local variables and return values, watched in the recursion visualiser; base cases and the \"smallest input\" question." },
      { id: "m04-l2", num: "4.2", title: "Trusting the recursion", pattern: "recursion", first: "P0779",
        brief: "Induction as the reason recursion works, defining exactly what a call returns, accumulator parameters versus returned values, designing helper signatures." },
      { id: "m04-l3", num: "4.3", title: "Recursion trees and a first look at memoisation", pattern: "recursion", first: "P0062",
        brief: "Counting calls, overlapping subproblems and a first look at memoisation (Fibonacci and grid paths), why memoised recursion and tabulation have the same time complexity, and where their space use differs." },
      { id: "m04-l4", num: "4.4", title: "Divide and conquer", pattern: "divide-conquer", first: "P0050",
        brief: "Merge sort with its invariant and proof, counting inversions during the merge (493 Reverse Pairs as the stretch), fast exponentiation (50), the shape of quickselect." }
    ],
    practice: [],
    checkpoint: { id: "m04-cp", title: "Phase 0 checkpoint", problems: ["RS02"],
      brief: "A 20-minute Phase 0 test (tracing, complexity derivation, Java pitfalls), then one timed easy-medium problem (30 minutes) and a 10-minute write-up: the six questions, the invariant, the complexity, and tests chosen before running." },
    sessions: ["m04-l1", "m04-l2", "m04-l3", "m04-l4", "m04-cp"],
    home: ["P0070", "P0779", "P0062", "P0050", "RS02"] },

  // ---------------------------------------------------------------- Phase 1
  { id: "m05", num: 5, phase: 1, title: "Arrays in place, hashing and prefix sums", label: "Core",
    brief: "The most common interview material; get index ownership right and always say what the map holds.",
    lessons: [
      { id: "m05-l1", num: "5.1", title: "In-place array work", pattern: "array-inplace", first: "P0283",
        brief: "Read and write indices, which loop owns which index, which writes survive, reversal and rotation tricks, cyclic placement for \"first missing positive\"; 26, 80, 88, 283, 189 and 41." },
      { id: "m05-l2", num: "5.2", title: "Hashing from the inside", pattern: "hashing", first: "P0706",
        brief: "Build a small hash map with chaining in Java; the hashCode and equals contract, load factor and resizing, why HashMap turns long bins into trees, why the worst case is O(n) and when treeified bins bring it down to O(log n), anti-hash inputs on judges, and when a counting array beats a map." },
      { id: "m05-l3", num: "5.3", title: "Hash-map patterns", pattern: "hashing", first: "P0049",
        brief: "Complement lookup and \"query before insert\" (1), frequency maps, grouping by a signature (49), \"seen before\" sets, the O(n) longest consecutive sequence (128), stating exactly what the map holds after each step." },
      { id: "m05-l4", num: "5.4", title: "Prefix sums and difference arrays", pattern: "prefix-sums", first: "P0560",
        brief: "Range sums, subarray sum equals k with a prefix-count map (560), balance tricks (525), 2-D prefix sums (304), difference arrays for range updates (1094), product of array except self (238)." },
      { id: "m05-l5", num: "5.5", title: "Matrices", pattern: "matrix", first: "P0054",
        brief: "Index arithmetic, spiral order (54), in-place rotation (48), marking without extra space (73), diagonals, and a look ahead to grids as graphs in M18." }
    ],
    practice: [
      { id: "m05-p1", title: "Practice: hashing", problems: ["P0128"], brief: "One problem on the full time ladder; state what the set or map holds after each step." },
      { id: "m05-p2", title: "Practice: prefix sums in a grid", problems: ["RS03"], brief: "One original Rail Saathi problem on the full time ladder." },
      { id: "m05-p3", title: "Practice: mixed arrays and hashing", problems: ["RS04"], brief: "One original Rail Saathi problem on the full time ladder; watch the type of the answer." }
    ],
    sessions: ["m05-l1", "m05-l2", "m05-l3", "m05-p1", "m05-l4", "m05-p2", "m05-l5", "m05-p3"],
    home: ["P0283", "P0706", "P0049", "P0128", "P0560", "P0238", "P1094", "P0054", "P0169", "RS03", "RS04"] },

  { id: "m06", num: 6, phase: 1, title: "Two pointers and sliding windows", label: "Core",
    brief: "Two of the most common patterns; state the window invariant before writing code.",
    lessons: [
      { id: "m06-l1", num: "6.1", title: "Opposite-end pointers on sorted data", pattern: "two-pointers", first: "P0167",
        brief: "Why moving the smaller side is safe (an elimination argument: every pair the discarded end could still form is ruled out), pair sums (167), 3Sum with duplicate skipping (15), the container with most water (11), squares of a sorted array (977)." },
      { id: "m06-l2", num: "6.2", title: "Same-direction and partition pointers", pattern: "two-pointers", first: "P0075",
        brief: "Fast and slow scans, the Dutch national flag partition (75) with its three-region invariant, trapping rain water (42) with two pointers and with prefix maxima, palindrome checks (125, 680)." },
      { id: "m06-l3", num: "6.3", title: "Fixed-size windows", pattern: "sliding-window", first: "P0438",
        brief: "A running sum or count as the window slides (643), anagram windows with a count array (438, 567)." },
      { id: "m06-l4", num: "6.4", title: "Variable windows", pattern: "sliding-window", first: "P0003",
        brief: "The \"valid window\" invariant, expand then shrink, longest valid (3, 424, 1004) versus shortest valid (209, 76), and why each index enters and leaves once (amortised O(n))." },
      { id: "m06-l5", num: "6.5", title: "Counting windows", pattern: "sliding-window", first: "P0930",
        brief: "Counting subarrays with a property, \"exactly K\" as atMost(K) minus atMost(K − 1) (992, 930)." },
      { id: "m06-l6", num: "6.6", title: "When windows fail", pattern: "sliding-window", first: "P1658",
        brief: "Negative numbers break the window's monotonic behaviour, so switch to prefix sums with a hash map or a monotonic deque (862); contrast with 1658, which becomes a window again once you look at what is kept." }
    ],
    practice: [
      { id: "m06-p1", title: "Practice: two pointers", problems: ["P0015"], brief: "One problem on the full time ladder." },
      { id: "m06-p2", title: "Practice: variable windows", problems: ["P0209"], brief: "One problem on the full time ladder." },
      { id: "m06-p3", title: "Practice: choose the technique", problems: ["P0042"], brief: "An unnamed problem where two pointers, a window and prefix sums are all plausible; justify the choice in writing before coding." }
    ],
    sessions: ["m06-l1", "m06-l2", "m06-p1", "m06-l3", "m06-l4", "m06-p2", "m06-l5", "m06-l6", "m06-p3"],
    home: ["P0167", "P0015", "P0011", "P0075", "P0042", "P0438", "P0003", "P0424", "P0209", "P0076", "P0930", "P1658"] },

  { id: "m07", num: 7, phase: 1, title: "Sorting, and sorting as a tool", label: "Core",
    brief: "Know the algorithms well enough to adapt them, and use sorting as a first step.",
    lessons: [
      { id: "m07-l1", num: "7.1", title: "Comparison sorts from scratch", pattern: "sorting", first: "P0912",
        brief: "Insertion sort and its invariant, merge sort (stable, O(n log n), extra space), quicksort with partition schemes and random pivots, heapsort; stability and when it matters; the Ω(n log n) lower bound in one paragraph." },
      { id: "m07-l2", num: "7.2", title: "Sorting in Java", pattern: "sorting", first: "P0179",
        brief: "Arrays.sort for primitives versus objects (stable for objects), comparators with Comparator.comparingInt and thenComparing, never a - b, sorting indices by value, custom orders (179 Largest Number), and the history of anti-quicksort tests on judges (verify current JDK behaviour)." },
      { id: "m07-l3", num: "7.3", title: "Linear-time sorts", pattern: "linear-sort", first: "P0274",
        brief: "Counting sort, radix sort and buckets, and when the value range makes O(n) possible (164, 274)." },
      { id: "m07-l4", num: "7.4", title: "Sorting as a tool", pattern: "quickselect", first: "P0215",
        brief: "Sort then sweep, sort then two pointers, sort then greedy (previews of M13 and M21), quickselect for the kth element (215) with expected-time reasoning, top-k by frequency (347) with bucket sort or a heap." }
    ],
    practice: [
      { id: "m07-p1", title: "Practice: comparators and selection", problems: ["P0973"], brief: "One problem on the full time ladder; solve it with sorting first, then with a heap or quickselect." },
      { id: "m07-p2", title: "Practice: top-k", problems: ["P0347"], brief: "One problem on the full time ladder; 315 (merge-sort counting) is the stretch, taught again in M24." }
    ],
    sessions: ["m07-l1", "m07-l2", "m07-p1", "m07-l3", "m07-l4", "m07-p2"],
    home: ["P0912", "P0179", "P0973", "P0274", "P0215", "P0347"] },

  { id: "m08", num: 8, phase: 1, title: "Binary search in all its forms", label: "Core",
    brief: "Binary search is where off-by-one errors and infinite loops live, so teach one invariant-based template and prove that it terminates.",
    lessons: [
      { id: "m08-l1", num: "8.1", title: "One template, proved", pattern: "binary-search", first: "P0704",
        brief: "The search space as an interval with an invariant (\"the answer is in [lo, hi]\", or \"pred(lo) is false and pred(hi) is true\"), the midpoint lo + (hi - lo) / 2, why each branch shrinks the interval, closed versus half-open conventions; replay the learner's LeetCode 34 infinite-loop bug step by step." },
      { id: "m08-l2", num: "8.2", title: "Boundaries", pattern: "binary-search", first: "P0034",
        brief: "Lower bound, upper bound, first and last occurrence (34, 35), counting occurrences, and what Arrays.binarySearch returns when the key is missing." },
      { id: "m08-l3", num: "8.3", title: "Rotated and unimodal arrays", pattern: "binary-search", first: "P0033",
        brief: "Search in a rotated array (33), the minimum of a rotated array (153), peak finding (162), and why duplicates break the O(log n) guarantee." },
      { id: "m08-l4", num: "8.4", title: "Binary search on the answer", pattern: "binary-search-answer", first: "P0875",
        brief: "A monotonic predicate over the answer space, minimum feasible speed or capacity (875, 1011, 2187, 1482), split array largest sum (410), always writing the \"is it monotonic?\" argument first." },
      { id: "m08-l5", num: "8.5", title: "Two dimensions and real numbers", pattern: "binary-search", first: "P0074",
        brief: "A sorted matrix as a flat array (74), counting below a value in a sorted matrix (378), square roots (69), precision and iteration counts for real-valued searches." },
      { id: "m08-l6", num: "8.6", title: "Ordered maps as built-in search", pattern: "ordered-map", first: "P0981",
        brief: "TreeMap and TreeSet floor and ceiling queries, a time-based key-value store (981), nearby duplicates with a TreeSet (220), and when to write your own search instead." }
    ],
    practice: [
      { id: "m08-p1", title: "Practice: binary search on the answer", problems: ["P1011"], brief: "One problem on the full time ladder; write the monotonicity argument first." },
      { id: "m08-p2", title: "Practice: fares and a hard stretch", problems: ["RS05", "P0410"], brief: "An original Rail Saathi problem, then 410 as the stretch (4 Median of Two Sorted Arrays and 719 are in the extra bank)." }
    ],
    sessions: ["m08-l1", "m08-l2", "m08-l3", "m08-l4", "m08-p1", "m08-l5", "m08-l6", "m08-p2"],
    home: ["P0704", "P0034", "P0033", "P0875", "P1011", "P0410", "P0074", "P0981", "RS05"] },

  { id: "m09", num: 9, phase: 1, title: "Strings", label: "Core",
    brief: "String problems are array problems with traps; handle characters, building and parsing cleanly.",
    lessons: [
      { id: "m09-l1", num: "9.1", title: "Java strings and parsing", pattern: "strings", first: "P0008",
        brief: "char versus code points (Unicode caveats in one paragraph), StringBuilder operations and costs, parsing integers safely with overflow checks (8), splitting and trimming (151), multiplying number strings (43)." },
      { id: "m09-l2", num: "9.2", title: "Counting and signatures", pattern: "hashing", first: "P0242",
        brief: "Anagram checks with a 26-slot array (242), signatures for grouping, the longest common prefix (14), compression in place (443)." },
      { id: "m09-l3", num: "9.3", title: "Palindromes", pattern: "palindromes", first: "P0005",
        brief: "Two pointers, expanding around the centre (5, 647), and the idea behind Manacher's O(n) algorithm in \"Go deeper\"." },
      { id: "m09-l4", num: "9.4", title: "Stack-based string processing", pattern: "stack", first: "P0394",
        brief: "Nested decoding (394), path simplification (71), the smallest result after removals with a monotonic stack (402, 316) as a bridge to M11." }
    ],
    practice: [
      { id: "m09-p1", title: "Practice: strings", problems: ["P0151"], brief: "One string problem on the full time ladder." },
      { id: "m09-p2", title: "Practice: unnamed strings and arrays", problems: ["P0402"], brief: "An unnamed problem mixed with array material; name the technique in writing before coding." }
    ],
    checkpoint: { id: "m09-cp", title: "Phase 1 checkpoint", problems: ["RS06", "RS07"],
      brief: "Two unnamed easy-medium problems in 40 minutes (from arrays, windows and binary search), two of the three templates (two pointers, sliding window, binary search) from a blank editor in 10 minutes, then a 10-minute debrief." },
    sessions: ["m09-l1", "m09-l2", "m09-l3", "m09-p1", "m09-l4", "m09-p2", "m09-cp"],
    home: ["P0008", "P0242", "P0005", "P0151", "P0394", "P0402", "RS06", "RS07"] },

  // ---------------------------------------------------------------- Phase 2
  { id: "m10", num: 10, phase: 2, title: "Linked lists", label: "Core",
    brief: "Pointer manipulation tests whether you can hold a changing structure in your head.",
    lessons: [
      { id: "m10-l1", num: "10.1", title: "Nodes and references", pattern: "linked-list", first: "P0203",
        brief: "Build singly and doubly linked lists in Java, what node.next = … changes in memory, dummy (sentinel) heads, drawing before coding, ListNode as LeetCode defines it." },
      { id: "m10-l2", num: "10.2", title: "Reversal", pattern: "linked-list", first: "P0206",
        brief: "The iterative three-pointer reversal (206) and its invariant, recursive reversal, reversing a sublist (92) and groups of k (25), rotating a list (61)." },
      { id: "m10-l3", num: "10.3", title: "Fast and slow pointers", pattern: "fast-slow", first: "P0141",
        brief: "The middle node (876), cycle detection with Floyd's algorithm (141) and the proof of where the cycle starts (142), the nth node from the end (19); reuse the learner's own \"where does the cycle start?\" lesson from the 90-day guide." },
      { id: "m10-l4", num: "10.4", title: "Merging, splitting and sorting", pattern: "linked-list", first: "P0021",
        brief: "Merging two sorted lists (21), merge sort on a list (148), reordering (143), palindrome lists (234), intersections (160), adding numbers digit by digit (2)." },
      { id: "m10-l5", num: "10.5", title: "Pointer-heavy designs", pattern: "design", first: "P0146",
        brief: "Copying a list with random pointers (138) two ways, an LRU cache from a hash map plus a doubly linked list (146) and the LinkedHashMap shortcut, designing a linked list (707)." }
    ],
    practice: [
      { id: "m10-p1", title: "Practice: reversal", problems: ["P0092"], brief: "One problem on the full time ladder; draw before coding." },
      { id: "m10-p2", title: "Practice: merging and an original", problems: ["P0023", "RS08"], brief: "23 Merge k Sorted Lists as a bridge to heaps, then an original Rail Saathi problem." }
    ],
    sessions: ["m10-l1", "m10-l2", "m10-l3", "m10-p1", "m10-l4", "m10-l5", "m10-p2"],
    home: ["P0203", "P0206", "P0092", "P0141", "P0142", "P0019", "P0021", "P0146", "P0138", "P0023", "RS08"] },

  { id: "m11", num: 11, phase: 2, title: "Stacks, queues, deques and monotonic structures", label: "Core",
    brief: "Choosing the right processing order is half of many problems.",
    lessons: [
      { id: "m11-l1", num: "11.1", title: "Building them", pattern: "stack", first: "P0232",
        brief: "A stack and a queue on an array, a circular-buffer deque, why ArrayDeque beats Stack and LinkedList, circular queue and deque designs (622, 641), a queue from two stacks with amortised analysis (232)." },
      { id: "m11-l2", num: "11.2", title: "Stack patterns", pattern: "stack", first: "P0020",
        brief: "Bracket matching (20), a min stack (155), evaluating expressions (150, 227, 224) with an operator stack, a stack with increment (1381)." },
      { id: "m11-l3", num: "11.3", title: "The monotonic stack", pattern: "monotonic-stack", first: "P0739",
        brief: "Next greater and next smaller elements (496, 503, 739), the invariant (the stack holds unresolved items in sorted order), and why each item is pushed and popped once." },
      { id: "m11-l4", num: "11.4", title: "Monotonic stack applications", pattern: "monotonic-stack", first: "P0084",
        brief: "The largest rectangle in a histogram (84) and its 2-D extension (85), car fleet (853), stock span (901), the sum of subarray minimums with the contribution technique (907) and careful handling of equal values." },
      { id: "m11-l5", num: "11.5", title: "The monotonic deque", pattern: "monotonic-deque", first: "P0239",
        brief: "The sliding window maximum (239), the longest subarray within a limit with two deques (1438), the shortest subarray with sum at least k (862) revisited, as a preview of DP optimisations." },
      { id: "m11-l6", num: "11.6", title: "Queues and processing order", pattern: "queue", first: "P0950",
        brief: "The BFS queue as a bridge to M18, simulation problems, and choosing between a stack, a queue, a deque and a priority queue from the order the problem needs." }
    ],
    practice: [
      { id: "m11-p1", title: "Practice: stack design", problems: ["P0155"], brief: "One problem on the full time ladder." },
      { id: "m11-p2", title: "Practice: unnamed stacks and queues", problems: ["P0227", "RS09"], brief: "Unnamed problems: decide the processing order before coding." }
    ],
    sessions: ["m11-l1", "m11-l2", "m11-l3", "m11-p1", "m11-l4", "m11-l5", "m11-l6", "m11-p2"],
    home: ["P0232", "P0020", "P0155", "P0227", "P0739", "P0084", "P0907", "P0239", "P0862", "P0950", "RS09"] },

  { id: "m12", num: 12, phase: 2, title: "Heaps and priority queues", label: "Core",
    brief: "Heaps turn \"repeatedly take the best\" into O(log n) steps.",
    lessons: [
      { id: "m12-l1", num: "12.1", title: "The binary heap from scratch", pattern: "heap", first: "P1046",
        brief: "The array layout, sift up and sift down, building a heap in O(n) with the proof, heapsort; then how PriorityQueue implements the same ideas." },
      { id: "m12-l2", num: "12.2", title: "PriorityQueue in practice", pattern: "heap", first: "P1834",
        brief: "Comparators, ties, objects and records, why there is no decrease-key and how lazy deletion replaces it, iteration-order traps." },
      { id: "m12-l3", num: "12.3", title: "Top-k and the kth element", pattern: "heap", first: "P0703",
        brief: "A heap of size k (a min-heap to keep the k largest, a max-heap to keep the k smallest or closest; 703, 215, 347, 973), heap versus quickselect versus sorting trade-offs, streaming inputs." },
      { id: "m12-l4", num: "12.4", title: "Heaps inside algorithms", pattern: "heap", first: "P0295",
        brief: "Two heaps for a running median (295), k-way merges (23, 632), greedy scheduling with a heap (621, 1834, 502, 1642, 871), reorganising a string (767)." }
    ],
    practice: [
      { id: "m12-p1", title: "Practice: heaps", problems: ["P0767"], brief: "One problem on the full time ladder." },
      { id: "m12-p2", title: "Practice: scheduling with a heap", problems: ["P0621", "RS10"], brief: "621, then an original Rail Saathi problem (the P2 waitlist feature)." }
    ],
    sessions: ["m12-l1", "m12-l2", "m12-p1", "m12-l3", "m12-l4", "m12-p2"],
    home: ["P1046", "P1834", "P0767", "P0703", "P0295", "P0621", "RS10"] },

  { id: "m13", num: 13, phase: 2, title: "Intervals and sweep lines", label: "Core",
    brief: "Interval problems reward choosing the right sort key and proving the greedy choice.",
    lessons: [
      { id: "m13-l1", num: "13.1", title: "Interval fundamentals", pattern: "intervals", first: "P0056",
        brief: "Closed versus half-open intervals, the overlap condition, sorting by start or by end and why the choice matters, merging (56) and inserting (57), intersections of two lists (986)." },
      { id: "m13-l2", num: "13.2", title: "Greedy interval scheduling", pattern: "intervals", first: "P0435",
        brief: "Keep the interval that ends first, with the exchange argument (435, 452), and when greedy on start times fails." },
      { id: "m13-l3", num: "13.3", title: "Sweep lines with events", pattern: "sweep-line", first: "P2406",
        brief: "Counting overlaps with +1 and −1 events or a difference array, the minimum number of rooms or groups (2406), car pooling revisited (1094), the skyline problem (218) with a heap." },
      { id: "m13-l4", num: "13.4", title: "Ordered structures for intervals", pattern: "ordered-map", first: "P0729",
        brief: "Calendars with TreeMap (729, 731), disjoint intervals from a stream (352), answering queries offline by sorting (1851)." }
    ],
    practice: [],
    checkpoint: { id: "m13-cp", title: "Phase 2 checkpoint", problems: ["RS11", "RS12"],
      brief: "Two timed problems in 40 minutes (from linked lists, stacks or heaps, and intervals) and either a deque or a binary heap implemented from scratch with tests in 20 minutes (the other one is built for P1)." },
    sessions: ["m13-l1", "m13-l2", "m13-l3", "m13-l4", "m13-cp"],
    home: ["P0056", "P0057", "P0435", "P2406", "P0218", "P0729", "RS11", "RS12"] },

  // ---------------------------------------------------------------- Phase 3
  { id: "m14", num: 14, phase: 3, title: "Binary trees", label: "Core",
    brief: "Trees are where recursion becomes a design skill: deciding what each call returns.",
    lessons: [
      { id: "m14-l1", num: "14.1", title: "Trees and recursion", pattern: "tree-dfs", first: "P0104",
        brief: "Vocabulary (depth, height, levels, complete and full trees), TreeNode, the \"what does this call return?\" question, height and size (104), inverting (226), same tree and subtree (100, 572)." },
      { id: "m14-l2", num: "14.2", title: "Traversals", pattern: "tree-dfs", first: "P0094",
        brief: "Pre-, in- and post-order recursively and iteratively with an explicit stack (144, 94, 145), what each order is good for, Morris traversal in \"Go deeper\"." },
      { id: "m14-l3", num: "14.3", title: "Level order", pattern: "tree-bfs", first: "P0102",
        brief: "BFS with a queue and level sizes (102), zigzag (103), right side view (199), width with indices (662), next-right pointers (116)." },
      { id: "m14-l4", num: "14.4", title: "Top-down and bottom-up", pattern: "tree-dfs", first: "P0543",
        brief: "Passing state down (path sums 112 and 113, good nodes 1448) versus returning information up (diameter 543, balance 110), and the global-answer variable pattern." },
      { id: "m14-l5", num: "14.5", title: "Construction and serialisation", pattern: "tree-dfs", first: "P0105",
        brief: "Rebuilding from preorder and inorder (105) with an index map, serialising and deserialising (297), flattening (114)." },
      { id: "m14-l6", num: "14.6", title: "Ancestors and distances", pattern: "tree-dfs", first: "P0236",
        brief: "The lowest common ancestor (236) and its proof, nodes at distance k (863) by adding parent links, path sums with prefix sums on a tree (437), binary lifting in \"Go deeper\"." },
      { id: "m14-l7", num: "14.7", title: "Tree DP", pattern: "dp-tree", first: "P0124",
        brief: "Choosing what each subtree returns (maximum path sum 124, House Robber III 337, cameras 968), as a bridge to M23." }
    ],
    practice: [
      { id: "m14-p1", title: "Practice: passing state down", problems: ["P1448"], brief: "Unguided practice on the time ladder." },
      { id: "m14-p2", title: "Practice: recursion down and up", problems: ["P0437"], brief: "Unguided practice mixing recursion-down and recursion-up thinking." }
    ],
    sessions: ["m14-l1", "m14-l2", "m14-l3", "m14-l4", "m14-p1", "m14-l5", "m14-l6", "m14-l7", "m14-p2"],
    home: ["P0104", "P0094", "P0102", "P0543", "P1448", "P0105", "P0297", "P0236", "P0863", "P0437", "P0124", "P0337"] },

  { id: "m15", num: 15, phase: 3, title: "Binary search trees and ordered sets", label: "Core",
    brief: "The BST invariant and what balance buys.",
    lessons: [
      { id: "m15-l1", num: "15.1", title: "The BST invariant", pattern: "bst", first: "P0098",
        brief: "Search, insert and delete (700, 701, 450), validating with bounds rather than parent checks (98), inorder traversal gives sorted order." },
      { id: "m15-l2", num: "15.2", title: "Using order", pattern: "bst", first: "P0230",
        brief: "The kth smallest (230), successor and predecessor, a BST iterator with O(h) memory (173), the LCA in a BST (235), building a balanced BST from sorted data (108, 1382)." },
      { id: "m15-l3", num: "15.3", title: "Balance and ordered sets in practice", pattern: "ordered-map", first: "RS13",
        brief: "Degenerate trees, AVL rotations in the visualiser, red-black properties at the level needed to explain why TreeMap guarantees O(log n), treaps and skip lists in a sentence each; TreeMap and TreeSet versus HashMap, range views, and rank queries that TreeMap cannot answer (a Fenwick tree over compressed values, M24)." }
    ],
    practice: [
      { id: "m15-p1", title: "Practice: BST operations", problems: ["P0450", "P0173"], brief: "Two shorter problems: delete with the invariant, then an iterator with O(h) memory." }
    ],
    sessions: ["m15-l1", "m15-l2", "m15-l3", "m15-p1"],
    home: ["P0098", "P0450", "P0230", "P0173", "RS13"] },

  { id: "m16", num: 16, phase: 3, title: "Tries", label: "Core",
    brief: "Prefix structure for strings and bits.",
    lessons: [
      { id: "m16-l1", num: "16.1", title: "The trie from scratch", pattern: "trie", first: "P0208",
        brief: "Array children versus HashMap children and their memory costs, insert, search and prefix search (208), counting words with a prefix." },
      { id: "m16-l2", num: "16.2", title: "Prefix-driven problems", pattern: "trie", first: "P1268",
        brief: "Search suggestions (1268), replacing words by their roots (648), wildcard search with DFS (211), the longest word built one letter at a time (720)." },
      { id: "m16-l3", num: "16.3", title: "Tries with search", pattern: "trie", first: "P0212",
        brief: "Word search II (212) with trie pruning, a binary trie for maximum XOR (421), and where tries appear in real systems (autocomplete, IP routing tables)." }
    ],
    practice: [
      { id: "m16-p1", title: "Practice: tries", problems: ["P0211", "RS14"], brief: "Wildcard search, then the Rail Saathi station autocomplete (a P2 feature)." }
    ],
    sessions: ["m16-l1", "m16-l2", "m16-l3", "m16-p1"],
    home: ["P0208", "P1268", "P0211", "P0212", "RS14"] },

  { id: "m17", num: 17, phase: 3, title: "Backtracking and search", label: "Core",
    brief: "Systematic search on top of tree recursion, and the bridge from search to DP.",
    lessons: [
      { id: "m17-l1", num: "17.1", title: "The template", pattern: "backtracking", first: "P0078",
        brief: "Choose, explore, un-choose; the decision tree; subsets (78), combinations (77), permutations (46); counting leaves to get the complexity." },
      { id: "m17-l2", num: "17.2", title: "Duplicates and constraints", pattern: "backtracking", first: "P0090",
        brief: "Sorting plus the skip rule (90, 47, 40), combination sums (39), letter combinations (17), restoring IP addresses (93), generating valid parentheses (22)." },
      { id: "m17-l3", num: "17.3", title: "Pruning and constraint search", pattern: "backtracking", first: "P0079",
        brief: "Word search (79), N-Queens with boolean arrays or bitmasks (51, 52), Sudoku (37), partitioning into k equal subsets (698), palindrome partitioning (131)." },
      { id: "m17-l4", num: "17.4", title: "From search to memoisation", pattern: "backtracking", first: "P0494",
        brief: "Spotting repeated states, adding a memo table (a bridge to DP in M22), and meet in the middle in \"Go deeper\"." }
    ],
    practice: [
      { id: "m17-p1", title: "Practice: combination sums", problems: ["P0039"], brief: "Unguided practice on the time ladder." },
      { id: "m17-p2", title: "Practice: constraint search", problems: ["P0051", "P0022"], brief: "Two problems: N-Queens with pruning, then generating parentheses." }
    ],
    checkpoint: { id: "m17-cp", title: "Phase 3 checkpoint", problems: ["RS15", "RS16"],
      brief: "Two timed problems in 45 minutes (a tree recursion problem and a backtracking problem) and a hand trace of a tree recursion that explains its return-value design (15 minutes)." },
    sessions: ["m17-l1", "m17-l2", "m17-p1", "m17-l3", "m17-l4", "m17-p2", "m17-cp"],
    home: ["P0078", "P0046", "P0090", "P0039", "P0022", "P0079", "P0051", "P0494", "RS15", "RS16"] },

  // ---------------------------------------------------------------- Phase 4
  { id: "m18", num: 18, phase: 4, title: "Graph foundations and traversal", label: "Core",
    brief: "Most graph difficulty is modelling: seeing the graph in the statement.",
    lessons: [
      { id: "m18-l1", num: "18.1", title: "Modelling and representation", pattern: "graph-traversal", first: "P1971",
        brief: "Vertices and edges hidden in statements, adjacency lists in Java (List<List<Integer>>, List<int[]>, or arrays for speed), adjacency matrices, edge lists, implicit graphs (grids, word ladders, puzzle states), building a graph from input." },
      { id: "m18-l2", num: "18.2", title: "Depth-first search", pattern: "graph-traversal", first: "P0200",
        brief: "Recursive and iterative, when to mark visited and why it matters, connected components, flood fill (200, 695), cloning a graph (133), recursion depth on large grids." },
      { id: "m18-l3", num: "18.3", title: "Breadth-first search", pattern: "multi-source-bfs", first: "P0994",
        brief: "Shortest paths in unweighted graphs and the proof that BFS layers are distances, multi-source BFS (994, 542), the shortest path in a binary matrix (1091)." },
      { id: "m18-l4", num: "18.4", title: "Grids and reverse thinking", pattern: "graph-traversal", first: "P0417",
        brief: "Boundary-first searches (130, 417), counting and labelling regions, the grid visualiser." },
      { id: "m18-l5", num: "18.5", title: "BFS over states", pattern: "state-bfs", first: "P0127",
        brief: "A state is a node plus extra information (keys collected, stops used), word ladder (127), cheapest flights with at most k stops as a state-space BFS (787), and why the visited set must include the extra information." },
      { id: "m18-l6", num: "18.6", title: "Bipartite graphs and cycles", pattern: "graph-traversal", first: "P0785",
        brief: "Two-colouring (785, 886), cycle detection in undirected graphs (parent tracking, or union-find from M19) and in directed graphs (three colours), eventual safe states (802)." }
    ],
    practice: [
      { id: "m18-p1", title: "Practice: CSES graphs in Java", problems: ["CSES1192", "CSES1193"], brief: "Counting Rooms and Labyrinth with judge-style input in Java." },
      { id: "m18-p2", title: "Practice: colouring and cloning", problems: ["CSES1668", "P0133"], brief: "Building Teams (judge-style), then Clone Graph." }
    ],
    sessions: ["m18-l1", "m18-l2", "m18-l3", "m18-p1", "m18-l4", "m18-l5", "m18-l6", "m18-p2"],
    home: ["P1971", "P0200", "P0133", "P0994", "P0417", "P0127", "P0787", "P0785", "CSES1192", "CSES1193", "CSES1668"] },

  { id: "m19", num: 19, phase: 4, title: "Union-find", label: "Core",
    brief: "Near-constant-time connectivity, placed just before the spanning trees that use it.",
    lessons: [
      { id: "m19-l1", num: "19.1", title: "Disjoint sets from scratch", pattern: "union-find", first: "P0547",
        brief: "Parent arrays, union by size or rank, path compression, the near-constant amortised cost explained without the full proof." },
      { id: "m19-l2", num: "19.2", title: "Connectivity problems", pattern: "union-find", first: "P0684",
        brief: "Provinces (547), redundant connections (684), merging accounts (721), equality equations (990), the smallest string with swaps (1202), and when BFS or DFS is simpler." },
      { id: "m19-l3", num: "19.3", title: "Union-find as a tool", pattern: "union-find", first: "P0778",
        brief: "Processing edges in sorted order (used by Kruskal in M20, and in 778 Swim in Rising Water), counting components as edges arrive, keeping extra data per set." }
    ],
    practice: [
      { id: "m19-p1", title: "Practice: union-find", problems: ["P0721", "RS17"], brief: "Accounts Merge, then the Rail Saathi line-closure problem (a P2 feature)." }
    ],
    sessions: ["m19-l1", "m19-l2", "m19-l3", "m19-p1"],
    home: ["P0547", "P0684", "P0721", "P0778", "RS17"] },

  { id: "m20", num: 20, phase: 4, title: "Ordering, shortest paths and spanning trees", label: "Core",
    brief: "The weighted and directed toolbox, and how to choose within it.",
    lessons: [
      { id: "m20-l1", num: "20.1", title: "Topological order", pattern: "topo-sort", first: "P0207",
        brief: "Kahn's algorithm and DFS finishing order, their proofs, cycle detection, course schedules (207, 210, 1462), recipes (2115), the minimum set of start vertices (1557), and build tools such as Maven and Gradle as real-world examples." },
      { id: "m20-l2", num: "20.2", title: "DP on DAGs", pattern: "topo-sort", first: "P0329",
        brief: "Longest paths and counting paths in topological order, the longest increasing path in a matrix (329) as a DAG in disguise." },
      { id: "m20-l3", num: "20.3", title: "Dijkstra", pattern: "dijkstra", first: "P0743",
        brief: "The greedy invariant and its proof, PriorityQueue with lazy deletion, network delay (743), the path with minimum effort (1631), maximum probability (1514), counting shortest paths (1976), and why negative edges break it." },
      { id: "m20-l4", num: "20.4", title: "Other shortest-path tools", pattern: "zero-one-bfs", first: "P2290",
        brief: "0-1 BFS with a deque (2290, 1368), Bellman–Ford and its k-iterations view (787 again), negative-cycle detection (CSES Cycle Finding), Floyd–Warshall for small n (1334), and a decision table for choosing among them." },
      { id: "m20-l5", num: "20.5", title: "Minimum spanning trees", pattern: "mst", first: "P1584",
        brief: "The cut property, Kruskal with union-find and Prim with a heap (1584), critical and pseudo-critical edges (1489) in \"Go deeper\"." },
      { id: "m20-l6", num: "20.6", title: "Graph modelling practice", pattern: "dijkstra", first: "RS18",
        brief: "Turning statements into graphs (timetables, dependencies, currency conversions, grids with costs), using the Rail Saathi network for original problems." }
    ],
    practice: [
      { id: "m20-p1", title: "Practice: CSES and course schedules", problems: ["CSES1671", "P0210"], brief: "Shortest Routes I (judge-style), then Course Schedule II." },
      { id: "m20-p2", title: "Practice: weighted graphs", problems: ["P1631", "CSES1197", "RS19"], brief: "Minimum effort, negative-cycle finding, and a Rail Saathi routes-with-changes problem; pick two." }
    ],
    checkpoint: { id: "m20-cp", title: "Phase 4 checkpoint", problems: ["RS20", "RS21"],
      brief: "Two timed problems in 45 minutes (one needs graph modelling, one a shortest path) and a written choice, with reasons, of the shortest-path algorithm for five described scenarios (15 minutes)." },
    sessions: ["m20-l1", "m20-l2", "m20-l3", "m20-p1", "m20-l4", "m20-l5", "m20-l6", "m20-p2", "m20-cp"],
    home: ["P0207", "P0210", "P0329", "P0743", "P1631", "P2290", "P1584", "CSES1197", "CSES1671", "RS18", "RS19", "RS20", "RS21"] },

  // ---------------------------------------------------------------- Phase 5
  { id: "m21", num: 21, phase: 5, title: "Greedy algorithms with proofs", label: "Core",
    brief: "Greedy ideas are easy to invent and easy to get wrong; every one needs a proof or a counterexample.",
    lessons: [
      { id: "m21-l1", num: "21.1", title: "When greedy is correct", pattern: "greedy", first: "P0455",
        brief: "The greedy-choice property, exchange arguments, \"greedy stays ahead\", counterexamples (coin change with coins {1, 3, 4}), and the habit of trying to break a greedy idea before coding it." },
      { id: "m21-l2", num: "21.2", title: "Classic greedy problems", pattern: "greedy", first: "P0055",
        brief: "Jump game (55, 45), gas station (134), partition labels (763), assigning cookies (455), two-city scheduling (1029) by an exchange argument, candy with two passes (135), queue reconstruction (406)." },
      { id: "m21-l3", num: "21.3", title: "Greedy with sorting and heaps", pattern: "greedy", first: "P0678",
        brief: "Hand of straights (846), task scheduling revisited (621), merging triplets (1899), patching an array (330), the valid parenthesis string (678) by tracking a range of open counts." }
    ],
    practice: [
      { id: "m21-p1", title: "Practice: greedy with written proofs", problems: ["P0134", "RS22"], brief: "Every solution needs a written proof sketch or a counterexample." }
    ],
    sessions: ["m21-l1", "m21-l2", "m21-l3", "m21-p1"],
    home: ["P0455", "P0055", "P0045", "P0134", "P1029", "P0135", "P0678", "RS22"] },

  { id: "m22", num: 22, phase: 5, title: "Dynamic programming I: the method", label: "Core",
    brief: "DP taught as state design with a fixed method, never as memorised tables.",
    lessons: [
      { id: "m22-l1", num: "22.1", title: "The DP method", pattern: "dp-1d", first: "P0746",
        brief: "From recursion to memoisation to tabulation; the five questions (what the state means in words, the transition, the base cases, the evaluation order, where the answer is), then space reduction and reconstructing the choices; the DP table visualiser in which the learner predicts each cell." },
      { id: "m22-l2", num: "22.2", title: "One-dimensional DP", pattern: "dp-1d", first: "P0198",
        brief: "Climbing stairs (70, 746), house robber (198, 213), decode ways (91), perfect squares (279)." },
      { id: "m22-l3", num: "22.3", title: "Kadane and state machines", pattern: "dp-1d", first: "P0053",
        brief: "The maximum subarray (53) as DP, maximum product (152), circular subarrays (918), and the stock problems (121, 122, 123, 188, 309, 714) as one state machine with holding and not-holding states." },
      { id: "m22-l4", num: "22.4", title: "Knapsack", pattern: "knapsack", first: "P0416",
        brief: "0/1 knapsack (416, 494, 474) versus unbounded knapsack (322, 518), why the loop order decides whether items repeat, counting versus optimising, AtCoder Educational DP Contest D (Knapsack 1) and E (Knapsack 2, the value-indexed variant)." },
      { id: "m22-l5", num: "22.5", title: "Longest increasing subsequence", pattern: "lis", first: "P0300",
        brief: "The O(n²) DP (300), the O(n log n) method with the proof that the tails array stays sorted, counting LIS (673), envelopes (354), string chains (1048)." },
      { id: "m22-l6", num: "22.6", title: "Partition and segmentation DP", pattern: "dp-1d", first: "P0139",
        brief: "Word break (139, 140), weighted job scheduling (1235) with sorting and binary search." },
      { id: "m22-l7", num: "22.7", title: "Grid DP", pattern: "dp-grid", first: "P0064",
        brief: "Unique paths (62, 63), minimum path sum (64), triangle (120), falling paths (931), the maximal square (221), and the dungeon game (174) and why it runs backwards." }
    ],
    practice: [
      { id: "m22-p1", title: "Practice: AtCoder DP A and C in Java", problems: ["ATDPA", "ATDPC"], brief: "Frog 1 and Vacation as judge-style Java programs (Frog 2 is in the extra bank)." },
      { id: "m22-p2", title: "Practice: knapsack", problems: ["P0322", "ATDPD", "ATDPE"], brief: "Coin Change, then Knapsack 1 and Knapsack 2 judge-style: the second needs a different state." },
      { id: "m22-p3", title: "Practice: unnamed DP and greedy", problems: ["RS23", "P0518"], brief: "Unnamed problems mixing DP and greedy; write the state in words before coding." }
    ],
    sessions: ["m22-l1", "m22-l2", "m22-p1", "m22-l3", "m22-l4", "m22-p2", "m22-l5", "m22-l6", "m22-l7", "m22-p3"],
    home: ["P0746", "P0198", "P0091", "P0053", "P0309", "P0416", "P0322", "P0518", "P0300", "P0139", "P1235", "P0064", "P0174", "ATDPA", "ATDPC", "ATDPD", "ATDPE", "RS23"] },

  { id: "m23", num: 23, phase: 5, title: "Dynamic programming II: strings, intervals, trees and bitmasks", label: "Core",
    brief: "Harder state design.",
    lessons: [
      { id: "m23-l1", num: "23.1", title: "Two-string DP", pattern: "dp-string", first: "P1143",
        brief: "The longest common subsequence (1143) and edit distance (72) with reconstruction, the dependency arrows shown in the visualiser." },
      { id: "m23-l2", num: "23.2", title: "Harder string DP", pattern: "dp-string", first: "P0516",
        brief: "Distinct subsequences (115), interleaving strings (97), wildcard and regular-expression matching (44, 10), the longest palindromic subsequence (516)." },
      { id: "m23-l3", num: "23.3", title: "Interval DP", pattern: "dp-interval", first: "P1039",
        brief: "Burst balloons (312) and why \"the last balloon to burst\" is the right state, triangulation (1039), cutting a stick (1547), AtCoder DP Contest N (Slimes), and two-player game DP where each player plays optimally (486, 877)." },
      { id: "m23-l4", num: "23.4", title: "Tree DP and rerooting", pattern: "dp-tree", first: "ATDPP",
        brief: "Returning a small tuple per subtree (337 and 968 revisited), rerooting in \"Go deeper\", AtCoder DP Contest P (Independent Set)." },
      { id: "m23-l5", num: "23.5", title: "Bitmask DP", pattern: "dp-bitmask", first: "P0847",
        brief: "Subsets as integers, visiting all nodes (847), the smallest sufficient team (1125), CSES Hamiltonian Flights in \"Go deeper\"." },
      { id: "m23-l6", num: "23.6", title: "Digit DP and counting", pattern: "dp-digit", first: "P0902",
        brief: "Numbers at most n from a digit set (902), counting digit ones (233), counting modulo 10⁹ + 7 and where overflow hides." },
      { id: "m23-l7", num: "23.7", title: "Choosing and optimising DP", pattern: "dp-optimisation", first: "RS24",
        brief: "Telling DP from greedy and from graph search, monotonic-deque and binary-search optimisations, and a short tour of divide-and-conquer and convex-hull optimisations in \"Go deeper\"." }
    ],
    practice: [
      { id: "m23-p1", title: "Practice: unnamed DP", problems: ["RS25", "P0072"], brief: "Unnamed DP problems where the state must be written in words before any code." }
    ],
    checkpoint: { id: "m23-cp", title: "Phase 5 checkpoint", problems: ["RS26", "RS27"],
      brief: "One DP designed from scratch in 30 minutes (state in words, transition, base cases, order, answer, written before any code), one timed greedy or backtracking problem in 20 minutes, and a recorded two-minute explanation of the DP." },
    sessions: ["m23-l1", "m23-l2", "m23-l3", "m23-l4", "m23-l5", "m23-l6", "m23-l7", "m23-p1", "m23-cp"],
    home: ["P1143", "P0072", "P0516", "P0010", "P1039", "P0312", "P0486", "ATDPP", "P0847", "P0902", "RS24", "RS25", "RS26", "RS27"] },

  // ---------------------------------------------------------------- Phase 6
  { id: "m24", num: 24, phase: 6, title: "Range queries: sparse tables, Fenwick and segment trees",
    label: "High priority for Big Tech and hard online assessments; Good to know otherwise",
    brief: "Static and dynamic range queries, and choosing the simplest structure that answers them.",
    lessons: [
      { id: "m24-l1", num: "24.1", title: "Choosing a structure", pattern: "range-query", first: "CSES1647",
        brief: "Static versus dynamic data, prefix sums for static sums, a sparse table for static minimums, and a decision table for the rest of the module." },
      { id: "m24-l2", num: "24.2", title: "The Fenwick tree", pattern: "range-query", first: "P0315",
        brief: "The lowest set bit, point update and prefix query, why it works, counting smaller elements after self (315) and inversions with coordinate compression." },
      { id: "m24-l3", num: "24.3", title: "The segment tree", pattern: "range-query", first: "P0307",
        brief: "Recursive and iterative versions, range queries and point updates (307), what each node stores and how children merge, segment trees over values (2407)." },
      { id: "m24-l4", num: "24.4", title: "Lazy propagation and offline tricks", pattern: "range-query", first: "CSES1651",
        brief: "Range add with range sum, coordinate compression, sorting queries offline, and CSES Range Queries problems (for example Dynamic Range Sum Queries and Hotel Queries) as stretch practice." }
    ],
    practice: [
      { id: "m24-p1", title: "Practice: range queries", problems: ["CSES1648"], brief: "Dynamic Range Sum Queries, judge-style (327 and 699 are stretch problems in the extra bank)." }
    ],
    sessions: ["m24-l1", "m24-l2", "m24-l3", "m24-l4", "m24-p1"],
    home: ["CSES1647", "P0315", "P0307", "CSES1651", "CSES1648"] },

  { id: "m25", num: 25, phase: 6, title: "Advanced graph topics", label: "Good to know",
    brief: "Tier 3 and 4 graph ideas that top companies and hard assessments occasionally use.",
    lessons: [
      { id: "m25-l1", num: "25.1", title: "Bridges and articulation points", pattern: "bridges", first: "P1192",
        brief: "Discovery times and low-links, critical connections (1192)." },
      { id: "m25-l2", num: "25.2", title: "Strongly connected components", pattern: "scc", first: "CSES1683",
        brief: "Kosaraju's and Tarjan's algorithms, condensation into a DAG, CSES Planets and Kingdoms." },
      { id: "m25-l3", num: "25.3", title: "Euler paths and circuits", pattern: "euler", first: "P0332",
        brief: "Hierholzer's algorithm, reconstructing an itinerary (332)." }
    ],
    practice: [
      { id: "m25-p1", title: "Practice: critical stations", problems: ["RS28"], brief: "One Rail Saathi problem, plus a \"Go deeper\" page on what lies beyond interview scope (maximum flow and bipartite matching in outline) and how to recognise a problem that needs it." }
    ],
    sessions: ["m25-l1", "m25-l2", "m25-l3", "m25-p1"],
    home: ["P1192", "CSES1683", "P0332", "RS28"] },

  { id: "m26", num: 26, phase: 6, title: "Bit tricks, maths, randomisation and string matching", label: "Good to know",
    brief: "Smaller topics that appear in online assessments and as follow-ups.",
    lessons: [
      { id: "m26-l1", num: "26.1", title: "Bit-manipulation problems", pattern: "bits", first: "P0136",
        brief: "Building on 2.2: counting bits (191, 338), single-number variants (136, 137, 260), the missing number (268), adding without + (371), the bitwise AND of a range (201), dividing without / (29)." },
      { id: "m26-l2", num: "26.2", title: "Number theory and geometry essentials", pattern: "number-theory", first: "P0204",
        brief: "gcd and lcm (1979), modular arithmetic rules, fast modular exponentiation (1922), modular inverses with Fermat's little theorem, the sieve of Eratosthenes (204), factorial trailing zeroes (172), nCr modulo a prime; cross products and orientation, and comparing distances without floating-point error." },
      { id: "m26-l3", num: "26.3", title: "String hashing and matching", pattern: "string-matching", first: "P0028",
        brief: "Polynomial rolling hashes (choosing a base and a modulus, collisions, double hashing) with repeated DNA sequences (187); the KMP prefix function (28, 1392, 459); the Z-function; the shortest palindrome (214); binary search plus hashing for the longest duplicate substring (1044)." },
      { id: "m26-l4", num: "26.4", title: "Randomised techniques", pattern: "randomisation", first: "P0380",
        brief: "Reservoir sampling (382, 398), shuffling (384), weighted random choice with prefix sums and binary search (528), rejection sampling (470), and insert, delete and get-random in O(1) (380)." }
    ],
    practice: [
      { id: "m26-p1", title: "Practice: hashing and maths", problems: ["P0187", "RS29"], brief: "Repeated DNA Sequences with a rolling hash, then a Rail Saathi ticket-number problem." }
    ],
    sessions: ["m26-l1", "m26-l2", "m26-l3", "m26-l4", "m26-p1"],
    home: ["P0136", "P0204", "P0028", "P0187", "P0380", "RS29"] },

  { id: "m27", num: 27, phase: 6, title: "Data-structure design problems", label: "High priority",
    brief: "Design questions test whether you can combine structures and keep invariants across operations.",
    lessons: [
      { id: "m27-l1", num: "27.1", title: "Designing with invariants", pattern: "design", first: "P1472",
        brief: "State what each field means and what each operation preserves; LFU cache (460), snapshot array (1146), the product of the last k numbers (1352), browser history (1472), a hash map and hash set from scratch (706, 705)." },
      { id: "m27-l2", num: "27.2", title: "Iterators and streams", pattern: "design", first: "P0284",
        brief: "The peeking iterator (284), the nested list iterator (341), the BST iterator revisited, and how to answer \"make it thread-safe\" briefly (synchronized, ConcurrentHashMap, locks), pointing to the Spring Boot course for concurrency depth." }
    ],
    practice: [
      { id: "m27-p1", title: "Practice: design under interview conditions", problems: ["P0460", "RS30"], brief: "LFU Cache, then the Rail Saathi departure board." }
    ],
    sessions: ["m27-l1", "m27-l2", "m27-p1"],
    home: ["P1472", "P0460", "P0284", "P0341", "RS30"] },

  { id: "m28", num: 28, phase: 6, title: "Interview mode", label: "Core",
    brief: "Turning skill into performance on the day.",
    lessons: [
      { id: "m28-l1", num: "28.1", title: "Speed and selection", pattern: "method", first: "CSES1640",
        brief: "Fast statement-to-pattern triage, when to abandon an approach, writing correct code the first time from templates, tactics for the last ten minutes, and using revision mode in the final week." },
      { id: "m28-l2", num: "28.2", title: "Reading, debugging and extending unfamiliar Java", pattern: "method", first: null,
        brief: "A small multi-file Java project (a Rail Saathi booking module with a test suite) in which the learner finds a bug, adds a feature and then makes it faster, as in the code-comprehension rounds some companies introduced in 2025–2026." },
      { id: "m28-l3", num: "28.3", title: "AI-enabled rounds", pattern: "method", first: null,
        brief: "A simulated, pre-scripted and offline AI assistant inside the same project that gives some correct and some subtly wrong suggestions; the learner plans first, prompts second, verifies everything and logs what the assistant got wrong; the integrity rules for rounds where AI is not allowed." }
    ],
    practice: [],
    assessment: { id: "m28-oa", title: "Final OA simulation", problems: ["RS35", "RS36", "CSES1619"],
      brief: "The final OA simulation under real conditions: a fixed clock, standard input, hidden edge-case and performance tests, partial credit, plain mode." },
    checkpoint: { id: "m28-cp", title: "Final mock interview and readiness review", problems: [],
      brief: "The final mock interview scored on the rubric, plus a readiness review: the pattern mastery map, retention rates, time-to-solve trends and the three skills to keep practising in maintenance mode." },
    sessions: ["m28-l1", "m28-l2", "m28-l3", "m28-oa", "m28-cp"],
    home: ["CSES1640", "CSES1084", "CSES1619", "CSES1633", "CSES1666", "RS31", "RS32", "RS33", "RS34", "RS35", "RS36"] }
];

// The pattern taxonomy. Tier 0 = method and foundations (no interview frequency).
export const patterns = [
  { id: "method", name: "Problem-solving method", tier: 0, family: "foundations" },
  { id: "java", name: "Java for DSA", tier: 0, family: "foundations" },
  { id: "io", name: "Judge-style input and output", tier: 0, family: "foundations" },
  { id: "complexity", name: "Complexity analysis", tier: 0, family: "foundations" },
  { id: "simulation", name: "Simulation", tier: 2, family: "arrays" },
  { id: "recursion", name: "Recursion and induction", tier: 1, family: "recursion" },
  { id: "divide-conquer", name: "Divide and conquer", tier: 2, family: "recursion" },
  { id: "array-inplace", name: "In-place array work", tier: 1, family: "arrays" },
  { id: "hashing", name: "Hashing and counting", tier: 1, family: "arrays" },
  { id: "prefix-sums", name: "Prefix sums and difference arrays", tier: 1, family: "arrays" },
  { id: "matrix", name: "Matrix manipulation", tier: 2, family: "arrays" },
  { id: "two-pointers", name: "Two pointers", tier: 1, family: "arrays" },
  { id: "sliding-window", name: "Sliding windows", tier: 1, family: "arrays" },
  { id: "strings", name: "String building and parsing", tier: 1, family: "arrays" },
  { id: "palindromes", name: "Palindromes", tier: 2, family: "arrays" },
  { id: "sorting", name: "Sorting with comparators", tier: 1, family: "search" },
  { id: "linear-sort", name: "Counting, radix and bucket sorts", tier: 3, family: "search" },
  { id: "quickselect", name: "Quickselect", tier: 2, family: "search" },
  { id: "binary-search", name: "Binary search on an index", tier: 1, family: "search" },
  { id: "binary-search-answer", name: "Binary search on the answer", tier: 1, family: "search" },
  { id: "ordered-map", name: "Ordered maps and sets", tier: 2, family: "search" },
  { id: "linked-list", name: "Linked-list surgery", tier: 1, family: "linear" },
  { id: "fast-slow", name: "Fast and slow pointers", tier: 1, family: "linear" },
  { id: "stack", name: "Stacks", tier: 1, family: "linear" },
  { id: "monotonic-stack", name: "Monotonic stacks", tier: 1, family: "linear" },
  { id: "monotonic-deque", name: "Monotonic deques", tier: 2, family: "linear" },
  { id: "queue", name: "Queues and processing order", tier: 2, family: "linear" },
  { id: "heap", name: "Heaps and top-k", tier: 1, family: "linear" },
  { id: "intervals", name: "Intervals", tier: 1, family: "search" },
  { id: "sweep-line", name: "Sweep lines", tier: 3, family: "search" },
  { id: "design", name: "Data-structure design", tier: 1, family: "linear" },
  { id: "tree-dfs", name: "Tree DFS", tier: 1, family: "trees" },
  { id: "tree-bfs", name: "Tree BFS", tier: 1, family: "trees" },
  { id: "bst", name: "BST invariants", tier: 1, family: "trees" },
  { id: "trie", name: "Tries", tier: 2, family: "trees" },
  { id: "backtracking", name: "Backtracking", tier: 1, family: "backtracking" },
  { id: "graph-traversal", name: "Graph and grid BFS/DFS", tier: 1, family: "graphs" },
  { id: "multi-source-bfs", name: "Multi-source BFS", tier: 2, family: "graphs" },
  { id: "state-bfs", name: "BFS over expanded states", tier: 2, family: "graphs" },
  { id: "union-find", name: "Union-find", tier: 2, family: "graphs" },
  { id: "topo-sort", name: "Topological sort", tier: 2, family: "graphs" },
  { id: "dijkstra", name: "Dijkstra", tier: 2, family: "graphs" },
  { id: "zero-one-bfs", name: "0-1 BFS", tier: 3, family: "graphs" },
  { id: "bellman-ford", name: "Bellman–Ford", tier: 3, family: "graphs" },
  { id: "floyd-warshall", name: "Floyd–Warshall", tier: 3, family: "graphs" },
  { id: "mst", name: "Minimum spanning trees", tier: 3, family: "graphs" },
  { id: "bridges", name: "Bridges and articulation points", tier: 4, family: "graphs" },
  { id: "scc", name: "Strongly connected components", tier: 4, family: "graphs" },
  { id: "euler", name: "Euler paths", tier: 4, family: "graphs" },
  { id: "flows", name: "Flows and matching", tier: 4, family: "graphs" },
  { id: "greedy", name: "Greedy with exchange arguments", tier: 2, family: "greedy" },
  { id: "dp-1d", name: "1-D dynamic programming", tier: 1, family: "dp" },
  { id: "knapsack", name: "Knapsack", tier: 2, family: "dp" },
  { id: "lis", name: "Longest increasing subsequence", tier: 2, family: "dp" },
  { id: "dp-grid", name: "Grid DP", tier: 2, family: "dp" },
  { id: "dp-string", name: "String DP", tier: 2, family: "dp" },
  { id: "dp-interval", name: "Interval and game DP", tier: 3, family: "dp" },
  { id: "dp-tree", name: "Tree DP", tier: 3, family: "dp" },
  { id: "dp-bitmask", name: "Bitmask DP", tier: 3, family: "dp" },
  { id: "dp-digit", name: "Digit DP", tier: 4, family: "dp" },
  { id: "dp-optimisation", name: "DP optimisations", tier: 4, family: "dp" },
  { id: "range-query", name: "Fenwick and segment trees", tier: 3, family: "trees" },
  { id: "bits", name: "Bit manipulation", tier: 2, family: "maths" },
  { id: "number-theory", name: "Number theory and maths", tier: 3, family: "maths" },
  { id: "string-matching", name: "String matching and hashing", tier: 3, family: "maths" },
  { id: "randomisation", name: "Randomisation", tier: 3, family: "maths" },
  { id: "meet-in-middle", name: "Meet in the middle", tier: 3, family: "backtracking" },
  { id: "manacher", name: "Manacher's algorithm", tier: 4, family: "arrays" },
  { id: "suffix", name: "Suffix structures", tier: 4, family: "arrays" },
  { id: "sqrt-decomp", name: "Square-root decomposition", tier: 4, family: "trees" }
];

// Original Rail Saathi problems: briefs for the authors. "kind": method (LeetCode-style
// class and method), design (a class with operations) or stdin (judge-style Main).
export const originals = [
  { id: "RS01", title: "Busiest Coach", module: "m01", use: "diagnostic (easy)", difficulty: "Easy", patterns: ["hashing"], kind: "method",
    brief: "Each booking names the coach number a passenger sits in. Return the coach with the most passengers; break ties by the smaller coach number. Edge cases: one booking, ties, large coach numbers (up to 10⁹, so a counting array does not fit)." },
  { id: "RS02", title: "Repeated PNR", module: "m04", use: "Phase 0 checkpoint (easy-medium)", difficulty: "Medium", patterns: ["hashing", "java"], kind: "method",
    brief: "Given up to 10⁵ PNR numbers (long values up to 10¹⁰) in booking order, return the PNR whose second occurrence comes first, or -1. Traps: long values, boxed Long compared with ==, an O(n²) scan, List.contains in a loop." },
  { id: "RS03", title: "Free Seats in a Block", module: "m05", use: "practice (2-D prefix sums)", difficulty: "Medium", patterns: ["prefix-sums", "matrix"], kind: "method",
    brief: "A coach is an r × c grid of seats (0 free, 1 occupied). Answer q rectangle queries: how many free seats lie in the rectangle (r1, c1)–(r2, c2), inclusive. r, c ≤ 500 and q ≤ 10⁵, so O(1) per query after an O(rc) build." },
  { id: "RS04", title: "Return Journeys", module: "m05", use: "practice (hashing with records)", difficulty: "Medium", patterns: ["hashing"], kind: "method",
    brief: "Journeys are (from, to) station codes in booking order. Count pairs i < j where journey j is the reverse of journey i. n ≤ 10⁵, so the answer can exceed an int (return long); a record as the map key; from = to journeys pair with each other." },
  { id: "RS05", title: "Season Pass Length", module: "m08", use: "practice (binary search on the answer)", difficulty: "Medium", patterns: ["binary-search-answer", "greedy"], kind: "method",
    brief: "Travel days are given sorted (days of the year, duplicates allowed). You may buy at most p passes; each pass covers L consecutive days starting on any day. Return the smallest L that covers every travel day. Greedy check in O(n), binary search on L." },
  { id: "RS06", title: "Longest Calm Stretch", module: "m09", use: "Phase 1 checkpoint (unnamed sliding window)", difficulty: "Medium", patterns: ["sliding-window", "hashing"], kind: "method",
    brief: "A string records the type of each train announced on a platform (letters). Return the length of the longest stretch of consecutive announcements that contains at most k distinct train types. A free original stand-in for a premium problem." },
  { id: "RS07", title: "First Departure After Midnight Wrap", module: "m09", use: "Phase 1 checkpoint (unnamed binary search)", difficulty: "Medium", patterns: ["binary-search"], kind: "method",
    brief: "A day's departures (distinct minutes in [0, 1440)) are listed in circular order starting from some time, so the array is a rotated sorted array. For a query time t return the index of the first departure at or after t (wrapping to the earliest departure of the next day if none). O(log n) per query." },
  { id: "RS08", title: "AC Coaches First", module: "m10", use: "practice (linked lists)", difficulty: "Medium", patterns: ["linked-list"], kind: "method",
    brief: "A train is a singly linked list of coach codes (ListNode values: positive = AC coach, negative = non-AC). Reorder it in place so that all AC coaches come first, keeping the relative order inside each group (a stable partition with two dummy heads). Return the new head." },
  { id: "RS09", title: "Overtaking Trains", module: "m11", use: "practice (monotonic stack)", difficulty: "Medium", patterns: ["monotonic-stack"], kind: "method",
    brief: "Trains depart in index order; arrival[i] is train i's arrival time. For each train return the index of the first later-departing train that arrives strictly earlier (it overtakes), or -1. n ≤ 10⁵: a next-smaller-element scan." },
  { id: "RS10", title: "Waitlist Confirmation Order", module: "m12", use: "practice (heap with tie rules)", difficulty: "Medium", patterns: ["heap", "simulation"], kind: "method",
    brief: "Waitlisted passengers have (id, isSenior, bookingTime). Cancellations arrive at given times and each frees one seat for the best waiting passenger present at that time (seniors first, then earlier booking, then smaller id); passengers join the waitlist at their bookingTime. Return the ids in confirmation order. A P2 feature." },
  { id: "RS11", title: "Minimum Platforms", module: "m13", use: "Phase 2 checkpoint (intervals)", difficulty: "Medium", patterns: ["sweep-line", "intervals"], kind: "method",
    brief: "Given arrival and departure minutes of n trains (a train occupies its platform on the half-open interval [arrival, departure)), return the minimum number of platforms so that no train waits. A P2 feature; a free stand-in for the premium Meeting Rooms II." },
  { id: "RS12", title: "Siding Exit Order", module: "m13", use: "Phase 2 checkpoint (stack simulation)", difficulty: "Medium", patterns: ["stack", "simulation"], kind: "method",
    brief: "Coaches enter a dead-end siding in a given order and can only leave from the open end (last in, first out). Given the entry order and a requested exit order (both permutations), return whether the exit order is achievable if coaches can leave at any time." },
  { id: "RS13", title: "Nearest Free Seat", module: "m15", use: "lesson 15.3 first problem (ordered sets)", difficulty: "Medium", patterns: ["ordered-map", "design"], kind: "design",
    brief: "Design SeatMap(int n) for seats 1..n with book(s) → boolean, cancel(s) → boolean and nearestFree(s) → the free seat closest to s (ties to the smaller number; -1 if none). Up to 10⁵ operations: a TreeSet of free seats with floor and ceiling." },
  { id: "RS14", title: "Station Autocomplete", module: "m16", use: "practice (trie design, a P2 feature)", difficulty: "Medium", patterns: ["trie", "design"], kind: "design",
    brief: "Design StationIndex(String[] names) with addStation(name) and suggest(prefix) → up to three station names with that prefix in lexicographic order (lower-case letters and spaces). Names may repeat; store each once." },
  { id: "RS15", title: "Zones Above Their Subtree", module: "m17", use: "Phase 3 checkpoint (tree recursion)", difficulty: "Medium", patterns: ["tree-dfs"], kind: "method",
    brief: "The railway's zones form a binary tree (TreeNode values = daily revenue, may be negative). Count the zones whose revenue is strictly greater than every zone in their subtree below them (leaves count). Return-value design: what must each call return?" },
  { id: "RS16", title: "Coupon Combinations", module: "m17", use: "Phase 3 checkpoint (backtracking)", difficulty: "Medium", patterns: ["backtracking"], kind: "method",
    brief: "Given coupon values (with duplicates) and a fare, list every distinct combination of coupons (each used at most once) that sums exactly to the fare, each combination in non-decreasing order. Sorting plus the skip rule." },
  { id: "RS17", title: "Line Closures", module: "m19", use: "practice (offline reverse union-find, a P2 feature)", difficulty: "Hard", patterns: ["union-find"], kind: "method",
    brief: "n stations and m track segments. Segments close one by one in a given order (each closes once). Return, after each closure, how many connected groups of stations exist. Process in reverse: add segments back with union-find." },
  { id: "RS18", title: "Cheapest Route with Transfer Fee", module: "m20", use: "lesson 20.6 first problem (graph modelling)", difficulty: "Hard", patterns: ["dijkstra", "state-bfs"], kind: "method",
    brief: "Each train line is a list of stations with a fare per hop; boarding a different line at a station costs a fixed transfer fee (the first boarding is free). Return the minimum cost from s to t, or -1. Model states as (station, line) or split each station into nodes." },
  { id: "RS19", title: "Fewest Changes", module: "m20", use: "practice (BFS over lines, a P2 feature)", difficulty: "Medium", patterns: ["state-bfs", "graph-traversal"], kind: "method",
    brief: "Given train lines as lists of stations, return the minimum number of trains you must board to get from s to t (s = t needs 0), or -1. BFS over lines rather than stations." },
  { id: "RS20", title: "Crew Depots", module: "m20", use: "Phase 4 checkpoint (graph modelling, judge-style)", difficulty: "Medium", patterns: ["union-find", "graph-traversal"], kind: "stdin",
    brief: "Standard input: n trains, each listing the stations it stops at. Two trains share a crew group if they stop at a common station, directly or through a chain of trains. Print the number of crew groups and the size of the largest. The graph is implicit: model it before searching." },
  { id: "RS21", title: "Earliest Arrival", module: "m20", use: "Phase 4 checkpoint (shortest path, judge-style)", difficulty: "Hard", patterns: ["dijkstra"], kind: "stdin",
    brief: "Standard input: a timetable of direct services (from, to, departure minute, arrival minute) and a start station and time. Print the earliest arrival minute at the target, or -1. You can wait at stations but cannot board a service that has already departed. Dijkstra on arrival time." },
  { id: "RS22", title: "Fewest Water Stops", module: "m21", use: "practice (greedy with a proof)", difficulty: "Medium", patterns: ["greedy"], kind: "method",
    brief: "A train must travel distance D; its water tank lasts R km when full. Stations with water are at sorted positions. Return the fewest refills to reach D, or -1. Greedy: always drive to the farthest reachable station; prove it with \"greedy stays ahead\"." },
  { id: "RS23", title: "Cheapest Pass Plan", module: "m22", use: "practice (unnamed DP)", difficulty: "Medium", patterns: ["dp-1d"], kind: "method",
    brief: "Sorted travel days in a year and k pass types (durations[i] days for costs[i] rupees). Return the minimum total cost to cover every travel day. A greedy \"buy the longest pass\" fails: show a counterexample." },
  { id: "RS24", title: "Cheapest Hops", module: "m23", use: "lesson 23.7 first problem (choosing and optimising DP)", difficulty: "Medium", patterns: ["dp-optimisation", "monotonic-deque"], kind: "method",
    brief: "Stations 0..n−1 have halt fees (may be negative, meaning a rebate). From station i you may hop to any of i+1..i+k. Start at 0, end at n−1, pay the fee of every station you stop at (including both ends). Minimise the total. n, k ≤ 10⁵: DP with a monotonic deque in O(n)." },
  { id: "RS25", title: "Timetable Alignment", module: "m23", use: "practice (unnamed string DP)", difficulty: "Medium", patterns: ["dp-string"], kind: "method",
    brief: "Two timetables list station codes in stopping order. Return the minimum number of stop insertions and deletions that turn the first into the second (no substitutions). Recognise it as LCS: n + m − 2·LCS." },
  { id: "RS26", title: "Express Stops", module: "m23", use: "Phase 5 checkpoint (DP from scratch)", difficulty: "Hard", patterns: ["dp-1d", "dp-optimisation"], kind: "method",
    brief: "Stations 0..n−1 with demand values. An express must stop at 0 and n−1, at most m stops in total, and consecutive stops at most d stations apart. Maximise the total demand served at the stops (or -1 if impossible). n ≤ 300, m ≤ n." },
  { id: "RS27", title: "Crew Pairs", module: "m23", use: "Phase 5 checkpoint (timed greedy)", difficulty: "Medium", patterns: ["greedy", "two-pointers"], kind: "method",
    brief: "Crew members have experience values. A pair may work a night shift if their combined experience is at least X. Each member joins at most one pair. Return the maximum number of pairs. Sort plus two pointers, with an exchange argument." },
  { id: "RS28", title: "Critical Junctions", module: "m25", use: "practice (articulation points)", difficulty: "Hard", patterns: ["bridges"], kind: "method",
    brief: "Stations and track segments form an undirected graph (possibly disconnected). Return, in increasing order, every station whose closure would increase the number of connected groups (an articulation point)." },
  { id: "RS29", title: "Ticket Number Generator", module: "m26", use: "practice (maths and cycle detection)", difficulty: "Medium", patterns: ["number-theory", "fast-slow"], kind: "method",
    brief: "Ticket numbers follow x(k+1) = (a·x(k) + b) mod m from x(0) = s, with m ≤ 10⁹. Return [the index of the first repeated value, the cycle length]. Products fit in a long; Floyd's or Brent's cycle detection uses O(1) memory." },
  { id: "RS30", title: "Departure Board", module: "m27", use: "practice (design with invariants)", difficulty: "Medium", patterns: ["design", "ordered-map"], kind: "design",
    brief: "Design DepartureBoard with addTrain(id, minute), delay(id, minutes), depart(id) and nextK(k) → the ids of the k earliest pending trains (ties by smaller id). A HashMap from id to minute plus a TreeSet of (minute, id) pairs, kept in step on every operation." },
  { id: "RS31", title: "Ticket Window Queue", module: "m28", use: "OA pool (task 1, judge-style)", difficulty: "Easy", patterns: ["queue", "simulation"], kind: "stdin",
    brief: "Standard input: passengers in a queue want t[i] tickets; the clerk issues one ticket per minute, then the passenger rejoins the back if they still need more. Print the minute at which each passenger finishes." },
  { id: "RS32", title: "Coach Parity", module: "m28", use: "OA pool (task 1–2, judge-style)", difficulty: "Easy", patterns: ["hashing"], kind: "stdin",
    brief: "Standard input: n coach weights. Print the number of pairs i < j whose weights sum to an even number, and the number whose sum is divisible by 3 (counting by remainder; the answers need a long)." },
  { id: "RS33", title: "Peak Hour", module: "m28", use: "OA pool (task 2–3, judge-style)", difficulty: "Medium", patterns: ["prefix-sums", "sweep-line"], kind: "stdin",
    brief: "Standard input: n passengers, each present on a platform from minute a to minute b inclusive. Print the busiest minute (smallest if tied) and its count, using a difference array over minutes (up to 10⁶) or a sweep over sorted events." },
  { id: "RS34", title: "Freight Loading", module: "m28", use: "OA pool (task 3, judge-style)", difficulty: "Medium", patterns: ["binary-search-answer", "greedy"], kind: "stdin",
    brief: "Standard input: n parcels in a fixed order and w wagons. Each wagon takes a contiguous run of parcels. Print the smallest wagon capacity that lets all parcels be loaded in order. Binary search on the capacity with a greedy check; sums need a long." },
  { id: "RS35", title: "Signal Grid", module: "m28", use: "final OA (judge-style, held back)", difficulty: "Hard", patterns: ["state-bfs"], kind: "stdin",
    brief: "Standard input: a grid of track cells with walls, signal keys a–f and gates A–F. Print the fewest moves from S to E, where a gate can be passed only after its key has been collected; -1 if impossible. BFS over (cell, keys mask)." },
  { id: "RS36", title: "Fare War", module: "m28", use: "final OA (judge-style, held back)", difficulty: "Hard", patterns: ["dp-interval"], kind: "stdin",
    brief: "Standard input: a row of n ticket bundles with values. Two operators alternately take a bundle from either end; both play optimally. Print the first operator's total minus the second's. Interval game DP, O(n²) with n ≤ 3000 and long values." }
];

// Weekly session rotation after the midpoint of the module sessions.
export const weeklyRotation = ["mock", "oa", "mock", "mixed"];
export const paces = {
  light: { label: "Light", perWeek: 6, days: { mon: 1, tue: 0, wed: 1, thu: 0, fri: 1, sat: 2, sun: 1 } },
  standard: { label: "Standard", perWeek: 8, days: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 1 } },
  intensive: { label: "Intensive", perWeek: 12, days: { mon: 2, tue: 2, wed: 2, thu: 1, fri: 1, sat: 2, sun: 2 } }
};
