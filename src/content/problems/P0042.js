export default {
  id: "P0042",
  source: "LeetCode 42",
  site: "leetcode",
  num: 42,
  title: "Trapping Rain Water",
  url: "https://leetcode.com/problems/trapping-rain-water/",
  difficulty: "Hard",
  tier: 1,
  minutes: 40,
  patterns: ["two-pointers", "prefix-sums"],
  module: "m06",

  contract: `<p>You get <code>height</code>, the heights of n bars of width 1 standing side by side. After rain, the water above a bar rises to the lower of two walls: the tallest bar at or to its left, and the tallest bar at or to its right. Return the total units of water held above all the bars.</p>`,
  clarify: [
    { q: "Does water spill off the ends?", a: "Yes. A bar with no taller bar on one side holds nothing, so the first and last bars never hold water." },
    { q: "How much water sits above a single bar?", a: "min(tallest bar at or left of it, tallest bar at or right of it) minus its own height. Both maxima include the bar itself, so the amount is never negative." },
    { q: "Can heights be 0?", a: "Yes. Zero-height bars are the floor between walls, and n can be 1." },
    { q: "Can the total overflow an int?", a: "Not here: at most 19 998 bars of water 10⁵ deep, 1 999 800 000, which is just below 2³¹ − 1. With larger limits the total would need a long." }
  ],
  constraints: `<p>1 ≤ n ≤ 2·10⁴ · 0 ≤ <code>height[i]</code> ≤ 10⁵</p>`,
  target: `<p>Scanning both sides for every bar is O(n²), about 4·10⁸ steps for n = 2·10⁴: slow and with no margin. Precomputed prefix and suffix maxima give O(n) time with O(n) space; two pointers give O(n) time with O(1) space. The total fits in an <code>int</code>.</p>`,
  handExample: {
    input: "height = [4, 1, 3, 0, 2]",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Above the 1: the walls are 4 on the left and 3 on the right, so the water rises to 3 and holds 2 units. Above the 3: nothing, because 3 is already as high as the lower wall. Above the 0: the walls are 4 and 2, so it holds 2. The two end bars hold nothing. Total 4.</p>`
  },
  six: {
    contract: "Total water above n bars, where bar i holds min(tallest at or left of i, tallest at or right of i) − height[i].",
    constraints: "n ≤ 2·10⁴ and heights ≤ 10⁵: aim for O(n); the total is at most 1 999 800 000, so an int is enough.",
    example: "[4, 1, 3, 0, 2] → 4 (2 above the 1, 2 above the 0).",
    brute: "For each bar, scan left and right for the tallest bar on each side: O(n²) time, O(1) space.",
    bottleneck: "The scans repeat work: the tallest bar up to i + 1 is max(tallest up to i, height[i + 1]). Precompute both maxima in two passes, or use two pointers so that the side whose maximum decides a bar is always known.",
    invariant: "With two pointers: no bar outside [lo, hi] is taller than the tallest bar inside, so the lower end's own running maximum decides its water. It breaks if you settle the taller end."
  },
  hints: {
    h1: `<p>Before thinking about the whole array, work out the water above one bar. Which two numbers decide it?</p>`,
    h2: `<p>Bar i holds <code>min(maxLeft(i), maxRight(i)) − height[i]</code>, where both maxima include bar i. You can precompute both in two passes. To avoid the arrays: if you know that some bar on the right is at least as tall as everything on the left, which of the two maxima decides bar i?</p>`,
    idea: `<p>Keep <code>lo</code>, <code>hi</code>, <code>leftMax</code> and <code>rightMax</code>. If <code>height[lo] &lt; height[hi]</code>, the bar at hi is a right wall at least as tall as anything on the left side, so bar lo holds <code>leftMax − height[lo]</code> once <code>leftMax</code> includes it: add that and move lo. Otherwise settle hi the same way from the right. Stop when the pointers meet.</p>`
  },
  steps: [
    { label: "Choose the technique", html: `<p>A sliding window needs a property of a contiguous stretch that changes predictably as the stretch grows. Here a bar's water depends on the tallest bars anywhere to its left and right, so no window fits. Maxima over a prefix and a suffix do fit, and two pointers can replace the arrays. Write this choice down before coding.</p>` },
    { label: "Decide the water above one bar", html: `<p>Bar i holds <code>Math.min(maxLeft, maxRight) − height[i]</code>, where <code>maxLeft</code> is the tallest bar in <code>height[0..i]</code> and <code>maxRight</code> the tallest in <code>height[i..n − 1]</code>. Including bar i in both keeps the amount at zero or more.</p>` },
    { label: "First way: prefix and suffix maxima", html: `<p>Fill <code>leftMax[0] = height[0]</code> and <code>leftMax[i] = Math.max(leftMax[i − 1], height[i])</code> from the left, and the mirror image <code>rightMax</code> from the right. A third pass adds <code>Math.min(leftMax[i], rightMax[i]) − height[i]</code>. This is O(n) time and O(n) space, and it is the easiest version to prove.</p>` },
    { label: "Second way: settle the lower end", html: `<p>Use <code>lo = 0</code> and <code>hi = n − 1</code>. If <code>height[lo] &lt; height[hi]</code>, the right side already has a wall at least as tall as everything on the left, so the left maximum decides bar lo. Otherwise the right maximum decides bar hi. Settle that bar and move its pointer inward.</p>` },
    { label: "Raise the wall, then add water", html: `<p>For the settled bar, first update the running maximum (<code>leftMax = Math.max(leftMax, height[lo])</code>), then add <code>leftMax − height[lo]</code>. In this order the bar counts as its own wall and the amount is never negative.</p>` },
    { label: "Stop when the pointers meet", html: `<p>The loop runs while <code>lo &lt; hi</code>. The bar where they meet is the tallest of all, so it holds nothing and needs no step of its own.</p>` }
  ],
  correctness: `<p>Let L(i) = max(<code>height[0..i]</code>) and R(i) = max(<code>height[i..n − 1]</code>), so bar i holds w(i) = min(L(i), R(i)) − <code>height[i]</code>.</p>
<p><b>Invariant.</b> (a) <code>leftMax</code> = max(<code>height[0..lo)</code>) and <code>rightMax</code> = max(<code>height(hi..n − 1]</code>), each 0 for an empty range; (b) <code>water</code> is the sum of w(i) over the bars outside [lo, hi]; (c) every bar outside [lo, hi] is at most M = max(<code>height[lo..hi]</code>).</p>
<p><b>Initialisation.</b> With lo = 0 and hi = n − 1 no bar is outside, and all three variables are 0.</p>
<p><b>Maintenance.</b> Suppose <code>height[lo] &lt; height[hi]</code>. Then bar lo is not the tallest in [lo, hi], so M = max(<code>height[lo + 1..hi]</code>), which is at most R(lo). By (c) every bar left of lo is at most M, and <code>height[lo]</code> &lt; M, so L(lo) ≤ M ≤ R(lo). Hence w(lo) = L(lo) − <code>height[lo]</code>, and L(lo) is exactly <code>leftMax</code> after the update, so the code adds w(lo). After lo moves up, (a) and (b) hold, and (c) holds because the bar just settled is below <code>height[hi]</code>, which is still inside the range, and the maximum of the range has not changed. The case <code>height[lo] ≥ height[hi]</code> is the mirror image: then M = max(<code>height[lo..hi − 1]</code>) and R(hi) ≤ M ≤ L(hi), so w(hi) = R(hi) − <code>height[hi]</code>.</p>
<p><b>Termination.</b> hi − lo shrinks by one per step. When lo = hi, (c) says the remaining bar is the tallest in the array, so w(lo) = 0 and <code>water</code> is the total.</p>`,
  complexity: `<p><b>Time:</b> n − 1 iterations of O(1) work (a comparison, a <code>Math.max</code> and an addition): O(n). The prefix-maxima way also takes O(n), in three passes.</p>
<p><b>Space:</b> four <code>int</code> variables, O(1). The prefix-maxima way needs two <code>int[n]</code> arrays, O(n), about 160 KB for n = 2·10⁴.</p>`,
  traceNote: `<p>Each row settles one bar. <b>its wall</b> is the running maximum on the side being settled; the other side is known to have a wall at least as tall, which is why this one decides. The pointers meet at the tallest bar, which never gets a row.</p>`,
  wrong: [
    {
      id: "w1", label: "Adding water before raising the wall", defect: "update-order",
      find: "                leftMax = Math.max(leftMax, height[lo]);\n                water += leftMax - height[lo];         // so the left wall alone decides bar lo\n                lo++;\n            } else {                                   // a wall at least this tall stands on the left\n                rightMax = Math.max(rightMax, height[hi]);\n                water += rightMax - height[hi];        // so the right wall alone decides bar hi",
      replace: "                water += leftMax - height[lo];\n                leftMax = Math.max(leftMax, height[lo]);\n                lo++;\n            } else {\n                water += rightMax - height[hi];\n                rightMax = Math.max(rightMax, height[hi]);",
      why: `<p>A bar taller than every bar before it is its own wall. If the water is added before the running maximum includes the bar, <code>leftMax − height[lo]</code> is negative for such a bar, and the total drops below the true amount.</p>`,
      test: { a: [[1, 2]], e: 0 }
    },
    {
      id: "w2", label: "Settling the taller end", defect: "invariant",
      find: "if (height[lo] < height[hi]) {", replace: "if (height[lo] > height[hi]) {",
      why: `<p>Settling a bar with its own side's maximum is only safe when the other end is at least as tall. Moving the taller end breaks the invariant in two ways: a bar can be settled with the higher of its two walls and get water that would run off the other side, and the pointers can meet at a low bar instead of the tallest one, so the water above that bar is never counted.</p>`,
      test: { a: [[2, 0, 1]], e: 1 }, stress: true
    },
    {
      id: "w3", label: "Only the left wall", defect: "wrong-technique",
      code: "class Solution {\n    public int trap(int[] height) {\n        int leftMax = 0, water = 0;\n        for (int h : height) {\n            leftMax = Math.max(leftMax, h);\n            water += leftMax - h;              // assumes a wall this tall on the right\n        }\n        return water;\n    }\n}\n",
      why: `<p>One pass from the left knows the left wall of each bar but not the right one. Water above a bar is limited by the <i>lower</i> of the two walls, so a bar after the last tall wall, where the water would run off the right end, gets water it cannot hold.</p>`,
      test: { a: [[1, 0]], e: 0 }
    },
    {
      id: "w4", label: "Maxima that leave out the bar itself", defect: "off-by-one",
      code: "class Solution {\n    public int trap(int[] height) {\n        int n = height.length;\n        int[] leftMax = new int[n], rightMax = new int[n];\n        for (int i = 1; i < n; i++) leftMax[i] = Math.max(leftMax[i - 1], height[i - 1]);         // bars strictly left\n        for (int i = n - 2; i >= 0; i--) rightMax[i] = Math.max(rightMax[i + 1], height[i + 1]);  // bars strictly right\n        int water = 0;\n        for (int i = 0; i < n; i++) water += Math.min(leftMax[i], rightMax[i]) - height[i];\n        return water;\n    }\n}\n",
      why: `<p>This is the first way with exclusive maxima. A bar taller than both of its walls then gets <code>min − height</code> below zero. Including the bar in both maxima (<code>leftMax[0] = height[0]</code> and <code>leftMax[i] = Math.max(leftMax[i − 1], height[i])</code>) keeps every amount at zero or more.</p>`,
      test: { a: [[1, 2, 1]], e: 0 }
    }
  ],
  variations: [
    `<p><b>A third way, the monotonic stack:</b> keep a stack of bars with decreasing heights; when a taller bar arrives, pop and fill the layer between it and the previous taller bar. O(n) time and O(n) space, and it adds water layer by layer instead of column by column.</p>`,
    `<p><b>Trapping Rain Water II (LeetCode 407):</b> a 2-D height map. The boundary plays the role of the two pointers: always settle the lowest boundary cell next, using a min-heap.</p>`,
    `<p><b>Container With Most Water (LeetCode 11):</b> it looks similar, but only two lines hold water and the bars between them are ignored, so the answer is one pair, not a sum.</p>`,
    `<p><b>Heights arriving as a stream:</b> prefix maxima are known on the fly, but suffix maxima are not. The stack version can report the water trapped so far after each new bar.</p>`
  ],
  explain: `<p>"Before coding I compared the techniques. A sliding window doesn't fit, because the water over a bar depends on the tallest bars anywhere on both sides of it. The water above bar i is the smaller of the tallest bar on its left and the tallest on its right, both including itself, minus its height. The first way precomputes both maxima in two arrays, which is O(n) time and O(n) space. To save the arrays I use two pointers. If the bar at lo is lower than the bar at hi, the right side already has a wall at least as tall as anything on the left, so the left maximum alone decides bar lo: I raise leftMax, add leftMax minus the height, and move lo. Otherwise I do the same from the right. The invariant is that no bar outside the pointers is taller than the tallest one between them. That's O(n) time and O(1) space, and the total stays under two billion, so an int is enough. I'd test one bar, rising and falling heights that trap nothing, a single valley, and two tall walls around a flat floor."</p>`,
  followups: [
    { q: "Why is it safe to settle the lower end without knowing the true maximum on the other side?", a: "The higher end bar is already at least as tall as everything on the lower side, so the true maximum on the other side is at least that tall too. The smaller of the two maxima is therefore the lower side's maximum, which is known." },
    { q: "How would you solve the 2-D version?", a: "Put every boundary cell into a min-heap and mark it visited. Repeatedly pop the lowest cell; for each unvisited neighbour, add max(0, popped height − neighbour height) and push the neighbour with height max(popped, neighbour). O(r·c·log(r·c))." }
  ],
  insight: {
    trigger: "Each position's answer depends on the maximum to its left and the maximum to its right.",
    technique: "Prefix and suffix maxima, or two pointers that always settle the lower end.",
    invariant: "No bar outside [lo, hi] is taller than the tallest bar inside, so the lower end's own side decides its water.",
    trap: "Adding water before raising the running maximum, settling the taller end, or using only the left wall."
  },
  related: ["P0011", "P0407", "P0084", "P0238"]
};
