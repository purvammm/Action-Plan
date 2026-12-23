export default {
  id: "P0070",
  source: "LeetCode 70",
  site: "leetcode",
  num: 70,
  title: "Climbing Stairs",
  url: "https://leetcode.com/problems/climbing-stairs/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["recursion", "dp-1d"],
  module: "m04",

  contract: `<p>A staircase has <code>n</code> steps. Each move climbs either 1 step or 2 steps. Return how many different sequences of moves end exactly on the top step. Order matters: 1 + 2 and 2 + 1 are two different ways.</p>`,
  clarify: [
    { q: "Do 1 + 2 and 2 + 1 count as different ways?", a: "Yes. We count ordered sequences of moves, not how many of each move size we use." },
    { q: "May the last move overshoot the top?", a: "No. The moves must add up to exactly n." },
    { q: "Can the answer overflow an int?", a: "Not within the limits: for n = 45 it is 1 836 311 903, just below 2³¹ − 1 = 2 147 483 647. At n = 46 an int would overflow." },
    { q: "Can n be 0?", a: "No, n is at least 1, so the smallest inputs to handle are 1 and 2." }
  ],
  constraints: `<p>1 ≤ <code>n</code> ≤ 45</p>`,
  target: `<p>n is tiny, so the danger is the number of calls, not the input size. The plain recursion makes 2·F(n) − 1 calls (F is the Fibonacci sequence), about 2.3·10⁹ for n = 45: far too many. With memoisation each of the n subproblems is solved once, so O(n) time. The answer for n = 45 still fits in an <code>int</code>.</p>`,
  handExample: {
    input: "n = 4",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>The sequences are 1+1+1+1, 1+1+2, 1+2+1, 2+1+1 and 2+2. Grouped by the last move: three end with a 1-step (the ways to climb 3) and two end with a 2-step (the ways to climb 2), and 3 + 2 = 5.</p>`
  },
  six: {
    contract: "Count ordered sequences of 1-steps and 2-steps that add up to exactly n.",
    constraints: "n ≤ 45; ways(45) = 1 836 311 903 fits in an int, but the 2.3·10⁹ calls of the plain recursion do not fit in the time.",
    example: "n = 4 → 5 (1111, 112, 121, 211, 22).",
    brute: "The recursion ways(n) = ways(n − 1) + ways(n − 2) without a memo: 2·F(n) − 1 calls, exponential (about 1.6ⁿ).",
    bottleneck: "The same subproblem is solved again and again: ways(n − 2) is computed inside ways(n − 1) and once more directly. There are only n different subproblems.",
    invariant: "ways(i) returns the number of ways to climb exactly i steps; ways(1) = 1 and ways(2) = 2; memo[i] is either 0 (unknown) or ways(i). Handling only i = 1 breaks it: ways(2) asks for ways(0), which asks for ways(−1)."
  },
  hints: {
    h1: `<p>Think about the <i>last</i> move of any climb to the top. Where was the climber just before it?</p>`,
    h2: `<p>Every climb of i steps ends with a 1-step from step i − 1 or a 2-step from step i − 2, so ways(i) = ways(i − 1) + ways(i − 2). Which inputs are small enough to answer directly, and how many different values of i does the recursion ever ask about?</p>`,
    idea: `<p>Recurse with base cases ways(1) = 1 and ways(2) = 2, and store each answer in an <code>int[] memo</code> the first time it is computed. Every later call for the same i returns the stored value, so each subproblem is solved once.</p>`
  },
  steps: [
    { label: "Say what one call returns", html: `<p>ways(i) is the number of move sequences that climb exactly i steps. One precise sentence like this tells you what every recursive call hands back, so you can use the results without tracing them.</p>` },
    { label: "Answer the smallest inputs", html: `<p>ways(1) = 1 (a single 1-step) and ways(2) = 2 (1 + 1, or 2). The recursive case calls i − 1 and i − 2 only for i ≥ 3, so it never asks for anything below 1.</p>` },
    { label: "Split on the last move", html: `<p>For i ≥ 3, ways(i) = ways(i − 1) + ways(i − 2): the climbs that end with a 1-step and those that end with a 2-step are different, and together they are all of them.</p>` },
    { label: "Remember each answer", html: `<p>Store ways(i) in <code>memo[i]</code> the first time; a later call for the same i returns <code>memo[i]</code> at once. Zero can mean "not computed yet" because every real answer is at least 1.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every i ≥ 1, ways(i) returns the number of move sequences that climb exactly i steps. Proof by strong induction on i.</p>
<p><b>Base cases.</b> For i = 1 the only sequence is one 1-step, and the code returns 1. For i = 2 the sequences are 1 + 1 and 2, and the code returns 2.</p>
<p><b>Inductive step.</b> Let i ≥ 3 and assume the claim for every value from 1 to i − 1. Group the sequences for i by their last move. Those ending with a 1-step are exactly the sequences for i − 1 with that step added; those ending with a 2-step are the sequences for i − 2 with it added. The groups do not overlap and together contain every sequence, so the count is ways(i − 1) + ways(i − 2), which is what the code returns.</p>
<p><b>The memo changes nothing.</b> <code>memo[i]</code> is written only with the value just computed, so it is either 0 or the correct ways(i). Every answer is at least 1, so 0 never hides a real value.</p>
<p><b>Termination.</b> Every call is a base case or calls strictly smaller arguments that are still at least 1, so each chain of calls reaches a base case.</p>`,
  complexity: `<p><b>Time.</b> Each i from 3 to n is computed once; every later call for it is one array read. A computed call makes two calls, so there are at most about 2n calls in total: O(n). Without the memo the number of calls C(i) satisfies C(i) = 1 + C(i − 1) + C(i − 2) with C(1) = C(2) = 1, which gives C(i) = 2·F(i) − 1: exponential, about 2.3·10⁹ calls for n = 45.</p>
<p><b>Space.</b> The memo holds n + 1 ints, O(n). The recursion goes down ways(n) → ways(n − 1) → … → ways(2) before anything returns, so up to n − 1 frames are on the call stack at once: O(n) stack space as well. A loop with two variables needs only O(1).</p>`,
  traceNote: `<p>A row is written when a call returns, so the deepest calls appear first. <code>stack depth</code> counts the ways frames on the call stack at that moment. Look for the second ways(3): it says <code>memo</code>, where the plain recursion would rebuild a whole subtree.</p>`,
  wrong: [
    {
      id: "w1", label: "A missing base case", defect: "recursion",
      find: "        if (i <= 2) {                                // the smallest inputs: ways(1) = 1, ways(2) = 2",
      replace: "        if (i == 1) {                                // only the smallest input",
      why: `<p>ways(2) is now a recursive case, so it asks for ways(1) and ways(0), and ways(0) asks for ways(−1) and ways(−2). Nothing stops the descent below the smallest input. Here the memo array throws at index −1; without the memo the recursion would keep going until <code>StackOverflowError</code>. Always ask: which inputs can the recursive case reach, and is each of them a base case or larger?</p>`,
      test: { a: [2], e: 2 }
    },
    {
      id: "w2", label: "A memo that is written but never read", defect: "too-slow",
      find: "        if (memo[i] != 0) {                          // solved before: reuse it, no second subtree\n            return memo[i];\n        }\n",
      replace: "",
      why: `<p>The answers are stored, but no call ever looks them up, so the recursion tree is the plain exponential one: 2·F(n) − 1 calls, about 2.3·10⁹ for n = 45. A memo only helps if every call checks it before doing any work.</p>`,
      perf: 1
    },
    {
      id: "w3", label: "A loop that stops one step early", defect: "off-by-one",
      code: "class Solution {\n    public int climbStairs(int n) {\n        int prev = 1, cur = 1;                     // ways(0) and ways(1)\n        for (int i = 2; i < n; i++) {              // stops one step early\n            int next = prev + cur;\n            prev = cur;\n            cur = next;\n        }\n        return cur;\n    }\n}\n",
      why: `<p>The bottom-up version is fine in O(1) space, but the loop must run for every i from 2 to n inclusive: after the iteration for i, <code>cur</code> holds ways(i). With <code>i &lt; n</code> it returns ways(n − 1), and n = 1 only passes by luck. Say what each variable holds after an iteration, then check the last iteration.</p>`,
      test: { a: [2], e: 2 }, stress: true
    }
  ],
  variations: [
    `<p><b>Min Cost Climbing Stairs (LeetCode 746):</b> the same split on the last move, but each step has a cost and you take the minimum of the two options instead of their sum.</p>`,
    `<p><b>N-th Tribonacci Number (LeetCode 1137):</b> three earlier values instead of two; the memo and the loop grow in the same way.</p>`,
    `<p><b>Step sizes from a set S:</b> ways(i) = Σ ways(i − s) over s in S, with ways(0) = 1 and ways of a negative number = 0. With S = {1, 2} this is the problem above.</p>`,
    `<p><b>Fibonacci Number (LeetCode 509):</b> ways(n) = F(n + 1), so this problem is Fibonacci with the base cases shifted by one.</p>`
  ],
  explain: `<p>"I first asked what the last move of a climb can be: a single step from i minus one, or a double step from i minus two. Those two groups don't overlap and they cover every climb, so ways of i is ways of i minus one plus ways of i minus two. The smallest inputs are one, with one way, and two, with two ways, and I checked that the recursive case never asks for anything below one. Written naively, that recursion is exponential, more than two billion calls for n equal to 45, because the same subproblems keep coming back. There are only n different subproblems, so I store each answer in an int array the first time I compute it. That makes it O(n) time, O(n) for the memo and O(n) stack depth. The answer for 45 still fits in an int. I'd test n equal to 1, 2 and 45, and if you want O(1) space I can turn it into a loop with two variables."</p>`,
  followups: [
    { q: "Can you do it in O(1) space?", a: "Yes. Build bottom-up with two variables holding ways(i − 2) and ways(i − 1), and slide them forward for i = 3 to n. That removes both the memo and the recursion stack." },
    { q: "What changes if a move can also be 3 steps?", a: "The recursion gains a term: ways(i) = ways(i − 1) + ways(i − 2) + ways(i − 3), with base cases for 1, 2 and 3 (or ways(0) = 1 and 0 for negative i). The memo and the O(n) cost stay the same." }
  ],
  insight: {
    trigger: "Count the ways to reach n when every move is one of a few fixed sizes.",
    technique: "Split on the last move, recurse, and memoise the n subproblems.",
    invariant: "ways(i) returns the count for exactly i steps; memo[i] is 0 or that count.",
    trap: "A base case for 1 but not for 2 sends the recursion below zero; a memo that is never read stays exponential."
  },
  related: ["P0746", "P0509", "P0198"]
};
