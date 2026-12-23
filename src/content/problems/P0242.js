export default {
  id: "P0242",
  source: "LeetCode 242",
  site: "leetcode",
  num: 242,
  title: "Valid Anagram",
  url: "https://leetcode.com/problems/valid-anagram/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["hashing", "strings"],
  module: "m09",

  contract: `<p>You get two strings <code>s</code> and <code>t</code> made of lower-case English letters. Return <code>true</code> when <code>t</code> is an anagram of <code>s</code>: both strings use exactly the same letters, each one the same number of times, in any order. Otherwise return <code>false</code>.</p>`,
  clarify: [
    { q: "Which characters can appear?", a: "Only the lower-case letters 'a' to 'z', so an array of 26 counters covers every possible character." },
    { q: "Must the counts match, or only the set of letters?", a: "The counts. \"aab\" and \"abb\" use the same letters, but a appears twice in one and once in the other, so they are not anagrams." },
    { q: "Can the two strings have different lengths?", a: "Yes, and then the answer is false at once: an anagram uses exactly the same letters the same number of times, so the two lengths must be equal." },
    { q: "Is a string an anagram of itself?", a: "Yes. \"abc\" and \"abc\" give true; the order does not have to change." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code>, <code>t.length</code> ≤ 5·10⁴ · <code>s</code> and <code>t</code> contain only lower-case English letters</p>`,
  target: `<p>With n up to 5·10⁴, sorting (O(n log n)) and counting (O(n)) both pass easily. Searching the other string for every letter is O(n²), up to 2.5·10⁹ steps, which is too slow. Because the alphabet has a fixed size of 26, counting needs only O(1) extra space.</p>`,
  handExample: {
    input: "s = \"delhi\", t = \"hield\"",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>Both strings contain d, e, h, i and l exactly once each, so every count matches and <code>t</code> is an anagram of <code>s</code>.</p>`
  },
  six: {
    contract: "Return whether t uses exactly the same letters as s, with the same counts; the order does not matter.",
    constraints: "Lengths up to 5·10⁴ and only lower-case letters: aim for O(n), and a 26-slot array fits every letter.",
    example: "\"rail\", \"liar\" → true; \"aab\", \"abb\" → false.",
    brute: "Sort both strings and compare them: O(n log n) time and O(n) space for the two char arrays.",
    bottleneck: "Sorting puts the letters in order, but we only need how many of each letter there are; counting skips the ordering.",
    invariant: "count[c] = (copies of c in the part of s read so far) − (copies in the part of t read so far); all zero at the end exactly when the strings are anagrams. It breaks without the length check."
  },
  hints: {
    h1: `<p>Two strings are anagrams when they contain the same letters the same number of times. What would you need to record about each string to check that?</p>`,
    h2: `<p>There are only 26 possible letters. Keep one <code>int</code> per letter: add 1 for each letter of <code>s</code> and subtract 1 for each letter of <code>t</code>. What must every counter be at the end?</p>`,
    idea: `<p>Return <code>false</code> if the lengths differ. Otherwise walk both strings once with one index, doing <code>count[s.charAt(i) - 'a']++</code> and <code>count[t.charAt(i) - 'a']--</code>. The strings are anagrams exactly when every slot ends at 0.</p>`
  },
  steps: [
    { label: "Compare the lengths", html: `<p>If <code>s.length() != t.length()</code>, return <code>false</code>. Equal lengths also make it safe to read both strings with the same index.</p>` },
    { label: "Count with one array", html: `<p>Create <code>int[] count = new int[26]</code>. The letter <code>c</code> lives in slot <code>c - 'a'</code>, from 0 for <code>'a'</code> to 25 for <code>'z'</code>. For each index, increment the slot of <code>s.charAt(i)</code> and decrement the slot of <code>t.charAt(i)</code>.</p>` },
    { label: "Check every slot", html: `<p>Scan the 26 slots. A non-zero slot means that letter appears more often in one string than in the other, so return <code>false</code>; if all are zero, return <code>true</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After the loop has handled indices 0 to i − 1, <code>count[c]</code> equals the number of copies of letter c in <code>s[0..i)</code> minus the number in <code>t[0..i)</code>, for every letter c.</p>
<p><b>Initialisation.</b> Before the first step both prefixes are empty and every slot is 0.</p>
<p><b>Maintenance.</b> Step i adds 1 to the slot of <code>s[i]</code> and subtracts 1 from the slot of <code>t[i]</code>. That is exactly how the two prefix counts change when each prefix grows by one character (if <code>s[i] = t[i]</code>, the slot goes up and down and stays the same, which is also right).</p>
<p><b>Termination.</b> After n steps the prefixes are the whole strings, so <code>count[c]</code> is the difference between the full counts of c. The strings are anagrams exactly when the counts of all 26 letters agree, that is, when every slot is 0. When the lengths differ, the total number of letters differs, so the strings cannot be anagrams and the early <code>false</code> is correct.</p>`,
  complexity: `<p><b>Time:</b> <code>length()</code> reads a field, O(1). The loop runs n times; each iteration does two <code>charAt</code> calls and two array updates, all O(1), so the loop is O(n). The final check reads 26 slots, O(1). Total O(n).</p>
<p><b>Space:</b> one <code>int[26]</code>, about 120 bytes with its header, whatever n is: O(1). Sorting instead needs two <code>toCharArray</code> copies (O(n) space) and O(n log n) time. A <code>HashMap&lt;Character, Integer&gt;</code> also gives O(n) average time, but it boxes every key and count and uses tens of bytes per entry.</p>`,
  traceNote: `<p>Each row shows only the slots that are not zero. A slot is +1 when <code>s</code> is ahead on that letter and −1 when <code>t</code> is ahead. By the last row every slot is back at zero.</p>`,
  wrong: [
    {
      id: "w1", label: "Skipping the length check", defect: "edge-case",
      find: "        if (s.length() != t.length()) return false;          // different lengths can never match\n",
      replace: "",
      why: `<p>The loop runs over the length of <code>s</code> only. When <code>t</code> is longer, its extra letters are never counted, so "a" and "ab" look like anagrams. When <code>t</code> is shorter, <code>t.charAt(i)</code> throws. The invariant only covers the whole strings when their lengths are equal.</p>`,
      test: { a: ["a", "ab"], e: false }
    },
    {
      id: "w2", label: "Checking that each letter occurs, not how often", defect: "contract",
      code: "class Solution {\n    public boolean isAnagram(String s, String t) {\n        if (s.length() != t.length()) return false;\n        for (char c : s.toCharArray()) {\n            if (t.indexOf(c) < 0) return false;   // only asks whether c occurs in t at all\n        }\n        return true;\n    }\n}\n",
      why: `<p>This checks that every letter of <code>s</code> appears somewhere in <code>t</code>, but an anagram needs the same number of copies. "aab" and "abb" have the same length and the same set of letters, yet a appears twice in one and once in the other. It is also O(n²), because each <code>indexOf</code> can scan all of <code>t</code>.</p>`,
      test: { a: ["aab", "abb"], e: false }, stress: true
    },
    {
      id: "w3", label: "Comparing two count arrays with equals", defect: "collection-trap",
      code: "class Solution {\n    public boolean isAnagram(String s, String t) {\n        int[] countS = new int[26], countT = new int[26];\n        for (char c : s.toCharArray()) countS[c - 'a']++;\n        for (char c : t.toCharArray()) countT[c - 'a']++;\n        return countS.equals(countT);             // arrays inherit equals from Object\n    }\n}\n",
      why: `<p>Java arrays do not override <code>equals</code>, so <code>countS.equals(countT)</code> asks whether they are the same object, like <code>==</code>. Two separate arrays are never the same object, so this returns <code>false</code> for every input, even "a" and "a". Compare the contents with <code>Arrays.equals(countS, countT)</code>.</p>`,
      test: { a: ["a", "a"], e: true }
    },
    {
      id: "w4", label: "Comparing boxed counts with !=", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean isAnagram(String s, String t) {\n        if (s.length() != t.length()) return false;\n        Map<Character, Integer> countS = new HashMap<>(), countT = new HashMap<>();\n        for (char c : s.toCharArray()) countS.merge(c, 1, Integer::sum);\n        for (char c : t.toCharArray()) countT.merge(c, 1, Integer::sum);\n        for (char c : countS.keySet()) {\n            if (countS.get(c) != countT.get(c)) return false;   // compares Integer objects\n        }\n        return true;\n    }\n}\n",
      why: `<p><code>countS.get(c)</code> returns an <code>Integer</code>, and <code>!=</code> between two <code>Integer</code> objects compares references. <code>Integer.valueOf</code> reuses cached objects for −128 to 127, so every small test passes. From a count of 128 on, each map holds its own object, so equal counts look different. Use <code>equals</code>, or a primitive <code>int[]</code>.</p>`,
      test: { a: ["a".repeat(128), "a".repeat(128)], e: true }
    }
  ],
  variations: [
    `<p><b>Unicode input (the follow-up on LeetCode):</b> 26 slots no longer cover the alphabet. Count code points in a <code>HashMap&lt;Integer, Integer&gt;</code> fed by <code>s.codePoints()</code>, because a <code>char</code> is one UTF-16 unit and some characters need two.</p>`,
    `<p><b>Group Anagrams (LeetCode 49):</b> give each word a signature (its sorted letters, or its 26 counts joined into a string) and use it as the key of a <code>HashMap&lt;String, List&lt;String&gt;&gt;</code>.</p>`,
    `<p><b>Find All Anagrams in a String (LeetCode 438):</b> the same 26 counts, kept for a window of fixed length that adds one letter on the right and drops one on the left at each step.</p>`,
    `<p><b>Ransom Note (LeetCode 383):</b> the second string may have spare letters, so the test becomes "no slot is negative" instead of "every slot is zero".</p>`
  ],
  explain: `<p>"First I checked the alphabet: only lower-case letters, so there are just 26 possible characters. Two strings are anagrams when every letter appears the same number of times in both, so I count instead of sorting. If the lengths differ I return false straight away. Otherwise I keep an int array with 26 slots and walk both strings with one index, adding one for the letter in s and subtracting one for the letter in t. The invariant is that each slot holds the difference between the two counts for the prefixes read so far, so at the end every slot is zero exactly when the strings are anagrams. That's O(n) time and O(1) extra space, because the array doesn't grow with n. Sorting both strings also works, in O(n log n). I'd test different lengths, the same letters with different counts like a-a-b and a-b-b, and a single letter."</p>`,
  followups: [
    { q: "What changes if the strings can contain any Unicode characters?", a: "Count code points in a HashMap<Integer, Integer> using s.codePoints(), because characters outside the Basic Multilingual Plane take two chars. Time stays O(n) on average; space becomes O(number of distinct characters)." },
    { q: "Why does comparing two Integer counts with == pass small tests?", a: "Integer.valueOf caches the values −128 to 127, so small counts are the same object and == happens to be true. From 128 on, boxing creates separate objects and == compares references. Use equals, or keep the counts in an int[]." }
  ],
  insight: {
    trigger: "Two strings must contain the same characters with the same multiplicities, and the alphabet is small and fixed.",
    technique: "A fixed-size count array indexed by c − 'a': add for one string and subtract for the other.",
    invariant: "count[c] is the difference between the two strings' counts of c; all zero at the end means anagrams.",
    trap: "Checking only that each letter occurs, skipping the length check, or comparing arrays or boxed Integer counts by reference."
  },
  related: ["P0049", "P0438", "P0383"]
};
