export default {
  id: "P2290",
  source: "LeetCode 2290",
  site: "leetcode",
  num: 2290,
  title: "Minimum Obstacle Removal to Reach Corner",
  url: "https://leetcode.com/problems/minimum-obstacle-removal-to-reach-corner/",
  difficulty: "Hard",
  tier: 3,
  minutes: 20,
  patterns: ["zero-one-bfs", "dijkstra"],
  module: "m20",

  contract: `<p><code>grid</code> is an m × n grid of 0s (empty cells) and 1s (obstacles). You start in the top-left cell and want to reach the bottom-right cell, moving up, down, left or right through empty cells, and you may remove obstacles to make their cells empty. Return the smallest number of obstacles you must remove so that such a route exists. Both corners are empty. In graph terms: entering an obstacle costs 1, entering an empty cell costs 0, and you want the cheapest route.</p>`,
  clarify: [
    { q: "Does the length of the route matter?", a: "No. Only removed obstacles count; a long route through empty cells costs nothing." },
    { q: "Can the route go up or to the left?", a: "Yes. The cheapest route may snake around walls, so a DP that only moves right and down is not enough." },
    { q: "Can a corner be an obstacle?", a: "No. Both corners are guaranteed to be 0, and the grid has at least two cells." },
    { q: "How large can the grid be?", a: "m·n ≤ 10⁵, but either side can be up to 10⁵ on its own, so the grid may be a single long row or column. Number the cells r·n + c and use one-dimensional arrays." }
  ],
  constraints: `<p><code>m == grid.length</code> · <code>n == grid[i].length</code> · 1 ≤ m, n ≤ 10⁵ · 2 ≤ m·n ≤ 10⁵ · every cell is 0 or 1 · <code>grid[0][0] == grid[m − 1][n − 1] == 0</code></p>`,
  target: `<p>V = m·n ≤ 10⁵ cells and about 4V moves, each costing 0 or 1: a shortest path with two possible weights. Dijkstra with a binary heap is O(V log V), roughly 2·10⁶ steps. With only the weights 0 and 1, a double-ended queue can keep the cells in order without a heap, which makes it O(V).</p>`,
  handExample: {
    input: "grid = [[0, 1, 0], [1, 1, 0], [0, 0, 0]]",
    answer: "1",
    accept: ["1", "one"],
    explain: `<p>Both neighbours of the start are obstacles, so at least one obstacle must go. Removing the one to its right opens the route along the top row and down the right column, (0, 0) → (0, 1) → (0, 2) → (1, 2) → (2, 2), which meets no other obstacle.</p>`
  },
  six: {
    contract: "The fewest obstacles (1s) to remove so that a 4-directional route joins the top-left and bottom-right cells; the number of steps does not matter.",
    constraints: "m·n ≤ 10⁵ cells, move costs 0 or 1: 0-1 BFS in O(m·n), or Dijkstra in O(m·n log(m·n)).",
    example: "[[0, 1, 0], [1, 1, 0], [0, 0, 0]] → 1: remove the obstacle to the right of the start.",
    brute: "Bellman–Ford over the cells, relaxing every cell until nothing changes: up to O((m·n)²); or trying sets of obstacles to remove, which is exponential.",
    bottleneck: "It is a shortest path with weights 0 and 1. A heap works, but with two weights a deque keeps the order: a free move keeps the distance, so it goes to the front; an obstacle adds one, so it goes to the back.",
    invariant: "The distances of the cells in the deque never decrease from front to back and differ by at most 1, so the front is always a closest waiting cell. It breaks with the two ends swapped or with a plain FIFO queue."
  },
  hints: {
    h1: `<p>Steps are free and only obstacles cost. If entering an obstacle costs 1 and entering an empty cell costs 0, which kind of problem is this?</p>`,
    h2: `<p>It is a shortest path with weights 0 and 1. In Dijkstra on such a graph, the queue only ever holds two distances at once: d and d + 1. How could a double-ended queue keep that order without a heap?</p>`,
    idea: `<p>0-1 BFS. Keep <code>dist</code> for every cell and an <code>ArrayDeque</code> of cells, starting with the top-left one. Poll from the front and return when the corner comes out. For each neighbour whose distance improves, push it to the front if it is empty (same distance) and to the back if it is an obstacle (one more).</p>`
  },
  steps: [
    { label: "See the weighted graph", html: `<p>Every cell is a node and every move is an edge. Moving into an obstacle removes it, cost 1; moving into an empty cell costs 0. The answer is the cheapest route from the start to the corner, and the number of moves is irrelevant, which rules out a plain BFS.</p>` },
    { label: "Number the cells in one dimension", html: `<p>Use cell = r·n + c, with <code>r = cell / n</code> and <code>c = cell % n</code>. One <code>int[] dist</code> of size m·n then works for a 1 × 10⁵ row as well as for a square grid.</p>` },
    { label: "Keep the deque in order with its two ends", html: `<p>When the front cell, at distance d, improves an empty neighbour, the neighbour also gets distance d and belongs at the front: <code>addFirst</code>. An obstacle neighbour gets d + 1 and goes to the back: <code>addLast</code>. The deque then always holds distances d and d + 1 in sorted order, exactly what Dijkstra's heap would give.</p>` },
    { label: "Stop when the corner leaves the deque", html: `<p>As in Dijkstra, the corner's distance is final when it is polled, so return it then. Here the cost belongs to the cell being entered, so a cell's first push already comes from its closest neighbour and every cell is pushed at most once.</p>` }
  ],
  correctness: `<p><b>Deque invariant.</b> At every moment the distances of the cells in the deque (a) never decrease from front to back and (b) differ by at most 1 between front and back.</p>
<p><b>Initialisation.</b> The deque holds only the start, with distance 0.</p>
<p><b>Maintenance.</b> The polled cell is at the front, so its distance d is the smallest, and by (b) every waiting cell has distance d or d + 1. An empty neighbour gets d and goes to the front, in front of cells with d or d + 1: (a) and (b) still hold. An obstacle neighbour gets d + 1 and goes to the back, behind cells with at most d + 1, while the front is still at least d: both still hold.</p>
<p><b>Like Dijkstra.</b> So the deque always yields a waiting cell with the smallest distance, which is all that Dijkstra's proof needs when no weight is negative: a cell's distance is final when it leaves the deque, and the corner's distance when it is polled is the fewest obstacles on any route.</p>
<p><b>Termination.</b> A cell is pushed only when its distance strictly drops, so the loop ends; the corner is reachable once all obstacles are removed, so it is polled before the deque runs empty.</p>`,
  complexity: `<p><b>Time.</b> A cell's cost is paid on entering it, and cells leave the deque in order of distance, so a cell's first push already comes from its closest neighbour: every cell is pushed and polled at most once, O(1) each on an <code>ArrayDeque</code>, and checks 4 neighbours. Total O(m·n), about 4·10⁵ neighbour checks at the limit, against O(m·n·log(m·n)) for Dijkstra with a heap.</p>
<p><b>Space.</b> One <code>int</code> per cell for <code>dist</code> and up to m·n boxed cell numbers in the deque: O(m·n).</p>`,
  traceNote: `<p>Each row is one cell leaving the front of the deque, with what is left in the deque and each waiting cell's distance. Free neighbours jump to the front with the same distance, so the empty cell (1, 0) is polled straight after the start, while obstacles queue up at the back with one more. The corner is polled with distance 1.</p>`,
  wrong: [
    {
      id: "w1", label: "A plain BFS that counts the obstacles on the first route found", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public int minimumObstacles(int[][] grid) {\n        int m = grid.length, n = grid[0].length;\n        int[][] removed = new int[m][n];\n        boolean[][] seen = new boolean[m][n];\n        ArrayDeque<int[]> queue = new ArrayDeque<>();\n        queue.add(new int[]{0, 0});\n        seen[0][0] = true;\n        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n        while (!queue.isEmpty()) {\n            int[] p = queue.poll();\n            for (int[] d : dirs) {\n                int r = p[0] + d[0], c = p[1] + d[1];\n                if (r < 0 || r >= m || c < 0 || c >= n || seen[r][c]) continue;\n                seen[r][c] = true;                              // the first visit decides\n                removed[r][c] = removed[p[0]][p[1]] + grid[r][c];\n                queue.add(new int[]{r, c});\n            }\n        }\n        return removed[m - 1][n - 1];\n    }\n}\n",
      why: `<p>A FIFO queue visits cells in order of the number of <i>moves</i>, so each cell keeps the obstacle count of whichever short route reached it first. In [[0, 0], [1, 0]] the corner is first reached through the obstacle below the start, and the count 1 sticks, although the route along the top row is free. Moves and costs are different measures; the queue must be ordered by cost.</p>`,
      test: { a: [[[0, 0], [1, 0]]], e: 0 },
      stress: true
    },
    {
      id: "w2", label: "Swapping the two ends of the deque", defect: "invariant",
      find: "                    if (grid[nr][nc] == 0) deque.addFirst(next);          // same distance: the front\n                    else deque.addLast(next);                             // one more: the back",
      replace: "                    if (grid[nr][nc] == 0) deque.addLast(next);           // the two ends swapped\n                    else deque.addFirst(next);",
      why: `<p>With obstacles pushed to the front, a cell with distance d + 1 is polled before cells with distance d, so the deque no longer comes out in order of distance. The corner can then leave the deque with a distance that a cheaper route would still improve. In the walled grid, routes through the walls reach the corner first, and this version returns 2 although the free route round the walls costs 0.</p>`,
      test: { a: [[[0, 0, 0, 0, 0], [1, 1, 1, 1, 0], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 0, 0, 0]]], e: 0 }
    },
    {
      id: "w3", label: "A DP that only moves right and down", defect: "wrong-technique",
      code: "class Solution {\n    public int minimumObstacles(int[][] grid) {\n        int m = grid.length, n = grid[0].length;\n        int[][] best = new int[m][n];          // fewest obstacles to reach (r, c) moving right or down\n        for (int r = 0; r < m; r++)\n            for (int c = 0; c < n; c++) {\n                if (r == 0 && c == 0) continue;\n                int before = Integer.MAX_VALUE;\n                if (r > 0) before = Math.min(before, best[r - 1][c]);\n                if (c > 0) before = Math.min(before, best[r][c - 1]);\n                best[r][c] = before + grid[r][c];\n            }\n        return best[m - 1][n - 1];\n    }\n}\n",
      why: `<p>Minimum Path Sum habits: the recurrence is right for routes that move only right and down, and those are all the routes there when moves are restricted. Here the free route in the test goes down, right, back up the middle column and down again, so every right-and-down route meets an obstacle and the DP answers 1 instead of 0.</p>`,
      test: { a: [[[0, 1, 0, 0, 0], [0, 1, 0, 1, 0], [0, 0, 0, 1, 0]]], e: 0 }
    }
  ],
  variations: [
    `<p><b>Minimum Cost to Make at Least One Valid Path in a Grid (LeetCode 1368):</b> each cell has an arrow; following it costs 0 and any other direction costs 1. The weight now belongs to the move, so a cell can be improved after its first push; poll it again only if its distance is still the one it was pushed with.</p>`,
    `<p><b>Dijkstra with a heap:</b> the same answer in O(V log V). Choose it whenever the weights are not just 0 and 1, for example when removing an obstacle has a price of its own.</p>`,
    `<p><b>Shortest Path in a Grid with Obstacles Elimination (LeetCode 1293):</b> the opposite question, fewest moves when at most k obstacles may go; there the state must be (cell, obstacles removed so far), a BFS over expanded states.</p>`,
    `<p><b>Path With Minimum Effort (LeetCode 1631):</b> the cost of a route is its largest step rather than a sum, which needs a heap again.</p>`
  ],
  explain: `<p>"Steps are free and only removed obstacles count, so I see it as a shortest path where entering an obstacle costs one and entering an empty cell costs zero. Dijkstra would work, but with only zero and one weights I can use 0-1 BFS: a deque where a cell reached for free goes to the front, because it has the same distance as the cell I'm expanding, and a cell reached through an obstacle goes to the back with one more. The invariant is that the deque's distances never decrease from front to back and differ by at most one, so the front is always a closest cell, exactly like Dijkstra's heap. I return the corner's distance when it leaves the deque. Because the cost sits on the cell being entered, each cell is pushed once, so it's O(m times n) time and space, with the grid flattened to r times n plus c. I'd test a single row, a free route that has to snake around walls, and a grid where every route needs obstacles removed."</p>`,
  followups: [
    { q: "When would you pick Dijkstra over 0-1 BFS?", a: "As soon as the weights are anything other than 0 and 1, for example a removal price per obstacle. A deque only keeps the order because the waiting distances are d and d + 1; with weights such as 0, 1 and 5, a heap is needed." },
    { q: "Why does a plain BFS give the wrong answer here?", a: "BFS visits cells in order of the number of moves, which equals the cost only when every move costs the same. Here moves cost 0 or 1, so the route with the fewest moves can be more expensive than a longer one." }
  ],
  insight: {
    trigger: "A shortest path where every move costs 0 or 1 (free moves and paid moves, obstacles to remove, arrows to follow or change).",
    technique: "0-1 BFS: a deque of nodes; a 0-cost improvement goes to the front, a 1-cost improvement to the back; the target's distance is final when it is polled.",
    invariant: "Distances in the deque never decrease from front to back and differ by at most 1.",
    trap: "A plain FIFO BFS (it orders by moves, not cost), swapping the two ends, and a right-and-down DP."
  },
  related: ["P1368", "P1631", "P1293", "P0743"]
};
