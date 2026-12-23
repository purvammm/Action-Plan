export default {
  id: "P0912",
  source: "LeetCode 912",
  site: "leetcode",
  num: 912,
  title: "Sort an Array",
  url: "https://leetcode.com/problems/sort-an-array/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["sorting", "divide-conquer"],
  module: "m07",

  contract: `<p>You get an integer array <code>nums</code>. Return the same values in non-decreasing order. The exercise is to write the sort yourself: library sorting such as <code>Arrays.sort</code> is not allowed, the running time must be O(n log n), and the extra space should be as small as you can make it. Sorting in place and returning <code>nums</code> is accepted.</p>`,
  clarify: [
    { q: "May I call Arrays.sort or a stream's sorted()?", a: "No. Any built-in sort defeats the purpose; the interviewer wants to see a comparison sort you can explain." },
    { q: "Can I sort in place and return the same array?", a: "Yes. Returning nums after sorting it is fine; you do not need a new array." },
    { q: "Are duplicates and negative numbers possible?", a: "Yes, both. Values lie in [−5·10⁴, 5·10⁴], and an input can be all one value. Duplicates are exactly what breaks a careless quicksort." },
    { q: "Does the sort need to be stable?", a: "Not here: two equal ints cannot be told apart. Stability matters when you sort objects by a key, so a stable merge is still a good habit." },
    { q: "Is O(n) extra space acceptable?", a: "Merge sort needs one buffer of n ints (200 KB at the maximum). If O(1) extra space is required, heapsort is the answer; say the trade-off aloud." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 5·10⁴ · −5·10⁴ ≤ <code>nums[i]</code> ≤ 5·10⁴ · no built-in sorting · O(n log n) time.</p>`,
  target: `<p>With n = 5·10⁴, a quadratic sort does up to n²/2 ≈ 1.25·10⁹ comparisons on a bad input (reverse order for insertion sort, sorted or all-equal input for a naive quicksort). O(n log n) is about 5·10⁴ × 16 = 8·10⁵ steps, over a thousand times less. The worst case matters, so prefer an algorithm whose O(n log n) bound holds for every input: merge sort or heapsort. The performance tests use a tight limit because n is small; the recorded run shows the reference finishing in a few milliseconds.</p>`,
  handExample: {
    input: "nums = [3, -1, 2, -1]",
    answer: "[-1, -1, 2, 3]",
    accept: ["[-1,-1,2,3]", "-1,-1,2,3", "-1 -1 2 3"],
    explain: `<p>Both copies of −1 come first, then 2, then 3. Duplicates stay in the output: sorting never removes values.</p>`
  },
  six: {
    contract: "Return nums in non-decreasing order without library sorting, in O(n log n) time and with little extra space; duplicates and negatives are allowed.",
    constraints: "n ≤ 5·10⁴ and |nums[i]| ≤ 5·10⁴. A quadratic worst case is about 1.25·10⁹ steps, so the bound must be O(n log n) for every input.",
    example: "[3, −1, 2, −1] → [−1, −1, 2, 3].",
    brute: "Insertion sort: grow a sorted prefix by shifting each new value left into place. O(n²) time in the worst case, O(1) extra space.",
    bottleneck: "Insertion sort moves a value one position per step. If both halves were already sorted, a single linear merge would place every value, and halving gives only about log₂ n levels.",
    invariant: "During a merge, buf[lo..k) holds the k − lo smallest values of the two runs, in order. It breaks if you mix half-open and closed bounds, or forget to copy the leftovers of a run."
  },
  hints: {
    h1: `<p>The quadratic sorts move values one step at a time. Suppose the left half and the right half of the array were each sorted already. How quickly could you produce the whole sorted array?</p>`,
    h2: `<p>Two sorted runs merge in linear time: compare the two front values and take the smaller. Keep a buffer and say what it holds after every step: the smallest values of both runs, in order. What must happen when one run runs out?</p>`,
    idea: `<p>Merge sort on half-open ranges <code>[lo, hi)</code>. Stop when the range has fewer than two values. Otherwise sort <code>[lo, mid)</code> and <code>[mid, hi)</code> recursively, merge them into one scratch array allocated once (take the left value on ties), copy the leftovers of whichever run remains, then copy <code>buf[lo..hi)</code> back.</p>`
  },
  steps: [
    { label: "Fix the range convention", html: `<p>Every range is half-open: <code>[lo, hi)</code> contains <code>hi − lo</code> values. A range with fewer than two values is already sorted, which is the base case. Allocate the scratch array <code>buf</code> once, in <code>sortArray</code>, so the merges do not create garbage.</p>` },
    { label: "Split", html: `<p>Take <code>mid = lo + (hi − lo) / 2</code>. The halves <code>[lo, mid)</code> and <code>[mid, hi)</code> are both non-empty and both strictly shorter than <code>[lo, hi)</code>, so the recursion always gets smaller. Sort each half recursively.</p>` },
    { label: "Merge two sorted runs", html: `<p>Walk <code>i</code> through the left run and <code>j</code> through the right run. Write the smaller front value to <code>buf[k++]</code>; on a tie take the left one (<code>&lt;=</code>), which keeps equal values in their original order. When one run is used up, copy the rest of the other run.</p>` },
    { label: "Copy back and return", html: `<p><code>System.arraycopy(buf, lo, nums, lo, hi − lo)</code> puts the merged range back into <code>nums</code>. After the top-level call, return <code>nums</code>.</p>` }
  ],
  correctness: `<p><b>Claim.</b> <code>mergeSort(lo, hi)</code> leaves <code>nums[lo..hi)</code> sorted and holding the same values. Proof by strong induction on the length <code>hi − lo</code>.</p>
<p><b>Base case.</b> A range of length 0 or 1 is sorted, and the call returns without touching it.</p>
<p><b>Inductive step.</b> For length at least 2, <code>lo &lt; mid &lt; hi</code>, so both halves are shorter and, by induction, sorted after the two recursive calls. It remains to show that <code>merge</code> is correct. <b>Invariant</b> of the merge loop: <code>buf[lo..k)</code> holds the <code>k − lo</code> smallest values of the two runs in sorted order, and the values not yet taken are exactly <code>nums[i..mid)</code> and <code>nums[j..hi)</code>. <b>Initialisation:</b> <code>k = lo</code>, the buffer part is empty, nothing is taken. <b>Maintenance:</b> each run is sorted, so its front value is its smallest remaining value; the smaller of the two fronts is the smallest value left overall, and it is at least as large as everything already in the buffer, so appending it keeps the buffer sorted and still the smallest values. <b>Termination:</b> when one run is empty, the other run's remaining values are sorted and all at least the last buffered value, so copying them in order gives <code>k = hi</code> with the whole range merged.</p>
<p>The top-level call on <code>[0, n)</code> therefore sorts the whole array.</p>`,
  complexity: `<p><b>Time.</b> A range of length n does O(n) work in its merge plus two calls on halves: T(n) = 2T(n/2) + cn. The recursion has ⌈log₂ n⌉ levels (16 for n = 5·10⁴), and the merges on one level touch every value once, so the total is O(n log n) for every input, sorted, reversed or all equal. <code>System.arraycopy</code> is a native copy, O(length) with a small constant.</p>
<p><b>Space.</b> One <code>int[] buf</code> of length n (4n bytes, 200 KB at the maximum) plus a recursion stack of depth ⌈log₂ n⌉, so O(n) extra. No collections and no boxing. Heapsort would bring the extra space down to O(1), at the price of stability and cache-friendliness.</p>`,
  traceNote: `<p>Each row is one merge. The code is top-down, but the rows come out bottom-up: a range is merged only after both of its halves have been merged. Check that every <code>merged</code> column is the sorted union of its two runs.</p>`,
  wrong: [
    {
      id: "w1", label: "Quicksort with the last value as pivot", defect: "too-slow",
      code: "class Solution {\n    public int[] sortArray(int[] nums) {\n        quickSort(nums, 0, nums.length - 1);\n        return nums;\n    }\n\n    // Sorts the closed range nums[lo..hi] around the last value.\n    private void quickSort(int[] nums, int lo, int hi) {\n        if (lo >= hi) return;\n        int pivot = nums[hi];\n        int store = lo;                            // nums[lo..store) < pivot\n        for (int i = lo; i < hi; i++) {\n            if (nums[i] < pivot) swap(nums, i, store++);\n        }\n        swap(nums, store, hi);                     // the pivot lands at its final index\n        quickSort(nums, lo, store - 1);\n        quickSort(nums, store + 1, hi);\n    }\n\n    private void swap(int[] a, int i, int j) {\n        int t = a[i];\n        a[i] = a[j];\n        a[j] = t;\n    }\n}\n",
      why: `<p>Quicksort is fast only when the pivot splits the range into two parts of similar size. On input that is already in order, the last value is the maximum of every range, so each partition peels off one value and recurses on the other n − 1. That is n + (n − 1) + … + 1 ≈ n²/2 comparisons, about 1.25·10⁹ for n = 5·10⁴, and a recursion n levels deep.</p>`,
      perf: 2
    },
    {
      id: "w2", label: "Mixing closed and half-open bounds", defect: "off-by-one",
      find: "        mergeSort(nums, buf, mid, hi);\n",
      replace: "        mergeSort(nums, buf, mid + 1, hi);       // closed-range habit\n",
      why: `<p>With half-open ranges the right half is <code>[mid, hi)</code>. Starting it at <code>mid + 1</code> is the habit from closed ranges <code>[lo, hi]</code>; here it leaves <code>nums[mid]</code> out of both recursive sorts, so the right run handed to <code>merge</code> is not sorted and the merge invariant fails. Two values still work by luck; three in reverse order do not.</p>`,
      test: { a: [[3, 2, 1]], e: [1, 2, 3] }
    },
    {
      id: "w3", label: "Forgetting the leftovers of the left run", defect: "invariant",
      find: "        while (i < mid) buf[k++] = nums[i++];      // leftovers of the left run\n",
      replace: "",
      why: `<p>The main loop stops as soon as one run is empty, with <code>k &lt; hi</code> whenever the other run still has values. Only the right run's leftovers are copied, so when the largest values sit in the left run, <code>buf</code> keeps stale contents (zeros at first) and those are copied back into <code>nums</code>. The termination step of the invariant needs <code>k = hi</code>.</p>`,
      test: { a: [[2, 1]], e: [1, 2] }, stress: true
    },
    {
      id: "w4", label: "A random pivot with a two-way partition", defect: "too-slow",
      code: "import java.util.concurrent.ThreadLocalRandom;\n\nclass Solution {\n    public int[] sortArray(int[] nums) {\n        quickSort(nums, 0, nums.length - 1);\n        return nums;\n    }\n\n    private void quickSort(int[] nums, int lo, int hi) {\n        if (lo >= hi) return;\n        swap(nums, ThreadLocalRandom.current().nextInt(lo, hi + 1), hi);   // random pivot, moved to the end\n        int pivot = nums[hi];\n        int store = lo;                            // nums[lo..store) < pivot\n        for (int i = lo; i < hi; i++) {\n            if (nums[i] < pivot) swap(nums, i, store++);\n        }\n        swap(nums, store, hi);\n        quickSort(nums, lo, store - 1);\n        quickSort(nums, store + 1, hi);\n    }\n\n    private void swap(int[] a, int i, int j) {\n        int t = a[i];\n        a[i] = a[j];\n        a[j] = t;\n    }\n}\n",
      why: `<p>A random pivot fixes sorted input but not duplicates. When every value is equal, no value is smaller than the pivot, so the partition again puts everything on one side and the recursion shrinks by one value per level: about n²/2 comparisons. A three-way partition (smaller, equal, larger) or merge sort avoids this; judges include all-equal inputs on purpose.</p>`,
      perf: 3
    }
  ],
  variations: [
    `<p><b>Heapsort:</b> build a max-heap inside the array (sift down from index n/2 − 1 to 0), then repeatedly swap the maximum to the end and sift the new root down. O(n log n) in the worst case with O(1) extra space, but not stable and slower in practice because it jumps around memory.</p>`,
    `<p><b>Quicksort done properly:</b> a random pivot and a three-way partition (values smaller than, equal to and larger than the pivot) give O(n log n) expected time on every input, including all-equal arrays. Recurse into the smaller part first to keep the stack at O(log n).</p>`,
    `<p><b>Counting sort (M7.3):</b> the values lie in a range of only 10⁵ + 1, so counting how often each value occurs and writing them out in order takes O(n + range) time. The constraint on values, not the algorithm, makes linear time possible.</p>`,
    `<p><b>Count of Smaller Numbers After Self (LeetCode 315):</b> the same merge, but while merging you also count how many right-run values jump ahead of each left-run value. Merge sort as a tool, revisited in M24.</p>`
  ],
  explain: `<p>"First I checked the constraints: up to fifty thousand values, and no library sort. A quadratic sort could do over a billion comparisons on a bad input, so I want O(n log n) for every input, not just on average. That rules out a naive quicksort, which goes quadratic on sorted or all-equal arrays. I'll use merge sort with half-open ranges. A range with fewer than two values is already sorted. Otherwise I split at the midpoint, sort both halves recursively, and merge them through one buffer that I allocate once. The merge invariant is that the buffer holds the smallest values of both runs, in order; I take the left value on ties, which keeps it stable, and when one run is empty I copy the rest of the other. That's log n levels with linear work per level, so O(n log n) time, and O(n) extra space for the buffer. I'd test one element, two elements in reverse, all-equal values, and an already sorted array."</p>`,
  followups: [
    { q: "Can you sort with O(1) extra space and still guarantee O(n log n)?", a: "Heapsort. Build a max-heap in place in O(n), then n times swap the root to the end of the unsorted part and sift down in O(log n). It is not stable, and its memory access pattern makes it slower than merge sort in practice." },
    { q: "What does Java's own Arrays.sort do, and why are primitives and objects different?", a: "For int[] the JDK 21 Javadoc names a Dual-Pivot Quicksort, which needs no stability because equal ints are indistinguishable. For Object[] and List.sort it uses TimSort, a stable merge sort that is fast on partly sorted data, because stability is observable for objects." }
  ],
  insight: {
    trigger: "Sort without the library with an O(n log n) guarantee, or a problem that needs the merge step itself (counting inversions, merging k lists).",
    technique: "Merge sort on half-open ranges with one reusable buffer; heapsort when extra space must be O(1).",
    invariant: "The buffer holds the smallest values of both runs in order; copy the leftovers of both runs before copying back.",
    trap: "A quicksort with a fixed pivot (sorted input) or a two-way partition (all-equal input) turns quadratic."
  },
  related: ["P0215", "P0315", "P0973"]
};
