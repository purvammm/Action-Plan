export default {
  id: "P0084",
  source: "LeetCode 84",
  site: "leetcode",
  num: 84,
  title: "Largest Rectangle in Histogram",
  url: "https://leetcode.com/problems/largest-rectangle-in-histogram/",
  difficulty: "Hard",
  tier: 1,
  minutes: 45,
  patterns: ["monotonic-stack"],
  module: "m11",

  contract: `<p>A histogram has <code>n</code> bars of width 1 standing side by side; <code>heights[i]</code> is the height of bar <code>i</code>. Return the area of the largest rectangle that fits inside the histogram. Such a rectangle covers a range of consecutive bars, and its height can be at most the lowest bar in that range.</p>`,
  clarify: [
    { q: "Must the rectangle's bottom be on the base line?", a: "Yes. It covers whole bars from i to j and is as tall as the lowest bar in that range, so its area is (j − i + 1) × min(heights[i..j])." },
    { q: "Can heights be 0?", a: "Yes. A bar of height 0 splits the histogram: no rectangle with positive area can cross it." },
    { q: "Can the area overflow an int?", a: "No. The largest possible area is 10⁴ × 10⁵ = 10⁹, below 2³¹ − 1 ≈ 2.1·10⁹, so int is enough here (it would not be with heights up to 10⁵)." },
    { q: "Do equal neighbouring bars need special care?", a: "They can be treated either way, as long as the full width of a run of equal bars is measured at least once. Both popping on >= and popping on > give the right maximum." }
  ],
  constraints: `<p>1 ≤ <code>heights.length</code> ≤ 10⁵ · 0 ≤ <code>heights[i]</code> ≤ 10⁴</p>`,
  target: `<p>n = 10⁵, so O(n²) means up to 5·10⁹ range checks, or 10¹⁰ steps for expanding left and right from every bar when all bars are equal: too slow. O(n log n) (divide and conquer with a range-minimum structure) would pass; the monotonic stack is O(n). The answer fits in an <code>int</code> because 10⁴ × 10⁵ = 10⁹.</p>`,
  handExample: {
    input: "heights = [3, 1, 3, 2, 2]",
    answer: "6",
    accept: ["6", "six"],
    explain: `<p>The bars at indices 2 to 4 have heights 3, 2 and 2; the lowest is 2, so a rectangle of height 2 and width 3 fits: area 6. Height 1 across all five bars gives only 5, and the bars of height 3 are too narrow (3 each).</p>`
  },
  six: {
    contract: "The largest area of a rectangle over consecutive bars, as tall as the lowest bar it covers.",
    constraints: "n ≤ 10⁵ and heights ≤ 10⁴: the area is at most 10⁹, which fits in an int; aim for O(n).",
    example: "[3, 1, 3, 2, 2] → 6 (height 2 over the last three bars); [2, 4, 4, 1, 3] → 8.",
    brute: "Every range with a running minimum, O(n²); or for each bar, expand left and right while the bars are not lower, also O(n²).",
    bottleneck: "For each bar we only need its nearest lower bar on the left and on the right; scanning for them again and again is the waste. A stack can supply both when the bar is popped.",
    invariant: "The stack holds bar indices with strictly increasing heights; when a bar is popped by a bar that is not taller, the popper is its right boundary and the new top its left boundary. It breaks without a final height-0 bar (the stack is never emptied) and if the width is measured from the popped bar."
  },
  hints: {
    h1: `<p>Every candidate rectangle has a lowest bar. Fix a bar and assume it is the lowest one in the rectangle: how far can the rectangle stretch to the left and to the right?</p>`,
    h2: `<p>For bar <code>i</code> the rectangle stops at the nearest bar on each side that is lower than <code>heights[i]</code>. Those are "previous smaller" and "next smaller" elements. Keep a stack of indices with increasing heights: when a bar is popped, which bar is its right boundary, and which is its left?</p>`,
    idea: `<p>Scan <code>i</code> from 0 to n, treating index n as a bar of height 0. While the top bar is at least as tall as the current one, pop it: its height is <code>h</code>, its right boundary is <code>i</code>, and its left boundary is the new top (or −1 if the stack is empty), so the width is <code>i − left − 1</code>. Track the largest <code>h × width</code>, then push <code>i</code>.</p>`
  },
  steps: [
    { label: "Fix the lowest bar of each rectangle", html: `<p>The best rectangle whose lowest bar is bar <code>t</code> spans from just after the nearest lower bar on its left to just before the nearest lower bar on its right. So the answer is the largest of these n rectangles, and we need both boundaries for every bar.</p>` },
    { label: "Keep rising bars on a stack", html: `<p>Push indices so that their heights strictly increase from bottom to top. Then the bar just below any bar on the stack is its nearest lower bar on the left.</p>` },
    { label: "Measure a bar when it is popped", html: `<p>When bar <code>i</code> is not taller than the top, the top cannot extend past <code>i</code>: pop it, take <code>left</code> as the new top (−1 if none) and compute <code>height × (i − left − 1)</code>. Keep popping while the top is at least as tall as bar <code>i</code>, then push <code>i</code>.</p>` },
    { label: "Flush the stack with a height-0 bar", html: `<p>Bars still on the stack at the end extend to the right edge. Running the loop once more with <code>i = n</code> and height 0 pops and measures all of them, so no second loop is needed.</p>` }
  ],
  correctness: `<p><b>The answer is one of n rectangles.</b> Take a largest rectangle over bars a..b with height H = min(heights[a..b]). It cannot be wider: bar a − 1 (if it exists) and bar b + 1 (if it exists) are lower than H. Let t be the <i>rightmost</i> bar in a..b with height H. Then a − 1 is t's nearest strictly lower bar on the left, and b + 1 is the first bar after t that is not taller than H, because every bar between t and b is taller than H.</p>
<p><b>Invariant.</b> After bar i is pushed, the heights on the stack strictly increase from bottom to top, and the bar below each stacked bar is its nearest strictly lower bar on the left. Popping every bar that is at least as tall as bar i before pushing it keeps both parts: the bars between bar i's new neighbour and bar i were all at least as tall as bar i, either popped now or popped earlier by something at least as low as them.</p>
<p><b>What a pop measures.</b> A bar t still on the stack when bar i arrives was not popped by any bar between them, so all those bars are strictly taller than t. When bar i (not taller than t) pops it, the range from <code>left + 1</code> to <code>i − 1</code> has every bar at least <code>heights[t]</code> tall, so the computed area is a real rectangle and never too large. For the rightmost lowest bar t of an optimal rectangle, bar b + 1 (or the height-0 bar at n) is the first bar that pops t, and the new top is a − 1, so the computed width is exactly b − a + 1. Every bar is popped, thanks to the final height-0 bar, so the optimum is measured and <code>best</code> ends equal to it.</p>`,
  complexity: `<p><b>Time:</b> the loop runs n + 1 times. Every index is pushed once and popped once, so the inner <code>while</code> runs at most n times in total over the whole scan, whatever the heights. Each <code>ArrayDeque</code> push, pop and peek is O(1) (amortised for push). Total O(n).</p>
<p><b>Space:</b> O(n) for the stack when the heights never fall, as in the third performance test, where every bar waits for the final height-0 bar. The values are boxed <code>Integer</code> indices; an <code>int[]</code> with a top pointer would halve the memory traffic.</p>`,
  traceNote: `<p>Each row is one pop, with the area it measures. The second 4 pops the first 4 and measures only width 1, an underestimate that does no harm: the second 4 is the rightmost bar of the run, and when the 1 pops it, its left boundary is the 2, so it measures the full width 2 and area 8. The last rows come from the height-0 bar at the end, which flushes the 3 and then the 1 (width 5).</p>`,
  wrong: [
    {
      id: "w1", label: "No height-0 bar at the end", defect: "edge-case",
      find: "        for (int i = 0; i <= n; i++) {\n            int h = i == n ? 0 : heights[i];                      // a height-0 bar at the end empties the stack",
      replace: "        for (int i = 0; i < n; i++) {\n            int h = heights[i];                                   // nothing empties the stack at the end",
      why: `<p>A bar is only measured when a lower or equal bar pops it, so the bars still on the stack at the end are never measured. On rising bars [1, 2, 3] nothing is ever popped and the answer comes out as 0 instead of 4. Either add a height-0 bar at index n or empty the stack after the loop, using <code>n</code> as the right boundary.</p>`,
      test: { a: [[1, 2, 3]], e: 4 }
    },
    {
      id: "w2", label: "Measuring the width from the popped bar", defect: "invariant",
      find: "                int height = heights[stack.pop()];\n                int left = stack.isEmpty() ? -1 : stack.peek();   // the nearest lower bar on the left\n                best = Math.max(best, height * (i - left - 1));   // bars left+1 .. i-1 are all >= height",
      replace: "                int top = stack.pop();\n                int height = heights[top];\n                best = Math.max(best, height * (i - top));        // width measured from the popped bar only",
      why: `<p>The popped bar's rectangle also extends to its <i>left</i>, over every taller bar that was popped before it, as far as the bar now on top of the stack. In [2, 1, 2] the bar of height 1 spans all three bars, but measured from its own index it gets width 2, and the answer comes out as 2 instead of 3.</p>`,
      test: { a: [[2, 1, 2]], e: 3 }, stress: true
    },
    {
      id: "w3", label: "Counting the lower bar in the width", defect: "off-by-one",
      find: "                best = Math.max(best, height * (i - left - 1));   // bars left+1 .. i-1 are all >= height",
      replace: "                best = Math.max(best, height * (i - left));       // counts the lower bar too",
      why: `<p>Both <code>left</code> and <code>i</code> are bars that the rectangle cannot include, so the bars it covers are <code>left + 1</code> to <code>i − 1</code>, which is <code>i − left − 1</code> bars. With <code>i − left</code>, the final height-0 bar measures the 2 in [1, 2] with width 2 and returns 4, a rectangle that does not fit.</p>`,
      test: { a: [[1, 2]], e: 2 }
    },
    {
      id: "w4", label: "Expanding left and right from every bar", defect: "too-slow",
      code: "class Solution {\n    public int largestRectangleArea(int[] heights) {\n        int n = heights.length, best = 0;\n        for (int i = 0; i < n; i++) {\n            int left = i, right = i;\n            while (left > 0 && heights[left - 1] >= heights[i]) left--;        // widen while not lower\n            while (right < n - 1 && heights[right + 1] >= heights[i]) right++;\n            best = Math.max(best, heights[i] * (right - left + 1));\n        }\n        return best;\n    }\n}\n",
      why: `<p>This is the "fix the lowest bar" idea done directly, and it is correct. But on 10⁵ equal bars every bar expands across the whole histogram: about 10¹⁰ steps. The stack finds both boundaries for every bar with O(n) work in total.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Maximal Rectangle (LeetCode 85):</b> in a 0/1 matrix, turn each row into a histogram (the number of consecutive 1s ending at that row in each column) and run this algorithm on every row: O(rows × columns).</p>`,
    `<p><b>Sum of Subarray Minimums (LeetCode 907):</b> the same two boundaries, used to count how many subarrays have bar t as their minimum, instead of measuring one rectangle per bar. Equal values must then be counted exactly once, which needs a strict boundary on one side and a non-strict one on the other.</p>`,
    `<p><b>Maximum Subarray Min-Product (LeetCode 1856):</b> for each element as the minimum, the widest range is again given by the stack, and prefix sums give the range's sum; the answer needs <code>long</code> and a modulo.</p>`,
    `<p><b>Divide and conquer:</b> the lowest bar splits the problem into its left and right parts. With a sparse table for range minimums it is O(n log n); with a linear scan for the minimum it degrades to O(n²) on sorted input.</p>`
  ],
  explain: `<p>"Every rectangle has a lowest bar, so I'll fix the lowest bar and ask how far it can stretch: to the nearest lower bar on each side. I get both boundaries from a monotonic stack of indices with strictly increasing heights. I scan left to right, and when the current bar is not taller than the top, the top can't extend past it, so I pop the top and measure it: its height times the distance between the current index and the new top, minus one. Then I push the current index. The bar below any bar on the stack is its nearest lower bar on the left, and the bar that pops it is its right boundary. At the end I run one extra step with a bar of height zero so that everything left on the stack gets measured. Every index is pushed and popped once, so it's O(n) time and O(n) space, and the area fits in an int because it's at most ten to the nine. I'd test rising bars, falling bars, all equal bars and a zero in the middle."</p>`,
  followups: [
    { q: "Why is it safe that a bar sometimes measures less than its full width, for example the first of two equal bars?", a: "Each computed area is a real rectangle, so it never overestimates. And the full-width rectangle of a run of equal bars is measured by its rightmost bar, whose left boundary skips over the equal bars that it popped. So the maximum is always found." },
    { q: "How would you also return the range of bars of the best rectangle?", a: "When a pop improves best, record left + 1 and i − 1 as the range. The stack already knows both boundaries at that moment." }
  ],
  insight: {
    trigger: "For each element, the widest range in which it is the minimum (or maximum): rectangles, spans, contributions.",
    technique: "A monotonic stack of indices with increasing heights: the popper is the right boundary, the new top is the left boundary; a final height-0 bar flushes the stack.",
    invariant: "Heights on the stack strictly increase; the bar below each one is its nearest lower bar on the left.",
    trap: "Forgetting to flush the stack at the end, measuring the width from the popped index, and the off-by-one in i − left − 1."
  },
  related: ["P0085", "P0907", "P0901", "P0042"]
};
