// Lesson 3.3 · Recurrences. A method lesson: writing the recurrence of a recursive method,
// recursion trees, the common shapes, a lite master theorem, and memoised recursion as states
// times transitions. Counts come from practice/examples/m03-l3/RecurrenceCounts.java; the memo
// pitfalls from MemoSentinel.java and ComputeIfAbsent.java.
const SIZES = [8, 4, 2, 1];
const UNIT = 56, LX = 16;
const SHAPES = [
  { x: 10, title: "T(n) = T(n/2) + n", bars: [8, 4, 2, 1], lines: ["a < b^d: the top level", "dominates, Θ(n^d) = Θ(n)"] },
  { x: 222, title: "T(n) = 2T(n/2) + n", bars: [8, 8, 8, 8], lines: ["a = b^d: every level equal,", "Θ(n^d log n) = Θ(n log n)"] },
  { x: 434, title: "T(n) = 2T(n/2) + 1", bars: [1, 2, 4, 8], lines: ["a > b^d: the leaves dominate,", "Θ(n^(log_b a)) = Θ(n)"] }
];

export default {
  id: "m03-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m03-l1"],

  simple: `<p>The cost of a recursive method is written as a recurrence: the cost for n in terms of the cost of the smaller calls it makes, plus the work it does itself. Drawing the calls as a tree and adding up the work level by level solves most recurrences you will meet. When a recursion asks the same question many times, storing each answer the first time (memoisation) cuts the cost to the number of different questions times the work for each.</p>`,

  analogy: {
    text: `<p>A head office splits a passenger survey between two regional offices, each region splits its share between two divisions, and so on down to single stations. To know the total effort, add up the effort at each level of the chain: the head office's own work, then both regions together, then all divisions together. If several offices ask the same station the same question, a shared register of answers saves every repeat.</p>`,
    limit: `<p>Offices work at the same time, but a Java recursion runs one call at a time, and every call that is still waiting for an answer keeps a stack frame, which costs memory that the offices do not.</p>`
  },

  how: `<p><b>Write the recurrence from the code.</b> Look at one call of size n. Count the recursive calls it makes and their sizes, and the work it does outside them, f(n). Then T(n) = (the sum of the calls' costs) + f(n), with a constant cost for the base case.</p>
<ul>
<li>Merge sort sorts two halves and merges them in one pass: T(n) = 2T(n/2) + n.</li>
<li>"Find the largest fare, move it to the end, recurse on the rest" scans n elements and recurses once on n − 1: T(n) = T(n − 1) + n.</li>
<li>Listing every subset of n stations makes two calls on n − 1 (leave the station out, or take it) and does constant work: T(n) = 2T(n − 1) + 1.</li>
<li>A recursive binary search makes one call on half the range: T(n) = T(n/2) + 1.</li>
</ul>
<p>Be honest about f(n). Copying a subarray with <code>Arrays.copyOfRange</code>, building a string or sorting inside each call is work outside the calls, and it often decides the answer.</p>
<p><b>Recursion trees.</b> Draw the calls as a tree, write each call's own work next to it, add up each level, then add up the levels. For T(n) = 2T(n/2) + n, level k has 2ᵏ calls on n/2ᵏ elements each, so every level does n work in total, and halving reaches size 1 after log₂ n levels: n log₂ n in total. For T(n) = T(n − 1) + n the tree is a chain whose levels do n, n − 1, …, 1 work: n(n + 1)/2, which is Θ(n²). For T(n) = 2T(n − 1) + 1 the number of calls doubles at every level: 1 + 2 + 4 + … + 2ⁿ = 2ⁿ⁺¹ − 1, which is Θ(2ⁿ). The worked example counts all three in real code and prints each count next to its formula.</p>
<p>The same three patterns decide every tree. If the work per level shrinks geometrically, the top level dominates and the total is a constant times the root's work. If every level does the same work, the total is that work times the number of levels. If the work grows geometrically towards the leaves, the leaves dominate and the total is a constant times the work at the bottom level.</p>
<p><b>A lite master theorem.</b> For recurrences of the form T(n) = a·T(n/b) + Θ(nᵈ), with a ≥ 1 calls on parts of size n/b (b &gt; 1) and polynomial work nᵈ outside the calls (d ≥ 0), level k of the tree has aᵏ calls of size n/bᵏ, so it does aᵏ·(n/bᵏ)ᵈ = nᵈ·(a/bᵈ)ᵏ work. The levels form a geometric series with ratio a/bᵈ, so compare a with bᵈ:</p>
<ul>
<li><b>a &lt; bᵈ</b> (the work shrinks down the tree): T(n) = Θ(nᵈ), the work at the top.</li>
<li><b>a = bᵈ</b> (every level the same): T(n) = Θ(nᵈ log n).</li>
<li><b>a &gt; bᵈ</b> (the work grows towards the leaves): T(n) = Θ(n<sup>log_b a</sup>), the number of leaves.</li>
</ul>
<table>
<thead><tr><th>Recurrence</th><th>a, b, d</th><th>a against bᵈ</th><th>Result</th><th>Where it appears</th></tr></thead>
<tbody>
<tr><td>T(n) = T(n/2) + 1</td><td>1, 2, 0</td><td>1 = 1</td><td>Θ(log n)</td><td>binary search</td></tr>
<tr><td>T(n) = 2T(n/2) + n</td><td>2, 2, 1</td><td>2 = 2</td><td>Θ(n log n)</td><td>merge sort, divide-and-conquer maximum subarray</td></tr>
<tr><td>T(n) = 2T(n/2) + 1</td><td>2, 2, 0</td><td>2 &gt; 1</td><td>Θ(n)</td><td>visiting every node of a balanced tree</td></tr>
<tr><td>T(n) = T(n/2) + n</td><td>1, 2, 1</td><td>1 &lt; 2</td><td>Θ(n)</td><td>quickselect when every pivot halves the range</td></tr>
<tr><td>T(n) = 3T(n/2) + n</td><td>3, 2, 1</td><td>3 &gt; 2</td><td>Θ(n<sup>log₂ 3</sup>) ≈ Θ(n<sup>1.585</sup>)</td><td>Karatsuba multiplication</td></tr>
<tr><td>T(n) = 4T(n/2) + n²</td><td>4, 2, 2</td><td>4 = 4</td><td>Θ(n² log n)</td><td>a 2-D divide and conquer with a quadratic combine step</td></tr>
</tbody>
</table>
<p>It is "lite" because it only covers polynomial work nᵈ outside the calls. It does not apply when the size goes down by subtraction (T(n − 1)), or when the parts have different sizes (T(n/3) + T(2n/3) + n); for those, draw the tree. In the uneven example every full level still does n work and the longest path has about log<sub>3/2</sub> n levels, so the total is Θ(n log n).</p>
<p><b>Shrinking by one.</b> These have their own shapes: T(n) = T(n − 1) + 1 is Θ(n); T(n) = T(n − 1) + n is Θ(n²); T(n) = 2T(n − 1) + 1 is Θ(2ⁿ). Two calls on different sizes, T(n) = T(n − 1) + T(n − 2) + 1, give a lopsided tree: each path is between n/2 and n levels long, so the number of calls is between about 2<sup>n/2</sup> and 2ⁿ. Three calls on n − 1, n − 2 and n − 3, as in the ticket example, grow by about 1.84 per extra stop: the worked example counts 433 993 calls for 20 stops and 9 135 460 for 25, about 21 times more for 5 more stops.</p>
<p><b>Memoised recursion: states times transitions.</b> If a recursive method's answer depends only on its arguments, store each answer the first time it is computed and return the stored answer afterwards. Each distinct argument value, a <i>state</i>, is then computed once, and its body makes its <i>transitions</i> (its recursive calls, or the choices it loops over) once. The cost becomes:</p>
<ul>
<li><b>time</b> = number of states × work per state (the transitions), plus O(1) for every call that finds its answer stored;</li>
<li><b>space</b> = the memo (one entry per state) plus the stack, which is as deep as the longest chain of calls.</li>
</ul>
<p>For the ticket sequences, the states are 0 to n and each makes three transitions, so the memoised version makes 1 + 3n calls: 76 for n = 25, against 9 135 460 without the memo. A recursion on a pair (i, j) with i ≤ 1000 and j ≤ 1000 has up to 10⁶ states; if each one loops over k choices, the total is 10⁶ · k. The "not computed yet" mark must be a value the answer can never take: −1 for a count, or a separate <code>boolean[]</code>, or <code>null</code> in a <code>Long[]</code>. If you use 0 and many states really have 0 as their answer, those states are recomputed every time and the recursion is exponential again (the second task below).</p>
<p><b>Which n can a recursion take?</b> Combine this with the table from lesson 3.2. A plain recursion with two calls on n − 1 is fine up to about n = 25 (2²⁵ ≈ 3.4·10⁷). Memoised, the same recursion handles any n whose states fit in memory, but its call chain is still n deep, and a chain of 10⁵ calls overflows Java's default stack (lesson 3.4). That is one reason DP is often written bottom up, with a loop, in M22.</p>`,

  diagrams: [
    {
      id: "merge-tree", title: "The recursion tree of T(n) = 2T(n/2) + n, for n = 8",
      alt: "Four levels of boxes, each level as wide as the array of 8 elements. Level 0 is one call on 8 elements, level 1 two calls on 4, level 2 four calls on 2, and level 3 eight calls on 1 element. Beside each of the first three levels: the merges at that level move 8 elements in total. Beside the last level: calls on 1 element do no merging. Below: 3 levels of merging, that is log2 of 8, each moving 8 elements, so 8 times 3 = 24 moves in total; in general n log2 n.",
      svg: `<svg viewBox="0 0 640 240" xmlns="http://www.w3.org/2000/svg">
${SIZES.map((size, k) => { const y = 14 + k * 46; const count = 8 / size; return Array.from({ length: count }, (_, c) => `<rect class="${k === 3 ? "c-mute" : "c-hl"}" x="${LX + c * size * UNIT + 2}" y="${y}" width="${size * UNIT - 4}" height="32" rx="6"/><text class="t" x="${LX + c * size * UNIT + size * UNIT / 2}" y="${y + 21}" text-anchor="middle">${size}</text>`).join("") + `<text class="t-s" x="${LX + 8 * UNIT + 14}" y="${y + 21}">${k === 3 ? "size 1: no merge" : `merges move ${count} × ${size} = 8`}</text>`; }).join("")}
<text class="t t-b" x="${LX}" y="226">log₂ 8 = 3 levels of merging × 8 moves = 24, in general n log₂ n</text>
</svg>`
    },
    {
      id: "level-shapes", title: "Three shapes of a recursion tree: work per level",
      alt: "Three small bar charts, one bar per level of the recursion tree from the top level down. Left, T(n) = T(n/2) + n: bars of 8, 4, 2 and 1 units, shrinking, so the top level dominates and the total is Θ(n). Middle, T(n) = 2T(n/2) + n: four bars of 8 units, every level equal, so the total is the level's work times the number of levels, Θ(n log n). Right, T(n) = 2T(n/2) + 1: bars of 1, 2, 4 and 8 units, growing, so the leaves dominate, Θ(n).",
      svg: `<svg viewBox="0 0 640 220" xmlns="http://www.w3.org/2000/svg">
${SHAPES.map(s => `<text class="t-s t-b" x="${s.x}" y="18">${s.title}</text>` + s.bars.map((b, k) => `<rect class="c-hl" x="${s.x}" y="${30 + k * 30}" width="${b * 22}" height="20" rx="3"/><text class="t-s" x="${s.x + b * 22 + 6}" y="${45 + k * 30}">${b}</text>`).join("") + s.lines.map((l, i) => `<text class="t-s" x="${s.x}" y="${176 + i * 18}">${l}</text>`).join("")).join("")}
</svg>`
    }
  ],

  example: {
    title: "Four recurrences checked by counting the work of real code",
    tabs: [
      { label: "RecurrenceCounts.java", file: "practice/examples/m03-l3/RecurrenceCounts.java",
        output: "merge sort, T(n) = 2T(n/2) + n\n  n = 1024:  10240 moves, n log2 n = 1024 * 10 = 10240\n  n = 2048:  22528 moves, n log2 n = 2048 * 11 = 22528\n  n = 4096:  49152 moves, n log2 n = 4096 * 12 = 49152\n  n = 8192: 106496 moves, n log2 n = 8192 * 13 = 106496\npeel the largest, T(n) = T(n-1) + n\n  n = 1000:   500499 steps, n(n+1)/2 - 1 = 500499\n  n = 2000:  2000999 steps, n(n+1)/2 - 1 = 2000999\n  n = 4000:  8001999 steps, n(n+1)/2 - 1 = 8001999\nsubsets, T(n) = 2T(n-1) + 1\n  n = 10:    2047 calls, 2^(n+1) - 1 = 2047\n  n = 15:   65535 calls, 2^(n+1) - 1 = 65535\n  n = 20: 2097151 calls, 2^(n+1) - 1 = 2097151\nticket sequences: plain recursion against memoised\n  n = 10:     274 ways, plain      979 calls, memoised  31 calls (1 + 3n = 31)\n  n = 15:    5768 ways, plain    20617 calls, memoised  46 calls (1 + 3n = 46)\n  n = 20:  121415 ways, plain   433993 calls, memoised  61 calls (1 + 3n = 61)\n  n = 25: 2555757 ways, plain  9135460 calls, memoised  76 calls (1 + 3n = 76)\n" }
    ],
    note: `<p>Run it with <code>java --source 21 RecurrenceCounts.java</code>. The merge sort really sorts and counts one move per element written during a merge: exactly n log₂ n for powers of two, one level of merges at a time. Peeling the largest fare scans n, n − 1, …, 2 elements (the call for one element scans nothing), hence the − 1. The subsets recursion counts calls, including the 2ⁿ leaves. In the last block, the plain recursion grows about 21 times for every 5 extra stops while the memoised one grows by 15 calls: the same answers, from the same recurrence, with every state computed once.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>How many calls does <code>subsetCalls(0, 4)</code> count, including the first call?</p><pre><code>static long subsetCalls(int i, int n) {
    if (i == n) return 1;
    return 1 + subsetCalls(i + 1, n) + subsetCalls(i + 1, n);
}</code></pre>`,
      answer: "31", accept: ["31", "thirty-one", "thirty one"],
      explain: `<p>Level k of the tree has 2ᵏ calls, for k = 0 to 4: 1 + 2 + 4 + 8 + 16 = 31 = 2⁵ − 1. This is T(n) = 2T(n − 1) + 1 with T(0) = 1, so T(n) = 2ⁿ⁺¹ − 1. If you wrote 16, you counted only the leaves (the subsets themselves).</p>` },
    { type: "choose",
      q: `<p>A recursive method makes 8 calls on problems of half the size and does Θ(n²) work to combine their results: T(n) = 8T(n/2) + n². What is T(n)?</p>`,
      options: [
        { t: "Θ(n²)", ok: false, why: "That would need a < bᵈ, but here a = 8 and bᵈ = 2² = 4, so the work grows down the tree and the leaves dominate." },
        { t: "Θ(n² log n)", ok: false, why: "That is the a = bᵈ case, for example 4T(n/2) + n². With 8 calls the levels are not equal: each level does twice the work of the one above it." },
        { t: "Θ(n³)", ok: true, why: "a = 8 > bᵈ = 4, so T(n) = Θ(n^(log₂ 8)) = Θ(n³): the 8^(log₂ n) = n³ leaves dominate. This is the recursive version of the three-loop matrix product, which is why halving alone does not make it faster." },
        { t: "Θ(n⁸)", ok: false, why: "The exponent is log_b a = log₂ 8 = 3, not a itself." }
      ] },
    { type: "fixbug",
      q: `<p>Tickets cover 2 or 4 stops, so a journey with an odd number of stops has 0 ways. This memoised method makes 61 calls for 60 stops but 7 049 155 calls for 61 stops. The array <code>memo</code> is now filled with −1 before the first call. Fix the line that checks the memo.</p>`,
      code: "static long ways(int n) {\n    if (n == 0) return 1;\n    if (n < 0) return 0;\n    if (memo[n] != 0) return memo[n];\n    return memo[n] = ways(n - 2) + ways(n - 4);\n}",
      answer: "if (memo[n] != -1) return memo[n];",
      accept: ["if (memo[n] != -1) return memo[n];", "if (memo[n] != -1) return memo[n]", "memo[n] != -1", "if (memo[n] >= 0) return memo[n];", "memo[n] >= 0"],
      explain: `<p>0 is a real answer here, so "0 means not computed yet" makes every odd state look unknown, and each one is computed again from scratch: the memo never helps and the calls grow exponentially. With −1 as the mark (and <code>Arrays.fill(memo, -1)</code>), 61 stops take 63 calls. A separate <code>boolean[] known</code> or a <code>Long[]</code> with <code>null</code> works too.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m03-l3/MemoSentinel.java", run: true, output: "n = 60: 1346269 ways; 0 as the mark: 61 calls; -1 as the mark: 61 calls\nn = 61: 0 ways; 0 as the mark: 7049155 calls; -1 as the mark: 63 calls\nsubsets of 4 stations: 31 calls\n" },
    { file: "practice/examples/m03-l3/ComputeIfAbsent.java", run: true, output: "computeIfAbsent: ConcurrentModificationException\nget, then put:   1346269 (29 entries in the memo)\n" }
  ],

  trace: {
    widget: "complexity", engine: "calculator",
    input: { n: 40 },
    intro: `<p>A plain recursion with two calls on n − 1 makes about 2ⁿ calls; memoised, a recursion with n states and k transitions each makes about n·k calls. For n = 40, predict how many operations each class needs and which classes fit in about 10⁸: the exponential rows are what plain recursion costs, the polynomial rows what memoisation can bring it down to.</p>`,
    second: {
      input: { n: 25 },
      columns: ["complexity", "fits"],
      intro: `<p>Now n = 25, without the calculator: for each class in the order of <code>CLASSES</code> (copy each name from the code), write <code>true</code> if its count is at most 10⁸ and <code>false</code> if not. This is the edge of the "every subset" row: decide carefully about 2²⁵.</p>`
    }
  },

  mistakes: [
    { mistake: `<p>"It calls itself twice, so it is O(2ⁿ)."</p>`,
      fix: `<p>The size of each call decides it. Two calls on n/2 with linear work is Θ(n log n) (merge sort); two calls on n/2 with constant work is Θ(n); two calls on n − 1 is Θ(2ⁿ). Write the recurrence before you name the class.</p>` },
    { mistake: `<p>Leaving out the work done outside the recursive calls, such as <code>Arrays.copyOfRange</code>, <code>substring</code> or building a list in every call.</p>`,
      fix: `<p>That work is f(n). A recursion that passes a copied slice of n − 1 elements is T(n) = T(n − 1) + n, Θ(n²), even if it looks like it does "one step per call". Pass indices instead of slices.</p>` },
    { mistake: `<p>Applying the master theorem to T(n) = T(n − 1) + n or to uneven splits such as T(n/3) + T(2n/3) + n.</p>`,
      fix: `<p>The theorem needs a calls on parts of size n/b. For subtraction or uneven parts, draw the recursion tree and add up the levels: T(n − 1) + n gives n(n + 1)/2, and the uneven split gives about n per level for O(log n) levels.</p>` },
    { mistake: `<p>Marking "not computed yet" with 0 when 0 is a possible answer.</p>`,
      fix: `<p>Use a value the answer can never take (−1 for counts), a <code>boolean[]</code>, or <code>null</code> in a <code>Long[]</code>. With 0, the states whose answer is 0 are recomputed every time: 7 049 155 calls instead of 63 in the example.</p>` },
    { mistake: `<p>Writing a memo with <code>map.computeIfAbsent(n, k -&gt; f(k - 1) + f(k - 2))</code>.</p>`,
      fix: `<p>The mapping function adds other keys to the same <code>HashMap</code> while <code>computeIfAbsent</code> is still running, and Java 21 throws <code>ConcurrentModificationException</code> (checked by a real run). Look up with <code>get</code>, compute, then <code>put</code>, or use an array.</p>` }
  ],

  production: `<p>Divide and conquer is inside the libraries you call every day. The Java 21 documentation describes <code>Arrays.sort</code> for objects (and so <code>Collections.sort</code>) as "a stable, adaptive, iterative mergesort", and <code>Arrays.parallelSort</code> on an array of objects is documented as "a parallel sort-merge that breaks the array into sub-arrays that are themselves sorted and then merged", run on the fork/join common pool: a T(n) = 2T(n/2) + n shape spread across cores. Memoisation is caching a pure function: Caffeine and Guava caches, Spring's <code>@Cacheable</code>, and build tools such as Gradle and Bazel, which reuse a task's output when its inputs have not changed. The analysis carries over directly: the cost is the number of distinct inputs that are really computed times the work for each, and the memory is one entry per distinct input, which is why production caches also limit their size and evict old entries.</p>`,

  deeper: `<p><b>Proving a guess by induction.</b> The recursion tree gives a guess; induction proves it. For merge sort, guess T(n) ≤ c·n log₂ n. If it holds for n/2, then T(n) = 2T(n/2) + n ≤ 2c(n/2)(log₂ n − 1) + n = c·n log₂ n − c·n + n, which is at most c·n log₂ n when c ≥ 1. This is the <i>substitution method</i>.</p>
<p><b>Exact rates of lopsided trees.</b> T(n) = T(n − 1) + T(n − 2) grows like φⁿ with φ = (1 + √5)/2 ≈ 1.618, the root of x² = x + 1. Three calls on n − 1, n − 2 and n − 3 grow like the root of x³ = x² + x + 1, about 1.839, which matches the counts in the worked example (about 21 times per 5 stops, and 1.839⁵ ≈ 21).</p>
<p><b>The full master theorem and Akra–Bazzi.</b> The full theorem also handles work such as n log n outside the calls (T(n) = 2T(n/2) + n log n is Θ(n log² n)), with a regularity condition in the leaf-dominated case. The Akra–Bazzi method covers uneven splits such as T(n/3) + T(2n/3) + n. Erickson's notes on solving recurrences, linked below, work through both.</p>
<p><b>Memo versus table.</b> A memoised recursion computes only the states it reaches, which can be far fewer than all of them, while a bottom-up table fills every state but needs no recursion stack. Both have the same states × transitions time; M4 and M22 compare them in practice.</p>`,

  interview: {
    answer: `<p>"Merge sort splits the array in half, sorts both halves recursively and merges in one pass, so T of n is 2 T of n over 2, plus n. In the recursion tree every level does n work in total, because the pieces at each level add up to the whole array, and halving gives log n levels, so it's O(n log n) time. A recursion that calls itself twice on n minus 1 doubles the calls at every level, which is 2 to the n. If those calls repeat the same arguments, I'd memoise, and then the cost is the number of distinct states times the work per state, plus the memo's space and the stack depth."</p>`,
    followups: [
      { q: "What does memoisation cost in time and in space?", a: "Time: number of distinct states × work per state (its transitions), plus O(1) for every call that hits the memo. Space: one memo entry per state, plus the recursion stack, which is as deep as the longest chain of calls." },
      { q: "Solve T(n) = 3T(n/2) + n.", a: "a = 3, b = 2, d = 1, so a > bᵈ = 2: the leaves dominate and T(n) = Θ(n^(log₂ 3)), about Θ(n^1.585). That is Karatsuba's multiplication, faster than the Θ(n²) schoolbook method." }
    ]
  },

  recall: {
    line: "Write T(n) from the code (calls plus outside work), add up the recursion tree level by level; a·T(n/b) + nᵈ: compare a with bᵈ; memoised recursion costs states × transitions, with a not-computed mark that is never a real answer.",
    cards: [
      { front: "T(n) = 2T(n/2) + n: why Θ(n log n)?", back: "Every level of the recursion tree does n work in total (the pieces add up to the whole input), and halving gives log₂ n levels." },
      { front: "Lite master theorem: T(n) = a·T(n/b) + Θ(nᵈ). The three cases?", back: "a < bᵈ: Θ(nᵈ) (the top dominates). a = bᵈ: Θ(nᵈ log n) (all levels equal). a > bᵈ: Θ(n^(log_b a)) (the leaves dominate)." },
      { front: "T(n) = T(n − 1) + n and T(n) = 2T(n − 1) + 1: closed forms?", back: "n(n + 1)/2, which is Θ(n²); and 2ⁿ⁺¹ − 1 calls, which is Θ(2ⁿ). The master theorem does not apply to either: they shrink by subtraction." },
      { front: "Cost of a memoised recursion, and its classic memo bug?", back: "Time: states × transitions. Space: one entry per state plus the stack depth. Bug: using 0 (a possible answer) as the \"not computed\" mark, which brings the exponential time back." }
    ]
  },

  references: [
    { title: "Erickson: Algorithms, Appendix II: Solving Recurrences (free notes)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/notes/99-recurrences.pdf" },
    { title: "Erickson: Algorithms, chapter 1: Recursion", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/01-recursion.pdf" },
    { title: "Java SE 21 API: HashMap.computeIfAbsent", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html#computeIfAbsent(K,java.util.function.Function)" }
  ],

  quick: [
    { type: "single", q: "Solve T(n) = 2T(n/4) + √n with the lite master theorem.",
      options: [
        { t: "Θ(√n)", ok: false, why: "That is the a < bᵈ case. Here a = 2 and bᵈ = 4^(1/2) = 2, so the levels are equal, not shrinking." },
        { t: "Θ(√n log n)", ok: true, why: "a = 2, b = 4, d = 1/2, and bᵈ = √4 = 2 = a: every level does √n work, and there are log₄ n levels." },
        { t: "Θ(n)", ok: false, why: "That would need the leaves to dominate. With a = bᵈ every level does the same work." },
        { t: "Θ(log n)", ok: false, why: "That ignores the √n work at the top of the tree, which alone is more than log n." }
      ] },
    { type: "short", q: "A recursion on n − 1 that does constant work outside the call, T(n) = T(n − 1) + 1: what is T(n) in Θ notation?",
      answers: ["Θ(n)", "theta(n)", "O(n)", "n", "linear"], why: "The tree is a chain of n calls with constant work each, so Θ(n) time, and also Θ(n) stack depth." },
    { type: "order", q: "Put the steps of analysing a recursive method in order.",
      items: ["Write the recurrence: the calls, their sizes and the work outside them", "Draw the recursion tree and write each call's own work", "Add up the work on each level", "Add up the levels (or match the shape with a·T(n/b) + nᵈ)", "Add the stack depth and any memo to the space"],
      why: "The recurrence comes from the code, the tree turns it into sums, and the sums give the time; space needs its own count, because a recursion's frames and memo cost memory even when the time is fine." }
  ]
};
