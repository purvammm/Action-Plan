export default {
  id: "P0007",
  source: "LeetCode 7",
  site: "leetcode",
  num: 7,
  title: "Reverse Integer",
  url: "https://leetcode.com/problems/reverse-integer/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["java"],
  module: "m02",

  contract: `<p>You get a 32-bit signed integer <code>x</code>. Return the integer whose decimal digits are the digits of <code>x</code> in reverse order, with the same sign. If that reversed value lies outside the 32-bit signed range, from −2³¹ to 2³¹ − 1, return 0. The official statement adds a condition: assume the machine cannot store 64-bit integers, so the overflow has to be detected without a <code>long</code>.</p>`,
  clarify: [
    { q: "What happens to trailing zeros?", a: "They become leading zeros and disappear: 5600 reverses to 65." },
    { q: "Does the sign stay?", a: "Yes. −907 reverses to −709." },
    { q: "What if the reversed number does not fit in an int?", a: "Return 0. For example, 1563847412 reverses to 2147483651, which is above 2³¹ − 1 = 2147483647." },
    { q: "May I compute in a long and check at the end?", a: "The statement asks you to assume 64-bit integers are unavailable. A long makes the check trivial, so interviewers usually want to see the check done in int arithmetic." }
  ],
  constraints: `<p>−2³¹ ≤ <code>x</code> ≤ 2³¹ − 1</p>`,
  target: `<p>An int has at most 10 decimal digits, so any digit-by-digit method takes at most 10 steps: time is not the issue. The difficulty is correctness at the edges of the range. The reversal of a 10-digit number can be as large as 9 646 324 351, more than four times 2³¹ − 1, and Java's <code>int</code> arithmetic wraps around silently instead of failing.</p>`,
  handExample: {
    input: "x = -3040",
    answer: "-403",
    accept: ["-403", "−403"],
    explain: `<p>The digits 3, 0, 4, 0 in reverse order are 0, 4, 0, 3. The leading zero disappears, and the minus sign stays, so the answer is −403.</p>`
  },
  six: {
    contract: "Return x with its decimal digits reversed and its sign kept; return 0 if the result leaves the int range; no 64-bit arithmetic.",
    constraints: "x is any int, so at most 10 digits: time is trivial, and overflow is the danger.",
    example: "−3040 → −403; 1563847412 → 0, because 2147483651 > 2³¹ − 1.",
    brute: "Reverse the decimal string, parse it as a long and check the range: correct, but it relies on 64-bit arithmetic.",
    bottleneck: "Nothing is slow. The risk is that rev * 10 + digit wraps around silently, so the check must come before the multiplication: rev > Integer.MAX_VALUE / 10 or rev < Integer.MIN_VALUE / 10.",
    invariant: "rev holds the removed digits in reverse order, with x's sign, and always fits in an int. It breaks if the overflow test runs after the multiplication."
  },
  hints: {
    h1: `<p>Take digits off the end of <code>x</code> one at a time. Which two operators give you the last digit and the rest of the number, and what do they do with a negative <code>x</code> in Java?</p>`,
    h2: `<p>Build the answer as <code>rev = rev * 10 + digit</code>. Before each step, ask whether <code>rev * 10</code> could leave the int range: compare <code>rev</code> with <code>Integer.MAX_VALUE / 10</code> and <code>Integer.MIN_VALUE / 10</code>.</p>`,
    idea: `<p>Loop while <code>x != 0</code>: <code>digit = x % 10</code> (it carries the sign of <code>x</code>), then <code>x /= 10</code>. If <code>rev &gt; Integer.MAX_VALUE / 10</code> or <code>rev &lt; Integer.MIN_VALUE / 10</code>, return 0; otherwise set <code>rev = rev * 10 + digit</code>.</p>`
  },
  steps: [
    { label: "Peel off the last digit", html: `<p><code>digit = x % 10</code> and <code>x /= 10</code>. Java's <code>/</code> rounds towards zero and <code>%</code> keeps the sign of the dividend, so for a negative <code>x</code> the digit is negative: <code>−907 % 10</code> is −7 and <code>−907 / 10</code> is −90. The sign travels with every digit, and no special case is needed.</p>` },
    { label: "Guard before you grow", html: `<p>If <code>rev &gt; Integer.MAX_VALUE / 10</code> (that is, above 214748364) or <code>rev &lt; Integer.MIN_VALUE / 10</code> (below −214748364), then <code>rev * 10</code> would overflow, so the reversed number cannot fit: return 0.</p>` },
    { label: "Append the digit", html: `<p>Otherwise <code>rev = rev * 10 + digit</code> is safe. Equality with 214748364 can only happen when this is the tenth and last digit, which is the leading digit of x, at most 2 in size, so the sum stays in range.</p>` },
    { label: "Loop while x is not zero", html: `<p>Write the condition as <code>x != 0</code>, not <code>x &gt; 0</code>, so negative numbers run through the same loop. When <code>x</code> reaches 0, every digit has been moved and <code>rev</code> is the answer.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After k iterations, <code>rev</code> is the number formed by the last k digits of the original <code>x</code> in reverse order, with the sign of <code>x</code>, and it fits in an int; <code>x</code> is the original value with those k digits removed.</p>
<p><b>Initialisation.</b> With k = 0, <code>rev = 0</code> and <code>x</code> is unchanged.</p>
<p><b>Maintenance.</b> Java guarantees <code>x == (x / 10) * 10 + x % 10</code>, with the remainder carrying the sign of <code>x</code> and lying in −9..9, so <code>digit</code> is the next digit with the right sign. If the guard fires, then <code>|rev| ≥ 214748365</code> and a digit is still to come, so the true result has absolute value at least 2147483650, which is out of range for either sign: returning 0 is correct. If the guard passes, <code>rev * 10</code> lies within ±2147483640. Reaching exactly ±214748364 means nine digits have been moved, so the digit being added is the leading digit of a ten-digit int, which is 1 or 2 in size; the sum stays within the range. So the update never overflows, and the invariant holds for k + 1.</p>
<p><b>Termination.</b> Each step divides <code>|x|</code> by 10, so after at most 10 steps <code>x</code> is 0. Then <code>rev</code> holds all the digits reversed, and by the invariant it fits in an int. The method returns 0 exactly when the true reversal is out of range, as the contract requires.</p>`,
  complexity: `<p><b>Time.</b> One iteration per decimal digit, at most 10 for an int: O(log₁₀ |x|), which is O(1) for a fixed-width type. Each iteration does one <code>%</code>, one <code>/</code>, two comparisons and one multiply-add.</p>
<p><b>Space.</b> Two <code>int</code> variables, O(1). No <code>String</code>, no <code>long</code>. The string-based brute force allocates a <code>StringBuilder</code> and a <code>String</code> of up to 11 characters and parses a <code>long</code>.</p>`,
  traceNote: `<p>The digits come off the right end of <code>x</code>: 2, 1, 4, 7, and so on, while <code>rev</code> grows to 214748365 after nine of them. In the last row the guard sees that <code>rev</code> is above 214748364, so <code>rev * 10</code> would pass 2³¹ − 1. The method returns 0 before the multiplication happens.</p>`,
  wrong: [
    {
      id: "w1", label: "Checking for overflow after it happened", defect: "overflow",
      find: "            if (rev > Integer.MAX_VALUE / 10 || rev < Integer.MIN_VALUE / 10) return 0;\n            rev = rev * 10 + digit;                  // safe: the last digit added is at most 2 in size\n",
      replace: "            rev = rev * 10 + digit;                  // may already have wrapped around\n            if (rev > Integer.MAX_VALUE || rev < Integer.MIN_VALUE) return 0;   // never true for an int\n",
      why: `<p>An <code>int</code> can never be greater than <code>Integer.MAX_VALUE</code>, so this test is dead code. When <code>rev * 10 + digit</code> passes 2³¹ − 1, Java does not throw; the value wraps around to a negative number, and the method returns garbage. For 1563847412 the last step computes 2147483651, which wraps to a large negative number instead of giving 0. The check has to be made <i>before</i> the multiplication, using <code>Integer.MAX_VALUE / 10</code>. (<code>Math.multiplyExact</code> and <code>Math.addExact</code> would also catch the overflow, by throwing.)</p>`,
      test: { a: [1563847412], e: 0 }, stress: true
    },
    {
      id: "w2", label: "A loop that only runs for positive numbers", defect: "edge-case",
      find: "        while (x != 0) {\n",
      replace: "        while (x > 0) {                              // a negative x never enters the loop\n",
      why: `<p>With <code>x &gt; 0</code> as the loop condition, a negative input skips the loop and the method returns 0. On <code>x = −1</code> the answer should be −1. Java's <code>%</code> and <code>/</code> already handle negative numbers correctly here, so the only change needed is <code>x != 0</code>. "Negatives" is on the edge-case checklist for inputs like this.</p>`,
      test: { a: [-1], e: -1 }
    },
    {
      id: "w3", label: "Using Math.floorMod for the digit", defect: "modulo",
      find: "            int digit = x % 10;                      // same sign as x: -123 % 10 == -3\n",
      replace: "            int digit = Math.floorMod(x, 10);        // always 0..9, even for a negative x\n",
      why: `<p><code>Math.floorMod</code> is the right tool when you need a remainder in 0..9, for example for an array index. Here it is wrong, because <code>/</code> still rounds towards zero: the two operations no longer describe the same split of <code>x</code>. For <code>x = −12</code>, <code>floorMod(−12, 10)</code> is 8 while <code>−12 / 10</code> is −1, and the next step gives 9, so the method returns 89 instead of −21. Use <code>%</code> together with <code>/</code>, or <code>floorMod</code> together with <code>floorDiv</code>.</p>`,
      test: { a: [-12], e: -21 }
    }
  ],
  variations: [
    `<p><b>Palindrome Number (LeetCode 9).</b> Reverse only the second half of the digits and compare it with the first half. Half of an int's digits can never overflow, so no guard is needed.</p>`,
    `<p><b>String to Integer (atoi) (LeetCode 8).</b> Building a number from text needs the same guard before <code>result * 10 + digit</code>. Out-of-range values are clamped to <code>Integer.MAX_VALUE</code> or <code>Integer.MIN_VALUE</code> instead of becoming 0.</p>`,
    `<p><b>When a long is allowed.</b> Accumulate in a <code>long</code> and check the range once at the end. It is simpler, and safe because ten digits can never overflow a <code>long</code>; say so aloud in an interview.</p>`,
    `<p><b>Reverse Bits (LeetCode 190).</b> The same peel-and-append loop in base 2: <code>rev = (rev &lt;&lt; 1) | (n &amp; 1)</code>, then <code>n &gt;&gt;&gt;= 1</code>. The unsigned shift matters for negative inputs.</p>`
  ],
  explain: `<p>"I reverse the decimal digits of x, keep the sign, and return 0 if the result doesn't fit in an int, without using a long. Time isn't the issue, since an int has at most ten digits; the risk is overflow. I peel digits with x mod 10 and x divided by 10. In Java both round towards zero, so for a negative x the digits come out negative, and the sign takes care of itself. I build rev times ten plus digit. The important part is the order: before multiplying, I check whether rev is above Integer.MAX_VALUE over ten or below MIN_VALUE over ten. If so, the result can't fit and I return zero. If rev is exactly at that boundary, this must be the tenth digit, and the leading digit of an int is at most two, so adding it can't overflow. Checking after the multiplication doesn't work, because the value has already wrapped around. The loop condition is x not equal to zero, so negatives work. That's O(number of digits) time and O(1) space. I'd test 1463847412, whose reversal just fits, 1563847412, which just doesn't, their negatives, MIN_VALUE, and trailing zeros like 5600."</p>`,
  followups: [
    { q: "Why does x % 10 work for negative numbers here?", a: "Java's % truncates towards zero, so the remainder has the sign of x: −907 % 10 is −7 and −907 / 10 is −90. Every digit carries the sign, so rev comes out negative with no special case. Math.floorMod(−907, 10) would give 3, which does not match the truncating division." },
    { q: "How would you test the overflow check?", a: "Pick inputs whose reversal sits on each side of the limits: 1463847412 (2147483641, fits) and 1563847412 (2147483651, does not), the same two negated, Integer.MAX_VALUE and Integer.MIN_VALUE. Then run a stress test against a simple long-based version on random ints." }
  ],
  insight: {
    trigger: "Build a number digit by digit when the result can exceed the int range and a long is not allowed.",
    technique: "Peel digits with % 10 and / 10, and compare rev with Integer.MAX_VALUE / 10 before multiplying.",
    invariant: "rev holds the reversed digits so far, with x's sign, and always fits in an int.",
    trap: "Testing for overflow after the multiplication, when the value has already wrapped, or looping only while x > 0."
  },
  related: ["P0008", "P0231"]
};
