export default {
  id: "P0033",
  source: "LeetCode 33",
  site: "leetcode",
  num: 33,
  title: "Search in Rotated Sorted Array",
  url: "https://leetcode.com/problems/search-in-rotated-sorted-array/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["binary-search"],
  module: "m08",

  contract: `<p>You get an array <code>nums</code> of distinct integers that was sorted in ascending order and then possibly rotated: some prefix was cut off and moved to the end, so [0, 1, 2, 4, 5, 6, 7] might arrive as [4, 5, 6, 7, 0, 1, 2]. You do not know where the cut is, and the array may not be rotated at all. Given <code>target</code>, return its index or −1, in O(log n) time.</p>`,
  clarify: [
    { q: "Can the array be unrotated?", a: "Yes. A rotation by 0 (or by n) leaves it sorted, and the code must handle that case; it is where several common versions break." },
    { q: "Are the values distinct?", a: "Yes. With duplicates (LeetCode 81) a value equal to both ends gives no information, and the worst case becomes O(n)." },
    { q: "What do I return if the target is absent?", a: "−1." },
    { q: "Is an O(n) scan acceptable?", a: "It returns the right index, but the contract asks for O(log n)." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 5000 · −10⁴ ≤ <code>nums[i]</code>, <code>target</code> ≤ 10⁴ · values distinct · sorted ascending, then possibly rotated · O(log n) required.</p>`,
  target: `<p>n ≤ 5000, so a scan would be fast; the contract asks for O(log n), at most two binary searches of ⌊log₂ 5000⌋ + 1 = 13 steps each. The array is not sorted as a whole, so the work is to find a question that is still monotone: "is nums[i] at most the last value?" is false on the left run and true on the right run.</p>`,
  handExample: {
    input: "nums = [30, 40, 50, 10, 20], target = 20",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>The last value is 20. Values greater than 20 (30, 40, 50) form the left run; 10 and 20 form the right run, which starts at index 3. The target 20 is at most the last value, so it can only be in the right run [3, 5), and a normal binary search there finds it at index 4.</p>`
  },
  six: {
    contract: "Return the index of target in a rotated sorted array of distinct values (possibly not rotated), or −1, in O(log n).",
    constraints: "n ≤ 5000, values within ±10⁴ and distinct: two searches of at most 13 steps.",
    example: "[30, 40, 50, 10, 20], target 20 → 4.",
    brute: "Scan every index: O(n) time, O(1) space; correct, but not O(log n).",
    bottleneck: "The scan ignores the structure: two sorted runs, where every value of the left run is larger than every value of the right run. Comparing with the last value tells which run an index belongs to, so the cut itself can be found by binary search.",
    invariant: "First search: values before lo are greater than the last value, values from hi on are at most it. Second search: the usual lower-bound invariant inside one run. It breaks when the unrotated case is mishandled or when target equal to the last value goes to the wrong run."
  },
  hints: {
    h1: `<p>The array is two sorted runs glued together. Pick any index: can you tell, with one comparison, whether it belongs to the first run or the second?</p>`,
    h2: `<p>Every value in the left run is larger than the last value of the array; every value in the right run is at most the last value. So "<code>nums[i] &lt;= nums[n − 1]</code>" is false, then true: a monotone question. Its first true index is the minimum. Once you know where the runs meet, which run can contain the target?</p>`,
    idea: `<p>Binary search for <code>start</code>, the first index with <code>nums[i] &lt;= last</code> (search <code>[0, n − 1]</code>; index n − 1 always qualifies). If <code>target &lt;= last</code> the target can only be in <code>[start, n)</code>, otherwise only in <code>[0, start)</code>. Run the ordinary lower-bound search on that sorted range and check the value found.</p>`
  },
  steps: [
    { label: "Name the two runs", html: `<p>Let <code>last = nums[n − 1]</code>. The rotation splits the array into a left run of values greater than <code>last</code> and a right run of values at most <code>last</code>; in an unrotated array the left run is empty.</p>` },
    { label: "Binary search for the start of the right run", html: `<p>Search <code>[0, n − 1]</code> for the first index with <code>nums[i] &lt;= last</code>: if <code>nums[mid] &lt;= last</code>, <code>hi = mid</code>, else <code>lo = mid + 1</code>. Index n − 1 always qualifies, so the result <code>start</code> is a real index: the position of the minimum.</p>` },
    { label: "Choose the run that can hold the target", html: `<p>A target at most <code>last</code> can only be in the right run <code>[start, n)</code>; a larger one only in the left run <code>[0, start)</code>, which may be empty.</p>` },
    { label: "Search inside that run", html: `<p>Both runs are sorted, so the lower-bound template from 704 finds the first index with a value at least <code>target</code> in the chosen range. Return it if it is inside the range and holds the target, otherwise −1.</p>` }
  ],
  correctness: `<p><b>Structure.</b> The array is a sorted sequence s rotated by some r: nums = s[r..n) followed by s[0..r). All values are distinct and <code>last</code> is the largest value of the right run s[0..r) when r &gt; 0 (or the largest overall when r = 0). So every value of the left run is greater than <code>last</code> and every value of the right run is at most <code>last</code>: the question "nums[i] ≤ last" is false exactly on the left run.</p>
<p><b>First search.</b> Invariant: <code>nums[i] &gt; last</code> for every <code>i &lt; lo</code>, and <code>nums[i] ≤ last</code> for every <code>i ≥ hi</code>. It holds initially because index n − 1 holds <code>last</code> itself. Each branch keeps it, because the question is monotone, and both branches shrink <code>hi − lo</code> since <code>lo ≤ mid &lt; hi</code>. At the end <code>start = lo = hi</code> is the first index of the right run.</p>
<p><b>Choosing the run.</b> If <code>target ≤ last</code>, the target cannot be in the left run (all values there exceed <code>last</code>), so if it occurs at all it is in <code>[start, n)</code>. If <code>target &gt; last</code>, it cannot be in the right run, so it is in <code>[0, start)</code> or nowhere.</p>
<p><b>Second search.</b> The chosen range is sorted, and the lower-bound invariant (values before <code>lo</code> are below target, values from <code>hi</code> on are at least target) gives the first index at least target within the range; the target occurs exactly when that index is inside the range and holds it.</p>`,
  complexity: `<p><b>Time.</b> Two binary searches, each at most ⌊log₂ n⌋ + 1 iterations of O(1) work: about 26 steps for n = 5000, O(log n) in total.</p>
<p><b>Space.</b> O(1): a handful of int variables, no recursion.</p>`,
  traceNote: `<p>The first three rows find the start of the right run (index 4, value 0); the last two search only inside <code>[4, 7)</code>. Every probe in the first search compares with the last value, 2, not with the target.</p>`,
  wrong: [
    {
      id: "w1", label: "Comparing with the first value instead of the last", defect: "edge-case",
      find: "if (nums[mid] <= last) hi = mid;           // mid is in the right run",
      replace: "if (nums[mid] < nums[0]) hi = mid;         // mid is in the right run",
      why: `<p>"Smaller than the first value" also separates the runs, but only when the array really is rotated. In an unrotated array no value is smaller than <code>nums[0]</code>, so the question is false everywhere, the search falls back to its upper end n − 1, and the code treats the whole array except the last value as the left run. The last value is the only safe reference, because it always belongs to the right run.</p>`,
      test: { a: [[1, 3], 1], e: 0 }
    },
    {
      id: "w2", label: "One pass with a strict comparison", defect: "off-by-one",
      code: "class Solution {\n    public int search(int[] nums, int target) {\n        int lo = 0, hi = nums.length - 1;\n        while (lo <= hi) {\n            int mid = lo + (hi - lo) / 2;\n            if (nums[mid] == target) return mid;\n            if (nums[lo] < nums[mid]) {                    // the left half nums[lo..mid] is sorted\n                if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;\n                else lo = mid + 1;\n            } else {                                       // otherwise the right half nums[mid..hi] is sorted\n                if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;\n                else hi = mid - 1;\n            }\n        }\n        return -1;\n    }\n}\n",
      why: `<p>This is the popular one-pass version, and it is correct with <code>nums[lo] &lt;= nums[mid]</code>. With <code>&lt;</code>, the case <code>lo == mid</code> (a range of one or two values) is sent to the "right half is sorted" branch, which is false for [3, 1]: the code then decides the target 1 cannot be to the right of <code>mid</code> and gives up. Every inequality in the one-pass version carries a boundary case, which is why the two-search version is easier to get right.</p>`,
      test: { a: [[3, 1], 1], e: 1 }
    },
    {
      id: "w3", label: "Sending target = last to the left run", defect: "off-by-one",
      find: "return target <= last ? find(nums, start, n, target) : find(nums, 0, start, target);",
      replace: "return target < last ? find(nums, start, n, target) : find(nums, 0, start, target);",
      why: `<p>The last value belongs to the right run, so a target equal to it must be searched there. With <code>&lt;</code> it is searched in the left run, which never contains it, and for an unrotated array the left run is empty. The single-element array [1] with target 1 already fails.</p>`,
      test: { a: [[1], 1], e: 0 }, stress: true
    }
  ],
  variations: [
    `<p><b>Find Minimum in Rotated Sorted Array (LeetCode 153):</b> exactly the first search; return <code>nums[start]</code>.</p>`,
    `<p><b>The one-pass version:</b> at each step one half of <code>[lo, hi]</code> is sorted (<code>nums[lo] &lt;= nums[mid]</code> means the left half); check whether the target lies inside that sorted half's value range and discard the other half otherwise. Same O(log n), more boundary cases.</p>`,
    `<p><b>With duplicates (LeetCode 81):</b> when <code>nums[mid]</code> equals the last value you cannot tell which run <code>mid</code> is in, so shrink <code>hi</code> by one. The worst case (all values equal but one) becomes O(n).</p>`,
    `<p><b>Find Peak Element (LeetCode 162):</b> another array that is not sorted but still has a monotone question at each index, "is nums[i] &lt; nums[i + 1]?", so the same template applies.</p>`
  ],
  explain: `<p>"The array is two sorted runs, and every value in the left run is bigger than every value in the right run, including the last element. So the question 'is this value at most the last one?' is false on the left run and true on the right run: it's monotone, and I can binary search for its first true index, which is the minimum. I search the range zero to n minus one, because the last index always qualifies. Then if the target is at most the last value, it can only be in the right run, from that start to the end; otherwise it can only be in the left run. That range is sorted, so I run the normal lower-bound search there and check the value I land on. Each search keeps the usual invariant and shrinks the range every step. Two searches, O(log n) time, O(1) space. I'd test an unrotated array, a rotation by one, a single element, and a target equal to the last value."</p>`,
  followups: [
    { q: "What changes if values can repeat?", a: "If nums[mid] equals the last value, mid could be in either run, so you cannot discard half. Decrease hi by one and continue; it stays correct but degrades to O(n) on inputs like [1, 1, 1, 0, 1, 1]." },
    { q: "Can you do it in one pass?", a: "Yes: at each step one of the halves [lo, mid] or [mid, hi] is sorted (check nums[lo] <= nums[mid]); if the target lies within that half's range, keep it, otherwise keep the other half. Same complexity, more conditions to get exactly right." }
  ],
  insight: {
    trigger: "A sorted array that was rotated, or any array that is not sorted but where a comparison with a fixed reference splits it into two parts.",
    technique: "Binary search a monotone question against the last value to find the rotation point, then binary search inside the one run that can hold the target.",
    invariant: "Before lo every value exceeds the last value; from hi on every value is at most it; the last index always qualifies.",
    trap: "Comparing with nums[0] breaks the unrotated case; in one-pass versions nums[lo] < nums[mid] must be <=; a target equal to the last value lives in the right run."
  },
  related: ["P0704", "P0034", "P0074"]
};
