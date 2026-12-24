export default {
  id: "P0746",
  source: "LeetCode 746",
  site: "leetcode",
  num: 746,
  title: "Min Cost Climbing Stairs",
  url: "https://leetcode.com/problems/min-cost-climbing-stairs/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["dp-1d"],
  module: "m22",
  seenInGuide: true,

  contract: `<p>A staircase has steps 0 to n − 1, and <code>cost[i]</code> is what you pay when you climb up from step i. You may start on step 0 or step 1 for free. After paying for the step you stand on, you climb one or two steps. The top is just past the last step, position n. Return the least total cost to reach the top.</p>`,
  clarify: [
    { q: "Where exactly is the top?", a: "One position past the last step, at index n. Standing on the last step is not enough: you still pay its cost and climb one more." },
    { q: "Do I pay for the step I start on?", a: "Starting there is free; you pay cost[i] when you climb up from step i, including from the starting step." },
    { q: "Can I start on step 1 without touching step 0?", a: "Yes. Both step 0 and step 1 are free starting points." },
    { q: "Can the costs be zero, and can the total overflow?", a: "Costs are between 0 and 999, so zero is possible. The total is at most 999 · 1000 < 10⁶, far inside an int." }
  ],
  constraints: `<p>2 ≤ n = <code>cost.length</code> ≤ 1000 · 0 ≤ <code>cost[i]</code> ≤ 999</p>`,
  target: `<p>Trying every sequence of climbs means about Fibonacci(n) routes, hopeless for n = 1000. Each position has only two ways in, so a DP over positions is O(n) time, and only the last two values are needed, so O(1) space.</p>`,
  handExample: {
    input: "cost = [2, 5, 3, 1, 4]",
    answer: "6",
    accept: ["6", "six"],
    explain: `<p>Start on step 0 and pay 2 to climb two steps to step 2; pay 3 to climb to step 3; pay 1 to climb two steps to the top at position 5: 2 + 3 + 1 = 6. Starting on step 1 costs 5 at once, and paying for step 4 (cost 4) is never worth it.</p>`
  },
  six: {
    contract: "Steps 0..n−1 with costs; start on step 0 or 1 for free; pay cost[i] to climb 1 or 2 steps from i; least cost to reach position n.",
    constraints: "n ≤ 1000, costs ≤ 999 (total < 10⁶): O(n) DP, O(1) space.",
    example: "[2, 5, 3, 1, 4] → 6 (steps 0, 2, 3, then the top).",
    brute: "Recursion from each step trying both climbs: about Fibonacci(n) calls.",
    bottleneck: "The recursion solves the cheapest way up from the same step again and again; each step's answer depends only on the next two.",
    invariant: "dp[i] = the least cost to stand on step i; dp[i] = min(dp[i − 1] + cost[i − 1], dp[i − 2] + cost[i − 2]) with dp[0] = dp[1] = 0, and two variables hold dp[i − 2] and dp[i − 1]. It breaks if the answer is read at n − 1 or if step 1 is not a free start."
  },
  hints: {
    h1: `<p>Think about the last climb onto some position i. Where could you have been just before it, and what did that climb cost?</p>`,
    h2: `<p>Let dp[i] be the least total cost to stand on position i. You arrive at i from i − 1, paying <code>cost[i − 1]</code>, or from i − 2, paying <code>cost[i − 2]</code>. What are dp[0] and dp[1], and which position is the answer?</p>`,
    idea: `<p><code>dp[0] = dp[1] = 0</code>; for i from 2 to n, <code>dp[i] = min(dp[i − 1] + cost[i − 1], dp[i − 2] + cost[i − 2])</code>; return <code>dp[n]</code>. Each value needs only the previous two, so keep two variables instead of the array.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i] is the least total cost to stand on position i, for i from 0 to n, where position n is the top. "Stand on" means every step you have left has been paid for, but step i itself has not.</p>` },
    { label: "The transition", html: `<p>The last climb onto position i came from i − 1, after paying <code>cost[i − 1]</code>, or from i − 2, after paying <code>cost[i − 2]</code>. So <code>dp[i] = min(dp[i − 1] + cost[i − 1], dp[i − 2] + cost[i − 2])</code>.</p>` },
    { label: "The base cases", html: `<p>dp[0] = 0 and dp[1] = 0, because you may start on either step for free. Both are needed: the transition for i = 2 reads both.</p>` },
    { label: "The evaluation order", html: `<p>dp[i] reads dp[i − 1] and dp[i − 2] only, so compute i = 2, 3, …, n in increasing order.</p>` },
    { label: "Where the answer is", html: `<p>dp[n], the top, which is one position past the last step. dp[n − 1] would be "standing on the last step", which still has to be paid for.</p>` },
    { label: "Reduce the space", html: `<p>Only the last two values are ever read, so keep <code>twoBack</code> (dp[i − 2]) and <code>oneBack</code> (dp[i − 1]). After computing <code>here</code>, shift: <code>twoBack = oneBack</code>, then <code>oneBack = here</code>. The order of the two assignments matters: the other order loses dp[i − 1].</p>` }
  ],
  correctness: `<p><b>Optimal substructure, by induction on i.</b> Claim: after the loop has handled position i, <code>oneBack</code> equals dp(i), the true least cost to stand on position i.</p>
<p><b>Base.</b> Standing on step 0 or step 1 costs nothing, since both are allowed starts, and any route that reaches either one later only adds costs. So dp(0) = dp(1) = 0, the initial values.</p>
<p><b>Step.</b> Take a cheapest route to position i ≥ 2. Its last climb started at i − 1 or i − 2, after paying that step's cost, and the part of the route before that climb is a route to i − 1 or i − 2. Replacing that part by a cheapest route to the same position cannot cost more, so dp(i) is at least the smaller of dp(i − 1) + <code>cost[i − 1]</code> and dp(i − 2) + <code>cost[i − 2]</code>. Both options are real routes, so dp(i) equals that minimum, which is what the loop computes from the two stored values.</p>
<p><b>Answer.</b> The top is position n, so the loop runs up to i = n and returns dp(n).</p>`,
  complexity: `<p><b>Time.</b> One loop of n − 1 iterations, each with two additions and one <code>Math.min</code>: O(n), at most 999 iterations. The plain recursion makes about Fibonacci(n) calls instead.</p>
<p><b>Space.</b> O(1): two ints. The full table would be an <code>int[n + 1]</code>, about 4 KB here; it is worth keeping only when you must print the route.</p>`,
  traceNote: `<p>Read each row as one table cell: <code>dp[i]</code> is the smaller of <code>dp[i − 1] + cost[i − 1]</code> and <code>dp[i − 2] + cost[i − 2]</code>, where dp[i − 2] is the <code>dp[i − 1]</code> column of the row above. The last row, i = 7, is the top.</p>`,
  wrong: [
    {
      id: "w1", label: "Stopping on the last step instead of the top", defect: "off-by-one",
      find: "for (int i = 2; i <= cost.length; i++) {",
      replace: "for (int i = 2; i < cost.length; i++) {",
      why: `<p>The top is position n, one past the last step. With <code>&lt;</code> the loop stops at dp[n − 1], the cost of <i>standing</i> on the last step, before paying for it. For [1, 100] it returns 0 (stand on step 1 for free) instead of 1. Answer question 5 of the method, "where is the answer?", before writing the loop bound.</p>`,
      test: { a: [[1, 100]], e: 1 }
    },
    {
      id: "w2", label: "Forgetting that step 1 is a free start", defect: "contract",
      find: "int twoBack = 0, oneBack = 0;",
      replace: "int twoBack = 0, oneBack = cost[0];",
      why: `<p>Setting dp[1] = <code>cost[0]</code> means every route starts on step 0 and pays for it. For [100, 1] the right route starts on step 1 and pays 1, but this version pays 100 first. Base cases come from the statement: both first steps are starting points.</p>`,
      test: { a: [[100, 1]], e: 1 }
    },
    {
      id: "w3", label: "Always stepping onto the cheaper of the next two steps", defect: "greedy",
      code: "class Solution {\n    public int minCostClimbingStairs(int[] cost) {\n        int n = cost.length;\n        int i = cost[0] <= cost[1] ? 0 : 1, total = 0;    // start on the cheaper of the first two\n        while (true) {\n            total += cost[i];\n            if (i + 2 >= n) return total;                 // one more climb reaches the top\n            i = cost[i + 1] <= cost[i + 2] ? i + 1 : i + 2;   // the cheaper of the next two steps\n        }\n    }\n}\n",
      why: `<p>Looking one move ahead is a greedy, and nothing proves it. For [1, 2, 100, 1] it starts on step 0, takes step 1 because 2 is less than 100, then step 3: 1 + 2 + 1 = 4. Starting on step 1 and jumping to step 3 costs 2 + 1 = 3. A cheap step now can force an expensive one later, which is exactly when the DP, which keeps the best cost for every position, is needed.</p>`,
      test: { a: [[1, 2, 100, 1]], e: 3 }, stress: true
    },
    {
      id: "w4", label: "Plain recursion without memoisation", defect: "too-slow",
      code: "class Solution {\n    public int minCostClimbingStairs(int[] cost) {\n        return Math.min(fromStep(cost, 0), fromStep(cost, 1));\n    }\n\n    private int fromStep(int[] cost, int i) {\n        if (i >= cost.length) return 0;                   // at the top: nothing more to pay\n        return cost[i] + Math.min(fromStep(cost, i + 1), fromStep(cost, i + 2));\n    }\n}\n",
      why: `<p>The recursion is the right recurrence, read from the other end, and it gives the right answer. But <code>fromStep(i)</code> is recomputed every time it is reached, and the number of calls grows like the Fibonacci numbers: hopeless for 1000 steps. Storing each result the first time (memoisation), or filling the values in order (the table), makes it O(n).</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Climbing Stairs (LeetCode 70):</b> count the ways instead of minimising the cost. The same state and order, with a sum in place of the minimum.</p>`,
    `<p><b>Up to k steps at a time:</b> dp[i] is the minimum over the last k positions. That is O(n · k), or O(n) with a monotonic deque that keeps the window minimum.</p>`,
    `<p><b>Frog 1 (AtCoder DP Contest A):</b> the same two ways into each position, but the cost of a jump depends on both ends, |h[i] − h[j]|, so it sits on the edge instead of the step.</p>`,
    `<p><b>House Robber (LeetCode 198):</b> again two ways into each position: take this house and skip the previous one, or skip this house.</p>`
  ],
  explain: `<p>"I used the DP method. The state is dp of i, the least cost to stand on position i, where position n, just past the last step, is the top. To stand on i, my last climb came from i minus one or i minus two, paying that step's cost, so dp of i is the minimum of dp of i minus one plus cost of i minus one, and dp of i minus two plus cost of i minus two. The base cases are dp of zero and dp of one, both zero, because I may start on either step. I fill it from left to right, and the answer is dp of n, not n minus one. Since each value only needs the previous two, I keep two variables, so it's O(n) time and O(1) space. I checked that a greedy, taking the cheaper next step, fails on one, two, a hundred, one. I'd test two steps, a free start on step one, and all zeros."</p>`,
  followups: [
    { q: "How would you also print which steps to pay for?", a: "Keep the full dp array and, for each position, which of the two predecessors gave the minimum. Walk back from position n to 0 or 1 and print the steps in reverse." },
    { q: "Why does the plain recursion get so slow when the DP does not?", a: "The recursion recomputes the cheapest way up from the same step through many different paths; the number of calls grows like Fibonacci(n). The DP computes each of the n + 1 values once." }
  ],
  insight: {
    trigger: "The least total cost to reach the end with moves of one or two positions, each position with a cost.",
    technique: "1-D DP over positions, dp[i] = min of the two ways in, rolled into two variables.",
    invariant: "Before position i is computed, the two variables hold the least costs to stand on i − 2 and i − 1.",
    trap: "Reading the answer at the last step instead of the top, forgetting the free start on step 1, and a greedy that only looks one move ahead."
  },
  related: ["P0070", "P0509", "P0198"]
};
