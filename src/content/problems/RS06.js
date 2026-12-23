export default {
  id: "RS06",
  source: "Rail Saathi original",
  site: "original",
  title: "Longest Calm Stretch",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["sliding-window", "hashing"],
  module: "m09",

  statement: `<p>The display on platform 3 at Vadodara Junction logs every announcement it makes as one letter for the type of train: <code>R</code> for a Rajdhani, <code>S</code> for a Shatabdi, <code>L</code> for a local, and so on. Regular passengers say the platform feels calm while the announcements stick to a few train types. A run of consecutive announcements is <b>calm</b> when it mentions at most <code>k</code> different train types.</p>
<p><b>Input:</b> a string <code>announcements</code>, one upper-case letter per announcement in the order they were made, and an integer <code>k</code>.</p>
<p><b>Output:</b> the length of the longest calm run, that is, the largest number of consecutive announcements that together contain at most <code>k</code> distinct letters. When <code>k = 0</code> no announcement can be part of a calm run, so the answer is 0.</p>
<p><b>Method:</b> <code>public int longestCalmStretch(String announcements, int k)</code></p>
<p><b>Constraints:</b> 1 ≤ <code>announcements.length</code> ≤ 10⁵ · every character is an upper-case English letter from <code>'A'</code> to <code>'Z'</code> · 0 ≤ <code>k</code> ≤ 26</p>`,
  examples: [
    { input: "announcements = \"RSRRL\", k = 2", output: "4", explain: `<p>"RSRR" uses two types, R and S. The whole log has three types, and the only other run of four, "SRRL", also has three, so the answer is 4.</p>` },
    { input: "announcements = \"LLLL\", k = 1", output: "4", explain: `<p>Every announcement is for a local, so the whole log mentions one type and is calm.</p>` },
    { input: "announcements = \"RSL\", k = 0", output: "0", explain: `<p>With k = 0 not even one announcement is allowed, so the longest calm run is empty.</p>` }
  ],

  contract: `<p>Given a string of upper-case letters and an integer <code>k</code>, return the length of the longest substring (a run of consecutive characters) that contains at most <code>k</code> distinct letters. The answer is 0 when <code>k = 0</code> and the whole length when <code>k</code> is at least the number of distinct letters in the string.</p>`,
  clarify: [
    { q: "Does a calm run have to be consecutive?", a: "Yes. It is a run of consecutive announcements, a substring of the log, not any selection of them." },
    { q: "What if k is at least the number of types in the whole log?", a: "Then the whole log is calm, and the answer is its length." },
    { q: "What if k = 0?", a: "No non-empty run is calm, so the answer is 0." },
    { q: "Which characters can appear?", a: "Only 'A' to 'Z', so there are at most 26 types, and a 26-slot count array covers them." }
  ],
  constraints: `<p>1 ≤ <code>announcements.length</code> ≤ 10⁵ · upper-case letters only · 0 ≤ <code>k</code> ≤ 26</p>`,
  target: `<p>With n = 10⁵, trying every start and extending to the right is O(n²): when the whole log is calm that is about 5·10⁹ steps, far too slow. The target is O(n), roughly one pass over the log. Only 26 letters can appear, so any per-letter bookkeeping fits in O(1) extra space.</p>`,
  handExample: {
    input: "announcements = \"SSRLRR\", k = 2",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>"SSR" has two types and length 3. Adding the L makes three types, so a calm run must drop the S's. "RLRR" (positions 2 to 5) has two types, R and L, and length 4. Nothing longer is calm.</p>`
  },
  six: {
    contract: "Length of the longest run of consecutive letters with at most k distinct letters; 0 when k = 0.",
    constraints: "n ≤ 10⁵ and 26 letters: aim for O(n) with a 26-slot count array.",
    example: "\"RSRRL\", k = 2 → 4 (\"RSRR\").",
    brute: "For every start, extend to the right while the number of distinct letters stays at most k: O(n²) time, O(1) space.",
    bottleneck: "When the run from start i stops at j, the run from start i + 1 is calm at least up to j as well, yet the brute force rescans that part.",
    invariant: "[left, right] holds at most k distinct letters and left is the smallest start that allows it; distinct counts the letters whose count is positive. It breaks if distinct is lowered without checking that a count reached zero."
  },
  hints: {
    h1: `<p>If a run is calm, every shorter run inside it is calm too. So when the run ending at the newest announcement is too busy, which end should move?</p>`,
    h2: `<p>Keep a run <code>[left, right]</code>, a count for each letter inside it, and the number of letters whose count is not zero. When that number passes k, what do you do until it is back to k?</p>`,
    idea: `<p>This is a sliding window. Move <code>right</code> one step at a time and add its letter (<code>distinct</code> grows when a count goes from 0 to 1). While <code>distinct &gt; k</code>, remove the letter at <code>left</code> and move <code>left</code> on (<code>distinct</code> shrinks when a count goes from 1 to 0). After that the window is calm and as long as possible for this <code>right</code>, so record <code>right - left + 1</code>.</p>`
  },
  steps: [
    { label: "Count what is inside the window", html: `<p>Keep <code>int[] count = new int[26]</code> for the letters inside <code>[left, right]</code>, and <code>distinct</code>, the number of slots that are not zero.</p>` },
    { label: "Grow on the right", html: `<p>For each <code>right</code>, increment the count of its letter. If that count was 0 before, a new type has entered: <code>distinct++</code>.</p>` },
    { label: "Shrink on the left until calm", html: `<p>While <code>distinct &gt; k</code>, decrement the count of the letter at <code>left</code>; if it drops to 0, that type has left the window completely, so <code>distinct--</code>. Then <code>left++</code>. With <code>k = 0</code> the window shrinks to empty (<code>left = right + 1</code>).</p>` },
    { label: "Record the answer", html: `<p>Only after shrinking is the window calm, so update <code>best = Math.max(best, right - left + 1)</code> there. Return <code>best</code> after the loop.</p>` }
  ],
  correctness: `<p><b>Monotonicity.</b> If a run has at most k distinct letters, so does every run inside it. So for each end <code>r</code>, the calm runs ending at <code>r</code> are exactly those starting at or after some smallest start ℓ(r), and ℓ(r) never decreases as <code>r</code> grows: if <code>[ℓ, r]</code> is calm, then <code>[ℓ, r − 1]</code> is calm too, so ℓ(r) ≥ ℓ(r − 1).</p>
<p><b>Invariant.</b> After the step for <code>right = r</code>, <code>left = ℓ(r)</code>, and <code>count</code> and <code>distinct</code> describe exactly <code>[left, r]</code>.</p>
<p><b>Initialisation.</b> Before the first step the window is empty, all counts are 0 and <code>distinct = 0</code>.</p>
<p><b>Maintenance.</b> Adding the letter at <code>r</code> keeps the counts exact. Because ℓ(r) ≥ ℓ(r − 1) = <code>left</code>, it is safe to search for ℓ(r) by moving <code>left</code> forwards only. The <code>while</code> loop stops at the first start whose window has at most k distinct letters, which is ℓ(r). Each removal keeps the counts exact, and <code>distinct</code> drops exactly when a count reaches 0.</p>
<p><b>Termination.</b> The longest calm run ending at <code>r</code> has length <code>r − ℓ(r) + 1</code>, and <code>best</code> is the maximum of these over all <code>r</code>. Every run ends somewhere, so <code>best</code> is the answer.</p>`,
  complexity: `<p><b>Time:</b> <code>right</code> moves n times. <code>left</code> only moves forwards and never passes <code>right + 1</code>, so the <code>while</code> loop runs at most n times in total over the whole scan, even though one step can shrink a lot. Each step is O(1) work on an array. Total O(n), about 2·10⁵ steps for n = 10⁵.</p>
<p><b>Space:</b> O(1): 26 counters. A <code>HashMap&lt;Character, Integer&gt;</code> would work for any alphabet, at O(1) average per update but with boxing and more memory; for 26 letters the array is simpler and faster.</p>`,
  traceNote: `<p>Watch <code>left</code>: it moves only when a new type pushes <code>distinct</code> above k, and it never moves backwards. <code>best</code> is recorded after the shrink, so it only ever measures calm windows.</p>`,
  wrong: [
    {
      id: "w1", label: "Lowering distinct on every removal", defect: "invariant",
      find: "                if (--count[announcements.charAt(left) - 'A'] == 0) distinct--; // a type leaves completely",
      replace: "                count[announcements.charAt(left) - 'A']--;\n                distinct--;                                                     // even if the type is still inside",
      why: `<p><code>distinct</code> must count the types still inside the window. Removing one of two A's leaves an A behind, so the number of types has not changed. Here it drops anyway, the window looks calm while it is not, and it grows too long: "AABB" with k = 1 gives 3 ("ABB").</p>`,
      test: { a: ["AABB", 1], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Recording the length before shrinking", defect: "update-order",
      find: "            while (distinct > k) {                                              // too busy: shrink from the left\n                if (--count[announcements.charAt(left) - 'A'] == 0) distinct--; // a type leaves completely\n                left++;\n            }\n            best = Math.max(best, right - left + 1);                            // [left, right] is calm here",
      replace: "            best = Math.max(best, right - left + 1);                            // measured too early\n            while (distinct > k) {\n                if (--count[announcements.charAt(left) - 'A'] == 0) distinct--;\n                left++;\n            }",
      why: `<p>Right after a new letter enters, the window may hold k + 1 types. Measuring it at that moment counts a run that is not calm: "AB" with k = 1 records 2. The length may only be recorded once the shrink has restored the invariant.</p>`,
      test: { a: ["AB", 1], e: 1 }
    },
    {
      id: "w3", label: "Never letting the window become empty", defect: "edge-case",
      find: "            while (distinct > k) {                                              // too busy: shrink from the left",
      replace: "            while (distinct > k && left < right) {                              // keeps at least one letter",
      why: `<p>The guard <code>left &lt; right</code> looks safe, but with k = 0 even a single announcement is too many, and the window has to become empty. The guard stops the shrink at one letter, so "A" with k = 0 gives 1 instead of 0.</p>`,
      test: { a: ["A", 0], e: 0 }
    },
    {
      id: "w4", label: "Restarting from every start", defect: "too-slow",
      code: "class Solution {\n    public int longestCalmStretch(String announcements, int k) {\n        int n = announcements.length(), best = 0;\n        for (int start = 0; start < n; start++) {\n            boolean[] seen = new boolean[26];\n            int distinct = 0;\n            for (int end = start; end < n; end++) {\n                int c = announcements.charAt(end) - 'A';\n                if (!seen[c]) { seen[c] = true; distinct++; }\n                if (distinct > k) break;\n                best = Math.max(best, end - start + 1);\n            }\n        }\n        return best;\n    }\n}\n",
      why: `<p>This is correct, but when the log is calm for long stretches every start walks to the end again. With 10⁵ announcements of one type that is about 5·10⁹ steps. The window version reuses the work: when <code>right</code> moves, the part from <code>left</code> on is already known to be calm.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Exactly k distinct types:</b> count the runs with at most k types and subtract those with at most k − 1 (LeetCode 992, Subarrays with K Different Integers, uses this trick for counting).</p>`,
    `<p><b>k = 2 with fruit baskets:</b> Fruit Into Baskets (LeetCode 904) is this problem with k fixed at 2 and an array of tree types instead of letters.</p>`,
    `<p><b>Any characters, not just 'A' to 'Z':</b> replace the array by a <code>HashMap&lt;Character, Integer&gt;</code> and remove a key when its count reaches 0, so <code>map.size()</code> is the number of distinct types.</p>`,
    `<p><b>A stream of announcements:</b> the same window works online, one announcement at a time, with O(window) memory if old letters must be read back from a queue.</p>`
  ],
  explain: `<p>"I noticed that if a run of announcements is calm, every shorter run inside it is calm too, so for each end there's a smallest start that works, and that start only moves forwards as the end moves. That's a sliding window. I keep a count for each of the 26 letters inside the window and the number of letters with a non-zero count. For each new announcement I add its letter, and if its count went from zero to one, distinct goes up. While distinct is more than k I remove the letter at the left end, lowering distinct only when that letter's count reaches zero, and move left on. Then the window is the longest calm run ending here, so I record its length. Each announcement enters once and leaves at most once, so it's O(n) time and O(1) space for the counts. I'd test k equal to zero, k larger than the number of types, and A-A-B-B with k equal to one, where removing one A must not lower distinct."</p>`,
  followups: [
    { q: "What changes if you must count the calm runs instead of finding the longest?", a: "For each right, every start from left to right gives a calm run, so add right − left + 1 at each step. The total can reach about n²/2 = 5·10⁹, so use a long." },
    { q: "What if the letters could be any Unicode characters?", a: "Use a HashMap<Integer, Integer> keyed by code point and remove keys whose count reaches zero, so the map size is the number of distinct types. Time stays O(n) on average." }
  ],
  insight: {
    trigger: "The longest run of consecutive items with at most k distinct values (or another limit that only gets worse as the run grows).",
    technique: "A sliding window with a count array and a distinct counter; grow on the right, shrink on the left while the limit is broken.",
    invariant: "[left, right] has at most k distinct values and left is the smallest start that allows it; distinct changes only when a count moves between 0 and 1.",
    trap: "Lowering distinct on every removal, recording the length before shrinking, and k = 0."
  },
  related: ["P0003", "P0424", "P0904", "P0992"]
};
