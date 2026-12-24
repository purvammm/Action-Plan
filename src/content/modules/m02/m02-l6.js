// Lesson 2.6 · Judge-style programs: BufferedReader with StringTokenizer and a byte-buffer reader,
// one StringBuilder or a PrintWriter for output, reading until end of input, multiple test cases,
// why Scanner is slow on large inputs, deep recursion and StackOverflowError, iterative rewrites,
// and a thread with a larger stack. Outputs recorded with Java 21.0.13; the timings and depths
// were measured on the course build machine and are labelled with it.
const MACHINE = "Intel Xeon Platinum 8488C, 8 vCPUs, Linux, Java 21.0.13 (Amazon Corretto), 24 December 2026";

export default {
  id: "m02-l6",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l3", "m02-l4"],

  simple: `<p>On CSES, AtCoder, Codeforces and in many online assessments, your program reads the whole input from standard input and prints the whole answer to standard output, against a time limit. With large inputs, how you read and print can cost more time than the algorithm. A buffered reader with a tokenizer, and one output buffer printed once, is the template that works everywhere. A recursion that goes a million calls deep needs care too, because each call takes stack space.</p>`,

  analogy: {
    text: `<p>Loading a goods train. Carrying parcels one at a time from the warehouse to the wagon, and waiting for the guard to sign for each one, is <code>System.out.println</code> in a loop: every line is handed over separately. Filling a trolley and moving it once is a <code>StringBuilder</code> printed at the end. On the way in, <code>Scanner</code> is a clerk who reads each parcel label with a magnifying glass; <code>BufferedReader</code> reads the whole manifest page at a time.</p>`,
    limit: `<p>A real trolley has a weight limit, while a <code>StringBuilder</code> keeps growing until memory runs out, so for an output of hundreds of megabytes you write in chunks (a <code>PrintWriter</code> over a buffered stream does that for you).</p>`
  },

  how: `<p><b>The judge model.</b> The judge runs your <code>public class Main</code> once per test file, pipes the file into standard input, collects standard output, and compares it with the expected answer, usually token by token, under a time limit per test (CSES shows 1.00 s for its first problem, Weird Algorithm, checked on 24 December 2026). Your program must read exactly the format described, print nothing else (no prompts, no debug lines), and finish within the limit including input and output.</p>
<p><b>Reading: <code>BufferedReader</code> with <code>StringTokenizer</code>.</b> This is the template the course's CSES pages use. <code>new BufferedReader(new InputStreamReader(System.in), 1 &lt;&lt; 16)</code> reads the input in 64 KB blocks; <code>readLine()</code> returns one line, or <code>null</code> at the end of input. A small <code>next()</code> helper refills a <code>StringTokenizer</code> from the next line whenever the current one runs out, so numbers can be split across lines in any way, and <code>Integer.parseInt(next())</code> or <code>Long.parseLong(next())</code> converts each token. <code>line.split(" ")</code> also works, but it builds a new array and new strings for every line, and it returns empty strings when a line starts with a space or has two spaces in a row (<code>"12  7".split(" ")</code> gives <code>[12, , 7]</code>); <code>trim().split("\\\\s+")</code> avoids that at the cost of a regular expression.</p>
<p><b>Reading faster: a byte-buffer reader.</b> For a few million numbers, read raw bytes from <code>System.in</code> into your own 64 KB array with <code>read(buf, 0, buf.length)</code> and build each number digit by digit (<code>x = x * 10 + (c - '0')</code>, the char arithmetic of lesson 2.1), handling a leading <code>-</code>. It creates no <code>String</code> objects at all. Return a sentinel when <code>read</code> gives −1, and the same loop reads until end of input.</p>
<p><b>Why <code>Scanner</code> is slow.</b> <code>Scanner</code> matches every token against a regular expression and works through an internal buffer of 1 024 characters (a constant in the JDK 21 source). Timed with <code>ReadTiming.java</code> on ${MACHINE}, a machine shared with other jobs, reading one million numbers (9.9 MB of text, generated in memory) took:</p>
<table>
<thead><tr><th>Reader</th><th>10⁶ numbers (4 runs)</th><th>2 × 10⁵ numbers (1 run)</th></tr></thead>
<tbody>
<tr><td><code>Scanner.nextInt()</code></td><td>535 to 615 ms</td><td>156 ms</td></tr>
<tr><td><code>BufferedReader</code> + <code>StringTokenizer</code></td><td>82 to 132 ms</td><td>28 ms</td></tr>
<tr><td>byte-buffer reader</td><td>18 to 26 ms</td><td>9 ms</td></tr>
</tbody>
</table>
<p>All three computed the same sum in every run. Run by run, <code>Scanner</code> was 5 to 7 times slower than the tokenizer and 24 to 32 times slower than the byte reader. On a judge machine that is slower than this one, with a 1-second limit and an O(n log n) algorithm to run as well, half a second of reading is the difference between accepted and "time limit exceeded".</p>
<p><b>Printing: one buffer.</b> <code>System.out</code> is a <code>PrintStream</code> that flushes on every <code>println</code> (the JDK 21 source builds it over a 128-byte buffer with automatic flushing), so a loop of a million <code>println</code> calls hands a million separate writes to the operating system. <code>PrintTiming.java</code> wrote one million numbers, one per line, into a file through a stream built the same way, on the same machine: over four runs, <code>println</code> per line took 716 to 862 ms, one <code>StringBuilder</code> printed once took 27 to 50 ms, and a <code>PrintWriter</code> over a <code>BufferedWriter</code>, flushed once, took 103 to 151 ms. Printing through the real <code>System.out</code> redirected to a file took 1.32 to 1.37 s per line-by-line run. So append every answer to one <code>StringBuilder</code> and call <code>System.out.print(out)</code> once, or use a <code>PrintWriter</code> and call <code>flush()</code> (or <code>close()</code>) at the end: a <code>PrintWriter</code> that is never flushed prints nothing.</p>
<p><b>Until end of input, and many test cases.</b> When the input has no count, loop until the reader says it is finished: <code>while ((line = in.readLine()) != null)</code> for lines, or a sentinel from the byte reader for numbers. When it starts with a count t of test cases, read t, then handle each case completely: reset every piece of state that belongs to one case (counters, maps, arrays sized by n), read its input, solve, and append its answer to the one output buffer. State left over from the previous case is a classic wrong answer that passes the first sample.</p>
<p><b>Deep recursion and <code>StackOverflowError</code>.</b> Every method call pushes a frame onto the thread's stack (lesson 1.2), and the stack has a fixed size. On this machine the default is 1 MB (<code>ThreadStackSize = 1024</code> KB, as <code>java -XX:+PrintFlagsFinal -version</code> reports). <code>DepthProbe.java</code> measured how deep a one-argument method gets before <code>StackOverflowError</code>, in eight runs: 20 933 to 22 263 calls on the main thread at the first attempt, 23 578 or about 58 940 at a second attempt in the same run, once the JIT had compiled the method into smaller frames, and 32.0 to 33.5 million calls on a thread created with a 512 MB stack. A depth-first search over a path of 10⁵ or 10⁶ nodes, or a recursion on n up to 10⁶, therefore overflows the default stack, and how deep you get is not even predictable.</p>
<p><b>Two fixes.</b> The portable one is an <i>iterative rewrite</i>: keep your own stack in an <code>ArrayDeque</code> on the heap, push the start, and loop while it is not empty; the heap has hundreds of megabytes where the thread stack has one. The second is to run the solver on a thread that asks for a larger stack: <code>Thread t = new Thread(null, Main::solve, "solver", 1L &lt;&lt; 29); t.start(); t.join();</code>. The fourth constructor argument is a request: the <code>Thread</code> documentation says that on some platforms it may have no effect at all, and a judge can cap it, so use it only where it is known to work and keep the iterative version in mind. The course's own judge harness (<code>run-tests.sh</code>) starts your program with <code>-Xss64m</code>, a 64 MB stack, so a deep recursion that passes there can still fail on a judge with the default stack. In <code>DeepRecursion.java</code>, one million nested calls overflow on the main thread, succeed on a 512 MB thread, and need no deep stack at all as a loop.</p>
<p>This lesson's first problem is a short simulation whose whole difficulty is in the types and the output, so use the template.</p>`,

  diagrams: [
    {
      id: "one-buffer", title: "One write instead of a million: printing through a buffer",
      alt: "Left: a program calls System.out.println one million times; each call flushes, so a million small writes go to standard output, which took 716 to 862 ms into a file on the course machine. Right: the program appends every line to one StringBuilder in memory and prints it once at the end: one large write, which took 27 to 50 ms.",
      svg: `<svg viewBox="0 0 640 220" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="22">println per line</text>
<rect class="c-box" x="20" y="40" width="120" height="44" rx="8"/><text class="t" x="80" y="67" text-anchor="middle">your program</text>
${[0, 1, 2, 3, 4].map(k => `<path class="ar" d="M 142 ${48 + k * 7} L 226 ${48 + k * 7}"/>`).join("")}
<rect class="c-alt" x="232" y="40" width="70" height="44" rx="8"/><text class="t-s" x="267" y="67" text-anchor="middle">stdout</text>
<text class="t-s" x="20" y="110">10⁶ calls, 10⁶ flushes</text>
<text class="t-s" x="20" y="128">716–862 ms into a file</text>
<text class="t t-b" x="340" y="22">one StringBuilder</text>
<rect class="c-box" x="340" y="40" width="110" height="44" rx="8"/><text class="t" x="395" y="67" text-anchor="middle">your program</text>
<path class="ar" d="M 452 62 L 476 62"/>
<rect class="c-hl" x="480" y="40" width="70" height="44" rx="8"/><text class="t-s" x="515" y="60" text-anchor="middle">String-</text><text class="t-s" x="515" y="75" text-anchor="middle">Builder</text>
<path class="ar" d="M 552 62 L 572 62"/>
<rect class="c-alt" x="576" y="40" width="56" height="44" rx="8"/><text class="t-s" x="604" y="67" text-anchor="middle">stdout</text>
<text class="t-s" x="340" y="110">10⁶ appends in memory, 1 print</text>
<text class="t-s" x="340" y="128">27–50 ms into a file</text>
<text class="t-s" x="20" y="176">Measured with PrintTiming.java, one million numbers, one per line (6.9 MB),</text>
<text class="t-s" x="20" y="194">on the course build machine; a PrintWriter flushed once took 103–151 ms.</text>
</svg>`
    },
    {
      id: "stack-heap", title: "Recursion uses the thread stack; an explicit ArrayDeque uses the heap",
      alt: "Left: the thread stack, 1 MB by default on the course machine, filled with frames visitRecursive(0), visitRecursive(1), visitRecursive(2) and so on; after a few tens of thousands of frames there is no room and StackOverflowError is thrown. Right: the iterative version has one frame on the stack, and its ArrayDeque lives on the heap, which has hundreds of megabytes; it handles one million stations.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="22">recursive: one frame per call</text>
<rect class="c-mute" x="20" y="34" width="250" height="150" rx="8"/>
<text class="t-s" x="145" y="52" text-anchor="middle">thread stack (1 MB by default here)</text>
${[0, 1, 2].map(k => `<rect class="c-box" x="40" y="${148 - k * 30}" width="210" height="26" rx="5"/><text class="t-s t-m" x="145" y="${166 - k * 30}" text-anchor="middle">visitRecursive(${k})</text>`).join("")}
<rect class="c-bad" x="40" y="60" width="210" height="26" rx="5"/><text class="t-s" x="145" y="78" text-anchor="middle">… ~2 × 10⁴ to 6 × 10⁴ frames: full</text>
<text class="t t-b" x="20" y="210">StackOverflowError</text>
<text class="t t-b" x="340" y="22">iterative: one frame</text>
<rect class="c-mute" x="340" y="34" width="120" height="150" rx="8"/>
<text class="t-s" x="400" y="52" text-anchor="middle">thread stack</text>
<rect class="c-box" x="350" y="148" width="100" height="26" rx="5"/><text class="t-s t-m" x="400" y="166" text-anchor="middle">visitIterative</text>
<path class="ar" d="M 452 160 L 500 120"/>
<rect class="c-hl" x="504" y="70" width="120" height="96" rx="8"/>
<text class="t-s" x="564" y="92" text-anchor="middle">heap: ArrayDeque</text>
<text class="t-s" x="564" y="110" text-anchor="middle">push, pop</text>
<text class="t-s" x="564" y="128" text-anchor="middle">hundreds of MB</text>
<text class="t t-b" x="340" y="210">visited 1 000 000</text>
</svg>`
    }
  ],

  example: {
    title: "Judge-style templates: a tokenizer, a byte reader, lines until the end, and deep recursion",
    tabs: [
      { label: "BufferedReader template", file: "practice/examples/m02-l6/tokenizer/Main.java",
        stdin: "2\n3\n12000 45050 9900\n1\n150000\n",
        output: "case 1: 66950 45050\ncase 2: 150000 150000\n" },
      { label: "Byte-buffer reader", file: "practice/examples/m02-l6/bytes/Main.java",
        stdin: "12951 15\n12009 -3\n12431 42\n22209 0\n",
        output: "4 trains, total delay 54 min, worst 12431 (42 min)\n" },
      { label: "Lines until the end", file: "practice/examples/m02-l6/lines/Main.java",
        stdin: "Mumbai Central\n  Surat\n\nVadodara Junction\nAhmedabad\n",
        output: "4 stations, longest name: Vadodara Junction\n" },
      { label: "DeepRecursion.java", file: "practice/examples/m02-l6/DeepRecursion.java",
        output: "main thread: StackOverflowError before the end of the route\nthread with a 512 MB stack: visited 1000000\niterative with an ArrayDeque: visited 1000000\n" }
    ],
    note: `<p>Save the input as <code>input.txt</code> next to the file and run <code>java --source 21 Main.java &lt; input.txt</code>. The three templates are named <code>Main.java</code> with <code>public class Main</code>, so you can drop one straight into a judge-style harness folder. The <b>BufferedReader template</b> handles t test cases and keeps the per-case state inside the loop, so nothing leaks from one case to the next. The <b>byte-buffer reader</b> reads pairs until the end of the input and copes with the negative delay of an early train. <b>Lines until the end</b> trims each line and skips the blank one. <b>DeepRecursion.java</b> needs no input; the timing programs <code>ReadTiming.java</code>, <code>PrintTiming.java</code> and <code>DepthProbe.java</code> in the same folder print different numbers on every machine, which is why their results are quoted above with the machine they ran on rather than shown as fixed output. The M2 lab has you run <code>ReadTiming.java</code> on your own laptop.</p>`
  },

  tryIt: [
    { type: "choose",
      q: `<p>What does this program print?</p><pre><code>PrintWriter out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(System.out)));
for (int i = 1; i &lt;= 3; i++) out.println(i);</code></pre>`,
      options: [
        { t: "1, 2 and 3 on three lines", ok: false, why: "The lines go into the BufferedWriter's buffer, and nothing ever writes the buffer out." },
        { t: "Nothing at all", ok: true, why: "A PrintWriter created this way writes only when flushed or closed, and the program ends without either. The recorded run prints nothing; add out.flush() at the end." },
        { t: "123 on one line", ok: false, why: "println adds a line separator after each number, and in any case nothing is printed here." },
        { t: "It throws an IOException", ok: false, why: "PrintWriter never throws IOException; it records errors internally (checkError()). The output simply stays in the buffer." }
      ] },
    { type: "choose",
      q: `<p>Your recursive depth-first search over a path of 10⁶ stations throws <code>StackOverflowError</code> on the judge. Which fix works on every judge?</p>`,
      options: [
        { t: "Rewrite it with an explicit ArrayDeque as the stack", ok: true, why: "The deque lives on the heap, so the depth is limited by memory, not by the thread's stack size. The recorded run visits all 10⁶ stations this way." },
        { t: "Run the solver on new Thread(null, Main::solve, \"solver\", 1L << 29)", ok: false, why: "It works where the stack-size request is honoured (it did on the course machine), but the Thread documentation says the value may have no effect on some platforms, and judges can cap it." },
        { t: "Catch StackOverflowError and continue", ok: false, why: "The search has already lost its state when the error unwinds the stack; catching it cannot finish the traversal." },
        { t: "Add -Xss512m at the top of Main.java", ok: false, why: "JVM options are given on the command line that starts the JVM, which the judge controls; a source file cannot set them." }
      ] },
    { type: "order",
      q: `<p>Put the steps of a judge-style program with t test cases in order.</p>`,
      items: [
        "Create the reader and one StringBuilder for all the output",
        "Read t",
        "For each test case, reset the state that belongs to one case",
        "Read that case's input and solve it",
        "Append that case's answer to the StringBuilder",
        "After the loop, print the StringBuilder once"
      ],
      explain: `<p>Setting up the reader and the buffer once keeps input and output fast; resetting per-case state before reading prevents answers that depend on the previous case; and printing once at the end replaces t separate flushes with one write.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m02-l6/QuietWriter.java", run: true, output: "" },
    { file: "practice/examples/m02-l6/cheatsheet/Main.java", run: true, stdin: "2\n3\n1 2 3\n2\n4000000000 5\n", output: "6\n4000000005\n" },
    { file: "practice/examples/m02-l6/ReadTiming.java", run: true },
    { file: "practice/examples/m02-l6/PrintTiming.java", run: true },
    { file: "practice/examples/m02-l6/DepthProbe.java", run: true }
  ],

  mistakes: [
    { mistake: `<p>Reading 10⁵ to 10⁶ numbers with <code>Scanner</code>.</p>`,
      fix: `<p>It parsed one million numbers in 535 to 615 ms on the course machine, against 82 to 132 ms for <code>BufferedReader</code> with <code>StringTokenizer</code>. Use the tokenizer template, or the byte reader for several million numbers.</p>` },
    { mistake: `<p>Calling <code>System.out.println</code> once per answer for 10⁵ or more lines.</p>`,
      fix: `<p>Every call flushes. Append to one <code>StringBuilder</code> and print it once, or use a <code>PrintWriter</code> over a <code>BufferedWriter</code> and flush it at the end.</p>` },
    { mistake: `<p>Forgetting <code>flush()</code> on a <code>PrintWriter</code>, or returning early from <code>main</code> before the final print.</p>`,
      fix: `<p>Unflushed output is lost, and the judge sees an empty answer for every test. Flush in one place at the end, and make early exits go through it.</p>` },
    { mistake: `<p>Keeping counters, maps or arrays as fields and not resetting them between test cases.</p>`,
      fix: `<p>The second case then starts from the first case's state. Declare per-case state inside the loop, or clear it at the start of every case.</p>` },
    { mistake: `<p>Recursing as deep as the input is long (a path graph, a linked chain, n up to 10⁶) with the default stack.</p>`,
      fix: `<p>The default 1 MB stack held only about 21 000 to 59 000 calls in the measured runs. Rewrite with an explicit <code>ArrayDeque</code>, or run on a thread with a larger stack where the judge honours it.</p>` }
  ],

  production: `<p>The same lessons apply to batch jobs at work: importing a large CSV file, replaying logs or processing a database export. Production code reads through buffered streams (<code>Files.newBufferedReader</code>, <code>BufferedInputStream</code>) and writes through buffered writers for the reason measured here: every small unbuffered write is a system call. Logging libraries buffer and, in asynchronous modes, move the writing to a background thread so that request threads do not wait on disk. <code>System.out.println</code> in a server is both slow and invisible to log collection, which is why teams use a logging framework instead. Thread stack size is a real tuning knob (<code>-Xss</code> for every thread, or the <code>Thread</code> constructor for one), and code that recurses on input-controlled depth, such as a parser for nested data, is a classic source of <code>StackOverflowError</code> on hostile input, which is why such code is often written iteratively or limits the nesting it accepts.</p>`,

  deeper: `<p><b>Where the time goes in <code>Scanner</code>.</b> Each <code>nextInt()</code> skips delimiters with a regular expression, matches the token against an integer pattern that also accepts locale-specific group separators, and only then parses it. The JDK 21 source reads the input through a 1 024-character buffer. All of that is flexible, and none of it is needed for whitespace-separated integers.</p>
<p><b><code>StreamTokenizer</code>.</b> Some competitors use <code>java.io.StreamTokenizer</code>, which is fast but parses every number as a <code>double</code>, so values above 2⁵³ lose precision (lesson 2.1). The byte reader is just as fast and exact.</p>
<p><b>Output size.</b> A <code>StringBuilder</code> holds the whole output in memory: one byte per character for digits and spaces (compact storage, lesson 2.3), plus up to as much again in spare capacity just after it grows. A million numbers is about 7 MB of text, small next to the 256–512 MB that judges usually allow (CSES allows 512 MB). For outputs of hundreds of megabytes, a <code>PrintWriter</code> over a <code>BufferedWriter</code> streams it out in blocks.</p>
<p><b>Why the measured depth varies.</b> At first a method runs in the interpreter, whose frames are larger; once the JIT compiles it, each frame is smaller, so the same 1 MB holds more calls. That is why a second probe in the same run usually went deeper (about 58 940 calls) and why the first one varied from run to run. Never design a solution around "about 50 000 levels is fine".</p>
<p><b>Tail calls.</b> Java does not remove tail calls, so even a recursion whose last action is the recursive call keeps one frame per level; the rewrite into a loop is yours to do.</p>`,

  interview: {
    answer: `<p>"For a judge-style problem I read the input with a BufferedReader and a StringTokenizer, because Scanner uses regular expressions and was five to seven times slower on a million numbers when I measured it. I collect every answer in one StringBuilder and print it once at the end, since println flushes on every line. With several test cases I reset the per-case state at the top of the loop. And if the recursion depth can reach the input size, say 10⁵, I write it iteratively with an ArrayDeque, because the default thread stack held only a few tens of thousands of calls."</p>`,
    followups: [
      { q: "How would you read input when you don't know how many numbers there are?", a: "Loop until the reader reports the end: readLine() returns null for lines, and my token helper or byte reader returns a sentinel when read() gives −1." },
      { q: "When is a thread with a bigger stack acceptable?", a: "When the judge is known to honour the stack-size argument and an iterative rewrite would make the code much harder to get right, for example a deep tree DP. The Thread documentation says the request may be ignored on some platforms, so the iterative version is the safe default." }
    ]
  },

  recall: {
    line: "Read with BufferedReader + StringTokenizer (or a byte reader), print once from one StringBuilder or a flushed PrintWriter, reset state per test case, and replace deep recursion with an ArrayDeque.",
    cards: [
      { front: "Why does Scanner time out on large inputs, and what do you use instead?", back: "It matches every token with regular expressions: 0.54–0.62 s for a million numbers on the course machine against 0.08–0.13 s for BufferedReader with StringTokenizer. Use the tokenizer template or a byte-buffer reader." },
      { front: "What is wrong with System.out.println inside a loop of 10⁶ answers?", back: "System.out flushes on every println, so each line is a separate write: 0.7–1.4 s in the measured runs against 27–50 ms for one StringBuilder printed once." },
      { front: "A PrintWriter over a BufferedWriter prints nothing. What did you forget?", back: "flush() (or close()) at the end of main: the text is still in the buffer when the program exits." },
      { front: "What are the two fixes for StackOverflowError in a deep recursion?", back: "Rewrite it with an explicit ArrayDeque stack (works everywhere), or run the solver on new Thread(null, task, name, stackSize) where the judge honours the size." }
    ]
  },

  references: [
    { title: "Java SE 21 API: java.io.BufferedReader", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/io/BufferedReader.html" },
    { title: "Java SE 21 API: Thread(ThreadGroup, Runnable, String, long) and the stack-size note", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.html#%3Cinit%3E(java.lang.ThreadGroup,java.lang.Runnable,java.lang.String,long)" },
    { title: "CSES Problem Set", url: "https://cses.fi/problemset/" }
  ],

  quick: [
    { type: "single", q: "Which reader does the course's CSES template use for whitespace-separated numbers?",
      options: [
        { t: "new Scanner(System.in) with nextInt()", ok: false, why: "Correct but slow on large inputs: it was 5 to 7 times slower than the tokenizer in the measured runs." },
        { t: "A BufferedReader with a StringTokenizer refilled from the next line when it runs out", ok: true, why: "It reads in large blocks and splits tokens without regular expressions; the CSES reference solutions use exactly this helper." },
        { t: "System.console().readLine()", ok: false, why: "The console is for an interactive terminal. With standard input piped from a file, as a judge does, System.console() returned null in a test run on Java 21." }
      ] },
    { type: "short", q: "BufferedReader.readLine() returns what at the end of the input?",
      answers: ["null"], why: "It returns null when no more lines are available, so while ((line = in.readLine()) != null) reads until the end." },
    { type: "single", q: "Your program appends a million answers to one StringBuilder and prints it once. Roughly how did that compare with one println per answer in the measured runs?",
      options: [
        { t: "About the same: printing is printing", ok: false, why: "println flushes every line; the measured difference was more than ten times." },
        { t: "Much faster: 27–50 ms against 716–862 ms into a file", ok: true, why: "One large write replaces a million flushes. On the real System.out redirected to a file, println per line took 1.32–1.37 s." },
        { t: "Slower, because building the StringBuilder copies the text", ok: false, why: "append is amortised O(1) per character, and toString copies once; that is small next to a million system calls." }
      ] }
  ]
};
