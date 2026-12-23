export default {
  id: "P0347",
  source: "LeetCode 347",
  site: "leetcode",
  num: 347,
  title: "Top K Frequent Elements",
  url: "https://leetcode.com/problems/top-k-frequent-elements/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["heap", "hashing", "linear-sort"],
  module: "m07",

  contract: `<p>You get an integer array <code>nums</code> and an integer <code>k</code>. Return the <code>k</code> values that occur most often in <code>nums</code>, in any order. The input guarantees that the answer is unique: the k-th and (k + 1)-th highest frequencies are never equal. The follow-up asks for something faster than O(n log n).</p>`,
  clarify: [
    { q: "Do I return the values or their counts?", a: "The values, each once, in any order." },
    { q: "What if two values tie at the edge of the top k?", a: "That never happens: the answer is guaranteed to be unique. Ties inside the top k are fine, because both values are returned." },
    { q: "How large can k be?", a: "Between 1 and the number of distinct values, so returning every distinct value is possible." },
    { q: "Are negative values and zero allowed?", a: "Yes, values lie in [−10⁴, 10⁴]. A HashMap handles them; an array indexed by value would need an offset." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁴ ≤ <code>nums[i]</code> ≤ 10⁴ · 1 ≤ <code>k</code> ≤ number of distinct values · the answer is unique · aim for better than O(n log n).</p>`,
  target: `<p>n = 10⁵. Counting with a hash map is O(n). Sorting the distinct values by frequency costs O(d log d), which the follow-up asks us to beat. A min-heap of size k gives O(n + d log k). Bucket sort by frequency gives O(n), because a frequency is a whole number between 1 and n, a bounded range. What must be avoided is counting each distinct value with a fresh scan: up to 2·10⁴ distinct values times 10⁵ elements is 2·10⁹ steps.</p>`,
  handExample: {
    input: "nums = [8, 3, 8, 6, 3, 8, 2], k = 2",
    answer: "[8, 3]",
    accept: ["[8,3]", "[3,8]", "8,3", "3,8", "8 3", "3 8"],
    explain: `<p>Counts: 8 occurs 3 times, 3 occurs 2 times, 6 and 2 once each. The two most frequent are 8 and 3, in either order. The answer is unique because the second-highest count (2) is larger than the third (1).</p>`
  },
  six: {
    contract: "Return the k distinct values with the highest frequencies, in any order; the answer is unique.",
    constraints: "n ≤ 10⁵, values within ±10⁴, k ≤ number of distinct values; better than O(n log n) is asked for.",
    example: "[8, 3, 8, 6, 3, 8, 2], k = 2 → [8, 3] (counts 3 and 2).",
    brute: "Count with a HashMap, sort the distinct values by count in descending order, take the first k: O(n + d log d).",
    bottleneck: "The sort orders all d values by count, but counts are integers from 1 to n. Bucketing values by their count orders them in O(n) without comparisons.",
    invariant: "Reading buckets from frequency n downward, the answer so far holds exactly the values that occur more often than the current bucket. It breaks with a bucket array one slot short, or a heap ordered the wrong way."
  },
  hints: {
    h1: `<p>Split the task in two: first find how often each value occurs, then choose the k values with the largest counts. Which collection does the first part in one pass?</p>`,
    h2: `<p>A count is always an integer between 1 and n. If you grouped the values by their count, could you list them from most to least frequent without sorting? Alternatively, keep k candidates in a heap whose root is the weakest candidate.</p>`,
    idea: `<p>Count with <code>freq.merge(x, 1, Integer::sum)</code>. Create n + 1 buckets, where bucket f lists the values that occur exactly f times. Walk f from n down to 1, appending each bucket's values to the answer, until k values are collected. O(n) time and space.</p>`
  },
  steps: [
    { label: "Count each value", html: `<p>One pass with <code>Map&lt;Integer, Integer&gt; freq</code> and <code>freq.merge(x, 1, Integer::sum)</code>.</p>` },
    { label: "Bucket the values by count", html: `<p>Create a list of n + 1 empty lists, one per possible count 0..n (count 0 is never used, but the index stays simple). Put each distinct value into the bucket for its count. A value that occurs n times needs index n, so the list must have n + 1 slots.</p>` },
    { label: "Read the buckets from the top", html: `<p>For f = n, n − 1, …, 1, copy the values of bucket f into the answer, and stop once k values are collected. Because the answer is unique, the k-th position never falls inside a bucket.</p>` },
    { label: "Mention the heap version", html: `<p>A <code>PriorityQueue</code> of values ordered by count, smallest count at the root, trimmed to size k, gives O(n + d log k). It is the general tool when the key is not a small integer.</p>` }
  ],
  correctness: `<p><b>Counting.</b> After the first pass, <code>freq</code> maps each distinct value to its number of occurrences, by the obvious invariant of a single pass.</p>
<p><b>Buckets.</b> Every count lies in 1..n, so every distinct value lands in exactly one bucket, the one for its count.</p>
<p><b>Invariant.</b> When the loop reaches bucket f, <code>top[0..size)</code> holds exactly the values whose count is greater than f. <b>Initialisation:</b> at f = n nothing occurs more than n times and <code>size = 0</code>. <b>Maintenance:</b> adding bucket f adds exactly the values with count f, so the invariant holds for f − 1. <b>Termination:</b> the loop stops once <code>size = k</code>. Then the answer consists of every value with count greater than some f, plus none with count equal to it; since the answer is unique, these are the k most frequent values.</p>`,
  complexity: `<p><b>Time.</b> Counting is n <code>merge</code> calls, O(1) on average each, so O(n) expected. Creating n + 1 empty <code>ArrayList</code>s is O(n) (an empty list allocates no backing array until its first add). Placing d ≤ n values costs O(d), and the scan visits at most n buckets and k values. Total O(n) expected.</p>
<p><b>Space.</b> The map holds d entries with boxed keys and values; the buckets hold d boxed values plus n + 1 list objects, a few megabytes at n = 10⁵. A heap of size k needs only O(d + k) besides the map, which is better when n is huge and d is small.</p>`,
  traceNote: `<p>Only non-empty buckets are shown. The scan starts at the highest possible count, n = 10, and stops as soon as three values are collected, without looking at the bucket for count 1.</p>`,
  wrong: [
    {
      id: "w1", label: "A bucket list one slot short", defect: "off-by-one",
      find: "        for (int f = 0; f <= nums.length; f++) byFreq.add(new ArrayList<>());\n",
      replace: "        for (int f = 0; f < nums.length; f++) byFreq.add(new ArrayList<>());\n",
      why: `<p>Counts run from 1 to n, so bucket indices must reach n, which needs n + 1 slots. With n slots, any value that occurs n times, for example the only value of a one-element array, has no bucket, and <code>byFreq.get(n)</code> throws <code>IndexOutOfBoundsException</code>.</p>`,
      test: { a: [[1], 1], e: [1] }
    },
    {
      id: "w2", label: "A heap that keeps the least frequent", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] topKFrequent(int[] nums, int k) {\n        Map<Integer, Integer> freq = new HashMap<>();\n        for (int x : nums) freq.merge(x, 1, Integer::sum);\n        // Keep k candidates; poll() should remove the weakest one.\n        PriorityQueue<Integer> heap = new PriorityQueue<>((a, b) -> Integer.compare(freq.get(b), freq.get(a)));\n        for (int x : freq.keySet()) {\n            heap.offer(x);\n            if (heap.size() > k) heap.poll();\n        }\n        int[] top = new int[k];\n        for (int i = 0; i < k; i++) top[i] = heap.poll();\n        return top;\n    }\n}\n",
      why: `<p>To keep the k largest counts, the root must be the <i>smallest</i> count among the candidates, so that <code>poll</code> drops the weakest. This comparator orders by count descending, which puts the most frequent value at the root, and every trim throws away the best candidate. The heap ends with the k least frequent values.</p>`,
      test: { a: [[1, 1, 2], 1], e: [1] }, stress: true
    },
    {
      id: "w3", label: "Counting with Collections.frequency", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] topKFrequent(int[] nums, int k) {\n        List<Integer> list = new ArrayList<>();\n        for (int x : nums) list.add(x);\n        Map<Integer, Integer> freq = new HashMap<>();\n        for (int x : new HashSet<>(list)) freq.put(x, Collections.frequency(list, x));   // one full scan per distinct value\n        List<Integer> values = new ArrayList<>(freq.keySet());\n        values.sort((a, b) -> Integer.compare(freq.get(b), freq.get(a)));\n        int[] top = new int[k];\n        for (int i = 0; i < k; i++) top[i] = values.get(i);\n        return top;\n    }\n}\n",
      why: `<p><code>Collections.frequency</code> looks like a counting helper, but it scans the whole list on every call. Called once per distinct value, it does d × n steps: about 2·10⁴ × 10⁵ = 2·10⁹ <code>equals</code> calls on boxed values. One pass with <code>merge</code> counts everything in O(n).</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Top K Frequent Words (LeetCode 692):</b> ties are broken alphabetically and the output must be ordered, so use a heap or a sort with <code>Comparator.comparingInt(...).thenComparing(...)</code>; buckets would need sorting inside each bucket.</p>`,
    `<p><b>Quickselect on the distinct values:</b> partition by count around a random pivot to find the k-th largest count in O(d) expected time, then take everything at or above it.</p>`,
    `<p><b>A stream of values:</b> a map of counts plus a heap of size k gives the current top k at any time; for huge streams, approximate counters such as Count-Min Sketch trade exactness for memory.</p>`,
    `<p><b>Kth Largest Element (LeetCode 215):</b> the same selection with the value itself as the key.</p>`
  ],
  explain: `<p>"I'll split it into counting and selecting. Counting is one pass with a HashMap and merge. For selecting, sorting the distinct values by count would be O(d log d), and the follow-up wants better. A count is an integer between one and n, so I can bucket the values by count: an array of n plus one lists, where list f holds the values that occur exactly f times. Then I read the buckets from n downward and collect values until I have k. The invariant is that when I reach bucket f, I've collected exactly the values that occur more than f times, and since the answer is unique, the k-th position never splits a bucket. That's O(n) time and O(n) space. A min-heap of size k is the alternative at O(n plus d log k), and it's what I'd use if the keys weren't small integers. I'd test one element, all equal values, k equal to the number of distinct values, and negative numbers."</p>`,
  followups: [
    { q: "Why does the heap need the smallest count at the root?", a: "The heap holds candidates, and when it grows past k we must remove the weakest one. With the smallest count at the root, poll removes it in O(log k)." },
    { q: "What if ties at the k-th position were allowed?", a: "Define a tie rule, for example the smaller value first. Then use a heap or a sort with a comparator that breaks ties by value, or sort the values inside the boundary bucket and take only what fits." }
  ],
  insight: {
    trigger: "Return the k most frequent values, or rank items by a count that is bounded by n.",
    technique: "Count with a HashMap, then bucket sort by count (O(n)), or keep a min-heap of size k (O(n + d log k)).",
    invariant: "Reading buckets from the highest count down, the answer holds exactly the values more frequent than the current bucket.",
    trap: "Buckets must have n + 1 slots, the heap must be ordered by smallest count, and Collections.frequency in a loop is quadratic."
  },
  related: ["P0215", "P0973", "P0274"]
};
