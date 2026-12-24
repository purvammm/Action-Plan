// Module 2 · Java for DSA: module-level content. The lessons live in m02-l1.js … m02-l6.js next to
// this file. The lab runs CSES 1068 through the judge-style harness that the build writes to
// labs/m02/CSES1068/, plus labs/m02/ReadTiming.java. Lab outputs were recorded with Java 21.0.13
// (Amazon Corretto) on the course build machine: the stub, a correct solution and two planted bugs.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ bash run-tests.sh
FAIL  01               35 ms
      first difference at token 1: expected 3, got (end of output)
FAIL  02               35 ms
      first difference at token 1: expected 1, got (end of output)
...
FAIL  08               39 ms
      first difference at token 1: expected 704511, got (end of output)
FAIL  09               37 ms

0 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 0/9 000000000 0smfq77`;
const GOOD_RUN = `$ bash run-tests.sh
PASS  01               35 ms
PASS  02               37 ms
PASS  03               37 ms
PASS  04               37 ms
PASS  05               37 ms
PASS  06               37 ms
PASS  07               36 ms
PASS  08               36 ms
PASS  09               36 ms

9 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 9/9 111111111 03ywma0`;
const INT_RUN = `$ bash run-tests.sh
PASS  01               35 ms
PASS  02               35 ms
PASS  03               38 ms
PASS  04               37 ms
PASS  05               38 ms
TLE   06             2094 ms
      stopped after 2 s (time limit)
PASS  07               36 ms
FAIL  08               36 ms
      first difference at token 46: expected 2635518706, got -1659448590
TLE   09             2101 ms
      stopped after 2 s (time limit)

6 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 6/9 111110100 0n5lyqf`;
const FLUSH_RUN = `$ bash run-tests.sh
FAIL  01               45 ms
      first difference at token 1: expected 3, got (end of output)
...
FAIL  09               49 ms

0 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 0/9 000000000 0smfq77`;
const TIMING_RUN = `$ java --source 21 ReadTiming.java
1000000 numbers, 9889224 bytes of input
Scanner                             535 ms   sum 500171711266402
BufferedReader + StringTokenizer    107 ms   sum 500171711266402
byte-buffer reader                   19 ms   sum 500171711266402

$ java --source 21 ReadTiming.java 200000
200000 numbers, 1977787 bytes of input
Scanner                             156 ms   sum 100114965228544
BufferedReader + StringTokenizer     28 ms   sum 100114965228544
byte-buffer reader                    9 ms   sum 100114965228544`;
const INT_BUG = `        int n = Integer.parseInt(in.readLine().trim());   // planted bug 1`;
const FLUSH_BUG = `        PrintWriter out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(System.out)));
        out.print(n);
        while (n != 1) {
            n = (n % 2 == 0) ? n / 2 : 3 * n + 1;
            out.print(" " + n);
        }
        out.println();                                   // planted bug 2: no out.flush()`;

export default {
  id: "m02",

  intro: `<p>This module is the Java that decides whether a correct idea becomes accepted code. Most wrong answers from a sound algorithm come from a handful of language facts: an <code>int</code> that wraps around silently, a remainder that comes out negative, an <code>Integer</code> compared with <code>==</code>, a 2-D array copied only on the surface, a string built one character at a time, or a reader that is too slow for a million numbers. Each lesson takes one group of those facts, shows every one of them in a program you can run, and measures the costs instead of asserting them: numbers and characters (2.1), bit operations, the one pattern lesson of the module (2.2), arrays and strings in memory (2.3), collections and their costs, with the cost table the rest of the course relies on (2.4), clean Java 21 for interviews (2.5), and judge-style input, output and deep recursion (2.6).</p>
<p>It builds on M1's tracing and memory model (frames, heap objects, references), and everything after it assumes it: the cost table is how you will state complexities from M3 on, records are the keys of every BFS over states, and the judge template is the starting point of every CSES and AtCoder page. Each lesson ends with a guided first problem: <a href="#/problem/P0007">Reverse Integer</a>, <a href="#/problem/P0231">Power of Two</a>, <a href="#/problem/P0344">Reverse String</a>, <a href="#/problem/P1207">Unique Number of Occurrences</a>, <a href="#/problem/P1496">Path Crossing</a> and CSES 1068 <a href="#/problem/CSES1068">Weird Algorithm</a>, which is also the lab.</p>`,

  objectives: [
    "Choose int or long from the constraints, place the cast before the operation, and detect overflow with a check that cannot overflow itself or with Math.addExact in a test.",
    "Predict / and % for negative operands, use Math.floorMod and Math.ceilDiv where an index or a rounded-up count is needed, and use char arithmetic such as c − 'a' correctly.",
    "Test, set, clear and toggle bits, use x & (x − 1) and x & −x, and enumerate every subset of n ≤ 20 items as an int mask, with the cost derived.",
    "Copy arrays and 2-D arrays without accidental sharing, and build strings in O(n) with a StringBuilder, explaining with measurements why += in a loop is O(n²).",
    "Pick the Java collection for a job from its costs (ArrayList, ArrayDeque, HashMap, TreeMap, PriorityQueue) and avoid the boxed ==, remove(int), comparator subtraction and mutated-key traps.",
    "Write clean Java 21 for interviews: records as hash keys, helper methods, early returns, arrow switch and sequenced collections, keeping Java 25 conveniences for local experiments only.",
    "Write a judge-style program with a fast reader and one output buffer, handle several test cases and end of input, and replace deep recursion with an explicit stack."
  ],

  quiz: [
    { type: "single", q: "int lo = 1_500_000_000, hi = 2_000_000_000; int mid = (lo + hi) / 2; What is mid?",
      options: [
        { t: "1750000000", ok: false, why: "That is the true midpoint, but lo + hi is computed in int and wraps before the division." },
        { t: "-397483648", ok: true, why: "3 500 000 000 wraps to −794 967 296, and half of it is −397 483 648. The recorded run of Overflow.java prints exactly this; lo + (hi − lo) / 2 gives 1750000000." },
        { t: "It throws ArithmeticException", ok: false, why: "int arithmetic never reports overflow; only the Math.*Exact methods throw." },
        { t: "It does not compile, because the sum is too large", ok: false, why: "The compiler does not evaluate the sum of two variables; the literals themselves fit in an int." }
      ] },
    { type: "match", q: "Match each Java expression with its value.",
      pairs: [["-7 / 2", "-3"], ["-7 % 3", "-1"], ["Math.floorMod(-7, 3)", "2"], ["Math.floorDiv(-7, 2)", "-4"]],
      why: "/ rounds towards zero and % keeps the sign of the left operand, so (a / b) * b + a % b == a. floorDiv rounds down and floorMod takes the sign of the divisor. All four values come from the recorded run of DivisionAndModulo.java." },
    { type: "single", q: "int a = 100_000, b = 100_000; long x = a * b; What does x hold?",
      options: [
        { t: "10000000000", ok: false, why: "That needs the multiplication to happen in long; here both operands are int." },
        { t: "1410065408, a wrapped int product widened afterwards", ok: true, why: "The product is computed in int and wraps, then the wrong value is widened. The recorded run prints 1410065408; (long) a * b gives 10000000000." },
        { t: "Long.MAX_VALUE, because the result is clamped", ok: false, why: "Java never clamps integer results; they wrap modulo 2³² or 2⁶⁴." }
      ] },
    { type: "short", q: "What is 52 & -52? (52 is 110100 in binary.)",
      answers: ["4"], why: "x & −x keeps only the lowest set bit, which for 110100 is bit 2, the value 4. The recorded run of lesson 2.2's PredictBits.java prints 48 4 for x & (x − 1) and x & −x." },
    { type: "multi", q: "Which statements about Java bit operations are true?",
      options: [
        { t: "1 << 32 evaluates to 1 for an int", ok: true, why: "Only the low 5 bits of an int shift distance are used, so the distance 32 acts as 0; the recorded run of RunningDays.java prints 1 << 32 = 1." },
        { t: "-16 >>> 2 is -4", ok: false, why: ">>> shifts in zeros, giving 1073741820; it is -16 >> 2 that gives -4." },
        { t: "The masks 0 to (1 << n) − 1 list every subset of n items exactly once", ok: true, why: "Every subset has exactly one binary number whose set bits are its items, so the map from masks to subsets is a bijection." },
        { t: "x & 1 == 0 compiles and tests whether x is even", ok: false, why: "== binds tighter than &, so it means x & (1 == 0), an int with a boolean, which javac rejects. Write (x & 1) == 0." }
      ] },
    { type: "single", q: "A problem gives n ≤ 20 halts and asks for the best subset to add. You check every subset with the mask loop and n bit tests each. About how many basic steps is that, and is it fine in Java?",
      options: [
        { t: "About 2 × 10⁷ (2²⁰ masks × 20 tests): fine, well under a second", ok: true, why: "2²⁰ is about 10⁶ masks, and O(2ⁿ · n) is about 2 × 10⁷ simple operations." },
        { t: "About 20² = 400: trivially fine", ok: false, why: "That would be one pass per pair of items, not one per subset." },
        { t: "About 20! ≈ 2.4 × 10¹⁸: hopeless", ok: false, why: "That counts orderings (permutations), not subsets." }
      ] },
    { type: "single", q: "int[][] grid = new int[3][]; Arrays.fill(grid, new int[2]); grid[2][1] = 4; What is grid[0][1]?",
      options: [
        { t: "0, because grid[0] is a different row", ok: false, why: "Arrays.fill stored one and the same int[2] in all three slots." },
        { t: "4", ok: true, why: "All three slots refer to one row, so the write through grid[2] is seen through grid[0]. The recorded ArrayBasics.java run shows [[5, 0], [5, 0], [5, 0]] for the same trap." },
        { t: "It throws NullPointerException, because the rows were never created", ok: false, why: "Arrays.fill gave every slot a reference to the one row it created." }
      ] },
    { type: "multi", q: "Which of these calls copy characters, so that they cost time and memory proportional to the length involved?",
      options: [
        { t: "s.substring(b, b + k)", ok: true, why: "Since Java 7 update 6 it copies the k characters into a new String: 50 040 bytes for 50 000 characters in the recorded CopyCost.java run." },
        { t: "s.toCharArray()", ok: true, why: "It returns a new char[] with every character, 2 bytes each: 200 016 bytes for 100 000 characters in the recorded run." },
        { t: "s.charAt(i)", ok: false, why: "It reads one character in O(1); the recorded run measured 0 bytes allocated." },
        { t: "s.length()", ok: false, why: "The length is known from the stored array, so it is O(1)." }
      ] },
    { type: "single", q: "A HashMap<String, Integer> counts bookings. Both Pune and Agra have 200. What does count.get(\"Pune\") == count.get(\"Agra\") return?",
      options: [
        { t: "true, because both counts are 200", ok: false, why: "== on Integer compares references, not values." },
        { t: "false, because 200 is outside the Integer cache of −128 to 127", ok: true, why: "Each count is a separate Integer object above 127; the recorded BoxedEquality.java run prints false at 200 each and true at 100 each." },
        { t: "It does not compile, because == cannot compare Integer objects", ok: false, why: "== on references compiles; it just compares identity, which is the trap." }
      ] },
    { type: "match", q: "Match each operation with its cost in Java 21 (n elements).",
      pairs: [["TreeMap.ceilingKey(x)", "O(log n)"], ["HashSet.contains(x)", "O(1) expected"], ["ArrayList.contains(x)", "O(n)"], ["Arrays.sort(int[])", "O(n log n)"]],
      why: "A red-black tree answers ceiling queries in O(log n); a hash set finds a bucket in expected O(1); a list has to scan with equals; and the JDK's dual-pivot quicksort, with its heap-sort fallback, sorts primitives in O(n log n)." },
    { type: "multi", q: "Which comparators sort an Integer[] into increasing order correctly for every int value?",
      options: [
        { t: "Integer::compare", ok: true, why: "It compares without subtracting, so it never overflows; the recorded run sorts [-2000000000, 2000000000, 0] correctly with it." },
        { t: "Comparator.naturalOrder()", ok: true, why: "It uses Integer.compareTo, which is safe for every value." },
        { t: "(x, y) -> x - y", ok: false, why: "The subtraction overflows for values far apart; the recorded run sorted [-2000000000, 2000000000, 0] into [0, 2000000000, -2000000000]." },
        { t: "(x, y) -> x > y ? 1 : 0", ok: false, why: "It never returns a negative number, which breaks the comparator contract; in the recorded run a list sorted with this rule stayed unsorted." }
      ] },
    { type: "single", q: "You store visited grid cells in a HashSet and look them up with new objects. Which element type works?",
      options: [
        { t: "int[] {r, c}", ok: false, why: "Arrays use identity equals and hashCode; the recorded run prints false for contains(new int[]{2, 3})." },
        { t: "record Cell(int r, int c) {}", ok: true, why: "A record's equals and hashCode come from its components; the recorded run prints true for contains(new Cell(2, 3))." },
        { t: "A class Cell with public int fields and no equals or hashCode", ok: false, why: "It inherits identity equality from Object, so it fails exactly like the array." }
      ] },
    { type: "short", q: "In which Java release did compact source files, instance main methods and IO.println become final features? (A number.)",
      answers: ["25", "java 25", "jdk 25"], why: "JEP 512 finalised them in Java 25, after previews from JDK 21 on. The course stays at the Java 21 language level, so they are local only, and java --source 21 rejects such a file." },
    { type: "order", q: "Order the readers from slowest to fastest for one million numbers, as measured in lesson 2.6.",
      items: ["Scanner.nextInt()", "BufferedReader with StringTokenizer", "A byte-buffer reader that parses digits by hand"],
      why: "On the course machine, Scanner took 535 to 615 ms, the tokenizer 82 to 132 ms and the byte reader 18 to 26 ms. Scanner matches every token with regular expressions; the byte reader creates no Strings at all." },
    { type: "single", q: "Your recursive DFS over a path of 10⁶ stations throws StackOverflowError on the judge. What is the fix that works on every judge?",
      options: [
        { t: "Rewrite the traversal with an explicit ArrayDeque as the stack", ok: true, why: "The deque lives on the heap, so the depth is limited by memory, not by the thread stack; the recorded DeepRecursion.java run visits all 10⁶ stations this way." },
        { t: "Run it on a thread created with a 512 MB stack", ok: false, why: "It worked on the course machine, but the Thread documentation says the stack size may be ignored on some platforms, and judges can cap it." },
        { t: "Catch StackOverflowError and return the partial answer", ok: false, why: "The traversal is incomplete, so the answer is wrong; catching the error only hides that." }
      ] }
  ],

  lab: {
    title: "Run Weird Algorithm through the judge-style harness, then break it twice",
    problem: "CSES1068",
    goal: `<p>Run the judge-style harness for CSES 1068 <a href="#/problem/CSES1068">Weird Algorithm</a> (lesson 2.6's first problem) from the empty stub to a verified RESULT line, then plant two real bugs from this module, an <code>int</code> that overflows (lesson 2.1) and a <code>PrintWriter</code> that is never flushed (lesson 2.6), and see exactly which tests each one fails. Finally, time <code>Scanner</code> against <code>BufferedReader</code> and a byte reader on your own laptop and compare with the numbers recorded in lesson 2.6. After this lab every CSES and AtCoder page in the course runs the same way.</p>`,
    setup: `<p>You need a JDK, version 21 or newer, with both <code>java</code> and <code>javac</code> on the PATH, because the runner script compiles your <code>Main.java</code> before it runs the tests. M1's lab set this up. In WSL you also need <code>bash</code> (it is there by default); on Windows you can use Windows PowerShell instead. Download <code>CSES1068.zip</code> with the button on this page and unzip it into an empty folder: it holds <code>Main.java</code> (the empty stub), <code>tests/</code> with eight input and output files plus one generated performance test, <code>Checker.java</code>, <code>Gen.java</code>, <code>run-tests.sh</code>, <code>run-tests.ps1</code> and a <code>README.txt</code>. The same files are in the repository under <code>labs/m02/CSES1068/</code>. Download <code>ReadTiming.java</code> from the starter files below into the same folder or any other.</p>`,
    steps: [
      `<p>Check the tools. Both commands must report version 21 or newer:</p><pre><code class="language-bash">java -version
javac -version</code></pre>`,
      `<p>Run the stub before writing any code, to prove that the runner works on its own. In WSL, from the unzipped folder:</p><pre><code class="language-bash">bash run-tests.sh</code></pre><p>On Windows, in PowerShell:</p><pre><code class="language-bash">powershell -ExecutionPolicy Bypass -File run-tests.ps1</code></pre><p>All 9 tests fail with "got (end of output)", because the stub reads nothing and prints nothing, and the last line is a RESULT line with <code>0/9</code>.</p>`,
      `<p>Write the expected outputs by hand before you run your code: input <code>1</code> gives <code>1</code>, and input <code>6</code> gives <code>6 3 10 5 16 8 4 2 1</code>. These are tests 02 and 03. Then look at the constraint n ≤ 10⁶ and decide, with a number, how large a value on the walk can get: test 08's walk from 704511 reaches 56 991 483 520.</p>`,
      `<p>Replace the stub in <code>Main.java</code> with your Weird Algorithm from lesson 2.6 (keep <code>public class Main</code>), run the same command again, and compare with the expected output. Paste the RESULT line into the "Run it locally" box on the Weird Algorithm page.</p>`,
      `<p>Plant bug 1, lesson 2.1's overflow. Change the line that reads n so that the walk uses an <code>int</code>, for example:</p><pre><code>${esc(INT_BUG)}</code></pre><p>Before running, predict which of the tests 04 (n = 2), 05 (27), 06 (113383), 07 (10⁶), 08 (704511) and 09 (837799, the longest walk) will fail, and how: a wrong number, or no end at all? Then run the tests.</p>`,
      `<p>Undo bug 1 and plant bug 2, lesson 2.6's missing flush: print with a <code>PrintWriter</code> and leave out <code>flush()</code>, as in this version of the printing part:</p><pre><code>${esc(FLUSH_BUG)}</code></pre><p>Run the tests, then add <code>out.flush();</code> as the last line of <code>main</code> and run them once more: all 9 pass again.</p>`,
      `<p>Time the three readers on your machine, first on one million numbers and then on 200 000, the size of a typical CSES input:</p><pre><code class="language-bash">java --source 21 ReadTiming.java
java --source 21 ReadTiming.java 200000</code></pre><p>Write down your three times and compare their ratios with the table in lesson 2.6.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 on the course build machine (your times will differ; the RESULT lines must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct Weird Algorithm:</p>
${term(GOOD_RUN)}
<p>Step 5, the <code>int</code> version: the walk from 113383 passes 2³¹ − 1 at step 120, wraps to a negative number and never reaches 1, so tests 06 and 09 hit the 2-second limit, and test 08 prints a wrong value at token 46:</p>
${term(INT_RUN)}
<p>Step 6, the unflushed <code>PrintWriter</code> (cut to the first and last tests): every test receives an empty output.</p>
${term(FLUSH_RUN)}
<p>Step 7, on the course build machine (Intel Xeon Platinum 8488C, 8 vCPUs, Linux):</p>
${term(TIMING_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT CSES1068 s13szx0i 9/9 111111111 03ywma0</code>, and pasting it on the Weird Algorithm page records the attempt as "Passed (local run)". The <code>int</code> version must give <code>6/9</code> with the pass pattern <code>111110100</code>, and the unflushed version <code>0/9</code>. In step 7 the three sums must be equal in each run, and <code>Scanner</code> should be several times slower than the tokenizer on your machine as well.</p>`,
    fixes: [
      { problem: "bash says \"javac: command not found\", or PowerShell says that the term 'javac' is not recognised, although java -version works.", fix: "Only a Java runtime is on the PATH, or a different Java comes first. Install a full JDK 21 or newer (Temurin or Corretto), make sure its bin folder is on the PATH, open a new terminal and check javac -version again." },
      { problem: "PowerShell refuses to run run-tests.ps1 and mentions the execution policy.", fix: "Run it exactly as shown: powershell -ExecutionPolicy Bypass -File run-tests.ps1. That allows this one script for this one run without changing your system's policy. In WSL, use bash run-tests.sh instead." },
      { problem: "Compilation failed: Main.java:3: error: class WeirdAlgorithm is public, should be declared in a file named WeirdAlgorithm.java", fix: "The runner compiles Main.java and runs the class Main. Keep the file name Main.java and the declaration public class Main; rename your own class back if your editor changed it." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The runner leaves two folders next to the files: <code>build/</code> with the compiled classes and <code>out/</code> with each test's output, plus the generated <code>tests/09.in</code>; delete them if you like, they are recreated on the next run. Keep the folder: every judge-style problem in the course uses the same two commands.</p>`,
    reflection: "The int version passed 6 of the 9 tests, including all three samples. Which number in the problem's constraints should have told you to use long before you wrote the first line, and what one-minute calculation would have confirmed it?",
    files: ["labs/m02/ReadTiming.java"]
  },

  summary: `<p><b>Numbers (2.1).</b> <code>int</code> is ±2.1 × 10⁹, <code>long</code> ±9.2 × 10¹⁸; overflow wraps silently. Pick the type from the constraints, cast before the operation (<code>(long) a * b</code>), write the midpoint as <code>lo + (hi - lo) / 2</code>, check before the operation (<code>a &gt; Integer.MAX_VALUE - b</code>), and use <code>Math.addExact</code> in tests. <code>/</code> rounds towards zero and <code>%</code> keeps the left sign: use <code>Math.floorMod</code> for indices and <code>Math.ceilDiv</code> or <code>(a + b - 1) / b</code> to round up. Chars are numbers: <code>c - 'a'</code>. Never add to <code>Integer.MAX_VALUE</code>.</p>
<p><b>Bits (2.2, pattern lesson).</b> Bit i is <code>(x &gt;&gt; i) &amp; 1</code>; set with <code>|</code>, clear with <code>&amp; ~</code>, toggle with <code>^</code>. <code>x &amp; (x - 1)</code> drops the lowest set bit, <code>x &amp; -x</code> keeps it. The masks 0 to <code>(1 &lt;&lt; n) - 1</code> are every subset of n ≤ 20 items, O(2ⁿ · n). <code>&gt;&gt;</code> copies the sign, <code>&gt;&gt;&gt;</code> shifts in zeros; <code>1 &lt;&lt; 32</code> is 1; parenthesise every bit expression; use <code>1L &lt;&lt; i</code> for long masks.</p>
<p><b>Arrays and strings (2.3).</b> New arrays hold 0, <code>false</code> or <code>null</code>. <code>clone</code>, <code>copyOf</code> and <code>Arrays.fill</code> with an object are shallow: clone each row of a 2-D array. Strings never change; <code>s += c</code> in a loop is O(n²) (1.35 to 1.46 s for 160 000 characters on the course machine against under 2 ms with a <code>StringBuilder</code>); <code>substring</code> and <code>toCharArray</code> copy.</p>
<p><b>Collections (2.4).</b> <code>ArrayList</code> O(1) get, amortised O(1) add (capacity × 1.5; 2.43 copies per add measured); <code>ArrayDeque</code> for stacks and queues; <code>HashMap</code>/<code>HashSet</code> O(1) expected; <code>TreeMap</code>/<code>TreeSet</code> O(log n) with floor, ceiling and polls; <code>PriorityQueue</code> O(log n) offer and poll, O(1) peek. Boxing costs about five times the memory of an <code>int[]</code>. Traps: <code>==</code> on <code>Integer</code> (cache −128..127), <code>remove(int)</code> versus <code>remove(Object)</code>, <code>a - b</code> comparators, keys changed after insertion.</p>
<p><b>Clean Java (2.5).</b> <code>record Cell(int r, int c) {}</code> as a value key; arrays are identity keys. Helpers with clear names, guard clauses, <code>var</code> only when the type is on the line, arrow <code>switch</code>, <code>getFirst</code>/<code>getLast</code>/<code>reversed</code>. Java 21 language level; Java 25's compact files and <code>IO.println</code> are local only.</p>
<p><b>Judge-style programs (2.6).</b> <code>BufferedReader</code> + <code>StringTokenizer</code> (or a byte reader), one <code>StringBuilder</code> printed once (or a flushed <code>PrintWriter</code>), per-case state reset, <code>readLine() == null</code> at the end. <code>Scanner</code> was 5 to 7 times slower; <code>println</code> per line about 15 to 30 times slower than one buffer. The default stack held about 21 000 to 59 000 calls: rewrite deep recursion with an <code>ArrayDeque</code>.</p>`,

  cheatsheet: `<p><b>Numbers</b></p>
<table>
<thead><tr><th>Situation</th><th>Write</th><th>Not</th></tr></thead>
<tbody>
<tr><td>Values can pass 2 × 10⁹</td><td><code>long</code>, literals with <code>L</code></td><td><code>int</code>, <code>3_000_000_000</code></td></tr>
<tr><td>Product of two ints</td><td><code>(long) a * b</code></td><td><code>long x = a * b;</code></td></tr>
<tr><td>Midpoint</td><td><code>lo + (hi - lo) / 2</code></td><td><code>(lo + hi) / 2</code></td></tr>
<tr><td>Will <code>a + b</code> overflow? (a, b ≥ 0)</td><td><code>a &gt; Integer.MAX_VALUE - b</code></td><td><code>a + b &gt; Integer.MAX_VALUE</code></td></tr>
<tr><td>Find overflow in tests</td><td><code>Math.addExact</code>, <code>multiplyExact</code>, <code>toIntExact</code></td><td>hoping</td></tr>
<tr><td>Index on a ring, remainder as a key</td><td><code>Math.floorMod(x, n)</code></td><td><code>x % n</code> (−1 % 8 is −1)</td></tr>
<tr><td>Round up a / b (positive)</td><td><code>Math.ceilDiv(a, b)</code> or <code>(a + b - 1) / b</code></td><td><code>a / b + 1</code></td></tr>
<tr><td>Odd test</td><td><code>x % 2 != 0</code> or <code>(x &amp; 1) == 1</code></td><td><code>x % 2 == 1</code></td></tr>
<tr><td>Letter index, digit value</td><td><code>c - 'a'</code>, <code>c - '0'</code>; back: <code>(char) ('a' + i)</code></td><td><code>c + 1</code> as a char</td></tr>
<tr><td>"Infinity"</td><td>skip it before adding, or 10⁹, or <code>long</code></td><td><code>Integer.MAX_VALUE + w</code></td></tr>
</tbody>
</table>
<p><b>Bits</b></p>
<table>
<thead><tr><th>Goal</th><th>Expression</th></tr></thead>
<tbody>
<tr><td>Test, set, clear, toggle bit i</td><td><code>(x &amp; (1 &lt;&lt; i)) != 0</code>, <code>x | (1 &lt;&lt; i)</code>, <code>x &amp; ~(1 &lt;&lt; i)</code>, <code>x ^ (1 &lt;&lt; i)</code></td></tr>
<tr><td>Drop / keep the lowest set bit</td><td><code>x &amp; (x - 1)</code> / <code>x &amp; -x</code></td></tr>
<tr><td>Count, position</td><td><code>Integer.bitCount(x)</code>, <code>Integer.numberOfTrailingZeros(x)</code></td></tr>
<tr><td>Every subset of n ≤ 20 items</td><td><code>for (int mask = 0; mask &lt; (1 &lt;&lt; n); mask++)</code>, full set <code>(1 &lt;&lt; n) - 1</code></td></tr>
<tr><td>Subsets of one mask</td><td><code>for (int sub = mask; sub &gt; 0; sub = (sub - 1) &amp; mask)</code>, then 0</td></tr>
<tr><td>Shifts</td><td><code>&gt;&gt;</code> keeps the sign, <code>&gt;&gt;&gt;</code> shifts in zeros; <code>1L &lt;&lt; i</code> for i ≥ 31</td></tr>
</tbody>
</table>
<p><b>Collections: the costs you quote most</b></p>
<table>
<thead><tr><th>Structure</th><th>Fast operations</th><th>Slow operations</th></tr></thead>
<tbody>
<tr><td><code>ArrayList</code></td><td><code>get</code>, <code>set</code>, <code>add</code> at the end (amortised), <code>getLast</code>: O(1)</td><td><code>add(0, x)</code>, <code>remove(i)</code>, <code>contains</code>: O(n)</td></tr>
<tr><td><code>ArrayDeque</code></td><td><code>push</code>/<code>pop</code>/<code>peek</code>, <code>offer</code>/<code>poll</code> at both ends: O(1)</td><td><code>contains</code>: O(n); no <code>null</code></td></tr>
<tr><td><code>HashMap</code>, <code>HashSet</code></td><td><code>get</code>, <code>put</code>, <code>merge</code>, <code>add</code>, <code>contains</code>: O(1) expected</td><td>iteration order unspecified; <code>containsValue</code>: O(n)</td></tr>
<tr><td><code>TreeMap</code>, <code>TreeSet</code></td><td>everything incl. <code>floorKey</code>, <code>ceilingKey</code>, <code>pollFirstEntry</code>: O(log n)</td><td>view <code>size()</code>: O(k)</td></tr>
<tr><td><code>PriorityQueue</code></td><td><code>peek</code> O(1); <code>offer</code>, <code>poll</code> O(log n); build from a list O(n)</td><td><code>remove(x)</code>, <code>contains</code>: O(n); prints unsorted</td></tr>
<tr><td>Sorting</td><td><code>Arrays.sort(int[])</code>, <code>list.sort(cmp)</code>: O(n log n)</td><td>comparators: <code>Integer.compare</code>, never <code>a - b</code></td></tr>
<tr><td>Strings</td><td><code>charAt</code>, <code>length</code>: O(1); <code>StringBuilder.append</code>: amortised O(1)</td><td><code>substring</code>, <code>+=</code>, <code>toCharArray</code>, <code>equals</code>: O(length)</td></tr>
</tbody>
</table>
<p><b>Traps:</b> <code>Integer == Integer</code> (cache −128..127) · <code>list.remove(int)</code> removes an index · mutated keys · <code>Arrays.fill(grid, row)</code> shares one row · <code>grid.clone()</code> is shallow · <code>var list = new ArrayList&lt;&gt;()</code> is <code>ArrayList&lt;Object&gt;</code> · old <code>switch</code> falls through without <code>break</code>.</p>
<p><b>Judge template</b></p>
<pre><code>import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static String next() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return tokens.nextToken();
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 &lt;&lt; 16);
        StringBuilder out = new StringBuilder();
        int t = Integer.parseInt(next());
        while (t-- &gt; 0) {
            int n = Integer.parseInt(next());          // per-case state lives inside the loop
            long total = 0;
            for (int i = 0; i &lt; n; i++) total += Long.parseLong(next());
            out.append(total).append('\\n');
        }
        System.out.print(out);                          // one write at the end
    }
}</code></pre>
<p><b>Deep recursion:</b> an explicit <code>ArrayDeque</code> stack everywhere; <code>new Thread(null, Main::solve, "solver", 1L &lt;&lt; 29)</code> only where the judge honours the size. <b>Java level:</b> <code>javac --release 21</code>, <code>java --source 21 File.java</code>; Java 25's <code>void main()</code> and <code>IO.println</code> are local only.</p>`,

  references: [
    { title: "Java Language Specification, Java SE 21", url: "https://docs.oracle.com/javase/specs/jls/se21/html/index.html" },
    { title: "Java SE 21 API documentation (java.base)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/module-summary.html" },
    { title: "Java SE 21: Collections Framework Overview", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/doc-files/coll-overview.html" },
    { title: "CSES Problem Set", url: "https://cses.fi/problemset/" },
    { title: "JEP 512: Compact Source Files and Instance Main Methods", url: "https://openjdk.org/jeps/512" }
  ]
};
