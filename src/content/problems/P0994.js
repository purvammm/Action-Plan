export default {
  id: "P0994",
  source: "LeetCode 994",
  site: "leetcode",
  num: 994,
  title: "Rotting Oranges",
  url: "https://leetcode.com/problems/rotting-oranges/",
  difficulty: "Medium",
  tier: 2,
  minutes: 15,
  patterns: ["multi-source-bfs", "graph-traversal"],
  module: "m18",
  seenInGuide: true,

  contract: `<p>You get an m × n grid of integers: 0 is an empty cell, 1 a fresh orange and 2 a rotten orange. Every minute, each fresh orange that shares a side with a rotten orange becomes rotten. Return the number of minutes that pass until no fresh orange is left, or −1 if some fresh orange can never rot. If there is no fresh orange at the start, the answer is 0.</p>`,
  clarify: [
    { q: "Does the rot spread diagonally?", a: "No, only to the four cells that share a side." },
    { q: "What if there are no fresh oranges at the start?", a: "Then no time needs to pass: the answer is 0, whether or not there are rotten oranges." },
    { q: "What if there is no rotten orange?", a: "Then nothing ever rots: the answer is −1 if any fresh orange exists, and 0 if none does." },
    { q: "Does an orange that rots in minute t already spread during minute t?", a: "No, it starts spreading in minute t + 1. In one minute, only the oranges that were rotten when the minute began can spread." },
    { q: "Do empty cells block the spread?", a: "Yes. Rot travels only from orange to neighbouring orange, so an empty cell between them stops it." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 10 · <code>grid[i][j]</code> is 0, 1 or 2</p>`,
  target: `<p>At most 100 cells, so even a full rescan of the grid every minute (at most 100 minutes × 100 cells) is fast here. What matters is the model: every rotten orange spreads at the same time, which is a breadth-first search started from all of them at once, a <b>multi-source BFS</b>. It costs O(m·n), and it stays fast on a 10³ × 10³ grid, where a rescan every minute could need 10¹² steps.</p>`,
  handExample: {
    input: "grid = [[1, 1, 2], [1, 0, 1], [2, 1, 1]]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>The two rotten oranges spread at the same time. After minute 1 their four fresh neighbours are rotten: (0, 1) and (1, 2) next to the top-right one, (1, 0) and (2, 1) next to the bottom-left one. In minute 2 the last two corners, (0, 0) and (2, 2), rot. Either rotten orange on its own would need 3 minutes.</p>`
  },
  six: {
    contract: "Minutes until no fresh orange is left, the rot spreading from all rotten oranges at once to side neighbours, one step per minute; −1 if a fresh orange is unreachable; 0 if none is fresh.",
    constraints: "m, n ≤ 10: anything polynomial passes; O(m·n) is the clean target and the only one that scales.",
    example: "[[2, 1, 1, 1, 2]] → 2: the rot from both ends meets in the middle.",
    brute: "Simulate minute by minute: rot every fresh orange next to an orange that was rotten when the minute began (work on a copy), and stop when a minute changes nothing: O((m·n)²).",
    bottleneck: "Every minute rescans the whole grid, although only the oranges that rotted in the previous minute can spread. A queue of exactly those oranges does the same work once per cell.",
    invariant: "At the start of each round the queue holds exactly the oranges that rotted in the previous minute (the rotten ones from the start before minute 1), and every rotted orange is marked 2. It breaks if newly rotten oranges spread in the same minute, or if the last round, which rots nothing, is counted."
  },
  hints: {
    h1: `<p>All the rotten oranges spread at the same time. How is the minute at which a fresh orange rots related to how far it is from the rotten oranges?</p>`,
    h2: `<p>A fresh orange rots in minute d, where d is its distance, in steps between neighbouring oranges, to the <i>nearest</i> rotten orange. Distances in steps call for a breadth-first search, but starting where? Put every rotten orange into the queue before the search begins, and process the queue one layer, that is one minute, at a time.</p>`,
    idea: `<p>Queue every rotten orange and count the fresh ones. While the queue is not empty and fresh oranges remain: poll exactly <code>queue.size()</code> oranges, which is one minute; rot each fresh neighbour as you queue it and decrease the count; then add one minute. At the end, return the minutes if nothing fresh is left, and −1 otherwise.</p>`
  },
  steps: [
    { label: "Seed the queue with every rotten orange", html: `<p>One scan puts every <code>2</code> into an <code>ArrayDeque&lt;int[]&gt;</code> and counts the <code>1</code>s. All the sources start together, at minute 0.</p>` },
    { label: "One round per minute", html: `<p>Read <code>queue.size()</code> once and poll exactly that many cells. Those are the oranges that were rotten when the minute began; the cells added while they are processed form the next minute's layer and wait for the next round.</p>` },
    { label: "Rot when you queue", html: `<p>Set the neighbour to <code>2</code> and decrease <code>fresh</code> at the moment you queue it. An orange next to two rotten oranges is then queued and counted once, and it does not spread before its own minute.</p>` },
    { label: "Stop when nothing is fresh", html: `<p>Loop while the queue is not empty <i>and</i> <code>fresh &gt; 0</code>. Without the second condition, the round that processes the last oranges to rot, which rots nothing, is counted as an extra minute.</p>` },
    { label: "Check for unreachable oranges", html: `<p>If the queue ran dry while <code>fresh &gt; 0</code>, those oranges are cut off by empty cells: return −1. Otherwise return <code>minutes</code>.</p>` }
  ],
  correctness: `<p><b>What the process does.</b> Let d(o) be the number of steps from orange o to the nearest orange that is rotten at the start, moving only between side-sharing oranges (∞ if there is no such route). By induction on t, the oranges rotten after minute t are exactly those with d ≤ t. For t = 0 these are the rotten ones, with d = 0. An orange with d = t + 1 has a neighbour with d = t, which is rotten after minute t, so it rots in minute t + 1. Conversely, an orange that rots in minute t + 1 was fresh after minute t, so d &gt; t, and it touches an orange rotten after minute t, so d ≤ t + 1.</p>
<p><b>What the code does.</b> Invariant: at the top of round t + 1 the queue holds exactly the oranges with d = t, and the cells marked 2 are exactly the oranges with d ≤ t. Initially the queue holds the rotten oranges, d = 0. Round t + 1 polls every orange with d = t and marks and queues its fresh neighbours, which have d = t + 1; every orange with d = t + 1 has such a neighbour, so all of them are marked, each once, because it is marked when queued. So the code rots each orange exactly in minute d(o).</p>
<p><b>Termination.</b> If <code>fresh</code> reaches 0, every orange has rotted and <code>minutes</code> is the largest d, the last minute in which something rotted. If the queue empties with <code>fresh &gt; 0</code>, a round found no new fresh neighbour, so the remaining oranges have d = ∞ and never rot: −1. If nothing was fresh at the start, the loop never runs and the answer is 0.</p>`,
  complexity: `<p><b>Time:</b> the first scan reads m·n cells. Each cell enters the queue at most once, either at the start or when it rots, and each poll checks four neighbours, so the search is O(m·n), about 500 steps for 100 cells. <code>ArrayDeque.add</code> and <code>poll</code> are O(1) amortised.</p>
<p><b>Space:</b> the queue holds at most m·n cells as <code>int[2]</code> objects. The grid itself records which oranges have rotted, so the input is changed; copy it first if the caller needs it.</p>
<p><b>The rescan for comparison:</b> O(m·n) work per minute for up to O(m·n) minutes, so O((m·n)²): 10⁴ steps at 10 × 10, but about 10¹² for a winding line of oranges on a 10³ × 10³ grid, where the BFS needs about 10⁶.</p>`,
  traceNote: `<p>One row per minute. "rotted this minute" is the queue after the round, which is exactly the next layer. In minute 2 the centre orange (1, 1) touches three oranges that rotted in minute 1, but it appears once: the first of them marked it when queueing it, so the other two saw a 2.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting the round that rots nothing", defect: "off-by-one",
      find: "while (!queue.isEmpty() && fresh > 0) {",
      replace: "while (!queue.isEmpty()) {",
      why: `<p>The last round polls the oranges that rotted last; they have no fresh neighbours, yet the round still adds a minute. So every answer is one too large, and a grid with nothing fresh, such as <code>[[2]]</code>, takes 1 minute instead of 0. Either stop as soon as <code>fresh</code> is 0, or count only rounds that rot something.</p>`,
      test: { a: [[[2]]], e: 0 }
    },
    {
      id: "w2", label: "Rotting in place during a scan of the grid", defect: "update-order",
      code: "class Solution {\n    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n\n    public int orangesRotting(int[][] grid) {\n        int rows = grid.length, cols = grid[0].length, minutes = 0;\n        while (true) {\n            boolean changed = false;\n            for (int r = 0; r < rows; r++) {\n                for (int c = 0; c < cols; c++) {\n                    if (grid[r][c] != 2) continue;\n                    for (int[] d : DIRS) {\n                        int nr = r + d[0], nc = c + d[1];\n                        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == 1) {\n                            grid[nr][nc] = 2;              // rotten at once, within this same scan\n                            changed = true;\n                        }\n                    }\n                }\n            }\n            if (!changed) break;\n            minutes++;\n        }\n        for (int[] row : grid) for (int x : row) if (x == 1) return -1;\n        return minutes;\n    }\n}\n",
      why: `<p>An orange rotted during the scan is a 2 by the time the scan reaches it, so it spreads in the same minute it rotted. In <code>[[2, 1, 1]]</code> the scan rots (0, 1), then reaches (0, 1) and rots (0, 2) too, so one minute seems enough instead of two. A rescan must read the state at the start of the minute (a copy), and a queue gets this for free by processing one layer per round.</p>`,
      test: { a: [[[2, 1, 1]]], e: 2 }
    },
    {
      id: "w3", label: "Spreading from one rotten orange at a time", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n\n    public int orangesRotting(int[][] grid) {\n        int rows = grid.length, cols = grid[0].length, worst = 0;\n        for (int r = 0; r < rows; r++) {\n            for (int c = 0; c < cols; c++) {\n                if (grid[r][c] != 2) continue;\n                ArrayDeque<int[]> queue = new ArrayDeque<>();   // a whole search from this orange alone\n                queue.add(new int[]{r, c, 0});\n                while (!queue.isEmpty()) {\n                    int[] cur = queue.poll();\n                    worst = Math.max(worst, cur[2]);\n                    for (int[] d : DIRS) {\n                        int nr = cur[0] + d[0], nc = cur[1] + d[1];\n                        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == 1) {\n                            grid[nr][nc] = 2;\n                            queue.add(new int[]{nr, nc, cur[2] + 1});\n                        }\n                    }\n                }\n            }\n        }\n        for (int[] row : grid) for (int x : row) if (x == 1) return -1;\n        return worst;\n    }\n}\n",
      why: `<p>Each search is a correct BFS, but the first rotten orange rots everything it can reach, with its own distances, before the next rotten orange gets a turn. The minute an orange rots is its distance to the <i>nearest</i> rotten orange, so all sources must start together. In <code>[[2, 1, 1, 1, 2]]</code> the left orange alone needs 3 minutes for the far fresh orange, which the right orange reaches in 1: the answer is 2, not 3.</p>`,
      test: { a: [[[2, 1, 1, 1, 2]]], e: 2 }, stress: true
    }
  ],
  variations: [
    `<p><b>01 Matrix (LeetCode 542):</b> the distance from every cell to the nearest 0. The same multi-source BFS started from all the zeros, writing each cell's distance when it is queued.</p>`,
    `<p><b>As Far from Land as Possible (LeetCode 1162):</b> start from every land cell at once; the answer is the largest distance any water cell receives.</p>`,
    `<p><b>Shortest Bridge (LeetCode 934):</b> mark one island with a search, then run a multi-source BFS from all of its cells until it touches the other island.</p>`,
    `<p><b>Different delays per orange:</b> if each orange took its own time to pass the rot on, the layers would no longer be equal minutes, and the BFS would become Dijkstra's algorithm with a priority queue ordered by rotting time (M20).</p>`
  ],
  explain: `<p>"All the rotten oranges spread at the same time, so the minute a fresh orange rots is its distance to the nearest rotten orange, counting steps between neighbouring oranges. Distances in steps mean breadth-first search, and since there are many starting points I put every rotten orange in the queue before I start: a multi-source BFS. I also count the fresh oranges. Then I work in rounds: each round polls exactly the oranges that were in the queue when the round began, which is one minute, and rots their fresh neighbours. I mark a neighbour rotten and decrease the fresh count at the moment I queue it, so nothing is counted twice and nothing spreads before its minute. I stop as soon as nothing is fresh, so I don't count a final round that rots nothing. If the queue runs dry while fresh oranges remain, they're cut off, and the answer is minus one. Every cell enters the queue once, so it's O(m times n) time and space. I'd test a grid with nothing fresh, a fresh orange with no rotten one, an orange walled off by empty cells, and two rotten oranges at opposite ends."</p>`,
  followups: [
    { q: "How would you return the minute at which each orange rots?", a: "Keep an int[][] time, 0 for the rotten oranges at the start, and set time[nr][nc] = time[r][c] + 1 when a neighbour is queued. The answer to the original question is then the largest entry, or −1 if some cell is still a 1." },
    { q: "What if the grid were 1000 × 1000?", a: "The multi-source BFS is still O(m·n), about 10⁶ cells and a few million steps. A rescan every minute is O(m·n) per minute, and a winding line of oranges can need about 5·10⁵ minutes, so roughly 10¹² steps: far too slow." }
  ],
  insight: {
    trigger: "Something spreads from several starting points at the same speed; you need the time until it reaches everything, or the distance to the nearest source.",
    technique: "Multi-source BFS: put every source into the queue at distance 0, then expand one layer per round.",
    invariant: "At the start of each round the queue holds exactly one layer; cells are marked when they are queued.",
    trap: "Spreading within the same minute during an in-place rescan, counting the final round that changes nothing, searching from one source at a time, and forgetting the −1 for unreachable cells."
  },
  related: ["P0542", "P1162", "P0934", "P0200"]
};
