export default {
  id: "P0703",
  source: "LeetCode 703",
  site: "leetcode",
  num: 703,
  title: "Kth Largest Element in a Stream",
  url: "https://leetcode.com/problems/kth-largest-element-in-a-stream/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["heap", "design"],
  module: "m12",

  contract: `<p>Design a class <code>KthLargest</code>. The constructor receives an integer <code>k</code> and an initial array <code>nums</code>. Each call <code>add(val)</code> appends <code>val</code> to the stream and returns the k-th largest value among everything seen so far, counting duplicates: it is the k-th value in descending sorted order, not the k-th distinct value.</p>`,
  clarify: [
    { q: "Is it the k-th largest distinct value?", a: "No. Duplicates count separately: in [4, 4, 4] the second largest value is 4." },
    { q: "Can there be fewer than k values when add returns?", a: "No. The constraints allow k up to nums.length + 1, so the constructor may get only k − 1 values (or none when k = 1), but after the first add there are always at least k values." },
    { q: "Is nums sorted? Can values be negative?", a: "Any order, and values range from −10⁴ to 10⁴." },
    { q: "How many calls are there?", a: "At most 10⁴ calls to add, after an initial array of up to 10⁴ values." }
  ],
  constraints: `<p>0 ≤ <code>nums.length</code> ≤ 10⁴ · 1 ≤ <code>k</code> ≤ <code>nums.length</code> + 1 · −10⁴ ≤ <code>nums[i]</code>, <code>val</code> ≤ 10⁴ · at most 10⁴ calls to <code>add</code></p>`,
  target: `<p>At most 2·10⁴ values arrive in total. Keeping all of them in a sorted list costs O(m) per add for the insertion shift, around 2·10⁸ element moves overall, which might still pass here, but it keeps values that can never be the answer again and its memory grows with the stream. The target is O(log k) per add with O(k) memory, which is what a real, unbounded stream needs.</p>`,
  handExample: {
    input: "k = 3, nums = [6, 2, 8]; then add(5), add(1), add(9). What do the three adds return?",
    answer: "5, 5, 6",
    accept: ["5, 5, 6", "[5, 5, 6]", "5 5 6"],
    explain: `<p>After add(5) the values are 2, 5, 6, 8 and the third largest is 5. add(1) adds a value below all others, so the answer stays 5. After add(9) the three largest are 9, 8 and 6, so the answer is 6.</p>`
  },
  six: {
    contract: "A stream of integers; after each add, return the k-th largest value so far, duplicates counted.",
    constraints: "Up to 2·10⁴ values and 10⁴ adds, values within ±10⁴: aim for O(log k) per add and O(k) memory.",
    example: "k = 3, nums = [6, 2, 8]: add(5) → 5, add(1) → 5, add(9) → 6.",
    brute: "Store every value and sort, or insert into a sorted list, on each add: O(m log m) or O(m) per add, and O(m) memory for m values so far.",
    bottleneck: "A value below the current k-th largest can never become the answer again, yet the brute force keeps it. Only the k largest values matter, and of those only the smallest is the answer.",
    invariant: "The min-heap holds exactly the k largest values so far, so its root is the k-th largest. It breaks with a max-heap, which evicts the largest value, or when the constructor leaves more than k values in the heap."
  },
  hints: {
    h1: `<p>Which values could still be the k-th largest after future adds? Can a value that is already below the current k-th largest ever become the answer again?</p>`,
    h2: `<p>Keep only the k largest values seen so far. You need quick access to the smallest of them, because it is the answer, and a way to throw it out when a bigger value arrives. Which kind of heap has the smallest value at the root?</p>`,
    idea: `<p>A min-heap (Java's default <code>PriorityQueue</code>) of at most k values. To take in a value: offer it, and if the size is now k + 1, poll the root. The answer is <code>peek()</code>. The constructor feeds every value of <code>nums</code> through the same step.</p>`
  },
  steps: [
    { label: "Decide what to keep", html: `<p>Only the k largest values seen so far can matter, now or later. The answer is the smallest of them.</p>` },
    { label: "Choose a min-heap", html: `<p><code>new PriorityQueue&lt;Integer&gt;()</code> is a min-heap, so its root is the smallest kept value, which is exactly the k-th largest overall. Keeping the k <i>largest</i> needs the <i>smallest</i> at the root, because that is the one to throw out.</p>` },
    { label: "Take in one value", html: `<p>A private helper offers the value and, if the heap now holds k + 1 values, polls the root. The constructor calls it for each value of <code>nums</code>, so the size rule holds from the start.</p>` },
    { label: "Answer each add", html: `<p><code>add</code> takes in the value with the same helper and returns <code>peek()</code>. There are always at least k values by then, so the root exists.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After the constructor and after every add, the heap holds exactly the k largest values seen so far (as a multiset), or all of them while fewer than k have arrived.</p>
<p><b>Initialisation.</b> Before any value arrives the heap is empty, which is "all values seen".</p>
<p><b>Maintenance.</b> Let the heap hold the k largest values of the values seen so far, S, and let x arrive. A value of S outside the heap already has k values of S above or equal to it, so it cannot be among the k largest of S ∪ {x}. The new k largest are therefore among the k heap values and x. Offering x gives these k + 1 candidates, and the smallest of them has k candidates at least as large, so it is not needed: polling the root leaves exactly the k largest. While fewer than k values have arrived, nothing is polled and the heap holds all of them.</p>
<p><b>Answer.</b> The k-th largest value is the smallest of the k largest, which is the root of a min-heap, so <code>peek()</code> returns it. Duplicates need no special case, because the heap stores every copy.</p>`,
  complexity: `<p><b>Time.</b> The heap never holds more than k + 1 values, so each <code>offer</code> and <code>poll</code> is O(log k) and <code>peek</code> is O(1). The constructor does n steps, O(n log k), and each add is O(log k). For 2·10⁴ values that is at most a few hundred thousand comparisons.</p>
<p><b>Space.</b> O(k) boxed <code>Integer</code> values in the heap's backing array, however long the stream gets. Building a heap of all of <code>nums</code> and polling down to k would also be correct, but it needs O(n) memory and is no faster.</p>`,
  traceNote: `<p>Each row shows the heap after the call, smallest first; the first value is the answer. Watch add(3) and add(1): each value enters the heap and is evicted at once, because it is below both kept values.</p>`,
  wrong: [
    {
      id: "w1", label: "A max-heap", defect: "invariant",
      find: "new PriorityQueue<>();   // a min-heap",
      replace: "new PriorityQueue<>(Comparator.reverseOrder());   // largest first",
      why: `<p>With the largest value at the root, <code>poll</code> throws out the largest value, so the heap keeps the k <i>smallest</i> values and <code>peek</code> returns the k-th smallest. With k = 1, nums = [1] and add(2), the heap evicts 2 and returns 1 instead of 2. To keep the k largest you discard the smallest, so the smallest must be at the root.</p>`,
      test: { ops: ["KthLargest", "add"], a: [[1, [1]], [2]], e: [null, 2] }
    },
    {
      id: "w2", label: "Loading nums without trimming", defect: "invariant",
      find: "for (int x : nums) keep(x);",
      replace: "for (int x : nums) heap.offer(x);           // every initial value stays",
      why: `<p>The constructor puts all of <code>nums</code> into the heap, and each add removes only one value, so the heap keeps more than k values for the rest of the stream. Its root is then the smallest value overall, not the k-th largest. With k = 1 and nums = [1, 2, 3], add(0) returns 1 instead of 3. The size rule must hold after the constructor, not only after adds.</p>`,
      test: { ops: ["KthLargest", "add"], a: [[1, [1, 2, 3]], [0]], e: [null, 3] }
    },
    {
      id: "w3", label: "Skipping small values before the heap is full", defect: "edge-case",
      find: "    private void keep(int x) {\n        heap.offer(x);\n        if (heap.size() > k) heap.poll();     // the smallest of k + 1 values is not among the k largest\n    }",
      replace: "    private void keep(int x) {\n        if (heap.isEmpty() || x > heap.peek()) {   // only values above the root can matter\n            heap.offer(x);\n            if (heap.size() > k) heap.poll();\n        }\n    }",
      why: `<p>"Only values above the root matter" is a valid shortcut once the heap holds k values. Before that, every value is among the k largest and must be kept. The constraints let <code>nums</code> hold only k − 1 values, so with k = 2, nums = [5] and add(3), the 3 is skipped and add returns 5 instead of 3. Guard the shortcut with <code>heap.size() == k</code>, or simply offer and trim.</p>`,
      test: { ops: ["KthLargest", "add"], a: [[2, [5]], [3]], e: [null, 3] }
    }
  ],
  variations: [
    `<p><b>Kth Largest Element in an Array (LeetCode 215):</b> the same heap of size k over a fixed array costs O(n log k). Without a stream, quickselect finds the answer in O(n) on average, and sorting in O(n log n) is the simplest correct choice.</p>`,
    `<p><b>Top K Frequent Elements (LeetCode 347):</b> count with a <code>HashMap</code>, then keep a min-heap of size k ordered by count, so the least frequent of the current top k is evicted first.</p>`,
    `<p><b>K Closest Points to Origin (LeetCode 973):</b> to keep the k <i>smallest</i> distances, use a max-heap by distance, so the farthest kept point is the one evicted. The rule is always "the root is the worst value you keep".</p>`,
    `<p><b>Find Median from Data Stream (LeetCode 295):</b> here the rank you want moves as the stream grows, so one heap of fixed size is not enough; two heaps split the values at the median.</p>`
  ],
  explain: `<p>"After each add I need the k-th largest value so far. The key observation is that a value below the current k-th largest can never become the answer again, so I only keep the k largest values. Of those I need the smallest, because it's the answer and it's the one to drop when something bigger arrives, so I use a min-heap, which is Java's default PriorityQueue. To take in a value I offer it, and if the heap now has k plus one values I poll the root. The constructor runs every initial value through the same step, so the heap never holds more than k values. add then returns peek. The invariant is that the heap holds exactly the k largest values so far. Each add is O(log k) and memory is O(k), however long the stream is. I'd test k equal to one, duplicates, and an initial array with only k minus one values, because then the first add must be kept even if it's small."</p>`,
  followups: [
    { q: "What if k can change between queries?", a: "A heap of fixed size no longer works. Keep counts over the value range instead: −10⁴ to 10⁴ is only 20 001 values, so a Fenwick tree of counts answers \"k-th largest\" for any k by a binary descent in O(log V) per query and per add. Without a small value range, use a balanced search tree that stores subtree sizes." },
    { q: "Why not keep all values in a sorted list?", a: "Each insertion shifts O(m) elements and memory grows with the stream. The heap costs O(log k) per add and O(k) memory. Sorting is the right tool when the data is fixed and you will answer many different k." }
  ],
  insight: {
    trigger: "The k-th largest (or the k largest) of a stream or a large collection, with k much smaller than the number of values.",
    technique: "A min-heap of size k: offer each value and poll when the size exceeds k; the root is the k-th largest.",
    invariant: "The heap holds exactly the k largest values seen so far.",
    trap: "A max-heap keeps the wrong end; the constructor must trim too; the \"x > root\" shortcut is only valid once the heap holds k values."
  },
  related: ["P0215", "P0347", "P0973", "P0295", "P1046"]
};
