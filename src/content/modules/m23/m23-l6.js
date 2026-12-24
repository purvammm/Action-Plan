// Lesson 23.6 · Digit DP and counting. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m23-l6/. The trace uses the dp/digit engine (numbers at most n from a digit
// set, 902); the examples use other properties (distinct digits, the count of digit 1s) and the
// modular-arithmetic traps.

// The tight walk for n = 2615 with the digit set {1, 2, 6}, as in the diagram.
const WALK = [
  { pos: 0, lim: 2, smaller: ["1"], equal: "2", add: 27 },
  { pos: 1, lim: 6, smaller: ["1", "2"], equal: "6", add: 18 },
  { pos: 2, lim: 1, smaller: [], equal: "1", add: 0 },
  { pos: 3, lim: 5, smaller: ["1", "2"], equal: null, add: 2 }
];
const walkSvg = () => WALK.map((w, k) => {
  const y = 44 + k * 46;
  return `<rect class="c-hl" x="20" y="${y}" width="60" height="34" rx="6"/><text class="t t-b" x="50" y="${y + 22}" text-anchor="middle">${w.lim}</text>` +
    `<text class="t-s" x="92" y="${y + 14}">pos ${w.pos}: smaller ${w.smaller.length ? w.smaller.join(", ") : "none"}</text>` +
    `<text class="t-s" x="92" y="${y + 30}">${w.smaller.length ? `${w.smaller.length} · 3^${3 - w.pos} = +${w.add}` : "+0"}; ${w.equal ? `${w.equal} = n's digit: still tight` : "no equal digit: the walk ends"}</text>`;
}).join("");

export default {
  id: "m23-l6",
  minutes: 60,
  label: "Good to know",
  prereqs: ["m22-l1", "m02-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Digit DP counts the numbers up to a bound n that have some property, such as "uses only these digits" or "has no repeated digit", without looking at them one by one. It builds a number digit by digit from the left and remembers very little: whether the digits so far still equal n's own digits, and whatever the property needs. The counts get huge, so problems ask for them modulo 10⁹ + 7, and this lesson ends with the places where overflow hides in that arithmetic.</p>`,
  analogy: {
    text: `<p>An odometer on a Rail Saathi locomotive reads 2615 km. How many readings from 1 up to 2615 use only the digits 1, 2 and 6? Read the bound from the left. A reading whose first digit is 1 is already below 2615, so its other three digits are free: 3³ = 27 readings at once. A first digit of 2 is still "on the edge", so you look at the next digit of 2615 and ask the same question again. A first digit of 6 is already too big.</p>`,
    limit: `<p>An odometer passes through every reading, one after another. Digit DP never visits the readings: it counts whole blocks of them in one step, which is why it works for bounds like 10¹⁸, or a bound given as a string of 10 000 digits.</p>`
  },
  how: `<p><b>Count up to n, then subtract.</b> Write f(n) for the number of integers in [0, n] (or [1, n]) with the property. A range is then <code>f(hi) − f(lo − 1)</code>, so every digit DP problem becomes "count up to a bound".</p>
<p><b>Shorter numbers are free.</b> A number with fewer digits than n is below n whatever its digits are. With d allowed digits and no other rule, there are d<sup>L</sup> numbers of length L.</p>
<p><b>Numbers as long as n: the tight walk.</b> Compare a candidate with n from the left. As long as its digits equal n's digits, it is <i>tight</i>: the next digit may not exceed n's next digit. At some position it either places a smaller digit, and from then on it is below n and every later digit is free, or it copies n's digit and stays tight, or it would need a bigger digit, which is impossible. So walk n's digits once: at each position, every allowed digit below n's digit adds a whole block of free numbers, an allowed digit equal to n's digit keeps the walk going, and if n's digit is not allowed the walk stops. If the walk survives every position, n itself counts. That is the method the visualiser traces, and the tight flag is its whole state.</p>
<p><b>The general state: position, tight, started, extra.</b> When the property depends on the digits chosen, add what it needs: the digit sum so far, or its remainder modulo D; the last digit, to forbid two equal neighbours; the set of digits used, as a bitmask (lesson 23.5). Leading zeros need a <i>started</i> flag: in "007" the zeros are not digits of the number 7, so they must not count as a used 0. The count from a state is a recursion over the next digit, from 0 to 9 (or to n's digit while tight). Loose states repeat with the same (position, extra), so memoise them; tight states lie on the single path that copies n, so there are only as many as positions. <code>UniqueDigits.java</code> counts the numbers with no repeated digit this way, with the mask as the extra state, and checks 300 random ranges against counting one by one.</p>
<p><b>Counting a digit: ones from 1 to n (233).</b> A different kind of digit question counts digits, not numbers. Look at one place value p (1, 10, 100, …) at a time. The numbers 1 to n pass through complete blocks of 10p numbers, and each block shows the digit 1 at that place exactly p times; the last, partial block shows it <code>min(max(n mod 10p − p + 1, 0), p)</code> times. So the count at place p is <code>(n / 10p) · p</code> plus that remainder term, and the answer is the sum over places. <code>DigitOnes.java</code> checks it against a brute force for every n up to 100 000.</p>
<p><b>Counting modulo 10⁹ + 7, and where overflow hides.</b> Counts of digit strings, colourings or paths grow exponentially, so statements ask for the count modulo the prime 10⁹ + 7. Reduce after every operation, and watch five places (<code>ModCounts.java</code> and <code>DigitOnes.java</code> print each one):</p>
<ul>
<li><b>Products.</b> Two reduced values can be close to 10⁹, and their product, about 10¹⁸, needs a <code>long</code>: <code>999999999 * 999999999 % MOD</code> in <code>int</code> prints 808348673 instead of 64.</li>
<li><b>Sums.</b> Two reduced values add up to at most 2 · 10⁹ + 12, which still fits in an <code>int</code>; three do not, and the sum of three prints −294967271.</li>
<li><b>Differences.</b> <code>(f(hi) − f(lo − 1)) % MOD</code> is negative whenever the reduced f(hi) is smaller than the reduced f(lo − 1), because Java's <code>%</code> keeps the sign: −7 for 3 − 10. Use <code>Math.floorMod</code>, or add MOD before reducing.</li>
<li><b>Loop counters.</b> The place-value loop of 233 multiplies p by 10 until it passes n. With <code>int</code> and n = 2 · 10⁹, p wraps round past 2³¹ − 1, the loop goes on, and the method dies with <code>ArithmeticException: / by zero</code>.</li>
<li><b>Huge bounds.</b> When n has thousands of digits it arrives as a <code>String</code>; never parse it into a <code>long</code>. Walk its characters.</li>
</ul>
<p><code>Math.multiplyExact</code> and <code>Math.addExact</code> throw <code>ArithmeticException: integer overflow</code> instead of wrapping, which makes them good guards in tests.</p>`,
  diagrams: [
    {
      id: "tight-walk", title: "The tight walk for n = 2615 with the digits {1, 2, 6}",
      alt: "Counting the numbers up to 2615 written only with the digits 1, 2 and 6. Shorter numbers first: 3 + 9 + 27 = 39. Then n's digits from the left. Position 0, n's digit 2: the smaller allowed digit 1 frees the three later positions, 3 to the power 3 = 27 more; 2 equals n's digit, so the walk stays tight; 6 is too big. Position 1, n's digit 6: the smaller digits 1 and 2 add 2 times 9 = 18; 6 equals n's digit, still tight. Position 2, n's digit 1: nothing is smaller; 1 equals n's digit, still tight. Position 3, n's digit 5: 1 and 2 are smaller and add 2; 5 is not an allowed digit, so the walk ends there and 2615 itself does not count. Total 39 + 27 + 18 + 0 + 2 = 86.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="28">n = 2615, digits {1, 2, 6}; shorter numbers: 3 + 9 + 27 = 39</text>
${walkSvg()}
<text class="t t-b" x="420" y="100">total</text>
<text class="t-s" x="420" y="122">39 + 27 + 18 + 0 + 2 = 86</text>
<text class="t-s" x="420" y="146">2615 itself does not count:</text>
<text class="t-s" x="420" y="164">5 is not an allowed digit</text>
<text class="t-s" x="20" y="240">A smaller digit at position pos frees the remaining positions: (choices)^(positions left).</text>
</svg>`
    },
    {
      id: "overflow", title: "Where overflow hides in counting code",
      alt: "Four traps with the values Java prints. Product of two reduced counts in int: 999999999 times 999999999 modulo 10^9 + 7 prints 808348673, while the long product gives 64. Sum of three reduced counts in int: −294967271 instead of 1000000004; two reduced counts still fit. Difference of two reduced counts: (3 − 10) % MOD is −7, while Math.floorMod gives 1000000000. A loop counter p *= 10 in int for n = 2 · 10^9 wraps round and ends in ArithmeticException: / by zero.",
      svg: `<svg viewBox="0 0 640 236" xmlns="http://www.w3.org/2000/svg">
<rect class="c-alt" x="20" y="20" width="290" height="92" rx="8"/><text class="t t-b" x="34" y="44">product in int</text><text class="t-s" x="34" y="66">999999999 * 999999999 % MOD</text><text class="t-s" x="34" y="86">int: 808348673</text><text class="t-s" x="34" y="104">long: 64</text>
<rect class="c-alt" x="330" y="20" width="290" height="92" rx="8"/><text class="t t-b" x="344" y="44">sum of three reduced values</text><text class="t-s" x="344" y="66">int: −294967271</text><text class="t-s" x="344" y="86">long: 1000000004</text><text class="t-s" x="344" y="104">(two reduced values still fit)</text>
<rect class="c-alt" x="20" y="128" width="290" height="92" rx="8"/><text class="t t-b" x="34" y="152">difference of two counts</text><text class="t-s" x="34" y="174">(3 − 10) % MOD = −7</text><text class="t-s" x="34" y="194">Math.floorMod(3 − 10, MOD)</text><text class="t-s" x="34" y="212">= 1000000000</text>
<rect class="c-alt" x="330" y="128" width="290" height="92" rx="8"/><text class="t t-b" x="344" y="152">loop counter in int</text><text class="t-s" x="344" y="174">p *= 10 while p &lt;= 2 · 10⁹</text><text class="t-s" x="344" y="194">wraps round, then</text><text class="t-s" x="344" y="212">ArithmeticException: / by zero</text>
</svg>`
    }
  ],
  example: {
    title: "No repeated digit in a range, digit 1s up to n, and the modular traps",
    tabs: [
      { label: "UniqueDigits.java", file: "practice/examples/m23-l6/UniqueDigits.java",
        output: "1 to 100: 90\nrandom ranges: 300 of 300 match counting one by one\n1 to 10^18: 8877690\n" },
      { label: "DigitOnes.java", file: "practice/examples/m23-l6/DigitOnes.java",
        output: "n = 1 to 100000: 100000 of 100000 match counting digit by digit\nn = 13: 6, n = 10^9: 900000001\nn = 2000000000 with long: 2800000000\nn = 2000000000 with int: ArithmeticException: / by zero\n" },
      { label: "ModCounts.java", file: "practice/examples/m23-l6/ModCounts.java",
        output: "int product:  808348673\nlong product: 64\nint sum of two:   1000000005, long: 1000000005\nint sum of three: -294967271, long: 1000000004\n(hi - lo) % MOD = -7, Math.floorMod = 1000000000\nMath.multiplyExact: integer overflow\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. <code>UniqueDigits</code> answers 1 to 100 with 90 (9 one-digit numbers and 9 · 9 two-digit ones; 100 repeats its 0), and 1 to 10¹⁸ with 8 877 690, because no number with 11 or more digits can avoid repeating one; the memo has at most 19 · 1 024 loose states. <code>DigitOnes</code> prints 6 for n = 13 (1, 10, 11 twice, 12, 13), and its <code>int</code> copy fails only when n passes about 1.4 · 10⁹, far outside the usual tests, which is exactly why such bugs survive.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>How many positive integers up to 75 can be written using only the digits 2 and 7 (each as often as you like)?</p>`,
      answer: "5", accept: ["5", "five"],
      explain: `<p>One digit: 2 and 7. Two digits: the first digit 2 is below 7, so the second is free: 22, 27; the first digit 7 copies n's 7 and stays tight, so the second must be at most 5: only 72. Total 2 + 2 + 1 = 5. <code>DigitSet75.java</code> lists them by brute force: <code>5 [2, 7, 22, 27, 72]</code>.</p>` },
    { type: "choose", q: `<p>In <code>UniqueDigits</code>, only states that are not tight (and have started) are memoised. Why is that enough?</p>`,
      options: [
        { t: "A tight state follows n's own prefix, so there is at most one per position; only loose states repeat", ok: true, why: "Each position has one tight state, so caching it saves nothing, while a loose state (pos, mask) is reached from many prefixes." },
        { t: "Tight states always return 0", ok: false, why: "They return the count of numbers that continue n's prefix, which is usually not 0." },
        { t: "Memoising tight states would give wrong answers", ok: false, why: "It would be correct, just pointless; the key would have to include tight, and it would hit at most once." },
        { t: "Java cannot store boolean keys in an array", ok: false, why: "A boolean can be an extra array dimension; the reason is that tight states do not repeat." }
      ] },
    { type: "fixbug", q: `<p>This range count is reduced modulo 10⁹ + 7 and is sometimes negative. Fix the line.</p>`,
      code: "long hi = countUpTo(b);        // already reduced modulo MOD\nlong lo = countUpTo(a - 1);    // already reduced modulo MOD\nlong total = (hi - lo) % MOD;",
      answer: "long total = Math.floorMod(hi - lo, MOD);",
      accept: ["long total = Math.floorMod(hi - lo, MOD);", "long total = (hi - lo + MOD) % MOD;", "Math.floorMod(hi - lo, MOD)", "(hi - lo + MOD) % MOD", "long total = ((hi - lo) % MOD + MOD) % MOD;"],
      explain: `<p>Both counts are reduced, so the reduced hi can be smaller than the reduced lo even though the true count of b is larger, and Java's <code>%</code> keeps the sign of the left side. <code>ModCounts.java</code> prints −7 for <code>(3 − 10) % MOD</code> and 1000000000 for <code>Math.floorMod</code>. Adding MOD before reducing works too, because both values are already in [0, MOD).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m23-l6/DigitSet75.java", run: true, output: "5 [2, 7, 22, 27, 72]\n" }
  ],
  mistakes: [
    { mistake: `<p>Counting only numbers as long as n.</p>`, fix: `<p>Every shorter number is below n too: digits {1} and n = 10 must count the 1 (P0902#w1 answers 0). Add the shorter lengths first, or let a <i>started</i> flag allow leading zeros.</p>` },
    { mistake: `<p>Carrying on with the tight walk after n's digit is missing from the set.</p>`, fix: `<p>Once no allowed digit equals n's digit, no candidate can stay equal to n's prefix, so the walk must stop (P0902#w2 keeps counting and answers 7 instead of 4 for {1, 3} and 25). The loop condition is "while tight".</p>` },
    { mistake: `<p>Forgetting n itself.</p>`, fix: `<p>If every digit of n is allowed, the walk stays tight to the end and n is one more number (P0902#w3 answers 3 for {1, 2} and 12). Add 1 when the walk survives every position.</p>` },
    { mistake: `<p>Treating leading zeros as digits.</p>`, fix: `<p>If 7 is built as 007, a "no repeated digit" rule sees two zeros and wrongly rejects it. Keep a <i>started</i> flag, and leave the mask unchanged while only zeros have been placed.</p>` },
    { mistake: `<p>Doing modular arithmetic in <code>int</code>, or taking a difference with <code>%</code>.</p>`, fix: `<p>Products of reduced values need <code>long</code>, three reduced values overflow an <code>int</code> sum, and <code>(a − b) % MOD</code> can be negative. Use <code>long</code>, reduce after each step, and finish with <code>Math.floorMod</code>.</p>` }
  ],
  production: `<p>Counting numbers by their digits shows up whenever identifiers carry rules. A payment-card number must pass the Luhn checksum, a condition on a weighted digit sum modulo 10, so "how many numbers in this issuer's range are valid card numbers" is a digit DP with the remainder as its extra state; the same goes for check digits in bar codes and ISBNs. Planning the space of codes that avoid confusing patterns, such as repeated or ambiguous digits on printed tickets, is the distinct-digits count of this lesson. The overflow traps matter far beyond contests: the most famous web example is YouTube's view counter, which Google reported had to be upgraded from a 32-bit to a 64-bit integer in 2014 when one music video approached 2³¹ − 1 views. Java gives you <code>Math.addExact</code> and <code>Math.multiplyExact</code>, which throw instead of wrapping, and <code>BigInteger</code> for values that do not fit in 64 bits; for money, use integer paise or <code>BigDecimal</code>, never <code>double</code>.</p>`,
  deeper: `<p><b>Remainders as the extra state.</b> AtCoder DP Contest S counts the numbers from 1 to K whose digit sum is a multiple of D, with K up to 10<sup>10000</sup> given as a string and D ≤ 100. The state is (position, digit sum mod D, tight), so the work is about 10⁴ positions × 100 remainders × 10 digits = 10⁷ steps, with every count reduced modulo 10⁹ + 7. The template's <code>countDigitSum</code> shows the iterative form with an exact digit sum; changing "sum" to "sum mod D" is the whole adaptation.</p>
<p><b>Finding the k-th number with a property.</b> The same counts answer "which is the k-th valid number?": walk the positions from the left and, at each one, try digits in increasing order, skipping a digit whenever the count of valid numbers that start with it is smaller than what remains of k. This "unranking" is how you jump straight to page 10 000 of a sorted list of codes.</p>
<p><b>Other bases.</b> In base 2 the digits are bits: counting the numbers up to n with exactly k set bits is a binary digit DP, or a sum of binomial coefficients over the positions where n has a 1. CSES 1086 Writing Numbers combines a digit count like 233 with a binary search on the answer.</p>
<p><b>Division modulo a prime.</b> Counting formulas often divide (a binomial coefficient is n! / (k! (n − k)!)). Modulo a prime p, dividing by a means multiplying by a<sup>p − 2</sup> (Fermat's little theorem), computed by fast exponentiation, or <code>BigInteger.modInverse</code>; precompute factorials and inverse factorials once for O(1) binomials (M26).</p>`,
  interview: {
    answer: `<p>"Counting numbers in a range with a digit property, up to 10¹⁸, so I can't loop. First I turn the range into f(hi) minus f(lo − 1), where f counts from zero to a bound. For f, I build numbers digit by digit from the left against the bound's digits, with a recursion whose state is the position, a tight flag that says whether the digits so far equal the bound's prefix, a started flag for leading zeros, and whatever the property needs, here the set of digits used as a 10-bit mask. At each position I try every digit up to 9, or up to the bound's digit while tight; a smaller digit makes the rest free. Loose states repeat, so I memoise them on position and mask, about 19 times 1 024 states with 10 transitions each, so it's tiny. Correctness: every number up to the bound is either equal to it or first goes below it at exactly one position, so each is counted once. If the answer is asked modulo 10⁹ + 7, I use long, reduce after every operation, and floorMod the final difference. I'd test against a brute force on small ranges, including bounds like 100 and 1000 that end in zeros."</p>`,
    followups: [
      { q: "How would you handle a bound with 10⁵ digits?", a: "Keep it as a String and walk its characters; never parse it. The state space is positions × extra state × 2, so it must be iterative (a table per position, as in the template) rather than deep recursion, and all counts are taken modulo the prime." },
      { q: "Why is the subtraction f(hi) − f(lo − 1) dangerous modulo a prime?", a: "Both values are reduced, so the reduced f(hi) can be smaller than the reduced f(lo − 1), and Java's % keeps the negative sign. Math.floorMod, or adding MOD before reducing, fixes it." }
    ]
  },
  recall: {
    line: "Count up to a bound and subtract; walk the digits from the left with (pos, tight, started, extra); a smaller digit frees the rest; memoise loose states; long, reduce every step, floorMod differences.",
    cards: [
      { front: "Which cues point to digit DP?", back: "\"How many integers in [lo, hi]\" with a property of their digits, and hi up to 10¹⁸ or given as a long string, so the numbers cannot be listed." },
      { front: "What is the tight flag, and what happens when a smaller digit is placed?", back: "Tight: the digits so far equal the bound's prefix, so the next digit is capped by the bound's digit. A smaller digit makes the number lower than the bound for good: every later position is free." },
      { front: "Cost of a memoised digit DP?", back: "positions × (extra states) × 2 tight × 2 started states, each trying up to 10 digits: for distinct digits about 19 · 1 024 · 10 steps; for digit sum mod D on a 10⁴-digit bound, 10⁴ · D · 10." },
      { front: "Where does overflow hide in counting modulo 10⁹ + 7 in Java?", back: "int products of reduced values; sums of three or more; (a − b) % MOD going negative; loop counters like p *= 10 in int; parsing a huge bound into a long." },
      { front: "Ones from 1 to n at place value p?", back: "(n / 10p) · p + min(max(n mod 10p − p + 1, 0), p); sum over p = 1, 10, 100, … with long arithmetic." }
    ]
  },
  references: [
    { title: "USACO Guide: Digit DP", url: "https://usaco.guide/gold/digit-dp" },
    { title: "AtCoder Educational DP Contest S: Digit Sum", url: "https://atcoder.jp/contests/dp/tasks/dp_s" },
    { title: "Java SE 21 API: Math.floorMod and Math.multiplyExact", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Math.html" }
  ],
  quick: [
    { type: "single", q: "Digits {2, 4, 6} and n = 4521. At position 0, n's digit is 4. How many numbers does placing the digit 2 there add?",
      options: [
        { t: "27", ok: true, why: "2 < 4, so the number is already below 4521 and the 3 later positions are free: 3³ = 27." },
        { t: "8", ok: false, why: "That counts the later positions with 2 choices; there are 3 allowed digits per position." },
        { t: "9", ok: false, why: "That is 3², as if only two positions followed; a 4-digit number has 3 positions after the first." },
        { t: "0, because 2 is not n's digit", ok: false, why: "A smaller digit is exactly what makes the rest free; only a bigger digit adds nothing." }
      ] },
    { type: "short", q: "In Java, what does (3 - 10) % 1000000007 evaluate to? (a number)",
      answers: ["-7", "−7"], why: "Java's % keeps the sign of the dividend, so the result is −7, not 1000000000. Math.floorMod(3 − 10, 1000000007) gives 1000000000." },
    { type: "single", q: "A range count [lo, hi] from a function f that counts the valid numbers in [0, n]. Which expression is right?",
      options: [
        { t: "f(hi) − f(lo − 1)", ok: true, why: "f(lo − 1) counts everything below lo, so the difference is exactly [lo, hi]." },
        { t: "f(hi) − f(lo)", ok: false, why: "That also removes lo itself, so a valid lo is missed." },
        { t: "f(hi − lo)", ok: false, why: "The property depends on the digits of the actual numbers, not on the length of the range." },
        { t: "f(hi) − f(lo) + 1", ok: false, why: "That adds lo back even when lo is not valid." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Count the integers in [lo, hi]\" (or up to n) with a property of their decimal digits",
      "Bounds like 10¹⁸, or a bound given as a string of thousands of digits",
      "Properties such as: only these digits, no repeated digit, no two equal neighbours, digit sum divisible by D, at most k non-zero digits",
      "\"Count how many times digit d is written from 1 to n\""
    ],
    not: [
      "Not when the range is small (up to about 10⁷): count one by one, it is simpler and obviously correct",
      "Not when a closed formula exists (all numbers of a length with free digits: d^L; strings of length n with fixed rules per position: fast power)",
      "Not when the property is about divisors or primes of the number rather than its digits (number theory, M26)",
      "Not when you need the numbers themselves, all of them: listing is output-bound, so generate them (backtracking)"
    ]
  },
  idea: "Count the numbers up to a bound by building them from the left, remembering only whether the prefix still equals the bound's prefix plus what the property needs, so whole blocks of numbers are counted in one step.",
  invariant: "// go(pos, extra, tight, started) == the number of ways to fill positions pos.. so that the whole number is ≤ n and has the property, given the state so far",
  correctness: `<p><b>Every number is counted once.</b> Take any number x with 0 ≤ x ≤ n, padded with leading zeros to n's length. Either x equals n, or there is a first position where x's digit is smaller than n's (it cannot be larger there, because x ≤ n). So the numbers up to n split into disjoint groups: n itself, and for each position pos and each digit below n's digit at pos, the numbers that copy n before pos, place that smaller digit, and continue freely. The tight walk counts exactly these groups, and each group's size is a free count: (choices) to the power of the positions left, or a memoised count when the property constrains the later digits.</p>
<p><b>The memo is sound.</b> When the prefix is loose, the number of valid completions depends only on the positions left and on the extra state (digit sum so far, the set of digits used), not on which earlier digits produced that state. So all prefixes that reach the same loose state have the same count, which is what the memo stores. Tight states are not shared, because only one prefix copies n.</p>
<p><b>Leading zeros.</b> With the started flag, the zeros before the first non-zero digit are not digits of the number, so a number with fewer digits than n is counted as n's length with leading zeros, exactly once, and its property is judged on its real digits.</p>
<p><b>Ones at a place.</b> At place value p the digit cycles 0 to 9 in runs of p numbers, so each full block of 10p numbers shows a 1 there exactly p times, and the last partial block shows it for the numbers whose value modulo 10p lies between p and 2p − 1, which is what the min-max term counts.</p>`,
  cost: `<p><b>The tight walk</b> (a digit set, no other rule): O(L · d) for L digits of n and d allowed digits, plus computing the powers, so O(10 · 10) for n ≤ 10⁹. Brute force over every number up to n is O(n · L), about 10¹⁰ digit checks for n = 10⁹ (P0902#w4 is that version).</p>
<p><b>The memoised DP.</b> States: positions × extra × tight × started; each tries up to 10 digits. Distinct digits: 19 positions × 2¹⁰ masks = 19 456 loose states, under 2 · 10⁵ transitions. Digit sum mod D on a 10⁴-digit string: 10⁴ × D × 10, so 10⁷ for D = 100. Memory is the memo array (<code>long[19][1024]</code> is about 156 KB), or two rows of the iterative table. The recursion is only as deep as the number of digits, 19 for a <code>long</code>; for a 10⁴-digit bound use the iterative table instead.</p>
<p><b>Ones from 1 to n.</b> One step per place value: O(log₁₀ n), about 10 steps for 10⁹, with <code>long</code> arithmetic throughout.</p>`,
  template: {
    file: "practice/templates/m23-l6.java",
    varies: `<p>What varies between problems: the <b>extra state</b> (nothing, the digit sum or its remainder, the previous digit, a mask of digits used, a count of non-zero digits), whether <b>leading zeros</b> matter (the started flag), the <b>bound's form</b> (a <code>long</code>, or a string walked character by character), and the <b>arithmetic</b> (exact <code>long</code> counts, or every step modulo 10⁹ + 7 with <code>floorMod</code> for the final difference).</p>`
  },
  trace: {
    widget: "dp", engine: "digit",
    input: { digits: ["2", "4", "6"], n: 4521 },
    intro: `<p>Count the numbers up to 4521 written only with the digits 2, 4 and 6. Predict the count of shorter numbers first, then walk 4521 from the left: at each position, predict what each allowed digit does: add a block of free numbers, keep the walk tight, or stop it. Watch position 1: n's digit 5 is not in the set, so the walk ends there even though two smaller digits still add their blocks.</p>`,
    second: { input: { digits: ["1", "3"], n: 31 }, columns: ["pos", "tight", "digit", "count"],
      intro: `<p>Now trace the digits 1 and 3 with n = 31 by hand: one row for each digit the walk tries, with <code>tight</code> and <code>count</code> after that digit is handled (the shorter numbers, 1 and 3, are already in <code>count</code> when the walk starts). Then say whether 31 itself is counted and give the final answer.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the memoised digit DP (no repeated digit)",
    code: "static long go(int pos, int mask, boolean tight, boolean started) {\n    if (pos == s.length()) return 1;\n    if ([[1]] && memo[pos][mask] >= 0) return memo[pos][mask];\n    int limit = tight ? [[2]] : 9;\n    long total = 0;\n    for (int d = 0; d <= limit; d++) {\n        boolean stillTight = [[3]];\n        if (!started && d == 0) total += go(pos + 1, mask, stillTight, false);\n        else if ((mask & (1 << d)) == 0) total += go(pos + 1, [[4]], stillTight, true);\n    }\n    if (!tight && started) memo[pos][mask] = total;\n    return total;\n}",
    blanks: [
      { answer: "!tight && started", options: ["!tight && started", "tight", "started"], why: "Only loose, started states repeat; reading a memo for a tight state would return the count of a loose one, which allows more digits." },
      { answer: "s.charAt(pos) - '0'", options: ["s.charAt(pos) - '0'", "s.charAt(pos)", "9"], why: "While tight, the digit is capped by the bound's digit as a number; charAt alone is the character code, 48 more than the digit." },
      { answer: "tight && d == limit", options: ["tight && d == limit", "d == limit", "tight"], why: "The number stays equal to the bound's prefix only if it was tight and copies the bound's digit; d == limit alone would make a loose number tight again." },
      { answer: "mask | (1 << d)", options: ["mask | (1 << d)", "mask + d", "1 << d"], why: "Add digit d to the set of digits used; 1 << d alone forgets the earlier digits." }
    ]
  },
  ladder: {
    warmup: ["P0902"],
    core: ["P0233"],
    stretch: ["ATDPS"],
    disguised: ["P1922"],
    deeper: [
      { title: "CSES 2220 Counting Numbers (no two neighbouring digits equal, in [a, b])", url: "https://cses.fi/problemset/task/2220" },
      { title: "CSES 1086 Writing Numbers (digit counts plus a binary search on the answer)", url: "https://cses.fi/problemset/task/1086" },
      { title: "Codeforces 1036C Classy Numbers (at most three non-zero digits, ranges up to 10¹⁸)", url: "https://codeforces.com/problemset/problem/1036/C" }
    ]
  },
  bugs: [{ ref: "P0902#w1" }, { ref: "P0902#w2" }, { ref: "P0902#w3" }],
  whatIf: [
    { q: "What if the bound had 10⁵ digits and the count was asked modulo 10⁹ + 7?", a: "Keep the bound as a String, use an iterative table over positions (two rows of the extra state plus the tight path), reduce every addition, and avoid recursion: 10⁵ nested calls would overflow the stack." },
    { q: "What if the question asked for the k-th smallest valid number instead of the count?", a: "Use the same counts to unrank: from the left, try digits in increasing order and subtract the count of valid numbers starting with each digit until k falls inside one; that digit is fixed, and you move to the next position." },
    { q: "What if the range were [lo, hi] with hi − lo ≤ 10⁶?", a: "Then just count one by one: 10⁶ numbers times 19 digits is fast, and the code is obviously right. Digit DP pays off when the range itself is huge." },
    { q: "What if the property were \"divisible by 7\" instead of a digit rule?", a: "Divisibility by 7 is a remainder you can update digit by digit (r = (10r + d) mod 7), so it is still a digit DP with the remainder as the extra state; for a plain count without other rules, ⌊hi/7⌋ − ⌊(lo − 1)/7⌋ is a formula." }
  ],
  contrast: {
    pattern: "number-theory",
    text: `<p><b>Digit DP or a formula?</b> If every position is free, or the rule fixes each position independently (even digits at even indices, primes at odd ones), the count is a product of choices, d<sup>L</sup> or a fast power modulo the prime, and no DP is needed: LeetCode 1922 is that case. If the property links digits to each other (no repeats, no equal neighbours, a total digit sum) or the bound cuts the last block short, you need the tight walk and, for linked digits, an extra state. The cue is a property that depends on more than one digit at once, together with a bound that is not a power of ten.</p>`
  }
};
