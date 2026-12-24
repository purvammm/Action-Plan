// Lesson 7.4 · Sorting as a tool. Outputs come from practice/examples/m07-l4/*.java (checked by
// tools/run-examples.mjs). The PostgreSQL sort-method names were checked in its source,
// src/backend/utils/sort/tuplesort.c.
const cells = (y, vals, cls, marks) => vals.map((v, i) => {
  const x = 120 + i * 62;
  return `<rect class="${cls(i)}" x="${x}" y="${y}" width="56" height="34" rx="5"/><text class="t" x="${x + 28}" y="${y + 22}" text-anchor="middle">${v}</text>` +
    (marks[i] ? `<text class="t-s" x="${x + 28}" y="${y + 50}" text-anchor="middle">${marks[i]}</text>` : "");
}).join("");

export default {
  id: "m07-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m07-l2", "m07-l3", "m06-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many problems become easy once the data is sorted: equal items sit together, pairs can be found with two pointers, and greedy choices can be made in order. But when you only need the k-th largest value, or the top k items, sorting everything is wasted work. Quickselect splits the values around a random pivot and keeps only the side that holds the answer, which takes linear time on average. For the top k, a small heap or buckets of counts do the job without a full sort.</p>`,
  analogy: {
    text: `<p>A Rail Saathi office wants the third-highest fare among the day's tickets. The clerk picks one ticket at random and splits the pile into fares above it and fares below it. If exactly two tickets are above, the chosen one is the answer. If more are above, she carries on with only that pile and puts the rest away; if fewer, she carries on with the lower pile, looking for a lower rank. Each round the pile shrinks, and she never puts the tickets in order.</p>`,
    limit: `<p>A clerk would see that a split went badly and choose again; quickselect simply trusts random choices, so a long run of bad splits is possible, only extremely unlikely.</p>`
  },
  how: `<p><b>Sorting first.</b> Sorting costs O(n log n) once and turns many problems into a single linear scan, because sorted order puts related items next to each other. <i>Sort, then sweep:</i> duplicates and groups become neighbours (LeetCode 217), and intervals sorted by start can be merged in one pass (56, M13). <i>Sort, then two pointers:</i> pair sums and "fit two people in a boat" become the opposite-end pointers of lesson 6.1 (167, 15, 881). <i>Sort, then greedy:</i> handing out the smallest cookie that satisfies each child, or keeping the interval that ends first, is safe in sorted order (455, 435), and M21 proves such choices with exchange arguments. In each case ask what sorting buys: an order in which a local decision can no longer be wrong.</p>
<p><b>Quickselect.</b> The k-th largest value is the one at index <code>target = n − k</code> of the ascending order. Partition the range around a random pivot three ways, as in lesson 7.1: <code>nums[lo..lt) &lt; pivot</code>, <code>nums[lt..gt] == pivot</code>, <code>nums(gt..hi] &gt; pivot</code>. The block of pivot copies is now exactly where sorting would put it. If <code>target</code> lies inside it, the pivot is the answer; if <code>target &lt; lt</code>, continue with the left part only; if <code>target &gt; gt</code>, with the right part only. Unlike quicksort, only one side survives each round, so the work is about n + n/2 + n/4 + … rather than n on every one of log n levels. The array is reordered, so copy it first if the caller still needs the original order.</p>
<p><b>Why the expected time is O(n).</b> Call a pivot <i>good</i> if at least a quarter of the range lies on each side of it. With a random pivot, half of the possible pivots are good, so a good one comes up with probability at least 1/2, and after a good pivot the surviving range has at most 3/4 of the values. Group the rounds into phases: phase j lasts while the range has between (3/4)<sup>j+1</sup> n and (3/4)<sup>j</sup> n values. Each round in phase j costs at most (3/4)<sup>j</sup> n comparisons, and the number of rounds until the first good pivot is at most 2 on average, so the expected total is at most Σ 2 · (3/4)<sup>j</sup> n = 8n. That is O(n) expected, and in practice the constant is much smaller: <code>KthFare.java</code> scans between 1.06n and 5.50n values on a million fares, against about 20n comparisons for a sort. The worst case is still O(n²), for example a fixed last-value pivot on sorted input, or a two-way partition on all-equal input; a random pivot and the three-way partition remove both, and median of medians even guarantees O(n), at a higher constant.</p>
<p><b>Top k by frequency</b> (347). First count with <code>freq.merge(x, 1, Integer::sum)</code>. Every count is an integer from 1 to n, so a list of n + 1 buckets, where bucket f holds the values seen f times, orders the values by frequency in O(n) without sorting; walk f from n down and stop after k values. A min-heap of size k does the same in O(d log k) for d distinct values and also works on a stream. Sorting the d entries by count, O(d log d), is the simplest correct answer to say first.</p>
<p><b>Top k values</b> (973, 703). Keep a <code>PriorityQueue</code> min-heap of at most k candidates: offer each value, and when the heap holds k + 1, <code>poll()</code> removes the smallest, which cannot be among the k largest. The root is always the weakest of the k kept, so the heap must be a min-heap for the k largest and a max-heap for the k smallest (or the k closest).</p>
<table>
<thead><tr><th>You need</th><th>Use</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Everything in order</td><td><code>Arrays.sort</code> / <code>List.sort</code></td><td>O(n log n)</td></tr>
<tr><td>The k-th value or the median, once, all data in memory, reordering allowed</td><td>Quickselect, random pivot, three-way partition</td><td>O(n) expected, O(1) extra</td></tr>
<tr><td>The top k as values arrive, or k much smaller than n</td><td>Heap of size k</td><td>O(n log k), O(k) extra</td></tr>
<tr><td>The top k by frequency, or keys that are small integers</td><td>Buckets indexed by the count or key</td><td>O(n)</td></tr>
<tr><td>The top k in sorted order</td><td>Quickselect at n − k, then sort those k</td><td>O(n + k log k) expected</td></tr>
</tbody>
</table>`,
  diagrams: [
    {
      id: "quickselect-shrink", title: "Quickselect keeps only the side that holds the target index",
      alt: "Three rows. Row 1: nums = 7, 2, 9, 4, 1, 8, 5 with n = 7 and k = 3, so the target is index 4. Row 2: after partitioning around the pivot 5, the array is 2, 4, 1, 5, 9, 8, 7; the 5 is final at index 3, the values 2, 4, 1 left of it are dropped, and indices 4 to 6 are kept because the target 4 is greater than 3. Row 3: partitioning indices 4 to 6 around the pivot 7 gives 7, 8, 9; the 7 lands at index 4, which is the target, so the answer is 7, without sorting 2, 4, 1 or 8, 9.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="31">start</text>
${cells(10, [7, 2, 9, 4, 1, 8, 5], () => "c-box", { 4: "target = n − k = 4" })}
<text class="t-s" x="8" y="111">pivot 5</text>
${cells(90, [2, 4, 1, 5, 9, 8, 7], i => (i < 3 ? "c-mute" : i === 3 ? "c-hl" : "c-box"), { 1: "dropped", 3: "final at 3", 5: "kept: 4 > 3" })}
<text class="t-s" x="8" y="191">pivot 7</text>
${cells(170, ["", "", "", "", 7, 8, 9], i => (i < 4 ? "c-mute" : i === 4 ? "c-hl" : "c-mute"), { 4: "final at 4 = target", 6: "dropped" })}
<text class="t-s" x="8" y="244">Answer 7, the 3rd largest. Only one side of each pivot was ever looked at again.</text>
</svg>`
    }
  ],
  example: {
    title: "The k-th highest fare by quickselect, and the busiest stations two ways",
    tabs: [
      { label: "KthFare.java", file: "practice/examples/m07-l4/KthFare.java",
        output: "sorted fares:          [450, 450, 980, 1200, 1200, 1750, 2600, 3100]\nk = 1: quickselect 3100, sorted[n - k] 3100\nk = 3: quickselect 1750, sorted[n - k] 1750\nk = 6: quickselect 980, sorted[n - k] 980\nn = 10^6, k = 500000: scanned / n = 2.19 5.50 3.52 4.38 3.82, all correct\nn = 10^6, k = 10: scanned / n = 1.83 1.06 1.10 2.96 3.10, all correct\na full sort compares about n log2 n = 19.9 n\n" },
      { label: "TopStations.java", file: "practice/examples/m07-l4/TopStations.java",
        output: "buckets: [NDLS=5, SBC=4, CSMT=4]\nheap:    [NDLS=5, CSMT=4, SBC=4]\n" }
    ],
    note: `<p>Run them with <code>java --source 21 KthFare.java</code> and <code>java --source 21 TopStations.java</code>. <code>KthFare</code> checks quickselect against the sorted array, then counts how many values all partitions together look at on a million fares, with five different random seeds: the work varies from run to run, but stays a small multiple of n, while a sort needs about 20n comparisons. In <code>TopStations</code> both methods return the same three stations; SBC and CSMT tie with 4 bookings, and since the answer may come in any order, the two lists differ only there.</p>`
  },
  extraFiles: [
    { file: "practice/examples/m07-l4/KthCheck.java", run: true,
      output: "k=1:3100 k=2:2600 k=3:1750 k=4:1200 k=5:1200 k=6:980 k=7:450 k=8:450\n" }
  ],
  tryIt: [
    { type: "predict", q: `<p>The fares are <code>[1200, 450, 1750, 450, 3100, 980, 1200, 2600]</code>. What does <code>kthLargest(fares, 5)</code> return?</p>`,
      answer: "1200", accept: ["1200", "₹1200", "1,200"],
      explain: `<p>Sorted ascending, the fares are <code>[450, 450, 980, 1200, 1200, 1750, 2600, 3100]</code>, and the 5th largest sits at index n − k = 8 − 5 = 3: 1200. Equal values occupy separate positions, so k = 4 also gives 1200 and k = 7 and k = 8 both give 450. <code>practice/examples/m07-l4/KthCheck.java</code> prints the answer for every k from 1 to 8.</p>` },
    { type: "choose", q: `<p>A Rail Saathi dashboard receives fares one at a time all day and must show the 10 highest fares so far after every new fare. Which approach fits?</p>`,
      options: [
        { t: "A min-heap of at most 10 fares: offer each new fare and poll when the size reaches 11", ok: true, why: "O(log 10) per fare and 10 fares of memory; the root is the smallest of the ten kept, the one to drop next." },
        { t: "Quickselect on all fares received so far, after every new fare", ok: false, why: "Each run costs O(n) on everything received so far, so the day costs O(n²), and the whole history must be kept." },
        { t: "Sort all fares so far after every new fare", ok: false, why: "O(n log n) per update is even worse than quickselect, and the memory grows all day." },
        { t: "A max-heap holding every fare, polled 10 times for each refresh", ok: false, why: "It gives the right fares, but the memory grows with every fare and each refresh must poll and re-add ten values; the size-10 min-heap keeps exactly what is needed." }
      ] },
    { type: "order", q: `<p>Put the steps of quickselect for the k-th largest value in order.</p>`,
      items: [
        "Turn the k-th largest into the target index n − k of the ascending order",
        "Pick a random pivot from nums[lo..hi]",
        "Partition nums[lo..hi] three ways: smaller, equal and larger than the pivot",
        "If the target index lies in the equal block, return the pivot",
        "Otherwise keep only the part that contains the target index and repeat"
      ],
      explain: `<p>The index comes first, because every later decision compares it with the partition boundaries. The pivot must be chosen before partitioning, and the equal block is checked before narrowing, because a target inside it is already final.</p>` }
  ],
  mistakes: [
    { mistake: `<p>Aiming quickselect at index <code>k − 1</code> for the k-th largest.</p>`,
      fix: `<p>Index k − 1 of the ascending order is the k-th <i>smallest</i>. Translate first: k-th largest = index n − k. The two agree only for the median, so test with k = 1 on two values.</p>` },
    { mistake: `<p>Taking the last value as the pivot, or partitioning only two ways.</p>`,
      fix: `<p>On sorted input the last value is the maximum of its range, and with all values equal a two-way partition makes no progress: both fall to O(n²) rounds, and both are standard tests (the time-limit bugs of LeetCode 215 below). Pick the pivot at random and partition three ways.</p>` },
    { mistake: `<p>Keeping the k largest values in a max-heap.</p>`,
      fix: `<p>With the largest value at the root, <code>poll()</code> throws away the best candidate and the heap ends up holding the k smallest. To keep the k largest you must drop the smallest, so the smallest belongs at the root: the default <code>PriorityQueue</code> is a min-heap.</p>` },
    { mistake: `<p>Reading "O(n) expected" as "O(n) always".</p>`,
      fix: `<p>Quickselect's worst case is O(n²); the random pivot makes it unlikely on every input, not impossible. If a guarantee is required, say so and name median of medians (O(n) worst case) or a heap of size k (O(n log k) worst case).</p>` },
    { mistake: `<p>Forgetting that quickselect rearranges the array.</p>`,
      fix: `<p>The partitions move values around in place, so a caller who still needs the original order sees a scrambled array. Copy with <code>nums.clone()</code> first, which costs O(n) memory, or use a heap, which never touches the input.</p>` }
  ],
  production: `<p>Selection without a full sort is common in real systems. PostgreSQL runs <code>ORDER BY … LIMIT k</code> with a bounded heap when it can: its sort code switches to a "top-N heapsort" that keeps only k rows, and <code>EXPLAIN ANALYZE</code> reports that method name next to <code>quicksort</code> and <code>external merge</code>. The C++ standard library offers <code>std::nth_element</code> and NumPy offers <code>numpy.partition</code>, both selection algorithms (introselect: quickselect with a fallback) that place the k-th element correctly and leave the rest unsorted. Monitoring systems report latency percentiles such as p99; over a short window that is a selection, and at scale it is approximated with sketches such as t-digest or HdrHistogram. Trending lists ("the 10 most booked routes this hour") are top-k by frequency: a hash map of counts plus a heap, or approximate counters such as Count-Min Sketch when the stream is too large to count exactly. Sorting as a first step is everywhere too: a database merge join sorts both inputs by the join key and walks them with two pointers, and calendar and booking systems sort events by time before sweeping through them to find overlaps (M13).</p>`,
  deeper: `<p><b>Sharper constants.</b> With random pivots and distinct values, quickselect makes about 2n comparisons for k near either end and about 2(1 + ln 2)n ≈ 3.39n for the median (Knuth's analysis), in line with the scans <code>KthFare</code> recorded (1.06n to 5.50n over five seeds, on fares with many duplicates).</p>
<p><b>Median of medians</b> (Blum, Floyd, Pratt, Rivest and Tarjan, 1973). Split the values into groups of 5, take the median of each group, and choose the median of those medians, found recursively, as the pivot. At least 3n/10 values lie on each side of it, so T(n) ≤ T(n/5) + T(7n/10) + O(n), which is O(n) in the worst case because 1/5 + 7/10 &lt; 1. Its constant is several times larger than random quickselect's, so libraries use it only as a fallback (introselect).</p>
<p><b>Floyd–Rivest</b> selection samples a small subset, picks two pivots from the sample that bracket the target with high probability, and partitions once, which brings the expected comparisons close to n + min(k, n − k) for large n.</p>
<p><b>Selecting from a stream.</b> A heap of size k works on unbounded streams with O(k) memory. A running median needs two heaps, a max-heap of the lower half and a min-heap of the upper half (LeetCode 295, M12). Exact selection on a stream otherwise needs all the data; sketches trade a small, bounded error for constant memory.</p>
<p><b>Sorting-first trade-offs.</b> Sorting a copy costs O(n) extra memory and destroys nothing; sorting in place is free in memory but loses the original order, which matters when the answer must report original indices (sort indices instead, lesson 7.2).</p>`,
  interview: {
    answer: `<p>"For the k-th largest I'd first say the simple answer: sort and take index n minus k, O(n log n). We can do better because we need only one position. Quickselect partitions around a pivot, which puts the pivot block exactly where sorting would, and then keeps only the side that contains index n minus k. My invariant is that the value belonging at the target index is always inside lo to hi. I pick the pivot at random and partition three ways, smaller, equal and larger, so sorted input and all-equal input aren't quadratic. Each round keeps one side, and a random pivot lands in the middle half of the range with probability one half, so on average every two rounds shrink the range to three quarters; that sums to O(n) expected time, with O(1) extra space. The worst case is still quadratic, so if they need a guarantee I'd mention median of medians, or a min-heap of size k, which is O(n log k), works on a stream and has no bad inputs. Tests: k equals 1, k equals n, duplicates, and all equal."</p>`,
    followups: [
      { q: "Why is quickselect O(n) on average but quicksort O(n log n)?", a: "Quicksort recurses into both sides, so every level of the recursion touches all n values, for about log n levels. Quickselect recurses into one side only, so the work shrinks geometrically: n + 3n/4 + (3/4)²n + … is a constant times n." },
      { q: "When would you use a heap instead of quickselect?", a: "When the data arrives as a stream, when the input must not be reordered, when k is much smaller than n and memory matters, or when a worst-case bound is required: a size-k heap costs O(n log k) on every input and O(k) memory." }
    ]
  },
  recall: {
    line: "Sort first when order turns the rest into one linear pass. For the k-th largest: quickselect at index n − k, random pivot, three-way partition, keep one side: O(n) expected. Top k: min-heap of size k (O(n log k)) or buckets by count (O(n)).",
    cards: [
      { front: "Which statement cue points to quickselect rather than sorting?", back: "\"Find the k-th largest/smallest\" or \"the median\", once, with all data in memory, where the order of the other values does not matter." },
      { front: "Invariant of the quickselect loop?", back: "The value that belongs at index target = n − k of the ascending order lies in nums[lo..hi]. After a three-way partition, keep only the part that contains target, or return the pivot if target is in the equal block." },
      { front: "Why is quickselect O(n) expected?", back: "A random pivot is good (a quarter of the range on each side) with probability 1/2, so on average every 2 rounds shrink the range to 3/4. The phases cost at most 2n(1 + 3/4 + (3/4)² + …) = 8n." },
      { front: "Which heap keeps the k largest values, and what does it cost?", back: "A min-heap of size k: poll whenever it holds k + 1, which drops the smallest candidate. O(n log k) time, O(k) space, and it works on a stream." },
      { front: "How do you get the top k by frequency in O(n)?", back: "Count with a HashMap, then put each value into bucket[count] for n + 1 buckets (counts are 1..n), and walk the buckets from n down until k values are collected." }
    ]
  },
  references: [
    { title: "CP-Algorithms: K-th order statistic in O(N)", url: "https://cp-algorithms.com/sequences/k-th.html" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): 2.5 Sorting applications (selection, sort-first problems)", url: "https://algs4.cs.princeton.edu/25applications/" },
    { title: "Java SE 21 API: java.util.PriorityQueue", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" }
  ],
  quick: [
    { type: "single", q: "What is the expected running time of quickselect with a random pivot and a three-way partition?",
      options: [
        { t: "O(n)", ok: true, why: "Only one side survives each round, and a random pivot shrinks the range by a constant factor every two rounds on average, so the work is a geometric series." },
        { t: "O(n log n)", ok: false, why: "That is quicksort, which recurses into both sides." },
        { t: "O(log n)", ok: false, why: "The first partition alone looks at all n values." }
      ] },
    { type: "short", q: "Quickselect looks for the 3rd largest of 10 values. Which index of the ascending sorted order is the target? (a number)",
      answers: ["7"], why: "target = n − k = 10 − 3 = 7: the values at indices 8 and 9 are the two larger ones." },
    { type: "single", q: "You must report the 10 most expensive tickets from a stream of 10^7 tickets with little memory. Which structure?",
      options: [
        { t: "A min-heap holding at most 10 tickets", ok: true, why: "Its root is the cheapest of the ten kept, the one to evict; O(log 10) per ticket and O(10) memory." },
        { t: "A max-heap holding all tickets", ok: false, why: "Correct but it stores all 10^7 tickets." },
        { t: "Quickselect over the stream", ok: false, why: "Quickselect needs all the data in memory at once and reorders it." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Find the k-th largest\", \"the k-th smallest\", \"the median\" or \"the k closest\", and the rest need not be in order",
      "\"Return the k most frequent\" or \"the top k\", in any order",
      "After sorting, the answer would be found among neighbours, by two pointers or by a greedy pass in order: sort first",
      "n up to about 10^6 and O(n log n) fits, but the follow-up asks for better than O(n log n)"
    ],
    not: [
      "Not when items arrive one at a time and the top k is needed at every moment: a heap of size k (M12)",
      "Not when every item must come out in order: just sort",
      "Not when the input must stay in its original order and cannot be copied: a heap, or buckets for small keys"
    ]
  },
  idea: "Sort when order turns the rest into one linear pass; when you need only one rank or the top k, partition and keep the side that holds the answer, or keep k candidates in a heap or buckets.",
  invariant: "// the value that belongs at index target = n - k of the ascending order lies in nums[lo..hi];\n// after the partition: nums[lo..lt) < pivot == nums[lt..gt] < nums(gt..hi], keep the side with target",
  correctness: `<p><b>Quickselect</b> (loop invariant). <i>Claim:</i> before every round, every value left of <code>lo</code> is at most every value in <code>nums[lo..hi]</code>, every value right of <code>hi</code> is at least every value in it, and <code>lo ≤ target ≤ hi</code>. Then the sorted order puts exactly the values of <code>nums[lo..hi]</code> at indices <code>lo..hi</code>, so the answer is the value of rank <code>target − lo</code> inside the range. <i>Initialisation:</i> lo = 0 and hi = n − 1, nothing lies outside, and 0 ≤ n − k ≤ n − 1 because 1 ≤ k ≤ n. <i>Maintenance:</i> after the three-way partition, the values in <code>[lo, lt)</code> are smaller than the pivot, those in <code>[lt, gt]</code> equal it and those in <code>(gt, hi]</code> are larger, so sorted order places the pivot copies exactly at <code>lt..gt</code>. If <code>target</code> is in that block, the pivot is the answer. If <code>target &lt; lt</code>, setting <code>hi = lt − 1</code> keeps the claim, because everything removed on the right is larger than everything kept; the case <code>target &gt; gt</code> is symmetric. <i>Termination:</i> the equal block always contains the pivot, so every round removes at least one value; when a single value is left, it is its own equal block and contains the target, so the loop returns.</p>
<p><b>Size-k heap.</b> Invariant: after each value has been processed, the heap holds the k largest values seen so far (or all of them, if fewer than k). When a new value arrives and the heap reaches k + 1 values, the smallest of those k + 1 cannot be among the k largest, so polling it restores the invariant.</p>
<p><b>Buckets by frequency.</b> Every value lands in the bucket of its exact count, and the buckets are read from count n down to 1, so the values come out in order of decreasing frequency; the first k of them are the k most frequent.</p>`,
  cost: `<p><b>Quickselect.</b> A round on a range of m values costs O(m) (each value is compared with the pivot once or twice). With random pivots the expected total is at most 8n by the phase argument above, so O(n) expected; the recorded scans were 1.06n to 5.50n. Worst case: every pivot an extreme, n + (n − 1) + … = O(n²). The loop is iterative, so the extra space is O(1); <code>ThreadLocalRandom.current().nextInt(lo, hi + 1)</code> is O(1). Copying the input first adds O(n) time and space.</p>
<p><b>Heap of size k.</b> Each <code>offer</code> and <code>poll</code> on a <code>PriorityQueue</code> of at most k + 1 elements costs O(log k), and <code>peek</code> O(1), so n values cost O(n log k) time and O(k) space. Boxed <code>Integer</code>s or <code>int[]</code> entries add one object per element held, not per element seen.</p>
<p><b>Top k by frequency.</b> Counting: n <code>HashMap.merge</code> calls, O(1) expected each. Buckets: n + 1 <code>ArrayList</code>s plus d insertions, O(n + d). The walk from n down stops after k values. Total O(n) time and O(n) space. The heap version costs O(n + d log k), and sorting the entries O(n + d log d).</p>
<p><b>Sort first.</b> O(n log n) for the sort plus O(n) for the scan, so the sort dominates; the extra space is the sort's own (O(log n) to O(n)) plus a copy if the original order must be kept.</p>`,
  template: {
    file: "practice/templates/m07-l4.java",
    varies: `<p>What varies between problems: the <b>target index</b> (n − k for the k-th largest, k − 1 for the k-th smallest, n/2 for a median); the <b>key</b> being selected on (the value, a squared distance, a frequency); the <b>heap direction</b> (min-heap to keep the largest, max-heap to keep the smallest or the closest); and whether the answer is <b>one value or the whole top k</b>.</p>`
  },
  trace: {
    widget: "sorting", engine: "quickselect",
    input: { nums: [7, 2, 9, 4, 1, 8, 5], k: 3 },
    intro: `<p>Quickselect for the 3rd largest of seven values. The visualiser uses the Lomuto partition with the last value as pivot, so each step can be predicted; the template differs only in choosing the pivot at random and grouping equal values. Predict the target index, each scan step, where each pivot lands, and which side is kept.</p>`,
    second: { input: { nums: [5, 1, 4, 2, 3], k: 2 }, columns: ["lo", "hi", "pivot", "i"],
      intro: `<p>Now trace the 2nd largest of five values by hand: one row each time <code>i</code> moves or a new partition starts. Then say which value is returned and how many values were never looked at again after the first partition.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Build quickselect for the k-th largest value",
    lines: [
      { code: "int target = nums.length - k;", indent: 0 },
      { code: "int lo = 0, hi = nums.length - 1;", indent: 0 },
      { code: "while (true) {", indent: 0 },
      { code: "int pivot = nums[ThreadLocalRandom.current().nextInt(lo, hi + 1)];", indent: 1 },
      { code: "int lt = lo, i = lo, gt = hi;", indent: 1 },
      { code: "while (i <= gt) {", indent: 1 },
      { code: "if (nums[i] < pivot) swap(nums, lt++, i++);", indent: 2 },
      { code: "else if (nums[i] > pivot) swap(nums, i, gt--);", indent: 2 },
      { code: "else i++;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "if (target < lt) hi = lt - 1;", indent: 1 },
      { code: "else if (target > gt) lo = gt + 1;", indent: 1 },
      { code: "else return pivot;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "int target = k - 1;", indent: 0, defect: "contract", why: "Index k − 1 of the ascending order holds the k-th smallest value, not the k-th largest." },
      { code: "int pivot = nums[hi];", indent: 1, defect: "too-slow", why: "A fixed last-value pivot is the maximum of every range on sorted input, so each round removes one block and the loop becomes O(n²)." },
      { code: "else if (nums[i] > pivot) swap(nums, i++, gt--);", indent: 2, defect: "invariant", why: "The value swapped in from gt has not been looked at yet; moving i past it leaves an unclassified value in the 'equal' part." },
      { code: "if (target <= lt) hi = lt - 1;", indent: 1, defect: "off-by-one", why: "When target == lt the answer is the pivot itself; <= throws the equal block away and searches the smaller values instead." }
    ]
  },
  ladder: {
    warmup: ["P0455"],
    core: ["P0215", "P0347", "P0973"],
    stretch: ["P0056", "P1834"],
    disguised: ["P1029"],
    deeper: [
      { title: "CSES 1090 Ferris Wheel (sort, then two pointers)", url: "https://cses.fi/problemset/task/1090" },
      { title: "CSES 1074 Stick Lengths (the median, by selection)", url: "https://cses.fi/problemset/task/1074" },
      { title: "CSES 1164 Room Allocation (sort, then a heap)", url: "https://cses.fi/problemset/task/1164" }
    ]
  },
  bugs: [{ ref: "P0215#w3" }, { ref: "P0215#w1" }, { ref: "P0215#w2" }, { ref: "P0703#w1" }],
  whatIf: [
    { q: "What if the values arrive as a stream and the k-th largest is needed after each one?", a: "Quickselect needs all values at once. Keep a min-heap of size k: its root is the current k-th largest, each new value costs O(log k), and memory stays O(k) (LeetCode 703)." },
    { q: "What if the top k must come out sorted?", a: "Quickselect at index n − k puts the k largest values in nums[n − k..n) in any order; sort just that slice: O(n + k log k) expected, cheaper than sorting all n when k is small." },
    { q: "What if almost every value is equal?", a: "A two-way partition then makes no progress and quickselect turns quadratic. The three-way partition puts all copies of the pivot in one block and usually finishes in a single round." },
    { q: "What if an adversary chooses the input and the worst case must be bounded?", a: "Random pivots already defeat inputs chosen in advance, but a hard guarantee needs median of medians (O(n) worst case) or a heap of size k (O(n log k) worst case)." }
  ],
  contrast: {
    pattern: "heap",
    text: `<p><b>Quickselect or a heap of size k?</b> Both find the top k, and the cue is how the data arrives and what you may do with it. All values in memory, reordering allowed and one answer needed: quickselect, O(n) expected and O(1) extra. Values arriving over time, an input that must not be touched, k much smaller than n, or a need for a guarantee: a heap of size k, O(n log k) on every input and O(k) memory. LeetCode 215 allows both; 703 (a stream) needs the heap.</p>`
  }
};
