export default {
  id: "P0200",
  source: "LeetCode 200",
  site: "leetcode",
  num: 200,
  title: "Number of Islands",
  url: "https://leetcode.com/problems/number-of-islands/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["graph-traversal"],
  module: "m18",
  seenInGuide: true,

  contract: `<p>You get an m × n grid of characters: <code>'1'</code> is land and <code>'0'</code> is water. Land cells that share a side (up, down, left or right) belong to the same island; cells that touch only at a corner do not. Everything outside the grid counts as water. Return the number of islands.</p>`,
  clarify: [
    { q: "Do diagonal neighbours join an island?", a: "No, only the four cells that share a side. [\"10\", \"01\"] has two islands." },
    { q: "Is the grid made of numbers or characters?", a: "Characters: grid[r][c] is the char '1' or '0'. Comparing it with the int 1 compiles but is always false, because the character '1' has code 49." },
    { q: "May I change the grid?", a: "LeetCode allows it, and turning visited land into '0' saves a separate visited array. If the caller still needs the grid, keep a boolean[][] visited instead." },
    { q: "How large can it be?", a: "Up to 300 × 300 = 9·10⁴ cells, possibly all land. Then one island has 9·10⁴ cells, and a recursive search can be that many calls deep." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 300 · <code>grid[i][j]</code> is <code>'0'</code> or <code>'1'</code></p>`,
  target: `<p>9·10⁴ cells, so O(m·n), which is also what it costs just to look at every cell. The real requirement is that every cell is handled a constant number of times. A search that lets the same cell into its queue again and again can do far more work than m·n, as wrong version w1 shows.</p>`,
  handExample: {
    input: "grid = [\"1101\", \"0001\", \"1010\"]",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>The two cells at the top left form one island, and the two cells in the right column (rows 0 and 1) form another. The cells at row 2, columns 0 and 2, stand alone. The one at column 2 touches the right-hand island only at a corner, so it is separate: 4 islands.</p>`
  },
  six: {
    contract: "Count groups of '1' cells joined through shared sides (no diagonals); outside the grid is water.",
    constraints: "Up to 300 × 300 cells, possibly all land: O(m·n) with each cell handled O(1) times; a recursive search can go 9·10⁴ deep.",
    example: "[\"10\", \"01\"] → 2; [\"111\", \"101\", \"111\"] → 1 (a ring around a lake).",
    brute: "Give each land cell its own label and let neighbours take the smaller label, sweeping until nothing changes; count the labels: O((m·n)²) in the worst case.",
    bottleneck: "Labels creep one cell per sweep. A search from one land cell reaches its whole island at once, and marking the island's cells stops the scan from starting there again.",
    invariant: "Every queued cell is land of the current island and already marked, so each cell is queued at most once, and the scan starts a search only from unmarked land, so each island is counted once. It breaks if cells are marked when they leave the queue instead of when they enter it."
  },
  hints: {
    h1: `<p>Scan the grid cell by cell. When you reach a land cell you have not seen before, what does that tell you, and what must you do about the rest of its island so that you never count it again?</p>`,
    h2: `<p>From that cell, visit every land cell connected to it through shared sides and mark each one, either by turning it into <code>'0'</code> or in a visited array. Unmarked land met later by the scan then means a new island. At which moment must a cell be marked so that it cannot enter the queue twice?</p>`,
    idea: `<p>For each cell that is <code>'1'</code>: add one to the count and run a breadth-first search from it with an <code>ArrayDeque&lt;int[]&gt;</code>, turning each land neighbour into <code>'0'</code> at the moment you add it to the queue. When the queue is empty, the whole island has been sunk.</p>`
  },
  steps: [
    { label: "Scan for unvisited land", html: `<p>Loop over every cell. A <code>'0'</code> is water or land already sunk, so skip it. A <code>'1'</code> belongs to an island not counted yet: add one to <code>islands</code>.</p>` },
    { label: "Sink the whole island", html: `<p>Run a breadth-first search from that cell with an <code>ArrayDeque&lt;int[]&gt;</code> of {row, column} pairs. A <code>DIRS</code> array of the four side offsets keeps the neighbour code in one place, and leaving the diagonals out of it is exactly the contract.</p>` },
    { label: "Mark when you queue, not when you poll", html: `<p>Set <code>grid[nr][nc] = '0'</code> just before adding the cell. A cell can be the neighbour of up to four cells in the queue; marking it on the way in guarantees it is added once. Marking on the way out lets every neighbour add it again, and on an all-land grid those copies multiply.</p>` },
    { label: "Check the bounds before reading the cell", html: `<p>Write <code>nr &gt;= 0 &amp;&amp; nr &lt; rows &amp;&amp; nc &gt;= 0 &amp;&amp; nc &lt; cols &amp;&amp; grid[nr][nc] == '1'</code> in that order: <code>&amp;&amp;</code> stops at the first false, so the cell is read only when it exists.</p>` },
    { label: "Return the count", html: `<p>The number of searches started is the number of islands.</p>` }
  ],
  correctness: `<p><b>(A) One search sinks exactly one island.</b> Invariant of the inner loop: every cell in the queue is land of the current island and already turned to <code>'0'</code>, and every land neighbour of an already polled cell has been turned to <code>'0'</code>. <i>Initialisation:</i> the queue holds only the start cell, marked. <i>Maintenance:</i> the <code>'1'</code> neighbours of a polled cell share a side with land of this island, so they belong to it; they are marked and queued, and cells that are already <code>'0'</code> are never queued again. <i>Termination:</i> when the queue is empty, every marked cell of this search has been polled, so no <code>'1'</code> cell shares a side with one of them. Every cell of the island is joined to the start by a chain of side-sharing land cells, so, following such a chain step by step, every cell of the island was marked. Only neighbours of island land were ever marked, so nothing outside the island was touched.</p>
<p><b>(B) The scan counts each island once.</b> When the scan meets a <code>'1'</code>, no cell of its island has been sunk, because by (A) earlier searches sank whole islands and nothing else; so it is a new island. Its search then sinks all of it, so no later cell of that island starts another count. Every island has a cell the scan reaches. So <code>islands</code> ends equal to the number of islands.</p>`,
  complexity: `<p><b>Time:</b> the scan reads each of the m·n cells once. Each land cell is marked and queued exactly once, because it is marked on the way in, and when it is polled it checks four neighbours. <code>ArrayDeque.add</code> and <code>poll</code> are O(1) amortised. Total O(m·n): 9·10⁴ cells with a handful of operations each.</p>
<p><b>Space:</b> the grid doubles as the visited marker, so the only extra memory is the queue: at most m·n entries in theory, and in practice about one wavefront of the island, a few hundred cells here. Each entry is an <code>int[2]</code>, a small object of about 24 bytes.</p>
<p><b>Recursion depth:</b> the recursive version (sink a cell, then call itself on the four neighbours) keeps its work on the call stack instead, and on the all-land 300 × 300 grid it goes 90 000 calls deep. In a measurement with JDK 21 that recursion overflowed a 1 MB thread stack at about 11 000 calls; the harness runs your code with a 64 MB stack, where it finishes. The queue version needs no deep stack anywhere.</p>`,
  traceNote: `<p>One row per polled cell. Each cell turns to <code>'0'</code> in the grid column at the moment it enters the queue: when (0, 0) is polled, (1, 0) and (0, 1) are already sunk, so nobody can queue them again. The second island starts when the scan reaches (1, 3), the first <code>'1'</code> left in the grid.</p>`,
  wrong: [
    {
      id: "w1", label: "Marking a cell only when it leaves the queue", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n\n    public int numIslands(char[][] grid) {\n        int rows = grid.length, cols = grid[0].length, islands = 0;\n        ArrayDeque<int[]> queue = new ArrayDeque<>();\n        for (int r = 0; r < rows; r++) {\n            for (int c = 0; c < cols; c++) {\n                if (grid[r][c] != '1') continue;\n                islands++;\n                queue.add(new int[]{r, c});\n                while (!queue.isEmpty()) {\n                    int[] cell = queue.poll();\n                    grid[cell[0]][cell[1]] = '0';                 // marked only when taken out\n                    for (int[] d : DIRS) {\n                        int nr = cell[0] + d[0], nc = cell[1] + d[1];\n                        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == '1')\n                            queue.add(new int[]{nr, nc});         // may already be waiting in the queue\n                    }\n                }\n            }\n        }\n        return islands;\n    }\n}\n",
      why: `<p>The count is right, but a land cell stays <code>'1'</code> while it waits in the queue, so every neighbour polled in the meantime adds it again, and each copy, when polled, adds its own unmarked neighbours again. On an all-land grid the number of copies of a cell grows like the number of shortest routes to it from the start, which is exponential: in a measurement, a 14 × 14 all-land grid already put about 4·10⁷ cells through the queue. On 300 × 300 the queue never drains. Marking on the way in caps it at one entry per cell.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Comparing the cell with the number 1", defect: "contract",
      find: "if (grid[r][c] != '1') continue;          // water, or land of an island already counted",
      replace: "if (grid[r][c] != 1) continue;            // compares with the number 1",
      why: `<p>The grid holds characters. <code>'1'</code> is the char with code 49, and Java compares a <code>char</code> with the int 1 by converting the char to 49, so <code>grid[r][c] != 1</code> is true for every cell. The method skips everything and returns 0 even for <code>["1"]</code>. It compiles without a warning, which is why it survives until the first test.</p>`,
      test: { a: [["1"]], e: 1 }
    },
    {
      id: "w3", label: "Reading the neighbour before checking the bounds", defect: "off-by-one",
      find: "if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == '1') {",
      replace: "if (grid[nr][nc] == '1' && nr >= 0 && nr < rows && nc >= 0 && nc < cols) {",
      why: `<p><code>&amp;&amp;</code> evaluates from left to right, so this version reads <code>grid[nr][nc]</code> before anyone checks that the neighbour exists. The first land cell on the border looks at row −1 or one past the last row and throws <code>ArrayIndexOutOfBoundsException</code>: even the one-cell grid <code>["1"]</code> fails. The checks must come first.</p>`,
      test: { a: [["1"]], e: 1 }
    },
    {
      id: "w4", label: "Diagonal neighbours", defect: "contract",
      find: "private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // down, up, right, left",
      replace: "private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {1, 1}, {1, -1}, {-1, 1}, {-1, -1}};",
      why: `<p>Islands are joined only through shared sides. With the four diagonal offsets added, cells that touch at a corner join, so <code>["10", "01"]</code> becomes one island instead of two. Some grid problems do use eight neighbours (LeetCode 1091), so the neighbour rule is worth a clarifying question every time.</p>`,
      test: { a: [["10", "01"]], e: 2 }, stress: true
    }
  ],
  variations: [
    `<p><b>Max Area of Island (LeetCode 695):</b> count the cells each search sinks and keep the largest count.</p>`,
    `<p><b>Flood Fill (LeetCode 733):</b> a single search from a given cell, recolouring the cells of one colour.</p>`,
    `<p><b>Surrounded Regions (LeetCode 130) and Number of Enclaves (LeetCode 1020):</b> start the searches from the border instead of from every cell (boundary-first, lesson 18.4).</p>`,
    `<p><b>Union-find (M19):</b> union every land cell with its land neighbours to the right and below; the number of islands is the number of land cells minus the unions that joined two different sets. This also works when land is added one cell at a time.</p>`,
    `<p><b>Counting Rooms (CSES 1192):</b> the same count with <code>.</code> and <code>#</code> on a 1000 × 1000 map read from standard input, where reading the input fast and the depth of recursion both matter.</p>`
  ],
  explain: `<p>"First I'd confirm that only the four side neighbours count, not diagonals. Then: I scan the grid, and whenever I hit land I haven't seen, that's a new island, so I add one and sink the whole island so I never count it again. To sink it I run a breadth-first search from that cell with an ArrayDeque of row-column pairs, and I turn a cell into water at the moment I put it into the queue. That detail matters: if I marked cells only when I took them out, a cell could be added by several neighbours before its turn, and on a big all-land grid those copies multiply out of control. The invariant is that everything in the queue is land of this island and already marked, so each cell enters the queue once, and each search covers exactly one island. So it's O(m times n) time, and the grid itself is my visited set, so the extra space is just the queue. I avoid recursion because an all-land 300 by 300 grid would make it ninety thousand calls deep. I'd test a single cell, two cells touching at a corner, a ring around a lake, and an all-land grid."</p>`,
  followups: [
    { q: "What if you may not change the grid?", a: "Keep a boolean[rows][cols] visited and mark that instead of writing '0', at the same moment: when a cell is queued. It costs m·n extra bytes and leaves the input untouched." },
    { q: "What if land is added one cell at a time and you must report the count after each addition?", a: "Use union-find over the cells. A new land cell is a new set (count + 1); then union it with each land neighbour, and every union that joins two different sets lowers the count by one. That is nearly O(1) per addition, instead of a new search each time." }
  ],
  insight: {
    trigger: "Count connected regions in a grid: islands, rooms, blobs of one colour.",
    technique: "Scan every cell; at each unvisited land cell, count it and flood its whole region with BFS or DFS, marking as you go.",
    invariant: "Mark a cell when it enters the queue or stack; each cell enters once, and each search covers exactly one region.",
    trap: "Marking when polled (copies multiply), comparing a char with the int 1, reading a cell before the bounds check, diagonal neighbours, and deep recursion on a large all-land grid."
  },
  related: ["P0695", "P0733", "P0130", "CSES1192"]
};
