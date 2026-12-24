export default {
  id: "P0091",
  source: "LeetCode 91",
  site: "leetcode",
  num: 91,
  title: "Decode Ways",
  url: "https://leetcode.com/problems/decode-ways/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["dp-1d"],
  module: "m22",
  seenInGuide: true,

  contract: `<p>Letters were encoded as numbers, A as "1", B as "2" and so on up to Z as "26", and the numbers were written one after another without separators. Given the resulting digit string <code>s</code>, return how many ways it can be split back into letters. A piece must be one of the codes "1" to "26" exactly: "0" on its own is not a code, and neither is a two-digit piece with a leading zero such as "06".</p>`,
  clarify: [
    { q: "Can a 0 stand on its own?", a: "No. A zero is only usable as the second digit of 10 or 20. A string with no way to place a zero, such as \"30\" or \"100\", has 0 decodings." },
    { q: "Is \"06\" the code for F?", a: "No. Two-digit pieces must be between 10 and 26, so \"06\" is not a code; only \"6\" is." },
    { q: "Can the string start with 0?", a: "Yes, it may, and then the answer is 0, because no piece can start with a zero." },
    { q: "How large can the answer get?", a: "The tests guarantee it fits in a 32-bit int. Without that promise a run of ones grows like the Fibonacci numbers, so you would use a long or a modulus." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 100 · <code>s</code> contains only digits and may start with zeros · the answer fits in a 32-bit int</p>`,
  target: `<p>Listing the decodings is exponential: a run of ones has Fibonacci-many. The count for a prefix depends only on the counts for the two shorter prefixes, so a DP over prefixes is O(n) time and O(1) space.</p>`,
  handExample: {
    input: "s = \"2206\"",
    answer: "1",
    accept: ["1", "one"],
    explain: `<p>The 0 must belong to the piece "20", because "0" alone and "06" are not codes. That fixes the first 2 as a letter on its own and the 6 as another: 2, 20, 6, which reads B T F. There is no second way.</p>`
  },
  six: {
    contract: "Count the ways to split a digit string into codes \"1\" to \"26\", with no lone 0 and no two-digit piece starting with 0.",
    constraints: "n ≤ 100, the answer fits in an int: O(n) DP over prefixes.",
    example: "\"2206\" → 1 (2, 20, 6); \"226\" → 3.",
    brute: "Recursively try a one-digit and a two-digit first piece: exponential.",
    bottleneck: "The recursion counts the decodings of the same suffix again and again; the count for a prefix depends only on the two shorter prefixes.",
    invariant: "dp[i] = the number of decodings of the first i characters; dp[0] = 1; add dp[i − 1] if s[i − 1] is 1 to 9 and dp[i − 2] if s[i − 2..i − 1] is 10 to 26. It breaks if a lone 0 or a piece like \"06\" is counted."
  },
  hints: {
    h1: `<p>Look at the last letter of a decoding of the first i characters. How many digits can it use, and what is left in front of it?</p>`,
    h2: `<p>Let dp[i] count the decodings of the first i characters. The last letter is either the single digit <code>s[i − 1]</code> or the two digits <code>s[i − 2..i − 1]</code>. Each choice is allowed only if it is a real code, and then it leaves dp[i − 1] or dp[i − 2] ways for the rest.</p>`,
    idea: `<p><code>dp[0] = 1</code>. For each i from 1 to n: if <code>s[i − 1] != '0'</code>, add dp[i − 1]; if i ≥ 2 and the two digits form a number from 10 to 26, add dp[i − 2]. Return dp[n], keeping only the last two values.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>dp[i] is the number of ways to decode the first i characters, <code>s[0..i − 1]</code>.</p>` },
    { label: "The transition", html: `<p>Every decoding of the first i characters ends with a letter that uses one digit or two. One digit: <code>s[i − 1]</code> must be 1 to 9, and then there are dp[i − 1] ways for the rest. Two digits: the number <code>10 · s[i − 2] + s[i − 1]</code> must be 10 to 26, which rules out leading zeros, and then there are dp[i − 2] ways. dp[i] is the sum of the allowed terms.</p>` },
    { label: "The base case", html: `<p>dp[0] = 1: the empty prefix has exactly one decoding, the empty one. It is what makes "12" count its two-digit decoding: dp[2] adds dp[0] for the piece "12".</p>` },
    { label: "The evaluation order", html: `<p>dp[i] reads dp[i − 1] and dp[i − 2], so compute i = 1, 2, …, n from left to right.</p>` },
    { label: "Where the answer is", html: `<p>dp[n], the count for the whole string. It is 0 as soon as some zero cannot be placed, and it stays 0 from then on.</p>` },
    { label: "Reduce the space", html: `<p>Keep <code>oneBack</code> = dp[i] and <code>twoBack</code> = dp[i − 1], starting with <code>oneBack = 1</code>. For each character compute <code>ways</code>, then shift: <code>twoBack = oneBack</code>, <code>oneBack = ways</code>. Compute the two-digit number with <code>c - '0'</code>; <code>substring</code> and <code>Integer.parseInt</code> would work too, but allocate a string per step.</p>` }
  ],
  correctness: `<p><b>Counting by the last letter.</b> Split the decodings of the first i characters into two groups: those whose last letter uses one digit, and those whose last letter uses two. The groups do not overlap, because the last piece has a different length. Removing the last letter maps the first group one to one onto the decodings of the first i − 1 characters, provided <code>s[i − 1]</code> is a code (1 to 9); otherwise the group is empty. Likewise the second group maps onto the decodings of the first i − 2 characters when the two digits form a code from 10 to 26, and is empty otherwise. So dp(i) is the sum of the allowed terms.</p>
<p><b>Induction.</b> dp(0) = 1 counts the empty decoding. If <code>oneBack</code> and <code>twoBack</code> hold dp(i) and dp(i − 1) before character i, the loop adds exactly the allowed terms and shifts the pair, so the invariant holds for i + 1; for i = 0 the two-digit term is skipped, as it must be. After the last character, <code>oneBack</code> is dp(n).</p>
<p><b>Why the checks are exactly right.</b> "Not 0" is the full condition for a one-digit code, and "between 10 and 26" is the full condition for a two-digit code, because 10 excludes every piece with a leading zero and 26 is Z.</p>`,
  complexity: `<p><b>Time.</b> One pass over at most 100 characters, with a constant number of comparisons and additions each: O(n). The recursion without memoisation makes about as many calls as there are decodings, which grows like Fibonacci(n).</p>
<p><b>Space.</b> O(1): two ints. <code>charAt</code> reads the string without copying it.</p>`,
  traceNote: `<p>Watch the row for the 0 at i = 3: it cannot stand alone, so the count comes only from the piece "10", which takes dp[2]. The final 6 cannot pair with the 0 ("06" is not a code), so the count stays 2.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting a lone 0 as a letter", defect: "edge-case",
      find: "            if (s.charAt(i) != '0') ways += oneBack;      // s[i] alone is a letter from 1 to 9",
      replace: "            ways += oneBack;                              // s[i] alone is a letter",
      why: `<p>Without the zero check, every digit is allowed to be a letter on its own. For "10" this counts "1, 0" as well as "10" and returns 2; the only real decoding is "10". Zeros are the reason this problem is not just Climbing Stairs: a 0 must always be the second digit of 10 or 20.</p>`,
      test: { a: ["10"], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Accepting a two-digit piece with a leading zero", defect: "edge-case",
      find: "if (two >= 10 && two <= 26) ways += twoBack;",
      replace: "if (two <= 26) ways += twoBack;",
      why: `<p>As a number, "06" is 6, which is at most 26, so it slips through a check that only tests the upper end. For "06" this version counts one decoding, but "06" is not a code and "0" is not a letter, so the answer is 0. The lower bound 10 is what rejects a leading zero.</p>`,
      test: { a: ["06"], e: 0 }
    },
    {
      id: "w3", label: "Leaving out 26", defect: "off-by-one",
      find: "if (two >= 10 && two <= 26) ways += twoBack;",
      replace: "if (two >= 10 && two < 26) ways += twoBack;",
      why: `<p>Z is 26, so the range of two-digit codes is 10 to 26 inclusive. With <code>&lt;</code>, "26" has one decoding (2, 6) instead of two (2, 6 and 26). Write the borders of the range from the statement, then check both of them with a test.</p>`,
      test: { a: ["26"], e: 2 }
    },
    {
      id: "w4", label: "Plain recursion without memoisation", defect: "too-slow",
      code: "class Solution {\n    public int numDecodings(String s) {\n        return count(s, 0);\n    }\n\n    private int count(String s, int i) {                  // decodings of s[i..]\n        if (i == s.length()) return 1;\n        if (s.charAt(i) == '0') return 0;\n        int ways = count(s, i + 1);\n        if (i + 1 < s.length() && (s.charAt(i) - '0') * 10 + (s.charAt(i + 1) - '0') <= 26) ways += count(s, i + 2);\n        return ways;\n    }\n}\n",
      why: `<p>The recursion handles the zeros correctly, but it only learns the answer by walking every decoding. For 55 threes followed by 45 ones there are 1 836 311 903 decodings, and the search makes billions of calls; a string whose answer is 0 can be just as slow, because the dead end may come at the very end. Memoising <code>count(i)</code> or filling dp in order gives O(n).</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Climbing Stairs (LeetCode 70):</b> a string of ones decodes like a staircase climbed one or two steps at a time; Decode Ways adds the rules for which steps are allowed.</p>`,
    `<p><b>Decode Ways II (LeetCode 639):</b> a star can stand for any digit from 1 to 9. The same DP, with each term multiplied by the number of ways the one or two characters can be a code, and every sum taken modulo 10⁹ + 7.</p>`,
    `<p><b>Count Number of Texts (LeetCode 2266):</b> presses on a phone keypad, where a run of the same key can form a letter from up to three or four presses: the same counting over prefixes, with three or four terms.</p>`,
    `<p><b>Listing the decodings:</b> when every decoding must be printed, backtracking is the right tool, because the output itself can be exponential.</p>`
  ],
  explain: `<p>"I count decodings by their last letter. Let dp of i be the number of ways to decode the first i characters. The last letter uses one digit or two. One digit works if that digit isn't zero, and then there are dp of i minus one ways for the rest. Two digits work if the number is between ten and twenty-six, which also rules out leading zeros like oh-six, and then there are dp of i minus two ways. So dp of i is the sum of the allowed terms. The base case is dp of zero equals one, the empty decoding, which is what lets twelve count as a single letter. I fill it left to right, the answer is dp of n, and I keep only two variables, so it's O(n) time and O(1) space. The zero rules are the whole difficulty, so I'd test ten, one hundred, oh-six, twenty-six and twenty-seven, and a string that starts with zero."</p>`,
  followups: [
    { q: "Why is dp[0] equal to 1 and not 0?", a: "The empty prefix has exactly one decoding, the empty one. With dp[0] = 0, a decoding whose first letter uses two digits would never be counted, so \"12\" would give 1 instead of 2." },
    { q: "What if the answer could exceed the int range?", a: "Use a long while it fits, or reduce every sum modulo the number the problem gives, for example 10⁹ + 7. The recurrence itself does not change." }
  ],
  insight: {
    trigger: "Count the ways to cut a string into valid pieces of one or two characters.",
    technique: "DP over prefixes: add dp[i − 1] if the last character is a valid piece and dp[i − 2] if the last two are; roll it into two variables.",
    invariant: "dp[i] counts the decodings of the first i characters, with dp[0] = 1 for the empty prefix.",
    trap: "Counting a lone 0, accepting \"06\", the borders 10 and 26, and recursion without memoisation."
  },
  related: ["P0070", "P0746", "P0198"]
};
