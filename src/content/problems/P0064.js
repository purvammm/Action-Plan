export default {
  id: "P0064",
  source: "LeetCode 64",
  site: "leetcode",
  num: 64,
  title: "Minimum Path Sum",
  url: "https://leetcode.com/problems/minimum-path-sum/",
  difficulty: "Medium",
  tier: 2,
  minutes: 15,
  patterns: ["dp-grid"],
  module: "m22",
  seenInGuide: true,

  contract: `<p>You get a grid of non-negative integers with m rows and n columns. A path starts on the top-left cell, ends on the bottom-right cell, and moves one cell right or one cell down at each step. Its cost is the sum of every cell it visits, both ends included. Return the smallest cost of any such path.</p>`,
  clarify: [
    { q: "Which moves are allowed?", a: "Only one cell right or one cell down. Every path therefore visits exactly m + n − 1 cells, and no path can come back to a cell." },
    { q: "Do the start and end cells count?", a: "Yes. A grid of one cell returns that cell's value." },
    { q: "Can values be negative?", a: "No, they are between 0 and 200. With right and down moves only, negative values would not break the method anyway, because a path can never revisit a cell." },
    { q: "Can the sum overflow an int?", a: "No. A path has at most 200 + 200 − 1 = 399 cells of at most 200, so every sum is at most 79 800." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 200 · 0 ≤ <code>grid[i][j]</code> ≤ 200</p>`,
  target: `<p>There are C(m + n − 2, m − 1) paths: about 2.6·10¹¹⁸ for a 200 × 200 grid, so listing them is hopeless. There are only m·n ≤ 4·10⁴ cells, and the cheapest way into a cell depends only on the cheapest ways into the two cells before it, so computing each cell once is O(m·n), about 4·10⁴ steps. Every sum fits in an int.</p>`,
  handExample: {
    input: "grid = [[1, 4, 1], [2, 7, 1], [9, 3, 2]]",
    answer: "9",
    accept: ["9", "nine"],
    explain: `<p>Right, right, down, down visits 1, 4, 1, 1 and 2: a total of 9. The cheaper first step goes down to the 2, but from there every path must cross the 7 or the 9, and the best of them costs 1 + 2 + 7 + 1 + 2 = 13.</p>`
  },
  six: {
    contract: "Cheapest right/down path from the top-left to the bottom-right cell; the cost is the sum of every visited cell, both ends included.",
    constraints: "m, n ≤ 200, values 0..200: O(m·n) DP over the cells, sums at most 79 800, so an int.",
    example: "[[1, 4, 1], [2, 7, 1], [9, 3, 2]] → 9 (right, right, down, down).",
    brute: "Try every path by recursion: cheapest(r, c) = grid[r][c] + min(cheapest below, cheapest to the right). C(m + n − 2, m − 1) paths, about 10¹¹⁸ for 200 × 200.",
    bottleneck: "The recursion reaches the same cell along many routes and solves its suffix again each time; there are only m·n different cells.",
    invariant: "best[c] holds row r for columns before c and row r − 1 from c on; best[c] = grid[r][c] + min(best[c], best[c − 1]). It breaks if the top row reads the zeros of a row that does not exist."
  },
  hints: {
    h1: `<p>Look at the last step of the cheapest path into any cell. Where can it have come from, and what must be true about the part of the path before that step?</p>`,
    h2: `<p>Let best(r, c) be the cheapest path sum from the start to cell (r, c). The path enters (r, c) from above or from the left, and the part before that step must itself be a cheapest path to that neighbour. Which cells have only one neighbour to come from?</p>`,
    idea: `<p><code>best(r, c) = grid[r][c] + min(best(r − 1, c), best(r, c − 1))</code>, with the top row reached only from the left and the left column only from above. Fill the cells row by row, left to right, in one <code>int[n]</code> that is overwritten in place, and return the last cell.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>best(r, c) is the smallest sum of a right/down path from (0, 0) to (r, c), counting both ends. The answer is best(m − 1, n − 1), the indices of the last cell.</p>` },
    { label: "The transition", html: `<p>The last step into (r, c) comes from (r − 1, c) or from (r, c − 1), and everything before it is a path to that neighbour, which should be the cheapest one. So <code>best(r, c) = grid[r][c] + min(best(r − 1, c), best(r, c − 1))</code>, using only the neighbours that exist.</p>` },
    { label: "The base cases", html: `<p>best(0, 0) = <code>grid[0][0]</code>. A cell in the top row has no cell above it, so it is reached only from the left: best(0, c) = best(0, c − 1) + <code>grid[0][c]</code>. A cell in the left column is reached only from above. These edges are where the bugs live: a missing neighbour is not a neighbour with cost 0.</p>` },
    { label: "The evaluation order", html: `<p>best(r, c) reads the cell above and the cell to the left, both earlier in row-major order, so fill the rows from top to bottom and each row from left to right.</p>` },
    { label: "Where the answer is", html: `<p>best(m − 1, n − 1): every path ends on the bottom-right cell, so its entry is the minimum over all paths.</p>` },
    { label: "Reduce the space to one row", html: `<p>A cell needs only the row above and the row it is in, so keep one <code>int[] best</code> of length n. Before <code>best[c]</code> is overwritten it still holds the cell above, (r − 1, c), and <code>best[c − 1]</code> already holds the cell to the left, (r, c − 1). Going left to right is what makes the left neighbour new and the upper one old. The memory falls from m·n ints to n.</p>` }
  ],
  correctness: `<p><b>Optimal substructure.</b> Take a cheapest path P to (r, c) other than the start. Its last step comes from a neighbour u, above or to the left, and P without its last cell is a path Q to u. If some path to u were cheaper than Q, replacing Q by it would give a path to (r, c) cheaper than P, which is impossible. So the cost of P is <code>grid[r][c]</code> + best(u), and it is at least <code>grid[r][c]</code> + the smaller of the two neighbours' best values. That value is also achieved, by extending a cheapest path to the better neighbour. Hence best(r, c) = <code>grid[r][c]</code> + min over the existing neighbours.</p>
<p><b>Induction over the cells in row-major order.</b> Invariant: when (r, c) is computed, <code>best[0..c)</code> holds best(r, 0..c − 1) and <code>best[c..n)</code> holds best(r − 1, c..n − 1). The start is right by definition. For any other cell, the code reads exactly the neighbours that exist: <code>best[c − 1]</code> is best(r, c − 1) and the old <code>best[c]</code> is best(r − 1, c), so the formula above gives best(r, c), and writing it at position c moves the boundary one step right. After the last cell, <code>best[n − 1]</code> = best(m − 1, n − 1).</p>`,
  complexity: `<p><b>Time.</b> Each of the m·n cells does at most one comparison and one addition: O(m·n), at most 4·10⁴ steps for 200 × 200. The plain recursion makes a call for every path prefix, so its work grows with the number of paths, C(m + n − 2, m − 1).</p>
<p><b>Space.</b> One <code>int[n]</code>, at most 800 bytes: O(n). A full <code>int[m][n]</code> table, O(m·n), is needed only to walk the path back. Writing the sums into <code>grid</code> itself would use O(1) extra space, but it destroys the caller's array, so ask before doing it.</p>`,
  traceNote: `<p>Each row is one cell, with the array after the update; the entries right of c still belong to the row above. Cell (1, 0) can only come from above: 1 + 1 = 2. At cell (1, 1) the left value 2 beats the 3 above, but the 9 still makes it 11. At cell (1, 2) the old value above, 4, beats the 11 on the left, so the answer is 4 + 1 = 5: the cheapest path ran along the top row.</p>`,
  wrong: [
    {
      id: "w1", label: "Stepping onto the cheaper neighbour", defect: "greedy",
      code: "class Solution {\n    public int minPathSum(int[][] grid) {\n        int m = grid.length, n = grid[0].length;\n        int r = 0, c = 0, sum = grid[0][0];\n        while (r < m - 1 || c < n - 1) {\n            if (r == m - 1) c++;                                  // bottom row: only right\n            else if (c == n - 1) r++;                             // right column: only down\n            else if (grid[r + 1][c] < grid[r][c + 1]) r++;        // the cheaper next cell\n            else c++;\n            sum += grid[r][c];\n        }\n        return sum;\n    }\n}\n",
      why: `<p>Choosing the cheaper next cell looks only one step ahead. In [[1, 2, 1], [1, 9, 1]] the cell below the start (1) is cheaper than the cell to its right (2), but it leads along the bottom row through the 9: 1 + 1 + 9 + 1 = 12, while right, right, down costs 5. The DP compares whole paths into each cell, so a cheap step that leads somewhere expensive never wins.</p>`,
      test: { a: [[[1, 2, 1], [1, 9, 1]]], e: 5 }, stress: true
    },
    {
      id: "w2", label: "Zeros above the top row", defect: "edge-case",
      find: "                else if (r == 0) best[c] = best[c - 1] + grid[r][c];               // top row: only from the left\n",
      replace: "",
      why: `<p>Without its own case, the top row falls into the general formula, <code>Math.min(best[c], best[c − 1])</code>, and <code>best[c]</code> is still the 0 that <code>new int[n]</code> put there. The 0 acts like a free row above the grid, so every top-row cell costs only its own value: [[1, 2, 3]] returns 3 instead of 6. A neighbour that does not exist must be skipped, or count as infinitely expensive, never as 0.</p>`,
      test: { a: [[[1, 2, 3]]], e: 6 }
    },
    {
      id: "w3", label: "Plain recursion without memoisation", defect: "too-slow",
      code: "class Solution {\n    public int minPathSum(int[][] grid) {\n        return cheapestFrom(grid, 0, 0);\n    }\n\n    private int cheapestFrom(int[][] grid, int r, int c) {       // the cheapest path sum from (r, c) to the corner\n        int m = grid.length, n = grid[0].length;\n        if (r == m - 1 && c == n - 1) return grid[r][c];\n        if (r == m - 1) return grid[r][c] + cheapestFrom(grid, r, c + 1);\n        if (c == n - 1) return grid[r][c] + cheapestFrom(grid, r + 1, c);\n        return grid[r][c] + Math.min(cheapestFrom(grid, r + 1, c), cheapestFrom(grid, r, c + 1));\n    }\n}\n",
      why: `<p>The recurrence is right, so small grids pass. But nothing is remembered: the call for a cell is repeated once for every route that reaches it, and a 200 × 200 grid has about 10¹¹⁸ routes. Storing each cell's answer the first time (a memo of m·n ints), or filling the table in order as the reference does, computes each cell once.</p>`,
      perf: 1
    },
    {
      id: "w4", label: "Filling each row from right to left", defect: "update-order",
      find: "            for (int c = 0; c < n; c++) {",
      replace: "            for (int c = n - 1; c >= 0; c--) {                // right to left, as in the 0/1 knapsack",
      why: `<p>In the 0/1 knapsack the one-row loop runs backwards so that the cell it reads is still <i>old</i>. Here the cell on the left must already be <i>new</i>: it is the same row. Going right to left, <code>best[c − 1]</code> still holds the row above (or, in the top row, a 0), so the path seems to arrive diagonally. [[1, 2]] returns 2 instead of 3. Before choosing a loop direction, ask for each neighbour whether it must be read before or after it is overwritten.</p>`,
      test: { a: [[[1, 2]]], e: 3 }
    }
  ],
  variations: [
    `<p><b>Unique Paths and Unique Paths II (LeetCode 62 and 63):</b> the same grid and moves, but the cell combines its neighbours with <code>+</code> instead of <code>min</code>, and a blocked cell contributes 0 paths.</p>`,
    `<p><b>Triangle (LeetCode 120):</b> each row is one longer and a step goes to one of two cells below. Filling from the bottom row upwards needs no edge cases, and one row of the size of the base is enough memory.</p>`,
    `<p><b>Minimum Falling Path Sum (LeetCode 931):</b> any start in the top row and three possible moves down (down-left, down, down-right). The state is the same; the transition takes the minimum of three cells, and the answer is the minimum of the bottom row.</p>`,
    `<p><b>Dungeon Game (LeetCode 174):</b> the same grid and moves, but the question is the smallest starting health that keeps a running total positive. That needs the state read backwards, from the target, because the best path so far is not the best start for what is still ahead.</p>`
  ],
  explain: `<p>"Each path moves only right or down, so the last step into any cell comes from above or from the left. The state is best of r, c: the cheapest path sum from the start to that cell. The transition is the cell's value plus the smaller of the two neighbours' best values, because the part of the path before the last step must itself be a cheapest path. The base cases are the start, the top row, which can only come from the left, and the left column, which can only come from above. I fill row by row, left to right, so both neighbours are ready, and the answer is the bottom-right entry. I only keep one row: before I overwrite best of c it still holds the cell above, and best of c minus one already holds the cell to the left. That's O(m times n) time, forty thousand steps at most, and O(n) space; the sums stay under eighty thousand, so ints are fine. A greedy step to the cheaper neighbour fails on one, two, one over one, nine, one. I'd test one cell, one row, one column and that greedy trap."</p>`,
  followups: [
    { q: "How would you return the path itself, not only its cost?", a: "Keep the full m × n table. Start at the bottom-right cell and repeatedly step to whichever of the cell above and the cell to the left has the smaller best value (using only neighbours that exist) until you reach the start; reverse the moves. That is O(m + n) extra time, but the one-row trick no longer works because the earlier rows are needed." },
    { q: "What if moves in all four directions were allowed?", a: "Then a path can go up or left and the cells no longer have an order in which every dependency comes first, so this DP stops working. With non-negative costs it becomes a shortest-path problem: Dijkstra on the grid, where entering a cell costs its value, in O(m·n log(m·n))." }
  ],
  insight: {
    trigger: "Cheapest (or best) path through a grid with only right and down moves.",
    technique: "Grid DP: best(r, c) = grid[r][c] + min(best above, best left), filled row by row in one rolling row.",
    invariant: "When cell (r, c) is computed, best[0..c) holds row r and best[c..n) still holds row r − 1.",
    trap: "Greedy steps to the cheaper neighbour, zeros standing in for cells outside the grid, and a right-to-left loop that reads the old row on the left."
  },
  related: ["P0062", "P0063", "P0120", "P0931", "P0174"]
};
