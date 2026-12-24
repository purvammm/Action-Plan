// Lesson 4.1 · The call stack. Frames, parameters, local variables and return values, watched in
// the recursion viewer (fib engine); base cases and the "smallest input" question. Every Java
// output quoted here comes from the files in practice/examples/m04-l1/ (run by the tools).
const FRAMES = [
  { label: "fareFrom(fares, 3)", note: "i = 3 · running: i == fares.length, so it returns 0", cls: "c-hl" },
  { label: "fareFrom(fares, 2)", note: "i = 2 · waiting at rest = fareFrom(fares, i + 1)", cls: "c-box" },
  { label: "fareFrom(fares, 1)", note: "i = 1 · waiting at the same line", cls: "c-box" },
  { label: "fareFrom(fares, 0)", note: "i = 0 · waiting at the same line", cls: "c-box" },
  { label: "main", note: "waiting at total = fareFrom(fares, 0)", cls: "c-mute" }
];
const RETURNS = ["0", "60", "145", "265"];

// fib(4): every call as [id, parent, label, x, level]; the leftmost path is the deepest stack.
const FIB = [
  [0, null, "fib(4)", 280, 0], [1, 0, "fib(3)", 160, 1], [2, 0, "fib(2)", 420, 1],
  [3, 1, "fib(2)", 90, 2], [4, 1, "fib(1)", 230, 2], [5, 2, "fib(1)", 360, 2], [6, 2, "fib(0)", 480, 2],
  [7, 3, "fib(1)", 40, 3], [8, 3, "fib(0)", 140, 3]
];
const DEEP = new Set([0, 1, 3, 7]);
const fy = lv => 22 + lv * 56;

export default {
  id: "m04-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l2", "m03-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A recursive method solves a problem by calling itself on a smaller version of the same problem. Every call gets its own frame on the call stack, with its own copies of the parameters and local variables. The newest frame runs while the older ones wait, each frozen at the line that made the call, until an answer comes back to it. The smallest inputs must be answered directly, without another call, or the frames pile up until Java stops the program.</p>`,
  analogy: {
    text: `<p>A passenger at the Mumbai enquiry desk asks for the fare to Ahmedabad. The Mumbai clerk only knows the first leg, ₹120 to Surat, so she writes ₹120 on a slip, puts the passenger on hold and phones the Surat desk with the same question from Surat. Surat knows its leg and phones Vadodara, and Vadodara phones Ahmedabad. The Ahmedabad desk needs no call: from Ahmedabad to Ahmedabad costs nothing. The answers then travel back along the chain, and each desk adds its own leg before replying to the desk that phoned it.</p>`,
    limit: `<p>A clerk on hold can still serve other passengers, but a waiting Java frame does nothing at all until its call returns, and the number of desks that can be on hold at once is fixed by the size of the thread's stack, so a chain of a million calls ends in <code>StackOverflowError</code>.</p>`
  },
  how: `<p><b>Frames.</b> Each time a method is called, the JVM creates a frame for that call: a block of memory with the call's parameters, its local variables and the place in the caller where the result must go. When the method returns, its frame is destroyed and the caller carries on from that place with the returned value. A recursive call is an ordinary call. The new frame has fresh copies of the same variables, so changing <code>i</code> in one frame never changes <code>i</code> in another. Arrays and objects are not copied: every frame that receives <code>fares</code> holds a reference to the one array on the heap (lesson 1.2).</p>
<p><b>A stack of frames.</b> The frames form a stack: the newest frame is on top and is the only one running. A frame can only finish after every frame above it has finished, last in, first out. Stack traces in Java error messages are this stack printed from the top, which is why the deepest call appears first.</p>
<p><b>Down and back up.</b> Code that runs <i>before</i> the recursive call runs on the way down, in the order the calls are made. Code that runs <i>after</i> the call runs on the way back up, in the reverse order, as each frame resumes. The value a call returns replaces the call expression in the frame below it: in <code>int rest = fareFrom(fares, i + 1);</code> the returned number becomes <code>rest</code> in the waiting frame.</p>
<p><b>Base cases and the smallest-input question.</b> A base case is an input the method answers without calling itself. To choose them, ask one question for every recursive call you write: which inputs can it pass on? Each of them must be a base case or strictly closer to one. <code>fib(n − 1) + fib(n − 2)</code> used for n = 2 reaches 1 and 0, so both must be base cases; if only n = 1 were, fib(2) would ask for fib(0), and fib(0) for fib(−1), and nothing would stop the descent. Then check the inputs a caller may pass in directly, such as n = 0 or an empty array. Put the base cases at the top of the method, before any recursive call.</p>
<p><b>A measure that proves it stops.</b> Find a whole number that is never negative and drops by at least one in every call: n, <code>fares.length − i</code>, <code>r + c</code>, <code>hi − lo</code>. If one exists, every chain of calls reaches a base case after at most that many steps. If you cannot name one, the recursion may run for ever.</p>
<p><b>Depth is not the number of calls.</b> The stack space a recursion needs is set by its <i>depth</i>, the longest chain of calls that are open at the same time, multiplied by the size of a frame. Plain Fibonacci makes about 1.6ⁿ calls, but at any moment only one path of its call tree is on the stack, so it is only n frames deep. Java gives each thread a fixed stack: 1 MB by default on 64-bit Linux (<code>-Xss</code> changes it). In our runs with Java 21 that held roughly 8 500 to 59 000 frames of small recursive methods: the exact number depends on the method's parameters and locals, and it changes from run to run because the JIT compiles hot methods into smaller frames. A recursion 10⁵ frames deep therefore needs a loop, an explicit stack, or a thread with a larger stack (lesson 2.6).</p>
<p><b>The explicit stack.</b> Anything a recursion does can be done with a loop and an <code>ArrayDeque</code> of pending work: that is exactly what the JVM does with frames. The template below shows both versions side by side.</p>`,
  diagrams: [
    {
      id: "frames", title: "The call stack at the deepest moment of fareFrom(fares, 0)",
      alt: "Five frames stacked on top of each other. At the bottom is main, waiting at total = fareFrom(fares, 0). Above it are fareFrom with i = 0, i = 1 and i = 2, each waiting at the line rest = fareFrom(fares, i + 1). On top is fareFrom with i = 3, which is running and returns 0 because i equals fares.length. Arrows on the right show the return values travelling down the stack: 0 into the frame for i = 2, then 60 into the frame for i = 1, 145 into the frame for i = 0, and 265 into main. A box on the right shows the one fares array on the heap, 120, 85, 60, which every frame refers to.",
      svg: `<svg viewBox="0 0 620 290" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="14">top of the stack (the running frame)</text>
${FRAMES.map((f, k) => `<rect class="${f.cls}" x="20" y="${22 + k * 50}" width="330" height="42" rx="6"/><text class="t t-b" x="32" y="${39 + k * 50}">${f.label}</text><text class="t-s" x="32" y="${56 + k * 50}">${f.note}</text>`).join("")}
${RETURNS.map((v, k) => `<path class="ar" d="M 372 ${46 + k * 50} L 372 ${84 + k * 50}"/><text class="t-s" x="384" y="${70 + k * 50}">returns ${v}</text>`).join("")}
<text class="t-s" x="456" y="190">heap: int[] fares</text>
${[120, 85, 60].map((v, k) => `<rect class="c-box" x="${456 + k * 48}" y="198" width="44" height="32" rx="4"/><text class="t" x="${478 + k * 48}" y="219" text-anchor="middle">${v}</text>`).join("")}
<text class="t-s" x="456" y="252">every frame's fares refers</text>
<text class="t-s" x="456" y="268">to this one array</text>
</svg>`
    },
    {
      id: "depth", title: "Nine calls, but at most four fib frames at once",
      alt: "The call tree of fib(4). fib(4) calls fib(3) and fib(2). fib(3) calls fib(2) and fib(1). The right-hand fib(2) calls fib(1) and fib(0). The left-hand fib(2) calls fib(1) and fib(0). There are nine calls in all. The leftmost path fib(4), fib(3), fib(2), fib(1) is highlighted: it is the deepest moment, when four fib frames are on the stack. The stack only ever holds one path from the root, never the whole tree.",
      svg: `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
${FIB.filter(n => n[1] != null).map(n => { const p = FIB[n[1]]; return `<line class="ln" x1="${p[3]}" y1="${fy(p[4]) + 28}" x2="${n[3]}" y2="${fy(n[4])}"/>`; }).join("")}
${FIB.map(n => `<rect class="${DEEP.has(n[0]) ? "c-hl" : "c-box"}" x="${n[3] - 36}" y="${fy(n[4])}" width="72" height="28" rx="6"/><text class="t" x="${n[3]}" y="${fy(n[4]) + 19}" text-anchor="middle">${n[2]}</text>`).join("")}
<text class="t-s" x="400" y="190">highlighted: the stack at its deepest,</text>
<text class="t-s" x="400" y="206">4 frames; the tree has 9 calls</text>
</svg>`
    }
  ],
  example: {
    title: "Watching the frames of a fare total, then the order of work",
    tabs: [
      { label: "CallStackDemo.java", file: "practice/examples/m04-l1/CallStackDemo.java",
        output: "call fareFrom(i = 0)\n  call fareFrom(i = 1)\n    call fareFrom(i = 2)\n      call fareFrom(i = 3)\n      return 0 (no segments left)\n    return 60 + 0 = 60\n  return 85 + 60 = 145\nreturn 120 + 145 = 265\ntotal fare = 265\n" },
      { label: "RouteOrder.java", file: "practice/examples/m04-l1/RouteOrder.java",
        output: "outward:  Mumbai -> Surat -> Vadodara -> Ahmedabad\nhomeward: Ahmedabad -> Vadodara -> Surat -> Mumbai\n" }
    ],
    note: `<p>Run each with <code>java --source 21 CallStackDemo.java</code>. In the first program every line is indented by the depth of the frame that printed it: the four "call" lines come first, on the way down, and the "return" lines come back in reverse order, each frame adding its own fare to the value it received. The frame for i = 3 is the base case. In the second program the two methods differ in one thing only, whether the station is appended before or after the recursive call, and that alone reverses the route.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What does <code>show(3)</code> print?</p><pre><code>static void show(int n) {
    if (n == 0) return;
    System.out.print(n + " ");
    show(n - 1);
    System.out.print(n + " ");
}</code></pre>`,
      answer: "3 2 1 1 2 3", accept: ["3 2 1 1 2 3", "321123"],
      explain: `<p>The first print runs on the way down (3, 2, 1). show(0) returns at once. Then each frame resumes after its call and runs the second print, newest frame first: 1, 2, 3. A frame prints its own n both times, because n lives in that frame.</p>` },
    { type: "choose", q: `<p>A method computes <code>f(n) = f(n − 1) + f(n − 3)</code> for every n it does not answer directly, and callers pass any n ≥ 0. Which inputs must be base cases?</p>`,
      options: [
        { t: "Only n = 0", ok: false, why: "f(1) would then ask for f(0) and f(−2), and f(−2) for f(−3) and f(−5): nothing stops the descent." },
        { t: "n = 0, 1 and 2", ok: true, why: "The recursive case is then used only for n ≥ 3, and n − 1 and n − 3 are both at least 0, so every call it makes is a base case or a larger n that is still valid." },
        { t: "n = 0 and n = 1", ok: false, why: "f(2) would ask for f(−1), which is not a valid input." },
        { t: "Every negative n", ok: false, why: "Negative inputs never need answering if the base cases stop the recursion before it gets there; returning something for them hides the bug instead of fixing it." }
      ] },
    { type: "fixbug", q: `<p><code>trips(n)</code> should return how many trips a two-seat shuttle needs for n passengers. <code>trips(4)</code> returns 2, but <code>trips(5)</code> throws <code>StackOverflowError</code>. Fix the base case line.</p>`,
      code: "static int trips(int n) {\n    if (n == 0) return 0;\n    return 1 + trips(n - 2);\n}",
      answer: "if (n <= 0) return 0;", accept: ["if (n <= 0) return 0;", "if (n < 1) return 0;"],
      explain: `<p>From an odd n the recursion goes 5, 3, 1, −1, −3, … and never meets 0. Ask which inputs the recursive call can reach: n − 2 from n = 1 is −1, so the base case has to cover it. With <code>n &lt;= 0</code>, trips(5) returns 3 (both versions were run to check this).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m04-l1/Echo.java", run: true, output: "3 2 1 1 2 3\n" },
    { file: "practice/examples/m04-l1/Shuttle.java", run: true, output: "trips(4) = 2\ntrips(5): StackOverflowError\nfixed trips(5) = 3\n" },
    { file: "practice/examples/m04-l1/StackDepth.java", run: true, output: "default stack: overflow after 1 000 to 100 000 calls: true\n64 MB thread stack: more than 1 000 000 calls: true\n" },
    { file: "practice/examples/m04-l1/QuizUnwind.java", run: true, output: "123\n" }
  ],
  mistakes: [
    { mistake: `<p>Putting the recursive call before the base-case check, so the method calls itself before it ever looks at whether it is done.</p>`, fix: `<p>Base cases go at the top of the method. Read the method as "if this is a smallest input, answer it; otherwise call on something smaller".</p>` },
    { mistake: `<p>A base case that misses an input the recursion can reach: <code>n == 0</code> when the call is on <code>n − 2</code>, or only <code>n == 1</code> when the method also calls <code>n − 2</code>.</p>`, fix: `<p>For each recursive call, write down the inputs it can produce from the smallest recursive input. Each must be a base case or still valid and smaller. Guards such as <code>n &lt;= 0</code> often cover the gaps.</p>` },
    { mistake: `<p>Believing that frames share their local variables, so that a change to <code>i</code> or <code>count</code> deep in the recursion is seen by the caller.</p>`, fix: `<p>Each frame has its own copies of the parameters and locals. Only a returned value, or an object both frames refer to, carries information back (lesson 4.2).</p>` },
    { mistake: `<p>Confusing the number of calls with the depth: expecting plain fib(40) to overflow the stack, or expecting a simple recursion over 10⁵ elements to be fine because it is O(n).</p>`, fix: `<p>Estimate both. fib(40) makes about 3·10⁸ calls but is only 40 deep, so it is slow, not a stack overflow. A linear recursion over 10⁵ elements is fast but 10⁵ deep, beyond Java's default stack.</p>` },
    { mistake: `<p>Passing a copy of the rest of the input to each call (<code>Arrays.copyOfRange(fares, 1, n)</code>, <code>s.substring(1)</code>).</p>`, fix: `<p>Each copy costs O(n), so the recursion becomes O(n²) in time, and the copies of the waiting frames are all alive at once. Pass the array and an index instead.</p>` }
  ],
  production: `<p>Recursion is the natural code for anything nested. Compilers and parsers are the classic case: javac parses Java with a hand-written recursive-descent parser, where each grammar rule is a method that calls the methods for its parts. JSON, XML and HTML documents are trees, and so are file systems, organisation charts and the menus of a UI. Because the call stack is small and fixed, libraries that parse untrusted input cap the nesting depth: since version 2.15, Jackson's <code>StreamReadConstraints</code> rejects JSON nested deeper than 1 000 levels by default, so a hostile document cannot crash the server with <code>StackOverflowError</code>. The most common production <code>StackOverflowError</code> in Java services has no base case at all: two objects that refer to each other, such as a JPA order and its order lines, serialised by Jackson or printed by a generated <code>toString()</code> on both sides, recurse until the stack runs out. Jackson reports it as "Infinite recursion (StackOverflowError)", and the fix is to break the cycle with <code>@JsonManagedReference</code>/<code>@JsonBackReference</code> or <code>@JsonIgnore</code>. When you read a stack trace in a log, you are reading the call stack from the top frame down.</p>`,
  deeper: `<p><b>What a frame holds.</b> The Java Virtual Machine Specification (§2.6) gives each frame an array of local variables (the parameters come first), an operand stack for the bytecode's intermediate values, and a reference to the class's constant pool. A frame is created when its method is invoked and destroyed when the invocation completes, normally or with an exception.</p>
<p><b>No tail-call elimination.</b> Some languages reuse the frame when the recursive call is the very last action (<code>return f(n − 1, acc)</code>). HotSpot does not, so a tail-recursive Java method still needs one frame per call. Rewrite it as a loop: the parameters become loop variables, and the base case becomes the loop's exit condition.</p>
<p><b>Changing the stack size.</b> <code>-Xss</code> sets the default stack size of new threads; <code>new Thread(null, task, "name", stackSize)</code> asks for a size for one thread, which the JVM may round or ignore on some platforms. Some judges run solutions with a large stack and some do not, so check before relying on it (lesson 2.6). In our runs, a thread created with a 64 MB stack held more than a million frames of a small method.</p>
<p><b>Do not catch StackOverflowError to recover.</b> It is an <code>Error</code>, thrown at an unpredictable depth, possibly in the middle of a library call, so the program's state afterwards cannot be trusted. Fix the depth instead. The course's examples catch it only to print what happened.</p>
<p><b>Mutual recursion.</b> Two methods may call each other (<code>isEven(n)</code> calls <code>isOdd(n − 1)</code> and the reverse). The same rules apply: frames for both methods share one stack, and the measure must drop across every call, whichever method makes it.</p>`,
  interview: {
    answer: `<p>"Before I write a recursion I say in one sentence what a call returns, and I pick the base cases by asking which inputs the recursive case can reach: each one has to be a base case or strictly smaller and still valid. I also name the measure that drops in every call, like n or the length of the remaining range, so I know the chain of calls ends. At run time each call gets its own frame on the call stack, with its own parameters and locals. The newest frame runs, the others wait at the line that made the call, and each return value goes back into the frame that was waiting for it. So the time is the number of calls times the work per call, and the extra space is the depth, the longest chain of open calls, not the number of calls: plain Fibonacci makes about 1.6 to the n calls but is only n frames deep. In Java the default stack holds roughly ten thousand small frames, so if the depth could reach ten to the five, I'd write a loop or keep my own ArrayDeque as the stack."</p>`,
    followups: [
      { q: "How would you turn a recursive DFS into an iterative one?", a: "Keep an ArrayDeque as the stack: push the start, then repeatedly pop a node, process it and push its unvisited neighbours (in reverse if the visiting order must match). If work has to happen after the children, as in post-order, push a small frame object with a flag that says whether its children are done." },
      { q: "Does Java optimise tail recursion?", a: "No. HotSpot keeps one frame per call even when the call is the last thing the method does, so a tail-recursive method still uses O(n) stack. Turn it into a loop: the parameters become the loop variables." }
    ]
  },
  recall: {
    line: "Each call gets its own frame; the top frame runs; base cases cover every smallest input the recursion can reach; the depth, not the number of calls, sets the stack space.",
    cards: [
      { front: "Which statement cues suggest a recursive solution?", back: "The answer for the whole is built from answers for smaller copies of the input: a suffix or prefix, n − 1, a half of a range, a subtree, a nested bracket or folder." },
      { front: "How do you choose the base cases of a recursion?", back: "For each recursive call, list the inputs it can pass on from the smallest recursive input. Each must be a base case or strictly smaller and still valid. Also cover the smallest inputs a caller may pass in." },
      { front: "What does the stack space of a recursion depend on?", back: "Its depth (the longest chain of calls open at once) times the frame size, not the number of calls. Plain fib(n): about 1.6ⁿ calls, depth n." },
      { front: "Java pitfall: how deep can a recursion go?", back: "With the default 1 MB thread stack, roughly 10⁴ small frames (8 500 to 59 000 in our runs, depending on the method and the JIT). No tail-call elimination. Deeper needs a loop, an explicit ArrayDeque, or a thread with a larger stack." }
    ]
  },
  references: [
    { title: "Java Virtual Machine Specification (Java SE 21), §2.5.2 Java Virtual Machine Stacks and §2.6 Frames", url: "https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-2.html#jvms-2.6" },
    { title: "Java SE 21 API: StackOverflowError", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/StackOverflowError.html" },
    { title: "Java SE 21 API: Thread(ThreadGroup, Runnable, String, long stackSize)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.html#%3Cinit%3E(java.lang.ThreadGroup,java.lang.Runnable,java.lang.String,long)" }
  ],
  quick: [
    { type: "single", q: "fib(4) calls fib(3), which calls fib(2), which calls fib(1). fib(1) returns 1. Where does that 1 go?",
      options: [
        { t: "Into the variable a of fib(2)'s frame, where a = fib(n − 1) was waiting", ok: true, why: "A return value replaces the call expression in the frame directly below, the one that made the call." },
        { t: "Into the variable a of fib(4)'s frame", ok: false, why: "fib(4) is still waiting for fib(3); it only receives what fib(3) returns." },
        { t: "Into one shared variable that every fib frame reads", ok: false, why: "Locals are per frame. There is no shared variable unless you make a static field, which would be a bug here." }
      ] },
    { type: "short", q: "fareFrom(fares, i) calls fareFrom(fares, i + 1) and stops at i == fares.length. For 6 fares, called as fareFrom(fares, 0), how many fareFrom frames are on the stack when the base case runs?",
      answers: ["7", "seven"], why: "The frames for i = 0, 1, 2, 3, 4, 5 are waiting and the frame for i = 6 is running the base case: seven in all." },
    { type: "single", q: "A recursion over a list of 10⁵ stations makes one call per station and does O(1) work in each. What goes wrong in Java?",
      options: [
        { t: "Its depth is 10⁵ frames, far more than the default stack holds, so it throws StackOverflowError", ok: true, why: "The default 1 MB stack holds roughly ten thousand small frames. Use a loop, an explicit stack or a larger thread stack." },
        { t: "It takes O(n²) time", ok: false, why: "n calls with O(1) work each is O(n) time; time is not the problem." },
        { t: "Nothing: O(n) time is fine for 10⁵", ok: false, why: "The time is fine, but the space on the call stack is not." },
        { t: "It makes 2ⁿ calls", ok: false, why: "One call per station is n calls; only methods that make two calls per frame on similar sizes branch exponentially." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The answer for the whole input is built from the answer for a smaller copy of it: the rest of the array, n − 1, half of a range",
      "The statement defines the answer in terms of smaller answers (\"the ways to reach step n\", \"each row is built from the row above\")",
      "Nested structure: brackets inside brackets, folders inside folders, a tree of stations or zones",
      "The depth of the calls stays small (n up to a few thousand, or a halving recursion of about log n levels)"
    ],
    not: [
      "Not when the chain of calls can be 10⁵ or more deep in Java: write a loop or keep an explicit ArrayDeque",
      "Not when a plain loop says it as clearly: a running total does not need a recursion",
      "Not when the same subproblems come back again and again without a memo: see lesson 4.3"
    ]
  },
  idea: "Answer the smallest inputs directly and every other input with calls on smaller inputs; the call stack keeps each waiting call's variables until its answer comes back.",
  invariant: "// fareFrom(fares, i) returns fares[i] + ... + fares[n - 1]; every call has 0 <= i <= n, and n - i drops by one per call",
  correctness: `<p><b>It stops.</b> The measure n − i is a whole number that is never negative, because every call keeps 0 ≤ i ≤ n, and each recursive call lowers it by exactly one. So after at most n + 1 calls a frame with i = n runs the base case, which makes no further call. A recursion without such a measure, like <code>trips</code> for odd n, has no reason to stop.</p>
<p><b>Each frame returns the right value</b> (induction on the measure, made general in lesson 4.2). <i>Base case:</i> for i = n the suffix is empty and its total is 0, which the code returns. <i>Step:</i> if the call for i + 1 returns the total of <code>fares[i + 1..n)</code>, then <code>fares[i] + rest</code> is the total of <code>fares[i..n)</code>.</p>
<p><b>The frames do not interfere.</b> Each call's <code>i</code> and <code>rest</code> live in its own frame, and the stack is last in, first out, so when a frame resumes, its variables are exactly as it left them, and the value it receives is the one its own call returned.</p>`,
  cost: `<p><b>Time = number of calls × work per call</b> (not counting the calls it makes). <code>fareFrom</code> makes n + 1 calls with O(1) work each: O(n). <b>Space = maximum depth × frame size</b>, plus anything on the heap: n + 1 frames at the deepest moment, so O(n) stack, and no copies of the array, because every frame holds the same reference.</p>
<p><b>Branching recursion.</b> Plain <code>fib</code> makes C(n) = 1 + C(n − 1) + C(n − 2) calls with C(0) = C(1) = 1, which solves to 2·F(n + 1) − 1: 9 calls for fib(4) and 2 692 537 for fib(30). Its depth is still only n, so it needs O(n) stack and exponential time.</p>
<p><b>Copies change everything.</b> Passing <code>Arrays.copyOfRange(fares, 1, n)</code> instead of an index makes each call O(n) and the whole recursion O(n²) in time, and all the copies of the waiting frames are alive at once.</p>
<p><b>The explicit stack.</b> <code>ArrayDeque.push</code> and <code>pop</code> are O(1) amortised, so the iterative version is O(n) time and O(n) heap memory instead of stack memory. Pushing <code>Integer</code>s boxes each index above 127 into an object; an <code>int[]</code> used as a stack avoids that.</p>`,
  template: {
    file: "practice/templates/m04-l1.java",
    varies: `<p>What varies between problems: the <b>smallest input</b> (an empty suffix, n = 0, a single element, a null reference), the work done <b>before</b> the call (on the way down, in call order) and <b>after</b> it (on the way back up, in reverse), and <b>how many calls</b> each frame makes. When the depth can be large, the explicit-stack version replaces the recursion.</p>`
  },
  trace: {
    widget: "recursion", engine: "fib",
    input: { n: 4, memo: false },
    intro: `<p>Predict each step of fib(4) with the memo off: what each new call does first, which local variable receives each returned value, and how many frames are on the stack. The call-stack panel lists the frames top first: the running frame, then the frames frozen at the line that made their call.</p>`,
    second: { input: { n: 3, memo: false }, columns: ["n", "stack", "returns"],
      intro: `<p>Now trace fib(3) on paper, one row each time a call returns. Write the n of the returning call, the call stack at that moment from the bottom up, starting with the driver frame (for example <code>[fibonacci(3), fib(3), fib(2)]</code>), and the value returned. Then check the table.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the fare recursion in order and indent it",
    lines: [
      { code: "static int fareFrom(int[] fares, int i) {", indent: 0 },
      { code: "if (i == fares.length) {", indent: 1 },
      { code: "return 0;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "int rest = fareFrom(fares, i + 1);", indent: 1 },
      { code: "return fares[i] + rest;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "int rest = fareFrom(fares, i);", indent: 1, defect: "recursion", why: "The input never gets smaller, so the base case is never reached and the stack overflows." },
      { code: "if (i > fares.length) {", indent: 1, defect: "off-by-one", why: "At i == fares.length the base case does not fire, and fares[i] is read one past the end: ArrayIndexOutOfBoundsException." },
      { code: "return rest;", indent: 1, defect: "recursion", why: "This frame's own fare is dropped, so every call returns 0." }
    ]
  },
  ladder: {
    warmup: ["P0509"],
    core: ["P0070", "P0344"],
    stretch: ["P0206"],
    disguised: ["P0394"],
    deeper: [
      { title: "CSES 1623 Apple Division", url: "https://cses.fi/problemset/task/1623" },
      { title: "CSES 1622 Creating Strings", url: "https://cses.fi/problemset/task/1622" }
    ]
  },
  bugs: [{ ref: "P0509#w1" }, { ref: "P0104#w1" }, { ref: "CSES1192#w1" }],
  whatIf: [
    { q: "What if the array could have 10⁶ fares?", a: "The recursion would be 10⁶ frames deep and overflow Java's default stack. A running total needs no recursion at all, so write the loop. For traversals that need a stack, use an ArrayDeque, or a thread with a larger stack where the judge allows it." },
    { q: "What if each call made two recursive calls on n − 1 and n − 2, as in Fibonacci?", a: "The depth stays n, so the stack is fine, but the number of calls grows like 1.6ⁿ. Time becomes the problem, and lesson 4.3 removes the repeated calls with a memo." },
    { q: "What if the input were a linked structure that might contain a cycle?", a: "A recursion that follows the links never reaches its base case and ends in StackOverflowError, exactly like the JPA serialisation loop. Detect the cycle (a visited set, or Floyd's two pointers in M10) or break it in the data." }
  ],
  contrast: {
    pattern: "stack",
    text: `<p><b>Recursion or an explicit stack?</b> They do the same work: a recursion is a stack the JVM manages for you, one frame per call. Prefer the recursion when the depth is small and the code mirrors the structure (trees, nested brackets, halving). Switch to an explicit <code>ArrayDeque</code> (M11) when the constraints allow depths around 10⁵, when you must pause and resume the traversal (an iterator), or when the work per item is a simple loop anyway. The cue is the depth bound you can read from the constraints.</p>`
  }
};
