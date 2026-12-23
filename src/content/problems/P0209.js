export default {
  id: "P0209",
  source: "LeetCode 209",
  site: "leetcode",
  num: 209,
  title: "Minimum Size Subarray Sum",
  url: "https://leetcode.com/problems/minimum-size-subarray-sum/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["sliding-window", "prefix-sums"],
  module: "m06",
  seenInGuide: true,

  contract: `<p>You get a positive integer <code>target</code> and an array <code>nums</code> of positive integers. Return the length of the shortest contiguous, non-empty subarray whose sum is <b>at least</b> <code>target</code>. If no subarray reaches the target, return 0.</p>`,
  clarify: [
    { q: "Does the sum have to equal the target, or reach it?", a: "Reach it: any sum at or above the target counts." },
    { q: "What if no subarray reaches the target?", a: "Return 0, not a sentinel such as Integer.MAX_VALUE." },
    { q: "Are all values positive?", a: "Yes, every value is at least 1. That is what makes a sliding window correct: adding an element always raises the sum and removing one always lowers it." },
    { q: "Can the sum overflow an int?", a: "No. The whole array sums to at most 10⁵ · 10⁴ = 10⁹, below 2³¹ − 1." }
  ],
  constraints: `<p>1 ≤ <code>target</code> ≤ 10⁹ · 1 ≤ n ≤ 10⁵ · 1 ≤ <code>nums[i]</code> ≤ 10⁴</p>`,
  target: `<p>Extending from every start costs O(n²), about 5·10⁹ additions for n = 10⁵ when no short window exists: too slow. A sliding window is O(n). The follow-up asks for an O(n log n) method as well, which prefix sums with binary search provide.</p>`,
  handExample: {
    input: "target = 6, nums = [3, 1, 2, 4, 1]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>[2, 4] sums to exactly 6 with two elements. No single element reaches 6, and [3, 1, 2] also sums to 6 but needs three elements.</p>`
  },
  six: {
    contract: "Length of the shortest contiguous subarray with sum ≥ target, or 0 if none; all values are positive.",
    constraints: "n ≤ 10⁵ and values ≤ 10⁴, so every sum fits in an int; aim for O(n).",
    example: "target 6, [3, 1, 2, 4, 1] → 2 ([2, 4]).",
    brute: "From every start, add elements until the sum reaches the target: O(n²) time when no short window exists, O(1) space.",
    bottleneck: "When the start moves right, the end never needs to move back: with positive values, a window that was too small stays too small with a later start.",
    invariant: "sum = nums[left..right], and every start before left has had its shortest valid window recorded. It breaks if the loop tests sum > target or shrinks only once."
  },
  hints: {
    h1: `<p>All values are positive. If <code>nums[i..j]</code> already reaches the target, is there any reason to look at <code>nums[i..j + 1]</code>?</p>`,
    h2: `<p>Keep a window <code>[left, right]</code> and its sum. After adding <code>nums[right]</code>, while the sum is at least the target, record the length and drop <code>nums[left]</code>. When is a start finished for good?</p>`,
    idea: `<p>For each <code>right</code>: <code>sum += nums[right]</code>; while <code>sum ≥ target</code>, set <code>best = min(best, right − left + 1)</code> and <code>sum −= nums[left++]</code>. Return <code>best</code>, or 0 if it was never set. Each index enters and leaves the window once.</p>`
  },
  steps: [
    { label: "Set up the window", html: `<p>Start with <code>left = 0</code>, <code>sum = 0</code> and <code>best = Integer.MAX_VALUE</code>, a value no real length can have, meaning "no valid window yet".</p>` },
    { label: "Expand", html: `<p>For each <code>right</code>, add <code>nums[right]</code> to <code>sum</code>.</p>` },
    { label: "Record and shrink while valid", html: `<p>While <code>sum ≥ target</code>, the window is valid: record <code>right − left + 1</code>, then remove <code>nums[left]</code> and move <code>left</code> up to look for a shorter one. Use <code>while</code>: one large value can make several shorter windows valid at once.</p>` },
    { label: "Map 'none' to 0", html: `<p>If <code>best</code> is still <code>Integer.MAX_VALUE</code>, no window reached the target and the answer is 0.</p>` }
  ],
  correctness: `<p>For a start i, let e(i) be the first end with <code>nums[i..e(i)]</code> summing to at least the target, if there is one. Because every value is positive, [i, e(i)] is the shortest valid window that starts at i.</p>
<p><b>Invariant.</b> At the top of each outer iteration, <code>sum</code> is the sum of <code>nums[left..right − 1]</code>, that window is below the target, and every start i &lt; <code>left</code> has had e(i) − i + 1 recorded.</p>
<p><b>Initialisation.</b> The window is empty with sum 0, below every target, and no start has been passed.</p>
<p><b>Maintenance.</b> After adding <code>nums[right]</code>, if the window is valid then <code>right = e(left)</code>, because the window without <code>nums[right]</code> was below the target. The loop records exactly e(left) − left + 1 and removes <code>left</code>. The new window without <code>nums[right]</code> is a part of a window that was below the target, so it is below the target too; if the window is still valid, <code>right</code> is again the first valid end for the new <code>left</code>. The loop stops when the window is below the target, which restores the invariant.</p>
<p><b>Termination.</b> Every start that has a valid window is removed exactly at its first valid end and recorded there; starts with no valid window are never recorded. So <code>best</code> is the minimum over all starts, which is the answer, or it stays at the sentinel and the method returns 0.</p>`,
  complexity: `<p><b>Time:</b> <code>right</code> moves n times and <code>left</code> at most n times, because it never moves back. One inner loop can run many steps, but all of them together run at most n times: O(n) amortised.</p>
<p><b>Space:</b> three <code>int</code> variables, O(1). The O(n log n) alternative needs an <code>int[n + 1]</code> array of prefix sums.</p>`,
  traceNote: `<p>One row per step of the right edge, after shrinking. The window shown is always below the target: each time it reached the target, its length was recorded before the left edge moved. When the 4 arrives, two elements leave in the same step.</p>`,
  wrong: [
    {
      id: "w1", label: "Missing sums that equal the target", defect: "off-by-one",
      find: "while (sum >= target) {", replace: "while (sum > target) {",
      why: `<p>The contract says <i>at least</i> the target. With <code>&gt;</code>, a window whose sum is exactly the target is never recorded, so the answer is too long, or 0 when only exact matches exist.</p>`,
      test: { a: [1, [1]], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Shrinking only once", defect: "invariant",
      find: "while (sum >= target) {", replace: "if (sum >= target) {",
      why: `<p>After one large element arrives, several shorter windows can be valid at once. With <code>if</code>, the window drops a single element per step, so some starts leave the window long after their shortest valid window and those lengths are never recorded.</p>`,
      test: { a: [3, [1, 1, 3]], e: 1 }
    },
    {
      id: "w3", label: "Returning the sentinel", defect: "edge-case",
      find: "return best == Integer.MAX_VALUE ? 0 : best;              // no window reaches the target",
      replace: "return best;",
      why: `<p><code>Integer.MAX_VALUE</code> only means "no valid window found yet" inside the method. The contract asks for 0 when no subarray reaches the target, so the sentinel must be translated before returning.</p>`,
      test: { a: [5, [1, 1]], e: 0 }
    },
    {
      id: "w4", label: "Restarting from every start", defect: "too-slow",
      code: "class Solution {\n    public int minSubArrayLen(int target, int[] nums) {\n        int best = Integer.MAX_VALUE;\n        for (int i = 0; i < nums.length; i++) {\n            int sum = 0;\n            for (int j = i; j < nums.length; j++) {\n                sum += nums[j];\n                if (sum >= target) { best = Math.min(best, j - i + 1); break; }\n            }\n        }\n        return best == Integer.MAX_VALUE ? 0 : best;\n    }\n}\n",
      why: `<p>Correct, and fast when short windows exist, because of the <code>break</code>. When no window reaches the target, every start scans to the end of the array: about 5·10⁹ additions for n = 10⁵.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Prefix sums with binary search (the follow-up):</b> with positive values the prefix sums are strictly increasing, so for each start i, binary-search the first j with <code>P[j] ≥ P[i] + target</code>. O(n log n) time and O(n) space.</p>`,
    `<p><b>Negative values allowed (Shortest Subarray with Sum at Least K, LeetCode 862):</b> removing a negative value raises the sum, so the window no longer works. Use prefix sums with a monotonic deque instead.</p>`,
    `<p><b>Subarray Product Less Than K (LeetCode 713):</b> a counting window over positive values: after shrinking, every start from <code>left</code> to <code>right</code> is valid, so add <code>right − left + 1</code>.</p>`,
    `<p><b>Minimum Operations to Reduce X to Zero (LeetCode 1658):</b> a window again, once you look at the part of the array that is kept instead of the part removed.</p>`
  ],
  explain: `<p>"I checked the values first: all positive. That matters because it makes the window sum behave: adding an element only increases it and removing one only decreases it. So I keep a window and its sum. I add the element on the right; while the sum is at least the target, the window is valid, so I record its length and drop the leftmost element to look for a shorter one. A start leaves the window exactly when its shortest valid window has been found, so nothing is missed. Both edges only move forward, so it's O(n) time and O(1) space. I keep best at Integer.MAX_VALUE until a window is found and return 0 if it never changes. I'd test one element equal to the target, a sum exactly equal to the target, no valid window at all, and a large element that lets the window shrink several steps at once."</p>`,
  followups: [
    { q: "Can you give an O(n log n) solution as well?", a: "Build prefix sums P with P[0] = 0. Because the values are positive, P is strictly increasing, so for each start i binary-search the first j with P[j] ≥ P[i] + target; that window has length j − i. O(n log n) time, O(n) space." },
    { q: "What if the array could contain negative numbers?", a: "The window breaks, because dropping a negative value raises the sum. Use prefix sums and a deque of indices whose prefix sums increase; pop from the front while the current prefix minus the front reaches the target (LeetCode 862), O(n)." }
  ],
  insight: {
    trigger: "Shortest subarray whose sum reaches a target, with all values positive.",
    technique: "A variable window: expand, then while valid record the length and shrink.",
    invariant: "Each start leaves the window exactly when its shortest valid window has been recorded.",
    trap: "Testing sum > target, shrinking only once, and returning the sentinel instead of 0."
  },
  related: ["P0862", "P0713", "P1658", "P0003"]
};
