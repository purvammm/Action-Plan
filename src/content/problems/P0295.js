export default {
  id: "P0295",
  source: "LeetCode 295",
  site: "leetcode",
  num: 295,
  title: "Find Median from Data Stream",
  url: "https://leetcode.com/problems/find-median-from-data-stream/",
  difficulty: "Hard",
  tier: 1,
  minutes: 35,
  patterns: ["heap", "design"],
  module: "m12",

  contract: `<p>Design a class <code>MedianFinder</code> with a no-argument constructor. <code>addNum(num)</code> adds one integer from a stream. <code>findMedian()</code> returns the median of all numbers added so far, as a <code>double</code>: the middle value when the count is odd, and the mean of the two middle values when it is even. An answer within 10⁻⁵ of the true median is accepted.</p>`,
  clarify: [
    { q: "Can findMedian be called before any number is added?", a: "No. At least one number is added before the first findMedian." },
    { q: "Is the median always an integer?", a: "No. With an even count it is the mean of two middle values, which can be a half such as 1.5, so return a double and divide by 2.0, not 2." },
    { q: "How are the calls mixed?", a: "In any order: adds and medians can alternate, or many adds can come before many medians. At most 5·10⁴ calls in total." },
    { q: "Can the sum of the two middle values overflow?", a: "No. Values lie between −10⁵ and 10⁵, so the sum fits easily in an int." }
  ],
  constraints: `<p>−10⁵ ≤ <code>num</code> ≤ 10⁵ · at least one number is added before <code>findMedian</code> is called · at most 5·10⁴ calls to <code>addNum</code> and <code>findMedian</code> in total</p>`,
  target: `<p>Sorting all numbers for every median costs O(m log m) per call. With adds and medians alternating, that is about 2.5·10⁴ sorts of up to 2.5·10⁴ numbers, roughly 5·10⁹ comparisons: too slow. The target is O(log m) per add and O(1) per median, so 5·10⁴ calls take a few million steps.</p>`,
  handExample: {
    input: "addNum(3), addNum(8), addNum(10), findMedian(), addNum(1), findMedian(). What do the two medians return?",
    answer: "8, 5.5",
    accept: ["8, 5.5", "8 5.5", "8.0, 5.5", "8.0 5.5", "[8, 5.5]", "[8.0, 5.5]"],
    explain: `<p>After 3, 8 and 10 the count is odd and the middle value is 8. Adding 1 gives 1, 3, 8, 10; the count is even, so the median is the mean of the two middle values, (3 + 8) / 2 = 5.5.</p>`
  },
  six: {
    contract: "A stream of integers: addNum stores one; findMedian returns the middle value (odd count) or the mean of the two middle values (even count) as a double.",
    constraints: "5·10⁴ calls, values within ±10⁵: O(log m) per add and O(1) per median; the sum of two values fits in an int.",
    example: "Add 3, 8, 10 → median 8; add 1 → median (3 + 8) / 2 = 5.5.",
    brute: "Keep every number in a list and sort a copy on each findMedian: O(m log m) per median and O(m) space.",
    bottleneck: "Sorting puts every number in order, but the median needs only the largest number of the smaller half and the smallest number of the larger half, with the halves kept at the right sizes.",
    invariant: "Every number in low (a max-heap) is ≤ every number in high (a min-heap), and low holds as many numbers as high or one more. It breaks if the sizes are not rebalanced after an add, or if low is built as a min-heap."
  },
  hints: {
    h1: `<p>The median depends on only one or two numbers in the middle. What do you need to know about the numbers below the middle, and about the numbers above it?</p>`,
    h2: `<p>Split the numbers into a smaller half and a larger half. Keep the smaller half in a max-heap and the larger half in a min-heap, so the two middle candidates sit at the roots. Which size rule between the halves makes the median easy to read off?</p>`,
    idea: `<p>Keep <code>low</code> (max-heap) the same size as <code>high</code> (min-heap) or one larger. To add: offer the number to <code>low</code>, move <code>low</code>'s top to <code>high</code>, and if <code>high</code> is now larger, move <code>high</code>'s top back. The median is <code>low</code>'s top when <code>low</code> is larger, otherwise the sum of both tops divided by <code>2.0</code>.</p>`
  },
  steps: [
    { label: "Split the stream into two halves", html: `<p><code>low = new PriorityQueue&lt;&gt;(Comparator.reverseOrder())</code> holds the smaller half with its largest number on top; <code>high = new PriorityQueue&lt;&gt;()</code> holds the larger half with its smallest number on top.</p>` },
    { label: "Add through the lower half", html: `<p>Offer the new number to <code>low</code>, then move <code>low.poll()</code> to <code>high</code>. Whatever the new number was, the number that moves up is the largest in <code>low</code>, so everything left in <code>low</code> is at most everything in <code>high</code>.</p>` },
    { label: "Rebalance the sizes", html: `<p>The hand-over made <code>high</code> one larger. If <code>high</code> now has more numbers than <code>low</code>, move <code>high.poll()</code> back to <code>low</code>. Afterwards <code>low</code> has the same size as <code>high</code> or one more.</p>` },
    { label: "Read the median from the tops", html: `<p>If <code>low</code> is larger, the count is odd and the median is <code>low.peek()</code>. Otherwise it is <code>(low.peek() + high.peek()) / 2.0</code>; dividing by <code>2.0</code> keeps the half.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> (1) Every number in <code>low</code> is ≤ every number in <code>high</code>. (2) <code>low</code> holds as many numbers as <code>high</code> or exactly one more.</p>
<p><b>Initialisation.</b> Both heaps are empty, so both parts hold.</p>
<p><b>Maintenance of (1).</b> Offer x to <code>low</code> and let m be the largest number now in <code>low</code>. If m = x, the rest of <code>low</code> is the old <code>low</code>, which was ≤ the old <code>high</code>, and m joins <code>high</code> while being ≥ everything left in <code>low</code>. If m ≠ x, m came from the old <code>low</code>, so m ≤ every old number in <code>high</code>, and x ≤ m; again everything left in <code>low</code> is ≤ m and ≤ the old <code>high</code>. Moving the smallest number of <code>high</code> back to <code>low</code> also keeps (1), because that number is ≤ everything that stays in <code>high</code>.</p>
<p><b>Maintenance of (2).</b> The offer and hand-over leave <code>low</code>'s size unchanged and add one to <code>high</code>. If the sizes were equal, <code>high</code> is now one larger and the rebalance makes <code>low</code> one larger instead. If <code>low</code> was one larger, the sizes are now equal and nothing moves.</p>
<p><b>The median.</b> By (1), <code>low</code> holds the smallest numbers of the stream. With 2s + 1 numbers, <code>low</code> holds the s + 1 smallest, so its top is the (s + 1)-th smallest, the median. With 2s numbers, the two middle values are the s-th smallest (the top of <code>low</code>) and the (s + 1)-th smallest (the top of <code>high</code>).</p>`,
  complexity: `<p><b>Time.</b> <code>addNum</code> does at most five heap operations (offer, poll, offer, and possibly poll and offer again), each O(log m) on a heap of at most m/2 + 1 numbers, so O(log m). <code>findMedian</code> does two <code>peek</code> calls and one size comparison: O(1). For 5·10⁴ calls that is a few million comparisons.</p>
<p><b>Space.</b> O(m): every number is stored once, as a boxed <code>Integer</code> in one of the two heaps' backing arrays.</p>`,
  traceNote: `<p>Each row shows both halves after the call: <code>low</code> with its largest number first, <code>high</code> with its smallest first. The median only ever reads the first number of each list. After every add, <code>low</code> is the same size as <code>high</code> or one larger.</p>`,
  wrong: [
    {
      id: "w1", label: "Integer division for the mean", defect: "modulo",
      find: "return (low.peek() + high.peek()) / 2.0;",
      replace: "return (low.peek() + high.peek()) / 2;          // int division",
      why: `<p><code>low.peek() + high.peek()</code> is an <code>int</code>, and dividing an <code>int</code> by the <code>int</code> 2 truncates toward zero before the result is widened to <code>double</code>. For 1 and 2 the median 1.5 becomes 1.0. Divide by <code>2.0</code>, or cast one operand to <code>double</code> first.</p>`,
      test: { ops: ["MedianFinder", "addNum", "addNum", "findMedian"], a: [[], [1], [2], []], e: [null, null, null, 1.5] }
    },
    {
      id: "w2", label: "Routing by value without rebalancing", defect: "invariant",
      find: "        low.offer(num);\n        high.offer(low.poll());                                  // the largest of the smaller half moves up\n        if (high.size() > low.size()) low.offer(high.poll());   // keep low at least as big as high\n",
      replace: "        if (low.isEmpty() || num <= low.peek()) low.offer(num);   // routed by value only\n        else high.offer(num);\n",
      why: `<p>Sending each number to the correct half keeps part (1) of the invariant but not part (2): the sizes drift apart. After 1, 2 and 3, <code>low</code> holds [1] and <code>high</code> holds [2, 3], so the tops are not the middle values, and the median comes out as 1.5 instead of 2. After routing, move one top across whenever the sizes differ by more than the allowed amount.</p>`,
      test: { ops: ["MedianFinder", "addNum", "addNum", "addNum", "findMedian"], a: [[], [1], [2], [3], []], e: [null, null, null, null, 2] }
    },
    {
      id: "w3", label: "Two min-heaps", defect: "collection-trap",
      find: "private final PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());",
      replace: "private final PriorityQueue<Integer> low = new PriorityQueue<>();",
      why: `<p>Without <code>Comparator.reverseOrder()</code>, <code>low</code> is a min-heap like every default <code>PriorityQueue</code>. Its top is then the <i>smallest</i> number of the lower half, so the hand-over moves the wrong number up and the median reads the wrong value. After 1, 2 and 3 this version returns 1 instead of 2.</p>`,
      test: { ops: ["MedianFinder", "addNum", "addNum", "addNum", "findMedian"], a: [[], [1], [2], [3], []], e: [null, null, null, null, 2] }
    },
    {
      id: "w4", label: "Sorting on every findMedian", defect: "too-slow",
      code: "import java.util.*;\n\nclass MedianFinder {\n    private final List<Integer> values = new ArrayList<>();\n\n    public MedianFinder() {\n    }\n\n    public void addNum(int num) {\n        values.add(num);\n    }\n\n    public double findMedian() {\n        int[] sorted = new int[values.size()];\n        for (int i = 0; i < sorted.length; i++) sorted[i] = values.get(i);\n        Arrays.sort(sorted);                                   // O(m log m) on every query\n        int m = sorted.length;\n        return m % 2 == 1 ? sorted[m / 2] : (sorted[m / 2 - 1] + sorted[m / 2]) / 2.0;\n    }\n}\n",
      why: `<p>This is correct, and fine when there is only one query at the end. With adds and medians alternating, each of the 2.5·10⁴ medians copies and sorts everything added so far, about 5·10⁹ comparisons in total, far beyond the time limit. The two heaps do O(log m) work per add and O(1) per median.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Sliding Window Median (LeetCode 480):</b> numbers also leave the window. <code>PriorityQueue.remove(Object)</code> is O(k), so use lazy deletion (a <code>HashMap</code> of numbers waiting to be removed, discarded when they reach a top) or two <code>TreeMap</code>s of counts, which remove in O(log k).</p>`,
    `<p><b>All numbers in [0, 100]:</b> keep a count array of 101 buckets and a total. An add is O(1), and a median walks at most 101 buckets to the middle rank or ranks.</p>`,
    `<p><b>99% of the numbers in [0, 100]:</b> the same buckets, plus a count (or a small sorted list) of the numbers below 0 and above 100. The median almost always falls inside the buckets; when it does not, the small outlier list holds it.</p>`,
    `<p><b>IPO (LeetCode 502):</b> another pair of heaps working together: a min-heap of projects by required capital releases projects into a max-heap by profit as the capital grows.</p>`
  ],
  explain: `<p>"A median only needs the middle of the data, so I don't keep everything sorted. I split the numbers into a smaller half in a max-heap called low and a larger half in a min-heap called high. The invariant has two parts: everything in low is at most everything in high, and low has the same size as high or one more. To add a number I offer it to low, then move low's top to high; that keeps the order part whatever the number was. If high is now bigger, I move its top back to low, which restores the sizes. The median is low's top when low is bigger, otherwise the two tops added and divided by two point zero, not two, or I'd lose the half. An add is O(log n), a median is O(1), and the space is O(n). I'd test a single number, two numbers that give a half, and an increasing stream, because then every number lands in the upper half first."</p>`,
  followups: [
    { q: "If every number is between 0 and 100, can you do better?", a: "Yes: keep 101 counters and a total. An add increments one counter in O(1), and a median walks the counters until it reaches the middle rank (or the two middle ranks), at most 101 steps. Memory is constant." },
    { q: "How would you support removing numbers, as in a sliding window?", a: "PriorityQueue has no fast removal of an arbitrary element, so use lazy deletion: record the number in a map of pending removals, adjust the logical sizes of the halves, and discard stale numbers when they reach a top. Alternatively keep both halves as TreeMaps from value to count, which support removal in O(log k)." }
  ],
  insight: {
    trigger: "A running median, or any query about the middle of a growing collection.",
    technique: "Two heaps: a max-heap for the smaller half and a min-heap for the larger half, with the lower half the same size or one larger.",
    invariant: "Everything in low ≤ everything in high, and |low| − |high| is 0 or 1.",
    trap: "Integer division when averaging the two middle values, and forgetting to rebalance the sizes after an add."
  },
  related: ["P0703", "P0004", "P0502", "P0215"]
};
