export default {
  id: "P0005",
  source: "LeetCode 5",
  site: "leetcode",
  num: 5,
  title: "Longest Palindromic Substring",
  url: "https://leetcode.com/problems/longest-palindromic-substring/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["palindromes", "two-pointers"],
  module: "m09",

  contract: `<p>Given a string <code>s</code>, return a longest substring of <code>s</code> that is a palindrome, that is, one that reads the same from left to right and from right to left. A substring is a run of consecutive characters. When several palindromic substrings share the longest length, any one of them is a correct answer.</p>`,
  clarify: [
    { q: "If two palindromes tie for the longest, which one do I return?", a: "Any one of them. The tests accept every longest answer." },
    { q: "Are upper-case and lower-case letters the same?", a: "No. Characters are compared exactly, so \"Aa\" has no palindrome longer than one character." },
    { q: "Do you mean a substring or a subsequence?", a: "A substring: the characters must be next to each other in s. The subsequence version (LeetCode 516) needs dynamic programming instead." },
    { q: "Can the string be empty?", a: "No, it has at least one character. A single character is always a palindrome, so the answer has length at least 1." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 1000 · <code>s</code> consists of digits and English letters</p>`,
  target: `<p>With n ≤ 1000 there are about n²/2 = 5·10⁵ substrings, and checking one with two pointers costs up to half its length, so the brute force is O(n³): about n³/12 ≈ 8·10⁷ comparisons when the string is one repeated letter. That may still pass in Java, but it repeats work, and interviewers expect O(n²) time with O(1) extra space by expanding around each centre. An O(n) method (Manacher's algorithm) exists but is not expected.</p>`,
  handExample: {
    input: "s = \"bananas\"",
    answer: "anana",
    accept: ["anana"],
    explain: `<p>Grow outwards from the a at index 3: the n's at indices 2 and 4 match, then the a's at 1 and 5, giving "anana". One more step compares the b at index 0 with the s at index 6, which differ. No other centre gives five or more letters, so "anana" is the answer.</p>`
  },
  six: {
    contract: "Return a longest run of consecutive characters that reads the same in both directions; any longest one is accepted; case matters.",
    constraints: "n ≤ 1000, so O(n²) is about 10⁶ steps and fine; O(n³) repeats work.",
    example: "\"bananas\" → \"anana\"; \"abaxyzzyxf\" → \"xyzzyx\" (even length).",
    brute: "Check every substring with two pointers moving inwards: O(n²) substrings × O(n) per check = O(n³) time, O(1) space.",
    bottleneck: "Substrings that share a middle are checked from scratch, although a palindrome is just a shorter palindrome with an equal character added at each end.",
    invariant: "While expanding from a centre, s[lo + 1..hi − 1] is a palindrome; the best so far is the longest over the centres tried. It breaks if only odd centres are tried."
  },
  hints: {
    h1: `<p>The brute force checks every substring from scratch. Take a palindrome such as "racecar" and remove its first and last letters: what is left, and what does that tell you about how longer palindromes are built from shorter ones?</p>`,
    h2: `<p>An odd-length palindrome has one middle letter; an even-length one has its middle in the gap between two letters. That makes 2n − 1 centres. From one centre, how far can you grow while the two ends still match, and what length have you found when you stop?</p>`,
    idea: `<p>For each index <code>i</code>, expand from <code>(i, i)</code> and from <code>(i, i + 1)</code>: move <code>lo</code> left and <code>hi</code> right while <code>s.charAt(lo) == s.charAt(hi)</code>. The palindrome found has length <code>hi - lo - 1</code>. Keep the longest length and its start, <code>centre - (len - 1) / 2</code>, and return that one substring at the end.</p>`
  },
  steps: [
    { label: "Choose the centres", html: `<p>For every index <code>i</code> there are two centres: the letter <code>i</code> itself (odd lengths, like "aba") and the gap between <code>i</code> and <code>i + 1</code> (even lengths, like "abba").</p>` },
    { label: "Expand while the ends match", html: `<p>A helper <code>expand(s, lo, hi)</code> moves <code>lo</code> left and <code>hi</code> right while both are inside the string and the characters match. When it stops, the palindrome is <code>s(lo, hi)</code> with both ends excluded, so its length is <code>hi - lo - 1</code>. For an even centre whose two letters differ, that is 0.</p>` },
    { label: "Record the best", html: `<p>Take <code>len = Math.max(odd, even)</code>. If it beats <code>bestLen</code>, store it and the start <code>centre - (len - 1) / 2</code>. The same formula is right for both parities (see the argument below).</p>` },
    { label: "Return the substring", html: `<p>Build the answer once, with <code>s.substring(bestStart, bestStart + bestLen)</code>, instead of creating a substring for every candidate.</p>` }
  ],
  correctness: `<p><b>Every palindrome has a centre that the loop tries.</b> A palindrome <code>s[a..b]</code> of odd length has the middle letter <code>(a + b) / 2</code>; one of even length has its middle in the gap after index <code>(a + b − 1) / 2</code>. The loop expands from every letter and every gap.</p>
<p><b>Expanding finds the longest palindrome with that centre.</b> In <code>expand</code>, <code>s[lo + 1..hi − 1]</code> is always a palindrome: at the start it is empty for both kinds of centre, and when <code>s[lo] == s[hi]</code>, adding both ends keeps it a palindrome (for an odd centre the first step adds the middle letter itself). The loop stops in one of two ways. If an index has left the string, no longer palindrome with this centre fits inside it. If <code>s[lo] != s[hi]</code>, a longer palindrome with the same centre would have <code>s[lo]</code> and <code>s[hi]</code> as mirror characters, which differ. Either way none exists.</p>
<p><b>So the answer is found.</b> Let P be a longest palindrome and c its centre. When the loop reaches c, the expansion returns the longest palindrome with centre c, which is at least as long as P, hence exactly as long. The loop keeps the longest length seen, so it ends with a palindrome of maximum length.</p>
<p><b>The start index.</b> An odd palindrome of length 2m + 1 centred on letter i spans <code>i − m .. i + m</code>, and <code>(len − 1) / 2 = m</code>. An even palindrome of length 2m centred on the gap after i spans <code>i − m + 1 .. i + m</code>, and <code>(len − 1) / 2 = m − 1</code> with integer division. Both give <code>start = i − (len − 1) / 2</code>.</p>`,
  complexity: `<p><b>Time:</b> there are 2n − 1 centres. One expansion costs O(1) plus the length it finds, at most O(n), so the total is O(n²) in the worst case. The worst case is one repeated letter, where every expansion runs to an end of the string: about n²/2 = 5·10⁵ comparisons for n = 1000. On typical text most expansions stop after a step or two. <code>charAt</code> is O(1), and the one <code>substring</code> at the end copies at most n characters.</p>
<p><b>Space:</b> O(1) apart from the answer: a few <code>int</code> variables. Creating a substring for every candidate would allocate up to n characters per centre for no benefit.</p>`,
  traceNote: `<p>The <code>odd</code> and <code>even</code> columns are the lengths found at each centre. At centre 1 the odd expansion finds "aba". At centre 5 the odd expansion finds only "z", but the even expansion, between the two z's, finds "xyzzyx" of length 6, and <code>bestStart</code> becomes 5 − (6 − 1) / 2 = 3.</p>`,
  wrong: [
    {
      id: "w1", label: "Trying only odd centres", defect: "edge-case",
      find: "            int even = expand(s, centre, centre + 1);         // \"abba\": the middle is the gap after centre\n            int len = Math.max(odd, even);",
      replace: "            int len = odd;                                    // only odd lengths are tried",
      why: `<p>A palindrome of even length, such as "bb" or "abba", has no middle letter: its centre is the gap between two letters. Expanding only from single letters can never find it, so "bb" gives "b".</p>`,
      test: { a: ["bb"], e: "bb" }, stress: true
    },
    {
      id: "w2", label: "The start index for even lengths is off by one", defect: "off-by-one",
      find: "                bestStart = centre - (len - 1) / 2;",
      replace: "                bestStart = centre - len / 2;",
      why: `<p>For odd lengths <code>len / 2</code> and <code>(len - 1) / 2</code> are equal, so every odd test passes. For an even palindrome of length 2m around the gap after <code>centre</code>, the start is <code>centre − m + 1</code>, but <code>centre - len / 2</code> gives <code>centre − m</code>, one to the left. In "abb" the method finds length 2 at centre 1 and returns "ab".</p>`,
      test: { a: ["abb"], e: "bb" }
    },
    {
      id: "w3", label: "The longest common substring with the reverse", defect: "wrong-technique",
      code: "class Solution {\n    public String longestPalindrome(String s) {\n        String r = new StringBuilder(s).reverse().toString();\n        int n = s.length(), bestLen = 0, bestEnd = 0;\n        int[][] common = new int[n + 1][n + 1];   // longest common suffix of s[0..i) and r[0..j)\n        for (int i = 1; i <= n; i++) {\n            for (int j = 1; j <= n; j++) {\n                if (s.charAt(i - 1) == r.charAt(j - 1)) {\n                    common[i][j] = common[i - 1][j - 1] + 1;\n                    if (common[i][j] > bestLen) {\n                        bestLen = common[i][j];\n                        bestEnd = i;\n                    }\n                }\n            }\n        }\n        return s.substring(bestEnd - bestLen, bestEnd);\n    }\n}\n",
      why: `<p>A palindrome does appear in both <code>s</code> and its reverse, but so does any piece whose reversed copy appears somewhere else in <code>s</code>. In "abcdba" the piece "ab" at the front matches the "ba" at the back, so the longest common substring is "ab", which is not a palindrome. The fix would check that the match sits at mirrored positions; expanding around centres is simpler and needs no table.</p>`,
      test: { a: ["abcdba"], e: "a" }
    }
  ],
  variations: [
    `<p><b>Palindromic Substrings (LeetCode 647):</b> the same 2n − 1 expansions, but instead of keeping the longest, count every successful step: each step where the ends match adds one more palindrome.</p>`,
    `<p><b>Longest Palindromic Subsequence (LeetCode 516):</b> the characters need not be next to each other, so expanding no longer works. Use <code>dp[i][j]</code>, the answer for <code>s[i..j]</code>, in O(n²) time.</p>`,
    `<p><b>Manacher's algorithm:</b> inside a palindrome already found, a centre's radius is at least the smaller of its mirror's radius and the distance to that palindrome's right edge, so expansion can start from there. The total work drops to O(n). Know the idea; it is rarely expected in an interview.</p>`,
    `<p><b>Valid Palindrome II (LeetCode 680):</b> two pointers move inwards from the ends instead of outwards from a centre, and one mismatch may be skipped by trying both sides.</p>`
  ],
  explain: `<p>"I started from the brute force: check every substring, which is O(n cubed). The waste is that palindromes with the same middle are checked from scratch, although a palindrome is just a shorter palindrome with an equal character added at each end. So I choose the middle and grow outwards. There are two kinds of middle: a letter, for odd lengths, and the gap between two letters, for even lengths, so for every i I expand from i, i and from i, i plus one. Expanding moves lo left and hi right while the characters match, and the palindrome found has length hi minus lo minus one. I keep the best length and its start, which is the centre minus length-minus-one over two. Every palindrome has a centre, and the expansion from that centre finds the longest palindrome there, so the best overall is found. It's O(n squared) time in the worst case, a string of one repeated letter, and O(1) extra space. I'd test a single letter, two equal letters, an even answer like x-y-z-z-y-x, and a string with no repeated letters."</p>`,
  followups: [
    { q: "How would you count all palindromic substrings instead?", a: "Use the same expansions, and add one every time the two ends match, because each successful step is one more palindrome. It stays O(n²) time and O(1) space (LeetCode 647)." },
    { q: "Can it be done in O(n)?", a: "Yes, with Manacher's algorithm: it keeps the palindrome that reaches furthest right and starts each new centre from its mirror's radius, capped at that palindrome's right edge, so the total expansion is linear. Expanding around centres is the answer interviews expect." }
  ],
  insight: {
    trigger: "The longest palindromic substring, or the number of them, with n up to a few thousand.",
    technique: "Expand around each of the 2n − 1 centres: (i, i) for odd lengths and (i, i + 1) for even lengths.",
    invariant: "While expanding, s[lo + 1..hi − 1] is a palindrome; when the loop stops its length is hi − lo − 1.",
    trap: "Forgetting the even centres, an off-by-one start for even lengths, or taking the longest common substring of s and its reverse."
  },
  related: ["P0647", "P0516", "P0680", "P0125"]
};
