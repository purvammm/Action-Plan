export default {
  id: "P1631",
  source: "LeetCode 1631",
  site: "leetcode",
  num: 1631,
  title: "Path With Minimum Effort",
  url: "https://leetcode.com/problems/path-with-minimum-effort/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["dijkstra", "binary-search-answer", "union-find"],
  module: "m20",

  contract: `<p><code>heights</code> is a grid with <code>rows</code> rows and <code>columns</code> columns of cell heights. A route starts in the top-left cell, ends in the bottom-right cell, and moves up, down, left or right one cell at a time. The <b>effort</b> of a route is the largest absolute difference in height between two consecutive cells on it. Return the smallest effort of any route.</p>`,
  clarify: [
    { q: "Is the effort the total amount of climbing?", a: "No, only the single largest step counts. A route with many small steps beats a route with one big step, whatever their totals." },
    { q: "Can the route move up or to the left?", a: "Yes, in all four directions, so a DP that only moves right and down can miss the best route." },
    { q: "What if the grid is a single cell?", a: "No step is taken, so the effort is 0." },
    { q: "Can a difference overflow an int?", a: "No. Heights are between 1 and 10⁶, so every step is below 10⁶, and taking a maximum never makes a value larger than its inputs." }
  ],
  constraints: `<p><code>rows == heights.length</code> · <code>columns == heights[i].length</code> · 1 ≤ rows, columns ≤ 100 · 1 ≤ <code>heights[i][j]</code> ≤ 10⁶</p>`,
  target: `<p>At most V = 10⁴ cells and about 4·10⁴ steps between neighbours. Trying every route is exponential. Dijkstra over the cells with a binary heap is O(E log E), roughly 4·10⁴ × 16 heap steps. Binary search on the effort with a BFS for each guess is O(E log H) with H = 10⁶, about 20 BFS runs. Both are fast.</p>`,
  handExample: {
    input: "heights = [[4, 9, 4], [5, 6, 3], [5, 5, 4]]",
    answer: "1",
    accept: ["1", "one"],
    explain: `<p>Every route has to leave the top-left 4 with a step of at least 1 (down to the 5; the 9 to the right is a step of 5). Going down the left column and along the bottom row, 4 → 5 → 5 → 5 → 4, no step is larger than 1, so the smallest effort is 1. The route along the top row would need a step of 5.</p>`
  },
  six: {
    contract: "The smallest possible largest height difference between consecutive cells on a 4-directional route from the top-left to the bottom-right cell.",
    constraints: "Up to 100 × 100 cells, heights up to 10⁶: Dijkstra in O(E log E), or binary search on the effort with a BFS.",
    example: "[[4, 9, 4], [5, 6, 3], [5, 5, 4]] → 1: down the left column, then along the bottom.",
    brute: "Try every simple route with a DFS and keep the smallest largest step: exponential.",
    bottleneck: "The DFS keeps exploring cells it has already reached with a smaller effort. Processing cells in increasing order of their best effort, as Dijkstra does, finalises each cell once.",
    invariant: "A cell polled with e == effort[cell] has its final effort, because extending a route can only keep or raise its largest step. It breaks if a cell is treated as final when pushed, or if the steps are added up."
  },
  hints: {
    h1: `<p>This is a shortest-route question with an unusual route cost. What happens to a route's cost when you extend it by one more step? Can it ever go down?</p>`,
    h2: `<p>Let <code>effort[c]</code> be the smallest possible largest step on a route to cell c. Extending a route to a neighbour gives <code>max(effort, |height difference|)</code>, which is never smaller than before. That is exactly the property Dijkstra's greedy choice relies on.</p>`,
    idea: `<p>Dijkstra with max in place of +. Keep a <code>PriorityQueue</code> of <code>{effort, row, col}</code>; poll the smallest, skip it if stale, return its effort when the bottom-right cell is polled, and otherwise push every neighbour whose effort improves to <code>max(e, |Δh|)</code>.</p>`
  },
  steps: [
    { label: "Define the value of a route", html: `<p>A route's value is the largest step on it, so extending a route by a step of size s turns value e into <code>max(e, s)</code>. That value never decreases as a route grows, just like a sum of non-negative weights, so Dijkstra's argument still works.</p>` },
    { label: "Run Dijkstra with max in place of +", html: `<p><code>effort[r][c]</code> starts at <code>Integer.MAX_VALUE</code>, except 0 for the start. The queue holds <code>{effort, row, col}</code> ordered with <code>Comparator.comparingInt</code>. For each polled cell, every neighbour gets the candidate <code>max(e, Math.abs(heights[nr][nc] - heights[r][c]))</code>; a better candidate is stored and pushed.</p>` },
    { label: "Skip stale entries", html: `<p>An improved cell is pushed again rather than updated, because <code>PriorityQueue</code> has no decrease-key. When an entry comes out with <code>e &gt; effort[r][c]</code>, a better route to that cell was already handled: skip it.</p>` },
    { label: "Stop when the corner is polled, not when it is pushed", html: `<p>The first push of the bottom-right cell may come from a poor route. Only when it is polled as the smallest entry is its effort final, and at that moment you can return without finishing the rest of the grid.</p>` }
  ],
  correctness: `<p><b>Monotone values.</b> For any route, appending a step of size s gives value <code>max(e, s) ≥ e</code>. So the value of a prefix of a route is never larger than the value of the whole route.</p>
<p><b>Claim.</b> When a cell u is polled with <code>e == effort[u]</code>, e is the smallest effort of any route to u.</p>
<p><b>Proof.</b> Suppose some route P reaches u with a smaller value. P starts at the settled start cell, so it has a first step x → y from a settled cell x to an unsettled cell y. When x was settled, that step was relaxed, so <code>effort[y]</code> is at most the value of P's prefix up to y, which by monotonicity is at most the value of P, which is less than e. An entry for y with that smaller value is in the queue, so it would have been polled before u's entry: a contradiction. Stale entries carry values above the stored best and are skipped, so each cell relaxes its neighbours once.</p>
<p><b>Termination.</b> The grid is connected, so the bottom-right cell is eventually polled with its final effort, which the method returns. For a single cell, the start is the corner and the answer is 0.</p>`,
  complexity: `<p><b>Time.</b> V = rows · columns ≤ 10⁴ cells and E ≤ 4V steps. Each cell is settled once and relaxes at most 4 neighbours, so there are at most E successful relaxations, hence at most E + 1 pushes and polls at O(log E) each. Total O(E log E) = O(V log V): about 6·10⁵ basic steps for 100 × 100, and often less, because the loop stops as soon as the corner is polled.</p>
<p><b>Space.</b> The <code>effort</code> grid is V <code>int</code>s and the queue holds up to E + 1 <code>int[3]</code> entries, so O(V).</p>`,
  traceNote: `<p>Each row is one entry polled from the queue, with the effort map at that moment (rows separated by /). The cell (1, 1), height 10, is first reached from the 6 above it with effort 4. A moment later the route through the 8 offers max(3, 2) = 3, so a second entry is pushed. The entry with 3 comes out first and leads to the corner with effort 3; the old entry with 4 would only have been skipped as stale.</p>`,
  wrong: [
    {
      id: "w1", label: "Adding up the steps", defect: "wrong-technique",
      find: "int ne = Math.max(e, Math.abs(heights[nr][nc] - heights[r][c]));",
      replace: "int ne = e + Math.abs(heights[nr][nc] - heights[r][c]);              // total climb",
      why: `<p>This is ordinary Dijkstra, which minimises the total climb, not the largest step. On [1, 2, 3] the total is 2, but no single step is larger than 1. Read the cost definition before reusing a template: here a route's value combines with <code>max</code>.</p>`,
      test: { a: [[[1, 2, 3]]], e: 1 }
    },
    {
      id: "w2", label: "Marking a cell final when it is pushed", defect: "visited",
      find: "if (ne < effort[nr][nc]) { effort[nr][nc] = ne; pq.add(new int[]{ne, nr, nc}); }",
      replace: "if (effort[nr][nc] == Integer.MAX_VALUE) { effort[nr][nc] = ne; pq.add(new int[]{ne, nr, nc}); }   // first visit is final",
      why: `<p>The BFS habit of marking cells when they are enqueued. The first route to reach a cell is not always the best: the cell with height 10 is first reached from the 6 (a step of 4) and never improved, although the route through the 8 needs only steps of 3 and 2. The effort comes out as 4 instead of 3. A cell is final only when it is polled as the smallest entry.</p>`,
      test: { a: [[[5, 6], [8, 10], [30, 10]]], e: 3 },
      stress: true
    },
    {
      id: "w3", label: "Trying every route with a DFS", defect: "too-slow",
      code: "class Solution {\n    private int best = Integer.MAX_VALUE;\n\n    public int minimumEffortPath(int[][] heights) {\n        boolean[][] onPath = new boolean[heights.length][heights[0].length];\n        walk(heights, 0, 0, 0, onPath);\n        return best;\n    }\n\n    private void walk(int[][] h, int r, int c, int effort, boolean[][] onPath) {\n        if (r == h.length - 1 && c == h[0].length - 1) { best = Math.min(best, effort); return; }\n        onPath[r][c] = true;\n        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n        for (int[] d : dirs) {\n            int nr = r + d[0], nc = c + d[1];\n            if (nr >= 0 && nr < h.length && nc >= 0 && nc < h[0].length && !onPath[nr][nc])\n                walk(h, nr, nc, Math.max(effort, Math.abs(h[nr][nc] - h[r][c])), onPath);\n        }\n        onPath[r][c] = false;                       // so that other routes may use this cell\n    }\n}\n",
      why: `<p>Backtracking over all simple routes is correct, and fine on a 3 × 3 grid, but the number of simple routes grows exponentially with the grid: on 100 × 100 it never finishes. The route-independent quantity "best effort to reach this cell" is what lets Dijkstra handle each cell once.</p>`,
      perf: 1
    },
    {
      id: "w4", label: "Returning when the corner is first pushed", defect: "update-order",
      find: "                if (ne < effort[nr][nc]) {",
      replace: "                if (nr == rows - 1 && nc == cols - 1) return ne;    // the corner is reached: stop?\n                if (ne < effort[nr][nc]) {",
      why: `<p>Returning as soon as the corner is reached looks like a harmless early exit, but the first route to reach it may be a poor one. On [[5, 6], [8, 10]] the corner is first pushed from the 6 with effort 4, while the route through the 8 gives 3. The early exit is only safe when the corner is <i>polled</i>.</p>`,
      test: { a: [[[5, 6], [8, 10]]], e: 3 }
    }
  ],
  variations: [
    `<p><b>Binary search on the effort:</b> "some route has every step ≤ T" is monotone in T, so binary search T in [0, 10⁶] with a BFS that only takes steps of at most T: O(E log H), with simpler code than Dijkstra.</p>`,
    `<p><b>Union-find over sorted steps:</b> sort all neighbour pairs by height difference and join them from the smallest until the two corners share a root; the last difference added is the answer, as in Kruskal's algorithm. O(E log E).</p>`,
    `<p><b>Swim in Rising Water (LeetCode 778):</b> the same "minimise the worst" structure, with the cost on cells (their elevation) instead of on steps.</p>`,
    `<p><b>Minimum Obstacle Removal to Reach Corner (LeetCode 2290):</b> back to sums, but every step costs 0 or 1, so a deque replaces the heap (0-1 BFS).</p>`
  ],
  explain: `<p>"A route's effort is its single largest step, and I want the smallest possible effort to the corner. That's a shortest-path problem where costs combine with max instead of plus, and max never decreases as a route grows, which is exactly what Dijkstra needs. So I keep an effort grid at infinity, start at zero, and use a priority queue of effort, row and column. I poll the smallest entry; if it's stale, I skip it; if it's the bottom-right cell, its effort is final and I return it. Otherwise each neighbour gets max of my effort and the height difference, and I push it if that's an improvement. The invariant is that a cell is final when it's polled, not when it's pushed, because a later route can still improve a pushed cell. It's O(E log E) for about ten thousand cells. Binary search on the effort with a BFS would also work. I'd test a single cell, a corner first reached by a worse route, and a flat detour around a wall."</p>`,
  followups: [
    { q: "Dijkstra, binary search with BFS, or union-find: which would you pick?", a: "All three are fast at 10⁴ cells. Dijkstra is O(E log E) and can stop as soon as the corner is polled; binary search is O(E log H) with plain BFS code; union-find needs all steps sorted, O(E log E). Dijkstra with max is the easiest to justify, because the standard proof carries over unchanged." },
    { q: "Why is Dijkstra still correct when it combines with max?", a: "Its proof only needs a route's value never to drop when the route is extended: max(e, step) ≥ e. With sums, negative weights break that property; with max of absolute differences it always holds." }
  ],
  insight: {
    trigger: "Minimise the worst single step (largest difference, highest point) along a route in a grid or graph.",
    technique: "Dijkstra with max(e, step) in place of e + step; or binary search on the threshold with a BFS; or union-find over sorted steps.",
    invariant: "The smallest entry polled is final, because extending a route never lowers its largest step.",
    trap: "Adding the steps, treating a cell as final when it is pushed, and returning when the corner is first pushed instead of polled."
  },
  related: ["P0778", "P0743", "P2290", "P1514"]
};
