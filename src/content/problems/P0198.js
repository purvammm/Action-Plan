export default {
  id: "P0198",
  source: "LeetCode 198",
  site: "leetcode",
  num: 198,
  title: "House Robber",
  url: "https://leetcode.com/problems/house-robber/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["dp-1d"],
  module: "m22",
  seenInGuide: true,

  contract: `<p>Houses stand in a row, and <code>nums[i]</code> is the money in house i. You may take the money from any set of houses as long as no two of them are next to each other. Return the largest total you can take.</p>`,
  clarify: [
    { q: "Are only immediate neighbours forbidden?", a: "Yes. Houses i and i + 1 cannot both be taken; houses i and i + 2 can." },
    { q: "Is the street a line or a circle?", a: "A line: the first and last houses are not neighbours. (The circular version is House Robber II.)" },
    { q: "Can a house hold nothing, and can there be only one house?", a: "Amounts are between 0 and 400, so zero is possible, and a street of one house is allowed: the answer is then that house." },
    { q: "Can the total overflow?", a: "No. At most 50 houses can be taken, each with at most 400, so the total is at most 20 000." }
  ],
  constraints: `<p>1 ≤ n = <code>nums.length</code> ≤ 100 · 0 ≤ <code>nums[i]</code> ≤ 400</p>`,
  target: `<p>There are about Fibonacci(n) valid sets of houses, more than 10²⁰ for n = 100, so trying them is hopeless, and so is the plain recursion that explores them. Each house is either taken or not, and that decision depends only on the best answers for the two shorter streets: O(n) time and O(1) space.</p>`,
  handExample: {
    input: "nums = [5, 1, 2, 10, 6, 2]",
    answer: "17",
    accept: ["17", "seventeen"],
    explain: `<p>Take houses 0, 3 and 5: 5 + 10 + 2 = 17. Taking the 6 in house 4 would rule out both the 10 and the last 2. Alternating houses gives 5 + 2 + 6 = 13 or 1 + 10 + 2 = 13, both worse.</p>`
  },
  six: {
    contract: "A row of houses with amounts; take any set with no two adjacent; maximise the total.",
    constraints: "n ≤ 100, amounts ≤ 400 (total ≤ 20 000): O(n) DP, O(1) space.",
    example: "[5, 1, 2, 10, 6, 2] → 17 (houses 0, 3 and 5).",
    brute: "Try every set of houses without neighbours, or recurse: take house i and jump to i + 2, or skip to i + 1. Exponential.",
    bottleneck: "The recursion solves the best total for the same suffix of the street many times; the best total for a prefix depends only on the two shorter prefixes.",
    invariant: "dp[i] = the most from the first i houses; dp[i] = max(dp[i − 1], dp[i − 2] + nums[i − 1]); two variables hold the last two values. It breaks if the shift overwrites the wrong variable first."
  },
  hints: {
    h1: `<p>Look at the last house of the street. Either it is taken or it is not. What does each case leave you to solve?</p>`,
    h2: `<p>Let dp[i] be the most money from the first i houses. If house i − 1 is not taken, the best is dp[i − 1]; if it is taken, house i − 2 is not, so the best is dp[i − 2] + <code>nums[i − 1]</code>.</p>`,
    idea: `<p><code>dp[0] = 0</code>, <code>dp[1] = nums[0]</code>, and <code>dp[i] = max(dp[i − 1], dp[i − 2] + nums[i − 1])</code> for i from 2 to n; the answer is dp[n]. Only the last two values are needed, so roll them in two variables.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i] is the largest total you can take from the first i houses, houses 0 to i − 1, with no two neighbours taken. Defining it on prefixes makes the empty street, dp[0], a natural base case.</p>` },
    { label: "The transition", html: `<p>Decide about house i − 1. Skipping it leaves the first i − 1 houses: dp[i − 1]. Taking it forbids house i − 2 and leaves the first i − 2 houses: dp[i − 2] + <code>nums[i − 1]</code>. So <code>dp[i] = max(dp[i − 1], dp[i − 2] + nums[i − 1])</code>.</p>` },
    { label: "The base cases", html: `<p>dp[0] = 0 (no houses) and dp[1] = <code>nums[0]</code> (one house: take it, since amounts are never negative).</p>` },
    { label: "The evaluation order", html: `<p>dp[i] reads only dp[i − 1] and dp[i − 2], so fill i = 2, 3, …, n from left to right.</p>` },
    { label: "Where the answer is", html: `<p>dp[n]: every house has been considered.</p>` },
    { label: "Reduce the space", html: `<p>Keep <code>twoBack</code> and <code>oneBack</code> for the two most recent values. Starting both at 0 works: the first step computes max(0, 0 + <code>nums[0]</code>) = dp[1]. After each step shift them: <code>twoBack = oneBack</code> first, then <code>oneBack = best</code>.</p>` }
  ],
  correctness: `<p><b>Optimal substructure.</b> Take a best set S for the first i houses. If S does not contain house i − 1, then S is a valid set for the first i − 1 houses, so its total is at most dp(i − 1). If S contains house i − 1, it does not contain house i − 2, so S without house i − 1 is a valid set for the first i − 2 houses, and the total is at most dp(i − 2) + <code>nums[i − 1]</code>. Both options can be achieved by adding nothing, or house i − 1, to a best set for the shorter street, so dp(i) is exactly the larger of the two.</p>
<p><b>Induction.</b> The base values dp(0) = 0 and dp(1) = <code>nums[0]</code> are right. If <code>twoBack</code> and <code>oneBack</code> hold dp(i − 1) and dp(i) when house i is reached, the loop computes dp(i + 1) by the rule above and shifts the pair, so the invariant holds for i + 1. After the last house, <code>oneBack</code> = dp(n), the answer.</p>`,
  complexity: `<p><b>Time.</b> One pass of n iterations with one addition and one <code>Math.max</code> each: O(n), at most 100 iterations. The plain recursion makes about Fibonacci(n) calls.</p>
<p><b>Space.</b> O(1): two ints. A full table would be O(n) and is only needed to list which houses were taken.</p>`,
  traceNote: `<p>Each row compares the two options for house i. At house 2 (amount 3), skipping keeps 10 while robbing gives only 3 + 3 = 6, so the best stays 10; at house 4, robbing gives 10 + 2 = 12, which beats the 11 from skipping.</p>`,
  wrong: [
    {
      id: "w1", label: "Taking every other house", defect: "greedy",
      code: "class Solution {\n    public int rob(int[] nums) {\n        int even = 0, odd = 0;\n        for (int i = 0; i < nums.length; i++) {\n            if (i % 2 == 0) even += nums[i];\n            else odd += nums[i];\n        }\n        return Math.max(even, odd);                       // every other house, from house 0 or from house 1\n    }\n}\n",
      why: `<p>Alternating houses always avoids neighbours, so it feels like the way to take as many houses as possible. But the best set may leave a gap of two. For [2, 1, 1, 2], both alternating sets total 3, while houses 0 and 3 total 4. The DP considers skipping any house, not only every second one.</p>`,
      test: { a: [[2, 1, 1, 2]], e: 4 }, stress: true
    },
    {
      id: "w2", label: "Shifting the two values in the wrong order", defect: "update-order",
      find: "            twoBack = oneBack;\n            oneBack = best;",
      replace: "            oneBack = best;\n            twoBack = oneBack;                            // oneBack has already changed",
      why: `<p>The shift must read <code>oneBack</code> before it is overwritten. In this order both variables end up holding the new value, so the next step adds <code>nums[i]</code> to dp[i] instead of dp[i − 1], which allows two neighbours. For [1, 2] it returns 1 + 2 = 3 instead of 2. Before each assignment, ask which old value it still needs.</p>`,
      test: { a: [[1, 2]], e: 2 }
    },
    {
      id: "w3", label: "Plain recursion without memoisation", defect: "too-slow",
      code: "class Solution {\n    public int rob(int[] nums) {\n        return from(nums, 0);\n    }\n\n    private int from(int[] nums, int i) {                 // the most money from houses i..n-1\n        if (i >= nums.length) return 0;\n        return Math.max(from(nums, i + 1), nums[i] + from(nums, i + 2));\n    }\n}\n",
      why: `<p>The recursion states the right recurrence, from the right-hand end, and it is correct. But <code>from(i)</code> is called once for every way of reaching i, and that number grows like the Fibonacci numbers: more than 10²⁰ calls for 100 houses. Caching each <code>from(i)</code> (memoisation) or filling the table in order makes it O(n).</p>`,
      perf: 1
    },
    {
      id: "w4", label: "A table that assumes at least two houses", defect: "edge-case",
      code: "class Solution {\n    public int rob(int[] nums) {\n        int n = nums.length;\n        int[] dp = new int[n];                            // dp[i]: the most from houses 0..i\n        dp[0] = nums[0];\n        dp[1] = Math.max(nums[0], nums[1]);\n        for (int i = 2; i < n; i++) dp[i] = Math.max(dp[i - 1], dp[i - 2] + nums[i]);\n        return dp[n - 1];\n    }\n}\n",
      why: `<p>This is a correct table indexed by the last house, but its base cases read <code>nums[1]</code>, which does not exist for a street of one house: [5] throws <code>ArrayIndexOutOfBoundsException</code>. Defining the state on prefixes, with dp[0] = 0 for the empty street, removes the special case.</p>`,
      test: { a: [[5]], e: 5 }
    }
  ],
  variations: [
    `<p><b>House Robber II (LeetCode 213):</b> the houses form a circle, so the first and last are neighbours. Run the line version on houses 0..n − 2 and on houses 1..n − 1 and take the larger result.</p>`,
    `<p><b>House Robber III (LeetCode 337):</b> the houses form a binary tree. Each node returns two values, the best with the node taken and the best with it skipped: the same two states, combined over children.</p>`,
    `<p><b>Delete and Earn (LeetCode 740):</b> add up the points for each value, then run House Robber over the values 0, 1, 2, …, because taking a value forbids its two neighbouring values.</p>`,
    `<p><b>Which houses?</b> Keep the full table and walk back from dp[n]: if dp[i] equals dp[i − 1], house i − 1 was skipped; otherwise it was taken and the walk jumps to i − 2.</p>`
  ],
  explain: `<p>"I set it up with the DP method. The state is dp of i, the most money from the first i houses. For the transition I decide about the last of those houses: if I skip it, I get dp of i minus one; if I take it, I can't take the one before, so I get dp of i minus two plus its amount; dp of i is the larger. The base cases are dp of zero equals zero for no houses and dp of one equals the first amount. I fill it left to right, and the answer is dp of n. Each value only uses the previous two, so I keep two variables and shift them carefully, reading the old one before overwriting it. That's O(n) time and O(1) space. A greedy like alternating houses fails on two, one, one, two, where the ends give four. I'd test one house, two houses, and a case where the best set has a gap of two."</p>`,
  followups: [
    { q: "What if the houses stood in a circle?", a: "Then the first and last houses are neighbours, so at most one of them is taken. Solve the line problem without the first house and without the last house, and return the larger answer." },
    { q: "What if some amounts could be negative?", a: "Nothing in the recurrence changes, because skipping is always allowed: dp[i] ≥ dp[i − 1], so a negative house is simply never taken. Only the base case dp[1] becomes max(0, nums[0])." }
  ],
  insight: {
    trigger: "Choose elements of a line to maximise a sum when two neighbours may not both be chosen.",
    technique: "dp[i] = max(dp[i − 1], dp[i − 2] + nums[i − 1]) over prefixes, rolled into two variables.",
    invariant: "Before house i, the two variables hold the best totals for the first i − 1 and the first i houses.",
    trap: "Alternating houses, shifting the two variables in the wrong order, plain recursion, and base cases that assume two houses."
  },
  related: ["P0337", "P0213", "P0746", "P0309"]
};
