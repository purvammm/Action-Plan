export default {
  id: "P0329",
  source: "LeetCode 329",
  site: "leetcode",
  num: 329,
  title: "Longest Increasing Path in a Matrix",
  url: "https://leetcode.com/problems/longest-increasing-path-in-a-matrix/",
  difficulty: "Hard",
  tier: 2,
  minutes: 25,
  patterns: ["topo-sort", "dp-grid", "recursion"],
  module: "m20",

  contract: `<p>Given an m × n matrix of integers, return the number of cells on the longest path whose values strictly increase at every step. A step goes from a cell to its neighbour above, below, to the left or to the right; diagonal steps and steps off the matrix are not allowed. The path may start at any cell, and a single cell is a path of length 1.</p>`,
  clarify: [
    { q: "Strictly increasing, or is an equal neighbour allowed?", a: "Strictly increasing. Two equal neighbours cannot follow each other. That is also what guarantees that a path never returns to a cell it has visited." },
    { q: "Is the length counted in cells or in steps?", a: "In cells. A single cell has length 1, so the answer is at least 1." },
    { q: "Does the path have to go right and down?", a: "No. It can start anywhere and turn in any of the four directions at every step." },
    { q: "How long can a path get?", a: "Up to all 40 000 cells of a 200 × 200 matrix, and the tests include one of 20 100 cells. A recursive solution can therefore go tens of thousands of calls deep." }
  ],
  constraints: `<p>m == <code>matrix.length</code> · n == <code>matrix[i].length</code> · 1 ≤ m, n ≤ 200 · 0 ≤ <code>matrix[i][j]</code> ≤ 2³¹ − 1</p>`,
  target: `<p>There are at most V = m·n = 4·10⁴ cells and 4V neighbour pairs. Following every increasing path is hopeless: in the matrix with value i + j, more than 10¹¹⁸ different increasing paths start at the top-left corner, since every right-and-down route to the opposite corner is one of them. The target is O(m·n): compute the answer for each cell once and look at each of its four neighbours once, roughly 1.6·10⁵ steps.</p>`,
  handExample: {
    input: "matrix = [[3, 1, 1], [2, 5, 4], [9, 7, 6]]",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>Starting at the top-right 1, the path 1 → 4 → 6 → 7 → 9 goes down, down, left, left and has five cells (1 → 4 → 5 → 7 → 9 is another). The two 1s in the top row are neighbours, but they are equal, so they cannot follow each other, and no path has six cells.</p>`
  },
  six: {
    contract: "The number of cells on the longest path with strictly increasing values, moving up, down, left or right, starting anywhere; one cell counts as 1.",
    constraints: "Up to 200 × 200 = 4·10⁴ cells: O(m·n); a path can cover half the grid, so recursion may go very deep.",
    example: "[[3, 1, 1], [2, 5, 4], [9, 7, 6]] → 5, for example 1 → 4 → 6 → 7 → 9.",
    brute: "From every cell, follow every increasing path with a DFS: exponential, because a cell is searched again for every path that reaches it.",
    bottleneck: "The longest path that starts at a cell does not depend on how you got there, so compute it once per cell and reuse it: memoise longestFrom(r, c).",
    invariant: "Every non-zero memo[r][c] is the true longest length from (r, c), and steps only go to strictly larger values, so the recursion never loops. It breaks with >= instead of >."
  },
  hints: {
    h1: `<p>Draw an arrow from every cell to each neighbour with a larger value. Can you follow arrows and come back to where you started? What kind of graph is this?</p>`,
    h2: `<p>Arrows always go up in value, so there are no cycles: the cells form a DAG, and you want its longest path. The longest path that starts at a cell is 1 plus the best among its larger neighbours, whatever route led you to the cell. What should you store for each cell?</p>`,
    idea: `<p>Memoised DFS. <code>longestFrom(r, c)</code> is 1 plus the maximum of <code>longestFrom</code> over the neighbours with a strictly larger value (or 1 if there are none), cached in <code>memo[r][c]</code>. Call it from every cell and return the maximum. Each cell is computed once.</p>`
  },
  steps: [
    { label: "See the DAG in the grid", html: `<p>Treat each cell as a node with an edge to every neighbour whose value is strictly larger. Every edge increases the value, so no path can return to a cell: the grid is a directed acyclic graph, and the question asks for its longest path.</p>` },
    { label: "Define what one call returns", html: `<p><code>longestFrom(r, c)</code> is the number of cells on the longest increasing path that <i>starts</i> at (r, c). It is 1 for the cell alone, or 1 plus <code>longestFrom</code> of the best larger neighbour. The value depends only on the cell, never on the path that led to it.</p>` },
    { label: "Memoise each cell once", html: `<p>Keep <code>memo[r][c]</code>, with 0 meaning "not computed yet" (real lengths are at least 1). Return the stored value if there is one; otherwise compute it from the neighbours, store it and return it. No visited array is needed, because the strict comparison already rules out cycles.</p>` },
    { label: "Try every start", html: `<p>The path may start anywhere, so loop over all cells and keep the largest <code>longestFrom</code>. Thanks to the memo, the whole loop still computes each cell only once.</p>` }
  ],
  correctness: `<p><b>A DAG.</b> An edge goes from a cell to a neighbour with a strictly larger value. A cycle would need a value larger than itself, so there is none, and every path in this graph is an increasing path in the matrix.</p>
<p><b>The recurrence.</b> A longest increasing path from cell x is either x alone or x followed by a path from some larger neighbour y, and that rest is an increasing path from y, so it has at most <code>longestFrom(y)</code> cells. Conversely, x followed by a longest path from any larger neighbour y is increasing, because x &lt; y. So <code>longestFrom(x)</code> is 1 plus the maximum over larger neighbours, or 1 when there are none.</p>
<p><b>Induction.</b> Order the cells by value from largest to smallest. A cell's recurrence uses only cells with larger values, which come earlier in that order, so by induction every call returns the true length. Each nested call moves to a strictly larger value, so a chain of calls can never revisit a cell, and the recursion ends. The memoised DFS finishes a cell only after all its larger neighbours are finished, which is a reverse topological order of the DAG.</p>
<p><b>Memo invariant.</b> <code>memo[r][c]</code> is written once, with the value of the recurrence, so returning it later is the same as recomputing it. The answer is the maximum over all starting cells.</p>`,
  complexity: `<p><b>Time.</b> Each cell is computed once; every later call for it returns from the memo in O(1). Computing a cell checks 4 neighbours. With m·n calls from the outer loop, that is at most 5·m·n calls and 4·m·n neighbour checks: O(m·n), about 2·10⁵ steps for 200 × 200.</p>
<p><b>Space.</b> The memo holds m·n <code>int</code>s, 160 KB at the limit. The recursion stack holds one frame per cell on the current chain of calls, up to m·n in the worst case; on the comb maze in the tests the chain is 20 099 calls deep. In one measured run, a thread with a 1 MB stack (Java's default on 64-bit Linux) overflowed after about 7 400 of these calls, and one with 8 MB finished. The course harness runs your code on a thread with a 64 MB stack; on another judge, either run the work on a thread with a larger stack or use the iterative topological order from the variations.</p>`,
  traceNote: `<p>Each row is one cell whose answer has just been computed, in the order the calls finish. The first call, from the 3 in the corner, goes all the way along the spiral to the 9, so the cells finish from the largest value down. Later starts such as the 2 and the 1 in the centre find their larger neighbours already in the memo and finish at once: the 1 gets 1 + 8 = 9 from its neighbour 2.</p>`,
  wrong: [
    {
      id: "w1", label: "A DFS that recomputes every cell", defect: "too-slow",
      find: "        if (memo[r][c] != 0) return memo[r][c];\n",
      replace: "",
      why: `<p>Without the early return, the memo is written but never read, so every path is walked again from scratch. The answers stay correct, but in the matrix with value i + j more than 10¹¹⁸ increasing paths start at the top-left corner alone, and the run never finishes. The early return is what turns an exponential search into O(m·n).</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Allowing a step to an equal value", defect: "contract",
      find: "matrix[nr][nc] > matrix[r][c]",
      replace: "matrix[nr][nc] >= matrix[r][c]",
      why: `<p>The path must be strictly increasing. With <code>&gt;=</code>, two equal neighbours point at each other; a cell's memo is written only after its call finishes, so the two calls keep calling each other until the stack overflows. Strictness is not only part of the contract: it is what makes the graph acyclic and the memo safe.</p>`,
      test: { a: [[[1, 1]]], e: 1 }
    },
    {
      id: "w3", label: "A flood-fill visited array instead of a memo", defect: "visited",
      code: "class Solution {\n    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n\n    public int longestIncreasingPath(int[][] matrix) {\n        boolean[][] visited = new boolean[matrix.length][matrix[0].length];\n        int best = 0;\n        for (int r = 0; r < matrix.length; r++)\n            for (int c = 0; c < matrix[0].length; c++)\n                if (!visited[r][c]) best = Math.max(best, dfs(matrix, r, c, visited));\n        return best;\n    }\n\n    private int dfs(int[][] m, int r, int c, boolean[][] visited) {\n        visited[r][c] = true;                  // marked as in a flood fill, never cleared\n        int best = 1;\n        for (int[] d : DIRS) {\n            int nr = r + d[0], nc = c + d[1];\n            if (nr >= 0 && nr < m.length && nc >= 0 && nc < m[0].length && !visited[nr][nc] && m[nr][nc] > m[r][c])\n                best = Math.max(best, 1 + dfs(m, nr, nc, visited));\n        }\n        return best;\n    }\n}\n",
      why: `<p>In a flood fill, a visited cell is finished business. Here it is not: a later start may need to pass through it, and its length should be reused, not refused. In [[2, 3], [1, 9]] the search from the 2 marks 2, 3 and 9; the later start at 1 then finds both neighbours visited and stops at length 1, so the answer is 3 instead of 4 (1 → 2 → 3 → 9). Store each cell's length instead of a flag.</p>`,
      test: { a: [[[2, 3], [1, 9]]], e: 4 },
      stress: true
    }
  ],
  variations: [
    `<p><b>Topological order without recursion:</b> give each cell an in-degree equal to its number of smaller neighbours, put the cells with in-degree 0 in a queue, and run Kahn's algorithm level by level. The number of levels is the answer. Also O(m·n), with no deep stack.</p>`,
    `<p><b>Sort, then fill:</b> sort the cells by value and set <code>len[c] = 1 + max(len of smaller neighbours)</code> from the smallest value up. Increasing value is a topological order of this DAG. O(m·n·log(m·n)) for the sort.</p>`,
    `<p><b>Longest Flight Route (CSES 1680) and Longest Path (AtCoder DP Contest G):</b> the same longest-path DP on an explicit DAG, where you must compute the topological order yourself.</p>`,
    `<p><b>Counting instead of maximising:</b> Number of Increasing Paths in a Grid (LeetCode 2328) counts every increasing path; the memo stores 1 plus the sum over larger neighbours, modulo 10⁹ + 7.</p>`
  ],
  explain: `<p>"I first noticed that the values must strictly increase, so a path can never come back to a cell: if I draw an arrow from each cell to each larger neighbour, I get a DAG, and I want its longest path. The longest path starting at a cell doesn't depend on how I got there; it's one plus the best of the longest paths from its larger neighbours. So I write a recursive function for that and memoise it in an int array, where zero means not computed, since real lengths are at least one. I don't need a visited array, because the strict comparison already prevents loops. I call it from every cell and keep the maximum. Each cell is computed once and looks at four neighbours, so it's O(m times n) time and O(m times n) space, but the recursion can go as deep as the longest path, so on a judge with a small stack I'd switch to Kahn's algorithm on the cells. I'd test a single cell, all equal values, and a snake that covers the whole grid."</p>`,
  followups: [
    { q: "How would you avoid the deep recursion?", a: "Process the cells in a topological order instead. Either run Kahn's algorithm on the cells, with in-degree = number of smaller neighbours, and count the levels, or sort the cells by value and fill the DP from the smallest. Both are iterative; sorting adds a log factor." },
    { q: "How would you return the path itself?", a: "Keep the memo. Start at a cell with the largest value in it, then repeatedly step to a larger neighbour whose memo value is exactly one less. That walk is a longest increasing path, found in O(length) extra time." }
  ],
  insight: {
    trigger: "The longest (or number of) paths in a grid where every step must go strictly up, or strictly down, in value.",
    technique: "See the DAG and use memoised DFS: longestFrom(cell) = 1 + the best over strictly larger neighbours; or process the cells in a topological order.",
    invariant: "memo[r][c] is either unknown (0) or the true longest length from that cell, and every step goes to a larger value.",
    trap: "No memo (exponential), >= instead of > (the calls loop until the stack overflows), and a flood-fill visited array that stops later starts from reusing cells."
  },
  related: ["CSES1680", "ATDPG", "P0207", "P0062"]
};
