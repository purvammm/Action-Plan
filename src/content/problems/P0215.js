export default {
  id: "P0215",
  source: "LeetCode 215",
  site: "leetcode",
  num: 215,
  title: "Kth Largest Element in an Array",
  url: "https://leetcode.com/problems/kth-largest-element-in-an-array/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["quickselect", "heap", "sorting"],
  module: "m07",

  contract: `<p>You get an integer array <code>nums</code> and an integer <code>k</code>. Return the value that would sit at position k if the array were sorted from largest to smallest. Equal values occupy separate positions, so this is the k-th largest element, not the k-th largest distinct value. The problem asks whether you can do it without sorting.</p>`,
  clarify: [
    { q: "Do duplicates count separately?", a: "Yes. In [3, 3, 2] the first and second largest are both 3, and the third largest is 2." },
    { q: "Is k always valid?", a: "Yes, 1 ≤ k ≤ n. k = 1 asks for the maximum and k = n for the minimum." },
    { q: "May I change the input array?", a: "Yes, rearranging nums is allowed. If it were not, quickselect would need a copy (O(n) space) or you would use a heap." },
    { q: "Is O(n log n) acceptable?", a: "Sorting passes, but the expected answer is better: a heap of size k in O(n log k), or quickselect in O(n) expected time." }
  ],
  constraints: `<p>1 ≤ <code>k</code> ≤ <code>nums.length</code> ≤ 10⁵ · −10⁴ ≤ <code>nums[i]</code> ≤ 10⁴.</p>`,
  target: `<p>n = 10⁵: sorting costs about 1.7·10⁶ comparisons and passes, so state it first. The follow-up is O(n): quickselect partitions like quicksort but continues into one side only. Its danger is the worst case. A partition that keeps shrinking the range by only a few values costs about n²/2 = 5·10⁹ steps, and both sorted input (with a fixed pivot) and repeated values (with a two-way partition) cause exactly that, so the pivot must be random and the partition three-way.</p>`,
  handExample: {
    input: "nums = [4, 1, 4, 2, 5], k = 3",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>From largest to smallest the values are 5, 4, 4, 2, 1. The third position holds 4: the two 4s take positions 2 and 3 separately.</p>`
  },
  six: {
    contract: "Return the value at position k of the array sorted in descending order; duplicates take separate positions.",
    constraints: "n ≤ 10⁵, values within ±10⁴. Sorting passes; the goal is O(n) expected or O(n log k).",
    example: "[4, 1, 4, 2, 5], k = 3 → 4 (order 5, 4, 4, 2, 1).",
    brute: "Sort a copy and return sorted[n − k]: O(n log n) time, O(n) or O(log n) space.",
    bottleneck: "Sorting orders every value, but we need only one position. A partition tells us which side holds that position, so we can drop the other side.",
    invariant: "The target index n − k stays inside [lo, hi], with smaller-or-equal values to the left and larger-or-equal values to the right. It breaks into quadratic time with a fixed pivot on sorted input or a two-way partition on equal values."
  },
  hints: {
    h1: `<p>The answer is the value at index n − k of the sorted array. Quicksort's partition step puts one value at its final sorted index. Do you need to sort both sides afterwards?</p>`,
    h2: `<p>After partitioning around a pivot, you know where the block of values equal to the pivot ends up. Compare the target index n − k with that block: it tells you which part holds the answer. Keep the invariant "the target index lies in [lo, hi]".</p>`,
    idea: `<p>Quickselect: pick a random pivot in <code>[lo, hi]</code>, three-way partition the range into smaller, equal and larger parts (<code>lt</code>, <code>gt</code>), then set <code>hi = lt − 1</code> if the target is left of the equal block, <code>lo = gt + 1</code> if it is right of it, and return the pivot otherwise. Expected O(n).</p>`
  },
  steps: [
    { label: "Turn k-th largest into an index", html: `<p>The k-th largest value sits at index <code>target = n − k</code> of the array sorted in ascending order. From here on we look for the value that belongs at <code>target</code>.</p>` },
    { label: "Pick a random pivot", html: `<p><code>ThreadLocalRandom.current().nextInt(lo, hi + 1)</code> chooses an index in the current range. A random choice means no fixed input can force bad pivots every time.</p>` },
    { label: "Partition three ways", html: `<p>Walk <code>i</code> through the range, keeping <code>[lo, lt)</code> smaller than the pivot, <code>[lt, i)</code> equal, and <code>(gt, hi]</code> larger. A smaller value swaps to <code>lt</code>; a larger value swaps to <code>gt</code> (and <code>i</code> stays, because the swapped-in value is not yet examined).</p>` },
    { label: "Keep only the side with the target", html: `<p>If <code>target &lt; lt</code>, set <code>hi = lt − 1</code>. If <code>target &gt; gt</code>, set <code>lo = gt + 1</code>. Otherwise the target index lies in the equal block, so the answer is the pivot.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the start of each round, <code>lo ≤ target ≤ hi</code>, every value left of <code>lo</code> is at most every value in <code>nums[lo..hi]</code>, and every value right of <code>hi</code> is at least every value in it. So the value that belongs at index <code>target</code> in sorted order is inside <code>nums[lo..hi]</code>, at the same index once that range is sorted.</p>
<p><b>Initialisation.</b> <code>lo = 0</code>, <code>hi = n − 1</code>, and <code>0 ≤ n − k ≤ n − 1</code> because 1 ≤ k ≤ n. Nothing lies outside the range.</p>
<p><b>Maintenance.</b> After the partition, <code>[lo, lt)</code> holds the values below the pivot, <code>[lt, gt]</code> the values equal to it and <code>(gt, hi]</code> the values above it. In sorted order the equal values occupy exactly the indices <code>lt..gt</code>, so if <code>target</code> is among them the answer is the pivot. If <code>target &lt; lt</code>, the answer is among the smaller values, and the new range <code>[lo, lt − 1]</code> keeps the invariant because everything cut off on the right is larger. The case <code>target &gt; gt</code> is symmetric.</p>
<p><b>Termination.</b> The equal block contains at least the pivot itself, so every round that does not return shrinks <code>[lo, hi]</code> by at least one value. The range cannot become empty while it contains <code>target</code>, so the loop returns.</p>`,
  complexity: `<p><b>Time.</b> One partition of a range of length m costs O(m). Call a round good if the pivot's rank lies in the middle half of the range; then at most 3/4 of the range survives. A random pivot is good with probability at least 1/2, so on average at most two rounds pass between good rounds, and the expected total work is at most about 2(n + 3n/4 + 9n/16 + …) = 8n, which is O(n). The worst case is still O(n²) if every pivot is unlucky, but that is vanishingly unlikely. Three-way partitioning matters for duplicates: when all values are equal, the first round puts them all in the equal block and returns.</p>
<p><b>Space.</b> O(1) extra: the loop is iterative and partitions in place. A min-heap of size k (<code>PriorityQueue&lt;Integer&gt;</code>) would cost O(n log k) time and O(k) space, with each value boxed as an <code>Integer</code>.</p>`,
  traceNote: `<p>The pivots are random, so your own run will show different rows. In every row, check that the target index stays inside <code>[lo, hi]</code> and that the next range is the part on the target's side of the equal block.</p>`,
  wrong: [
    {
      id: "w1", label: "A fixed pivot: always the last value", defect: "too-slow",
      find: "            int pivot = nums[ThreadLocalRandom.current().nextInt(lo, hi + 1)];\n",
      replace: "            int pivot = nums[hi];                      // always the last value\n",
      why: `<p>Correct, but on input that is already in order the last value is the maximum of the range, so each round removes only the block equal to it (here about five values) and scans everything else again. Looking for the minimum (k = n) then takes about n²/10 = 10⁹ steps instead of a few hundred thousand. A random pivot makes such a bad sequence of rounds very unlikely on every input.</p>`,
      perf: 2
    },
    {
      id: "w2", label: "A random pivot with a two-way partition", defect: "too-slow",
      code: "import java.util.concurrent.ThreadLocalRandom;\n\nclass Solution {\n    public int findKthLargest(int[] nums, int k) {\n        int target = nums.length - k;\n        int lo = 0, hi = nums.length - 1;\n        while (true) {\n            swap(nums, ThreadLocalRandom.current().nextInt(lo, hi + 1), hi);   // random pivot, moved to the end\n            int pivot = nums[hi], store = lo;          // nums[lo..store) < pivot\n            for (int i = lo; i < hi; i++) {\n                if (nums[i] < pivot) swap(nums, i, store++);\n            }\n            swap(nums, store, hi);                     // the pivot is now at index store\n            if (target < store) hi = store - 1;\n            else if (target > store) lo = store + 1;\n            else return nums[store];\n        }\n    }\n\n    private static void swap(int[] a, int i, int j) {\n        int t = a[i];\n        a[i] = a[j];\n        a[j] = t;\n    }\n}\n",
      why: `<p>This is the textbook Lomuto partition: values smaller than the pivot go left, everything else right. With many equal values, no value is smaller than the pivot, so the pivot lands at <code>lo</code> and the range shrinks by one per round. For 10⁵ equal values and k = n/2 that is about 3.75·10⁹ comparisons. The three-way partition puts all equal values in one block and finishes in one round.</p>`,
      perf: 3
    },
    {
      id: "w3", label: "Finding the k-th smallest instead", defect: "contract",
      find: "int target = nums.length - k;",
      replace: "int target = k - 1;",
      why: `<p>Index k − 1 of the ascending order is the k-th <i>smallest</i> value. The two agree only when the answer happens to be the median, so a quick test on a sorted example can hide the bug. Translate "k-th largest" into the index n − k before writing any loop.</p>`,
      test: { a: [[1, 2], 1], e: 2 }, stress: true
    }
  ],
  variations: [
    `<p><b>A min-heap of size k:</b> offer every value and poll whenever the heap holds k + 1; the root is then the k-th largest. O(n log k) time, O(k) space, works on a stream, and has no bad inputs.</p>`,
    `<p><b>Counting:</b> the values lie in [−10⁴, 10⁴], so an array of 20 001 counters and a scan from the top finds the answer in O(n + range), a linear-time sort idea from M7.3.</p>`,
    `<p><b>K Closest Points to Origin (LeetCode 973) and Top K Frequent Elements (LeetCode 347):</b> the same selection, with the key being a distance or a frequency.</p>`,
    `<p><b>Median of medians:</b> choosing the pivot as the median of group medians guarantees O(n) in the worst case. It is slower in practice and rarely expected in interviews; know that it exists.</p>`
  ],
  explain: `<p>"The k-th largest is the value at index n minus k of the sorted array, so sorting gives an O(n log n) answer. I can do better because I only need one position. Quickselect partitions around a pivot and then continues into the one side that holds the target index. I pick the pivot at random and partition three ways, smaller, equal and larger, because a fixed pivot goes quadratic on sorted input and a two-way partition goes quadratic when values repeat. After each partition, if the target is left of the equal block I keep the left part, if it's right I keep the right part, and otherwise the pivot is the answer. The invariant is that the target index stays inside the range, with smaller values to its left and larger to its right. Expected time is O(n) and extra space is O(1). If they wanted no worst case, I'd use a min-heap of size k for O(n log k). I'd test k equal to one, k equal to n, all equal values, and sorted input."</p>`,
  followups: [
    { q: "Why is quickselect O(n) on average but quicksort O(n log n)?", a: "Quicksort recurses into both sides, so every level of the recursion costs n in total. Quickselect keeps one side, so the work shrinks geometrically, n + 3n/4 + … on good rounds, which sums to O(n)." },
    { q: "When would you prefer the heap?", a: "When the data arrives as a stream, when the input must not be reordered, or when a guaranteed O(n log k) matters more than the expected O(n): the heap has no bad inputs." }
  ],
  insight: {
    trigger: "Find the k-th smallest or largest value, or a median, and a full sort is more than you need.",
    technique: "Quickselect with a random pivot and a three-way partition (or a heap of size k).",
    invariant: "The target index stays in [lo, hi]; everything left of lo is no larger and everything right of hi is no smaller.",
    trap: "A fixed pivot on sorted input, or a two-way partition on repeated values, makes quickselect quadratic; k-th largest is index n − k, not k − 1."
  },
  related: ["P0973", "P0347", "P0912"]
};
