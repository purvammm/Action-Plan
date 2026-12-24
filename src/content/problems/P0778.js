export default {
  id: "P0778",
  source: "LeetCode 778",
  site: "leetcode",
  num: 778,
  title: "Swim in Rising Water",
  url: "https://leetcode.com/problems/swim-in-rising-water/",
  difficulty: "Hard",
  tier: 2,
  minutes: 25,
  patterns: ["union-find", "dijkstra", "binary-search-answer"],
  module: "m19",

  contract: `<p>You get an n × n grid that holds the numbers 0 to n² − 1, each exactly once; <code>grid[r][c]</code> is the elevation of that cell. The water level rises with time: at time t it is t everywhere. At time t you may step from a cell to a neighbour above, below, left or right only if both cells have elevation at most t. Stepping takes no time, so you can cover any distance instantly. Starting in the top-left cell, return the earliest time at which you can reach the bottom-right cell. Put differently: over all routes between the two corners, minimise the highest elevation on the route.</p>`,
  clarify: [
    { q: "Does swimming itself take time?", a: "No. Movement is instant, so only the water level matters. The answer is the smallest t for which some route has every cell at most t, which is the smallest possible highest cell over all routes." },
    { q: "Do the start and end cells count?", a: "Yes. You cannot leave the start before the water covers it, and you cannot enter the end before it is covered, so the answer is at least the larger of grid[0][0] and grid[n − 1][n − 1]." },
    { q: "Are the elevations distinct?", a: "Yes: they are the numbers 0 to n² − 1 in some order. So exactly one new cell goes under water at each time step, and an array can tell you which one, with no sorting." },
    { q: "May the route go up and to the left?", a: "Yes, in all four directions. A good route can wind back on itself, so a right-and-down DP is not enough." }
  ],
  constraints: `<p><code>n == grid.length == grid[i].length</code> · 1 ≤ n ≤ 50 · 0 ≤ <code>grid[i][j]</code> &lt; n² · all values are distinct</p>`,
  target: `<p>At most 2500 cells and about 10⁴ neighbour pairs, so almost any polynomial method fits: even a fresh BFS for every time t is O(n⁴) ≈ 6·10⁶ steps. The point is a method that scales: binary search on t with a BFS is O(n² log n), Dijkstra on the highest cell is O(n² log n), and union-find over the cells in order of elevation is O(n² · α(n²)), close to linear.</p>`,
  handExample: {
    input: "grid = [[1, 8, 2], [0, 7, 3], [6, 5, 4]]",
    answer: "6",
    accept: ["6", "six"],
    explain: `<p>The start (1) and the end (4) are low, but they are separated. The route through the centre needs 7, and the route along the top needs 8. Down the left column (1, 0, 6) and along the bottom row (5, 4) the highest cell is 6, so at time 6 the swim is possible, and not before.</p>`
  },
  six: {
    contract: "Earliest time t at which a 4-directional route from the top-left to the bottom-right cell uses only cells with elevation ≤ t: the minimum, over routes, of the route's highest cell.",
    constraints: "n ≤ 50, so at most 2500 cells: O(n² log n) is instant and even O(n⁴) passes; values are a permutation of 0..n² − 1.",
    example: "[[1, 8, 2], [0, 7, 3], [6, 5, 4]] → 6: down the left column and along the bottom row.",
    brute: "For t = 0, 1, 2, …, run a BFS over the cells with elevation ≤ t and stop at the first t that reaches the corner: O(n⁴).",
    bottleneck: "Each BFS rebuilds the connectivity from scratch, although from t to t + 1 only one cell goes under water. Keep the groups of wet cells and merge the new cell with its wet neighbours.",
    invariant: "After time t, the wet cells are exactly those with elevation ≤ t, and two wet cells share a root exactly when wet cells join them. It breaks if a cell is merged with a neighbour that is still dry."
  },
  hints: {
    h1: `<p>Movement is free, so at time t the only question is whether the cells under water connect the two corners. How does the set of wet cells change from time t to time t + 1?</p>`,
    h2: `<p>Exactly one cell goes under water at each step: the one whose elevation equals t. Keep the wet cells in groups that are connected through wet cells. When a cell becomes wet, which groups can it join, and how do you know the corners have met?</p>`,
    idea: `<p>Union-find over the n² cells. Record <code>cellAt[v]</code>, the cell with elevation v. For t = 0, 1, 2, …, mark <code>cellAt[t]</code> wet and union it with each neighbour that is already wet; the first t with <code>find(start) == find(end)</code> is the answer.</p>`
  },
  steps: [
    { label: "Turn time into an order of cells", html: `<p>The elevations are 0 to n² − 1, each once, so <code>cellAt[grid[r][c]] = r * n + c</code> lists the cells in the order they go under water. No sorting is needed. Number each cell <code>r * n + c</code> so that union-find can use plain <code>int</code> arrays.</p>` },
    { label: "Flood one cell per time step", html: `<p>At time t, mark <code>cellAt[t]</code> wet and union it with each of its up to four neighbours that is already wet. A neighbour that is still dry must not be joined: it cannot be swum through yet. Union by size and path halving keep every operation near constant.</p>` },
    { label: "Stop when the corners meet", html: `<p>After each step, compare <code>find(0)</code> with <code>find(n * n - 1)</code>. A dry cell is never joined to anything, so the test cannot succeed before both corners are under water; the first t at which it succeeds is the answer. By t = n² − 1 the whole grid is wet, so the loop always stops.</p>` },
    { label: "Know the two alternatives", html: `<p><b>Dijkstra on the highest cell:</b> a <code>PriorityQueue</code> of cells keyed by the highest elevation on the best route found so far; extending a route to a neighbour gives <code>max(key, grid[neighbour])</code>, and the corner's key when it is first polled is the answer. <b>Binary search on t:</b> "a route exists at time t" is monotone in t, so search t with a BFS as the check. Both are O(n² log n).</p>` }
  ],
  correctness: `<p><b>Restating the goal.</b> Movement is instant and a step needs both cells at most t, so at time t a route exists exactly when the corners lie in the same connected group of cells with elevation ≤ t. That set only grows with t, so once a route exists it keeps existing, and the answer is the first t at which the corners are connected.</p>
<p><b>Invariant.</b> After time t has been processed, <code>wet</code> marks exactly the cells with elevation ≤ t, and two wet cells have the same root exactly when a path of wet cells joins them.</p>
<p><b>Initialisation.</b> Before t = 0 no cell is wet and every cell is its own root.</p>
<p><b>Maintenance.</b> At time t exactly one cell x, the one with elevation t, becomes wet. A wet path that did not exist before must pass through x, and it enters and leaves x through wet neighbours of x. Uniting x with each wet neighbour merges exactly the groups that x connects. Unions are made only between neighbouring wet cells, so no two cells are joined without a wet path between them.</p>
<p><b>Termination.</b> The loop returns at the first t with <code>find(0) == find(n² − 1)</code>, which by the invariant is the first time the corners are joined by wet cells: the answer. At t = n² − 1 every cell is wet and the grid is connected, so the loop returns by then.</p>`,
  complexity: `<p><b>Time.</b> Filling <code>cellAt</code> and the union-find arrays is O(n²). The loop runs at most n² times, and each iteration checks four neighbours and makes at most four unions and two finds. With union by size and path halving, each operation costs O(α(n²)) amortised, where α is the inverse Ackermann function (at most 4 in practice). Total O(n² · α(n²)), roughly 2500 × 10 operations for n = 50.</p>
<p><b>Space.</b> Three <code>int</code> arrays (<code>parent</code>, <code>size</code>, <code>cellAt</code>) and one <code>boolean</code> array, each of n² entries: O(n²). The Dijkstra version needs O(n²) as well, for the best values and the <code>PriorityQueue</code>, and costs O(n² log n) time because each of up to 4n² pushes is O(log n²).</p>`,
  traceNote: `<p>Each row is one time step; the water map lists the rows of the grid from top to bottom. <code>.</code> is a dry cell, <code>S</code> a wet cell joined to the start, <code>E</code> a wet cell joined to the end and <code>w</code> a wet cell joined to neither. The cell flooded at time 2 starts alone, joins the end's group at time 3, and the two groups grow separately (the start's along the top, the end's along the bottom) until the cell with elevation 6 floods at the top right and joins them.</p>`,
  wrong: [
    {
      id: "w1", label: "Joining neighbours that are still dry", defect: "invariant",
      find: "nc < n && wet[nr * n + nc]) union(cell, nr * n + nc);",
      replace: "nc < n) union(cell, nr * n + nc);                     // dry neighbours too",
      why: `<p>A dry neighbour cannot be swum through yet. Joining it puts high cells into a group early, so the corners appear connected before the water has covered the route. On [[0, 2], [1, 3]] the cell with elevation 1 floods at time 1, gets joined to the dry corner cell 3, and the answer comes out as 1 instead of 3. The union-find must hold only wet cells.</p>`,
      test: { a: [[[0, 2], [1, 3]]], e: 3 },
      stress: true
    },
    {
      id: "w2", label: "A DP that only moves right and down", defect: "wrong-technique",
      code: "class Solution {\n    public int swimInWater(int[][] grid) {\n        int n = grid.length;\n        int[][] best = new int[n][n];      // best[r][c] = lowest time to reach (r, c), moving right or down\n        for (int r = 0; r < n; r++)\n            for (int c = 0; c < n; c++) {\n                int before = r == 0 && c == 0 ? 0 : Integer.MAX_VALUE;\n                if (r > 0) before = Math.min(before, best[r - 1][c]);\n                if (c > 0) before = Math.min(before, best[r][c - 1]);\n                best[r][c] = Math.max(before, grid[r][c]);\n            }\n        return best[n - 1][n - 1];\n    }\n}\n",
      why: `<p>The recurrence is right for routes that only move right and down, and grid DP habits suggest it, but the swimmer may move in all four directions. In the winding test the low route goes down the left column, back up the middle column and down the right one; every right-and-down route has to cross a wall cell, so the DP answers 17 instead of 16. When moves can go back, the cells do not form a DAG, and you need a graph search.</p>`,
      test: { a: [[[0, 17, 9, 10, 11], [1, 18, 8, 21, 12], [2, 19, 16, 22, 13], [3, 20, 7, 23, 14], [4, 5, 6, 24, 15]]], e: 16 }
    },
    {
      id: "w3", label: "Binary search with a BFS that never checks the start", defect: "edge-case",
      code: "import java.util.*;\n\nclass Solution {\n    public int swimInWater(int[][] grid) {\n        int n = grid.length, lo = 0, hi = n * n - 1;\n        while (lo < hi) {\n            int mid = lo + (hi - lo) / 2;\n            if (canReach(grid, mid)) hi = mid; else lo = mid + 1;\n        }\n        return lo;\n    }\n\n    private boolean canReach(int[][] grid, int t) {\n        int n = grid.length;\n        boolean[][] seen = new boolean[n][n];\n        ArrayDeque<int[]> queue = new ArrayDeque<>();\n        queue.add(new int[]{0, 0});            // the start is never compared with t\n        seen[0][0] = true;\n        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n        while (!queue.isEmpty()) {\n            int[] p = queue.poll();\n            if (p[0] == n - 1 && p[1] == n - 1) return true;\n            for (int[] d : dirs) {\n                int r = p[0] + d[0], c = p[1] + d[1];\n                if (r >= 0 && r < n && c >= 0 && c < n && !seen[r][c] && grid[r][c] <= t) {\n                    seen[r][c] = true;\n                    queue.add(new int[]{r, c});\n                }\n            }\n        }\n        return false;\n    }\n}\n",
      why: `<p>Binary search on t with a BFS check is a correct method, and the search itself is fine. The check, however, puts the start in the queue without asking whether it is under water, so when the start is the highest cell the BFS sets off too early. On [[3, 0], [1, 2]] it reaches the corner at t = 2 although nobody can leave the start before t = 3. Seed the BFS only when <code>grid[0][0] &lt;= t</code>, or start the search at <code>lo = max(grid[0][0], grid[n − 1][n − 1])</code>.</p>`,
      test: { a: [[[3, 0], [1, 2]]], e: 3 }
    }
  ],
  variations: [
    `<p><b>Dijkstra on the highest cell:</b> the same answer with a <code>PriorityQueue</code>, where extending a route takes the maximum instead of a sum. Path With Minimum Effort (LeetCode 1631) is the same idea with the step cost |height difference| between neighbours.</p>`,
    `<p><b>Repeated elevations up to 10⁹:</b> the <code>cellAt</code> array no longer works. Sort the cells by elevation, O(n² log n), flood all cells of one elevation, then check the corners; or use Dijkstra, which never needed distinct values.</p>`,
    `<p><b>Kruskal's view:</b> give every pair of neighbours the weight max(their elevations) and add the pairs in increasing order. The weight at which the corners join is the answer, and the route lies on a minimum spanning tree, which is how Min Cost to Connect All Points (LeetCode 1584) processes edges.</p>`,
    `<p><b>Trapping Rain Water II (LeetCode 407):</b> water spreads inwards from the border in a min-heap keyed by the highest wall on the way, the same "maximum along the route" value that Dijkstra uses here.</p>`
  ],
  explain: `<p>"Swimming is instant, so at time t the question is only whether the cells with elevation at most t connect the two corners, and once they do they stay connected. So I need the first time the corners join. The elevations are a permutation of zero to n squared minus one, so exactly one cell floods per time step, and an array tells me which one. I run union-find over the cells: at time t I mark that cell wet and union it with every neighbour that's already wet, never with a dry one. The invariant is that after time t, two wet cells have the same root exactly when wet cells join them. The first t where the start and the end have the same root is the answer, and a dry corner can't be joined, so that check can't fire early. That's n squared steps with near-constant union-find operations, about two and a half thousand for n equal to fifty. Dijkstra with max instead of plus, or binary search on t with a BFS, would also work in n squared log n. I'd test a one-cell grid, a start that is the highest cell, and a route that has to wind back up."</p>`,
  followups: [
    { q: "What if elevations could repeat and go up to 10⁹?", a: "The cellAt array no longer works. Sort the cells by elevation and flood each group of equal elevations before checking the corners, O(n² log n); or run Dijkstra on the maximum, which never relied on distinct values." },
    { q: "Why is Dijkstra still correct when it combines with max instead of +?", a: "Dijkstra needs a route's value never to drop when the route is extended. max(value, next elevation) is never less than value, so when the smallest open value is polled, no route found later can beat it. Sums with non-negative weights have the same property; sums with negative weights do not." }
  ],
  insight: {
    trigger: "Minimise the single worst step of a route (the highest cell, the largest jump), and a threshold makes cells usable or not.",
    technique: "Add cells or edges in increasing order with union-find until start and end share a root; or Dijkstra with max in place of +; or binary search on the threshold with a BFS.",
    invariant: "After time t, the groups are exactly the connected groups of cells with elevation ≤ t.",
    trap: "Joining neighbours that are still dry, forgetting that the start must be under water too, and assuming the route only moves right and down."
  },
  related: ["P1631", "P1584", "P1514", "P0407"]
};
