export default {
  id: "P0072",
  source: "LeetCode 72",
  site: "leetcode",
  num: 72,
  title: "Edit Distance",
  url: "https://leetcode.com/problems/edit-distance/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["dp-string"],
  module: "m23",

  contract: `<p>You get two words of lowercase letters, <code>word1</code> and <code>word2</code>; either may be empty. One operation inserts a letter at any position, deletes one letter, or replaces one letter by another. Return the fewest operations that turn <code>word1</code> into <code>word2</code>.</p>`,
  clarify: [
    { q: "Do all three operations cost the same?", a: "Yes, one each. Different costs only change the constants in the transition, not its shape." },
    { q: "Is swapping two neighbouring letters a single operation?", a: "No. A swap costs two operations here, for example two replacements. Counting a swap as one gives a different distance (Damerau–Levenshtein) with one more case in the transition." },
    { q: "Can a word be empty?", a: "Yes, both can have zero letters. Then the answer is the length of the other word: insert everything, or delete everything." },
    { q: "Does it matter where the operations happen, or in which order?", a: "Only the count is returned. Many different sequences can be optimal; listing one of them is the usual follow-up." }
  ],
  constraints: `<p>0 ≤ <code>word1.length</code>, <code>word2.length</code> ≤ 500 · lowercase English letters only</p>`,
  target: `<p>Searching over sequences of operations explodes: every step can insert any of 26 letters at any position, or delete or replace any letter, more than 50·n choices each time. There are only 501 × 501 ≈ 2.5·10⁵ pairs of prefixes, and each pair's answer follows from three smaller pairs in O(1), so O(n·m), a quarter of a million cheap steps, is the target. The table takes about 1 MB; two rows need O(m).</p>`,
  handExample: {
    input: "word1 = \"surat\", word2 = \"sarita\"",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>Replace the u by an a (s<b>a</b>rat), replace the second a by an i (sar<b>i</b>t) and insert an a at the end (sarit<b>a</b>): three operations. Two are not enough: one must be an insertion, because "sarita" is one letter longer, and the other a replacement. Then four letters of "surat" would survive unchanged, in order, inside "sarita", but the longest subsequence the two words share has only three letters, such as "srt".</p>`
  },
  six: {
    contract: "Fewest single-letter insertions, deletions and replacements that turn word1 into word2; either word may be empty.",
    constraints: "Both lengths ≤ 500: an O(n·m) table of about 2.5·10⁵ cells.",
    example: "\"surat\" → \"sarita\" is 3: two replacements and one insertion.",
    brute: "Recurse on the last letters: keep them if equal, otherwise try replace, delete and insert. Up to three calls per step: exponential.",
    bottleneck: "The recursion meets the same pair of prefixes along many paths; there are only (n + 1)(m + 1) different pairs.",
    invariant: "dp[i][j] is the fewest operations from word1[0..i) to word2[0..j); dp[i][0] = i and dp[0][j] = j. It breaks if the base row and column are left at 0, or if the replace move is forgotten."
  },
  hints: {
    h1: `<p>Look at the last letter of each word. An optimal sequence of operations must deal with both of them somehow. What can happen to them?</p>`,
    h2: `<p>Let dp[i][j] be the fewest operations that turn the first i letters of <code>word1</code> into the first j letters of <code>word2</code>. If the two last letters are equal, they can stay. Otherwise the last letter of <code>word1</code> is replaced or deleted, or the last letter of <code>word2</code> is inserted. And how much does it cost to turn i letters into none?</p>`,
    idea: `<p>dp[i][0] = i and dp[0][j] = j. Then, row by row: <code>dp[i][j] = dp[i − 1][j − 1]</code> when the letters match, otherwise <code>1 + min(dp[i − 1][j − 1], dp[i − 1][j], dp[i][j − 1])</code> for replace, delete and insert. The answer is dp[n][m].</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i][j] is the fewest operations that turn <code>word1[0..i)</code>, the first i letters, into <code>word2[0..j)</code>, the first j letters. The whole answer is the case i = n, j = m.</p>` },
    { label: "The transition", html: `<p>Look at the last letters, a = <code>word1.charAt(i - 1)</code> and b = <code>word2.charAt(j - 1)</code>.</p><ul><li>If a = b, keep the letter: <code>dp[i - 1][j - 1]</code>, at no cost.</li><li>Otherwise pay 1 for one of three last moves: <b>replace</b> a by b (diagonal, <code>dp[i - 1][j - 1]</code>), <b>delete</b> a (up, <code>dp[i - 1][j]</code>), or <b>insert</b> b (left, <code>dp[i][j - 1]</code>). Take the cheapest.</li></ul><p>The arrows are the same as in Longest Common Subsequence; what changes is what they cost.</p>` },
    { label: "The base cases", html: `<p>Turning i letters into the empty word takes i deletions: <code>dp[i][0] = i</code>. Building j letters from nothing takes j insertions: <code>dp[0][j] = j</code>. These are not zeros, as they are in LCS: here a cell counts operations, and an empty prefix against a non-empty one still needs some. Copying LCS's free zero borders is the most common mistake on this problem.</p>` },
    { label: "The evaluation order and the answer", html: `<p>Every cell reads the cells above, to the left and diagonally above-left, so fill row 0 and column 0 first, then the rows top to bottom, each left to right. The answer is dp[n][m].</p>` },
    { label: "Reconstruct the operations", html: `<p>Walk back from (n, m) and ask which move produced each value: equal letters with <code>dp[i][j] == dp[i - 1][j - 1]</code> mean "keep"; <code>dp[i - 1][j - 1] + 1</code> means "replace"; <code>dp[i - 1][j] + 1</code> means "delete a"; otherwise it was "insert b". This lists one optimal sequence from the end of the words to the start, and it needs the whole table. The trace below records it for "surat" and "sarita".</p>` },
    { label: "Reduce the space", html: `<p>Row i reads only rows i and i − 1, so two arrays of m + 1 ints are enough. Start each new row with <code>cur[0] = i</code>: that is the base column in the rolled form, and leaving the old value there is the classic bug of the two-row version. With one array, keep the old diagonal in a variable before each overwrite.</p>` }
  ],
  correctness: `<p><b>What an optimal sequence does to the last letters.</b> Follow every letter of A = <code>word1[0..i)</code> through an optimal sequence of operations: each one is either deleted at some point, or survives (perhaps replaced) as a letter of B = <code>word2[0..j)</code>, and the survivors keep their order. Letters of B that do not come from A were inserted. Changing a surviving letter costs at least one replacement when it differs from its final letter, and nothing otherwise.</p>
<p><b>Three cases.</b> If A's last letter a is deleted, the rest turns A without a into B, which costs at least dp(i − 1, j), so the total is at least 1 + dp(i − 1, j). If B's last letter b was inserted, the total is at least 1 + dp(i, j − 1). Otherwise a survives and becomes b: nothing after a in A can survive, and nothing after b in B was inserted, so a becomes exactly b, and the total is at least dp(i − 1, j − 1), plus one if a ≠ b. Each of these bounds is reached by doing the smaller job optimally and then the one last move, so dp(i, j) is the smallest of them.</p>
<p><b>Why a match needs only the diagonal.</b> dp(i − 1, j − 1) ≤ dp(i − 1, j) + 1: turn A without a into B, then delete B's last letter. In the same way dp(i − 1, j − 1) ≤ dp(i, j − 1) + 1. So when a = b, the free diagonal is never worse than deleting or inserting, which is why the code takes it alone.</p>
<p><b>Base cases and induction.</b> dp(i, 0) = i, because each operation shortens a word by at most one letter, and dp(0, j) = j for the same reason. Each cell reads only cells that are filled before it, so by induction over the fill order every cell is right, including dp[n][m].</p>`,
  complexity: `<p><b>Time.</b> n · m cells, each with one <code>charAt</code> comparison and at most two <code>Math.min</code> calls: O(n·m), at most 2.5·10⁵ steps. Filling the borders is O(n + m), and so is the walk back.</p>
<p><b>Space.</b> (n + 1)(m + 1) ints, about 1 MB at 500 × 500, stored as 501 row arrays. Two rows take O(m) and still give the distance; listing the operations needs the full table.</p>
<p><b>The recursion it replaces.</b> Without a table each mismatch makes three calls, so 500 a's against 500 b's would need more calls than could ever finish.</p>`,
  traceNote: `<p>The first row is the base row 0, 1, 2, …: the cost of building each prefix of "sarita" from nothing. Every later row starts with its base value i. After the table, the walk back starts in the bottom-right cell and names the move that produced each value, so the operations appear from the end of the words to the start, while the count of operations still needed falls to 0.</p>`,
  wrong: [
    {
      id: "w1", label: "Forgetting the replace move", defect: "contract",
      find: "                else dp[i][j] = 1 + Math.min(dp[i - 1][j - 1],      // replace word1's letter by word2's\n                                    Math.min(dp[i - 1][j],          // delete word1's letter\n                                             dp[i][j - 1]));        // insert word2's letter",
      replace: "                else dp[i][j] = 1 + Math.min(dp[i - 1][j],          // delete word1's letter\n                                             dp[i][j - 1]);         // insert word2's letter",
      why: `<p>Without replacement the only way to change a letter is to delete it and insert the new one, which costs two. For "a" and "b" this version answers 2 instead of 1. It is the right answer to a different question: with deletions and insertions only, the distance is n + m − 2·LCS. Read the three operations off the statement before writing the transition.</p>`,
      test: { a: ["a", "b"], e: 1 }, stress: true
    },
    {
      id: "w2", label: "A base row and column of zeros, as in LCS", defect: "edge-case",
      find: "        for (int i = 0; i <= n; i++) dp[i][0] = i;            // delete all i letters\n        for (int j = 0; j <= m; j++) dp[0][j] = j;            // insert all j letters\n",
      replace: "        // the borders stay 0, as in Longest Common Subsequence\n",
      why: `<p>In LCS an empty prefix scores 0, so its borders are free. Here they count operations: turning "a" into nothing costs one deletion, not zero. The wrong border does not only break empty words; it leaks into every cell that reads it. For "ab" and "b", cell (1, 1) is fine, but cell (2, 1) keeps the matching b for free and reads dp[1][0], which should be 1 (delete the a) and is 0, so the answer is 0 instead of 1.</p>`,
      test: { a: ["ab", "b"], e: 1 }
    },
    {
      id: "w3", label: "Comparing the words letter by letter in place", defect: "wrong-technique",
      code: "class Solution {\n    public int minDistance(String word1, String word2) {\n        int common = Math.min(word1.length(), word2.length());\n        int ops = Math.abs(word1.length() - word2.length());    // insert or delete the extra letters at the end\n        for (int i = 0; i < common; i++)\n            if (word1.charAt(i) != word2.charAt(i)) ops++;        // replace every letter that differs in place\n        return ops;\n    }\n}\n",
      why: `<p>Counting the positions that differ, plus the difference in length, assumes the letters stay lined up by index. One deletion near the start shifts everything after it: "abc" becomes "bc" by deleting the a, but compared in place, a against b and b against c both differ, and this version answers 3 instead of 1. The table considers every way of lining the words up, which is why it needs n · m cells.</p>`,
      test: { a: ["abc", "bc"], e: 1 }, stress: true
    },
    {
      id: "w4", label: "The plain recursion on the last letters", defect: "too-slow",
      code: "class Solution {\n    public int minDistance(String word1, String word2) {\n        return dist(word1, word2, word1.length(), word2.length());\n    }\n\n    private int dist(String a, String b, int i, int j) {   // turn a[0..i) into b[0..j)\n        if (i == 0) return j;\n        if (j == 0) return i;\n        if (a.charAt(i - 1) == b.charAt(j - 1)) return dist(a, b, i - 1, j - 1);\n        return 1 + Math.min(dist(a, b, i - 1, j - 1), Math.min(dist(a, b, i - 1, j), dist(a, b, i, j - 1)));\n    }\n}\n",
      why: `<p>The recurrence and the base cases are right, but every mismatch makes three calls, and the same pair (i, j) is solved again each time a different path reaches it. With 500 a's against 500 b's every pair of letters differs, and the number of calls grows exponentially. Caching dp(i, j) or filling the table makes it O(n·m).</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Delete Operation for Two Strings (LeetCode 583):</b> deletions from both words only. Drop the replace move and let the left move delete from <code>word2</code>; the answer equals n + m − 2·LCS.</p>`,
    `<p><b>Minimum ASCII Delete Sum for Two Strings (LeetCode 712):</b> the same table with weighted moves: a deletion costs the letter's character code, and the borders become prefix sums of those codes.</p>`,
    `<p><b>Is the distance at most one?</b> No table is needed: walk both words with two pointers until the first difference, then compare the rest once with the three possible shifts. O(n) instead of O(n·m).</p>`,
    `<p><b>Swaps as one operation:</b> the Damerau–Levenshtein distance adds one case: when the last two letters of each prefix are the same pair in the opposite order, dp[i − 2][j − 2] + 1 is also allowed.</p>`
  ],
  explain: `<p>"I define dp of i, j as the fewest operations that turn the first i letters of word one into the first j letters of word two. For the transition I look at the two last letters. If they're equal, I keep them, so dp of i, j is dp of i minus one, j minus one. If not, the last move is a replace, which is the diagonal plus one, a delete, which is the cell above plus one, or an insert, the cell to the left plus one, and I take the minimum. The base cases matter here: turning i letters into nothing costs i deletions, and building j letters costs j insertions, so the borders are i and j, not zeros like in LCS. I fill row by row and the answer is the bottom-right cell. That's O(n times m), a quarter of a million cells, and I can keep just two rows if I only need the number; to list the operations I keep the table and walk back from the corner. I'd test an empty word, two equal words, a single replacement, and abc against bc, where comparing in place fails."</p>`,
  followups: [
    { q: "How would you output the actual operations?", a: "Keep the full table and walk back from (n, m): equal letters with an equal diagonal are kept; a value one more than the diagonal is a replacement; one more than the cell above is a deletion; otherwise it is an insertion. That lists one optimal sequence, from the end to the start, in O(n + m)." },
    { q: "What if a replacement cost two instead of one?", a: "Then a replacement is never better than a deletion plus an insertion, so the replace move can be dropped and the distance becomes n + m − 2·LCS. In general, each move's constant changes and the table stays the same." }
  ],
  insight: {
    trigger: "Turn one sequence into another with insertions, deletions and replacements, and count or list the fewest.",
    technique: "A table over pairs of prefixes with borders dp[i][0] = i and dp[0][j] = j: the diagonal to keep or replace, up to delete, left to insert.",
    invariant: "dp[i][j] is the cost for the first i and the first j letters, and every cell it reads is already final.",
    trap: "Forgetting the replace move, zero borders copied from LCS, comparing the words in place, and the plain recursion."
  },
  related: ["P1143", "P0583", "CSES1639", "P0044", "P0010"]
};
