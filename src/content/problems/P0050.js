export default {
  id: "P0050",
  source: "LeetCode 50",
  site: "leetcode",
  num: 50,
  title: "Pow(x, n)",
  url: "https://leetcode.com/problems/powx-n/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["divide-conquer", "recursion"],
  module: "m04",

  contract: `<p>Compute <code>x</code> raised to the power <code>n</code>, where <code>x</code> is a <code>double</code> and <code>n</code> is any <code>int</code>, negative values included. A negative exponent means 1 / x<sup>−n</sup>. The result is compared with the exact value using a small tolerance (about 10⁻⁵).</p>`,
  clarify: [
    { q: "How negative can n be?", a: "Down to −2³¹, which is Integer.MIN_VALUE. Its negation, 2³¹, does not fit in an int, so negate a long copy of n." },
    { q: "Can x be 0?", a: "Only together with a positive n, so the method never has to divide by zero." },
    { q: "How exact must the answer be?", a: "It is compared with a small tolerance. Repeated squaring makes only a few roundings per level, far inside it." },
    { q: "Can the result overflow a double?", a: "No. The inputs keep |xⁿ| at most 10⁴, although a tiny result may underflow to 0, which is accepted." }
  ],
  constraints: `<p>−100.0 &lt; <code>x</code> &lt; 100.0 · −2³¹ ≤ <code>n</code> ≤ 2³¹ − 1 · x ≠ 0 or n &gt; 0 · |xⁿ| ≤ 10⁴</p>`,
  target: `<p>|n| can be about 2.1·10⁹, so multiplying by x once per unit of the exponent, O(|n|), takes billions of steps. Halving the exponent at every level gives O(log |n|): at most 33 calls for any int.</p>`,
  handExample: {
    input: "x = 3.0, n = 5",
    answer: "243",
    accept: ["243", "243.0", "243.00000"],
    explain: `<p>3⁵ = 3² · 3² · 3 = 9 · 9 · 3 = 243. The exponent 5 is odd, so after squaring 3² = 9 one extra factor of 3 is needed.</p>`
  },
  six: {
    contract: "Return xⁿ for a double x and any int n; a negative n means 1 / x^|n|; small tolerance.",
    constraints: "|n| up to 2³¹, so O(|n|) multiplications are too slow; −n overflows an int when n = −2³¹.",
    example: "x = 3, n = 5 → 243 = 3² · 3² · 3.",
    brute: "Multiply x into a result |n| times and invert for a negative n: O(|n|) time, about 2.1·10⁹ multiplications at the limit.",
    bottleneck: "x^e = (x^(e/2))², times x when e is odd, so one half of the work gives the other half for free.",
    invariant: "power(x, e) returns x^e for e ≥ 0 and calls itself once, on e / 2. Calling it twice per level makes it O(e) again; negating an int n fails for −2³¹."
  },
  hints: {
    h1: `<p>How does x⁸ relate to x⁴? And x⁹?</p>`,
    h2: `<p>x^e = x^(e/2) · x^(e/2), times one more x when e is odd. If one call computes x^(e/2), how many calls do you need per level, and how many levels are there?</p>`,
    idea: `<p>Recurse once on e / 2, square the result, and multiply by x when e is odd; return 1 for e = 0. For a negative n, copy n into a <code>long</code> first, then use 1 / x and −e.</p>`
  },
  steps: [
    { label: "Make the exponent non-negative safely", html: `<p>Copy <code>n</code> into a <code>long e</code> before negating it, because −(−2³¹) does not fit in an <code>int</code>. If <code>e &lt; 0</code>, replace x by 1 / x and e by −e, since x⁻ᵉ = (1/x)ᵉ.</p>` },
    { label: "Divide", html: `<p>Compute <code>half = power(x, e / 2)</code> with a single recursive call.</p>` },
    { label: "Combine", html: `<p>Integer division gives e = 2·(e / 2) + e % 2, so x^e is <code>half * half</code> when e is even and <code>half * half * x</code> when e is odd.</p>` },
    { label: "Stop at e = 0", html: `<p>x⁰ = 1. Every call halves e, so the recursion is at most 33 calls deep for any int exponent.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every e ≥ 0, power(x, e) returns x^e (up to rounding). Proof by strong induction on e.</p>
<p><b>Base case.</b> e = 0 returns 1 = x⁰.</p>
<p><b>Inductive step.</b> Let e ≥ 1. Then e / 2 &lt; e, so by the hypothesis <code>half</code> = x^(e/2), with / rounding down. Write e = 2·(e / 2) + r with r = e % 2, which is 0 or 1. Then x^e = (x^(e/2))² · x^r: that is <code>half * half</code> for r = 0 and <code>half * half * x</code> for r = 1, exactly what the code returns.</p>
<p><b>The wrapper.</b> For n ≥ 0 it returns power(x, n). For n &lt; 0, x ≠ 0 is guaranteed and xⁿ = (1/x)^(−n); −n is computed in a <code>long</code>, where it is exact even for n = −2³¹.</p>
<p><b>Rounding.</b> Each level adds one or two roundings, and squaring doubles the relative error already present, so the final relative error is at most about 2·|n| · 2⁻⁵³, below 10⁻⁶ for any int n: well inside the tolerance.</p>`,
  complexity: `<p><b>Time.</b> Each call halves e, so there are ⌊log₂ e⌋ + 2 calls (at most 33 for e = 2³¹), each with one or two multiplications: O(log |n|). The recurrence is T(e) = T(e/2) + O(1). Calling power twice per level would give T(e) = 2T(e/2) + O(1) = O(e), about 4·10⁹ calls for n = 2³¹ − 1.</p>
<p><b>Space.</b> The recursion is as deep as the number of calls: O(log |n|), at most 33 frames. The loop over the bits of e in the follow-ups needs O(1).</p>`,
  traceNote: `<p>Rows appear as calls return, from power(2.0, 0) up to the original call. 13 is 1101 in binary: read the <code>e is</code> column from the bottom row up and the odd levels spell out the 1 bits.</p>`,
  wrong: [
    {
      id: "w1", label: "Solving the same half twice", defect: "too-slow",
      find: "        double half = power(x, e / 2);                // solve half of the problem once ...\n        return e % 2 == 0 ? half * half : half * half * x;   // ... and reuse it for the other half",
      replace: "        if (e % 2 == 0) return power(x, e / 2) * power(x, e / 2);   // the same half, solved twice\n        return power(x, e / 2) * power(x, e / 2) * x;",
      why: `<p>Both factors are the same value, but each is computed by its own call, so every level doubles the number of calls: T(e) = 2T(e/2) + O(1) = O(e). For n = 2³¹ − 1 that is about 4·10⁹ calls, no better than the loop. Divide and conquer only pays when the subproblem is solved once.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Negating the int exponent", defect: "overflow",
      code: "class Solution {\n    public double myPow(double x, int n) {\n        if (n == 0) return 1.0;\n        if (n < 0) return 1 / myPow(x, -n);           // -n is still negative when n = Integer.MIN_VALUE\n        double half = myPow(x, n / 2);\n        return n % 2 == 0 ? half * half : half * half * x;\n    }\n}\n",
      why: `<p>In 32-bit two's complement, −(−2³¹) overflows back to −2³¹, so the negative branch calls itself with the same argument forever and the call stack overflows. Every other negative n works, which is why this bug survives small tests. Copy n into a <code>long</code> before negating it.</p>`,
      test: { a: [2.0, -2147483648], e: 0.0 }
    },
    {
      id: "w3", label: "Ignoring the sign of the exponent", defect: "edge-case",
      find: "        if (e < 0) {                                  // x^-e = (1/x)^e\n            x = 1 / x;\n            e = -e;\n        }\n",
      replace: "",
      why: `<p>Without the inversion, a negative e reaches the recursion. Java's <code>/</code> and <code>%</code> round towards zero, so power(x, −2) multiplies exactly like power(x, 2) and returns 4.0 instead of 0.25. A negative exponent needs 1 / x (or 1 / the result).</p>`,
      test: { a: [2.0, -2], e: 0.25 }, stress: true
    },
    {
      id: "w4", label: "Multiplying |n| times", defect: "too-slow",
      code: "class Solution {\n    public double myPow(double x, int n) {\n        long e = Math.abs((long) n);\n        double result = 1.0;\n        for (long i = 0; i < e; i++) result *= x;     // one multiplication per unit of the exponent\n        return n < 0 ? 1 / result : result;\n    }\n}\n",
      why: `<p>This handles the sign and the overflow correctly, but it is O(|n|): about 2.1·10⁹ dependent multiplications for n = 2³¹ − 1, far over the time limit. The constraints allow n to be that large, so the exponent must be halved, not counted down.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Iterative binary exponentiation:</b> keep <code>result</code> and a running square; walk the bits of e from the lowest, multiplying <code>result</code> by the square when the bit is 1 and squaring every step. Invariant: result · square^e equals the answer. O(log n) time and O(1) space.</p>`,
    `<p><b>Modular exponentiation:</b> the same recursion with <code>% mod</code> after each multiplication of longs, as in Count Good Numbers (LeetCode 1922) and Super Pow (LeetCode 372).</p>`,
    `<p><b>Matrix power:</b> the 2 × 2 matrix [[1, 1], [1, 0]] raised to the power n contains Fibonacci numbers, so F(n) modulo m takes O(log n) matrix multiplications.</p>`,
    `<p><b>Power of Two (LeetCode 231), Power of Three (LeetCode 326):</b> the reverse question, recognising a power, which needs bits or repeated division rather than exponentiation.</p>`
  ],
  explain: `<p>"The exponent can be about two billion, so multiplying x that many times is out. I use divide and conquer: x to the e is x to the e over two, squared, with one extra x when e is odd. The important detail is to compute that half once and reuse it; calling it twice would make the recursion linear again. For a negative n I switch to one over x and negate the exponent, but I copy n into a long first, because minus Integer.MIN_VALUE doesn't fit in an int. Each call halves the exponent, so it's O(log n) time, at most thirty-three calls, and O(log n) stack. I'd test n equal to zero, a negative n, a negative base with an odd exponent, and n equal to Integer.MIN_VALUE."</p>`,
  followups: [
    { q: "Can you do it without recursion?", a: "Yes, with the bits of the exponent: result = 1; while e > 0, multiply result by x when e is odd, then square x and halve e. The invariant result · x^e = the answer holds after every step. O(log n) time and O(1) space." },
    { q: "How would you compute xⁿ modulo a large prime for an integer x?", a: "The same recursion with long arithmetic and % mod after every multiplication. Both factors are below mod, so each product fits in a long as long as mod is below about 3·10⁹." }
  ],
  insight: {
    trigger: "Raise something to a huge power (n up to 2³¹ or 10⁹), often under a modulus.",
    technique: "Divide and conquer on the exponent: compute x^(e/2) once, square it, multiply by x when e is odd.",
    invariant: "power(x, e) = x^e with one recursive call on e / 2, so T(e) = T(e/2) + O(1).",
    trap: "Negating an int n (−2³¹ stays negative) and solving the same half twice (back to O(n))."
  },
  related: ["P1922", "P0231", "P0779"]
};
