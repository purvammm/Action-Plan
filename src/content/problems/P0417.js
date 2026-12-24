export default {
  id: "P0417",
  source: "LeetCode 417",
  site: "leetcode",
  num: 417,
  title: "Pacific Atlantic Water Flow",
  url: "https://leetcode.com/problems/pacific-atlantic-water-flow/",
  difficulty: "Medium",
  tier: 1,
  minutes: 15,
  patterns: ["graph-traversal", "multi-source-bfs"],
  module: "m18",
  seenInGuide: true,

  contract: `<p>You get an m × n grid of heights. The Pacific Ocean touches the top and left edges of the grid, and the Atlantic touches the bottom and right edges. Rain on a cell can flow to a side neighbour whose height is <b>less than or equal to</b> its own, and from any cell on an edge into the ocean on that edge. Return the coordinates <code>[r, c]</code> of every cell whose water can reach both oceans, in any order.</p>`,
  clarify: [
    { q: "Can water flow to a neighbour of the same height?", a: "Yes. The neighbour only has to be no higher, so water crosses flat areas." },
    { q: "Which edges belong to which ocean?", a: "The Pacific has the top row and the left column, the Atlantic the bottom row and the right column. The top-right and bottom-left corners touch both." },
    { q: "Must one path reach both oceans?", a: "No. The water needs some route to the Pacific and some route, possibly a different one, to the Atlantic." },
    { q: "In which order should the cells come?", a: "Any order, each cell as a two-element list [r, c]. The tests compare the answer as a set." },
    { q: "How large can it be?", a: "Up to 200 × 200 = 4·10⁴ cells, with heights from 0 to 10⁵." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 200 · 0 ≤ <code>heights[r][c]</code> ≤ 10⁵</p>`,
  target: `<p>4·10⁴ cells. Asking every cell separately where its water can go means a search of up to 4·10⁴ cells for each cell, about 1.6·10⁹ steps: too slow. The target is O(m·n) for the whole grid, which allows a constant number of searches in total: one per ocean, started from the coast and walking upstream.</p>`,
  handExample: {
    input: "heights = [[1, 2, 2], [3, 1, 4], [2, 4, 1]]",
    answer: "[[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]]",
    accept: ["[[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]]", "[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]", "(0, 1), (0, 2), (1, 0), (1, 2), (2, 0), (2, 1)"],
    explain: `<p>The centre cell (height 1) is lower than all four neighbours and on no edge, so its water goes nowhere. The corner (0, 0) is on the Pacific coast, but both its neighbours are higher, so it never reaches the Atlantic; (2, 2) is the mirror image. Every other cell reaches both: for example (0, 1) flows west to the Pacific through (0, 0)'s edge and east along the equal height 2 to (0, 2) on the Atlantic coast.</p>`
  },
  six: {
    contract: "Every cell [r, c] whose water can reach both the top or left edge (Pacific) and the bottom or right edge (Atlantic), flowing to side neighbours that are not higher; any order.",
    constraints: "Up to 200 × 200 cells: a search per cell is about 1.6·10⁹ steps, so aim for O(m·n): two searches in total.",
    example: "[[1, 2], [3, 4]] → [[0, 1], [1, 0], [1, 1]]; the low corner (0, 0) drains only into the Pacific.",
    brute: "From every cell, search downhill to neighbours that are not higher and note which edges you touch: O((m·n)²).",
    bottleneck: "The searches from different cells redo the same work. Turn the question round: from which cells can the Pacific be reached? One search from all Pacific coast cells, walking uphill, answers it for every cell.",
    invariant: "A cell is marked in an ocean's grid exactly when its water can reach that ocean; the reverse search moves only to neighbours at least as high as the current cell. It breaks with the comparison the wrong way round (walking downhill away from the coast) or with > instead of ≥."
  },
  hints: {
    h1: `<p>Asking every cell where its water goes repeats a lot of work. Can you turn the question round, and ask for each ocean which cells can send water to it?</p>`,
    h2: `<p>Water flows from a cell to a neighbour that is not higher. Walking that backwards, from the ocean inland, you may step from a cell to a neighbour that is not lower. Start such a backward search from every cell on one ocean's coast at the same time. Which cells belong in the answer once you have done this for both oceans?</p>`,
    idea: `<p>Two multi-source searches. Seed one queue with the top row and left column, the other with the bottom row and right column. Each search marks, in its own <code>boolean[][]</code>, every unvisited neighbour whose height is ≥ the current cell's, and queues it. Return the cells marked in both grids.</p>`
  },
  steps: [
    { label: "Turn the question round", html: `<p>"Which cells can reach the Pacific?" has the same answer as "which cells can be reached from the Pacific coast by walking uphill or on the level?". One search per ocean answers it for every cell at once.</p>` },
    { label: "Seed each search with its whole coast", html: `<p>Pacific: every cell of the top row and the left column. Atlantic: the bottom row and the right column. A corner lies on two edges of the same ocean, so <code>mark</code> checks the grid first and queues each cell once.</p>` },
    { label: "Climb to neighbours at least as high", html: `<p>From a polled cell, step to a neighbour when <code>heights[nr][nc] &gt;= heights[r][c]</code>: water could run from that neighbour down to the current cell, which drains to this ocean, so the neighbour drains there too. Mark it when you queue it.</p>` },
    { label: "Keep the cells marked twice", html: `<p>Scan the grid and add <code>List.of(r, c)</code> for every cell marked in both grids.</p>` }
  ],
  correctness: `<p><b>Claim.</b> When a search ends, its grid marks exactly the cells whose water can reach its ocean. (The argument is the same for both oceans; take the Pacific.)</p>
<p><b>Every marked cell drains to the Pacific.</b> By induction on the order of marking: a coast cell drains directly. A cell marked from (r, c) is a side neighbour of it whose height is at least that of (r, c), so water flows from it into (r, c), which drains by the induction hypothesis.</p>
<p><b>Every cell that drains is marked.</b> Take a cell x whose water reaches the Pacific along x = x₀, x₁, …, x<sub>k</sub>, each step to a side neighbour that is not higher, with x<sub>k</sub> on the coast. x<sub>k</sub> is marked at the start. If x<sub>i+1</sub> is marked, it is polled at some point; x<sub>i</sub> is its side neighbour and at least as high, so if x<sub>i</sub> is not marked yet, it is marked then. Working back along the path, x₀ = x is marked.</p>
<p><b>The answer.</b> The cells marked in both grids are therefore exactly the cells whose water can reach both oceans. The searches end because each cell is queued at most once per search.</p>`,
  complexity: `<p><b>Time:</b> each search queues every cell at most once, since cells are marked when queued, and checks four neighbours per polled cell: O(m·n) per ocean. Seeding is O(m + n) and the final scan O(m·n). At the maximum that is about 8·10⁴ polls and 3.2·10⁵ neighbour checks. The per-cell search costs up to O(m·n) for each of the m·n cells, about 1.6·10⁹ steps.</p>
<p><b>Space:</b> two <code>boolean</code> grids of m·n bytes each, the queues (at most m·n <code>int[2]</code> entries each), and the answer: on a flat 200 × 200 grid that is 40 000 two-element lists.</p>`,
  traceNote: `<p>The first nine rows are the Pacific search and the remaining rows the Atlantic search; "reached" shows the grid of the search that is running (# for a marked cell). Both searches start with their whole coast already marked. The Atlantic search never reaches (0, 0) and (0, 1): every cell next to them on the way from the Atlantic is higher, and the climb only steps to cells at least as high.</p>`,
  wrong: [
    {
      id: "w1", label: "A separate search from every cell", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n\n    public List<List<Integer>> pacificAtlantic(int[][] heights) {\n        List<List<Integer>> both = new ArrayList<>();\n        for (int r = 0; r < heights.length; r++)\n            for (int c = 0; c < heights[0].length; c++)\n                if (drainsToBoth(heights, r, c)) both.add(List.of(r, c));\n        return both;\n    }\n\n    // Follows the water downhill from one cell; stops as soon as both coasts were touched.\n    private boolean drainsToBoth(int[][] heights, int sr, int sc) {\n        int rows = heights.length, cols = heights[0].length;\n        boolean[][] seen = new boolean[rows][cols];\n        ArrayDeque<int[]> queue = new ArrayDeque<>();\n        seen[sr][sc] = true;\n        queue.add(new int[]{sr, sc});\n        boolean pacific = false, atlantic = false;\n        while (!queue.isEmpty()) {\n            int[] cell = queue.poll();\n            int r = cell[0], c = cell[1];\n            if (r == 0 || c == 0) pacific = true;\n            if (r == rows - 1 || c == cols - 1) atlantic = true;\n            if (pacific && atlantic) return true;\n            for (int[] d : DIRS) {\n                int nr = r + d[0], nc = c + d[1];\n                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !seen[nr][nc] && heights[nr][nc] <= heights[r][c]) {\n                    seen[nr][nc] = true;\n                    queue.add(new int[]{nr, nc});\n                }\n            }\n        }\n        return false;\n    }\n}\n",
      why: `<p>Each search is correct, and it even stops early once both coasts are touched. But on the slope that rises towards the Atlantic corner, no interior cell can reach the Atlantic, so every search runs to the end, through the whole area above and to the left of its cell: about (200²/2)² = 4·10⁸ cell visits, plus a new 200 × 200 <code>seen</code> grid for each of the 4·10⁴ searches. Two searches from the coasts do the same job in O(m·n).</p>`,
      perf: 2
    },
    {
      id: "w2", label: "Walking downhill from the coast", defect: "wrong-technique",
      find: "heights[nr][nc] >= heights[r][c]",
      replace: "heights[nr][nc] <= heights[r][c]",
      why: `<p>Searching from the coast reverses the direction of flow, so the height comparison must be reversed too. This version keeps the downhill rule of the water itself, which marks the cells that water from the coast could flow <i>into</i>, not the cells that drain to the coast. In <code>[[1, 2], [3, 4]]</code> it marks the low corner (0, 0) as reaching the Atlantic, because 2 ≥ 1, and misses (1, 1), whose water does reach the Pacific through (0, 1).</p>`,
      test: { a: [[[1, 2], [3, 4]]], e: [[0, 1], [1, 0], [1, 1]] }, stress: true
    },
    {
      id: "w3", label: "Letting water pass only to strictly lower cells", defect: "contract",
      find: "heights[nr][nc] >= heights[r][c]",
      replace: "heights[nr][nc] > heights[r][c]",
      why: `<p>Water flows to neighbours that are lower <i>or equal</i>. With <code>&gt;</code>, equal heights block the climb, so flat ground stops the search. In the flat grid <code>[[1, 1], [1, 1]]</code> the corner (0, 0) is on the Pacific coast only, and its water reaches the Atlantic by crossing equal heights, but this version never marks it for the Atlantic: only the two corners on both coasts are returned instead of all four cells.</p>`,
      test: { a: [[[1, 1], [1, 1]]], e: [[0, 0], [0, 1], [1, 0], [1, 1]] }
    }
  ],
  variations: [
    `<p><b>Surrounded Regions (LeetCode 130):</b> search from every border <code>'O'</code>; the <code>'O'</code> cells never reached are enclosed and get flipped to <code>'X'</code>.</p>`,
    `<p><b>Number of Enclaves (LeetCode 1020):</b> search from the land on the border; the land cells left unmarked can never walk off the grid, so count them.</p>`,
    `<p><b>Cells that drain into exactly one ocean:</b> the same two grids, keeping the cells where exactly one is marked. With k oceans, run k searches and count the marks per cell in an <code>int[][]</code>.</p>`,
    `<p><b>Rotting Oranges (LeetCode 994):</b> the same multi-source start, with every rotten orange in the queue at once, but there the layers matter, because the answer is a number of minutes.</p>`
  ],
  explain: `<p>"Water flows from a cell to a neighbour that's not higher, and I need every cell whose water reaches both the top-left coast and the bottom-right coast. Asking every cell separately would be a search per cell, about 1.6 billion steps at 200 by 200. So I turn it round: for each ocean, which cells can reach it? Walking backwards from the coast, I can step to a neighbour that is at least as high as where I am, because water could run from there down to me. So I run two multi-source searches: one queue seeded with the whole Pacific coast, one with the whole Atlantic coast, each marking cells in its own boolean grid when it queues them. A cell is marked exactly when its water can reach that ocean, by induction along the flow path. Then I return the cells marked in both grids. Each search touches every cell once, so it's O(m times n) time and space. I'd test a single cell, a flat grid, a pit in the middle, and a slope where only the far edges drain both ways."</p>`,
  followups: [
    { q: "Could the two searches be depth-first?", a: "Yes, the marking argument is the same. A recursive DFS can go m·n = 4·10⁴ calls deep on a flat grid, which risks a stack overflow on a default thread stack, so use an explicit ArrayDeque stack or stay with BFS." },
    { q: "What changes if water may only flow to strictly lower cells?", a: "Only the comparison in the climb: step to a neighbour when it is strictly higher. Flat ground then blocks the water, and the two-search structure stays the same." }
  ],
  insight: {
    trigger: "Which cells can reach the boundary, or some target set? Asking each cell separately repeats work.",
    technique: "Reverse the direction: a multi-source search from the boundary with the move rule inverted (uphill instead of downhill), one search per target.",
    invariant: "A cell is marked exactly when it can reach that target; the reverse search moves only to neighbours at least as high.",
    trap: "A search from every cell (O((m·n)²)), keeping the downhill comparison in the reverse search, and > instead of ≥."
  },
  related: ["P0130", "P1020", "P0994", "P0200"]
};
