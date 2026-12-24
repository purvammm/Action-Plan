// Lesson 9.4 · Stack-based string processing. Outputs were recorded with Java 21.0.13 from the
// files in practice/examples/m09-l4/ (tools/run-examples.mjs checks them).
const SAVE = [
  ["(", "[\"\"]", "\"\""],
  ["a b", "[\"\"]", "\"ab\""],
  ["(", "[\"ab\", \"\"]", "\"\""],
  ["c d", "[\"ab\", \"\"]", "\"cd\""],
  [")", "[\"\"]", "\"ab\" + \"dc\" = \"abdc\""],
  [")", "[ ]", "\"\" + \"cdba\" = \"cdba\""]
];
const MONO = [["S", "S", ""], ["G", "G", "pop S"], ["A", "A", "pop G"], ["S", "AS", ""], ["G", "AG", "pop S"], ["L", "AGL", ""], ["A", "AGL", "skip: in stack"], ["S", "AGLS", ""]];

export default {
  id: "m09-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m09-l1", "m04-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some text has a shape: brackets inside brackets, folders inside folders, a step that undoes the one before it. Read such text from left to right and keep a stack. When a level opens, push what you will need when it closes; when it closes, pop that and finish the work. The most recent unfinished level is always on top, and it is exactly the one the next closing mark belongs to.</p>`,
  analogy: {
    text: `<p>A booking clerk on the phone is interrupted by a second caller, who is interrupted by a third. She puts each unfinished form on a spike on her desk and always finishes the top form first. The last interruption is the first one finished, and when the spike is empty, every caller has been served.</p>`,
    limit: `<p>A real clerk may choose to pick up an older form first; a stack never does. That strict last-in, first-out order is exactly right for nested text and wrong for anything that must be served in the order it arrived, which needs a queue (M11).</p>`
  },
  how: `<p><b>Why a stack fits nesting.</b> In nested text, a closing mark always closes the most recently opened level that is still open. A stack's top is exactly that level, so: push when a level opens, pop when it closes, and the text is well formed only if the stack is empty at the end. Each character causes at most one push or one pop, so one scan costs O(n) time and O(depth) memory. This is the call stack of lesson 4.1 made explicit; a recursive parser keeps the same state in its frames.</p>
<p><b>Matching brackets.</b> Push the closer each opener needs, not the opener itself, so that a closer is checked with one comparison against the top. The method must fail in three separate ways: a closer that arrives when the stack is empty, a closer that differs from the top, and openers still on the stack at the end. Each failure has its own separating test: <code>"]"</code>, <code>"{[(])}"</code> and <code>"(([]"</code> in the <code>RouteLog.java</code> tab.</p>
<p><b>Saving state across a bracket.</b> Often the work inside a bracket must be finished before the work outside can continue. When the opener arrives, push the <i>outer</i> state you will need later (the text built so far on that level, and anything else the bracket's rule needs) and start a fresh one; when the closer arrives, pop the outer state and combine the inner result into it (diagram). The template's <code>reverseInsideBrackets</code> uses "reverse the inner text" as the combine step. In Decode String, the first problem, the rule <code>k[text]</code> repeats the inner text k times, so the count belongs to the saved state too, and the combine step is a repetition.</p>
<p><b>A stack of tokens.</b> Simplify Path (71) splits a path on <code>'/'</code>, skips empty parts and <code>"."</code>, pops on <code>".."</code> (unless the stack is empty: you cannot go above the root) and pushes every name. Rail Saathi's journey log works the same way in the <code>RouteLog.java</code> tab. One Java detail decides the output order: <code>ArrayDeque.push</code> adds at the <i>front</i>, and iteration, <code>toString</code> and <code>String.join</code> start at the front, so a stack built with <code>push</code> prints top first (<code>DequeOrder.java</code> prints <code>Gwalior/Agra/Delhi</code>). Use <code>addLast</code> and <code>pollLast</code> when you want to join from the bottom. Compare tokens with <code>equals</code>: the parts that <code>split</code> cuts out are new <code>String</code> objects, so <code>part == ".."</code> is false.</p>
<p><b>A StringBuilder as a stack of chars.</b> When the stack holds single characters, as in removing adjacent duplicates (1047) or applying backspaces (844), a <code>StringBuilder</code> is the stack: <code>append</code> pushes, <code>charAt(length() - 1)</code> peeks, <code>setLength(length() - 1)</code> pops, each O(1), and at the end the builder already holds the answer in reading order.</p>
<p><b>The smallest result after removals: a monotonic stack.</b> When you may delete characters and want the result as small as possible in dictionary order, a larger character followed by a smaller one is a choice you would like to undo. So before pushing c, pop the top while it is larger than c <i>and</i> the rule allows deleting it; then push c. The rule decides everything. In Remove Duplicate Letters (316), where every distinct letter must stay exactly once, the top may go only if it occurs again later. With a budget of deletions instead, it may go only while the budget lasts. The stack stays in increasing order except where the rule blocked a pop, which is why it is called a <i>monotonic stack</i>; the <code>SmallestSummary.java</code> tab shows every state for one rake. Each character is pushed once and popped at most once, so the nested loops cost O(n) in total (lesson 3.4). M11 uses the same loop to find the next greater element.</p>`,
  diagrams: [
    {
      id: "save-combine", title: "Save the outer text at '(', combine at ')'",
      alt: "Reversing the text inside each pair of brackets of (ab(cd)). Reading the first bracket pushes the empty outer text. After a and b, current is ab. The second bracket pushes ab and starts an empty current. After c and d, current is cd. The first closer pops ab and appends cd reversed, so current is abdc. The last closer pops the empty text and appends abdc reversed, so current is cdba, the answer.",
      svg: `<svg viewBox="0 0 620 300" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="22">input: (ab(cd)) · rule: reverse the text inside each pair</text>
<text class="t t-b" x="20" y="52">read</text><text class="t t-b" x="120" y="52">saved (top first)</text><text class="t t-b" x="330" y="52">current</text>
<g>${SAVE.map(([r, st, cur], i) => `<rect class="${r === "(" ? "c-alt" : r === ")" ? "c-hl" : "c-box"}" x="20" y="${64 + i * 36}" width="80" height="28" rx="6"/><text class="t-s" x="60" y="${83 + i * 36}" text-anchor="middle">${r}</text><text class="t-s" x="120" y="${83 + i * 36}">${st}</text><text class="t-s" x="330" y="${83 + i * 36}">${cur}</text>`).join("")}</g>
<text class="t-s" x="20" y="292">an opener pushes the outer text; a closer pops it and attaches the finished inner text</text>
</svg>`
    },
    {
      id: "monotonic", title: "The monotonic stack for the rake SGASGLAS",
      alt: "Reading the rake S G A S G L A S one coach at a time, with the stack after each step. S is pushed. G pops S, which occurs again later, and is pushed. A pops G and is pushed. S is pushed: A S. G pops S and is pushed: A G. L is pushed: A G L. A is skipped because it is already in the stack. S is pushed: A G L S, the smallest summary code.",
      svg: `<svg viewBox="0 0 560 330" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="24">read</text><text class="t t-b" x="100" y="24">stack after the step</text><text class="t t-b" x="330" y="24">pops</text>
<g>${MONO.map(([c, st, note], i) => `<rect class="c-box" x="20" y="${36 + i * 34}" width="60" height="26" rx="6"/><text class="t-s" x="50" y="${54 + i * 34}" text-anchor="middle">${c}</text><text class="t" x="100" y="${55 + i * 34}">${st}</text><text class="t-s" x="330" y="${54 + i * 34}">${note}</text>`).join("")}</g>
<text class="t-s" x="20" y="320">a larger top goes only if it occurs again later; each coach is pushed once, popped at most once</text>
</svg>`
    }
  ],
  example: {
    title: "A journey log, fare-rule brackets and the smallest rake summary",
    tabs: [
      { label: "RouteLog.java", file: "practice/examples/m09-l4/RouteLog.java",
        output: "/Delhi/./Agra/../Gwalior//Jhansi/Lalitpur/../  ->  /Delhi/Gwalior/Jhansi\n/../Pune  ->  /Pune\n/Surat/Vadodara/../../  ->  /\nbalanced(\"{[()()]}\") = true\nbalanced(\"{[(])}\") = false\nbalanced(\"(([]\") = false\nbalanced(\"]\") = false\n" },
      { label: "SmallestSummary.java", file: "practice/examples/m09-l4/SmallestSummary.java",
        output: "S:S G:G A:A S:AS G:AG L:AGL A:AGL S:AGLS -> AGLS\nLSGASGL -> ASGL\nPSAPGAS -> APGS\nGGGA -> GA\n" }
    ],
    note: `<p>Run them with <code>java --source 21 RouteLog.java</code> and <code>java --source 21 SmallestSummary.java</code>. In <b>RouteLog</b> the deque's top is its last element, so <code>String.join</code> prints the route from the origin; <code>".."</code> at the origin changes nothing, and undoing every move leaves <code>"/"</code>. The three unbalanced templates fail for the three different reasons. In <b>SmallestSummary</b> the first line lists the stack after each coach: G pops S because another S comes later, but in <code>LSGASGL</code> the first L stays in front of A, because popping it would need a later L and the last L comes too late to help. The method was checked against a brute force over all subsequences of these four rakes.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p><code>ArrayDeque&lt;String&gt; stack = new ArrayDeque&lt;&gt;(); stack.push("Delhi"); stack.push("Agra"); stack.push("Gwalior");</code> What does <code>String.join("/", stack)</code> return?</p>`,
      answer: "Gwalior/Agra/Delhi", accept: ["Gwalior/Agra/Delhi"],
      explain: `<p><code>push</code> is <code>addFirst</code>, and iteration starts at the first element, so the stack reads top first: the route comes out backwards. <code>DequeOrder.java</code> prints <code>Gwalior/Agra/Delhi | Delhi/Agra/Gwalior | Gwalior Gwalior</code>: the second deque was built with <code>addLast</code> and reads from the origin, and both have Gwalior on top. P1047#w2 is this exact slip.</p>` },
    { type: "predict", q: `<p>Run the smallest-summary method (each class once, smallest in dictionary order) on the rake <code>GSLGAS</code>. What does it return?</p>`,
      answer: "GLAS", accept: ["GLAS"],
      explain: `<p>G, then S. L pops S (another S comes later) and goes on top of G: GL. The second G is already in the stack, so it is skipped. A would like to pop L, but this L is the last one, so it must stay: GLA. Then S: GLAS. <code>SummaryPredict.java</code> prints <code>GLAS</code>. The pop condition, "the top occurs again later", is what stops A from moving in front of L.</p>` },
    { type: "fixbug", q: `<p>This route simplifier throws <code>NoSuchElementException</code> on <code>"/../Pune"</code> instead of returning <code>"/Pune"</code>. Fix the line inside the <code>".."</code> branch.</p>`,
      code: "for (String part : log.split(\"/\")) {\n    if (part.isEmpty() || part.equals(\".\")) continue;\n    if (part.equals(\"..\")) {\n        route.removeLast();\n    } else {\n        route.addLast(part);\n    }\n}",
      answer: "if (!route.isEmpty()) route.pollLast();",
      accept: ["if (!route.isEmpty()) route.pollLast();", "if (!route.isEmpty()) route.removeLast();", "route.pollLast();", "if (!route.isEmpty()) route.pollLast()"],
      explain: `<p>At the origin there is nothing to undo, and <code>removeLast</code> on an empty <code>ArrayDeque</code> throws. Test for empty first, or use <code>pollLast</code>, which returns <code>null</code> on an empty deque. <code>PathBug.java</code> prints <code>fixed: /Pune</code> and <code>buggy: NoSuchElementException</code>. The same rule protects every pop: an empty stack is a case to handle, not an accident.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m09-l4/DequeOrder.java", run: true, output: "Gwalior/Agra/Delhi | Delhi/Agra/Gwalior | Gwalior Gwalior\n" },
    { file: "practice/examples/m09-l4/SummaryPredict.java", run: true, output: "GLAS\n" },
    { file: "practice/examples/m09-l4/PathBug.java", run: true, output: "fixed: /Pune\nbuggy: NoSuchElementException\n" },
    { file: "practice/examples/m09-l4/DeepNesting.java", run: true, output: "recursive: StackOverflowError\nexplicit stack: depth 1000000\n" }
  ],
  mistakes: [
    { mistake: `<p>Popping at a closer without checking that the stack is empty.</p>`, fix: `<p>A closer with nothing open (<code>"]"</code>) makes <code>ArrayDeque.pop</code> throw <code>NoSuchElementException</code> (P0020#w3). Test <code>isEmpty()</code> first and return false.</p>` },
    { mistake: `<p>Returning true after the loop without looking at what is left on the stack.</p>`, fix: `<p><code>"(("</code> never meets a wrong closer, yet it is not balanced (P0020#w2). The answer is <code>stack.isEmpty()</code>.</p>` },
    { mistake: `<p>Reading a repeat count one digit at a time, or forgetting to reset the saved state after pushing it.</p>`, fix: `<p>Counts can have several digits: build them with <code>k = k * 10 + (c - '0')</code> (P0394#w1). After pushing the count and the outer text at an opener, start the next level from 0 and an empty builder (P0394#w2).</p>` },
    { mistake: `<p>Printing or joining an <code>ArrayDeque</code> that was filled with <code>push</code> and expecting bottom-to-top order.</p>`, fix: `<p>Iteration starts at the top, so the result comes out reversed (P1047#w2). Build with <code>addLast</code> and <code>pollLast</code>, iterate <code>descendingIterator()</code>, or use a <code>StringBuilder</code> as the stack.</p>` },
    { mistake: `<p>Comparing tokens with <code>==</code>, as in <code>if (part == "..")</code>.</p>`, fix: `<p>The parts that <code>split</code> cuts out are new <code>String</code> objects, so <code>==</code> compares references and is false even when the text is <code>".."</code>. Use <code>part.equals("..")</code>.</p>` }
  ],
  production: `<p>Every parser of nested formats keeps a stack. Streaming JSON and XML parsers (Jackson's streaming API, StAX) track a stack of open objects, arrays or elements, and code editors find the bracket that matches the one under the cursor the same way. Expression evaluators turn infix expressions with precedence into postfix order with an operator stack (Dijkstra's shunting-yard algorithm), the idea behind the calculators of M11. <code>java.nio.file.Path.normalize()</code> removes <code>"."</code> and <code>".."</code> name elements from a path, the job of Simplify Path. Undo in an editor and the back button of a browser are stacks of earlier states. One production rule follows from the deep-nesting run in Go deeper: a parser that recurses once per level can be crashed by hostile input with very deep nesting, so libraries either cap the depth they accept or keep their stack on the heap. In Rail Saathi, the journey log of the worked example and the fare-rule template checker run on every route an agent edits.</p>`,
  deeper: `<p><b>Recursion is a hidden stack.</b> Decode String can be written recursively: a helper reads letters until it meets a count, calls itself for the group inside the brackets, and returns at <code>']'</code>; the call stack then holds the saved state. It is often shorter, but every level costs a frame on the thread's stack. <code>DeepNesting.java</code> records the difference on 10⁶ nested brackets: the recursive version ends in <code>StackOverflowError</code>, and the <code>ArrayDeque</code> version reports depth 1 000 000. Lesson 2.6 shows how to run deep recursion on a thread with a bigger stack when a judge allows it.</p>
<p><b>When the output is too big to build.</b> Decoded String at Index (880) asks for one character of a decoded text whose length can be astronomically large. Instead of building it, compute the decoded length as you read (in a <code>long</code>), then walk backwards, reducing the index with <code>%</code> each time you undo a repetition. The stack disappears, and the state is just a length.</p>
<p><b>Why the monotonic loop is O(n), formally.</b> Use the potential method of lesson 3.4 with Φ = the stack size. A push costs 1 and raises Φ by 1; a pop costs 1 and lowers Φ by 1. Over n characters there are at most n pushes, so at most n pops in total, and the amortised cost per character is O(1), however the pops cluster.</p>
<p><b>Precedence needs two stacks.</b> <code>2 + 3 * 4</code> cannot be evaluated left to right. Keep one stack of numbers and one of operators, and before pushing an operator, apply every operator on top that binds at least as tightly. Brackets then save and restore the two stacks' state exactly as in this lesson (Basic Calculator, 224, in M11).</p>`,
  interview: {
    answer: `<p>"The text nests, so I'll scan it once and keep a stack of the unfinished outer levels. For an encoding like k of text in brackets, when I see digits I build the count, since it can have several digits. At an opening bracket I push the count and the text I've built so far on this level, then start a fresh, empty level and reset the count. Letters go into the current text. At a closing bracket I pop the saved text and count and append the current text repeated that many times to the saved text, which becomes current again. The invariant is that current holds the decoded text since the innermost open bracket, and the stack holds, innermost on top, what came before each open bracket. Every character is pushed or popped at most once, so the scan is linear in the input plus the size of the output it writes, and the stack holds one entry per open level. I'd use ArrayDeque, not Stack. I'd test a multi-digit count, nested groups, letters before, between and after groups, and a group with a count of one."</p>`,
    followups: [
      { q: "Could you write it recursively instead?", a: "Yes: a helper that returns at the closing bracket, with the call stack holding the saved text and count. It's often shorter, but each nesting level costs a stack frame, so very deep input can throw StackOverflowError; the explicit ArrayDeque version lives on the heap." },
      { q: "What if the decoded string could be far too long to build, and you only need its k-th character?", a: "Don't build it. Compute the decoded length as you read, in a long, then walk backwards, reducing k modulo the length of the part being repeated, until k points at a letter. That's LeetCode 880." }
    ]
  },
  recall: {
    line: "Nested text: push the outer state when a level opens, pop and combine when it closes; check empty before popping and empty at the end. Smallest after removals: pop a larger top while the rule allows.",
    cards: [
      { front: "Which cues point to a stack for string processing?", back: "Brackets or tags that nest (k[...]), tokens that undo earlier ones ('..', backspaces, adjacent pairs that vanish), or inner work that must finish before the outer work continues." },
      { front: "Invariant of the bracket matcher with expected closers?", back: "The stack holds the closer each still-open bracket needs, innermost on top. Fail on a closer with an empty stack, on a mismatch, and on a non-empty stack at the end." },
      { front: "Cost of one stack scan over a string of length n?", back: "Each character pushes or pops at most once: O(n) time (plus the output size, for decoding), O(depth) space. ArrayDeque push and pop are amortised O(1)." },
      { front: "Java trap: String.join or toString on an ArrayDeque filled with push?", back: "push adds at the front and iteration starts there, so the stack prints top first, reversed. Use addLast/pollLast, descendingIterator, or a StringBuilder as the stack." },
      { front: "Monotonic stack for the smallest result after removals: when do you pop?", back: "While the top is larger than the new character and the rule allows deleting it (it occurs again later, or deletions remain). Each character is pushed once and popped at most once: O(n)." }
    ]
  },
  references: [
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" },
    { title: "Java SE 21 API: Deque (stack methods push, pop, peek)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Deque.html" }
  ],
  quick: [
    { type: "single", q: "A bracket matcher pushes the expected closer for each opener. Which set of checks makes it correct?",
      options: [
        { t: "A closer with an empty stack fails, a closer that differs from the popped top fails, and the stack must be empty at the end", ok: true, why: "These are the three ways nesting can be wrong: nothing to close, the wrong thing closed, something never closed." },
        { t: "A closer that differs from the top fails; everything else passes", ok: false, why: "\"]\" crashes on an empty stack and \"((\" is wrongly accepted." },
        { t: "The numbers of openers and closers are equal", ok: false, why: "\"{[(])}\" has equal numbers but crosses its brackets." }
      ] },
    { type: "short", q: "How many expected closers are on the stack at most while checking \"(()(()))\"?",
      answers: ["3", "three"], why: "The depth goes 1, 2, 1, 2, 3, 2, 1, 0: the stack holds one entry per open bracket, so its largest size is the deepest nesting, 3." },
    { type: "single", q: "The monotonic-stack loop has a while loop inside the for loop. Why is it still O(n)?",
      options: [
        { t: "Each character is pushed once and popped at most once, so all the pops together number at most n", ok: true, why: "The inner loop's total work is bounded by the number of pushes, not by n per step: amortised O(1) per character." },
        { t: "The while loop pops at most one character per step", ok: false, why: "It can pop many in one step (S, then a much smaller letter); the bound comes from counting over the whole scan." },
        { t: "The stack never holds more than 26 letters", ok: false, why: "That bounds the space for 316, not the time, and it fails for rules with a deletion budget, where the stack can hold n characters." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Brackets or tags that nest: k[...], (...), matching open and close marks of several kinds",
      "Tokens that undo or cancel earlier ones: \"..\" in a path, a backspace, adjacent equal letters that vanish",
      "Inner parts must be finished before the outer part can continue: nested encodings, expressions with brackets",
      "The smallest (or largest) result after removing characters, where a smaller character should replace a larger one before it"
    ],
    not: [
      "Not for flat text (one number, words separated by spaces): a staged scan with an index is enough (lesson 9.1)",
      "Not when items must be handled in the order they arrived: that is a queue (M11)",
      "Not when there is one bracket type and only validity matters: a depth counter replaces the stack in O(1) space"
    ]
  },
  idea: "Read the text once and keep the unfinished outer work on a stack: push when a level opens, pop and finish when it closes, so the top is always the level the next closing mark belongs to.",
  invariant: "// the stack holds the saved state of every open level, innermost on top; current holds the work since the innermost open bracket",
  correctness: `<p><b>Nesting is last in, first out.</b> In well-nested text, two levels are either disjoint or one lies inside the other, so the level that closes next is always the most recently opened one that is still open. Claim (loop invariant): after reading <code>s[0..i)</code>, the stack holds exactly the open levels in the order they were opened, the innermost on top. <i>Initialisation:</i> nothing is open and the stack is empty. <i>Maintenance:</i> an opener starts a new innermost level, and pushing puts it on top; a closer must close the innermost open level, which is the top, so it is valid exactly when the stack is non-empty and the top matches, and popping removes that level. <i>Termination:</i> the text is well formed exactly when every closer passed that test and no level is left open, that is, the stack is empty.</p>
<p><b>Saving and combining.</b> By the same invariant, when a closer arrives, <code>current</code> holds the finished inner text of the innermost level and the top of the stack holds the state of the level around it. Combining the two (reverse, repeat, evaluate) produces the text of the outer level so far, which is what <code>current</code> must hold after the closer. Induction on the nesting depth then gives the final answer in <code>current</code> when the input ends.</p>
<p><b>The monotonic stack for the smallest code</b> (an exchange argument). First, every letter that is not in the stack occurs again later: a letter leaves the stack only when it has a later copy, and it is pushed again at that copy. Now suppose the top t is larger than the new letter c and t occurs again later. Without t, the stack can continue with c and still pick up t and every other missing letter afterwards, so a valid code exists that has c where any code keeping t has t. At that first difference c &lt; t, so keeping t can never give the smallest code, and popping it is safe. If t does not occur again, every valid code needs this copy, so it must stay. By induction, after each step the stack is the smallest prefix that can still be completed, and at the end it is the answer.</p>`,
  cost: `<p><b>Time:</b> every character is pushed at most once and popped at most once, and each push, pop and peek on an <code>ArrayDeque</code> is amortised O(1) (a circular array that doubles when full), so one scan is O(n). Decoding also writes its output: <code>append</code> and <code>String.repeat</code> cost the number of characters they produce, so the total is O(n + output length). <code>split</code> and <code>String.join</code> in path simplification are O(n) each.</p>
<p><b>Space:</b> O(depth) entries for nesting, at most O(n), plus the output. With a <code>StringBuilder</code> as a char stack, push, peek and pop are O(1) with no boxing; an <code>ArrayDeque&lt;Character&gt;</code> boxes each char (the <code>Character</code> cache covers codes 0 to 127, so ASCII brackets are not reallocated). Avoid <code>java.util.Stack</code>, which extends the synchronised <code>Vector</code>, and <code>LinkedList</code>, which allocates a node per element (lesson 2.4).</p>
<p><b>Monotonic stack:</b> n pushes and at most n pops in total, O(n) time; the <code>last</code> array and the in-stack flags are 26 entries each.</p>`,
  template: {
    file: "practice/templates/m09-l4.java",
    varies: `<p>What varies between problems: <b>what you push</b> (the closer an opener needs, a token, the outer text and count of the level being left, a character); <b>when you pop</b> (a closer, a <code>".."</code>, a backspace, a smaller character that may replace the top, with the rule that allows it); <b>what you do with what you pop</b> (compare it, discard it, combine the inner result into it); and <b>which end of the deque is the top</b> when you read the result.</p>`
  },
  trace: {
    widget: "stack", engine: "valid-brackets",
    input: { s: "[({})()]" },
    intro: `<p>A fare-rule template with three kinds of bracket nested three deep. Before each step, predict what the loop does with the character: which closer it pushes for an opener, or, for a closer, whether the popped top matches. Then predict what <code>isValid</code> returns. The stack shows the closers still owed, innermost on top: the same shape as the saved state in Decode String.</p>`,
    second: { input: { s: "([{}]{)}" }, columns: ["i", "c", "expected"],
      intro: `<p>Now fill the table for a second template without the visualiser: one row per character read, with <code>expected</code> written top first, as the visualiser lists it, after that character is handled. The method stops at the first crossing: find the row where it returns false. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the route simplifier in order and indent it",
    lines: [
      { code: "Deque<String> route = new ArrayDeque<>();", indent: 0 },
      { code: "for (String part : path.split(\"/\")) {", indent: 0 },
      { code: "if (part.isEmpty() || part.equals(\".\")) continue;", indent: 1 },
      { code: "if (part.equals(\"..\")) {", indent: 1 },
      { code: "if (!route.isEmpty()) route.pollLast();", indent: 2 },
      { code: "} else {", indent: 1 },
      { code: "route.addLast(part);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return \"/\" + String.join(\"/\", route);", indent: 0 }
    ],
    distractors: [
      { code: "route.removeLast();", indent: 2, defect: "edge-case", why: "\"..\" at the origin finds an empty deque, and removeLast throws NoSuchElementException (PathBug.java)." },
      { code: "if (part == \"..\") {", indent: 1, defect: "collection-trap", why: "The parts that split cuts out are new String objects, so == compares references and is false even for the text \"..\"." },
      { code: "route.push(part);", indent: 2, defect: "collection-trap", why: "push adds at the front: String.join would print the route backwards (DequeOrder.java), and pollLast would undo the origin instead of the last move." }
    ]
  },
  ladder: {
    warmup: ["P0020", "P1047", "P0844"],
    core: ["P0394", "P0071", "P0150"],
    stretch: ["P0316", "P0224", "P0880"],
    disguised: ["P0739"],
    deeper: [
      { title: "Codeforces 5C Longest Regular Bracket Sequence", url: "https://codeforces.com/problemset/problem/5/C" },
      { title: "CSES 1645 Nearest Smaller Values (the monotonic stack of M11)", url: "https://cses.fi/problemset/task/1645" }
    ]
  },
  bugs: [{ ref: "P0394#w1" }, { ref: "P0394#w2" }, { ref: "P0394#w3" }, { ref: "P0020#w3" }],
  whatIf: [
    { q: "What if the input can nest 10⁶ levels deep?", a: "The explicit ArrayDeque is fine: it lives on the heap and holds one entry per level. A recursive version needs one frame per level and overflows the thread's stack (DeepNesting.java records StackOverflowError at depth 10⁶)." },
    { q: "What if the decoded text would have 10¹² characters and you need only its k-th character?", a: "Don't build it: compute the decoded length as you read, in a long, then walk backwards reducing k with % at each repetition (880). The memory is O(1) instead of the output size." },
    { q: "What if there is only one kind of bracket?", a: "A counter of open brackets replaces the stack: +1 for '(', −1 for ')', fail if it goes below 0, and require 0 at the end. O(1) space." },
    { q: "What if the characters arrive one at a time, as a stream?", a: "Nothing changes: the stack scan only ever looks at the current character and the top, so it runs online with O(depth) memory, and can reject the input at the first bad closer." }
  ],
  contrast: {
    pattern: "monotonic-stack",
    text: `<p><b>A nesting stack or a monotonic stack?</b> Both push and pop at one end, for different reasons. A nesting stack pops when the <i>text</i> says so: a closer, a <code>".."</code>, a backspace; its contents mirror the open levels. A monotonic stack pops by <i>comparison</i>: while the new item beats the top (smaller for "the smallest result after removals", greater for "the next greater element"), so the stack stays sorted. The cue: brackets or undo tokens mean nesting; "smallest after removing", "next greater", "next warmer day" or "span" mean a monotonic stack (M11).</p>`
  }
};
