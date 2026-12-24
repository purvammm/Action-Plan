export default {
  id: "P2406",
  source: "LeetCode 2406",
  site: "leetcode",
  num: 2406,
  title: "Divide Intervals Into Minimum Number of Groups",
  url: "https://leetcode.com/problems/divide-intervals-into-minimum-number-of-groups/",
  difficulty: "Medium",
  tier: 3,
  minutes: 25,
  patterns: ["sweep-line", "intervals", "sorting"],
  module: "m13",

  contract: `<p>You get closed integer intervals <code>[left, right]</code>. Split them into groups so that every interval is in exactly one group and no two intervals in the same group intersect, where two intervals intersect if at least one integer lies in both. Return the smallest possible number of groups.</p>`,
  clarify: [
    { q: "Do [1, 5] and [5, 8] intersect?", a: "Yes. Both contain 5. The intervals are closed, so sharing an endpoint counts." },
    { q: "Do [1, 4] and [5, 8] intersect?", a: "No. They contain consecutive numbers but no common one, so they can share a group." },
    { q: "Do I return the groups themselves?", a: "No, only how many groups are needed." },
    { q: "How large can the coordinates be?", a: "From 1 to 10⁶. Sorting events works for any range; a difference array over all numbers is also possible here." }
  ],
  constraints: `<p>1 ≤ <code>intervals.length</code> ≤ 10⁵ · 1 ≤ <code>left</code> ≤ <code>right</code> ≤ 10⁶</p>`,
  target: `<p>n = 10⁵. Comparing all pairs of intervals is about 5·10⁹ checks, and trying assignments to groups is exponential. Two events per interval and one sort give O(n log n), about 3.5·10⁶ comparisons; a difference array over the 10⁶ possible numbers gives O(n + 10⁶).</p>`,
  handExample: {
    input: "intervals = [[2, 4], [1, 2], [4, 6], [3, 5]]",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>The number 4 lies in [2, 4], [4, 6] and [3, 5], so those three intervals need three different groups. Three groups are enough: {[1, 2], [3, 5]}, {[2, 4]} and {[4, 6]}.</p>`
  },
  six: {
    contract: "Fewest groups such that no two closed intervals in one group share an integer.",
    constraints: "n ≤ 10⁵, coordinates ≤ 10⁶: O(n log n) with sorted events, or O(n + 10⁶) with a difference array.",
    example: "[[2, 4], [1, 2], [4, 6], [3, 5]] → 3, because the number 4 lies in three intervals.",
    brute: "For k = 1, 2, …, try every assignment of intervals to k groups: exponential.",
    bottleneck: "The answer equals the largest number of intervals that contain one common number. So we need the maximum depth of overlap, which one sweep over sorted start and end events gives.",
    invariant: "After processing the events up to time t, active counts the intervals that contain t. It breaks if the end event sits at right instead of right + 1, or if a start is processed before an end at the same time."
  },
  hints: {
    h1: `<p>Pick one number x. If k of the intervals contain x, what can you say about the number of groups?</p>`,
    h2: `<p>The answer is the largest number of intervals that contain one common number. Turn each interval into two events: it starts covering numbers at <code>left</code>, and it stops covering them after <code>right</code>.</p>`,
    idea: `<p>Make events <code>(left, +1)</code> and <code>(right + 1, −1)</code>. Sort them by time, with −1 before +1 when times are equal, keep a running sum, and return its maximum.</p>`
  },
  steps: [
    { label: "Reduce groups to overlap depth", html: `<p>If some number lies in k intervals, those k intervals all intersect each other, so they need k different groups. The correctness section shows that the largest such k is also enough. So the task becomes: find the largest number of intervals that share one number.</p>` },
    { label: "Turn intervals into events", html: `<p>Interval [l, r] contains the numbers l, l + 1, …, r. Record <code>(l, +1)</code> and <code>(r + 1, −1)</code>: the interval is counted from l and no longer counted from r + 1. Using r + 1 is what makes the sweep treat the intervals as closed.</p>` },
    { label: "Sort with the tie rule", html: `<p>Sort by time with <code>Comparator.&lt;int[]&gt;comparingInt(e -&gt; e[0]).thenComparingInt(e -&gt; e[1])</code>, so at equal times −1 comes before +1. An end event at time t belongs to an interval that stopped at t − 1, which does not meet an interval starting at t.</p>` },
    { label: "Sweep and keep the maximum", html: `<p>Add each event's change to <code>active</code> and keep the largest value seen. Because ends come first at each time, the running sum never overstates the number of intervals that contain a number.</p>` }
  ],
  correctness: `<p><b>Lower bound.</b> Let D be the largest number of intervals that contain one common number x. Those D intervals pairwise intersect at x, so no two of them can share a group: at least D groups are needed.</p>
<p><b>D groups are enough.</b> Take the intervals in order of left end, and put each one into any group whose last interval ends before it starts, or into a new group if there is none. When an interval starting at s opens a new group, every existing group's last interval started at or before s and ends at or after s, so s lies in all of them and in the new interval: the number of groups then is at most D. So the minimum is exactly D.</p>
<p><b>The sweep computes D.</b> Invariant: after all events with time at most t, <code>active</code> is the number of intervals with l ≤ t ≤ r, because [l, r] adds 1 at time l and removes it at time r + 1. Within one time, the −1 events come first, so the partial sums there are at most the count for t − 1; then the +1 events raise it to the count for t. Every partial sum is therefore at most some true count, and after the last event at each time it equals the true count, so the largest partial sum is exactly D.</p>`,
  complexity: `<p><b>Time.</b> Building 2n events is O(n). Sorting 2n <code>int[]</code> objects with a two-key comparator is O(n log n) (TimSort). The sweep is O(n). Total O(n log n).</p>
<p><b>Space.</b> O(n) for the events and the sort's buffer.</p>
<p><b>Difference-array alternative.</b> Because coordinates are at most 10⁶, an <code>int[1_000_002]</code> with <code>diff[l]++</code> and <code>diff[r + 1]--</code>, followed by a prefix sum, gives the same maximum in O(n + 10⁶) time and about 4 MB of memory, with no tie rule to get wrong.</p>`,
  traceNote: `<p>Each row is one event in sorted order. At time 4, the end of [1, 3], stored at 3 + 1 = 4, is processed before the start of [4, 4]: the count drops to 2 and rises back to 3, because those two intervals share no number. The answer is the largest value in the active column.</p>`,
  wrong: [
    {
      id: "w1", label: "Ending the interval at right instead of right + 1", defect: "off-by-one",
      find: "events[2 * i + 1] = new int[]{intervals[i][1] + 1, -1};   // closed: stops covering after right",
      replace: "events[2 * i + 1] = new int[]{intervals[i][1], -1};",
      why: `<p>An interval [l, r] still contains r, so it must stay counted at time r. With the end event at r, and ends sorted before starts, [1, 5] has left the count when [5, 8] arrives at 5, and the sweep reports 1 group although both contain 5. Placing the end at r + 1 is how a sweep handles closed intervals.</p>`,
      test: { a: [[[1, 5], [5, 8]]], e: 2 },
      stress: true
    },
    {
      id: "w2", label: "Starts before ends at equal times", defect: "update-order",
      find: ".thenComparingInt(e -> e[1])",
      replace: ".thenComparingInt(e -> -e[1])",
      why: `<p>With the end stored at r + 1, an end event at time t belongs to an interval that stopped at t − 1. Processing a start at t first counts both intervals together for a moment. For [1, 4] and [5, 8], the start of [5, 8] and the end of [1, 4] are both at time 5, the running sum touches 2, and the answer comes out as 2 instead of 1.</p>`,
      test: { a: [[[1, 4], [5, 8]]], e: 1 }
    },
    {
      id: "w3", label: "Counting the largest merged block", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public int minGroups(int[][] intervals) {\n        int[][] byStart = intervals.clone();\n        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));\n        int best = 0, size = 0, end = Integer.MIN_VALUE;\n        for (int[] iv : byStart) {\n            if (iv[0] <= end) { size++; end = Math.max(end, iv[1]); }   // joins the current merged block\n            else { size = 1; end = iv[1]; }                             // a new merged block starts\n            best = Math.max(best, size);\n        }\n        return best;                                                    // intervals in the largest block\n    }\n}\n",
      why: `<p>A block of intervals that merge into one (as in Merge Intervals) can be long without many of them meeting at any single number. In [[1, 2], [2, 3], [3, 4]] all three merge into one block, but [1, 2] and [3, 4] share nothing and can share a group, so 2 groups are enough; this version answers 3. What matters is the depth at one number, not the size of a connected block.</p>`,
      test: { a: [[[1, 2], [2, 3], [3, 4]]], e: 2 }
    },
    {
      id: "w4", label: "First fit over a list of groups", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int minGroups(int[][] intervals) {\n        int[][] byStart = intervals.clone();\n        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));\n        List<Integer> lastEnd = new ArrayList<>();          // end of the last interval in each group\n        for (int[] iv : byStart) {\n            boolean placed = false;\n            for (int g = 0; g < lastEnd.size() && !placed; g++) {   // O(groups) per interval\n                if (lastEnd.get(g) < iv[0]) { lastEnd.set(g, iv[1]); placed = true; }\n            }\n            if (!placed) lastEnd.add(iv[1]);\n        }\n        return lastEnd.size();\n    }\n}\n",
      why: `<p>This greedy is correct: it is the construction from the correctness argument. But it scans every group for each interval, so when all 10⁵ intervals overlap it does about 5·10⁹ checks and runs out of time. A min-heap of group end times finds a free group in O(log n), and the event sweep avoids tracking groups at all.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Car Pooling (LeetCode 1094):</b> weighted events, +passengers at pick-up and −passengers at drop-off, compared with a capacity. Passengers leave at their drop-off point, so there the end event is at the end itself, not one past it: the tie rule follows from whether an interval includes its end.</p>`,
    `<p><b>The heap version:</b> sort by left end and keep a min-heap of the right ends of each group's last interval. If the smallest end is less than the new left end, poll it (that group is free again); then offer the new right end. The heap's size at the end is the answer, and the heap also tells you which group each interval joins.</p>`,
    `<p><b>A difference array:</b> with coordinates up to 10⁶, add 1 at <code>left</code> and subtract 1 at <code>right + 1</code> in an array, take prefix sums, and return the maximum. It is O(n + V) and needs no sort.</p>`,
    `<p><b>Minimum Interval to Include Each Query (LeetCode 1851):</b> events again, but the queries are part of the sweep: sort the queries, add intervals as the sweep passes their left ends, and keep a min-heap by length, discarding intervals that end too early.</p>`
  ],
  explain: `<p>"First I reduced the question. If some number lies in k intervals, those k all meet each other, so I need at least k groups. And k is enough: going through the intervals by start, a new group is only opened when every existing group's last interval contains the new start. So the answer is the maximum number of intervals that share a number. To compute it I sweep: each interval gives a plus one at its left end and a minus one at right plus one, because the intervals are closed and the right end still counts. I sort the events by time, with minus ones first at equal times, so an interval that ended at four and one that starts at five don't count together. Then I keep a running sum and return its maximum. Building and sorting two n events is O(n log n), and O(n) space. With coordinates only up to ten to the six, a difference array would also work in linear time. I'd test two intervals that share an endpoint, two that are just consecutive, and nested intervals."</p>`,
  followups: [
    { q: "How would you return the actual groups?", a: "Sort by left end and keep a min-heap of (right end of the group's last interval, group id). If the smallest right end is less than the new left end, reuse that group; otherwise create a group. Each interval costs O(log n), and the assignment is the one the correctness argument uses." },
    { q: "What changes if the coordinates go up to 10⁹?", a: "The difference array no longer fits in memory, but the sorted events do not care about the range, so the sweep stays O(n log n). Coordinate compression (sorting the distinct endpoints and mapping them to 0..2n−1) would also restore an array-based sweep." }
  ],
  insight: {
    trigger: "The fewest rooms, platforms, groups or machines for intervals that cannot share one.",
    technique: "A sweep line: +1 at each start and −1 just after each end, sorted by time; the answer is the largest running sum.",
    invariant: "After the events up to time t, the running sum counts the intervals that contain t.",
    trap: "For closed intervals the end event belongs at right + 1, and at equal times ends must come before starts."
  },
  related: ["P1094", "P0056", "P0435", "P0218", "P1851"]
};
