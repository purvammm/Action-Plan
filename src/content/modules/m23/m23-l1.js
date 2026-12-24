// Lesson 23.1 · Two-string DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m23-l1/. The trace uses the dp/lcs engine; the edit-distance engine returns in
// lesson 23.2 for the reconstruction table.

// The LCS table, computed here so that the diagram and its description cannot disagree.
function lcs(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const path = [[a.length, b.length]], picked = [];
  for (let i = a.length, j = b.length; i > 0 && j > 0;) {
    if (a[i - 1] === b[j - 1]) { picked.push([i, j]); i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
    path.push([i, j]);
  }
  return { dp, path, picked };
}
const A = "rail", B = "trial", T = lcs(A, B);
const onPath = (i, j) => T.path.some(p => p[0] === i && p[1] === j);
const isPick = (i, j) => T.picked.some(p => p[0] === i && p[1] === j);
const CW = 52, CH = 34, X0 = 96, Y0 = 52;
const tableSvg = () => {
  let s = "";
  [""].concat([...B]).forEach((ch, j) => { s += `<text class="t t-b" x="${X0 + j * CW + CW / 2}" y="${Y0 - 22}" text-anchor="middle">${ch}</text><text class="t-s" x="${X0 + j * CW + CW / 2}" y="${Y0 - 6}" text-anchor="middle">j=${j}</text>`; });
  [""].concat([...A]).forEach((ch, i) => { s += `<text class="t t-b" x="${X0 - 40}" y="${Y0 + i * CH + 22}" text-anchor="middle">${ch}</text><text class="t-s" x="${X0 - 12}" y="${Y0 + i * CH + 22}" text-anchor="end">${i}</text>`; });
  T.dp.forEach((row, i) => row.forEach((v, j) => {
    const cls = isPick(i, j) ? "c-hl" : onPath(i, j) ? "c-alt" : (i === 0 || j === 0) ? "c-mute" : "c-box";
    s += `<rect class="${cls}" x="${X0 + j * CW + 2}" y="${Y0 + i * CH + 2}" width="${CW - 4}" height="${CH - 4}" rx="5"/><text class="t" x="${X0 + j * CW + CW / 2}" y="${Y0 + i * CH + 22}" text-anchor="middle">${v}</text>`;
  }));
  return s;
};

export default {
  id: "m23-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m22-l1", "m22-l7"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Two-string DP answers a question about two sequences, such as "how much do they have in common?" or "how many single-letter edits turn one into the other?", by answering it for every pair of prefixes: the first i letters of one and the first j letters of the other. Each answer comes from at most three smaller ones, so the work is a table with one cell per pair. Walking back through the table from the last cell rebuilds the answer itself: the shared letters, or the list of edits.</p>`,
  analogy: {
    text: `<p>Two passengers write down, in order, the landmarks they remember from the same Mumbai–Pune journey. Each forgot some and noticed some that the other did not. To find the longest story they agree on, compare the ends of the two lists. If both end with Pune, Pune is shared, and you compare what comes before it. If they end differently, at least one of the two last landmarks is not shared, so you try dropping each one and keep the better result.</p>`,
    limit: `<p>A person would pair landmarks at the first chance, but an early pairing can block two later ones: in "cab" against "abc", pairing the c leaves nothing, while "ab" was possible. The table tries both drops for every pair of prefixes, which is why it is correct and why it costs O(n · m).</p>`
  },
  how: `<p><b>The state is a pair of prefixes.</b> Take a of length n and b of length m. Let <code>dp[i][j]</code> answer the question for <code>a[0..i)</code> and <code>b[0..j)</code>, the first i letters of a and the first j letters of b. Every decision a solution makes is about the last letters: pair them, or leave one of them out. Removing a last letter turns a prefix into a shorter prefix, so pairs of prefixes are the only subproblems that ever appear: (n + 1)(m + 1) of them, counting the empty prefixes in row 0 and column 0. Mind the index shift: the prefix of length i ends at <code>a.charAt(i - 1)</code>.</p>
<p><b>Longest common subsequence (1143).</b> A subsequence keeps letters in order but may skip any of them. <code>dp[i][j]</code> is the length of a longest common subsequence (LCS) of the two prefixes. If the last letters are equal, some LCS pairs them, so <code>dp[i][j] = dp[i - 1][j - 1] + 1</code>. If they differ, they cannot be paired with each other, so at least one of them is unused: <code>dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])</code>. Row 0 and column 0 are 0, and the answer is <code>dp[n][m]</code>.</p>
<p><b>Three arrows into every cell.</b> A cell reads at most three neighbours: the diagonal ↖ (both last letters used), up ↑ (a's last letter left out) and left ← (b's last letter left out). All three lie in the row above or to the left in the same row, so filling the table row by row, left to right, always reads finished cells. Column by column works too, and so do anti-diagonals; right to left does not, because the left neighbour would still be empty. The visualiser below draws these arrows for every cell you predict.</p>
<p><b>Edit distance (72).</b> <code>dp[i][j]</code> is the fewest single-letter inserts, deletes and replacements that turn <code>a[0..i)</code> into <code>b[0..j)</code>. Same table, new meaning for each arrow: ↖ keeps a matching letter (cost 0) or replaces a's last letter by b's (cost 1); ↑ deletes a's last letter; ← inserts b's last letter. On a match, <code>dp[i][j] = dp[i - 1][j - 1]</code>; on a mismatch, 1 plus the smallest of the three. The base cases differ from LCS: <code>dp[i][0] = i</code> (delete everything) and <code>dp[0][j] = j</code> (insert everything). A row of zeros copied from LCS claims that turning "" into "kota" is free (the third Try it task).</p>
<p><b>Reconstruction: walk back along the arrows.</b> The table stores numbers, not answers. To rebuild one answer, start at (n, m) and repeatedly step along an arrow that explains the current value. For LCS: if the letters match, the letter belongs to the answer and you go diagonally; otherwise you go to the larger of up and left. For edit distance, test keep, replace, delete and insert in turn and record the operation. Every step lowers i + j, so the walk takes at most n + m steps. When two arrows both explain a value, either choice gives an optimal answer; the tie rule only decides which one you print, so state it when the output must be unique (the lesson's code goes up on a tie). Collect letters while walking and reverse once at the end, because <code>StringBuilder.insert(0, c)</code> moves the whole content every time.</p>
<p><b>Less memory for the length alone.</b> Row i reads only row i − 1, so two arrays of m + 1 ints, <code>prev</code> and <code>cur</code>, swapped after each row, give the length in O(m) memory. With a single array, the diagonal value is the old <code>dp[j - 1]</code>, which the same row has already overwritten; save it in a variable before writing (P1143#w3 forgets this and answers 2 for "a" against "aa"). The walk back needs the whole table, or the divide-and-conquer method in Go deeper.</p>
<p><b>Neighbouring shapes.</b> Longest common <i>substring</i> (contiguous): a mismatch resets the cell to 0 and the answer is the largest cell anywhere. Shortest common supersequence: walk back the LCS table and write every letter you pass. Tokens instead of letters: the same DP compares lists of landmarks or lines of text, which is what <code>CommonLandmarks.java</code> does and what diff tools build on.</p>`,
  diagrams: [
    {
      id: "three-arrows", title: "Three arrows into one cell, and what each means",
      alt: "Cell (i, j) of a two-string table with three arrows coming in: from the diagonal cell (i − 1, j − 1), from the cell above (i − 1, j) and from the cell to the left (i, j − 1). For the longest common subsequence the diagonal is used only when a[i − 1] equals b[j − 1] and adds 1; otherwise the cell takes the larger of up and left. For edit distance the diagonal is keep (cost 0, letters equal) or replace (cost 1), up is delete a's last letter (cost 1) and left is insert b's last letter (cost 1). Every arrow comes from the row above or from the left, so row-by-row filling, left to right, is a valid order.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="40" y="40" width="120" height="64" rx="8"/><text class="t" x="100" y="70" text-anchor="middle">(i − 1, j − 1)</text><text class="t-s" x="100" y="90" text-anchor="middle">diagonal</text>
<rect class="c-box" x="200" y="40" width="120" height="64" rx="8"/><text class="t" x="260" y="70" text-anchor="middle">(i − 1, j)</text><text class="t-s" x="260" y="90" text-anchor="middle">up</text>
<rect class="c-box" x="40" y="150" width="120" height="64" rx="8"/><text class="t" x="100" y="180" text-anchor="middle">(i, j − 1)</text><text class="t-s" x="100" y="200" text-anchor="middle">left</text>
<rect class="c-hl" x="200" y="150" width="120" height="64" rx="8"/><text class="t t-b" x="260" y="186" text-anchor="middle">(i, j)</text>
<path class="ar" d="M 162 106 L 202 148"/><path class="ar" d="M 260 106 L 260 146"/><path class="ar" d="M 162 182 L 196 182"/>
<text class="t t-b" x="350" y="52">LCS</text>
<text class="t-s" x="350" y="72">diagonal + 1, only if a[i − 1] == b[j − 1]</text>
<text class="t-s" x="350" y="90">otherwise max(up, left): drop one letter</text>
<text class="t t-b" x="350" y="130">Edit distance</text>
<text class="t-s" x="350" y="150">diagonal: keep (0, equal) or replace (1)</text>
<text class="t-s" x="350" y="168">up: delete a's last letter (1)</text>
<text class="t-s" x="350" y="186">left: insert b's last letter (1)</text>
<text class="t-s" x="350" y="222">All arrows come from above or the left:</text>
<text class="t-s" x="350" y="240">fill row by row, left to right.</text>
</svg>`
    },
    {
      id: "lcs-walk", title: "The LCS table for \"rail\" and \"trial\", and the walk back",
      alt: "Rows are the prefixes of rail (empty, r, a, i, l), columns the prefixes of trial (empty, t, r, i, a, l). Row r: 0 0 1 1 1 1. Row a: 0 0 1 1 2 2. Row i: 0 0 1 2 2 2. Row l: 0 0 1 2 2 3. The answer in the corner is 3. The walk back starts at the corner: l matches l, so l is kept and the walk goes diagonally to (3, 4); i and a differ and up (2) ties with left (2), so it goes up to (2, 4); a matches a, diagonal to (1, 3); r and i differ, up is 0 and left is 1, so it goes left to (1, 2); r matches r, diagonal to (0, 1), and the walk stops. Read forwards, the kept letters spell ral, one longest common subsequence; ril is another of the same length.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
${tableSvg()}
<text class="t t-b" x="430" y="62">LCS = 3: "ral"</text>
<text class="t-s" x="430" y="86">highlighted: a match, kept</text>
<text class="t-s" x="430" y="104">shaded: the rest of the walk</text>
<text class="t-s" x="430" y="128">(3, 4): i and a differ,</text>
<text class="t-s" x="430" y="146">up 2 = left 2: the tie goes up</text>
<text class="t-s" x="430" y="170">(1, 3): r and i differ,</text>
<text class="t-s" x="430" y="188">up 0 &lt; left 1: it goes left</text>
<text class="t-s" x="430" y="212">"ril" is just as long: a tie</text>
<text class="t-s" x="430" y="230">only picks which LCS you print</text>
</svg>`
    }
  ],
  example: {
    title: "\"Did you mean?\" for station names, and the landmarks two passengers share",
    tabs: [
      { label: "StationSearch.java", file: "practice/examples/m23-l1/StationSearch.java",
        output: "\"vadodra\": did you mean \"vadodara\"? 1 edit [insert a]\n\"bhopl\": did you mean \"bhopal\"? 1 edit [insert a]\n\"kolkatta\": did you mean \"kolkata\"? 1 edit [delete t]\n\"pnue\": did you mean \"pune\"? 2 edits [replace n by u, replace u by n]\nkolkatta -> kolkata: [keep k, keep o, keep l, keep k, keep a, delete t, keep t, keep a]\n" },
      { label: "CommonLandmarks.java", file: "practice/examples/m23-l1/CommonLandmarks.java",
        output: "they agree on 4 landmarks: [Kalyan, Karjat, Lonavala, Pune]\ntwo rows for \"jaipur\" and \"jodhpur\": 4\nfirst chance for \"cab\" and \"abc\": 1, the table: 2\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. <code>StationSearch</code> fills one edit-distance table per station and keeps the closest name (the earlier station wins a tie), then walks back to list the edits. "pnue" needs two replacements because plain edit distance has no "swap two neighbours" move; Go deeper shows the extra arrow that makes it one. <code>CommonLandmarks</code> runs the same LCS table on lists of strings, compared with <code>equals</code>, and shows that matching at the first chance finds 1 where the table finds 2.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What is the length of a longest common subsequence of <code>"stone"</code> and <code>"longest"</code>?</p>`,
      answer: "3", accept: ["3", "three"],
      explain: `<p>"one" (o, n, e) appears in order in both. "st" is also common, but only 2 long, and no 4 letters of "stone" appear in order in "longest". <code>PredictLcs.java</code> fills the table and walks back: <code>length 3, walk back prints one</code>.</p>` },
    { type: "choose", q: `<p>In an edit-distance table, <code>a[i − 1]</code> and <code>b[j − 1]</code> differ and <code>dp[i][j]</code> comes from the cell above it, <code>dp[i − 1][j] + 1</code>. Which operation does that step stand for?</p>`,
      options: [
        { t: "Delete a's last letter, a[i − 1]", ok: true, why: "Moving up shortens a by one letter while b stays the same: a[i − 1] is removed and the rest of a must still become b[0..j)." },
        { t: "Insert b's last letter, b[j − 1]", ok: false, why: "That is the left arrow: b shrinks by one letter because the inserted letter supplies it." },
        { t: "Replace a[i − 1] by b[j − 1]", ok: false, why: "A replacement uses up one letter of each string, so it is the diagonal arrow." },
        { t: "Keep a[i − 1]", ok: false, why: "Keeping is free and needs equal letters; it is the diagonal arrow with cost 0." }
      ] },
    { type: "fixbug", q: `<p>This edit distance was adapted from an LCS table. It returns 1 for <code>"a"</code> → <code>"abc"</code> (the right answer is 2) and 0 for <code>""</code> → <code>"kota"</code>. Fix the line that is wrong.</p>`,
      code: "int[][] dp = new int[n + 1][m + 1];\nfor (int i = 0; i <= n; i++) dp[i][0] = i;\nfor (int j = 0; j <= m; j++) dp[0][j] = 0;\nfor (int i = 1; i <= n; i++)\n    for (int j = 1; j <= m; j++)\n        dp[i][j] = a.charAt(i - 1) == b.charAt(j - 1) ? dp[i - 1][j - 1]\n                 : 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));",
      answer: "for (int j = 0; j <= m; j++) dp[0][j] = j;",
      accept: ["for (int j = 0; j <= m; j++) dp[0][j] = j;", "dp[0][j] = j;", "dp[0][j] = j"],
      explain: `<p>Row 0 is the empty prefix of a, and turning nothing into <code>b[0..j)</code> takes j inserts. With zeros, every insert at the start is free, so <code>"a"</code> → <code>"abc"</code> pays for one insert instead of two. <code>BaseRow.java</code> prints both versions: 1 against 2, and 0 against 4. Column 0 was already right; <code>"kota"</code> → <code>""</code> gives 4 either way, which is why one test is not enough.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m23-l1/PredictLcs.java", run: true, output: "length 3, walk back prints one\n" },
    { file: "practice/examples/m23-l1/BaseRow.java", run: true, output: "\"a\" -> \"abc\": base row 0 gives 1, base row j gives 2\n\"\" -> \"kota\": base row 0 gives 0, base row j gives 4\n\"kota\" -> \"\": base row 0 gives 4, base row j gives 4\n" }
  ],
  mistakes: [
    { mistake: `<p>Pairing each letter at its first chance: for every letter of a, jump to its next copy in b.</p>`, fix: `<p>An early pairing can block better ones. "cab" against "abc" pairs the c and finds 1, while "ab" gives 2 (P1143#w1). Both drops must be tried, which is exactly what the max over up and left does.</p>` },
    { mistake: `<p>On a match, adding 1 to the larger neighbour: <code>max(dp[i - 1][j], dp[i][j - 1]) + 1</code>.</p>`, fix: `<p>The neighbours may already have used one of the two equal letters, so the letter would count twice: "aa" against "a" gives 2 instead of 1 (P1143#w2). A match extends the diagonal, the only cell that has used neither letter.</p>` },
    { mistake: `<p>Shrinking the table to one row and reading <code>dp[j - 1]</code> as the diagonal.</p>`, fix: `<p>By the time column j is written, <code>dp[j - 1]</code> already belongs to the new row (P1143#w3: "a" against "aa" gives 2). Keep two rows, or save the old <code>dp[j - 1]</code> in a variable before overwriting it.</p>` },
    { mistake: `<p>Copying LCS's zero row and column into edit distance.</p>`, fix: `<p>The empty prefix needs i deletes or j inserts: <code>dp[i][0] = i</code>, <code>dp[0][j] = j</code>. Test "" against a non-empty word in both directions; one direction alone can hide the bug.</p>` },
    { mistake: `<p>Mixing prefix lengths and indices: <code>a.charAt(i)</code> in a loop where i runs from 1 to n.</p>`, fix: `<p>The prefix of length i ends at index i − 1, so the code compares <code>a.charAt(i - 1)</code>; with <code>charAt(i)</code> the last row throws <code>StringIndexOutOfBoundsException</code>. Name the loop variable after the prefix length and say so in a comment.</p>` }
  ],
  production: `<p>Two-string DP is the core of comparing text. GNU <code>diff</code> and <code>git diff</code> use Myers' O(ND) algorithm, a fast way to find a longest common subsequence of lines when the two files are similar (D is the number of changed lines), and Git also offers the patience and histogram variants. Spell checkers and "did you mean" search rank candidates by Levenshtein distance, the edit distance of this lesson: PostgreSQL's <code>fuzzystrmatch</code> extension provides <code>levenshtein()</code>, Apache Commons Text has <code>LevenshteinDistance</code> with an optional threshold, and Lucene's <code>FuzzyQuery</code> matches terms within at most 2 edits, counting a swap of neighbouring letters as one edit by default. Bioinformatics aligns DNA and protein sequences with the same table and weighted moves: Needleman–Wunsch for whole sequences and Smith–Waterman for the best matching parts. The trade-off at scale is the O(n · m) cost per pair: Rail Saathi's station search can afford one small table per station name, but a search engine with millions of terms cannot, so it bounds the distance (only cells near the diagonal) or compiles the query into a Levenshtein automaton that walks the term dictionary once.</p>`,
  deeper: `<p><b>Reconstruction in linear memory.</b> Hirschberg's method (1975) splits a in the middle, computes the last LCS row of the top half going forwards and of the bottom half going backwards, picks the column where their sum is largest, and recurses on the two halves. It keeps O(n · m) time but needs only O(n + m) memory, and it rebuilds the LCS itself, not only its length.</p>
<p><b>When the strings are similar.</b> If the edit distance is at most k, every cell on an optimal path satisfies |i − j| ≤ k, so a band of 2k + 1 diagonals is enough: O(k · n) time. Myers' diff algorithm uses the same idea for insert-and-delete edits, exploring diagonals in order of cost.</p>
<p><b>Permutations: LCS becomes LIS.</b> If a and b are permutations of the same n values, replace every value of a by its position in b. A common subsequence is then an increasing subsequence of the new array, so the LCS is a longest increasing subsequence: O(n log n) with the tails array of lesson 22.5, instead of O(n²).</p>
<p><b>Bit-parallel LCS.</b> Each row of the LCS table differs from the previous one by a 0/1 step pattern that fits in machine words, and a few word operations update 64 cells at once: O(n · m / 64) (Allison and Dix, 1986; Hyyrö, 2004). It is how some contest solutions handle 50 000 × 50 000.</p>
<p><b>A swap as one edit.</b> The "optimal string alignment" distance adds a fourth arrow from (i − 2, j − 2), with cost 1, when <code>a[i − 1] == b[j − 2]</code> and <code>a[i − 2] == b[j − 1]</code>. "pnue" → "pune" then costs 1. Lucene's fuzzy matching counts swaps this way by default.</p>
<p><b>More strings.</b> The LCS of three strings needs a three-dimensional table, O(n · m · p); for k strings the table grows as the product of the lengths, and the general problem is NP-hard when k is part of the input.</p>`,
  interview: {
    answer: `<p>"Both strings matter, so I'd define the state on pairs of prefixes: dp[i][j] is the length of the longest common subsequence of the first i letters of text1 and the first j letters of text2. Row zero and column zero are zero, because an empty prefix shares nothing. For a cell, I look at the two last letters. If they're equal, some longest subsequence pairs them, so it's the diagonal plus one. If they differ, one of them isn't used, so it's the larger of the cell above and the cell to the left. Every cell reads the row above or the cell to its left, so I fill row by row, and the answer is in the bottom-right corner. That's O(n times m) time; for the length alone I keep two rows, O(m) memory. If they ask for the subsequence itself, I keep the full table and walk back from the corner: diagonal on a match, otherwise towards the larger neighbour. I'd test no common letter, identical strings, one letter against many, and 'cab' against 'abc', which breaks the greedy first-match idea."</p>`,
    followups: [
      { q: "How would you turn this into edit distance?", a: "Same table and arrows, different meaning: the cell is the fewest edits from a[0..i) to b[0..j). Base row j and column i; on a match the diagonal, otherwise 1 plus the minimum of diagonal (replace), up (delete) and left (insert). The walk back names the operations." },
      { q: "What if both strings had 10⁵ characters?", a: "10¹⁰ cells is too slow. If they are permutations, map positions and run an O(n log n) LIS. If only a small edit distance k matters, a band of 2k + 1 diagonals costs O(k · n). Otherwise bit-parallel LCS gives about n · m / 64 word operations." }
    ]
  },
  recall: {
    line: "dp[i][j] = the answer for a[0..i) and b[0..j); each cell reads ↖, ↑ and ←; fill row by row; walk back from (n, m) to rebuild the answer.",
    cards: [
      { front: "Which statement cue points to two-string DP?", back: "Two sequences and a question about both: a longest common subsequence, the fewest edits, whether one can be matched or turned into the other. Lengths up to a few thousand each, so O(n · m) cells fit." },
      { front: "LCS transition for dp[i][j]?", back: "If a[i − 1] == b[j − 1]: dp[i − 1][j − 1] + 1. Otherwise max(dp[i − 1][j], dp[i][j − 1]). Row 0 and column 0 are 0; the answer is dp[n][m]." },
      { front: "Edit distance: base cases and the meaning of the three arrows?", back: "dp[i][0] = i, dp[0][j] = j. Diagonal: keep (0, equal letters) or replace (1); up: delete a[i − 1]; left: insert b[j − 1]." },
      { front: "Cost of the two-string table, and of the length-only version?", back: "O(n · m) time either way. Full table O(n · m) memory (1 001 × 1 001 ints ≈ 4 MB), needed for the walk back; two rows O(m)." },
      { front: "Java pitfalls in two-string DP?", back: "charAt(i − 1) for prefix length i; one row loses the diagonal unless you save it; build the walk-back answer with append and one reverse, not insert(0, c)." }
    ]
  },
  references: [
    { title: "USACO Guide: Paths on Grids (the LCS as a path through a grid)", url: "https://usaco.guide/gold/paths-grids" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 7: Dynamic programming (edit distance)", url: "https://cses.fi/book/book.pdf" },
    { title: "Myers, An O(ND) difference algorithm and its variations, Algorithmica (1986)", url: "https://doi.org/10.1007/BF01840446" }
  ],
  quick: [
    { type: "single", q: "In the LCS table, a[i − 1] and b[j − 1] differ, dp[i − 1][j − 1] = 2, dp[i − 1][j] = 3 and dp[i][j − 1] = 2. What is dp[i][j]?",
      options: [
        { t: "3", ok: true, why: "Different letters: one of them is unused, so take the larger of up (3) and left (2)." },
        { t: "4", ok: false, why: "That adds 1 as if the letters matched; different letters cannot be paired." },
        { t: "2", ok: false, why: "The diagonal is not a candidate on a mismatch; up already shares 3 letters." },
        { t: "5", ok: false, why: "Cells are not added together: each neighbour is a separate way to drop a letter." }
      ] },
    { type: "short", q: "In edit distance, what is dp[0][j], the cost of turning the empty prefix of a into b[0..j)? (an expression in j)",
      answers: ["j", "dp[0][j] = j", "j inserts", "j insertions"], why: "Each of the j letters must be inserted; nothing can be kept or replaced." },
    { type: "single", q: "Which fill order is NOT valid for a two-string table whose cells read the diagonal, up and left neighbours?",
      options: [
        { t: "Row by row, each row from right to left", ok: true, why: "The left neighbour of a cell would still be empty when the cell is computed." },
        { t: "Row by row, each row from left to right", ok: false, why: "This is the usual order; all three sources are finished." },
        { t: "Column by column, each column from top to bottom", ok: false, why: "The column to the left is finished and the cell above was just computed, so all three sources are ready." },
        { t: "By anti-diagonals i + j = 2, 3, …", ok: false, why: "Every source has a smaller i + j, so it is on an earlier anti-diagonal." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Two strings or two lists and a question about both: the longest common subsequence, the fewest edits, whether one can be matched against the other",
      "\"Insert, delete or replace one character\", \"delete characters from either string\", \"align\" or \"diff\"",
      "Each length up to about 1 000 to 5 000, so n · m cells fit in time and memory",
      "The answer must be rebuilt: print the common subsequence or the list of operations"
    ],
    not: [
      "Not when the shared part must be contiguous: the longest common substring resets a cell to 0 on a mismatch (or use rolling hashes, M26)",
      "Not when one short pattern is searched inside a long text: that is string matching with KMP or the Z-function (M26)",
      "Not when you only ask whether a is a subsequence of b: two pointers, O(n + m)",
      "Not when both strings have 10⁵ letters: 10¹⁰ cells; use LIS for permutations, a band for small distances, or bit-parallelism"
    ]
  },
  idea: "Answer the question for every pair of prefixes; each cell reads only the cell diagonally above-left, the one above and the one to its left, and a walk back along those arrows rebuilds the answer.",
  invariant: "// when dp[i][j] is computed, dp[i - 1][j - 1], dp[i - 1][j] and dp[i][j - 1] already hold the answers for their prefix pairs",
  correctness: `<p><b>Induction on i + j.</b> The empty prefixes are the base: an LCS with an empty string is empty, and turning a prefix into the empty string, or back, takes exactly its length in deletes or inserts. Assume every cell with a smaller i + j is right; the three cells a cell reads all have a smaller i + j.</p>
<p><b>LCS, equal last letters (an exchange argument).</b> Take any LCS Z of <code>a[0..i)</code> and <code>b[0..j)</code>. If Z uses neither last letter, appending that letter makes a longer common subsequence, which is impossible. If Z uses only one of them, say a[i − 1] paired with some earlier b[k], re-pair it with b[j − 1], the same letter: Z stays common and keeps its length. So some LCS pairs the two last letters, and the rest of it is a common subsequence of the shorter prefixes, at most <code>dp[i − 1][j − 1]</code> long. Hence <code>dp[i − 1][j − 1] + 1</code>, which is also achievable.</p>
<p><b>LCS, different last letters.</b> They cannot be paired with each other, and if both were used, each would be the last letter of Z in its own string and so paired with the other. So one of them is unused, and Z is a common subsequence of one of the two shorter prefix pairs; the max covers both cases.</p>
<p><b>Edit distance.</b> Look at what an optimal script does with the last positions: the last letters are aligned (kept if equal, replaced if not), or a's last letter is deleted, or b's last letter is inserted. Each case leaves a smaller prefix pair whose part of the script must itself be optimal, otherwise swapping in a cheaper script for it would improve the whole (cut and paste). On a match, keeping is never worse, because removing one letter from either string changes the distance by at most 1, so <code>dp[i − 1][j − 1] ≤ dp[i − 1][j] + 1</code> and <code>≤ dp[i][j − 1] + 1</code>.</p>
<p><b>The walk back.</b> Each step moves to a cell whose equation explains the current value, so the letters or operations collected are an optimal answer for (n, m) by the same induction, read backwards.</p>`,
  cost: `<p><b>Time.</b> (n + 1)(m + 1) cells, each a comparison, up to three reads and a <code>Math.max</code> or <code>Math.min</code>: O(n · m). For two strings of 1 000 letters that is about 10⁶ cells; the reference solution of P1143 fills them in about 12 ms in its recorded performance test. <code>String.charAt</code> is O(1); hoisting <code>a.charAt(i - 1)</code> out of the inner loop saves one call per cell. The walk back takes at most n + m steps.</p>
<p><b>Memory.</b> <code>new int[n + 1][m + 1]</code> is n + 1 separate arrays of m + 1 ints: for 1 001 × 1 001 about 4 MB plus a small header per row. Two rows cost 2(m + 1) ints, about 8 KB, but lose the walk back. Build the answer with <code>StringBuilder.append</code> and one <code>reverse()</code> (O(L) for an answer of length L) or an <code>ArrayList</code> plus <code>Collections.reverse</code>; <code>insert(0, c)</code> shifts the whole buffer each time, O(L²).</p>
<p><b>Against the plain recursion.</b> Recursing on the two last letters without a table reaches the same prefix pair along many paths: with no common letters every call branches twice, up to about 2<sup>n + m</sup> calls (P1143#w4 is the slow version). The table computes each pair once.</p>`,
  template: {
    file: "practice/templates/m23-l1.java",
    varies: `<p>What varies between problems: the <b>meaning</b> of a cell (a length, a count of edits, a count of ways, true or false), the <b>base row and column</b> (zeros for LCS, i and j for edit distance), the <b>combine</b> (max, min, a sum), the <b>cost of each arrow</b> (0 or 1, or a weight), and whether you need the <b>walk back</b> (keep the full table) or only the number (two rows).</p>`
  },
  trace: {
    widget: "dp", engine: "lcs",
    input: { a: "kota", b: "okha" },
    intro: `<p>Two Rajasthan and Gujarat station names, Kota and Okha. Before each cell is filled, predict its value from the letters and the three arrows: ↖ + 1 on a match, otherwise the larger of ↑ and ←. Then predict every step of the walk back from the corner. Watch the cells where up and left are equal: the walk goes up, and a different tie rule would print a different, equally long answer.</p>`,
    second: { input: { a: "ab", b: "ba" }, columns: ["i", "j", "match", "dp"],
      intro: `<p>Now fill the table for "ab" against "ba" without the visualiser: one row per filled cell, in the order the loops visit them, with the whole table after the cell is written (a row of the table per bracket, for example <code>[[0, 0, 0], [0, 0, 1], [0, 0, 0]]</code>). The corner ends at 1, although two different answers of length 1 exist: the walk back meets a tie at (2, 2), goes up and prints "a"; going left would print "b".</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the LCS table and its walk back",
    code: "int[][] dp = new int[n + 1][m + 1];\nfor (int i = 1; i <= n; i++)\n    for (int j = 1; j <= m; j++)\n        if (a.charAt([[1]]) == b.charAt(j - 1)) dp[i][j] = [[2]];\n        else dp[i][j] = [[3]];\nStringBuilder sb = new StringBuilder();\nint i = n, j = m;\nwhile ([[4]]) {\n    if (a.charAt(i - 1) == b.charAt(j - 1)) { sb.append(a.charAt(i - 1)); i--; j--; }\n    else if ([[5]]) i--;\n    else j--;\n}\nreturn sb.reverse().toString();",
    blanks: [
      { answer: "i - 1", options: ["i - 1", "i", "i + 1"], why: "Row i is the prefix of length i, whose last letter is at index i − 1; charAt(i) throws on the last row." },
      { answer: "dp[i - 1][j - 1] + 1", options: ["dp[i - 1][j - 1] + 1", "Math.max(dp[i - 1][j], dp[i][j - 1]) + 1", "dp[i - 1][j - 1]"], why: "A match extends the diagonal, the only cell that has used neither of the two letters; the larger neighbour may already count one of them (P1143#w2)." },
      { answer: "Math.max(dp[i - 1][j], dp[i][j - 1])", options: ["Math.max(dp[i - 1][j], dp[i][j - 1])", "dp[i - 1][j - 1]", "Math.min(dp[i - 1][j], dp[i][j - 1])"], why: "One of the two different letters is unused; either may be the one, so take the better of the two drops." },
      { answer: "i > 0 && j > 0", options: ["i > 0 && j > 0", "i > 0 || j > 0", "i >= 0 && j >= 0"], why: "An LCS ends when either prefix is empty. With || (edit distance's condition) the loop calls charAt(-1) once one string is used up." },
      { answer: "dp[i - 1][j] >= dp[i][j - 1]", options: ["dp[i - 1][j] >= dp[i][j - 1]", "dp[i - 1][j] < dp[i][j - 1]", "dp[i - 1][j - 1] >= dp[i][j - 1]"], why: "Step towards the neighbour that explains the cell's value, the larger one; on a tie either is fine, and this one goes up." }
    ]
  },
  ladder: {
    warmup: ["P1143"],
    core: ["ATDPF"],
    stretch: ["P0115"],
    disguised: ["P0583"],
    deeper: [
      { title: "CSES 3403 Longest Common Subsequence (print one, judge-style)", url: "https://cses.fi/problemset/task/3403" },
      { title: "CSES 1639 Edit Distance (judge-style, strings of 5 000)", url: "https://cses.fi/problemset/task/1639" },
      { title: "Codeforces 1446B Catching Cheaters (an LCS-style score over substrings)", url: "https://codeforces.com/problemset/problem/1446/B" }
    ]
  },
  bugs: [{ ref: "P1143#w1" }, { ref: "P1143#w2" }, { ref: "P1143#w3" }],
  whatIf: [
    { q: "What if both strings were permutations of 1..n with n = 10⁵?", a: "The O(n²) table is 10¹⁰ cells. Replace each value of a by its position in b; a common subsequence becomes an increasing subsequence, so the LCS is an LIS, O(n log n) with the tails array of lesson 22.5." },
    { q: "What if swapping two neighbouring letters should count as one edit?", a: "Add a fourth arrow from (i − 2, j − 2) with cost 1 when a[i − 1] == b[j − 2] and a[i − 2] == b[j − 1]: the optimal string alignment distance. \"pnue\" → \"pune\" drops from 2 to 1." },
    { q: "What if you only need to know whether the edit distance is at most k, with k small and very long strings?", a: "Cells with |i − j| > k can never lie on a path of cost ≤ k, so fill only the band of 2k + 1 diagonals, O(k · n), and stop as soon as a whole row of the band exceeds k." },
    { q: "What if the shared part had to be contiguous?", a: "That is the longest common substring: dp[i][j] is the longest common suffix of the two prefixes, a mismatch resets it to 0, and the answer is the largest cell anywhere, not dp[n][m]." }
  ],
  contrast: {
    pattern: "two-pointers",
    text: `<p><b>Two pointers or a two-string table?</b> If the question is whether a short string appears, in order, inside a long one (LeetCode 392, Is Subsequence), matching each letter at its first chance is safe: every letter of the short string must be used, and the earliest match leaves the most room for the rest, so two pointers solve it in O(n + m). If letters of <i>both</i> strings may be left out, as in the longest common subsequence or an edit distance, an early match can block better ones ("cab" against "abc"), and only the table, which tries both drops for every pair of prefixes, is correct. The cue is the word "longest" or "fewest" over both strings, rather than a yes-or-no question about one.</p>`
  }
};
