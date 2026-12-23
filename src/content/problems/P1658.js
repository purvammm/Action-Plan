export default {
  id: "P1658",
  source: "LeetCode 1658",
  site: "leetcode",
  num: 1658,
  title: "Minimum Operations to Reduce X to Zero",
  url: "https://leetcode.com/problems/minimum-operations-to-reduce-x-to-zero/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["sliding-window", "prefix-sums"],
  module: "m06",
  seenInGuide: true,

  contract: `<p>You get an array <code>nums</code> of positive integers and an integer <code>x</code>. One operation removes either the first or the last element of the current array and subtracts its value from x. Return the smallest number of operations that brings x to exactly 0, or −1 if no sequence of operations does.</p>`,
  clarify: [
    { q: "May I mix removals from the two ends?", a: "Yes, in any order. Whatever the order, the removed elements are a prefix and a suffix of the original array." },
    { q: "Must x reach exactly 0?", a: "Yes. Every value is positive, so once x goes below 0 it can never come back to 0." },
    { q: "What if x equals the sum of the whole array?", a: "Remove everything: the answer is n." },
    { q: "What if x is larger than the total?", a: "No removal can reach it, so return −1." },
    { q: "Can the sums overflow an int?", a: "No. The array sums to at most 10⁵ · 10⁴ = 10⁹ and x ≤ 10⁹, so total − x lies between −10⁹ and 10⁹." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ <code>nums[i]</code> ≤ 10⁴ · 1 ≤ x ≤ 10⁹</p>`,
  target: `<p>Trying every split into a removed prefix and a removed suffix is O(n²), about 5·10⁹ pairs for n = 10⁵: too slow. A HashMap of suffix sums gives O(n) expected time with O(n) space; a sliding window over the part that is kept gives O(n) time with O(1) space.</p>`,
  handExample: {
    input: "nums = [1, 4, 1, 1, 3], x = 5",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>Removing 1 and then 4 from the left gives 5 in two operations. Removing 3, 1 and 1 from the right also gives 5, but needs three. No end element is 5 on its own.</p>`
  },
  six: {
    contract: "Remove elements only from the two ends so that the removed values sum to exactly x, using as few removals as possible; −1 if impossible.",
    constraints: "n ≤ 10⁵ with positive values and every sum ≤ 10⁹, so int is safe; aim for O(n).",
    example: "[1, 4, 1, 1, 3], x = 5 → 2 (remove 1 and 4 from the left).",
    brute: "Try every number a of left removals with every number b of right removals, using running prefix and suffix sums: O(n²).",
    bottleneck: "The removed part is a prefix plus a suffix, which no single scan handles. What is kept is one contiguous block with sum total − x, and the fewest removals means the longest such block.",
    invariant: "For the kept block: after shrinking, nums[left..right] is the longest window ending at right with sum ≤ total − x. It breaks if total − x < 0 is not handled first, or if the loop also shrinks when the sum equals the target."
  },
  hints: {
    h1: `<p>Whatever you remove is always a prefix and a suffix of the array. Describe what is left over instead.</p>`,
    h2: `<p>What is left is one contiguous block, and its sum must be <code>total − x</code>. Fewer removals means a longer block. All values are positive: which technique finds the longest subarray with an exact sum?</p>`,
    idea: `<p>Let <code>target = total − x</code>, and return −1 if it is negative. Slide a window: add <code>nums[right]</code>, shrink while the sum is above the target, and whenever the sum equals the target record the window's length. The answer is n minus the longest length, or −1 if no window matched. When the target is 0 the empty window matches and the answer is n.</p>`
  },
  steps: [
    { label: "Look at what is kept", html: `<p>Removing a elements from the left and b from the right keeps the block <code>nums[a..n − b)</code>. The removed values sum to x exactly when the kept block sums to <code>total − x</code>, and the number of operations is n minus the block's length.</p>` },
    { label: "Handle the impossible case first", html: `<p>If <code>target = total − x</code> is negative, x is more than everything in the array: return −1. This also keeps the window loop safe, because the empty window has sum 0 and would still be "too large" for a negative target.</p>` },
    { label: "Find the longest block with sum target", html: `<p>Add <code>nums[right]</code>; while <code>sum &gt; target</code>, remove <code>nums[left]</code>. If <code>sum == target</code>, the window is a candidate block: keep the longest. Shrink only while the sum is <i>above</i> the target, so a matching window is measured before anything leaves.</p>` },
    { label: "Turn the block into operations", html: `<p>Return <code>n − longest</code>, or −1 if no window ever matched. With <code>target == 0</code> the window shrinks to empty, which matches with length 0, giving n.</p>` }
  ],
  correctness: `<p><b>The reframing.</b> Any sequence of operations removes a prefix of length a and a suffix of length b with a + b ≤ n, and every such pair can be done in some order. The removed values sum to x exactly when the kept block <code>nums[a..n − b)</code> sums to <code>total − x</code>. The number of operations is a + b = n − (block length), so the minimum comes from the longest block with that sum. The block may be empty, which only works when the target is 0.</p>
<p><b>The window.</b> For a fixed end, the sum of <code>nums[i..right]</code> strictly decreases as i moves right, because every value is positive. Invariant: after the inner loop, <code>left</code> is the smallest start with <code>sum(nums[left..right]) ≤ target</code>. It holds initially, and it is maintained because adding <code>nums[right]</code> cannot make an earlier start fit again, so moving <code>left</code> forward from its previous value until the sum fits finds the new smallest start. For a target of 0 or more the loop stops at the latest at the empty window. Since the sums are strictly decreasing in the start, the only start whose window sums to exactly the target is this <code>left</code>, so checking <code>sum == target</code> once per end finds every block with that sum.</p>
<p><b>Termination.</b> After the last end, <code>longest</code> is the length of the longest block with sum <code>total − x</code>, or −1 if there is none, and the return value follows from the reframing.</p>`,
  complexity: `<p><b>Time:</b> one pass for the total, then a window pass where <code>right</code> moves n times and <code>left</code> at most n times: O(n).</p>
<p><b>Space:</b> a few <code>int</code> variables, O(1). The HashMap version, which stores suffix sums with their lengths, needs O(n) extra space and boxed keys.</p>`,
  traceNote: `<p>Each row is one step of the right edge, after shrinking. Rows whose sum equals the target are candidate kept blocks; the answer removes everything outside the longest of them.</p>`,
  wrong: [
    {
      id: "w1", label: "Taking the larger end", defect: "greedy",
      code: "class Solution {\n    public int minOperations(int[] nums, int x) {\n        int lo = 0, hi = nums.length - 1, ops = 0;\n        while (x > 0 && lo <= hi) {\n            int take;\n            if (nums[lo] >= nums[hi] && nums[lo] <= x) take = nums[lo++];\n            else if (nums[hi] <= x) take = nums[hi--];\n            else if (nums[lo] <= x) take = nums[lo++];\n            else break;\n            x -= take;\n            ops++;\n        }\n        return x == 0 ? ops : -1;\n    }\n}\n",
      why: `<p>Taking the larger end looks like it saves operations, but no exchange argument supports it: an early large value can rule out the only combination that hits x exactly. An exact total needs every prefix-and-suffix pair to be considered, which is what the kept-block view does.</p>`,
      test: { a: [[1, 3, 2], 4], e: 2 }
    },
    {
      id: "w2", label: "No check for x above the total", defect: "edge-case",
      find: "        if (target < 0) return -1;                       // even removing everything is not enough\n",
      replace: "",
      why: `<p>When x is more than the total, the target is negative. Even the empty window has sum 0, which is above a negative target, so the shrink loop moves <code>left</code> past <code>right</code> and off the end of the array.</p>`,
      test: { a: [[1, 1], 3], e: -1 }
    },
    {
      id: "w3", label: "Shrinking a window that already matches", defect: "off-by-one",
      find: "while (sum > target) sum -= nums[left++];", replace: "while (sum >= target) sum -= nums[left++];",
      why: `<p>With <code>&gt;=</code> a window whose sum equals the target loses its first element before it is measured, so exact matches are never recorded. The loop must stop as soon as the sum is at most the target.</p>`,
      test: { a: [[1, 2], 1], e: 1 }, stress: true
    },
    {
      id: "w4", label: "Trying every split of prefix and suffix", defect: "too-slow",
      code: "class Solution {\n    public int minOperations(int[] nums, int x) {\n        int n = nums.length, best = -1, prefix = 0;\n        for (int a = 0; a <= n; a++) {                      // a elements from the left\n            if (a > 0) prefix += nums[a - 1];\n            if (prefix > x) break;\n            int suffix = 0;\n            for (int b = 0; a + b <= n; b++) {              // and b from the right\n                if (b > 0) suffix += nums[n - b];\n                if (prefix + suffix == x && (best == -1 || a + b < best)) best = a + b;\n                if (prefix + suffix >= x) break;\n            }\n        }\n        return best;\n    }\n}\n",
      why: `<p>Correct, and the breaks help when x is small. When x is close to the total, almost every pair (a, b) has to be checked: about 5·10⁹ for n = 10⁵.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Maximum Points You Can Obtain from Cards (LeetCode 1423):</b> take exactly k cards from the ends to maximise their sum. The kept block has the fixed length n − k, so a fixed window that minimises its sum answers it.</p>`,
    `<p><b>Negative values allowed:</b> the reframing still holds, but the window does not, because the sums are no longer monotone. Find the longest subarray with sum total − x with a HashMap from each prefix sum to its <i>first</i> index.</p>`,
    `<p><b>Prefix and suffix sums with a map:</b> store each suffix sum with its length in a HashMap, then for each prefix length a look up x − prefix(a). O(n) expected time and O(n) space, and it does not need the kept-block idea.</p>`,
    `<p><b>Minimum Size Subarray Sum (LeetCode 209):</b> the same positive-values window, used to find the shortest block instead of the longest.</p>`
  ],
  explain: `<p>"I noticed that whatever order I remove things in, the removed elements are a prefix plus a suffix. That shape is awkward, so I look at what is kept instead: one contiguous block whose sum is the total minus x. The fewest removals means the longest kept block. If the total minus x is negative it's impossible, so I return −1 first. Otherwise all the values are positive, so a sliding window finds the longest subarray with exactly that sum: I extend on the right, shrink while the sum is too big, and record the length whenever it matches. The answer is n minus the longest block; if the target is zero, the empty block gives n. That's O(n) time and O(1) space, and all sums stay under 10⁹. I'd test x equal to the total, x above the total, a single element, and an array where taking the larger end fails, like 1, 3, 2 with x equal to 4."</p>`,
  followups: [
    { q: "Why does greedily taking the larger end fail?", a: "A large value taken now can block the only exact combination later. In [1, 3, 2] with x = 4, taking 2 first leaves 2 to collect from 1 and 3, which is impossible, while taking 1 and 3 from the left works. An exact total needs all prefix-and-suffix pairs considered." },
    { q: "What if the array could contain negative numbers?", a: "Keep the reframing but replace the window: scan prefix sums, store the first index of each prefix sum in a HashMap, and at each index look up prefix − (total − x) to get the longest block ending there. O(n) expected time and O(n) space." }
  ],
  insight: {
    trigger: "Remove from both ends to hit an exact total with the fewest removals.",
    technique: "Look at what is kept: the longest subarray with sum total − x, found with a sliding window because the values are positive.",
    invariant: "After shrinking, the window is the longest one ending at right with sum ≤ total − x.",
    trap: "Greedy choices between the two ends, forgetting that total − x can be negative, and shrinking when the sum already equals the target."
  },
  related: ["P1423", "P0209", "P0560", "P0862"]
};
