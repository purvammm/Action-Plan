export default {
  id: "P0392",
  source: "LeetCode 392",
  site: "leetcode",
  num: 392,
  title: "Is Subsequence",
  url: "https://leetcode.com/problems/is-subsequence/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["two-pointers", "strings"],
  module: "m01",

  contract: `<p>You get two strings, <code>s</code> and <code>t</code>. Return <code>true</code> if <code>s</code> is a <b>subsequence</b> of <code>t</code>: deleting zero or more characters of <code>t</code>, without reordering the ones that remain, leaves exactly <code>s</code>. Gaps are allowed, the order is not negotiable, and each character of <code>t</code> can be matched at most once. The empty string is a subsequence of every string. Both strings contain lowercase English letters only.</p>`,
  clarify: [
    { q: "Must the characters of s sit next to each other in t?", a: "No. Gaps are allowed, but the order must be kept: \"ace\" is a subsequence of \"abcde\", and \"aec\" is not." },
    { q: "Is the empty string a subsequence?", a: "Yes, of every t, including the empty string." },
    { q: "Can one character of t match two characters of s?", a: "No. \"aa\" is not a subsequence of \"a\"." },
    { q: "Which characters can appear?", a: "Lowercase English letters only, so there are no case or Unicode questions to settle." }
  ],
  constraints: `<p>0 ≤ <code>s.length</code> ≤ 100 · 0 ≤ <code>t.length</code> ≤ 10⁴ · lowercase English letters only</p>`,
  target: `<p>One scan of <code>t</code> is at most 10⁴ steps, and the full table of prefix pairs is about 10⁶ cells, so both pass easily. The scan is the answer an interviewer expects: O(|s| + |t|) time and O(1) space. The official follow-up changes the picture: with a very large number of strings <code>s</code> checked against the same <code>t</code>, scanning <code>t</code> for each query is too slow, and you preprocess <code>t</code> once.</p>`,
  handExample: {
    input: "s = \"ant\", t = \"train\"",
    answer: "false",
    accept: ["false"],
    explain: `<p>The <code>a</code> matches at index 2 and the <code>n</code> at index 4. The only <code>t</code> in "train" is at index 0, before both of them, so the last letter of <code>s</code> has nothing left to match.</p>`
  },
  six: {
    contract: "True when deleting some characters of t, keeping the order of the rest, leaves exactly s; each character of t is used at most once; an empty s is always a subsequence.",
    constraints: "|s| ≤ 100 and |t| ≤ 10⁴, lowercase letters: one O(|s| + |t|) scan is plenty.",
    example: "s = \"ant\", t = \"train\" → false: a and n match, but the only t comes before them.",
    brute: "Try every subset of t's positions (2^|t| of them), or fill a table of prefix pairs in O(|s|·|t|) time and space.",
    bottleneck: "Matching each character of s at its earliest possible position in t is always safe, so one forward scan replaces the search.",
    invariant: "s[0..i) is matched inside t[0..j) at the earliest possible positions, and j moves past every character it reads. It breaks if j stays put after a match."
  },
  hints: {
    h1: `<p>Read both strings from the left. When <code>s[i]</code> equals <code>t[j]</code>, is there ever a reason to skip this <code>t[j]</code> and wait for a later copy of the same letter?</p>`,
    h2: `<p>Keep two indices: <code>i</code> is the next letter of <code>s</code> to match and <code>j</code> the next letter of <code>t</code> to read. The invariant: <code>s[0..i)</code> is matched at the earliest possible positions inside <code>t[0..j)</code>.</p>`,
    idea: `<p>Scan <code>t</code> once. Whenever <code>t[j]</code> equals <code>s[i]</code>, advance <code>i</code>. Advance <code>j</code> in every step. <code>s</code> is a subsequence exactly when <code>i</code> reaches <code>s.length()</code>.</p>`
  },
  steps: [
    { label: "Put a read head on each string", html: `<p><code>i</code> points at the next letter of <code>s</code> that still needs a match; <code>j</code> points at the next letter of <code>t</code> to read. Both start at 0.</p>` },
    { label: "Match greedily", html: `<p>While both heads are inside their strings, compare <code>s.charAt(i)</code> with <code>t.charAt(j)</code>. On a match, advance <code>i</code>: this letter of <code>s</code> is now matched at the earliest possible place.</p>` },
    { label: "Consume t[j] every time", html: `<p>Advance <code>j</code> in every step, match or not. A character of <code>t</code> that was just matched is used up, so it cannot match a second letter of <code>s</code>.</p>` },
    { label: "Decide", html: `<p>The loop stops when either string runs out. Return <code>i == s.length()</code>: leftover letters of <code>t</code> are fine, leftover letters of <code>s</code> are not. The loop condition already handles an empty <code>s</code> or <code>t</code>.</p>` }
  ],
  correctness: `<p><b>Greedy stays ahead.</b> Suppose <code>s</code> is a subsequence of <code>t</code> through some positions <code>p<sub>0</sub> &lt; p<sub>1</sub> &lt; … &lt; p<sub>n−1</sub></code>. Let <code>g<sub>k</sub></code> be the position where the scan matches <code>s[k]</code>. The scan matches <code>s[0]</code> at its first occurrence, so <code>g<sub>0</sub> ≤ p<sub>0</sub></code>. If <code>g<sub>k</sub> ≤ p<sub>k</sub></code>, then <code>p<sub>k+1</sub></code> is a position after <code>g<sub>k</sub></code> holding <code>s[k + 1]</code>, so the scan, which takes the first such position, matches it at some <code>g<sub>k+1</sub> ≤ p<sub>k+1</sub></code>. By induction the scan matches every letter of <code>s</code>, and returns <code>true</code>.</p>
<p><b>No false positives.</b> If the scan reaches <code>i = s.length()</code>, the positions <code>g<sub>0</sub> &lt; g<sub>1</sub> &lt; …</code> are distinct, because <code>j</code> moves past each one, and increasing, and they spell <code>s</code>. So <code>s</code> really is a subsequence.</p>
<p><b>Termination.</b> <code>j</code> grows by one in every iteration, so the loop runs at most <code>t.length()</code> times.</p>`,
  complexity: `<p><b>Time.</b> Every iteration increments <code>j</code>, so there are at most |t| iterations, and the loop also stops as soon as <code>i</code> reaches |s|. Each iteration does two <code>charAt</code> calls and one comparison. <code>String.charAt</code> is O(1) because it reads the string's backing array. Total O(|t|), at most 10⁴ steps.</p>
<p><b>Space.</b> Two <code>int</code> indices, O(1). No substring is created. The table-based brute force needs (|s| + 1)(|t| + 1) booleans, about 10⁶ here.</p>`,
  traceNote: `<p>The <code>j</code> column goes up by one in every row, match or not. The <code>i</code> column moves only after a row with a match. After the last row <code>i</code> becomes 4, the length of "rail", so the loop stops and the method returns <code>true</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Moving j only on a mismatch", defect: "invariant",
      find: "            if (match) i++;                          // take the earliest match for s[i]\n            j++;                                     // t[j] is used up either way\n",
      replace: "            if (match) i++;                          // j stays on the matched letter...\n            else j++;                                // ...so it can be matched again\n",
      why: `<p>A matched character of <code>t</code> must be used up. Here <code>j</code> stays on it after a match, so the next letter of <code>s</code> is compared with the same character of <code>t</code>. On <code>s = "aa"</code>, <code>t = "a"</code> both letters of <code>s</code> match the single <code>a</code>, and the method returns <code>true</code>. The invariant "each character of t is used at most once" is broken.</p>`,
      test: { a: ["aa", "a"], e: false }, stress: true
    },
    {
      id: "w2", label: "Checking which letters occur, not their order", defect: "contract",
      code: "class Solution {\n    public boolean isSubsequence(String s, String t) {\n        for (char c : s.toCharArray())\n            if (t.indexOf(c) < 0) return false;      // only asks whether c occurs somewhere in t\n        return true;\n    }\n}\n",
      why: `<p>This checks that every letter of <code>s</code> appears somewhere in <code>t</code>, which is a different question. It ignores the order and also lets one character of <code>t</code> serve many letters of <code>s</code>. On <code>s = "ba"</code>, <code>t = "ab"</code> both letters occur, so it returns <code>true</code>, but the <code>a</code> of <code>s</code> would have to come after the <code>b</code>. Restating the contract with a small example of your own catches this before any code is written.</p>`,
      test: { a: ["ba", "ab"], e: false }
    },
    {
      id: "w3", label: "A loop that forgets s can run out first", defect: "off-by-one",
      find: "        while (i < s.length() && j < t.length()) {\n",
      replace: "        while (j < t.length()) {                     // forgets that s can run out first\n",
      why: `<p>When all of <code>s</code> has been matched but <code>t</code> still has letters, the next iteration calls <code>s.charAt(i)</code> with <code>i == s.length()</code> and throws <code>StringIndexOutOfBoundsException</code>. On <code>s = "a"</code>, <code>t = "ab"</code> the <code>a</code> matches at index 0; in the next iteration, with <code>j = 1</code>, the call <code>s.charAt(1)</code> throws. Tracing the last iteration of a loop, as you would aloud in an interview, finds this.</p>`,
      test: { a: ["a", "ab"], e: true }
    }
  ],
  variations: [
    `<p><b>Many strings s against one t (the official follow-up).</b> For each letter, store the sorted list of its positions in <code>t</code>. For each character of <code>s</code>, binary search for the first position after the previous match. That is O(|t|) preprocessing and O(|s| log |t|) per query. Number of Matching Subsequences (LeetCode 792) asks exactly this for a list of words.</p>`,
    `<p><b>Longest Common Subsequence (LeetCode 1143).</b> When the goal is the longest string that is a subsequence of both inputs, there is no greedy choice to make, and you need the table that this problem's brute force builds.</p>`,
    `<p><b>Append Characters to String to Make Subsequence (LeetCode 2486).</b> The same greedy scan; the answer is the number of letters of the pattern that are still unmatched when the text runs out.</p>`,
    `<p><b>Counting occurrences instead of testing one.</b> Counting how many different ways one string appears in another as a subsequence (Distinct Subsequences, LeetCode 115) needs a DP table, because every match can be taken or skipped.</p>`
  ],
  explain: `<p>"Let me restate it: I return true if I can delete some characters of t, keeping the order, and get exactly s. Each character of t can be used once, and an empty s is always true. My example is s equals 'ant' and t equals 'train': a and n match, but the only t comes first, so the answer is false. A brute force would try every subset of t's positions, which is exponential. But taking the earliest match for each letter of s is always safe, because matching earlier leaves more of t for the rest. So I use two pointers: i on s and j on t. On a match I advance i, and I always advance j, so a matched character is used up. At the end I return whether i reached the length of s. The invariant is that the first i letters of s are matched at the earliest possible positions inside the first j letters of t. That's O(length of t) time and O(1) space. I'd test an empty s, an empty t, the same letters in the wrong order, and 'aa' against 'a'. If I had to check many s against one t, I'd precompute the positions of each letter and binary search."</p>`,
  followups: [
    { q: "What if you had to check a billion different s against the same t?", a: "Preprocess t once: for each letter keep the sorted list of its positions. For each character of s, binary search for the first position greater than the previous match. That is O(|t|) preprocessing and O(|s| log |t|) per query instead of O(|t|)." },
    { q: "Why is it safe to take the first match instead of saving that letter of t for later?", a: "Any valid matching can be changed to use the earliest match: an earlier position leaves at least as much of t for the remaining letters, so nothing later breaks. That is the exchange argument behind \"greedy stays ahead\"." }
  ],
  insight: {
    trigger: "Check whether one sequence appears inside another in order, with gaps allowed.",
    technique: "Two pointers: advance the pattern pointer on a match, and the text pointer in every step.",
    invariant: "s[0..i) is matched at the earliest possible positions inside t[0..j).",
    trap: "Leaving j in place after a match lets one character of t be used twice."
  },
  related: ["P1143", "P0344", "P0027"]
};
