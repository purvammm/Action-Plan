export default {
  id: "P0051",
  source: "LeetCode 51",
  site: "leetcode",
  num: 51,
  title: "N-Queens",
  url: "https://leetcode.com/problems/n-queens/",
  difficulty: "Hard",
  tier: 1,
  minutes: 40,
  patterns: ["backtracking"],
  module: "m17",

  contract: `<p>Place n queens on an n × n chessboard so that no two attack each other: no two share a row, a column or a diagonal. Return every such placement. Each placement is a board written as n strings, from the top row down, with <code>'Q'</code> for a queen and <code>'.'</code> for an empty square. The boards may come in any order; the rows inside a board are in order.</p>`,
  clarify: [
    { q: "When do two queens attack each other?", a: "When they share a row, a column or either diagonal, at any distance. Pieces in between do not matter, because there are none: the board holds only queens." },
    { q: "How is a board written?", a: "As n strings of length n, the first string for the top row, with 'Q' where a queen stands and '.' elsewhere." },
    { q: "Can there be no solution?", a: "Yes. For n = 2 and n = 3 no placement works, so the answer is an empty list." },
    { q: "Does the order of the boards matter?", a: "No. Any order of boards is accepted, but each board's rows must be in order from top to bottom." },
    { q: "How large can n be?", a: "1 ≤ n ≤ 9. For n = 9 there are 352 solutions." }
  ],
  constraints: `<p>1 ≤ n ≤ 9</p>`,
  target: `<p>Every row holds exactly one queen, so a placement is a choice of one column per row: nⁿ = 387 420 489 choices for n = 9. Building them all and checking each full board takes seconds. Requiring different columns leaves n! = 362 880 orderings. Checking every queen against the earlier ones at the moment it is placed cuts the search much further: for n = 9 it makes 8 394 calls in total to find all 352 boards.</p>`,
  handExample: {
    input: "n = 4. Write each solution as the queens' columns from the top row down, counting columns from 0.",
    answer: "[1, 3, 0, 2] and [2, 0, 3, 1]",
    accept: ["[1, 3, 0, 2] and [2, 0, 3, 1]", "[1, 3, 0, 2], [2, 0, 3, 1]", "1302, 2031", "1 3 0 2, 2 0 3 1"],
    explain: `<p>A queen in a corner of the top row fails: with column 0, the second row allows only columns 2 and 3, and both lead to a row with no safe square. Column 1 works: then row 1 must use column 3, row 2 column 0 and row 3 column 2. Column 2 is the mirror image, [2, 0, 3, 1], and column 3 is the mirror of column 0, so it fails too.</p>`
  },
  six: {
    contract: "All placements of n mutually non-attacking queens on an n × n board, each written as n strings; boards in any order.",
    constraints: "n ≤ 9, at most 352 solutions; nⁿ full placements are far too many, so prune as each queen is placed.",
    example: "n = 4 → columns [1, 3, 0, 2] and [2, 0, 3, 1]; n = 2 and n = 3 → no board.",
    brute: "Give every row any column (nⁿ boards, 3.9·10⁸ for n = 9) and check each full board for attacks.",
    bottleneck: "Most boards already contain an attack among their first two or three queens, yet the brute force builds all of their completions. Checking each new queen against columns and both diagonals in O(1) cuts those subtrees off at their root.",
    invariant: "Rows 0..row−1 hold queens that do not attack each other, and cols, diag (r + c) and anti (r − c + n − 1) mark exactly the lines they occupy. It breaks if one family of diagonals is not checked, or if the marks are not cleared on the way back."
  },
  hints: {
    h1: `<p>Every row must hold exactly one queen. If you place the queens row by row, what must you know about the queens already placed to decide whether a square of the next row is safe?</p>`,
    h2: `<p>Only three kinds of lines matter: columns, diagonals that go down to the right (squares with equal r − c) and diagonals that go down to the left (equal r + c). Keep one boolean array per kind, indexed so that every line has its own slot. Which indexes range over 0 to 2n − 2?</p>`,
    idea: `<p><code>backtrack(row)</code>: if row equals n, build the board from the stored columns and record it. Otherwise, for each column c, skip it if <code>cols[c]</code>, <code>diag[row + c]</code> or <code>anti[row − c + n − 1]</code> is set; else set all three, store c for this row, call <code>backtrack(row + 1)</code>, and clear the three marks.</p>`
  },
  steps: [
    { label: "Place one queen per row", html: `<p>Two queens in one row always attack each other, so each row gets exactly one, and the search decides the rows in order. A placement is then the column of each row, kept in <code>queenCol</code>.</p>` },
    { label: "Give every line an index", html: `<p>A column is its index c. On a diagonal going down to the left, r + c is constant, from 0 to 2n − 2. On a diagonal going down to the right, r − c is constant, from −(n − 1) to n − 1; adding n − 1 moves it into 0 to 2n − 2, so it can index an array.</p>` },
    { label: "Prune while placing", html: `<p>Before placing a queen at (row, c), test three booleans. If any is set, an earlier queen attacks the square, and nothing below this choice can be a solution, so skip it. Each test is O(1), with no scan over the earlier queens.</p>` },
    { label: "Choose, explore, un-choose", html: `<p>Set the three marks and record the column (choose), solve the next row (explore), then clear the three marks (un-choose). <code>queenCol[row]</code> does not need clearing: the next choice overwrites it, and rows below the current one are never read.</p>` },
    { label: "Build boards only for solutions", html: `<p>When all n rows hold a queen, turn the columns into n strings and record them. Building strings only at the leaves keeps the inner calls cheap.</p>` }
  ],
  correctness: `<p><b>The three tests detect every attack.</b> Queens at (r₁, c₁) and (r₂, c₂) attack each other exactly when r₁ = r₂, c₁ = c₂, r₁ + c₁ = r₂ + c₂ or r₁ − c₁ = r₂ − c₂. Rows never clash because each row gets one queen, and the three arrays record the other three quantities for every placed queen.</p>
<p><b>Invariant.</b> When <code>backtrack(row)</code> starts, rows 0 to row − 1 hold queens that do not attack each other, and the arrays mark exactly their columns and diagonals. A queen is placed only on a square that no marked line covers, so it attacks none of the earlier queens; clearing its marks after the recursive call restores the arrays for the next column.</p>
<p><b>Only solutions are recorded.</b> At row = n, all n queens are pairwise non-attacking by the invariant.</p>
<p><b>Every solution is recorded once.</b> A solution is a sequence of columns c₀, …, c<sub>n−1</sub> in which every prefix is non-attacking, so each of its queens passes the tests when the search tries it, and the search follows the path to it. Different solutions differ in some row, which is a different branch, so each is built by exactly one path.</p>`,
  complexity: `<p><b>Time:</b> the calls are the non-attacking placements of the first k rows, for k from 0 to n, and each tries n columns in O(1). There are at most n! of them at the bottom level, but pruning keeps the count far lower: measured on this code, n = 8 makes 2 057 calls and n = 9 makes 8 394. Building a board costs O(n²), done once per solution. So the time is O(n · calls + n² · solutions), with calls ≤ n·n!.</p>
<p><b>Space:</b> three boolean arrays of n and 2n − 1 entries, the column array, and a recursion n + 1 calls deep: O(n) beyond the output, which holds n² characters per board.</p>`,
  traceNote: `<p>One row per call, with the safe columns of its row. A queen in column 0 leaves columns 2 and 3 for the second row, and both lead to rows with no safe column: dead ends. With the first queen in column 1, every row has exactly one safe column, and the first board, [1, 3, 0, 2], is reached without a single dead end. The search makes 17 calls for n = 4, against 4⁴ = 256 full boards for generate and test.</p>`,
  wrong: [
    {
      id: "w1", label: "Checking only one family of diagonals", defect: "invariant",
      find: "            if (cols[c] || diag[row + c] || anti[row - c + n - 1]) continue;   // attacked: prune here",
      replace: "            if (cols[c] || diag[row + c]) continue;                             // one diagonal direction only",
      why: `<p>Queens also attack along the diagonals that go down to the right, where r − c is constant. Without that test, two queens on such a diagonal are accepted: for n = 2 this version returns the board <code>["Q.", ".Q"]</code>, in which the two queens attack each other, although n = 2 has no solution.</p>`,
      test: { a: [2], e: [] }, stress: true
    },
    {
      id: "w2", label: "Not clearing the marks after a choice", defect: "state-leak",
      find: "            cols[c] = diag[row + c] = anti[row - c + n - 1] = false;            // un-choose\n",
      replace: "",
      why: `<p>A queen that has been taken back off the board still blocks its column and both diagonals for the rest of the search. After the first branch fails, the next ones see attacks from queens that are no longer there. For n = 4, the first choice, column 0, is a dead end whose marks stay behind, and both real solutions are blocked: this version returns no board at all.</p>`,
      test: { a: [4], e: [[".Q..", "...Q", "Q...", "..Q."], ["..Q.", "Q...", "...Q", ".Q.."]] }
    },
    {
      id: "w3", label: "Checking only complete boards", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<String>> solveNQueens(int n) {\n        List<List<String>> result = new ArrayList<>();\n        place(0, new int[n], result);\n        return result;\n    }\n\n    // Every row may take any column; a board is checked only when it is full.\n    private void place(int row, int[] queenCol, List<List<String>> result) {\n        int n = queenCol.length;\n        if (row == n) {\n            if (valid(queenCol)) result.add(board(queenCol));\n            return;\n        }\n        for (int c = 0; c < n; c++) {\n            queenCol[row] = c;\n            place(row + 1, queenCol, result);\n        }\n    }\n\n    private boolean valid(int[] q) {\n        for (int i = 0; i < q.length; i++)\n            for (int j = i + 1; j < q.length; j++)\n                if (q[i] == q[j] || Math.abs(q[i] - q[j]) == j - i) return false;\n        return true;\n    }\n\n    private List<String> board(int[] q) {\n        List<String> rows = new ArrayList<>();\n        for (int c : q) {\n            char[] line = new char[q.length];\n            Arrays.fill(line, '.');\n            line[c] = 'Q';\n            rows.add(new String(line));\n        }\n        return rows;\n    }\n}\n",
      why: `<p>This finds the right boards, but it builds all nⁿ of them: 387 420 489 for n = 9, almost all of which have an attack among their first queens. The pruned search tests each queen when it is placed and makes 8 394 calls for the same 352 answers. Generate and test is fine for tiny n; pruning is what makes constraint search practical.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>N-Queens II (LeetCode 52):</b> count the solutions instead of listing them. The same search with a counter at the leaves, and no boards to build.</p>`,
    `<p><b>Bitmasks:</b> keep the three sets as <code>int</code> masks. The safe columns of a row are <code>~(cols | diag | anti) &amp; ((1 &lt;&lt; n) − 1)</code>, the lowest one is <code>free &amp; −free</code>, and moving to the next row shifts the two diagonal masks by one place in opposite directions. Same tree, a few machine instructions per step.</p>`,
    `<p><b>Sudoku Solver (LeetCode 37):</b> the same constraint search with boolean arrays for rows, columns and 3 × 3 boxes. Choosing the empty cell with the fewest legal digits first prunes much harder than going in reading order.</p>`,
    `<p><b>Using symmetry:</b> the mirror image of a solution is a solution, so a counting search can try only the left half of the first row and double the count, treating the middle column separately when n is odd.</p>`
  ],
  explain: `<p>"Each row must hold exactly one queen, so I place queens row by row and decide a column for each row. A square is safe when no earlier queen shares its column or either diagonal. I keep three boolean arrays: columns, the diagonals where row plus column is constant, and the diagonals where row minus column is constant, shifted by n minus one so the index isn't negative. For each column in the current row, I skip it if any of the three is marked; otherwise I mark all three, record the column, recurse into the next row, and clear the marks when I come back. When the row index reaches n, every queen is safe, so I build the board strings and record them. The invariant is that the placed queens never attack each other and the marks match exactly their lines. Checking at placement time prunes almost everything: for n equal to nine the search makes about eight thousand calls, while trying every column in every row would build almost four hundred million boards. I'd test n equal to one, two and three, which have one, zero and zero solutions, and four, which has two."</p>`,
  followups: [
    { q: "How would you count the solutions for a larger n, say 14?", a: "Count instead of building boards, keep the three sets as bitmasks so each step is a few bit operations, and use the mirror symmetry: put the first queen in the left half of the top row, double the count, and handle the middle column separately for odd n. The tree still grows fast with n, so these constant factors are what matter." },
    { q: "Why are the diagonals indexed by r + c and r − c + n − 1?", a: "On one family of diagonals r + c is the same for every square, from 0 to 2n − 2; on the other family r − c is the same, from −(n − 1) to n − 1. Adding n − 1 shifts the second range to 0 to 2n − 2, so both fit arrays of length 2n − 1." }
  ],
  insight: {
    trigger: "Place items so that no two conflict, where a conflict means sharing a line or a group: queens, Sudoku digits, timetable slots.",
    technique: "Backtracking one row or cell at a time, with a boolean array or bitmask for each kind of constraint, tested in O(1) before every placement.",
    invariant: "The placed items are pairwise compatible, and the marks match exactly the lines they occupy.",
    trap: "Checking only one family of diagonals; not clearing the marks; checking only complete boards."
  },
  related: ["P0052", "P0037", "P0046", "P0079"]
};
