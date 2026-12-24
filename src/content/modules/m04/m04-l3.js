// Lesson 4.3 · Recursion trees and a first look at memoisation. Counting calls, overlapping
// subproblems, memoisation on Fibonacci-like recurrences and grid paths (grid-paths engine), why
// memoised recursion and tabulation take the same time, and where their space use differs.

// fib(5): [id, parent, label, x, level, kind] with kind "c" computed, "m" memo hit, "s" skipped.
const T5 = [
  ["A", null, "fib(5)", 346, 0, "c"], ["B", "A", "fib(4)", 207, 1, "c"], ["C", "A", "fib(3)", 486, 1, "m"],
  ["D", "B", "fib(3)", 126, 2, "c"], ["E", "B", "fib(2)", 288, 2, "m"], ["L", "C", "fib(2)", 432, 2, "s"], ["M", "C", "fib(1)", 540, 2, "s"],
  ["F", "D", "fib(2)", 72, 3, "c"], ["G", "D", "fib(1)", 180, 3, "c"], ["J", "E", "fib(1)", 252, 3, "s"], ["K", "E", "fib(0)", 324, 3, "s"],
  ["N", "L", "fib(1)", 396, 3, "s"], ["O", "L", "fib(0)", 468, 3, "s"],
  ["H", "F", "fib(1)", 36, 4, "c"], ["I", "F", "fib(0)", 108, 4, "c"]
];
const byId = Object.fromEntries(T5.map(n => [n[0], n]));
const ty = lv => 16 + lv * 50;
const cls = k => (k === "c" ? "c-box" : k === "m" ? "c-hl" : "c-mute");
const F = [1, 2, 3, 5, 8, 13];

export default {
  id: "m04-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m04-l2", "m03-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Draw every call of a recursion as a box and every call it makes as a box below it: that is the recursion tree, and its size is the running time. In many recursions the same smaller problem appears again and again in that tree. If you store each answer the first time you compute it, every repeat becomes a quick lookup, and the cost drops from the size of the tree to the number of different subproblems. This is memoisation. Filling the same answers into a table from the smallest upwards takes the same time and needs no call stack.</p>`,
  analogy: {
    text: `<p>A Rail Saathi enquiry clerk is asked all morning for the number of ways to reach Ahmedabad from various stations. The first time she works out the answer for Vadodara, she writes it on the whiteboard behind her. When a later question needs Vadodara again, she reads the board instead of working through every route from Vadodara once more. By noon each station's answer has been worked out once.</p>`,
    limit: `<p>The board only works because the answer for a station depends on nothing but the station. If it also depended on the passenger's class or the travel date, an entry written under "Vadodara" alone would be handed to the wrong passengers: a memo is only correct when its key holds everything the answer depends on.</p>`
  },
  how: `<p><b>The recursion tree.</b> Each node is one call, labelled with its arguments; its children are the calls it makes. The total work is the sum of the work done in every node, so counting nodes is counting time. The height of the tree is the depth of the call stack (lesson 4.1).</p>
<p><b>Counting calls.</b> Plain Fibonacci, <code>fib(n) = fib(n − 1) + fib(n − 2)</code> with base cases 0 and 1, makes C(n) = 1 + C(n − 1) + C(n − 2) calls, which is 2·F(n + 1) − 1: 25 calls for fib(6) and 2 692 537 for fib(30), growing by a factor of about 1.6 per step (lesson 3.3). For grid paths, where <code>paths(r, c) = paths(r − 1, c) + paths(r, c − 1)</code> and every cell in row 0 or column 0 returns 1, there is a neater count: every leaf of the tree returns 1, every other call returns the sum of its two children, so the root's answer P equals the number of leaves, and a tree in which every inner node has two children has 2·P − 1 nodes. A 17 × 18 grid has P = 1 166 803 110 paths, so the plain recursion makes 2 333 606 219 calls.</p>
<p><b>Overlapping subproblems.</b> The tree is huge, but its labels repeat. fib(n) has only n + 1 different arguments, 0 to n, yet exponentially many nodes: fib(n − 2) is computed inside fib(n − 1) and then again directly. A grid of m × n cells has only m·n different arguments, yet the cell diagonally up and to the left of (r, c) is reached both from above and from the left. When a tree has far fewer distinct labels than nodes, the recursion is doing the same work many times.</p>
<p><b>Memoisation.</b> Keep a table indexed by the arguments, the <i>memo</i>. A call first handles its base cases, then looks in the memo: if the answer is there, it returns it at once; otherwise it computes the answer through its recursive calls, stores it, and returns it. The "not computed yet" marker must never be a real answer: <code>-1</code> for Fibonacci, because fib(0) = 0, while 0 works for path counts that are always at least 1. Use an array when the arguments are small integers, and a <code>HashMap</code> with a <code>record</code> key when the state has several fields, is sparse, or can be negative. Memoisation is only correct when the answer depends on nothing but the key: no hidden fields, no "path so far".</p>
<p><b>What it costs.</b> Each distinct state is computed once; every other call returns in O(1). So the time is <b>number of states × work per state</b>, counting a state's calls as O(1) each. Fibonacci has n + 1 states with O(1) work: O(n). A grid has m·n states with O(1) work: O(m·n). With the memo, fib(6) makes 11 calls instead of 25, and fib(30) makes 59 instead of 2 692 537 (the seat-pattern recursion in the worked example has the same calls).</p>
<p><b>Tabulation: the same answers in a fixed order.</b> Instead of starting from the top and recursing, fill an array from the smallest states upwards, in an order in which every state's dependencies are already filled: <code>dp[i] = dp[i − 1] + dp[i − 2]</code> for i = 2, 3, …, n, or a grid row by row, left to right. This is the bottom-up form of dynamic programming (M22).</p>
<p><b>Same time, different space.</b> Both forms compute every state once and read the same dependencies for it, so their running time is the same, O(states × transitions). Their memory differs in three ways. The memoised recursion also needs the call stack, as deep as the longest chain of dependencies (n frames for Fibonacci, up to m + n − 1 for a grid), and a chain of 10⁵ calls overflows Java's default stack. The table needs no frames, and because its order is fixed, it can often forget old values: Fibonacci needs only the last two (O(1) space), and a grid only the previous row (O(n)). On the other hand, the recursion computes only the states its first call actually reaches, which can be far fewer than a table that fills everything.</p>`,
  diagrams: [
    {
      id: "fib5-tree", title: "fib(5): fifteen calls without a memo, nine with one",
      alt: "The recursion tree of fib(5) with fifteen calls. fib(5) calls fib(4) and fib(3). fib(4) calls fib(3) and fib(2). The left fib(3) calls fib(2) and fib(1), and that fib(2) calls fib(1) and fib(0). These calls, together with fib(5) and fib(4), are computed. With a memo, the second fib(2), under fib(4), and the second fib(3), under fib(5), are highlighted as memo hits: they return at once, because their values were stored when the first fib(2) and the first fib(3) finished. The six calls below them, shown faded, never happen. Without the memo, all fifteen calls run; with it, nine.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
${T5.filter(n => n[1]).map(n => { const p = byId[n[1]]; return `<line class="${n[5] === "s" ? "ln-dash" : "ln"}" x1="${p[3]}" y1="${ty(p[4]) + 26}" x2="${n[3]}" y2="${ty(n[4])}"/>`; }).join("")}
${T5.map(n => `<rect class="${cls(n[5])}" x="${n[3] - 30}" y="${ty(n[4])}" width="60" height="26" rx="6"/><text class="${n[5] === "s" ? "t-s" : "t"}" x="${n[3]}" y="${ty(n[4]) + 18}" text-anchor="middle">${n[2]}</text>`).join("")}
<rect class="c-box" x="300" y="214" width="16" height="14" rx="3"/><text class="t-s" x="322" y="226">computed</text>
<rect class="c-hl" x="390" y="214" width="16" height="14" rx="3"/><text class="t-s" x="412" y="226">memo hit</text>
<rect class="c-mute" x="480" y="214" width="16" height="14" rx="3"/><text class="t-s" x="502" y="226">never called</text>
</svg>`
    },
    {
      id: "two-orders", title: "The same answers in two orders, and the memory each needs",
      alt: "Two panels for the seat-pattern recurrence f(i) = f(i − 1) + f(i − 2) with f(0) = 1 and f(1) = 2. Left panel, top-down: at its deepest moment the memoised recursion has frames for f(5), f(4), f(3), f(2) and f(1) on the call stack, each waiting, plus a memo with one slot per state. Right panel, bottom-up: a table dp[0..5] holding 1, 2, 3, 5, 8 and 13, filled left to right; arrows show that dp[4] = 8 is read from dp[3] = 5 and dp[2] = 3, which are already filled. No frames are needed, and since each step reads only the last two values, two variables can replace the table.",
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="20">top-down: memoised recursion</text>
${[5, 4, 3, 2, 1].map((v, k) => `<rect class="${k === 4 ? "c-hl" : "c-box"}" x="10" y="${32 + k * 34}" width="200" height="28" rx="6"/><text class="t" x="22" y="${51 + k * 34}">f(${v})</text><text class="t-s" x="80" y="${51 + k * 34}">${k === 4 ? "running: a base case" : "waiting for f(" + (v - 1) + ")"}</text>`).join("")}
<text class="t-s" x="10" y="218">up to n frames on the stack,</text>
<text class="t-s" x="10" y="234">plus a memo with one slot per state</text>
<text class="t t-b" x="260" y="20">bottom-up: a table, filled left to right</text>
${F.map((v, i) => `<rect class="${i === 4 ? "c-hl" : i === 2 || i === 3 ? "c-alt" : "c-box"}" x="${260 + i * 56}" y="60" width="50" height="34" rx="6"/><text class="t" x="${285 + i * 56}" y="82" text-anchor="middle">${v}</text><text class="t-s" x="${285 + i * 56}" y="112" text-anchor="middle">dp[${i}]</text>`).join("")}
<path class="ar" d="M 453 58 C 466 42, 494 42, 504 58"/>
<path class="ar" d="M 397 58 C 420 22, 492 22, 512 58"/>
<text class="t-s" x="260" y="140">dp[4] = dp[3] + dp[2] = 5 + 3 = 8: both are already filled</text>
<text class="t-s" x="260" y="164">no frames at all; the same O(n) time</text>
<text class="t-s" x="260" y="188">each step reads only the last two values,</text>
<text class="t-s" x="260" y="204">so two variables can replace the table: O(1) space</text>
</svg>`
    }
  ],
  example: {
    title: "Counting booking patterns four ways, then where the memoised version runs out of stack",
    tabs: [
      { label: "SeatPatterns.java", file: "practice/examples/m04-l3/SeatPatterns.java",
        output: "plain recursion: f(30) = 2178309 in 2692537 calls\nmemoised:        f(30) = 2178309 in 59 calls\ntable:           f(30) = 2178309\ntwo variables:   f(30) = 2178309\ntwo variables:   f(90) = 7540113804746346429\n" },
      { label: "MemoDepth.java", file: "practice/examples/m04-l3/MemoDepth.java",
        output: "memoised recursion, n = 100000: StackOverflowError\nbottom-up table,    n = 100000: 879053727 (mod 10^9 + 7)\n" }
    ],
    note: `<p>A row of n seats is sold so that no two neighbours are both booked. Look at seat n: either it is empty, and the rest is any valid pattern of n − 1 seats, or it is booked, seat n − 1 must be empty, and the rest is a pattern of n − 2 seats. So f(n) = f(n − 1) + f(n − 2), with f(0) = 1 (the empty row) and f(1) = 2. The plain recursion makes 2 692 537 calls for n = 30; the memo cuts that to 59, because each of the states 2 to 30 is computed once and makes two calls. The table and the two-variable loop give the same answer with no recursion. In the second program the memoised recursion is 100 000 frames deep and overflows the stack, while the table finishes. Counts grow like 1.6ⁿ, so f(90) still fits in a <code>long</code> but larger n needs a modulus, as in the second program.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>How many calls does plain <code>fib(6)</code> make, counting the first call? (Base cases: n ≤ 1.)</p>`,
      answer: "25", accept: ["25", "twenty-five"],
      explain: `<p>C(n) = 1 + C(n − 1) + C(n − 2) with C(0) = C(1) = 1 gives 1, 1, 3, 5, 9, 15, 25. With the memo the same call makes 11 calls: one for fib(6) and two for each of the five states 6 down to 2 that it computes. Both counts come from a real run.</p>` },
    { type: "choose", q: `<p>For f(i) = f(i − 1) + f(i − 2) with n up to 10⁵, you compare a memoised recursion with a bottom-up table. Which statement is true?</p>`,
      options: [
        { t: "Both take O(n) time; the recursion also needs up to n stack frames, and the table can be reduced to two variables", ok: true, why: "Each of the n + 1 states is computed once in both. Only the recursion keeps a chain of waiting frames, about 10⁵ deep here, which overflows Java's default stack." },
        { t: "The table is faster: O(n) against O(n log n) for the memoised recursion", ok: false, why: "Memo lookups in an array are O(1), so the recursion is also O(n). The difference is in memory and constant factors, not in the order of growth." },
        { t: "The memoised recursion uses less memory, because it only stores the states it reaches", ok: false, why: "Here it reaches every state, so it stores the same n + 1 values and needs the frames on top." },
        { t: "Both are still exponential, because each state calls two others", ok: false, why: "Only the first call for a state recurses; every later call is a lookup. Two calls per computed state means at most 2n + 1 calls in all." }
      ] },
    { type: "fixbug", q: `<p>This table returns 0 for every n ≥ 2 instead of the number of seat patterns. Fix the loop line.</p>`,
      code: "static long patterns(int n) {              // n >= 1\n    long[] dp = new long[n + 1];\n    dp[0] = 1;\n    dp[1] = 2;\n    for (int i = 2; i < n; i++) dp[i] = dp[i - 1] + dp[i - 2];\n    return dp[n];\n}",
      answer: "for (int i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];",
      accept: ["for (int i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];", "for (int i = 2; i < n + 1; i++) dp[i] = dp[i - 1] + dp[i - 2];"],
      explain: `<p>The answer lives in <code>dp[n]</code>, but the loop stops at n − 1, so <code>dp[n]</code> keeps Java's default 0. The loop invariant, "after the iteration for i, dp[0..i] is filled", must reach i = n. With <code>i &lt;= n</code>, patterns(5) returns 13; the buggy version returns 0 (both were run).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m04-l3/CountCalls.java", run: true, output: "plain fib(6): 25 calls\nmemoised fib(6): 11 calls\n" },
    { file: "practice/examples/m04-l3/TableBug.java", run: true, output: "buggy patterns(5) = 0\nfixed patterns(5) = 13\n" },
    { file: "practice/examples/m04-l3/MemoMap.java", run: true, output: "HashMap.computeIfAbsent: ConcurrentModificationException\nConcurrentHashMap.computeIfAbsent: IllegalStateException (Recursive update)\nget, compute, put: 2178309\n" }
  ],
  mistakes: [
    { mistake: `<p>Writing the answer into the memo but never checking the memo before recursing, or checking it only after the recursive calls.</p>`, fix: `<p>The order inside the method is fixed: base cases, then the memo lookup, then the recursive calls, then store and return. A memo that is never read leaves the time exponential.</p>` },
    { mistake: `<p>Using 0 as "not computed yet" when 0 can be a real answer, for example the number of paths into a blocked cell.</p>`, fix: `<p>Fill the memo with -1 (<code>Arrays.fill</code>), use a <code>Long</code> array where <code>null</code> means unknown, or keep a separate <code>boolean[] done</code>.</p>` },
    { mistake: `<p>Keying the memo by part of the state, such as the index alone when the answer also depends on a running sum.</p>`, fix: `<p>List everything the call's answer depends on. All of it goes into the key: a 2-D array, or a <code>record</code> key in a <code>HashMap</code>.</p>` },
    { mistake: `<p>Memoising with <code>map.computeIfAbsent(n, k -&gt; f(k - 1) + f(k - 2))</code>, where the mapping function adds entries to the same map.</p>`, fix: `<p>In our run on Java 21, <code>HashMap</code> threw <code>ConcurrentModificationException</code> and <code>ConcurrentHashMap</code> threw <code>IllegalStateException: Recursive update</code>. Use get, compute, then put.</p>` },
    { mistake: `<p>Assuming that memoisation fixes everything: running a memoised recursion 10⁵ calls deep, or letting counts that grow like 1.6ⁿ overflow a <code>long</code>.</p>`, fix: `<p>Deep chains need the bottom-up table. Exponentially growing counts need a modulus (or <code>BigInteger</code>) when the problem says so; f(90) still fits in a <code>long</code>, but F(93) does not.</p>` }
  ],
  production: `<p>Memoisation is caching, and every cache in production follows its rules. Caffeine or Guava <code>LoadingCache</code>, and Spring's <code>@Cacheable</code>, store a method's result under a key built from its arguments, and the classic production bug is the incomplete key: a price cached by product id alone, when it also depends on the customer's region or currency, serves one region's price to everyone. Build tools are memoisation on a large scale: Gradle's build cache and Bazel's action cache key each task's output by a hash of all its declared inputs, and an undeclared input (an environment variable, a file the task reads silently) produces stale outputs for exactly the same reason. Tabulation appears wherever results are computed in dependency order: a spreadsheet recalculates cells in an order in which every cell's inputs are ready, and a build tool runs tasks in a topological order (M20). The trade-off you meet in this lesson is the same one at scale: a lazy cache computes only what is asked for, while a precomputed table pays for everything up front but answers without recursion or misses.</p>`,
  deeper: `<p><b>States times transitions.</b> The general cost of a memoised recursion or a table is (number of distinct states) × (work per state), where the work per state includes reading its dependencies, its transitions. A state with k choices costs O(k). This is the rule you met in lesson 3.3, and M22 uses it for every DP.</p>
<p><b>The two orders are two traversals of one graph.</b> Draw each state as a vertex with arrows to the states it depends on: Fibonacci is a chain, grid paths a grid with arrows up and left. Memoised recursion explores this graph depth-first from the answer and fills states as their calls finish (a post-order). Tabulation fills them in a topological order chosen in advance. Any order works as long as each state comes after its dependencies; a cycle in the graph means the recursion would never finish and there is no valid table order.</p>
<p><b>When memoisation is valid.</b> The function must be pure: its result depends only on its arguments, and calling it has no side effects that matter. A method that reads a field changed elsewhere, or a random number, cannot be memoised. Backtracking that tracks a visited set or a path so far is not memoisable on the index alone, because the set is part of the state; for small n the set can become a bitmask in the key (bitmask DP, M23).</p>
<p><b>Array or map.</b> A <code>long[]</code> memo costs 8 bytes per state and an O(1) index. A <code>HashMap&lt;State, Long&gt;</code> costs an entry object, a key object and a boxed value per state (dozens of bytes) and O(1) expected per operation, but it handles sparse, large or negative keys, and a <code>record</code> key gets <code>equals</code> and <code>hashCode</code> for free.</p>
<p><b>Closed forms.</b> Some counts have a formula: the number of grid paths is a binomial coefficient, and Fibonacci numbers can be computed with O(log n) matrix multiplications (lesson 4.4). Interviewers usually want the recursion and the memo first, then accept the formula as a follow-up.</p>`,
  interview: {
    answer: `<p>"I'd start from the plain recursion, because it's easy to prove: I define what a call returns and split on the last choice. Then I look at its recursion tree. If the same arguments come back in many places, the subproblems overlap, and the tree is exponential while the number of distinct states is small. So I memoise: base cases first, then look the state up, otherwise compute it, store it, and return it. Each state is computed once, so the cost is the number of states times the work per state, for example O(n) for a one-dimensional recurrence or O(m times n) for a grid. The key must contain everything the answer depends on, and the 'not computed' marker can't be a real answer, so I fill a long array with minus one or use a HashMap with a record key. If the depth could reach ten to the five, I'd switch to a bottom-up table. It's the same time, because it computes the same states with the same transitions, but it needs no call stack, and I can often keep just the last row or the last two values."</p>`,
    followups: [
      { q: "Top-down or bottom-up: which would you choose?", a: "Bottom-up when the order of the states is easy to write, the depth would be large, or I want to keep only a row or two values. Top-down when only a few of the states are reachable, when the order is awkward, or when I want the shortest correct code first. Both have the same time complexity." },
      { q: "How do you know a function can be memoised?", a: "Its result must depend only on its arguments, with no hidden state or side effects, and the same arguments must recur in its recursion tree. The memo key must include every argument the result depends on." }
    ]
  },
  recall: {
    line: "Draw the recursion tree; if labels repeat, memoise (base cases, lookup, compute, store) or fill a table bottom-up: the same time, states × transitions, but only the recursion needs the stack.",
    cards: [
      { front: "Which cue in a recursion says 'memoise'?", back: "Its recursion tree repeats the same arguments (overlapping subproblems): exponentially many calls but only polynomially many distinct states, such as n + 1 values of i or m·n cells." },
      { front: "Invariant of a memo table?", back: "memo[state] is either the 'not computed' marker or exactly the answer for that state; each state is computed at most once. The marker must never be a real answer, and the key must hold the whole state." },
      { front: "Time and space of memoised recursion against a bottom-up table?", back: "Same time: O(states × transitions). Both store the states; only the recursion adds stack frames as deep as the longest dependency chain, and only the table can easily keep just the last row or two values." },
      { front: "How many calls does the plain grid-paths recursion make when the answer is P?", back: "2P − 1: each leaf returns 1, so there are P leaves, and every inner call has exactly two children." },
      { front: "Java pitfall when memoising with a map?", back: "map.computeIfAbsent with a mapping function that recurses into the same map throws: ConcurrentModificationException for HashMap, IllegalStateException (Recursive update) for ConcurrentHashMap. Use get, compute, put." }
    ]
  },
  references: [
    { title: "Jeff Erickson, Algorithms, chapter 3: Dynamic Programming (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/03-dynprog.pdf" },
    { title: "USACO Guide: Introduction to Dynamic Programming", url: "https://usaco.guide/gold/intro-dp" },
    { title: "Java SE 21 API: HashMap.computeIfAbsent (the mapping function should not modify the map)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html#computeIfAbsent(K,java.util.function.Function)" }
  ],
  quick: [
    { type: "single", q: "The plain recursion for grid paths returns 1 for every cell in row 0 or column 0 and otherwise adds its two calls. If the answer is P, how many calls does it make?",
      options: [
        { t: "2P − 1", ok: true, why: "Each leaf contributes exactly 1 to the answer, so there are P leaves, and a tree whose inner nodes all have two children has 2P − 1 nodes." },
        { t: "m · n, one per cell", ok: false, why: "That is the number of distinct states, which is what the memoised version computes; the plain recursion visits cells many times." },
        { t: "2^(m + n)", ok: false, why: "A rough upper bound, not the count; the exact count follows from the leaves." },
        { t: "P", ok: false, why: "P counts only the leaves; the inner calls come on top." }
      ] },
    { type: "short", q: "A memoised recursion has m·n distinct states and does O(1) work per state besides its calls. What is its time complexity?",
      answers: ["O(mn)", "O(m*n)", "O(m n)", "O(m·n)", "O(m x n)", "mn"], why: "Each state is computed once with O(1) work, and every other call is an O(1) lookup, so the total is proportional to the number of states." },
    { type: "single", q: "Which of these computes f(i) = f(i − 1) + f(i − 2) for n = 10⁵ in Java without running out of memory or stack?",
      options: [
        { t: "A loop that keeps the last two values in two variables", ok: true, why: "O(n) time, O(1) space and no recursion at all." },
        { t: "A memoised recursion with a long[] memo", ok: false, why: "The time is fine, but the chain of waiting calls is 10⁵ frames deep and overflows the default stack, as the MemoDepth run shows." },
        { t: "The plain recursion, because each call is O(1)", ok: false, why: "It makes about 1.6ⁿ calls: hopeless long before n = 10⁵." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"How many ways\", \"how many paths\", \"the minimum cost to reach\", with a state described by one or two small integers",
      "A correct plain recursion whose tree repeats the same arguments: exponential calls, few distinct states",
      "The choice at each step depends only on where you are, not on how you got there",
      "The number of states fits in memory: up to about 10⁶ cells of a table"
    ],
    not: [
      "Not when every call has different arguments, as in merge sort or binary search: a memo would never hit (divide and conquer, lesson 4.4)",
      "Not when the answer depends on the path so far or a visited set: that state is too large to key, so it is backtracking (M17), or bitmask DP for tiny n",
      "Not as a recursion when the dependency chain is 10⁵ or more deep in Java: fill a table bottom-up instead"
    ]
  },
  idea: "Compute each distinct subproblem once: store its answer the first time and look it up every other time, top-down with a memo or bottom-up with a table.",
  invariant: "// memo[i] == -1 (not computed yet) or memo[i] == f(i); each state is computed at most once",
  correctness: `<p><b>The memo changes the cost, not the answers.</b> Assume the plain recursion is correct (lesson 4.2) and the function is pure, so its result depends only on its arguments. A memo entry is written only with the value just computed for that state, which by induction is the correct f(state). A later call with the same state would compute that same value, so returning the stored one changes nothing. The invariant "each entry is the marker or the correct value" holds from the start (all markers) and after every write.</p>
<p><b>The table</b> (loop invariant). <i>Initialisation:</i> dp[0] and dp[1] hold the base cases. <i>Maintenance:</i> if dp[0..i − 1] are correct, then dp[i] = dp[i − 1] + dp[i − 2] is f(i) by the recurrence, so dp[0..i] are correct. <i>Termination:</i> after i = n, dp[n] = f(n). For a grid, filling row by row, left to right, keeps the invariant "every cell before the current one is correct", because the cell above and the cell to the left both come earlier in that order.</p>
<p><b>Termination of the memoised recursion</b> follows from the plain recursion's measure (lesson 4.1): the memo only removes calls.</p>`,
  cost: `<p><b>Plain recursion:</b> the size of the recursion tree. fib: 2·F(n + 1) − 1 calls, about 1.6ⁿ. Grid paths: 2P − 1 calls for an answer P.</p>
<p><b>Memoised recursion:</b> each of the S distinct states is computed once with T transitions; every other call costs O(1). Time O(S·T); calls at most 1 + S·T. fib: S = n + 1, T = 2, so O(n) time. Grid: S = m·n, T = 2, so O(m·n). Space: the memo, O(S), plus the call stack as deep as the longest dependency chain: n frames for fib and up to (m − 1) + (n − 1) + 1 for a grid.</p>
<p><b>Tabulation:</b> the same S states with the same T transitions, so the same O(S·T) time, with no calls at all. Space O(S), reducible when the fill order lets you forget old values: O(1) for fib with two variables, O(n) for a grid with one row.</p>
<p><b>Java costs.</b> An array memo is one <code>long</code> per state and an O(1) index. <code>HashMap.get</code> and <code>put</code> are O(1) expected, but each entry also needs an entry object, a key object and a boxed <code>Long</code>, which is several times the memory of an array slot.</p>`,
  template: {
    file: "practice/templates/m04-l3.java",
    varies: `<p>What varies between problems: the <b>state</b> (one index, a cell (r, c), or several fields in a record), the <b>transition</b> (a sum for counting, a <code>min</code> for costs, a boolean OR for "is it possible"), the <b>base cases</b>, the <b>marker</b> for "not computed", and for tables the <b>fill order</b> and how much of the table you must keep.</p>`
  },
  trace: {
    widget: "recursion", engine: "grid-paths",
    input: { m: 3, n: 3, memo: false },
    intro: `<p>Predict each step of <code>uniquePaths(3, 3)</code> with the memo off. Each node of the tree is a cell (r, c), and the hatched nodes repeat a cell whose whole subtree has already been computed once. When the trace ends, edit the input to <code>memo: true</code> and run it again: the tree keeps its shape, and the calls the memo removes are drawn dashed.</p>`,
    second: { input: { m: 3, n: 3, memo: true }, columns: ["r", "c", "returns"],
      intro: `<p>Now trace the same grid with the memo on, on paper: one row each time a call returns, including a call that returns straight from the memo. Write the cell's r and c and the value returned. You should find one memo hit, and each of the four inner cells computed exactly once.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the memo and the table",
    code: "// memo is filled with -1 before the first call.\nstatic long f(int i, long[] memo) {\n    if (i <= 1) return i + 1;\n    if (memo[i] [[1]]) return memo[i];\n    long result = f(i - 1, memo) + f(i - 2, memo);\n    [[2]];\n    return result;\n}\n\nstatic long table(int n) {                // n >= 1\n    long[] dp = new long[n + 1];\n    dp[0] = 1;\n    dp[1] = 2;\n    for (int i = 2; i [[3]] n; i++) dp[i] = [[4]];\n    return dp[n];\n}",
    blanks: [
      { answer: "!= -1", options: ["!= -1", "!= 0", "== -1"], why: "-1 is the 'not computed' marker. != 0 works here only by luck (every answer is positive) and fails for any problem with real zeros; == -1 returns the marker itself for states never computed." },
      { answer: "memo[i] = result", options: ["memo[i] = result", "memo[i - 1] = result", "memo[i] += result"], why: "The value belongs to state i. Storing it under i − 1 corrupts another state; += adds to the marker -1, so the stored value is off by one." },
      { answer: "<=", options: ["<=", "<", ">="], why: "The answer is dp[n], so the loop must fill i = n. With < it stops at n − 1 and dp[n] stays 0; >= never runs for n ≥ 2." },
      { answer: "dp[i - 1] + dp[i - 2]", options: ["dp[i - 1] + dp[i - 2]", "dp[i] + dp[i - 1]", "dp[i + 1] + dp[i + 2]"], why: "Only earlier cells are filled. dp[i] is still 0 when read, and dp[i + 1] is read before it is filled (and runs past the end at i = n − 1)." }
    ]
  },
  ladder: {
    warmup: ["P0746"],
    core: ["P0062", "P0064"],
    stretch: ["P0063", "P0091"],
    disguised: ["CSES1633"],
    deeper: [
      { title: "CSES 1638 Grid Paths I", url: "https://cses.fi/problemset/task/1638" },
      { title: "CSES 1637 Removing Digits", url: "https://cses.fi/problemset/task/1637" },
      { title: "AtCoder Educational DP Contest B: Frog 2", url: "https://atcoder.jp/contests/dp/tasks/dp_b" }
    ]
  },
  bugs: [{ ref: "P0070#w2" }, { ref: "P0494#w1" }, { ref: "P0329#w3" }],
  whatIf: [
    { q: "What if n could be 10⁵ for the seat patterns?", a: "The memoised recursion overflows the stack (the MemoDepth run). Use the table or two variables, and take the count modulo the number the problem gives, because f(n) passes the long range near n = 90." },
    { q: "What if some grid cells were blocked?", a: "A blocked cell has 0 paths, so 0 becomes a real answer and can no longer mean 'not computed': fill the memo with -1. The edge cells also stop being all 1, because a block on an edge cuts off every cell after it (LeetCode 63)." },
    { q: "What if the answer depended on which stations the route had already visited?", a: "Then the state is the position plus the visited set. There are exponentially many sets, so the memo no longer helps in general: that is backtracking (M17), or bitmask DP when n is about 20 or less (M23)." },
    { q: "What if only a few of the possible states can actually be reached from the start?", a: "Top-down with a HashMap memo computes only the reachable states, while a full table would fill them all. That is the main case where the memoised recursion beats the table." }
  ],
  contrast: {
    pattern: "divide-conquer",
    text: `<p><b>Memoisation or divide and conquer?</b> Both split a problem into smaller ones and combine the answers. In divide and conquer (lesson 4.4) the pieces do not overlap: merge sort's two halves share no element, so every call has new arguments and a memo would never hit. In DP the pieces overlap, so storing them turns an exponential tree into a polynomial number of states. The cue: write out two levels of the recursion tree. If any arguments repeat, memoise; if they never repeat, a memo only costs memory.</p>`
  }
};
