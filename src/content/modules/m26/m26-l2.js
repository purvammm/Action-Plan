// Lesson 26.2 · Number theory and geometry essentials. Outputs recorded with Java 21.0.13 from the
// files in practice/examples/m26-l2/ (BigInteger is used there only to check the long arithmetic).
const cell = (x, y, label, cls = "c-box", w = 70) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="28" rx="5"/><text class="t" x="${x + w / 2}" y="${y + 19}" text-anchor="middle">${label}</text>`;

// Diagram 1: 3^13 mod 1000 by squaring.
const powRows = [["1101", "1", "3", "9"], ["110", "0", "3", "81"], ["11", "1", "243", "561"], ["1", "1", "323", "721"]];
const powSvg = (() => {
  let out = `<text class="t-s" x="20" y="20">e in binary</text><text class="t-s" x="150" y="20">lowest bit</text><text class="t-s" x="262" y="20">result after</text><text class="t-s" x="392" y="20">base after</text>`;
  powRows.forEach((r, i) => {
    const y = 30 + i * 36;
    out += cell(14, y, r[0], "c-box", 96) + cell(150, y, r[1], r[1] === "1" ? "c-hl" : "c-mute", 70) + cell(262, y, r[2], r[1] === "1" ? "c-hl" : "c-box", 90) + cell(392, y, r[3], "c-box", 90);
  });
  out += `<text class="t-s" x="14" y="192">When the lowest bit of e is 1, multiply result by base; then square base and halve e. All mod 1000.</text>`;
  out += `<text class="t t-b" x="14" y="216">3^13 = 3^8 · 3^4 · 3^1 = 1 594 323, which ends in 323: four rounds.</text>`;
  return `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

// Diagram 2: the sign of the cross product.
const crossSvg = `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
<circle class="c-box" cx="80" cy="210" r="6"/><text class="t" x="60" y="236">Vapi a (0, 0)</text>
<circle class="c-box" cx="240" cy="170" r="6"/><text class="t" x="250" y="196">Valsad b (4, 1)</text>
<circle class="c-hl" cx="320" cy="10" r="6"/><text class="t" x="332" y="18">Navsari c (6, 5)</text>
<circle class="c-alt" cx="400" cy="130" r="6"/><text class="t" x="412" y="128">Bilimora (8, 2)</text>
<path class="ar" d="M 84 209 L 232 172"/>
<path class="ar" d="M 244 164 L 316 20"/>
<path class="ln-dash" d="M 246 168 L 394 132"/>
<text class="t-s" x="430" y="200">(b − a) × (c − a)</text>
<text class="t-s" x="430" y="218">= 4·5 − 1·6 = 14 &gt; 0: left turn</text>
<text class="t-s" x="430" y="236">a, b, Bilimora: 4·2 − 1·8 = 0</text>
<text class="t-s" x="430" y="254">collinear; swap b and c: −14</text>
</svg>`;

export default {
  id: "m26-l2",
  minutes: 60,
  label: "Good to know",
  prereqs: ["m02-l1", "m04-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some problems are mostly arithmetic, and a handful of tools covers nearly all of them. Euclid's rule finds the greatest common divisor in a few steps. Working "modulo m" keeps huge counts small, as long as you reduce after every addition and multiplication and never divide. Powers come from repeated squaring, division under a prime modulus becomes multiplication by an inverse, and one sieve finds every prime up to n at once. For points on a grid, a cross product tells a left turn from a right turn, and squared distances compare lengths with no square roots.</p>`,
  analogy: {
    text: `<p>Modular arithmetic is the station clock. Four hours after 10 o'clock it is 2 o'clock, not 14, and you can add or multiply times on the clock face without ever writing a big number: only the position on the dial matters. A count "modulo 10<sup>9</sup> + 7" is a clock with 10<sup>9</sup> + 7 positions.</p>`,
    limit: `<p>Division does not survive on every clock. On a 12-hour dial 2 × 3 and 2 × 9 both show 6, so "6 divided by 2" has no single answer. Division works only when the divisor shares no factor with the number of positions, which is why course problems use a prime modulus such as 10<sup>9</sup> + 7.</p>`
  },
  how: `<p><b>gcd and lcm.</b> Euclid's rule says <code>gcd(a, b) = gcd(b, a mod b)</code> and <code>gcd(a, 0) = a</code>. The larger number at least halves every two steps, so the loop takes O(log min(a, b)) steps; consecutive Fibonacci numbers are the slowest case. The least common multiple is <code>a / gcd(a, b) * b</code>, dividing first so that the intermediate product stays small, in <code>long</code>. Two Rail Saathi locals that leave platform 1 together every 12 and every 18 minutes are together again after lcm(12, 18) = 36 minutes. Java has no <code>Math.gcd</code>; write the loop, or use <code>BigInteger.gcd</code> for big values. The gcd of an array is a fold, <code>g = gcd(g, x)</code>, and LeetCode 1979 asks only for gcd(min, max).</p>
<p><b>The rules of arithmetic modulo m.</b> When a statement says "return the answer modulo 10<sup>9</sup> + 7", the answer itself is too big for a <code>long</code>, so you keep every intermediate value reduced:</p>
<table>
<thead><tr><th>Operation</th><th>Safe Java</th><th>Why</th></tr></thead>
<tbody>
<tr><td>a + b</td><td><code>(a + b) % m</code></td><td>both below m, so the sum is below 2m</td></tr>
<tr><td>a − b</td><td><code>Math.floorMod(a - b, m)</code> or <code>(a - b + m) % m</code></td><td>Java's <code>%</code> keeps the sign of the left side (lesson 2.1)</td></tr>
<tr><td>a × b</td><td><code>a * b % m</code> in <code>long</code></td><td>(10<sup>9</sup> + 6)² ≈ 10<sup>18</sup> fits in a <code>long</code>, not in an <code>int</code></td></tr>
<tr><td>a / b</td><td><code>a * inverse(b) % m</code></td><td>(a / b) mod m is not (a mod m) / (b mod m)</td></tr>
</tbody>
</table>
<p>The multiplication row decides the modulus too: (m − 1)² must fit below 2<sup>63</sup>, so m must stay under about 3 × 10<sup>9</sup>. Common choices, 10<sup>9</sup> + 7 and 998 244 353, are primes well inside that.</p>
<p><b>Fast modular exponentiation.</b> To compute a<sup>e</sup> mod m, read e in binary. Keep <code>result</code> and <code>base</code>; while e &gt; 0, multiply result by base when the lowest bit of e is 1, then square base and halve e (first diagram). That is O(log e) multiplications instead of e: 50 rounds for e = 10<sup>15</sup>, which is what LeetCode 1922 needs. It is the loop version of the halving recursion in lesson 4.4, with a modulus.</p>
<p><b>Modular inverses with Fermat's little theorem.</b> For a prime p and any a not divisible by p, a<sup>p−1</sup> ≡ 1 (mod p). Split one factor off: a · a<sup>p−2</sup> ≡ 1, so a<sup>p−2</sup> mod p is the inverse of a, one fast exponentiation. The inverse of 3 modulo 7 is 3<sup>5</sup> mod 7 = 5, and indeed 3 · 5 = 15 ≡ 1. Two conditions, both easy to forget: the modulus must be prime, and a must not be a multiple of it (0 has no inverse).</p>
<p><b>nCr modulo a prime.</b> C(n, r) = n! / (r! (n − r)!), and division becomes multiplication by inverses. Precompute <code>fact[i]</code> for i up to n in O(n), then <code>invFact[n] = fact[n]<sup>p−2</sup></code> with one exponentiation and <code>invFact[i - 1] = invFact[i] · i</code> downwards. Each query is then three multiplications: <code>fact[n] · invFact[r] · invFact[n - r]</code>. <code>NumberTools.java</code> checks C(100 000, 500) mod p against the exact value computed with <code>BigInteger</code>. This needs p &gt; n, so that no factorial is a multiple of p. For small n and any modulus, Pascal's triangle (<code>C[n][r] = C[n-1][r-1] + C[n-1][r]</code>) needs only additions.</p>
<p><b>The sieve of Eratosthenes.</b> To find every prime below n, keep <code>boolean[] composite</code> and walk p upwards. If p is not crossed out, it is prime, and you cross out its multiples starting at p · p: every smaller multiple p · q with q &lt; p has a smaller prime factor and is crossed out already. Once p · p ≥ n you can stop, because every composite below n has a prime factor whose square is below n. Write the bound as <code>(long) p * p &lt; n</code> or <code>p &lt;= n / p</code>, so that it cannot overflow. The visualiser below runs exactly this loop.</p>
<p><b>Factorial trailing zeroes (LeetCode 172).</b> A trailing zero is a factor 10 = 2 × 5, and n! has far more factors 2 than 5, so count the fives: every multiple of 5 gives one, every multiple of 25 one more, and so on: <code>n/5 + n/25 + n/125 + …</code> (Legendre's formula). 100! has 24, in O(log n) steps, without computing its 158 digits.</p>
<p><b>Cross products and orientation.</b> For points a, b and c, <code>(b - a) × (c - a) = (bx - ax)(cy - ay) - (by - ay)(cx - ax)</code> is positive when a → b → c turns left (counter-clockwise), negative when it turns right, and 0 when the three points are collinear (second diagram). It needs only subtractions and multiplications, so integer coordinates give an exact answer. Use <code>long</code>: with coordinates up to 10<sup>9</sup> each term can reach 4 × 10<sup>18</sup>, which fits below <code>Long.MAX_VALUE</code> ≈ 9.2 × 10<sup>18</sup> but not in an <code>int</code>. Orientation tests are the building block of segment intersection, convex hulls and polygon area.</p>
<p><b>Comparing distances without floating-point error.</b> To decide which of two points is nearer, compare squared distances <code>dx * dx + dy * dy</code> in <code>long</code>: the square root is increasing, so the order is the same, and no rounding happens. A <code>double</code> holds every integer exactly only up to 2<sup>53</sup> ≈ 9 × 10<sup>15</sup>. <code>Geometry.java</code> has two depots whose squared distances, about 10<sup>17</sup>, differ by 1: the <code>long</code> comparison sees it, while <code>Math.sqrt</code> returns the same double for both and the doubles of the squares are equal too.</p>`,
  diagrams: [
    { id: "fast-power", title: "Fast exponentiation: 3^13 mod 1000 in four rounds",
      alt: "A table with four rows, one per round. Round 1: e is 1101 in binary, its lowest bit is 1, result becomes 3, base becomes 9. Round 2: e is 110, lowest bit 0, result stays 3, base becomes 81. Round 3: e is 11, lowest bit 1, result becomes 243, base becomes 561 (6561 mod 1000). Round 4: e is 1, lowest bit 1, result becomes 323 (243 times 561 mod 1000), base becomes 721. 3 to the 13 is 3 to the 8 times 3 to the 4 times 3, and the exact value 1 594 323 ends in 323.",
      svg: powSvg },
    { id: "orientation", title: "The sign of the cross product: left, right or collinear",
      alt: "Points on a survey grid: Vapi a at (0, 0), Valsad b at (4, 1), Navsari c at (6, 5) and Bilimora at (8, 2). An arrow goes from Vapi to Valsad and on to Navsari, turning left. (b − a) cross (c − a) = 4 times 5 minus 1 times 6 = 14, positive, so a left turn. Bilimora lies on the extension of Vapi to Valsad: the cross product is 4 times 2 minus 1 times 8 = 0, collinear. Swapping b and c gives −14, a right turn.",
      svg: crossSvg }
  ],
  example: {
    title: "Timetables, booking codes and survey points",
    tabs: [
      { label: "NumberTools.java", file: "practice/examples/m26-l2/NumberTools.java",
        output: "together again after 36 minutes\ngcd of coach lengths 84, 126, 210: 42\n36^12 mod p = 152947761, BigInteger agrees: true\ninverse of 3 mod 7 = 5\ninverse of 2 mod p = 500000004, check: 1\nhalts: C(40, 5) = 658008\nC(100000, 500) mod p = 115855765, exact value mod p = 115855765\ntrailing zeros of 100!: 24 by formula, 24 by counting 158 digits\nprimes below 10^6: 78498\n" },
      { label: "Geometry.java", file: "practice/examples/m26-l2/Geometry.java",
        output: "Vapi -> Valsad -> Navsari: cross = 14, turn left\nVapi -> Valsad -> Bilimora: cross = 0, turn none: collinear\nVapi -> Navsari -> Valsad: cross = -14, turn right\nsquared distances: 99999999989350756 and 99999999989350757\nlong comparison says A is nearer: true\nMath.sqrt gives 3.16227766E8 and 3.16227766E8, equal: true\nas doubles the squares are equal: true\nlargest cross product term: 4000000000000000000 < Long.MAX_VALUE 9223372036854775807\n" }
    ],
    note: `<p>Run them with <code>java --source 21 NumberTools.java</code> and <code>java --source 21 Geometry.java</code>. <code>NumberTools</code> times two locals with lcm, cuts coach lengths with gcd, counts 12-character booking codes over 36 symbols modulo 10<sup>9</sup> + 7 and checks the result against <code>BigInteger.modPow</code>, inverts 3 modulo 7 and 2 modulo p, chooses 5 halts out of 40 stations (658 008 ways, small enough to be exact), checks a large binomial against <code>BigInteger</code>, counts the zeros of 100! two ways and sieves the 78 498 primes below 10<sup>6</sup>. <code>Geometry</code> classifies turns on a new line from survey points in metres, then compares two depots whose coordinates are in millimetres: only the <code>long</code> comparison can tell their distances apart.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Using Fermat's little theorem, what is the inverse of 3 modulo 7, the number x in 0..6 with 3 · x ≡ 1 (mod 7)?</p>`,
      answer: "5", accept: ["5", "x = 5", "five"],
      explain: `<p>3<sup>7−2</sup> = 3<sup>5</sup> = 243, and 243 = 34 · 7 + 5, so the inverse is 5. Check: 3 · 5 = 15 = 2 · 7 + 1. <code>NumberTools.java</code> prints <code>inverse of 3 mod 7 = 5</code> from <code>powMod(3, 5, 7)</code>.</p>` },
    { type: "choose", q: `<p>An online assessment asks for C(n, r) modulo 10<sup>9</sup> + 7 for 10<sup>5</sup> queries with n up to 10<sup>6</sup>. Which approach fits?</p>`,
      options: [
        { t: "Factorials and inverse factorials up to 10^6, then three multiplications per query", ok: true, why: "O(n) to build plus one exponentiation, then O(1) per query; the modulus is prime and larger than n, so every inverse exists." },
        { t: "Pascal's triangle up to row 10^6", ok: false, why: "That is about 5 × 10^11 cells: far too much time and memory. Pascal's triangle is for small n or a modulus that is not prime." },
        { t: "Compute n! / (r! (n − r)!) in long, then take it modulo p", ok: false, why: "21! already overflows a long, and reducing the factorials first makes the division meaningless: (a / b) mod p is not (a mod p) / (b mod p)." },
        { t: "BigInteger factorials for every query", ok: false, why: "Exact, but each factorial of 10^6 has millions of digits; 10^5 queries would take hours." }
      ] },
    { type: "fixbug", q: `<p>Two signal cycles of 99 991 and 99 989 seconds start together. This line prints 1408065507 instead of their least common multiple. Fix it.</p>`,
      code: "int a = 99_991, b = 99_989;\nlong lcm = a * b / gcd(a, b);",
      answer: "long lcm = (long) a / gcd(a, b) * b;",
      accept: ["long lcm = (long) a / gcd(a, b) * b;", "long lcm = (long) a / gcd(a, b) * b", "long lcm = a / gcd(a, b) * (long) b;", "long lcm = (long) a * b / gcd(a, b);"],
      explain: `<p><code>a * b</code> is computed in <code>int</code> and overflows before the result is widened to <code>long</code>: 9 998 000 099 − 2 · 2<sup>32</sup> = 1 408 065 507. Widen before multiplying, and divide first so the product stays as small as possible. <code>LcmOverflow.java</code> prints <code>wrong: 1408065507</code> and <code>right: 9998000099</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m26-l2/LcmOverflow.java", run: true, output: "wrong: 1408065507\nright: 9998000099\n" }
  ],
  mistakes: [
    { mistake: `<p>Multiplying two residues in <code>int</code>: <code>(a * b) % MOD</code> with <code>int a, b</code>.</p>`,
      fix: `<p>Both are below 10<sup>9</sup> + 7, so the product can reach about 10<sup>18</sup> and overflows an <code>int</code> long before the <code>%</code> runs. Keep residues in <code>long</code>, or cast one factor: <code>(long) a * b % MOD</code>.</p>` },
    { mistake: `<p>Subtracting under a modulus and using the result as an index or a hash.</p>`,
      fix: `<p>In Java <code>(a - b) % m</code> is negative when a &lt; b, so two equal residues can look different. Use <code>Math.floorMod(a - b, m)</code> or <code>(a - b + m) % m</code> with a and b already reduced.</p>` },
    { mistake: `<p>Dividing under a modulus, <code>(total / k) % MOD</code> after <code>total</code> was reduced, or using Fermat with a modulus that is not prime.</p>`,
      fix: `<p>Once values are reduced, ordinary division means nothing. Multiply by the inverse, <code>total * powMod(k, MOD - 2, MOD) % MOD</code>, which needs a prime modulus and k not divisible by it; otherwise use the extended Euclidean algorithm (Go deeper) or avoid division altogether.</p>` },
    { mistake: `<p>Sieve bounds: counting primes up to n inclusive when the problem says "less than n", or an outer loop whose <code>p * p</code> overflows.</p>`,
      fix: `<p>Read the contract twice: LeetCode 204 counts primes strictly below n (P0204#w2 counts 5 itself). Loop while <code>(long) p * p &lt; n</code>, and start the inner loop at <code>p * p</code>, which is safe once the outer test passed (P0204#w3 shows the overflow).</p>` },
    { mistake: `<p>Using <code>double</code> where integers are exact: <code>Math.sqrt</code> to compare distances, <code>Math.pow</code> for big powers, or <code>==</code> on two computed doubles.</p>`,
      fix: `<p>Doubles hold integers exactly only up to 2<sup>53</sup>; <code>Geometry.java</code> shows two different squared distances near 10<sup>17</sup> that become the same double. Compare squared distances in <code>long</code>, and use the modular loop instead of <code>Math.pow</code>.</p>` }
  ],
  production: `<p>Public-key cryptography is modular exponentiation with numbers of thousands of bits: RSA signatures and Diffie–Hellman key exchange are a<sup>e</sup> mod m with the same square-and-multiply loop, and Java's <code>BigInteger.modPow</code> and <code>modInverse</code> provide it (production code uses vetted libraries and constant-time implementations rather than this loop). Check digits on identifiers are modular arithmetic too: the last digit of an ISBN-13 makes a weighted sum divisible by 10, so a single mistyped digit is caught. Random number generators are modular: <code>java.util.Random</code> is a linear congruential generator, x ← (a·x + c) mod 2<sup>48</sup>, according to its documentation; the practice problem RS29 is a cousin of it.</p>
<p>Geometry code in mapping and GIS libraries, such as the JTS Topology Suite for Java, is built on the orientation test of this lesson, with extra-precision arithmetic because survey coordinates arrive as doubles. Nearest-neighbour searches (k-d trees, spatial indexes) compare squared distances in their inner loops so that no square root is taken per comparison. Rail Saathi's planning tools work in integer millimetres or metres for exactly this reason: integer coordinates make "is this point on the line?" an exact question.</p>`,
  deeper: `<p><b>Inverses when the modulus is not prime.</b> The extended Euclidean algorithm finds x and y with a·x + m·y = gcd(a, m). If the gcd is 1, x mod m is the inverse of a; if it is not 1, a has no inverse modulo m. It runs in O(log m) like Euclid's loop and works for any modulus, which Fermat does not.</p>
<p><b>Euler and Lucas.</b> Fermat's theorem generalises to a<sup>φ(m)</sup> ≡ 1 (mod m) for a coprime to m, where φ(m) counts the numbers below m coprime to it (Euler's theorem). It lets you reduce huge exponents: CSES 1712 asks for a<sup>b<sup>c</sup></sup> mod p, where b<sup>c</sup> can be reduced modulo p − 1 first. For C(n, r) with n ≥ p, Lucas' theorem multiplies the binomials of the base-p digits of n and r.</p>
<p><b>Sieves that do more.</b> Storing the smallest prime factor of every number instead of a boolean lets you factorise any number below n in O(log n) steps by repeated division. A linear sieve crosses out each composite exactly once, in O(n). For n too large for one array, a segmented sieve processes blocks of about √n numbers using the primes up to √n. For a single number, trial division up to √n, or the Miller–Rabin test behind <code>BigInteger.isProbablePrime</code>, beats any sieve.</p>
<p><b>More geometry from the cross product.</b> Two segments intersect when each one's endpoints lie on different sides of the other (four orientation tests, plus a collinear special case). The shoelace formula gives twice a polygon's area as the sum of cross products of consecutive vertices, an integer for integer points. Andrew's monotone chain builds a convex hull by sorting the points and keeping only left turns, in O(n log n). The CSES Geometry section practises all three.</p>`,
  interview: {
    answer: `<p>"Counting primes below n is a sieve question once n is large, because trial division of every number costs about n times root n. I keep a boolean array of composites and walk p upwards. When p isn't crossed out it's prime, and I cross out its multiples starting at p squared, because every smaller multiple has a smaller prime factor and is already crossed out. The invariant is that when the loop reaches p, every composite below n with a prime factor smaller than p is marked, so an unmarked p is prime. I can stop once p squared reaches n, and I write that test in long so it can't overflow. The cost is n log log n time, basically linear, and n bytes of memory; for n of 5 million that's 5 megabytes. Then I count the unmarked numbers from 2 to n minus 1, because the problem says strictly less than n. If the question had asked for a count modulo 10 to the 9 plus 7 instead, I'd reduce after every addition and multiplication in long, and replace any division by multiplying with an inverse from Fermat's little theorem."</p>`,
    followups: [
      { q: "What if n were 10^10?", a: "One boolean array would need 10 GB. I'd use a segmented sieve: find the primes up to 10^5 first, then sieve the range in blocks of about 10^5 numbers, crossing out each block with those primes, so memory stays O(√n) and time stays about n log log n." },
      { q: "Why is the modular inverse a^(p−2)?", a: "Fermat's little theorem says a^(p−1) ≡ 1 mod p for a prime p and a not divisible by p. Writing a^(p−1) as a · a^(p−2) shows that a^(p−2) times a is 1, so it is the inverse, and fast exponentiation computes it in O(log p) multiplications." }
    ]
  },
  recall: {
    line: "gcd by Euclid; reduce mod m after every + and * in long; never divide, multiply by a^(p−2); powers by squaring; sieve from p * p; cross products and squared distances stay exact in long.",
    cards: [
      { front: "Which statement cue points to modular arithmetic, and what is the first rule?", back: "\"Return the answer modulo 10^9 + 7\": reduce after every addition and multiplication, multiply in long, and never divide (use an inverse)." },
      { front: "Invariant of fast modular exponentiation?", back: "result · base^e ≡ a^E (mod m) after every round; e halves each round, so O(log E) multiplications." },
      { front: "When is a^(p−2) mod p the inverse of a?", back: "When p is prime and a is not a multiple of p (Fermat's little theorem). Otherwise use the extended Euclidean algorithm, which needs gcd(a, m) = 1." },
      { front: "Cost of the sieve of Eratosthenes below n, and why start at p · p?", back: "O(n log log n) time and n booleans. Smaller multiples p · q (q < p) have a smaller prime factor and are crossed out already." },
      { front: "How do you tell a left turn from a right turn at b on the path a → b → c?", back: "The sign of (bx − ax)(cy − ay) − (by − ay)(cx − ax): positive left, negative right, 0 collinear. Compute it in long; coordinates of 10^9 give terms of 4 × 10^18." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Binary exponentiation", url: "https://cp-algorithms.com/algebra/binary-exp.html" },
    { title: "CP-Algorithms: Modular multiplicative inverse", url: "https://cp-algorithms.com/algebra/module-inverse.html" },
    { title: "CP-Algorithms: Sieve of Eratosthenes", url: "https://cp-algorithms.com/algebra/sieve-of-eratosthenes.html" }
  ],
  quick: [
    { type: "single", q: "a = 2 and b = 5 are residues modulo 7. Which Java expression gives (a − b) mod 7 as a value in 0..6?",
      options: [
        { t: "Math.floorMod(a - b, 7)", ok: true, why: "floorMod returns a result with the sign of the divisor: 4 here." },
        { t: "(a - b) % 7", ok: false, why: "Java's % keeps the sign of the dividend: −3." },
        { t: "Math.abs(a - b) % 7", ok: false, why: "That is 3, the residue of b − a, not of a − b." },
        { t: "(a - b) / 7", ok: false, why: "Division gives the quotient (0 here), not the remainder." }
      ] },
    { type: "short", q: "What is gcd(84, 126)?",
      answers: ["42"], why: "126 mod 84 = 42, then 84 mod 42 = 0, so gcd(84, 126) = gcd(84, 42) = gcd(42, 0) = 42." },
    { type: "single", q: "Why does the sieve start crossing out the multiples of a prime p at p · p?",
      options: [
        { t: "Every smaller multiple p · q with q < p has a prime factor smaller than p, so it is crossed out already", ok: true, why: "q < p has a prime factor below p, and that prime crossed out p · q earlier." },
        { t: "Numbers below p · p are all prime", ok: false, why: "False: for p = 7, 8 and 9 are below 49 and composite; they were crossed out by 2 and 3." },
        { t: "It is only a speed-up that can skip some composites", ok: false, why: "It skips no composite: the argument above shows each one was handled by its smallest prime factor." },
        { t: "To avoid crossing out p itself", ok: false, why: "Starting at 2p would also avoid p; p · p is chosen because every multiple below it is done." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Return the answer modulo 10^9 + 7\" (counts that explode: arrangements, paths, strings)",
      "Powers with a huge exponent (n up to 10^15 or 10^18), or \"count strings of length n\" with a fixed choice per position",
      "\"Choose\", \"number of ways to pick\", grid paths without obstacles: nCr modulo a prime",
      "\"Count the primes below n\" or many factorisations with n up to about 10^7",
      "\"Every k minutes\", \"together again\", equal pieces: gcd and lcm",
      "Integer points: left or right turn, collinear, nearest point, polygon area"
    ],
    not: [
      "Not when the numbers stay small: 20! fits in a long, so compute directly instead of reducing",
      "Not for one primality test of a number up to 10^12: trial division up to √n (10^6 steps) beats a sieve of 10^12",
      "Not for division when the modulus is not prime: Fermat gives wrong inverses; use the extended Euclidean algorithm or avoid division (Pascal's triangle)",
      "Not when the count depends on obstacles or weights: that is DP, with modular additions inside"
    ]
  },
  idea: "Keep every value small by reducing modulo m after each addition and multiplication, replace division by multiplication with an inverse, get powers by repeated squaring, find all primes with one sieve, and keep geometry in exact integers with cross products and squared distances.",
  invariant: "// fast power: result * base^e == a^E (mod m); e halves every round, so the loop runs O(log E) times",
  correctness: `<p><b>Euclid's rule.</b> If d divides a and b, it divides <code>a mod b = a - q·b</code>; and if d divides b and <code>a mod b</code>, it divides <code>a = q·b + (a mod b)</code>. So (a, b) and (b, a mod b) have the same common divisors and the same greatest one. The second argument strictly decreases and stays non-negative, so the loop ends, at (g, 0), whose gcd is g.</p>
<p><b>Fast exponentiation</b> (loop invariant). <i>Initialisation:</i> result = 1, base = a, e = E, so result · base<sup>e</sup> = a<sup>E</sup>. <i>Maintenance:</i> if e is odd, result · base<sup>e</sup> = (result · base) · base<sup>e−1</sup>, which is what multiplying result by base does; then e − 1 is even and base<sup>e−1</sup> = (base²)<sup>(e−1)/2</sup>, which is what squaring base and halving e (with <code>e &gt;&gt;= 1</code>, which drops the low bit) does. Reducing modulo m after each multiplication keeps every equality modulo m, because (x mod m)(y mod m) ≡ xy. <i>Termination:</i> e halves each round, and at e = 0 the invariant says result ≡ a<sup>E</sup>.</p>
<p><b>Fermat's little theorem.</b> For a prime p and a not divisible by p, multiplying the residues 1, 2, …, p − 1 by a permutes them: a·x ≡ a·y forces x ≡ y, because p is prime and does not divide a. So the product of all a·x equals the product of all x: a<sup>p−1</sup>(p − 1)! ≡ (p − 1)!, and (p − 1)! is not divisible by p, so a<sup>p−1</sup> ≡ 1. Hence a · a<sup>p−2</sup> ≡ 1.</p>
<p><b>The sieve</b> (loop invariant). <i>Claim:</i> when the outer loop reaches p, every composite below n with a prime factor smaller than p is crossed out, and no prime is. <i>Initialisation:</i> at p = 2 there is no smaller prime and nothing is crossed out. <i>Maintenance:</i> if p is crossed out, it has a smaller prime factor, so its multiples are already handled. If not, p has no prime factor below p, so it is prime; crossing out p·p, p·p + p, … marks every composite whose smallest prime factor is p, because such a number is p·q with q ≥ p. Only multiples of p from p·p upwards are marked, so no prime is. <i>Termination:</i> any composite k &lt; n has a smallest prime factor q with q · q ≤ k &lt; n, so the loop reached q before stopping, and k is crossed out.</p>
<p><b>The cross product's sign.</b> For u = b − a and v = c − a, u × v = |u||v| sin θ, where θ is the angle from u to v measured counter-clockwise. It is positive exactly when v points to the left of u, negative to the right, and zero when they are parallel.</p>`,
  cost: `<p><b>gcd:</b> O(log min(a, b)) steps, each one <code>%</code> on <code>long</code>. <b>Fast power:</b> one squaring and at most one multiplication per bit of e: about 2 log<sub>2</sub> e operations, 100 for e = 10<sup>15</sup>, O(1) space. <b>Inverse:</b> one fast power, O(log p), about 60 multiplications for p = 10<sup>9</sup> + 7. <b>nCr table:</b> two loops of n multiplications plus one inverse: O(n + log p) time, two <code>long[]</code> of n + 1 entries (16 MB for n = 10<sup>6</sup>); each query O(1). <b>Pascal's triangle:</b> O(n²) time and space, for small n only. <b>Sieve:</b> a prime p crosses out at most n/p numbers, and the sum of n/p over the primes up to √n is about n ln ln n, so O(n log log n) time, close to linear; memory is one <code>boolean</code> per number, n bytes (a <code>java.util.BitSet</code> needs n/8 bytes but each access is slower). For n = 5 × 10<sup>6</sup>, LeetCode 204's limit, that is 5 MB, and the course's reference took about 20 ms in its recorded performance test. <b>Trailing zeros:</b> O(log<sub>5</sub> n) divisions. <b>Cross product and squared distance:</b> a few subtractions and two multiplications on <code>long</code>, O(1), with no rounding.</p>`,
  template: {
    file: "practice/templates/m26-l2.java",
    varies: `<p>What varies between problems: <b>the modulus</b> (10<sup>9</sup> + 7, 998 244 353, or a non-prime that rules out Fermat), <b>what is counted</b> (choices per position give a power, selections give nCr, constrained structures give DP with modular additions), <b>the size of n</b> (a sieve or factorial table up to n, or a formula with no table), <b>which sieve</b> (booleans, smallest prime factors, segments), and <b>the geometry primitive</b> (one orientation test, several for segment intersection, or a sum of them for an area).</p>`
  },
  trace: {
    widget: "array", engine: "sieve",
    input: { n: 50 },
    intro: `<p>The sieve below 50. For each p, predict whether it is still unmarked (then it is prime) and which number it crosses out first. Watch p = 4 and p = 6: they are composite, so they are skipped without crossing anything. Why may the loop stop after p = 7, although the primes 11 to 47 never get a turn?</p>`,
    second: { input: { n: 40 }, columns: ["p", "m"],
      intro: `<p>Now fill the table for n = 40 without the visualiser. Each row is a moment when the inner loop crosses out m for the prime p: write the first and the last number it crosses out for each prime. Which p is the last one to cross anything out, and why does the outer loop end at p = 7?</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in fast modular exponentiation",
    code: "static long powMod(long a, long e, long m) {\n    long result = 1, base = a % m;\n    while (e [[1]] 0) {\n        if ((e & 1) == 1) result = [[2]];\n        base = [[3]];\n        e [[4]];\n    }\n    return result;\n}",
    blanks: [
      { answer: ">", options: [">", ">=", "<"], why: "The loop runs while bits of e remain. With >= it never ends: e >>= 1 keeps 0 at 0." },
      { answer: "result * base % m", options: ["result * base % m", "result * base", "result + base % m"], why: "Reduce after every multiplication; without % m the product overflows a long after a few rounds. Adding is not multiplying." },
      { answer: "base * base % m", options: ["base * base % m", "base * 2 % m", "base * base"], why: "Each round squares base (a, a^2, a^4, …), reduced modulo m. Doubling would compute a multiple, not a power." },
      { answer: ">>= 1", options: [">>= 1", "-= 1", ">>>= 2"], why: "Halving e moves to the next bit. e -= 1 gives the right answer in e rounds, far too slow for e = 10^15; shifting by 2 skips every other bit." }
    ]
  },
  ladder: {
    warmup: ["P1979"],
    core: ["P0172", "P0050"],
    stretch: ["ATDPY"],
    disguised: ["P1922"],
    deeper: [
      { title: "CSES 1095 Exponentiation", url: "https://cses.fi/problemset/task/1095" },
      { title: "CSES 1712 Exponentiation II", url: "https://cses.fi/problemset/task/1712" },
      { title: "CSES 1079 Binomial Coefficients", url: "https://cses.fi/problemset/task/1079" },
      { title: "CSES 2189 Point Location Test", url: "https://cses.fi/problemset/task/2189" }
    ]
  },
  bugs: [{ ref: "P0204#w1" }, { ref: "P0204#w2" }, { ref: "P0204#w3" }, { ref: "P0204#w4" }],
  whatIf: [
    { q: "What if the modulus is not prime, say 10^9 or 2^32?", a: "Fermat's inverses are wrong, and a number sharing a factor with the modulus has no inverse at all. Use the extended Euclidean algorithm for numbers coprime to m, build binomials with Pascal's triangle (additions only) when n is small, or factor the modulus and combine the results with the Chinese remainder theorem." },
    { q: "What if you must count primes below 10^10?", a: "A boolean array would need 10 GB. A segmented sieve keeps only the primes up to 10^5 and one block of about 10^5 numbers at a time, so memory is O(√n) while time stays about n log log n." },
    { q: "What if C(n, r) is needed for n up to 10^18 with a small prime p?", a: "A factorial table to n is impossible. Lucas' theorem writes n and r in base p and multiplies the small binomials of their digits, each from a table up to p." },
    { q: "What if the survey coordinates are decimals in metres?", a: "Exact integer tests are gone. Scale to integers when the precision is known (millimetres), or test the cross product against a small tolerance and accept that nearly collinear points may be misclassified; geometry libraries use extra-precision arithmetic for this." }
  ],
  contrast: {
    pattern: "dp-grid",
    text: `<p><b>A formula with nCr, or a DP?</b> Paths through an empty r × c grid moving only right and down number C(r + c − 2, r − 1), one O(1) query after an O(r + c) factorial table, even when r and c are 10<sup>5</sup>. Once obstacles, costs or forbidden cells break the symmetry, the count has no closed form and grid DP (M22) adds the counts cell by cell. The cue is whether every path is interchangeable with every other. AtCoder DP Contest Y (Grid 2) sits between the two: a huge grid with few walls, solved by inclusion–exclusion over the walls with nCr.</p>`
  }
};
