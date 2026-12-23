export default {
  id: "P0054",
  source: "LeetCode 54",
  site: "leetcode",
  num: 54,
  title: "Spiral Matrix",
  url: "https://leetcode.com/problems/spiral-matrix/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["matrix", "simulation"],
  module: "m05",

  contract: `<p>Given an m × n matrix of integers, return all of its elements in clockwise spiral order: along the top row from left to right, down the right column, along the bottom row from right to left, up the left column, then the same for the part inside, until every element has been listed exactly once.</p>`,
  clarify: [
    { q: "Which way does the spiral turn?", a: "Clockwise, starting at the top-left corner and moving right along the top row." },
    { q: "Can the matrix be a single row or a single column?", a: "Yes. The spiral is then just that row or column, and these thin shapes are exactly where careless code lists elements twice." },
    { q: "Is the matrix always rectangular and non-empty?", a: "Yes. Every row has the same length n, and m, n ≥ 1, so matrix[0] always exists." },
    { q: "May I change the matrix to mark visited cells?", a: "There is no need: four boundaries describe the part not yet listed, so the matrix is only read." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 10 · −100 ≤ <code>matrix[i][j]</code> ≤ 100</p>`,
  target: `<p>At most 100 elements, so time is never the problem: every element is visited once, O(m·n). The difficulty is index arithmetic: which loop owns which row or column, and when a side no longer exists.</p>`,
  handExample: {
    input: "matrix = [[1, 2], [3, 4], [5, 6]]",
    answer: "[1, 2, 4, 6, 5, 3]",
    accept: ["[1, 2, 4, 6, 5, 3]", "1, 2, 4, 6, 5, 3", "1 2 4 6 5 3"],
    explain: `<p>Top row 1, 2; right column 4, 6; bottom row backwards 5; left column upwards 3. The middle element 3 is reached last, going up.</p>`
  },
  six: {
    contract: "List every element of an m × n matrix once, clockwise from the top-left corner, ring by ring.",
    constraints: "m, n ≤ 10: time is trivial; correctness on thin and non-square matrices is the difficulty.",
    example: "[[1, 2], [3, 4], [5, 6]] → [1, 2, 4, 6, 5, 3].",
    brute: "Simulate a walker with a visited matrix: go straight, and turn right at the border or at a visited cell. O(m·n) time and O(m·n) extra space.",
    bottleneck: "The visited marks only tell the walker where the unlisted rectangle ends. Four boundaries (top, bottom, left, right) carry the same information in O(1) space.",
    invariant: "The unlisted elements are exactly rows top..bottom and columns left..right. After the top row and the right column the rectangle may be empty, so the bottom row and the left column must be checked first."
  },
  hints: {
    h1: `<p>After you walk the outer ring, what is left? How could you describe it with a few numbers?</p>`,
    h2: `<p>What is left is always a rectangle: rows <code>top..bottom</code> and columns <code>left..right</code>. Each side you walk moves one boundary inwards. What goes wrong when the rectangle is only one row or one column thick?</p>`,
    idea: `<p>Loop while <code>top ≤ bottom</code> and <code>left ≤ right</code>: walk the top row, then <code>top++</code>; the right column, then <code>right--</code>; if <code>top ≤ bottom</code>, the bottom row backwards, then <code>bottom--</code>; if <code>left ≤ right</code>, the left column upwards, then <code>left++</code>.</p>`
  },
  steps: [
    { label: "Describe what is left", html: `<p>Four boundaries, <code>top = 0</code>, <code>bottom = m − 1</code>, <code>left = 0</code>, <code>right = n − 1</code>, mark the rectangle of elements not yet listed. The number of rows is <code>matrix.length</code>; the number of columns is <code>matrix[0].length</code>.</p>` },
    { label: "Walk the top row and the right column", html: `<p>List <code>matrix[top][left..right]</code>, then <code>top++</code>; list <code>matrix[top..bottom][right]</code>, then <code>right--</code>. Each walk owns a whole side, corners included, so no corner is listed twice.</p>` },
    { label: "Walk the other two sides only if they exist", html: `<p>If <code>top ≤ bottom</code>, list <code>matrix[bottom][right..left]</code> backwards, then <code>bottom--</code>. If <code>left ≤ right</code>, list <code>matrix[bottom..top][left]</code> upwards, then <code>left++</code>.</p>` },
    { label: "Repeat until nothing is left", html: `<p>The loop condition <code>top ≤ bottom &amp;&amp; left ≤ right</code> fails exactly when the rectangle is empty, that is, when every element has been listed.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the start of each round, <code>order</code> holds, in spiral order, every element outside rows top..bottom × columns left..right, and none inside that rectangle.</p>
<p><b>Initialisation.</b> The rectangle is the whole matrix and <code>order</code> is empty.</p>
<p><b>Maintenance.</b> Each walk lists one side of the current rectangle in clockwise order and then moves that boundary inwards, so the side it listed is no longer inside. The top row is non-empty because the loop condition holds. The right column may be empty (when the top row was the last row), and then its loop simply does nothing. The bottom row is walked only if <code>top ≤ bottom</code>, so it is never the row the top walk already took; the left column is walked only if <code>left ≤ right</code>, so it is never the column the right walk already took. Every element of the ring is therefore listed once, in clockwise order.</p>
<p><b>Termination.</b> Each round lists the non-empty top row and moves <code>top</code> down, so the rectangle shrinks. When it is empty the loop stops, and by the invariant every element has been listed exactly once, in spiral order.</p>`,
  complexity: `<p><b>Time.</b> Every element is added once, each <code>ArrayList.add</code> is O(1) amortised, and each round does O(1) extra work: O(m·n), at most 100 steps here.</p>
<p><b>Space.</b> O(1) extra besides the output list of m·n elements. The walker with a visited matrix needs O(m·n) extra for the marks.</p>`,
  traceNote: `<p>Each row is one side of a ring, with the boundaries after they moved. In the second ring only one column is left: the top-row walk takes 5, the right-column walk takes 8, the bottom-row walk finds an empty range, and the check skips the left column, which no longer exists.</p>`,
  wrong: [
    {
      id: "w1", label: "No check before the bottom row", defect: "edge-case",
      find: "            if (top <= bottom) {                                                  // a bottom row is still left\n                for (int c = right; c >= left; c--) order.add(matrix[bottom][c]); // bottom row, right to left\n                bottom--;\n            }",
      replace: "            for (int c = right; c >= left; c--) order.add(matrix[bottom][c]);     // runs even when no row is left\n            bottom--;",
      why: `<p>On a single row, the top walk takes the whole row and moves <code>top</code> past <code>bottom</code>, so no bottom row is left. Without the check, the bottom walk reads that same row again backwards: <code>[[1, 2, 3]]</code> gives <code>[1, 2, 3, 2, 1]</code>. After every move of a boundary, ask whether the rectangle is still non-empty.</p>`,
      test: { a: [[[1, 2, 3]]], e: [1, 2, 3] }, stress: true
    },
    {
      id: "w2", label: "Using the number of rows for the columns", defect: "off-by-one",
      find: "int top = 0, bottom = matrix.length - 1, left = 0, right = matrix[0].length - 1;",
      replace: "int top = 0, bottom = matrix.length - 1, left = 0, right = matrix.length - 1;   // the row count used for the columns",
      why: `<p><code>matrix.length</code> is the number of rows; the number of columns is <code>matrix[0].length</code>. With the row count as the last column, a 2 × 3 matrix loses its last column, and a matrix with more rows than columns reads past the end of a row. Square test matrices hide this bug, so always test a non-square one.</p>`,
      test: { a: [[[1, 2, 3], [4, 5, 6]]], e: [1, 2, 3, 6, 5, 4] }
    },
    {
      id: "w3", label: "A walker that turns only at the border", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    public List<Integer> spiralOrder(int[][] matrix) {\n        int m = matrix.length, n = matrix[0].length;\n        int[][] dirs = {{0, 1}, {1, 0}, {0, -1}, {-1, 0}};    // right, down, left, up\n        List<Integer> order = new ArrayList<>();\n        int r = 0, c = 0, d = 0;\n        for (int k = 0; k < m * n; k++) {\n            order.add(matrix[r][c]);\n            int nr = r + dirs[d][0], nc = c + dirs[d][1];\n            if (nr < 0 || nr >= m || nc < 0 || nc >= n) {     // turns only at the border\n                d = (d + 1) % 4;\n                nr = r + dirs[d][0];\n                nc = c + dirs[d][1];\n            }\n            r = nr;\n            c = nc;\n        }\n        return order;\n    }\n}\n",
      why: `<p>The walker must also turn when the next cell has already been listed. After the outer ring of a 3 × 3 matrix it is at the middle of the left column, moving up; the next cell is the top-left corner, which is inside the grid, so it walks into it again instead of turning towards the centre. Keep a visited matrix and turn when the next cell is outside the grid <i>or</i> visited, or use the four boundaries.</p>`,
      test: { a: [[[9, 8, 7], [6, 5, 4], [3, 2, 1]]], e: [9, 8, 7, 4, 1, 2, 3, 6, 5] }
    }
  ],
  variations: [
    `<p><b>Spiral Matrix II (LeetCode 59):</b> the same four boundaries, writing 1, 2, …, n² into an n × n matrix instead of reading.</p>`,
    `<p><b>Spiral Matrix III (LeetCode 885):</b> a spiral that starts inside the grid and may leave it. Walk straight runs of lengths 1, 1, 2, 2, 3, 3, … and record only the cells that are inside.</p>`,
    `<p><b>Rotate Image (LeetCode 48):</b> the same ring structure; rotate each ring in place by cycling four elements at a time.</p>`,
    `<p><b>Diagonal Traverse (LeetCode 498):</b> another index-arithmetic walk, using the fact that the cells of one diagonal share r + c.</p>`
  ],
  explain: `<p>"Time isn't the issue with at most a hundred elements; getting the indices right is. I keep four boundaries, top, bottom, left and right, and the invariant is that the elements not yet listed are exactly the rectangle between them. Each round walks the top row and moves top down, walks the right column and moves right in, and then, only if a row and a column are still left, walks the bottom row backwards and the left column upwards. Those two checks are what stop a single row or a single column from being listed twice. The rows come from matrix dot length and the columns from the length of matrix zero. Every element is listed once, so it's O(m times n) time and O(1) extra space besides the output. I'd test one element, a single row, a single column, a two by two, and a non-square matrix."</p>`,
  followups: [
    { q: "How would you do it without the four boundaries?", a: "Simulate a walker with a direction array and a visited matrix: move straight and turn clockwise when the next cell is outside the grid or already visited. It is O(m·n) time but needs O(m·n) extra space, and the turn must check visited cells as well as the border." },
    { q: "How would you list the spiral counter-clockwise?", a: "Walk the left column down first, then the bottom row to the right, the right column up and the top row to the left, with the same two existence checks before the third and fourth sides." }
  ],
  insight: {
    trigger: "Traverse or fill a matrix ring by ring (spiral order, rotating layers).",
    technique: "Four boundaries that move inwards after each side is walked.",
    invariant: "The unlisted elements are exactly rows top..bottom × columns left..right.",
    trap: "Walking the bottom row or left column after the rectangle became empty (repeats on thin matrices), and using the row count for the columns."
  },
  related: ["RS03", "P0200", "P0994"]
};
