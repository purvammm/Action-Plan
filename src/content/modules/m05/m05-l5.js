// Lesson 5.5 · Matrices: index arithmetic, spiral order (54), in-place rotation (48), marking
// without extra space (73), diagonals, and a look ahead to grids as graphs (M18). Outputs come
// from the files in practice/examples/m05-l5/ (run with JDK 21).
const sq = (x, y, w, h, cls, text) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/><text class="t" x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle">${text}</text>`;
const grid3 = (x0, y0, rows, hl, label) => `${rows.map((row, r) => row.map((v, c) => sq(x0 + c * 40, y0 + r * 36, 36, 32, hl.includes(v) ? "c-hl" : "c-box", v)).join("")).join("")}<text class="t-s" x="${x0 + 58}" y="${y0 + 128}" text-anchor="middle">${label}</text>`;

export default {
  id: "m05-l5",
  minutes: 60,
  label: "High priority",
  prereqs: ["m05-l1", "m02-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A matrix is a grid of numbers, and most matrix problems are about moving through it in a particular order or changing it in place. The work is in the index arithmetic: which number is a row and which a column, where each cell moves, and where the walk must stop. Once that is written down carefully, a spiral, a rotation or a diagonal walk is a few short loops.</p>`,
  analogy: {
    text: `<p>A chair-car seat map. Every seat has a row and a position in the row, and a booking system that numbers seats 0, 1, 2, … row by row can always turn a seat number back into its row (divide by the seats per row) and its place in the row (the remainder). Turning the printed map for a display mounted on its side is a rule for where each seat appears, not a search.</p>`,
    limit: `<p>A real coach may have an aisle or a missing seat in one row; a matrix in an interview is a perfect rectangle unless the problem says otherwise, and Java does not check that for you, because a 2-D array may have rows of different lengths.</p>`
  },
  how: `<p><b>A Java matrix is an array of rows.</b> <code>new int[m][n]</code> creates an outer array of m references, each to its own <code>int[n]</code> row. <code>grid.length</code> is the number of rows and <code>grid[0].length</code> the number of columns; Java allows rows of different lengths, so "rectangular" is part of the contract. Each row is one contiguous block of memory, so loops that go row by row (r outside, c inside) read memory in order. On the machine that built this course, summing a 4000 × 4000 matrix row by row took about 5 to 20 ms and column by column about 120 to 175 ms (<code>TraversalOrder.java</code>). <code>grid.clone()</code> copies only the outer array, so the rows are still shared (lesson 2.3).</p>
<p><b>Index arithmetic.</b> Stored row by row, cell (r, c) of an m × n grid has the flat id <code>r * n + c</code>, and an id goes back with <code>r = id / n</code> and <code>c = id % n</code>. Divide by the number of <i>columns</i>, because a whole row of n cells passes before r grows by one. Flat ids let you treat a matrix as one sorted array (Search a 2D Matrix, M8), use one <code>int</code> as the hash key of a cell (lesson 5.2), or keep visited cells in a <code>boolean[m * n]</code>.</p>
<p><b>Neighbours.</b> Keep the moves in two arrays, <code>DR = {-1, 0, 1, 0}</code> and <code>DC = {0, 1, 0, -1}</code> (up, right, down, left), and loop over them with the bounds check <code>0 &lt;= nr &lt; m</code> and <code>0 &lt;= nc &lt; n</code> before reading the cell. Add the four diagonal moves for 8 neighbours. One loop replaces separate cases for edges and corners.</p>
<p><b>Diagonals.</b> Along a diagonal from top-left to bottom-right, <code>r − c</code> is constant; along one from top-right to bottom-left, <code>r + c</code> is constant. Each family has m + n − 1 diagonals, and <code>r − c + n − 1</code> or <code>r + c</code> numbers them from 0 to m + n − 2. That is how N-Queens (M17) marks attacked diagonals and how a diagonal traversal groups its cells.</p>
<p><b>Spiral order: four shrinking bounds.</b> Keep <code>top</code>, <code>bottom</code>, <code>left</code> and <code>right</code> so that the cells not yet listed are exactly rows top..bottom and columns left..right. Walk the top row and move <code>top</code> down; walk the right column and move <code>right</code> in; walk the bottom row backwards and move <code>bottom</code> up, but only if <code>top &lt;= bottom</code> still holds; walk the left column upwards and move <code>left</code> in, but only if <code>left &lt;= right</code>. Without the two checks, a single remaining row or column is listed a second time. Every cell is listed exactly once.</p>
<p><b>Rotation in place.</b> Turning an n × n matrix 90° clockwise sends (r, c) to (c, n − 1 − r). That is two simple moves in a row: transpose, (r, c) → (c, r), swapping each pair across the main diagonal once (only c &gt; r); then reverse every row, (c, j) → (c, n − 1 − j). Counter-clockwise is the other order: reverse each row first, then transpose. A non-square m × n matrix needs a new n × m array, because its shape changes.</p>
<p><b>Marking without extra space.</b> "If a cell is 0, set its whole row and column to 0" (LeetCode 73) cannot zero rows as it scans: the new zeros look like original ones and spread. Two boolean arrays of sizes m and n fix that with O(m + n) space. For O(1) extra space, use row 0 and column 0 as the two marker arrays: first save in two booleans whether row 0 and column 0 contain a zero; then record each inner zero in its row's and its column's marker; then apply the markers to the inner cells; and only then zero row 0 and column 0 if they needed it. It is lesson 5.1's question, "which writes survive?", in two dimensions.</p>
<p><b>Looking ahead: grids as graphs.</b> When the question is which cells can be reached, or how far apart they are, treat each cell as a vertex and each move to a neighbour as an edge, then run BFS or DFS with a visited array (M18). The flat id, the direction arrays and the bounds check from this lesson carry straight over.</p>`,
  diagrams: [
    {
      id: "flat-ids", title: "A 3 × 4 grid numbered row by row",
      alt: "A grid of 3 rows and 4 columns with flat ids 0 to 11, row by row: row 0 holds 0 to 3, row 1 holds 4 to 7, row 2 holds 8 to 11. Cell (1, 1), id 5, is marked as the centre, and its four neighbours are highlighted: id 1 above, 6 to the right, 9 below and 4 to the left. Beside the grid: id equals r times cols plus c; row equals id divided by cols; column equals id modulo cols; with 4 columns, id 7 is row 1, column 3.",
      svg: `<svg viewBox="0 0 620 196" xmlns="http://www.w3.org/2000/svg">
${[0, 1, 2, 3].map(c => `<text class="t-s" x="${96 + c * 66}" y="16" text-anchor="middle">c = ${c}</text>`).join("")}
${[0, 1, 2].map(r => `<text class="t-s" x="56" y="${50 + r * 50}" text-anchor="end">r = ${r}</text>`).join("")}
${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => { const id = r * 4 + c; return sq(66 + c * 66, 26 + r * 50, 60, 40, id === 5 ? "c-alt" : [1, 4, 6, 9].includes(id) ? "c-hl" : "c-box", id); }).join("")).join("")}
<text class="t t-b" x="360" y="44">id = r × cols + c</text>
<text class="t" x="360" y="70">row = id / cols</text>
<text class="t" x="360" y="94">column = id % cols</text>
<text class="t-s" x="360" y="122">cols = 4: id 7 is row 1, column 3</text>
<text class="t-s" x="360" y="146">neighbours of (1, 1), id 5: 1, 6, 9, 4</text>
<text class="t-s" x="360" y="166">(up, right, down, left)</text>
</svg>`
    },
    {
      id: "spiral-bounds", title: "The spiral after its first ring",
      alt: "The 4 by 3 matrix with rows 1 2 3, 4 5 6, 7 8 9 and 10 11 12. After the first ring, the cells 1, 2, 3, 6, 9, 12, 11, 10, 7 and 4 have been listed, in that order. The bounds are now top 1, bottom 2, left 1 and right 1, and the cells not yet listed, 5 and 8, are exactly rows 1 to 2 of column 1.",
      svg: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
${[[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]].map((row, r) => row.map((v, c) => sq(200 + c * 66, 14 + r * 48, 60, 40, r >= 1 && r <= 2 && c === 1 ? "c-hl" : "c-mute", v)).join("")).join("")}
<text class="t-s" x="190" y="87" text-anchor="end">top = 1</text>
<text class="t-s" x="190" y="135" text-anchor="end">bottom = 2</text>
<text class="t-s" x="410" y="87">left = right = 1</text>
<text class="t-s" x="410" y="107">(column 1)</text>
<text class="t-s" x="300" y="226" text-anchor="middle">listed so far: 1, 2, 3, 6, 9, 12, 11, 10, 7, 4</text>
<text class="t-s" x="300" y="248" text-anchor="middle">not listed: exactly rows top..bottom × columns left..right</text>
</svg>`
    },
    {
      id: "rotate-transpose", title: "Clockwise rotation = transpose, then reverse each row",
      alt: "Three 3 by 3 grids. Start: rows 1 2 3, 4 5 6, 7 8 9, with the top row 1, 2, 3 highlighted. After transposing: rows 1 4 7, 2 5 8, 3 6 9, so the highlighted values form the first column. After reversing each row: rows 7 4 1, 8 5 2, 9 6 3, so the old top row has become the right column, read from top to bottom.",
      svg: `<svg viewBox="0 0 600 176" xmlns="http://www.w3.org/2000/svg">
${grid3(20, 12, [[1, 2, 3], [4, 5, 6], [7, 8, 9]], [1, 2, 3], "start")}
<path class="ar" d="M 150 64 L 222 64"/><text class="t-s" x="186" y="54" text-anchor="middle">transpose</text>
${grid3(232, 12, [[1, 4, 7], [2, 5, 8], [3, 6, 9]], [1, 2, 3], "transposed")}
<path class="ar" d="M 362 64 L 434 64"/><text class="t-s" x="398" y="54" text-anchor="middle">reverse rows</text>
${grid3(444, 12, [[7, 4, 1], [8, 5, 2], [9, 6, 3]], [1, 2, 3], "rotated clockwise")}
<text class="t-s" x="300" y="168" text-anchor="middle">Highlighted: the old top row 1, 2, 3 ends up as the right column.</text>
</svg>`
    }
  ],
  example: {
    title: "A coach seat grid: ids, neighbours, diagonals, a rotated display and blocked seats",
    tabs: [
      { label: "SeatGrid.java", file: "practice/examples/m05-l5/SeatGrid.java",
        output: "id 7 is row 1, column 3\nrow 2, column 1 has id 9\nneighbours of (0, 0): [1, 4]\nneighbours of (1, 1): [1, 6, 9, 4]\nr - c == -1: [1, 6, 11], r + c == 3: [3, 6, 9]\n" },
      { label: "RotateGrid.java", file: "practice/examples/m05-l5/RotateGrid.java",
        output: "start:      [[1, 2, 3], [4, 5, 6], [7, 8, 9]]\ntransposed: [[1, 4, 7], [2, 5, 8], [3, 6, 9]]\nclockwise:  [[7, 4, 1], [8, 5, 2], [9, 6, 3]]\n" },
      { label: "BlockedSeats.java", file: "practice/examples/m05-l5/BlockedSeats.java",
        output: "[[1, 0, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]]\n" }
    ],
    note: `<p>Run each with <code>java --source 21 SeatGrid.java</code> (and so on). In <b>SeatGrid</b>, the corner (0, 0) has only two neighbours inside the grid; the bounds check drops the other two without a special case. In <b>RotateGrid</b>, the middle line shows the transpose on its own. In <b>BlockedSeats</b>, the faulty vents at (1, 1) and (2, 3) block rows 1 and 2 and columns 1 and 3, and row 0 and column 0 served as the markers on the way. Zeroing rows as soon as a 0 is found instead turns <code>[[1, 1, 1], [1, 0, 1], [1, 1, 1]]</code> into <code>[[1, 0, 0], [0, 0, 0], [0, 0, 0]]</code> rather than <code>[[1, 0, 1], [0, 0, 0], [1, 0, 1]]</code> (<code>ZeroCascade.java</code>).</p>`
  },
  tryIt: [
    { type: "predict",
      q: `<p>A grid has 4 rows and 5 columns, numbered row by row from 0. Which cell has id 13? Answer as (row, column).</p>`,
      answer: "(2, 3)", accept: ["(2, 3)", "2, 3", "2 3", "(2,3)", "row 2, column 3"],
      explain: `<p>Each row holds 5 cells, so the row is 13 / 5 = 2 and the column is 13 % 5 = 3; check: 2 × 5 + 3 = 13. Dividing by the number of rows instead gives (3, 1), a different cell; in a matrix with fewer columns than that row number it would even be out of range. Square test grids hide this slip.</p>` },
    { type: "choose",
      q: `<p>Which sequence rotates an n × n matrix 90° <b>clockwise</b> in place?</p>`,
      options: [
        { t: "Transpose, then reverse each row", ok: true, why: "(r, c) → (c, r) → (c, n − 1 − r), which is the clockwise rule. On [[1, 2, 3], [4, 5, 6], [7, 8, 9]] it gives [[7, 4, 1], [8, 5, 2], [9, 6, 3]]." },
        { t: "Reverse each row, then transpose", ok: false, why: "(r, c) → (r, n − 1 − c) → (n − 1 − c, r): that is the counter-clockwise turn, [[3, 6, 9], [2, 5, 8], [1, 4, 7]] for the same start." },
        { t: "Transpose, then reverse the order of the rows (top to bottom)", ok: false, why: "Mirroring top to bottom after a transpose is also counter-clockwise: RotateOrders.java prints [[3, 6, 9], [2, 5, 8], [1, 4, 7]]." }
      ] },
    { type: "fixbug",
      q: `<p>This transpose leaves the matrix exactly as it was. Fix the inner loop header.</p>`,
      code: "for (int r = 0; r < n; r++) {\n    for (int c = 0; c < n; c++) {\n        int t = a[r][c]; a[r][c] = a[c][r]; a[c][r] = t;\n    }\n}",
      answer: "for (int c = r + 1; c < n; c++) {",
      accept: ["for (int c = r + 1; c < n; c++) {", "for (int c = r + 1; c < n; c++)", "int c = r + 1", "c = r + 1"],
      explain: `<p>With c starting at 0, the pair (r, c) is swapped once when the loops reach (r, c) and swapped back when they reach (c, r), so nothing changes: <code>[[1, 2], [3, 4]]</code> stays <code>[[1, 2], [3, 4]]</code>. Starting at <code>r + 1</code> visits each pair above the diagonal once and gives <code>[[1, 3], [2, 4]]</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m05-l5/IdToCell.java", run: true, output: "divide by cols: (2, 3)\ndivide by rows: (3, 1)\nback to an id: 13\n" },
    { file: "practice/examples/m05-l5/RotateOrders.java", run: true, output: "transpose, then reverse rows:    [[7, 4, 1], [8, 5, 2], [9, 6, 3]]\nreverse rows, then transpose:    [[3, 6, 9], [2, 5, 8], [1, 4, 7]]\ntranspose, then reverse columns: [[3, 6, 9], [2, 5, 8], [1, 4, 7]]\n" },
    { file: "practice/examples/m05-l5/TransposeTwice.java", run: true, output: "c from 0:     [[1, 2], [3, 4]]\nc from r + 1: [[1, 3], [2, 4]]\n" },
    { file: "practice/examples/m05-l5/ZeroCascade.java", run: true, output: "zeroing at once: [[1, 0, 0], [0, 0, 0], [0, 0, 0]]\nexpected:        [[1, 0, 1], [0, 0, 0], [1, 0, 1]]\n" },
    { file: "practice/examples/m05-l5/TraversalOrder.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Using <code>matrix.length</code> for the number of columns.</p>`,
      fix: `<p><code>matrix.length</code> counts rows; <code>matrix[0].length</code> counts columns. Square test matrices hide the mix-up, so always test a non-square one, such as 2 × 3 and 3 × 2.</p>` },
    { mistake: `<p>Converting a flat id with the number of rows: <code>r = id / rows</code>.</p>`,
      fix: `<p>A row ends every <i>cols</i> cells, so <code>r = id / cols</code> and <code>c = id % cols</code>. In a 4 × 5 grid, id 13 is (2, 3); the rows version says (3, 1).</p>` },
    { mistake: `<p>Transposing with the inner loop starting at 0.</p>`,
      fix: `<p>Each pair is swapped twice and the matrix does not change. Start the inner loop at <code>r + 1</code>, so only the cells above the diagonal start a swap.</p>` },
    { mistake: `<p>Walking the bottom row and the left column of a spiral without checking that the rectangle is still non-empty.</p>`,
      fix: `<p>After the top row of a one-row matrix, <code>top &gt; bottom</code>, and the bottom walk would read the same row again backwards: <code>[[1, 2, 3]]</code> would give <code>[1, 2, 3, 2, 1]</code>. Check <code>top &lt;= bottom</code> before the bottom row and <code>left &lt;= right</code> before the left column.</p>` },
    { mistake: `<p>Zeroing a row and a column as soon as a 0 is found, in the same scan.</p>`,
      fix: `<p>The new zeros are indistinguishable from the original ones, so they spread: <code>[[1, 1, 1], [1, 0, 1], [1, 1, 1]]</code> ends as <code>[[1, 0, 0], [0, 0, 0], [0, 0, 0]]</code>. Record first, then apply: marker arrays, or row 0 and column 0 handled last.</p>` }
  ],
  production: `<p>Matrices are everywhere a screen, a map or a table is involved. An image is a matrix of pixels: rotating a photo by 90° in a gallery app, or turning a frame from a camera mounted sideways, is the index rule (r, c) → (c, n − 1 − r) applied to every pixel, usually into a new buffer because the shape changes. Spreadsheets address cells by row and column; game boards, warehouse layouts and robot occupancy grids store cells by flat id; and Rail Saathi's seat-selection screen is a grid of seats per coach.</p>
<p>Memory layout decides speed. Java stores each row as its own array, so code that walks row by row reads memory in order, and code that walks column by column jumps between arrays; on this course's machine the difference for a 4000 × 4000 matrix was roughly 5 to 20 ms against 120 to 175 ms. Performance-sensitive Java code (image processing, numeric libraries, game engines) therefore often stores a matrix in one flat <code>int[rows * cols]</code> with the index <code>r * cols + c</code>: one object, one contiguous block. Sparse grids, where few cells are used (a map of booked seats across a whole fleet), go the other way: store only the used cells in a hash map keyed by the flat id as a <code>long</code>.</p>`,
  deeper: `<p><b>Rotating ring by ring.</b> Instead of transposing and reversing, rotate each ring of the matrix in place by cycling four cells at a time: <code>top-left ← bottom-left ← bottom-right ← top-right ← top-left</code>. Every cell moves exactly once, while the transpose and the row reversal move most cells twice, at the price of trickier index arithmetic.</p>
<p><b>Transposing a non-square matrix in place</b> is possible in theory (following the cycles of the permutation id → id · m mod (mn − 1)) but slow and intricate; in practice, allocate the n × m result.</p>
<p><b>Two states in one cell.</b> Game of Life (LeetCode 289) must compute the next state of every cell from the current states of its neighbours, in place. Store the next state in bit 1 while bit 0 still holds the current one (<code>cell |= next &lt;&lt; 1</code>), read neighbours with <code>&amp; 1</code>, and shift every cell right by one at the end. This is "which writes survive" solved with bits instead of markers (lesson 2.2).</p>
<p><b>Diagonal traversal</b> (LeetCode 498) groups cells by d = r + c and alternates the direction for odd and even d. <b>Toeplitz matrices</b> (every diagonal constant) need only the check <code>a[r][c] == a[r − 1][c − 1]</code> for every cell not in row 0 or column 0.</p>
<p><b>Grids as graphs (M18).</b> Number of Islands counts the connected groups of land cells with BFS or DFS from every unvisited land cell; Rotting Oranges spreads from many sources at once, layer by layer. A visited array of size m · n, indexed by the flat id, is the usual bookkeeping.</p>`,
  interview: {
    answer: `<p>"First I fix the conventions out loud: rows are matrix.length, columns are matrix[0].length, and I'll index cells as r, c. For a spiral I keep four bounds, top, bottom, left and right, and the invariant is that the cells I haven't listed yet are exactly rows top to bottom and columns left to right. Each pass walks the top row and moves top down, walks the right column and moves right in, then walks the bottom row backwards and the left column upwards, but each of those two only if the rectangle still has a row or a column left. That check is what stops a single row or column being listed twice. Every cell is listed once, so it's O(m times n) time and O(1) extra space apart from the output. If they then ask for a rotation in place, I'd transpose, swapping each pair above the diagonal once, and reverse every row, which sends r, c to c, n minus 1 minus r. I'd test a single row, a single column, a 1 by 1 matrix and a non-square one."</p>`,
    followups: [
      { q: "How would you rotate a non-square m × n matrix by 90°?", a: "Its shape changes to n × m, so allocate the result and copy each cell to its new place: out[c][m − 1 − r] = a[r][c] for a clockwise turn. O(mn) time and O(mn) extra space; doing it in place is not worth it." },
      { q: "How do you visit the 8 neighbours of a cell without eight if statements?", a: "Loop over dr and dc in {−1, 0, 1}, skip dr = dc = 0, and check 0 ≤ r + dr < m and 0 ≤ c + dc < n before reading the cell. Or keep eight entries in DR and DC arrays and loop over them." }
    ]
  },
  recall: {
    line: "matrix.length = rows, matrix[0].length = columns; id = r * cols + c, r = id / cols, c = id % cols; spiral: four bounds, check top ≤ bottom and left ≤ right before the bottom row and the left column; clockwise = transpose (c > r) + reverse each row; marking in place: row 0 and column 0 as markers, handled last.",
    cards: [
      { front: "Which statement cues point to matrix index manipulation?", back: "Visit a grid in a fixed order (spiral, diagonals, layers), rotate, transpose or flip it, or mark whole rows and columns, often in place." },
      { front: "Invariant of the spiral walk?", back: "The cells not yet listed are exactly rows top..bottom and columns left..right; each side walked moves one bound inwards." },
      { front: "Rotate an n × n matrix 90° clockwise in place, and what does it cost?", back: "Transpose (swap a[r][c] and a[c][r] for c > r), then reverse every row. O(n²) time, O(1) extra space." },
      { front: "Flat id to (row, column) in a rows × cols grid?", back: "r = id / cols, c = id % cols, and back id = r * cols + c. Divide by the number of columns, not rows." },
      { front: "Java pitfall with 2-D arrays?", back: "An int[][] is an array of row arrays: grid.clone() copies only the outer array, so rows stay shared, and rows may differ in length unless the problem promises a rectangle." }
    ]
  },
  references: [
    { title: "Java Language Specification, Java SE 21: Chapter 10, Arrays", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-10.html" },
    { title: "Java SE 21 API: Arrays (deepToString, fill, copyOf)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html" },
    { title: "USACO Guide: Flood Fill (grids as graphs)", url: "https://usaco.guide/silver/flood-fill" }
  ],
  quick: [
    { type: "single", q: "int[][] g = new int[3][5]; what are g.length and g[0].length?",
      options: [
        { t: "3 and 5", ok: true, why: "The outer array holds 3 rows; each row is an int[5]." },
        { t: "5 and 3", ok: false, why: "That swaps rows and columns: the first size is the number of rows, the outer array's length." },
        { t: "15 and 5", ok: false, why: "A Java 2-D array is not one block of 15; the outer array has length 3." }
      ] },
    { type: "short", q: "In a grid of 4 rows and 6 columns numbered row by row from 0, what is the id of the cell in row 2, column 3?",
      answers: ["15"],
      why: "id = r × cols + c = 2 × 6 + 3 = 15." },
    { type: "single", q: "In the spiral walk, why do you check top ≤ bottom before walking the bottom row?",
      options: [
        { t: "Because the top walk may have used up the last remaining row, and the bottom walk would list that row a second time", ok: true, why: "On [[1, 2, 3]] the top walk lists 1, 2, 3 and moves top to 1 > bottom = 0; without the check the bottom walk adds 2 and 1 again, giving [1, 2, 3, 2, 1]." },
        { t: "Because otherwise the loop never ends", ok: false, why: "The while condition still ends the loop; the problem is listing cells twice, not looping for ever." },
        { t: "To skip the bottom row in square matrices", ok: false, why: "Square matrices need the check too, for their last ring when n is odd; it is about how many rows are left, not about the shape." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Return all elements in spiral (or diagonal, or zigzag) order\"",
      "\"Rotate the image by 90 degrees in place\", transpose, flip",
      "\"If an element is 0, set its entire row and column to 0\", in place or with O(1) extra space",
      "Cells numbered 0..m·n − 1, or \"the matrix read row by row is sorted\"",
      "Neighbours of a cell in 4 or 8 directions"
    ],
    not: [
      "Not when the question is which cells are reachable or how far: BFS or DFS on the grid as a graph (M18)",
      "Not for sums over many rectangles: 2-D prefix sums (lesson 5.4)",
      "Not for searching a sorted matrix: binary search over flat ids (M8), or the staircase walk from a corner (M6)"
    ]
  },
  idea: "Treat a matrix as index arithmetic: say what rows, columns and bounds mean, and move whole rows, columns, rings or diagonals with formulas instead of searching.",
  invariant: "// the cells not yet visited are exactly rows top..bottom and columns left..right",
  correctness: `<p><b>Spiral</b> (loop invariant: the cells not yet listed are exactly the rectangle rows top..bottom × columns left..right, and the listed cells are in spiral order). <i>Initialisation:</i> the bounds cover the whole matrix and nothing is listed. <i>Maintenance:</i> the top walk lists row top from left to right and removes it (top++); the right walk lists column right of the remaining rows and removes it (right--). If <code>top &lt;= bottom</code>, a row is left, and the bottom walk lists it backwards and removes it; if not, the rectangle has no rows and skipping is right. The same holds for the left column with <code>left &lt;= right</code>. Each walk lists exactly the cells it removes, so no cell is listed twice and the order is the spiral's. <i>Termination:</i> every pass removes at least one row, so the loop ends; when <code>top &gt; bottom</code> or <code>left &gt; right</code> the rectangle is empty, so every cell has been listed exactly once.</p>
<p><b>Rotation.</b> The transpose sends (r, c) to (c, r); swapping only pairs with c &gt; r performs each exchange once and leaves the diagonal fixed. Reversing each row sends (r', j) to (r', n − 1 − j). Composed: (r, c) → (c, r) → (c, n − 1 − r), which is the clockwise rule, so every value lands in its rotated place.</p>
<p><b>Marking in row 0 and column 0.</b> After the recording pass, <code>g[r][0] == 0</code> for an inner row r exactly when row r had an original 0 at some column c ≥ 1 or at column 0, and likewise for columns; the two booleans hold whether row 0 and column 0 themselves had a 0. The applying pass reads markers that no inner write can change (it writes only cells with r, c ≥ 1), and row 0 and column 0 are overwritten last, after the last marker has been read.</p>`,
  cost: `<p><b>Spiral.</b> Each of the m · n cells is listed once with O(1) work, and <code>ArrayList.add</code> is O(1) amortised: O(mn) time, O(1) extra space besides the output list.</p>
<p><b>Rotation.</b> The transpose makes n(n − 1)/2 swaps and the row reversals n · ⌊n/2⌋ swaps: O(n²) time, O(1) extra space. A copy into a new matrix is also O(n²) time but needs O(n²) extra space.</p>
<p><b>Marking.</b> Two passes over the grid plus one pass over row 0 and column 0: O(mn) time. Marker arrays cost O(m + n) extra space; using row 0 and column 0 costs O(1).</p>
<p><b>Java costs.</b> <code>a[r][c]</code> is two array loads, each with a bounds check. Row-by-row loops follow memory order; column-by-column loops on a 4000 × 4000 matrix were about 6 to 23 times slower in runs of <code>TraversalOrder.java</code> on the machine that built this course.</p>`,
  template: {
    file: "practice/templates/m05-l5.java",
    varies: `<p>What varies: the <b>walk</b> (spiral bounds, diagonals by r + c or r − c, layers, the 4 or 8 neighbour moves); whether you <b>read or write</b> (Spiral Matrix II writes 1, 2, … in the same order); the <b>direction of a rotation</b> (clockwise: transpose then reverse rows; counter-clockwise: reverse rows then transpose); and <b>where markers live</b> (separate boolean arrays, row 0 and column 0, or spare bits of each cell).</p>`
  },
  trace: {
    widget: "array", engine: "spiral",
    input: { matrix: [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]] },
    intro: `<p>A tall matrix: 4 rows, 3 columns. Before each side is walked, predict which values it adds and how the four bounds change. Pay attention to the second pass: the rectangle left over is a single column, so watch what the bottom-row walk adds and whether the left-column walk runs at all.</p>`,
    second: {
      input: { matrix: [[1, 2], [3, 4], [5, 6]] },
      columns: ["top", "bottom", "left", "right", "out"],
      intro: `<p>Now trace a 3 × 2 matrix by hand, without the visualiser: one row for the starting bounds and one after each side that is walked, with the list <code>out</code> so far. Then check your table.</p>`
    }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks of the in-place clockwise rotation",
    code: "static void rotateClockwise(int[][] a) {\n    int n = a.length;\n    for (int r = 0; r < n; r++) {\n        for (int c = [[1]]; c < n; c++) {          // transpose\n            int t = a[r][c]; a[r][c] = a[c][r]; a[c][r] = t;\n        }\n    }\n    for (int[] row : a) {                             // then reverse each row\n        for (int i = 0, j = [[2]]; i < j; i++, j--) {\n            int t = row[i]; row[i] = row[j]; row[j] = t;\n        }\n    }\n}",
    blanks: [
      { answer: "r + 1", options: ["r + 1", "0", "1"], why: "Only pairs above the diagonal may start a swap. From 0, every pair is swapped twice and the matrix is unchanged; from 1, the pairs of row 0 are swapped once but the others twice." },
      { answer: "row.length - 1", options: ["row.length - 1", "row.length", "n / 2"], why: "j starts at the last index. row.length is one past the end and throws ArrayIndexOutOfBoundsException; n / 2 would reverse only part of the row." }
    ]
  },
  ladder: {
    warmup: ["P0036"],
    core: ["P0054", "P0048"],
    stretch: ["P0073", "P0059"],
    disguised: ["P0289"],
    deeper: [
      { title: "CSES 1071 Number Spiral", url: "https://cses.fi/problemset/task/1071" },
      { title: "CSES 1192 Counting Rooms (a grid as a graph, M18)", url: "https://cses.fi/problemset/task/1192" },
      { title: "CSES 1193 Labyrinth (shortest path in a grid, M18)", url: "https://cses.fi/problemset/task/1193" }
    ]
  },
  bugs: [{ ref: "P0054#w1" }, { ref: "P0054#w2" }, { ref: "P0054#w3" }, { ref: "P0074#w1" }],
  whatIf: [
    { q: "What if the matrix is not square and must be rotated?", a: "The shape changes from m × n to n × m, so in-place rotation is out. Allocate the result and write out[c][m − 1 − r] = a[r][c] for a clockwise turn: O(mn) time and space." },
    { q: "What if you may not use row 0 and column 0 as markers, or the cells may hold any value?", a: "Use two boolean arrays, rows[m] and cols[n]: O(m + n) extra space and a simpler, safer program. The O(1) trick only works because the marker value (0) is the answer's own value." },
    { q: "What if the grid is 10⁹ × 10⁹ but only 10⁵ cells are used?", a: "A full array is impossible. Store only the used cells in a HashMap keyed by r * cols + c as a long (or a record), and loop over the map instead of over the grid." },
    { q: "What if you must find the shortest route between two cells around blocked ones?", a: "That is no longer a fixed walk: treat cells as vertices and moves as edges and run BFS from the start with a visited array (M18), using the same direction arrays and bounds check." }
  ],
  contrast: {
    pattern: "graph-traversal",
    text: `<p><b>Index walk or graph search?</b> Both move through a grid cell by cell. If the order is fixed by geometry (a spiral, the diagonals, a rotation), compute it with bounds and formulas: no visited set is needed and every cell is touched once. If the order depends on the contents (which cells are reachable, how many regions, the shortest route), search the grid as a graph with BFS or DFS and a visited array (M18). A spiral done as a walker that turns at the border shows the overlap: without remembering visited cells it walks into the ring it has already listed.</p>`
  }
};
