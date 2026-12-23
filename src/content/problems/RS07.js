export default {
  id: "RS07",
  source: "Rail Saathi original",
  site: "original",
  title: "First Departure After Midnight Wrap",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["binary-search"],
  module: "m09",

  statement: `<p>The board on platform 2 at Ahmedabad lists one day's departures as minutes after midnight, from 0 to 1439. The board starts at some time of day and goes once around the clock, so the list increases except for a single drop where it passes midnight: <code>[1310, 1395, 45, 300, 720]</code> means 21:50, 23:15, 00:45, 05:00 and 12:00. The same timetable runs every day.</p>
<p>A passenger reaches the platform at minute <code>t</code>. Return the <b>index</b> in <code>departures</code> of the first train that leaves at or after minute <code>t</code>. If every train today leaves before <code>t</code>, the passenger takes the earliest train of the next day, so return the index of the earliest departure in the list.</p>
<p><b>Input:</b> an int array <code>departures</code> and an int <code>t</code>. <b>Output:</b> an index into <code>departures</code>.</p>
<p><b>Method:</b> <code>public int nextDeparture(int[] departures, int t)</code></p>
<p><b>Constraints:</b> 1 ≤ <code>departures.length</code> ≤ 1440 · the departures are distinct, each in [0, 1440) · <code>departures</code> is an increasing list moved round by some number of places (possibly none), as described above · 0 ≤ <code>t</code> &lt; 1440 · the timetable service calls this method for every passenger search, so each call must run in O(log n) time.</p>`,
  examples: [
    { input: "departures = [1310, 1395, 45, 300, 720], t = 600", output: "4", explain: `<p>The trains at or after 10:00 (minute 600) today are the one at 720 and the late-evening ones at 1310 and 1395. The first of them is 720, at index 4.</p>` },
    { input: "departures = [1310, 1395, 45, 300, 720], t = 1400", output: "2", explain: `<p>The last train today leaves at 1395, before 1400. The passenger waits for tomorrow's earliest train, 45 (00:45), which is at index 2.</p>` },
    { input: "departures = [480], t = 480", output: "0", explain: `<p>A train that leaves exactly at minute t still counts, so the answer is the only train, at index 0.</p>` }
  ],

  contract: `<p><code>departures</code> is an increasing array of distinct minutes that has been rotated (moved round) by some number of places. Return the index of the smallest departure that is at least <code>t</code>; if no departure is at least <code>t</code>, return the index of the smallest departure overall. Each call must take O(log n) time.</p>`,
  clarify: [
    { q: "Does a train leaving exactly at minute t count?", a: "Yes: the passenger wants the first train at or after t." },
    { q: "What if no train is left today?", a: "Wrap to the next day: return the index of the earliest departure in the list." },
    { q: "Can the list be in plain increasing order?", a: "Yes, the rotation may be zero. Then index 0 holds the earliest departure." },
    { q: "Are the departure times distinct?", a: "Yes, no two trains leave in the same minute." }
  ],
  constraints: `<p>1 ≤ n ≤ 1440 · distinct values in [0, 1440) · an increasing array rotated by any amount · 0 ≤ <code>t</code> &lt; 1440 · O(log n) time per call</p>`,
  target: `<p>n is at most 1440, so one linear scan is only about 1440 steps and the tests cannot tell it apart from a faster method. The O(log n) requirement comes from the volume of calls: log₂ 1440 is about 11 steps per call instead of 1440, with O(1) extra space. At the checkpoint the complexity is checked by reading the code.</p>`,
  handExample: {
    input: "departures = [900, 1200, 60, 300], t = 1250",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>The departures today are 60, 300, 900 and 1200, and none is at or after 1250. The passenger takes tomorrow's earliest train, 60 (01:00), which is at index 2.</p>`
  },
  six: {
    contract: "Index of the smallest departure ≥ t; if there is none, the index of the smallest departure (tomorrow's first train).",
    constraints: "n ≤ 1440, distinct, increasing apart from one drop; each call must be O(log n).",
    example: "[1310, 1395, 45, 300, 720], t = 600 → 4; t = 1400 → 2 (wrap to tomorrow).",
    brute: "Scan every departure, keeping the smallest one ≥ t and the smallest overall: O(n) per call, O(1) space.",
    bottleneck: "The scan ignores the order. The list is two increasing runs, so halving can find the drop, and then the answer.",
    invariant: "The earliest departure lies in [lo, hi], and comparing departures[mid] with departures[hi] says which half holds it; then a lower bound over position i = index (start + i) % n. It breaks if mid is compared with departures[lo]."
  },
  hints: {
    h1: `<p>If the list were in plain increasing order, this would be a standard search for the first value at or after t. What stops you from doing that here, and can you undo it?</p>`,
    h2: `<p>First find the index of the earliest departure with a binary search. Within <code>[lo, hi]</code>, if <code>departures[mid] &gt; departures[hi]</code>, the drop is to the right of <code>mid</code>; otherwise <code>mid..hi</code> increases and the earliest departure is at <code>mid</code> or to its left.</p>`,
    idea: `<p>With <code>start</code> the index of the earliest departure, position <code>i</code> in time order is <code>departures[(start + i) % n]</code>, an increasing sequence. Binary search positions 0 to n for the first one at or after <code>t</code>. If the search ends at n, nothing is left today: return <code>start</code>. Otherwise return <code>(start + pos) % n</code>.</p>`
  },
  steps: [
    { label: "Find the earliest departure", html: `<p>Search <code>[0, n − 1]</code>. If <code>departures[mid] &gt; departures[hi]</code>, the drop lies after <code>mid</code>, so <code>lo = mid + 1</code>; otherwise <code>hi = mid</code>. When <code>lo == hi</code>, that index is <code>start</code>, the earliest departure.</p>` },
    { label: "Read the list in time order", html: `<p>Position <code>i</code> (0 to n − 1) in time order is index <code>(start + i) % n</code>. No copy of the array is needed; the modulo does the wrapping.</p>` },
    { label: "Search for the first departure at or after t", html: `<p>A lower bound over positions <code>[0, n)</code>: if the departure at <code>mid</code> is before <code>t</code>, <code>lo = mid + 1</code>, else <code>hi = mid</code>. Use <code>lo + (hi - lo) / 2</code> for the middle.</p>` },
    { label: "Wrap to tomorrow if needed", html: `<p>If <code>lo == n</code>, every departure is before <code>t</code>: return <code>start</code>. Otherwise return <code>(start + lo) % n</code>.</p>` }
  ],
  correctness: `<p><b>Shape of the list.</b> The list is a sorted list moved round by r places: one increasing run of the later times followed by one increasing run of the earlier times. Every value in the first run is larger than every value in the second.</p>
<p><b>Finding the earliest departure.</b> Invariant: its index lies in <code>[lo, hi]</code>. Initially <code>[0, n − 1]</code> holds every index. While <code>lo &lt; hi</code>, <code>mid &lt; hi</code>. If <code>departures[mid] &gt; departures[hi]</code>, then <code>mid</code> is in the first run and <code>hi</code> in the second, so the drop, and the earliest departure, lie after <code>mid</code>. Otherwise <code>departures[mid] &lt; departures[hi]</code> (the values are distinct), so there is no drop between <code>mid</code> and <code>hi</code>; the smallest value in <code>[mid, hi]</code> is at <code>mid</code>, and the earliest is at <code>mid</code> or before it. Either way the range shrinks and still holds the earliest. It ends with <code>lo == hi == start</code>.</p>
<p><b>The lower bound.</b> Let <code>A[i] = departures[(start + i) % n]</code>; A is strictly increasing. Invariant: <code>A[0..lo)</code> are all before <code>t</code> and <code>A[hi..n)</code> are all at or after <code>t</code>. It holds at the start (<code>lo = 0</code>, <code>hi = n</code>), and each step keeps it because A is increasing. At the end <code>lo = hi</code> is the number of departures before <code>t</code>. If <code>lo &lt; n</code>, <code>A[lo]</code> is the smallest departure at or after <code>t</code>, at index <code>(start + lo) % n</code>. If <code>lo = n</code>, none is left today, and tomorrow's first train is <code>A[0]</code>, at index <code>start</code>.</p>`,
  complexity: `<p><b>Time:</b> each loop halves its range, so the first runs at most ⌈log₂ n⌉ times and the second at most ⌈log₂ n⌉ + 1 times: about 11 steps each for n = 1440. Every step is one or two array reads and a modulo, O(1). Total O(log n).</p>
<p><b>Space:</b> O(1). Building the list in time order as a new array would cost O(n) time and space on every call, which is exactly what the requirement forbids.</p>`,
  traceNote: `<p>Each row shows a search step before its comparison. In the first two rows, 45 is smaller than the last entry, so <code>hi</code> moves down to index 2; then 1395 is bigger than 45, so <code>lo</code> jumps past the late-evening trains to index 2 as well, and <code>start = 2</code>. The last rows search positions in time order; <code>value</code> is the departure at that position, read through <code>(start + mid) % n</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Returning -1 when nothing is left today", defect: "contract",
      find: "        return lo == n ? start : (start + lo) % n;",
      replace: "        return lo == n ? -1 : (start + lo) % n;",
      why: `<p>The search is right, but the contract has no "not found": the same timetable runs every day, so a passenger who misses the last train takes tomorrow's first one. With one train at 100 and t = 200, the answer is index 0, not −1.</p>`,
      test: { a: [[100], 200], e: 0 }
    },
    {
      id: "w2", label: "Comparing with the left end to find the earliest", defect: "invariant",
      find: "            if (departures[mid] > departures[hi]) lo = mid + 1;   // the drop is after mid",
      replace: "            if (departures[mid] >= departures[lo]) lo = mid + 1;  // compares with the left end",
      why: `<p>When <code>departures[mid] ≥ departures[lo]</code>, the stretch <code>lo..mid</code> increases, but the earliest departure can still be at <code>lo</code>: that is the case when the list is not rotated at all. The search then moves past it and ends on the latest train. Comparing with <code>departures[hi]</code> always says correctly which side of <code>mid</code> the drop is on.</p>`,
      test: { a: [[100, 200], 50], e: 0 }, stress: true
    },
    {
      id: "w3", label: "Strictly after instead of at or after", defect: "off-by-one",
      find: "            if (departures[(start + mid) % n] < t) lo = mid + 1;",
      replace: "            if (departures[(start + mid) % n] <= t) lo = mid + 1;",
      why: `<p>With <code>&lt;=</code>, a train leaving exactly at minute <code>t</code> is skipped, so the search finds the first train strictly after <code>t</code>. The passenger arriving at minute 100 is sent to the 200 train instead of the 100 one.</p>`,
      test: { a: [[100, 200], 100], e: 0 }
    },
    {
      id: "w4", label: "Treating the timetable as sorted", defect: "wrong-technique",
      code: "class Solution {\n    public int nextDeparture(int[] departures, int t) {\n        int lo = 0, hi = departures.length;\n        while (lo < hi) {\n            int mid = lo + (hi - lo) / 2;\n            if (departures[mid] < t) lo = mid + 1;\n            else hi = mid;\n        }\n        return lo == departures.length ? 0 : lo;   // assumes index 0 is the earliest\n    }\n}\n",
      why: `<p>A plain lower bound needs the whole list in increasing order, and the drop at midnight breaks that: the values before <code>mid</code> are not all smaller. In <code>[200, 100]</code> with t = 50 it settles on index 0 (200) and misses the 100 train at index 1. The rotation has to be undone first, by finding where the list drops.</p>`,
      test: { a: [[200, 100], 50], e: 1 }
    }
  ],
  variations: [
    `<p><b>Search in Rotated Sorted Array (LeetCode 33):</b> find an exact value instead of the first one at or after t. One search is enough: at each step one half is sorted, and you check whether the target lies inside it.</p>`,
    `<p><b>Find Minimum in Rotated Sorted Array (LeetCode 153):</b> the first half of this problem on its own. With duplicates (LeetCode 154), <code>departures[mid] == departures[hi]</code> tells you nothing, so shrink <code>hi</code> by one, and the worst case becomes O(n).</p>`,
    `<p><b>Many queries on one timetable:</b> because the minutes lie in [0, 1440), a table <code>next[m]</code> for every minute can be filled once in O(1440), backwards round the clock, and then each query is O(1).</p>`,
    `<p><b>Find Smallest Letter Greater Than Target (LeetCode 744):</b> the same "first at or after, wrapping round" rule on an ordinary sorted array, with strictly greater instead of at or after.</p>`
  ],
  explain: `<p>"The list is sorted except for one drop at midnight, and each call has to be logarithmic, so I want two halving searches. First I find the earliest departure. Within lo and hi, if the middle value is bigger than the value at hi, the drop is to the right of the middle, otherwise the middle-to-hi stretch increases and the earliest is at the middle or before it. Comparing with hi, not lo, matters, because a list that isn't rotated at all would fool the comparison with lo. Once I know start, position i in time order is start plus i, modulo n, which is an increasing sequence, so I do a normal lower bound for the first departure at or after t. If the lower bound comes back as n, nothing is left today and I return start, tomorrow's first train. Both searches are O(log n), about eleven steps for fourteen hundred and forty trains, with O(1) space. I'd test t exactly equal to a departure, t after the last train, a list that isn't rotated, and a single departure."</p>`,
  followups: [
    { q: "Can you do it with one binary search instead of two?", a: "Yes, at each step decide which half is sorted and whether t's answer can lie in it, as in LeetCode 33, but the wrapping rule adds cases. Two simple searches are easier to get right under time pressure and are still O(log n)." },
    { q: "What changes if two trains could leave at the same minute?", a: "Finding the drop needs a third case. When departures[mid] equals departures[hi] you cannot tell which side the drop is on: if departures[hi − 1] > departures[hi], hi is the drop itself, so stop there; otherwise shrink hi by one. Shrinking blindly can stop on a copy before the drop ([1, 1, 1, 2, 1] would start at index 0), and then the time order is wrong. The worst case becomes O(n), as in LeetCode 154; the lower bound afterwards returns the first of the equal trains." }
  ],
  insight: {
    trigger: "A sorted list that has been rotated, and a query for the first element at or after a value, possibly wrapping round.",
    technique: "Two binary searches: find the rotation point by comparing mid with hi, then a lower bound over the virtual sorted order (start + i) % n.",
    invariant: "The earliest element lies in [lo, hi]; then positions before lo are before t and positions from hi on are at or after t.",
    trap: "Comparing mid with lo (fails when the list is not rotated), < versus <= for at or after, and forgetting to wrap to tomorrow."
  },
  related: ["P0033", "P0153", "P0744", "P0034"]
};
