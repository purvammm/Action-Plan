export default {
  id: "P0034",
  source: "LeetCode 34",
  site: "leetcode",
  num: 34,
  title: "Find First and Last Position of Element in Sorted Array",
  url: "https://leetcode.com/problems/find-first-and-last-position-of-element-in-sorted-array/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["binary-search"],
  module: "m08",
  seenInGuide: true,

  contract: `<p>You get an array <code>nums</code> sorted in non-decreasing order (so values may repeat) and an integer <code>target</code>. Return a pair <code>[first, last]</code>: the smallest and the largest index holding <code>target</code>. If the target does not occur, return <code>[-1, -1]</code>. The running time must be O(log n), so finding one copy and walking outwards is not enough when the block of copies is long.</p>`,
  clarify: [
    { q: "Can the array be empty?", a: "Yes, n can be 0; the answer is then [−1, −1]. Code that reads nums[0] or nums[first] without a check fails here." },
    { q: "If the target occurs once, what is the answer?", a: "The same index twice, for example [0, 0]." },
    { q: "Is finding any copy and scanning left and right acceptable?", a: "It returns the right answer but costs O(n) when the array is mostly copies of the target. The contract asks for O(log n), so use two boundary searches." },
    { q: "Can target + 1 overflow?", a: "No: target ≤ 10⁹, so target + 1 fits easily in an int. For a target of Integer.MAX_VALUE you would write a separate upper-bound search with nums[mid] > target instead." }
  ],
  constraints: `<p>0 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁹ ≤ <code>nums[i]</code>, <code>target</code> ≤ 10⁹ · <code>nums</code> is non-decreasing · O(log n) required.</p>`,
  target: `<p>n ≤ 10⁵, so a scan is only 10⁵ steps and would finish quickly, but the contract asks for O(log n): two binary searches of at most ⌊log₂ 10⁵⌋ + 1 = 17 iterations each. Values reach ±10⁹, so the midpoint must be <code>lo + (hi − lo) / 2</code> by habit, and <code>target + 1</code> is still safe in an int.</p>`,
  handExample: {
    input: "nums = [1, 3, 3, 3, 6, 9], target = 3",
    answer: "[1, 3]",
    accept: ["[1,3]", "1,3", "1 3"],
    explain: `<p>The copies of 3 sit at indices 1, 2 and 3. The first index with a value at least 3 is 1; the first index with a value at least 4 is 4, so the last copy is at 4 − 1 = 3.</p>`
  },
  six: {
    contract: "Return [first index, last index] of target in a non-decreasing array, or [−1, −1]; the array may be empty; O(log n).",
    constraints: "n ≤ 10⁵, values within ±10⁹: two binary searches of at most 17 steps; target + 1 fits in an int.",
    example: "[1, 3, 3, 3, 6, 9], target 3 → [1, 3].",
    brute: "Scan from the left for the first copy and from the right for the last: O(n) time, O(1) space.",
    bottleneck: "The scan ignores the order. Both ends of the block are boundaries of monotone questions (nums[i] ≥ target, nums[i] ≥ target + 1), and each boundary takes one binary search.",
    invariant: "In each search, everything before lo is below x and everything from hi on is at least x. It breaks if the midpoint line moves lo backwards, if the second search reuses the first search's bounds, or if the second boundary is not shifted back by one."
  },
  hints: {
    h1: `<p>The copies of the target form one contiguous block. Its two ends are what you need. Can each end be described as "the first index where something becomes true"?</p>`,
    h2: `<p>The first copy is the first index with <code>nums[i] &gt;= target</code>. The position just after the last copy is the first index with <code>nums[i] &gt;= target + 1</code> (or <code>nums[i] &gt; target</code>). Write one lower-bound search with its invariant and use it twice, each time with fresh bounds.</p>`,
    idea: `<p><code>lowerBound(x)</code> returns the first index with <code>nums[i] &gt;= x</code> (or n), using <code>lo = 0, hi = n, while (lo &lt; hi)</code>, <code>hi = mid</code> or <code>lo = mid + 1</code>. Then <code>first = lowerBound(target)</code>; if <code>first == n</code> or <code>nums[first] != target</code>, return [−1, −1]; otherwise <code>last = lowerBound(target + 1) − 1</code>.</p>`
  },
  steps: [
    { label: "Describe both ends as boundaries", html: `<p>Because the array is sorted, "<code>nums[i] &gt;= x</code>" is false for a prefix of the indices and true for the rest. With x = target its first true index is the first copy; with x = target + 1 it is the index just after the last copy.</p>` },
    { label: "Write one boundary search", html: `<p><code>lowerBound(nums, x)</code>: <code>lo = 0, hi = n</code>; while <code>lo &lt; hi</code>, take <code>mid = lo + (hi − lo) / 2</code>; if <code>nums[mid] &gt;= x</code> keep it with <code>hi = mid</code>, else drop it with <code>lo = mid + 1</code>. Return <code>lo</code>. Each call has its own <code>lo</code> and <code>hi</code>, so the two searches cannot disturb each other.</p>` },
    { label: "Find the first copy and check it", html: `<p><code>first = lowerBound(nums, target)</code>. If <code>first == n</code> (every value is smaller) or <code>nums[first] != target</code> (the target is missing), return <code>[-1, -1]</code>. The order of the two checks matters: test <code>first == n</code> before reading <code>nums[first]</code>.</p>` },
    { label: "Find the last copy", html: `<p><code>last = lowerBound(nums, target + 1) − 1</code>: the first index past the block, moved back by one. Return <code>[first, last]</code>.</p>` }
  ],
  correctness: `<p><b>The search.</b> For <code>lowerBound(nums, x)</code> the invariant is: <code>nums[i] &lt; x</code> for every <code>i &lt; lo</code>, and <code>nums[i] &gt;= x</code> for every <code>i &gt;= hi</code>. It holds at the start (<code>lo = 0, hi = n</code>, nothing to check). If <code>nums[mid] &gt;= x</code>, sortedness gives <code>nums[i] &gt;= x</code> for all <code>i &gt;= mid</code>, so <code>hi = mid</code> keeps it; otherwise all <code>i ≤ mid</code> have <code>nums[i] &lt; x</code>, so <code>lo = mid + 1</code> keeps it. Since <code>lo ≤ mid &lt; hi</code>, both branches shrink <code>hi − lo</code>, so the loop ends with <code>lo == hi</code>, which by the invariant is the first index with a value at least x (or n).</p>
<p><b>The answer.</b> If the target occurs, its smallest index is the first index with a value at least target, which is <code>first</code>, and <code>nums[first] == target</code>. If it does not occur, either <code>first == n</code> or <code>nums[first] &gt; target</code>, and we return [−1, −1]. When it occurs, every index after the last copy holds a value at least target + 1 and every index up to it holds at most target, so <code>lowerBound(target + 1)</code> is exactly one past the last copy.</p>`,
  complexity: `<p><b>Time.</b> Two calls of <code>lowerBound</code>, each halving the range per iteration: at most 2 × (⌊log₂ n⌋ + 1) = 34 iterations for n = 10⁵, so O(log n). The walk-outwards approach costs O(log n + length of the block), which is O(n) when most values equal the target.</p>
<p><b>Space.</b> O(1): a few int variables and the two-element result array.</p>`,
  traceNote: `<p>The first three rows search for x = 8 (the first copy) and the next three for x = 9 (just past the last copy). Notice that the second search starts again from <code>lo = 0, hi = 6</code>: each call has its own bounds.</p>`,
  wrong: [
    {
      id: "w1", label: "The 90-day guide bug: mid = left = (right − left) / 2", defect: "invariant",
      find: "            int mid = lo + (hi - lo) / 2;\n",
      replace: "            int mid = lo = (hi - lo) / 2;\n",
      why: `<p>This is the line from your 90-day guide, <code>int mid = left = (right - left) / 2;</code>, with <code>lo</code> and <code>hi</code> for <code>left</code> and <code>right</code>. An <code>=</code> where <code>+</code> was meant turns the midpoint into a second assignment: every iteration overwrites <code>lo</code> with half the <i>width</i> of the range, which is not a position inside it. Once the search has moved past the middle of the array, that value lies to the left of where <code>lo</code> already was, so <code>lo</code> jumps backwards. The invariant's promise that <code>lo</code> only moves right is gone, the range stops shrinking, and the loop can cycle through the same few states forever. Here the first search still lands on 3 by luck, and the second search never ends.</p>`,
      test: { a: [[5, 7, 7, 8, 8, 10], 8], e: [3, 4], lim: 100 }
    },
    {
      id: "w2", label: "Two searches sharing the same bounds", defect: "state-leak",
      code: "class Solution {\n    public int[] searchRange(int[] nums, int target) {\n        int left = 0, right = nums.length - 1;\n        int first = -1, last = -1;\n        while (left <= right) {                      // first occurrence\n            int mid = left + (right - left) / 2;\n            if (nums[mid] >= target) {\n                if (nums[mid] == target) first = mid;\n                right = mid - 1;\n            } else {\n                left = mid + 1;\n            }\n        }\n        while (left <= right) {                      // last occurrence\n            int mid = left + (right - left) / 2;\n            if (nums[mid] <= target) {\n                if (nums[mid] == target) last = mid;\n                left = mid + 1;\n            } else {\n                right = mid - 1;\n            }\n        }\n        return new int[]{first, last};\n    }\n}\n",
      why: `<p>Each loop on its own is a correct closed-range search. But the first loop only stops once <code>left &gt; right</code>, and the second loop starts with those same variables, so its condition is false at once and <code>last</code> stays −1. Whenever the target occurs, the answer comes out as <code>[first, -1]</code>. Each search needs fresh bounds; putting the search in its own method makes that automatic.</p>`,
      test: { a: [[1], 1], e: [0, 0] }
    },
    {
      id: "w3", label: "Forgetting to step back from the second boundary", defect: "off-by-one",
      find: "int last = lowerBound(nums, target + 1) - 1;",
      replace: "int last = lowerBound(nums, target + 1);",
      why: `<p><code>lowerBound(target + 1)</code> is the first index <i>after</i> the block of copies, not the last index inside it. Without the − 1 the result is one too far right, and when the target is the largest value it even returns n, an index outside the array.</p>`,
      test: { a: [[1], 1], e: [0, 0] }, stress: true
    },
    {
      id: "w4", label: "Reading nums[first] before checking first < n", defect: "edge-case",
      find: "if (first == nums.length || nums[first] != target) return new int[]{-1, -1};",
      replace: "if (nums[first] != target) return new int[]{-1, -1};",
      why: `<p><code>lowerBound</code> returns n when every value is smaller than the target, and for an empty array it returns 0 = n. Reading <code>nums[first]</code> then throws <code>ArrayIndexOutOfBoundsException</code>. The search result n is legal; it must be checked before it is used as an index.</p>`,
      test: { a: [[], 0], e: [-1, -1] }
    }
  ],
  variations: [
    `<p><b>Count of a value:</b> <code>lowerBound(target + 1) − lowerBound(target)</code> counts the copies in O(log n), with no special case for a missing target (the difference is 0).</p>`,
    `<p><b>Search Insert Position (LeetCode 35):</b> one call, <code>lowerBound(target)</code>, is the answer.</p>`,
    `<p><b>Upper bound without target + 1:</b> change the test to <code>nums[mid] &gt; x</code> to get the first index with a value greater than x. Use this when x can be <code>Integer.MAX_VALUE</code> or the values are not integers.</p>`,
    `<p><b>Arrays.binarySearch:</b> on duplicates it may return any matching index, so it cannot answer this problem on its own; this is why you need to write the boundary search yourself.</p>`
  ],
  explain: `<p>"The array is sorted with duplicates, and they want both ends of the target's block in O(log n). I'll describe each end as a boundary. The first copy is the first index whose value is at least the target. Just past the last copy is the first index whose value is at least target plus one, which can't overflow because the target is at most a billion. So I write one lowerBound search with fresh bounds lo zero and hi n, and the invariant that everything before lo is smaller than x and everything from hi on is at least x. Each step takes mid as lo plus half the gap and either keeps mid with hi equals mid or drops it with lo equals mid plus one, so the range always shrinks. I call it for the target: if it returns n, or the value there isn't the target, the answer is minus one, minus one. Otherwise the last index is lowerBound of target plus one, minus one. Two searches, O(log n) time, O(1) space. I'd test an empty array, a single match, all copies, and a target beyond both ends."</p>`,
  followups: [
    { q: "Why not find one copy with a normal binary search and walk outwards?", a: "Walking costs the length of the block, which is O(n) when most values equal the target. Two boundary searches cost O(log n) whatever the block length." },
    { q: "How would you count the elements in the range [a, b] of a sorted array?", a: "lowerBound(b + 1) − lowerBound(a): the first index past b minus the first index at or after a. Two searches, O(log n)." }
  ],
  insight: {
    trigger: "A sorted array with duplicates and a question about the first or last position of a value, or how many copies it has.",
    technique: "One lower-bound search (first index with nums[i] ≥ x) called twice: for x = target and x = target + 1.",
    invariant: "Below lo every value is less than x; from hi on every value is at least x; lo only moves right and hi only moves left.",
    trap: "A mistyped midpoint that assigns to lo (mid = lo = …) loops forever; two searches sharing bounds; forgetting − 1; reading nums[first] when first == n."
  },
  related: ["P0704", "P0033", "P0981"]
};
