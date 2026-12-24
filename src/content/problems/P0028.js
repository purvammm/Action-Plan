export default {
  id: "P0028",
  source: "LeetCode 28",
  site: "leetcode",
  num: 28,
  title: "Find the Index of the First Occurrence in a String",
  url: "https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/",
  difficulty: "Easy",
  tier: 3,
  minutes: 20,
  patterns: ["string-matching", "strings"],
  module: "m26",

  contract: `<p>You get two strings, <code>haystack</code> and <code>needle</code>, both non-empty and made of lower-case English letters. Return the smallest index at which <code>needle</code> appears as a contiguous part of <code>haystack</code>, or <code>-1</code> if it does not appear at all.</p>`,
  clarify: [
    { q: "What if the needle is longer than the haystack?", a: "Then it cannot appear, and the answer is -1. The code should not need a special case for it." },
    { q: "If the needle appears several times, possibly overlapping, which index counts?", a: "The first one, the smallest starting index. Overlaps only matter when you want every occurrence." },
    { q: "Can the needle be empty?", a: "Not here: both strings have at least one character. (Java's indexOf returns 0 for an empty needle, a convention worth knowing.)" },
    { q: "May I just call haystack.indexOf(needle)?", a: "It gives the right answer, and in production you would use it. In the interview the point is the matching itself and its cost; Java's indexOf is a straightforward scan, O(n·m) in the worst case." }
  ],
  constraints: `<p>1 ≤ <code>haystack.length</code>, <code>needle.length</code> ≤ 10⁴ · both consist of lower-case English letters</p>`,
  target: `<p>The direct scan tries every start and compares up to m characters, (n − m + 1) · m comparisons in the worst case. At these limits that is at most about 2.5·10⁷ (for m = 5 000), and one measured run on the course machine took about 30 ms on exactly that input (the first performance test), so no test here can make the scan too slow, and this page has no "too slow" version. The Knuth–Morris–Pratt algorithm (<b>KMP</b>) still matters: it guarantees O(n + m) for every input, which is what you need once texts reach 10⁶ characters, as in String Matching (CSES 1753).</p>`,
  handExample: {
    input: "haystack = \"abababc\", needle = \"ababc\"",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>At index 0 the first four letters "abab" match, but then the haystack has "a" where the needle has "c". At index 2 the five letters "ababc" match exactly, so the answer is 2.</p>`
  },
  six: {
    contract: "Return the first index where needle starts inside haystack, or -1; both are non-empty lower-case strings.",
    constraints: "n, m ≤ 10⁴: even the O(n·m) scan is fast enough, but KMP guarantees O(n + m).",
    example: "haystack = \"abababc\", needle = \"ababc\" → 2.",
    brute: "Try every start and compare up to m characters: O((n − m + 1)·m), at most about 2.5·10⁷ here.",
    bottleneck: "After a mismatch the scan forgets the characters it has just matched and restarts one position later. Those characters are a prefix of the needle, so the needle alone says how much of the match survives.",
    invariant: "Before haystack[i] is read, j is the length of the longest prefix of needle that ends at haystack[i − 1]. It breaks if a mismatch resets j to 0, or if the fallback runs once (if) instead of until the next character fits (while)."
  },
  hints: {
    h1: `<p>When a partial match fails, the characters you matched so far are a prefix of the needle. What do they tell you about where the next match could start, without looking at the haystack again?</p>`,
    h2: `<p>Precompute, for every prefix of the needle, the length of its longest proper prefix that is also its suffix: <code>pi[q]</code> for <code>needle[0..q]</code>. After a mismatch with j characters matched, the longest match that can still continue has length <code>pi[j − 1]</code>. And if the next character does not fit that either?</p>`,
    idea: `<p>Build <code>pi</code> by running the matching loop of the needle against itself. Then scan the haystack once with j = characters matched: while <code>j &gt; 0</code> and the characters differ, set <code>j = pi[j − 1]</code>; if they are equal, <code>j++</code>; when <code>j == m</code>, return <code>i − m + 1</code>.</p>`
  },
  steps: [
    { label: "Build the prefix function", html: `<p><code>pi[q]</code> is the length of the longest proper prefix of <code>needle[0..q]</code> that is also a suffix of it. Compute it left to right with k = the current border length: while k &gt; 0 and <code>s[q] != s[k]</code>, set <code>k = pi[k − 1]</code>; if they are equal, <code>k++</code>; store <code>pi[q] = k</code>.</p>` },
    { label: "Scan the haystack once", html: `<p>Keep j = how many needle characters are matched so far. The haystack index i only moves forward; all the backing up happens in j.</p>` },
    { label: "Fall back until the next character fits", html: `<p>On a mismatch, the matched part <code>needle[0..j)</code> has <code>pi[j − 1]</code> as its longest border, the next candidate length. Keep falling back in a <code>while</code> loop, because one step may still not fit, and stop at 0.</p>` },
    { label: "Report the first full match", html: `<p>When j reaches m, the match ends at i, so it starts at <code>i − m + 1</code>. Return at once: it is the first occurrence.</p>` }
  ],
  correctness: `<p><b>Borders.</b> A border of a string is a proper prefix that is also a suffix. The borders of <code>needle[0..q]</code>, from longest to shortest, are <code>pi[q]</code>, <code>pi[pi[q] − 1]</code>, …, down to 0, because a border of a border is again a border. So the fallback chain visits every candidate length in decreasing order and skips none.</p>
<p><b>Invariant.</b> Before <code>haystack[i]</code> is read, j is the length of the longest prefix of the needle that is a suffix of <code>haystack[0..i)</code>, and j &lt; m. At i = 0 nothing is read, so j = 0. A prefix of length t + 1 ends at i exactly when a prefix of length t ends at i − 1 and <code>needle[t] == haystack[i]</code>. The lengths t that end at i − 1 are j and its chain of borders, so the <code>while</code> loop tries them from the longest down and stops at the first that extends; then <code>j++</code> gives the longest prefix ending at i (or j stays 0).</p>
<p><b>The answer.</b> If the needle occurs ending at position e, then j = m when i = e, because the longest prefix ending there has length m. The loop returns at the first i where j = m, which is the end of the first occurrence, so <code>i − m + 1</code> is the smallest start. If j never reaches m, there is no occurrence and the answer is -1. The prefix function is correct by the same argument applied to the needle against itself.</p>`,
  complexity: `<p><b>Time.</b> In the main loop, j grows by at most 1 per character and each fallback step makes it strictly smaller, so the fallbacks over the whole scan number at most n: O(n). The prefix function is the same argument on the needle: O(m). <code>String.charAt</code> is O(1). Total O(n + m), about 2·10⁴ steps here.</p>
<p><b>Space.</b> The <code>pi</code> array of m ints: O(m). The haystack is never copied.</p>`,
  traceNote: `<p>The first row is the prefix function of "abac": only the last "a" repeats a prefix, so pi = [0, 0, 1, 0]. At i = 3 the haystack has "b" where the needle wants "c": j falls back from 3 to <code>pi[2]</code> = 1, and the "b" then extends that match to 2 without moving i backwards.</p>`,
  wrong: [
    {
      id: "w1", label: "Starting over at 0 after a mismatch", defect: "wrong-technique",
      find: "while (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = pi[j - 1];   // fall back",
      replace: "if (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = 0;              // start over",
      why: `<p>Resetting j to 0 throws away the part of the match that is still useful, and because i never moves back, the start positions inside the failed attempt are never tried. In "aaab", the attempt at index 0 fails on the third letter, but "aa" is still matched there; starting over loses it, and the occurrence at index 1 is missed.</p>`,
      test: { a: ["aaab", "aab"], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Falling back once instead of until it fits", defect: "invariant",
      find: "while (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = pi[j - 1];   // fall back",
      replace: "if (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = pi[j - 1];      // fall back once",
      why: `<p>One step down the border chain may still not fit the current character, and then j is left at a length that is not really matched, which breaks the invariant. In "aabaa" with needle "aaa", the "b" makes j fall from 2 to 1, but no prefix of "aaa" ends in "b", so j should be 0. The stale 1 lets the next two letters complete a false match, and the result is 2 instead of -1. The same mistake inside the prefix function gives wrong <code>pi</code> values.</p>`,
      test: { a: ["aabaa", "aaa"], e: -1 }
    },
    {
      id: "w3", label: "Returning where the match ends, minus m", defect: "off-by-one",
      find: "if (j == m) return i - m + 1;                    // the match ends at i",
      replace: "if (j == m) return i - m;                        // the match ends at i",
      why: `<p>When j reaches m, the last matched character is at i, so the first one is at i − m + 1: a match of length m covers m positions, both ends included. Without the <code>+ 1</code>, "abc" with needle "c" reports 1 instead of 2. Check the first and last index of the range with the smallest case, m = 1.</p>`,
      test: { a: ["abc", "c"], e: 2 }
    },
    {
      id: "w4", label: "Comparing substrings with ==", defect: "collection-trap",
      code: "class Solution {\n    public int strStr(String haystack, String needle) {\n        for (int i = 0; i + needle.length() <= haystack.length(); i++)\n            if (haystack.substring(i, i + needle.length()) == needle) return i;   // compares references\n        return -1;\n    }\n}\n",
      why: `<p>For objects, <code>==</code> asks whether two references point to the same object, not whether two strings have the same characters. <code>substring</code> builds a new <code>String</code>, so the test is false even when the text matches, and the method returns -1 for "ab" and "b". Use <code>equals</code>, or better, compare character by character without building substrings.</p>`,
      test: { a: ["ab", "b"], e: 1 }
    }
  ],
  variations: [
    `<p><b>Repeated Substring Pattern (LeetCode 459):</b> with p = <code>pi[n − 1]</code>, the string is a repetition of a shorter block exactly when p &gt; 0 and n is divisible by n − p.</p>`,
    `<p><b>Longest Happy Prefix (LeetCode 1392):</b> the longest proper prefix that is also a suffix of the whole string is <code>s.substring(0, pi[n − 1])</code>.</p>`,
    `<p><b>Shortest Palindrome (LeetCode 214):</b> compute <code>pi</code> of <code>s + "#" + reverse(s)</code>; its last value is the length of the longest palindrome that starts at index 0, and the rest of s, reversed, goes in front.</p>`,
    `<p><b>Rolling hashes and the Z-function:</b> other linear-time matchers. Rabin–Karp compares the hash of each window with the needle's hash and checks characters only when the hashes agree, which also finds many needles of the same length at once (Repeated DNA Sequences, LeetCode 187).</p>`
  ],
  explain: `<p>"I need the first index where the needle starts. The direct scan is n times m in the worst case; at these sizes that's only about twenty-five million comparisons, so it would pass, but I'll use KMP because it guarantees linear time. I precompute the prefix function: for every prefix of the needle, the length of its longest proper prefix that is also a suffix. Then I scan the haystack once, keeping j, the number of needle characters matched so far. On a mismatch I fall back to pi of j minus one, in a while loop, because one fallback may still not fit; I never move backwards in the haystack. When j reaches m, the match ends at i, so I return i minus m plus one. The invariant is that j is always the longest prefix of the needle ending at the current position. Both loops are amortised linear, so O(n plus m) time and O(m) space. I'd test a needle longer than the haystack, a match at the very end, and inputs like 'aabaa' with 'aaa' that punish a single fallback."</p>`,
  followups: [
    { q: "How would you return every occurrence, including overlapping ones?", a: "Do not return when j reaches m. Record i − m + 1, then set j = pi[m − 1] and keep scanning; that keeps the longest border of the full match, so overlapping occurrences are found. Still O(n + m)." },
    { q: "Why is KMP linear when it has a loop inside a loop?", a: "Each haystack character raises j by at most 1, and each step of the inner loop lowers j by at least 1 without letting it go below 0. So the inner loop can run at most as many times in total as j was raised: at most n steps over the whole scan." }
  ],
  insight: {
    trigger: "Find a pattern in a text with a guaranteed linear bound, or reason about borders, periods and repeated prefixes of a string.",
    technique: "KMP: the prefix function of the pattern, then one pass over the text that falls back along pi on mismatches.",
    invariant: "j is the length of the longest prefix of the pattern that ends at the current text position.",
    trap: "Resetting j to 0 on a mismatch, falling back only once, an off-by-one in the start index, and comparing substrings with ==."
  },
  related: ["P0459", "P1392", "P0214", "P0187"]
};
