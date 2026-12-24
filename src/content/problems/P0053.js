export default {
  id: "P0053",
  source: "LeetCode 53",
  site: "leetcode",
  num: 53,
  title: "Maximum Subarray",
  url: "https://leetcode.com/problems/maximum-subarray/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["dp-1d", "prefix-sums"],
  module: "m22",

  contract: `<p>Given an integer array <code>nums</code>, which may contain negative numbers, return the largest sum of a contiguous, non-empty subarray. Only the sum is returned, not the subarray.</p>`,
  clarify: [
    { q: "Is the empty subarray allowed, with sum 0?", a: "No. The subarray has at least one element, so an all-negative array has a negative answer: its largest element." },
    { q: "Must the subarray be contiguous?", a: "Yes. Picking any elements you like would just be the sum of the positive ones." },
    { q: "Can the sum overflow an int?", a: "No. At most 10⁵ elements of absolute value at most 10⁴ give sums within ±10⁹, inside the int range." },
    { q: "Do you need the indices as well?", a: "Not here, only the sum. Tracking where the current run starts gives them if asked." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁴ ≤ <code>nums[i]</code> ≤ 10⁴</p>`,
  target: `<p>Every start and end with a running sum is O(n²) = 5·10⁹ steps for n = 10⁵, far too slow. The target is O(n): one pass, with one DP value carried from each index to the next.</p>`,
  handExample: {
    input: "nums = [2, -3, 4, -1, 2, -5, 1]",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>The best subarray is [4, −1, 2]: the −1 is worth keeping because the 2 after it pays it back. Extending further to the left adds −3 + 2 = −1, and extending to the right adds −5, so both make it worse.</p>`
  },
  six: {
    contract: "The largest sum of a contiguous, non-empty subarray; values may be negative.",
    constraints: "n ≤ 10⁵, |values| ≤ 10⁴ (sums within ±10⁹): O(n).",
    example: "[2, −3, 4, −1, 2, −5, 1] → 5 ([4, −1, 2]).",
    brute: "Every start i and end j with a running sum: O(n²).",
    bottleneck: "For each end the brute force retries every start, but the best subarray ending at i only depends on the best one ending at i − 1.",
    invariant: "dp[i] = the largest sum of a subarray ending exactly at i = max(nums[i], dp[i − 1] + nums[i]); the answer is the maximum dp[i]. It breaks if the best starts at 0 (all-negative arrays) or if only the last dp value is returned."
  },
  hints: {
    h1: `<p>The best subarray ends somewhere. Fix the end at index i: what is the best subarray that ends exactly there, and how is it related to the best one ending at i − 1?</p>`,
    h2: `<p>Let dp[i] be the largest sum of a subarray that ends exactly at i. Such a subarray is either <code>nums[i]</code> alone or a subarray ending at i − 1 with <code>nums[i]</code> added, and the best of the latter uses dp[i − 1].</p>`,
    idea: `<p><code>dp[0] = nums[0]</code>; <code>dp[i] = max(nums[i], dp[i − 1] + nums[i])</code>; the answer is the largest dp[i]. Only dp[i − 1] is read, so keep one variable for it and one for the best: Kadane's algorithm.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i] is the largest sum of a subarray that ends exactly at index i. Fixing the end is the trick: "the best subarray anywhere" has no simple recurrence, but "the best one ending here" does.</p>` },
    { label: "The transition", html: `<p>A subarray ending at i is either <code>[nums[i]]</code> alone or a subarray ending at i − 1 extended by <code>nums[i]</code>, and among the extensions the best is dp[i − 1] + <code>nums[i]</code>. So <code>dp[i] = max(nums[i], dp[i − 1] + nums[i])</code>: start fresh exactly when dp[i − 1] is negative.</p>` },
    { label: "The base case", html: `<p>dp[0] = <code>nums[0]</code>: the only subarray that ends at index 0. Do not start from 0, which would stand for the empty subarray.</p>` },
    { label: "The evaluation order", html: `<p>dp[i] reads only dp[i − 1], so go from left to right.</p>` },
    { label: "Where the answer is", html: `<p>The maximum of dp[i] over all i, because the best subarray can end anywhere. dp[n − 1] alone is only the best subarray that ends at the last index.</p>` },
    { label: "Reduce the space", html: `<p>Keep <code>endingHere</code> for dp[i − 1] and <code>best</code> for the maximum so far, both starting at <code>nums[0]</code>, and update them in that order at every index. This two-variable version is Kadane's algorithm.</p>` }
  ],
  correctness: `<p><b>The recurrence.</b> Every subarray ending at i ≥ 1 is either <code>nums[i]</code> alone or <code>nums[j..i]</code> for some j &lt; i, whose sum is <code>nums[i]</code> plus the sum of <code>nums[j..i − 1]</code>, a subarray ending at i − 1. The largest such sum is <code>nums[i]</code> + dp(i − 1), so dp(i) = max(<code>nums[i]</code>, dp(i − 1) + <code>nums[i]</code>). This is optimal substructure: the best subarray ending at i contains, apart from its last element, the best subarray ending at i − 1, or nothing.</p>
<p><b>Invariant.</b> Before index i, <code>endingHere</code> = dp(i − 1) and <code>best</code> = the largest of dp(0), …, dp(i − 1). It holds before i = 1, where both are <code>nums[0]</code> = dp(0), and each iteration computes dp(i) by the recurrence and folds it into <code>best</code>.</p>
<p><b>Termination.</b> Every non-empty subarray ends at some index i, and its sum is at most dp(i). After the loop <code>best</code> is the largest dp(i), which is therefore the largest subarray sum, and it is achieved by the best subarray ending at the index where it occurs.</p>`,
  complexity: `<p><b>Time.</b> One pass of n − 1 iterations with an addition and two <code>Math.max</code> calls each: O(n), about 10⁵ steps. The brute force needs about n²/2 = 5·10⁹.</p>
<p><b>Space.</b> O(1): two ints instead of the dp array. Sums stay within ±10⁹, so no long is needed.</p>`,
  traceNote: `<p>Each row compares "start fresh" with "extend". At i = 2 the fresh start 5 beats extending the negative −1, so the run restarts at 5. At i = 6 the run before it is exactly 0, after the −6, so extending and starting fresh give the same 3, and <code>best</code> keeps the 6 found at i = 4.</p>`,
  wrong: [
    {
      id: "w1", label: "Starting from zero, as if the empty subarray counted", defect: "edge-case",
      code: "class Solution {\n    public int maxSubArray(int[] nums) {\n        int endingHere = 0, best = 0;                      // the empty subarray as a start\n        for (int x : nums) {\n            endingHere = Math.max(0, endingHere + x);      // drop a negative running sum\n            best = Math.max(best, endingHere);\n        }\n        return best;\n    }\n}\n",
      why: `<p>This is a common way to write Kadane's algorithm, and it is right whenever some element is non-negative. But starting at 0 means the empty subarray, with sum 0, is always a candidate. For [−3, −1, −2] it returns 0, while the best non-empty subarray is [−1]. Base the DP on dp[0] = <code>nums[0]</code> and the problem's "non-empty" rule is built in.</p>`,
      test: { a: [[-3, -1, -2]], e: -1 }, stress: true
    },
    {
      id: "w2", label: "Returning the value for the last index", defect: "invariant",
      find: "        return best;                                        // the best subarray may end anywhere",
      replace: "        return endingHere;                                  // dp[n - 1] only",
      why: `<p><code>endingHere</code> is dp at the last index, the best subarray that <i>ends</i> there. For [5, −10] that is −5, but the best subarray is [5], which ends earlier. The state was defined by its end point, so the answer is the maximum over all end points, which is why <code>best</code> exists.</p>`,
      test: { a: [[5, -10]], e: 5 }
    },
    {
      id: "w3", label: "Never including a negative number", defect: "greedy",
      code: "class Solution {\n    public int maxSubArray(int[] nums) {\n        int best = Integer.MIN_VALUE, run = 0;\n        for (int x : nums) {\n            if (x < 0) {                                  // a negative number only makes sums smaller\n                best = Math.max(best, x);\n                run = 0;\n            } else {\n                run += x;\n                best = Math.max(best, run);\n            }\n        }\n        return best;\n    }\n}\n",
      why: `<p>"A negative number only lowers the sum" is true for the number alone, but it can join two good runs. For [5, −1, 5], this version sees two runs of 5, while the whole array sums to 9. The DP decides at each index whether the run so far is worth keeping, by its sign, not by the sign of the newest element.</p>`,
      test: { a: [[5, -1, 5]], e: 9 }
    },
    {
      id: "w4", label: "Trying every start and end", defect: "too-slow",
      code: "class Solution {\n    public int maxSubArray(int[] nums) {\n        int best = Integer.MIN_VALUE;\n        for (int i = 0; i < nums.length; i++) {\n            int sum = 0;\n            for (int j = i; j < nums.length; j++) {        // every subarray starting at i\n                sum += nums[j];\n                best = Math.max(best, sum);\n            }\n        }\n        return best;\n    }\n}\n",
      why: `<p>With a running sum this brute force is O(n²) instead of O(n³), and it is correct. For n = 10⁵ it still needs about 5·10⁹ additions. The DP notices that the inner loop for start i repeats the work of every earlier start, and keeps only the best subarray ending at each index.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Maximum Product Subarray (LeetCode 152):</b> a negative factor turns the smallest product into the largest, so keep two states, the largest and the smallest product ending at i.</p>`,
    `<p><b>Maximum Sum Circular Subarray (LeetCode 918):</b> the best wrapping subarray is the total minus the smallest non-wrapping one; take the larger of that and Kadane's answer, unless every value is negative.</p>`,
    `<p><b>Best Time to Buy and Sell Stock (LeetCode 121):</b> the same idea on prefix sums: the best gain ending today is today's price minus the lowest price so far.</p>`,
    `<p><b>Returning the subarray:</b> remember the index where the current run started; when <code>best</code> improves, record that start and the current index.</p>`
  ],
  explain: `<p>"I defined the state by where the subarray ends: dp of i is the largest sum of a subarray ending exactly at i. That subarray is either the element alone or the best one ending at i minus one, extended, so dp of i is the max of nums of i and dp of i minus one plus nums of i. In words: if the run so far is negative, drop it and start fresh. The base case is dp of zero equals nums of zero, not zero, because the subarray can't be empty. The answer is the maximum over all dp values, since the best subarray can end anywhere. Each step only reads the previous value, so I keep two variables, the run and the best, which is Kadane's algorithm: O(n) time and O(1) space, and the sums fit in an int. I'd test all negatives, a single element, a negative in the middle of the best run, and a best run that ends before the last index."</p>`,
  followups: [
    { q: "How would you return the start and end indices?", a: "Keep start, the index where the current run began: set it to i whenever the run restarts at nums[i]. Whenever best improves, save start and i." },
    { q: "Is there a divide-and-conquer solution?", a: "Yes: the best subarray lies in the left half, in the right half, or crosses the middle, and the crossing one is the best suffix of the left plus the best prefix of the right. That is O(n log n), slower than Kadane but a common follow-up." }
  ],
  insight: {
    trigger: "The largest sum of a contiguous subarray when values can be negative.",
    technique: "DP on the end index, dp[i] = max(nums[i], dp[i − 1] + nums[i]), answer the maximum dp[i]; rolled into two variables it is Kadane's algorithm.",
    invariant: "endingHere is the best sum of a subarray ending at the current index; best is the maximum over all indices so far.",
    trap: "Starting at 0 (wrong for all-negative arrays), returning the last dp value, skipping negative numbers, and the O(n²) scan."
  },
  related: ["P0121", "P0152", "P0918", "P0560"]
};
