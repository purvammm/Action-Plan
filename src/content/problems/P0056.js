export default {
  id: "P0056",
  source: "LeetCode 56",
  site: "leetcode",
  num: 56,
  title: "Merge Intervals",
  url: "https://leetcode.com/problems/merge-intervals/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["intervals", "sorting"],
  module: "m13",
  seenInGuide: true,

  contract: `<p>You get an array of intervals <code>[start, end]</code> with start ≤ end. Both ends belong to the interval. Merge every group of overlapping intervals into one interval and return the resulting intervals: they must not overlap each other, and together they must cover exactly the points the input covers. Intervals that only share an endpoint, such as [1, 4] and [4, 5], overlap and merge. The order of the output does not matter.</p>`,
  clarify: [
    { q: "Do intervals that only touch, like [1, 4] and [4, 5], merge?", a: "Yes. Both contain the point 4, so they overlap and become [1, 5]. Here intervals are closed: both endpoints belong to them." },
    { q: "Is the input sorted?", a: "No, the intervals come in any order. Sorting them by start is the first step." },
    { q: "Can an interval be a single point?", a: "Yes, start can equal end, for example [5, 5]." },
    { q: "Does the order of the output matter?", a: "No. Any order is accepted; after sorting by start the merged intervals come out sorted anyway." }
  ],
  constraints: `<p>1 ≤ <code>intervals.length</code> ≤ 10⁴ · <code>intervals[i].length</code> = 2 · 0 ≤ <code>start</code> ≤ <code>end</code> ≤ 10⁴</p>`,
  target: `<p>With n = 10⁴, searching all pairs for an overlap costs about 5·10⁷ checks per merge, and merging one pair at a time can need up to n such passes, so the pair-by-pair approach is far too slow in the worst case. Sorting once is O(n log n), about 1.4·10⁵ comparisons, and a single pass after it is O(n).</p>`,
  handExample: {
    input: "intervals = [[5, 7], [1, 3], [2, 4], [7, 8]]",
    answer: "[[1, 4], [5, 8]]",
    accept: ["[[1, 4], [5, 8]]", "[1, 4], [5, 8]", "[1,4] [5,8]", "[[5, 8], [1, 4]]"],
    explain: `<p>Sorted by start: [1, 3], [2, 4], [5, 7], [7, 8]. [2, 4] starts at 2 ≤ 3, so it extends [1, 3] to [1, 4]. [5, 7] starts after 4, so it starts a new interval. [7, 8] touches it at 7 and extends it to [5, 8].</p>`
  },
  six: {
    contract: "Merge all overlapping or touching closed intervals; return disjoint intervals that cover the same points, in any order.",
    constraints: "n ≤ 10⁴, values ≤ 10⁴: one O(n log n) sort and one O(n) pass.",
    example: "[[5, 7], [1, 3], [2, 4], [7, 8]] → [[1, 4], [5, 8]].",
    brute: "Repeatedly find two overlapping intervals and replace them by their union until no pair overlaps: O(n²) per merge and up to n merges, so O(n³) time.",
    bottleneck: "The pair search compares intervals that cannot overlap. After sorting by start, the next interval can only overlap the last merged interval, so one comparison replaces the search.",
    invariant: "The merged intervals are disjoint, sorted by start, with gaps between them, and only the last one can still grow. It breaks if the end is overwritten instead of taking the maximum, or if touching intervals are not merged."
  },
  hints: {
    h1: `<p>Suppose the intervals were sorted by start. When you look at the next interval, which of the intervals built so far could it possibly overlap?</p>`,
    h2: `<p>Sort by start and build the merged list from left to right. The next interval overlaps the last merged interval exactly when its start is at most that interval's end. If it starts later, there is a gap that no later interval can bridge, because later intervals start even further right.</p>`,
    idea: `<p>Sort a copy by start. For each interval: if the list is non-empty and <code>start ≤ last[1]</code>, set <code>last[1] = Math.max(last[1], end)</code>; otherwise append a copy of the interval. Return the list as an array.</p>`
  },
  steps: [
    { label: "Fix the overlap rule", html: `<p>Closed intervals [a, b] and [c, d] share a point exactly when a ≤ d and c ≤ b. If the intervals are sorted so that a ≤ c, the first half holds automatically and the test is just <code>c &lt;= b</code>. Touching intervals pass it, as the contract requires.</p>` },
    { label: "Sort by start", html: `<p>Clone the array and sort it with <code>Comparator.comparingInt(iv -&gt; iv[0])</code>. Sorting by start guarantees that every interval still to come starts at or after the current one, so nothing can reach back to the left of it.</p>` },
    { label: "Extend or start a new interval", html: `<p>If the next interval starts at or before the end of the last merged interval, extend that end to <code>Math.max(last[1], end)</code>; the maximum matters because the next interval may lie completely inside. Otherwise there is a gap, so append a new interval.</p>` },
    { label: "Return the merged list", html: `<p>An <code>ArrayList&lt;int[]&gt;</code> grows as needed; <code>merged.toArray(new int[0][])</code> turns it into the <code>int[][]</code> the method returns. <code>getLast()</code> is the Java 21 shortcut for <code>get(size() - 1)</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After the first i intervals in start order, <code>merged</code> holds disjoint intervals sorted by start whose union is the union of those i intervals, and there is a gap between neighbouring merged intervals.</p>
<p><b>Initialisation.</b> With i = 0 both unions are empty.</p>
<p><b>Maintenance.</b> Let the next interval be [c, d]; every earlier interval starts at or before c, and so does the last merged interval [s, e]. If c ≤ e, the two share a point, and since s ≤ c their union is [s, max(e, d)], which is what the code stores. If c &gt; e, [c, d] misses the last interval, and it misses every earlier merged interval too, because those end before s ≤ c. Appending it keeps the list disjoint and sorted, and the new gap between e and c is real.</p>
<p><b>Why earlier intervals are final.</b> Every interval still to come starts at or after c, which is beyond e, so none of them can ever reach an interval that ended at e or earlier. Only the last merged interval can still grow.</p>
<p><b>Termination.</b> After all n intervals, <code>merged</code> covers exactly the input's points with disjoint intervals separated by gaps, so no two of them could be merged further: it is the answer.</p>`,
  complexity: `<p><b>Time.</b> Sorting n rows with a comparator is O(n log n); Java sorts object arrays with TimSort. The pass is O(n): each interval does one comparison and either one <code>Math.max</code> or one <code>add</code>, which is amortised O(1) for an <code>ArrayList</code>. <code>getLast</code> is O(1). Total O(n log n).</p>
<p><b>Space.</b> O(n): the cloned array (references to the original rows), TimSort's temporary buffer of up to n/2 references, and the merged intervals, which are new arrays so the input is never changed.</p>`,
  traceNote: `<p>Rows follow the sorted order. An "extend" row only ever changes the end of the last merged interval. As soon as a "start a new interval" row appears, every interval before it is final.</p>`,
  wrong: [
    {
      id: "w1", label: "Overwriting the end instead of taking the maximum", defect: "invariant",
      find: "last[1] = Math.max(last[1], iv[1]);",
      replace: "last[1] = iv[1];",
      why: `<p>When the next interval lies entirely inside the last merged one, its end is <i>smaller</i>, and overwriting shrinks the merged interval. For [[1, 10], [2, 3]] this version returns [[1, 3]] and loses the points 4 to 10. The merged interval must be the union, so its end is the larger of the two ends.</p>`,
      test: { a: [[[1, 10], [2, 3]]], e: [[1, 10]] },
      stress: true
    },
    {
      id: "w2", label: "A strict overlap test", defect: "off-by-one",
      find: "iv[0] <= merged.getLast()[1]",
      replace: "iv[0] < merged.getLast()[1]",
      why: `<p>With <code>&lt;</code>, intervals that share only an endpoint are treated as separate. They are closed intervals, so [1, 4] and [4, 5] both contain 4 and must become [1, 5]; this version returns both unchanged. A strict test is right only for half-open intervals, as in Non-overlapping Intervals.</p>`,
      test: { a: [[[1, 4], [4, 5]]], e: [[1, 5]] }
    },
    {
      id: "w3", label: "Sorting by end", defect: "wrong-technique",
      find: "Comparator.comparingInt(iv -> iv[0])",
      replace: "Comparator.comparingInt(iv -> iv[1])",
      why: `<p>Sorted by end, a later interval can start before the current group, so extending only the end is not enough. For [[2, 3], [1, 5]] the order stays the same, [1, 5] extends [2, 3] to [2, 5], and the point 1 is lost. Sorting by start is what guarantees that nothing to come reaches back to the left. (Sorting by end is the right key for a different question: choosing the most non-overlapping intervals, as in Non-overlapping Intervals.)</p>`,
      test: { a: [[[2, 3], [1, 5]]], e: [[1, 5]] }
    },
    {
      id: "w4", label: "Assuming the input is sorted", defect: "contract",
      find: "        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));\n",
      replace: "",
      why: `<p>The one-pass merge relies on the order: it only compares each interval with the last merged one. Unsorted, an interval that starts earlier can arrive later. For [[2, 3], [1, 2]] the pass extends [2, 3] to [2, 3] again and returns it, losing the point 1; the answer is [[1, 3]].</p>`,
      test: { a: [[[2, 3], [1, 2]]], e: [[1, 3]] }
    }
  ],
  variations: [
    `<p><b>Insert Interval (LeetCode 57):</b> the intervals are already sorted and disjoint, and one new interval arrives. No sort is needed: copy the intervals that end before it, merge the ones that overlap it, then copy the rest, all in O(n).</p>`,
    `<p><b>Interval List Intersections (LeetCode 986):</b> two sorted lists of disjoint intervals. With two pointers, the intersection of [a, b] and [c, d] is [max(a, c), min(b, d)] when that is non-empty; then advance the pointer whose interval ends first.</p>`,
    `<p><b>Half-open intervals:</b> for meetings [start, end), touching is not overlapping, so the test becomes <code>start &lt; last[1]</code>. Always ask which kind of interval the problem uses before writing the comparison.</p>`,
    `<p><b>Remove Covered Intervals (LeetCode 1288):</b> sort by start ascending and, for equal starts, by end descending; an interval is covered exactly when its end does not pass the largest end seen so far.</p>`
  ],
  explain: `<p>"These are closed intervals, so intervals that only touch, like one to four and four to five, still merge. If I compared every pair I'd be at n cubed in the worst case, so I sort a copy by start. Then I sweep once and keep a list of merged intervals. For each interval, if its start is at most the end of the last merged interval, they overlap and I extend that end to the maximum of the two ends; the maximum matters because the new interval can be nested inside. Otherwise there's a gap and I start a new merged interval. The invariant is that the merged list is disjoint and sorted, and only its last interval can still grow, because everything that comes later starts even further right. That's O(n log n) for the sort plus a linear pass, and O(n) space. I'd test a nested interval, two touching intervals, a single point, and an unsorted input."</p>`,
  followups: [
    { q: "What if intervals arrive one at a time and you must keep the merged set up to date?", a: "Keep a TreeMap from start to end. For a new interval, look at floorEntry of its start and the entries from there up to its end, merge all that overlap into one entry and remove the others. Each interval is inserted once and removed at most once, so the cost is O(log n) amortised per insertion (that is Data Stream as Disjoint Intervals, LeetCode 352)." },
    { q: "Why sort by start rather than by end?", a: "Sorting by start means every later interval starts at or after the current one, so a gap to the right can never be bridged and only the last merged interval can grow. Sorted by end, a later interval can start further left and would have to be merged with several earlier groups." }
  ],
  insight: {
    trigger: "Overlapping ranges must be combined into disjoint ones.",
    technique: "Sort by start, then sweep once, comparing each interval only with the last merged one.",
    invariant: "The merged intervals are disjoint and sorted, and only the last one can still grow.",
    trap: "Overwriting the end instead of taking the maximum, a strict < for closed intervals, and sorting by end."
  },
  related: ["P0057", "P0435", "P0986", "P0352", "P0763"]
};
