// Module 26 · Bit tricks, maths, randomisation and string matching: module-level content. The lessons
// live in m26-l1.js … m26-l4.js next to this file; the practice session m26-p1 (P0187, then RS29) is
// defined in the outline. Lab outputs were recorded with Java 21.0.13 on the harness files the build
// writes to labs/m26/P0187/ (P0187.java and StressP0187.java) and on labs/m26/Collisions.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0187.java
DSA Mastery in Java · P0187 Repeated DNA Sequences · suite s1kn0tnw
Java 21.0.13.1 · 13 tests

FAIL  #1   visible      2.6 ms  a repeating block of four
      input:    s = "ACGTACGTACGTACGT"
      expected: ["ACGTACGTAC","CGTACGTACG","GTACGTACGT"]
      actual:   []
FAIL  #2   visible      0.1 ms  one sequence seen four times, reported once
      input:    s = "AAAAAAAAAAAAA"
      expected: ["AAAAAAAAAA"]
      actual:   []
PASS  #3   visible      0.1 ms  shorter than ten letters
PASS  #4   hidden       0.1 ms  exactly ten letters
...
PASS  #7   hidden       0.1 ms  every window different
...
FAIL  #11  perf         0.1 ms  10^5 random letters
FAIL  #12  perf         0.1 ms  10^5 copies of A
FAIL  #13  perf         0.1 ms  a block of 11 letters repeated to length 10^5

10 of 13 tests did not pass.
Paste this line into the course page:
RESULT P0187 s1kn0tnw 3/13 0011001000000 0w0jcag`;
const GOOD_RUN = `$ java --source 21 P0187.java
DSA Mastery in Java · P0187 Repeated DNA Sequences · suite s1kn0tnw
Java 21.0.13.1 · 13 tests

PASS  #1   visible      2.9 ms  a repeating block of four
PASS  #2   visible      0.2 ms  one sequence seen four times, reported once
PASS  #3   visible      0.1 ms  shorter than ten letters
PASS  #4   hidden       0.1 ms  exactly ten letters
PASS  #5   hidden       0.1 ms  eleven letters: the first and the last window
PASS  #6   hidden       0.1 ms  the same window after different letters
PASS  #7   hidden       0.1 ms  every window different
PASS  #8   hidden       0.1 ms  two repeated runs
PASS  #9   hidden       0.1 ms  alternating letters
PASS  #10  hidden       0.1 ms  one sequence three times, far apart
PASS  #11  perf        25.6 ms  10^5 random letters
PASS  #12  perf         7.4 ms  10^5 copies of A
PASS  #13  perf         5.7 ms  a block of 11 letters repeated to length 10^5

All tests passed.
Paste this line into the course page:
RESULT P0187 s1kn0tnw 13/13 1111111111111 1p1fspy

$ java --source 21 StressP0187.java 187 500
Stress test P0187 · seed 187 · 500 random inputs
No difference found in 500 random inputs.
STRESS PASS P0187 500 seed 187`;
const COLLISIONS_RUN = `$ java --source 21 Collisions.java
windows 99991, distinct 95464, repeated (the true answer) 4401
M = 10007                            hash values  10006, shared by different windows  9999 (estimate 4.554e+05), false reports  9161, missed 3562
M = 1000003                          hash values  91122, shared by different windows  4215 (estimate 4557), false reports  3949, missed 127
M = 1000000007                       hash values  95458, shared by different windows     6 (estimate 4.557), false reports     6, missed 0
M1 = 1000000007 and M2 = 998244353   hash values  95464, shared by different windows     0 (estimate 4.565e-09), false reports     0, missed 0`;
const PLANTED_RUN = `$ java --source 21 StressP0187.java 187 500
Stress test P0187 · seed 187 · 500 random inputs

Mismatch on trial 8:
  input:        s = "CCCACCACCACCACCAACCACAA"
  brute force:  ["ACCACCACCA","CCACCACCAC","CACCACCACC"]
  your answer:  []
Reproduce it with:  java --source 21 StressP0187.java 187 8
STRESS FAIL P0187 trial 8 seed 187`;

export default {
  id: "m26",

  intro: `<p>This module collects the smaller topics that turn up in online assessments and as follow-up questions once the main pattern is done: puzzles about bits, arithmetic "modulo 10<sup>9</sup> + 7", primes, a little geometry, string matching faster than the obvious scan, and randomness that must be fair. None of them is hard on its own; what costs marks is the detail, an overflow in a product, a negative remainder, a hash trusted without a check, a shuffle that favours some orders. Every lesson therefore pairs the idea with the Java facts that decide whether it works, each one recorded from a run.</p>
<p>It builds on numbers and bits from lessons 2.1 and 2.2, fast exponentiation from lesson 4.4, hash maps from module 5, fixed windows from lesson 6.3 and lower bounds from lesson 8.2. Lesson 26.1 splits an <code>int</code> into 32 columns to find single values, add, divide and AND whole ranges. Lesson 26.2 is the number-theory and geometry toolkit: gcd and lcm, the rules of modular arithmetic, fast powers, inverses from Fermat's little theorem, nCr modulo a prime, the sieve, trailing zeros, cross products and exact distance comparisons. Lesson 26.3 matches strings with polynomial rolling hashes (bases, moduli, collisions, double hashing), the KMP prefix function, the Z-function, and binary search plus hashing. Lesson 26.4 samples, shuffles, picks by weight and rejects unfair draws, and leads into insert, delete and getRandom in O(1).</p>
<p><b>The practice session.</b> After the lessons, practice session 1 is <a href="#/problem/P0187">Repeated DNA Sequences</a> (LeetCode 187), every ten-letter window that occurs more than once, where a rolling fingerprint replaces a set of substrings; then <a href="#/problem/RS29">Ticket Number Generator</a>, a Rail Saathi original in which ticket numbers follow a modular rule and you must find where the sequence starts repeating with O(1) memory, using the arithmetic of lesson 26.2 and the fast and slow pointers of lesson 10.3. The lab runs the first of these end to end and then measures how often a rolling hash lies.</p>`,

  objectives: [
    "Recognise the bit-column cues (\"every value k times except one\", \"without + or /\", the AND of a range) and solve them in O(1) extra space with counts, XOR, the lowest set bit and shifts, handling Integer.MIN_VALUE.",
    "Compute gcd, lcm, powers, inverses and nCr modulo a prime in long without overflow or negative residues, and say when Fermat's inverse does not apply.",
    "Sieve the primes below n with the bound written so that it cannot overflow, count factorial trailing zeros, and decide orientation and nearest points with exact integer arithmetic.",
    "Search a text in O(n + m) with the KMP prefix function or the Z-function, read borders and periods from them, and use rolling hashes with a stated collision risk, verified or doubled.",
    "Sample from a stream, shuffle, pick by weight and generate uniform values by rejection, prove each fair, and test randomised code with seeds, counts and exhaustive enumeration."
  ],

  quiz: [
    { type: "short", q: "Every value appears three times except one. Over the whole array, 7 values have bit 0 set. What is bit 0 of the single value?",
      answers: ["1", "one"], why: "The triples contribute a multiple of 3 to every column, so the single value's bit is 7 mod 3 = 1." },
    { type: "multi", q: "Which of these statements about Java's int are true?",
      options: [
        { t: "Integer.MIN_VALUE / -1 evaluates to Integer.MIN_VALUE without throwing", ok: true, why: "The Java Language Specification defines this overflow: the result is the dividend and no exception is thrown (MinOverMinusOne.java)." },
        { t: "Math.abs(Integer.MIN_VALUE) is negative", ok: true, why: "2^31 does not fit in an int, so abs returns MIN_VALUE itself." },
        { t: "(x & (1 << 3)) == 1 tests whether bit 3 of x is set", ok: false, why: "x & 8 is 0 or 8, never 1. Test != 0, or ((x >>> 3) & 1) == 1." },
        { t: "x & -x keeps only the lowest set bit of x", ok: true, why: "−x = ~x + 1 flips every bit above the lowest set bit, so the AND keeps that bit alone." },
        { t: "-1 >>> 1 is -1", ok: false, why: ">>> shifts in a zero, so -1 >>> 1 is Integer.MAX_VALUE; it is -1 >> 1 that stays -1." }
      ] },
    { type: "order", q: "Put the steps of finding the two values that appear once (all others appear twice) in order.",
      items: [
        "XOR every value to get a ^ b",
        "Isolate the lowest set bit of a ^ b with x & -x",
        "XOR together the values that have that bit set, giving one single value",
        "XOR that value with a ^ b to get the other one"
      ],
      why: "a ^ b is not 0, so it has a set bit where a and b differ; splitting on it separates them while every pair stays together and cancels." },
    { type: "short", q: "How many trailing zeros does 50! have?",
      answers: ["12", "twelve"], why: "Count the factors 5: 50/5 = 10 multiples of 5, plus 50/25 = 2 multiples of 25, so 12. There are far more factors 2, so the fives decide." },
    { type: "single", q: "What is the inverse of 2 modulo the prime 10^9 + 7?",
      options: [
        { t: "500000004", ok: true, why: "2 · 500 000 004 = 10^9 + 8 ≡ 1. Fermat gives the same value as 2^(p−2) mod p (NumberTools.java prints it)." },
        { t: "500000003", ok: false, why: "2 · 500 000 003 = 10^9 + 6 ≡ −1, not 1." },
        { t: "0.5", ok: false, why: "Modular arithmetic has no fractions: the inverse is the residue that multiplies 2 to 1." },
        { t: "It does not exist, because 10^9 + 7 is odd", ok: false, why: "Every number not divisible by a prime p has an inverse modulo p; being odd only matters for the inverse of 2 modulo a power of two." }
      ] },
    { type: "match", q: "Match each test on integer points with what it tells you.",
      pairs: [
        ["(b − a) × (c − a) > 0", "a → b → c turns left"],
        ["(b − a) × (c − a) < 0", "a → b → c turns right"],
        ["(b − a) × (c − a) = 0", "a, b and c are collinear"],
        ["dx · dx + dy · dy compared in long", "which point is nearer, exactly"]
      ],
      why: "The cross product's sign is the orientation, with no division; squared distances keep the order of distances without a square root, and long keeps both exact for coordinates up to 10^9." },
    { type: "multi", q: "Which of these need the modulus to be prime?",
      options: [
        { t: "An inverse computed as a^(m−2) mod m", ok: true, why: "Fermat's little theorem holds for a prime modulus; for others a^(m−2) is in general not the inverse." },
        { t: "C(n, r) from factorials and inverse factorials", ok: true, why: "It divides by factorials through inverses, which need a prime p larger than n (so that no factorial is a multiple of p)." },
        { t: "Fast modular exponentiation", ok: false, why: "Square-and-multiply works for any modulus below about 3 × 10^9 in long." },
        { t: "(a + b) % m and a * b % m", ok: false, why: "Addition and multiplication commute with reduction for every modulus." }
      ] },
    { type: "single", q: "The prefix function of ABCABCAB ends with pi[7] = 5. What is the string's shortest period?",
      options: [
        { t: "3", ok: true, why: "The shortest period is n − pi[n − 1] = 8 − 5 = 3: ABC repeated, with the last copy cut short." },
        { t: "5", ok: false, why: "5 is the longest border, not the period." },
        { t: "8", ok: false, why: "8 is always a period of a string of length 8, but not the shortest one here." },
        { t: "2", ok: false, why: "s[0] = A and s[2] = C differ, so 2 is not a period." }
      ] },
    { type: "single", q: "A solution hashes 10^5 windows with one polynomial hash modulo 10^9 + 7 and trusts equal hashes. What should you expect, and do?",
      options: [
        { t: "A handful of collisions (about D²/2M ≈ 5), so check the letters on every match or add a second modulus", ok: true, why: "The birthday bound; the lab measures 6 shared hash values among 95 464 windows with this modulus." },
        { t: "No collisions, because 10^9 + 7 is prime", ok: false, why: "A prime modulus makes collisions rare per pair, but 10^5 windows form about 5 × 10^9 pairs." },
        { t: "Collisions only if the base is even", ok: false, why: "An even base hurts with a modulus of 2^64; with a prime modulus the birthday bound applies to any base." },
        { t: "So many collisions that hashing is useless", ok: false, why: "About 5 shared values among 10^5 is rare; a cheap check of the letters removes them entirely." }
      ] },
    { type: "short", q: "Which Java method returns a remainder in 0..m − 1 even when the subtraction before it went negative?",
      answers: ["Math.floorMod", "floorMod", "Math.floorMod(x, m)", "Math.floorMod(a - b, m)"], why: "Java's % keeps the sign of the dividend, so (h1 − h2·p) % m can be negative and equal substrings get different hashes; Math.floorMod takes the sign of the divisor." },
    { type: "single", q: "Which shuffle makes every order of n items equally likely?",
      options: [
        { t: "For i from n − 1 down to 1, swap a[i] with a[rnd.nextInt(i + 1)]", ok: true, why: "Fisher–Yates: n! equally likely draw sequences, one per permutation (the same as Collections.shuffle)." },
        { t: "For every i, swap a[i] with a[rnd.nextInt(n)]", ok: false, why: "n^n sequences cannot split evenly into n! orders for n ≥ 3; for n = 3 the counts are 4, 5, 5, 5, 4, 4." },
        { t: "For i from n − 1 down to 1, swap a[i] with a[rnd.nextInt(i)]", ok: false, why: "Sattolo's algorithm: no element stays in place, so only cyclic orders appear." },
        { t: "Sort by a comparator that returns a random sign", ok: false, why: "That breaks the comparator contract, whose answers must be consistent; the List.sort documentation allows an IllegalArgumentException for such comparators, and the orders are not uniform anyway." }
      ] },
    { type: "order", q: "Put the steps of a weighted random pick in order.",
      items: [
        "Build prefix sums of the weights in a long array",
        "Draw r uniformly in 0..total − 1 with rnd.nextLong(total)",
        "Binary search for the first index with prefix[i] > r",
        "Return that index"
      ],
      why: "Index i owns exactly w[i] values of r (from prefix[i − 1] to prefix[i] − 1), so the pick is exact; the strict comparison keeps each boundary value with its own index." },
    { type: "multi", q: "Ticket numbers follow x(k + 1) = (a · x(k) + b) mod m with m up to 10^9. Which statements are true?",
      options: [
        { t: "The sequence must eventually repeat, because it has at most m different values", ok: true, why: "By the pigeonhole principle a repeat comes within m + 1 steps, and from then on it cycles, since each value determines the next." },
        { t: "a · x(k) must be computed in long", ok: true, why: "Both factors can be close to 10^9, so the product is about 10^18: it overflows an int." },
        { t: "Finding the cycle needs a HashMap of every value seen", ok: false, why: "That works but costs O(m) memory; Floyd's tortoise and hare (lesson 10.3) finds the start and length of the cycle with O(1) memory." },
        { t: "If m is prime, the sequence visits every residue", ok: false, why: "Not in general: the cycle length depends on a, b and the start, and with a = 1 and b = 0 the sequence never moves." }
      ] },
    { type: "single", q: "Why can insert, delete and getRandom all be O(1) with an ArrayList plus a HashMap, but not with a HashSet alone?",
      options: [
        { t: "A HashSet cannot pick a uniformly random element in O(1); the list can, and the map gives each element's index so it can be removed without shifting", ok: true, why: "getRandom needs an index into an array; delete must fill the hole with the last element and update that element's index in the map." },
        { t: "A HashSet's contains is O(log n)", ok: false, why: "contains is O(1) expected; the missing operation is the random pick." },
        { t: "ArrayList.remove(index) is O(1) anywhere", ok: false, why: "Only at the end; in the middle it shifts every later element, which is why the hole is filled from the end." },
        { t: "HashSet does not allow integers", ok: false, why: "It stores Integer objects without trouble; the issue is the random pick." }
      ] }
  ],

  lab: {
    title: "Repeated DNA Sequences end to end, then measure how often a rolling hash lies",
    problem: "P0187",
    files: ["labs/m26/Collisions.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0187">Repeated DNA Sequences</a> (LeetCode 187, the practice session) from the empty stub to a verified RESULT line and a passing stress test. Then investigate the claim lesson 26.3 made with the birthday bound: hash 99 991 windows of a random DNA string with three different moduli and with two moduli at once, predict the number of collisions first, and count the false reports and missed repeats a "hash only" solution would give. Finally plant a realistic bug in the rolling update and let the stress test find it. Do this lab after the practice session, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0187.java</code> and <code>StressP0187.java</code> with the buttons on this page, and <code>Collisions.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of P0187 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m26/P0187/</code>, and <code>Collisions.java</code> is in <code>labs/m26/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P0187.java</code></pre><p>10 of the 13 tests fail. Tests 3, 4 and 7 pass, because the stub returns an empty list and those inputs have no repeated window: a passing test proves little on its own.</p>`,
      `<p>Before running your code, write down the expected answers of the three visible tests: <code>ACGTACGTACGTACGT</code> gives the three windows ACGTACGTAC, CGTACGTACG and GTACGTACGT (each occurs twice); thirteen A's give AAAAAAAAAA once, although it occurs four times; <code>ACGT</code>, shorter than ten letters, gives an empty list.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from the practice session (keep <code>public List&lt;String&gt; findRepeatedDnaSequences(String s)</code>, and paste only the class: the harness already imports <code>java.util.*</code>). Run both commands, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the P0187 page:</p><pre><code class="language-bash">java --source 21 P0187.java
java --source 21 StressP0187.java 187 500</code></pre>`,
      `<p>Investigation, prediction first. <code>Collisions.java</code> builds a random DNA string of 100 000 letters with a fixed seed, so it has 99 991 windows of ten letters, and about 95 000 of them are different. For each modulus M it rolls the hash of lesson 26.3 over every window and plays a "hash only" version of the problem, which reports a window the second time its hash appears. With the birthday bound D²/(2M), write down how many hash values you expect to be shared by different windows for M = 10 007, M = 1 000 003, M = 10<sup>9</sup> + 7, and two moduli at once. Then run it:</p><pre><code class="language-bash">java --source 21 Collisions.java</code></pre>`,
      `<p>Explain the table in three sentences. Why does the "hash only" version also <i>miss</i> real repeats when M is small (think of a hash value already seen twice before the real repeat arrives)? Why does M = 10 007 give fewer than 10 007 hash values for 95 464 windows, and what does that say about using a small modulus at all? Why can the exact two-bit code of the practice problem never collide (count the possible ten-letter windows and the possible 20-bit codes)?</p>`,
      `<p>Plant a bug and let the stress test find it. Keep a copy of your solution, then make the rolling update forget the letter that leaves the window: with a two-bit code, drop the <code>&amp; 0xFFFFF</code> mask; with a polynomial hash, skip the subtraction of the leaving letter's term. Run the stress test, trace the mismatch it reports by hand, then restore your solution.</p><pre><code class="language-bash">java --source 21 StressP0187.java 187 500</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and every count must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the investigation (no timing, so every number is the same on every machine):</p>
${term(COLLISIONS_RUN)}
<p>Step 7, the course's two-bit solution without the mask:</p>
${term(PLANTED_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0187 s1kn0tnw 13/13 1111111111111 1p1fspy</code>, and the stress test with <code>STRESS PASS P0187 500 seed 187</code>; pasting the RESULT line on the P0187 page records the attempt as passed locally. <code>Collisions.java</code> must report 99 991 windows, 95 464 distinct and 4 401 repeated, and the two-moduli line must show 0 shared values, 0 false reports and 0 missed repeats; for M = 10<sup>9</sup> + 7 the estimate is about 4.6 and the measured 6. In step 7 a mismatch must appear within the 500 trials. For the course's solution it is trial 8: the windows ACCACCACCA, CCACCACCAC and CACCACCACC each occur twice in CCCACCACCACCACCAACCACAA, but without the mask the code after each letter still carries up to six letters before the window in its higher bits, so equal windows get different codes and nothing is reported. Your trial number may differ if your solution does.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "P0187.java:625: error: class, interface, enum, or record expected, pointing at an import line, then error: compilation failed", fix: "You pasted import lines in the middle of the file, after other classes. Paste only class Solution; the harness already imports java.util.*." },
      { problem: "Test 2 fails with actual [\"AAAAAAAAAA\",\"AAAAAAAAAA\",\"AAAAAAAAAA\"], and the RESULT line reads RESULT P0187 s1kn0tnw 6/13 1011111000000 05ngqsh", fix: "You add a window every time its count is 2 or more, so a window seen four times is reported three times. Report it only when its count becomes exactly 2 (or keep a second set of windows already reported)." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>Collisions.java</code>: changing its window length, string length or moduli answers "is one hash enough here?" for any problem in a few seconds.</p>`,
    reflection: "With one modulus near 10^9 the hash-only version made 6 false reports out of 99 991 windows. In which situations would you accept that risk in production code, which would you not, and what is the one-line calculation you would show a reviewer?"
  },

  summary: `<p><b>Bit-manipulation problems (26.1).</b> Split an <code>int</code> into 32 columns. "k times except one": count each column, keep <code>count % k</code> (k = 2 is one XOR pass; ones/twos masks do k = 3 in one pass). Two singles: split on <code>low = xor &amp; -xor</code>. Missing number: XOR indexes and values. Count bits: <code>bits[i] = bits[i &amp; (i - 1)] + 1</code>. Add: <code>a ^ b</code> plus <code>(a &amp; b) &lt;&lt; 1</code>, at most 32 rounds. Range AND: common prefix, clear right's lowest bit while <code>right &gt; left</code>. Divide: 32 shift-and-subtract steps in <code>long</code>; <code>MIN_VALUE / -1</code> and <code>Math.abs(MIN_VALUE)</code> stay <code>MIN_VALUE</code>. Test bits with <code>!= 0</code>; shift with <code>&gt;&gt;&gt;</code>.</p>
<p><b>Number theory and geometry (26.2).</b> gcd by Euclid in O(log); lcm = a / gcd · b in <code>long</code>. Modulo m: reduce after every + and ×, <code>floorMod</code> after −, never divide. Powers by squaring (result · base<sup>e</sup> stays a<sup>E</sup>), O(log e). Inverse a<sup>p−2</sup> for a prime p. nCr: fact and invFact tables, O(1) per query, p &gt; n. Sieve from p · p while <code>(long) p * p &lt; n</code>, O(n log log n). Trailing zeros: n/5 + n/25 + …. Orientation: the sign of the cross product; distances: compare squares; both exact in <code>long</code>, never <code>double</code>.</p>
<p><b>String hashing and matching (26.3).</b> Polynomial hash with prefix arrays: any substring in O(1), a window rolls in O(1); prime M near 10<sup>9</sup>, random B, letters ≥ 1, <code>floorMod</code>. Collisions ≈ D²/2M: check the letters or use two moduli. KMP: pi[i] = longest border of s[0..i]; on a mismatch j = pi[j − 1] until it fits; O(n + m). Read off borders (pi[n − 1]), periods (n − pi[n − 1]) and palindromic prefixes (s + # + reverse). Z-function for "prefix matches at i". Longest repeat: binary search on the length plus hashing, O(n log n).</p>
<p><b>Randomised techniques (26.4).</b> <code>nextInt(n)</code>, never <code>abs(nextInt()) % n</code>. Reservoir: item i replaces the sample with chance 1/i, each ends with 1/n. Fisher–Yates: swap a[i] with a[nextInt(i + 1)] from the end; n! fair orders. Weighted: prefix sums in <code>long</code>, r = nextLong(total), first prefix &gt; r. Rejection: redraw outside the fair range, 49/40 rounds for rand10. Random set: a list for picking, a map for finding, fill holes from the end. Seeds for tests, counts for fairness, <code>SecureRandom</code> for secrets.</p>
<p><b>Practice and lab.</b> Repeated DNA Sequences, then Ticket Number Generator (a modular rule plus Floyd's cycle detection). The lab measured the birthday bound: 6 collisions with one modulus near 10<sup>9</sup>, none with two, and thousands with small moduli, where a hash-only solution both invents and misses repeats.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant or rule</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Every value k times except one, O(1) space</td><td>Count each bit column mod k (XOR for k = 2)</td><td>count % k = bit of the single</td><td>O(32n), O(1)</td></tr>
<tr><td>Two values appear once</td><td>XOR all, split on xor &amp; -xor</td><td>Pairs share every bit</td><td>O(n), O(1)</td></tr>
<tr><td>Without + or /</td><td>XOR and shifted AND; shift-subtract in long</td><td>a + b unchanged each round</td><td>≤ 32 rounds</td></tr>
<tr><td>AND of [left, right]</td><td>Common binary prefix</td><td>Clear right's lowest bit while right &gt; left</td><td>≤ 31 steps</td></tr>
<tr><td>Answer mod 10<sup>9</sup> + 7, huge powers</td><td>Reduce after + and ×, square-and-multiply</td><td>result · base<sup>e</sup> ≡ a<sup>E</sup></td><td>O(log e)</td></tr>
<tr><td>Division or nCr mod a prime</td><td>Fermat inverse, fact and invFact</td><td>a · a<sup>p−2</sup> ≡ 1</td><td>O(n) build, O(1) query</td></tr>
<tr><td>All primes below n</td><td>Sieve from p · p</td><td>Composites with a factor &lt; p are crossed out</td><td>O(n log log n)</td></tr>
<tr><td>Left or right turn, nearest point</td><td>Cross product, squared distance in long</td><td>Sign = orientation</td><td>O(1), exact</td></tr>
<tr><td>Pattern in a text, borders, periods</td><td>KMP prefix function or Z-function</td><td>j = longest pattern prefix ending here</td><td>O(n + m)</td></tr>
<tr><td>Many substring comparisons, longest repeat</td><td>Rolling hash (doubled or verified), binary search on length</td><td>Equal strings, equal hashes</td><td>O(n) or O(n log n)</td></tr>
<tr><td>Random item from a stream</td><td>Reservoir sampling</td><td>After i items, each has 1/i</td><td>O(n), O(1)</td></tr>
<tr><td>Fair shuffle, weighted pick, rand10 from rand7</td><td>Fisher–Yates, prefix sums + binary search, rejection</td><td>Outcomes split evenly</td><td>O(n), O(log n), 49/40 rounds</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// single of k: per column
for (int b = 0; b &lt; 32; b++) { int c = 0; for (int x : a) c += (x &gt;&gt;&gt; b) &amp; 1; if (c % k != 0) r |= 1 &lt;&lt; b; }

// fast power
long r = 1, base = a % m; while (e &gt; 0) { if ((e &amp; 1) == 1) r = r * base % m; base = base * base % m; e &gt;&gt;= 1; }

// sieve
for (int p = 2; (long) p * p &lt; n; p++) if (!comp[p]) for (int q = p * p; q &lt; n; q += p) comp[q] = true;

// prefix function and KMP
for (int i = 1, k = 0; i &lt; m; i++) { while (k &gt; 0 &amp;&amp; s.charAt(i) != s.charAt(k)) k = pi[k - 1]; if (s.charAt(i) == s.charAt(k)) k++; pi[i] = k; }
for (int i = 0, j = 0; i &lt; n; i++) { while (j &gt; 0 &amp;&amp; t.charAt(i) != p.charAt(j)) j = pi[j - 1]; if (t.charAt(i) == p.charAt(j)) j++; if (j == m) { found.add(i - m + 1); j = pi[j - 1]; } }

// reservoir and Fisher-Yates
for (int i = 0; i &lt; n; i++) if (rnd.nextInt(i + 1) == 0) sample = a[i];
for (int i = n - 1; i &gt; 0; i--) swap(a, i, rnd.nextInt(i + 1));</code></pre>
<p><b>Traps</b></p>
<ul>
<li><code>(x &amp; (1 &lt;&lt; b)) == 1</code> is wrong for b &gt; 0; use <code>!= 0</code>. <code>&gt;&gt;</code> on negatives never reaches 0.</li>
<li><code>Math.abs(Integer.MIN_VALUE)</code> and <code>MIN_VALUE / -1</code> are <code>MIN_VALUE</code>; widen to <code>long</code>.</li>
<li><code>int * int</code> overflows before a <code>%</code> or a widening; multiply residues in <code>long</code>.</li>
<li><code>%</code> is negative after a negative subtraction: <code>Math.floorMod</code>.</li>
<li>Fermat needs a prime modulus and a value not divisible by it.</li>
<li>Count primes strictly below n; write the sieve bound as <code>(long) p * p &lt; n</code>.</li>
<li>Hash letters as values ≥ 1; never trust one modulus near 10<sup>9</sup> on 10<sup>5</sup> strings without a check; never use 2<sup>64</sup> on adversarial tests.</li>
<li>KMP: fall back with <code>while</code>, not <code>if</code>; after a match set <code>j = pi[j - 1]</code>.</li>
<li><code>nextInt(i + 1)</code>, not <code>nextInt(i)</code>; one shared <code>Random</code>; <code>SecureRandom</code> for secrets.</li>
</ul>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapters 21 (number theory), 26 (string algorithms) and 29 (geometry)", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Modular Arithmetic", url: "https://usaco.guide/gold/modular" },
    { title: "Knuth, Morris and Pratt, Fast Pattern Matching in Strings (SIAM Journal on Computing, 1977)", url: "https://doi.org/10.1137/0206024" },
    { title: "Java SE 21 API: package java.util.random (random number generators)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/random/package-summary.html" }
  ]
};
