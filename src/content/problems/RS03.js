export default {
  id: "RS03",
  source: "Rail Saathi original",
  site: "original",
  title: "Free Seats in a Block",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["prefix-sums", "matrix"],
  module: "m05",

  statement: `<p>Rail Saathi's booking screen shows each chair-car coach as a grid of r rows with c seats in every row. <code>seats[i][j]</code> is 0 when the seat in row i, column j is free and 1 when it is occupied. Group bookings ask about blocks of seats, and for each block the screen must show how many of its seats are still free.</p>
<p>Write <code>int[] countFreeSeats(int[][] seats, int[][] queries)</code>. Each query is <code>[r1, c1, r2, c2]</code>: the block of rows r1 to r2 and columns c1 to c2, with both ends included and indices counted from 0. Return an array whose k-th entry is the number of free seats in the k-th block. The grid does not change between queries.</p>
<p><b>Input:</b> <code>seats</code>, an r × c grid of 0s and 1s, and <code>queries</code>, q blocks of four integers each.<br><b>Output:</b> q integers, one per block, in query order.</p>
<p><b>Constraints:</b> 1 ≤ r, c ≤ 500, and every row has exactly c seats · each <code>seats[i][j]</code> is 0 or 1 · 1 ≤ q ≤ 10⁵ · 0 ≤ r1 ≤ r2 &lt; r and 0 ≤ c1 ≤ c2 &lt; c.</p>`,
  examples: [
    { input: "seats = [[0,1,0],[1,0,0],[0,0,1]], queries = [[0,0,1,1],[1,1,2,2],[0,0,2,2]]", output: "[2, 3, 6]",
      explain: `<p>The first block is the top-left 2 × 2 square, where seats (0, 0) and (1, 1) are free. The second is the bottom-right 2 × 2 square, where only (2, 2) is taken, so 3 are free. The third is the whole coach: 9 seats, 3 of them occupied.</p>` },
    { input: "seats = [[0,0,1,0,0]], queries = [[0,1,0,3],[0,2,0,2]]", output: "[2, 0]",
      explain: `<p>A coach with a single row. Columns 1 to 3 hold two free seats on either side of the occupied seat 2. The block made of seat 2 alone has no free seat.</p>` }
  ],

  contract: `<p>Input: a fixed r × c grid where 0 means a free seat and 1 an occupied one, and q blocks given as inclusive, 0-based corners <code>[r1, c1, r2, c2]</code>. Output: an <code>int[]</code> of length q whose k-th entry counts the 0s inside block k. Note that the answer counts the zeros, not the values.</p>`,
  clarify: [
    { q: "Are the corners inclusive and counted from 0?", a: "Yes. A block covers rows r1 to r2 and columns c1 to c2, both ends included, and r1 ≤ r2, c1 ≤ c2 always hold." },
    { q: "Can a block be one seat, or the whole coach?", a: "Both. One seat gives 1 or 0; the whole coach gives the number of zeros in the grid." },
    { q: "Do bookings change the grid between queries?", a: "No, the grid is fixed for all q queries. That is what makes a table built once worth its cost." },
    { q: "Can a count overflow an int?", a: "No. A block holds at most 500 × 500 = 250 000 seats, and every entry of the table is at most that." }
  ],
  constraints: `<p>1 ≤ r, c ≤ 500 · cells are 0 or 1 · 1 ≤ q ≤ 10⁵ · 0 ≤ r1 ≤ r2 &lt; r · 0 ≤ c1 ≤ c2 &lt; c</p>`,
  target: `<p>Scanning each block costs up to r·c = 2.5·10⁵ steps, so 10⁵ queries could need 2.5·10¹⁰ steps: far too slow. Building a table once costs O(r·c) ≈ 2.5·10⁵ steps, and then each query is O(1), about 3.5·10⁵ steps in total. All counts stay at or below 250 000, so <code>int</code> is safe.</p>`,
  handExample: {
    input: "seats = [[0,0,1],[1,0,0]], queries = [[0,1,1,2]]",
    answer: "[3]",
    accept: ["[3]", "3"],
    explain: `<p>The block is rows 0 to 1 and columns 1 to 2: seats (0, 1), (0, 2), (1, 1) and (1, 2). Only (0, 2) is occupied, so 3 seats are free.</p>`
  },
  six: {
    contract: "For each block (r1, c1)–(r2, c2), inclusive and 0-based, return how many of its cells are 0 (free); answers in query order.",
    constraints: "r, c ≤ 500 and q ≤ 10⁵: an O(r·c) build plus O(1) per query; every count is at most 250 000, so int is enough.",
    example: "seats [[0,0,1],[1,0,0]], block (0, 1)–(1, 2) → 3.",
    brute: "Scan every seat of every block: O(q·r·c) time in the worst case, about 2.5·10¹⁰ steps, and O(1) extra space.",
    bottleneck: "Overlapping blocks recount the same seats again and again. Count the free seats of every top-left rectangle once; then any block is four lookups.",
    invariant: "free[i][j] = free seats in rows 0..i−1 and columns 0..j−1, with a zero row and column in front. It breaks if you add the shared corner back with the wrong sign or forget the +1 shift of the padded indices."
  },
  hints: {
    h1: `<p>For a single row you would keep running totals and answer a range with one subtraction. What is the grid version of "everything before this point"?</p>`,
    h2: `<p>Let <code>free[i][j]</code> be the number of free seats in the rectangle from (0, 0) to (i − 1, j − 1). Work out how to build each entry from three neighbours, and which four entries give the count of any block.</p>`,
    idea: `<p>Build <code>free[i + 1][j + 1] = (1 − seats[i][j]) + free[i][j + 1] + free[i + 1][j] − free[i][j]</code> with an extra zero row and column. Then a block's count is <code>free[r2 + 1][c2 + 1] − free[r1][c2 + 1] − free[r2 + 1][c1] + free[r1][c1]</code>.</p>`
  },
  steps: [
    { label: "Count free seats, not values", html: `<p>The grid stores 1 for an occupied seat, so summing it counts the wrong thing. Use <code>1 − seats[i][j]</code> as each cell's contribution, and the table counts free seats directly.</p>` },
    { label: "Build the padded table", html: `<p>Allocate <code>free</code> with r + 1 rows and c + 1 columns; row 0 and column 0 stay 0. In row-major order, each entry is its own cell plus the rectangle above plus the rectangle to the left, minus their overlap, which was counted twice.</p>` },
    { label: "Answer a block with four corners", html: `<p>Start from the rectangle that ends at the block's bottom-right corner (A). Remove the strip above row r1 (B) and the strip left of column c1 (C). The rectangle above and to the left of the block was removed twice, so add it back once (D): the count is A − B − C + D.</p>` },
    { label: "Return the answers in query order", html: `<p>Fill <code>answer[k]</code> for each query and return the array. The table is built once and shared by all queries.</p>` }
  ],
  correctness: `<p><b>The table.</b> Claim: after the build, <code>free[i][j]</code> is the number of free seats in rows 0..i−1 and columns 0..j−1. Row 0 and column 0 are empty rectangles, so 0 is right. For the other entries, use induction in row-major order: when <code>free[i + 1][j + 1]</code> is computed, the entries <code>free[i][j + 1]</code>, <code>free[i + 1][j]</code> and <code>free[i][j]</code> are already correct (an earlier row, or an earlier column of the same row). The rectangle up to (i, j) is the cell (i, j), plus the rectangle above it (rows 0..i−1, columns 0..j), plus the rectangle to its left (rows 0..i, columns 0..j−1). Those two rectangles overlap in rows 0..i−1, columns 0..j−1, which is <code>free[i][j]</code>, so subtracting it once counts every seat exactly once.</p>
<p><b>A query.</b> Take any seat in the rectangle up to (r2, c2). If it lies inside the block, only A counts it: +1. If it lies above row r1 but within columns c1..c2, A and B count it: +1 − 1 = 0. If it lies left of column c1 but within rows r1..r2, A and C count it: 0. If it lies above and to the left, all four count it: +1 − 1 − 1 + 1 = 0. So A − B − C + D counts exactly the free seats of the block.</p>
<p><b>The loop.</b> Each iteration fills <code>answer[k]</code> with block k's count and changes nothing else, so after the last iteration every entry is correct.</p>`,
  complexity: `<p><b>Time:</b> the build visits each of the r·c cells once with a constant amount of work, O(r·c) ≤ 2.5·10⁵ steps. Each query reads four entries of <code>free</code> (each read of <code>free[x][y]</code> is two array dereferences, because an <code>int[][]</code> is an array of row arrays), so q queries cost O(q). Total O(r·c + q).</p>
<p><b>Space:</b> the table holds (r + 1)(c + 1) ≤ 251 001 ints, about 1 MB, plus the q answers. The input grid is not changed.</p>`,
  traceNote: `<p>Each row is one query on the 3 × 3 example. A is the rectangle up to the block's bottom-right corner, B and C are the strips above and to the left, and D is their overlap. In the first and third rows B, C and D are all 0, because a block that starts at (0, 0) needs nothing removed. The second row is the one where the corner D is added back.</p>`,
  wrong: [
    {
      id: "w1", label: "Subtracting the corner instead of adding it back", defect: "invariant",
      find: "+ free[r1][c1];", replace: "- free[r1][c1];",
      why: `<p>The rectangle above and to the left of the block is inside both B and C, so it has been removed twice. Subtracting D a third time undercounts; the error only shows when the block starts below row 0 and right of column 0, because otherwise D is 0.</p>`,
      test: { a: [[[0, 0], [0, 0]], [[1, 1, 1, 1]]], e: [1] }, stress: true
    },
    {
      id: "w2", label: "Counting occupied seats", defect: "contract",
      find: "(1 - seats[i][j])", replace: "seats[i][j]",
      why: `<p>Summing the grid counts the 1s, which are the occupied seats. The contract asks for free seats, which are the 0s, so each cell must contribute <code>1 − seats[i][j]</code> (or the answer must be the block's area minus the occupied count).</p>`,
      test: { a: [[[1]], [[0, 0, 0, 0]]], e: [0] }
    },
    {
      id: "w3", label: "Forgetting the shift of the padded table", defect: "off-by-one",
      find: "answer[k] = free[r2 + 1][c2 + 1] - free[r1][c2 + 1] - free[r2 + 1][c1] + free[r1][c1];",
      replace: "answer[k] = free[r2][c2] - free[r1][c2] - free[r2][c1] + free[r1][c1];",
      why: `<p>With the extra zero row and column, <code>free[i][j]</code> covers rows <i>before</i> i and columns <i>before</i> j. The block's own last row and column are therefore at index r2 + 1 and c2 + 1. Without the shift the block loses its last row and its last column.</p>`,
      test: { a: [[[0]], [[0, 0, 0, 0]]], e: [1] }
    },
    {
      id: "w4", label: "Scanning every block", defect: "too-slow",
      code: "class Solution {\n    public int[] countFreeSeats(int[][] seats, int[][] queries) {\n        int[] answer = new int[queries.length];\n        for (int k = 0; k < queries.length; k++) {\n            int[] q = queries[k];\n            for (int i = q[0]; i <= q[2]; i++)\n                for (int j = q[1]; j <= q[3]; j++)\n                    if (seats[i][j] == 0) answer[k]++;\n        }\n        return answer;\n    }\n}\n",
      why: `<p>Correct, but each query costs the area of its block. With 10⁵ blocks that each cover most of a 500 × 500 coach, that is about 2·10¹⁰ cell visits.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Range Sum Query 2D - Immutable (LeetCode 304):</b> the same table inside a class. The constructor builds it and <code>sumRegion</code> answers with the same four corners.</p>`,
    `<p><b>Best block of a fixed size:</b> to find the h × w block with the most free seats (a family of h·w passengers who want to sit together), slide the block over every position and read each count in O(1): O(r·c) in total.</p>`,
    `<p><b>Seats that change:</b> if bookings and cancellations arrive between queries, rebuilding costs O(r·c) per change. A 2-D Fenwick tree handles both an update and a block count in O(log r · log c).</p>`,
    `<p><b>Whole rows only:</b> if every block spans all columns, a 1-D prefix array over the free count of each row is enough.</p>`
  ],
  explain: `<p>"I started with the sizes: up to 500 by 500 seats and 10⁵ queries. Scanning each block could be 2.5 times 10¹⁰ steps, so I need constant time per query. I build a two-dimensional prefix table of free seats, with an extra row and column of zeros so that blocks touching the edge need no special case. Each cell contributes one minus its value, because a zero means free. An entry is its own cell plus the rectangle above plus the rectangle to the left, minus the overlap I counted twice. A block is then the big rectangle up to its bottom-right corner, minus the strip above, minus the strip to the left, plus the top-left corner that I removed twice. The build is O(r times c), each query is O(1), and the largest count, 250 000, fits in an int. I'd test a single seat, the whole coach, a block in the last row and column, and a block that starts away from row zero and column zero, because that is the only case where the corner term matters."</p>`,
  followups: [
    { q: "What if seats are booked or cancelled between queries?", a: "A static table would need rebuilding after each change. A 2-D Fenwick tree (or a segment tree of Fenwick trees) supports both a single-seat update and a block count in O(log r · log c)." },
    { q: "What if the coach were huge but only a few seats were occupied?", a: "Count occupied seats instead and answer area minus that count. Keep each row's occupied columns in a sorted list and binary-search the block's column range in every row: O(rows in the block · log c) per query with memory proportional to the occupied seats." }
  ],
  insight: {
    trigger: "Many rectangle-count or rectangle-sum queries on a grid that does not change.",
    technique: "A 2-D prefix table with a zero row and column, built and queried by inclusion–exclusion.",
    invariant: "free[i][j] counts the free seats strictly above row i and strictly left of column j.",
    trap: "Adding the shared corner back with the wrong sign, mixing padded and unpadded indices, and summing the 1s when the question asks for the 0s."
  },
  related: ["P0304", "P0560", "P0054"]
};
