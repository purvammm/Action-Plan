// Lesson 3.4 · Amortised and space analysis. A method lesson: dynamic-array doubling with the
// aggregate and potential methods (and the real growth rules of ArrayList and StringBuilder from
// the JDK 21 source), why a monotonic stack and a two-pointer scan are O(n) overall, recursion
// stack space, hidden copies and output size. Outputs come from practice/examples/m03-l4/.
const COSTS = [1, 2, 3, 1, 5, 1, 1, 1, 9, 1, 1, 1, 1, 1, 1, 1];
const BX = 40, BW = 34, BASE = 176, U = 14;
const STACK = [[4, 1], [3, 2], [2, 3], [1, 4], [0, 5]];

export default {
  id: "m03-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m03-l3", "m02-l3"],

  simple: `<p>Some operations are cheap almost every time and expensive once in a while, like adding to an <code>ArrayList</code> that sometimes has to copy itself into a bigger array. Amortised analysis adds up the cost of a whole sequence of operations and divides by their number; for an array that doubles, that average is a constant. The same idea, counting the whole loop instead of the worst single step, shows why some nested loops are linear. Space analysis counts what stays in memory at the peak: recursion frames, hidden copies and the output itself.</p>`,

  analogy: {
    text: `<p>A monthly season ticket for the Mumbai local. The day you buy it is expensive; every trip after that costs nothing extra. Spread over the month's trips, each journey is cheap, even though one day had a big payment. Amortised cost spreads the rare expensive operation over the many cheap ones around it.</p>`,
    limit: `<p>The season ticket is paid before the trips, while a dynamic array pays for its copy after the cheap appends that filled it, and the expensive step still happens all at once, which matters when no single response may be slow.</p>`
  },

  how: `<p><b>Amortised cost</b> is the total cost of a sequence of operations divided by the number of operations, for the worst possible sequence. It is a guarantee, not a hope: unlike the average case, it assumes nothing about random inputs. It differs from the worst case of one operation, which can be much larger.</p>
<p><b>The dynamic array.</b> An <code>ArrayList</code> keeps its elements in an array with spare room. <code>add</code> writes into the next free slot, one step. When the array is full, it allocates a bigger one and copies every element across, k steps for k elements. The growth rule decides everything. In the Java 21 source, <code>ArrayList</code> grows to the old capacity plus half of it (×1.5, starting at 10 on the first <code>add</code>), and <code>StringBuilder</code> to twice the old capacity plus 2 (starting at 16). The worked example watches a real <code>StringBuilder</code> go 16, 34, 70, 142, 286, ….</p>
<p><b>The aggregate method</b> adds up the total directly. Take an array that doubles, starting with capacity 1. Over n appends, the copies happen when the size reaches 1, 2, 4, …, 2ᵏ, with 2ᵏ &lt; n, so they move 1 + 2 + 4 + … + 2ᵏ = 2ᵏ⁺¹ − 1 &lt; 2n elements. With the n writes, the total is below 3n: O(1) amortised per append. The worked example counts it: 1 048 575 copies for 10⁶ appends with doubling (1.05 per append), 2 430 972 with the <code>ArrayList</code> rule (2.43 per append), and 1.18 per append for a real <code>StringBuilder</code>. Any growth by a constant <i>factor</i> above 1 gives a geometric series and O(1) amortised. Growth by a constant <i>amount</i> does not: adding 16 slots each time made 31 249 500 000 copies, 31 249.5 per append, because the copies are 16 + 32 + 48 + …, about n²/32 in total.</p>
<p><b>The potential method</b> gives the same answer by bookkeeping, which helps when a direct sum is hard. Choose a <i>potential</i> Φ, a number computed from the state that is never negative and starts at 0, like money saved up. The amortised cost of an operation is its actual cost plus the change in Φ. Adding up, the changes cancel, so the total actual cost is at most the total amortised cost. For a doubling array that starts empty (capacity 0) and allocates one slot on its first append, take Φ = 2·size − capacity. It starts at 0 and never goes below 0, because after the first append the array is always at least half full:</p>
<ul>
<li>An append with room: actual cost 1, size + 1, so Φ rises by 2. Amortised cost 3.</li>
<li>An append into a full array of capacity m (so size = m): copy m and write 1, actual cost m + 1. Before, Φ = 2m − m = m; after, Φ = 2(m + 1) − 2m = 2. Amortised cost m + 1 + (2 − m) = 3.</li>
</ul>
<p>Every append costs at most 3 amortised (the very first, from an empty array, costs 2), so n appends cost at most 3n. The cheap appends "save" 2 each, and the expensive one spends the savings.</p>
<p><b>Why a monotonic stack is O(n) overall.</b> To find, for every train, the next train with more passengers, keep a stack of the trains still waiting for an answer, with falling passenger counts from bottom to top. Each new train pops every waiting train with fewer passengers (it is their answer), then waits itself. One iteration can pop many trains, so "a loop with a while loop inside" looks like O(n²). Count the whole loop instead: every index is pushed exactly once and popped at most once, so there are at most n pops in total, and the whole scan does at most 2n stack operations plus one failed comparison per iteration: O(n). With Φ = the size of the stack, a push costs 2 amortised and every pop 0. The worked example builds the worst single step on purpose: after 10⁶ trains with falling counts, one busy train pops 999 999 of them, and the total number of pops is still 999 999.</p>
<p><b>Why a two-pointer scan is O(n).</b> When two indices only move forward, as in a window from <code>left</code> to <code>right</code>, every step of either loop moves one of them, and each can move at most n times. So the body of the inner <code>while</code> runs at most n times over the whole scan, not n times per <code>right</code>. The worked example counts 1 000 000 moves of <code>right</code> and 999 986 of <code>left</code>. The argument breaks the moment a pointer can move back, for example a window that restarts <code>left</code> from 0: then the scan can be Θ(n²).</p>
<p><b>Space: count what is alive at the peak.</b> Space complexity measures the most memory in use at one moment, not the total ever allocated. "Extra space" means beyond the input, and usually beyond the output too; say which you mean. An <code>int[]</code> of n elements is 4n bytes; boxed collections cost tens of bytes per element.</p>
<p><b>Recursion stack space.</b> Every call that has not returned yet holds a stack frame with its parameters and locals, so a recursion needs space proportional to its depth even when it allocates nothing. Merge sort is log₂ n deep (plus its O(n) buffer); a recursive walk along n stations, or a DFS along a path, is n deep. Java's default thread stack is 1024 KB on Linux/x64 and macOS/x64 (the <code>java</code> command's documentation; on Windows it depends on the system). On the course machine a small recursive method overflowed after 10 841 to 29 476 nested calls in five runs (DepthLimit.java; the number varies with what the JIT has compiled), so a recursion 10⁵ deep is not safe. Writing it as a tail call does not help, because the JVM does not remove tail calls. The cures are a loop or an explicit <code>ArrayDeque</code> stack, or running the recursion on a thread with a bigger stack where the judge allows it (lesson 2.6).</p>
<p><b>Hidden copies.</b> These calls copy their data, so they cost time and space proportional to its length:</p>
<ul>
<li><code>s.substring(a, b)</code> copies b − a characters (in the Java 21 source it calls <code>Arrays.copyOfRange</code>, unless it returns the whole string).</li>
<li><code>s += c</code> builds a new string and copies the old one, so n of them in a loop cost Θ(n²) (the practice session times it).</li>
<li><code>a.clone()</code>, <code>Arrays.copyOf</code>, <code>s.toCharArray()</code> and <code>new ArrayList&lt;&gt;(list)</code> copy n elements; sorting a copy costs O(n) extra space on top of the sort.</li>
<li><code>list.subList(a, b)</code> and <code>Arrays.asList(array)</code> are views: no copy, and changes show through.</li>
</ul>
<p>In a recursion, a slice per call is the classic trap: passing <code>Arrays.copyOfRange(a, 1, a.length)</code> down n levels copies n − 1 + n − 2 + … = n(n − 1)/2 elements (1 999 000 for n = 2000 in CopyRecursion.java), and every slice stays alive until its call returns, so the memory at the deepest point is Θ(n²) as well. Pass an index instead.</p>
<p><b>Output size.</b> A method cannot be faster than the size of what it returns. Listing all pairs of n bookings is Θ(n²) and listing all subsets is Θ(n·2ⁿ), whatever the algorithm. So when n is 10⁵ and the task asks about pairs, it wants a count or the best pair, not the list. Building a large output has its own cost: a <code>StringBuilder</code> is amortised linear, repeated <code>+=</code> is quadratic.</p>`,

  diagrams: [
    {
      id: "doubling-costs", title: "The cost of each append to a doubling array",
      alt: "A bar chart of the actual cost of appends 1 to 16 into an array that starts with capacity 1 and doubles. Most bars have height 1. The appends that find the array full are taller: append 2 costs 2 (copy 1, write 1), append 3 costs 3, append 5 costs 5 and append 9 costs 9. A dashed line at height 3 marks the amortised cost. The text says that 16 appends cost 16 writes plus 1 + 2 + 4 + 8 = 15 copies, 31 in total, which is below 3 × 16 = 48.",
      svg: `<svg viewBox="0 0 640 236" xmlns="http://www.w3.org/2000/svg">
<text class="t-s t-b" x="${BX}" y="18">actual cost of each append (copies + 1 write)</text>
${COSTS.map((c, i) => `<rect class="${c > 1 ? "c-alt" : "c-hl"}" x="${BX + i * BW + 3}" y="${BASE - c * U}" width="${BW - 6}" height="${c * U}" rx="3"/>${c > 1 ? `<text class="t-s" x="${BX + i * BW + BW / 2}" y="${BASE - c * U - 6}" text-anchor="middle">${c}</text>` : ""}<text class="t-s" x="${BX + i * BW + BW / 2}" y="${BASE + 16}" text-anchor="middle">${i + 1}</text>`).join("")}
<path class="ln-dash" d="M ${BX} ${BASE - 3 * U} L ${BX + 16 * BW} ${BASE - 3 * U}"/>
<text class="t-s" x="${BX + 16 * BW + 6}" y="${BASE - 3 * U + 4}">3</text>
<text class="t-s" x="${BX}" y="${BASE + 40}">16 appends: 16 writes + (1 + 2 + 4 + 8) copies = 31 &lt; 3 × 16. The dashed line is the amortised cost, 3.</text>
</svg>`
    },
    {
      id: "monotonic-pops", title: "One step can pop many, but every index is popped at most once",
      alt: "Left: six trains with 5, 4, 3, 2, 1 and 6 passengers, indices 0 to 5. Middle: the stack just before train 5 arrives, holding trains 0 to 4 from bottom to top with falling counts 5, 4, 3, 2, 1. Train 5, with 6 passengers, pops all five; each popped train's next busier train is 5. Right: this one step made 5 pops, and the whole scan made 6 pushes and 5 pops, because every index is pushed once and popped at most once.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s t-b" x="10" y="18">passengers</text>
${[5, 4, 3, 2, 1, 6].map((v, i) => `<rect class="${i === 5 ? "c-alt" : "c-box"}" x="${10 + i * 40}" y="28" width="36" height="32" rx="5"/><text class="t" x="${28 + i * 40}" y="50" text-anchor="middle">${v}</text><text class="t-s" x="${28 + i * 40}" y="76" text-anchor="middle">${i}</text>`).join("")}
<text class="t-s t-b" x="290" y="18">stack before train 5 (top first)</text>
${STACK.map(([i, v], k) => `<rect class="c-hl" x="290" y="${28 + k * 36}" width="150" height="30" rx="5"/><text class="t-s" x="365" y="${48 + k * 36}" text-anchor="middle">train ${i}: ${v} passenger${v === 1 ? "" : "s"}</text>`).join("")}
<path class="ar" d="M 250 44 L 284 44"/>
<text class="t-s" x="460" y="60">train 5 pops all 5:</text>
<text class="t-s" x="460" y="80">their next busier is 5</text>
<text class="t-s" x="460" y="124">whole scan: 6 pushes,</text>
<text class="t-s" x="460" y="144">5 pops, so at most 2n</text>
<text class="t-s" x="460" y="164">stack operations</text>
</svg>`
    }
  ],

  example: {
    title: "Growth rules, whole-loop counts, and the stack a recursion needs",
    tabs: [
      { label: "Growth.java", file: "practice/examples/m03-l4/Growth.java",
        output: "A real StringBuilder, one character at a time:\n  new StringBuilder(): capacity 16\n  append 17: capacity 16 -> 34\n  append 35: capacity 34 -> 70\n  append 71: capacity 70 -> 142\n  append 143: capacity 142 -> 286\n  after 1,000,000 appends: capacity 1,179,646, 16 growths, 1,179,598 characters copied, 1.18 per append\nThree growth rules, 1,000,000 appends:\n  double: 1, 2, 4, 8, ...               20 growths,       1,048,575 copies,       1.05 copies per append\n  ArrayList: 10, 15, 22, 33, ...        29 growths,       2,430,972 copies,       2.43 copies per append\n  fixed step: 16, 32, 48, 64, ...    62499 growths,  31,249,500,000 copies,  31,249.50 copies per append\n" },
      { label: "TotalWork.java", file: "practice/examples/m03-l4/TotalWork.java",
        output: "Next busier train with a monotonic stack:\n  passengers [5, 4, 3, 2, 1, 6] -> next [5, 5, 5, 5, 5, -1]\n  6 trains: pushes 6, pops 5, most pops in one step 5\n  10^6 random counts: pushes 1,000,000, pops 999,477, most pops in one step 18\n  10^6 falling, then one big: pushes 1,000,000, pops 999,999, most pops in one step 999,999\nLongest run within a budget, with two pointers:\n  10^6 segments, budget Rs 5000: longest 35 segments; right moved 1,000,000 times, left 999,986 times, 1,999,986 moves in total\n" },
      { label: "StackDepth.java", file: "practice/examples/m03-l4/StackDepth.java",
        output: "recursion on the main thread: StackOverflowError\ntail recursion on the main thread: StackOverflowError\nrecursion on a thread with a 512 MB stack: 2000000\na loop: 2000000\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name. <b>Growth.java</b> reads the real capacity of a <code>StringBuilder</code> with <code>capacity()</code>; <code>ArrayList</code> has no such method, so its rule (old + old &gt;&gt; 1, from the JDK 21 source) is simulated next to doubling and a fixed step. Compare the copies per append: about 1 or 2 for a growth factor, 31 249.5 for a fixed step, and the fixed step's number keeps growing with n. <b>TotalWork.java</b> builds the worst single step on purpose: one train pops 999 999 others, yet the total stays below n. <b>StackDepth.java</b> sums 10⁶ stations recursively: the default stack overflows, a tail-recursive version overflows too, a thread with a 512 MB stack finishes, and the loop needs no extra stack.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>A <code>StringBuilder</code> grows to twice its capacity plus 2 when it is full. What does this print?</p><pre><code>StringBuilder sb = new StringBuilder(100);
for (int i = 0; i &lt; 101; i++) sb.append('x');
System.out.println(sb.capacity());</code></pre>`,
      answer: "202", accept: ["202"],
      explain: `<p>The first 100 appends fit. The 101st finds the builder full, so it grows to 2 · 100 + 2 = 202 and copies the 100 characters. If you wrote 200, you used plain doubling; 101 would be growth by one, which is what a fixed step of 1 does and why it is quadratic.</p>` },
    { type: "predict",
      q: `<p>Run the next-busier-train stack (pop every waiting train with fewer passengers, then push the new one) on the passenger counts <code>[3, 1, 4, 1, 5, 9, 2, 6]</code>. How many pops happen in total?</p>`,
      answer: "6", accept: ["6", "six"],
      explain: `<p>4 pops the 1 and the 3 (2 pops); 5 pops the second 1 and the 4 (2 more); 9 pops the 5 (1); 6 pops the 2 (1). That is 6 pops for 8 pushes, and the 9 and the 6 are still waiting at the end: pops = pushes − what is left = 8 − 2. However the pops cluster, they can never exceed the pushes.</p>` },
    { type: "fixbug",
      q: `<p>This recursion copies the rest of the array at every call, as Python's <code>seats[1:]</code> would: O(n²) time, and every slice stays alive until its call returns. Rewrite it with an index parameter <code>i</code> (the base case becomes <code>if (i == seats.length) return 0;</code>). What does the return line become?</p>`,
      code: "static long total(int[] seats) {\n    if (seats.length == 0) return 0;\n    return seats[0] + total(Arrays.copyOfRange(seats, 1, seats.length));\n}",
      answer: "return seats[i] + total(seats, i + 1);",
      accept: ["return seats[i] + total(seats, i + 1);", "return seats[i] + total(seats, i + 1)", "seats[i] + total(seats, i + 1)", "return seats[i] + total(seats, i+1);"],
      explain: `<p>With an index, every call reads the same array and nothing is copied: Θ(n) time and Θ(n) stack. The sliced version copied 1 999 000 elements for n = 2000 (CopyRecursion.java). The recursion is still n deep, so for n around 10⁵ a loop is the safer choice.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m03-l4/Predictions.java", run: true, output: "new StringBuilder(100), 101 appends: capacity 202\nnext busier on [3, 1, 4, 1, 5, 9, 2, 6]: 8 pushes, 6 pops, 2 left on the stack\n" },
    { file: "practice/examples/m03-l4/CopyRecursion.java", run: true, output: "sliced: total 6000, 1999000 elements copied, n(n-1)/2 = 1999000\nindex:  total 6000, 0 elements copied\n" },
    { file: "practice/examples/m03-l4/DepthLimit.java", run: true }
  ],

  trace: {
    widget: "complexity", engine: "growth",
    input: {},
    intro: `<p>This lesson keeps asking what the whole loop costs. Step through the counts as n grows ten times at a time and predict each jump. An amortised O(1) operation repeated n times keeps a loop on the n line; one hidden O(n) copy per step, such as <code>s += c</code> or <code>list.remove(0)</code>, moves it to the n² line. Under the chart, compare the recorded times of the O(n) and the O(n²) solution at n = 10⁵: that gap is what a hidden copy costs.</p>`
  },

  mistakes: [
    { mistake: `<p>"Amortised O(1) means O(1) on average for random inputs."</p>`,
      fix: `<p>Amortised cost is a worst-case guarantee for every sequence of operations: n appends always cost O(n) in total. Average-case cost assumes a distribution of inputs and can be beaten by a bad input; amortised cost cannot.</p>` },
    { mistake: `<p>"One iteration can pop n elements, so the monotonic stack is O(n²)."</p>`,
      fix: `<p>Count pushes and pops over the whole loop: each index is pushed once and popped at most once, so there are at most n pops in total. The same argument makes a two-pointer scan O(n) as long as neither pointer moves back.</p>` },
    { mistake: `<p>Growing an array by a fixed amount, or by one: <code>arr = Arrays.copyOf(arr, arr.length + 1)</code> for every new element.</p>`,
      fix: `<p>That is Θ(n) per append and Θ(n²) in total (the fixed step of 16 made 31 249.5 copies per append for 10⁶ appends). Grow by a factor, as <code>ArrayList</code> (×1.5) and <code>StringBuilder</code> (×2 + 2) do, or use those classes instead of a hand-made array.</p>` },
    { mistake: `<p>Calling a recursive solution "O(1) space" because it creates no arrays.</p>`,
      fix: `<p>Every pending call holds a frame: a recursion n deep is Θ(n) space, and around 10⁴ to 3·10⁴ small frames already filled the default stack on the course machine. Say "O(depth) stack", and use a loop or an <code>ArrayDeque</code> for deep recursions.</p>` },
    { mistake: `<p>Missing hidden copies: <code>substring</code> or <code>s += c</code> in a loop, <code>toCharArray()</code> or <code>clone()</code> when quoting O(1) extra space, slices passed down a recursion.</p>`,
      fix: `<p>Each of these copies its data. Count it in time and space, or avoid it: indices instead of substrings and slices, one <code>StringBuilder</code> instead of <code>+=</code>.</p>` }
  ],

  production: `<p>Amortised costs explain both why collections are fast and when they hurt. Pre-sizing removes the copies when you know the size: <code>new ArrayList&lt;&gt;(expected)</code>, <code>new StringBuilder(capacity)</code>, and since Java 19 <code>HashMap.newHashMap(numMappings)</code>, which picks a capacity that holds that many entries without resizing at the default load factor of 0.75. The rare expensive step matters in latency-sensitive services: resizing a large table copies millions of entries inside one request. Redis avoids that pause by rehashing its dictionaries incrementally, moving a few buckets on each later operation (its <code>dict.c</code> describes the scheme). Stack space is a production concern too: server threads have a fixed stack size (<code>-Xss</code>), so a recursive walk over user-supplied data, such as deeply nested JSON or a long chain of linked records, can throw <code>StackOverflowError</code>, so careful code walks such structures with an explicit stack or limits the depth. Hidden copies show up in profiles as time spent in <code>Arrays.copyOf</code> and as garbage-collection pressure.</p>`,

  deeper: `<p><b>The accounting method.</b> A third way to the same result: charge every append 3 units, spend 1 on its write and keep 2 as credit on the element. When an array of capacity m doubles, the m/2 elements added since the last doubling carry m credits, exactly enough for the m copies. It is the potential method with the potential stored on the elements.</p>
<p><b>Shrinking.</b> If an array halves when it is half empty, alternating one add and one remove at the boundary can resize on every operation: Θ(n) each. Halving only when the array is a quarter full keeps every operation O(1) amortised. <code>ArrayList</code> never shrinks on its own; <code>trimToSize()</code> does it on request.</p>
<p><b>Amortised and expected together.</b> <code>HashMap.put</code> is O(1) <i>expected</i> because of hashing (lesson 5.2) and O(1) <i>amortised</i> because of resizing: the table doubles when the size passes capacity × 0.75. Union-find (M19) and the queue built from two stacks (M11) are other structures whose costs are only small when amortised.</p>
<p><b>When O(1) extra space is possible.</b> Some tasks need Θ(n) extra memory for any algorithm that reads its input only once, for example reporting the first repeated value of a stream that cannot be read again. Others can be done in O(1) extra space when the input has a special structure, and the constraints are where that structure is announced. The practice session ends with a problem chosen for exactly that reason.</p>`,

  interview: {
    answer: `<p>"There's a while loop inside the for loop, but each index is pushed onto the stack exactly once and popped at most once, so over the whole scan there are at most n pops. That's at most 2n stack operations in total, O(n) time, amortised O(1) per element, even though a single step can pop many. The stack holds up to n indices when the values only fall, so the extra space is O(n), plus the output array."</p>`,
    followups: [
      { q: "Why is ArrayList.add O(1) if it sometimes copies the whole array?", a: "It is O(1) amortised. The array grows by a factor of about 1.5, so a copy of k elements only happens after about k/3 cheap appends since the last one. Over n appends the copies form a geometric series, a constant times n in total." },
      { q: "What is the space complexity of your recursive DFS on a path of n stations?", a: "O(n), for the n frames on the call stack, even without any arrays. In Java a depth of 10⁵ can overflow the default stack, so for deep inputs I'd use an iterative DFS with an ArrayDeque." }
    ]
  },

  recall: {
    line: "Amortised = total over the worst sequence / number of operations; doubling copies < 2n (aggregate) or Φ = 2·size − capacity (potential); pushes and pops, or pointer moves, bound nested loops by 2n; space = peak frames + copies + output.",
    cards: [
      { front: "Why do n appends to a doubling array cost O(n) in total? (aggregate method)", back: "Copies happen at sizes 1, 2, 4, …, 2ᵏ < n, so they move fewer than 2n elements; with n writes the total is below 3n, O(1) amortised per append. A fixed growth step gives Θ(n²)." },
      { front: "Potential method for the doubling array: which Φ, and what does each append cost?", back: "Φ = 2·size − capacity (≥ 0). An append with room: 1 + 2 = 3. An append into a full array of capacity m: (m + 1) + (2 − m) = 3. So at most 3 amortised." },
      { front: "Why is a monotonic stack O(n) although one step can pop many elements?", back: "Each index is pushed once and popped at most once: at most n pops over the whole loop, so at most 2n stack operations. Two pointers that only move forward give the same bound." },
      { front: "Name three hidden costs that break an \"O(1) extra space\" claim in Java.", back: "Recursion frames (Θ(depth) stack), copies (substring, toCharArray, clone, Arrays.copyOfRange slices, sorting a copy), and the output itself." }
    ]
  },

  references: [
    { title: "Erickson: Algorithms, lecture notes: Amortized Analysis (free)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/notes/09-amortize.pdf" },
    { title: "Java SE 21 API: java.util.ArrayList (the cost of add)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayList.html" },
    { title: "The java command, Java SE 21: -Xss (thread stack size)", url: "https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html" }
  ],

  quick: [
    { type: "single", q: "Which growth rule makes n appends to a dynamic array cost Θ(n²) in total?",
      options: [
        { t: "Double the capacity when full", ok: false, why: "The copies add up to less than 2n: O(1) amortised." },
        { t: "Grow by half the capacity when full (ArrayList)", ok: false, why: "Still a constant factor (1.5), so the copies form a geometric series: about 2.4 copies per append in the worked example." },
        { t: "Add 100 slots when full", ok: true, why: "The copies are 100 + 200 + 300 + … ≈ n²/200: Θ(n²) in total, Θ(n) amortised per append." },
        { t: "Triple the capacity when full", ok: false, why: "Any factor above 1 gives O(1) amortised; a bigger factor only wastes more memory." }
      ] },
    { type: "multi", q: "Which of these copy the data they are given (Java 21)?",
      options: [
        { t: "s.substring(2, 50)", ok: true, why: "It copies the 48 characters into a new String (Arrays.copyOfRange in the source)." },
        { t: "list.subList(2, 50)", ok: false, why: "subList returns a view backed by the list; nothing is copied, and changes show through." },
        { t: "s.toCharArray()", ok: true, why: "It returns a newly allocated array with all the characters." },
        { t: "Arrays.asList(array)", ok: false, why: "It returns a fixed-size list backed by the array itself; nothing is copied." }
      ] },
    { type: "short", q: "A recursive DFS walks a path of n stations and allocates nothing. What is its extra space, in Θ notation?",
      answers: ["Θ(n)", "theta(n)", "O(n)", "n", "linear"], why: "n calls are pending at the deepest point, each with its own stack frame, so the stack alone is Θ(n), and around 10⁵ frames can overflow Java's default stack." }
  ]
};
