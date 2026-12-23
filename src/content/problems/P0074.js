export default {
  id: "P0074",
  source: "LeetCode 74",
  site: "leetcode",
  num: 74,
  title: "Search a 2D Matrix",
  url: "https://leetcode.com/problems/search-a-2d-matrix/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["binary-search", "matrix"],
  module: "m08",

  contract: `<p>You get an m × n integer matrix in which every row is sorted in non-decreasing order and every row starts with a value larger than the last value of the row above. Return <code>true</code> if <code>target</code> occurs anywhere in the matrix, <code>false</code> otherwise, in O(log(m·n)) time.</p>`,
  clarify: [
    { q: "Is each row's first value strictly larger than the previous row's last value?", a: "Yes. That is what makes the whole matrix, read row by row, one sorted sequence. (LeetCode 240 drops this rule, and then the staircase search is needed.)" },
    { q: "Can the matrix be a single row or a single column?", a: "Yes, m and n can each be 1. Code that mixes up the row count and the column count often fails exactly there." },
    { q: "Do I return the position?", a: "No, only whether the target occurs." },
    { q: "Can m · n overflow?", a: "No: at most 100 × 100 = 10⁴ cells." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 100 · −10⁴ ≤ <code>matrix[i][j]</code>, <code>target</code> ≤ 10⁴ · rows sorted, each row starting above the previous row's end · O(log(m·n)) required.</p>`,
  target: `<p>At most 10⁴ cells, so even a full scan is fast; the contract asks for O(log(m·n)), about 14 probes. The matrix is one sorted array of length m·n stored in rows, so the 704 template applies once we can turn a flat index into a cell: index i is row i / n, column i % n.</p>`,
  handExample: {
    input: "matrix = [[2, 4, 8], [11, 15, 19]], target = 11",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>Read row by row, the values are 2, 4, 8, 11, 15, 19 at flat indices 0 to 5. The first index with a value at least 11 is 3, which is row 3 / 3 = 1, column 3 % 3 = 0, and it holds 11.</p>`
  },
  six: {
    contract: "Report whether target occurs in a matrix whose rows, read in order, form one sorted sequence; O(log(m·n)).",
    constraints: "m, n ≤ 100, values within ±10⁴: at most 10⁴ cells and about 14 probes.",
    example: "[[2, 4, 8], [11, 15, 19]], target 11 → true (flat index 3 = row 1, column 0).",
    brute: "Check every cell: O(m·n) time, O(1) space.",
    bottleneck: "The scan ignores that the cells, in reading order, are sorted. Treating the matrix as a flat sorted array lets one binary search discard half of the cells per probe.",
    invariant: "Every flat index below lo holds a value smaller than target, every index from hi on holds a value at least target. It breaks if the index is converted with the row count instead of the column count."
  },
  hints: {
    h1: `<p>Write the values out in reading order, row after row. What do you notice about that sequence?</p>`,
    h2: `<p>It is sorted, with m·n values. If you binary search over flat positions 0 … m·n − 1, how do you find the cell for position i without building the array?</p>`,
    idea: `<p>Run the lower-bound template over <code>[0, m·n)</code>, reading position i as <code>matrix[i / n][i % n]</code>, where n is the number of columns. At the end, check that <code>lo &lt; m·n</code> and that the cell at <code>lo</code> holds the target.</p>`
  },
  steps: [
    { label: "See one sorted array", html: `<p>Rows are sorted and each row begins above the previous one's end, so the cells in reading order form a non-decreasing sequence of length <code>rows * cols</code>.</p>` },
    { label: "Map a flat index to a cell", html: `<p>Position i lies in row <code>i / cols</code> and column <code>i % cols</code>, because each full row holds <code>cols</code> values. Divide by the number of columns, not the number of rows.</p>` },
    { label: "Run the lower-bound search", html: `<p><code>lo = 0, hi = rows * cols</code>; while <code>lo &lt; hi</code>, read the cell at <code>mid</code>; if it is at least the target, <code>hi = mid</code>, else <code>lo = mid + 1</code>.</p>` },
    { label: "Check the landing cell", html: `<p>If <code>lo == rows * cols</code>, every value is smaller. Otherwise the target occurs exactly when the cell at <code>lo</code> holds it.</p>` }
  ],
  correctness: `<p><b>The flat sequence is sorted.</b> Let f(i) = matrix[i / cols][i % cols] for 0 ≤ i &lt; rows·cols. Consecutive indices are either neighbours in one row (sorted) or the last cell of a row followed by the first cell of the next row (strictly larger by the second rule). So f is non-decreasing, and the map from i to (i / cols, i % cols) visits every cell exactly once, because 0 ≤ i % cols &lt; cols and i / cols &lt; rows.</p>
<p><b>The search.</b> This is the lower-bound search of 704 on f. Invariant: f(i) &lt; target for all i &lt; lo and f(i) ≥ target for all i ≥ hi. It holds at the start (nothing to check), each branch keeps it because f is non-decreasing, and lo ≤ mid &lt; hi shrinks the range. At the end lo is the first flat index with f(lo) ≥ target, or rows·cols if there is none. The target occurs somewhere exactly when it occurs at that first index, which the final line checks after making sure the index is inside the matrix.</p>`,
  complexity: `<p><b>Time.</b> ⌊log₂(m·n)⌋ + 1 iterations, at most 14 for 10⁴ cells, each with one division, one remainder and one array access: O(log(m·n)). Searching the rows first and then one row costs O(log m + log n), the same bound.</p>
<p><b>Space.</b> O(1). The flat array is never built; the index arithmetic stands in for it.</p>`,
  traceNote: `<p>The <code>cell</code> column shows where each flat index lands: flat index 6 is row 1, column 2, and index 3 is the last cell of row 0. The search never needs to know where one row ends and the next begins.</p>`,
  wrong: [
    {
      id: "w1", label: "Dividing by the number of rows", defect: "off-by-one",
      find: "int value = matrix[mid / cols][mid % cols];",
      replace: "int value = matrix[mid / rows][mid % rows];",
      why: `<p>A flat index advances by one full row every <code>cols</code> positions, so the row is <code>mid / cols</code>. With <code>rows</code> the mapping is right only for square matrices. For a single row of two values, flat index 1 becomes row 1, which does not exist, and the code throws.</p>`,
      test: { a: [[[1, 3]], 3], e: true }
    },
    {
      id: "w2", label: "Choosing the row by the wrong boundary", defect: "invariant",
      code: "class Solution {\n    public boolean searchMatrix(int[][] matrix, int target) {\n        int rows = matrix.length, cols = matrix[0].length;\n        int lo = 0, hi = rows - 1;\n        while (lo < hi) {                              // the first row whose first value is >= target\n            int mid = lo + (hi - lo) / 2;\n            if (matrix[mid][0] >= target) hi = mid;\n            else lo = mid + 1;\n        }\n        int[] row = matrix[lo];\n        int left = 0, right = cols;\n        while (left < right) {                         // the usual lower bound inside that row\n            int mid = left + (right - left) / 2;\n            if (row[mid] >= target) right = mid;\n            else left = mid + 1;\n        }\n        return left < cols && row[left] == target;\n    }\n}\n",
      why: `<p>Searching the rows first is a fine plan, but the row that can hold the target is the <i>last</i> row whose first value is at most the target. The first row whose first value is at least the target is usually the row after it. For [[1, 3], [5, 7]] and target 3 the code searches [5, 7]. Say what the row search's boundary means before choosing <code>&gt;=</code> or <code>&lt;=</code>.</p>`,
      test: { a: [[[1, 3], [5, 7]], 3], e: true }
    },
    {
      id: "w3", label: "Reading the landing cell without a bounds check", defect: "edge-case",
      find: "return lo < rows * cols && matrix[lo / cols][lo % cols] == target;",
      replace: "return matrix[lo / cols][lo % cols] == target;",
      why: `<p>When the target is larger than every value, the search ends at <code>lo = rows * cols</code>, one past the last cell, which maps to row <code>rows</code>. Reading it throws. The result "past the end" is legal and must be checked first.</p>`,
      test: { a: [[[1, 3]], 5], e: false }, stress: true
    }
  ],
  variations: [
    `<p><b>Two searches:</b> find the last row whose first value is at most the target, then search inside that row. Same O(log m + log n) cost; more boundaries to get right.</p>`,
    `<p><b>Search a 2D Matrix II (LeetCode 240):</b> rows and columns are sorted, but rows overlap, so the matrix is not one sorted sequence. Start at the top-right corner and step left or down: O(m + n).</p>`,
    `<p><b>Kth Smallest Element in a Sorted Matrix (LeetCode 378):</b> binary search on the value instead of the index, counting the cells at or below a guess with the staircase walk in O(m + n).</p>`
  ],
  explain: `<p>"Because each row is sorted and starts above the end of the previous row, reading the matrix row by row gives one sorted sequence of m times n values. So I binary search over flat positions from zero to m times n, and I never build the array: position i is row i divided by the number of columns and column i mod the number of columns. I use the same lower-bound template as for a normal array, with the invariant that everything before lo is smaller than the target and everything from hi on is at least the target. When the loop ends, I check that lo is inside the matrix and that its cell holds the target. That's O(log of m times n) time and O(1) space. I'd test a single row, a single column, a target bigger than everything, and the first cell of the second row."</p>`,
  followups: [
    { q: "What if the rows overlap, so only rows and columns are sorted separately?", a: "Then the flat sequence is not sorted. Start at the top-right cell: if it is larger than the target, move left; if smaller, move down. Each step discards a row or a column, O(m + n)." },
    { q: "Why divide by the number of columns?", a: "Each row holds cols values, so flat position i has passed i / cols complete rows and sits i % cols cells into the next one." }
  ],
  insight: {
    trigger: "A matrix (or any 2-D layout) whose cells, read in some order, form one sorted sequence.",
    technique: "Binary search over flat indices, converting index i to the cell (i / cols, i % cols).",
    invariant: "Flat indices below lo hold values below the target; from hi on, values at least the target.",
    trap: "Dividing by the row count instead of the column count, and reading the cell at lo = m·n."
  },
  related: ["P0704", "P0033", "P0034"]
};
