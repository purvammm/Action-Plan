// Lesson 23.2 · Harder string DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m23-l2/. The trace uses the dp/edit-distance engine: the harder tables reuse
// its three arrows, and its walk back names the operations. The lesson prepares the first problem,
// Longest Palindromic Subsequence (516), with the palindrome table and the fill order, and leaves
// its transition to the learner.

// The palindrome table of "dadar", computed here so that the diagram and its description agree.
const S = "dadar";
const PAL = (() => {
  const n = S.length, p = Array.from({ length: n }, () => new Array(n).fill(false));
  for (let len = 1; len <= n; len++) for (let i = 0; i + len - 1 < n; i++) { const j = i + len - 1; p[i][j] = S[i] === S[j] && (len <= 2 || p[i + 1][j - 1]); }
  return p;
})();
const PW = 50, PH = 36, PX = 90, PY = 56;
const palSvg = () => {
  let s = "";
  [...S].forEach((ch, j) => { s += `<text class="t t-b" x="${PX + j * PW + PW / 2}" y="${PY - 24}" text-anchor="middle">${ch}</text><text class="t-s" x="${PX + j * PW + PW / 2}" y="${PY - 8}" text-anchor="middle">j=${j}</text>`; });
  [...S].forEach((ch, i) => { s += `<text class="t t-b" x="${PX - 44}" y="${PY + i * PH + 23}" text-anchor="middle">${ch}</text><text class="t-s" x="${PX - 14}" y="${PY + i * PH + 23}" text-anchor="end">i=${i}</text>`; });
  for (let i = 0; i < S.length; i++) for (let j = 0; j < S.length; j++) {
    const cls = i > j ? "c-mute" : PAL[i][j] && j > i ? "c-hl" : "c-box";
    s += `<rect class="${cls}" x="${PX + j * PW + 2}" y="${PY + i * PH + 2}" width="${PW - 4}" height="${PH - 4}" rx="5"/>`;
    if (i <= j) s += `<text class="t" x="${PX + j * PW + PW / 2}" y="${PY + i * PH + 23}" text-anchor="middle">${PAL[i][j] ? "T" : "F"}</text>`;
  }
  // the piece (0, 2) reads the piece inside it, (1, 1)
  s += `<path class="ar" d="M ${PX + 1 * PW + 12} ${PY + 1 * PH + 8} L ${PX + 2 * PW - 6} ${PY + 0 * PH + PH - 4}"/>`;
  return s;
};

export default {
  id: "m23-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m23-l1", "m09-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>The two-string table of lesson 23.1 solves many more problems once you change what a cell means: a number of ways instead of a length, or true and false instead of a number. A pattern with wildcards is a second string too, except that a star may use up many letters. And some questions about one string become a table over its pieces, from position i to position j, built from the two ends inwards.</p>`,
  analogy: {
    text: `<p>At Mumbai Central two queues of passengers merge at one ticket gate, and each queue keeps its own order. Given the order in which people passed the gate, could it have come from these two queues? When the next person at the gate could be the front of either queue, you cannot know yet which queue it was, so you keep both possibilities open. A table indexed by "how many have come from queue A, how many from queue B" does exactly that.</p>`,
    limit: `<p>Real passengers have faces, so a guard would know which queue each one came from. Letters do not, which is why the shortcut "take from queue A whenever its front fits" fails: "ab" and "ac" can merge into "acab", but the shortcut takes the first a from the wrong queue and gets stuck.</p>`
  },
  how: `<p><b>Same table, new meanings.</b> Distinct subsequences (115) counts the ways to pick t, in order, from the letters of s. Let <code>dp[i][j]</code> be the number of ways to pick <code>t[0..j)</code> from <code>s[0..i)</code>. The last letter of s is either not used, which leaves <code>dp[i − 1][j]</code> ways, or, if it equals the last letter of t, used for it, which leaves <code>dp[i − 1][j − 1]</code> ways. The two groups of ways do not overlap, so the cell is their sum. The base cases are <code>dp[i][0] = 1</code> (picking nothing is one way) and <code>dp[0][j] = 0</code> for j &gt; 0. Counts grow fast, and a cell for a short prefix of t can be far larger than the final answer, so use <code>long</code>, or the modulus the statement gives.</p>
<p><b>A yes-or-no table.</b> Interleaving strings (97) asks whether c can be formed from a and b by merging them while keeping each one's order. Let <code>ok[i][j]</code> say whether the first i + j letters of c merge <code>a[0..i)</code> and <code>b[0..j)</code>. The last of those letters, <code>c[i + j − 1]</code>, came either from a, if it equals <code>a[i − 1]</code> and <code>ok[i − 1][j]</code> holds, or from b, under the same conditions with b. Check <code>a.length() + b.length() == c.length()</code> first. When both fronts match, only the table can wait and see: <code>Readings.java</code> shows "ab" and "ac" merging into "acab", which the greedy rejects.</p>
<p><b>Wildcards: one pattern character can use many letters (44).</b> The pattern is the second string: <code>dp[i][j]</code> says whether <code>s[0..i)</code> matches <code>p[0..j)</code> completely. A letter or '?' matches one letter, so it is the diagonal arrow of lesson 23.1. A '*' matches a run of letters of any length, and that gives two arrows: left, <code>dp[i][j − 1]</code>, when the star takes nothing; up, <code>dp[i − 1][j]</code>, when the star takes the last letter of s and stays in play for more. The base row is true only while the pattern so far is all stars, because '*' can match the empty string and '?' cannot.</p>
<p><b>Regular expressions: read the pattern by elements (10).</b> Here '.' matches any one letter, and a star is not a character on its own: "x*" is one element meaning zero or more copies of x, where x is a letter or a dot. For a cell whose pattern ends with "x*": either the element takes no copy, <code>dp[i][j − 2]</code> (two columns to the left), or <code>s[i − 1]</code> matches x and is one more copy, <code>dp[i − 1][j]</code> (up, with the element still in play). Any other character is the diagonal with a one-letter match. The base row needs care too: the empty string matches "a*b*", so <code>dp[0][j] = p[j − 1] == '*' &amp;&amp; dp[0][j − 2]</code>. A matcher that lets each x* swallow every copy it can is wrong: "a*a" against "aaa" needs the star to leave one a behind (<code>PatternMatch.java</code> prints table true, greedy false).</p>
<p><b>One string, two ends.</b> Some questions about a single string s are about its pieces <code>s[i..j]</code>, both ends included. For palindromes, <code>pal[i][j]</code> is true when the two ends are equal and the piece inside, <code>s[i + 1..j − 1]</code>, is a palindrome (or is empty or one letter). A cell reads a piece that starts later and ends earlier, so the table is filled by increasing length, or with i running down from n − 1 and j running up from i. Filling with i running upwards reads cells that are still false: for "abcba" it finds 5 palindromic pieces instead of 7 (the third Try it task). The longest palindromic subsequence (516), your first problem, uses this table with a length in each cell: decide what two equal ends add, and what a mismatch has to give up. The order is the same.</p>
<p><b>Choosing the state, in words first.</b> Ask what the rest of the work depends on. If it depends on how much of each of two sequences has been used, the state is a pair of prefixes. If it depends on which piece of one sequence is left, the state is an interval (i, j). Then write what a cell holds (a length, a count, true or false, a cost), which arrows exist and why, and the base row and column, before any code. Lesson 23.3 takes intervals further: pieces that are split at a chosen point, and games played on what is left.</p>`,
  diagrams: [
    {
      id: "star-arrows", title: "Where a star reads from: wildcard against regular expression",
      alt: "Two small tables. Left, wildcard matching with a star at pattern position j: the cell (i, j) is true if the cell to its left, (i, j − 1), is true (the star takes nothing) or the cell above, (i − 1, j), is true (the star takes the letter s[i − 1] and stays available). Right, a regular expression ending with the element x star in pattern positions j − 2 and j − 1: the cell (i, j) is true if the cell two columns to the left, (i, j − 2), is true (no copy of x), or if s[i − 1] matches x and the cell above, (i − 1, j), is true (one more copy). Neither star uses the diagonal.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="28">Wildcard '*' at p[j − 1]</text>
<rect class="c-box" x="150" y="50" width="110" height="56" rx="8"/><text class="t" x="205" y="76" text-anchor="middle">(i − 1, j)</text><text class="t-s" x="205" y="96" text-anchor="middle">takes s[i − 1]</text>
<rect class="c-box" x="20" y="140" width="110" height="56" rx="8"/><text class="t" x="75" y="166" text-anchor="middle">(i, j − 1)</text><text class="t-s" x="75" y="186" text-anchor="middle">takes nothing</text>
<rect class="c-hl" x="150" y="140" width="110" height="56" rx="8"/><text class="t t-b" x="205" y="172" text-anchor="middle">(i, j)</text>
<path class="ar" d="M 205 108 L 205 136"/><path class="ar" d="M 132 168 L 146 168"/>
<text class="t t-b" x="330" y="28">Regex "x*" at p[j − 2..j − 1]</text>
<rect class="c-box" x="500" y="50" width="120" height="56" rx="8"/><text class="t" x="560" y="76" text-anchor="middle">(i − 1, j)</text><text class="t-s" x="560" y="96" text-anchor="middle">one more copy</text>
<rect class="c-box" x="330" y="140" width="120" height="56" rx="8"/><text class="t" x="390" y="166" text-anchor="middle">(i, j − 2)</text><text class="t-s" x="390" y="186" text-anchor="middle">no copy of x</text>
<rect class="c-hl" x="500" y="140" width="120" height="56" rx="8"/><text class="t t-b" x="560" y="172" text-anchor="middle">(i, j)</text>
<path class="ar" d="M 560 108 L 560 136"/><path class="ar" d="M 452 168 L 496 168"/>
<text class="t-s" x="330" y="224">up only if s[i − 1] matches x ('.' matches any letter)</text>
<text class="t-s" x="20" y="224">neither star uses the diagonal</text>
</svg>`
    },
    {
      id: "pieces", title: "One string, two ends: the palindrome table of \"dadar\"",
      alt: "A table for the station name dadar with rows i = 0 to 4 and columns j = 0 to 4; only cells with i ≤ j are used. The diagonal cells are T, because one letter is a palindrome. All pieces of length 2 are F. Of the pieces of length 3, (0, 2) dad and (1, 3) ada are T and (2, 4) dar is F. The pieces of length 4 and 5 are F. In total 7 palindromic pieces. An arrow shows that cell (0, 2) reads the cell inside it, (1, 1): a cell reads a piece that starts later and ends earlier, so rows are filled from the bottom up, or pieces from short to long.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
${palSvg()}
<text class="t t-b" x="380" y="70">pal[i][j] = s[i] == s[j]</text>
<text class="t t-b" x="380" y="90">&amp;&amp; pal[i + 1][j − 1]</text>
<text class="t-s" x="380" y="116">highlighted: dad and ada</text>
<text class="t-s" x="380" y="136">7 pieces in all (5 single letters)</text>
<text class="t-s" x="380" y="162">the arrow: (0, 2) reads (1, 1),</text>
<text class="t-s" x="380" y="180">a piece that starts later</text>
<text class="t-s" x="380" y="206">fill i from n − 1 down,</text>
<text class="t-s" x="380" y="224">or by increasing length</text>
</svg>`
    }
  ],
  example: {
    title: "Wildcard and pattern search, counting readings, and the palindrome table",
    tabs: [
      { label: "PatternMatch.java", file: "practice/examples/m23-l2/PatternMatch.java",
        output: "12?5* matches [12951, 12952, 1295]\n* matches the empty string: true, ? does not: false\nregex b.*l on bhopal: table true, greedy false\nregex .*ur on jaipur: table true, greedy false\nregex kot*a on koa: table true, greedy true\nregex a*a on aaa: table true, greedy false\n" },
      { label: "Readings.java", file: "practice/examples/m23-l2/Readings.java",
        output: "ways to read abc in aabbcc: 8\nways to read ndls in nnddllss: 16\nab and ac merge into acab: table true, greedy false\nab and ac merge into abca: table false, greedy false\n" },
      { label: "PalindromeTable.java", file: "practice/examples/m23-l2/PalindromeTable.java",
        output: "dadar: 7 palindromic pieces, longest dad\nmalayalam: 15 palindromic pieces, longest malayalam\n12321: 7 palindromic pieces, longest 12321\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. In <code>PatternMatch</code> the greedy matcher fails whenever a star must leave letters for the rest of the pattern, and it succeeds on "kot*a" only because t* has nothing to take. In <code>Readings</code> each letter of "abc" has two copies in "aabbcc", so 2 · 2 · 2 = 8 readings, and "ndls" in "nnddllss" gives 2⁴ = 16. "abca" cannot be a merge of "ab" and "ac" in any order: the c would have to come before the a of "ac". <code>PalindromeTable</code> fills the pieces by length; Dadar, a Mumbai suburban station, holds "dad" and "ada".</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>In how many ways can <code>"ana"</code> be picked, in order, from the letters of <code>"banana"</code>? (Two ways differ if they use a different position for at least one letter.)</p>`,
      answer: "4", accept: ["4", "four"],
      explain: `<p>Number the letters b0 a1 n2 a3 n4 a5. The readings are a1 n2 a3, a1 n2 a5, a1 n4 a5 and a3 n4 a5. The table gets the same: <code>Banana.java</code> prints 4. Counting by hand is easy to get wrong here, which is exactly why the table splits every count into "the last letter of s is used, or not".</p>` },
    { type: "choose", q: `<p>In regular-expression matching, the pattern prefix <code>p[0..j)</code> ends with the element "x*". Which cells can make <code>dp[i][j]</code> true?</p>`,
      options: [
        { t: "dp[i][j − 2], or dp[i − 1][j] when s[i − 1] matches x", ok: true, why: "Zero copies skips the whole element; one more copy uses s[i − 1] and keeps the element in play for further copies." },
        { t: "dp[i][j − 1] or dp[i − 1][j]", ok: false, why: "That is the wildcard rule, where '*' is a character of its own. In a regular expression, j − 1 would leave a lonely x behind." },
        { t: "dp[i − 1][j − 1] when s[i − 1] matches x", ok: false, why: "The diagonal would use up the element after exactly one copy; x* allows zero or many." },
        { t: "dp[i − 1][j − 2] when s[i − 1] matches x", ok: false, why: "That allows exactly one copy and no more: \"aa\" against \"a*\" would fail." }
      ] },
    { type: "fixbug", q: `<p>This palindrome table finds only 5 palindromic pieces in <code>"abcba"</code>, where there are 7. Fix the loop header that is wrong.</p>`,
      code: "boolean[][] pal = new boolean[n][n];\nfor (int i = 0; i < n; i++)\n    for (int j = i; j < n; j++)\n        pal[i][j] = s.charAt(i) == s.charAt(j) && (j - i < 2 || pal[i + 1][j - 1]);",
      answer: "for (int i = n - 1; i >= 0; i--)",
      accept: ["for (int i = n - 1; i >= 0; i--)", "for (int i = n-1; i >= 0; i--)", "for (int i = n - 1; i > -1; i--)", "int i = n - 1; i >= 0; i--"],
      explain: `<p><code>pal[i][j]</code> reads <code>pal[i + 1][j - 1]</code>, a row below. With i running upwards that row is still all false, so "bcb" and "abcba" are missed and only the 5 single letters count. Running i down from n − 1 (or filling by length) finishes every inner piece first. <code>PalOrder.java</code> prints 5 and 7.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m23-l2/Banana.java", run: true, output: "4\n" },
    { file: "practice/examples/m23-l2/PalOrder.java", run: true, output: "abcba, i going up:   5\nabcba, i going down: 7\n" }
  ],
  mistakes: [
    { mistake: `<p>Forgetting that "x*" may take no copy at all.</p>`, fix: `<p>Without <code>dp[i][j − 2]</code>, "ab" against "ac*b" fails because c* must match something (P0010#w2). Every star element has two arrows: skip it, or take one more copy.</p>` },
    { mistake: `<p>Leaving the empty-string row false apart from <code>dp[0][0]</code>.</p>`, fix: `<p>The empty prefix of s matches "a*", "a*b*" and so on, so "b" against "a*b" needs <code>dp[0][2] = true</code> (P0010#w3). Fill <code>dp[0][j] = p[j − 1] == '*' &amp;&amp; dp[0][j − 2]</code>; for wildcards, only an all-star prefix.</p>` },
    { mistake: `<p>Filling a table over pieces s[i..j] with i running upwards.</p>`, fix: `<p>A cell reads <code>[i + 1][j − 1]</code>, which is not computed yet, and the zeros or falses it finds look like real answers (P0516#w1 gets "aba" wrong). Run i down from n − 1, or loop over lengths.</p>` },
    { mistake: `<p>Solving the substring question when the subsequence was asked, or the other way round.</p>`, fix: `<p>A subsequence may skip letters; a substring may not. "abca" has the palindromic subsequence "aba" of length 3 but no palindromic substring longer than 1 (P0516#w2). Underline the word in the statement before choosing the table.</p>` },
    { mistake: `<p>Using <code>int</code> for counting tables, or skipping the length check in interleaving.</p>`, fix: `<p>A count for a short prefix can be far larger than the final answer; use <code>long</code> or the given modulus. For interleaving, return false at once when the lengths do not add up, before indexing <code>c.charAt(i + j − 1)</code>.</p>` }
  ],
  production: `<p>Pattern matching is two-string DP in daily use. SQL's <code>LIKE</code> uses <code>%</code> for any run of characters and <code>_</code> for exactly one, which is the wildcard problem of this lesson; shell globs, <code>.gitignore</code> rules and the include patterns of build tools are the same idea. For regular expressions there are two engine designs. Backtracking engines try one way to match each element and back up on failure; they support extras such as backreferences, but some patterns, the classic example being <code>(a+)+b</code> on a long run of a's, make them try exponentially many ways, and attackers use this for "regular-expression denial of service" (ReDoS). Engines such as RE2 and Rust's <code>regex</code> crate give up backreferences and in exchange guarantee time linear in the text, by keeping the set of pattern positions that are still alive after each letter, which is exactly one row of this lesson's table. If a service runs patterns or inputs supplied by users, prefer such an engine, or cap the input length and the matching time. Counting readings is used in bioinformatics and spelling tools to score how many ways a short sequence fits a long one, and the palindrome table is the starting point for palindromic factorisations; for the longest palindromic piece alone, Manacher's algorithm runs in O(n).</p>`,
  deeper: `<p><b>Less memory.</b> Every table here reads only the previous row and the current row, so two rows of m + 1 are enough. Distinct subsequences fits in one row if j runs downwards, <code>dp[j] += dp[j − 1]</code> when the letters match, for the same reason that 0/1 knapsack runs its capacity loop backwards (lesson 22.4): the update must read the old row's value.</p>
<p><b>Wildcards without a table.</b> When '*' is the only many-letter character, a two-pointer scan that remembers the most recent star and, on a mismatch, lets that star take one more letter, is correct: an earlier star can never do better than a later one, because the later star can absorb anything the earlier one could. It runs in O(n + m) on typical inputs and O(n · m) in the worst case, with O(1) memory. The same trick fails for regular expressions, where "x*" may only absorb copies of x.</p>
<p><b>Automata.</b> A regular expression compiles into a nondeterministic automaton with one state per pattern position. Simulating it on the text, one letter at a time, keeps a set of live states: that set is a row of the DP table, and Thompson's construction (1968) turns the table into O(n · m) time without storing more than one row. Russ Cox's article in the references shows the difference in practice.</p>
<p><b>Counting distinct subsequences of one string.</b> CSES 1149 counts the different subsequences of a single string modulo 10⁹ + 7: every new letter doubles the count, minus the subsequences counted at the previous copy of the same letter, so a 1-D DP with "last occurrence" positions runs in O(n).</p>
<p><b>Palindromes faster.</b> The longest palindromic substring needs no table: expanding around each of the 2n − 1 centres is O(n²) time and O(1) memory (lesson 9.3), and Manacher's algorithm reuses mirror images inside a known palindrome to reach O(n). The palindromic subsequence has no such shortcut in general and stays O(n²).</p>`,
  interview: {
    answer: `<p>"I'd read the pattern by elements, where an element is a letter, a dot, or one of those followed by a star, and define dp[i][j] as whether the first i letters of s match the first j characters of p completely. dp[0][0] is true. The empty string can still match a prefix like a-star-b-star, so in row zero a star copies the value from two columns back. For a letter or a dot, the cell is the diagonal, if the letters match. For a star, there are two choices: the element takes no copy, which is two columns to the left, or s's last letter matches the element and is one more copy, which is the cell above, with the element still available. I fill row by row, because every cell reads the row above or the cells to its left, and the answer is dp[n][m]. That's O(n times m) time and memory, or two rows if memory matters. I'd test an empty string against a-star, a-star-a against aaa, which breaks a greedy matcher, dot-star against anything, and a pattern that needs zero copies in the middle, like ab against a-c-star-b."</p>`,
    followups: [
      { q: "How is a wildcard '*' different from a regular-expression '*'?", a: "A wildcard star is a character of its own that matches any run, so it reads left (nothing) or up (one more letter, any letter). A regex star modifies the element before it, so it reads two columns left (no copy) or up only if the letter matches that element." },
      { q: "Could you do it top-down instead?", a: "Yes: a recursion match(i, j) on suffixes with a Boolean[][] memo visits the same O(n · m) states. Without the memo, patterns like a*a*a*…b explore exponentially many splits, which is the backtracking-engine problem." }
    ]
  },
  recall: {
    line: "Keep the prefix-pair table and change the cell (count, true or false) and the arrows a pattern character allows; for one string, the state is a piece s[i..j] filled from short to long.",
    cards: [
      { front: "Which statement cues point to the harder string DPs of 23.2?", back: "A pattern with ? and * or . and * matched against the whole string; counting the ways one string appears in another; can c interleave a and b; a question about the pieces s[i..j] of one string (palindromes)." },
      { front: "Regex cell dp[i][j] when p ends with the element x*?", back: "dp[i][j − 2] (no copy) || (s[i − 1] matches x && dp[i − 1][j]) (one more copy). Base row: dp[0][j] = p[j − 1] == '*' && dp[0][j − 2]." },
      { front: "Distinct subsequences: transition and base?", back: "dp[i][j] = dp[i − 1][j] + (s[i − 1] == t[j − 1] ? dp[i − 1][j − 1] : 0); dp[i][0] = 1. Use long or the modulus." },
      { front: "In what order do you fill a table over pieces s[i..j]?", back: "By increasing length, or i from n − 1 down to 0 with j from i up: a cell reads [i + 1][j − 1], [i + 1][j] or [i][j − 1]." },
      { front: "Java traps in these tables?", back: "boolean[][] starts all false, so the base row must be set explicitly; counts need long; check a.length() + b.length() == c.length() before charAt(i + j − 1)." }
    ]
  },
  references: [
    { title: "Russ Cox, Regular Expression Matching Can Be Simple And Fast (2007)", url: "https://swtch.com/~rsc/regexp/regexp1.html" },
    { title: "Java SE 21 API: java.util.regex.Pattern", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/regex/Pattern.html" },
    { title: "CP-Algorithms: Manacher's algorithm (palindromes in linear time)", url: "https://cp-algorithms.com/string/manacher.html" }
  ],
  quick: [
    { type: "single", q: "Wildcard matching: p[j − 1] is '*'. Which cells can make dp[i][j] true?",
      options: [
        { t: "dp[i][j − 1] or dp[i − 1][j]", ok: true, why: "Left: the star matches nothing more. Up: the star takes s[i − 1] and stays available." },
        { t: "dp[i − 1][j − 1] only", ok: false, why: "That would let the star match exactly one letter, like '?'." },
        { t: "dp[i][j − 2] or dp[i − 1][j]", ok: false, why: "Two columns back is the regular-expression rule, where the star belongs to the element before it." },
        { t: "dp[i − 1][j − 1] or dp[i][j − 1]", ok: false, why: "This misses runs of two or more letters, because the star can never take a letter and stay in play." }
      ] },
    { type: "short", q: "Distinct subsequences: what is dp[i][0], the number of ways to pick the empty word from s[0..i)? (a number)",
      answers: ["1", "one"], why: "Picking nothing is exactly one way, whatever i is. Setting it to 0 makes every count 0." },
    { type: "single", q: "pal[i][j] = s[i] == s[j] && pal[i + 1][j − 1]. Which loop order computes it correctly?",
      options: [
        { t: "i from n − 1 down to 0, and j from i up to n − 1", ok: true, why: "Row i + 1 is finished before row i, so the inner piece is always ready." },
        { t: "i from 0 up to n − 1, and j from i up to n − 1", ok: false, why: "Row i + 1 is still empty when row i reads it (PalOrder.java finds 5 of 7)." },
        { t: "j from n − 1 down to 0, and i from 0 up to j", ok: false, why: "Column j − 1 is needed for column j, but it is filled later." },
        { t: "Any order, because each cell reads only one other cell", ok: false, why: "One dependency is enough to make the order matter." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A pattern with '?' and '*', or '.' and '*', that must match the whole string",
      "\"Count the number of distinct ways\" one string appears as a subsequence of another, often modulo 10⁹ + 7",
      "\"Can s3 be formed by interleaving s1 and s2\" with each one's order kept",
      "A question about the pieces s[i..j] of one string: palindromes, the fewest insertions to make one, splitting it"
    ],
    not: [
      "Not when a plain pattern is searched for inside a long text: KMP or the Z-function (M26)",
      "Not for the longest palindromic substring alone: expand around the 2n − 1 centres in O(n²) time and O(1) memory (lesson 9.3), or Manacher in O(n)",
      "Not when only whether t is a subsequence of s matters: two pointers, O(n + m)",
      "Not for a fixed regular expression over a huge text: compile it into an automaton instead of storing a table"
    ]
  },
  idea: "Keep the table of lesson 23.1 and change what a cell holds (a count, true or false) and which arrows a pattern character allows; for questions about one string, make the two ends of a piece the state.",
  invariant: "// when dp[i][j] is computed, every cell it reads (the row above and the cells to its left, or for pieces s[i..j] the shorter pieces inside) is final",
  correctness: `<p><b>Counting.</b> Every way to pick <code>t[0..j)</code> from <code>s[0..i)</code> either uses s's last letter (then it is t's last letter, and the rest picks <code>t[0..j − 1)</code> from <code>s[0..i − 1)</code>) or does not (then all of t comes from <code>s[0..i − 1)</code>). The two groups are disjoint and together they are all the ways, so the count is the sum; induction on i finishes it. The base: exactly one way to pick nothing, none to pick a letter from nothing.</p>
<p><b>Interleaving.</b> In any merge, the last letter of the merged prefix is the last letter taken from a or from b, and removing it leaves a merge of the shorter prefixes. So <code>ok[i][j]</code> is true exactly when one of the two removals leads to a true cell with a matching letter.</p>
<p><b>Wildcard star.</b> A star that ends <code>p[0..j)</code> matches some run <code>s[k..i)</code>. If the run is empty (k = i), the rest is <code>s[0..i)</code> against <code>p[0..j − 1)</code>: the left cell. If it is not empty, it contains <code>s[i − 1]</code>, and removing that letter leaves <code>s[0..i − 1)</code> against <code>p[0..j)</code> with a shorter run for the same star: the cell above. Induction on i + j shows the OR of the two is exactly "some match exists".</p>
<p><b>Regex element x*.</b> Zero copies means <code>s[0..i)</code> matches <code>p[0..j − 2)</code>. At least one copy means the last copy is <code>s[i − 1]</code>, which must match x, and the shorter prefix still matches <code>p[0..j)</code> with one copy fewer. The same induction applies.</p>
<p><b>Pieces of one string.</b> <code>s[i..j]</code> reads the same both ways exactly when its first and last letters are equal and the piece between them reads the same both ways. Pieces are computed in increasing length, so the inner piece is always final first.</p>`,
  cost: `<p><b>Time.</b> Each table has (n + 1)(m + 1) cells with O(1) work, so O(n · m); the palindrome table has n(n + 1)/2 used cells, O(n²). For LeetCode's sizes this is tiny for regular expressions (20 × 20) and about 10⁶ cells for distinct subsequences (1 000 × 1 000) or for a string of 1 000 letters. Without a table, a matcher that tries every way to split the text among the stars is exponential: P0010's performance tests are built from patterns like "a*a*a*…" that make it explode.</p>
<p><b>Memory.</b> A <code>long[1001][1001]</code> table is about 8 MB; a <code>boolean</code> table has the same number of entries. All the prefix-pair tables need only the previous row, so two rows (or one row with care) bring memory to O(m). <code>charAt</code> is O(1); no collection is needed, which also avoids boxing.</p>`,
  template: {
    file: "practice/templates/m23-l2.java",
    varies: `<p>What varies between problems: the <b>cell type</b> (<code>long</code> for counts, <code>boolean</code> for yes or no, <code>int</code> for lengths and costs), the <b>arrows</b> each pattern character allows (diagonal for a letter, left and up for a wildcard star, two columns left and up for a regex element), the <b>base row</b> (stars that can match nothing), the <b>combine</b> (+ for disjoint ways, || for "some way", max or min for optimising), and for one string, the <b>fill order</b> by length.</p>`
  },
  trace: {
    widget: "dp", engine: "edit-distance",
    input: { a: "kota", b: "kolar" },
    intro: `<p>Edit distance is the parent of every table in this lesson: three arrows, a base row and column, and a walk back that names what each arrow did. Turn Kota into Kolar. Predict each cell from its three sources, then predict every operation of the walk back. Notice that this pair never needs the delete arrow, and that the walk starts at the corner, so it finds the operations from the ends of the words backwards and the script is reversed at the end.</p>`,
    second: { input: { a: "sun", b: "snow" }, columns: ["i", "j", "op"],
      intro: `<p>Now trace the walk back for "sun" → "snow" by hand: fill the table on paper first, then write one row per operation, in the order the walk finds them from the corner, with the cell (i, j) it moves to and the operation as the method names it (<code>keep a</code>, <code>replace a by b</code>, <code>delete a</code>, <code>insert b</code>). Use the lesson's rule exactly: try keep, then replace, then delete, then insert. You will get a correct script of three edits that is not the one most people write by hand (delete u, insert o, insert w).</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the regular-expression table in order and indent it",
    lines: [
      { code: "boolean[][] dp = new boolean[n + 1][m + 1];", indent: 0 },
      { code: "dp[0][0] = true;", indent: 0 },
      { code: "for (int j = 2; j <= m; j++)", indent: 0 },
      { code: "dp[0][j] = p.charAt(j - 1) == '*' && dp[0][j - 2];", indent: 1 },
      { code: "for (int i = 1; i <= n; i++)", indent: 0 },
      { code: "for (int j = 1; j <= m; j++) {", indent: 1 },
      { code: "char c = p.charAt(j - 1);", indent: 2 },
      { code: "if (c == '*') dp[i][j] = dp[i][j - 2] || (one(s.charAt(i - 1), p.charAt(j - 2)) && dp[i - 1][j]);", indent: 2 },
      { code: "else dp[i][j] = one(s.charAt(i - 1), c) && dp[i - 1][j - 1];", indent: 2 },
      { code: "}", indent: 1 },
      { code: "return dp[n][m];", indent: 0 }
    ],
    distractors: [
      { code: "if (c == '*') dp[i][j] = one(s.charAt(i - 1), p.charAt(j - 2)) && dp[i - 1][j];", indent: 2, defect: "contract", why: "This forgets that x* may take no copy: \"ab\" against \"ac*b\" fails (P0010#w2)." },
      { code: "if (c == '*') dp[i][j] = dp[i][j - 1] || dp[i - 1][j];", indent: 2, defect: "wrong-technique", why: "That is the wildcard rule. In a regular expression the star belongs to the element before it, so j − 1 leaves that element unmatched." },
      { code: "else dp[i][j] = s.charAt(i - 1) == c && dp[i - 1][j - 1];", indent: 2, defect: "edge-case", why: "A dot must match any letter; comparing it literally makes \".\" match only a real dot." }
    ]
  },
  ladder: {
    warmup: ["P0516"],
    core: ["P0097", "P0044"],
    stretch: ["P0010"],
    disguised: ["P0647"],
    deeper: [
      { title: "CSES 1149 Distinct Subsequences (count them modulo 10⁹ + 7)", url: "https://cses.fi/problemset/task/1149" },
      { title: "Codeforces 245H Queries for Number of Palindromes (the palindrome table, then counts per query)", url: "https://codeforces.com/problemset/problem/245/H" },
      { title: "Codeforces 1183H Subsequences (hard version) (counting distinct subsequences by length)", url: "https://codeforces.com/problemset/problem/1183/H" }
    ]
  },
  bugs: [{ ref: "P0516#w1" }, { ref: "P0516#w2" }, { ref: "P0010#w2" }, { ref: "P0010#w3" }],
  whatIf: [
    { q: "What if the regular expressions also allowed '+', one or more copies?", a: "\"x+\" is \"x x*\": the last copy is s[i − 1], which must match x, and before it either no more copies (dp[i − 1][j − 2]) or more (dp[i − 1][j]). So dp[i][j] = one(s[i − 1], x) && (dp[i − 1][j − 2] || dp[i − 1][j])." },
    { q: "What if the strings had 10⁴ letters and the count was asked modulo 10⁹ + 7?", a: "The table would be 10⁸ cells, too much memory but fine in time. Keep one long row, run j downwards so each update reads the old row, and reduce with % after each addition: O(n · m) time, O(m) memory." },
    { q: "What if a wildcard pattern contained at most one '*'?", a: "Then no table is needed: the part before the star must match the start of s, the part after it the end of s, letter by letter with '?' as any letter, and the lengths must fit. O(n + m)." },
    { q: "What if you wanted the longest palindromic substring rather than subsequence?", a: "The pieces must be contiguous, so expand around each of the 2n − 1 centres: O(n²) time and O(1) memory (lesson 9.3), or Manacher's algorithm in O(n)." }
  ],
  contrast: {
    pattern: "palindromes",
    text: `<p><b>Palindromic substring or palindromic subsequence?</b> Both look at pieces of one string, but a substring keeps its letters next to each other, so a palindrome grows outwards from a centre and a mismatch ends it: expanding around the 2n − 1 centres finds the longest one in O(n²) time and O(1) memory (lesson 9.3). A subsequence may skip letters, so a mismatch at the ends does not end anything; you drop one end and keep looking, which needs this lesson's table and O(n²) memory or two rows. The cue is the single word "subsequence" in the statement; "abca" has a palindromic subsequence of length 3 and no palindromic substring longer than 1.</p>`
  }
};
