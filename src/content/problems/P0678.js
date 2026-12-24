export default {
  id: "P0678",
  source: "LeetCode 678",
  site: "leetcode",
  num: 678,
  title: "Valid Parenthesis String",
  url: "https://leetcode.com/problems/valid-parenthesis-string/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["greedy", "stack"],
  module: "m21",

  contract: `<p>A string contains only <code>'('</code>, <code>')'</code> and <code>'*'</code>. Each star may be read as <code>'('</code>, as <code>')'</code> or as nothing, and each star is decided separately. Return <code>true</code> if some reading of the stars makes the string a valid bracket sequence: every <code>'('</code> is closed by a later <code>')'</code>, and no <code>')'</code> comes without an earlier unmatched <code>'('</code>. The empty string is valid.</p>`,
  clarify: [
    { q: "May different stars be read differently?", a: "Yes. Each star independently becomes '(', ')' or nothing." },
    { q: "Is the empty string valid, for example when the input is only stars?", a: "Yes. A string of stars can be read as nothing at all, so it is always valid." },
    { q: "Is there only one kind of bracket?", a: "Yes, only round brackets, so a count of open brackets describes the state completely." },
    { q: "Do I have to return the reading?", a: "No, only whether one exists." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 100 · every character is <code>'('</code>, <code>')'</code> or <code>'*'</code></p>`,
  target: `<p>Trying all three readings of every star is 3<sup>k</sup> for k stars, up to 3¹⁰⁰: hopeless. A DP over (index, open count) is O(n²) = 10⁴ states and passes. The greedy keeps only two numbers and runs in O(n) time and O(1) space.</p>`,
  handExample: {
    input: "s = \"(*)(\"",
    answer: "false",
    accept: ["false", "no"],
    explain: `<p>The first three characters can be read as <code>()</code> with the star as nothing, or with the star closing the first bracket. But the last <code>'('</code> has nothing after it, so no reading of the star can close it. Counting characters alone would wrongly suggest that the star could balance the string.</p>`
  },
  six: {
    contract: "Stars are '(', ')' or nothing, each chosen separately; is some reading a valid bracket sequence?",
    constraints: "n ≤ 100: 3^k readings is too many; O(n²) DP or the O(n) range.",
    example: "\"(*)(\" → false: the last '(' can never be closed.",
    brute: "Try every reading of the stars and check each string with a counter: O(3^k · n).",
    bottleneck: "Different readings only differ in the open count they reach, and the counts reachable after each prefix form a contiguous range, so two numbers replace all the readings.",
    invariant: "After each character, every open count in [lo, hi] is reachable by some reading that never went below zero. It breaks if lo is allowed below zero or if each star is decided on the spot."
  },
  hints: {
    h1: `<p>For a fixed reading of the stars you would check the string with one counter of open brackets. Instead of fixing the stars, ask: after reading a prefix, which values could that counter have?</p>`,
    h2: `<p>Keep the smallest and the largest possible open count, <code>lo</code> and <code>hi</code>. A star can lower the count by one, leave it or raise it by one. Every value in between is possible too, so the pair describes all readings at once. What should happen when <code>lo</code> or <code>hi</code> drops below zero?</p>`,
    idea: `<p>One pass: <code>'('</code> raises both ends, <code>')'</code> lowers both, a star lowers <code>lo</code> and raises <code>hi</code>. If <code>hi &lt; 0</code>, return <code>false</code>; otherwise clamp <code>lo = max(lo, 0)</code>, because a negative count is a dead reading. At the end return <code>lo == 0</code>.</p>`
  },
  steps: [
    { label: "Describe a reading by its open count", html: `<p>For one fixed reading, the string is valid exactly when the number of open brackets never goes below 0 and ends at 0. So all that matters about a reading of a prefix is the open count it reaches.</p>` },
    { label: "Track the range of possible counts", html: `<p>Keep <code>lo</code> and <code>hi</code>, the smallest and largest open counts any reading can have after the current prefix. <code>'('</code>: both go up by one. <code>')'</code>: both go down by one. <code>'*'</code>: <code>lo</code> goes down and <code>hi</code> goes up, since the star may close, vanish or open.</p>` },
    { label: "Discard dead readings", html: `<p>If <code>hi &lt; 0</code>, even reading every star as <code>'('</code> has too many <code>')'</code>: return <code>false</code>. If only <code>lo</code> is negative, the readings that went below 0 are dead, but others survive, so set <code>lo = Math.max(lo, 0)</code>.</p>` },
    { label: "Check that zero is possible at the end", html: `<p>After the last character, the string can be valid exactly when 0 is a possible count. Since 0 ≤ <code>lo</code> ≤ <code>hi</code>, that means <code>lo == 0</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After each prefix, the set of open counts that some reading of its stars reaches, without the count ever going below 0, is exactly the set of integers from <code>lo</code> to <code>hi</code>.</p>
<p><b>Initialisation.</b> Before any character the only count is 0, and <code>lo = hi = 0</code>.</p>
<p><b>Maintenance.</b> A <code>'('</code> adds 1 to every possible count and a <code>')'</code> subtracts 1, so an interval stays an interval. A star turns each count k into k − 1, k and k + 1, and the union of these over all k from <code>lo</code> to <code>hi</code> is every integer from <code>lo − 1</code> to <code>hi + 1</code>, again an interval. Removing the negative counts, the readings that just went below 0, leaves the interval from <code>max(lo, 0)</code> to <code>hi</code>, which is empty exactly when <code>hi &lt; 0</code>.</p>
<p><b>Termination.</b> If the set becomes empty, every reading has failed and <code>false</code> is right. Otherwise, at the end the string can be valid exactly when 0 is in the set, that is, when <code>lo == 0</code>.</p>
<p><b>Why two numbers are enough.</b> <code>hi</code> is the count of one concrete greedy reading, every star as <code>'('</code>, and that reading stays ahead: no reading ever has more open brackets, so when <code>hi</code> is negative every reading has failed. <code>lo</code> is the smallest count over the readings still alive, and because the set has no gaps, every count between <code>lo</code> and <code>hi</code> is alive too. A single counter that decides each star as it is read (w1) follows one reading and cannot switch to another when the string later shows that it chose badly; the range never has to choose.</p>`,
  complexity: `<p><b>Time.</b> One pass over at most 100 characters with O(1) work each: O(n). Using <code>charAt</code> avoids the copy that <code>toCharArray</code> would make.</p>
<p><b>Space.</b> O(1): two ints. The DP over (index, open count) it replaces needs O(n²) time and O(n) space, and the search over readings 3<sup>k</sup> time.</p>`,
  traceNote: `<p>Watch the row with i = 3, the second <code>')'</code>: <code>lo</code> would become −1 and is clamped to 0, because the reading that went negative is dead, while <code>hi</code> is still 0, so one reading survives. The final star leaves <code>lo</code> at 0, so the answer is <code>true</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Deciding each star on the spot", defect: "greedy",
      code: "class Solution {\n    public boolean checkValidString(String s) {\n        int open = 0;\n        for (int i = 0; i < s.length(); i++) {\n            char c = s.charAt(i);\n            if (c == '(') open++;\n            else if (c == ')') {\n                if (open == 0) return false;\n                open--;\n            } else if (open > 0) open--;                  // a star closes a bracket if it can\n            else open++;                                  // otherwise it opens one\n        }\n        return open == 0;\n    }\n}\n",
      why: `<p>A star is decided the moment it is read, by a rule that looks sensible, and the decision cannot be taken back. For <code>"(*)"</code> the star closes the first bracket, and the real <code>')'</code> then has nothing to close, although reading the star as nothing works. A single counter commits to one reading; the range keeps every reading alive until the string decides between them.</p>`,
      test: { a: ["(*)"], e: true }, stress: true
    },
    {
      id: "w2", label: "Letting lo go below zero", defect: "invariant",
      find: "            lo = Math.max(lo, 0);                          // a count below zero is not a valid prefix\n",
      replace: "",
      why: `<p>A negative open count is a reading that has already failed, so it must leave the range. Without the clamp, <code>lo</code> keeps counting dead readings: for <code>"*)"</code> the star makes <code>lo</code> −1 and the <code>')'</code> makes it −2, so the final check <code>lo == 0</code> fails, although reading the star as <code>'('</code> gives <code>"()"</code>. The invariant is about counts that never went below zero.</p>`,
      test: { a: ["*)"], e: true }
    },
    {
      id: "w3", label: "Trying all three readings of every star", defect: "too-slow",
      code: "class Solution {\n    public boolean checkValidString(String s) {\n        return valid(s, 0, 0);\n    }\n\n    private boolean valid(String s, int i, int open) {\n        if (open < 0) return false;                       // a ')' with nothing to close\n        if (i == s.length()) return open == 0;\n        char c = s.charAt(i);\n        if (c == '(') return valid(s, i + 1, open + 1);\n        if (c == ')') return valid(s, i + 1, open - 1);\n        return valid(s, i + 1, open + 1) || valid(s, i + 1, open) || valid(s, i + 1, open - 1);\n    }\n}\n",
      why: `<p>The search is correct and stops early when it finds a valid reading, but when there is none it tries them all. For 97 stars followed by <code>"((("</code>, it explores about 3⁹⁷ readings before it can answer <code>false</code>. The result of a call depends only on (i, open), so memoising it gives an O(n²) DP, and the range goes one step further: it keeps the whole set of reachable counts for one index at a time.</p>`,
      perf: 1
    },
    {
      id: "w4", label: "Matching a leftover '(' with any star", defect: "invariant",
      code: "class Solution {\n    public boolean checkValidString(String s) {\n        int open = 0, stars = 0;\n        for (int i = 0; i < s.length(); i++) {\n            char c = s.charAt(i);\n            if (c == '(') open++;\n            else if (c == '*') stars++;\n            else if (open > 0) open--;                    // close a real '(' first\n            else if (stars > 0) stars--;                  // then let a star open for it\n            else return false;\n        }\n        return open <= stars;                             // stars left over close the open brackets\n    }\n}\n",
      why: `<p>Counting works for the <code>')'</code> characters, but the leftover <code>'('</code> at the end can only be closed by stars that come <i>after</i> them. For <code>"*("</code> there is one open bracket and one star, so the final check passes, yet the star stands before the bracket. Counts lose the order; the two-stack version of this idea stores indices and matches each leftover <code>'('</code> with a later star.</p>`,
      test: { a: ["*("], e: false }
    }
  ],
  variations: [
    `<p><b>Valid Parentheses (LeetCode 20):</b> several bracket types and no stars. A count is no longer enough, because the type of the last open bracket matters, so a stack holds the open brackets.</p>`,
    `<p><b>Minimum Add to Make Parentheses Valid (LeetCode 921):</b> count the unmatched <code>')'</code> during the pass and the unmatched <code>'('</code> at the end; their sum is the answer.</p>`,
    `<p><b>Minimum Remove to Make Valid Parentheses (LeetCode 1249):</b> a stack of indices of unmatched <code>'('</code>, plus the unmatched <code>')'</code> found during the pass, marks exactly the characters to remove.</p>`,
    `<p><b>Wildcards with several bracket types:</b> the range trick fails, because the open brackets' types matter, not only their number. An interval DP over substrings, O(n³), decides it.</p>`
  ],
  explain: `<p>"For a fixed reading of the stars I'd check the string with one counter of open brackets: it must never go negative and must end at zero. So I don't need to choose the stars; I track which counts are possible. The key fact is that the possible counts after each prefix form a range, lo to hi: an open bracket shifts the range up, a close shifts it down, and a star widens it by one on each side. If hi goes negative, even treating every star as an open bracket fails, so I return false. If only lo goes negative, those readings are dead, so I clamp lo at zero. At the end the string can be valid exactly when zero is in the range, which means lo is zero. That's one pass, O(n) time and O(1) space; the brute force over star readings would be three to the k. I'd test a single star, a star before an open bracket, and a star that must be read as nothing."</p>`,
  followups: [
    { q: "Why is lo clamped at zero, but hi is not?", a: "A negative lo only means that some readings have failed; the survivors still form a range starting at 0. A negative hi means every reading has failed, so the answer is already false." },
    { q: "How would you return one valid reading?", a: "Use two stacks of indices: match each ')' with the latest unmatched '(' if there is one, otherwise with the latest star. At the end, pair each leftover '(' with a later unused star, working from the right. Stars used this way become brackets; the rest become nothing." }
  ],
  insight: {
    trigger: "Brackets with wildcards that may be either bracket or nothing: is some reading valid?",
    technique: "Track the range [lo, hi] of possible open counts in one pass; clamp lo at zero, fail when hi is negative, succeed when lo ends at zero.",
    invariant: "Every count in [lo, hi] is reachable by some reading of the stars that never went below zero.",
    trap: "Deciding each star on the spot, letting lo go negative, and pairing a '(' with a star that comes before it."
  },
  related: ["P0020", "P0921", "P1249", "P0032"]
};
