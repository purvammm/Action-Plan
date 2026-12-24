export default {
  id: "P1143",
  source: "LeetCode 1143",
  site: "leetcode",
  num: 1143,
  title: "Longest Common Subsequence",
  url: "https://leetcode.com/problems/longest-common-subsequence/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["dp-string"],
  module: "m23",

  contract: `<p>You get two strings of lowercase letters, <code>text1</code> and <code>text2</code>. Return the length of the longest string that is a <b>subsequence</b> of both. A subsequence keeps letters in their original order but may leave any of them out, so it does not have to be contiguous: "apr" is a subsequence of "nagpur". If the strings share no letter, the answer is 0.</p>`,
  clarify: [
    { q: "Must the common part be contiguous?", a: "No. It is a subsequence, so letters may be skipped in both strings, as long as the order is kept. The contiguous version, the longest common substring, is a different problem with a different transition." },
    { q: "Do I return the subsequence or its length?", a: "Only the length. Printing one longest subsequence is the usual follow-up, and it needs the full table: walk back from the last cell." },
    { q: "Is the longest subsequence unique?", a: "Its length is, the subsequence is not. For \"nagpur\" and \"kanpur\" both \"npur\" and \"apur\" have length 4, so any reconstruction may return either." },
    { q: "Can a string be empty?", a: "No, both have 1 to 1000 letters. The empty prefix still appears inside the solution, as the base case of the table." }
  ],
  constraints: `<p>1 ≤ <code>text1.length</code>, <code>text2.length</code> ≤ 1000 · lowercase English letters only</p>`,
  target: `<p>A string of 1000 letters has 2¹⁰⁰⁰ subsequences, so listing them is hopeless. There are only 1001 × 1001 pairs of prefixes, about 10⁶, and the answer for each pair follows from three smaller pairs in O(1). So O(n·m) time, about a million cheap steps, is the target. The full table of ints takes about 4 MB; keeping two rows needs only O(m).</p>`,
  handExample: {
    input: "text1 = \"nagpur\", text2 = \"kanpur\"",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>"npur" works: n, p, u, r appear in this order in both words. So does "apur". Five letters would need "anpur", but in "nagpur" the n comes before the a, while in "kanpur" the a comes before the n, so no common subsequence uses both of them.</p>`
  },
  six: {
    contract: "Length of the longest sequence of letters that appears in order, not necessarily contiguous, in both strings; 0 if they share no letter.",
    constraints: "Both lengths ≤ 1000: an O(n·m) table of about 10⁶ cells.",
    example: "\"nagpur\", \"kanpur\" → 4 (\"npur\" or \"apur\").",
    brute: "List all 2ⁿ subsequences of the shorter string and check each against the other string: exponential.",
    bottleneck: "A recursion on the two prefixes reaches the same pair of prefixes along many paths, but there are only (n + 1)(m + 1) different pairs.",
    invariant: "dp[i][j] is the LCS length of the first i letters of text1 and the first j of text2; a match extends dp[i − 1][j − 1], a mismatch takes max(dp[i − 1][j], dp[i][j − 1]). It breaks if a match extends the larger neighbour, which lets one letter pair twice."
  },
  hints: {
    h1: `<p>Look at the last letter of each string. Either they are equal or they are not. In each case, what does a longest common subsequence do with those two letters?</p>`,
    h2: `<p>Let dp[i][j] be the LCS length of the first i letters of <code>text1</code> and the first j letters of <code>text2</code>. If the two last letters are equal, pair them. If not, at least one of them is unused, so drop it and solve the smaller pair of prefixes.</p>`,
    idea: `<p>A table of (n + 1) × (m + 1) ints, with row 0 and column 0 equal to 0. Fill it row by row: on a match <code>dp[i][j] = dp[i − 1][j − 1] + 1</code>, otherwise <code>dp[i][j] = max(dp[i − 1][j], dp[i][j − 1])</code>. The answer is dp[n][m]. Walk back from (n, m) to read one longest subsequence.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i][j] is the length of a longest common subsequence of <code>text1[0..i)</code>, the first i letters, and <code>text2[0..j)</code>, the first j letters. Indexing by prefix lengths, not by positions, makes the empty prefix (i = 0 or j = 0) an ordinary cell.</p>` },
    { label: "The transition", html: `<p>Compare the last letters, <code>a = text1.charAt(i - 1)</code> and <code>b = text2.charAt(j - 1)</code>.</p><ul><li>If <code>a == b</code>, pair them and add one to the best of the shorter prefixes: <code>dp[i][j] = dp[i - 1][j - 1] + 1</code>.</li><li>Otherwise they cannot both be used, so leave one out: <code>dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])</code>.</li></ul><p>Each cell depends on three neighbours: the one above, the one to the left and the one diagonally above-left. Drawing those three arrows is the quickest way to check any two-string DP.</p>` },
    { label: "The base cases and the evaluation order", html: `<p>An empty prefix has nothing in common with anything: dp[0][j] = dp[i][0] = 0. <code>new int[n + 1][m + 1]</code> already holds zeros, so the base cases cost nothing. Every arrow points up, left or up-left, so filling the rows from top to bottom, each from left to right, finds all three neighbours ready.</p>` },
    { label: "Where the answer is, and one subsequence", html: `<p>The answer is dp[n][m], both whole strings. To print one longest subsequence, walk back from (n, m): if the two letters match, keep the letter and move diagonally; otherwise move to the neighbour that holds the larger value, up when <code>dp[i - 1][j] &gt;= dp[i][j - 1]</code>, else left. Stop at row 0 or column 0 and read the kept letters in reverse. The walk takes at most n + m steps and needs the whole table; the trace below records it.</p>` },
    { label: "Reduce the space", html: `<p>Row i reads only rows i and i − 1, so two arrays of m + 1 ints are enough: O(m) space, or O(min(n, m)) with the shorter string along the columns. With a single array, save the old diagonal in a variable before you overwrite a cell, because on a match you need the previous row's <code>dp[j - 1]</code>, and the current row has already replaced it. The reduced versions give the length only; the walk back needs every row.</p>` }
  ],
  correctness: `<p><b>Common subsequences as pairings.</b> A common subsequence of A = <code>text1[0..i)</code> and B = <code>text2[0..j)</code> is a set of pairs of positions (p, q) with equal letters, increasing in both coordinates. Write L(i, j) for the largest number of pairs.</p>
<p><b>Upper bound.</b> Take a best pairing. If it does not use position i − 1 of A, it is a pairing of A without its last letter and B, so it has at most L(i − 1, j) pairs. If it does not use position j − 1 of B, it has at most L(i, j − 1). If it uses both, they must pair with each other, since they are the last positions on both sides; then a = b, and the other pairs form a pairing of the two shorter prefixes, at most L(i − 1, j − 1) + 1 in all.</p>
<p><b>Achievability.</b> Each of these values can be reached: keep a best pairing of the smaller prefixes, and add the pair (i − 1, j − 1) when a = b.</p>
<p><b>Why a match needs only the diagonal.</b> When a = b, L(i − 1, j) ≤ L(i − 1, j − 1) + 1, because removing B's last letter removes at most one pair, and likewise L(i, j − 1) ≤ L(i − 1, j − 1) + 1. So the maximum is the diagonal plus one, which is the code's match branch. When a ≠ b, the third case is impossible and the maximum of the other two remains.</p>
<p><b>Induction over the fill order.</b> Row 0 and column 0 are right (no pairs). Each cell reads only cells above it or to its left, which are already final, so every cell is right when it is filled, and dp[n][m] = L(n, m) is the answer.</p>`,
  complexity: `<p><b>Time.</b> n · m cells, each with one <code>charAt</code> (O(1) on a <code>String</code>), one comparison and at most one <code>Math.max</code>: O(n·m), about 10⁶ steps for the largest input. The walk back adds O(n + m).</p>
<p><b>Space.</b> The table holds (n + 1)(m + 1) ints, about 4 MB at the limit. In Java an <code>int[][]</code> is an array of 1001 separate row arrays, each with its own small header, so the overhead is a few kilobytes on top. Two rows bring it down to O(m), at the price of the reconstruction.</p>
<p><b>The recursion it replaces.</b> Without a table, a mismatch branches into two calls, so two strings with no common letter cost about C(n + m, n) calls, astronomically many at n = m = 1000.</p>`,
  traceNote: `<p>The first rows are the table, one row of <code>text1</code> at a time: along a row the values never fall, and each grows by at most one. Then the walk back starts in the bottom-right cell. Each diagonal move keeps a letter, so the kept letters, read right to left, are one longest common subsequence.</p>`,
  wrong: [
    {
      id: "w1", label: "Matching each letter at its first chance", defect: "greedy",
      code: "class Solution {\n    public int longestCommonSubsequence(String text1, String text2) {\n        int count = 0, from = 0;\n        for (int i = 0; i < text1.length(); i++) {        // pair each letter with its next copy in text2\n            int k = text2.indexOf(text1.charAt(i), from);\n            if (k >= 0) {\n                count++;\n                from = k + 1;\n            }\n        }\n        return count;\n    }\n}\n",
      why: `<p>This is the subsequence check from Is Subsequence, used as if every letter of <code>text1</code> had to be matched. Grabbing a letter as soon as it appears can jump far ahead in <code>text2</code> and block better pairs. For "cab" and "abc" it pairs the c first, at the end of "abc", and then nothing else fits, so it returns 1; leaving out the c gives "ab", length 2. Whether to use a letter depends on what comes later, which is exactly the choice the table keeps open.</p>`,
      test: { a: ["cab", "abc"], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Extending the larger neighbour on a match", defect: "invariant",
      find: "dp[i][j] = dp[i - 1][j - 1] + 1;",
      replace: "dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]) + 1;",
      why: `<p>On a match the new pair may only be added to a pairing of the two <i>shorter</i> prefixes. dp[i − 1][j] may already use the last letter of <code>text2</code>, so adding one to it pairs that letter twice. For "aa" and "a" the second a of "aa" adds one to dp[1][1] = 1, which already used the only a of "a", and the result is 2 instead of 1.</p>`,
      test: { a: ["aa", "a"], e: 1 }
    },
    {
      id: "w3", label: "One row without saving the diagonal", defect: "update-order",
      code: "class Solution {\n    public int longestCommonSubsequence(String text1, String text2) {\n        int m = text2.length();\n        int[] dp = new int[m + 1];                            // one row, reused for every i\n        for (int i = 1; i <= text1.length(); i++) {\n            for (int j = 1; j <= m; j++) {\n                if (text1.charAt(i - 1) == text2.charAt(j - 1)) dp[j] = dp[j - 1] + 1;   // dp[j - 1] is already row i\n                else dp[j] = Math.max(dp[j], dp[j - 1]);\n            }\n        }\n        return dp[m];\n    }\n}\n",
      why: `<p>In a single array, <code>dp[j - 1]</code> has already been overwritten with row i by the time cell j is computed, but a match needs the <i>previous</i> row's value there, the diagonal. For "a" and "aa" both letters of "aa" match the one a: the second adds one to the first, and the answer becomes 2. Save the old value in a variable (<code>int diag</code>) before each overwrite, or keep two rows.</p>`,
      test: { a: ["a", "aa"], e: 1 }
    },
    {
      id: "w4", label: "The plain recursion on two suffixes", defect: "too-slow",
      code: "class Solution {\n    public int longestCommonSubsequence(String text1, String text2) {\n        return lcs(text1, text2, 0, 0);\n    }\n\n    private int lcs(String a, String b, int i, int j) {   // LCS of the suffixes a[i..] and b[j..]\n        if (i == a.length() || j == b.length()) return 0;\n        if (a.charAt(i) == b.charAt(j)) return 1 + lcs(a, b, i + 1, j + 1);\n        return Math.max(lcs(a, b, i + 1, j), lcs(a, b, i, j + 1));\n    }\n}\n",
      why: `<p>The recurrence is right, read from the front, but every mismatch makes two calls, and the same pair (i, j) is reached along many different paths. With 1000 a's against 1000 b's every comparison is a mismatch, so the calls number about C(2000, 1000). There are only 1001 × 1001 different pairs: caching each answer (memoisation) or filling the table makes it O(n·m).</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Delete Operation for Two Strings (LeetCode 583):</b> the fewest deletions that make two strings equal. The letters that survive form a common subsequence, so the answer is n + m − 2·LCS.</p>`,
    `<p><b>Edit Distance (LeetCode 72):</b> the same table over prefixes, but a mismatch may also be fixed by one replacement, the cells count operations instead of matches, and the base row and column hold j and i instead of zeros.</p>`,
    `<p><b>Longest common substring:</b> when the shared part must be contiguous, a mismatch resets the cell to 0 and the answer is the largest cell anywhere, not dp[n][m]. Maximum Length of Repeated Subarray (LeetCode 718) is this version on arrays.</p>`,
    `<p><b>Shortest Common Supersequence (LeetCode 1092):</b> walk back the same table, but write every letter you pass: matched letters once, and the letters of each string that the walk drops as well. Its length is n + m − LCS.</p>`
  ],
  explain: `<p>"I index the state by prefixes: dp of i, j is the length of the longest common subsequence of the first i letters of text one and the first j letters of text two. For the transition I look at the two last letters. If they're equal, I pair them and add one to dp of i minus one, j minus one. If they're not, one of them can't be used, so I take the larger of dp of i minus one, j and dp of i, j minus one. The base cases are the empty prefixes, row zero and column zero, which are all zero, and Java's new array gives me those for free. Every cell reads up, left and up-left, so I fill row by row, and the answer is in the bottom-right cell. That's O(n times m) time, a million cells here. For space I can keep two rows, but if they want the subsequence itself I keep the full table and walk back from the corner: diagonal on a match, otherwise towards the larger neighbour. I'd test no common letter, repeated letters like a, a against a, and cab against abc, where greedy matching fails."</p>`,
  followups: [
    { q: "How would you return the subsequence itself, not just its length?", a: "Keep the full table and walk back from (n, m): on equal letters keep the letter and move diagonally; otherwise move up or left to the neighbour with the larger value. Read the kept letters in reverse. The walk is O(n + m)." },
    { q: "The two sequences have 10⁵ elements each. What changes?", a: "The table would have 10¹⁰ cells, too slow and far too big. Two rows fix the memory but not the time. If the elements of one sequence are all distinct, as in two permutations, LCS becomes the longest increasing subsequence of the matching positions, O(n log n). In general nothing much faster than n·m is known; Hirschberg's algorithm keeps the time and brings the reconstruction down to linear space." }
  ],
  insight: {
    trigger: "Two sequences whose elements are kept, deleted or aligned in order: the longest shared subsequence, the fewest deletions, an alignment.",
    technique: "A table over pairs of prefixes, dp[i][j], filled row by row: the diagonal plus one on a match, otherwise the larger of up and left.",
    invariant: "dp[i][j] is the answer for the first i and the first j letters, and every cell it reads is already final.",
    trap: "Extending the larger neighbour on a match, a one-row version that overwrites the diagonal, greedy matching, and the plain recursion."
  },
  related: ["P0072", "P0583", "ATDPF", "P0516", "P0115"]
};
