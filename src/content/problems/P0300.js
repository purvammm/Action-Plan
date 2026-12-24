export default {
  id: "P0300",
  source: "LeetCode 300",
  site: "leetcode",
  num: 300,
  title: "Longest Increasing Subsequence",
  url: "https://leetcode.com/problems/longest-increasing-subsequence/",
  difficulty: "Medium",
  tier: 2,
  minutes: 35,
  patterns: ["lis", "binary-search", "dp-1d"],
  module: "m22",

  contract: `<p>Given an integer array <code>nums</code>, return the length of its longest strictly increasing subsequence. A subsequence keeps the original order but may skip elements, so it need not be contiguous. Strictly increasing means every element is larger than the one before it: equal values do not count.</p>`,
  clarify: [
    { q: "Does the subsequence have to be contiguous?", a: "No. Any elements may be skipped as long as the order is kept. The contiguous version is a much easier problem with a one-pass answer." },
    { q: "Strictly increasing, or non-decreasing?", a: "Strictly. [2, 2] has answer 1. This one word decides between a lower bound and an upper bound in the fast method." },
    { q: "Do you want the length or the subsequence itself?", a: "Only the length. Reconstructing one longest subsequence needs an extra parent array, a common follow-up." },
    { q: "Can the array be empty, and can values be negative?", a: "It has between 1 and 2500 elements, from −10⁴ to 10⁴, so negatives are possible and the answer is at least 1." }
  ],
  constraints: `<p>1 ≤ n = <code>nums.length</code> ≤ 2500 · −10⁴ ≤ <code>nums[i]</code> ≤ 10⁴</p>`,
  target: `<p>There are 2ⁿ subsequences, hopeless even for n = 60. For n ≤ 2500, an O(n²) DP is about 3.1·10⁶ comparisons and passes easily; interviewers then ask for O(n log n), which the "smallest tails" method gives with about 2500 × 12 comparisons. The answer is at most 2500, so ints are enough everywhere.</p>`,
  handExample: {
    input: "nums = [5, 2, 8, 6, 3, 6, 9, 7]",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>2, 3, 6, 9 (indices 1, 4, 5, 6) is strictly increasing and has length 4; 2, 3, 6, 7 works too. A fifth element would need a value between existing ones in the right place, and none exists: the two 6s cannot both be used.</p>`
  },
  six: {
    contract: "The length of the longest strictly increasing subsequence (order kept, elements may be skipped).",
    constraints: "n ≤ 2500, values ±10⁴: O(n²) DP passes (3·10⁶ steps); O(n log n) with tails is the follow-up.",
    example: "[5, 2, 8, 6, 3, 6, 9, 7] → 4 (2, 3, 6, 9).",
    brute: "Try every subsequence (2ⁿ), or recurse with take or skip and the last taken value: exponential.",
    bottleneck: "The best subsequence ending at an element depends only on that element and the best ones ending earlier; and for each length only the smallest possible tail matters.",
    invariant: "tails[0..len) is strictly increasing and tails[k] is the smallest tail of an increasing subsequence of length k + 1; each x replaces the first tail ≥ x. It breaks with the upper bound (first tail > x), which lets equal values extend."
  },
  hints: {
    h1: `<p>Fix where a subsequence ends. If you knew the best length for every subsequence that ends at an earlier index, how long could the best one ending at index i be?</p>`,
    h2: `<p>dp[i], the longest increasing subsequence that ends exactly at index i, is 1 + the largest dp[j] over j &lt; i with <code>nums[j] &lt; nums[i]</code>. For the faster method, keep for each length only the smallest value that can end a subsequence of that length; that list is always sorted.</p>`,
    idea: `<p>Keep <code>tails</code>, where <code>tails[k]</code> is the smallest tail of any increasing subsequence of length k + 1 seen so far. For each x, binary-search the first position whose tail is <code>≥ x</code> (the lower bound), write x there, and grow <code>len</code> if the position was <code>len</code>. Return <code>len</code>.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i] is the length of the longest strictly increasing subsequence that <i>ends exactly at</i> index i. Pinning down the last element is what makes a transition possible: the element before it must be smaller and must come earlier.</p>` },
    { label: "The transition", html: `<p>The element before <code>nums[i]</code> in such a subsequence is some <code>nums[j]</code> with j &lt; i and <code>nums[j] &lt; nums[i]</code>, and the part ending at j can be any subsequence ending there, so take the best: <code>dp[i] = 1 + max dp[j]</code> over those j, or 1 if there is none. That is O(n) per index and O(n²) in total.</p>` },
    { label: "The base cases, the order and where the answer is", html: `<p>Every element alone is a subsequence, so each dp[i] starts at 1. dp[i] reads only smaller indices, so fill i = 0, 1, …, n − 1. The answer is the <b>maximum</b> of all dp[i], because the longest subsequence may end anywhere; dp[n − 1] only covers the ones that end at the last element.</p>` },
    { label: "Faster: keep the smallest tail for each length", html: `<p>Among all increasing subsequences of the same length, the one with the smallest last value is the most useful, because it can be extended by the most future elements. So keep <code>tails[k]</code>, the smallest tail of an increasing subsequence of length k + 1. For each new x, find the first k with <code>tails[k] ≥ x</code>: x extends the subsequence of length k (whose tail is below x) and gives length k + 1 a tail no larger than before, so write x into <code>tails[k]</code>. If no such k exists, x extends the longest one and <code>len</code> grows.</p>` },
    { label: "Why tails stays sorted, and why the lower bound", html: `<p><b>Sorted.</b> Take an increasing subsequence of length k + 2 that ends in <code>tails[k + 1]</code>. Its first k + 1 elements end in a value below <code>tails[k + 1]</code>, so the smallest tail for length k + 1 is below it too: <code>tails[k] &lt; tails[k + 1]</code>. The update keeps this: x goes to the first position p with <code>tails[p] ≥ x</code>, so <code>tails[p − 1] &lt; x ≤ tails[p] &lt; tails[p + 1]</code>, and the order survives. Because the array is sorted, the position can be found by binary search.</p>
<p><b>Lower bound.</b> When x equals some <code>tails[p]</code>, it must land on p, which changes nothing. The upper bound (first tail <i>greater</i> than x) would place it at p + 1, as if x could follow an equal value: for [2, 2] it returns 2.</p>` },
    { label: "Space and reconstructing the subsequence", html: `<p>Both methods need O(n) memory, dp or tails; neither can roll into a few variables, because a new element may extend a subsequence of any length. To print one longest subsequence, record for each index i the index of the element before it: in the O(n²) DP, the j that gave the maximum; in the tails method, the index currently stored at position p − 1 when x lands at p (keep a parallel array of indices). Walk the parent links back from the end of the longest one. Note that <code>tails</code> itself is usually <i>not</i> a subsequence of the array.</p>` }
  ],
  correctness: `<p><b>The O(n²) DP, by optimal substructure.</b> In a longest increasing subsequence ending at i, remove <code>nums[i]</code>: what remains is empty or an increasing subsequence ending at some j &lt; i with <code>nums[j] &lt; nums[i]</code>, and replacing it by the longest one ending at j keeps the whole thing valid. So dp[i] = 1 + max dp[j] over those j (or 1), and induction on i proves every dp[i]. Every increasing subsequence ends somewhere, so the answer is the maximum dp[i].</p>
<p><b>The tails method, by an invariant.</b> After a prefix of the array has been processed, <code>len</code> is the LIS length of the prefix and, for k &lt; len, <code>tails[k]</code> is the smallest tail of an increasing subsequence of length k + 1 within it. <i>Initialisation:</i> the empty prefix has len = 0. <i>Maintenance:</i> let p be the number of tails below x, which is the lower-bound position because tails is sorted (shown in the steps). A new subsequence ending in x can have length at most p + 1, since it needs a predecessor subsequence with tail below x, and length p + 1 is achieved by extending the one ending in <code>tails[p − 1]</code>. For length p + 1 the new smallest tail is min(old <code>tails[p]</code>, x) = x. Shorter lengths gain nothing, since their tails are already below x, and longer lengths cannot end in x. So writing x at p, and growing len when p = len, restores the invariant. <i>Termination:</i> after the last element, len is the answer.</p>`,
  complexity: `<p><b>Tails method.</b> Each of the n elements does one binary search over at most n positions, about log₂ 2500 ≈ 12 steps, and one array write: O(n log n) time. <code>tails</code> is one <code>int[n]</code>: O(n) space, about 10 KB.</p>
<p><b>O(n²) DP.</b> For each i it scans all j &lt; i: n(n − 1)/2 ≈ 3.1·10⁶ comparisons for n = 2500, well within limits, plus one <code>int[n]</code>. Reaching for <code>Arrays.binarySearch</code> instead of the hand-written loop is possible, but with duplicates it returns <i>any</i> matching index, and a miss comes back as −(insertion point) − 1, so the hand-written lower bound is clearer.</p>`,
  traceNote: `<p>Watch row 4, where the second 1 lands on position 0 and changes nothing, and row 7, where 2 replaces 4: <code>tails</code> becomes [1, 2, 5, 9], which is not a subsequence of the array (the 2 comes after the 5), but it still holds the smallest tail for each length. The length only grows when x lands at position <code>len</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Upper bound instead of lower bound", defect: "off-by-one",
      find: "if (tails[mid] < x) lo = mid + 1;",
      replace: "if (tails[mid] <= x) lo = mid + 1;",
      why: `<p>With <code>&lt;=</code> the search finds the first tail <i>greater</i> than x, the upper bound. When x equals a tail, it lands one place further, as if x could follow a value equal to itself. For [2, 2] the second 2 is appended and the method returns 2, but a strictly increasing subsequence cannot repeat a value. That loop is right for the longest <i>non-decreasing</i> subsequence; for strictly increasing, an equal tail must be replaced, not extended.</p>`,
      test: { a: [[2, 2]], e: 1 }, stress: true
    },
    {
      id: "w2", label: "The longest increasing run instead of a subsequence", defect: "contract",
      code: "class Solution {\n    public int lengthOfLIS(int[] nums) {\n        int best = 1, run = 1;\n        for (int i = 1; i < nums.length; i++) {\n            run = nums[i] > nums[i - 1] ? run + 1 : 1;    // the increasing run that ends at i\n            best = Math.max(best, run);\n        }\n        return best;\n    }\n}\n",
      why: `<p>This answers a different question: the longest increasing stretch of <i>adjacent</i> elements. A subsequence may skip elements, so for [1, 3, 2, 4] the answer is 3 (1, 2, 4 or 1, 3, 4), while every run has length 2. Restating "subsequence" in your own words before coding catches this.</p>`,
      test: { a: [[1, 3, 2, 4]], e: 3 }
    },
    {
      id: "w3", label: "Returning dp[n − 1] from the O(n²) DP", defect: "invariant",
      code: "class Solution {\n    public int lengthOfLIS(int[] nums) {\n        int n = nums.length;\n        int[] dp = new int[n];                            // dp[i]: the longest increasing subsequence ending at i\n        for (int i = 0; i < n; i++) {\n            dp[i] = 1;\n            for (int j = 0; j < i; j++) if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);\n        }\n        return dp[n - 1];                                 // only the subsequences that end at the last element\n    }\n}\n",
      why: `<p>The table is right; the answer is read from the wrong place. dp[i] means "ending exactly at i", so dp[n − 1] only counts subsequences that use the last element. For [1, 2, 0] it returns 1, because 0 ends nothing longer, while 1, 2 has length 2. Question five of the DP method, where the answer is, has the answer "the maximum over all i" here. (Apart from that line, this is the O(n²) DP in full.)</p>`,
      test: { a: [[1, 2, 0]], e: 2 }
    },
    {
      id: "w4", label: "Plain recursion: take or skip with the last value", defect: "too-slow",
      code: "class Solution {\n    public int lengthOfLIS(int[] nums) {\n        return longestFrom(nums, 0, Integer.MIN_VALUE);\n    }\n\n    private int longestFrom(int[] nums, int i, int last) {   // the longest increasing subsequence of nums[i..] above last\n        if (i == nums.length) return 0;\n        int skip = longestFrom(nums, i + 1, last);\n        int take = nums[i] > last ? 1 + longestFrom(nums, i + 1, nums[i]) : 0;\n        return Math.max(skip, take);\n    }\n}\n",
      why: `<p>This is the natural first recursion, and it is correct, because it tries every subsequence. That is exactly the problem: on 2500 random values it explores a number of branches that grows exponentially. The result of a call depends on (i, last), and <code>last</code> is always one of the array's values, so memoising on (i, index of last) gives O(n²) states, which is the O(n²) DP in disguise.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Number of Longest Increasing Subsequence (LeetCode 673):</b> keep, next to dp[i], how many subsequences reach that length at i; the O(n²) DP extends naturally, the tails method does not.</p>`,
    `<p><b>Russian Doll Envelopes (LeetCode 354):</b> sort by width ascending and, for equal widths, height <i>descending</i>, then run LIS on the heights; the descending tie-break stops two envelopes of the same width from nesting.</p>`,
    `<p><b>Longest non-decreasing subsequence:</b> the same tails method with the upper bound, the line that is wrong here. Increasing Triplet Subsequence (LeetCode 334) is the tails method stopped at length 3, with two variables.</p>`,
    `<p><b>Longest String Chain (LeetCode 1048):</b> the O(n²)-style DP over words sorted by length, where "j can precede i" means deleting one letter of word i gives word j; a hash map replaces the inner loop.</p>`
  ],
  explain: `<p>"A subsequence can skip elements, and it has to be strictly increasing. The first DP is dp of i, the longest increasing subsequence that ends exactly at i: it's one plus the best dp of j over earlier j with a smaller value, each dp of i starts at one, and the answer is the maximum over all i, not the last entry. That's O(n squared), about three million steps for 2500, which already passes. To get n log n I keep tails: tails of k is the smallest value that can end an increasing subsequence of length k plus one. That array is strictly increasing, because the first k plus one elements of a longer subsequence end lower. For each x, I binary-search the first tail that's greater than or equal to x, the lower bound, and overwrite it; if x is bigger than every tail, the length grows. It has to be the lower bound: with the upper bound an equal value would extend, and two, two would give two. That's O(n log n) time and O(n) space. I'd test two equal values, a decreasing array, and one where the best subsequence ends before the last element."</p>`,
  followups: [
    { q: "How would you return one longest subsequence, not only its length?", a: "Keep a parallel array with the index stored at each tails position and a parent array: when nums[i] lands at position p, its parent is the index at position p − 1. At the end, follow parents back from the index at position len − 1 and reverse." },
    { q: "Why is the tails array sorted, and what happens if you search it with the upper bound?", a: "The first k + 1 elements of a subsequence of length k + 2 end below its last value, so the smallest tail for length k + 1 is below the smallest tail for length k + 2. With the upper bound an element equal to a tail lands one place further and extends it, which counts non-decreasing subsequences: [2, 2] gives 2." }
  ],
  insight: {
    trigger: "The longest subsequence (order kept, elements skippable) that is increasing, or any chain where each item must beat the previous one.",
    technique: "dp[i] = 1 + max dp[j] over earlier smaller values in O(n²); or the smallest-tails array with a lower-bound binary search in O(n log n).",
    invariant: "tails[0..len) is strictly increasing and tails[k] is the smallest tail of an increasing subsequence of length k + 1.",
    trap: "The upper bound (equal values extend), answering with dp[n − 1] instead of the maximum, and confusing a subsequence with a contiguous run."
  },
  related: ["P0673", "P0354", "P1048", "P0334"]
};
