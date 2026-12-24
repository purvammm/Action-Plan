export default {
  id: "P0204",
  source: "LeetCode 204",
  site: "leetcode",
  num: 204,
  title: "Count Primes",
  url: "https://leetcode.com/problems/count-primes/",
  difficulty: "Medium",
  tier: 3,
  minutes: 15,
  patterns: ["number-theory"],
  module: "m26",

  contract: `<p>Given an integer <code>n</code>, return how many prime numbers are <b>strictly less than</b> n. A prime is a whole number greater than 1 whose only divisors are 1 and itself.</p>`,
  clarify: [
    { q: "Is n itself counted when it is prime?", a: "No, only numbers strictly below n. For n = 5 the answer is 2 (the primes 2 and 3)." },
    { q: "What do 0, 1 and 2 give?", a: "0 in each case: there is no prime below 2. The code must not touch index 0 or 1 of an array of length n when n is that small." },
    { q: "Is 1 a prime?", a: "No. A prime has exactly two divisors, and 1 has only one." },
    { q: "How large can n be, and is memory a concern?", a: "Up to 5·10⁶. A boolean array of n entries takes 5 MB, which is fine." }
  ],
  constraints: `<p>0 ≤ <code>n</code> ≤ 5·10⁶</p>`,
  target: `<p>Testing each number below n by trial division up to its square root costs about π(n) · √n ≈ 3.5·10⁵ × 1.5·10³ ≈ 5·10⁸ divisions for the primes alone; in one measured run on the course machine it took about 1.1 s. The sieve of Eratosthenes crosses out multiples instead: about n · (1/2 + 1/3 + 1/5 + …) ≈ n ln ln n ≈ 1.4·10⁷ array writes, about 40 ms in the same run. The performance tests allow 250 ms, which the sieve meets easily and trial division does not.</p>`,
  handExample: {
    input: "n = 20",
    answer: "8",
    accept: ["8", "eight"],
    explain: `<p>The primes below 20 are 2, 3, 5, 7, 11, 13, 17 and 19. Crossing out the multiples of 2 from 4 and of 3 from 9 already leaves exactly these numbers, because 5 · 5 = 25 is not below 20.</p>`
  },
  six: {
    contract: "Count the primes strictly below n; 0, 1 and 2 give 0, and n itself never counts.",
    constraints: "n ≤ 5·10⁶: an O(n log log n) sieve with a boolean[n] of 5 MB.",
    example: "n = 10 → 4 (2, 3, 5, 7).",
    brute: "Trial division of every k < n by every d with d·d ≤ k: about 5·10⁸ divisions, too slow.",
    bottleneck: "Each number is tested on its own, repeating the same divisions. Crossing out the multiples of each prime marks every composite once per prime factor, with no division at all.",
    invariant: "When the loop reaches i, every composite below n whose smallest prime factor is below i is marked, so an unmarked i is prime. It breaks if n itself is counted, or if the outer loop runs to n and i * i overflows."
  },
  hints: {
    h1: `<p>Instead of asking "is k prime?" for each k separately, think about what each prime tells you about the numbers above it.</p>`,
    h2: `<p>Keep a <code>boolean[] composite</code> of length n. When you reach a number that is still unmarked, it must be prime, so mark all its multiples. Which multiple of i is the first one that is not already marked by a smaller prime, and when can the outer loop stop?</p>`,
    idea: `<p>For i from 2 while <code>i * i &lt; n</code>: if i is unmarked, mark <code>i * i, i * i + i, …</code> below n. Every composite below n has a prime factor p with p · p &lt; n, so stopping there is safe. Finally count the unmarked numbers from 2 to n − 1.</p>`
  },
  steps: [
    { label: "Allocate one flag per number below n", html: `<p><code>boolean[] composite = new boolean[n]</code> covers 0 to n − 1, and Java fills it with <code>false</code>. For n ≤ 2 nothing below gets touched, so no special case is needed.</p>` },
    { label: "Cross out multiples of each prime", html: `<p>For i = 2, 3, … while <code>i * i &lt; n</code>, skip i if it is marked; otherwise mark <code>j = i * i, i * i + i, …</code> while <code>j &lt; n</code>. Starting at i · i is safe because a smaller multiple i · m with m &lt; i has a prime factor at most m, which crossed it out earlier.</p>` },
    { label: "Stop at the square root", html: `<p>A composite k &lt; n has a smallest prime factor p with p · p ≤ k &lt; n, so every composite is crossed out by some i with <code>i * i &lt; n</code>. The bound also keeps <code>i * i</code> below 5·10⁶, safely inside an <code>int</code>.</p>` },
    { label: "Count what is left", html: `<p>One pass from 2 to n − 1 counts the unmarked numbers: exactly the primes below n.</p>` }
  ],
  correctness: `<p><b>Nothing prime is marked.</b> The inner loop marks only <code>i · m</code> with m ≥ i ≥ 2, a number with the divisor i strictly between 1 and itself, so a composite.</p>
<p><b>Every composite is marked.</b> Let k &lt; n be composite with smallest prime factor p. Then k = p · m with m ≥ p, so k ≥ p · p, and p · p ≤ k &lt; n means the outer loop reaches i = p. At that moment p is unmarked, because it is prime, so its inner loop runs over p · p, p · p + p, … and reaches k, a multiple of p in that range.</p>
<p><b>Invariant.</b> Together these give the loop invariant: when the outer loop reaches i, every composite below n whose smallest prime factor is below i is marked and no prime is, so <code>composite[i]</code> is false exactly when i is prime. After the loop every composite below n is marked, and the final count of unmarked numbers from 2 to n − 1 is the number of primes below n.</p>`,
  complexity: `<p><b>Time.</b> The prime i crosses out about n / i numbers, so the marking costs about n · Σ 1/p over primes p ≤ √n, which grows like n ln ln n: about 1.4·10⁷ writes for n = 5·10⁶. The outer loop runs about √n times and the final count is O(n). Total O(n log log n).</p>
<p><b>Space.</b> One <code>boolean[n]</code>: n bytes, 5 MB at the limit. A <code>java.util.BitSet</code> would use n / 8 bytes but costs a shift and a mask per access.</p>`,
  traceNote: `<p>Each row is one prime i whose square is below 30: 2 crosses out from 4, 3 from 9 and 5 from 25. The outer loop stops before 6, because 6 · 6 = 36 is not below 30, yet every composite below 30 is already crossed out.</p>`,
  wrong: [
    {
      id: "w1", label: "Trial division of every number", defect: "too-slow",
      code: "class Solution {\n    public int countPrimes(int n) {\n        int count = 0;\n        for (int k = 2; k < n; k++) if (isPrime(k)) count++;\n        return count;\n    }\n\n    private boolean isPrime(int k) {                     // trial division up to the square root\n        for (int d = 2; d * d <= k; d++) if (k % d == 0) return false;\n        return true;\n    }\n}\n",
      why: `<p>Correct, and the natural first version. But each of the 348 513 primes below 5·10⁶ is divided by every d up to its square root, about 5·10⁸ divisions in all, and a division is one of the slowest integer instructions. It runs well past the 250 ms limit; the sieve needs no division at all.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Counting up to n inclusive", defect: "contract",
      code: "class Solution {\n    public int countPrimes(int n) {\n        boolean[] composite = new boolean[n + 1];             // room for n itself\n        for (int i = 2; i * i <= n; i++) {\n            if (composite[i]) continue;\n            for (int j = i * i; j <= n; j += i) composite[j] = true;\n        }\n        int count = 0;\n        for (int k = 2; k <= n; k++) if (!composite[k]) count++;   // counts n when n is prime\n        return count;\n    }\n}\n",
      why: `<p>A consistent sieve for "primes up to n", which is not this problem's contract. Whenever n itself is prime it is counted too: for n = 5 it returns 3 instead of 2. Read the bound in the statement before you size the array.</p>`,
      test: { a: [5], e: 2 }, stress: true
    },
    {
      id: "w3", label: "An outer loop that runs to n", defect: "overflow",
      find: "for (int i = 2; i * i < n; i++) {                     // i * i < n <= 5 * 10^6 fits in an int",
      replace: "for (int i = 2; i < n; i++) {                         // every i below n",
      why: `<p>Running the outer loop to n looks harmless, because for i above √n the inner loop should not start. But <code>i * i</code> is computed in <code>int</code>: for the prime 46 349, 46 349 · 46 349 = 2 148 229 801 is above 2³¹ − 1 and wraps to −2 146 737 495, which passes the test <code>j &lt; n</code>, so the program writes to a negative index and throws. Any n above 46 349 triggers it.</p>`,
      test: { a: [50000], e: 5133 }
    },
    {
      id: "w4", label: "Marking 0 and 1 without checking n", defect: "edge-case",
      find: "boolean[] composite = new boolean[n];                 // composite[k] for 0 <= k < n",
      replace: "boolean[] composite = new boolean[n];\n        composite[0] = composite[1] = true;                   // 0 and 1 are not prime",
      why: `<p>Marking 0 and 1 is correct maths, but for n = 0 or 1 the array has fewer than two slots, so the assignment throws <code>ArrayIndexOutOfBoundsException</code>. The smallest inputs on the edge-case checklist catch it; counting from 2 avoids the problem entirely.</p>`,
      test: { a: [1], e: 0 }
    }
  ],
  variations: [
    `<p><b>A smallest-prime-factor sieve:</b> store, for every k below n, its smallest prime factor instead of a flag. Then any k factorises in O(log k) steps by repeated division, which answers many factorisation queries quickly.</p>`,
    `<p><b>A segmented sieve:</b> to list primes in a range [L, R] with R up to about 10¹², sieve the primes up to √R first, then cross out their multiples inside blocks of the range. Memory is O(√R + block size) instead of O(R).</p>`,
    `<p><b>Find Greatest Common Divisor of Array (LeetCode 1979):</b> the other basic number-theory tool of this lesson, Euclid's algorithm, <code>gcd(a, b) = gcd(b, a % b)</code>, in O(log min(a, b)) steps.</p>`,
    `<p><b>Factorial Trailing Zeroes (LeetCode 172):</b> also counts with prime factors instead of computing anything large: the number of zeros at the end of n! is the number of factors 5 in 1..n, n/5 + n/25 + n/125 + ….</p>`
  ],
  explain: `<p>"I need the number of primes strictly below n, with n up to five million. Trial division per number is about five hundred million divisions, so I use the sieve of Eratosthenes. I keep a boolean array of length n. For each i while i squared is below n, if i is still unmarked it's prime, and I cross out its multiples starting from i squared, because smaller multiples have a smaller prime factor and are already crossed out. Stopping at the square root is enough, since every composite below n has a prime factor whose square is below n, and it keeps i squared inside an int. Then I count the unmarked numbers from two to n minus one. The invariant is that when I reach i, every composite with a smaller prime factor is marked, so an unmarked i is prime. That's n log log n time and n bytes of memory. I'd test n equal to zero, one, two, a prime n, and fifty thousand, which is past the point where i squared overflows if the loop runs to n."</p>`,
  followups: [
    { q: "Why can the crossing out start at i * i?", a: "Any smaller multiple i · m has m < i, so it has a prime factor at most m, which is smaller than i and was processed earlier; that prime already crossed it out." },
    { q: "How would you count the primes below 10¹⁰?", a: "A boolean array of 10¹⁰ entries does not fit in memory. A segmented sieve keeps only the primes up to 10⁵ and one block of the range at a time, so memory stays small while time stays near n log log n. For counting alone, there are faster prime-counting methods, but they are beyond interview scope." }
  ],
  insight: {
    trigger: "Count or list all primes, or smallest prime factors, below a bound up to about 10⁷.",
    technique: "The sieve of Eratosthenes: for each unmarked i with i * i < n, cross out i * i, i * i + i, …; count what remains from 2.",
    invariant: "When i is reached, every composite with a smaller prime factor is crossed out, so an unmarked i is prime.",
    trap: "Counting n itself, i * i overflowing when the outer loop runs to n, writing to index 0 or 1 when n < 2, and trial division per number."
  },
  related: ["P1979", "P0172", "P1922"]
};
