export default {
  id: "P0560",
  source: "LeetCode 560",
  site: "leetcode",
  num: 560,
  title: "Subarray Sum Equals K",
  url: "https://leetcode.com/problems/subarray-sum-equals-k/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["prefix-sums", "hashing"],
  module: "m05",
  seenInGuide: true,

  contract: `<p>You get an integer array <code>nums</code> (it may contain negative numbers and zeros) and an integer <code>k</code>. Return how many <b>contiguous, non-empty</b> subarrays have a sum of exactly <code>k</code>. Two subarrays count separately when they start or end at different indices, even if they contain the same values.</p>`,
  clarify: [
    { q: "Can the array contain negative numbers or zeros?", a: "Yes, both. This rules out a sliding window, because adding an element can make the sum smaller." },
    { q: "Do overlapping subarrays both count?", a: "Yes. Every pair of start and end indices is a different subarray." },
    { q: "Is an empty subarray allowed?", a: "No. Only non-empty subarrays count, even when k = 0." },
    { q: "Can the count overflow an int?", a: "The count is at most n(n + 1)/2 = 200 010 000 for n = 20 000, which fits in an int. The sums stay within ±2·10⁷." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 2·10⁴ · −1000 ≤ <code>nums[i]</code> ≤ 1000 · −10⁷ ≤ <code>k</code> ≤ 10⁷</p>`,
  target: `<p>With n = 2·10⁴, O(n²) means about 2·10⁸ simple steps: it may pass in Java, but it leaves no margin, and interviewers expect better. O(n) or O(n log n) is the target. Every prefix sum lies within ±2·10⁷, so an <code>int</code> is safe.</p>`,
  handExample: {
    input: "nums = [1, 2, 3], k = 3",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>The subarrays with sum 3 are <code>[1, 2]</code> (indices 0 to 1) and <code>[3]</code> (index 2). <code>[1, 2, 3]</code> sums to 6, so it does not count.</p>`
  },
  six: {
    contract: "Count contiguous non-empty subarrays whose sum is exactly k; negatives and zeros allowed; overlapping subarrays count separately.",
    constraints: "n ≤ 2·10⁴ and values in ±1000, so prefix sums fit in an int; aim for O(n) time.",
    example: "[1, 2, 3], k = 3 → 2 ([1, 2] and [3]).",
    brute: "Try every start index and extend the end while keeping a running sum: O(n²) time, O(1) space.",
    bottleneck: "For each end index we rescan all start indices. We only need to know how many earlier prefix sums equal (current sum − k).",
    invariant: "Before index i is processed, the map holds the count of every prefix sum of nums[0..j) for j ≤ i. It breaks if you insert the current sum before querying (k = 0 counts an empty subarray)."
  },
  hints: {
    h1: `<p>A subarray sum is a difference of two prefix sums: <code>sum(i..j) = P[j + 1] − P[i]</code>. Rewrite "sum equals k" in terms of two prefix sums.</p>`,
    h2: `<p>While scanning left to right, keep a map from each prefix sum seen so far to how many times it occurred. At index <code>j</code>, how many earlier prefixes <code>P[i]</code> satisfy <code>P[i] = P[j + 1] − k</code>?</p>`,
    idea: `<p>One pass. Start the map with <code>{0: 1}</code> for the empty prefix. At each element, add it to the running sum, add <code>map[sum − k]</code> to the answer, and only then record the current sum in the map.</p>`
  },
  steps: [
    { label: "Turn the question into prefix sums", html: `<p>Let <code>P[0] = 0</code> and <code>P[j + 1] = nums[0] + … + nums[j]</code>. The subarray from <code>i</code> to <code>j</code> sums to <code>P[j + 1] − P[i]</code>, so it equals k exactly when <code>P[i] = P[j + 1] − k</code>.</p>` },
    { label: "Set up the map", html: `<p>Create <code>countByPrefix</code> and put <code>0 → 1</code>: the empty prefix lets subarrays that start at index 0 be counted.</p>` },
    { label: "Query, then insert", html: `<p>For each index, extend the running sum, add <code>countByPrefix.getOrDefault(sum − k, 0)</code> to the answer (each match is one subarray ending here), then increment the count for <code>sum</code>.</p>` },
    { label: "Return the count", html: `<p>After the loop, <code>count</code> holds the number of subarrays with sum k.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Just before index <code>i</code> is processed, <code>countByPrefix[s]</code> equals the number of indices <code>j ≤ i</code> with <code>P[j] = s</code>, and <code>count</code> equals the number of valid subarrays that end before <code>i</code>.</p>
<p><b>Initialisation.</b> Before index 0 only the empty prefix exists: the map is <code>{0: 1}</code> and <code>count = 0</code>.</p>
<p><b>Maintenance.</b> At index <code>i</code> the running sum becomes <code>P[i + 1]</code>. The subarrays ending at <code>i</code> are exactly the pairs <code>(j, i)</code> with <code>j ≤ i</code>, and such a subarray has sum k exactly when <code>P[j] = P[i + 1] − k</code>. The map holds precisely the prefixes <code>P[0..i]</code>, so the lookup adds the right number. Inserting <code>P[i + 1]</code> afterwards restores the invariant for <code>i + 1</code>.</p>
<p><b>Termination.</b> After the last index, every subarray has been counted once, at its end index.</p>`,
  complexity: `<p><b>Time:</b> one pass of n iterations; each does one <code>getOrDefault</code> and one <code>merge</code> on a <code>HashMap</code>, O(1) on average, so O(n) expected. (A pathological set of keys could make hash lookups slower; with treeified bins the worst case per operation is O(log n).)</p>
<p><b>Space:</b> up to n + 1 distinct prefix sums in the map, so O(n). Each entry stores boxed <code>Integer</code> objects, roughly 50–60 bytes per entry in practice.</p>`,
  traceNote: `<p>Watch the order in each row: <code>count</code> is updated using the map <i>before</i> the current sum is added to it.</p>`,
  wrong: [
    {
      id: "w1", label: "Inserting before querying", defect: "update-order",
      find: "            count += countByPrefix.getOrDefault(sum - k, 0);      // subarrays ending at i\n            countByPrefix.merge(sum, 1, Integer::sum);            // query first, then insert",
      replace: "            countByPrefix.merge(sum, 1, Integer::sum);            // inserted too early\n            count += countByPrefix.getOrDefault(sum - k, 0);",
      why: `<p>When k = 0 the lookup <code>sum − k</code> finds the prefix that was just inserted, which corresponds to an empty subarray. Every index then counts one extra subarray.</p>`,
      test: { a: [[1], 0], e: 0 }
    },
    {
      id: "w2", label: "Forgetting the empty prefix", defect: "edge-case",
      find: "        countByPrefix.put(0, 1);                                  // the empty prefix\n",
      replace: "",
      why: `<p>Without <code>0 → 1</code>, a subarray that starts at index 0 has no matching earlier prefix, so it is never counted.</p>`,
      test: { a: [[3], 3], e: 1 }, stress: true
    },
    {
      id: "w3", label: "A sliding window", defect: "wrong-technique",
      code: "class Solution {\n    public int subarraySum(int[] nums, int k) {\n        int left = 0, sum = 0, count = 0;\n        for (int right = 0; right < nums.length; right++) {\n            sum += nums[right];\n            while (sum > k && left <= right) sum -= nums[left++];\n            if (sum == k) count++;\n        }\n        return count;\n    }\n}\n",
      why: `<p>A window shrinks when the sum is too large, which is only safe when every element is positive. With a negative number the sum can fall again later, and with zeros several windows end at the same index. This version also counts at most one subarray per end index.</p>`,
      test: { a: [[1, -1, 0], 0], e: 3 }
    }
  ],
  variations: [
    `<p><b>Contiguous Array (LeetCode 525):</b> replace each 0 with −1; the longest subarray with sum 0 is found by storing the <i>first</i> index of each prefix sum instead of a count.</p>`,
    `<p><b>Subarray Sums Divisible by K (LeetCode 974):</b> key the map by <code>Math.floorMod(sum, k)</code>; two prefixes with the same remainder bound a divisible subarray.</p>`,
    `<p><b>Only non-negative numbers:</b> a variable sliding window works and needs O(1) space.</p>`,
    `<p><b>Count Number of Nice Subarrays (LeetCode 1248):</b> map each number to 1 if odd and 0 if even, then count subarrays with sum k.</p>`
  ],
  explain: `<p>"I first checked whether a sliding window works. It doesn't, because negative numbers mean the sum isn't monotonic as the window grows. So I use prefix sums: the sum of a subarray from i to j is the prefix sum up to j minus the prefix sum before i. For each end index I need to know how many earlier prefix sums equal the current sum minus k. I keep those counts in a hash map, seeded with zero for the empty prefix so that subarrays starting at index zero count. At each step I query the map first and insert afterwards, otherwise k equal to zero would count empty subarrays. That's one pass, O(n) expected time with O(n) space for the map. I'd test it on all zeros with k zero, a single element equal to k, and an array with negatives."</p>`,
  followups: [
    { q: "What if the array were very long and streamed, and you only needed the count?", a: "The same single pass works on a stream: keep the running sum and the map. Memory is still O(number of distinct prefix sums)." },
    { q: "How would you return the longest such subarray instead of the count?", a: "Store the first index at which each prefix sum appears (never overwrite it). At index j the candidate length is j − firstIndex[sum − k]." }
  ],
  insight: {
    trigger: "Count or find subarrays with an exact sum, and the values can be negative or zero.",
    technique: "Prefix sums with a hash map from prefix sum to count (or to first index).",
    invariant: "The map holds exactly the prefixes before the current index; query before you insert.",
    trap: "A sliding window looks tempting but needs all values positive."
  },
  related: ["P0525", "P0974", "P1248", "P0930"]
};
