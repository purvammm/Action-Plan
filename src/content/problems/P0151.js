export default {
  id: "P0151",
  source: "LeetCode 151",
  site: "leetcode",
  num: 151,
  title: "Reverse Words in a String",
  url: "https://leetcode.com/problems/reverse-words-in-a-string/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["strings"],
  module: "m09",

  contract: `<p>You get a string <code>s</code> of words separated by spaces. Return the words in reverse order, joined by exactly one space. A word is a maximal run of characters that are not spaces. The input may start or end with spaces and may have several spaces between two words; the output has no spaces at either end and exactly one between neighbouring words.</p>`,
  clarify: [
    { q: "What counts as a word?", a: "Any maximal run of non-space characters, letters and digits alike, such as \"4d5\". Each word keeps its own letters, in order and in the same case." },
    { q: "What happens to spaces at the ends, or to several spaces in a row?", a: "They disappear: the output has no leading or trailing space and exactly one space between words." },
    { q: "Can the string be empty or contain only spaces?", a: "No, it contains at least one word." },
    { q: "May I use split and the standard library?", a: "Yes. Be ready for the follow-up, though: on a mutable char array, do it in place with O(1) extra space." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 10⁴ · <code>s</code> contains English letters (upper and lower case), digits and spaces <code>' '</code> · <code>s</code> contains at least one word</p>`,
  target: `<p>With n ≤ 10⁴, an O(n) pass is instant, and even quadratic string building would pass; still, one <code>StringBuilder</code> gives O(n) for free. The difficulty is the spacing rules, not speed. The follow-up asks for O(1) extra space when the input is a mutable <code>char[]</code>.</p>`,
  handExample: {
    input: "s = \"  Chennai  Mail runs  \"",
    answer: "runs Mail Chennai",
    accept: ["runs Mail Chennai"],
    explain: `<p>The words are "Chennai", "Mail" and "runs". The spaces at the ends and the double space in the middle disappear. Written from last to first with single spaces: "runs Mail Chennai".</p>`
  },
  six: {
    contract: "Return the words in reverse order with single spaces between them and none at the ends; a word is a maximal run of non-space characters.",
    constraints: "n ≤ 10⁴: O(n) with one StringBuilder; the spacing rules are the risk.",
    example: "\"  Mumbai   Pune  \" → \"Pune Mumbai\".",
    brute: "Scan the characters, collect each word into a list, then join the list backwards: O(n) time and O(n) space. Here the simple method is already optimal in time.",
    bottleneck: "Nothing in time. The traps are empty words produced by split and quadratic string building with +=.",
    invariant: "Every element of the words array is a real word, and out holds the words taken so far, last first, with spaces only between words. It breaks if split sees a leading space or a run of spaces."
  },
  hints: {
    h1: `<p>Separate the two jobs: first find the words, ignoring every space, then write them out in the order you want.</p>`,
    h2: `<p><code>String.split</code> returns an empty first element when the string starts with a separator, and splitting on a single space returns empty elements between two spaces. How can you make sure every element of the array is a real word?</p>`,
    idea: `<p><code>s.trim().split("\\\\s+")</code> gives exactly the words: trim removes the spaces at the ends, and the pattern <code>\\s+</code> treats a run of spaces as one separator. Append the words to one <code>StringBuilder</code> from the last to the first, with a space after every word except the last one written.</p>`
  },
  steps: [
    { label: "Trim the ends", html: `<p><code>s.trim()</code> removes the spaces at both ends. Without it, a leading space makes <code>split</code> return an empty first element, which would turn into an extra space in the output.</p>` },
    { label: "Split on runs of spaces", html: `<p><code>split("\\\\s+")</code> cuts at every run of one or more whitespace characters, so two spaces between words do not create an empty word. After trimming, every element of the array is a word.</p>` },
    { label: "Write the words backwards", html: `<p>Create one <code>StringBuilder</code> with capacity <code>s.length()</code>. For <code>i</code> from <code>words.length - 1</code> down to 0, append <code>words[i]</code>, then a space if <code>i &gt; 0</code>.</p>` },
    { label: "Return the result", html: `<p><code>out.toString()</code> is the answer: words in reverse order, one space between neighbours, nothing at the ends.</p>` }
  ],
  correctness: `<p><b>The array holds exactly the words.</b> After <code>trim()</code> the string starts and ends with a non-space character, because there is at least one word. Splitting it at every maximal run of spaces therefore produces no empty pieces: each piece lies between two runs of spaces, or between an end of the string and a run, and contains no space. Those pieces are exactly the words, in their original order.</p>
<p><b>Invariant.</b> After the iteration for index <code>i</code>, <code>out</code> is <code>words[last], …, words[i]</code> joined by single spaces, followed by one space when <code>i &gt; 0</code> (more words will follow).</p>
<p><b>Initialisation.</b> Before the first iteration <code>out</code> is empty and no word has been written.</p>
<p><b>Maintenance.</b> The iteration for <code>i</code> appends <code>words[i]</code> right after the trailing space left by the previous iteration (or at the start, for the first word), then a single space only if a word with a smaller index remains.</p>
<p><b>Termination.</b> After the iteration for <code>i = 0</code>, <code>out</code> is <code>words[last], …, words[0]</code> joined by single spaces with no trailing space, which is the required output.</p>`,
  complexity: `<p><b>Time:</b> <code>trim()</code> is O(n). <code>split</code> with a regular expression scans the string once and creates one <code>String</code> per word, O(n) characters in total. The loop appends each word once; with the capacity set to <code>s.length()</code> the builder never has to grow, so each <code>append</code> costs the length of the word. Total O(n). Building the result as <code>result = words[i] + " " + result</code> instead would copy the growing result every time, O(n²) in the worst case.</p>
<p><b>Space:</b> O(n) for the words array and the builder. The in-place version on a <code>char[]</code> needs only O(1) extra space.</p>`,
  traceNote: `<p>By the time the loop starts, <code>trim</code> and <code>split</code> have already removed every extra space, so the rows only show words. Watch the <code>out</code> column: a space follows a word only while more words remain.</p>`,
  wrong: [
    {
      id: "w1", label: "Splitting without trimming first", defect: "collection-trap",
      find: "        String[] words = s.trim().split(\"\\\\s+\");",
      replace: "        String[] words = s.split(\"\\\\s+\");",
      why: `<p>When the string starts with a separator, <code>split</code> puts an empty string first: <code>" a".split("\\\\s+")</code> is <code>["", "a"]</code>. Reversed, that empty word comes last, after a space, so the output ends with a space. (Trailing empty strings are dropped by <code>split</code>, which is why only leading spaces show the bug.)</p>`,
      test: { a: [" a"], e: "a" }
    },
    {
      id: "w2", label: "Splitting on a single space", defect: "edge-case",
      find: "        String[] words = s.trim().split(\"\\\\s+\");",
      replace: "        String[] words = s.trim().split(\" \");",
      why: `<p><code>split(" ")</code> cuts at every single space, so two spaces in a row leave an empty string between them: <code>"a  b".split(" ")</code> is <code>["a", "", "b"]</code>. The empty word is written with a space on each side, and the output keeps the double space.</p>`,
      test: { a: ["a  b"], e: "b a" }, stress: true
    },
    {
      id: "w3", label: "A hand-written scan that writes an empty last word", defect: "off-by-one",
      code: "class Solution {\n    public String reverseWords(String s) {\n        StringBuilder out = new StringBuilder();\n        int i = s.length() - 1;\n        while (i >= 0) {\n            while (i >= 0 && s.charAt(i) == ' ') i--;     // skip spaces\n            int end = i;\n            while (i >= 0 && s.charAt(i) != ' ') i--;     // find the start of the word\n            if (out.length() > 0) out.append(' ');\n            out.append(s, i + 1, end + 1);                 // may append an empty word\n        }\n        return out.toString();\n    }\n}\n",
      why: `<p>The scan from the right is a good idea, but after the last word it can find only spaces: the first inner loop runs <code>i</code> down to −1, and the body still writes a separator and the empty range <code>s[0..0)</code>. For " a" the output is "a ". The fix is to stop when the skip reaches the start (<code>if (i &lt; 0) break;</code>) before writing anything.</p>`,
      test: { a: [" a"], e: "a" }
    }
  ],
  variations: [
    `<p><b>In place on a <code>char[]</code> (the follow-up):</b> reverse the whole array, reverse each word back, then squeeze out extra spaces with a write index that copies characters forwards. Three linear passes and O(1) extra space. (LeetCode 186 is the in-place version on a <code>char[]</code> whose words are already separated by single spaces, so it skips the squeezing step; it is premium-only.)</p>`,
    `<p><b>Reverse Words in a String III (LeetCode 557):</b> keep the word order but reverse the letters inside each word, with two pointers per word.</p>`,
    `<p><b>Library only:</b> <code>Collections.reverse(Arrays.asList(words))</code> and then <code>String.join(" ", words)</code>. <code>Arrays.asList</code> is a view backed by the array, so reversing the list reverses the array itself.</p>`,
    `<p><b>Without regular expressions:</b> scan from the right, skip spaces, copy one word at a time into the builder, and stop as soon as the skip reaches the start. Useful when the interviewer asks what <code>split</code> does underneath.</p>`
  ],
  explain: `<p>"First I pinned down the spacing rules: a word is a run of non-space characters, and the output has single spaces and nothing at the ends, whatever the input had. In Java the clean way is to trim, split on one-or-more spaces, and write the words backwards. The trim matters, because split keeps an empty first element when the string starts with a space, and splitting on a single space would give empty words between double spaces. I append the words from last to first into one StringBuilder and add a space only between words. The invariant is that the array holds only real words, and out holds the words taken so far, last first, joined by single spaces. It's O(n) time and O(n) space. If they want O(1) extra space on a char array, I'd reverse the whole array, reverse each word back, and squeeze out the extra spaces with a write pointer. I'd test spaces at both ends, double spaces, and a single word."</p>`,
  followups: [
    { q: "How would you do it in place if s were a char array?", a: "Reverse the whole array, then reverse each word back in place, then compact the array: copy characters forwards with a write index and write exactly one space between words. Three linear passes, O(1) extra space." },
    { q: "Why does split keep a leading empty string but not trailing ones?", a: "split(regex) means split(regex, 0). A separator at the very start produces an empty first element, and the limit 0 removes trailing empty strings. That is why the leading spaces must be trimmed first." }
  ],
  insight: {
    trigger: "Reorder or clean up the words of a sentence with messy spacing.",
    technique: "trim(), split(\"\\\\s+\"), then append the words to one StringBuilder in the order you need.",
    invariant: "Every element of the array is a real word, and a separator is written only between two words.",
    trap: "split on a string with a leading space returns an empty first word, and split(\" \") returns empty words between double spaces."
  },
  related: ["P0557", "P0344"]
};
