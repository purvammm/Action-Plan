export default {
  id: "P0435",
  source: "LeetCode 435",
  site: "leetcode",
  num: 435,
  title: "Non-overlapping Intervals",
  url: "https://leetcode.com/problems/non-overlapping-intervals/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["intervals", "greedy", "sorting"],
  module: "m13",

  contract: `<p>You get an array of intervals <code>[start, end]</code> with start &lt; end. Return the smallest number of intervals you must delete so that no two of the remaining intervals overlap. Intervals that only touch, such as [1, 2] and [2, 3], do <b>not</b> overlap, so it helps to read each interval as half-open, [start, end).</p>`,
  clarify: [
    { q: "Do intervals that share an endpoint overlap?", a: "No. [1, 2] and [2, 3] may both stay. Two intervals overlap only if they share a stretch of positive length." },
    { q: "Do I return which intervals to delete?", a: "No, only how many. Different choices can give the same count." },
    { q: "Can the coordinates be negative?", a: "Yes, from −5·10⁴ to 5·10⁴, and every interval has start strictly less than end." },
    { q: "Can intervals repeat?", a: "Yes. Of several identical intervals, at most one can stay." }
  ],
  constraints: `<p>1 ≤ <code>intervals.length</code> ≤ 10⁵ · <code>intervals[i].length</code> = 2 · −5·10⁴ ≤ <code>start</code> &lt; <code>end</code> ≤ 5·10⁴</p>`,
  target: `<p>n = 10⁵. A dynamic programme over intervals sorted by start ("the longest chain ending here") compares every pair, about 5·10⁹ steps, which is too slow. Sorting is O(n log n), about 1.7·10⁶ comparisons, and a greedy pass after it is O(n).</p>`,
  handExample: {
    input: "intervals = [[0, 4], [1, 2], [3, 5], [2, 3], [4, 6]]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>Sorted by end: [1, 2], [2, 3], [0, 4], [3, 5], [4, 6]. Keep [1, 2], then [2, 3] (it only touches), skip [0, 4] (it starts before 3), keep [3, 5], skip [4, 6] (it starts before 5). Three intervals stay, so 5 − 3 = 2 are deleted.</p>`
  },
  six: {
    contract: "Fewest intervals to delete so that no two remaining intervals overlap; intervals that only touch are compatible.",
    constraints: "n ≤ 10⁵, values within ±5·10⁴: O(n log n).",
    example: "[[0, 4], [1, 2], [3, 5], [2, 3], [4, 6]] → keep [1, 2], [2, 3], [3, 5] → delete 2.",
    brute: "Try every subset to keep (2ⁿ), or a DP for the longest non-overlapping chain over intervals sorted by start: O(n²).",
    bottleneck: "The DP tries every earlier interval as a predecessor. An exchange argument shows that keeping the interval that ends first is always safe, so one greedy pass replaces the DP.",
    invariant: "Walking the intervals in order of end, the kept ones never overlap, and lastEnd is the smallest last end any best choice so far can have. It breaks if you sort by start, or treat touching intervals as overlapping."
  },
  hints: {
    h1: `<p>Turn the question round: instead of choosing what to delete, choose the largest set of intervals to keep. Which single interval would you be happiest to keep first?</p>`,
    h2: `<p>The interval that ends earliest leaves the most room for everything after it. Can you show that some best set of kept intervals contains it?</p>`,
    idea: `<p>Sort by end. Walk the intervals, keeping one whenever its start is at least the end of the last kept interval (touching is fine). The answer is n minus the number kept.</p>`
  },
  steps: [
    { label: "Count what you keep", html: `<p>Deleting the fewest intervals is the same as keeping the most intervals that do not overlap, so compute the second and return <code>n − kept</code>.</p>` },
    { label: "Sort by end", html: `<p>Clone and sort with <code>Comparator.comparingInt(iv -&gt; iv[1])</code>. The end is the key because it decides how much room an interval leaves for the rest; the start does not.</p>` },
    { label: "Keep greedily", html: `<p>Start with <code>lastEnd = Integer.MIN_VALUE</code>, which is below every start, so the first interval is always kept. For each interval in order, keep it when <code>start &gt;= lastEnd</code> and set <code>lastEnd = end</code>; otherwise skip it. <code>&gt;=</code> lets touching intervals stay.</p>` },
    { label: "Return the deletions", html: `<p>Return <code>intervals.length − kept</code>.</p>` }
  ],
  correctness: `<p><b>Greedy choice (exchange argument).</b> Let g be an interval with the smallest end, and let O be any largest set of non-overlapping intervals. Order O by end and let o be its first interval. Every other interval of O starts at or after o's end, because it does not overlap o and ends later. Since g ends no later than o, those intervals also start at or after g's end. So O − {o} + {g} has no overlaps and the same size: some largest set contains g.</p>
<p><b>What is left.</b> Once g is kept, an interval can join only if it starts at or after g's end; every other interval overlaps g. The rest of the problem is the same problem on those intervals, and by the same argument it is safe to keep the one among them that ends first.</p>
<p><b>The code does exactly this.</b> In order of end, the first interval with <code>start &gt;= lastEnd</code> is the earliest-ending interval compatible with everything kept so far, and every interval skipped before it overlaps the last kept interval. By induction on the number of kept intervals, the greedy keeps as many as a largest set, so <code>n − kept</code> is the fewest deletions.</p>
<p><b>Why not sort by start.</b> Starting first says nothing about how much room an interval takes. For [[1, 10], [2, 3], [4, 5]], keeping the earliest start [1, 10] blocks both others (2 deletions), while keeping by earliest end keeps [2, 3] and [4, 5] (1 deletion).</p>`,
  complexity: `<p><b>Time.</b> Sorting n rows with a comparator is O(n log n) (TimSort on an object array). The pass is O(n), one comparison per interval. Total O(n log n).</p>
<p><b>Space.</b> O(n): the cloned array of references and TimSort's temporary buffer. The pass itself uses two variables.</p>`,
  traceNote: `<p>Rows follow the order of ends. An interval is kept exactly when its start is at or after the last kept end. Notice [1, 4], which starts first but is skipped: it ends after [2, 3], which was kept.</p>`,
  wrong: [
    {
      id: "w1", label: "Greedy on the earliest start", defect: "greedy",
      find: "Comparator.comparingInt(iv -> iv[1])",
      replace: "Comparator.comparingInt(iv -> iv[0])",
      why: `<p>Sorted by start, the loop keeps whichever interval starts first, even a long one that blocks many short ones. For [[1, 10], [2, 3], [4, 5]] it keeps [1, 10] and deletes 2 intervals, but deleting only [1, 10] is enough. The exchange argument works for the earliest <i>end</i>, not the earliest start.</p>`,
      test: { a: [[[1, 10], [2, 3], [4, 5]]], e: 1 },
      stress: true
    },
    {
      id: "w2", label: "Treating touching intervals as overlapping", defect: "off-by-one",
      find: "if (iv[0] >= lastEnd)",
      replace: "if (iv[0] > lastEnd)",
      why: `<p>In this problem intervals that share an endpoint are compatible. With a strict comparison, [2, 3] is skipped after [1, 2], so the answer is 1 instead of 0. Before choosing between <code>&gt;</code> and <code>&gt;=</code>, settle whether the problem's intervals are closed or half-open.</p>`,
      test: { a: [[[1, 2], [2, 3]]], e: 0 }
    },
    {
      id: "w3", label: "Starting lastEnd at 0", defect: "edge-case",
      find: "int lastEnd = Integer.MIN_VALUE;          // end of the last kept interval; below every start",
      replace: "int lastEnd = 0;",
      why: `<p>The starting value must be below every possible start, and starts can be negative here. With <code>lastEnd = 0</code>, an interval such as [−5, −1] looks as if it overlaps a kept interval that does not exist, and it is deleted: the answer for [[−5, −1]] becomes 1 instead of 0. <code>Integer.MIN_VALUE</code>, or keeping the first interval explicitly, avoids the guess.</p>`,
      test: { a: [[[-5, -1]]], e: 0 }
    },
    {
      id: "w4", label: "The longest-chain DP", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int eraseOverlapIntervals(int[][] intervals) {\n        int n = intervals.length;\n        int[][] byStart = intervals.clone();\n        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));\n        int[] best = new int[n];                 // best[i]: most intervals kept in a chain ending with i\n        int most = 0;\n        for (int i = 0; i < n; i++) {\n            best[i] = 1;\n            for (int j = 0; j < i; j++) if (byStart[j][1] <= byStart[i][0]) best[i] = Math.max(best[i], best[j] + 1);\n            most = Math.max(most, best[i]);\n        }\n        return n - most;\n    }\n}\n",
      why: `<p>The DP is correct: the longest chain of compatible intervals is the most you can keep. But it tries every earlier interval for every interval, O(n²), about 5·10⁹ steps for n = 10⁵, and it runs out of time. The greedy proof shows the predecessor never needs to be searched: the earliest-ending compatible interval is always a safe choice.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Minimum Number of Arrows to Burst Balloons (LeetCode 452):</b> the same sort by end, counting groups instead of kept intervals. The balloons are closed intervals, so touching balloons share an arrow and the test becomes <code>start &gt; lastEnd</code> for a new arrow.</p>`,
    `<p><b>Maximum Length of Pair Chain (LeetCode 646):</b> the same greedy with a strict comparison, because a chain needs each pair to start strictly after the previous one ends.</p>`,
    `<p><b>Weighted intervals:</b> Maximum Profit in Job Scheduling (LeetCode 1235) gives each interval a profit. The greedy fails, because one long valuable interval can beat several short ones; a DP over intervals sorted by end, with a binary search for the last compatible interval, takes O(n log n).</p>`,
    `<p><b>Greedy by start, repaired:</b> sort by start, and when the next interval overlaps the kept one, delete whichever of the two ends later. It gives the same count, because it keeps the earlier end, which is the real greedy choice.</p>`
  ],
  explain: `<p>"I'll count the most intervals I can keep and return n minus that. Touching intervals don't overlap here, so a start equal to the previous end is fine. The key question is which interval to keep first, and the answer is the one that ends earliest: take any best solution and swap its first interval for the earliest-ending one; nothing else in that solution can overlap it, because they all start after the original first interval ends, which is no earlier. So I sort by end and keep an interval whenever its start is at least the last kept end. lastEnd starts at Integer.MIN_VALUE, because starts can be negative. Sorting by start would be wrong: one long interval that starts first could block many short ones. That's O(n log n) for the sort and a linear pass. I'd test touching intervals, identical intervals, negatives, and one long interval over a chain of short ones."</p>`,
  followups: [
    { q: "Why does sorting by start fail?", a: "An early start says nothing about how far an interval reaches. With [1, 10], [2, 3], [4, 5], keeping the earliest start blocks both short intervals and deletes two, while keeping by earliest end deletes only [1, 10]." },
    { q: "What if each interval had a value and you wanted the largest total value kept?", a: "Greedy no longer works. Sort by end and use a DP: the best value up to interval i is the larger of skipping it, or taking it plus the best value up to the last interval that ends at or before its start, found by binary search. That is O(n log n), as in Maximum Profit in Job Scheduling." }
  ],
  insight: {
    trigger: "Keep the most non-overlapping intervals, or delete the fewest, or schedule the most meetings in one room.",
    technique: "Sort by end; keep an interval whenever it starts at or after the end of the last kept one.",
    invariant: "Some best solution contains the earliest-ending interval; after keeping it, the rest is the same problem on the intervals that start after it ends.",
    trap: "Sorting by start, treating touching intervals as overlapping, and starting lastEnd at 0 when starts can be negative."
  },
  related: ["P0056", "P0452", "P0646", "P2406", "P0057"]
};
