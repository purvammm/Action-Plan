export default {
  id: "P0779",
  source: "LeetCode 779",
  site: "leetcode",
  num: 779,
  title: "K-th Symbol in Grammar",
  url: "https://leetcode.com/problems/k-th-symbol-in-grammar/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["recursion", "bits"],
  module: "m04",

  contract: `<p>Row 1 of a table is the single symbol <code>0</code>. Each later row is made from the row above by replacing every <code>0</code> with <code>01</code> and every <code>1</code> with <code>10</code>, so row n has 2ⁿ⁻¹ symbols. Given <code>n</code> and a position <code>k</code> counted from 1, return the symbol (0 or 1) at position k of row n.</p>`,
  clarify: [
    { q: "Is k counted from 1?", a: "Yes. Position 1 is the first symbol, and k is at most 2ⁿ⁻¹, the length of row n." },
    { q: "Do I need to return the whole row?", a: "No, a single symbol. That matters: row 30 has 2²⁹ = 536 870 912 symbols, too many to build." },
    { q: "Is each row built only from the row directly above it?", a: "Yes, symbol by symbol, left to right: each symbol of row n − 1 becomes two symbols of row n." }
  ],
  constraints: `<p>1 ≤ <code>n</code> ≤ 30 · 1 ≤ <code>k</code> ≤ 2ⁿ⁻¹</p>`,
  target: `<p>Row 30 has 2²⁹ ≈ 5.4·10⁸ symbols, so building the rows costs over 10⁹ character appends and hundreds of megabytes. One symbol should take about n steps: O(n) time and O(n) recursion depth (at most 30 frames), or O(1) space with a loop.</p>`,
  handExample: {
    input: "n = 4, k = 6",
    answer: "0",
    accept: ["0", "zero"],
    explain: `<p>Write the rows: 0, then 01, then 0110, then 01101001. Position 6 of 01101001 is 0. Without writing row 4: position 6 grew from position 3 of row 3 (a 1), and position 6 is the second child of that pair, so it is the flipped symbol, 0.</p>`
  },
  six: {
    contract: "Row 1 is 0; 0 → 01 and 1 → 10 build each next row; return symbol k (1-based) of row n.",
    constraints: "n ≤ 30, so a row can have 2²⁹ symbols; aim for O(n) steps and never build a row.",
    example: "n = 4, k = 6 → 0 (row 4 is 01101001).",
    brute: "Build every row as a string and read position k: about 2ⁿ appends and 2ⁿ⁻¹ characters of memory, over 10⁹ appends for n = 30.",
    bottleneck: "The brute force builds 2ⁿ⁻¹ symbols to read one. Symbol k depends on only one symbol of the row above, its parent.",
    invariant: "kthGrammar(n, k) returns symbol k of row n; its parent is symbol (k + 1) / 2 of row n − 1; an odd k copies the parent and an even k flips it. Using k / 2 (a 0-based parent) breaks it: n = 3, k = 1 returns 1."
  },
  hints: {
    h1: `<p>Symbol k of row n was produced by exactly one symbol of row n − 1. Which position is it?</p>`,
    h2: `<p>Positions 2j − 1 and 2j of row n both come from position j of row n − 1, so the parent of position k is ⌈k / 2⌉ = <code>(k + 1) / 2</code>. If you trust a call to return the parent's symbol, how do you get symbol k from it?</p>`,
    idea: `<p>Recurse. Row 1 gives 0. Otherwise let p be the result of <code>kthGrammar(n − 1, (k + 1) / 2)</code>; return p when k is odd (the first child copies its parent) and 1 − p when k is even (the second child is flipped).</p>`
  },
  steps: [
    { label: "Say exactly what a call returns", html: `<p><code>kthGrammar(n, k)</code> returns the symbol at position k of row n: one symbol, not a row and not a count. Every recursive call can then be used through this sentence alone.</p>` },
    { label: "Find the parent", html: `<p>The symbol at position j of row n − 1 becomes positions 2j − 1 and 2j of row n. So position k came from position ⌈k / 2⌉, which is <code>(k + 1) / 2</code> with Java's integer division.</p>` },
    { label: "Trust the call, then combine", html: `<p>Let <code>parent</code> be the parent's symbol, from the recursive call. Since 0 → 01 and 1 → 10, the first child (odd k) equals the parent and the second child (even k) is <code>1 − parent</code>.</p>` },
    { label: "Stop at row 1", html: `<p>Row 1 is <code>0</code>, so return 0 when n = 1. Each call lowers n by one, so the recursion is at most n calls deep.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every n ≥ 1 and 1 ≤ k ≤ 2ⁿ⁻¹, <code>kthGrammar(n, k)</code> returns the symbol at position k of row n. Proof by induction on n.</p>
<p><b>Base case.</b> n = 1: row 1 is <code>0</code>, k must be 1, and the code returns 0.</p>
<p><b>Inductive step.</b> Let n ≥ 2 and assume the claim for row n − 1. Row n is the expansions of the symbols of row n − 1 written one after another, each two symbols long, so the expansion of position j occupies positions 2j − 1 and 2j. For position k that gives j = ⌈k / 2⌉ = (k + 1) / 2, and 1 ≤ j ≤ 2ⁿ⁻² because k ≤ 2ⁿ⁻¹, so the recursive call is a valid input and, by the hypothesis, returns the symbol p at position j. The expansion of p is p followed by 1 − p. Position k is the first of its pair exactly when k is odd, so the code returns the symbol at position k.</p>
<p><b>Termination.</b> n falls by one in every call and the base case is n = 1.</p>`,
  complexity: `<p><b>Time.</b> One call per row, from n down to 1, each doing O(1) work: O(n), at most 30 calls.</p>
<p><b>Space.</b> The calls are nested n deep before any returns, so the call stack holds O(n) frames, at most 30. The loop version in the variations needs O(1). Building the rows instead needs about 2ⁿ appends in total and a 2ⁿ⁻¹-character string for the last row: for n = 30 that is over 10⁹ appends and hundreds of megabytes.</p>`,
  traceNote: `<p>Rows are written as calls return, so row 1 appears first and the original call last. Each row takes the parent's symbol from the row above it and copies it (odd k) or flips it (even k).</p>`,
  wrong: [
    {
      id: "w1", label: "A 0-based parent for 1-based positions", defect: "off-by-one",
      find: "int parent = kthGrammar(n - 1, (k + 1) / 2);",
      replace: "int parent = kthGrammar(n - 1, k / 2);",
      why: `<p><code>k / 2</code> is the parent of a position counted from 0. With positions counted from 1, the children of j are 2j − 1 and 2j, so the parent is ⌈k / 2⌉. For n = 3, k = 1 the buggy call asks for position 0 of row 2, which does not exist, and nothing in the recursion notices.</p>`,
      test: { a: [3, 1], e: 0 }, stress: true
    },
    {
      id: "w2", label: "Flipping the first child instead of the second", defect: "contract",
      find: "return k % 2 == 1 ? parent : 1 - parent;",
      replace: "return k % 2 == 1 ? 1 - parent : parent;",
      why: `<p>The rule 0 → 01 and 1 → 10 keeps the parent's symbol in the <i>first</i> position of the pair and flips it in the second. Swapping them gives row 2 = 10 instead of 01, and every row after it is wrong.</p>`,
      test: { a: [2, 1], e: 0 }
    },
    {
      id: "w3", label: "Building the rows", defect: "too-slow",
      code: "class Solution {\n    public int kthGrammar(int n, int k) {\n        String row = \"0\";\n        for (int r = 2; r <= n; r++) {                  // build every row, as the statement describes\n            StringBuilder next = new StringBuilder();\n            for (int i = 0; i < row.length(); i++) next.append(row.charAt(i) == '0' ? \"01\" : \"10\");\n            row = next.toString();\n        }\n        return row.charAt(k - 1) - '0';\n    }\n}\n",
      why: `<p>It follows the statement exactly, so every small test passes, but row n has 2ⁿ⁻¹ symbols: for n = 30 the loop appends over 10⁹ characters and holds a string of 536 870 912. The recursion reads only one symbol per row.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>A loop with a flip counter:</b> walk from the bottom, replacing k by <code>(k + 1) / 2</code> once per row and counting how often k was even (a second child); the answer is that count modulo 2. O(n) time and O(1) space.</p>`,
    `<p><b>A bit formula:</b> the answer is the parity of the number of 1 bits in k − 1, <code>Integer.bitCount(k − 1) &amp; 1</code>. Read from the top, the binary digits of k − 1 say which child was taken at each level.</p>`,
    `<p><b>Halves instead of parents:</b> row n is row n − 1 followed by its complement, so if k is in the second half the answer is the flipped symbol at k − 2ⁿ⁻². A wrong half length (2ⁿ⁻¹ instead of 2ⁿ⁻²) is the usual bug in this version.</p>`,
    `<p><b>Find Kth Bit in Nth Binary String (LeetCode 1545):</b> a different growth rule (reverse, invert, and a middle 1), solved the same way: locate which part of the previous row the position falls in and recurse.</p>`
  ],
  explain: `<p>"I started by refusing to build the rows, because row thirty has more than five hundred million symbols. Then I asked where a single symbol comes from. Every symbol of the row above turns into two symbols, so position k in row n came from position k plus one, over two, in row n minus one. I define the function as 'the symbol at position k of row n' and trust the recursive call to give me the parent's symbol. Zero becomes zero-one and one becomes one-zero, so the first child, an odd k, copies the parent and the second child, an even k, flips it. The base case is row one, which is just zero. That's one call per row, so O(n) time and O(n) stack depth, at most thirty frames. I'd test n equal to one, the last symbol of a row, and n equal to three with k equal to three, where the parent position rounds up."</p>`,
  followups: [
    { q: "Can you do it without recursion?", a: "Yes. Loop while n > 1: if k is even, count a flip; then set k = (k + 1) / 2 and decrease n. The answer is the flip count modulo 2. Or compute Integer.bitCount(k − 1) % 2 directly." },
    { q: "Why (k + 1) / 2 and not k / 2?", a: "Positions start at 1, so the children of position j are 2j − 1 and 2j and the parent of k is ⌈k / 2⌉, which integer division writes as (k + 1) / 2. k / 2 is the parent only when positions start at 0." }
  ],
  insight: {
    trigger: "Each item of a generated level comes from exactly one item of the level above, and the levels are too large to build.",
    technique: "Recurse on the parent's position and apply the child's rule; trust the call's one-sentence contract.",
    invariant: "kthGrammar(n, k) returns symbol k of row n; its parent is symbol (k + 1) / 2 of row n − 1.",
    trap: "A 0-based parent (k / 2) for 1-based positions, or building rows of 2²⁹ symbols."
  },
  related: ["P0050", "P0231"]
};
