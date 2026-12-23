export default {
  id: "P1011",
  source: "LeetCode 1011",
  site: "leetcode",
  num: 1011,
  title: "Capacity To Ship Packages Within D Days",
  url: "https://leetcode.com/problems/capacity-to-ship-packages-within-d-days/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["binary-search-answer", "greedy"],
  module: "m08",

  contract: `<p>Packages with weights <code>weights[0..n)</code> wait on a conveyor and must be shipped in this order. Each day the ship takes the next packages in line, as many as it can without the day's total weight exceeding its capacity. Return the smallest capacity that ships every package within <code>days</code> days. Packages cannot be split or reordered, and a day may not be skipped in a way that changes the order.</p>`,
  clarify: [
    { q: "Can packages be reordered to pack the ship better?", a: "No. The order is fixed, so each day ships a contiguous block of the sequence." },
    { q: "Must every day be used?", a: "No: finishing in fewer days is fine. Within the limit means at most days days." },
    { q: "What is the smallest capacity that could possibly work?", a: "The heaviest package, since every package must fit on the ship by itself." },
    { q: "Can the total weight overflow?", a: "No: at most 5·10⁴ × 500 = 2.5·10⁷, well inside an int." }
  ],
  constraints: `<p>1 ≤ <code>days</code> ≤ <code>weights.length</code> ≤ 5·10⁴ · 1 ≤ <code>weights[i]</code> ≤ 500.</p>`,
  target: `<p>One feasibility check (how many days does capacity c need?) is a single greedy pass, O(n) = 5·10⁴ steps. Capacities range over [max weight, total weight], up to 2.5·10⁷ values, so trying them all is up to about 10¹² steps. Binary search on the capacity needs ⌈log₂ 2.5·10⁷⌉ = 25 checks, about 1.25·10⁶ steps.</p>`,
  handExample: {
    input: "weights = [4, 2, 5, 1, 3], days = 2",
    answer: "9",
    accept: ["9", "nine"],
    explain: `<p>Capacity 8: the first day takes [4, 2] (adding 5 would make 11), the second [5, 1] (adding 3 would make 9), and 3 needs a third day, one too many. Capacity 9: [4, 2], then [5, 1, 3] with exactly 9, so two days are enough. A capacity that fails makes every smaller one fail too, so the answer is 9.</p>`
  },
  six: {
    contract: "Smallest ship capacity so that, loading packages in order and never exceeding the capacity in a day, everything ships within days days.",
    constraints: "n ≤ 5·10⁴, weights ≤ 500: capacities lie in [max, total] ≤ 2.5·10⁷; an int is enough.",
    example: "[4, 2, 5, 1, 3], days = 2 → 9 ([4, 2] then [5, 1, 3]).",
    brute: "Try every capacity from the heaviest package upward and simulate the days for each: O((total − max) × n), up to about 10¹² steps.",
    bottleneck: "Capacities are tested one by one, but a capacity that works makes every larger capacity work. That monotone yes/no question allows binary search.",
    invariant: "Every capacity below lo needs too many days, and capacity hi is enough. The greedy day count must start at one day, and the search must start at the heaviest package."
  },
  hints: {
    h1: `<p>Suppose you were told the capacity. How would you work out how many days it takes, and is there a best way to load each day?</p>`,
    h2: `<p>Loading each day as fully as possible (in order) never needs more days than any other loading. And if capacity c is enough, is c + 1 enough? Write down the smallest and largest capacities worth trying.</p>`,
    idea: `<p>Binary search on the capacity over <code>[max(weights), sum(weights)]</code>. For <code>mid</code>, count days greedily: start with one day, add packages while they fit, start a new day when the next package would exceed <code>mid</code>. If the count is at most <code>days</code>, set <code>hi = mid</code>, else <code>lo = mid + 1</code>.</p>`
  },
  steps: [
    { label: "Count days for one capacity", html: `<p><code>daysNeeded(weights, c)</code>: start with <code>needed = 1</code> and <code>load = 0</code>; for each package, if <code>load + w &gt; c</code> start a new day (<code>needed++</code>, <code>load = 0</code>); then add <code>w</code> to the load. One O(n) pass.</p>` },
    { label: "Argue that greedy loading is best", html: `<p>For a fixed capacity, filling each day as far as it goes ships at least as many packages after every day as any other valid plan, so it never needs more days (see the correctness argument).</p>` },
    { label: "Argue monotonicity and bound the answer", html: `<p>A plan that works with capacity c also works with any larger capacity, so "c is enough" is false and then true. Below the heaviest package nothing works; the total weight ships everything in one day, and days ≥ 1. Search <code>[max, total]</code>.</p>` },
    { label: "Binary search on the capacity", html: `<p>The usual template: <code>mid = lo + (hi − lo) / 2</code>; if <code>daysNeeded(mid) &lt;= days</code>, <code>hi = mid</code>, else <code>lo = mid + 1</code>. Return <code>lo</code>.</p>` }
  ],
  correctness: `<p><b>Greedy loading is optimal for a fixed capacity c ≥ max.</b> Let g<sub>j</sub> be the number of packages the greedy plan has shipped after j days, and p<sub>j</sub> the same for any valid plan. Claim: g<sub>j</sub> ≥ p<sub>j</sub> for every j. For j = 0 both are 0. If g<sub>j</sub> ≥ p<sub>j</sub>, the other plan's day j + 1 ships packages p<sub>j</sub> … p<sub>j+1</sub> − 1 within c; the greedy plan's day j + 1 starts at g<sub>j</sub> ≥ p<sub>j</sub>, so the packages from g<sub>j</sub> to p<sub>j+1</sub> − 1 are a subset of that block and also fit, and greedy takes at least all of them: g<sub>j+1</sub> ≥ p<sub>j+1</sub>. So greedy finishes no later than any plan, and <code>daysNeeded</code> is the true minimum.</p>
<p><b>Monotonicity.</b> If capacity c ships everything in at most <code>days</code> days, the same plan is valid for any c′ &gt; c. So D(c) ≤ days is false below the answer and true from it on.</p>
<p><b>Bounds.</b> A capacity below the heaviest package cannot ship it at all, so the answer is at least max. Capacity total ships everything in one day, and days ≥ 1, so the answer is at most total.</p>
<p><b>Search.</b> Invariant: every capacity below lo is not enough, and hi is enough. Both hold at the start by the bounds; each branch keeps them by monotonicity; lo ≤ mid &lt; hi makes the range shrink, so the loop ends with lo = hi = the smallest capacity that is enough.</p>`,
  complexity: `<p><b>Time.</b> Computing max and total is O(n). The range has at most 2.5·10⁷ values, so at most 25 iterations, each one greedy pass of O(n): O(n log(total)) ≈ 1.25·10⁶ steps. (The trace line calls the check again, but trace lines only run for the recorded example.)</p>
<p><b>Space.</b> O(1): a few int counters.</p>`,
  traceNote: `<p>The search starts at <code>lo = 10</code> (the heaviest package) and <code>hi = 55</code> (the total). Compare the "days needed" column with 5 in each row to see which bound moves.</p>`,
  wrong: [
    {
      id: "w1", label: "Starting the search at capacity 1", defect: "edge-case",
      find: "        int lo = 0, hi = 0;\n        for (int w : weights) {\n            lo = Math.max(lo, w);                      // the ship must carry the heaviest package\n            hi += w;",
      replace: "        int lo = 1, hi = 0;\n        for (int w : weights) {\n            hi += w;",
      why: `<p>The greedy count assumes every package fits on an empty ship. Below the heaviest package that is false: the package starts a new day and is loaded anyway, so the count says a far too small capacity works. With [1, 3] and two days, capacity 1 "ships" [1] and then [3]. The search range must start at the heaviest package, where the check is meaningful.</p>`,
      test: { a: [[1, 3], 2], e: 3 }
    },
    {
      id: "w2", label: "Counting days from zero", defect: "off-by-one",
      find: "int needed = 1, load = 0;",
      replace: "int needed = 0, load = 0;",
      why: `<p>The counter goes up only when a new day starts, so the first day must be counted before the loop. Starting at 0 reports one day too few for every capacity, the search accepts capacities that are too small, and with a single day it returns the heaviest package instead of the total.</p>`,
      test: { a: [[1, 2], 1], e: 3 }, stress: true
    },
    {
      id: "w3", label: "Trying every capacity in turn", defect: "too-slow",
      code: "class Solution {\n    public int shipWithinDays(int[] weights, int days) {\n        int capacity = 0;\n        for (int w : weights) capacity = Math.max(capacity, w);\n        while (true) {                                 // try every capacity from the heaviest package up\n            int needed = 1, load = 0;\n            for (int w : weights) {\n                if (load + w > capacity) {\n                    needed++;\n                    load = 0;\n                }\n                load += w;\n            }\n            if (needed <= days) return capacity;\n            capacity++;\n        }\n    }\n}\n",
      why: `<p>Correct, and it is the brute force: each capacity is checked with the same greedy pass. With one day the answer is the total weight, 2.5·10⁷, so it runs about 2.5·10⁷ passes of 5·10⁴ packages. Monotonicity is what allows jumping to the middle of the range instead.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Split Array Largest Sum (LeetCode 410):</b> the same search with "at most k groups"; values may be 0, and the stretch is to prove it also by dynamic programming.</p>`,
    `<p><b>Koko Eating Bananas (LeetCode 875):</b> the check is a sum of ceilings instead of a greedy fill, but the search over the answer is identical.</p>`,
    `<p><b>Magnetic Force Between Two Balls (LeetCode 1552):</b> maximise the smallest gap instead of minimising the largest load. The predicate flips ("can we place m balls with gap at least d?" is true and then false), so search for the last true value.</p>`,
    `<p><b>Reordering allowed:</b> the problem becomes bin packing, which is NP-hard; the greedy check and its proof both depend on the fixed order.</p>`
  ],
  explain: `<p>"First the monotonicity argument: if a capacity is enough, any bigger capacity is enough, because the same daily loads still fit. So I can binary search on the capacity. The smallest candidate is the heaviest package, because it has to fit alone, and the largest is the total, which ships everything in one day. To check a capacity I load greedily in order: start with one day, add packages while they fit, and start a new day when the next one doesn't. Greedy is optimal for a fixed capacity, because after every day it has shipped at least as many packages as any other plan. The search keeps the invariant that everything below lo is too small and hi is enough: if mid needs at most the given days I move hi to mid, otherwise lo to mid plus one. That's about 25 checks of n each, so O(n log total) time and O(1) space. I'd test one package, one day, one package per day, and a heavy package at the end."</p>`,
  followups: [
    { q: "Why is the greedy day count correct?", a: "By induction on the days: after each day, greedy has shipped at least as many packages as any valid plan, because its next day starts no later and can always take what the other plan takes. So it never needs more days." },
    { q: "What if you had to output the actual daily loads?", a: "Run the greedy check once more with the final capacity and record where each day starts; that is a valid plan with the minimum capacity." }
  ],
  insight: {
    trigger: "Minimise the largest load (capacity, page count, segment sum) when items stay in order and the number of groups is limited.",
    technique: "Binary search on the answer between max(item) and sum(items), with a greedy check that fills each group as far as it goes.",
    invariant: "Capacities below lo fail, hi works; greedy loading needs the fewest groups for a fixed capacity.",
    trap: "A search that starts below the heaviest item, a day counter that starts at 0, and trying capacities one by one."
  },
  related: ["P0410", "P0875", "RS05"]
};
