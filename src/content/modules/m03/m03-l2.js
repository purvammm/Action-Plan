// Lesson 3.2 · Constraints to target complexity. A method lesson: the time budget and the rule of
// thumb of about 10^8 simple operations per second (with a measurement from the course machine,
// practice/examples/m03-l2/OpsPerSecond.java, also a lab file), the constraints table, reading
// every bound, value ranges for long, modulo hints and the memory limit.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const OPS_RUN = `Java 21.0.13.1 on Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Linux
additions in a tight loop                   2.3 ms for 1.0e+07 steps: about 4.4 x 10^9 per second
comparisons over all pairs                 46.4 ms for 5.0e+07 steps: about 1.1 x 10^9 per second
HashMap lookups, 10^6 boxed keys          329.8 ms for 1.0e+07 steps: about 3.0 x 10^7 per second
reads at random places in 64 MB            86.8 ms for 1.0e+07 steps: about 1.2 x 10^8 per second
(checksum 40)`;

export default {
  id: "m03-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m03-l1", "m02-l1"],

  simple: `<p>The constraints under a problem tell you how fast your solution has to be. A judge gives you about a second, and Java manages very roughly 10⁸ simple steps in a second, so n up to 10⁵ rules out comparing every pair, while n up to 20 allows trying every subset. The value ranges tell you whether a sum needs a <code>long</code>, and "answer modulo 10⁹ + 7" tells you the answer is huge.</p>`,

  analogy: {
    text: `<p>Planning a trip across Mumbai from the time you have. With 30 minutes to get from Churchgate to Andheri, you rule out walking and the slow bus before you open a map, and you choose between the fast local and a taxi. Reading the constraints first works the same way: it rules out whole families of algorithms before you design anything.</p>`,
    limit: `<p>Travel times are fairly predictable, but the 10⁸ figure is a rule of thumb: the cost of one "simple step" varies by a factor of a hundred between an addition and a <code>HashMap</code> lookup, so near the edge of a row of the table, the constant decides.</p>`
  },

  how: `<p><b>The time budget.</b> A judge runs your program on each test file with a time limit: CSES tasks such as Weird Algorithm and Sum of Two Values show "Time limit: 1.00 s, Memory limit: 512 MB" above the statement, and other sites state theirs per problem. An interviewer rarely names a limit, but expects the best complexity the constraints allow. To turn a limit into a target, use the rule of thumb that <b>Java does about 10⁸ simple operations per second</b>: additions, comparisons and array reads in a loop the JIT has compiled.</p>
<p>Treat 10⁸ as a planning number, not a measurement. Here is one measurement from the machine that built this course (practice/examples/m03-l2/OpsPerSecond.java, recorded on 24 December 2026; the module lab lets you run it on your laptop, which will give other numbers):</p>
<pre><code class="language-text">${esc(OPS_RUN)}</code></pre>
<p>A tight loop of additions ran at about 4·10⁹ per second, comparisons over all pairs at about 10⁹, reads at random places in a large array at about 10⁸, because most of them wait for main memory, and lookups in a <code>HashMap</code> with boxed keys at about 3·10⁷. A real solution mixes these steps and also reads its input, starts a JVM and may run on a slower judge machine, so 10⁸ per second leaves the margin you need. A plan that needs 10⁷ steps is safe, 10⁸ is fine for a simple inner loop, and 10⁹ is too slow unless the inner step is trivial.</p>
<p><b>The table.</b> Divide 10⁸ by the growth of each class and you get the largest n each class can handle:</p>
<table>
<thead><tr><th>n up to</th><th>Allows</th><th>Count at the limit</th><th>Typical methods</th></tr></thead>
<tbody>
<tr><td>10</td><td>O(n!)</td><td>10! = 3 628 800</td><td>try every order</td></tr>
<tr><td>20</td><td>O(2ⁿ), O(2ⁿ · n)</td><td>2²⁰ = 1 048 576, times 20 ≈ 2·10⁷</td><td>try every subset, bitmask DP</td></tr>
<tr><td>500</td><td>O(n³)</td><td>500³ = 1.25·10⁸</td><td>three nested loops, interval DP, all-pairs shortest paths</td></tr>
<tr><td>5 000</td><td>O(n²)</td><td>2.5·10⁷</td><td>every pair, 2-D DP</td></tr>
<tr><td>about 10⁶</td><td>O(n log n) or O(n)</td><td>10⁶ · 20 = 2·10⁷</td><td>sorting, heaps, binary search, hashing, two pointers, prefix sums</td></tr>
<tr><td>larger, often a value up to 10⁹ or 10¹⁸</td><td>O(log n) or O(1); O(√n) for values up to about 10¹²</td><td>log₂ 10¹⁸ ≈ 60</td><td>binary search on the answer, fast exponentiation, a formula</td></tr>
</tbody>
</table>
<p>The rows are rounded to numbers you can remember, so read them as ranges. At the edge of a row the count is close to the budget: 500³ is 1.25 times 10⁸, and whether it passes depends on the inner step. The rows are conservative for simple loops. In the practice session's recorded timings, an all-pairs shortest-path triple loop took 62 ms at n = 500, and a loop over 1.3·10⁸ pairs took 30 ms. Put a <code>HashMap</code> lookup or an object allocation inside those loops and the same counts take tens of times longer.</p>
<p><b>Read every bound, not only n.</b> A constraint line often has several sizes. A grid of r × c cells with r·c ≤ 10⁶ allows O(r·c). With n elements and q queries, both up to 10⁵, answering each query by a scan costs O(n·q) = 10¹⁰, so each query must cost O(log n) or O(1) after some preparation. "The sum of n over all test cases is at most 2·10⁵" means the budget applies to the sum, not to each test case. A small value range, for example values up to 10⁶, allows an array indexed by value. Small n is a hint too: n ≤ 20 almost always means subsets or bitmasks, and n ≤ 500 invites O(n³).</p>
<p><b>Value ranges decide the types.</b> An <code>int</code> holds values up to 2 147 483 647 (about 2.1·10⁹), a <code>long</code> up to about 9.2·10¹⁸. One value up to 10⁹ fits in an <code>int</code>, but the sum of 2·10⁵ of them can reach 2·10¹⁴, so the sum needs a <code>long</code>. Overflow does not announce itself: in the worked example the <code>int</code> sum came out as 552 894 464, positive and plausible. A product of two values up to 10⁹ needs a <code>long</code> (up to 10¹⁸); a product of three overflows even a <code>long</code>. A count of pairs among 10⁵ elements can reach about 5·10⁹, past the <code>int</code> range as well.</p>
<p><b>"Return the answer modulo 10⁹ + 7".</b> This says the true answer is far too large for any type, which usually means you are meant to count (with DP or combinatorics), not to list. Reduce after every addition and multiplication, and multiply in <code>long</code>: <code>(long) a * b % MOD</code>. With two <code>int</code> values the product overflows before <code>%</code> runs, which is why the worked example prints 808 348 673 instead of 64. Since 10⁹ + 7 is below 2³⁰, the product of two reduced values is below 2⁶⁰ and fits in a <code>long</code>. If a subtraction can go negative, use <code>Math.floorMod</code> (lesson 2.1).</p>
<p><b>The memory limit.</b> 256 MB or 512 MB is common. An <code>int[]</code> of 10⁷ elements takes 40 MB, so arrays of a few million elements are fine, but an n × n table is not: a <code>boolean[n][n]</code> uses about n² bytes in HotSpot, 10 GB for n = 10⁵. Boxed collections cost tens of bytes per element. A table of n² cells therefore needs n up to a few thousand, the same row of the table as O(n²) time.</p>
<p><b>In an interview</b> the constraints are often missing. Ask: "How large can n get? Can values be negative or zero? Does the answer fit in an int?" If the answer is "large", aim for O(n log n) or better and say so.</p>`,

  example: {
    title: "From Rail Saathi constraint lines to a target, and the types the values need",
    tabs: [
      { label: "TargetComplexity.java", file: "practice/examples/m03-l2/TargetComplexity.java",
        output: "budget: 10^8 simple operations, about one second\nn <= 10 stations, visit all in the best order    O(n!) = 3628800\nn <= 20 discount coupons, choose a subset        O(2^n) = 1048576; next O(n!) = 2.4e18\nn <= 500 stations, times between all pairs       O(n^2) = 250000; next O(n^3) = 1.3e8 (1.25 x the budget)\nn <= 5000 trains, compare every pair             O(n^2) = 2.5e7; next O(n^3) = 1.3e11\nn <= 2*10^5 bookings                             O(n log n) = 3600000; next O(n^2) = 4e10\nn <= 10^6 ticket scans                           O(n log n) = 2e7; next O(n^2) = 1e12\nn <= 10^9, a value to search                     O(sqrt n) = 31623; next O(n) = 1e9\nn <= 10^18, a value to search                    O(log n) = 60; next O(sqrt n) = 1e9\n\nvalue ranges: 2*10^5 amounts, each up to 10^9\n  sum in an int:  552894464\n  sum in a long:  200000000000000\n  Integer.MAX_VALUE = 2147483647, Long.MAX_VALUE = 9223372036854775807\nanswer modulo 10^9 + 7, a = b = 999999999:\n  (a * b) % MOD        = 808348673   (the int product overflowed first)\n  (long) a * b % MOD   = 64\n" }
    ],
    note: `<p>Run it with <code>java --source 21 TargetComplexity.java</code>. Each line names the most expensive class whose count stays within 10⁸, then the next class up. Look at n ≤ 500: by the strict count O(n³) is 1.25 times the budget, which is why the table calls 500 the edge of the O(n³) row rather than the middle of it. The last two lines are about values, not array sizes: for a single number up to 10⁹ an O(√n) loop is fine, and for 10¹⁸ only O(log n) is. Then the value ranges: the <code>int</code> sum wrapped round to a positive number that looks believable, and the modulo product went wrong before <code>%</code> ever ran.</p>`
  },

  tryIt: [
    { type: "order",
      q: `<p>Put these classes in order of the largest n they can handle in about 10⁸ operations, from the largest n to the smallest.</p>`,
      items: ["O(log n)", "O(n)", "O(n log n)", "O(n²)", "O(n³)", "O(2ⁿ)", "O(n!)"],
      explain: `<p>The slower a class grows, the larger the n it can take: O(log n) handles any n you can store, O(n) about 10⁸, O(n log n) a few million, O(n²) about 10⁴, O(n³) about 500, O(2ⁿ) about 25 and O(n!) about 11. Swapping 2ⁿ and n! is the common slip: 20! is about 2.4·10¹⁸, while 2²⁰ is about 10⁶.</p>` },
    { type: "choose",
      q: `<p>A problem gives n ≤ 2·10⁵ and values up to 10⁹, and asks how many pairs (i &lt; j) satisfy a condition on their sum. Which target and which type for the count fit the constraints?</p>`,
      options: [
        { t: "O(n²), with the count in an int", ok: false, why: "n(n − 1)/2 is about 2·10¹⁰ pairs, far over 10⁸, and the count itself can be that large, past the int range." },
        { t: "O(n log n), with the count in a long", ok: true, why: "n log n is about 3.6·10⁶ steps, well within the budget, and up to 2·10¹⁰ pairs can qualify, which needs a long." },
        { t: "O(n log n), with the count in an int", ok: false, why: "The time fits, but the count can reach about 2·10¹⁰, almost ten times Integer.MAX_VALUE, so it would wrap round silently." },
        { t: "Only O(n) can pass, because n is 2·10⁵", ok: false, why: "O(n log n) is about 3.6·10⁶ steps, far within the budget. Demanding O(n) here rules out good methods for no gain." }
      ] },
    { type: "predict",
      q: `<p>What does the first line print?</p><pre><code>int total = 0;
for (int i = 0; i &lt; 3; i++) total += 1_000_000_000;
System.out.println(total);</code></pre>`,
      answer: "-1294967296", accept: ["-1294967296", "−1294967296", "-1 294 967 296", "-1,294,967,296"],
      explain: `<p>The true sum, 3 000 000 000, is above Integer.MAX_VALUE (2 147 483 647), so the <code>int</code> wraps round by 2³² = 4 294 967 296: 3 000 000 000 − 4 294 967 296 = −1 294 967 296. With <code>long total</code> it prints 3000000000. Java never throws on <code>int</code> overflow; <code>Math.addExact</code> does, which is useful in tests.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m03-l2/Overflow.java", run: true, output: "-1294967296\n3000000000\n" }
  ],

  trace: {
    widget: "complexity", engine: "calculator",
    input: { n: 200000 },
    intro: `<p>A constraint line says n ≤ 2·10⁵. For each class, predict roughly how many operations it needs, from "fits easily" to "far too slow", and then say which is the most expensive class that still fits in about 10⁸ operations. Here log n counts the halvings from n down to 1, so log₂ 2·10⁵ rounds up to 18.</p>`,
    second: {
      input: { n: 4900 },
      columns: ["complexity", "ops", "fits"],
      intro: `<p>Now n = 4900, close to the edge of the O(n²) row. Fill one row per class, in the order of <code>CLASSES</code> in the code (copy each name from there): the operation count and whether it fits (<code>true</code> or <code>false</code>). log n is 13 halvings here, √4900 is 70, and a count too large for a <code>double</code> is printed as <code>Infinity</code>.</p>`
    }
  },

  mistakes: [
    { mistake: `<p>Treating 10⁸ as an exact law, in either direction: trusting a "10⁸-step" plan whose every step is a <code>HashMap</code> lookup, or rejecting O(n²) at n = 10⁴ out of hand.</p>`,
      fix: `<p>Count the steps, then ask how heavy one step is. On the course machine 10⁷ boxed map lookups took 330 ms, so 10⁸ would take over three seconds, while 1.3·10⁸ simple pair comparisons took 30 ms. Near the edge of a row, the inner step decides.</p>` },
    { mistake: `<p>Reading only n and missing the other bounds: the number of queries, k, both sides of a grid, or "the sum of n over all test cases".</p>`,
      fix: `<p>Write the cost with every variable first, for example O(n·q), then put each bound in. With n and q both up to 10⁵, a scan per query is 10¹⁰ steps.</p>` },
    { mistake: `<p>Keeping a sum in an <code>int</code> because each value fits in an <code>int</code>.</p>`,
      fix: `<p>Multiply the bounds: 2·10⁵ values of up to 10⁹ sum to 2·10¹⁴. Use <code>long</code> for sums, products and counts of pairs, and remember that an overflowed <code>int</code> can look perfectly reasonable (552 894 464 in the worked example).</p>` },
    { mistake: `<p>Applying "modulo 10⁹ + 7" once at the end, or writing <code>(a * b) % MOD</code> with two <code>int</code> values.</p>`,
      fix: `<p>Reduce after every addition and multiplication, and cast before multiplying: <code>(long) a * b % MOD</code>. The product of two reduced values is below 2⁶⁰, so it fits in a <code>long</code>.</p>` },
    { mistake: `<p>Ignoring the memory limit: an n × n table for n = 10⁵, or a <code>HashMap</code> with 10⁷ boxed entries.</p>`,
      fix: `<p>Estimate bytes as you estimate steps: 4 bytes per <code>int</code>, about 1 byte per <code>boolean</code> in an array, tens of bytes per boxed collection entry. n² cells need n up to a few thousand.</p>` }
  ],

  production: `<p>At work the budget is a latency target or a batch window instead of a judge's limit. If Rail Saathi's seat-availability search must answer within 200 ms while a train has 10⁵ bookings, a scan per request is fine and a comparison of every pair of bookings is not; if the nightly fare report must finish in two hours over 10⁹ ticket lines, only a linear pass with a little sorting fits. The same arithmetic, requests per second times work per request, is the "back-of-the-envelope" estimate of system design interviews. Databases make the choice visible: an index turns an O(n) scan of a table into an O(log n) B-tree lookup, which is why adding the right index can take a query from seconds to milliseconds. Overflow and modulo matter in production too: money is kept in a <code>long</code> number of paise or in <code>BigDecimal</code>, never in a float, and counters that can pass 2·10⁹ are <code>long</code>.</p>`,

  deeper: `<p><b>Why "about 10⁸".</b> A core at 3–4 GHz runs a few billion cycles a second. A simple step on data already in the cache takes about one cycle or less, which is why the tight loop reached 4·10⁹ additions per second. A read that misses the caches waits for main memory, and the measurement above shows what that does: about 10⁸ random reads per second. A boxed <code>HashMap</code> lookup computes a hash, follows a reference to a node and another to an <code>Integer</code>, and calls <code>equals</code>, so it costs dozens of simple steps. The JIT also needs time: the first calls of a method run in the interpreter, which is why benchmarks warm up first.</p>
<p><b>Other tables.</b> The USACO Guide draws the lines a little differently (n ≤ 400 for O(n³), n ≤ 7 500 for O(n²), n ≤ 5·10⁵ for O(n log n)), and adds a row for O(n√n) at about 7·10⁴. The exact numbers matter less than the shape: each step up the table divides the allowed n by a large factor.</p>
<p><b>Worst-case inputs exist.</b> Judges include tests built to hit your worst case: sorted inputs for a naive quicksort, inputs that collide in a hash table, a path graph for a recursion. The Java 8 documentation said its primitive sort offers O(n log n) "on many data sets"; the Java 21 documentation says "on all data sets", and the Java 21 source falls back to heap sort when the recursion gets too deep. Plan for the worst case the constraints allow, not for random data.</p>
<p><b>Multiple test cases.</b> When a file holds T test cases, the cost is the sum over all of them. Allocating an array of the maximum size for every test case costs T times the maximum, even if the cases are small; reuse one array or size it per case.</p>`,

  interview: {
    answer: `<p>"Before I design anything I read the constraints. n is up to ten to the five and the values up to ten to the nine. At roughly ten to the eight simple steps per second, an O(n squared) solution would be ten to the ten steps, far too slow, so I'm aiming for O(n log n) or better. The sum of all values can reach about ten to the fourteen, so I'll keep it in a long. If n were only up to twenty, I would think about trying every subset instead."</p>`,
    followups: [
      { q: "What if I don't give you any constraints?", a: "I would ask how large n can get and whether values can be negative or overflow an int. If the answer is only \"large\", I would assume something like 10⁵ to 10⁶, say that assumption aloud and aim for O(n log n) or O(n)." },
      { q: "Could an O(n²) solution pass for n = 10⁴?", a: "Probably, if the inner step is simple: 10⁸ simple steps take well under a second in Java, and 1.3·10⁸ pair comparisons took 30 ms on the course machine. With a HashMap lookup or an allocation in the inner loop it could take seconds, so I would only choose it when nothing faster is obvious." }
    ]
  },

  recall: {
    line: "About 10⁸ simple steps per second in Java (a rule of thumb); n ≤ 10: n!, 20: 2ⁿ, 500: n³, 5 000: n², 10⁶: n log n, larger: log n or O(1); sums of many ints need long; modulo means reduce at every step in long.",
    cards: [
      { front: "The constraints table: which class does each n allow? n ≤ 10, 20, 500, 5 000, about 10⁶, larger.", back: "n!, 2ⁿ (or 2ⁿ·n), n³, n², n log n or n, and log n or O(1) for larger values. Each row comes from about 10⁸ operations per second." },
      { front: "Roughly how many simple operations does Java manage per second, and why is it only a rule of thumb?", back: "About 10⁸. On the course machine a tight loop of additions ran at about 4·10⁹ per second, random reads at about 10⁸ and boxed HashMap lookups at about 3·10⁷: one \"step\" varies a hundredfold." },
      { front: "2·10⁵ values, each up to 10⁹: can their sum live in an int?", back: "No. The sum reaches 2·10¹⁴, past Integer.MAX_VALUE = 2 147 483 647, and the int wraps round silently (it can even look positive and plausible). Use long." },
      { front: "What does \"return the answer modulo 10⁹ + 7\" tell you, and how do you multiply safely?", back: "The real answer is astronomically large, so you count rather than list. Reduce after every operation and multiply in long: (long) a * b % MOD." }
    ]
  },

  references: [
    { title: "CSES Problem Set (time and memory limits shown on every task)", url: "https://cses.fi/problemset/" },
    { title: "USACO Guide: Time Complexity, common complexities and constraints", url: "https://usaco.guide/bronze/time-comp" },
    { title: "Java Language Specification, Java SE 21: §4.2.1 Integral Types and Values", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.2.1" }
  ],

  quick: [
    { type: "single", q: "A constraint says n ≤ 3000. Which is the most expensive class that fits comfortably?",
      options: [
        { t: "O(n log n)", ok: false, why: "It fits easily (about 36 000 steps), but O(n²) fits too, so it is not the most expensive one that fits." },
        { t: "O(n²)", ok: true, why: "3000² = 9·10⁶, well within 10⁸." },
        { t: "O(n³)", ok: false, why: "3000³ = 2.7·10¹⁰, hundreds of times the budget." },
        { t: "O(2ⁿ)", ok: false, why: "2³⁰⁰⁰ is far beyond any budget; 2ⁿ only works up to about n = 25." }
      ] },
    { type: "short", q: "What is the value of Integer.MAX_VALUE? Write the whole number.",
      answers: ["2147483647", "2,147,483,647", "2 147 483 647", "2^31 - 1", "2^31-1"], why: "2³¹ − 1 = 2 147 483 647, about 2.1·10⁹. One more wraps round to Integer.MIN_VALUE, −2 147 483 648." },
    { type: "multi", q: "A problem has n ≤ 20 items. Which approaches fit in about 10⁸ operations?",
      options: [
        { t: "Try every subset: 2ⁿ", ok: true, why: "2²⁰ = 1 048 576." },
        { t: "Try every subset and spend O(n) checking each one", ok: true, why: "2²⁰ · 20 ≈ 2·10⁷, still well within the budget." },
        { t: "Try every order of the items: n!", ok: false, why: "20! ≈ 2.4·10¹⁸. Orders are only feasible up to about n = 10 or 11." },
        { t: "Three nested loops over the items: n³", ok: true, why: "20³ = 8000: tiny. Small n does not force an exponential method; it only allows one." }
      ] }
  ]
};
