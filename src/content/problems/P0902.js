export default {
  id: "P0902",
  source: "LeetCode 902",
  site: "leetcode",
  num: 902,
  title: "Numbers At Most N Given Digit Set",
  url: "https://leetcode.com/problems/numbers-at-most-n-given-digit-set/",
  difficulty: "Hard",
  tier: 4,
  minutes: 30,
  patterns: ["dp-digit"],
  module: "m23",

  contract: `<p>You get a set of distinct digits from 1 to 9, given as a sorted array of one-character strings, and a positive integer <code>n</code>. Count the positive integers that are at most <code>n</code> and can be written using only digits from the set, each digit as many times as you like.</p>`,
  clarify: [
    { q: "May a digit be used more than once?", a: "Yes, any number of times. With the set {1}, the numbers 1, 11, 111 and so on all count." },
    { q: "Can 0 be in the set?", a: "No, the digits run from 1 to 9. So there is no leading-zero trap: with d digits there are exactly d^L numbers of length L." },
    { q: "Does n itself count?", a: "Yes, when every digit of n is in the set, because the question is \"at most n\"." },
    { q: "Can the count overflow an int?", a: "The answer is at most 9 + 9² + … + 9⁹ = 435 848 049, which fits. Products such as 8 · 9⁸ along the way also fit, but keeping powers and the running count in a long removes the need to check." }
  ],
  constraints: `<p>1 ≤ <code>digits.length</code> ≤ 9 · each <code>digits[i]</code> is one character from '1' to '9' · the digits are distinct and sorted · 1 ≤ <code>n</code> ≤ 10⁹</p>`,
  target: `<p>Checking every number up to n means 10⁹ candidates, and even generating only the valid numbers means up to 4.4·10⁸ of them: too slow. n has at most 10 digits, so a method that walks along n's digits and tries each digit of the set at every position takes about 10 · 9 = 90 steps.</p>`,
  handExample: {
    input: "digits = [\"1\", \"3\", \"5\"], n = 352",
    answer: "28",
    accept: ["28", "twenty-eight"],
    explain: `<p>Shorter numbers are all below 352: 3 with one digit and 3 · 3 = 9 with two. Three-digit numbers below 352: those starting with 1, any two digits after it, 9; those starting with 3 and then 1 or 3, any last digit, 2 · 3 = 6; those starting with 35 need a last digit below 2, which is only 351. 12 + 9 + 6 + 1 = 28. 352 itself has a 2, so it does not count.</p>`
  },
  six: {
    contract: "Count the positive integers ≤ n that use only digits from the given set, with repeats allowed.",
    constraints: "n ≤ 10⁹ (at most 10 digits), at most 9 digits in the set: O(digits of n × d), about 90 steps.",
    example: "{1, 3, 5} and 352 → 28: 12 shorter numbers, then 9 + 6 + 1.",
    brute: "Check every number from 1 to n digit by digit: up to 10⁹ numbers.",
    bottleneck: "Once a number has a smaller digit than n at some position, with the same digits before it, every way of filling the rest is below n: d^(rest) numbers at once.",
    invariant: "While the prefix equals n's (the tight state), a smaller set digit at position i adds d^(k − 1 − i); stop at the first digit of n that is not in the set; add 1 for n itself if the walk reaches the end."
  },
  hints: {
    h1: `<p>Split the numbers by their number of digits. Every number with fewer digits than n is below n. How many numbers of length L can you write with d digits?</p>`,
    h2: `<p>For numbers with as many digits as n, compare with n from the left. A number below n agrees with n up to some position and has a smaller digit there; after that, anything goes. So while you are still copying n's digits, the only question is how many set digits are smaller than n's digit at the current position.</p>`,
    idea: `<p>Add d^L for every length L &lt; k, where k is the number of digits of n. Then walk n's digits: at position i add (set digits smaller than n[i]) · d^(k − 1 − i); if n[i] is not in the set, stop; if the walk passes every position, add 1 for n itself.</p>`
  },
  steps: [
    { label: "Split by length", html: `<p>Let k be the number of digits of n and d the size of the set. Every number with L &lt; k digits is below n, and there are d^L of them, because each position can take any of the d digits and no digit is 0. Add them all first.</p>` },
    { label: "The state, in words", html: `<p>For numbers with exactly k digits, fill the positions from the left. The state is (i, tight): i positions are filled, and <b>tight</b> says whether the prefix equals the first i digits of n. Once the prefix is smaller, the number is below n whatever follows; while it is tight, the next digit may not exceed n's digit. f(i, tight) counts the ways to fill the remaining positions.</p>` },
    { label: "The transition", html: `<p>In the free state every remaining position takes any of the d digits, so f(i, free) = d^(k − i). In the tight state, choose the digit c at position i: if c &lt; n[i], the number becomes free, giving d^(k − 1 − i) completions; if c = n[i] (and c is in the set), it stays tight; a larger c is not allowed. So f(i, tight) = (set digits below n[i]) · d^(k − 1 − i) + f(i + 1, tight) when n[i] is in the set, and only the first term when it is not.</p>` },
    { label: "The base case and the answer", html: `<p>f(k, tight) = 1: all positions are filled and the number equals n. The answer is the shorter numbers plus f(0, tight). Because the free state has a closed form, f(0, tight) unrolls into one loop over n's digits: add the free term at each position, stop as soon as n's digit is not in the set, and add 1 if the loop gets through all k positions. The trace records this walk for the hand example.</p>` },
    { label: "Keep the arithmetic safe", html: `<p>Precompute <code>power[r] = d^r</code> in a <code>long[]</code> and keep the count in a <code>long</code>; cast to <code>int</code> only at the end, when the value is known to fit. <code>String.valueOf(n)</code> gives the digits of n from the left without any arithmetic.</p>` }
  ],
  correctness: `<p><b>Every valid number is counted once.</b> Split the valid numbers x ≤ n into three disjoint groups.</p>
<ul><li><b>Shorter than n.</b> All of them are below n. With digits 1 to 9 every length-L string of set digits is a distinct L-digit number, so there are d^L of each length.</li>
<li><b>As long as n and smaller.</b> For numbers of the same length, numeric order is the order of the digit strings, so x &lt; n exactly when there is a first position i with x[i] &lt; n[i] and x agrees with n before it. For a fixed i, such an x exists only if n's first i digits are all in the set, and then there are (set digits below n[i]) · d^(k − 1 − i) of them. The loop adds exactly this term for each i up to the first digit of n that is missing from the set, and adds nothing after it, which is right, because no valid number can agree with n beyond that digit.</li>
<li><b>n itself.</b> It counts exactly when all its digits are in the set, which is when the loop runs to the end; then the code adds 1.</li></ul>
<p>The groups are disjoint (different lengths, or different first positions of difference, or equality), and together they contain every valid number up to n, so the total is exact. This is the digit DP over (position, tight), with the free state solved in closed form.</p>`,
  complexity: `<p><b>Time.</b> Converting n to a string and filling the powers is O(k) with k ≤ 10. The walk looks at each of the d ≤ 9 set digits at each of the k positions: O(k · d), at most 90 character comparisons. The brute force does up to 10⁹ iterations instead.</p>
<p><b>Space.</b> O(k) for the string of n and the powers.</p>`,
  traceNote: `<p>The first row adds the 12 shorter numbers. Each later row is one position of 352: the set digits smaller than n's digit there, and how many numbers that adds (each smaller digit times 3 to the power of the positions after it). At the last position, n's digit 2 is not in the set, so the walk stops there and 352 itself is not counted.</p>`,
  wrong: [
    {
      id: "w1", label: "Forgetting the shorter numbers", defect: "edge-case",
      find: "        for (int len = 1; len < k; len++) count += power[len];   // every shorter number is below n\n",
      replace: "",
      why: `<p>The walk only counts numbers with as many digits as n. For the set {1} and n = 10, the only valid number is 1, which is shorter than n, and the walk finds nothing with two digits (11 is above 10), so this version returns 0 instead of 1. Split the answer by length before you start the walk.</p>`,
      test: { a: [["1"], 10], e: 1 }
    },
    {
      id: "w2", label: "Not stopping when n's digit is missing from the set", defect: "invariant",
      find: "            if (!inSet) return (int) count;                      // n's digit cannot be copied: stop\n",
      replace: "",
      why: `<p>The walk is only allowed to continue while the prefix equals n's prefix, the tight state. If n's digit is not in the set, no valid number has that prefix, and every later term counts numbers that do not exist. For {1, 3} and n = 25, the 2 is not in the set: this version goes on to count "21" and "23" and then n itself, and returns 7 instead of 4 (1, 3, 11, 13).</p>`,
      test: { a: [["1", "3"], 25], e: 4 }, stress: true
    },
    {
      id: "w3", label: "Forgetting n itself", defect: "off-by-one",
      find: "return (int) (count + 1);",
      replace: "return (int) count;",
      why: `<p>The loop counts the numbers strictly below n with n's length. When every digit of n is in the set, n is valid too, and "at most n" includes it. For {1, 2} and n = 12, the answer is 1, 2, 11 and 12, four numbers; this version stops at 3.</p>`,
      test: { a: [["1", "2"], 12], e: 4 }
    },
    {
      id: "w4", label: "Checking every number up to n", defect: "too-slow",
      code: "class Solution {\n    public int atMostNGivenDigitSet(String[] digits, int n) {\n        boolean[] allowed = new boolean[10];\n        for (String digit : digits) allowed[digit.charAt(0) - '0'] = true;\n        int count = 0;\n        for (int x = 1; x <= n; x++) {                       // up to 10^9 numbers\n            int y = x;\n            boolean ok = true;\n            while (y > 0 && ok) {\n                ok = allowed[y % 10];\n                y /= 10;\n            }\n            if (ok) count++;\n        }\n        return count;\n    }\n}\n",
      why: `<p>This is correct and makes a good brute force for testing, but n reaches 10⁹, and each number costs a few divisions: billions of operations. The digit walk replaces the loop over numbers by a loop over the 10 positions of n, counting whole blocks of numbers at once.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Number of Digit One (LeetCode 233):</b> count every digit 1 written in all numbers from 1 to n. The same position-by-position view works: for each position, count how many numbers up to n have a 1 there, using the digits of n to the left and right of it.</p>`,
    `<p><b>Digit Sum (AtCoder DP Contest S):</b> count the numbers up to K, where K has up to 10⁴ digits and arrives as a string, whose digit sum is divisible by D. The state becomes (position, digit sum mod D, tight), and the counts are taken modulo 10⁹ + 7.</p>`,
    `<p><b>Numbers With Repeated Digits (LeetCode 1012):</b> count the complement, numbers whose digits are all different. The state adds the set of digits used so far as a bit mask, and a "started" flag handles leading zeros, because 0 is now a digit.</p>`,
    `<p><b>A range [lo, hi]:</b> any "count up to n" function answers ranges as f(hi) − f(lo − 1), which is how most digit DP questions are asked in contests.</p>`
  ],
  explain: `<p>"I split the numbers by length. Anything shorter than n is automatically smaller, and with d allowed digits there are d to the L numbers of length L; there's no zero, so no leading-zero problem. For numbers as long as n, I walk n's digits from the left while my number still equals n's prefix, the tight state. At each position, every allowed digit smaller than n's digit makes the number smaller for good, and then the remaining positions are free, so that adds the number of smaller digits times d to the power of the positions left. If n's digit itself isn't allowed, I can't stay tight, so I stop. If I get through every position, n itself is valid and I add one. That's the digit DP over position and tight, with the free state in closed form. It's about ninety steps; I keep powers in a long. I'd test n shorter than any valid number, n made entirely of allowed digits, and a digit of n missing from the set."</p>`,
  followups: [
    { q: "How would you count the numbers in a range [lo, hi]?", a: "Use the same function twice: f(hi) − f(lo − 1). Every counting digit DP is written as \"how many up to n\" for exactly this reason." },
    { q: "What changes if 0 may be in the set?", a: "Leading zeros. A number of length L then has (d − 1) · d^(L − 1) forms, because its first digit cannot be 0, and in the walk the first position may not use 0 either. A general digit DP adds a \"started\" flag to the state to handle it." }
  ],
  insight: {
    trigger: "Count the numbers up to n, or in a range, whose digits obey a rule, when n is far too large to loop over.",
    technique: "Digit DP: walk n's digits from the left in a tight state; a smaller digit frees every later position (here a closed form d^rest).",
    invariant: "While tight, the prefix equals n's prefix; a smaller allowed digit at position i adds d^(k − 1 − i), and a missing digit ends the walk.",
    trap: "Forgetting the shorter numbers, continuing past a missing digit, forgetting n itself, and looping up to n."
  },
  related: ["P0233", "ATDPS"]
};
