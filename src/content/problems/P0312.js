export default {
  id: "P0312",
  source: "LeetCode 312",
  site: "leetcode",
  num: 312,
  title: "Burst Balloons",
  url: "https://leetcode.com/problems/burst-balloons/",
  difficulty: "Hard",
  tier: 3,
  minutes: 40,
  patterns: ["dp-interval"],
  module: "m23",

  contract: `<p>A row of n balloons carries numbers <code>nums[0..n − 1]</code>. You burst them one at a time, in any order, until none is left. Bursting a balloon earns the product of its number and the numbers of its two <b>current</b> neighbours, the nearest balloons on each side that are still unburst; where there is no balloon on a side, that side counts as 1. Return the most coins you can collect.</p>`,
  clarify: [
    { q: "Who are a balloon's neighbours after others have burst?", a: "The nearest unburst balloon on each side. The row closes up: if the balloon between two others bursts, those two become neighbours." },
    { q: "What does a missing neighbour count as?", a: "1. It is as if the row had a balloon with 1 at each end that is never burst. Those two walls make the code simpler." },
    { q: "Can a number be 0?", a: "Yes, from 0 to 100. A 0 earns nothing when it bursts, and while it stands, both its neighbours earn 0 if they burst next to it." },
    { q: "Can the total overflow an int?", a: "No. One burst earns at most 100³ = 10⁶, and there are at most 300 bursts, so the total is at most 3·10⁸." }
  ],
  constraints: `<p>1 ≤ n = <code>nums.length</code> ≤ 300 · 0 ≤ <code>nums[i]</code> ≤ 100</p>`,
  target: `<p>There are n! burst orders, so trying them is hopeless beyond about ten balloons. A stretch of the row between two fixed ends is described by those two ends, about n²/2 = 4.5·10⁴ stretches, and each tries at most n choices: O(n³), about 4.5·10⁶ steps for n = 300, well under a second in Java.</p>`,
  handExample: {
    input: "nums = [3, 1, 5]",
    answer: "35",
    accept: ["35", "thirty-five"],
    explain: `<p>Burst the 1 first, while the 3 and the 5 are its neighbours: 3·1·5 = 15. Then the 3, next to the 5 and the left wall: 1·3·5 = 15. Then the 5 alone: 1·5·1 = 5. Total 35. Bursting the 3 or the 5 first wastes it next to a wall or the small 1, and every such order ends below 35.</p>`
  },
  six: {
    contract: "Burst every balloon in some order; a burst earns its number times its current neighbours' numbers (1 beyond the ends); maximise the total.",
    constraints: "n ≤ 300, values ≤ 100 (total ≤ 3·10⁸, an int): O(n³) interval DP, about 4.5·10⁶ steps.",
    example: "[3, 1, 5] → 35: the 1, then the 3, then the 5.",
    brute: "Try every burst order with backtracking: n! orders.",
    bottleneck: "Different orders repeat the same work, but after the first burst the two sides change neighbours, so the subproblems must be cut where the boundaries never change.",
    invariant: "dp[l][r] is the best for the balloons strictly between l and r while l and r stand; the last balloon k earns a[l]·a[k]·a[r]. It breaks if k is the first balloon: the two sides then become neighbours of each other."
  },
  hints: {
    h1: `<p>If you decide which balloon bursts first, the balloons on its two sides become neighbours, so the left part and the right part are no longer separate problems. Is there a different balloon to decide about, one that keeps the two sides apart?</p>`,
    h2: `<p>Put a wall of value 1 at each end. Between two positions l and r that stay standing, think about the balloon k that bursts <i>last</i>. Until then it stands between the two sides, so they never touch, and when it finally bursts its neighbours are exactly l and r.</p>`,
    idea: `<p>With <code>a[0] = a[n + 1] = 1</code>: <code>dp[l][r] = max over l &lt; k &lt; r of dp[l][k] + a[l]·a[k]·a[r] + dp[k][r]</code>, with <code>dp[l][l + 1] = 0</code>, filled by increasing r − l. The answer is dp[0][n + 1].</p>`
  },
  steps: [
    { label: "See why the first burst is the wrong question", html: `<p>Suppose balloon k bursts first. It earns its product, and then k − 1 and k + 1 become neighbours. What the left part can still earn now depends on what remains on the right, so "the best for the left part" is not a fixed number. A DP needs subproblems whose answers do not depend on the rest.</p>` },
    { label: "Ask about the last balloon instead", html: `<p>Fix two balloons l and r that stay standing, and let k be the <b>last</b> balloon to burst between them. While k stands, it separates the balloons in (l, k) from those in (k, r): no balloon on one side ever has a neighbour on the other. When k finally bursts, everything between l and r is gone, so its neighbours are exactly l and r, and it earns <code>a[l] · a[k] · a[r]</code>.</p>` },
    { label: "The state, in words", html: `<p>Pad the row: <code>a[0] = a[n + 1] = 1</code> and <code>a[i + 1] = nums[i]</code>. dp[l][r] is the most coins from bursting every balloon strictly between l and r, while l and r themselves still stand. The two walls never burst, so the whole problem is dp[0][n + 1].</p>` },
    { label: "The transition and the base cases", html: `<p><code>dp[l][r] = max over l &lt; k &lt; r of dp[l][k] + a[l] · a[k] · a[r] + dp[k][r]</code>. Neighbours have nothing between them: <code>dp[l][l + 1] = 0</code>, the default of a new <code>int[][]</code>. Starting the maximum at 0 is safe here, because every candidate is at least 0.</p>` },
    { label: "The evaluation order and the answer", html: `<p>Both dp[l][k] and dp[k][r] are narrower gaps than dp[l][r], so fill by increasing width r − l, from 2 up to n + 1. The answer is dp[0][n + 1]. The trace shows every gap of the hand example with its last balloon.</p>` },
    { label: "Reconstruct the order", html: `<p>Store the winning k for every gap. The burst order for (l, r) is then: the order for (l, k), the order for (k, r) (in any interleaving), and finally k. Reading it recursively from (0, n + 1) lists the whole order.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For walls l &lt; r that stand throughout, dp[l][r] is the most coins from bursting every balloon strictly between them.</p>
<p><b>Upper bound.</b> Take any order of the balloons in (l, r), and let k be the last of them. Before k bursts, k stands, so every balloon in (l, k) has both current neighbours inside [l, k], and every balloon in (k, r) has both inside [k, r]. The earnings of the left balloons therefore depend only on the order among themselves, exactly as in the subproblem (l, k), and likewise on the right; interleaving the two sides changes nobody's earnings. When k bursts last, its neighbours are l and r. So the total is at most dp[l][k] + a[l]·a[k]·a[r] + dp[k][r].</p>
<p><b>Achievability.</b> Burst the left side in its best order, then the right side in its best order, then k: this earns exactly that sum. So the best over all orders is the maximum over k, which is the recurrence.</p>
<p><b>Induction.</b> On the width r − l: width 1 has no balloons and scores 0, and every wider gap reads only narrower ones, which are filled first. With the walls a[0] and a[n + 1] standing for "no neighbour", dp[0][n + 1] is the answer.</p>
<p><b>Why the first balloon fails.</b> If k bursts first, it earns a[k − 1]·a[k]·a[k + 1], but afterwards the balloons k − 1 and k + 1 face each other, so the two sides are not independent, and any DP that solves them separately counts the wrong neighbours.</p>`,
  complexity: `<p><b>Time.</b> For width w there are n + 2 − w gaps, each trying w − 1 balloons: the sum is about n³/6, about 4.5·10⁶ multiplications and <code>Math.max</code> calls for n = 300. O(n³).</p>
<p><b>Space.</b> The padded row and an <code>int[n + 2][n + 2]</code> table, about 9·10⁴ ints (360 KB): O(n²). Trying every order instead costs n!, already 3.6·10⁶ orders for ten balloons.</p>`,
  traceNote: `<p>The padded row is [1, 3, 1, 5, 1], so position 2 holds the 1. Gaps of width 2 hold one balloon each; wider gaps reuse them. For the whole row, the gap (0, 4), the last balloon is the 5: it bursts between the two walls, after the 1 and the 3 have been burst inside the gap (0, 3).</p>`,
  wrong: [
    {
      id: "w1", label: "Choosing the first balloon to burst", defect: "invariant",
      code: "class Solution {\n    public int maxCoins(int[] nums) {\n        int n = nums.length;\n        int[] a = new int[n + 2];\n        a[0] = a[n + 1] = 1;\n        for (int i = 0; i < n; i++) a[i + 1] = nums[i];\n        int[][] dp = new int[n + 2][n + 2];                     // dp[i][j]: balloons i..j, choosing which bursts FIRST\n        for (int len = 1; len <= n; len++)\n            for (int i = 1; i + len - 1 <= n; i++) {\n                int j = i + len - 1;\n                for (int k = i; k <= j; k++)                    // burst k first, next to its original neighbours\n                    dp[i][j] = Math.max(dp[i][j], a[k - 1] * a[k] * a[k + 1] + dp[i][k - 1] + dp[k + 1][j]);\n            }\n        return dp[1][n];\n    }\n}\n",
      why: `<p>This looks like the same interval DP, but after balloon k bursts, the two sides are not separate any more. The subproblem for i..k − 1 still pretends that its right neighbour is a[k], which has gone. For [2, 3]: burst the 2 first for 1·2·3 = 6, and then the 3 stands alone between the walls and earns 1·3·1 = 3, total 9. This version thinks the 3 still has the 2 next to it and adds 2·3·1 = 6, so it returns 12, more than is possible. On other inputs it undercounts instead. Only the last balloon keeps the boundaries fixed.</p>`,
      test: { a: [[2, 3]], e: 9 }
    },
    {
      id: "w2", label: "Bursting the smallest balloon first", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxCoins(int[] nums) {\n        List<Integer> row = new ArrayList<>();\n        for (int x : nums) row.add(x);\n        int total = 0;\n        while (!row.isEmpty()) {\n            int k = 0;\n            for (int i = 1; i < row.size(); i++) if (row.get(i) < row.get(k)) k = i;   // the smallest balloon\n            int left = k > 0 ? row.get(k - 1) : 1, right = k + 1 < row.size() ? row.get(k + 1) : 1;\n            total += left * row.get(k) * right;\n            row.remove(k);\n        }\n        return total;\n    }\n}\n",
      why: `<p>"Keep the big numbers for last, so they multiply each other" sounds reasonable, but which balloon goes next also decides who becomes neighbours. For [3, 2, 1] the greedy bursts the 1 next to a wall (2·1·1 = 2), then the 2 (3·2·1 = 6), then the 3: 11. Bursting the 2 first, between the 3 and the 1, earns 6, then the 1 next to the 3 earns 3, and the 3 alone earns 3: 12.</p>`,
      test: { a: [[3, 2, 1]], e: 12 }, stress: true
    },
    {
      id: "w3", label: "Forgetting the walls of value 1", defect: "edge-case",
      find: "        a[0] = a[n + 1] = 1;\n",
      replace: "",
      why: `<p>Without this line the padded ends hold 0, Java's default, so every balloon that bursts next to an end earns 0. The last balloon of the whole row always bursts between the two ends, so even [5] returns 0 instead of 5. "A missing neighbour counts as 1" is the reason the walls exist; set them before anything else.</p>`,
      test: { a: [[5]], e: 5 }
    },
    {
      id: "w4", label: "Trying every burst order", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxCoins(int[] nums) {\n        List<Integer> row = new ArrayList<>();\n        for (int x : nums) row.add(x);\n        return best(row);\n    }\n\n    private int best(List<Integer> row) {                     // try every balloon as the next one\n        int most = 0;\n        for (int k = 0; k < row.size(); k++) {\n            int left = k > 0 ? row.get(k - 1) : 1, right = k + 1 < row.size() ? row.get(k + 1) : 1;\n            int coins = left * row.get(k) * right;\n            int burst = row.remove(k);\n            most = Math.max(most, coins + best(row));\n            row.add(k, burst);                                  // put it back\n        }\n        return most;\n    }\n}\n",
      why: `<p>This backtracking is correct, and it is a good brute force to check the DP against on small rows. But it explores all n! orders: 300 balloons are far beyond reach, and even 13 balloons take billions of steps. Remembering results by the set of remaining balloons does not save it either, because there are 2ⁿ sets.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Minimum Score Triangulation of Polygon (LeetCode 1039):</b> the same recurrence with a minimum: the triangle standing on the edge (i, j) has its third corner at k, just as the last balloon between l and r earns a[l]·a[k]·a[r].</p>`,
    `<p><b>Minimum Cost to Cut a Stick (LeetCode 1547):</b> here the <i>first</i> cut is the right choice, because a cut costs the current length of its piece, which the piece's two ends fix, and after the cut the two pieces really are independent. Asking "which decision leaves independent parts?" picks first or last.</p>`,
    `<p><b>Slimes (AtCoder DP Contest N):</b> merging neighbours, where the last merge in an interval splits it into two parts that were merged separately; the cost uses prefix sums.</p>`,
    `<p><b>Stone Game (LeetCode 877) and Predict the Winner (LeetCode 486):</b> interval DPs over a shrinking row where two players take from the ends; the state is the remaining interval and the value is a score difference.</p>`
  ],
  explain: `<p>"The tempting state is the first balloon to burst, but that fails: after it bursts, its two neighbours meet, so the left and right parts aren't independent. So I ask about the last balloon instead. I pad the row with a one at each end. dp of l, r is the most coins from bursting everything strictly between l and r while l and r still stand. If k is the last balloon to burst in that gap, then until it bursts it keeps the two sides apart, and when it bursts its neighbours are exactly l and r, so it earns a of l times a of k times a of r, plus dp of l, k and dp of k, r. Neighbouring positions have nothing between them, so they're zero. Every gap reads narrower gaps, so I fill by increasing width, and the answer is dp of zero, n plus one. That's O(n cubed), about four and a half million steps for three hundred balloons. I'd test one balloon, two balloons, a zero, and three, two, one, where bursting the smallest first fails."</p>`,
  followups: [
    { q: "Why is \"last\" the right choice here when Minimum Cost to Cut a Stick uses \"first\"?", a: "Pick the decision after which the remaining parts are independent. Bursting a balloon first makes its neighbours meet, so the parts interact; keeping it until last keeps them apart. Cutting a stick first produces two separate pieces whose costs depend only on their own ends, so there the first cut works." },
    { q: "How would you output the burst order?", a: "Store the winning k for every gap. For the gap (l, r), list the order for (l, k), then for (k, r), then k itself, starting from (0, n + 1)." }
  ],
  insight: {
    trigger: "Remove elements one at a time, where each removal's value depends on its current neighbours.",
    technique: "Interval DP on the element removed last between two fixed walls, with padding 1s at the ends.",
    invariant: "dp[l][r] is the best for the balloons strictly between l and r while both of them still stand.",
    trap: "Choosing the first balloon, bursting the smallest first, forgetting the walls of value 1, and trying every order."
  },
  related: ["P1039", "P1547", "ATDPN", "P0486", "P0877"]
};
