// Lesson 17.3 · Pruning and constraint search: word search, N-Queens, Sudoku, equal splits, palindrome cuts.
const CELL = 52, BX = 40, BY = 44;
const queens = { "0,1": 1, "1,3": 1 };
const attacked = { "2,1": "×", "2,2": "×", "2,3": "×", "3,1": "×", "3,3": "×" };
const safe = { "2,0": 1, "3,0": 1, "3,2": 1 };
const boardCells = [];
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
  const k = r + "," + c, x = BX + c * CELL, y = BY + r * CELL;
  const cls = queens[k] ? "c-hl" : safe[k] ? "c-alt" : r < 2 ? "c-mute" : "c-box";
  const mark = queens[k] ? "Q" : attacked[k] || (safe[k] ? "safe" : "");
  boardCells.push(`<rect class="${cls}" x="${x}" y="${y}" width="${CELL}" height="${CELL}"/>` + (mark ? `<text class="${mark === "safe" ? "t-s" : "t t-b"}" x="${x + CELL / 2}" y="${y + CELL / 2 + 5}" text-anchor="middle">${mark}</text>` : ""));
}
const queensSvg = `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
${[0, 1, 2, 3].map(c => `<text class="t-s" x="${BX + c * CELL + CELL / 2}" y="${BY - 10}" text-anchor="middle">c = ${c}</text>`).join("")}
${[0, 1, 2, 3].map(r => `<text class="t-s" x="${BX - 8}" y="${BY + r * CELL + CELL / 2 + 4}" text-anchor="end">r = ${r}</text>`).join("")}
${boardCells.join("")}
<text class="t" x="290" y="60">Queen at (0, 1): cols[1], diag[1], anti[2]</text>
<text class="t" x="290" y="84">Queen at (1, 3): cols[3], diag[4], anti[1]</text>
<text class="t-s" x="290" y="116">diag index: r + c, from 0 to 2n − 2</text>
<text class="t-s" x="290" y="136">anti index: r − c + n − 1, from 0 to 2n − 2</text>
<text class="t" x="290" y="172">Row 2: only (2, 0) is safe.</text>
<text class="t-s" x="290" y="194">(2, 1) cols[1] · (2, 2) diag[4] · (2, 3) cols[3]</text>
<text class="t-s" x="290" y="222">Each test is three array reads, O(1),</text>
<text class="t-s" x="290" y="240">and a rejected square cuts off its whole subtree.</text>
<text class="t-s" x="40" y="272">× attacked · safe: no marked line · grey: rows already decided</text>
</svg>`;

const G = [["a", "a"], ["b", "c"]];
const panel = (ox, marked, arrows, title, lines) => {
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const k = r + "," + c, x = ox + c * 64, y = 54 + r * 64;
    cells.push(`<rect class="${marked[k] ? "c-hl" : "c-box"}" x="${x}" y="${y}" width="58" height="58" rx="6"/><text class="t t-b" x="${x + 29}" y="${y + 34}" text-anchor="middle">${marked[k] ? "#" : G[r][c]}</text><text class="t-s" x="${x + 29}" y="${y + 52}" text-anchor="middle">${marked[k] ? "(" + G[r][c] + ")" : ""}</text>`);
  }
  return `<text class="t t-b" x="${ox}" y="36">${title}</text>${cells.join("")}${arrows.map(([x1, y1, x2, y2]) => `<path class="ar" d="M ${ox + x1} ${y1} L ${ox + x2} ${y2}"/>`).join("")}${lines.map((l, i) => `<text class="t-s" x="${ox}" y="${206 + i * 18}">${l}</text>`).join("")}`;
};
const restoreSvg = `<svg viewBox="0 0 640 290" xmlns="http://www.w3.org/2000/svg">
${panel(30, { "0,0": 1, "0,1": 1 }, [[44, 83, 76, 83]], "1. Start at (0, 0)", ["Matches a, a; no neighbour of (0, 1)", "holds b: dead end. Restore both", "cells to a before going back."])}
${panel(340, { "0,1": 1, "0,0": 1, "1,0": 1 }, [[76, 70, 44, 70], [12, 100, 12, 126]], "2. Start at (0, 1)", ["(0, 0) is free again, so the path", "(0, 1), (0, 0), (1, 0) spells a, a, b:", "found."])}
<text class="t-s" x="30" y="280">Without the restore, (0, 0) and (0, 1) stay marked and start 2 fails too: false, not true.</text>
</svg>`;

export default {
  id: "m17-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m17-l1", "m16-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Most of a search tree cannot contain an answer. Pruning means testing, as early as possible, whether a partial answer can still be completed, and skipping everything below it when it cannot. Constraint searches such as N-Queens, Sudoku and word search place one item at a time, keep a quick record of what each rule still allows, and back out the moment a rule breaks.</p>`,
  analogy: {
    text: `<p>A controller allocating platforms for tomorrow's trains in pencil. She writes a platform next to each train in turn, only if it is free at that time and long enough for the train; when a train has no possible platform left, she rubs out the last few entries and tries something else there, instead of filling in the whole sheet and checking it at the end.</p>`,
    limit: `<p>An experienced controller also sees trouble several trains ahead, while a program knows only what its tests check: a weak test prunes little, and a better order of choices or a stronger test can shrink the tree thousands of times, as the worked example measures.</p>`
  },
  how: `<p><b>Pruning.</b> A prune is a test at a node that proves no leaf below it is an answer. A test that fires at depth d of a tree with branching factor b and height h removes up to b<sup>h − d</sup> nodes at once, so the earlier it fires, the more it saves. Three kinds of test cover most problems: <i>feasibility</i> (this square is attacked, this letter does not match, this crew would work too long), <i>bounds</i> (the target can no longer be reached, too few items are left) and <i>symmetry</i> (two choices lead to equivalent subtrees, so try only one).</p>
<p><b>Constraints in O(1).</b> A constraint search places one item at a time and keeps, for each rule, marks that answer "is this allowed?" in O(1). N-Queens places one queen per row. A square (r, c) is attacked exactly when its column, its diagonal (where r + c is constant) or its anti-diagonal (where r − c is constant) already holds a queen, so three boolean arrays give the test: <code>cols[c]</code>, <code>diag[r + c]</code> and <code>anti[r - c + n - 1]</code>, where adding n − 1 keeps the index non-negative (first diagram). Choosing sets the three marks, un-choosing clears them. Sudoku keeps <code>row[r][d]</code>, <code>col[c][d]</code> and <code>box[(r / 3) * 3 + c / 3][d]</code> for every digit d.</p>
<p><b>Bitmasks.</b> When n ≤ 31 the marks of a row fit in one <code>int</code> each: bit c stands for column c. The safe columns are <code>~(cols | left | right) &amp; ((1 &lt;&lt; n) - 1)</code>, the lowest one is <code>free &amp; -free</code>, and moving down a row shifts the two diagonal masks one place in opposite directions, <code>(left | bit) &lt;&lt; 1</code> and <code>(right | bit) &gt;&gt; 1</code>. The masks are parameters, so every call has its own copies and nothing needs undoing. The second worked example counts N-Queens this way: 92 solutions in 2 057 calls for n = 8, where generate-and-test would build 8⁸ = 16 777 216 boards.</p>
<p><b>Grid paths: mark, explore, restore.</b> Word search follows a path of side-adjacent cells that uses each cell at most once. Mark the current cell as used, for example by overwriting it with a character no word contains, try the four neighbours for the next letter, and restore the cell before returning (second diagram). The restore is what separates backtracking from flood fill (M18), which marks a cell once and for ever: a cell that is useless to this path may belong to another path, one that starts elsewhere or reaches it in a different order. The letter test prunes almost every path at once, and the search stops as soon as one path spells the word.</p>
<p><b>Equal splits.</b> Splitting items into k groups with equal sums (698) places one item at a time into some group. The bound: the total must divide by k, and no group may exceed total / k. The order: largest items first, so that impossible placements fail near the root. The symmetry: groups with equal loads are interchangeable, so try only the first of them. The first worked example measures each step on twelve shifts: 45 702 calls in input order, 343 largest first and 76 with the symmetry rule; when no split exists, 377 033 calls shrink to 5.</p>
<p><b>Cutting strings.</b> Palindrome partitioning (131) chooses where the next piece ends; a piece is allowed only if it is a palindrome. Precomputing <code>isPal[i][j]</code> once, in O(n²), makes each test O(1) instead of O(n), so the work is proportional to the valid cuts.</p>
<p><b>Choose the most constrained first.</b> Order matters as much as tests. Filling a Sudoku in reading order may try many digits per cell; filling first the empty cell with the fewest legal digits (the "minimum remaining values" rule) often leaves a single choice, and a cell with none prunes at once.</p>
<p><b>One answer or all of them.</b> When one answer is enough, return a <code>boolean</code> and pass <code>true</code> straight up, so no further siblings are tried; Sudoku leaves the board filled on success, because the board is the answer. When every answer is wanted, record and keep going.</p>`,
  diagrams: [
    {
      id: "queens-marks", title: "N-Queens: three marks per queen, one O(1) test per square",
      alt: "A 4 by 4 board with rows and columns numbered from 0. Queens stand at row 0, column 1 and at row 1, column 3. The queen at (0, 1) sets cols[1], diag[1] and anti[2]; the queen at (1, 3) sets cols[3], diag[4] and anti[1], where the diagonal index is r + c and the anti-diagonal index is r − c + n − 1, both from 0 to 2n − 2. In row 2, squares (2, 1), (2, 2) and (2, 3) are marked attacked, by cols[1], diag[4] and cols[3]; only (2, 0) is safe. In row 3, (3, 1) and (3, 3) are attacked and (3, 0) and (3, 2) are safe for now. Each test is three array reads, and a rejected square cuts off its whole subtree.",
      svg: queensSvg
    },
    {
      id: "mark-restore", title: "Word search: mark a cell while the path uses it, restore it afterwards",
      alt: "Two copies of the 2 by 2 grid with a and a in the top row and b and c in the bottom row; the word is aab. Panel 1 starts at (0, 0): it marks (0, 0) and (0, 1) for the letters a and a, but no neighbour of (0, 1) holds b, so it is a dead end and both cells are restored to a. Panel 2 starts at (0, 1): because (0, 0) is free again, the path (0, 1), (0, 0), (1, 0) spells a, a, b, and the word is found. Without the restore, (0, 0) and (0, 1) would stay marked and the second start would fail too, giving false instead of true.",
      svg: restoreSvg
    }
  ],
  example: {
    title: "Pruning, measured: equal crew shifts and N-Queens with bitmasks",
    tabs: [
      { label: "CrewBalancing.java", file: "practice/examples/m17-l3/CrewBalancing.java",
        output: "12 shifts, 4 crews of 17 hours\n  input order                      true     45,702 calls\n  longest first                    true        343 calls\n  longest first, skip equal loads  true         76 calls  [[9, 6, 2], [9, 5, 3], [9, 5, 3], [7, 6, 4]]\n12 shifts, 4 crews of 15 hours\n  input order                      false   377,033 calls\n  longest first                    false        65 calls\n  longest first, skip equal loads  false         5 calls\n3 shifts, 2 crews: impossible: 13 hours do not split into 2 equal parts\n" },
      { label: "QueenCounts.java", file: "practice/examples/m17-l3/QueenCounts.java",
        output: " n  solutions        calls   n^n boards to test\n 1          1            2                    1\n 2          0            3                    4\n 3          0            6                   27\n 4          2           17                  256\n 5         10           54                 3125\n 6          4          153                46656\n 7         40          552               823543\n 8         92         2057             16777216\n 9        352         8394            387420489\n10        724        35539          10000000000\n11       2680       166926         285311670611\n12      14200       856189        8916100448256\n" }
    ],
    note: `<p>Run them with <code>java --source 21 CrewBalancing.java</code> and <code>java --source 21 QueenCounts.java</code>. In <code>CrewBalancing</code> the same search runs three times; only the pruning changes. Largest first puts the hard items near the root, where a failure cuts the most; the symmetry rule then tries an item in only one of several crews with the same load. The second instance has no answer: three shifts of 8 and two of 9 need five crews, because no two of them fit together into 15 hours, and with both rules the search proves it in 5 calls. In <code>QueenCounts</code> the calls grow by a factor of about 4 to 5 per extra row, against nⁿ boards for generate-and-test.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>N-Queens on a 4 × 4 board, rows and columns counted from 0. A queen stands at row 1, column 3. Which three marks does it set? Answer as three numbers: the column, r + c, and r − c + n − 1.</p>`,
      answer: "3 4 1", accept: ["3 4 1", "3, 4, 1", "3,4,1", "cols[3] diag[4] anti[1]", "cols[3], diag[4], anti[1]"],
      explain: `<p>The column is 3, r + c = 1 + 3 = 4 and r − c + n − 1 = 1 − 3 + 3 = 1. Every later square in column 3, on r + c = 4 such as (2, 2) and (3, 1), or with r − c = −2, is now rejected by one array read (first diagram).</p>` },
    { type: "choose", q: `<p>Word search marks a cell as used while the path runs through it. Flood fill in M18 marks cells and never unmarks them. Why must word search restore the cell before returning?</p>`,
      options: [
        { t: "A cell that is useless to this path may belong to another path, one that starts elsewhere or reaches it in a different order", ok: true, why: "In [[a, a], [b, c]] with the word aab, the first start uses both a cells and fails; the second start needs (0, 0) again (second diagram, and the P0079#w1 bug)." },
        { t: "Only to leave the caller's board unchanged; the answer is right either way", ok: false, why: "Leaving the board changed is untidy, but the real damage is wrong answers: without the restore, the example returns false instead of true." },
        { t: "Restoring only makes the search faster", ok: false, why: "It does the opposite: restoring allows more paths to be explored. It is needed for correctness, not speed." }
      ] },
    { type: "fixbug", q: `<p>This equal-split search returns <code>false</code> for shifts <code>[4, 3, 3, 2, 2, 2]</code> and two crews of 8 hours, although {4, 2, 2} and {3, 3, 2} work. Write the missing line.</p>`,
      code: "static boolean place(int[] a, int i, int[] load, int target) {\n    if (i == a.length) return true;\n    for (int g = 0; g < load.length; g++) {\n        if (load[g] + a[i] > target) continue;\n        load[g] += a[i];\n        if (place(a, i + 1, load, target)) return true;\n    }\n    return false;\n}",
      answer: "load[g] -= a[i];", accept: ["load[g] -= a[i];", "load[g] -= a[i]", "load[g] = load[g] - a[i];"],
      explain: `<p>After a failed branch the load must go back to what it was, or the next group is tried with hours that are no longer placed: the loads fill up with phantom shifts and the search runs out of room. The line goes right after the recursive call. <code>ForgetToRestore.java</code> prints <code>without the restore: false</code> and <code>with the restore:    true</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m17-l3/ForgetToRestore.java", run: true, output: "without the restore: false\nwith the restore:    true\n" }
  ],
  mistakes: [
    { mistake: `<p>Forgetting to restore a mark (a cell, a column, a load) after a failed branch.</p>`, fix: `<p>Every mark set when choosing must be cleared after the recursive call returns without success. A mark left behind makes later branches see items that are no longer there: word search returns false for a path that exists, and N-Queens finds no board at all for n = 4 (the P0051#w2 bug).</p>` },
    { mistake: `<p>Checking only one family of diagonals, or indexing the other one by <code>r - c</code>.</p>`, fix: `<p>Queens attack along both diagonal directions: test <code>diag[r + c]</code> and <code>anti[r - c + n - 1]</code>. Without the second, n = 2 returns a board in which the queens attack each other (P0051#w1); <code>anti[r - c]</code> without the shift throws <code>ArrayIndexOutOfBoundsException</code> for c &gt; r.</p>` },
    { mistake: `<p>Reading a grid cell before checking that the position is inside the grid.</p>`, fix: `<p>Test the bounds first and only then compare the letter, or <code>board[r][c]</code> throws <code>ArrayIndexOutOfBoundsException</code> at the edge (the P0079#w3 bug). Short-circuit order inside one <code>if</code> does this for you.</p>` },
    { mistake: `<p>Building complete answers and checking them only at the end (generate and test).</p>`, fix: `<p>It is correct and exponentially slower: N-Queens for n = 9 builds 387 420 489 boards instead of making 8 394 calls (the P0051#w3 bug). Move each test to the moment the choice is made.</p>` },
    { mistake: `<p>Keeping the marks in a <code>HashSet&lt;Integer&gt;</code> in a search that makes millions of tests.</p>`, fix: `<p>A set works, and the visualiser uses one because it reads well, but every test boxes an <code>Integer</code> and hashes it. Boolean arrays, or bitmasks when the indexes fit in 31 bits, answer the same question with one array read or one AND.</p>` }
  ],
  production: `<p>Constraint search with propagation runs much of the world's scheduling. Railways, airlines and hospitals build timetables and crew rosters with constraint-programming and SAT-based solvers, such as the open-source Google OR-Tools: the solver assigns one variable at a time, propagates what each rule now forbids, and backtracks on a conflict, which is this lesson's mark, test and undo at industrial scale. Linux package managers resolve dependencies the same way; openSUSE's zypper, for instance, uses libsolv, a SAT-based dependency solver. Chip designers check circuits with SAT solvers. The habits carry over unchanged: test constraints at the moment of the choice, choose the most constrained variable first, and break symmetries. For Rail Saathi, assigning platforms so that no two trains overlap on one platform and long trains get long platforms is a constraint search, and with dozens of trains it pays to place first the train with the fewest free platforms.</p>`,
  deeper: `<p><b>Forward checking and propagation.</b> Instead of only testing the item being placed, update the options of the items still to come and fail as soon as one of them has none left. In Sudoku, a cell with one remaining digit is filled at once (a "naked single"), which in turn shrinks its neighbours' options; easy puzzles then solve with no backtracking at all.</p>
<p><b>Exact cover and Dancing Links.</b> N-Queens, Sudoku and tiling puzzles are all exact-cover problems: choose rows of a 0/1 matrix so that every column is covered exactly once. Knuth's Algorithm X searches them with the most-constrained-column rule, and his Dancing Links technique makes choose and un-choose O(1) by unlinking and relinking nodes of doubly linked lists, the same "undo in O(1)" idea as this lesson's marks.</p>
<p><b>Symmetry in N-Queens.</b> A mirror image of a solution is a solution, so a counting search can place the first queen only in the left half of the top row and double the count, handling the middle column separately when n is odd. That halves the work; the tree still grows by a factor of about 4 to 5 per extra row.</p>
<p><b>Bit tricks in Java.</b> <code>free &amp; -free</code> isolates the lowest set bit, <code>free &amp;= free - 1</code> clears it, <code>Integer.numberOfTrailingZeros(bit)</code> turns it into a column index and <code>Integer.bitCount(mask)</code> counts the placed queens. Use <code>&gt;&gt;&gt;</code> instead of <code>&gt;&gt;</code> if a mask can ever reach bit 31, because <code>&gt;&gt;</code> copies the sign bit.</p>`,
  interview: {
    answer: `<p>"Every row must hold exactly one queen, so I'll place the queens row by row with backtracking and check each square at the moment I place a queen. A square is attacked if its column, its diagonal where row plus column is constant, or its anti-diagonal where row minus column is constant already has a queen, so I keep three boolean arrays and shift row minus column by n minus one to keep the index non-negative. For each column of the current row I skip attacked squares; otherwise I set the three marks, recurse into the next row and clear the marks when I come back. At row n every queen is safe, so I build the board and record it. The invariant is that the placed queens never attack each other and the marks match exactly their lines. Testing at placement prunes almost the whole tree: for n equal to eight the search makes about two thousand calls, against about seventeen million boards for generate and test. The worst case is still exponential, bounded by n factorial leaves, and the extra space is O(n). I'd test n equal to one, two, three and four, which have one, zero, zero and two solutions."</p>`,
    followups: [
      { q: "How would you make it faster for larger n?", a: "Count instead of building boards, keep the three marks as int bitmasks so the safe columns of a row are one expression and each step is a few bit operations, and use the mirror symmetry of the first row. The tree still grows exponentially, so these are constant factors, but they are large ones." },
      { q: "Word search also marks cells. Is it the same as DFS on a grid?", a: "The marking looks the same but the purpose differs. Flood fill marks a cell once and never unmarks it, because it only asks what is reachable. Word search asks for a path that uses each cell once, so it must unmark a cell when it backs out, or a later path that needs that cell would fail." }
    ]
  },
  recall: {
    line: "Test every constraint when the choice is made, from O(1) marks; undo the marks on the way back (or pass masks by value). Prune by feasibility, bounds and symmetry; place the most constrained or largest items first; stop at the first answer when one is enough.",
    cards: [
      { front: "Which cues point to pruning and constraint search?", back: "Place items so that no two conflict (queens, digits, bookings), find a path that spells or satisfies something, or split items into equal groups, with small boards or n up to about 15–20." },
      { front: "N-Queens: which three marks does a queen at (r, c) set?", back: "cols[c], diag[r + c] and anti[r − c + n − 1]; both diagonal arrays have 2n − 1 slots." },
      { front: "Word search: why restore the cell after exploring it, unlike flood fill?", back: "The cell may belong to another path that starts elsewhere or reaches it in a different order; a mark left behind makes later starts fail." },
      { front: "What does pruning cost and save in an exponential search?", back: "Each test is O(1) from the marks; a test that fires at depth d removes the whole subtree below, up to b^(h − d) nodes. Order (largest or most constrained first) makes tests fire early." },
      { front: "Bitmask N-Queens: how do you get the safe columns and the lowest one?", back: "free = ~(cols | left | right) & ((1 << n) − 1); bit = free & −free; the next row gets (left | bit) << 1 and (right | bit) >> 1." }
    ]
  },
  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 5 (backtracking and pruning the search)", url: "https://cses.fi/book/book.pdf" },
    { title: "Knuth, Dancing Links (exact cover search with O(1) undo)", url: "https://arxiv.org/abs/cs/0011047" },
    { title: "Java SE 21 API: Integer.numberOfTrailingZeros and Integer.bitCount", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html#numberOfTrailingZeros(int)" }
  ],
  quick: [
    { type: "single", q: "N-Queens with boolean arrays: why is the anti-diagonal of (r, c) stored at index r − c + n − 1?",
      options: [
        { t: "r − c ranges from −(n − 1) to n − 1; adding n − 1 maps it to 0 … 2n − 2, so it can index an array", ok: true, why: "Every anti-diagonal keeps its own slot, and no index is negative." },
        { t: "So that the two diagonal arrays never use the same index", ok: false, why: "They are separate arrays; sharing index values between them does no harm." },
        { t: "Because r − c is the column of the queen in the next row", ok: false, why: "It identifies the line, not a column; the next row's attacked column is c + 1 or c − 1." }
      ] },
    { type: "short", q: "The equal-split search must place 12 items into 4 groups. The items add up to 62. What should it return, and how quickly?",
      answers: ["false", "false at once", "false, before searching", "false immediately"], why: "62 is not divisible by 4, so no split into equal sums exists: return false before the search starts, a bound that prunes the whole tree." },
    { type: "single", q: "Which change prunes an equal-split search the most, without risking a wrong answer?",
      options: [
        { t: "Place the largest items first and try an item in only one of several groups with equal loads", ok: true, why: "Both are safe: the order changes nothing about which splits exist, and groups with equal loads are interchangeable. Measured: 45 702 calls drop to 76." },
        { t: "Stop as soon as one group reaches the target", ok: false, why: "The other groups still have to be filled; stopping there would report a split that does not exist." },
        { t: "Place the smallest items first", ok: false, why: "Small items fit almost anywhere, so failures show up deep in the tree, where a cut saves the least." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Place items so that no two conflict: queens, Sudoku digits, platform or crew assignments",
      "Find a path in a grid that spells a word or visits cells under a rule, each cell at most once",
      "Split items into k groups with equal sums, or cut a string into pieces that each obey a rule",
      "Small sizes (a 9 × 9 board, n ≤ 15–20 items) and \"return any\", \"return all\" or \"is it possible\""
    ],
    not: [
      "Not when cells or nodes may be shared freely and only reachability matters: flood fill marks once and never unmarks (M18)",
      "Not when the same state repeats with an answer that does not depend on the path: memoise it (17.4) or use DP",
      "Not when many words must be found on one board: build a trie of the words and search once (16.3)"
    ]
  },
  idea: "Place one item at a time, test every constraint at the moment of the choice from marks kept in O(1), and abandon a branch as soon as a test proves it cannot lead to an answer.",
  invariant: "// the items placed so far satisfy every constraint, and the marks describe exactly those items",
  correctness: `<p><b>Pruning loses no answer.</b> Each test rejects a choice only when every completion of it breaks a rule. For N-Queens, a queen on an attacked square attacks an earlier queen in every completion. For word search, a wrong letter or a used cell breaks the path in every extension. For equal splits, a load above total / k can never come down, because loads only grow as items are added. For symmetry, two groups with equal loads can be swapped in any completion, so if placing the item in the first one fails, placing it in the second fails too. So the search still reaches every answer that the full tree contains.</p>
<p><b>The marks are exact</b> (the invariant, by induction on the depth). At the root nothing is placed and nothing is marked. Choosing sets exactly the marks of the new item; the recursive call returns with the marks unchanged (lesson 17.1's argument); un-choosing clears exactly those marks again. So at every call the marks describe exactly the items on the current route, and an O(1) test against them is the same as testing against every placed item.</p>
<p><b>Only answers are recorded.</b> A complete placement passed every test as each of its items was placed, and the tests cover every rule (for N-Queens: same column, same diagonal, same anti-diagonal, with rows distinct by construction), so it is an answer. Returning <code>true</code> at the first complete placement is correct when one answer is enough, because the result does not depend on which answer was found.</p>`,
  cost: `<p><b>Worst case.</b> Pruning changes the constants, not the class: N-Queens is bounded by n! leaves, word search by m·n · 4 · 3<sup>L − 1</sup> paths for a word of length L, an equal split by kⁿ placements. The real cost is the number of nodes the tests let through, which is why it is measured rather than derived. Measured here: N-Queens makes 2 057 calls for n = 8 and 856 189 for n = 12; the equal split makes 76 calls with all three rules.</p>
<p><b>Per node.</b> Each test is O(1): three array reads for N-Queens, a bounds check and one character comparison for word search, one addition and comparison for a split. A node of N-Queens loops over n columns, so the time is O(n · calls), plus O(n²) per recorded board for building the strings. With bitmasks a node loops only over the safe columns, one <code>free &amp;= free - 1</code> step each.</p>
<p><b>Space.</b> The marks: O(n) booleans for N-Queens, 3 × 9 × 10 for Sudoku, the board itself for word search (marking in place needs no extra array), k loads for a split. The recursion is as deep as the number of items placed: n for N-Queens, at most L + 1 for word search, n + 1 for a split. Precomputing <code>isPal</code> for palindrome cuts costs O(n²) time and space once.</p>`,
  template: {
    file: "practice/templates/m17-l3.java",
    varies: `<p>What varies between problems: <b>the item placed per level</b> (a queen per row, a letter per step, an item per group, a piece per cut), <b>the marks</b> (boolean arrays, bitmasks passed by value, the grid itself, group loads), <b>the tests</b> (feasibility, bounds such as <code>load + item &lt;= target</code>, symmetry), <b>the order</b> (largest or most constrained first), and <b>the goal</b> (return <code>true</code> at the first answer, or record every answer and continue).</p>`
  },
  trace: {
    widget: "recursion", engine: "n-queens",
    input: { n: 4 },
    intro: `<p>Predict each step of N-Queens for n = 4: which column of the current row is safe, when a row has no safe square and the search backs out, and which marks are cleared on the way. The visualiser keeps the marks in sets so that you can read them; the template uses boolean arrays. Notice that the whole first branch, a queen in the corner, never reaches the last row: both of its continuations run out of safe squares.</p>`,
    second: { input: { n: 3 }, columns: ["row", "col", "queens"],
      intro: `<p>Now fill the table for n = 3 by hand: one row after every choice of a safe square and every un-choose. Three queens cannot be placed, so every branch ends in a dead end; count how many squares are ever chosen. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the equal-split search in order and indent it",
    lines: [
      { code: "static boolean place(int[] a, int i, int[] load, int target) {", indent: 0 },
      { code: "if (i == a.length) return true;", indent: 1 },
      { code: "for (int g = 0; g < load.length; g++) {", indent: 1 },
      { code: "boolean tooLong = load[g] + a[i] > target;", indent: 2 },
      { code: "if (tooLong || (g > 0 && load[g] == load[g - 1])) continue;", indent: 2 },
      { code: "load[g] += a[i];", indent: 2 },
      { code: "if (place(a, i + 1, load, target)) return true;", indent: 2 },
      { code: "load[g] -= a[i];", indent: 2 },
      { code: "}", indent: 1 },
      { code: "return false;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "boolean tooLong = load[g] + a[i] >= target;", indent: 2, defect: "off-by-one", why: "A group that reaches the target exactly is valid; >= rejects every placement that completes a group, so no split is ever found." },
      { code: "load[g] = 0;", indent: 2, defect: "state-leak", why: "Un-choose must remove only this item; resetting the group throws away the items placed in it earlier on the route." },
      { code: "if (place(a, i + 1, load, target)) break;", indent: 2, defect: "recursion", why: "break leaves the loop and then returns false, so a success found below is thrown away." }
    ]
  },
  ladder: {
    warmup: ["P0131"],
    core: ["P0079", "P0051", "P0698"],
    stretch: ["P0037", "P0212", "P0980"],
    disguised: ["P0473"],
    deeper: [
      { title: "CSES 1624 Chessboard and Queens", url: "https://cses.fi/problemset/task/1624" },
      { title: "CSES 1625 Grid Path Description", url: "https://cses.fi/problemset/task/1625" }
    ]
  },
  bugs: [{ ref: "P0079#w1" }, { ref: "P0079#w3" }, { ref: "P0051#w1" }, { ref: "P0051#w3" }],
  whatIf: [
    { q: "What if many words must be found on the same board?", a: "Searching once per word repeats almost all the work. Put the words in a trie and run one search per start cell, following trie edges and pruning when no word has the current prefix (Word Search II, lesson 16.3)." },
    { q: "What if only the number of N-Queens solutions is needed for n = 14?", a: "Count instead of building boards, keep the marks as int bitmasks, and use the mirror symmetry of the first row to halve the work. It stays exponential, so these constant factors are what make it feasible." },
    { q: "What if an equal split has 16 items and no answer exists, so pruning cannot end it early?", a: "The search may revisit the same set of placed items many times. Memoise on the set of used items as a bitmask: 2¹⁶ states, each tried with 16 items, which is bitmask DP (17.4, M23)." },
    { q: "What if a Sudoku must be checked for a unique solution?", a: "Do not stop at the first solution: keep searching and stop as soon as a second one is found. One solution means unique, zero means invalid, two means ambiguous." }
  ],
  contrast: {
    pattern: "graph-traversal",
    text: `<p><b>Backtracking on a grid or flood fill?</b> Both walk to neighbouring cells and mark them. Flood fill and BFS (M18) answer questions about reachability, such as connected regions or the shortest number of steps, and mark each cell once and for ever: O(m·n). Backtracking answers questions about paths whose cells must not repeat, such as spelling a word or visiting every free cell exactly once (980), and unmarks a cell when it backs out, so a cell can lie on many paths and the cost is exponential in the path length. The cue is "each cell at most once in the path" together with small sizes: that needs unmarking.</p>`
  }
};
