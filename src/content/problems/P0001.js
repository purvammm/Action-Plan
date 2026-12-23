export default {
  id: "P0001",
  source: "LeetCode 1",
  site: "leetcode",
  num: 1,
  title: "Two Sum",
  url: "https://leetcode.com/problems/two-sum/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["hashing"],
  module: "m01",

  contract: `<p>You get an integer array <code>nums</code> and an integer <code>target</code>. Return the indices of the two <b>different</b> positions whose values add up to <code>target</code>, as an array of two indices in either order. Every input has exactly one such pair. One position cannot be used twice, so a value equal to <code>target / 2</code> needs a second copy of itself at another index.</p>`,
  clarify: [
    { q: "May I use the same element twice?", a: "No. The two indices must differ. Two equal values at different indices are fine: [3, 3] with target 6 gives [0, 1]." },
    { q: "Is there always an answer, and only one?", a: "Yes, exactly one pair exists. You can return as soon as you find it, and you never need a \"not found\" result." },
    { q: "Does the order of the two indices matter?", a: "No. [0, 1] and [1, 0] are both accepted." },
    { q: "Can the values be negative, and can target − nums[i] overflow an int?", a: "Values and target lie in [−10⁹, 10⁹], so target − nums[i] lies in [−2·10⁹, 2·10⁹]. An int holds about ±2.147·10⁹, so it fits, with little room to spare." }
  ],
  constraints: `<p>2 ≤ <code>nums.length</code> ≤ 10⁴ · −10⁹ ≤ <code>nums[i]</code> ≤ 10⁹ · −10⁹ ≤ <code>target</code> ≤ 10⁹ · exactly one valid pair exists</p>`,
  target: `<p>With n = 10⁴, checking every pair costs about n²/2 = 5·10⁷ additions. That still passes on most judges, so this problem will not punish the brute force; the point is to see why it is slow and remove the repeated work, which is also what the official follow-up asks (better than O(n²)). One pass with a hash map gives O(n) expected time. Sorting would give O(n log n) but throws away the original indices unless you sort (value, index) pairs.</p>`,
  handExample: {
    input: "nums = [5, 2, 8, 3], target = 10",
    answer: "[1, 2]",
    accept: ["[1, 2]", "1, 2", "[2, 1]", "2, 1"],
    explain: `<p>Only <code>2 + 8</code> makes 10, and those values sit at indices 1 and 2. Every other pair misses: 5 + 2 = 7, 5 + 8 = 13, 5 + 3 = 8, 2 + 3 = 5 and 8 + 3 = 11.</p>`
  },
  six: {
    contract: "Return the two different indices whose values add up to target; exactly one pair exists; either order is accepted.",
    constraints: "n ≤ 10⁴ and values within ±10⁹, so target − nums[i] fits in an int; aim for better than O(n²).",
    example: "[5, 2, 8, 3], target 10 → [1, 2], because 2 + 8 = 10.",
    brute: "Check every pair i < j: O(n²) time and O(1) space, about 5·10⁷ checks at n = 10⁴.",
    bottleneck: "For each element the brute force rescans the array for its partner, yet the partner is one known value, target − nums[i]. A hash map answers \"have I passed that value?\" in O(1).",
    invariant: "When index i is reached, the map holds exactly the values of nums[0..i), each with an index. It breaks if you insert nums[i] before the lookup: a value equal to target / 2 then pairs with itself."
  },
  hints: {
    h1: `<p>Fix one element <code>nums[i]</code>. Which single value would complete the pair, and how fast could you tell whether that value appeared earlier in the array?</p>`,
    h2: `<p>Scan from left to right and keep a map from every value you have already passed to its index. At index <code>i</code> you need <code>target − nums[i]</code>, and the map contains only positions before <code>i</code>.</p>`,
    idea: `<p>One pass. At each index, look up <code>target − nums[i]</code> in the map. If it is there, return that index together with <code>i</code>. Otherwise store <code>nums[i] → i</code> and continue. Look up first and store second, so that no element can pair with itself.</p>`
  },
  steps: [
    { label: "Name the partner", html: `<p>For index <code>i</code>, exactly one value completes a pair: <code>need = target − nums[i]</code>. The question "which two elements add up to target?" becomes "have I already passed the value <code>need</code>, and where?"</p>` },
    { label: "Remember what you have passed", html: `<p>Create a <code>HashMap&lt;Integer, Integer&gt;</code> from value to index. It starts empty because no element has been passed yet.</p>` },
    { label: "Query, then insert", html: `<p>At each index call <code>seen.get(need)</code>. A non-null result <code>j</code> is an earlier index, so return <code>{j, i}</code>. Otherwise put <code>nums[i] → i</code> and move on. If you put first, an element equal to <code>target / 2</code> would find its own index.</p>` },
    { label: "Close the contract", html: `<p>The input promises a pair, so the loop always returns. Java still needs a statement after the loop; throwing <code>IllegalArgumentException</code> there says plainly that reaching it means the input broke the contract.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Just before index <code>i</code> is processed, <code>seen</code> contains exactly the values <code>nums[0], …, nums[i − 1]</code>, each mapped to an index where it occurs, and no pair of positions inside <code>nums[0..i)</code> adds up to <code>target</code>.</p>
<p><b>Initialisation.</b> At <code>i = 0</code> the map is empty and there are no pairs, so both parts hold.</p>
<p><b>Maintenance.</b> At index <code>i</code> a partner <code>j &lt; i</code> exists exactly when <code>nums[j] = target − nums[i]</code> for some earlier <code>j</code>. By the invariant that value is a key of the map, so <code>get</code> returns an earlier index holding it, and the method returns a valid pair of different indices. If the lookup fails, no earlier position pairs with <code>i</code>, so there is still no valid pair inside <code>nums[0..i]</code>; inserting <code>nums[i] → i</code> restores the invariant for <code>i + 1</code>.</p>
<p><b>Termination.</b> Let the unique pair be <code>p &lt; q</code>. By the invariant the loop cannot return before <code>q</code>, and at <code>i = q</code> the value <code>nums[p]</code> is in the map, so the method returns there. The index it returns holds <code>nums[p]</code> and is below <code>q</code>; since the pair is unique, that index is <code>p</code>.</p>`,
  complexity: `<p><b>Time.</b> The loop runs at most n times. Each iteration does one subtraction, one <code>HashMap.get</code> and at most one <code>put</code>. Each of these costs O(1) on average: hash the boxed <code>Integer</code>, find its bucket, compare a few keys. That makes O(n) expected time. If many keys landed in one bucket, Java turns a long bin into a balanced tree (<code>Integer</code> is <code>Comparable</code>), so a single operation is O(log n) in the worst case and the whole pass O(n log n).</p>
<p><b>Space.</b> Up to n − 1 entries, so O(n). Each entry is a <code>HashMap.Node</code> plus boxed keys and values; values outside −128..127 are new <code>Integer</code> objects, so expect tens of bytes per entry.</p>
<p><b>Compare with the brute force:</b> n(n − 1)/2 pair checks, which is 49 995 000 for n = 10⁴, with O(1) space. The map trades O(n) memory for removing the inner loop.</p>`,
  traceNote: `<p>Each row shows the map <i>before</i> <code>nums[i]</code> is inserted. In the first row <code>need</code> is 4, the same value as <code>nums[0]</code>, and the map is still empty, so 4 cannot pair with itself. The answer appears in the first row where <code>seen.get(need)</code> is not <code>null</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Inserting before querying", defect: "update-order",
      find: "            Integer j = seen.get(need);                   // query first...\n            if (j != null) return new int[]{j, i};\n            seen.put(nums[i], i);                         // ...then insert\n",
      replace: "            seen.put(nums[i], i);                         // inserted too early\n            Integer j = seen.get(need);\n            if (j != null) return new int[]{j, i};\n",
      why: `<p>The invariant says the map holds only the elements <i>before</i> <code>i</code>. Putting <code>nums[i]</code> in first breaks it: when <code>nums[i]</code> is exactly half of the target, the lookup finds index <code>i</code> itself and returns the same index twice. With <code>[4, 1, 7]</code> and target 8, the element 4 "finds" itself at index 0 before the real pair 1 + 7 is reached.</p>`,
      test: { a: [[4, 1, 7], 8], e: [1, 2] }, stress: true
    },
    {
      id: "w2", label: "Sorting first, then two pointers", defect: "contract",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] twoSum(int[] nums, int target) {\n        Arrays.sort(nums);                                // the original positions are lost here\n        int lo = 0, hi = nums.length - 1;\n        while (lo < hi) {\n            int sum = nums[lo] + nums[hi];\n            if (sum == target) return new int[]{lo, hi};\n            if (sum < target) lo++; else hi--;\n        }\n        return new int[0];\n    }\n}\n",
      why: `<p>The two-pointer scan finds the right <i>values</i>, but the contract asks for their indices in the original array, and sorting moved them. On <code>[3, 1, 2]</code> with target 3 the pair is 1 + 2 at original indices 1 and 2, but in the sorted array <code>[1, 2, 3]</code> those values sit at 0 and 1. To keep this approach you would sort (value, index) pairs, which costs O(n log n) time and O(n) space.</p>`,
      test: { a: [[3, 1, 2], 3], e: [1, 2] }
    },
    {
      id: "w3", label: "A brute force whose inner loop starts at i", defect: "off-by-one",
      code: "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        for (int i = 0; i < nums.length; i++)\n            for (int j = i; j < nums.length; j++)        // should start at i + 1\n                if (nums[i] + nums[j] == target) return new int[]{i, j};\n        return new int[0];\n    }\n}\n",
      why: `<p>This is the brute force a learner writes first, with one wrong bound. Starting <code>j</code> at <code>i</code> compares every element with itself, so a value equal to <code>target / 2</code> matches at <code>j = i</code>. It is the same "one element used twice" defect as inserting before querying, met in the brute force. The fix is <code>j = i + 1</code>: each unordered pair of different positions is checked exactly once.</p>`,
      test: { a: [[4, 1, 7], 8], e: [1, 2] }
    }
  ],
  variations: [
    `<p><b>Two Sum II - Input Array Is Sorted (LeetCode 167).</b> With the array sorted, two pointers from both ends find the pair in O(n) time and O(1) space: when the sum is too small, the left value cannot pair with anything still in range, so move left; when it is too large, move right.</p>`,
    `<p><b>3Sum (LeetCode 15).</b> Sort, fix one element, and run the two-pointer scan on the rest for <code>−nums[i]</code>: O(n²) overall, with equal neighbours skipped to avoid duplicate triplets.</p>`,
    `<p><b>Count every pair with sum target.</b> Map each value to how many times it has appeared, and add <code>count[target − x]</code> before recording <code>x</code>. The query-before-insert order is the same, and the count can reach n(n − 1)/2, so use a <code>long</code>.</p>`,
    `<p><b>Max Number of K-Sum Pairs (LeetCode 1679).</b> Each element may be used in at most one pair, so a match consumes one waiting partner from a count map instead of only reading it.</p>`
  ],
  explain: `<p>"First I'd confirm the contract: two different indices, exactly one answer, either order. Values go up to a billion, so target minus a value is at most two billion, which still fits in an int. The brute force checks every pair; that's O(n squared), about fifty million checks at ten thousand elements. The bottleneck is that for each element I rescan the array for its partner, but the partner is one known value, target minus nums of i. So I scan once and keep a hash map from each value I've already passed to its index. At index i I look up target minus nums of i. If it's there, that earlier index and i are the answer; if not, I store nums of i and move on. The invariant is that the map holds exactly the elements before i, which is why I look up before I insert: inserting first would let an element equal to half the target pair with itself. That's one pass, O(n) expected time and O(n) space. I'd test the smallest input, [3, 3] with target 6, a case where half the target appears only once, negative numbers, and values near a billion."</p>`,
  followups: [
    { q: "What if the array were already sorted?", a: "Use two pointers from both ends. If the sum is below target, move the left pointer right; if above, move the right pointer left. That is O(n) time and O(1) extra space, with no map." },
    { q: "What if many pairs could exist and you had to return all pairs of values, without repeats?", a: "Sort and run two pointers, skipping equal neighbours after each match, in O(n log n). With a count map, handle the value target / 2 separately: it forms a pair only when it occurs at least twice." }
  ],
  insight: {
    trigger: "Find two elements that combine to a target, and the original indices must be returned.",
    technique: "One pass with a hash map from value to index: look up the complement, then insert the current element.",
    invariant: "The map holds exactly the elements before the current index, so query before you insert.",
    trap: "Inserting first lets a value equal to target / 2 pair with itself; sorting loses the original indices."
  },
  related: ["P0167", "P0015", "P1679", "P0560"]
};
