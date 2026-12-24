export default {
  id: "P0079",
  source: "LeetCode 79",
  site: "leetcode",
  num: 79,
  title: "Word Search",
  url: "https://leetcode.com/problems/word-search/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["backtracking", "graph-traversal"],
  module: "m17",

  contract: `<p>You get a grid of letters and a word. Return <code>true</code> if the word can be traced on the grid: start at some cell, move each step to the cell above, below, left or right, and use no cell more than once, so that the letters of the cells visited spell the word. Otherwise return <code>false</code>. Upper- and lower-case letters are different.</p>`,
  clarify: [
    { q: "Which moves are allowed?", a: "Up, down, left and right, one cell per step. Diagonal steps are not allowed." },
    { q: "Can a cell be used twice?", a: "No. Each cell appears at most once in the path, even if the word repeats a letter." },
    { q: "Are upper- and lower-case letters the same?", a: "No. The board and the word may contain both, and 'A' does not match 'a'." },
    { q: "How large is the input?", a: "A board of at most 6 × 6 cells and a word of 1 to 15 letters." },
    { q: "May I change the board?", a: "Marking cells in place is fine as long as the board is restored before returning; otherwise use a separate boolean[][] of visited cells." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 6 · 1 ≤ <code>word.length</code> ≤ 15 · the board and the word consist of upper- and lower-case English letters</p>`,
  target: `<p>A search from one cell branches at most four ways at the first step and at most three ways after that, because it never steps back onto its own path, so 36 × 4 × 3¹³ ≈ 2.3·10⁸ is an upper bound on the paths for a 15-letter word. The board's edges and the rule against reusing cells keep the real number much lower, even on a board where every cell holds the same letter, and on ordinary boards most paths end at the first wrong letter. Exponential search is acceptable at 6 × 6; the craft is in stopping early. Two cheap checks before the search (enough cells, enough copies of every letter) answer many hopeless inputs at once.</p>`,
  handExample: {
    input: "board = [[s, e, a], [t, a, r], [x, i, n]]. For each of the words \"sea\", \"rain\", \"seat\" and \"rare\", can it be traced?",
    answer: "yes, yes, yes, no",
    accept: ["yes, yes, yes, no", "true, true, true, false", "yes yes yes no", "true true true false"],
    explain: `<p>"sea" runs along the top row. "rain" goes from r to the middle a, down to i and right to n. "seat" goes s, e, then down to the middle a and left to t: the top-right a would be a dead end, because no t is next to it. "rare" needs two r's and the board has only one, so no path can spell it; counting letters rejects it before any search.</p>`
  },
  six: {
    contract: "Whether the word can be spelled along a path of side-adjacent cells that uses no cell twice; letters are case-sensitive.",
    constraints: "At most 6 × 6 cells and 15 letters: exponential in the worst case, so prune early and stop at the first wrong letter.",
    example: "s e a / t a r / x i n: sea → true, seat → true (s, e, the middle a, t), rare → false (only one r).",
    brute: "Enumerate every path of distinct adjacent cells with as many cells as the word has letters, and compare the spelled string with the word at the end.",
    bottleneck: "The brute force keeps extending a path long after its first letter has gone wrong. Comparing one letter per step stops a path at the first mismatch, and a letter count rules out words that the board cannot hold at all.",
    invariant: "word[0..k) is matched along the current path, whose cells are marked; the call matches word[k] at (r, c) or fails. It breaks if a cell is not restored after its search, or if cells are not marked at all."
  },
  hints: {
    h1: `<p>Try every cell as a starting point. From a cell that matches the next letter, where can the path go, and what stops it from coming back to a cell it already used?</p>`,
    h2: `<p>Write <code>dfs(k, r, c)</code>: can <code>word[k..]</code> be matched starting at cell (r, c)? Mark the cell while the path runs through it. What has to happen to the mark when the call returns, whether or not it found the word?</p>`,
    idea: `<p><code>dfs(k, r, c)</code>: if k equals the word length, return true. If (r, c) is off the board or its letter is not <code>word[k]</code> (a marked cell holds <code>'#'</code>, which never matches), return false. Otherwise save the letter, write <code>'#'</code>, try the four neighbours with k + 1, put the letter back, and return what the neighbours found. Before searching, return false if the board has fewer cells than the word has letters, or too few copies of some letter.</p>`
  },
  steps: [
    { label: "Prune before the search", html: `<p>If the word is longer than the number of cells, or the board has fewer copies of some letter than the word needs, no path can exist. Counting letters costs O(m·n + L) and answers those inputs without any search.</p>` },
    { label: "Try every starting cell", html: `<p>Call <code>dfs(0, r, c)</code> for each cell and return true as soon as one succeeds.</p>` },
    { label: "Match one letter per step", html: `<p>A call fails at once if the cell is off the board or does not hold <code>word[k]</code>. A marked cell holds <code>'#'</code>, which is not a letter, so the same comparison also rejects cells already on the path.</p>` },
    { label: "Mark, explore, restore", html: `<p>Save the letter and write <code>'#'</code> (choose), try the four neighbours for <code>word[k + 1]</code> (explore), then put the letter back (un-choose). Restoring is needed even after a dead end: the cell may be part of the right path from another direction or another start.</p>` },
    { label: "Stop at the first success", html: `<p>Combine the four calls with <code>||</code>, so the search stops as soon as one direction finds the rest of the word. The cell is still restored before the call returns, so the caller gets its board back unchanged.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> When <code>dfs(k, r, c)</code> is called, the marked cells are exactly the cells of the current path, which spells <code>word[0..k)</code>, and the last of them (if any) is next to (r, c). Marking before the four calls and restoring after them keeps this true, and every call returns with the board as it found it.</p>
<p><b>Claim.</b> <code>dfs(k, r, c)</code> returns true exactly when <code>word[k..]</code> can be spelled by a path that starts at (r, c) and avoids the marked cells. Proof by induction on L − k. If k = L, the empty rest is spelled by the empty path. Otherwise the path must start at (r, c), which must be on the board, unmarked and hold <code>word[k]</code>; the rest must then be spelled from one of the four neighbours while avoiding the marked cells and (r, c) itself, which is exactly what the four calls ask, by the induction hypothesis.</p>
<p><b>Conclusion.</b> At the top level nothing is marked, so <code>exist</code> returns true exactly when some start cell begins a path that spells the word. The pruning only returns false when no path can exist: a path of L distinct cells needs L ≤ m·n cells and as many copies of each letter as the word contains.</p>`,
  complexity: `<p><b>Time:</b> the letter count costs O(m·n + L). The search starts at most m·n times; each start branches into at most 4 neighbours for the first step and 3 after that, since one neighbour is the cell it came from, and paths have at most L cells. So O(m·n · 4 · 3^(L−1)) bounds the work, 2.3·10⁸ steps for a 6 × 6 board and 15 letters, although self-avoidance and the edges keep the real count far below that. Each step is O(1), and most paths end at the first letter that does not match. One performance test passes both pruning checks and still has no answer, so every path from both starting cells is tried before the search returns false.</p>
<p><b>Space:</b> the recursion is at most L + 1 calls deep, and the board itself holds the marks, so the extra space is O(L). A separate <code>boolean[][]</code> of visited cells would add O(m·n).</p>`,
  traceNote: `<p>One row for each cell the search looks at, and one when it leaves a cell it had marked. The first start (0, 0) matches "a", then "a" at (0, 1), but no neighbour of (0, 1) holds "b": it is a dead end, and both cells are restored. The second start at (0, 1) can then use (0, 0) for its second "a" and reaches the "b" at (1, 0). Without the restores, (0, 0) and (0, 1) would still be marked, and the second start would fail as well.</p>`,
  wrong: [
    {
      id: "w1", label: "Not restoring a cell after its search", defect: "visited",
      find: "        board[r][c] = saved;                                       // un-choose: the cell is free again\n",
      replace: "",
      why: `<p>The mark means "on the current path". If it stays after a dead end, the cell is blocked for every path tried later, from this start and from all others. On <code>[[a, a], [b, c]]</code> with "aab", the start at (0, 0) fails and leaves both a's marked, so the start at (0, 1), which would succeed through (0, 0), is blocked, and the answer is false instead of true.</p>`,
      test: { a: [[["a", "a"], ["b", "c"]], "aab"], e: true }, stress: true
    },
    {
      id: "w2", label: "Not marking cells at all", defect: "visited",
      find: "        board[r][c] = '#';                                         // choose: the cell joins the path\n",
      replace: "",
      why: `<p>Without the mark, a path can step back onto a cell it already used. On <code>[[b, a, a]]</code> with "aba", the path a, b, then the same a again spells the word, so this version answers true, although the board has only one a next to the b. The contract allows each cell at most once.</p>`,
      test: { a: [[["b", "a", "a"]], "aba"], e: false }
    },
    {
      id: "w3", label: "Checking bounds after reading the cell", defect: "update-order",
      find: "        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return false;\n        if (board[r][c] != word.charAt(k)) return false;           // a different letter, or '#': already on the path",
      replace: "        if (board[r][c] != word.charAt(k)) return false;           // read before the bounds check\n        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return false;",
      why: `<p>The search calls itself for all four neighbours without checking them first, so it regularly asks about row −1 or a column past the edge. Reading <code>board[r][c]</code> before the bounds test throws an <code>ArrayIndexOutOfBoundsException</code> the first time that happens. On <code>[[a, b]]</code> with "ab", the first neighbour tried from the a is the cell below it, in a row that does not exist, so the call crashes instead of returning true.</p>`,
      test: { a: [[["a", "b"]], "ab"], e: true }
    }
  ],
  variations: [
    `<p><b>Many words at once:</b> Word Search II puts all the words in a trie and runs one search per start cell, following the board and the trie together, so shared prefixes are searched once.</p>`,
    `<p><b>Reverse the word:</b> if the word's first letter is common on the board and its last letter is rare, search for the reversed word instead. The answer is the same, and far fewer starts survive the first comparison.</p>`,
    `<p><b>Visit every free cell exactly once:</b> Unique Paths III counts paths from a start to an end that cover every empty cell. It is the same mark, explore, restore search, with a counter of cells still to visit instead of a word.</p>`,
    `<p><b>Constraint search on a grid:</b> Sudoku Solver fills cells one at a time and undoes a choice when a later cell has no legal digit: the same backtracking with stronger rules about what each cell may hold.</p>`
  ],
  explain: `<p>"I start a depth-first search from every cell. The helper asks: can the rest of the word, from index k, be spelled starting at this cell? If k is the word's length, yes. If the cell is off the board or holds a different letter, no. Otherwise I mark the cell with a hash, so the path can't use it twice, try the four neighbours for the next letter, and then put the letter back, whether or not the search succeeded, because another path may need that cell. The marked cells are always exactly the current path. Before any search, I check that the board has enough cells and enough copies of every letter in the word; that one pass answers false for many hopeless inputs. The worst case is still exponential, every start times three to the length of the word, but the search stops at the first letter that doesn't fit, and the board is restored when it returns. I'd test a word that needs a cell twice, a start that fails and a later one that succeeds, and a board where the word's last letter is missing."</p>`,
  followups: [
    { q: "How would you make the search faster on hard boards?", a: "Prune before searching: count the letters, and if the word's first letter is more common on the board than its last, search for the reversed word, which gives the same answer from fewer starting points. Stopping at the first mismatch is already built in; the letter checks remove inputs that would otherwise explore every path." },
    { q: "Why mark the board in place instead of using a visited array?", a: "It saves O(m·n) memory and a lookup per step, and the comparison with the letter already rejects a marked cell. It is safe only because every mark is undone before the call returns, so the caller gets its board back. If the board must not be touched even temporarily, for example because another thread reads it, use a boolean[][] instead." }
  ],
  insight: {
    trigger: "Find a path in a grid that spells a word or satisfies a condition, using each cell at most once.",
    technique: "Backtracking from every start: match one letter per step, mark the cell, try the four neighbours, restore the cell; prune with cheap counts before searching.",
    invariant: "The marked cells are exactly the current path, which spells word[0..k).",
    trap: "Not restoring a cell after a dead end; not marking at all; reading the cell before the bounds check."
  },
  related: ["P0212", "P0980", "P0037", "P0051"]
};
