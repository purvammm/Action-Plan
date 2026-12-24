// Lesson 11.2 · Stack patterns: matching, augmented stacks and expression evaluation.
const S = "([]{()})".split("");
const charCell = (ch, i) => `<rect class="${i < 4 ? "c-mute" : i === 4 ? "c-hl" : "c-box"}" x="${20 + i * 50}" y="46" width="44" height="38" rx="6"/><text class="t t-m" x="${42 + i * 50}" y="71" text-anchor="middle">${ch}</text><text class="t-s" x="${42 + i * 50}" y="102" text-anchor="middle">${i}</text>`;
const box = (x, y, v, cls) => `<rect class="${cls}" x="${x}" y="${y}" width="80" height="32" rx="6"/><text class="t t-m" x="${x + 40}" y="${y + 21}" text-anchor="middle">${v}</text>`;

export default {
  id: "m11-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m11-l1", "m09-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many problems have things that open and must later close, in a strict order: the thing opened last must close first. Brackets work like that, and so do parts of a formula, folders in a path and steps you may want to undo. A stack keeps the unfinished things with the most recent on top, so the next one to finish is always the one you can reach.</p>`,
  analogy: {
    text: `<p>A booking clerk at Howrah handles interruptions with a pile of forms. She starts a passenger's form, a phone call interrupts her, so she puts a call slip on top; a colleague interrupts the call, so a third slip goes on top. She always finishes the slip on top first, then picks up the one below. If the slip on top is not the one the next person asks about, something has gone wrong.</p>`,
    limit: `<p>A real clerk can pull a form out of the middle of the pile when she must; a stack forbids that, and the problems in this lesson are exactly the ones where the rules forbid it too.</p>`
  },
  how: `<p><b>The pattern.</b> Use a stack when the most recent unfinished thing must be finished first. Push a thing when it opens, look at the top when something arrives that might finish it, and pop when it is finished. Three questions decide every stack solution: what goes on the stack, what an arriving item does to the top, and what must be true when the input ends.</p>
<p><b>Matching brackets (20).</b> Push, for every opening bracket, the closing bracket it needs. A closing bracket must equal the top: pop it and carry on. There are exactly three ways to fail: a closer arrives when the stack is empty, a closer differs from the top, or the input ends with the stack not empty. The stack is necessary because the kinds must nest: three counters, one per kind, accept <code>([)]</code>, where the square bracket closes while the round one inside it is still open (P0020#w1). With one kind only, a counter is enough.</p>
<p><b>Augmented stacks: a min stack (155).</b> A stack can answer more than "what is on top" if each slot stores extra state about the items below it. For "the minimum in O(1)", store with every item the minimum of itself and everything beneath it. The top's stored minimum is the stack's minimum, and a pop cannot make the stored minimum below it wrong, because it never depended on the items above. A variant keeps a second stack that holds only the minimums, pushing onto it when <code>val &lt;= </code>its top; the <code>&lt;=</code> matters when the minimum value appears twice (P0155#w1). The template shows the same idea for the maximum.</p>
<p><b>A stack with increment (1381).</b> "Add val to the bottom k items" would touch k slots. Instead, keep <code>add[i]</code>, an amount owed by every item at index 0 to i, and add val only to <code>add[min(k, size) − 1]</code>. A pop returns its value plus <code>add[top]</code> and hands <code>add[top]</code> down to the slot below, because those items still owe it. Every operation is O(1); the worked example checks it against the slow version.</p>
<p><b>Postfix expressions (150).</b> In postfix, or Reverse Polish notation (RPN), each operator follows its two operands: <code>120 15 4 * +</code> means 120 + 15 × 4. One stack of values evaluates it: push numbers; for an operator, pop the right operand first, then the left one, and push the result. No precedence rules and no parentheses are needed, because the order of the tokens is the order of evaluation. The JVM works this way: <code>javac</code> compiles <code>base + perKm * km</code> into <code>iload_0, iload_1, iload_2, imul, iadd</code>, which pushes three values onto the frame's operand stack, multiplies the top two and adds the result to the first (check it with <code>javap -c</code>).</p>
<p><b>Ordinary formulas with an operator stack (227, 224).</b> Keep two stacks, <code>values</code> and <code>ops</code>, and one helper, <i>reduce</i>: pop an operator and two values, and push the result. Then:</p>
<ul>
<li>a number is pushed onto <code>values</code>;</li>
<li>an operator first reduces while the top of <code>ops</code> has <i>greater or equal</i> precedence (so <code>500 − 40 − 60</code> works left to right), then is pushed;</li>
<li><code>(</code> is pushed; <code>)</code> reduces back to the matching <code>(</code> and drops it;</li>
<li>at the end, reduce until <code>ops</code> is empty.</li>
</ul>
<p>A minus at the start or right after <code>(</code> has no left operand; pushing a 0 first turns <code>−x</code> into <code>0 − x</code>. Basic Calculator II (227) is the case without parentheses, which also has a shorter one-stack solution worth finding yourself; Basic Calculator (224) has parentheses and unary minus but only <code>+</code> and <code>−</code>. Use <code>long</code> for the values when intermediate results can pass the <code>int</code> range.</p>
<p><b>Why one pass is enough.</b> One <code>)</code> can trigger many reductions, but every number is pushed once and popped once, and so is every operator. Over the whole formula that is O(n) stack operations: the amortised argument of lesson 3.4 again.</p>`,
  diagrams: [
    {
      id: "expected-closers", title: "The stack holds the closers still owed, innermost on top",
      alt: "The string ( [ ] { ( ) } ) with indices 0 to 7. Characters 0 to 3 have been read and the reader is at index 4, an opening round bracket. The stack, drawn upright, holds from the bottom: a closing round bracket for index 0, a closing curly bracket for index 3, and on top a closing round bracket for index 4. The square brackets at 1 and 2 already matched and left the stack.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="28">s, read up to index 4</text>
<g>${S.map(charCell).join("")}</g>
<text class="t t-b" x="${42 + 4 * 50}" y="128" text-anchor="middle">i</text>
<text class="t-s" x="430" y="28">expected, top first: ) } )</text>
${box(470, 96, ")", "c-hl")}${box(470, 132, "}", "c-box")}${box(470, 168, ")", "c-box")}
<text class="t-s" x="558" y="117">top</text>
<path class="ln" d="M 460 206 L 560 206"/>
<text class="t-s" x="20" y="160">i = 0: "(" pushes ")" · i = 1: "[" pushes "]"</text>
<text class="t-s" x="20" y="180">i = 2: "]" matches the top and pops it</text>
<text class="t-s" x="20" y="200">i = 3: "{" pushes "}" · i = 4: "(" pushes ")"</text>
<text class="t" x="20" y="232">a closer must equal the top; at the end the stack must be empty</text>
</svg>`
    },
    {
      id: "operator-stack", title: "Two stacks evaluating 2 * (35 - 5) + 120 / 4",
      alt: "The moment just after the number 5 has been read in 2 * (35 − 5) + 120 / 4. The values stack holds 2 at the bottom, then 35, then 5 on top. The ops stack holds * at the bottom, then an opening bracket, then − on top. The next character, a closing bracket, reduces 35 − 5 to 30 and removes the bracket; the + after it reduces 2 * 30 to 60 because * has higher precedence than +.",
      svg: `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="110" y="26" text-anchor="middle">values</text>
<text class="t t-b" x="330" y="26" text-anchor="middle">ops</text>
${box(70, 50, "5", "c-hl")}${box(70, 86, "35", "c-box")}${box(70, 122, "2", "c-box")}
${box(290, 50, "−", "c-hl")}${box(290, 86, "(", "c-box")}${box(290, 122, "*", "c-box")}
<path class="ln" d="M 60 160 L 160 160"/><path class="ln" d="M 280 160 L 380 160"/>
<text class="t-s" x="400" y="70">tops</text>
<text class="t" x="20" y="192">next ")": reduce 35 − 5 = 30, drop "("</text>
<text class="t" x="20" y="216">then "+": reduce 2 * 30 = 60 (* is not lower than +), push +</text>
</svg>`
    }
  ],
  example: {
    title: "Fare formulas and a surcharge stack",
    tabs: [
      { label: "FareFormula.java", file: "practice/examples/m11-l2/FareFormula.java",
        output: "Trace of 2 * (35 - 5) + 120 / 4 (stacks printed top first):\n  2    values [2]          ops []\n  *    values [2]          ops [*]\n  (    values [2]          ops [(, *]\n  35   values [35, 2]      ops [(, *]\n  -    values [35, 2]      ops [-, (, *]\n  5    values [5, 35, 2]   ops [-, (, *]\n  )    values [30, 2]      ops [*]\n  +    values [60]         ops [+]\n  120  values [120, 60]    ops [+]\n  /    values [120, 60]    ops [/, +]\n  4    values [4, 120, 60] ops [/, +]\n  = 90\n120 + 15 * 4 = 180\n(120 + 15) * 4 = 540\n500 - 40 - 60 = 400\n-(25 - 40) * 3 = 45\n7 - 10 / 4 = 5\nRPN [120, 15, 4, *, +] = 180\n" },
      { label: "SurchargeStack.java", file: "practice/examples/m11-l2/SurchargeStack.java",
        output: "after two surcharges: quote=[450, 620, 380, 910] add=[0, 50, 0, 10]\nlazy pops:  920 390 680 510 -1\neager pops: 920 390 680 510 -1\n" }
    ],
    note: `<p>Run them with <code>java --source 21 FareFormula.java</code> and <code>java --source 21 SurchargeStack.java</code>. In the trace, the <code>)</code> row reduces only back to its <code>(</code>, and the <code>+</code> row reduces <code>2 * 30</code> before <code>+</code> is pushed, because <code>*</code> has higher precedence. <code>/</code> is pushed on top of <code>+</code> without reducing, since it binds tighter; the final reductions at the end compute 120 / 4 = 30 and then 60 + 30. <code>7 - 10 / 4</code> gives 5 because integer division truncates 2.5 to 2. In the surcharge stack, the two surcharges touched only <code>add[1]</code> and <code>add[3]</code>, yet every pop returns the same value as the version that updates k slots.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>An RPN evaluator with a stack of <code>long</code> reads the tokens <code>3 10 - 4 /</code>. What does it return?</p>`,
      answer: "-1", accept: ["-1", "−1"],
      explain: `<p>The <code>-</code> pops 10 (right) and then 3 (left) and pushes 3 − 10 = −7. The <code>/</code> pops 4 and −7 and pushes −7 / 4. Java's integer division truncates toward zero, so the result is −1, not −2 (that would be <code>Math.floorDiv</code>). <code>RpnPredict.java</code> prints <code>3 10 - 4 / = -1 (floorDiv(-7, 4) would give -2)</code>. LeetCode 150 asks for truncation toward zero, which is exactly Java's <code>/</code>.</p>` },
    { type: "choose", q: `<p>You are designing a stack whose <code>getMin()</code> must stay O(1) after any sequence of pushes and pops. What extra state is enough?</p>`,
      options: [
        { t: "With every pushed value, the minimum of that value and everything below it", ok: true, why: "After any pop, the new top's stored minimum describes exactly the items that remain, because it never depended on the items above it." },
        { t: "One variable min, updated on every push", ok: false, why: "It follows the minimum down but cannot go back up: after push 2, push 1, pop, it still says 1 (P0155#w3)." },
        { t: "A PriorityQueue holding the same values", ok: false, why: "Its peek is O(1), but removing the popped value from it is remove(Object), O(n), and offer is O(log n)." },
        { t: "Nothing: scan the stack in getMin", ok: false, why: "Correct but O(n) per call, which the contract forbids (P0155#w4)." }
      ] },
    { type: "fixbug", q: `<p>This RPN evaluator returns 0 for the fare formula <code>900 150 - 3 /</code>, which should be (900 − 150) / 3 = 250. Fix the line that pops the operands.</p>`,
      code: "for (String t : tokens) {\n    if (t.equals(\"-\") || t.equals(\"/\")) {\n        long a = st.pop(), b = st.pop();\n        st.push(t.equals(\"-\") ? a - b : a / b);\n    } else {\n        st.push(Long.parseLong(t));\n    }\n}",
      answer: "long b = st.pop(), a = st.pop();",
      accept: ["long b = st.pop(), a = st.pop();", "long b = st.pop(), a = st.pop()", "long b = st.pop(); long a = st.pop();"],
      explain: `<p>The right operand was pushed last, so it comes off first. The buggy version computes 150 − 900 = −750 and then 3 / −750 = 0. <code>RpnBug.java</code> prints <code>buggy: 0, fixed: 250</code>. The bug hides on <code>+</code> and <code>*</code>, which do not care about order, so test with <code>-</code> and <code>/</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m11-l2/RpnPredict.java", run: true, output: "3 10 - 4 / = -1 (floorDiv(-7, 4) would give -2)\n" },
    { file: "practice/examples/m11-l2/RpnBug.java", run: true, output: "buggy: 0, fixed: 250\n" },
    { file: "practice/examples/m11-l2/PollTrap.java", run: true, output: "poll() != c threw NullPointerException\npop() threw NoSuchElementException\nisEmpty() || pop() != c is true\n" }
  ],
  mistakes: [
    { mistake: `<p>Checking brackets with one counter per kind.</p>`,
      fix: `<p>Counters prove that each kind is balanced, not that the kinds nest: <code>([)]</code> passes them (P0020#w1). Use a stack whenever there is more than one kind; a single counter is enough only for one kind.</p>` },
    { mistake: `<p>Calling <code>pop()</code> on a closer without checking for an empty stack, or switching to <code>poll()</code> and writing <code>poll() != c</code>.</p>`,
      fix: `<p><code>ArrayDeque.pop()</code> throws <code>NoSuchElementException</code> on <code>"]"</code> (P0020#w3), and <code>poll()</code> returns <code>null</code>, which <code>!= c</code> unboxes into a <code>NullPointerException</code> (<code>PollTrap.java</code> shows both). Write <code>if (stack.isEmpty() || stack.pop() != c) return false;</code>.</p>` },
    { mistake: `<p>Returning <code>true</code> after the loop instead of <code>stack.isEmpty()</code>.</p>`,
      fix: `<p>Every check inside the loop is about closers, so <code>"(("</code> never fails inside it (P0020#w2). What is left on the stack was opened and never closed.</p>` },
    { mistake: `<p>In a min stack with a second stack of minimums, pushing only when <code>val &lt; min</code>, or comparing the popped value with <code>==</code> on <code>Integer</code> objects.</p>`,
      fix: `<p>With <code>&lt;</code>, a repeated minimum is recorded once and lost after one pop (P0155#w1). With <code>Integer == Integer</code>, values outside −128 to 127 are different objects, so the minimum is never popped (P0155#w2). Push on <code>&lt;=</code> and compare as <code>int</code> or with <code>equals</code>.</p>` },
    { mistake: `<p>Evaluating a formula from left to right with one running total.</p>`,
      fix: `<p>That ignores precedence: <code>2+3*4</code> becomes 20 instead of 14 (P0227#w1). Either reduce stacked operators of greater or equal precedence before pushing a new one, or keep the terms on a stack so that <code>*</code> and <code>/</code> can combine with the last term only.</p>` }
  ],
  production: `<p>Stacks are how software reads nested structure. Compilers and interpreters parse source code with a parse stack, or with recursion, which uses the thread's call stack; JSON and XML parsers track the open objects, arrays or tags on a stack so that a closing <code>}</code> or <code>&lt;/tag&gt;</code> can be checked against the innermost open one, and many cap the depth so that hostile input cannot exhaust memory or the call stack. The JVM itself is a stack machine: each frame has an operand stack, and bytecode such as <code>iadd</code> pops two values and pushes their sum, which is RPN evaluation. Spreadsheet and rule engines that evaluate user formulas, such as a Rail Saathi fare rule <code>base + perKm * km</code>, parse them with the operator-stack method of this lesson, usually converting to postfix once and evaluating the postfix form many times. Undo in an editor, the back button in a browser and "cancel the last booking step" in a checkout flow are stacks of states or commands.</p>`,
  deeper: `<p><b>The shunting-yard algorithm.</b> Edsger Dijkstra's 1961 shunting-yard algorithm uses the same operator stack to <i>convert</i> infix to postfix instead of evaluating it: write numbers to the output, and write each operator to the output when it is reduced. A program that evaluates one formula many times with different numbers converts once and then runs the fast postfix loop.</p>
<p><b>Associativity.</b> The rule "reduce while the top has greater or equal precedence" makes equal operators run left to right, which is right for <code>−</code> and <code>/</code>. A right-associative operator such as exponentiation (<code>2 ^ 3 ^ 2 = 2 ^ 9</code>) must reduce only while the top has strictly greater precedence.</p>
<p><b>Recursion instead of a stack.</b> A recursive-descent parser, with one method per precedence level (<code>expression</code> calls <code>term</code>, which calls <code>factor</code>, which calls <code>expression</code> for a bracket), solves 224 and 227 without an explicit stack: the call stack is the stack. It reads well, but very deep nesting can end in <code>StackOverflowError</code> (lesson 4.1); the explicit stacks of this lesson only grow an array.</p>
<p><b>Stacks of indices.</b> Some bracket problems need positions, not characters. Longest Valid Parentheses (32) keeps the index of the last unmatched <code>)</code> at the bottom of a stack of indices, so the length of the valid run ending at i is i minus the top. Minimum Remove to Make Valid Parentheses (1249) pushes the index of every <code>(</code>, pops it when a <code>)</code> matches, marks unmatched <code>)</code> for removal, and removes whatever indices are left on the stack at the end.</p>`,
  interview: {
    answer: `<p>"The rule is that the most recently opened bracket must be the first one closed, which is last in, first out, so I'd use a stack. I scan the string once. For an opening bracket I push the closing bracket it needs. For a closing bracket the stack must not be empty and its top must equal this character; otherwise I return false straight away. When the scan ends, the string is valid only if the stack is empty, because anything left was opened and never closed. The invariant is that the stack holds, innermost first, the closers still owed, and every closer so far has matched the top it met. Each character causes at most one push or one pop, so it's O(n) time, and O(n) space in the worst case, when everything is an opener. In Java I'd use an ArrayDeque of Character and check isEmpty before pop, because pop on an empty ArrayDeque throws. I'd test the empty string, a single opener, a single closer, and crossed brackets like '([)]', which per-kind counters would wrongly accept. The same skeleton evaluates formulas: values and operators on two stacks."</p>`,
    followups: [
      { q: "How would you evaluate 3 + 4 * (2 − 1) without a library?", a: "Two stacks, values and operators. Push numbers; before pushing an operator, apply every stacked operator with greater or equal precedence; push '(' and, at ')', apply back to the '('; at the end apply the rest. Each token is pushed and popped once, so O(n)." },
      { q: "Design a stack with push, pop, top and getMin, all O(1).", a: "Store with each item the minimum of itself and everything below it, or keep a second stack of minimums that I push onto when the value is at most its top. getMin reads the top's minimum; a pop never invalidates the minimums below. I'd compare popped values as ints, not Integer objects." }
    ]
  },
  recall: {
    line: "Most recent unfinished thing first → stack. Brackets: push the needed closer, a closer must equal the top, the stack must end empty. Formulas: reduce stacked operators of greater or equal precedence before pushing; RPN pops the right operand first.",
    cards: [
      { front: "Which statement cues point to a plain (not monotonic) stack?", back: "Balanced or nested brackets or tags, evaluating an expression, undo or back, removing adjacent pairs, or a stack that must also report min, max or apply bulk increments." },
      { front: "Invariant of the bracket matcher?", back: "The stack holds, innermost first, the closer each still-open bracket needs; every closer so far matched the top it met. Valid exactly when every closer matches and the stack ends empty." },
      { front: "Why is the operator-stack evaluation O(n) although one ')' can trigger many reductions?", back: "Every number and every operator is pushed once and popped once, so the total number of stack operations over the whole formula is O(n)." },
      { front: "Two Java traps in RPN and bracket code?", back: "Pop the right operand first (b = pop(), then a = pop()); / truncates toward zero. ArrayDeque.pop() throws when empty, and poll() != c unboxes null into a NullPointerException." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Deque (stack and queue methods)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Deque.html" },
    { title: "The Java Virtual Machine Specification, SE 21: operand stacks (2.6.2)", url: "https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-2.html#jvms-2.6.2" },
    { title: "CP-Algorithms: Expression parsing", url: "https://cp-algorithms.com/string/expression_parsing.html" }
  ],
  quick: [
    { type: "single", q: "Three counters, one per bracket kind, never go negative and all end at 0. Which string do they wrongly accept?",
      options: [
        { t: "([)]", ok: true, why: "Each kind is balanced, but the square bracket closes while the round bracket opened inside it is still open." },
        { t: "(()", ok: false, why: "The round counter ends at 1, so the counters reject it too." },
        { t: ")(", ok: false, why: "The round counter goes negative at the first character, so it is rejected." }
      ] },
    { type: "short", q: "In the operator-stack method, before pushing an incoming operator you reduce while the top operator's precedence is ___ the incoming one's. Fill the gap with a comparison word or symbol.",
      answers: [">=", "≥", "greater than or equal to", "at least", "greater or equal to", "greater than or equal", "not lower than"], why: "Greater gives * before +; equal gives left-to-right order, so 500 − 40 − 60 is (500 − 40) − 60. Only right-associative operators use strictly greater." },
    { type: "single", q: "A stack stores (value, minimum so far) pairs. You push 5, 2, 7, 2 and pop twice. What does getMin return?",
      options: [
        { t: "2", ok: true, why: "The pairs are (5,5), (2,2), (7,2), (2,2). After two pops the top is (2,2), and 2 is still on the stack." },
        { t: "5", ok: false, why: "That would be right after three pops; the 2 pushed second is still there." },
        { t: "7", ok: false, why: "7 was the third value, now popped, and it never was a minimum." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Valid\", \"balanced\" or \"nested\" brackets, tags or blocks: what opened last must close first",
      "Evaluate an expression with precedence, parentheses or postfix tokens",
      "Undo, back, \"the previous state\", or repeatedly removing an adjacent pair",
      "A stack that must also answer min, max or a bulk update in O(1)"
    ],
    not: [
      "Not when only one kind of bracket exists and only balance matters: a counter is enough",
      "Not when every index needs its next greater or smaller element: that is a monotonic stack (11.3)",
      "Not when items must leave in arrival order: that is a queue (11.6)"
    ]
  },
  idea: "Keep the unfinished things on a stack, most recent on top, so the thing that must finish next is always the one you can reach.",
  invariant: "// the stack holds the unfinished items, most recent on top (for brackets: the closers still owed, innermost first)",
  correctness: `<p><b>Bracket matching</b> (induction on the number of characters read). <i>Claim:</i> after reading a prefix that has not failed, the stack holds, from the top, the closers needed by the still-open brackets of the prefix, innermost first. <i>Base:</i> the empty prefix has no open brackets, and the stack is empty. <i>Step:</i> an opener becomes the innermost open bracket, and its closer goes on top. A closer is legal exactly when it closes the innermost open bracket, that is, when it equals the top; popping removes that bracket, and the one below becomes innermost. If the stack is empty or the top differs, no valid string can start with this prefix, so returning false is right. <i>End:</i> the whole string is valid exactly when no bracket is still open, which is when the stack is empty.</p>
<p><b>The operator stack.</b> Invariant: inside each pair of parentheses, the operators on <code>ops</code> have strictly increasing precedence from bottom to top, and the values stack holds their pending operands. Before an operator c is pushed, every stacked operator with greater or equal precedence is reduced. Each of them appears to the left of c and binds at least as tightly (or, being equal, must run first by left-to-right order), and its right operand is complete, so applying it now is what the formula means; afterwards the top binds less tightly than c, so pushing c keeps precedence strictly increasing. At <code>)</code> or at the end, the stacked operators are applied from the top down, tightest first, which matches the formula because a looser operator below must wait for the result of a tighter one above it. Each reduce combines the two topmost values, which by induction are the results of the sub-expressions directly left and right of that operator.</p>
<p><b>Augmented stacks.</b> If every slot stores the minimum of itself and the slots below, the top slot's minimum is the minimum of the whole stack. A pop removes only the top slot, and no stored minimum below it involved that slot, so the invariant still holds.</p>`,
  cost: `<p><b>Matching:</b> n characters, each causing at most one push or one pop on an <code>ArrayDeque</code>, O(1) amortised each: O(n) time. Space O(n) in the worst case (all openers), O(depth) in general. The brackets are ASCII, and <code>Character.valueOf</code> caches the values 0 to 127, so pushing <code>')'</code> allocates nothing.</p>
<p><b>Expressions:</b> every number and every operator is pushed once and popped once, so O(n) time in total even though one <code>)</code> may trigger many reductions; space O(n). <code>ArrayDeque&lt;Long&gt;</code> boxes every value; a <code>long[]</code> with a size index avoids that for very long formulas. Parsing a number digit by digit is O(its length), part of the O(n).</p>
<p><b>Augmented stacks:</b> a min stack or a max stack costs O(1) per operation and doubles the space (a second number per slot). The lazy increment stack is O(1) for push, pop and increment, with one extra <code>int</code> per slot; the eager version is O(k) per increment.</p>`,
  template: {
    file: "practice/templates/m11-l2.java",
    varies: `<p>What varies: <b>what you push</b> (the closer an opener needs, an index, a number, an operator, a state to undo); <b>what an arriving item does</b> to the top (must match it, combines with it, or reduces it); <b>the end condition</b> (empty stack, a single value left, or the sum of what is left); and the <b>extra state per slot</b> for augmented stacks (a minimum, a maximum, a pending increment). For formulas, the precedence table and associativity vary.</p>`
  },
  trace: {
    widget: "stack", engine: "valid-brackets",
    input: { s: "([]{()})]" },
    intro: `<p>Before each character, predict what the loop does: which closer is pushed, or whether a closer matches the top. All eight characters up to index 7 behave; watch what the stray <code>]</code> at the end runs into.</p>`,
    second: { input: { s: "{[]}((" }, columns: ["i", "c", "expected"],
      intro: `<p>Now fill the table for <code>{[]}((</code> without the visualiser: one row per character, with the stack after that character, top first. Then say what the method returns, and why no character inside the loop could have caught it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the bracket matcher in order and indent it",
    lines: [
      { code: "ArrayDeque<Character> expected = new ArrayDeque<>();", indent: 0 },
      { code: "for (char c : s.toCharArray()) {", indent: 0 },
      { code: "if (c == '(') expected.push(')');", indent: 1 },
      { code: "else if (c == '[') expected.push(']');", indent: 1 },
      { code: "else if (c == '{') expected.push('}');", indent: 1 },
      { code: "else if (expected.isEmpty() || expected.pop() != c) return false;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return expected.isEmpty();", indent: 0 }
    ],
    distractors: [
      { code: "else if (expected.pop() != c) return false;", indent: 1, defect: "edge-case", why: "Without the isEmpty check, a closer that arrives first, as in \"]\", makes pop throw NoSuchElementException (P0020#w3)." },
      { code: "return true;", indent: 0, defect: "edge-case", why: "Openers that are never closed survive the loop, so \"(\" would be accepted (P0020#w2)." },
      { code: "if (c == '(') expected.push('(');", indent: 1, defect: "invariant", why: "Pushing the opener breaks the comparison: the top is '(' and the closer is ')', so every valid string is rejected unless you translate before comparing." }
    ]
  },
  ladder: {
    warmup: ["P1047"],
    core: ["P0020", "P0150", "P0155"],
    stretch: ["P0224", "P1381"],
    disguised: ["P0071"],
    deeper: [
      { title: "Codeforces 5C Longest Regular Bracket Sequence", url: "https://codeforces.com/problemset/problem/5/C" },
      { title: "AtCoder ABC 307 D Mismatched Parentheses", url: "https://atcoder.jp/contests/abc307/tasks/abc307_d" }
    ]
  },
  bugs: [{ ref: "P0020#w1" }, { ref: "P0020#w3" }, { ref: "P0155#w2" }, { ref: "P0227#w1" }],
  whatIf: [
    { q: "What if the string holds only round brackets?", a: "A counter replaces the stack: +1 for '(', −1 for ')', fail if it goes negative, valid if it ends at 0. O(1) space. With two or more kinds the counter cannot see crossing, so the stack comes back." },
    { q: "What if the input is a stream too long to store, such as a log of nested blocks?", a: "The stack never holds more than the current nesting depth, so memory is O(depth), not O(n). Reading the stream once with the same loop works." },
    { q: "What if the formula has a right-associative operator such as ^?", a: "Reduce only while the top has strictly higher precedence when the incoming operator is ^, so 2 ^ 3 ^ 2 is 2 ^ 9 = 512, not 8 ^ 2 = 64." },
    { q: "What if you must return the fewest characters to delete to make the brackets valid?", a: "Push the index of every '(' and pop it when a ')' matches; a ')' with an empty stack must go, and so must every '(' index left at the end (1249). Still O(n)." }
  ],
  contrast: {
    pattern: "recursion",
    text: `<p><b>Explicit stack or recursion?</b> Every stack solution can be written recursively, because the call stack is a stack: a recursive-descent parser for 224 is clean, and so is decoding <code>3[a2[c]]</code> (394) by recursion. Choose recursion when the structure is a grammar and the depth is small; choose an explicit stack when the input can nest very deeply (a recursive solution can hit <code>StackOverflowError</code>) or when you need to inspect the pending items, as the bracket matcher does. The cue is the depth bound in the constraints.</p>`
  }
};
