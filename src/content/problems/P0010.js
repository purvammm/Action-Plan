export default {
  id: "P0010",
  source: "LeetCode 10",
  site: "leetcode",
  num: 10,
  title: "Regular Expression Matching",
  url: "https://leetcode.com/problems/regular-expression-matching/",
  difficulty: "Hard",
  tier: 2,
  minutes: 40,
  patterns: ["dp-string"],
  module: "m23",

  contract: `<p>You get a string <code>s</code> of lowercase letters and a pattern <code>p</code> of lowercase letters, dots and stars. A letter matches itself, a dot matches any one letter, and a star means "zero or more copies of the element just before it" (that element is a letter or a dot, and is always present). Return <code>true</code> when the pattern matches the <b>whole</b> of <code>s</code>, not just a part of it.</p>`,
  clarify: [
    { q: "Must the pattern match the entire string?", a: "Yes. \"a\" does not match \"ab\": every letter of s must be accounted for, and every part of the pattern must be used, perhaps with zero copies." },
    { q: "Does a star apply to one character or to everything before it?", a: "Only to the single element just before it. In \"ab*\" the star repeats the b, so the pattern matches a, ab, abb and so on." },
    { q: "Can a star stand alone, or follow another star?", a: "No. Every star has a letter or a dot before it, so a pattern never starts with a star and never contains two stars in a row." },
    { q: "What does \".*\" match?", a: "Any sequence of letters, including the empty one, because each copy of the dot may match a different letter." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 20 · 1 ≤ <code>p.length</code> ≤ 20 · <code>s</code> has lowercase letters only · <code>p</code> has lowercase letters, '.' and '*' · every '*' follows a letter or a '.'</p>`,
  target: `<p>The inputs are tiny, so the question is about correctness more than speed. Trying every way of sharing the letters among the stars is exponential in the worst case. A table over (letters of s used, characters of p used) has at most 21 × 21 cells, each decided in O(1), so O(n·m) is the target, and it stays fast for any length.</p>`,
  handExample: {
    input: "s = \"aaa\", p = \"ab*a*c*a\"",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>Read the pattern as a, b*, a*, c*, a. The first a matches the first letter. b* and c* take zero copies and vanish. The last a of the pattern must match the last letter, which leaves the middle letter for a*, one copy. So the whole string matches.</p>`
  },
  six: {
    contract: "Does the whole of s match p, where '.' is any letter and x* is zero or more copies of x?",
    constraints: "Both lengths ≤ 20: an O(n·m) table of at most 441 cells.",
    example: "\"aaa\" with \"ab*a*c*a\" → true (b* and c* vanish, a* takes one a).",
    brute: "Backtracking: for each x*, try every number of copies. Exponential in the worst case.",
    bottleneck: "The search reaches the same (letters used, pattern characters used) pair many times; there are only (n + 1)(m + 1) pairs.",
    invariant: "dp[i][j] says whether s[0..i) matches p[0..j); x* is either no copy, dp[i][j − 2], or one more copy, dp[i − 1][j]. It breaks without the no-copy case, or without the empty-string row for patterns like a*b*."
  },
  hints: {
    h1: `<p>Reading the pattern element by element is easier than character by character: an element is a letter, a dot, or one of those followed by a star. Ask which part of s the last element of the pattern must match.</p>`,
    h2: `<p>Let dp[i][j] say whether the first i letters of s match the first j characters of p. A plain letter or a dot must match exactly the last letter. An element x* is the hard part: it either takes no copy at all, or it takes the last letter of s and may still take more.</p>`,
    idea: `<p><code>dp[0][0] = true</code>; the empty string matches p[0..j) when <code>p[j − 1] == '*'</code> and dp[0][j − 2]. Then, row by row: for a star, <code>dp[i][j] = dp[i][j − 2] || (match(s[i − 1], p[j − 2]) &amp;&amp; dp[i − 1][j])</code>; otherwise <code>dp[i][j] = match(s[i − 1], p[j − 1]) &amp;&amp; dp[i − 1][j − 1]</code>. The answer is dp[n][m].</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i][j] is <code>true</code> when the first i letters of s, <code>s[0..i)</code>, are matched completely by the first j characters of p, <code>p[0..j)</code>. Prefix lengths again make the empty string and the empty pattern ordinary cells.</p>` },
    { label: "The transition for a letter or a dot", html: `<p>If <code>p[j − 1]</code> is a letter or a dot, it must match the last letter of the prefix, and the rest must match the rest: <code>dp[i][j] = matches(s[i − 1], p[j − 1]) &amp;&amp; dp[i − 1][j − 1]</code>, where <code>matches</code> is true for a dot or for an equal letter.</p>` },
    { label: "The transition for x*", html: `<p>If <code>p[j − 1]</code> is a star, the element is x = <code>p[j − 2]</code>, and there are two cases.</p><ul><li><b>No copy:</b> drop "x*" from the pattern: <code>dp[i][j − 2]</code>.</li><li><b>One more copy:</b> the last letter of s is a copy of x, so it must match x, and the shorter prefix must still match the <i>same</i> pattern prefix, because x* may take further copies: <code>dp[i − 1][j]</code>.</li></ul><p>Staying in column j is what lets one star absorb many letters, one row at a time; jumping to column j − 2 would allow exactly one copy.</p>` },
    { label: "The base cases", html: `<p><code>dp[0][0] = true</code>. A non-empty prefix of s never matches the empty pattern, so column 0 stays <code>false</code>. Row 0 is the subtle one: the empty string matches <code>p[0..j)</code> exactly when the pattern can vanish, which means it ends with a star and the part before that element can vanish too: <code>dp[0][j] = p[j − 1] == '*' &amp;&amp; dp[0][j − 2]</code>. Without this row, "a*b" cannot match "b".</p>` },
    { label: "The evaluation order and the answer", html: `<p>A cell reads <code>dp[i][j − 2]</code> to its left, <code>dp[i − 1][j]</code> above it and <code>dp[i − 1][j − 1]</code> diagonally, so rows top to bottom, each left to right, works. The answer is dp[n][m]. Only two rows are ever read, so two boolean arrays would do, but with at most 21 × 21 cells the full table is clearer.</p>` }
  ],
  correctness: `<p><b>Claim.</b> dp[i][j] is true exactly when <code>s[0..i)</code> belongs to the set of strings described by <code>p[0..j)</code>.</p>
<p><b>A pattern ending in a letter or a dot.</b> Its strings are a string of <code>p[0..j − 1)</code> followed by one letter that the last character matches. So <code>s[0..i)</code> belongs to it exactly when i ≥ 1, the last letter matches, and <code>s[0..i − 1)</code> matches <code>p[0..j − 1)</code>. That is the second rule.</p>
<p><b>A pattern ending in x*.</b> Its strings are a string of <code>p[0..j − 2)</code> followed by k ≥ 0 letters, each matched by x. If k = 0, the condition is dp[i][j − 2]. If k ≥ 1, the last letter is the last copy, so it must match x, and the first i − 1 letters are a string of <code>p[0..j − 2)</code> followed by k − 1 copies, which is again a string of the whole pattern <code>p[0..j)</code>: the condition is dp[i − 1][j]. Conversely, either condition produces a valid split, so the rule is exact.</p>
<p><b>Base cases and order.</b> The empty pattern matches only the empty string. The empty string matches <code>p[0..j)</code> only if every element can take zero copies, which is the row-0 rule. Every cell reads cells in earlier rows or further left in its own row, so by induction over the fill order each cell is right, and dp[n][m] answers the question.</p>`,
  complexity: `<p><b>Time.</b> (n + 1)(m + 1) cells, at most 441, each with O(1) work: <code>charAt</code>, a comparison and two boolean reads. O(n·m).</p>
<p><b>Space.</b> The <code>boolean[n + 1][m + 1]</code> table, O(n·m); two rows would give O(m).</p>
<p><b>Backtracking, for comparison.</b> Trying every number of copies for each star is exponential in the worst case. On 20 a's against nine a* followed by a b, a plain backtracking matcher made 24 322 154 calls in a test run before answering false. That still finishes in well under a second at these sizes, which is why the problem is about getting the star rules right, but the count multiplies with every extra star, while the table stays at n·m cells.</p>`,
  traceNote: `<p>Each row shows one prefix of s, with T or F for every prefix of the pattern from length 0 to 5. In the empty-prefix row, "c*" vanishes, so the cell for pattern length 2 is T. Watch the last column: b* takes one copy in row 2 and then one more in row 3, each time by reading the cell just above in its own column.</p>`,
  wrong: [
    {
      id: "w1", label: "A greedy matcher: each star takes every copy it can", defect: "greedy",
      code: "class Solution {\n    public boolean isMatch(String s, String p) {\n        int i = 0, j = 0;\n        while (j < p.length()) {\n            char pc = p.charAt(j);\n            boolean star = j + 1 < p.length() && p.charAt(j + 1) == '*';\n            if (star) {\n                while (i < s.length() && (pc == '.' || s.charAt(i) == pc)) i++;   // x* takes every copy it can\n                j += 2;\n            } else {\n                if (i == s.length() || (pc != '.' && s.charAt(i) != pc)) return false;\n                i++;\n                j++;\n            }\n        }\n        return i == s.length();\n    }\n}\n",
      why: `<p>A star can take too much: what it should leave depends on the rest of the pattern. For "a" and "a*a", the star swallows the only a, and the final a of the pattern has nothing left to match, so this version says false, although "a*" could take zero copies. No fixed rule (always the most copies, or always the fewest) is right for every pattern, so every possible number of copies must stay open, which is what the column j − 2 and the column j in the table do.</p>`,
      test: { a: ["a", "a*a"], e: true }, stress: true
    },
    {
      id: "w2", label: "Forgetting that x* may take no copy", defect: "contract",
      find: "                    dp[i][j] = dp[i][j - 2]                                            // x* takes no copy\n                            || (matches(s.charAt(i - 1), p.charAt(j - 2)) && dp[i - 1][j]);   // or one more copy",
      replace: "                    dp[i][j] = matches(s.charAt(i - 1), p.charAt(j - 2)) && dp[i - 1][j];    // one more copy only",
      why: `<p>Here a star in the middle of the pattern must take at least one copy, as if it were "+". Row 0 still lets a leading "x*" vanish, so simple tests pass, but for "ab" and "ac*b" the c* has to vanish between the a and the b, and this version answers false. "Zero or more" means the no-copy branch, <code>dp[i][j - 2]</code>, belongs in every row, not just row 0.</p>`,
      test: { a: ["ab", "ac*b"], e: true }
    },
    {
      id: "w3", label: "Leaving the empty-string row false", defect: "edge-case",
      find: "        for (int j = 2; j <= m; j++)                              // \"a*\", \"a*b*\", ... can match the empty string\n            dp[0][j] = p.charAt(j - 1) == '*' && dp[0][j - 2];\n",
      replace: "",
      why: `<p>Row 0 answers "can this pattern prefix match nothing?", and for "a*", "a*b*" and so on the answer is yes. Without it, every match that starts with a vanishing star fails, even when s itself is not empty, because the first letter of s is matched against the cell above it in row 0. For "b" and "a*b", the b of the pattern needs dp[0][2], "does a* match the empty string", and this version says false.</p>`,
      test: { a: ["b", "a*b"], e: true }
    },
    {
      id: "w4", label: "Comparing the element before a star literally", defect: "edge-case",
      find: "|| (matches(s.charAt(i - 1), p.charAt(j - 2)) && dp[i - 1][j]);",
      replace: "|| (s.charAt(i - 1) == p.charAt(j - 2) && dp[i - 1][j]);",
      why: `<p>The dot rule must hold for the element before a star too: ".*" is "any number of any letters". Comparing with <code>==</code> treats the dot as a literal character, so ".*" can only vanish. For "ab" and ".*" this version answers false. Using one <code>matches</code> helper for both rules avoids handling the dot in two places.</p>`,
      test: { a: ["ab", ".*"], e: true }
    }
  ],
  variations: [
    `<p><b>Wildcard Matching (LeetCode 44):</b> there '*' matches any sequence on its own and '?' any one letter. The star rule becomes <code>dp[i][j] = dp[i][j − 1] || dp[i − 1][j]</code> (match nothing, or one more letter), and the empty-string row is true only while the pattern is all stars.</p>`,
    `<p><b>Adding '+' and '?':</b> "x+" is "x x*", so it reads <code>match &amp;&amp; (dp[i − 1][j] || dp[i − 1][j − 2])</code>; "x?" is zero or one copy: <code>dp[i][j − 2] || (match &amp;&amp; dp[i − 1][j − 2])</code>.</p>`,
    `<p><b>Top-down with memoisation:</b> the recursion "does s[i..] match p[j..]?" with a <code>Boolean[][]</code> cache visits the same (i, j) states and is just as correct. Many people find the suffix form easier to write first and then turn it into this table.</p>`,
    `<p><b>Real regular-expression engines:</b> Java's <code>java.util.regex</code> also backtracks, and patterns such as <code>(a*)*b</code> can make it take exponential time on long inputs. Engines built on automata, such as RE2, keep the time linear by tracking all possible pattern positions at once, which is this table read one row at a time.</p>`
  ],
  explain: `<p>"I first split the pattern into elements: a letter, a dot, or either one with a star. Then dp of i, j says whether the first i letters of s match the first j characters of the pattern. For a letter or a dot, the last letter has to match it and the rest has to match the rest, so it's the diagonal cell. For x star there are two cases: x star takes no copy, which is dp of i, j minus two, or the last letter is one more copy of x, which is dp of i minus one, j, staying in the same column so the star can keep taking letters. The base cases are dp of zero, zero is true, and the empty string matches patterns like a star b star, so row zero follows the star rule too. I fill row by row and return dp of n, m. That's O(n times m), at most 441 cells here. A greedy matcher fails: a star a against a, the star eats the a. I'd test a vanishing star at the start, a star in the middle that vanishes, dot star, and a pattern longer than the string."</p>`,
  followups: [
    { q: "Why does the one-more-copy case read dp[i − 1][j] and not dp[i − 1][j − 2]?", a: "dp[i − 1][j − 2] would let x* take exactly one copy. Staying in column j means the shorter prefix must still match the whole x*, which may take more copies, so repeated steps up the column let one star absorb any number of letters." },
    { q: "How would you write it top-down?", a: "match(i, j) = does s[i..] match p[j..]. If p[j + 1] is a star: match(i, j + 2) or (first letter matches and match(i + 1, j)); otherwise first letter matches and match(i + 1, j + 1). Cache each (i, j) in a Boolean[][] so each pair is solved once." }
  ],
  insight: {
    trigger: "Match a whole string against a pattern with single-character wildcards and a repetition operator.",
    technique: "A boolean table over prefixes of the string and the pattern: x* either vanishes (two columns left) or takes one more letter (one row up, same column).",
    invariant: "dp[i][j] says whether the first i letters match the first j pattern characters, and row 0 records which pattern prefixes can vanish.",
    trap: "A greedy matcher, forgetting the no-copy case, an empty-string row left false, and comparing a dot literally before a star."
  },
  related: ["P0044", "P0072", "P1143", "P0097"]
};
