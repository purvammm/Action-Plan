export default {
  id: "P0011",
  source: "LeetCode 11",
  site: "leetcode",
  num: 11,
  title: "Container With Most Water",
  url: "https://leetcode.com/problems/container-with-most-water/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["two-pointers", "greedy"],
  module: "m06",

  contract: `<p>You get an array <code>height</code> of n non-negative integers: line i stands at position i and is <code>height[i]</code> tall. Any two lines i &lt; j, together with the ground, form a container that holds water up to the shorter line, so its area is (j − i) · min(<code>height[i]</code>, <code>height[j]</code>). Return the largest such area. The lines between i and j do not affect the container.</p>`,
  clarify: [
    { q: "Do the lines between the two chosen ones matter?", a: "No. Only the two chosen lines and their distance count. (Counting the water above every bar is a different problem, Trapping Rain Water.)" },
    { q: "Is the width j − i or the number of lines?", a: "j − i, the distance between the positions. Two neighbouring lines make a container of width 1." },
    { q: "Can a height be 0?", a: "Yes. A container with a zero-height side holds nothing." },
    { q: "Can the area overflow an int?", a: "No. The largest possible area is (10⁵ − 1) · 10⁴ = 999 990 000, below 2³¹ − 1." }
  ],
  constraints: `<p>2 ≤ n ≤ 10⁵ · 0 ≤ <code>height[i]</code> ≤ 10⁴</p>`,
  target: `<p>All pairs is n(n − 1)/2 ≈ 5·10⁹ for n = 10⁵: far too slow. The target is O(n): one pass in which each step rules out every remaining pair that uses one of the two ends.</p>`,
  handExample: {
    input: "height = [2, 5, 4, 3]",
    answer: "6",
    accept: ["6"],
    explain: `<p>Lines 0 and 3 give width 3 and height min(2, 3) = 2; lines 1 and 3 give width 2 and height min(5, 3) = 3. Both hold 6. The tall pair (1, 2) is only 1 wide and holds 4.</p>`
  },
  six: {
    contract: "Choose i < j to maximise (j − i) · min(height[i], height[j]); the lines in between do not matter.",
    constraints: "n ≤ 10⁵ and heights ≤ 10⁴: aim for O(n); the largest area, 999 990 000, fits in an int.",
    example: "[2, 5, 4, 3] → 6.",
    brute: "Measure every pair: O(n²) time, about 5·10⁹ pairs for n = 10⁵, and O(1) space.",
    bottleneck: "Most pairs cannot win. Once the two end lines are measured, every pair that keeps the shorter end with a closer partner is narrower and no taller, so the shorter end can be dropped without measuring those pairs.",
    invariant: "Every pair with an end outside [lo, hi] has an area of at most best. It breaks if you move the taller end, because pairs that could still win are then dropped."
  },
  hints: {
    h1: `<p>Start with the widest container, made of the two end lines. Any other container is narrower. What would have to be true for it to hold more?</p>`,
    h2: `<p>Keep <code>lo</code> and <code>hi</code> with the invariant "every pair with an end outside [lo, hi] is no better than <code>best</code>". After measuring (lo, hi), one of the two ends cannot be part of a better pair. Which one, and why?</p>`,
    idea: `<p>Measure <code>(hi − lo) · min(height[lo], height[hi])</code>, then move the shorter end inward (either end on a tie). A pair that keeps the shorter end with any closer partner is narrower and at most as tall as that shorter end, so it cannot beat the area just measured.</p>`
  },
  steps: [
    { label: "Start with the widest container", html: `<p>Set <code>lo = 0</code>, <code>hi = n − 1</code> and <code>best = 0</code>. No pair has been ruled out yet, so the invariant holds.</p>` },
    { label: "Measure the current pair", html: `<p>Its area is <code>(hi − lo) * Math.min(height[lo], height[hi])</code>; keep the larger of that and <code>best</code>.</p>` },
    { label: "Drop the shorter end", html: `<p>If <code>height[lo] &lt; height[hi]</code>, every pair (lo, k) with k &lt; hi is narrower and no taller than <code>height[lo]</code>, so none of them beats the area just measured: <code>lo++</code>. Otherwise the same holds for <code>hi</code>: <code>hi--</code>.</p>` },
    { label: "Stop when the pointers meet", html: `<p>When <code>lo == hi</code> every pair has an end outside the range, so by the invariant <code>best</code> is the maximum.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Every pair (i, j) with i &lt; lo or j &gt; hi has an area of at most <code>best</code>, and <code>best</code> is the area of some pair.</p>
<p><b>Initialisation.</b> With lo = 0 and hi = n − 1 no pair has an end outside the range, so the claim holds with <code>best = 0</code>.</p>
<p><b>Maintenance.</b> The pair (lo, hi) is measured, so <code>best</code> ≥ its area. Suppose <code>height[lo]</code> ≤ <code>height[hi]</code>, so the area is (hi − lo) · <code>height[lo]</code>. For any k with lo &lt; k &lt; hi, the pair (lo, k) has area (k − lo) · min(<code>height[lo]</code>, <code>height[k]</code>) ≤ (k − lo) · <code>height[lo]</code> &lt; (hi − lo) · <code>height[lo]</code> ≤ <code>best</code>. Pairs (lo, k) with k ≥ hi were measured or are covered by the invariant. So every pair that uses lo is at most <code>best</code>, and moving lo to lo + 1 keeps the invariant. When <code>height[hi]</code> ≤ <code>height[lo]</code> the same argument applies to hi. (On a tie the code moves hi, which the second case covers.)</p>
<p><b>Termination.</b> hi − lo drops by 1 each step, so the loop ends after n − 1 steps with lo = hi. Then every pair has i &lt; lo or j &gt; hi, so every area is at most <code>best</code>, and <code>best</code> itself is the area of a measured pair: it is the maximum.</p>`,
  complexity: `<p><b>Time:</b> exactly n − 1 iterations, each a multiplication, a <code>Math.min</code>, a <code>Math.max</code> and one pointer move: O(n).</p>
<p><b>Space:</b> three <code>int</code> variables, O(1). The products stay below 10⁹, so no <code>long</code> is needed.</p>`,
  traceNote: `<p>Each row measures one pair and then moves the end with the shorter line. The best area is found by a pair that is not the outer pair: the short line at position 0 is dropped first, because no pair that keeps it can do better.</p>`,
  wrong: [
    {
      id: "w1", label: "Moving the taller end", defect: "invariant",
      find: "            if (height[lo] < height[hi]) lo++;     // lo cannot do better with any closer partner\n            else hi--;                             // hi cannot do better with any closer partner",
      replace: "            if (height[lo] < height[hi]) hi--;\n            else lo++;",
      why: `<p>Dropping the taller end is not justified: a closer partner for it may be taller than the current shorter end, giving a container that is narrower but much higher. The invariant fails, and the best pair can be discarded before it is ever measured.</p>`,
      test: { a: [[1, 3, 3]], e: 3 }, stress: true
    },
    {
      id: "w2", label: "Counting lines instead of gaps", defect: "off-by-one",
      find: "int area = (hi - lo) * Math.min(height[lo], height[hi]);",
      replace: "int area = (hi - lo + 1) * Math.min(height[lo], height[hi]);",
      why: `<p>The width of a container is the distance between its two lines, hi − lo. Adding 1 counts the lines instead, as if each line had a width of its own.</p>`,
      test: { a: [[1, 1]], e: 1 }
    },
    {
      id: "w3", label: "Measuring every pair", defect: "too-slow",
      code: "class Solution {\n    public int maxArea(int[] height) {\n        int best = 0;\n        for (int i = 0; i < height.length; i++)\n            for (int j = i + 1; j < height.length; j++)\n                best = Math.max(best, (j - i) * Math.min(height[i], height[j]));\n        return best;\n    }\n}\n",
      why: `<p>Correct, but it measures n(n − 1)/2 ≈ 5·10⁹ pairs for n = 10⁵. The two-pointer scan rules out a whole family of pairs with each measurement.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Trapping Rain Water (LeetCode 42):</b> every bar holds its own column of water, so the answer is a sum over bars bounded by the tallest bar on each side. The pointer moves look alike, but the invariant is different.</p>`,
    `<p><b>Largest Rectangle in Histogram (LeetCode 84):</b> the height is the minimum over <i>all</i> bars between the ends, so the lines in between do matter and a monotonic stack replaces the two pointers.</p>`,
    `<p><b>Return the pair instead of the area:</b> record <code>lo</code> and <code>hi</code> whenever <code>best</code> improves.</p>`,
    `<p><b>Boats to Save People (LeetCode 881):</b> another opposite-end scan on sorted data, where an exchange argument decides which end is finished at each step.</p>`
  ],
  explain: `<p>"First I checked the size: 10⁵ lines, so measuring all pairs, about 5 billion, is too slow. I start with the widest container, the two end lines. Its height is limited by the shorter line. Any other container that keeps that shorter line has to be narrower, and it can't be taller than that line, so it can't beat what I just measured. That means I can drop the shorter end for good and move that pointer inward. The invariant is: every pair with an end outside the two pointers is no better than the best I've recorded. One pointer moves per step, so it's O(n) time and O(1) space, and the largest area is under 10⁹, so int is fine. I'd test two lines, equal heights at both ends, increasing and decreasing heights, and zero heights."</p>`,
  followups: [
    { q: "What do you do when both ends have the same height?", a: "Move either one, or both. Every pair that keeps either end with a closer partner is narrower and no taller than the measured height, so neither end can be part of a better pair." },
    { q: "How is this different from Trapping Rain Water?", a: "Here only two lines matter and the bars in between are ignored. In Trapping Rain Water every bar holds water up to the lower of the tallest bars on its two sides, so the answer is a sum over all bars." }
  ],
  insight: {
    trigger: "Choose two positions to maximise their distance times the smaller of their two values.",
    technique: "Opposite-end pointers that always move the shorter end.",
    invariant: "Every pair with an end outside [lo, hi] is no better than best.",
    trap: "Moving the taller end, and computing the width as j − i + 1."
  },
  related: ["P0042", "P0167", "P0084", "P0881"]
};
