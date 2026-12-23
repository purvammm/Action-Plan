export default {
  id: "P0076",
  source: "LeetCode 76",
  site: "leetcode",
  num: 76,
  title: "Minimum Window Substring",
  url: "https://leetcode.com/problems/minimum-window-substring/",
  difficulty: "Hard",
  tier: 1,
  minutes: 45,
  patterns: ["sliding-window", "hashing"],
  module: "m06",

  contract: `<p>You get two strings <code>s</code> and <code>t</code>. Return the shortest substring of <code>s</code> that contains every character of <code>t</code>, counting duplicates: if <code>t</code> has two a's, the substring needs at least two a's. If no substring qualifies, return the empty string <code>""</code>. The inputs are chosen so that the shortest substring is unique.</p>`,
  clarify: [
    { q: "Do duplicates in t count?", a: "Yes. With t = \"aa\" the window needs two a's; a window with one a does not qualify." },
    { q: "Is the match case-sensitive?", a: "Yes. Both strings use upper- and lower-case English letters, and 'A' and 'a' are different characters." },
    { q: "What if two windows share the shortest length?", a: "The problem promises a unique answer, so there is no tie to break. The reference keeps the first one it finds, which is the leftmost." },
    { q: "What if no window covers t?", a: "Return \"\". That happens when s lacks a character of t, has too few copies of one, or is shorter than t." },
    { q: "Does the order of t matter?", a: "No. The window must contain t's characters in any order, with any other characters in between." }
  ],
  constraints: `<p>1 ≤ |s|, |t| ≤ 10⁵ · both strings contain upper- and lower-case English letters · the answer is unique</p>`,
  target: `<p>Restarting from every start and extending until t is covered is O(|s|²), about 5·10⁹ steps in bad cases: too slow. The follow-up asks for O(|s| + |t|), which a variable window with a count array and a counter of missing characters achieves.</p>`,
  handExample: {
    input: "s = \"bdab\", t = \"ab\"",
    answer: "ab",
    accept: ["ab", "\"ab\""],
    explain: `<p>"bda" is the first window that holds both an a and a b, but it is 3 long. The window "ab" at the end is shorter. Every other window misses one of the two letters.</p>`
  },
  six: {
    contract: "The shortest substring of s that contains every character of t, duplicates included; \"\" if none; the answer is unique.",
    constraints: "|s|, |t| ≤ 10⁵, letters a–z and A–Z: O(|s| + |t|) with a 128-entry count array.",
    example: "s = \"bdab\", t = \"ab\" → \"ab\".",
    brute: "From every start, extend until the window covers t: O(|s|²) time, about 5·10⁹ steps in bad cases.",
    bottleneck: "When the start moves right, the end of the first covering window never moves left. One window that only moves forward replaces all the restarts.",
    invariant: "need[c] = copies of c in t minus copies in the window, missing = the sum of the positive need[c]; the window covers t exactly when missing == 0. It breaks if missing changes for a character that was not needed."
  },
  hints: {
    h1: `<p>Suppose <code>s[i..j]</code> is the first window starting at i that covers t. Where can the first covering window that starts at i + 1 end?</p>`,
    h2: `<p>Grow a window on the right until it covers t, then shrink it on the left for as long as it still covers t. Keep <code>need[c]</code>, how many more copies of c the window needs (negative for extra copies), and <code>missing</code>, how many characters of t are still uncovered.</p>`,
    idea: `<p>For each <code>right</code>: if <code>need[c] &gt; 0</code>, decrement <code>missing</code>; then <code>need[c]--</code>. While <code>missing == 0</code>: record the window if it is shorter, remove <code>s[left]</code> with <code>need[out]++</code>, and if <code>need[out]</code> became positive, increment <code>missing</code>. Return the best window, or "".</p>`
  },
  steps: [
    { label: "Count what t needs", html: `<p>Fill <code>need[c]</code> with the count of each character of <code>t</code> in an <code>int[128]</code>, and set <code>missing = t.length()</code>.</p>` },
    { label: "Expand and track what is still missing", html: `<p>For each <code>right</code>, let <code>c = s.charAt(right)</code>. If <code>need[c] &gt; 0</code>, this copy covers part of t, so <code>missing--</code>. Then <code>need[c]--</code>; extra copies push it below zero, which records the surplus.</p>` },
    { label: "Shrink while the window still covers t", html: `<p>While <code>missing == 0</code>, record the window if it is shorter than the best, then remove <code>s[left]</code>: <code>need[out]++</code>, and only if <code>need[out] &gt; 0</code> has the window lost a copy it needed, so <code>missing++</code>.</p>` },
    { label: "Return the best window", html: `<p>Store the start and length of the best window rather than building substrings in the loop, and call <code>substring</code> once at the end; return "" if no window was recorded.</p>` }
  ],
  correctness: `<p><b>The counters.</b> After every step, <code>need[c]</code> equals the number of c in t minus the number of c in <code>s[left..right]</code>, and <code>missing</code> is the sum of the positive <code>need[c]</code>. Initially the window is empty and the sum is |t|. Adding c lowers <code>need[c]</code> by one, and the positive part drops exactly when <code>need[c]</code> was positive; removing a character raises its need by one, and the positive part rises exactly when the need becomes positive. So the window covers t exactly when <code>missing == 0</code>.</p>
<p><b>Invariant.</b> At the top of each outer iteration the window <code>s[left..right − 1]</code> does not cover t, and every start i &lt; <code>left</code> has had its shortest covering window recorded.</p>
<p><b>Maintenance.</b> After <code>s[right]</code> enters, if the window covers t then <code>right</code> is the first end that works for <code>left</code>, because the window without it did not cover t. That window is recorded and <code>left</code> is removed. For the new <code>left</code>, the window without <code>s[right]</code> is part of a window that did not cover t, so it does not either, and if the window still covers t, <code>right</code> is again the first working end. The loop stops when the window no longer covers t.</p>
<p><b>Termination.</b> Every start that has a covering window is removed at its first covering end, which gives its shortest covering window, and that window is recorded. The best of these is the answer; the strict comparison keeps the leftmost on equal lengths.</p>`,
  complexity: `<p><b>Time:</b> counting t is O(|t|). <code>right</code> moves |s| times and <code>left</code> at most |s| times, each with O(1) array work, so the scan is O(|s|). The final <code>substring</code> copies the answer once. Total O(|s| + |t|).</p>
<p><b>Space:</b> one <code>int[128]</code>, O(1), plus the returned string. A <code>HashMap&lt;Character, Integer&gt;</code> would also work, at the cost of boxing on every update.</p>`,
  traceNote: `<p>One row per step of the right edge, after shrinking. <b>missing</b> is never 0 in a row, because the window keeps shrinking until it loses a needed character; the window recorded as <b>best so far</b> was measured just before that character left.</p>`,
  wrong: [
    {
      id: "w1", label: "Shrinking only once", defect: "invariant",
      find: "            while (missing == 0) {                    // the window covers t: record, then shrink",
      replace: "            if (missing == 0) {",
      why: `<p>When a window first covers t, it often has several unneeded characters at its left end. With <code>if</code>, only one of them leaves per step, so shorter windows that also cover t are never measured, and the answer is too long.</p>`,
      test: { a: ["aab", "ab"], e: "ab" }
    },
    {
      id: "w2", label: "Stopping the shrink one step early", defect: "off-by-one",
      find: "                if (need[out] > 0) missing++;         // the window lost a character it needed",
      replace: "                if (need[out] >= 0) missing++;",
      why: `<p>After <code>need[out]++</code>, a value of 0 means the window still holds exactly as many copies as t needs. Only a positive value means a needed copy has gone. With <code>&gt;= 0</code> the loop believes coverage is lost too early and stops shrinking, so the recorded window keeps characters it does not need.</p>`,
      test: { a: ["ba", "a"], e: "a" }, stress: true
    },
    {
      id: "w3", label: "Counting only lower-case letters", defect: "constraint",
      code: "class Solution {\n    public String minWindow(String s, String t) {\n        int[] need = new int[26];                          // assumes 'a' to 'z' only\n        for (int i = 0; i < t.length(); i++) need[t.charAt(i) - 'a']++;\n        int missing = t.length(), left = 0, bestStart = 0, bestLen = Integer.MAX_VALUE;\n        for (int right = 0; right < s.length(); right++) {\n            int c = s.charAt(right) - 'a';\n            if (need[c] > 0) missing--;\n            need[c]--;\n            while (missing == 0) {\n                if (right - left + 1 < bestLen) { bestStart = left; bestLen = right - left + 1; }\n                int out = s.charAt(left++) - 'a';\n                need[out]++;\n                if (need[out] > 0) missing++;\n            }\n        }\n        return bestLen == Integer.MAX_VALUE ? \"\" : s.substring(bestStart, bestStart + bestLen);\n    }\n}\n",
      why: `<p>Both strings may contain upper-case letters. <code>'A' − 'a'</code> is −32, so the first upper-case letter makes the array access throw. An <code>int[128]</code> indexed by the character itself covers every ASCII letter.</p>`,
      test: { a: ["Ab", "A"], e: "A" }
    },
    {
      id: "w4", label: "Restarting from every start", defect: "too-slow",
      code: "class Solution {\n    public String minWindow(String s, String t) {\n        int[] need = new int[128];\n        for (char c : t.toCharArray()) need[c]++;\n        int bestStart = 0, bestLen = Integer.MAX_VALUE;\n        for (int i = 0; i < s.length(); i++) {\n            int[] have = new int[128];\n            int covered = 0;\n            for (int j = i; j < s.length(); j++) {\n                char c = s.charAt(j);\n                if (++have[c] <= need[c]) covered++;\n                if (covered == t.length()) {\n                    if (j - i + 1 < bestLen) { bestStart = i; bestLen = j - i + 1; }\n                    break;\n                }\n            }\n        }\n        return bestLen == Integer.MAX_VALUE ? \"\" : s.substring(bestStart, bestStart + bestLen);\n    }\n}\n",
      why: `<p>Correct, but each start scans forward on its own. When the covering windows are long, or most starts never reach coverage, that is O(|s|²) work: billions of steps for |s| = 10⁵.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Find All Anagrams in a String (LeetCode 438):</b> the same counts, but the window has a fixed length |t| and must match the counts exactly.</p>`,
    `<p><b>Permutation in String (LeetCode 567):</b> a fixed window again, returning <code>true</code> at the first exact match.</p>`,
    `<p><b>Shortest window with every distinct character of s:</b> let t be the set of distinct characters of s; the same window applies, with <code>missing</code> starting at the number of distinct characters.</p>`,
    `<p><b>Substring with Concatenation of All Words (LeetCode 30):</b> the window moves one word at a time and counts words in a <code>HashMap</code> instead of characters in an array.</p>`
  ],
  explain: `<p>"I first clarified that duplicates in t count, that case matters, and that the answer is unique. Restarting from every index is quadratic, so I use a variable window. I keep need, an array of 128 counts saying how many more copies of each character the window still needs, which goes negative for extra copies, and missing, the number of t's characters not yet covered. I extend on the right; if that character was still needed, missing drops. When missing reaches zero the window covers t, so I record it if it's shorter and then shrink from the left. Removing a character raises its need, and only if the need becomes positive has the window lost something, so then missing goes back up and the shrinking stops. Each index enters and leaves the window once: O(|s| + |t|) time and O(1) extra space. I'd test t longer than s, t with duplicates, upper-case letters, and a case where a later window is shorter than the first one found."</p>`,
  followups: [
    { q: "Why does removing a character increase missing only when need becomes positive?", a: "need[c] ≤ 0 means the window holds at least as many c as t needs. Removing one copy of a surplus leaves enough, so the window still covers t. Only when need[c] rises to 1 is a required copy gone." },
    { q: "What if s were huge but most of its characters did not occur in t?", a: "Filter first: build a list of the positions whose character occurs in t and run the same window over that list, measuring lengths with the original positions. The work then depends on the useful positions rather than on all of s." }
  ],
  insight: {
    trigger: "The shortest substring that contains a given multiset of characters.",
    technique: "A variable window with a need array and a missing counter: expand until covered, shrink while still covered.",
    invariant: "missing is the sum of the positive need[c], and the window covers t exactly when missing == 0.",
    trap: "Shrinking only once, stopping the shrink at need >= 0 instead of > 0, and assuming lower-case letters."
  },
  related: ["P0438", "P0567", "P0003", "P0209"]
};
