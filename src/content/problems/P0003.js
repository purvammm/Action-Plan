export default {
  id: "P0003",
  source: "LeetCode 3",
  site: "leetcode",
  num: 3,
  title: "Longest Substring Without Repeating Characters",
  url: "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["sliding-window", "hashing"],
  module: "m06",
  seenInGuide: true,

  contract: `<p>You get a string <code>s</code>, possibly empty, made of English letters, digits, symbols and spaces. Return the length of the longest <b>substring</b> (a contiguous run of characters) in which no character occurs twice.</p>`,
  clarify: [
    { q: "Substring or subsequence?", a: "Substring: the characters must be next to each other. In \"abcb\", \"abc\" counts, but picking a, c and the second b does not." },
    { q: "Which characters can appear, and does case matter?", a: "Letters, digits, symbols and spaces, all ASCII. 'A' and 'a' are different characters, and a space is a character like any other." },
    { q: "What should the empty string return?", a: "0." },
    { q: "Do I return the substring or its length?", a: "Only the length." }
  ],
  constraints: `<p>0 ≤ <code>s.length</code> ≤ 5·10⁴ · <code>s</code> consists of English letters, digits, symbols and spaces</p>`,
  target: `<p>Checking every substring from scratch is O(n³), far too slow for n = 5·10⁴. Extending from every start with a set stops at the first repeat, and a repeat-free run has at most 128 ASCII characters, so even that is about 6·10⁶ steps; but it rereads characters, and the general tool is a variable window that touches each character at most twice: O(n).</p>`,
  handExample: {
    input: "s = \"abcadbe\"",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>"abc" is cut short by the second a. The longest run without a repeat is "cadbe", from index 2 to index 6. "abcad" would repeat a, and "adbe" is only 4 long.</p>`
  },
  six: {
    contract: "Length of the longest contiguous substring with no repeated character; s may be empty and holds ASCII letters, digits, symbols and spaces.",
    constraints: "n ≤ 5·10⁴: aim for O(n) with a 128-entry count array.",
    example: "\"abcadbe\" → 5 (\"cadbe\").",
    brute: "From every start, extend to the right with a set until a character repeats: O(n · 128) here, O(n³) if each substring is checked from scratch.",
    bottleneck: "Restarting from every start rereads the same characters. When a repeat appears, only the left edge has to move past the earlier copy; the right edge never goes back.",
    invariant: "After shrinking, s[left..right] has no repeated character. It breaks if you shrink only once (if instead of while) or let left move backwards."
  },
  hints: {
    h1: `<p>If <code>s[i..j]</code> has no repeated character, what do you know about <code>s[i + 1..j]</code>? Use that to avoid starting again from every position.</p>`,
    h2: `<p>Keep a window <code>s[left..right]</code> with no repeats and a count for each character in it. When <code>s[right]</code> enters and its count becomes 2, how far must <code>left</code> move?</p>`,
    idea: `<p>For each <code>right</code>: <code>count[s[right]]++</code>; while that count is above 1, decrement <code>count[s[left]]</code> and move <code>left</code> up; then <code>best = max(best, right − left + 1)</code>. Each character enters the window once and leaves it at most once.</p>`
  },
  steps: [
    { label: "Set up the window", html: `<p>Use <code>int[] count = new int[128]</code> for the characters in the window, with <code>left = 0</code> and <code>best = 0</code>. The window <code>s[left..right]</code> starts empty.</p>` },
    { label: "Expand", html: `<p>Move <code>right</code> forward and increment the count of <code>c = s.charAt(right)</code>.</p>` },
    { label: "Shrink until valid", html: `<p>The window was repeat-free before c entered, so c is the only character that can now occur twice. While <code>count[c] &gt; 1</code>, decrement the count of <code>s.charAt(left)</code> and move <code>left</code> up. Use <code>while</code>, not <code>if</code>: the earlier copy of c may be several positions in.</p>` },
    { label: "Record the answer", html: `<p>The window is now the longest repeat-free window that ends at <code>right</code>, so <code>best = Math.max(best, right − left + 1)</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After the inner loop for <code>right</code>, <code>s[left..right]</code> has no repeated character, and every window <code>s[i..right]</code> with i &lt; <code>left</code> contains a repeat.</p>
<p><b>Initialisation.</b> Before the first step the window is empty, which has no repeat.</p>
<p><b>Maintenance.</b> Before <code>s[right]</code> enters, <code>s[left..right − 1]</code> is repeat-free, so afterwards only c = <code>s[right]</code> can occur twice. The inner loop removes characters from the left and stops at the first position where c occurs once, so the new window is repeat-free. Every start it skipped gives a window that still holds both copies of c, and every start before the old <code>left</code> gives a window that contains an earlier repeat, which <code>s[i..right]</code> also contains. So no longer valid window ends at <code>right</code>.</p>
<p><b>Termination.</b> <code>best</code> is the maximum, over all <code>right</code>, of the longest repeat-free window ending at <code>right</code>. Every substring ends somewhere, so this is the answer.</p>`,
  complexity: `<p><b>Time:</b> <code>right</code> moves n times. <code>left</code> only moves forward and never passes <code>right + 1</code>, so all the inner loops together run at most n times. One inner loop can be long, but the total is O(n) amortised.</p>
<p><b>Space:</b> one <code>int[128]</code>, O(1) for this fixed alphabet. A <code>HashSet&lt;Character&gt;</code> also works, but it boxes every character and costs a hash lookup per step.</p>`,
  traceNote: `<p>Each row is one step of the right edge, after shrinking. When a character repeats, <b>removed</b> shows everything up to and including its earlier copy, and <b>left</b> moves just past that copy. In the last row the earlier a is already outside the window, so nothing is removed: this is the case the jump version without <code>Math.max</code> gets wrong.</p>`,
  wrong: [
    {
      id: "w1", label: "Shrinking only once", defect: "invariant",
      find: "while (count[c] > 1) count[s.charAt(left++)]--;       // shrink until c is unique again",
      replace: "if (count[c] > 1) count[s.charAt(left++)]--;",
      why: `<p>One removal is enough only when the earlier copy of c is the first character of the window. Otherwise the window keeps a repeat, the invariant fails, and later steps measure windows that contain two copies of a character.</p>`,
      test: { a: ["abbc"], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Jumping to an old copy that is no longer in the window", defect: "invariant",
      code: "class Solution {\n    public int lengthOfLongestSubstring(String s) {\n        int[] last = new int[128];\n        java.util.Arrays.fill(last, -1);\n        int left = 0, best = 0;\n        for (int right = 0; right < s.length(); right++) {\n            char c = s.charAt(right);\n            if (last[c] != -1) left = last[c] + 1;      // may move left backwards\n            last[c] = right;\n            best = Math.max(best, right - left + 1);\n        }\n        return best;\n    }\n}\n",
      why: `<p>The jump version stores the last index of each character. If that copy lies before <code>left</code>, it is already outside the window, and jumping to it moves <code>left</code> backwards, bringing a repeat back into the window. The fix is <code>left = Math.max(left, last[c] + 1)</code>.</p>`,
      test: { a: ["abba"], e: 2 }
    },
    {
      id: "w3", label: "Counting only lower-case letters", defect: "constraint",
      code: "class Solution {\n    public int lengthOfLongestSubstring(String s) {\n        int[] count = new int[26];                       // assumes 'a' to 'z' only\n        int left = 0, best = 0;\n        for (int right = 0; right < s.length(); right++) {\n            int c = s.charAt(right) - 'a';\n            count[c]++;\n            while (count[c] > 1) count[s.charAt(left++) - 'a']--;\n            best = Math.max(best, right - left + 1);\n        }\n        return best;\n    }\n}\n",
      why: `<p>The constraints allow digits, symbols, spaces and upper-case letters. For a space, <code>' ' − 'a'</code> is −65, so the array access throws. Size the array for the real alphabet: 128 entries cover all of ASCII.</p>`,
      test: { a: ["a b"], e: 3 }
    }
  ],
  variations: [
    `<p><b>Jumping with a last-seen array:</b> store the last index of each character and set <code>left = Math.max(left, last[c] + 1)</code>. Still O(n), with no inner loop; the <code>max</code> is what stops <code>left</code> from moving backwards.</p>`,
    `<p><b>Longest Calm Stretch (RS06 in this course):</b> the same expand-then-shrink window with "at most k distinct values" as the condition, so the window needs a count of distinct values as well as the counts.</p>`,
    `<p><b>Maximum Erasure Value (LeetCode 1695):</b> the same window over an <code>int</code> array, maximising the window's sum instead of its length.</p>`,
    `<p><b>Longest Repeating Character Replacement (LeetCode 424):</b> another "longest valid window"; there the window is valid when its length minus its most frequent count is at most k.</p>`
  ],
  explain: `<p>"I checked the character set first: letters, digits, symbols and spaces, so ASCII, and a 128-entry count array is enough. I keep a window with no repeated character and extend it one character at a time on the right. If the new character now appears twice, it's the only repeat, so I move the left edge forward, removing characters, until its earlier copy is gone. Then the window is the longest valid one ending here, and I update the best length. The invariant is that after shrinking the window has no repeats. Both edges only move forward, so each character enters and leaves at most once: O(n) time and O(1) space for a fixed alphabet. I'd test the empty string, one character, all equal characters, a space inside the string, and abba, where a jump-based version can move the left edge backwards."</p>`,
  followups: [
    { q: "How would you make each step O(1), without the inner loop?", a: "Store the last index of every character. When s[right] was last seen at index j, set left = max(left, j + 1), so a copy that is already outside the window cannot pull left back. Then record right − left + 1." },
    { q: "What if s could contain any Unicode text?", a: "Characters beyond ASCII do not fit in int[128], and some take two chars in Java. Iterate over s.codePoints() and keep counts (or last positions) in a HashMap<Integer, Integer> keyed by code point." }
  ],
  insight: {
    trigger: "The longest contiguous stretch with a property that can only get worse as the stretch grows, here \"no repeats\".",
    technique: "A variable sliding window: expand on the right, shrink on the left until valid, then record.",
    invariant: "After shrinking, the window has no repeated character.",
    trap: "Shrinking once instead of until valid, letting left move backwards when jumping, and assuming only lower-case letters."
  },
  related: ["P0424", "P0076", "P0209", "P1695"]
};
