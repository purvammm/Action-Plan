export default {
  id: "P0315",
  source: "LeetCode 315",
  site: "leetcode",
  num: 315,
  title: "Count of Smaller Numbers After Self",
  url: "https://leetcode.com/problems/count-of-smaller-numbers-after-self/",
  difficulty: "Hard",
  tier: 3,
  minutes: 30,
  patterns: ["range-query", "sorting"],
  module: "m24",

  contract: `<p>You get an integer array <code>nums</code>. Return a list <code>counts</code> of the same length in which <code>counts[i]</code> is the number of positions <code>j &gt; i</code> with <code>nums[j] &lt; nums[i]</code>: how many values to the right of position i are strictly smaller than the value at i.</p>`,
  clarify: [
    { q: "Strictly smaller, or smaller or equal?", a: "Strictly smaller. An equal value to the right does not count, so [-1, -1] gives [0, 0]." },
    { q: "Only values to the right?", a: "Yes, only positions after i. The last count is always 0." },
    { q: "Can values be negative?", a: "Yes, from −10⁴ to 10⁴. A tree indexed directly by value would need an offset; compressing the values to ranks 1..m works for any range." },
    { q: "Can a count overflow an int?", a: "No. A count is at most n − 1 < 10⁵. Their sum, the number of inversions, can reach about 5·10⁹, but nothing here adds them up." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁴ ≤ <code>nums[i]</code> ≤ 10⁴</p>`,
  target: `<p>Comparing every pair is n(n − 1)/2 ≈ 5·10⁹ comparisons for n = 10⁵: far too slow. O(n log n) is the target: n insertions and n counting queries on a structure where both cost O(log n). A Fenwick tree over the value ranks does this in about 2 · 10⁵ · 15 = 3·10⁶ steps; merge sort with counting is the other O(n log n) route.</p>`,
  handExample: {
    input: "nums = [3, 1, 2, 1]",
    answer: "[3, 0, 1, 0]",
    accept: ["[3, 0, 1, 0]", "3, 0, 1, 0", "3 0 1 0"],
    explain: `<p>To the right of 3 are 1, 2 and 1, all smaller: 3. To the right of the first 1 are 2 and 1, and neither is strictly smaller: 0. To the right of 2 is one 1: 1. The last position has nothing to its right: 0.</p>`
  },
  six: {
    contract: "For each index i, count the positions j > i with nums[j] < nums[i] (strictly smaller); return the counts in index order.",
    constraints: "n ≤ 10⁵ and values in ±10⁴: O(n log n); each count fits in an int.",
    example: "[3, 1, 2, 1] → [3, 0, 1, 0].",
    brute: "For each i, scan every j > i: O(n²), about 5·10⁹ comparisons for n = 10⁵.",
    bottleneck: "Every scan recounts the same right-hand values. Walking from the right, we only need 'how many values seen so far are below x?', which a Fenwick tree over value ranks answers in O(log n).",
    invariant: "Before index i is processed, the tree counts exactly the values nums[i+1..n−1] by rank, so prefix(rank − 1) is the answer for i. It breaks with prefix(rank), which counts equal values, or with a walk from the left, which counts the wrong side."
  },
  hints: {
    h1: `<p>Process the array from right to left. When you reach position i, which values do you need to ask about, and what exactly is the question?</p>`,
    h2: `<p>You need "how many of the values already passed are less than <code>nums[i]</code>?". Keep a count for every possible value and ask for a prefix sum of those counts. A Fenwick tree gives both the update and the prefix sum in O(log n). How do you turn values from −10⁴ to 10⁴ into tree indices that start at 1?</p>`,
    idea: `<p>Sort a copy, remove duplicates, and give each value the 1-based rank <code>Arrays.binarySearch(...) + 1</code>. Walk i from n − 1 down to 0: <code>counts[i] = prefix(rank − 1)</code>, then <code>add(rank)</code>. In the Fenwick tree, <code>prefix</code> moves with <code>i -= i &amp; -i</code> and <code>add</code> with <code>i += i &amp; -i</code>; index 0 is never used.</p>`
  },
  steps: [
    { label: "Compress the values to ranks", html: `<p>Clone and sort the array, then remove duplicates in place, so <code>sorted[0..m)</code> holds the m distinct values in increasing order. The rank of a value is its position in that prefix plus 1, found with <code>Arrays.binarySearch(sorted, 0, m, x) + 1</code>. Ranks keep the order (a &lt; b exactly when rank(a) &lt; rank(b)), and equal values get the same rank.</p>` },
    { label: "Set up the Fenwick tree", html: `<p><code>tree</code> has m + 1 slots, and slot i stores how many values seen so far have a rank in (i − lowbit(i), i], where lowbit(i) = <code>i &amp; -i</code> is the lowest set bit. <code>prefix(i)</code> adds slots while removing the lowest bit; <code>add(i)</code> increments slots while adding it. Both stop after at most ⌊log₂ m⌋ + 1 steps.</p>` },
    { label: "Walk from the right: query, then add", html: `<p>For i = n − 1 down to 0, the tree holds exactly the values to the right of i. <code>prefix(rank − 1)</code> counts those with a smaller rank, which is the answer for i. Then <code>add(rank)</code> puts <code>nums[i]</code> in, ready for i − 1.</p>` },
    { label: "Return the counts in index order", html: `<p>The counts are produced from the right, so write them into an <code>Integer[]</code> by index and return <code>Arrays.asList(counts)</code>, a list view of that array with no copying.</p>` }
  ],
  correctness: `<p><b>The Fenwick tree.</b> Slot i covers the ranks (i − lowbit(i), i]. Removing the lowest set bit of r again and again visits slots whose intervals tile (0, r] without overlap, so <code>prefix(r)</code> is exactly the number of stored values with rank at most r. Adding the lowest set bit to r visits exactly the slots whose interval contains r, so <code>add(r)</code> keeps every slot correct.</p>
<p><b>Invariant.</b> Just before index i is processed, the tree counts the ranks of <code>nums[i+1..n−1]</code>, each value once.</p>
<p><b>Initialisation.</b> At i = n − 1 nothing is to the right and every slot is 0.</p>
<p><b>Maintenance.</b> Ranks preserve order and equal values share a rank, so a value to the right is strictly smaller than <code>nums[i]</code> exactly when its rank is at most rank − 1. By the invariant, <code>prefix(rank − 1)</code> counts precisely those values. Adding <code>nums[i]</code> afterwards makes the tree hold <code>nums[i..n−1]</code>, which is the invariant for i − 1. Querying before adding matters only for clarity here: the value at i has rank r, which <code>prefix(r − 1)</code> would not count anyway.</p>
<p><b>Termination.</b> After i = 0 every count has been written once, at its own index.</p>`,
  complexity: `<p><b>Time.</b> Cloning is O(n) and <code>Arrays.sort</code> on an <code>int[]</code> (dual-pivot quicksort) is O(n log n). Removing duplicates is one O(n) pass. Each of the n positions does one binary search, O(log m), one <code>prefix</code> and one <code>add</code>, each at most ⌊log₂ m⌋ + 1 ≤ 15 steps for m ≤ 20 001. Total O(n log n).</p>
<p><b>Space.</b> O(n): the sorted copy, the tree of m + 1 ≤ n + 1 ints and the <code>Integer[]</code> of counts. Counts above 127 are new <code>Integer</code> objects (Java caches only −128 to 127), about 16 bytes each.</p>`,
  traceNote: `<p>The walk runs from the right. In each row, "smaller" is computed from the tree before the value at i is added, and it equals the number of entries in "values to the right" that are below <code>nums[i]</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting equal values as smaller", defect: "off-by-one",
      find: "counts[i] = prefix(tree, rank - 1);              // strictly smaller: ranks 1 .. rank - 1",
      replace: "counts[i] = prefix(tree, rank);                  // ranks 1 .. rank",
      why: `<p><code>prefix(rank)</code> counts every value with rank at most <code>rank</code>, which includes the values equal to <code>nums[i]</code>. The contract asks for strictly smaller values, so <code>[-1, -1]</code> must give <code>[0, 0]</code>, but this version counts the second −1 for the first one.</p>`,
      test: { a: [[-1, -1]], e: [0, 0] }, stress: true
    },
    {
      id: "w2", label: "Walking from the left", defect: "invariant",
      find: "for (int i = n - 1; i >= 0; i--)", replace: "for (int i = 0; i < n; i++)",
      why: `<p>Walking from the left fills the tree with the values <i>before</i> position i, so the program counts smaller values to the left. The invariant names the right-hand side, so the walk must start at the right end. For <code>[2, 1]</code> the 2 is processed first, when the tree is still empty.</p>`,
      test: { a: [[2, 1]], e: [1, 0] }
    },
    {
      id: "w3", label: "Ranks that start at 0", defect: "edge-case",
      find: "int rank = Arrays.binarySearch(sorted, 0, m, nums[i]) + 1;   // 1-based",
      replace: "int rank = Arrays.binarySearch(sorted, 0, m, nums[i]);       // 0-based, like an array index",
      why: `<p>A Fenwick tree must start at index 1. The smallest value gets rank 0 here, and <code>add(tree, 0)</code> never ends: <code>0 &amp; -0</code> is 0, so <code>i += i &amp; -i</code> leaves i at 0 forever. Even the one-element array <code>[1]</code> runs until the time limit stops it.</p>`,
      test: { a: [[1]], e: [0] }
    },
    {
      id: "w4", label: "Two nested loops", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<Integer> countSmaller(int[] nums) {\n        List<Integer> counts = new ArrayList<>();\n        for (int i = 0; i < nums.length; i++) {\n            int count = 0;\n            for (int j = i + 1; j < nums.length; j++) if (nums[j] < nums[i]) count++;\n            counts.add(count);\n        }\n        return counts;\n    }\n}\n",
      why: `<p>Correct, and the obvious first version. For n = 10⁵ it makes n(n − 1)/2 ≈ 5·10⁹ comparisons, and on random values the branch <code>nums[j] &lt; nums[i]</code> is unpredictable, which makes each one slower still. It runs far past the limit on the first performance test.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Merge sort with counting:</b> sort (value, index) pairs with merge sort. When an element of the left half is written out, every element of the right half already written is smaller and was to its right, so add that number to its count. O(n log n) time and O(n) extra space, with no compression.</p>`,
    `<p><b>Reverse Pairs (LeetCode 493):</b> count pairs i &lt; j with <code>nums[i] &gt; 2·nums[j]</code>. The same right-to-left Fenwick walk works over compressed values, but <code>2·nums[j]</code> overflows an int for values near 2³¹, so compute it in <code>long</code>.</p>`,
    `<p><b>Count of Range Sum (LeetCode 327):</b> count pairs of prefix sums whose difference lies in [lower, upper]. Compress the prefix sums and, for each new prefix, ask the Fenwick tree for the count in a value window instead of a prefix.</p>`,
    `<p><b>Values up to 10⁹:</b> nothing changes in the algorithm, because compression maps any values to ranks 1..m with m ≤ n. A tree indexed directly by value would need 2·10⁹ slots.</p>`
  ],
  explain: `<p>"For each position I need how many smaller values lie to its right. Comparing all pairs is n squared, five billion steps for a hundred thousand values, so I walk from the right and keep the values I've passed in a Fenwick tree that counts them by value. Values can be negative, so I compress them: sort a copy, remove duplicates and use the binary-search position plus one as the rank, because a Fenwick tree starts at index one. At each position I query the prefix count up to rank minus one, which is exactly the strictly smaller values seen so far, and then I add the current rank. The invariant is that before position i the tree holds exactly the values to the right of i. Sorting is n log n, and each query and update is log n, so n log n overall with linear space. I'd test equal values, a single element, a decreasing array, and the extreme values."</p>`,
  followups: [
    { q: "How would you do it without a Fenwick tree?", a: "Merge sort over (value, index) pairs. During each merge, when an element from the left half is written, every right-half element already written is smaller and lies to its right, so add that number to the element's count. O(n log n) time, O(n) extra space." },
    { q: "What if you needed the count of larger numbers before each position instead?", a: "Walk from the left and ask for the number of values seen so far with rank above r: the total seen minus prefix(r). It is the same tree with the direction and the side of the query flipped." }
  ],
  insight: {
    trigger: "For every element, count the later (or earlier) elements that are smaller or larger, with n up to 10⁵.",
    technique: "Walk from the right with a Fenwick tree over compressed value ranks; prefix(rank − 1) counts the strictly smaller values already passed.",
    invariant: "Before position i, the tree holds exactly the ranks of nums[i+1..n−1].",
    trap: "prefix(rank) counts equal values, a 0-based rank makes the update loop forever, and a walk from the left counts the wrong side."
  },
  related: ["P0493", "P0327", "P0307", "P2407"]
};
