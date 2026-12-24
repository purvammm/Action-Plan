export default {
  id: "P0516",
  source: "LeetCode 516",
  site: "leetcode",
  num: 516,
  title: "Longest Palindromic Subsequence",
  url: "https://leetcode.com/problems/longest-palindromic-subsequence/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["dp-string", "dp-interval"],
  module: "m23",

  contract: `<p>You get a string <code>s</code> of lowercase letters. Return the length of its longest <b>palindromic subsequence</b>: a selection of letters, kept in their original order but not necessarily next to each other, that reads the same forwards and backwards.</p>`,
  clarify: [
    { q: "Must the palindrome be contiguous?", a: "No. Letters may be skipped, as in any subsequence: \"abca\" has the palindromic subsequence \"aba\" of length 3, although its longest palindromic substring has length 1." },
    { q: "Does a single letter count?", a: "Yes. One letter reads the same both ways, so the answer is at least 1 for every non-empty string." },
    { q: "Can the string be empty, and how long can it be?", a: "It has 1 to 1000 letters, so the answer is between 1 and 1000." },
    { q: "Do I return the palindrome or its length?", a: "The length. Building one longest palindrome is a walk back through the same table." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 1000 · lowercase English letters only</p>`,
  target: `<p>2¹⁰⁰⁰ subsequences rule out trying them. A substring s[i..j] is fixed by its two ends, so there are about n²/2 = 5·10⁵ of them, and each one's answer follows from at most three shorter ones. O(n²) time, half a million cheap steps, is the target; the table takes about 4 MB, or O(n) with one row.</p>`,
  handExample: {
    input: "s = \"madras\"",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>Every letter except a appears once, so a palindrome can use at most one pair, the two a's, with one letter between them: "ada" or "ara". A palindrome of length 4 would need two equal pairs, and there is only one.</p>`
  },
  six: {
    contract: "Length of the longest subsequence (order kept, gaps allowed) that is a palindrome; at least 1.",
    constraints: "n ≤ 1000: an O(n²) table over substrings, about 5·10⁵ cells.",
    example: "\"madras\" → 3 (\"ada\" or \"ara\"); \"abca\" → 3 (\"aba\").",
    brute: "Try all 2ⁿ subsequences and test each one: exponential.",
    bottleneck: "The recursion on the two ends of s[i..j] solves the same substring many times; there are only about n²/2 substrings.",
    invariant: "dp[i][j] is the answer for s[i..j]; equal ends give dp[i + 1][j − 1] + 2, different ends max(dp[i + 1][j], dp[i][j − 1]); rows are filled from the bottom. It breaks if i runs upwards, because row i + 1 is not ready."
  },
  hints: {
    h1: `<p>Look at the first and the last letter of the string. If they are equal, what can a longest palindrome do with them? If they differ, can a palindrome use both?</p>`,
    h2: `<p>Let dp[i][j] be the answer for the substring s[i..j]. Equal ends can wrap the best palindrome of the inside, s[i + 1..j − 1]. Different ends cannot both be used, so one of them is dropped. Which cells must be ready before dp[i][j]?</p>`,
    idea: `<p><code>dp[i][i] = 1</code>; for i from n − 1 down to 0 and j from i + 1 up to n − 1: if <code>s[i] == s[j]</code> then <code>dp[i][j] = dp[i + 1][j − 1] + 2</code>, otherwise <code>max(dp[i + 1][j], dp[i][j − 1])</code>. The answer is dp[0][n − 1]. (Equivalently, it is the LCS of s and its reverse.)</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i][j] is the length of the longest palindromic subsequence of the substring s[i..j], both ends included. The state is an <b>interval</b> of one string, not a pair of prefixes of two strings: a palindrome is built from both ends at once.</p>` },
    { label: "The transition", html: `<p>Compare the two ends. If <code>s.charAt(i) == s.charAt(j)</code> (with i &lt; j), they can wrap the best palindrome inside: <code>dp[i + 1][j - 1] + 2</code>. If they differ, no palindrome uses both, because its first and last letters would differ; drop one end: <code>Math.max(dp[i + 1][j], dp[i][j - 1])</code>.</p>` },
    { label: "The base cases", html: `<p>A single letter is a palindrome: <code>dp[i][i] = 1</code>. When j = i + 1 and the ends are equal, the inside s[i + 1..i] is empty, and the cell dp[i + 1][i], below the diagonal, is still 0 from <code>new int[n][n]</code>, which is exactly the length of an empty palindrome.</p>` },
    { label: "The evaluation order", html: `<p>dp[i][j] reads row i + 1 (the cells below it) and dp[i][j − 1] (the cell to its left). So rows go from the bottom, i = n − 1 down to 0, and each row from left to right, j = i + 1 up to n − 1. Filling the shortest intervals first, length by length, works too. Running i upwards reads rows that are still 0, the first wrong version below.</p>` },
    { label: "Where the answer is, and the palindrome itself", html: `<p>The answer is dp[0][n − 1], the whole string. To build one palindrome, walk from (0, n − 1): equal ends join the palindrome, one on each side, and the walk moves to (i + 1, j − 1); otherwise it moves to whichever of (i + 1, j) and (i, j − 1) holds the larger value. The letters collected on the left, a possible middle letter, and the left half reversed make the palindrome.</p>` },
    { label: "Reduce the space", html: `<p>Row i reads only row i + 1 and itself, so one array of n ints works if you keep the old <code>dp[j - 1]</code> of row i + 1, the diagonal, in a variable before it is overwritten: O(n) space. Another route is to notice that a palindromic subsequence of s is exactly a common subsequence of s and its reverse, so the answer is LCS(s, reverse of s), with the two-row LCS table.</p>` }
  ],
  correctness: `<p><b>Equal ends.</b> Let a = s[i] = s[j] with i &lt; j, and let P be a longest palindromic subsequence of s[i..j]. If P uses neither end, then a + P + a is a longer palindrome, which is impossible. If P uses position i but not j, its last letter is also an a, at some position k &lt; j; using position j instead keeps the same letters in the same order, so it is still a palindromic subsequence of the same length. The case of j alone is symmetric. So some longest P uses both ends, and its inside is a palindromic subsequence of s[i + 1..j − 1]: |P| ≤ dp[i + 1][j − 1] + 2. Wrapping a best inside palindrome with the two a's reaches that value.</p>
<p><b>Different ends.</b> A palindrome that used both ends would start with s[i] and end with s[j], which differ. So a longest one lies inside s[i + 1..j] or inside s[i..j − 1], and the larger of those two answers is reached.</p>
<p><b>Induction.</b> By induction on the length j − i + 1: single letters give 1, the empty interval gives 0, and every longer interval reads only shorter ones. The loop order fills each of those before it is read: row i + 1 is complete before row i starts, and within row i, the cell to the left comes first. So every cell is right, and dp[0][n − 1] is the answer.</p>`,
  complexity: `<p><b>Time.</b> n(n − 1)/2 cells above the diagonal, about 5·10⁵ for n = 1000, each with one <code>charAt</code> comparison and at most one <code>Math.max</code>: O(n²).</p>
<p><b>Space.</b> <code>new int[n][n]</code> is about 4 MB at n = 1000, of which only the upper half is used. One row with a saved diagonal needs O(n). The plain recursion on the two ends, without a table, makes two calls at almost every step and does not finish for long strings.</p>`,
  traceNote: `<p>The rows come out in the order the loops fill them: the start i moves from the right end of the string to the left, and for each start, j grows. Only the interval "adra" has equal ends. Its row adds 2 to the answer for the inside, "dr", a cell with a later start, which is why i has to run downwards. Every longer interval that contains "adra" then keeps its 3 by dropping an end.</p>`,
  wrong: [
    {
      id: "w1", label: "Filling the rows from the top", defect: "update-order",
      find: "for (int i = n - 1; i >= 0; i--) {",
      replace: "for (int i = 0; i < n; i++) {",
      why: `<p>dp[i][j] reads row i + 1, which a top-down loop has not filled yet, so those cells still hold 0. For "aba", dp[0][2] adds 2 to dp[1][1], which is set to 1 only when row 1 is reached, after row 0, so the answer is 2 instead of 3. Before choosing a loop order, draw the arrows: here they point down and to the left, so rows go bottom-up and each row goes left to right.</p>`,
      test: { a: ["aba"], e: 3 }
    },
    {
      id: "w2", label: "Longest palindromic substring instead of subsequence", defect: "contract",
      code: "class Solution {\n    public int longestPalindromeSubseq(String s) {\n        int best = 0;\n        for (int centre = 0; centre < 2 * s.length() - 1; centre++) {   // expand around every centre\n            int lo = centre / 2, hi = lo + centre % 2;\n            while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {\n                lo--;\n                hi++;\n            }\n            best = Math.max(best, hi - lo - 1);\n        }\n        return best;\n    }\n}\n",
      why: `<p>Expanding around centres is the right method for Longest Palindromic Substring, where the letters must be next to each other. A subsequence may skip letters: in "abca" the a's at both ends wrap the b (or the c), giving "aba" of length 3, while every palindromic substring of "abca" has length 1. Check "subsequence" or "substring" in the statement before choosing between the two methods.</p>`,
      test: { a: ["abca"], e: 3 }, stress: true
    },
    {
      id: "w3", label: "Forgetting that one letter is a palindrome", defect: "edge-case",
      find: "            dp[i][i] = 1;                                         // one letter is a palindrome\n",
      replace: "",
      why: `<p>Without <code>dp[i][i] = 1</code> the diagonal stays 0. Every even palindrome is still found, because its innermost pair reads the empty cell below the diagonal, which really is 0. But an odd palindrome loses its middle letter, and a string of one letter gets 0. For "a" this version returns 0 instead of 1.</p>`,
      test: { a: ["a"], e: 1 }
    },
    {
      id: "w4", label: "The plain recursion on the two ends", defect: "too-slow",
      code: "class Solution {\n    public int longestPalindromeSubseq(String s) {\n        return lps(s, 0, s.length() - 1);\n    }\n\n    private int lps(String s, int i, int j) {                 // the longest palindromic subsequence of s[i..j]\n        if (i > j) return 0;\n        if (i == j) return 1;\n        if (s.charAt(i) == s.charAt(j)) return 2 + lps(s, i + 1, j - 1);\n        return Math.max(lps(s, i + 1, j), lps(s, i, j - 1));\n    }\n}\n",
      why: `<p>The recurrence is right, but when the ends differ it makes two calls, and both reach the same middle substring s[i + 1..j − 1] again. In a random string the ends differ about 25 times in 26, so the number of calls roughly doubles with each letter. There are only about n²/2 different substrings; storing each answer makes it O(n²).</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Longest Palindromic Substring (LeetCode 5):</b> the letters must be contiguous. Expanding around each of the 2n − 1 centres gives O(n²) time and O(1) space, with no table at all.</p>`,
    `<p><b>Minimum Insertion Steps to Make a String Palindrome (LeetCode 1312):</b> the letters outside a longest palindromic subsequence are the ones that need a partner, so the answer is n − LPS.</p>`,
    `<p><b>Palindromic Substrings (LeetCode 647):</b> count every palindromic substring. The same interval table holds booleans, "is s[i..j] a palindrome", and the count is the number of true cells; expanding around centres also works.</p>`,
    `<p><b>Through LCS:</b> LPS(s) = LCS(s, reverse of s). It reuses a known table, but the direct interval DP needs half the cells and makes the "build from both ends" idea explicit, which is the idea behind every interval DP in this module.</p>`
  ],
  explain: `<p>"A palindrome is built from both ends, so I use an interval state: dp of i, j is the longest palindromic subsequence of the substring from i to j. If the two end letters are equal, they can wrap the best palindrome inside, so it's dp of i plus one, j minus one, plus two; I can argue that some longest palindrome uses both ends. If they differ, no palindrome uses both, so I drop one end and take the larger of the two smaller intervals. The base case is one letter, which gives one; the empty interval is zero. Each cell reads the row below and the cell to its left, so I fill i from the end down to zero and j upwards. The answer is dp of zero, n minus one. That's O(n squared), half a million cells, and with one row and a saved diagonal it's O(n) space. It's also the LCS of the string and its reverse. I'd test one letter, a string that's already a palindrome, all different letters, and abca, where the substring method gives one."</p>`,
  followups: [
    { q: "How would you return the palindrome itself?", a: "Walk from (0, n − 1): equal ends join the palindrome and the walk moves inwards to (i + 1, j − 1); otherwise it moves to the larger of (i + 1, j) and (i, j − 1). Collect the left halves, add a middle letter if the walk ends on a single letter, and mirror. It needs the full table." },
    { q: "Why not just compute LCS(s, reverse(s))?", a: "It gives the same number and is a fine answer in an interview. The interval DP fills only the upper half of the table, and its state generalises to problems that have no reversed-string trick, such as counting palindromic subsequences or burst balloons." }
  ],
  insight: {
    trigger: "The best palindrome, or any structure built from the two ends of a substring inwards.",
    technique: "An interval table dp[i][j] over substrings, filled from the shortest intervals up (i downwards, j upwards).",
    invariant: "dp[i][j] is the answer for s[i..j], and every interval it reads is shorter and already filled.",
    trap: "Running i upwards, solving the substring version instead, forgetting dp[i][i] = 1, and the plain recursion."
  },
  related: ["P1143", "P0005", "P0647", "P0072"]
};
