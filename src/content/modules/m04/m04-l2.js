// Lesson 4.2 · Trusting the recursion. Induction as the reason recursion works, defining exactly
// what a call returns, accumulator parameters versus returned values, and helper signatures.
// The trace uses the climb engine: the learner's own Climbing Stairs recursion from lesson 4.1.
const ACC = [["i = 0", "acc = 0"], ["i = 1", "acc = 1"], ["i = 2", "acc = 1"], ["i = 3", "acc = 2"]];
const RET = [["lateFrom(d, 0)", "returns 2"], ["lateFrom(d, 1)", "returns 1"], ["lateFrom(d, 2)", "returns 1"], ["lateFrom(d, 3)", "returns 0"]];

export default {
  id: "m04-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m04-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>You do not have to follow every call to know that a recursion is right. Write one exact sentence about what a call returns, check the smallest inputs by hand, and check that one call builds a correct answer if its smaller calls keep their promise. That is the same argument as a proof by induction, and it is the reason recursion works. Bugs come from vague sentences: a position counted from 1 treated as if it started at 0, or a count that is changed in a copy and never handed back.</p>`,
  analogy: {
    text: `<p>The Rail Saathi zonal manager needs the day's ticket sales for her whole zone. She asks each divisional manager for "the total sales of your division, every counter included", adds the figures and reports. She does not audit how each division got its number; she checks only that the question she asked is exact, that each division is smaller than her zone, and that adding the replies gives her own answer. Each divisional manager does the same with the stations below.</p>`,
    limit: `<p>A real manager may misunderstand a vague question in her own way, but a recursive call is the same code as the caller, so a vague contract is misunderstood identically at every level, and one wrong word in the sentence breaks every call at once.</p>`
  },
  how: `<p><b>Induction, the reason it works.</b> To prove a statement P(n) for every n ≥ 0, prove P(0) (the base case) and prove that P holds for n whenever it holds for every smaller value (the inductive step). A recursive method is the inductive step written as code: the recursive calls play the part of the hypothesis "P holds for smaller values". So if the base cases are right and each call combines correct smaller answers correctly, every call is right. You never trace more than one level.</p>
<p><b>The four checks.</b> Before writing the body, write these down:</p>
<ol>
<li><b>The contract:</b> one exact sentence saying what the parameters mean and what the call returns. Include the details that cause bugs: counted from 0 or from 1, inclusive or exclusive bounds, what happens to the rest of the data.</li>
<li><b>The base cases:</b> the smallest inputs, answered directly and checked by hand.</li>
<li><b>The step:</b> assuming every recursive call returns what the contract promises, the value this call returns matches the contract too.</li>
<li><b>The measure:</b> every recursive call is on a valid input that is smaller by a whole-number measure (lesson 4.1).</li>
</ol>
<p><b>Trusting, on the worked example.</b> Rail Saathi's freight yard stacks containers on flat wagons, never a heavier one on a lighter one, and a crane lifts one container at a time. To move a stack of n containers from wagon A to wagon C with B as the spare, trust that the method can already move n − 1: move the n − 1 lighter ones from A to B, lift container n from A to C, then move the n − 1 from B onto it at C. The contract has to say what the call leaves alone ("every other container stays where it was"), or the step cannot rely on container n still being on top of A. Writing what a call does <i>not</i> touch is often the missing half of a contract.</p>
<p><b>Strengthening the contract.</b> Sometimes the sentence you want is too weak to combine. "The longest run of on-time trains in the first i trains" cannot be extended to i + 1 trains, because you also need the run that ends at train i. Ask for more: return both numbers in a <code>record Stretch(int best, int endingHere)</code>. Proving or computing a stronger statement is often easier, because the hypothesis gives you more to work with.</p>
<p><b>Accumulators versus returned values.</b> Information can travel down through a parameter or up through the return value. A returned value says "here is the answer for the part I was given": <code>lateFrom(d, i)</code> returns the count for <code>d[i..]</code>. An accumulator says "here is what the part before you contributed": <code>lateAcc(d, i, acc)</code> receives the count for <code>d[0..i)</code> and returns the whole answer. Both are correct. The bug is mixing them up: Java passes every argument by value, so an <code>int</code> parameter is a copy in each frame, and <code>count++</code> deep in the recursion never reaches the caller unless it is returned. Objects behave differently because the copied value is a reference: every frame that appends to the same <code>List</code> changes the one list the caller owns.</p>
<p><b>Designing the helper signature.</b> Keep the problem's signature for the public method and put the recursion in a private helper whose parameters carry the state the recursion needs: indices instead of copies (<code>mirror(s, lo, hi)</code>, not <code>s.substring(1)</code>), a shared output list, a memo, an accumulator. Write the contract as a comment above the helper. Prefer half-open ranges <code>[lo, hi)</code>: the empty range <code>lo == hi</code> is a natural base case and the two halves <code>[lo, mid)</code> and <code>[mid, hi)</code> never overlap. If a call must report two facts, return a record rather than writing one of them into a field.</p>`,
  diagrams: [
    {
      id: "leap", title: "One level of trust: move(n) uses move(n − 1) twice",
      alt: "A wide box labelled move(n, A, C, B) contains three steps from left to right. The first, shaded as trusted, is move(n − 1, A, B, C): the n − 1 lighter containers go from A to B. The second, highlighted, is one lift: container n from A to C. The third, shaded as trusted, is move(n − 1, B, C, A): the n − 1 containers go from B onto container n at C. Below, the induction: the base case n = 0 moves nothing; the step says that if move(n − 1) keeps its contract, so does move(n).",
      svg: `<svg viewBox="0 0 620 230" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="10" y="10" width="600" height="140" rx="8"/>
<text class="t t-b" x="24" y="34">move(n, A, C, B): the top n containers from A to C</text>
<rect class="c-mute" x="24" y="52" width="180" height="82" rx="6"/>
<text class="t t-b" x="36" y="74">move(n − 1, A, B, C)</text>
<text class="t-s" x="36" y="94">trusted: the n − 1 lighter</text>
<text class="t-s" x="36" y="110">containers go to B</text>
<path class="ar" d="M 208 93 L 232 93"/>
<rect class="c-hl" x="236" y="52" width="150" height="82" rx="6"/>
<text class="t t-b" x="248" y="74">one lift</text>
<text class="t-s" x="248" y="94">container n,</text>
<text class="t-s" x="248" y="110">from A to C</text>
<path class="ar" d="M 390 93 L 414 93"/>
<rect class="c-mute" x="418" y="52" width="180" height="82" rx="6"/>
<text class="t t-b" x="430" y="74">move(n − 1, B, C, A)</text>
<text class="t-s" x="430" y="94">trusted: the n − 1 go</text>
<text class="t-s" x="430" y="110">on top of container n</text>
<text class="t" x="24" y="182">Base case: n = 0 moves nothing and returns 0 lifts.</text>
<text class="t" x="24" y="206">Step: if move(n − 1) keeps its contract, move(n) does too.</text>
</svg>`
    },
    {
      id: "flow", title: "Down through a parameter, or up through the return value",
      alt: "Two rows of frames for the delays 7, 0 and 12, where late means more than 5 minutes. Top row, the accumulator version lateAcc: frames for i = 0 with acc = 0, i = 1 with acc = 1, i = 2 with acc = 1 and i = 3 with acc = 2; arrows point right, because the count travels down, and the last frame returns 2, which every frame passes back unchanged. Bottom row, the returned-value version lateFrom: lateFrom(d, 3) returns 0, lateFrom(d, 2) returns 1, lateFrom(d, 1) returns 1 and lateFrom(d, 0) returns 2; arrows point left, because each count travels up and grows on the way.",
      svg: `<svg viewBox="0 0 620 240" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="18">lateAcc(d, i, acc), d = [7, 0, 12]: the count travels down</text>
${ACC.map((b, k) => `<rect class="${k === 3 ? "c-hl" : "c-box"}" x="${10 + k * 155}" y="30" width="125" height="52" rx="6"/><text class="t" x="${72 + k * 155}" y="52" text-anchor="middle">${b[0]}</text><text class="t-s" x="${72 + k * 155}" y="70" text-anchor="middle">${b[1]}</text>`).join("")}
${[0, 1, 2].map(k => `<path class="ar" d="M ${137 + k * 155} 56 L ${163 + k * 155} 56"/>`).join("")}
<text class="t-s" x="10" y="102">the last frame returns acc = 2, and every frame passes it back unchanged</text>
<text class="t t-b" x="10" y="138">lateFrom(d, i): the count travels up and grows</text>
${RET.map((b, k) => `<rect class="${k === 0 ? "c-hl" : "c-box"}" x="${10 + k * 155}" y="150" width="125" height="52" rx="6"/><text class="t" x="${72 + k * 155}" y="172" text-anchor="middle">${b[0]}</text><text class="t-s" x="${72 + k * 155}" y="190" text-anchor="middle">${b[1]}</text>`).join("")}
${[0, 1, 2].map(k => `<path class="ar" d="M ${163 + k * 155} 176 L ${137 + k * 155} 176"/>`).join("")}
<text class="t-s" x="10" y="226">each frame adds 1 for its own train if it is late: 0, then 1, 1, 2</text>
</svg>`
    }
  ],
  example: {
    title: "Trusting a recursion you cannot trace, then three ways to move a count",
    tabs: [
      { label: "Containers.java", file: "practice/examples/m04-l2/Containers.java",
        output: "lift container 1: A -> C\nlift container 2: A -> B\nlift container 1: C -> B\nlift container 3: A -> C\nlift container 1: B -> A\nlift container 2: B -> C\nlift container 1: A -> C\n3 containers: 7 lifts\n20 containers: 1048575 lifts\n" },
      { label: "Counters.java", file: "practice/examples/m04-l2/Counters.java",
        output: "returned value: 3\naccumulator:    3\nshared list:    [101, 103, 105]\n" }
    ],
    note: `<p>Run each with <code>java --source 21 Containers.java</code>. Nobody traces the 1 048 575 lifts for 20 containers, yet the result is certain: by induction on n, the number of lifts satisfies T(0) = 0 and T(n) = 2·T(n − 1) + 1, so T(n) + 1 doubles at every level and T(n) = 2ⁿ − 1. The second program counts the late trains (more than 5 minutes) three ways: up through the return value, down through an accumulator, and into one shared list that every frame appends to.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What does this print?</p><pre><code>static void tally(int[] delays, int i, int count) {
    if (i == delays.length) return;
    if (delays[i] > 5) count++;
    tally(delays, i + 1, count);
}

int count = 0;
tally(new int[]{9, 0, 14}, 0, count);
System.out.println(count);</code></pre>`,
      answer: "0", accept: ["0", "zero"],
      explain: `<p>Every frame gets its own copy of <code>count</code>. The first frame increments its copy to 1 and passes 1 down, the third frame reaches 2, and then all those copies vanish as the frames return. The caller's <code>count</code> was never touched, so it prints 0. Return the count (<code>int tally(...)</code>), or pass it down as an accumulator and return it from the base case.</p>` },
    { type: "choose", q: `<p>You want a recursive check that a station code such as <code>NDLSLDN</code> reads the same in both directions. Which helper is the best design?</p>`,
      options: [
        { t: "boolean mirror(String s), which compares the two ends and calls mirror(s.substring(1, s.length() - 1))", ok: false, why: "It is correct but copies the middle of the string in every call: O(n²) time and memory for a code of length n." },
        { t: "boolean mirror(String s, int lo, int hi), which returns whether s[lo..hi] reads the same both ways and stops when lo >= hi", ok: true, why: "The indices describe the part still to check without copying it, the contract is one exact sentence, and lo >= hi covers both the empty and the one-character middle." },
        { t: "void mirror(String s, int lo, int hi, boolean ok), which sets ok = false on a mismatch", ok: false, why: "ok is a copy in each frame, so the caller never sees the false. Return the boolean instead." },
        { t: "boolean mirror(String s, int lo), which keeps the other end in a static field that every call decrements", ok: false, why: "The result depends on hidden state shared by all frames: a second call, or a call from another test, starts with the field where the last one left it." }
      ] },
    { type: "write", q: `<p>A helper <code>maxDelay(int[] d, int lo, int hi)</code> should return the largest delay by splitting its range into two halves. Write its contract sentence, its base case, and the measure that proves it stops.</p>`,
      answer: `<p><b>Contract:</b> for 0 ≤ lo &lt; hi ≤ d.length, <code>maxDelay(d, lo, hi)</code> returns the largest of <code>d[lo..hi)</code>, a half-open range that is never empty. <b>Base case:</b> <code>hi − lo == 1</code> returns <code>d[lo]</code>. <b>Step:</b> with <code>mid = lo + (hi − lo) / 2</code>, both halves <code>[lo, mid)</code> and <code>[mid, hi)</code> are non-empty when hi − lo ≥ 2, so the contract applies to both calls, and the larger of their answers is the largest of the whole range. <b>Measure:</b> hi − lo, which is smaller in both calls.</p>`,
      explain: `<p>Check that your contract says what happens to an empty range. Because the maximum of nothing is undefined, the contract requires lo &lt; hi, and the split must never create an empty half. The template below uses exactly this helper.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m04-l2/Tally.java", run: true, output: "0\n" },
    { file: "practice/examples/m04-l2/LiftCount.java", run: true, output: "n = 4: 15\nn = 10: 1023\n" },
    { file: "practice/examples/m04-l2/Mirror.java", run: true, output: "\"NDLSLDN\": true\n\"SBCCBS\": true\n\"PUNE\": false\n\"\": true\n\"A\": true\n" }
  ],
  mistakes: [
    { mistake: `<p>Tracing every call to convince yourself that a recursion works, then giving up when the tree is too large to follow.</p>`, fix: `<p>Check the four things instead: the contract, the base cases, the step with the calls trusted, and the measure. If those hold, the recursion is correct for every input, including the ones you could never trace.</p>` },
    { mistake: `<p>A vague contract such as "handles row n" or "deals with the rest", so the code mixes positions counted from 0 and from 1, or inclusive and exclusive ends.</p>`, fix: `<p>Write the sentence with every detail: "returns the symbol at position k, counted from 1, of row n"; "returns whether s[lo..hi], inclusive, reads the same both ways". Then check each recursive call's arguments against it.</p>` },
    { mistake: `<p>Changing an <code>int</code> parameter (a counter, an index) in a deeper call and expecting the caller to see it.</p>`, fix: `<p>Java passes arguments by value, so each frame has its own copy. Return the new value, or keep it in a field or an object that every frame shares.</p>` },
    { mistake: `<p>Calling the recursion and ignoring what it returns, or both appending to a shared list and returning new lists that the caller drops.</p>`, fix: `<p>Choose one channel per piece of information: either every frame returns its answer and the caller combines them, or every frame writes into one shared object and returns nothing.</p>` },
    { mistake: `<p>Copying the remaining input into each call (<code>substring</code>, <code>Arrays.copyOfRange</code>, <code>new ArrayList&lt;&gt;(list.subList(...))</code>) to keep the signature short.</p>`, fix: `<p>Each copy is O(n), so the recursion becomes O(n²). Put the recursion in a private helper whose parameters are indices into the original input.</p>` }
  ],
  production: `<p>The same discipline of contracts and trusted parts runs through everyday engineering. Recursive-descent parsers, such as the one inside javac, have one method per grammar rule, each with a contract like "parses one expression starting at the current token and returns its tree", and each trusts the methods for the smaller rules. Divide-and-conquer code in the JDK, such as <code>ForkJoinPool</code> tasks built on <code>RecursiveTask</code>, splits a job in two, trusts each half to return its partial result, and combines them, which only works if the contract says exactly what a half returns. Tree-shaped data in services (category hierarchies, organisation charts, nested comments, the rows of a recursive SQL query with <code>WITH RECURSIVE</code>) is processed by methods that return an aggregate for a subtree. The accumulator-versus-return choice shows up there too: returning values keeps the method free of shared state and easy to test or run in parallel, while a shared mutable accumulator needs care as soon as two threads use it.</p>`,
  deeper: `<p><b>Why trusting is a proof.</b> Suppose the four checks hold but some call returns a wrong value. Among all such calls, take one with the smallest measure. It is not a base case, because the base cases were checked by hand. Its recursive calls have smaller measures, so by the choice of the smallest, they all return correct values. But then the step says this call is correct too: a contradiction. So no call is wrong. This "smallest counterexample" argument is strong induction in disguise, and it works for any well-founded measure: n, a range length, r + c, the size of a subtree.</p>
<p><b>Structural induction.</b> For trees and nested lists, induct on the structure itself: prove the statement for the empty tree (or a leaf), and prove it for a node assuming it for both subtrees. Every tree method in M14 is checked this way, and the measure is the number of nodes in the subtree.</p>
<p><b>The Hanoi contract needs its precondition.</b> The step lifts container n onto C, which is only legal if C holds nothing lighter. That is why the contract says the n containers being moved are the n lightest in the yard. The two inner calls satisfy it, because the n − 1 lighter containers are lighter than everything else, and container n is lighter than everything except them. Contracts with preconditions are normal; the recursion must establish the precondition for every call it makes.</p>
<p><b>Accumulators and loops.</b> An accumulator-style recursion whose recursive call is the last action is a loop in disguise: the parameters are the loop variables and the base case is the exit. Because Java keeps a frame per call even then, converting it to a <code>while</code> loop is the usual fix when the depth gets large.</p>`,
  interview: {
    answer: `<p>"Before I write a recursive function I write its contract as a comment: what the parameters mean and exactly what it returns, including whether positions start at zero or one and whether the bounds are inclusive. Then I check the base cases by hand. For the recursive case I don't trace down the tree. I assume each recursive call keeps its contract on the smaller input and check that my combination gives this call's answer. That's an induction proof: the calls are the hypothesis. I also name the measure that drops in every call, so the recursion terminates. For the signature, I keep the problem's method public and put the recursion in a private helper whose parameters carry indices rather than copies, so each call is O(1) extra work. I decide which way information flows. Answers come back as return values; if I pass a counter down, it's an int copy in every frame, so it has to be returned or kept in a shared object. If one number isn't enough to combine, I strengthen the contract and return a small record."</p>`,
    followups: [
      { q: "How do you know your recursive solution is correct without running it on every input?", a: "Induction on a measure: the base cases are right, every call is on a smaller valid input, and if the calls return what the contract says, so does the caller. A call with the smallest wrong answer cannot exist, so none does." },
      { q: "When would you use an accumulator instead of a returned value?", a: "When the work naturally runs from the start, such as a running sum along a path or a prefix that the leaves need, or when I want to turn the recursion into a loop later. Otherwise returned values compose better and keep the method free of shared state. Neither saves stack space in Java." }
    ]
  },
  recall: {
    line: "Contract, base cases, a step that trusts the smaller calls, and a measure that drops: if all four hold, the recursion is correct by induction.",
    cards: [
      { front: "What makes a statement a good cue for 'trust the recursion'?", back: "The answer for an input is defined by answers for smaller pieces of it (row n from row n − 1, a node from its children, a range from its halves), and one sentence describes the answer for every piece." },
      { front: "The four checks that make a recursion correct?", back: "1. An exact contract (what the call returns). 2. Correct base cases. 3. The step: if the smaller calls keep the contract, this call does. 4. A whole-number measure that drops in every call." },
      { front: "Accumulator parameter or returned value?", back: "Returned value: the answer for the part the call was given, combined on the way up. Accumulator: what the earlier part contributed, carried down and returned from the base case. Never expect the caller to see a changed int parameter." },
      { front: "What do you do when the answer alone cannot be combined?", back: "Strengthen the contract: return more facts in a record, such as the best run and the run ending at the last element." },
      { front: "Java pitfall in recursive helpers?", back: "Parameters are copies (a counter passed down never comes back), and substring or copyOfRange in each call makes the recursion O(n²). Pass indices and return values." }
    ]
  },
  references: [
    { title: "Jeff Erickson, Algorithms, chapter 1: Recursion (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/01-recursion.pdf" },
    { title: "Lehman, Leighton and Meyer, Mathematics for Computer Science: the chapters on well ordering and induction (MIT, free PDF)", url: "https://courses.csail.mit.edu/6.042/spring18/mcs.pdf" },
    { title: "Java Language Specification (Java SE 21), §15.12.4.5 Create Frame, Synchronize, Transfer Control (arguments go into fresh parameter variables)", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12.4.5" }
  ],
  quick: [
    { type: "short", q: "move(n, …) makes T(n) = 2·T(n − 1) + 1 lifts with T(0) = 0. How many lifts for n = 10?",
      answers: ["1023"], why: "T(n) + 1 = 2·(T(n − 1) + 1), so T(n) + 1 doubles at each level from 1: T(n) = 2ⁿ − 1 = 1023 for n = 10." },
    { type: "single", q: "Which of these is the inductive step of a recursion's correctness argument?",
      options: [
        { t: "Assuming every call on a smaller valid input returns what the contract says, show that this call does too", ok: true, why: "The recursive calls play the part of the induction hypothesis." },
        { t: "Trace the calls for one example down to the base case", ok: false, why: "A trace checks one input; the step covers every input at once." },
        { t: "Show that the base case returns the right value", ok: false, why: "That is the base of the induction, not the step." },
        { t: "Show that the method is called with the original input", ok: false, why: "That says nothing about whether the calls combine correctly." }
      ] },
    { type: "single", q: "count(node, c) increments its int parameter c at every node and passes c to its recursive calls. It returns nothing. What does the original caller's c hold afterwards?",
      options: [
        { t: "Its original value, because each frame changed only its own copy", ok: true, why: "Java passes the int by value; nothing is returned, so the increments are lost." },
        { t: "The number of nodes", ok: false, why: "That would need the count to be returned, or kept in a field or an object." },
        { t: "The number of nodes on the leftmost path", ok: false, why: "No frame's copy ever reaches the caller, whichever path it was on." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The statement builds a big object from smaller copies of itself (row n from row n − 1, a code from nested codes) and asks about one part of it",
      "One sentence describes the answer for the whole input and for each of its pieces (a suffix, a half, a subtree)",
      "The object is too large to build, but each piece depends on one smaller piece (a position in a generated row)",
      "The input has parts: a head and a tail, two halves, a node and its children"
    ],
    not: [
      "Not when you cannot say in one sentence what a call returns: strengthen the contract or change the state first",
      "Not when many overlapping smaller inputs are needed again and again: add a memo (lesson 4.3)",
      "Not when every arrangement must be listed: build a path in shared state and undo it (backtracking, M17)"
    ]
  },
  idea: "State exactly what a call returns, check the smallest inputs, and combine the smaller calls as if they were already correct; induction guarantees the rest.",
  invariant: "// solve(x) returns <one exact sentence about x>; every call it makes is on a smaller valid input",
  correctness: `<p><b>The general argument</b> (strong induction on the measure). Suppose the base cases return what the contract says, every recursive call is on a valid input with a smaller measure, and the combination is right whenever the calls are. If some call returned a wrong value, take one with the smallest measure. It is not a base case, and its own calls have smaller measures, so they are correct; then the step makes it correct as well, a contradiction. So every call keeps the contract.</p>
<p><b>Applied to the containers.</b> Contract: move(n, from, to, via) moves the top n containers of <i>from</i> onto <i>to</i>, given that they are the n lightest in the yard, never puts a heavier container on a lighter one, leaves every other container in place, and returns 2ⁿ − 1. <i>Base:</i> n = 0 moves nothing and returns 0 = 2⁰ − 1. <i>Step:</i> by the hypothesis, the first call moves the n − 1 lightest to <i>via</i>, legally, touching nothing else. Container n is then on top of <i>from</i>, and <i>to</i> holds only heavier containers, so the lift is legal. The second call moves the n − 1 lightest onto container n, legally. Lifts: (2ⁿ⁻¹ − 1) + 1 + (2ⁿ⁻¹ − 1) = 2ⁿ − 1. <i>Measure:</i> n drops by one in both calls.</p>
<p><b>Applied to an accumulator.</b> For <code>lateAcc(d, i, acc)</code> the contract is "if acc is the count for d[0..i), the call returns the count for d". At i = n, acc is already the whole count. Otherwise the new accumulator is the count for d[0..i + 1), so the trusted call returns the count for d.</p>`,
  cost: `<p><b>The same rule as lesson 4.1:</b> time is the number of calls times the work per call, and space is the depth times the frame size, plus anything allocated.</p>
<p><b>Linear recursions.</b> <code>lateFrom</code>, <code>lateAcc</code> and <code>collectLate</code> make n + 1 calls with O(1) work each: O(n) time and O(n) stack. The accumulator saves no space in Java, because there is no tail-call elimination. <code>ArrayList.add</code> in <code>collectLate</code> is O(1) amortised. <code>mirror(s, lo, hi)</code> makes about n/2 calls: O(n) time and O(n) stack. The <code>substring</code> version copies n − 2, n − 4, … characters, about n²/4 in total: O(n²).</p>
<p><b>The containers.</b> 2ⁿ − 1 lifts and 2ⁿ⁺¹ − 1 calls (one per lift plus one per empty call), so O(2ⁿ) time, but only n + 1 frames deep: O(n) stack. The output itself has 2ⁿ − 1 lines, so no method can do better.</p>
<p><b>Halving.</b> <code>maxDelay</code> on a range of length n makes 2n − 1 calls (one per node of a tree with n leaves): O(n) time, with depth about log₂ n.</p>`,
  template: {
    file: "practice/templates/m04-l2.java",
    varies: `<p>What varies between problems: the <b>contract</b> (what the call returns, and what it leaves alone), the <b>direction</b> of the information (returned values, an accumulator, or a shared output object), the <b>helper's extra parameters</b> (indices, a range, a target, a memo), and whether the contract must be <b>strengthened</b> into a record of several facts.</p>`
  },
  trace: {
    widget: "recursion", engine: "climb",
    input: { n: 5, memo: false },
    intro: `<p>This is the recursion from Climbing Stairs, with its contract: <code>ways(i)</code> returns the number of ways to climb exactly i stairs with steps of 1 or 2. When a call is about to return, predict its value from the contract alone: if <code>ways(3)</code> returned 3 and <code>ways(2)</code> returned 2, then <code>ways(4)</code> returns 5, with no need to look below. That is the inductive step, done in your head.</p>`,
    second: { input: { n: 4, memo: false }, columns: ["stack", "returns"],
      intro: `<p>Now fill the table for <code>climbStairs(4)</code> on paper: one row each time a call returns. Write the stack from the bottom up, starting with the driver frame (for example <code>[climbStairs(4), ways(4), ways(3)]</code>), and the value returned. Use the contract for every return value instead of re-deriving it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the returned-value and accumulator versions",
    code: "// lateFrom(d, i) returns how many of d[i..] exceed 5 minutes.\nstatic int lateFrom(int[] d, int i) {\n    if (i == d.length) return [[1]];\n    int rest = [[2]];\n    return rest + (d[i] > 5 ? 1 : 0);\n}\n\n// acc is the count for d[0..i); the call returns the count for all of d.\nstatic int lateAcc(int[] d, int i, int acc) {\n    if (i == d.length) return [[3]];\n    return lateAcc(d, i + 1, [[4]]);\n}",
    blanks: [
      { answer: "0", options: ["0", "1", "rest"], why: "The empty suffix has no late trains. Returning 1 counts a train that does not exist; rest is not defined yet." },
      { answer: "lateFrom(d, i + 1)", options: ["lateFrom(d, i + 1)", "lateFrom(d, i)", "lateFrom(d, i - 1)"], why: "The trusted call is on the smaller suffix d[i + 1..]. The same i never makes progress, and i − 1 walks backwards out of the array." },
      { answer: "acc", options: ["acc", "0", "acc + 1"], why: "By the contract, acc already counts d[0..n), the whole array. Returning 0 throws the count away; acc + 1 counts a train too many." },
      { answer: "acc + (d[i] > 5 ? 1 : 0)", options: ["acc + (d[i] > 5 ? 1 : 0)", "acc++", "acc"], why: "The callee needs the count for d[0..i + 1). acc++ passes the old value (a post-increment) and counts every train; acc ignores train i." }
    ]
  },
  ladder: {
    warmup: ["P0231"],
    core: ["P0779", "P0021"],
    stretch: ["P0024"],
    disguised: ["P0880"],
    deeper: [
      { title: "CSES 2165 Tower of Hanoi", url: "https://cses.fi/problemset/task/2165" },
      { title: "CSES 2205 Gray Code", url: "https://cses.fi/problemset/task/2205" }
    ]
  },
  bugs: [{ ref: "P0230#w3" }, { ref: "P0094#w1" }, { ref: "RS15#w2" }],
  whatIf: [
    { q: "What if one number per call is not enough to combine, for example the longest stretch of on-time trains?", a: "Strengthen the contract: return both the best stretch so far and the stretch ending at the last train, in a record. The combination then has everything it needs, and the stronger statement is what you prove by induction." },
    { q: "What if the helper copied the rest of the string in every call?", a: "Each substring is O(n), so the recursion costs O(n²) time and memory. Pass lo and hi into the original string instead." },
    { q: "What if you only need to know whether some part matches, and can stop at the first match?", a: "Return a boolean and combine with ||, which skips the remaining calls once one returns true. Do not use an exception or a static flag to stop early." },
    { q: "What if the recursion could be 10⁵ calls deep?", a: "An accumulator-style recursion turns directly into a loop (the parameters become loop variables). Otherwise keep an explicit stack, as in lesson 4.1." }
  ],
  contrast: {
    pattern: "backtracking",
    text: `<p><b>Returning answers or building a path?</b> A recursion that trusts its calls returns one answer per input and combines the answers on the way up; it needs no shared state. Backtracking (M17) builds one candidate in a shared path, explores, and undoes its choice after each call, because the question asks for every arrangement or for a choice that must be undone. The cue: "return the count, the symbol, the total" means return values; "list every combination, every placement" means a shared path with choose, explore, un-choose.</p>`
  }
};
