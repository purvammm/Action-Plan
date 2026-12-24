export default {
  id: "P0212",
  source: "LeetCode 212",
  site: "leetcode",
  num: 212,
  title: "Word Search II",
  url: "https://leetcode.com/problems/word-search-ii/",
  difficulty: "Hard",
  tier: 2,
  minutes: 45,
  patterns: ["trie", "backtracking", "graph-traversal"],
  module: "m16",

  contract: `<p>You get a grid of lower-case letters and a list of distinct words. Return every word that can be traced on the grid: start at any cell, move each step to the cell above, below, left or right, and use no cell twice within the same word. Each word that can be traced appears once in the answer, and the order does not matter.</p>`,
  clarify: [
    { q: "Are diagonal moves allowed?", a: "No. Each step goes to the cell above, below, left or right." },
    { q: "Can a cell be used twice?", a: "Not within one word. Different words may use the same cells." },
    { q: "If a word can be traced in two places, does it appear twice?", a: "No. Every word appears at most once, and the words in the input are distinct." },
    { q: "Does the order of the answer matter?", a: "No, any order is accepted." },
    { q: "How large is the input?", a: "A board of up to 12 × 12 cells and up to 3·10⁴ words of up to 10 letters each." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 12 · <code>board[i][j]</code> is a lower-case letter · 1 ≤ <code>words.length</code> ≤ 3·10⁴ · 1 ≤ <code>words[i].length</code> ≤ 10 · the words are distinct and lower-case</p>`,
  target: `<p>One Word Search per word repeats a full grid search 3·10⁴ times. Each search starts at up to 144 cells and branches up to three ways per step, so on a board of identical letters a single absent word of ten letters can follow up to 144 × 4 × 3⁷ ≈ 1.3·10⁶ partial paths before it fails. A trie of all words lets one depth-first search per start cell follow every word at once: a path continues only while its letters are a prefix of some word, so shared prefixes are searched once. Removing words as they are found, and trie nodes once nothing is left below them, stops later searches from walking into finished branches.</p>`,
  handExample: {
    input: "board = [[s, e, a], [t, a, r]], words = [\"sea\", \"tea\", \"star\", \"ear\", \"eat\"]. Which words are on the board?",
    answer: "sea, star, ear, eat",
    accept: ["sea, star, ear, eat", "sea star ear eat", "ear, eat, sea, star", "[sea, star, ear, eat]"],
    explain: `<p>The top row is s, e, a and the bottom row t, a, r. "sea" goes right along the top row. "star" goes down from s to t, then right to a and r. "ear" goes from e to the top-right a and down to r. "eat" goes from e down to the middle a, then left to t. "tea" fails: the only neighbours of t are s and a, so no e follows it.</p>`
  },
  six: {
    contract: "All words that can be traced through side-adjacent cells without reusing a cell within a word; each found word once, in any order.",
    constraints: "A 12 × 12 board and 3·10⁴ words of at most 10 letters: one search per word repeats shared prefixes thousands of times; use one trie-guided search per start cell.",
    example: "s e a / t a r with sea, tea, star, ear, eat → sea, star, ear, eat (t has no neighbour e).",
    brute: "Run Word Search for every word: up to W · m·n · 4·3^(L−1) steps for W words of length L.",
    bottleneck: "Words with a common prefix repeat the same partial paths. In a trie the words share those prefixes, so one search can carry all of them and stop when the path is a prefix of no remaining word.",
    invariant: "The search stands at the trie node of the path's letters, the path's cells are marked, a found word is cleared from its node, and a node with no word and no children is unlinked. It breaks if a cell is not restored or a found word is not cleared."
  },
  hints: {
    h1: `<p>Word Search answers the question for one word. If you run it for thousands of words that share their first letters, which work do you repeat?</p>`,
    h2: `<p>Put all the words in a trie and run one depth-first search from every cell, carrying the trie node of the letters on the path so far. When must a path stop, and what should happen when you reach a node where a word ends?</p>`,
    idea: `<p>Store each word at its last trie node. <code>dfs(cell, parent)</code>: stop outside the board, at a cell marked <code>'#'</code>, or when <code>parent</code> has no child for the cell's letter. Otherwise, if the child holds a word, add it and set it to <code>null</code>; mark the cell, search its four neighbours with the child, restore the letter, and unlink the child if it now has no word and no children.</p>`
  },
  steps: [
    { label: "Build one trie for all the words", html: `<p>Insert every word, counting each node's children, and store the word itself at its last node. Then reaching that node is enough to report the word; nothing has to be rebuilt from the path.</p>` },
    { label: "Start a search from every cell", html: `<p>Call <code>dfs(r, c, root)</code> for every cell. The root has a child for every first letter of a word, so most starts end at once on a board with letters that start no word.</p>` },
    { label: "Walk the board and the trie together", html: `<p>Return at the border, at a marked cell, or when the parent has no child for this letter: no remaining word continues the path that way. Otherwise mark the cell <code>'#'</code> (choose), search the four neighbours with the child node (explore), and put the letter back (un-choose).</p>` },
    { label: "Report each word once", html: `<p>When the child holds a word, add it to the answer and set the node's word to <code>null</code>. A second path that spells the same word then finds nothing to report.</p>` },
    { label: "Prune finished branches", html: `<p>After the four neighbours, if the child has no word and no children left, unlink it from the parent and decrement the parent's child count. Later searches then stop one letter earlier, and whole finished branches disappear from the trie.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> When <code>dfs</code> is called for a cell with <code>parent</code>, the cells marked <code>'#'</code> are exactly the cells of the current path, and <code>parent</code> is the trie node of the letters on that path. Marking before the four calls and restoring after them keeps this true for every call.</p>
<p><b>Only words on the board are reported.</b> A word is added only at its own node, reached along a path of distinct adjacent cells that spells exactly that node's letters. So every reported word can be traced on the board.</p>
<p><b>No word is reported twice.</b> The words are distinct, and a node's word is set to <code>null</code> as soon as it is reported.</p>
<p><b>Every word on the board is reported.</b> Suppose a word w can be traced along cells c₁, …, c<sub>L</sub> but is never reported. Then w stays at its node, so no node on w's trie path is ever unlinked: each of them has w's node below it. Look at the search started at c₁. By induction on k, it enters c<sub>k</sub> with the node of w's first k − 1 letters as parent: the next cell c<sub>k+1</sub> lies on the board, is not marked (only c₁, …, c<sub>k</sub> are, and the cells of the tracing are distinct), and the node has a child for its letter. At c<sub>L</sub> the node still holds w, so w is reported, a contradiction.</p>
<p><b>Pruning is safe.</b> A node is unlinked only when it holds no word and has no children, so no word that is still to be found passes through it.</p>`,
  complexity: `<p><b>Time:</b> building the trie costs one step per letter of the words, at most 3·10⁵. Each search from a start cell follows paths of at most 10 cells, with at most 4 neighbours for the first step and 3 new ones after that, so it enters at most 1 + 4 + 4·3 + … + 4·3⁸ ≈ 3.9·10⁴ cells per start, and m·n times that in total: the bound of a single Word Search, paid once instead of once per word. In practice the trie stops most paths after a letter or two, and pruning removes the branches whose words are all found.</p>
<p><b>Space:</b> at most one trie node per letter of the words, 3·10⁵ nodes of 144 bytes (a 26-slot array plus a count and a word reference, measured on JDK 21 with compressed references), and a recursion at most 11 calls deep. The board itself is marked in place and restored.</p>`,
  traceNote: `<p>One row per cell that the search enters, with the letters of the path so far. The start at r follows a, i, l and reports "rail". The start at the a in the middle of the top row follows r and t and reports "art". The start at t enters only its own cell, because no word continues from t on this board, and the start at l gets as far as i before "lit" fails for want of a t next to the i. No word begins with i or x, so those cells never start a path.</p>`,
  wrong: [
    {
      id: "w1", label: "Not clearing a word once it is found", defect: "contract",
      find: "            node.word = null;                      // report each word once\n",
      replace: "",
      why: `<p>Without clearing, every path that spells a word reports it again. On the board <code>[[a, a]]</code> with the word "a", the search from each cell reports it, so the answer is <code>[a, a]</code>. Clearing the word also lets its node be pruned once its branch is finished.</p>`,
      test: { a: [[["a", "a"]], ["a"]], e: ["a"] }, stress: true
    },
    {
      id: "w2", label: "Not restoring a cell after its search", defect: "visited",
      find: "        board[r][c] = ch;                          // un-choose\n",
      replace: "",
      why: `<p>The mark means "on the current path". If it is never removed, the cell stays blocked for every later path, from this start and from all others. On <code>[[a, b]]</code> with "ab" and "ba", the search from a reports "ab" and leaves both cells marked, so the start at b is blocked and "ba" is never found. Un-choosing restores the invariant that the marked cells are exactly the current path.</p>`,
      test: { a: [[["a", "b"]], ["ab", "ba"]], e: ["ab", "ba"] }
    },
    {
      id: "w3", label: "One Word Search per word", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<String> findWords(char[][] board, String[] words) {\n        List<String> out = new ArrayList<>();\n        for (String w : words) if (exists(board, w)) out.add(w);   // a full grid search per word\n        return out;\n    }\n\n    private boolean exists(char[][] board, String w) {\n        for (int r = 0; r < board.length; r++)\n            for (int c = 0; c < board[0].length; c++)\n                if (dfs(board, w, 0, r, c)) return true;\n        return false;\n    }\n\n    private boolean dfs(char[][] board, String w, int k, int r, int c) {\n        if (k == w.length()) return true;\n        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length || board[r][c] != w.charAt(k)) return false;\n        char ch = board[r][c];\n        board[r][c] = '#';\n        boolean ok = dfs(board, w, k + 1, r + 1, c) || dfs(board, w, k + 1, r - 1, c)\n                || dfs(board, w, k + 1, r, c + 1) || dfs(board, w, k + 1, r, c - 1);\n        board[r][c] = ch;\n        return ok;\n    }\n}\n",
      why: `<p>Each word gets its own full grid search, and words that share a prefix repeat the same partial paths. In the performance test every cell is an a and 16 250 absent words begin with seven or eight a's: each of them walks all paths of a's of that length from all 144 cells before failing. The trie version walks those paths once for all the words together.</p>`,
      perf: 2
    },
    {
      id: "w4", label: "Reading the trie before checking the mark", defect: "update-order",
      find: "        if (ch == '#') return;                     // already on this path\n        Node node = parent.next[ch - 'a'];\n        if (node == null) return;                  // no remaining word continues this way",
      replace: "        Node node = parent.next[ch - 'a'];         // read before the '#' check\n        if (ch == '#' || node == null) return;",
      why: `<p>A marked cell holds <code>'#'</code>, and <code>'#' - 'a'</code> is −62, so reading the child array first throws an <code>ArrayIndexOutOfBoundsException</code> the first time a path looks back at its own cells. On <code>[[a, b]]</code> with "ab", the search from a steps to b, looks back at the marked a and crashes. Check the mark before using the letter as an index.</p>`,
      test: { a: [[["a", "b"]], ["ab"]], e: ["ab"] }
    }
  ],
  variations: [
    `<p><b>One word:</b> Word Search is the same backtracking without the trie: compare the path with one word, mark and restore the cells the same way.</p>`,
    `<p><b>Count or score instead of list:</b> a word game that scores words by length needs the same search with a running total, and the trie can store each word's score at its node.</p>`,
    `<p><b>A binary trie:</b> Maximum XOR of Two Numbers in an Array stores the numbers bit by bit, from the highest bit down, and walks the trie towards the opposite bit at every level: the same "walk the trie while scanning the input" idea, with two children per node.</p>`,
    `<p><b>Tries in real systems:</b> autocomplete keeps suggestions per prefix, IP routing tables find the longest matching prefix of an address, and spell checkers search a word list for near matches. All of them use the property that shared prefixes are stored, and searched, once.</p>`
  ],
  explain: `<p>"Running Word Search for each word would repeat the same partial paths for words that share prefixes, so I put all the words into a trie and store each word at its last node. Then I start a depth-first search from every cell, carrying the trie node for the letters of the path so far. At a cell I stop if it's off the board, already marked as part of this path, or if the node has no child for its letter, because then no remaining word continues this way. Otherwise, if the child holds a word, I add it and set it to null so it's reported once. Then I mark the cell, search the four neighbours, and restore the letter afterwards: choose, explore, un-choose. After that, if the child has no word and no children left, I unlink it, so later searches stop earlier. Every reported word was spelled by a real path, and any word on the board keeps its trie path alive until it's found, so it is found. The search per start is bounded by the word length, at most about forty thousand cells for ten letters, and the trie usually cuts paths after a letter or two. I'd test a word that fits twice, a cell needed by two different words, and a word that's a prefix of another."</p>`,
  followups: [
    { q: "Why does removing found words matter?", a: "Without clearing, a word that fits in several places is reported several times. Without unlinking empty nodes, the search keeps walking into branches whose words are all found. On boards with many repeated letters, the pruning decides whether the search finishes in time." },
    { q: "How would you handle a 1000 × 1000 board?", a: "The search from each start is still bounded by the word length, so the work grows linearly with the number of cells, about 10⁶ starts. Before searching, drop words whose letters the board does not contain often enough. The starts are independent, so they can run in parallel, with a concurrent set for the found words and one trie per thread if pruning is used." }
  ],
  insight: {
    trigger: "Find many words at once in a grid or a text, where the words share prefixes.",
    technique: "Put all words in a trie and run one backtracking search per start cell that walks the board and the trie together; clear found words and unlink exhausted nodes.",
    invariant: "The search stands at the trie node of the current path, the path's cells are marked, and a node is unlinked once it has no word and no children.",
    trap: "Not restoring a cell; reporting a word each time it is found; using the '#' mark as a letter index; one Word Search per word."
  },
  related: ["P0079", "P0208", "P0211", "P0421"]
};
