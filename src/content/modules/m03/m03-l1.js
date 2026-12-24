// Lesson 3.1 · Counting work. A method lesson (not a pattern lesson): operations as a function of
// n, summing loops, dominant terms, O, Ω and Θ, best, worst and average cases, constants, and the
// work hidden inside library calls. Outputs come from practice/examples/m03-l1/; the recorded
// timings quoted in "how" are those of the complexity explorer (practice/widgets/complexity/
// timings.json) and of practice/examples/m03-l2/OpsPerSecond.java.
const N = 6;
const CELL = 34, X0 = 74, Y0 = 52;
const BLOCKS = [1, 2, 4, 8, 16, 32];

export default {
  id: "m03-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l4"],

  simple: `<p>Before you run code, you can count how much work it does: how many times its basic steps run when the input has n elements. Big O keeps only the part of that count that grows fastest, so you can compare two approaches on paper. The constant in front of that part still decides the real speed, but not which approach wins once n is large.</p>`,

  analogy: {
    text: `<p>A ticket examiner walks through a train of n passengers and checks each ticket once: n checks. To find double-booked berths, a second examiner compares every passenger's berth with every other passenger's: n(n − 1)/2 comparisons. Put twice as many passengers on the train and the first job takes twice as long, while the second takes four times as long. That difference in growth is what Big O describes.</p>`,
    limit: `<p>Every ticket check takes the examiner about the same time, but one Java step can be a cheap addition or a <code>HashMap</code> lookup that costs as much as dozens of additions, so a count predicts how the time grows, not how many seconds it takes.</p>`
  },

  how: `<p><b>Choose n and a basic step.</b> n is the size of the input that grows: the length of an array or a string, the number of stations or bookings. For a problem about one number (is this fare a prime?), n is sometimes the value itself. A <i>basic step</i> is anything that takes a constant time: one comparison, one addition, one array read. T(n), the running time as a function of n, is the number of basic steps for an input of size n.</p>
<p><b>Count loops by adding up, not by multiplying.</b> One loop over n elements runs its body n times. When an inner loop's bound depends on the outer variable, add up what it does in each round of the outer loop:</p>
<ul>
<li>Every pair i &lt; j: for i = 0 the inner loop runs n − 1 times, then n − 2, and so on down to 0. The sum is n(n − 1)/2.</li>
<li>Halving: <code>for (int size = n; size &gt; 1; size /= 2)</code> runs ⌊log₂ n⌋ times, because each round halves what is left.</li>
<li>Blocks of length 1, 2, 4, … below n: two nested loops, but 1 + 2 + 4 + … + 2ᵏ = 2ᵏ⁺¹ − 1, and the last block 2ᵏ is below n, so the total is below 2n: linear, not n log n.</li>
<li>Every stride s from 1 to n, visiting 0, s, 2s, …: n/1 + n/2 + … + n/n = n(1 + 1/2 + … + 1/n), and that harmonic sum grows like ln n, so the total is about n ln n.</li>
</ul>
<p>The worked example counts all five and prints the counts as n doubles. Doubling n is the quickest experiment there is: a count that doubles is linear, one that grows four times is quadratic, one that grows by a fixed amount (+1) is logarithmic, and one that grows a little more than twice is n log n.</p>
<p><b>Keep the dominant term.</b> Suppose a method takes T(n) = 3n² + 5n + 20 steps. At n = 10⁵ the first term is 3·10¹⁰ and the second 5·10⁵, so the lower-order terms make no visible difference, and the factor 3 does not change how the time grows. Big O drops both: T(n) is Θ(n²). From slowest-growing to fastest-growing, the usual classes are 1, log n, √n, n, n log n, n², n³, 2ⁿ and n!. The base of a logarithm does not matter, because log₂ n = log₁₀ n / log₁₀ 2 differs from log₁₀ n by a constant factor.</p>
<p><b>O, Ω and Θ.</b> These describe a function, here the step count T(n):</p>
<ul>
<li>T(n) is <b>O(g(n))</b> (an upper bound) if some constant c &gt; 0 and some n₀ give T(n) ≤ c·g(n) for every n ≥ n₀.</li>
<li>T(n) is <b>Ω(g(n))</b> (a lower bound) if some c &gt; 0 and n₀ give T(n) ≥ c·g(n) for every n ≥ n₀.</li>
<li>T(n) is <b>Θ(g(n))</b> (a tight bound) if it is both.</li>
</ul>
<p>For the pair loop, n(n − 1)/2 ≤ n²/2 for every n ≥ 1, so it is O(n²), and n(n − 1)/2 ≥ n²/4 for every n ≥ 2, so it is Ω(n²): Θ(n²). Because O is only an upper bound, the pair loop is also O(n³), which is true and useless. In interviews "O(n²)" usually means the tight bound, so give the tightest bound you can justify.</p>
<p><b>Best, worst and average cases are about inputs.</b> For one size n, different inputs can take different numbers of steps. A linear search for a train number makes 1 comparison when the train is first in the list (the best case), n comparisons when it is not in the list at all (the worst case), and (n + 1)/2 on average when it is in the list and every position is equally likely (the average case, which needs that assumption about the inputs). Each case is a function with its own Θ: Θ(1), Θ(n) and Θ(n). Mixing this up with O and Ω ("O is the worst case, Ω the best case") is a common mistake. When nobody says which case, give the worst case, and mention an early exit separately rather than quoting its best case as the complexity.</p>
<p><b>Constants matter in practice, not in the notation.</b> Big O compares growth, so for small n the constant can win. The course's recorded Java timings for three solutions of one problem show it (practice/widgets/complexity/timings.json, on the course machine): at n = 10 the O(n²) solution took 3.48·10⁻⁵ ms and the O(n log n) one 4.00·10⁻⁵ ms, about the same; at n = 10⁵ the O(n²) one took 3 038 ms and the O(n log n) one 2.0 ms. The JDK relies on this too: in the Java 21 source, <code>Arrays.sort</code> on an <code>int[]</code> switches to insertion sort, an O(n²) method, once a part of the array is small (fewer than 44 elements in the simplest case), because its constant is small. Steps also differ in price: lesson 3.2 measures a boxed <code>HashMap</code> lookup costing as much as 35 to 150 simple steps of a tight loop.</p>
<p><b>Count the work inside library calls.</b> A method call is not one step. <code>list.contains(x)</code> on an <code>ArrayList</code> scans the list; <code>s.substring(a, b)</code> copies b − a characters; <code>s += c</code> builds a new string and copies the old one; <code>list.remove(0)</code> shifts every remaining element; <code>Arrays.sort</code> is O(n log n). Inside a loop of n rounds, each of these multiplies: a loop that calls <code>contains</code> on a growing list is the pair loop again, hidden in one line. Lesson 3.4 comes back to hidden copies.</p>
<p><b>Two inputs, two variables.</b> A loop over n stations with an inner loop over the m routes through each station costs O(n·m), and reading two lists costs O(n + m). Keep both letters unless the constraints bound one by the other.</p>`,

  diagrams: [
    {
      id: "pairs-triangle", title: "The pair loop fills half of an n × n square",
      alt: "A 6 by 6 grid with rows labelled i = 0 to 5 and columns labelled j = 0 to 5. The 15 cells above the diagonal, where j is greater than i, are highlighted: row 0 has 5 of them, row 1 has 4, then 3, 2, 1 and 0. The diagonal cells are greyed out. The text beside the grid says that row i holds n − 1 − i pairs, that 5 + 4 + 3 + 2 + 1 + 0 = 15 = 6 · 5 / 2, and that the count is about half of the n × n square, so the pair loop is Θ(n²).",
      svg: `<svg viewBox="0 0 600 280" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="${X0 + 3 * CELL}" y="20" text-anchor="middle">j</text>
<text class="t t-b" x="24" y="${Y0 + 3 * CELL + 6}">i</text>
${Array.from({ length: N }, (_, j) => `<text class="t-s" x="${X0 + j * CELL + CELL / 2}" y="${Y0 - 8}" text-anchor="middle">${j}</text>`).join("")}
${Array.from({ length: N }, (_, i) => `<text class="t-s" x="${X0 - 12}" y="${Y0 + i * CELL + 22}" text-anchor="middle">${i}</text>`).join("")}
${Array.from({ length: N * N }, (_, k) => { const i = Math.floor(k / N), j = k % N; return `<rect class="${j > i ? "c-hl" : j === i ? "c-mute" : "c-box"}" x="${X0 + j * CELL}" y="${Y0 + i * CELL}" width="${CELL - 4}" height="${CELL - 4}" rx="4"/>`; }).join("")}
<text class="t" x="300" y="78">row i holds n − 1 − i pairs (i, j) with j &gt; i</text>
<text class="t" x="300" y="112">5 + 4 + 3 + 2 + 1 + 0 = 15</text>
<text class="t" x="300" y="146">= n(n − 1)/2 = 6 · 5 / 2</text>
<text class="t" x="300" y="180">about half of the n × n square,</text>
<text class="t t-b" x="300" y="214">so the pair loop is Θ(n²)</text>
</svg>`
    },
    {
      id: "doubling-blocks", title: "Blocks that double add up to less than 2n",
      alt: "Six horizontal bars of length 1, 2, 4, 8, 16 and 32 units, one under the other, for n = 40. Beside each bar is the running total: 1, 3, 7, 15, 31 and 63. The next block, 64, would not be below 40, so the loop stops. Each block is one longer than all the earlier blocks together, so the total, 63, is below twice the last block, and the last block is below n: fewer than 2n steps, which is linear.",
      svg: `<svg viewBox="0 0 600 236" xmlns="http://www.w3.org/2000/svg">
<text class="t-s t-b" x="10" y="20">block length</text><text class="t-s t-b" x="500" y="20">running total</text>
${BLOCKS.map((b, k) => { const y = 32 + k * 30; const total = 2 * b - 1; return `<text class="t-s" x="54" y="${y + 16}" text-anchor="end">${b}</text><rect class="${k === BLOCKS.length - 1 ? "c-alt" : "c-hl"}" x="66" y="${y}" width="${b * 12}" height="20" rx="3"/><text class="t-s" x="540" y="${y + 16}" text-anchor="end">${total}</text>`; }).join("")}
<text class="t-s" x="10" y="222">n = 40: the next block, 64, is not below n. Total 63 = 2 · 32 − 1 &lt; 2n.</text>
</svg>`
    }
  ],

  example: {
    title: "Counting the steps of five loops, and the three cases of one search",
    tabs: [
      { label: "CountWork.java", file: "practice/examples/m03-l1/CountWork.java",
        output: "steps for n =        1000      2000      4000      8000   last doubling\nonePass              1000      2000      4000      8000           x2.00\nallPairs           499500   1999000   7998000  31996000           x4.00\nhalvings                9        10        11        12              +1\ndoublingBlocks       1023      2047      4095      8191           x2.00\neveryStride          8053     17498     37781     81119           x2.15\nallPairs(8000) = 8000 * 7999 / 2 = 31996000\ndoublingBlocks(8000) = 1 + 2 + ... + 4096 = 2 * 4096 - 1 = 8191\n" },
      { label: "Cases.java", file: "practice/examples/m03-l1/Cases.java",
        output: "best case (first train): 1 comparison\nworst case (not in the list): 1000 comparisons\naverage over the 1000 trains in the list: 500.5 comparisons\n(n + 1) / 2 = 500.5\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name. In <b>CountWork.java</b>, predict the last column before you run it. <code>doublingBlocks</code> has two nested loops and still only doubles, because its blocks add up to less than 2n. <code>everyStride</code> grows by 2.15 per doubling, the signature of n log n: 2 · ln(2n)/ln n is a little more than 2, and it creeps towards 2 as n grows. <code>halvings</code> gains one step each time n doubles. <b>Cases.java</b> shows that one method has three different step counts for the same n: 1, 1000 and 500.5 on average.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>How many times does <code>checks++</code> run? Count it by adding up the inner loop's rounds, then type the number.</p><pre><code>int checks = 0;
for (int i = 0; i &lt; 6; i++)
    for (int j = i + 1; j &lt; 6; j++)
        checks++;
System.out.println(checks);</code></pre>`,
      answer: "15", accept: ["15", "fifteen"],
      explain: `<p>For i = 0 the inner loop runs 5 times, then 4, 3, 2, 1 and 0: 5 + 4 + 3 + 2 + 1 = 15 = 6 · 5 / 2. If you wrote 36, you multiplied the loop bounds; if you wrote 30, you counted ordered pairs (i, j) and (j, i) separately.</p>` },
    { type: "predict",
      q: `<p>Two nested loops again. What does this print?</p><pre><code>int steps = 0;
for (int len = 1; len &lt; 100; len *= 2)
    for (int i = 0; i &lt; len; i++)
        steps++;
System.out.println(steps);</code></pre>`,
      answer: "127", accept: ["127"],
      explain: `<p><code>len</code> takes the values 1, 2, 4, 8, 16, 32 and 64 (128 is not below 100), and the inner loop runs <code>len</code> times: 1 + 2 + 4 + 8 + 16 + 32 + 64 = 127 = 2 · 64 − 1. That is below 2n = 200, so the loops are O(n), not O(n log n). Multiplying "log n rounds times n" gives an upper bound that is not tight.</p>` },
    { type: "choose",
      q: `<p>A method makes f(n) = n²/1000 + 50n steps. At n = 1000 the second term is bigger (1 000 against 50 000). Which statement is right?</p>`,
      options: [
        { t: "f(n) is Θ(n), because 50n is the bigger term", ok: false, why: "Θ is about how f grows as n gets large. At n = 1000 the linear term is bigger, but n²/1000 overtakes it at n = 50 000 and wins from there on." },
        { t: "f(n) is Θ(n²): the n² term dominates once n is above 50 000", ok: true, why: "n²/1000 > 50n exactly when n > 50 000. Θ ignores the factor 1/1000, but the constant tells you that for small inputs this method behaves almost linearly." },
        { t: "f(n) is O(n²) but not Ω(n²), because of the factor 1/1000", ok: false, why: "Ω(n²) only needs some constant c > 0 with f(n) ≥ c·n² for large n; c = 1/1000 works, so f is Ω(n²) and therefore Θ(n²)." },
        { t: "f(n) is O(n), because constants can be dropped", ok: false, why: "Dropping constants removes the factor 1/1000, not the n². f(n) ≤ c·n fails for every c once n is large enough." }
      ] }
  ],

  extraFiles: [
    { file: "practice/examples/m03-l1/PredictCounts.java", run: true, output: "pairs for n = 6: 15\nblocks for n = 100: 127\nn = 1000: n^2/1000 = 1000, 50n = 50000\nn = 50000: n^2/1000 = 2500000, 50n = 2500000\nn = 1000000: n^2/1000 = 1000000000, 50n = 50000000\n" }
  ],

  trace: {
    widget: "complexity", engine: "growth",
    input: {},
    intro: `<p>The growth chart multiplies n by 10 at each step. Before each step, predict how much each class grows: n by exactly 10 times, n log n by a little more, n² by 100 times, and 2ⁿ by a factor you cannot write down. Under the chart are recorded Java timings of an O(n), an O(n log n) and an O(n²) solution of one problem: check whether the times follow the same factors once n is large, and where the constants still win.</p>`,
    second: {
      input: {},
      columns: ["n", "linear", "nlogn", "quadratic"],
      intro: `<p>Now fill the counts in by hand, without the chart, for n = 10, 100, …, 10⁶. Here log n means the number of times you can halve n before it drops to 1 or below, so log 10 is 4 (10, 5, 2.5, 1.25, 0.625), and <code>nlogn</code> is n times that number. Write the numbers in full.</p>`
    }
  },

  mistakes: [
    { mistake: `<p>"Two nested loops, so O(n²)."</p>`,
      fix: `<p>Add up what the inner loop really does in each round. Blocks of 1, 2, 4, … total less than 2n (linear); an inner loop over the 26 letters is O(26n) = O(n); the pair loop is n(n − 1)/2 (quadratic). The loop shape is a hint, the sum is the answer.</p>` },
    { mistake: `<p>"Big O is the worst case and Ω is the best case."</p>`,
      fix: `<p>O, Ω and Θ are upper, lower and tight bounds on a function. Best, worst and average cases are three different functions (the step counts for the cheapest, the most expensive and a typical input), and each one has its own Θ.</p>` },
    { mistake: `<p>Counting a library call as one step: <code>if (!seen.contains(x)) seen.add(x);</code> on an <code>ArrayList</code> "is one pass".</p>`,
      fix: `<p><code>ArrayList.contains</code> scans the list, so the loop is 0 + 1 + … + (n − 1) = n(n − 1)/2 comparisons. Know the cost of every collection call you use (lesson 2.4) and multiply it by the loop around it.</p>` },
    { mistake: `<p>Writing O(n) for a loop over n stations with an inner loop over each station's m routes.</p>`,
      fix: `<p>Two independent sizes give O(n·m). Keep both letters unless the constraints bound one of them by the other, for example "the total number of routes is at most 2·10⁵".</p>` },
    { mistake: `<p>Choosing between two methods by Big O alone when n is small.</p>`,
      fix: `<p>At n = 10 the recorded O(n²) solution was as fast as the O(n log n) one, and <code>Arrays.sort</code> itself uses insertion sort on small parts of the array. Big O decides for large n; for small n, the constant and the simplicity of the code can decide.</p>` }
  ],

  production: `<p>Counting work is how engineers predict whether a job that is fine today will still be fine next year. If the nightly report over all Rail Saathi bookings compares every pair of bookings, doubling the bookings quadruples the run, and no faster server keeps up for long. You know the database version of this from SQL: a nested-loop join compares rows pairwise, while a hash join builds a hash table on one side, and PostgreSQL's <code>EXPLAIN</code> shows which one the planner chose ("Nested Loop" or "Hash Join"). The same habit catches the "N + 1 queries" problem in ORMs such as Hibernate, where a loop over n bookings issues one more database query per booking. Complexity predicts growth; to measure constants, Java teams use a profiler (Java Flight Recorder, async-profiler) and JMH, the OpenJDK benchmark harness, because a hand-written timing loop is easily fooled by the JIT.</p>`,

  deeper: `<p><b>Little o and ω.</b> f is o(g) if f/g tends to 0 (strictly slower growth: n is o(n²), n² is not o(n²)), and ω is the strict version of Ω. They appear in papers more than in interviews.</p>
<p><b>Size of the input, not its value.</b> A loop that counts up to a number v runs v times, which is O(v), but writing v takes only about log₁₀ v digits. So trial division up to √v is "polynomial in the value" and exponential in the length of the input; such algorithms are called <i>pseudo-polynomial</i>. The knapsack DP in M22 has the same property: O(n·W) with W a capacity, fine for W = 10⁵ and hopeless for W = 10¹⁸.</p>
<p><b>Θ for an algorithm.</b> Saying "the algorithm is Θ(n²)" is shorthand for "its worst-case step count is Θ(n²)". Insertion sort is Θ(n²) in the worst case and Θ(n) in the best case (already sorted), so it is O(n²) and Ω(n) over all inputs, but not Θ of any single function.</p>
<p><b>Amortised cost</b> is a fourth way to count: the total over a sequence of operations divided by their number. <code>ArrayList.add</code> sometimes copies the whole array and is still O(1) amortised. Lesson 3.4 proves it.</p>`,

  interview: {
    answer: `<p>"Let me count the work. The outer loop runs n times, and for each i the inner loop runs over the elements after it, so the comparisons add up to n minus 1, plus n minus 2, down to 1, which is n times n minus 1 over 2. The dominant term is n squared over 2, and Big O drops the constant, so it's O(n squared) time and O(1) extra space. That's the worst case, when no pair matches; with an early exit the best case is one comparison. For n equal to ten to the five that's about five billion comparisons, so I'd look for O(n log n) or O(n)."</p>`,
    followups: [
      { q: "Is your O(n²) loop also O(n³)?", a: "Yes, because O is only an upper bound. The tight bound is Θ(n²): the count n(n − 1)/2 is between n²/4 and n²/2 for n ≥ 2. I give the tight bound because it is the useful one." },
      { q: "What is the average case of a linear search?", a: "If the target is in the list and every position is equally likely, (n + 1)/2 comparisons; if it is absent, n. Both are Θ(n). The average case needs an assumption about the inputs, so I would state it." }
    ]
  },

  recall: {
    line: "Count basic steps as a function of n (add up the loops, include library calls), keep the dominant term, drop constants; best, worst and average are different inputs, O, Ω and Θ are bounds.",
    cards: [
      { front: "How many times does the body of the pair loop for (i < n) for (j = i + 1; j < n) run?", back: "(n − 1) + (n − 2) + … + 0 = n(n − 1)/2, which is Θ(n²)." },
      { front: "What do O, Ω and Θ say about a step count T(n)?", back: "O(g): T(n) ≤ c·g(n) for large n (upper bound). Ω(g): T(n) ≥ c·g(n) for large n (lower bound). Θ(g): both, a tight bound." },
      { front: "Best, worst and average case of a linear search over n items?", back: "1 comparison (first item), n (absent), (n + 1)/2 on average when present at a uniformly random position. Three functions, each with its own Θ." },
      { front: "Nested loops: blocks of length 1, 2, 4, … below n. Total steps?", back: "1 + 2 + … + 2ᵏ = 2ᵏ⁺¹ − 1 < 2n, so O(n), not O(n log n). Add up the inner loop's rounds instead of multiplying the bounds." }
    ]
  },

  references: [
    { title: "Laaksonen: Competitive Programmer's Handbook, chapter 2 (Time complexity)", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Time Complexity", url: "https://usaco.guide/bronze/time-comp" },
    { title: "Java SE 21 API: Arrays.sort(int[])", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#sort(int%5B%5D)" }
  ],

  quick: [
    { type: "single", q: "What is the tight bound of: for (int i = 1; i < n; i *= 2) for (int j = 0; j < n; j++) step();",
      options: [
        { t: "Θ(n)", ok: false, why: "The inner loop alone already runs n times in each round of the outer loop." },
        { t: "Θ(n log n)", ok: true, why: "The outer loop runs about log₂ n times (i doubles), and every round runs the full inner loop of n steps, so the product is tight here." },
        { t: "Θ(n²)", ok: false, why: "That would need n rounds of the outer loop, but i doubles, so it reaches n after about log₂ n rounds." },
        { t: "Θ(log n)", ok: false, why: "That counts only the outer loop and forgets the n steps inside each round." }
      ] },
    { type: "short", q: "A method makes 7n³ + 2ⁿ steps. Give its tight bound in Θ notation (for example Θ(n^2)).",
      answers: ["Θ(2^n)", "Θ(2ⁿ)", "theta(2^n)", "O(2^n)", "O(2ⁿ)", "2^n", "2ⁿ"], why: "2ⁿ outgrows every polynomial: at n = 20 it is already 1 048 576 against 7 · 8000 = 56 000, and the gap widens with every n. The cubic term is lower order." },
    { type: "multi", q: "Which statements about f(n) = n(n − 1)/2 are true?",
      options: [
        { t: "f(n) is O(n²)", ok: true, why: "f(n) ≤ n²/2 for every n ≥ 1." },
        { t: "f(n) is O(n³)", ok: true, why: "True, because O is an upper bound, but not tight and so not useful." },
        { t: "f(n) is Ω(n)", ok: true, why: "f(n) ≥ n for every n ≥ 3; it is also Ω(n²), the tighter lower bound." },
        { t: "f(n) is Θ(n)", ok: false, why: "f(n)/n = (n − 1)/2 grows without limit, so no constant c gives f(n) ≤ c·n for all large n." }
      ] }
  ]
};
