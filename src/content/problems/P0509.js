export default {
  id: "P0509",
  source: "LeetCode 509",
  site: "leetcode",
  num: 509,
  title: "Fibonacci Number",
  url: "https://leetcode.com/problems/fibonacci-number/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["recursion", "dp-1d"],
  module: "m03",

  contract: `<p>You get an integer <code>n</code>. Return F(n), the n-th Fibonacci number, defined by F(0) = 0, F(1) = 1 and F(n) = F(n − 1) + F(n − 2) for every n ≥ 2. The sequence therefore starts 0, 1, 1, 2, 3, 5, 8, ….</p>`,
  clarify: [
    { q: "Where does the sequence start?", a: "At F(0) = 0 and F(1) = 1. Some books start with F(1) = F(2) = 1; that base case gives the wrong answer for n = 0 here." },
    { q: "Does the answer fit in an int?", a: "Yes: n ≤ 30 and F(30) = 832 040. An int would hold every value up to F(46) = 1 836 311 903; F(47) would overflow. A long reaches F(92)." },
    { q: "Is plain recursion acceptable?", a: "It finishes for n ≤ 30, but it makes 2·F(n + 1) − 1 calls, 2 692 537 for n = 30, so an interviewer expects you to explain the cost and remove the repeated work." }
  ],
  constraints: `<p>0 ≤ <code>n</code> ≤ 30</p>`,
  target: `<p>n ≤ 30 is so small that even the exponential recursion finishes, so the judge will not force a better method. The problem is about deriving costs from a recurrence. The plain recursion makes C(n) = C(n − 1) + C(n − 2) + 1 calls, which grows by a factor of about 1.618 per extra n: 2 692 537 calls for n = 30, and 40 730 022 147 for n = 50. Memoised recursion or a loop needs only O(n) steps.</p>`,
  handExample: {
    input: "n = 7",
    answer: "13",
    accept: ["13"],
    explain: `<p>Write the sequence out: F(0) to F(7) are 0, 1, 1, 2, 3, 5, 8, 13. Each value is the sum of the two before it, so F(7) = 5 + 8 = 13.</p>`
  },
  six: {
    contract: "Return F(n), where F(0) = 0, F(1) = 1 and F(n) = F(n − 1) + F(n − 2).",
    constraints: "n ≤ 30 and F(30) = 832 040 fits in an int; every method finishes, so the point is what each one costs.",
    example: "n = 7 → 13 (0, 1, 1, 2, 3, 5, 8, 13).",
    brute: "Recursion straight from the definition: 2·F(n + 1) − 1 calls, Θ(φⁿ) time with φ ≈ 1.618, and O(n) stack depth.",
    bottleneck: "The recursion tree solves the same subproblems again and again: fib(n − 2) is called twice, fib(n − 3) three times, and so on. Each value is needed only once.",
    invariant: "After the step for i, prev = F(i − 1) and curr = F(i). It breaks if prev is overwritten before F(i − 2) has been used."
  },
  hints: {
    h1: `<p>Draw the calls that <code>fib(5)</code> makes as a tree. Which calls appear more than once, and how many times?</p>`,
    h2: `<p>Each F(i) needs only F(i − 1) and F(i − 2). Compute the values from the bottom up and keep only the last two.</p>`,
    idea: `<p>Return <code>n</code> directly when <code>n &lt; 2</code>. Otherwise start with <code>prev = F(0) = 0</code> and <code>curr = F(1) = 1</code>; for <code>i</code> from 2 to <code>n</code>, compute <code>next = prev + curr</code>, then shift: <code>prev = curr</code>, <code>curr = next</code>. Return <code>curr</code>.</p>`
  },
  steps: [
    { label: "Write the recurrence and its base cases", html: `<p>F(0) = 0 and F(1) = 1 are the base cases; every other value is the sum of the two before it. Both base cases are needed, because the recurrence reaches back two steps.</p>` },
    { label: "Count the calls of the plain recursion", html: `<p>A call for n makes one call for n − 1 and one for n − 2, so the number of calls satisfies C(n) = C(n − 1) + C(n − 2) + 1 with C(0) = C(1) = 1. By induction C(n) = 2·F(n + 1) − 1: the recursion tree is exponential although it only ever asks n + 1 different questions.</p>` },
    { label: "Remove the repeated work", html: `<p>Either memoise (store each F(i) the first time it is computed, O(n) calls) or compute bottom up from F(2) to F(n). Both are "states × transitions" = (n + 1) × O(1).</p>` },
    { label: "Keep only two values, in the right order", html: `<p>Bottom up, F(i) needs only the previous two values. Compute <code>next = prev + curr</code> from the old pair <i>before</i> overwriting either of them, then shift the pair forward.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After the loop body for <code>i</code> has run, <code>prev = F(i − 1)</code> and <code>curr = F(i)</code>.</p>
<p><b>Initialisation.</b> Before the first iteration, <code>prev = 0 = F(0)</code> and <code>curr = 1 = F(1)</code>: the invariant as it stands "after i = 1".</p>
<p><b>Maintenance.</b> At the start of the body for <code>i</code>, the invariant for <code>i − 1</code> gives <code>prev = F(i − 2)</code> and <code>curr = F(i − 1)</code>. So <code>next = F(i − 2) + F(i − 1) = F(i)</code> by the recurrence. Then <code>prev</code> takes F(i − 1) and <code>curr</code> takes F(i), which is the invariant for <code>i</code>.</p>
<p><b>Termination.</b> The last body runs for <code>i = n</code>, so the method returns F(n). For n = 0 and n = 1 the early return gives the base cases directly. Every value up to F(30) = 832 040 fits in an <code>int</code>.</p>
<p><b>The call count of the plain recursion.</b> C(0) = C(1) = 1 = 2·F(2) − 1 = 2·F(1) − 1. If the formula holds below n, then C(n) = 1 + (2·F(n) − 1) + (2·F(n − 1) − 1) = 2·F(n + 1) − 1.</p>`,
  complexity: `<p><b>Plain recursion.</b> 2·F(n + 1) − 1 calls of O(1) work each, which is Θ(φⁿ) with φ = (1 + √5)/2 ≈ 1.618, and O(n) stack depth, because the deepest path goes n, n − 1, …, 1.</p>
<p><b>Memoised recursion.</b> n + 1 distinct states, each computed once with O(1) work: O(n) time, O(n) for the memo array and O(n) stack.</p>
<p><b>Bottom up (this solution).</b> n − 1 iterations with one addition each: O(n) time, and only two <code>int</code> variables: O(1) space.</p>`,
  traceNote: `<p>Each row moves the window one step along the sequence: the new <code>prev</code> is the old <code>curr</code>, and the new <code>curr</code> is the sum of the old pair. Only two numbers are ever stored, however large n is.</p>`,
  wrong: [
    {
      id: "w1", label: "A recursion with the 1-based base case", defect: "recursion",
      code: "class Solution {\n    public int fib(int n) {\n        if (n <= 2) return 1;                        // right for F(1) and F(2), but F(0) is 0\n        return fib(n - 1) + fib(n - 2);\n    }\n}\n",
      why: `<p>Many books define the sequence from F(1) = F(2) = 1, and this base case matches that definition. The contract here starts at F(0) = 0, so <code>fib(0)</code> must return 0, and this version returns 1. Ask what the method returns for the smallest allowed input before trusting a base case. The version is also exponential: it still recomputes subproblems.</p>`,
      test: { a: [0], e: 0 }
    },
    {
      id: "w2", label: "Overwriting prev before it is used", defect: "update-order",
      find: "            int next = prev + curr;                  // F(i) = F(i - 1) + F(i - 2), from the old values\n            prev = curr;\n            curr = next;\n",
      replace: "            prev = curr;                             // the old F(i - 2) is lost here\n            curr = prev + curr;\n",
      why: `<p>The new value must be computed from the <i>old</i> pair. Here <code>prev</code> is overwritten first, so <code>curr = prev + curr</code> adds <code>curr</code> to itself and the sequence doubles instead: 1, 2, 4, 8, …. Already <code>fib(2)</code> returns 2 instead of 1. For every assignment, ask which values you still need before you overwrite them.</p>`,
      test: { a: [2], e: 1 }, stress: true
    },
    {
      id: "w3", label: "Stopping the loop one step early", defect: "off-by-one",
      find: "        for (int i = 2; i <= n; i++) {\n",
      replace: "        for (int i = 2; i < n; i++) {                // stops before computing F(n)\n",
      why: `<p>The invariant says the body for <code>i</code> leaves F(i) in <code>curr</code>, so the last body must run for <code>i = n</code>. With <code>i &lt; n</code> the method returns F(n − 1). For n = 2 the loop never runs and the answer is still right by luck, because F(1) = F(2); n = 3 is the smallest input that shows the bug: it returns 1 instead of 2.</p>`,
      test: { a: [3], e: 2 }
    }
  ],
  variations: [
    `<p><b>Climbing Stairs (LeetCode 70).</b> The number of ways to climb n stairs taking 1 or 2 steps at a time satisfies the same recurrence, shifted by one: ways(1) = 1, ways(2) = 2.</p>`,
    `<p><b>N-th Tribonacci Number (LeetCode 1137).</b> Each value is the sum of the previous three, so keep three variables and shift all of them in each step.</p>`,
    `<p><b>Min Cost Climbing Stairs (LeetCode 746).</b> The same two-variable rolling update, with a minimum instead of a sum: the first step from recurrences towards dynamic programming.</p>`,
    `<p><b>Huge n with the answer modulo m.</b> [[1, 1], [1, 0]]ⁿ contains F(n), so fast exponentiation of a 2×2 matrix (repeated squaring) computes F(n) mod m in O(log n) multiplications.</p>`
  ],
  explain: `<p>"F of 0 is 0, F of 1 is 1, and every later value is the sum of the two before it; n is at most 30, so the answer fits in an int. Writing the definition as recursion is correct, but each call makes two more, and the same subproblems are solved over and over. The number of calls satisfies C of n equals C of n minus 1 plus C of n minus 2 plus 1, which works out to 2 times F of n plus 1, minus 1: about 2.7 million calls for n equals 30, growing by about 1.6 for every extra n. Since each value only depends on the previous two, I compute from the bottom up and keep two variables, prev and curr. The invariant is that after step i, prev is F of i minus 1 and curr is F of i. In each step I compute next from the old pair first, then shift. That's O(n) time and O(1) space. I'd test n equals 0 and 1, the base cases, n equals 2 and 3, where an off-by-one in the loop shows up, and n equals 30."</p>`,
  followups: [
    { q: "How many calls does the plain recursion make, and why?", a: "C(n) = C(n − 1) + C(n − 2) + 1 with C(0) = C(1) = 1, which solves to 2·F(n + 1) − 1: 2 692 537 calls for n = 30. It grows by a factor of about 1.618 per extra n, so it is exponential, even though there are only n + 1 different subproblems." },
    { q: "What if n could be 10¹⁸ and you needed F(n) modulo 10⁹ + 7?", a: "Use [[F(n + 1), F(n)], [F(n), F(n − 1)]] = [[1, 1], [1, 0]]ⁿ and fast exponentiation by repeated squaring: O(log n) multiplications of 2×2 matrices, with long arithmetic and a modulo after every product." }
  ],
  insight: {
    trigger: "A value defined by a recurrence on the previous one or two values.",
    technique: "Bottom-up iteration that keeps only the values the recurrence still needs.",
    invariant: "After step i, prev = F(i − 1) and curr = F(i).",
    trap: "Plain recursion recomputes subproblems (2·F(n + 1) − 1 calls), and updating prev before it has been used."
  },
  related: ["P0070", "P0746", "P0062"]
};
