export default {
  id: "P0767",
  source: "LeetCode 767",
  site: "leetcode",
  num: 767,
  title: "Reorganize String",
  url: "https://leetcode.com/problems/reorganize-string/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["heap", "greedy", "hashing"],
  module: "m12",

  contract: `<p>You get a string <code>s</code> of lowercase letters. Rearrange its letters (use each one exactly as often as it appears) so that no two neighbouring characters are equal, and return the result. Any arrangement with this property is accepted. If no such arrangement exists, return the empty string.</p>`,
  clarify: [
    { q: "Is one particular answer expected?", a: "No. Any rearrangement without two equal neighbours is correct, so the tests check the property, not a fixed string." },
    { q: "When is it impossible?", a: "Exactly when some letter appears more than (n + 1) / 2 times (integer division), that is, more than half the length rounded up. Otherwise an answer always exists." },
    { q: "Must the answer use the same letters as s?", a: "Yes, it is a permutation of s: same letters, same counts, only the order changes." },
    { q: "What about a single character?", a: "It has no neighbours, so it is already valid: return it." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 500 · <code>s</code> consists of lowercase English letters</p>`,
  target: `<p>With n ≤ 500, even an O(n²) method is fast, so the constraints do not force anything. Trying all arrangements is hopeless (500! orders), and backtracking can wander into dead ends. The aim is a greedy that never backtracks: a heap of at most 26 letters gives each step in O(log 26), so the whole method is O(n).</p>`,
  handExample: {
    input: "s = \"bbaaa\"",
    answer: "ababa",
    accept: ["ababa", "\"ababa\""],
    explain: `<p>There are three a's in five slots. That is exactly (5 + 1) / 2, so the a's must take slots 0, 2 and 4, and the two b's fill slots 1 and 3. "ababa" is the only valid answer here.</p>`
  },
  six: {
    contract: "Rearrange the letters of s so that no two neighbours are equal; return any such string, or \"\" if none exists.",
    constraints: "n ≤ 500, 26 letters: anything polynomial passes; a heap of at most 26 entries gives O(n log 26) = O(n).",
    example: "\"bbaaa\" → \"ababa\" (the three a's need slots 0, 2 and 4).",
    brute: "Place letters one by one, never repeating the previous one, and backtrack at a dead end: exponential in the worst case.",
    bottleneck: "Backtracking explores dead ends. A greedy rule needs no undo: always write the letters that have the most copies left, two different ones at a time.",
    invariant: "With m slots left, no letter has more than (m + 1) / 2 copies left, and the next letter written differs from the last one. The test for impossibility must use (n + 1) / 2, not n / 2."
  },
  hints: {
    h1: `<p>First decide when the task is impossible. Look at the letter with the most copies: how many slots can it occupy in a string of length n without two of its copies touching?</p>`,
    h2: `<p>If no letter has more than (n + 1) / 2 copies, a greedy works: always write the letters that have the most copies left. Keep <code>{letter, copies left}</code> pairs in a max-heap; there are at most 26 of them.</p>`,
    idea: `<p>In each round, poll the two letters with the most copies left (equal counts in alphabetical order), write both, take one copy off each, and offer back those that still have copies. When a single letter remains in the heap, it has exactly one copy: write it.</p>`
  },
  steps: [
    { label: "Count and test feasibility", html: `<p>Count the letters in an <code>int[26]</code>. If any count exceeds <code>(n + 1) / 2</code>, return <code>""</code> at once.</p>` },
    { label: "Load a max-heap of letters", html: `<p>Offer <code>new int[]{letter, copies}</code> for each letter present. The comparator puts more copies first and breaks equal counts by letter, which makes the order total, so the proof below does not depend on how <code>PriorityQueue</code> happens to arrange equal keys.</p>` },
    { label: "Write two different letters per round", html: `<p>While the heap holds at least two entries, poll <code>first</code> and <code>second</code>, append both, decrement both counts, and offer back each entry whose count is still positive. The two letters of a round are different because they are different heap entries.</p>` },
    { label: "Write the last letter", html: `<p>If one entry is left, it has exactly one copy (the correctness argument shows why); append it. Return the built string.</p>` }
  ],
  correctness: `<p><b>Impossible cases.</b> Split the n slots into the pairs {0, 1}, {2, 3}, …, which gives (n + 1) / 2 groups of neighbouring slots. A letter with more copies than that must put two copies in one group, which are neighbours. So returning "" is right exactly when the check fails.</p>
<p><b>Invariant A: no letter has more than ⌈m/2⌉ copies left, where m is the number of letters still to write.</b> It holds at the start by the check. A round takes one copy each from the two letters x and y with the most copies, so m drops by 2 and the bound by 1. x and y each lost a copy, so they still fit. Any other letter z has at most as many copies as y and x; if z had ⌈m/2⌉ or more, the three letters together would have at least 3⌈m/2⌉ &gt; m copies, which is impossible. So z has at most ⌈m/2⌉ − 1.</p>
<p><b>Invariant B: the top of the heap is never the letter just written.</b> A round writes x and then y. Afterwards both have one copy fewer, so y could beat x only if it had as many copies as x before the round. Equal counts are ordered by letter, and x was polled first, so x still comes before y. (If x has run out, y had at most one copy and has run out too.)</p>
<p><b>Conclusion.</b> Within a round the two letters differ, and by B the first letter of the next round differs from the last one written, so no two neighbours are equal. When one letter is left with k copies, m = k and A gives k ≤ ⌈k/2⌉, so k = 1, and by B it differs from the last letter written. Every copy is written once, so the result is a valid rearrangement.</p>`,
  complexity: `<p><b>Time.</b> Counting is O(n). The heap never holds more than 26 entries, so each <code>poll</code> and <code>offer</code> is O(log 26), a small constant. Every poll writes one letter, so there are n polls and at most n offers: O(n log 26), which is O(n). <code>StringBuilder.append</code> is amortised O(1).</p>
<p><b>Space.</b> O(1) besides the output: 26 counters and at most 26 heap entries of two ints each. The output takes O(n).</p>`,
  traceNote: `<p>Each row is one round. The two letters written in a round always differ, and after the round the letter on top of the heap is never the one just written. That is invariant B at work.</p>`,
  wrong: [
    {
      id: "w1", label: "Testing for impossibility with n / 2", defect: "off-by-one",
      find: "if (c > (n + 1) / 2) return \"\";",
      replace: "if (c > n / 2) return \"\";",
      why: `<p>A letter may fill every even slot, and an odd length has (n + 1) / 2 of them. With <code>n / 2</code>, the test rejects strings such as "aab", where the two a's fit into slots 0 and 2, and returns "" although "aba" is valid.</p>`,
      test: { a: ["aab"], e: "aba" }
    },
    {
      id: "w2", label: "Forgetting the last single letter", defect: "edge-case",
      find: "        if (!heap.isEmpty()) out.append((char) ('a' + heap.poll()[0]));   // exactly one copy is left\n",
      replace: "",
      why: `<p>The loop writes two letters per round, so for an odd number of letters one copy is still in the heap when the loop stops. Without the final append, the answer is one letter short, and for "a" it is the empty string, which the checker reads as "impossible".</p>`,
      test: { a: ["a"], e: "a" }
    },
    {
      id: "w3", label: "Round-robin through the alphabet", defect: "greedy",
      code: "class Solution {\n    public String reorganizeString(String s) {\n        int[] count = new int[26];\n        for (char c : s.toCharArray()) count[c - 'a']++;\n        StringBuilder out = new StringBuilder();\n        while (out.length() < s.length()) {              // one round: every letter left, once\n            for (int letter = 0; letter < 26; letter++) {\n                if (count[letter] > 0) { out.append((char) ('a' + letter)); count[letter]--; }\n            }\n        }\n        for (int i = 1; i < out.length(); i++) if (out.charAt(i) == out.charAt(i - 1)) return \"\";\n        return out.toString();\n    }\n}\n",
      why: `<p>Writing each remaining letter once per round, in a fixed order, ignores how many copies each letter still has. For "abb" the first round writes "ab", the second writes "b", and the result "abb" fails, so this version returns "" although "bab" is valid. The letter with the most copies left must be used first, which is what the heap provides.</p>`,
      test: { a: ["abb"], e: "bab" },
      stress: true
    }
  ],
  variations: [
    `<p><b>Task Scheduler (LeetCode 621):</b> the same "most copies left first" idea with a cooldown of n slots instead of 1, and idle slots allowed. Rounds have n + 1 slots instead of 2, and the question becomes how many slots you need.</p>`,
    `<p><b>Distant Barcodes (LeetCode 1054):</b> the same task on integers, with an answer guaranteed to exist. The heap works unchanged.</p>`,
    `<p><b>Even slots first, in O(n) without a heap:</b> write the most frequent letter at slots 0, 2, 4, …, then continue with the other letters at the next even slots and wrap round to 1, 3, 5, …. Because the most frequent letter fits in the even slots, no letter can end up next to itself.</p>`,
    `<p><b>Longest Happy String (LeetCode 1405):</b> up to two equal letters in a row are allowed and the counts are limits, not requirements. A max-heap of counts still decides, with the rule "skip the top letter if it would make three in a row".</p>`
  ],
  explain: `<p>"First I checked when it's impossible: if some letter has more than half the length rounded up, two copies must touch, so I return the empty string. Otherwise I use a greedy. I count the letters and put letter-count pairs in a max-heap, ordered by count and then alphabetically so the order is fixed. Each round I poll the two letters with the most copies left, write both, take one copy off each and push back the ones that still have copies. The invariant is that no letter has more than half the remaining slots, rounded up, and the next letter I write is never the last one written; the alphabetical tie-break is what guarantees the second part. When one letter is left it has a single copy, so I write it. The heap has at most 26 entries, so it's O(n) time and constant extra space besides the output. I'd test a single letter, aab, which needs the rounding up, and aaab, which is impossible."</p>`,
  followups: [
    { q: "Can you do it without a heap?", a: "Yes, in O(n): find the most frequent letter, write it at slots 0, 2, 4, …, then place every other letter at the next even slot, wrapping round to slot 1 when the even slots run out. The most frequent letter fits in the even slots, and every other letter has fewer copies, so no letter ends up next to itself." },
    { q: "What if equal letters must be at least k positions apart?", a: "Generalise the round: a letter that was just used waits in a FIFO queue for k − 1 steps before it may go back into the heap. At each step write the heap's top; if the heap is empty while letters are still waiting, the task is impossible. It costs O(n log 26)." }
  ],
  insight: {
    trigger: "Rearrange items so that no two equal ones are neighbours (or closer than some distance).",
    technique: "Count, test the most frequent item against (n + 1) / 2, then repeatedly write the items with the most copies left from a max-heap.",
    invariant: "With m slots left, no letter has more than ⌈m/2⌉ copies left, and the next letter written differs from the last one.",
    trap: "Testing count > n / 2 instead of (n + 1) / 2 rejects odd lengths that work, such as \"aab\"."
  },
  related: ["P0621", "P0347", "P1046"]
};
