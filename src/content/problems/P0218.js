export default {
  id: "P0218",
  source: "LeetCode 218",
  site: "leetcode",
  num: 218,
  title: "The Skyline Problem",
  url: "https://leetcode.com/problems/the-skyline-problem/",
  difficulty: "Hard",
  tier: 3,
  minutes: 45,
  patterns: ["sweep-line", "heap"],
  module: "m13",

  contract: `<p>Each building is a rectangle on flat ground, given as <code>[left, right, height]</code> with left &lt; right; the list is sorted by left. Return the skyline, the outline you see from far away, as a list of key points <code>[x, y]</code> sorted by x: each key point is where the outline's height changes to y, and the last one has y = 0. Two consecutive key points must not have the same height, so flat stretches made of several buildings appear as one segment.</p>`,
  clarify: [
    { q: "Does a building still count at x = right?", a: "No. A building covers [left, right): at x = right its height is gone. So [0, 2] and [2, 5] of the same height form one flat stretch with no key point at 2." },
    { q: "Must equal heights be merged?", a: "Yes. A key point is written only where the height changes, so [[0, 2, 3], [2, 5, 3]] gives [[0, 3], [5, 0]], not three points." },
    { q: "Can buildings be nested or share edges?", a: "Yes, in any way. Several buildings can start or end at the same x." },
    { q: "Can values overflow?", a: "Coordinates and heights go up to 2³¹ − 1. They fit in an int, but the difference of two of them may not, so comparators must use Integer.compare, not subtraction." }
  ],
  constraints: `<p>1 ≤ <code>buildings.length</code> ≤ 10⁴ · 0 ≤ <code>left</code> &lt; <code>right</code> ≤ 2³¹ − 1 · 1 ≤ <code>height</code> ≤ 2³¹ − 1 · <code>buildings</code> is sorted by left</p>`,
  target: `<p>Coordinates up to 2³¹ rule out an array indexed by x. Checking every building at each of the 2n edges is O(n²), about 2·10⁸ steps for n = 10⁴: it might pass, but it does not scale. A sweep over the sorted edges with a max-heap of standing buildings is O(n log n), a few hundred thousand heap steps.</p>`,
  handExample: {
    input: "buildings = [[0, 3, 2], [1, 2, 4]]",
    answer: "[[0, 2], [1, 4], [2, 2], [3, 0]]",
    accept: ["[[0, 2], [1, 4], [2, 2], [3, 0]]", "[0, 2], [1, 4], [2, 2], [3, 0]", "[0,2] [1,4] [2,2] [3,0]"],
    explain: `<p>The outline rises to 2 at x = 0, to 4 where the taller building starts at x = 1, falls back to 2 when it ends at x = 2, and drops to 0 at x = 3.</p>`
  },
  six: {
    contract: "The outline of overlapping rectangles: key points [x, height] where the height changes, sorted by x, ending with height 0, with no repeated heights.",
    constraints: "n ≤ 10⁴, coordinates and heights up to 2³¹ − 1: O(n log n), no array over x, no subtraction comparators.",
    example: "[[0, 3, 2], [1, 2, 4]] → [[0, 2], [1, 4], [2, 2], [3, 0]].",
    brute: "At every edge, scan all buildings for the tallest one with left ≤ x < right: O(n²) time.",
    bottleneck: "The scan looks at every building again at every edge, but only the tallest building still standing matters: a max-heap by height gives it, if ended buildings are removed when they reach the top.",
    invariant: "After the discard loop at x, every building with left ≤ x < right is in the heap and the top is standing, so its height is the outline on [x, next edge). It breaks with if instead of while in the discard loop, or with the right edge treated as part of the building."
  },
  hints: {
    h1: `<p>Draw a few buildings. At which x-coordinates can the height of the outline possibly change?</p>`,
    h2: `<p>Only at building edges. Sweep the edges from left to right; at each one you need the height of the tallest building that covers x. Which structure keeps the largest value of a set that gains and loses elements?</p>`,
    idea: `<p>Visit the sorted distinct edges. Keep a max-heap of <code>{height, right}</code>. At each edge x: offer every building with left ≤ x; poll while the top's right ≤ x, because it has ended; the height is the top's height, or 0 if the heap is empty; add <code>[x, height]</code> when it differs from the previous height.</p>`
  },
  steps: [
    { label: "Find the x positions that matter", html: `<p>Between two consecutive edges no building starts or ends, so the outline is flat there. Put every left and right into a <code>TreeSet&lt;Integer&gt;</code> to visit them in order without duplicates.</p>` },
    { label: "Keep standing buildings in a max-heap", html: `<p>Store <code>{height, right}</code> in a <code>PriorityQueue</code> ordered by <code>Integer.compare(q[0], p[0])</code>, tallest first. Keeping <code>right</code> in the entry is what lets the sweep recognise a building that has ended.</p>` },
    { label: "Add the buildings that start", html: `<p>The input is sorted by left, so one pointer offers each building the first time the sweep reaches an edge at or beyond its left.</p>` },
    { label: "Discard ended buildings lazily", html: `<p><code>PriorityQueue.remove(Object)</code> searches the whole array, O(n). Instead, leave an ended building in the heap while something taller is above it, since it cannot change the height. Only when it reaches the top does the <code>while</code> loop poll it. A building has ended at x when <code>right &lt;= x</code>.</p>` },
    { label: "Write a key point when the height changes", html: `<p>The height on [x, next edge) is the top's height, or 0. Add <code>List.of(x, height)</code> only if it differs from the previous height; that merges flat stretches and keeps one point per x.</p>` }
  ],
  correctness: `<p><b>Only edges matter.</b> Between consecutive edges the set of buildings covering a point does not change, so the outline is constant there. Writing a point at an edge exactly when the height differs from the previous stretch therefore produces every key point once, sorted by x, with no repeated heights. After the last edge no building stands, so the last point has height 0.</p>
<p><b>Invariant.</b> After the discard loop at edge x: (1) every building with left ≤ x &lt; right is in the heap, and (2) the top, if any, is one of them.</p>
<p><b>Why (1) holds.</b> Every building with left ≤ x has been offered, because the pointer offers buildings in order of left as soon as an edge reaches them. A building is polled only when its right is at most the current edge, so a polled building has ended and is not standing at x or any later edge.</p>
<p><b>Why (2) holds.</b> The discard loop stops when the heap is empty or the top has right &gt; x; the top's left is at most x because it was offered, so it is standing.</p>
<p><b>The height is right.</b> By (1) every standing building is in the heap, so none is taller than the top, and by (2) the top is standing. So the top's height is the tallest standing building, which is the outline's height on [x, next edge). Entries below the top may have ended; they cannot be taller than the top, and the loop discards them when they surface.</p>`,
  complexity: `<p><b>Time.</b> Up to 2n edges go into a <code>TreeSet</code>, O(n log n). Each building is offered once and polled at most once, O(log n) each, so all heap work is O(n log n) even though the discard loop can poll several entries at one edge. The rest is O(1) per edge. Total O(n log n).</p>
<p><b>Space.</b> O(n): the edge set (boxed <code>Integer</code>s), up to n heap entries including ended ones that have not surfaced, and up to 2n key points.</p>`,
  traceNote: `<p>Watch the entry (2, ends 3). It ends at x = 3 but stays in the heap below (5, ends 6), because it cannot change the height while a taller building stands. It is discarded only at x = 7, when it reaches the top: that is lazy deletion.</p>`,
  wrong: [
    {
      id: "w1", label: "Treating the right edge as part of the building", defect: "off-by-one",
      find: "tallest.peek()[1] <= x",
      replace: "tallest.peek()[1] < x",
      why: `<p>A building covers [left, right), so at x = right it no longer counts. With <code>&lt;</code> the building survives its own right edge, and if no later edge comes, it is never removed: for a single building [1, 3, 5] this version returns [[1, 5]] and the outline never comes back down to 0.</p>`,
      test: { a: [[[1, 3, 5]]], e: [[1, 5], [3, 0]] },
      stress: true
    },
    {
      id: "w2", label: "Discarding with if instead of while", defect: "invariant",
      find: "while (!tallest.isEmpty() && tallest.peek()[1] <= x) tallest.poll();   // lazy deletion",
      replace: "if (!tallest.isEmpty() && tallest.peek()[1] <= x) tallest.poll();      // discards at most one",
      why: `<p>Lazy deletion leaves ended buildings in the heap, so when the top is removed the next entry may have ended too. With <code>if</code>, only one entry is discarded per edge and an ended building can be read as the height. For [[0, 3, 5], [1, 3, 4]] both buildings end at x = 3, but this version removes only the taller one and writes [3, 4] instead of [3, 0]. The loop must continue until the top is standing.</p>`,
      test: { a: [[[0, 3, 5], [1, 3, 4]]], e: [[0, 5], [3, 0]] }
    },
    {
      id: "w3", label: "An event sweep with a subtraction comparator", defect: "overflow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> getSkyline(int[][] buildings) {\n        List<int[]> events = new ArrayList<>();\n        for (int[] b : buildings) {\n            events.add(new int[]{b[0], -b[2]});        // a start, stored with a negative height\n            events.add(new int[]{b[1], b[2]});         // an end\n        }\n        events.sort((p, q) -> p[0] != q[0] ? p[0] - q[0] : p[1] - q[1]);   // subtraction\n        TreeMap<Integer, Integer> heights = new TreeMap<>(Map.of(0, 1));    // height -> buildings\n        List<List<Integer>> skyline = new ArrayList<>();\n        int prev = 0;\n        for (int[] e : events) {\n            if (e[1] < 0) heights.merge(-e[1], 1, Integer::sum);\n            else if (heights.merge(e[1], -1, Integer::sum) == 0) heights.remove(e[1]);\n            int cur = heights.lastKey();\n            if (cur != prev) { skyline.add(List.of(e[0], cur)); prev = cur; }\n        }\n        return skyline;\n    }\n}\n",
      why: `<p>A popular alternative sorts start and end events at each x so that starts (stored as negative heights) come before ends, and keeps the heights in a <code>TreeMap</code> multiset. The idea is sound, but <code>p[1] - q[1]</code> compares −h with +h by subtraction, and for heights near 2³¹ − 1 the difference 2h overflows to a negative number. At x = 2 in [[0, 2, 2³¹ − 1], [2, 4, 2³¹ − 1]] the end is then sorted before the start, and the outline briefly drops to 0, giving [2, 0] and [2, 2³¹ − 1] at the same x. <code>Integer.compare(p[1], q[1])</code> fixes it.</p>`,
      test: { a: [[[0, 2, 2147483647], [2, 4, 2147483647]]], e: [[0, 2147483647], [4, 0]] }
    }
  ],
  variations: [
    `<p><b>A TreeMap instead of lazy deletion:</b> keep a <code>TreeMap&lt;Integer, Integer&gt;</code> from height to the number of standing buildings with that height. An end decrements its height (removing it at zero) in O(log n), and <code>lastKey()</code> is the current height. Events at the same x then need a careful order, which is where the subtraction bug above appears.</p>`,
    `<p><b>Divide and conquer:</b> split the buildings in half, compute both skylines, and merge them like the merge step of merge sort, keeping the current height of each side and writing the larger one at each x. O(n log n) as well.</p>`,
    `<p><b>Falling Squares (LeetCode 699):</b> squares stack on top of each other instead of standing side by side, so each new square's base is the maximum height under it. With n ≤ 1000, checking all earlier squares is enough; for larger n, coordinate compression and a segment tree.</p>`,
    `<p><b>Divide Intervals Into Minimum Number of Groups (LeetCode 2406):</b> the same sweep over edges, but each event adds or removes 1 and the answer is the largest count. Here each event adds or removes a height and the answer is the outline of the maximum.</p>`
  ],
  explain: `<p>"The outline can only change at a building's left or right edge, so I sweep the sorted distinct edges. At each edge I need the tallest building that is still standing, so I keep a max-heap of height and right edge. At an edge x, I first offer every building that starts at or before x; the input is sorted by left, so one pointer does it. Then I discard ended buildings, those with right at most x, but lazily: only while they're at the top, because an ended building under a taller one can't affect the height, and removing from the middle of a PriorityQueue is linear. It has to be a while loop, since several ended buildings can surface one after another. The height is the top's height, or zero, and I write a key point only when it differs from the previous height. Every building enters and leaves the heap once, so it's O(n log n) time and O(n) space. I'd test touching buildings of the same height, nested buildings, two buildings ending at the same x, and heights near two to the thirty-one, where a subtraction comparator would overflow."</p>`,
  followups: [
    { q: "Why not remove a building from the heap as soon as it ends?", a: "PriorityQueue.remove(Object) has to search the backing array, which is O(n), so doing it for every building costs O(n²). With lazy deletion an ended building stays until it reaches the top and is then polled in O(log n); each building is polled at most once, so the total stays O(n log n)." },
    { q: "What changes if the buildings are not sorted by left?", a: "Sort them by left first, O(n log n), and the same sweep works. Alternatively, turn every building into a start event and an end event and sort all events by x." }
  ],
  insight: {
    trigger: "The outline, or the maximum, of overlapping ranges that changes only where ranges start or end.",
    technique: "Sweep the sorted edges with a max-heap of (height, end), discarding ended entries lazily when they reach the top.",
    invariant: "After discarding, every standing building is in the heap and the top is standing, so the top's height is the current outline.",
    trap: "Treating the right edge as inclusive, discarding with if instead of while, writing repeated heights, and subtraction comparators on values near 2³¹."
  },
  related: ["P2406", "P0056", "P0699", "P1094", "P0295"]
};
