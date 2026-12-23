export default {
  id: "P0062",
  source: "LeetCode 62",
  site: "leetcode",
  num: 62,
  title: "Unique Paths",
  url: "https://leetcode.com/problems/unique-paths/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["recursion", "dp-grid"],
  module: "m04",

  contract: `<p>A robot starts on the top-left cell of a grid with <code>m</code> rows and <code>n</code> columns and must reach the bottom-right cell. Each move goes one cell to the right or one cell down. Return how many different paths there are. The inputs are chosen so that the answer is at most 2·10⁹.</p>`,
  clarify: [
    { q: "Which moves are allowed?", a: "Only one cell right or one cell down. So every path makes exactly m − 1 down moves and n − 1 right moves, in some order." },
    { q: "What if the grid is a single cell?", a: "For m = n = 1 the robot is already on the target. The empty path counts, so the answer is 1." },
    { q: "Can the count overflow an int?", a: "The final answer is at most 2·10⁹, below 2³¹ − 1, and every cell on the way has fewer paths than the target, so an int table is safe. A formula that multiplies before it divides can still overflow on the way." },
    { q: "Are any cells blocked?", a: "No. With blocked cells (LeetCode 63) a blocked cell simply has 0 paths." }
  ],
  constraints: `<p>1 ≤ <code>m</code>, <code>n</code> ≤ 100 · the answer is at most 2·10⁹</p>`,
  target: `<p>There are at most m·n = 10⁴ cells, so computing each cell once costs O(m·n), about 10⁴ steps. The plain recursion makes 2 × (answer) − 1 calls, up to about 4·10⁹ when the answer is near 2·10⁹: far too slow. A closed formula even gives O(min(m, n)).</p>`,
  handExample: {
    input: "m = 2, n = 3",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>Every path has one down move (D) and two right moves (R). The down move can come first, second or third: DRR, RDR and RRD.</p>`
  },
  six: {
    contract: "Count right/down paths from the top-left cell to the bottom-right cell of an m × n grid.",
    constraints: "m, n ≤ 100 and the answer is ≤ 2·10⁹: an m × n int table is tiny and safe.",
    example: "m = 2, n = 3 → 3 (DRR, RDR, RRD).",
    brute: "Recurse paths(r, c) = paths(r − 1, c) + paths(r, c − 1) without a memo: 2 × (answer) − 1 calls, up to about 4·10⁹.",
    bottleneck: "A cell such as (r − 1, c − 1) is reached from both (r − 1, c) and (r, c − 1), so the recursion recomputes the same cells again and again. There are only m·n different cells.",
    invariant: "paths(r, c) returns the number of paths from (0, 0) to (r, c); cells in row 0 or column 0 have exactly one; memo[r][c] is 0 or paths(r, c). A base case only at (0, 0) breaks it: the top row asks for row −1."
  },
  hints: {
    h1: `<p>Look at the last move of any path into a cell. Where can the robot have been just before?</p>`,
    h2: `<p>The robot enters (r, c) from (r − 1, c) or from (r, c − 1), and those paths are all different, so paths(r, c) = paths(r − 1, c) + paths(r, c − 1). Which cells have only one path, and how often does this recursion ask for the same cell?</p>`,
    idea: `<p>Recurse from the target with the base case "row 0 or column 0 has one path", and store each cell's answer in an <code>int[m][n]</code> memo the first time it is computed. Every cell is then computed once: O(m·n).</p>`
  },
  steps: [
    { label: "Define one call on one cell", html: `<p>paths(r, c) is the number of right/down paths from (0, 0) to cell (r, c). The answer is <code>paths(m − 1, n − 1)</code>: the indices of the last cell, not the sizes of the grid.</p>` },
    { label: "Answer the edge cells", html: `<p>A cell in row 0 can only be reached by moving right the whole way, and a cell in column 0 by moving down the whole way: one path each. Returning 1 when <code>r == 0 || c == 0</code> also stops the recursion before it leaves the grid.</p>` },
    { label: "Split on the last move", html: `<p>For any other cell the last move came from above or from the left, so return <code>paths(r − 1, c) + paths(r, c − 1)</code>.</p>` },
    { label: "Memoise the cells", html: `<p>Keep <code>int[m][n] memo</code>, where 0 means "not computed yet" (every real answer is at least 1). Check it before recursing and store the sum after.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every cell with 0 ≤ r &lt; m and 0 ≤ c &lt; n, paths(r, c) returns the number of right/down paths from (0, 0) to (r, c). Proof by induction on d = r + c, the number of moves in every such path.</p>
<p><b>Base cases.</b> If r = 0, every move must be to the right, because a down move can never be undone, so there is exactly one path. The same holds for c = 0. The code returns 1 for both, which covers d = 0.</p>
<p><b>Inductive step.</b> Let r ≥ 1 and c ≥ 1. Every path into (r, c) ends with a move from (r − 1, c) or from (r, c − 1). Paths with different last moves are different, and removing the last move matches the paths ending with a down move one-to-one with the paths to (r − 1, c), and likewise for right moves and (r, c − 1). Both cells have d − 1 moves, so by the hypothesis the two calls return their counts, and their sum is the count for (r, c).</p>
<p><b>The memo.</b> <code>memo[r][c]</code> is only written with the value just computed, and every count is at least 1, so a non-zero entry is always the correct count.</p>
<p><b>Termination.</b> Each call lowers r + c by one, and the base case catches row 0 and column 0, so no call leaves the grid.</p>`,
  complexity: `<p><b>Time.</b> Each of the (m − 1)(n − 1) inner cells is computed once and makes two calls; every other call is an edge cell or a memo hit, O(1). So O(m·n), at most 10⁴ cells. Without the memo the call tree is a binary tree whose leaves are the edge calls, and each leaf adds 1 to the answer, so there are 2 × (answer) − 1 calls: about 2.3·10⁹ for 17 × 18.</p>
<p><b>Space.</b> The memo holds m·n ints, at most 40 KB. Each call lowers r + c by one, so at most (m − 1) + (n − 1) + 1 frames are on the stack at once, under 200. A bottom-up table needs no recursion, and keeping one row cuts the space to O(n).</p>`,
  traceNote: `<p>Rows are written when a call returns. The second visit to (1, 1) is a memo hit: without the memo it would rebuild the whole subtree below it. The memo column shows every inner cell being filled exactly once.</p>`,
  wrong: [
    {
      id: "w1", label: "No memo lookup", defect: "too-slow",
      find: "        if (memo[r][c] != 0) return memo[r][c];\n",
      replace: "",
      why: `<p>Each answer is stored but never read back, so the recursion is the plain exponential one: its call tree has one leaf per path, 2 × (answer) − 1 calls in total, about 2.3·10⁹ for a 17 × 18 grid.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "A base case only at the start cell", defect: "recursion",
      find: "if (r == 0 || c == 0) return 1;                // along the top row or the left column: one path",
      replace: "if (r == 0 && c == 0) return 1;                // only the start cell",
      why: `<p>With <code>&amp;&amp;</code> only (0, 0) stops the recursion. A cell on the top row such as (0, 1) then asks for (−1, 1), which is outside the grid, and the memo access throws. A cell on an edge has exactly one way in, so the base case must cover the whole top row and left column (or return 0 for cells outside the grid).</p>`,
      test: { a: [1, 2], e: 1 }
    },
    {
      id: "w3", label: "Treating the sizes as the last indices", defect: "off-by-one",
      find: "        memo = new int[m][n];\n        return paths(m - 1, n - 1);",
      replace: "        memo = new int[m + 1][n + 1];\n        return paths(m, n);                            // m and n are cell counts, not last indices",
      why: `<p>m and n count cells; the last cell is (m − 1, n − 1). Starting from (m, n) counts paths in an (m + 1) × (n + 1) grid, so a single cell gives 2 instead of 1. Write down what r and c mean (indices from 0) before the first call.</p>`,
      test: { a: [1, 1], e: 1 }, stress: true
    },
    {
      id: "w4", label: "The binomial formula in int", defect: "overflow",
      code: "class Solution {\n    public int uniquePaths(int m, int n) {\n        int result = 1;                                // C(n - 1 + i, i) after step i\n        for (int i = 1; i <= m - 1; i++) {\n            result = result * (n - 1 + i) / i;         // the product overflows before the division\n        }\n        return result;\n    }\n}\n",
      why: `<p>The formula C(m + n − 2, m − 1) is right, and dividing at every step keeps each intermediate value a whole number, but the product <code>result * (n − 1 + i)</code> is formed before the division. For a 16 × 16 grid it passes 2³¹ − 1 even though the final answer, 155 117 520, fits. Use <code>long</code> for the running value.</p>`,
      test: { a: [16, 16], e: 155117520 }
    }
  ],
  variations: [
    `<p><b>Unique Paths II (LeetCode 63):</b> a blocked cell has 0 paths. The recursion and memo stay the same, but the edge cells are no longer all 1: a block cuts off everything after it on that edge.</p>`,
    `<p><b>Minimum Path Sum (LeetCode 64):</b> the same split on the last move, taking the minimum of the two costs plus the cell's own cost instead of a sum.</p>`,
    `<p><b>The formula:</b> a path chooses which m − 1 of its m + n − 2 moves go down, so the answer is C(m + n − 2, m − 1). Computed in <code>long</code>, multiplying and then dividing at each step, it takes O(min(m, n)) time and O(1) space.</p>`,
    `<p><b>One-row table:</b> process the rows top to bottom with <code>dp[c] += dp[c − 1]</code>; the old <code>dp[c]</code> is the count from above and <code>dp[c − 1]</code> the count from the left. O(m·n) time, O(n) space.</p>`
  ],
  explain: `<p>"My first thought was the last move: to reach a cell, the robot comes from the cell above or from the cell to its left, and those paths never overlap, so a cell's count is the sum of those two counts. The cells in the top row and the left column have exactly one path, which is my base case, and it also keeps the recursion inside the grid. Written plainly, that recursion makes about twice as many calls as there are paths, which can be billions, because the same cells are reached by many routes. There are only m times n cells, so I memoise them in an int table and each cell is computed once: O(m times n) time, the same for the memo, and a recursion depth of at most m plus n. The answer fits in an int because the problem guarantees it. I'd test a single cell, a single row, and a sixteen by sixteen grid."</p>`,
  followups: [
    { q: "Can you use less memory?", a: "Fill the table bottom-up one row at a time with a single array: dp[c] = dp[c] (from above) + dp[c − 1] (from the left). That is O(m·n) time and O(n) space, with no recursion. The binomial formula in long needs O(1) space." },
    { q: "What changes if some cells are blocked?", a: "A blocked cell returns 0 paths, and the edge cells are no longer automatically 1, because a block on an edge cuts off every cell after it. The memo and the O(m·n) cost stay the same." }
  ],
  insight: {
    trigger: "Count paths in a grid where you may only move right or down.",
    technique: "Recurse on the last move, paths(r, c) = paths(r − 1, c) + paths(r, c − 1), and memoise each cell.",
    invariant: "paths(r, c) counts the paths from the start to (r, c); row 0 and column 0 have one path; each cell is computed once.",
    trap: "A base case only at the start cell leaves the grid; without the memo the calls number twice the answer."
  },
  related: ["P0063", "P0064", "P0120", "P0070"]
};
