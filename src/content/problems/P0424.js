export default {
  id: "P0424",
  source: "LeetCode 424",
  site: "leetcode",
  num: 424,
  title: "Longest Repeating Character Replacement",
  url: "https://leetcode.com/problems/longest-repeating-character-replacement/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["sliding-window"],
  module: "m06",
  seenInGuide: true,

  contract: `<p>You get a string <code>s</code> of upper-case English letters and an integer <code>k</code>. You may change any letter of <code>s</code> into any other upper-case letter, at most k times in total. Return the length of the longest substring that can be turned into a single repeated letter this way.</p>`,
  clarify: [
    { q: "Must I use all k changes?", a: "No, at most k. If k is larger than needed, the whole string may qualify." },
    { q: "Which letter should a window become?", a: "Any letter is allowed, but the cheapest choice is always the window's most frequent letter, so a window needs length − (most frequent count) changes." },
    { q: "Can k be 0?", a: "Yes. Then the answer is the length of the longest run of equal letters." },
    { q: "Do I return the length or the string?", a: "Only the length of the longest such substring." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · <code>s</code> has only upper-case English letters · 0 ≤ k ≤ n</p>`,
  target: `<p>All windows is n(n + 1)/2 ≈ 5·10⁹ for n = 10⁵: too slow. A sliding window that does a 26-letter scan per move costs about 2n · 26 ≈ 5·10⁶ steps, and a running maximum brings it to O(n).</p>`,
  handExample: {
    input: "s = \"AABAB\", k = 1",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Change the B in "AABA" to get "AAAA", length 4. The whole string would need two changes, because it holds two Bs.</p>`
  },
  six: {
    contract: "Length of the longest substring that can become one repeated letter with at most k changes.",
    constraints: "n ≤ 10⁵, k ≤ n, letters A–Z: O(26·n) or O(n) with a sliding window.",
    example: "\"AABAB\", k = 1 → 4 (change the B in \"AABA\").",
    brute: "Every window with a running count of its letters: O(n²) windows, about 5·10⁹ for n = 10⁵.",
    bottleneck: "A window needs length − (most frequent count) changes. If a window needs too many, so does every longer window with the same end, so the start of the window only ever moves right.",
    invariant: "After shrinking, the window length minus its most frequent count is at most k. It breaks if the shrink test uses ≥ instead of >, or if the leaving letter's count is not decremented."
  },
  hints: {
    h1: `<p>For one fixed window, how many changes does it need to become a single letter? Which letter would you keep?</p>`,
    h2: `<p>A window <code>s[left..right]</code> is valid when <code>(right − left + 1) − maxCount ≤ k</code>, where <code>maxCount</code> is the count of its most frequent letter. Grow the window on the right; what should happen when it becomes invalid?</p>`,
    idea: `<p>Expand <code>right</code> and count its letter. While the window needs more than k changes, decrement the count of <code>s[left]</code> and move <code>left</code> up. Then record <code>right − left + 1</code>. Every index enters and leaves the window at most once.</p>`
  },
  steps: [
    { label: "Measure what a window costs", html: `<p>Keep the window's letter counts in <code>int[26]</code>. Turning the window into its most frequent letter needs <code>length − mostFrequent(count)</code> changes.</p>` },
    { label: "Expand", html: `<p>Move <code>right</code> forward and increment the count of <code>s.charAt(right)</code>.</p>` },
    { label: "Shrink until valid", html: `<p>While the window needs more than k changes, decrement the count of <code>s.charAt(left)</code> and move <code>left</code> up. The test is <code>&gt; k</code>: a window that needs exactly k changes is still valid.</p>` },
    { label: "Record the answer", html: `<p>The window is now the longest valid window ending at <code>right</code>, so update <code>best</code> with its length.</p>` }
  ],
  correctness: `<p><b>Monotone cost.</b> Adding a letter to a window raises its length by 1 and its most frequent count by at most 1, so the number of changes needed never decreases as a window grows. Hence if <code>s[i..right]</code> is invalid, so is every <code>s[i'..right]</code> with i' &lt; i.</p>
<p><b>Invariant.</b> After the inner loop for <code>right</code>, <code>s[left..right]</code> is valid and every window <code>s[i..right]</code> with i &lt; <code>left</code> is invalid.</p>
<p><b>Initialisation.</b> Before the first step the window is empty.</p>
<p><b>Maintenance.</b> Every start before the old <code>left</code> gave an invalid window ending at <code>right − 1</code>, and adding <code>s[right]</code> keeps it invalid. The inner loop moves <code>left</code> forward only while the window is invalid, and it must stop, because a one-letter window needs no change. So it stops at the first valid start, which gives the longest valid window ending at <code>right</code>.</p>
<p><b>Termination.</b> <code>best</code> is the maximum over all <code>right</code> of the longest valid window ending there, which is the answer.</p>`,
  complexity: `<p><b>Time:</b> <code>right</code> moves n times and <code>left</code> at most n times in total, because it never moves back. Each test of the loop condition calls <code>mostFrequent</code>, a 26-step scan, so the total is about 26 · 2n steps: O(n) for the fixed alphabet, roughly 5·10⁶ operations for n = 10⁵.</p>
<p><b>Space:</b> one <code>int[26]</code>, O(1).</p>`,
  traceNote: `<p>Each row is one step of the right edge, after shrinking. <b>changes needed</b> is the window's length minus its most frequent count, and it never exceeds k after a row. When the C arrives, two letters must leave before the window fits again.</p>`,
  wrong: [
    {
      id: "w1", label: "Shrinking a window that is still valid", defect: "off-by-one",
      find: "while (right - left + 1 - mostFrequent(count) > k) {               // needs too many changes",
      replace: "while (right - left + 1 - mostFrequent(count) >= k) {",
      why: `<p>A window that needs exactly k changes is allowed. With <code>&gt;=</code> the loop throws such windows away, so the answer comes out too small, and with k = 0 it even shrinks past <code>right</code> and reads beyond the window.</p>`,
      test: { a: ["AB", 1], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Moving left without removing its letter", defect: "state-leak",
      find: "                count[s.charAt(left) - 'A']--;                                 // shrink\n",
      replace: "",
      why: `<p>The counts must describe exactly the letters in the window. If <code>left</code> moves but the letter's count stays, the counts include letters that have left, the most frequent count is too high, and a window that needs more than k changes looks valid.</p>`,
      test: { a: ["AABA", 0], e: 2 }
    },
    {
      id: "w3", label: "Trying every window", defect: "too-slow",
      code: "class Solution {\n    public int characterReplacement(String s, int k) {\n        int best = 0;\n        for (int i = 0; i < s.length(); i++) {\n            int[] count = new int[26];\n            int max = 0;\n            for (int j = i; j < s.length(); j++) {\n                max = Math.max(max, ++count[s.charAt(j) - 'A']);\n                if (j - i + 1 - max <= k) best = Math.max(best, j - i + 1);\n            }\n        }\n        return best;\n    }\n}\n",
      why: `<p>Correct, but it looks at all n(n + 1)/2 windows, about 5·10⁹ for n = 10⁵. Breaking out of the inner loop at the first invalid window does not save it when every window is valid, as in a string of one repeated letter.</p>`,
      perf: 3
    }
  ],
  variations: [
    `<p><b>Max Consecutive Ones III (LeetCode 1004):</b> a 0/1 array where at most k zeros may be flipped. The window is valid while it holds at most k zeros, so one counter replaces the 26 counts.</p>`,
    `<p><b>The running maximum:</b> keep <code>maxCount</code> as the largest single-letter count seen so far and never decrease it, and shrink with <code>if</code> instead of <code>while</code>. The window then never shrinks below the best length found, and it only grows when a truly longer valid window exists, so each step is O(1).</p>`,
    `<p><b>Longest Substring Without Repeating Characters (LeetCode 3):</b> the same expand-then-shrink template, with "no count above 1" as the condition.</p>`,
    `<p><b>Return the substring:</b> remember <code>left</code> and <code>right</code> whenever <code>best</code> improves.</p>`
  ],
  explain: `<p>"I started with what one window costs: to make it a single letter I keep its most frequent letter and change the rest, so it needs the length minus the top count. A window is valid when that is at most k. Making a window longer can only raise its cost, so for each right end the valid starts form a range, and a sliding window works. I extend on the right, and while the window needs more than k changes, I drop the leftmost letter and decrement its count. Then the window is the longest valid one ending here, and I record its length. Both edges only move forward, so it's O(n) moves with a 26-letter scan for the top count: O(26 n) time and O(1) space. There's also a trick where the top count is a running maximum that never decreases, which makes each step O(1), and I can explain why it's still correct. I'd test k equal to zero, k equal to the length, a string of one letter, and a string where the best window is in the middle."</p>`,
  followups: [
    { q: "Can you avoid the 26-letter scan at every step?", a: "Keep maxCount as the largest count of one letter seen in any window so far, never decrease it, and shrink with if instead of while. The window length then never decreases; it grows only when some window has a letter count above the old maxCount, which gives a genuinely longer valid window. The final length is the answer, at O(1) per step." },
    { q: "What changes for a 0/1 array where you may flip k zeros?", a: "That is Max Consecutive Ones III. The window is valid while it contains at most k zeros, so a single counter of zeros replaces the letter counts; the rest of the template is the same." }
  ],
  insight: {
    trigger: "The longest substring that becomes uniform after at most k edits.",
    technique: "A variable sliding window whose cost is length minus the most frequent count.",
    invariant: "After shrinking, length − maxCount ≤ k.",
    trap: "Shrinking with ≥ instead of >, and moving left without decrementing the leaving letter's count."
  },
  related: ["P1004", "P0003", "P0076", "P0209"]
};
