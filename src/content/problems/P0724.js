export default {
  id: "P0724",
  source: "LeetCode 724",
  site: "leetcode",
  num: 724,
  title: "Find Pivot Index",
  url: "https://leetcode.com/problems/find-pivot-index/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["prefix-sums"],
  module: "m01",

  contract: `<p>You get an integer array <code>nums</code>. An index <code>i</code> is a <b>pivot</b> when the sum of the elements strictly to its left equals the sum of the elements strictly to its right; <code>nums[i]</code> itself belongs to neither side. An empty side sums to 0, so index 0 is a pivot when everything after it sums to 0, and the last index is a pivot when everything before it sums to 0. Return the leftmost pivot index, or −1 if no index qualifies.</p>`,
  clarify: [
    { q: "Does nums[i] count on either side?", a: "No. Both sums exclude the element at the pivot itself." },
    { q: "What is the left sum at index 0?", a: "0, because the left side is empty. The same holds for the right side of the last index, so both ends can be pivots." },
    { q: "If several indices qualify, which one do I return?", a: "The leftmost. For [0, 0] both indices are pivots, and the answer is 0." },
    { q: "Can values be negative, and can a sum overflow?", a: "Values lie in [−1000, 1000], so with n ≤ 10⁴ every sum stays within ±10⁷ and fits in an int. Negative values mean the left sum does not grow steadily, so you cannot stop early or binary search for the pivot." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁴ · −1000 ≤ <code>nums[i]</code> ≤ 1000</p>`,
  target: `<p>Recomputing both sides for every index costs about n² = 10⁸ additions at n = 10⁴. At this size that still passes, so the judge does not force anything better, but each step repeats almost all of the previous step's work. O(n) with the total and one running sum is the target, and it needs only O(1) extra space. Every sum fits in an <code>int</code>.</p>`,
  handExample: {
    input: "nums = [1, 6, 2, 4, 3]",
    answer: "2",
    accept: ["2", "index 2"],
    explain: `<p>At index 2 the left side is 1 + 6 = 7 and the right side is 4 + 3 = 7. Indices 0 and 1 fail first: index 0 has 0 on the left and 15 on the right, and index 1 has 1 on the left and 9 on the right.</p>`
  },
  six: {
    contract: "Return the leftmost index whose strictly-left sum equals its strictly-right sum (an empty side sums to 0), or −1.",
    constraints: "n ≤ 10⁴ and |nums[i]| ≤ 1000, so every sum fits in an int (at most 10⁷ in size); aim for O(n).",
    example: "[1, 6, 2, 4, 3] → 2, because 1 + 6 = 7 = 4 + 3.",
    brute: "For each index, add up both sides from scratch: O(n²) time, about 10⁸ additions at n = 10⁴, and O(1) space.",
    bottleneck: "Neighbouring indices share almost all of their sums. With the total and a running left sum, the right side is total − left − nums[i], found in O(1).",
    invariant: "At the top of iteration i, left is the sum of nums[0..i). It breaks if nums[i] is added to left before the comparison."
  },
  hints: {
    h1: `<p>When you move from index <code>i</code> to <code>i + 1</code>, how do the left sum and the right sum change? Do you really need to add anything up again?</p>`,
    h2: `<p>Compute the total once. While scanning, keep <code>left</code> = the sum of <code>nums[0..i)</code>. The right side is then <code>total − left − nums[i]</code>, with no inner loop.</p>`,
    idea: `<p>Two passes. The first adds up the total. The second compares <code>left</code> with <code>total − left − nums[i]</code> at each index, returns the first match, and adds <code>nums[i]</code> to <code>left</code> only after the comparison. If no index matches, return −1.</p>`
  },
  steps: [
    { label: "Add up the whole array", html: `<p>One loop computes <code>total</code>. With n ≤ 10⁴ and values within ±1000 it stays within ±10⁷, so an <code>int</code> is safe.</p>` },
    { label: "Keep the left side running", html: `<p>Start with <code>left = 0</code>: before index 0 nothing is on the left. The loop keeps <code>left</code> equal to the sum of <code>nums[0..i)</code> at the top of every iteration.</p>` },
    { label: "Derive the right side and compare", html: `<p>The total splits into three parts: left, <code>nums[i]</code> and right. So <code>right = total − left − nums[i]</code>. If <code>left == right</code>, return <code>i</code>; scanning from the left makes the first match the leftmost pivot.</p>` },
    { label: "Move nums[i] to the left side", html: `<p>Only after the comparison add <code>nums[i]</code> to <code>left</code>, ready for index <code>i + 1</code>. If the loop finishes without a match, return −1.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of iteration <code>i</code>, <code>left</code> equals <code>nums[0] + … + nums[i − 1]</code>, and no index <code>j &lt; i</code> is a pivot.</p>
<p><b>Initialisation.</b> At <code>i = 0</code>, <code>left = 0</code> is the empty sum and there are no earlier indices.</p>
<p><b>Maintenance.</b> The whole array is the left part, <code>nums[i]</code> and the right part, so <code>total − left − nums[i]</code> is exactly the sum of <code>nums[i + 1..n)</code>. The test <code>left == right</code> is therefore exactly the pivot condition at <code>i</code>. If it holds, <code>i</code> is a pivot, and by the invariant no earlier index is, so returning <code>i</code> returns the leftmost pivot. If it fails, <code>i</code> is not a pivot, and adding <code>nums[i]</code> makes <code>left</code> the sum of <code>nums[0..i + 1)</code>, so the invariant holds for <code>i + 1</code>.</p>
<p><b>Termination.</b> If the loop ends without returning, the invariant at <code>i = n</code> says no index is a pivot, so −1 is correct.</p>`,
  complexity: `<p><b>Time.</b> The first loop does n additions. The second runs at most n times, and each iteration does one subtraction, one comparison and one addition. That is about 3n simple operations, O(n). No collection is used, so there are no hidden costs.</p>
<p><b>Space.</b> Three <code>int</code> variables, O(1). A full prefix-sum array would give the same time with O(n) extra space; it pays off only when many questions are asked about the same array.</p>
<p><b>The brute force</b> does i additions on the left and n − 1 − i on the right for each index: n(n − 1) in total, about 10⁸ for n = 10⁴.</p>`,
  traceNote: `<p>In every row, <code>left + nums[i] + right</code> equals the total, 16. The loop stops at the first row where <code>left</code> equals <code>right</code>, so index 4 is never examined.</p>`,
  wrong: [
    {
      id: "w1", label: "Adding nums[i] to the left side too early", defect: "update-order",
      find: "            int right = total - left - nums[i];      // everything strictly after i\n            if (left == right) return i;             // the first match is the leftmost pivot\n            left += nums[i];                         // only now does nums[i] join the left side\n",
      replace: "            left += nums[i];                         // added before the comparison\n            int right = total - left - nums[i];\n            if (left == right) return i;\n",
      why: `<p>The invariant says <code>left</code> covers <code>nums[0..i)</code> when index <code>i</code> is tested. Updating it first puts <code>nums[i]</code> on the left and then subtracts it a second time from the right. With one element, <code>[5]</code>, the correct sides are 0 and 0, so the answer is 0; this version compares 5 with −5 and returns −1. The one-element case from the edge-case checklist is enough to expose it.</p>`,
      test: { a: [[5]], e: 0 }, stress: true
    },
    {
      id: "w2", label: "Remembering the last pivot instead of the first", defect: "contract",
      find: "        int left = 0;\n        for (int i = 0; i < nums.length; i++) {\n            int right = total - left - nums[i];      // everything strictly after i\n            if (left == right) return i;             // the first match is the leftmost pivot\n            left += nums[i];                         // only now does nums[i] join the left side\n        }\n        return -1;\n",
      replace: "        int left = 0, pivot = -1;\n        for (int i = 0; i < nums.length; i++) {\n            int right = total - left - nums[i];\n            if (left == right) pivot = i;            // keeps scanning: a later pivot overwrites\n            left += nums[i];\n        }\n        return pivot;\n",
      why: `<p>The sums are right, but the contract asks for the <i>leftmost</i> pivot. Storing every match and returning at the end gives the rightmost one whenever several exist. On <code>[0, 0]</code> both indices are pivots, so the answer is 0, but this version returns 1. All-zero input is on the checklist for exactly this reason.</p>`,
      test: { a: [[0, 0]], e: 0 }
    },
    {
      id: "w3", label: "Skipping the first and last index", defect: "edge-case",
      find: "        int left = 0;\n        for (int i = 0; i < nums.length; i++) {\n            int right = total - left - nums[i];      // everything strictly after i\n            if (left == right) return i;             // the first match is the leftmost pivot\n            left += nums[i];                         // only now does nums[i] join the left side\n        }\n        return -1;\n",
      replace: "        int left = nums[0];                          // assumes index 0 cannot be a pivot\n        for (int i = 1; i < nums.length - 1; i++) {    // both ends skipped\n            int right = total - left - nums[i];\n            if (left == right) return i;\n            left += nums[i];\n        }\n        return -1;\n",
      why: `<p>It is tempting to think an end cannot be a pivot because one side has no elements. But an empty side sums to 0, and the other side can sum to 0 too. On <code>[7, 0]</code>, index 0 has 0 on the left and 0 on the right, so the answer is 0; this loop never looks at index 0 or index 1 and returns −1.</p>`,
      test: { a: [[7, 0]], e: 0 }
    }
  ],
  variations: [
    `<p><b>Find the Middle Index in Array (LeetCode 1991).</b> The same contract under another name; the same O(n) pass solves it.</p>`,
    `<p><b>Range Sum Query - Immutable (LeetCode 303).</b> When many range sums are asked about one array, store the prefix array <code>P</code> with <code>P[0] = 0</code> once; each query is then <code>P[r + 1] − P[l]</code> in O(1).</p>`,
    `<p><b>Product of Array Except Self (LeetCode 238).</b> The same "everything left of i, everything right of i" split with products. Division is not allowed, so keep a running product from the left and another from the right.</p>`,
    `<p><b>Subarray Sum Equals K (LeetCode 560).</b> When you count ranges with a given sum instead of splitting at one index, prefix sums are paired with a hash map of earlier prefixes.</p>`
  ],
  explain: `<p>"A pivot is an index where everything strictly to its left adds up to the same as everything strictly to its right, and I need the leftmost one, or minus one. First I checked the edges: an empty side sums to zero, so the first and last index can both be pivots. Values are at most a thousand in size and n is at most ten thousand, so every sum fits in an int. The brute force recomputes both sides at each index, which is O(n squared). The repeated work is the summing, so I compute the total once and keep a running left sum. At index i the right side is total minus left minus nums of i. If left equals right I return i; otherwise I add nums of i to left and move on. The invariant is that left is the sum of everything before i at the top of each iteration, which is why the update has to come after the comparison. That's O(n) time and O(1) space. Before running it I'd write expected outputs for one element, a pivot at each end, no pivot, all zeros, where the answer must be zero, and negative values; then I'd stress test it against the brute force on small random arrays."</p>`,
  followups: [
    { q: "Which tests would you write before running your code?", a: "One element (answer 0), a pivot at index 0 and at the last index, no pivot (−1), all zeros (every index qualifies, so the answer must be 0), and negative values. Then a stress test against the O(n²) brute force on small random arrays with values in [−2, 2], where pivots are common." },
    { q: "What if you had to answer \"is i a pivot?\" for many different i?", a: "Build the prefix array P once in O(n). Then each query is O(1): the left sum is P[i] and the right sum is P[n] − P[i + 1]." }
  ],
  insight: {
    trigger: "Compare the sum on one side of an index with the sum on the other side.",
    technique: "Add up the total once, then keep a running left sum; the right side is total − left − nums[i].",
    invariant: "At the top of iteration i, left equals the sum of nums[0..i).",
    trap: "Adding nums[i] to left before the comparison, or skipping index 0 and the last index."
  },
  related: ["P0560", "P0238", "P0525"]
};
