// Lesson 8.5 · Two dimensions and real numbers. Outputs below come from Java 21 runs of the files in
// practice/examples/m08-l5/.
const BOARD = [[330, 345, 410, 465], [525, 600, 615, 640], [705, 790, 815, 900]];
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const boardCells = BOARD.map((row, r) => row.map((v, c) => { const id = r * 4 + c; return `<rect class="${id === 6 ? "c-hl" : "c-box"}" x="${40 + c * 120}" y="${30 + r * 56}" width="110" height="46" rx="6"/><text class="t" x="${95 + c * 120}" y="${52 + r * 56}" text-anchor="middle">${hhmm(v)}</text><text class="t-s" x="${95 + c * 120}" y="${69 + r * 56}" text-anchor="middle">id ${id}</text>`; }).join("")).join("");
const FARE = [[90, 140, 260, 410], [120, 190, 330, 520], [150, 240, 395, 640], [185, 300, 470, 760]];
const WALK = { "3,0": 1, "3,1": 2, "2,1": 3, "2,2": 4, "1,2": 5, "0,2": 6 };
const fareCells = FARE.map((row, r) => row.map((v, c) => { const step = WALK[r + "," + c]; return `<rect class="${v <= 250 ? "c-hl" : "c-box"}" x="${40 + c * 96}" y="${30 + r * 52}" width="84" height="42" rx="6"/><text class="t" x="${82 + c * 96}" y="${57 + r * 52}" text-anchor="middle">${v}</text>${step ? `<text class="t-s t-b" x="${48 + c * 96}" y="${44 + r * 52}">${step}</text>` : ""}`; }).join("")).join("");

export default {
  id: "m08-l5",
  minutes: 60,
  label: "High priority",
  prereqs: ["m08-l4", "m05-l5"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A matrix whose rows continue one another is a sorted list folded into rows, so the 8.1 search works on it once you can turn a position into a row and a column. When rows and columns are sorted separately, positions no longer form one sorted list, but you can binary search the answer value instead and count the cells below it. And when the answer is a real number, the search halves an interval until it is narrow enough, which needs a deliberate choice of how many halvings to do.</p>`,
  analogy: {
    text: `<p>A printed departure board with four departures per row, read like a page of a book. The seventh departure is on the second row, fourth column. Searching the board is searching one long list; only the way you name a position changes.</p>`,
    limit: `<p>A board read like a book is one sorted list only because every row starts later than the row above ends. A fare chart sorted by distance down the page and by class across it does not have that property, so it needs the counting method of this lesson instead.</p>`
  },
  how: `<p><b>A matrix as a flat array (LeetCode 74).</b> If every row is sorted and every row starts above the previous row's end, reading the rows one after another gives one sorted sequence of rows · cols values. Number the cells in that order: flat id i is the cell <code>(i / cols, i % cols)</code>, dividing by the number of <i>columns</i> because a whole row of cols cells passes before the row number grows (lesson 5.5). Now run the 8.1 template over the flat ids [0, rows · cols) and read <code>matrix[mid / cols][mid % cols]</code> wherever it would read <code>nums[mid]</code>. Nothing else changes: the invariant, the proof and the O(log(rows · cols)) cost carry over. On the board of the worked example, 3 rows of 4 departures, the search for 11:40 probes ids 6, 9, 8 and 7 and lands on id 8, the cell (2, 0) at 11:45. Dividing by the 3 rows instead turns id 5 into (1, 2) instead of (1, 1): a different cell, and on other shapes an <code>ArrayIndexOutOfBoundsException</code> (P0074#w1).</p>
<p><b>Rows and columns sorted separately (LeetCode 240 and 378).</b> In the fare chart below each row and each column is sorted, but row 1 starts at ₹120, below the end of row 0, so the flat order is not sorted and the search above gives wrong answers. Two tools work instead. To find a value, walk the staircase of lesson 6.1 from a corner, O(rows + cols). To count the cells at most x, walk from the bottom-left corner: if the cell is ≤ x, the whole column above it is too, so add r + 1 and step right; otherwise the rest of the row is larger, so step up (the second diagram). For "the k-th smallest value" (378), binary search on the <i>value</i>: the answer is the smallest v with countAtMost(v) ≥ k. The count never falls as v grows, so the test is false and then true, and the first true v is always a value in the matrix, because the count only changes at matrix values. On the fare chart the 8th cheapest fare comes out as ₹260 after 9 probes, and the search agrees with a sorted copy for every k.</p>
<p><b>Square roots (LeetCode 69).</b> The integer square root of x is the largest r with r · r ≤ x, that is, the first r with r · r &gt; x, minus one. Compute the product in <code>long</code>: 46 341 · 46 341 does not fit in an int, and the int version of <code>RealSearch.java</code> answers 2 147 483 646 for x = 2 147 483 647 instead of 46 340.</p>
<p><b>Real numbers.</b> When the answer is real, such as the slowest uniform speed in km/h at which a train runs four stretches within 75 minutes, there is no next value, so the updates are <code>hi = mid</code> and <code>lo = mid</code>, never <code>mid + 1</code>, and the loop needs another way to stop. Each halving divides the width by 2, so reaching a width ε from a width W takes ⌈log₂(W/ε)⌉ halvings: 27 from W = 109 km/h to ε = 10⁻⁶, which is exactly what <code>RealSearch.java</code> counts, and 30 from W = 1 000. The safer habit is a fixed number of halvings, typically 100: the width becomes W / 2¹⁰⁰, far below any tolerance a judge asks for, and the loop always ends. A condition such as <code>while (hi - lo &gt; 1e-9)</code> can run for ever, because doubles are spaced further apart than that at large values: near 10⁹ neighbouring doubles differ by 1.19·10⁻⁷ (<code>Math.ulp(1e9)</code>), so the width stops shrinking at that gap, and the run in the worked example only stops at its safety cap of 10 000 steps.</p>`,
  diagrams: [
    {
      id: "flat-ids", title: "A board read row by row is one sorted list of flat ids",
      alt: "A board of 3 rows and 4 columns of departure times: row 0 holds 05:30, 05:45, 06:50 and 07:45 with ids 0 to 3; row 1 holds 08:45, 10:00, 10:15 and 10:40 with ids 4 to 7; row 2 holds 11:45, 13:10, 13:35 and 15:00 with ids 8 to 11. Cell id 6, 10:15, is highlighted. Below: id 6 is row 6 divided by 4, which is 1, and column 6 modulo 4, which is 2. Divide by the number of columns, 4, not by the number of rows, 3.",
      svg: `<svg viewBox="0 0 560 250" xmlns="http://www.w3.org/2000/svg">
<g>${[0, 1, 2, 3].map(c => `<text class="t-s" x="${95 + c * 120}" y="22" text-anchor="middle">column ${c}</text>`).join("")}</g>
<g>${boardCells}</g>
<text class="t t-b" x="40" y="222">id 6 is row 6 / 4 = 1, column 6 % 4 = 2: 10:15</text>
<text class="t-s" x="40" y="242">Divide by the number of columns (4), not by the number of rows (3).</text>
</svg>`
    },
    {
      id: "staircase-count", title: "Counting the fares at most ₹250 with a staircase walk",
      alt: "A 4 by 4 fare chart sorted along rows and down columns: row 0 is 90, 140, 260, 410; row 1 is 120, 190, 330, 520; row 2 is 150, 240, 395, 640; row 3 is 185, 300, 470, 760. The seven fares at most 250 are highlighted. The walk starts at the bottom-left, step 1 at 185: it is at most 250, so the whole of column 0 counts, 4 cells, and the walk moves right. Step 2 at 300 is larger, so it moves up. Step 3 at 240 counts the 3 cells of column 1 above and including it, total 7, and moves right. Steps 4, 5 and 6 at 395, 330 and 260 are all larger, so the walk moves up and leaves the chart. Count: 7.",
      svg: `<svg viewBox="0 0 600 262" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="40" y="20">rows: distance bands · columns: classes · corner numbers: the walk's steps</text>
<g>${fareCells}</g>
<text class="t-s" x="440" y="58">step 1: 185 fits,</text>
<text class="t-s" x="440" y="76">column 0 counts 4</text>
<text class="t-s" x="440" y="102">step 2: 300, go up</text>
<text class="t-s" x="440" y="128">step 3: 240 fits,</text>
<text class="t-s" x="440" y="146">column 1 counts 3</text>
<text class="t-s" x="440" y="172">steps 4 to 6: 395,</text>
<text class="t-s" x="440" y="190">330, 260: go up</text>
<text class="t t-b" x="40" y="250">Fares at most 250 (fits): 4 + 3 = 7, in at most rows + columns steps.</text>
</svg>`
    }
  ],
  example: {
    title: "A departure board, a fare chart and a speed to six decimals",
    tabs: [
      { label: "DepartureBoard.java", file: "practice/examples/m08-l5/DepartureBoard.java",
        output: "first departure at or after 10:15:\n  lo= 0 hi=12 mid= 6 -> (1, 2) 10:15\n  lo= 0 hi= 6 mid= 3 -> (0, 3) 07:45\n  lo= 4 hi= 6 mid= 5 -> (1, 1) 10:00\n  cell (1, 2) = 10:15\nfirst departure at or after 11:40:\n  lo= 0 hi=12 mid= 6 -> (1, 2) 10:15\n  lo= 7 hi=12 mid= 9 -> (2, 1) 13:10\n  lo= 7 hi= 9 mid= 8 -> (2, 0) 11:45\n  lo= 7 hi= 8 mid= 7 -> (1, 3) 10:40\n  cell (2, 0) = 11:45\nfirst departure at or after 16:40:\n  lo= 0 hi=12 mid= 6 -> (1, 2) 10:15\n  lo= 7 hi=12 mid= 9 -> (2, 1) 13:10\n  lo=10 hi=12 mid=11 -> (2, 3) 15:00\n  none: lo = rows * cols = 12\nflat id 5: (5 / 4, 5 % 4) = (1, 1) holds 10:00; dividing by the 3 rows gives (5 / 3, 5 % 3) = (1, 2), which holds 10:15\n" },
      { label: "FareTable.java", file: "practice/examples/m08-l5/FareTable.java",
        output: "fares <= 250: 7\n8th cheapest fare:\n  lo=90 hi=760 mid=425 count(<= mid)=12\n  lo=90 hi=425 mid=257 count(<= mid)=7\n  lo=258 hi=425 mid=341 count(<= mid)=10\n  lo=258 hi=341 mid=299 count(<= mid)=8\n  lo=258 hi=299 mid=278 count(<= mid)=8\n  lo=258 hi=278 mid=268 count(<= mid)=8\n  lo=258 hi=268 mid=263 count(<= mid)=8\n  lo=258 hi=263 mid=260 count(<= mid)=8\n  lo=258 hi=260 mid=259 count(<= mid)=7\n  answer 260\nsorted copy: [90, 120, 140, 150, 185, 190, 240, 260, 300, 330, 395, 410, 470, 520, 640, 760]\nbinary search on the value agrees with the sorted copy for every k: true\n" },
      { label: "RealSearch.java", file: "practice/examples/m08-l5/RealSearch.java",
        output: "isqrt(8) = 2, isqrt(2147395600) = 46340, isqrt(2147483647) = 46340\nint version: isqrt(2147483647) = 2147483646\nhours at 110 km/h = 1.1220, so the target 1.25 h is reachable\ntolerance 1e-6: 27 iterations, ceil(log2(109 / 1e-6)) = 27, speed 89.702970 km/h\n100 fixed iterations: speed 89.702970 km/h, hi - lo = 1.421e-14\ntolerance 1e-9 near 1e9: stopped by the cap after 10000 steps, b - a = 1.1920928955078125E-7, Math.ulp(1e9) = 1.1920928955078125E-7\n" }
    ],
    note: `<p>Run each with <code>java --source 21 DepartureBoard.java</code> (and likewise for the others). <code>DepartureBoard</code> is the 8.1 template over flat ids; watch each mid turn into a cell. <code>FareTable</code> binary searches fares, not positions: the probes 425, 257, 341, … are not all fares in the chart, but the search still ends on one, ₹260. <code>RealSearch</code> shows the integer square root with a long product, the int version that overflows, the speed found with a tolerance and with 100 fixed halvings (the same six decimals), and a tolerance of 10⁻⁹ near 10⁹ that never ends without the cap.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The board has 3 rows of 4 departures. Which cell holds flat id 7? Answer as <code>row column</code>.</p>`,
      answer: "1 3", accept: ["1 3", "1, 3", "(1, 3)", "(1,3)", "row 1 column 3"],
      explain: `<p>7 / 4 = 1 and 7 % 4 = 3, so id 7 is row 1, column 3: the 10:40 departure. <code>DepartureBoard.java</code> prints <code>mid= 7 -&gt; (1, 3) 10:40</code> in its search for 11:40.</p>` },
    { type: "predict", q: `<p>A real-valued search halves the interval [0, 1000] until its width is at most 10⁻⁶. How many halvings does it make?</p>`,
      answer: "30", accept: ["30", "thirty", "30 halvings"],
      explain: `<p>The width after k halvings is 1000 / 2ᵏ, and it first drops to 10⁻⁶ or below when 2ᵏ ≥ 10⁹, at k = ⌈log₂ 10⁹⌉ = ⌈29.9⌉ = 30. <code>Halvings.java</code> prints <code>30 halvings, cube root of 500 = 7.937006</code>.</p>` },
    { type: "fixbug", q: `<p>This search for √(10¹⁸) never ends. Replace the line marked under test so that it always ends with the right answer.</p>`,
      code: "double lo = 0, hi = 1e18;\nwhile (hi - lo > 1e-9) {               // the line under test\n    double mid = lo + (hi - lo) / 2;\n    if (mid * mid >= 1e18) hi = mid;\n    else lo = mid;\n}",
      answer: "for (int step = 0; step < 100; step++) {",
      accept: ["for (int step = 0; step < 100; step++) {", "for (int step = 0; step < 100; step++)", "for (int i = 0; i < 100; i++) {", "for (int i = 0; i < 100; i++)", "for (int it = 0; it < 100; it++) {", "for (int iter = 0; iter < 100; iter++) {"],
      explain: `<p>Near 10⁹ neighbouring doubles are 1.19·10⁻⁷ apart, so once lo and hi are neighbours, mid equals one of them and the width can never fall below 10⁻⁹. A fixed 100 halvings always ends: <code>UlpStall.java</code> prints <code>100 halvings: hi = 1.0E9, hi - lo = 1.1920928955078125E-7</code>, one gap between doubles. A relative tolerance such as <code>hi - lo &gt; 1e-9 * hi</code> would also end.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m08-l5/Halvings.java", run: true, output: "30 halvings, cube root of 500 = 7.937006\n" },
    { file: "practice/examples/m08-l5/UlpStall.java", run: true, output: "100 halvings: hi = 1.0E9, hi - lo = 1.1920928955078125E-7\nMath.ulp(89.7) = 1.4210854715202004E-14\nMath.ulp(4096.0) = 9.094947017729282E-13\nMath.ulp(8192.0) = 1.8189894035458565E-12\nMath.ulp(1.0E9) = 1.1920928955078125E-7\nMath.ulp(1.0E12) = 1.220703125E-4\n" }
  ],
  mistakes: [
    { mistake: `<p>Converting a flat id with the number of rows: <code>matrix[mid / rows][mid % rows]</code>.</p>`, fix: `<p>A row holds cols cells, so the row is <code>mid / cols</code> and the column <code>mid % cols</code>. With rows, a one-row matrix [[1, 3]] reads <code>matrix[1]</code> and throws (P0074#w1). Test a non-square matrix, where the two differ.</p>` },
    { mistake: `<p>Reading the landing cell after the loop without checking <code>lo &lt; rows * cols</code>.</p>`, fix: `<p>A target above every value ends the search at lo = rows · cols, which is not a cell (P0074#w3). Check the bound first, as for <code>nums[lo]</code> in 8.1.</p>` },
    { mistake: `<p>Running the flat search on a matrix whose rows and columns are sorted but whose rows overlap (LeetCode 240).</p>`, fix: `<p>The flat order is then not sorted, so the invariant fails. Use the staircase walk from a corner for a search, O(rows + cols), and binary search on the value with a staircase count for the k-th smallest (378).</p>` },
    { mistake: `<p>Computing <code>mid * mid</code> in an int for a square root.</p>`, fix: `<p>Any mid above 46 340 overflows, and the int version answers 2 147 483 646 for x = 2 147 483 647. Write <code>(long) mid * mid</code>, or keep lo, hi and mid in long.</p>` },
    { mistake: `<p>Writing <code>lo = mid + 1</code> in a real-valued search, or stopping with <code>while (hi - lo &gt; eps)</code> for a tiny eps.</p>`, fix: `<p>On doubles, + 1 jumps a whole unit and can skip the answer; use <code>lo = mid</code>. And an eps below the gap between doubles near the answer never ends: loop a fixed 100 times, or use a relative tolerance.</p>` }
  ],
  production: `<p>Numeric code stores matrices and images as one flat array in row-major order, with cell (r, c) at <code>r * cols + c</code>, because one array is faster to allocate and walk than an array of rows; Java's own image buffers keep pixels this way, and numeric libraries do the same for matrices. The arithmetic of this lesson is therefore everyday code, and dividing by the wrong dimension is a classic image-processing bug. Bisection is the safe fallback of root finding: SciPy's <code>brentq</code>, for example, combines bisection's guaranteed halving with faster interpolation steps, and spreadsheet functions such as IRR solve for an interest rate numerically, where bisection works whenever the net present value is monotone in the rate. Binary search on a value with a counting check is also one way to find a percentile without sorting everything: count how many measurements fall below a guess and adjust the guess. In Rail Saathi, the departure board, the k-th cheapest fare in a chart and the uniform speed that fits a timetable are the worked example.</p>`,
  deeper: `<p><b>Two searches instead of one.</b> For 74 you can also find the last row whose first value is at most the target, then search inside that row: O(log rows + log cols), the same cost, with two boundaries to get right (P0074#w2 picks the row with the wrong boundary). When rows · cols could pass 2³¹ − 1, the two-search version avoids long flat ids.</p>
<p><b>The k-th smallest without the value search.</b> A min-heap seeded with the first cell of each row, polled k times, costs O(k log rows) (lesson 12.3). For k near rows · cols, the value search, O((rows + cols) log(max − min)), is faster; for small k the heap is.</p>
<p><b>A multiplication table (CSES 2422).</b> The n × n table with cell i · j is sorted along rows and columns but too large to store when n = 10⁶. Count the cells at most x row by row as Σ min(n, x / i), O(n), and binary search on x: the same method with a formula instead of a walk.</p>
<p><b>How precise is a double?</b> A double has 53 significant bits, about 15 to 16 decimal digits, so the gap to its neighbour is between about 1.1·10⁻¹⁶ and 2.2·10⁻¹⁶ times its size. <code>UlpStall.java</code> prints the gaps: 1.42·10⁻¹⁴ near 89.7, 1.82·10⁻¹² at 8 192, 1.19·10⁻⁷ near 10⁹ and 1.22·10⁻⁴ near 10¹². An absolute tolerance must be larger than that spacing at the answer's size; a relative tolerance, or a fixed number of halvings, avoids the question. When a judge accepts an absolute or relative error of 10⁻⁶, 60 to 100 halvings are standard.</p>
<p><b>Faster than halving.</b> Newton's method roughly doubles the number of correct digits per step, but it needs a derivative and a good starting point, and it can diverge. Bisection gains exactly one bit per step and cannot fail on a monotone function, which is why libraries keep it as the fallback.</p>`,
  interview: {
    answer: `<p>"Each row is sorted and each row starts after the previous one ends, so if I read the rows one after another the whole matrix is one sorted list of m times n values. I don't need to build it: flat index i is row i divided by the number of columns and column i mod the number of columns. So I run the usual lower-bound binary search over flat indices zero to m times n, with the invariant that everything before lo is smaller than the target and everything from hi on is at least the target, reading the cell for mid each time. When lo meets hi I check that lo is inside the matrix and that its cell equals the target. That's O(log(mn)) time and O(1) space, at most fourteen probes for a hundred by a hundred. If the matrix were only sorted along rows and columns, the flat order wouldn't be sorted, so I'd use the staircase walk from the top-right corner instead, O(m + n), and for the k-th smallest I'd binary search on the value and count cells below it with that walk."</p>`,
    followups: [
      { q: "What changes if the answer is a real number with a tolerance of 10⁻⁶?", a: "There's no next value, so I set lo or hi to mid, never mid plus one, and I stop after a fixed number of halvings, about a hundred, or after ⌈log₂(range / 10⁻⁶)⌉ of them. I avoid while (hi − lo > eps) with a tiny eps, because near large values the doubles are spaced further apart than eps and the loop never ends." },
      { q: "How do you find the k-th smallest element of a matrix sorted along rows and columns?", a: "Binary search on the value between the smallest and the largest cell. For a guess v, count the cells at most v with a staircase walk from the bottom-left corner in O(m + n); the first v with count ≥ k is the answer, and it's always a cell value because the count only changes at cell values. That's O((m + n) log(max − min))." }
    ]
  },
  recall: {
    line: "Rows continue each other: search flat ids [0, m·n) reading cell (i / cols, i % cols). Rows and columns sorted: staircase walk; k-th smallest = smallest v with countAtMost(v) ≥ k. Reals: lo = mid or hi = mid, ⌈log₂(W/ε)⌉ halvings, or a fixed 100.",
    cards: [
      { front: "Which cue tells you a matrix can be searched as one flat sorted array?", back: "Each row is sorted and each row starts above the previous row's end (LeetCode 74). Then flat id i is cell (i / cols, i % cols), and the 8.1 search runs over [0, rows · cols)." },
      { front: "How do you find the k-th smallest value in a matrix sorted along rows and columns?", back: "Binary search on the value: the smallest v with countAtMost(v) ≥ k, where the count is a staircase walk from the bottom-left corner in O(rows + cols). Total O((rows + cols) log(max − min))." },
      { front: "How many halvings take a real interval of width W to a width ε?", back: "⌈log₂(W/ε)⌉: 27 for 109 down to 10⁻⁶, 30 for 1 000. Or loop a fixed 100 times, which always ends." },
      { front: "Why can while (hi - lo > 1e-9) run for ever?", back: "Near 10⁹ neighbouring doubles are 1.19·10⁻⁷ apart (Math.ulp(1e9)), so the width cannot fall below that gap. Use a fixed number of halvings or a relative tolerance." },
      { front: "Java trap in the integer square root?", back: "mid * mid overflows an int for mid > 46 340; the int version answers 2 147 483 646 for x = 2 147 483 647. Compute (long) mid * mid." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Binary search (continuous search)", url: "https://cp-algorithms.com/num_methods/binary_search.html" },
    { title: "Java SE 21 API: Math.ulp(double)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Math.html#ulp(double)" },
    { title: "Java Language Specification, Java SE 21: §4.2.3 Floating-Point Types and Values", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.2.3" }
  ],
  quick: [
    { type: "short", q: "A matrix has 5 rows and 8 columns. Which cell holds flat id 19? Answer as `row column`.",
      answers: ["2 3", "2, 3", "(2, 3)", "(2,3)"], why: "19 / 8 = 2 and 19 % 8 = 3: divide by the number of columns." },
    { type: "single", q: "For which matrix is the flat binary search over [0, rows · cols) correct?",
      options: [
        { t: "Every row is sorted and every row starts above the previous row's end", ok: true, why: "Then reading row after row gives one sorted sequence, which is all the template needs." },
        { t: "Every row and every column is sorted", ok: false, why: "Rows may overlap, as in LeetCode 240, so the flat order is not sorted; use the staircase walk." },
        { t: "Every row is sorted, in any order of rows", ok: false, why: "The rows are then independent sorted lists: search each one, O(rows · log cols)." }
      ] },
    { type: "single", q: "A real-valued search must stop. Which loop is always safe?",
      options: [
        { t: "for (int step = 0; step < 100; step++), with lo = mid or hi = mid", ok: true, why: "It ends after 100 halvings, and 2¹⁰⁰ shrinks any range far below the tolerances judges use." },
        { t: "while (hi - lo > 1e-12), with lo = mid or hi = mid", ok: false, why: "From 8 192 upwards neighbouring doubles are at least 1.8·10⁻¹² apart (Math.ulp(8192.0) in UlpStall.java), so for such answers the width stops shrinking and the loop never ends." },
        { t: "while (lo < hi), with lo = mid + 1 or hi = mid", ok: false, why: "That is the integer template; on doubles + 1 jumps a whole unit and can skip the answer." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A matrix where every row starts above the previous row's end, and O(log(m·n)) is required",
      "The k-th smallest value, or how many values are at most x, in a matrix sorted along rows and columns",
      "A square root, cube root or other inverse of an increasing function, as an integer or to a precision",
      "A real-valued answer with a tolerance such as 10⁻⁶ and a check that is monotone in the answer"
    ],
    not: [
      "Not the flat search when only rows and columns are sorted (240): use the staircase walk, O(m + n)",
      "Not bisection when a closed form or a library call exists, such as Math.sqrt for a real square root",
      "Not while (hi - lo > eps) with an eps smaller than the gap between doubles at the answer's size"
    ]
  },
  idea: "Reduce the second dimension or the real line to the same first-true search: flat ids for a folded sorted array, the value itself with a counting check for a matrix sorted both ways, and a fixed number of halvings for a real answer.",
  invariant: "// flat ids below lo hold values < target, ids from hi on hold values >= target; id i is cell (i / cols, i % cols)",
  correctness: `<p><b>Flat search.</b> Within a row the values are sorted, and the last value of row r is below the first of row r + 1, so the sequence of cells in row-major order is sorted. The map from flat id i to cell (i / cols, i % cols) is a one-to-one correspondence between [0, rows · cols) and the cells, in that order. So the search is the 8.1 template on a sorted array, and its invariant, termination proof and final check apply unchanged.</p>
<p><b>Staircase count.</b> Claim: when the walk counts column c at row r (cell ≤ x), exactly r + 1 cells of column c are ≤ x. Rows 0..r are ≤ x because the column is sorted. Every row below r was left (r decreased) at some earlier column c′ ≤ c, at a cell &gt; x, and since rows are sorted all of that row from c′ on is &gt; x, including column c. When the walk leaves through the top (r &lt; 0), every row was left at a column ≤ c, so the remaining columns contain no cell ≤ x; when it leaves through the right, every column has been counted.</p>
<p><b>The k-th smallest.</b> count(v) = number of cells ≤ v never decreases as v grows, so "count(v) ≥ k" is false and then true and the template returns the first true v. Then count(v − 1) &lt; k ≤ count(v): some cell equals v (the count changed at v), fewer than k cells are below v, and at least k are at most v, so v is the k-th smallest.</p>
<p><b>Real values.</b> Invariant: ok(lo) is false (or lo is the left end) and ok(hi) is true, so the boundary lies in [lo, hi]. Each halving keeps it, with <code>hi = mid</code> or <code>lo = mid</code>, and halves the width, so after k halvings the answer hi is within W / 2ᵏ of the true boundary. In floating point mid stays within [lo, hi], so the invariant survives rounding; only the width may stop shrinking at the gap between doubles, which is why the loop must count halvings or use a relative tolerance.</p>`,
  cost: `<p><b>Flat search:</b> at most ⌊log₂(rows · cols)⌋ + 1 probes, each O(1) (a division, a remainder and two array reads): 14 for 100 × 100. O(1) space; building a real flat array would cost O(rows · cols) for nothing.</p>
<p><b>Staircase walk:</b> each step moves up or right, so at most rows + cols steps. <b>k-th smallest:</b> ⌊log₂(max − min)⌋ + 1 probes of O(rows + cols) each: for LeetCode 378 with n = 300 and values in [−10⁹, 10⁹], about 32 · 600 ≈ 1.9·10⁴ steps, against sorting all 9·10⁴ cells in O(n² log n).</p>
<p><b>Square root:</b> at most 32 probes for an int, each one long multiplication. <b>Real search:</b> ⌈log₂(W/ε)⌉ checks, or a fixed 100: 27 or 100 evaluations of a four-stretch time formula in the worked example. With an O(n) check that is O(n log(W/ε)), or O(100 n).</p>
<p><b>Java.</b> <code>int[][]</code> is an array of row arrays, so <code>matrix[r][c]</code> is two reads; the flat id saves building anything. <code>Math.ulp(x)</code> tells you the gap between doubles at x when you choose a tolerance.</p>`,
  template: {
    file: "practice/templates/m08-l5.java",
    varies: `<p>What varies is the <b>mapping</b> from search index to data (flat id to cell, a value to a count, a real number to a check) and the <b>stopping rule</b>: <code>lo &lt; hi</code> on integers, a fixed number of halvings on reals. For a matrix sorted both ways, the count (a staircase walk, or a formula such as Σ min(n, x / i)) is the part you design; the value search around it is the 8.1 template with long bounds.</p>`
  },
  trace: {
    widget: "binary-search", engine: "closed-search",
    input: { nums: [330, 345, 410, 465, 525, 600, 615, 640, 705, 790, 815, 900], target: 790 },
    intro: `<p>This is the departure board of the worked example read row by row, 3 rows of 4, searched with the closed convention for the departure at exactly 790 (13:10). The visualiser shows the flat list; at every step, also say which cell (mid / 4, mid % 4) the probe reads. Predict mid and which bound moves.</p>`,
    second: { input: { nums: [330, 345, 410, 465, 525, 600, 615, 640, 705, 790, 815, 900], target: 620 }, columns: ["lo", "hi", "mid", "nums[mid]"],
      intro: `<p>Now search the same board for 620 (10:20), which is not on it, without the visualiser. Fill one row each time the loop picks mid, write the cell next to each row, and check that the loop ends with lo &gt; hi.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the flat matrix search",
    code: "static boolean contains(int[][] matrix, int target) {\n    int rows = matrix.length, cols = matrix[0].length;\n    int lo = 0, hi = [[1]];\n    while (lo < hi) {\n        int mid = lo + (hi - lo) / 2;\n        int r = [[2]], c = [[3]];\n        if (matrix[r][c] >= target) hi = mid;\n        else lo = mid + 1;\n    }\n    return [[4]] && matrix[lo / cols][lo % cols] == target;\n}",
    blanks: [
      { answer: "rows * cols", options: ["rows * cols", "rows", "rows + cols"], why: "The flat ids run over every cell, [0, rows · cols). rows covers only the first few cells, and rows + cols is a staircase walk's step count, not a number of cells." },
      { answer: "mid / cols", options: ["mid / cols", "mid / rows", "mid % cols"], why: "Each row holds cols cells, so the row number is mid / cols. Dividing by rows reads the wrong cell or out of bounds (P0074#w1)." },
      { answer: "mid % cols", options: ["mid % cols", "mid % rows", "mid / cols"], why: "The position inside the row is the remainder after whole rows, mid % cols." },
      { answer: "lo < rows * cols", options: ["lo < rows * cols", "lo <= rows * cols", "lo > 0"], why: "lo = rows · cols means \"no cell is large enough\" and is not a cell; check it before reading (P0074#w3). lo > 0 rejects a target in the very first cell." }
    ]
  },
  ladder: {
    warmup: ["P0069"],
    core: ["P0074", "P0378"],
    stretch: ["P0240", "P0004"],
    disguised: ["P0719"],
    deeper: [
      { title: "CSES 2422 Multiplication Table", url: "https://cses.fi/problemset/task/2422" },
      { title: "Codeforces 780B The Meeting Place Cannot Be Changed (a real-valued answer)", url: "https://codeforces.com/problemset/problem/780/B" }
    ]
  },
  bugs: [{ ref: "P0074#w1" }, { ref: "P0074#w2" }, { ref: "P0074#w3" }],
  whatIf: [
    { q: "What if rows · cols could exceed 2³¹ − 1?", a: "Keep lo, hi and mid in long and cast the row and column back to int, or use two searches: first the row (the last row whose first value is at most the target), then the column inside it." },
    { q: "What if only the rows are sorted, with no order between rows?", a: "There is no global order, so search each row on its own: O(rows · log cols). For the k-th smallest, a min-heap of row heads gives O(k log rows)." },
    { q: "What if the answer can be 10¹² and the judge wants an absolute error of 10⁻⁶?", a: "Near 10¹² neighbouring doubles are about 1.2·10⁻⁴ apart (Math.ulp(1e12)), so an absolute 10⁻⁶ cannot even be represented there and a while (hi − lo > 1e-6) loop would never end. Judges with such answers accept a relative error too; use a fixed number of halvings and print enough digits." },
    { q: "What if the function is increasing but you need an x with f(x) exactly equal to y, over the integers?", a: "Search for the first x with f(x) ≥ y, then check f(x) == y; if not, no integer solution exists. It is the lower bound with an equality check, as for an exact match in an array." }
  ],
  contrast: {
    pattern: "two-pointers",
    text: `<p><b>Flat binary search, or the staircase walk?</b> Both search sorted matrices. If every row starts above the previous row's end (74), the matrix is one sorted list and binary search over flat ids is O(log(m · n)). If only rows and columns are sorted (240), rows overlap and the flat order means nothing; the walk from a corner of lesson 6.1, two pointers on a grid, is O(m + n) and correct. Read the guarantee about row starts before choosing: it is the whole difference between the two problems.</p>`
  }
};
