export default {
  id: "P0231",
  source: "LeetCode 231",
  site: "leetcode",
  num: 231,
  title: "Power of Two",
  url: "https://leetcode.com/problems/power-of-two/",
  difficulty: "Easy",
  tier: 2,
  minutes: 15,
  patterns: ["bits"],
  module: "m02",

  contract: `<p>You get an integer <code>n</code>. Return <code>true</code> if <code>n</code> equals 2<sup>x</sup> for some integer x ≥ 0, that is, one of 1, 2, 4, 8, …, and <code>false</code> otherwise. Zero and negative numbers are never powers of two. The official follow-up asks for a solution without loops or recursion.</p>`,
  clarify: [
    { q: "Is 1 a power of two?", a: "Yes: 1 = 2⁰." },
    { q: "What about zero and negative numbers?", a: "Always false, because 2ˣ is positive for every x ≥ 0. That includes Integer.MIN_VALUE = −2³¹, even though its binary form contains a single 1 bit." },
    { q: "May I use a loop?", a: "Dividing by 2 while n is even takes at most 31 steps and is accepted. The follow-up wants the O(1) bit test, without a loop." }
  ],
  constraints: `<p>−2³¹ ≤ <code>n</code> ≤ 2³¹ − 1</p>`,
  target: `<p>Only 31 powers of two fit in an <code>int</code> (2⁰ to 2³⁰), so even the loop finishes in at most 31 steps: time is not the issue. The lesson is the binary layout: a single expression decides the answer in O(1), provided it handles 0 and the negative numbers, which two's complement makes tricky.</p>`,
  handExample: {
    input: "n = 96",
    answer: "false",
    accept: ["false"],
    explain: `<p>96 = 64 + 32, which is <code>1100000</code> in binary: two set bits, so it is not a power of two. With the bit test, <code>96 &amp; 95</code> is <code>1000000</code> (64), not 0.</p>`
  },
  six: {
    contract: "True exactly when n = 2ˣ for some x ≥ 0; zero and every negative number give false.",
    constraints: "n is any int; only 2⁰ to 2³⁰ qualify, so O(1) is easy; watch 0 and Integer.MIN_VALUE.",
    example: "96 → false (1100000 has two set bits); 64 → true (1000000).",
    brute: "While n is positive and even, halve it; at the end check n == 1. At most 31 steps.",
    bottleneck: "Nothing is slow, but the follow-up rules out the loop. A power of two is a single 1 bit, and n & (n − 1) clears the lowest 1 bit.",
    invariant: "For a positive int, n & (n − 1) == 0 holds exactly when n has one set bit. Dropping n > 0 lets 0 and Integer.MIN_VALUE through."
  },
  hints: {
    h1: `<p>Write 1, 2, 4, 8 and 16 in binary. What do they have in common, and how does 12 look next to them?</p>`,
    h2: `<p>A positive power of two has exactly one 1 bit. Write <code>n</code> and <code>n − 1</code> one above the other in binary: which bits change when you subtract 1?</p>`,
    idea: `<p>Subtracting 1 turns the lowest set bit of <code>n</code> into 0 and every 0 below it into 1. So <code>n &amp; (n − 1)</code> is <code>n</code> with its lowest set bit cleared, and it is 0 exactly when <code>n</code> had one set bit. Add <code>n &gt; 0</code> to rule out 0 and the negative numbers.</p>`
  },
  steps: [
    { label: "Picture the bits", html: `<p>Powers of two in binary are <code>1</code>, <code>10</code>, <code>100</code>, <code>1000</code>, …: a single 1 followed by zeros. So the question becomes "does n have exactly one set bit, and is it positive?"</p>` },
    { label: "Clear the lowest set bit", html: `<p>For <code>n = 101000</code>, <code>n − 1 = 100111</code>: the lowest 1 became 0 and the zeros below it became 1s, and the higher bits stayed. ANDing the two keeps only the higher bits, <code>100000</code>. The result is 0 exactly when there were no higher bits.</p>` },
    { label: "Rule out zero and negatives", html: `<p>Put <code>n &gt; 0</code> first. For 0, <code>n − 1</code> is −1 (all ones) and <code>0 &amp; −1</code> is 0. For <code>Integer.MIN_VALUE</code>, <code>n − 1</code> wraps around to <code>Integer.MAX_VALUE</code>, and the AND is 0 again. Both would pass the bit test alone.</p>` },
    { label: "Mind the precedence", html: `<p>Write <code>(n &amp; (n - 1)) == 0</code> with the outer parentheses. In Java, <code>==</code> binds tighter than <code>&amp;</code>, so <code>n &amp; (n - 1) == 0</code> means <code>n &amp; ((n - 1) == 0)</code>, an <code>int</code> combined with a <code>boolean</code>, and the compiler rejects it.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every int <code>n</code>: <code>n &gt; 0 &amp;&amp; (n &amp; (n − 1)) == 0</code> holds exactly when <code>n = 2<sup>k</sup></code> for some 0 ≤ k ≤ 30.</p>
<p><b>If n = 2<sup>k</sup>.</b> Then <code>n &gt; 0</code>, its only set bit is bit k, and <code>n − 1 = 2<sup>k</sup> − 1</code> has 1s exactly in bits 0 to k − 1. The two share no bit, so the AND is 0.</p>
<p><b>If the test passes.</b> Let b be the position of the lowest set bit of the positive number <code>n</code>. Subtracting 1 borrows from bit b: bit b becomes 0, bits 0 to b − 1 (all 0) become 1, and no bit above b changes. So <code>n &amp; (n − 1)</code> equals <code>n</code> with bit b cleared. It is 0 only if bit b was the only set bit, so <code>n = 2<sup>b</sup></code>. Because <code>n &gt; 0</code>, the sign bit is 0 and b ≤ 30.</p>
<p><b>The excluded cases.</b> Every number that fails <code>n &gt; 0</code> is correctly rejected, including the two that would fool the bit test alone: 0, and <code>Integer.MIN_VALUE</code>, whose single set bit is the sign bit.</p>`,
  complexity: `<p><b>Time.</b> O(1): one subtraction, one AND and two comparisons, with no loop. The halving loop is O(log n), at most 31 iterations.</p>
<p><b>Space.</b> O(1). No objects are created. <code>Integer.bitCount</code> is also O(1), a fixed sequence of shifts and masks, but it still needs the <code>n &gt; 0</code> check.</p>`,
  traceNote: `<p>Compare the two binary columns: subtracting 1 turned the lowest 1 of <code>101000</code> into 0 and the three 0s below it into 1s. The AND keeps only the bits the two numbers share, <code>100000</code>. That is not 0, so 40 is not a power of two even though <code>n &gt; 0</code> holds.</p>`,
  wrong: [
    {
      id: "w1", label: "Forgetting that n must be positive", defect: "edge-case",
      find: "        return n > 0 && (n & (n - 1)) == 0;\n",
      replace: "        return (n & (n - 1)) == 0;                   // 0 and Integer.MIN_VALUE slip through\n",
      why: `<p>The bit test only says "at most one set bit". For <code>n = 0</code>, <code>n − 1</code> is −1, whose 32 bits are all 1, and <code>0 &amp; −1</code> is 0, so this version calls 0 a power of two. <code>Integer.MIN_VALUE</code> passes for the same kind of reason: <code>MIN_VALUE − 1</code> wraps around to <code>MAX_VALUE</code>, and the two share no bit. Zero is the first entry on the edge-case checklist.</p>`,
      test: { a: [0], e: false }, stress: true
    },
    {
      id: "w2", label: "Counting bits without checking the sign", defect: "edge-case",
      code: "class Solution {\n    public boolean isPowerOfTwo(int n) {\n        return Integer.bitCount(n) == 1;           // the sign bit counts as a set bit too\n    }\n}\n",
      why: `<p>"Exactly one set bit" is the right idea for positive numbers, and it correctly rejects 0. But in two's complement <code>Integer.MIN_VALUE</code> is a 1 followed by 31 zeros, so its bit count is 1, and this version returns <code>true</code> for −2³¹. A power of two must also be positive.</p>`,
      test: { a: [-2147483648], e: false }
    },
    {
      id: "w3", label: "Using floating-point logarithms", defect: "wrong-technique",
      code: "class Solution {\n    public boolean isPowerOfTwo(int n) {\n        if (n <= 0) return false;\n        double exponent = Math.log(n) / Math.log(2);   // rounding error creeps in\n        return exponent == Math.floor(exponent);\n    }\n}\n",
      why: `<p><code>Math.log</code> returns the nearest <code>double</code>, not the exact logarithm, and dividing two rounded values rounds again. For <code>n = 2²⁹ = 536870912</code> the quotient comes out as 29.000000000000004, not 29, so the method returns <code>false</code> for a real power of two. An exact question about integers deserves an exact integer answer; the bit test has no rounding at all.</p>`,
      test: { a: [536870912], e: true }
    }
  ],
  variations: [
    `<p><b>Power of Four (LeetCode 342).</b> A power of four is a power of two whose single bit sits in an even position, so add <code>(n &amp; 0x55555555) != 0</code>; the mask has 1s in bits 0, 2, 4, ….</p>`,
    `<p><b>Number of 1 Bits (LeetCode 191).</b> Repeat <code>n &amp;= n − 1</code> until <code>n</code> is 0 and count the steps: the loop runs once per set bit. In production code, call <code>Integer.bitCount</code>.</p>`,
    `<p><b>Power of Three (LeetCode 326).</b> There is no bit trick for base 3. The largest power of three in an int is 3¹⁹ = 1162261467, and because 3 is prime, <code>n</code> is a power of three exactly when <code>n &gt; 0</code> and <code>1162261467 % n == 0</code>.</p>`,
    `<p><b>The lowest set bit itself.</b> <code>n &amp; −n</code> keeps only the lowest set bit (for 40 it gives 8). Fenwick trees use it later in the course to jump between ranges.</p>`
  ],
  explain: `<p>"A power of two is 1, 2, 4, 8 and so on, so it must be positive. In binary, a power of two has exactly one 1 bit. The trick is that n minus 1 flips the lowest set bit of n to 0 and all the zeros below it to 1, so n AND n minus 1 is n with its lowest set bit cleared. That's zero exactly when n had a single set bit. I also need n greater than zero first: for zero, n minus 1 is minus 1, all ones, and the AND is zero, so the bit test alone would say yes; Integer.MIN_VALUE fools it the same way, because its only set bit is the sign bit. So the answer is n greater than zero and the parenthesised n AND n minus 1 equal to zero. I keep the parentheses because double equals binds tighter than AND in Java. It's O(1) time and space. I'd test 1, 64, 40, 0, minus 8, MIN_VALUE, MAX_VALUE and 2 to the 30. I'd avoid logarithms: with doubles, log of 2 to the 29 divided by log 2 isn't exactly 29."</p>`,
  followups: [
    { q: "Why isn't Integer.bitCount(n) == 1 enough on its own?", a: "In two's complement, Integer.MIN_VALUE is a 1 followed by 31 zeros, so its bit count is 1, but it is negative. You still need n > 0." },
    { q: "How would you check for a power of four?", a: "First check that n is a power of two, then that its single bit sits in an even position: (n & 0x55555555) != 0. Equivalently, among powers of two, the powers of four are exactly those with n % 3 == 1." }
  ],
  insight: {
    trigger: "Test a property of an integer's binary form, such as \"exactly one bit set\".",
    technique: "n & (n − 1) clears the lowest set bit; combine it with n > 0.",
    invariant: "A positive int has exactly one set bit if and only if n & (n − 1) == 0.",
    trap: "Forgetting n > 0 (0 and Integer.MIN_VALUE pass), and floating-point logarithms that turn 2²⁹ into 29.000000000000004."
  },
  related: ["P0136", "P0007"]
};
