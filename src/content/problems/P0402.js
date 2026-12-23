export default {
  id: "P0402",
  source: "LeetCode 402",
  site: "leetcode",
  num: 402,
  title: "Remove K Digits",
  url: "https://leetcode.com/problems/remove-k-digits/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["monotonic-stack", "greedy"],
  module: "m09",

  contract: `<p><code>num</code> is a non-negative integer written as a string of digits, with no leading zeros (unless it is the number 0 itself). Remove exactly <code>k</code> of its digits, keeping the others in their original order, so that the number that is left is as small as possible. Return that number as a string without leading zeros; if no digit is left, or only zeros, return <code>"0"</code>.</p>`,
  clarify: [
    { q: "Do the remaining digits keep their order?", a: "Yes. You choose which k digits to delete; the rest cannot be rearranged." },
    { q: "What if the result starts with zeros?", a: "Strip them: \"0200\" is returned as \"200\". If only zeros remain, or nothing at all, return \"0\"." },
    { q: "Can k equal the length of num?", a: "Yes. Then every digit is removed and the answer is \"0\"." },
    { q: "Can I convert num to a long?", a: "No: num can have 10⁵ digits. Work with the characters." }
  ],
  constraints: `<p>1 ≤ <code>k</code> ≤ <code>num.length</code> ≤ 10⁵ · <code>num</code> contains only digits · <code>num</code> has no leading zeros, except when it is <code>"0"</code></p>`,
  target: `<p>With n = 10⁵, trying every set of k positions is hopeless, and so is O(n·k): removing one digit at a time with a fresh scan from the front costs up to about 4·10⁹ steps when k = n/2. The target is O(n) or O(n log n), which means each digit may only be looked at a constant (or logarithmic) number of times.</p>`,
  handExample: {
    input: "num = \"4205\", k = 2",
    answer: "5",
    accept: ["5"],
    explain: `<p>Scan from the left. The 2 is smaller than the 4 before it, so remove the 4. The 0 is smaller than the 2 before it, so remove the 2. Both removals are used, so the 5 is kept. What is left is "05", the number 5.</p>`
  },
  six: {
    contract: "Delete exactly k digits, keep the order of the rest, and return the smallest result without leading zeros (\"0\" if nothing is left).",
    constraints: "n ≤ 10⁵ digits: no conversion to long and no O(n·k); aim for O(n).",
    example: "\"7352169\", k = 3 → \"2169\"; \"30200\", k = 1 → \"200\".",
    brute: "Try every set of k positions to delete: C(n, k) candidates, exponential. A smarter brute force removes one digit at a time (the first digit bigger than the next) and rescans: O(n·k).",
    bottleneck: "Every rescan starts again from the front, although the digits before the last removal are already in non-decreasing order.",
    invariant: "While removals remain, the kept digits form a non-decreasing stack: a new digit pops every bigger digit on top. It breaks with if instead of while, and when removals are left over at the end."
  },
  hints: {
    h1: `<p>Every candidate has the same number of digits, so the smallest is the one with the smaller digit at the first position where two candidates differ. Which digits are worth removing first?</p>`,
    h2: `<p>A digit followed by a smaller digit should go: removing it moves the smaller digit one place to the left. Scan from the left and keep the digits you have decided to keep on a stack. What should happen when the new digit is smaller than the top of the stack?</p>`,
    idea: `<p>For each digit: while removals remain and the top of the stack is bigger than the digit, pop the top and use one removal; then push the digit. If removals are still left after the scan, no pop was ever blocked, so the stack is non-decreasing and the leftovers come off the end. Strip leading zeros, and return "0" if nothing is left.</p>`
  },
  steps: [
    { label: "Keep a stack of chosen digits", html: `<p>Use a <code>StringBuilder</code> as the stack: <code>charAt(length() - 1)</code> is the top, <code>append</code> pushes, and <code>setLength(length() - 1)</code> pops. Give it capacity <code>num.length()</code> so it never grows.</p>` },
    { label: "Pop bigger digits while removals remain", html: `<p>For each digit <code>d</code>: <code>while (k &gt; 0 &amp;&amp; stack not empty &amp;&amp; top &gt; d)</code>, pop and decrement <code>k</code>. Then push <code>d</code>. It must be a <code>while</code>: one small digit can make several kept digits worth removing.</p>` },
    { label: "Spend leftover removals at the end", html: `<p>When the scan ends with <code>k &gt; 0</code>, the stack is non-decreasing, so its largest digits are at the end: <code>stack.setLength(stack.length() - k)</code>. This is the case for an input like "12345".</p>` },
    { label: "Strip leading zeros", html: `<p>Move a <code>start</code> index past the zeros at the front. If it reaches the end, return <code>"0"</code>; otherwise return <code>stack.substring(start)</code>.</p>` }
  ],
  correctness: `<p><b>Compare digit strings.</b> Every candidate keeps exactly n − k digits, so before leading zeros are stripped all candidates have the same length, and the smaller number is the one with the smaller digit at the first position where they differ. Stripping zeros at the end does not change which value is smallest.</p>
<p><b>The first peak can always be removed.</b> Let i be the first index with <code>num[i] &gt; num[i + 1]</code> (if there is none, the digits are non-decreasing and i is the last index). Take any optimal set of k removals that keeps position i, and change it so that i is removed instead of one other position j:</p>
<ul><li>If some removed position lies before i, let j be the last one. Between j and i everything is kept, so the change replaces the kept run <code>num[j+1..i]</code> by <code>num[j..i−1]</code>, one place to the left. Because <code>num[0..i]</code> is non-decreasing, each position gets a digit that is no larger, so the result is not larger.</li>
<li>Otherwise every removed position lies after i; let j be the first of them. Nothing before j was removed, so the old result has <code>num[i]</code> at position i, while the new one has <code>num[i + 1]</code> there (kept, or brought back when j = i + 1). Everything before i is unchanged and <code>num[i + 1] &lt; num[i]</code>, so the new result is smaller.</li></ul>
<p>Either way there is an optimal answer that removes the first peak. The other k − 1 removals must then be an optimal choice for the string without that digit, so by induction the best k removals are made one first peak at a time.</p>
<p><b>The stack removes exactly the first peaks.</b> Invariant: the current string is the stack followed by the unread digits, and while <code>k &gt; 0</code> the stack is non-decreasing (each push came after popping every bigger digit on top). When removals remain and the new digit is smaller than the top, the top is the first peak of the current string (nothing earlier in the non-decreasing stack is a peak), so popping it is the next greedy removal. Once <code>k</code> reaches 0 no more removals are due, and the remaining digits are copied as they are. If the scan ends with <code>k &gt; 0</code>, the current string is the non-decreasing stack, whose first peak is always its last digit, so removing the last <code>k</code> digits finishes the greedy removals.</p>`,
  complexity: `<p><b>Time:</b> each of the n digits is pushed once and popped at most once, so all the pops together cost O(n), even though one digit can cause many pops (an amortised argument: the total number of pops is at most the number of pushes). <code>append</code>, <code>charAt</code> and <code>setLength</code> are O(1) here because the capacity is fixed at n. Stripping zeros and the final <code>substring</code> are O(n). Total O(n).</p>
<p><b>Space:</b> O(n) for the stack and the answer. Stripping zeros with <code>deleteCharAt(0)</code> in a loop would shift every remaining character each time, O(n²) for a long run of zeros; moving a start index keeps it O(n).</p>`,
  traceNote: `<p>In the row for i = 1, the 0 pops the 1, so <code>removed</code> becomes 1. After that the digits only go up, so nothing more is popped, and the end row spends the two remaining removals on the last digits, cutting "0234" to "02" and bringing <code>removed</code> to k = 3. The leading zero is stripped when the answer is built, which gives "2".</p>`,
  wrong: [
    {
      id: "w1", label: "Forgetting the removals left after the scan", defect: "edge-case",
      find: "        stack.setLength(stack.length() - k);                      // removals left over: drop the last (largest) digits\n",
      replace: "",
      why: `<p>When the digits never go down, no pop ever happens and all k removals are still unused when the scan ends. The method then returns the whole number: "12" with k = 1 stays "12". The stack is non-decreasing, so the unused removals belong at its end.</p>`,
      test: { a: ["12", 1], e: "1" }, stress: true
    },
    {
      id: "w2", label: "Keeping the leading zeros", defect: "contract",
      find: "        int start = 0;\n        while (start < stack.length() && stack.charAt(start) == '0') start++;   // no leading zeros\n        return start == stack.length() ? \"0\" : stack.substring(start);",
      replace: "        return stack.length() == 0 ? \"0\" : stack.toString();",
      why: `<p>Removing a leading digit can bring a zero to the front: "102" with k = 1 leaves "02". The digits are right, but the contract asks for the number without leading zeros, which is "2" (and "0" when only zeros are left).</p>`,
      test: { a: ["102", 1], e: "2" }
    },
    {
      id: "w3", label: "if instead of while when popping", defect: "invariant",
      find: "            while (k > 0 && stack.length() > 0 && stack.charAt(stack.length() - 1) > d) {",
      replace: "            if (k > 0 && stack.length() > 0 && stack.charAt(stack.length() - 1) > d) {",
      why: `<p>With <code>if</code>, a new digit pops at most one bigger digit, so the stack can keep a bigger digit below a smaller one while removals remain, and the invariant breaks. In "120" with k = 2, the 0 pops only the 2, leaving "10"; the last removal is then spent on the end, giving "1" instead of "0".</p>`,
      test: { a: ["120", 2], e: "0" }
    },
    {
      id: "w4", label: "Removing one digit at a time with a fresh scan", defect: "too-slow",
      code: "class Solution {\n    public String removeKdigits(String num, int k) {\n        StringBuilder digits = new StringBuilder(num);\n        for (int round = 0; round < k; round++) {\n            int i = 0;                                    // restarts from the front every time\n            while (i + 1 < digits.length() && digits.charAt(i) <= digits.charAt(i + 1)) i++;\n            digits.deleteCharAt(i);                       // the first digit bigger than its neighbour, or the last\n        }\n        int start = 0;\n        while (start < digits.length() && digits.charAt(start) == '0') start++;\n        return start == digits.length() ? \"0\" : digits.substring(start);\n    }\n}\n",
      why: `<p>This makes the same greedy choice and gives the right answers, but each removal rescans from the front. On 10⁵ increasing digits with k = 5·10⁴ there is never a peak, so every round walks to the end: about 4·10⁹ comparisons. The stack remembers that the digits before the last removal are already in order, so no digit is looked at twice.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Remove Duplicate Letters (LeetCode 316) and Smallest Subsequence of Distinct Characters (LeetCode 1081):</b> the same increasing stack, but a letter may be popped only if it appears again later, and each letter is kept exactly once.</p>`,
    `<p><b>The largest number instead of the smallest:</b> keep a non-increasing stack, popping while the top is smaller than the new digit.</p>`,
    `<p><b>Daily Temperatures (LeetCode 739, in M11):</b> the same push-and-pop loop, used to answer "what is the next bigger element?" for every index instead of building one result.</p>`,
    `<p><b>Create Maximum Number (LeetCode 321):</b> choose the best digits of a given count from each of two arrays with this stack, then merge the two results greedily.</p>`
  ],
  explain: `<p>"Every candidate keeps n minus k digits, so they all have the same length, and the smallest is the one with the smaller digit at the first place they differ. So a digit followed by a smaller digit is worth removing: the smaller digit moves into a more significant place. I scan from the left and keep the digits I've decided to keep on a stack, stored in a StringBuilder. For each new digit, while I still have removals and the top of the stack is bigger, I pop it and use one removal; then I push the new digit. The invariant is that, while I still have removals, the stack is non-decreasing. So if removals are left over at the end, the biggest digits are at the end of the stack, and I cut them off there. Then I strip leading zeros and return zero if nothing is left. Each digit is pushed and popped at most once, so it's O(n) time and O(n) space, where rescanning for every removal would be O(n times k). I'd test an increasing number, a result with leading zeros, and k equal to the length."</p>`,
  followups: [
    { q: "Why does it have to be a while loop, not an if?", a: "One small digit can make several kept digits worth removing. In \"120\" with k = 2 the 0 must pop the 2 and then the 1; with if only the 2 goes, and the last removal is wasted on the end." },
    { q: "How do you know the greedy choice is safe?", a: "By an exchange argument: an optimal set of removals that keeps the first digit bigger than its right neighbour can be changed to remove that digit instead without making the result larger. So the best k removals can be made one first peak at a time, and the stack does exactly that." }
  ],
  insight: {
    trigger: "Remove k elements, or keep a subsequence of fixed length, so that the result is lexicographically smallest or largest.",
    technique: "A monotonic stack: pop while the top is worse than the new element and removals remain; spend leftover removals at the end.",
    invariant: "While removals remain the stack is non-decreasing, and each pop removes the first digit that is bigger than its right neighbour.",
    trap: "Leftover removals when the digits only go up, leading zeros, an empty result that must be \"0\", and if instead of while."
  },
  related: ["P0316", "P1081", "P0739", "P0084"]
};
