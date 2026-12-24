export default {
  id: "P0057",
  source: "LeetCode 57",
  site: "leetcode",
  num: 57,
  title: "Insert Interval",
  url: "https://leetcode.com/problems/insert-interval/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["intervals"],
  module: "m13",

  contract: `<p>You get a list of closed intervals <code>[start, end]</code> that do not overlap and are sorted by start, and one more interval <code>newInterval</code>. Insert the new interval, merging it with every interval it overlaps or touches, and return the resulting list, which must again be sorted by start and free of overlaps. You may build a new list rather than change the input.</p>`,
  clarify: [
    { q: "Can the list be empty?", a: "Yes. Then the answer is just the new interval." },
    { q: "Does touching count as overlapping?", a: "Yes, the intervals are closed: [1, 2] and [2, 3] share the point 2 and merge into [1, 3]." },
    { q: "Is the result's order fixed?", a: "Yes. The result must be sorted by start, like the input, so the new interval has to land in the right place." },
    { q: "Can the new interval swallow several existing ones?", a: "Yes, any number, from none to all of them." }
  ],
  constraints: `<p>0 ≤ <code>intervals.length</code> ≤ 10⁴ · 0 ≤ <code>start</code> ≤ <code>end</code> ≤ 10⁵ · <code>intervals</code> is sorted by start and has no overlaps · <code>newInterval</code> has 0 ≤ start ≤ end ≤ 10⁵</p>`,
  target: `<p>n ≤ 10⁴. Appending the new interval and running the full merge from Merge Intervals works in O(n log n), but it throws away the fact that the list is already sorted and disjoint. One left-to-right pass in O(n) is the target: every interval is either before the new one, overlapping it, or after it.</p>`,
  handExample: {
    input: "intervals = [[1, 3], [6, 9], [11, 12]], newInterval = [2, 6]",
    answer: "[[1, 9], [11, 12]]",
    accept: ["[[1, 9], [11, 12]]", "[1, 9], [11, 12]", "[1,9] [11,12]"],
    explain: `<p>[1, 3] overlaps [2, 6] (2 ≤ 3), so the merged interval starts at 1. [6, 9] touches it at 6, so the merged interval becomes [1, 9]. [11, 12] starts after 9, so it is copied unchanged.</p>`
  },
  six: {
    contract: "Insert one closed interval into a sorted list of disjoint closed intervals, merging every interval it overlaps or touches; return a sorted, disjoint list.",
    constraints: "n ≤ 10⁴, values ≤ 10⁵, input already sorted: O(n) in one pass.",
    example: "[[1, 3], [6, 9], [11, 12]] with [2, 6] → [[1, 9], [11, 12]].",
    brute: "Append the new interval and run Merge Intervals: sort and sweep, O(n log n). Correct, but it ignores the sorted input.",
    bottleneck: "The input is already sorted and disjoint, so only the intervals overlapping the new one change; they form one contiguous block in the list.",
    invariant: "Intervals that end before the new start are copied; then, while the next interval starts at or before the merged end, the merged interval is the union so far; everything after is copied. It breaks with < instead of ≤ on either side, or if the merged start forgets Math.min."
  },
  hints: {
    h1: `<p>Classify every existing interval by its position relative to the new one. Since the list is sorted and disjoint, how are the three groups arranged?</p>`,
    h2: `<p>First come the intervals that end before the new one starts, then a block of intervals that overlap or touch it, then the intervals that start after it ends. Only the middle block changes, and it collapses into one interval.</p>`,
    idea: `<p>Three loops with one index: copy while <code>intervals[i][1] &lt; start</code>; then while <code>intervals[i][0] &lt;= end</code>, set <code>start = min(start, intervals[i][0])</code> and <code>end = max(end, intervals[i][1])</code>; add <code>[start, end]</code>; copy the rest.</p>`
  },
  steps: [
    { label: "Copy the intervals that end before", html: `<p>While <code>intervals[i][1] &lt; newStart</code>, the interval ends before the new one starts and cannot touch it, so copy it unchanged. The comparison is strict: an interval ending exactly at <code>newStart</code> touches it and must merge.</p>` },
    { label: "Absorb the overlapping block", html: `<p>While <code>intervals[i][0] &lt;= end</code>, the interval overlaps or touches the merged interval. Widen it in both directions: <code>start = Math.min(start, intervals[i][0])</code> and <code>end = Math.max(end, intervals[i][1])</code>. Only the first absorbed interval can lower the start, but taking the minimum every time is simplest.</p>` },
    { label: "Add the merged interval", html: `<p>Whether it absorbed nothing or many intervals, <code>[start, end]</code> goes into the result exactly once, here, which keeps the result sorted.</p>` },
    { label: "Copy the rest", html: `<p>Every remaining interval starts after <code>end</code>, so copy them unchanged and return <code>result.toArray(new int[0][])</code>.</p>` }
  ],
  correctness: `<p><b>Phase 1.</b> An interval with end &lt; newStart lies entirely to the left of the new interval, so it is disjoint from it. Because the list is sorted and disjoint, ends increase along the list, so these intervals form a prefix and the loop copies exactly them.</p>
<p><b>Phase 2 invariant.</b> [start, end] is the union of the new interval and every interval absorbed so far. It holds before the first absorption. The next interval [c, d] has d ≥ newStart (phase 1 stopped), and if c ≤ end it shares a point with the merged interval, so the union is [min(start, c), max(end, d)], which is what the code stores. The loop stops at the first interval with c &gt; end.</p>
<p><b>Phase 3.</b> Starts increase along the list, so every interval after the stopping point also starts after end and cannot touch the merged interval; copying them is right.</p>
<p><b>Result.</b> The result lists the phase-1 intervals, the merged interval and the phase-3 intervals, in that order. Each group is disjoint from the others and already sorted, the merged interval starts after the phase-1 intervals end and ends before the phase-3 intervals start, so the result is sorted, disjoint, and covers exactly the input intervals plus the new one.</p>`,
  complexity: `<p><b>Time.</b> One index walks the list once across the three loops, and each step is O(1): a comparison, a <code>Math.min</code>/<code>Math.max</code> or an amortised O(1) <code>ArrayList.add</code>. Total O(n).</p>
<p><b>Space.</b> O(n) for the result list and the returned array (copied intervals are shared references to the input rows). No sorting is needed, so there is no extra buffer.</p>`,
  traceNote: `<p>Each row is one existing interval and the phase that handles it. The merged column changes only in the "absorb" rows, and the merged interval enters the result once, between the last "absorb" row and the first "copy (starts after)" row.</p>`,
  wrong: [
    {
      id: "w1", label: "Not merging an interval that touches on the left", defect: "off-by-one",
      find: "intervals[i][1] < start",
      replace: "intervals[i][1] <= start",
      why: `<p>With <code>&lt;=</code>, an interval that ends exactly where the new one starts is copied in phase 1 instead of being merged. The intervals are closed, so [1, 2] and [2, 3] share the point 2. This version returns [[1, 2], [2, 3]] instead of [[1, 3]].</p>`,
      test: { a: [[[1, 2]], [2, 3]], e: [[1, 3]] }
    },
    {
      id: "w2", label: "Keeping the new interval's start", defect: "invariant",
      find: "            start = Math.min(start, intervals[i][0]);\n",
      replace: "",
      why: `<p>The merged interval must be the union, which can start further left than the new interval: the first absorbed interval may begin before it. Without <code>Math.min</code>, inserting [2, 3] into [[1, 5]] gives [[2, 5]], and the point 1 is lost.</p>`,
      test: { a: [[[1, 5]], [2, 3]], e: [[1, 5]] },
      stress: true
    },
    {
      id: "w3", label: "Phase 1 compares starts instead of ends", defect: "invariant",
      find: "while (i < n && intervals[i][1] < start)",
      replace: "while (i < n && intervals[i][0] < start)",
      why: `<p>Phase 1 may copy only intervals that cannot touch the new one, which means they <i>end</i> before it starts. An interval that merely starts earlier can still overlap it. For [[1, 5]] and [2, 7], this version copies [1, 5] untouched and then adds [2, 7], so the result overlaps itself: [[1, 5], [2, 7]] instead of [[1, 7]].</p>`,
      test: { a: [[[1, 5]], [2, 7]], e: [[1, 7]] }
    }
  ],
  variations: [
    `<p><b>Merge Intervals (LeetCode 56):</b> the unsorted, many-interval version. Sort by start, then the same "extend or start a new interval" pass; inserting is merging with one extra interval.</p>`,
    `<p><b>Binary search for the boundaries:</b> because the list is sorted, the first interval with end ≥ newStart and the first with start &gt; newEnd can be found in O(log n). Building the result still copies O(n) intervals, so this only pays off when the list is stored in a structure that supports cheap splicing.</p>`,
    `<p><b>Many insertions:</b> if intervals keep arriving, keep them in a <code>TreeMap</code> from start to end and merge each newcomer with its <code>floorEntry</code> and the entries it reaches, as in Data Stream as Disjoint Intervals (LeetCode 352).</p>`,
    `<p><b>Remove an interval instead:</b> cut the new interval out of each one it overlaps, which leaves up to two pieces, [a, newStart) and (newEnd, b]. Decide first whether the ends are inclusive.</p>`
  ],
  explain: `<p>"The list is sorted and disjoint, so I don't need to sort again: every interval is either completely before the new one, overlapping it, or completely after it, and those groups come in that order. I walk the list once with one index. First I copy intervals whose end is strictly less than the new start; strictly, because touching intervals are closed and must merge. Then, while the next interval's start is at most the merged end, I widen the merged interval with min of the starts and max of the ends. Then I add the merged interval once, and copy everything that's left. The invariant in the middle loop is that start and end are the union of the new interval and everything absorbed so far. That's one pass, O(n) time and O(n) for the output. I'd test an empty list, a new interval that goes first or last, one that touches on both sides, and one that swallows everything."</p>`,
  followups: [
    { q: "Could you find where the new interval goes faster than O(n)?", a: "Yes, by binary search on the sorted starts and ends, in O(log n). But building the returned array still copies every interval, so the method stays O(n) unless the intervals live in a structure that supports splicing, such as a TreeMap." },
    { q: "What changes if intervals are half-open, [start, end)?", a: "Touching no longer counts as overlapping. Phase 1 copies intervals with end ≤ newStart, and phase 2 absorbs intervals with start < newEnd. Everything else stays the same." }
  ],
  insight: {
    trigger: "A sorted list of disjoint intervals and one new interval to add.",
    technique: "One pass in three phases: copy what ends before, absorb what overlaps into one merged interval, copy what starts after.",
    invariant: "During the absorb phase, [start, end] is the union of the new interval and every interval absorbed so far.",
    trap: "The wrong strictness on the boundaries, forgetting Math.min for the start, and testing the start instead of the end in phase 1."
  },
  related: ["P0056", "P0435", "P0729"]
};
