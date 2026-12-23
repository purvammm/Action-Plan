export default {
  id: "P0438",
  source: "LeetCode 438",
  site: "leetcode",
  num: 438,
  title: "Find All Anagrams in a String",
  url: "https://leetcode.com/problems/find-all-anagrams-in-a-string/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["sliding-window", "hashing"],
  module: "m06",
  seenInGuide: true,

  contract: `<p>You get two strings <code>s</code> and <code>p</code> of lower-case English letters. Return every start index i such that the substring of <code>s</code> of length |p| starting at i is an anagram of <code>p</code>: it uses the same letters the same number of times, in any order. The indices may be returned in any order.</p>`,
  clarify: [
    { q: "What exactly counts as an anagram?", a: "The same letters with the same counts. \"abb\" is not an anagram of \"aab\", even though both use only a and b." },
    { q: "Can matching windows overlap?", a: "Yes. Every start index is checked on its own: in \"aaaa\" with p = \"aa\" the answer is [0, 1, 2]." },
    { q: "What if p is longer than s?", a: "No window of that length fits, so the answer is an empty list. Make sure the code does not read past the end of s in that case." },
    { q: "Which characters can appear?", a: "Only the 26 lower-case letters, so an int[26] count array replaces a HashMap." },
    { q: "Does the order of the output matter?", a: "No; any order is accepted. Scanning from left to right produces increasing order anyway." }
  ],
  constraints: `<p>1 ≤ |s|, |p| ≤ 3·10⁴ · both strings contain only lower-case English letters</p>`,
  target: `<p>Recounting every window is O(n·m): about 2.25·10⁸ letter updates when |p| is half of |s|, and far slower with a <code>HashMap&lt;Character, Integer&gt;</code>. Sliding a fixed window changes two counts per step, so the whole scan is O(26·n) ≈ 8·10⁵ steps with a 26-entry comparison at each one.</p>`,
  handExample: {
    input: "s = \"bcab\", p = \"ab\"",
    answer: "[2]",
    accept: ["[2]", "2"],
    explain: `<p>The windows of length 2 are "bc", "ca" and "ab". Only "ab", which starts at index 2, has one a and one b.</p>`
  },
  six: {
    contract: "All start indices of length-|p| windows of s that are anagrams of p (equal letter counts), in any order.",
    constraints: "|s|, |p| ≤ 3·10⁴ and letters a–z: O(26·n) with two count arrays.",
    example: "s = \"bcab\", p = \"ab\" → [2].",
    brute: "For every start, count (or sort) the window and compare with p: O(n·m) with counting, O(n·m log m) with sorting.",
    bottleneck: "Neighbouring windows share m − 1 letters. Moving the window by one changes only two counts: the letter that enters and the letter that leaves.",
    invariant: "window holds the letter counts of exactly the last m letters read. It breaks if the leaving letter is removed one step late or early, because the window then has the wrong length."
  },
  hints: {
    h1: `<p>Two windows that start one position apart share almost all of their letters. What actually changes between them?</p>`,
    h2: `<p>Keep <code>need[26]</code> for the letters of <code>p</code> and <code>window[26]</code> for the current window of length m. When the window moves one step right, which two entries of <code>window</code> change, and when is the window an anagram?</p>`,
    idea: `<p>For <code>right</code> from 0 to n − 1: add <code>s[right]</code>; if <code>right ≥ m</code>, remove <code>s[right − m]</code>; once <code>right ≥ m − 1</code>, compare <code>window</code> with <code>need</code> using <code>Arrays.equals</code> and record <code>right − m + 1</code> when they match.</p>`
  },
  steps: [
    { label: "Count the pattern", html: `<p>Fill <code>need[c − 'a']</code> with the count of each letter of <code>p</code>. Two strings of the same length are anagrams exactly when their count arrays are equal.</p>` },
    { label: "Let a letter enter", html: `<p>For each <code>right</code>, increment <code>window[s.charAt(right) − 'a']</code>.</p>` },
    { label: "Let a letter leave", html: `<p>Once <code>right ≥ m</code>, the window would hold m + 1 letters, so decrement the count of <code>s.charAt(right − m)</code>. The window is now exactly <code>s[right − m + 1..right]</code>.</p>` },
    { label: "Compare and record the start", html: `<p>When <code>right ≥ m − 1</code> the window is full. If <code>Arrays.equals(window, need)</code>, add its start, <code>right − m + 1</code>. If p is longer than s the window is never full, and the result stays empty without a special case.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After the step for <code>right</code>, <code>window[c]</code> is the number of times letter c occurs in <code>s[max(0, right − m + 1)..right]</code>.</p>
<p><b>Initialisation.</b> Before the first step the counts are all zero and the range is empty.</p>
<p><b>Maintenance.</b> The step adds <code>s[right]</code>. If <code>right ≥ m</code>, the previous range was <code>s[right − m..right − 1]</code>, of length m, and removing <code>s[right − m]</code> leaves <code>s[right − m + 1..right]</code>. If <code>right &lt; m</code>, nothing leaves and the range is <code>s[0..right]</code>. Either way the invariant holds for the new <code>right</code>.</p>
<p><b>Recording.</b> When <code>right ≥ m − 1</code> the range has exactly m letters and starts at <code>right − m + 1</code>. It is an anagram of <code>p</code> exactly when the two count arrays are equal. Each possible start i from 0 to n − m is examined once, at <code>right = i + m − 1</code>, so every anagram window is reported once and nothing else is reported.</p>`,
  complexity: `<p><b>Time:</b> counting <code>p</code> costs O(m). The scan makes n steps, each with two array updates and one <code>Arrays.equals</code> over 26 ints: O(26·n), which is O(n). <code>ArrayList.add</code> is O(1) amortised.</p>
<p><b>Space:</b> two <code>int[26]</code> arrays, O(1), plus the output list of up to n − m + 1 boxed <code>Integer</code>s.</p>`,
  traceNote: `<p>Each row is one step of the right edge. Until <code>right</code> reaches m − 1 the window is still filling up and no comparison is made; after that one letter enters and one leaves at every step, so the window always has exactly m letters.</p>`,
  wrong: [
    {
      id: "w1", label: "Removing the leaving letter one step late", defect: "off-by-one",
      find: "if (right >= m) window[s.charAt(right - m) - 'a']--;      // s[right - m] leaves",
      replace: "if (right > m) window[s.charAt(right - m) - 'a']--;",
      why: `<p>With <code>&gt;</code> nothing leaves at <code>right == m</code>, so the window holds m + 1 letters and can never equal <code>need</code>. From then on the wrong letter leaves at every step, and the first letter of <code>s</code> stays in the counts for good.</p>`,
      test: { a: ["ba", "a"], e: [1] }, stress: true
    },
    {
      id: "w2", label: "Recording where the window ends", defect: "off-by-one",
      find: "starts.add(right - m + 1);", replace: "starts.add(right);",
      why: `<p>The contract asks for start indices. <code>right</code> is the last index of the window; the window starts m − 1 positions earlier. With a one-letter pattern the two agree, which hides the bug.</p>`,
      test: { a: ["ab", "ab"], e: [0] }
    },
    {
      id: "w3", label: "Recounting every window with a HashMap", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<Integer> findAnagrams(String s, String p) {\n        Map<Character, Integer> need = new HashMap<>();\n        for (char c : p.toCharArray()) need.merge(c, 1, Integer::sum);\n        List<Integer> starts = new ArrayList<>();\n        int m = p.length();\n        for (int i = 0; i + m <= s.length(); i++) {\n            Map<Character, Integer> window = new HashMap<>();\n            for (int j = i; j < i + m; j++) window.merge(s.charAt(j), 1, Integer::sum);\n            if (window.equals(need)) starts.add(i);\n        }\n        return starts;\n    }\n}\n",
      why: `<p>Correct, but each window is rebuilt from scratch: (n − m + 1) · m map updates, about 2.25·10⁸ when |p| is half of |s|. Each <code>merge</code> also boxes the character and hashes it, which costs many times an array increment. Sliding the window replaces m updates per window with two.</p>`,
      perf: 1
    },
    {
      id: "w4", label: "Filling the first window without checking the lengths", defect: "edge-case",
      code: "import java.util.*;\n\nclass Solution {\n    public List<Integer> findAnagrams(String s, String p) {\n        List<Integer> starts = new ArrayList<>();\n        int n = s.length(), m = p.length();\n        int[] need = new int[26], window = new int[26];\n        for (int i = 0; i < m; i++) {\n            need[p.charAt(i) - 'a']++;\n            window[s.charAt(i) - 'a']++;          // reads s[i] for every i < m\n        }\n        if (Arrays.equals(window, need)) starts.add(0);\n        for (int i = m; i < n; i++) {\n            window[s.charAt(i) - 'a']++;\n            window[s.charAt(i - m) - 'a']--;\n            if (Arrays.equals(window, need)) starts.add(i - m + 1);\n        }\n        return starts;\n    }\n}\n",
      why: `<p>Building the first window in the same loop as <code>need</code> reads <code>s.charAt(i)</code> for every i &lt; |p|. When p is longer than s that index does not exist and the call throws. Either return early when |p| &gt; |s|, or use one loop that lets the window fill up as in the reference.</p>`,
      test: { a: ["a", "ab"], e: [] }
    }
  ],
  variations: [
    `<p><b>Permutation in String (LeetCode 567):</b> the same window, returning <code>true</code> at the first match.</p>`,
    `<p><b>An O(1) check per step:</b> keep <code>matches</code>, the number of letters whose counts agree in <code>window</code> and <code>need</code>. An entering or leaving letter can change it by at most one, and the window is an anagram when <code>matches == 26</code>.</p>`,
    `<p><b>Maximum Average Subarray I (LeetCode 643):</b> a fixed window of numbers with a running sum in place of the counts.</p>`,
    `<p><b>Group Anagrams (LeetCode 49):</b> the same letter-count signature, used as a HashMap key instead of being compared in a window.</p>`
  ],
  explain: `<p>"First I noticed that every window has the same length, the length of p, so this is a fixed-size window. An anagram means equal letter counts, and the strings only have lower-case letters, so two arrays of 26 counts are enough. Neighbouring windows share all but two letters: when the window moves right by one, one letter enters and one leaves. So I move a right edge along s, add the entering letter, remove the letter m positions back once the window is full, and compare the two arrays. If they match, the window starts at right minus m plus one. Each step is constant work plus a 26-entry comparison, so it's O(26 n) time and O(1) extra space besides the output. I'd test p longer than s, a one-letter pattern, overlapping matches like aaaa with aa, and a window whose letters are right but whose counts are not."</p>`,
  followups: [
    { q: "Can you make each step O(1) instead of O(26)?", a: "Keep a counter of how many of the 26 letters have equal counts in the window and in p. An entering or leaving letter c can only change whether c matches, so update the counter in O(1) and record the start when it reaches 26." },
    { q: "What if the strings could contain any Unicode characters?", a: "A 26-entry array no longer fits. Use a HashMap keyed by code point (or an int[65536] indexed by char), and keep the matches counter; the window logic does not change." }
  ],
  insight: {
    trigger: "Every window has the same length and the question is about letter counts.",
    technique: "A fixed-size sliding window with count arrays: one letter enters and one leaves per step.",
    invariant: "The window holds the counts of exactly the last m letters read.",
    trap: "Removing the leaving letter one step late, recording the end index instead of the start, and reading s before checking that p fits."
  },
  related: ["P0567", "P0049", "P0643", "P0076"]
};
