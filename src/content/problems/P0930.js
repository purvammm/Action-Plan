export default {
  id: "P0930",
  source: "LeetCode 930",
  site: "leetcode",
  num: 930,
  title: "Binary Subarrays With Sum",
  url: "https://leetcode.com/problems/binary-subarrays-with-sum/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["sliding-window", "prefix-sums"],
  module: "m06",

  contract: `<p>You get an array <code>nums</code> of 0s and 1s and an integer <code>goal</code>. Return the number of non-empty contiguous subarrays whose sum is exactly <code>goal</code>. Subarrays at different positions count separately, even if they hold the same values.</p>`,
  clarify: [
    { q: "Can goal be 0?", a: "Yes. Then the answer counts the subarrays made only of zeros, and any \"at most goal − 1\" step must handle a limit of −1." },
    { q: "Do overlapping subarrays count separately?", a: "Yes. Every pair of start and end indices is its own subarray." },
    { q: "Can goal be larger than the number of ones?", a: "Yes, goal can be as large as n; then no subarray reaches it and the answer is 0." },
    { q: "Can the count overflow an int?", a: "No. There are at most n(n + 1)/2 = 450 015 000 subarrays for n = 3·10⁴, below 2³¹ − 1." }
  ],
  constraints: `<p>1 ≤ n ≤ 3·10⁴ · every <code>nums[i]</code> is 0 or 1 · 0 ≤ <code>goal</code> ≤ n</p>`,
  target: `<p>All subarrays with a running sum is n(n + 1)/2 ≈ 4.5·10⁸ steps for n = 3·10⁴: it may scrape through, with no margin. Two sliding-window passes are O(n) with O(1) space; a prefix-sum count is O(n) with O(n) space.</p>`,
  handExample: {
    input: "nums = [1, 0, 1], goal = 1",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>The subarrays with sum 1 are [1] at index 0, [1, 0] from 0 to 1, [0, 1] from 1 to 2, and [1] at index 2. The whole array sums to 2 and [0] sums to 0.</p>`
  },
  six: {
    contract: "Count the non-empty contiguous subarrays of a 0/1 array whose sum is exactly goal.",
    constraints: "n ≤ 3·10⁴ and goal ≤ n; the count fits in an int; aim for O(n).",
    example: "[1, 0, 1], goal 1 → 4.",
    brute: "Every start with a running sum: O(n²) ≈ 4.5·10⁸ steps, O(1) space.",
    bottleneck: "A window that keeps its sum equal to goal counts one subarray per end, but zeros give an end several valid starts. \"Sum at most k\" has a range of valid starts for each end, so a window can count it.",
    invariant: "In atMost(limit), after shrinking, every start in [left, right] gives a sum ≤ limit and no earlier start does, so right − left + 1 subarrays end at right. Exactly goal = atMost(goal) − atMost(goal − 1)."
  },
  hints: {
    h1: `<p>A window that keeps its sum equal to <code>goal</code> misses subarrays when there are zeros. Is there a nearby question, about sums that are <i>at most</i> some value, that a window can answer?</p>`,
    h2: `<p>Let <code>atMost(k)</code> be the number of subarrays with sum ≤ k. With values 0 and 1, the valid starts for each end form a range <code>[left, right]</code>. How do you get "exactly goal" from two calls of <code>atMost</code>?</p>`,
    idea: `<p>The answer is <code>atMost(goal) − atMost(goal − 1)</code>. Inside <code>atMost(k)</code>: for each <code>right</code>, add <code>nums[right]</code>, shrink while the sum exceeds k, then add <code>right − left + 1</code>. Return 0 straight away when k &lt; 0.</p>`
  },
  steps: [
    { label: "Turn \"exactly\" into \"at most\"", html: `<p>Every subarray with sum ≤ goal has sum = goal or sum ≤ goal − 1, so the count for "exactly goal" is <code>atMost(goal) − atMost(goal − 1)</code>.</p>` },
    { label: "Count \"at most k\" with a window", html: `<p>For each <code>right</code>, add <code>nums[right]</code> to <code>sum</code>, then remove elements from the left while <code>sum &gt; k</code>. With non-negative values, the window is now the longest one ending at <code>right</code> with sum ≤ k.</p>` },
    { label: "Count every start, not every window", html: `<p>Every start from <code>left</code> to <code>right</code> gives a subarray with sum ≤ k that ends at <code>right</code>, so add <code>right − left + 1</code>, not 1.</p>` },
    { label: "Guard the negative limit", html: `<p>For <code>goal = 0</code> the second call is <code>atMost(−1)</code>. No subarray has a negative sum, so return 0 at once; otherwise the shrink loop would keep removing elements past <code>right</code> looking for a sum below 0.</p>` }
  ],
  correctness: `<p><b>atMost(k) is correct.</b> For a fixed end, the sum of <code>nums[i..right]</code> can only grow as i moves left, because no value is negative. So the starts with sum ≤ k form a range [L(right), right], possibly empty.</p>
<p><b>Invariant.</b> After the inner loop for <code>right</code>, <code>left</code> = L(right) and <code>count</code> is the number of subarrays with sum ≤ k that end at or before <code>right</code>.</p>
<p><b>Initialisation.</b> Before the first end, <code>left = 0</code> and <code>count = 0</code>.</p>
<p><b>Maintenance.</b> Adding <code>nums[right]</code> cannot make a start before L(right − 1) valid, so L(right) ≥ L(right − 1), and moving <code>left</code> forward while the sum is too large stops exactly at L(right). For k ≥ 0 it stops at the latest when the window is empty, whose sum 0 is at most k. Adding <code>right − left + 1</code> counts exactly the valid subarrays ending at <code>right</code>.</p>
<p><b>Exactly goal.</b> Each subarray is counted once in <code>atMost(goal)</code> if its sum is at most goal, and once in <code>atMost(goal − 1)</code> if its sum is at most goal − 1. The difference counts exactly the subarrays with sum goal. For goal = 0, <code>atMost(−1)</code> is 0, which the guard returns directly.</p>`,
  complexity: `<p><b>Time:</b> two passes. In each, <code>right</code> moves n times and <code>left</code> at most n times, so each pass is O(n), and the whole method is O(n).</p>
<p><b>Space:</b> a few <code>int</code> variables, O(1). The prefix-sum alternative needs a count of each prefix sum, O(n) space.</p>`,
  traceNote: `<p>The first rows are <code>atMost(2)</code>, the rest <code>atMost(1)</code>. In every row <b>count</b> grows by the window's length, because each start inside the window gives a valid subarray ending at <code>right</code>. The answer is the difference of the two final counts.</p>`,
  wrong: [
    {
      id: "w1", label: "No guard for a negative limit", defect: "edge-case",
      find: "        if (limit < 0) return 0;                       // no subarray of 0s and 1s has a negative sum\n",
      replace: "",
      why: `<p>With goal = 0 the method calls <code>atMost(−1)</code>. Without the guard, <code>sum &gt; limit</code> is true even for the empty window, so <code>left</code> runs past <code>right</code> and off the end of the array. No subarray has a negative sum, so the count is simply 0.</p>`,
      test: { a: [[1], 0], e: 0 }
    },
    {
      id: "w2", label: "A window that keeps the sum exactly at goal", defect: "wrong-technique",
      code: "class Solution {\n    public int numSubarraysWithSum(int[] nums, int goal) {\n        int left = 0, sum = 0, count = 0;\n        for (int right = 0; right < nums.length; right++) {\n            sum += nums[right];\n            while (left <= right && sum > goal) sum -= nums[left++];\n            if (left <= right && sum == goal) count++;        // one subarray per end\n        }\n        return count;\n    }\n}\n",
      why: `<p>An exact-sum window counts at most one subarray per end index. Zeros let several starts give the same sum, like zeros on both sides of a one, and all but one of them are missed. This is the same failure as a window on an array with negative numbers (LeetCode 560): the window does not describe every valid start.</p>`,
      test: { a: [[0, 0], 0], e: 3 }, stress: true
    },
    {
      id: "w3", label: "Counting one start too few", defect: "off-by-one",
      find: "count += right - left + 1;                 // the valid subarrays that end at right",
      replace: "count += right - left;",
      why: `<p>The window <code>[left, right]</code> holds right − left + 1 starts, including <code>right</code> itself. Without the +1 the one-element subarray at each end is never counted. The errors partly cancel in the subtraction, so some inputs still give the right answer.</p>`,
      test: { a: [[0], 0], e: 1 }
    }
  ],
  variations: [
    `<p><b>Subarrays with K Different Integers (LeetCode 992):</b> "exactly K distinct values" is atMost(K) − atMost(K − 1), with a count map and a distinct counter inside the window.</p>`,
    `<p><b>Count Number of Nice Subarrays (LeetCode 1248):</b> map odd numbers to 1 and even numbers to 0, and it becomes this problem.</p>`,
    `<p><b>Prefix sums with a count array:</b> the prefix sums of a 0/1 array lie between 0 and n, so an <code>int[n + 1]</code> of prefix counts replaces the HashMap of LeetCode 560: add <code>count[prefix − goal]</code>, then increment <code>count[prefix]</code>.</p>`,
    `<p><b>Negative values allowed:</b> the valid starts for an end are no longer a range, so atMost cannot be counted with a window. Use the prefix-sum map instead.</p>`
  ],
  explain: `<p>"I first checked whether a plain window works for exactly goal, and it doesn't: with zeros, one end can have several valid starts, and a window that keeps the sum equal to goal counts only one of them. But 'at most k' does work: with zeros and ones, for each end the starts whose sum is at most k form a range from left to right, so I add right minus left plus one for every end. Exactly goal is then at most goal minus at most goal minus one. When goal is zero, at most minus one has to return zero, so I guard that case. Each pass is a sliding window in which both pointers only move forward, so it's O(n) time and O(1) space, and the count is at most about 4.5·10⁸, which fits in an int. I'd test all zeros with goal zero, a goal above the number of ones, a single element, and zeros on both sides of a one."</p>`,
  followups: [
    { q: "How would you solve it with prefix sums instead?", a: "Keep counts of the prefix sums seen so far, starting with one empty prefix. At each index add count[prefix − goal] (if that index is valid) before recording the current prefix. The prefix sums of a 0/1 array lie in [0, n], so an int[n + 1] works in place of a HashMap. O(n) time, O(n) space." },
    { q: "Why does atMost need non-negative values?", a: "The range argument needs the sum of nums[i..right] to grow as i moves left. With negative values a start further left can have a smaller sum, so the valid starts no longer form one range, and shrinking the window can skip valid starts." }
  ],
  insight: {
    trigger: "Count subarrays with exactly K of something, where every element adds a non-negative amount.",
    technique: "exactly(K) = atMost(K) − atMost(K − 1), each counted by a sliding window.",
    invariant: "In atMost, every start in [left, right] is valid after shrinking, so each end adds right − left + 1.",
    trap: "An exact-sum window misses subarrays around zeros; atMost(−1) must be 0; adding right − left drops one subarray per end."
  },
  related: ["P0992", "P1248", "P0560", "P0713"]
};
