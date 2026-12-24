// Lesson 26.3 · String hashing and matching. Outputs recorded with Java 21.0.13 from the files in
// practice/examples/m26-l3/. String.indexOf checked against the JDK 21 source
// (java.base/java/lang/StringLatin1.java: a first-character scan, @IntrinsicCandidate).
const box = (x, y, label, cls = "c-box", w = 34) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="30" rx="5"/><text class="t" x="${x + w / 2}" y="${y + 20}" text-anchor="middle">${label}</text>`;

// Diagram 1: the rolling update from one window to the next.
const rollSvg = (() => {
  const text = "RYRYRYGG".split("");
  let out = `<text class="t-s" x="10" y="20">signal log</text>`;
  text.forEach((c, i) => { out += box(90 + i * 40, 30, c, i >= 2 && i <= 6 ? "c-hl" : i === 7 ? "c-alt" : "c-box"); out += `<text class="t-s" x="${107 + i * 40}" y="76" text-anchor="middle">${i}</text>`; });
  out += `<path class="ar" d="M 187 112 L 187 84"/><text class="t-s" x="187" y="128" text-anchor="middle">leaves: R</text>`;
  out += `<path class="ar" d="M 387 112 L 387 84"/><text class="t-s" x="387" y="128" text-anchor="middle">enters: G</text>`;
  out += `<text class="t" x="10" y="158">h(2..6) = R·B⁴ + Y·B³ + R·B² + Y·B + G   (mod M)</text>`;
  out += `<text class="t" x="10" y="184">h(3..7) = (h(2..6) − R·B⁴) · B + G   (mod M)</text>`;
  out += `<text class="t-s" x="10" y="210">One subtraction, one multiplication and one addition per step, whatever the window length.</text>`;
  out += `<text class="t-s" x="10" y="228">Keep B⁴ precomputed, and use floorMod after the subtraction so the result stays in 0..M − 1.</text>`;
  return `<svg viewBox="0 0 600 238" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

// Diagram 2: KMP falls back to the border RY of RYRY instead of restarting.
const kmpSvg = (() => {
  const text = "RYRYRYG".split(""), pat = "RYRYG".split("");
  let out = `<text class="t-s" x="10" y="44">text</text>`;
  text.forEach((c, i) => { out += box(80 + i * 40, 24, c, i === 4 ? "c-alt" : "c-box"); out += `<text class="t-s" x="${97 + i * 40}" y="14" text-anchor="middle">${i}</text>`; });
  out += `<text class="t-s" x="10" y="92">before</text>`;
  pat.forEach((c, k) => { out += box(80 + k * 40, 72, c, k < 4 ? "c-hl" : "c-alt"); });
  out += `<text class="t-s" x="290" y="92">j = 4 matched; text[4] is R, pattern[4] is G</text>`;
  out += `<text class="t-s" x="10" y="148">after</text>`;
  pat.forEach((c, k) => { out += box(160 + k * 40, 128, c, k < 2 ? "c-hl" : k === 2 ? "c-alt" : "c-mute"); });
  out += `<text class="t-s" x="370" y="148">j = pi[3] = 2: RY is kept</text>`;
  out += `<text class="t-s" x="10" y="190">pi = [0, 0, 1, 2, 0] for RYRYG. The matched RYRY ends with RY, which is also its</text>`;
  out += `<text class="t-s" x="10" y="208">start, so the pattern slides two places and the scan goes on with text[4] against</text>`;
  out += `<text class="t-s" x="10" y="226">pattern[2]: no character of the text is read twice.</text>`;
  return `<svg viewBox="0 0 600 236" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

export default {
  id: "m26-l3",
  minutes: 60,
  label: "Good to know",
  prereqs: ["m26-l2", "m06-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>To find a word inside a long text you can line it up at every position and compare letter by letter, but that repeats a lot of work. Two ideas remove the repetition. A rolling hash gives every window of the text a number that can be updated in one step when the window slides, so windows are compared as numbers. The KMP prefix function remembers, for every prefix of the pattern, how much of it can still be used after a mismatch, so the scan never moves backwards in the text.</p>`,
  analogy: {
    text: `<p>A ticket checker matches coach numbers against a wanted list. Instead of reading each long number in full, she first compares a short checksum printed on every ticket: if the checksums differ, the numbers differ, and she moves on at once. Only when the checksums agree does she read the whole number. That is Rabin–Karp: the hash rules out almost every position for the price of one comparison.</p>`,
    limit: `<p>A printed checksum is fixed, while a rolling hash is updated as the window moves, which is what makes it cheap; and two different numbers can share a checksum, so an agreement is a reason to look closer, not a proof. That is why a hash-based search either checks the letters or uses two independent hashes.</p>`
  },
  how: `<p><b>Why the naive search is slow.</b> Comparing the pattern (length m) at every start of the text (length n) costs O(nm) in the worst case, because a long partial match is thrown away and reread one position later. <code>PatternSearch.java</code> looks for 999 reds followed by a green in a log of 100 000 reds: the naive scan makes 99 001 000 comparisons, KMP makes 299 000. Java's <code>String.indexOf</code> is this naive scan in the JDK 21 source (marked as an intrinsic candidate, so HotSpot may replace it with hand-tuned machine code), which is fine for short patterns and typical text but O(nm) in the worst case.</p>
<p><b>Polynomial hashes.</b> Treat a string as the digits of a number in base B and reduce it modulo M: <code>h(s) = (s[0]·B<sup>m−1</sup> + s[1]·B<sup>m−2</sup> + … + s[m−1]) mod M</code>. Prefix hashes <code>H[i + 1] = (H[i]·B + s[i]) mod M</code> and powers <code>P[i] = B<sup>i</sup> mod M</code>, both O(n) to build, give the hash of any substring in O(1): <code>h(s[l..r)) = (H[r] - H[l]·P[r - l]) mod M</code>, made non-negative with <code>Math.floorMod</code>. When a window of fixed length slides one step, drop the leaving letter's term, multiply by B and add the new letter (first diagram). Equal strings always have equal hashes; different strings usually do not.</p>
<p><b>Choosing B and M.</b> Take M prime and around 10<sup>9</sup> (10<sup>9</sup> + 7 or 998 244 353), so that every product of two residues fits in a <code>long</code>. Take B larger than the alphabet and, when the tests could be written against your code, random, chosen when the program starts. Map characters to values of at least 1, for example the <code>char</code> itself: with <code>c - 'a'</code>, the letter a is 0 and "a", "aa" and "aaa" all hash to 0.</p>
<p><b>Collisions and double hashing.</b> Two different strings of length m collide for at most m − 1 of the M possible bases, because their difference is a non-zero polynomial in B of degree below m, and such a polynomial has fewer than m roots modulo a prime. That bound is per pair, and the pairs add up: among D different windows there are about D²/2 pairs, so expect about D²/(2M) collisions (the birthday bound). For D = 10<sup>5</sup> windows and M ≈ 10<sup>9</sup> that is about 5: rare but not zero, and the module lab measures it. Either check the letters when two hashes agree (always correct, a little slower), or keep two hashes with different moduli (double hashing), which makes the effective modulus about 10<sup>18</sup> and the expected collisions about 5 × 10<sup>−9</sup>. Java's own <code>String.hashCode</code> is a polynomial hash with B = 31 and M = 2<sup>32</sup> (the <code>int</code> overflow), and collisions are trivial to build: "Aa" and "BB" both give 2112, and any string made of those two blocks collides with all the others (<code>HashCodeCollide.java</code>). That is fine for a <code>HashMap</code>, which checks <code>equals</code> after the hash, and useless as a fingerprint.</p>
<p><b>Rabin–Karp.</b> Hash the pattern, roll a hash over every window of the text, and check the letters only where the hashes agree. Expected O(n + m), plus m per real match. The same rolling idea finds every fixed-length window that occurs twice: put each window's hash in a map and count. The practice session's Repeated DNA Sequences is exactly that, with a four-letter alphabet; there you can find a fingerprint that never collides at all.</p>
<p><b>The KMP prefix function.</b> For a string s, <code>pi[i]</code> is the length of the longest proper prefix of <code>s[0..i]</code> that is also a suffix of it (a border). For RYRYG it is [0, 0, 1, 2, 0]: RYRY starts and ends with RY. It is built left to right: to extend the border k of <code>s[0..i-1]</code>, compare <code>s[i]</code> with <code>s[k]</code>; on a match k grows by one, and on a mismatch k falls back to <code>pi[k - 1]</code>, the next shorter border, until it fits or reaches 0. The search runs the same loop over the text: j counts the pattern characters matched so far, and on a mismatch j becomes <code>pi[j - 1]</code>, which slides the pattern forward without moving back in the text (second diagram). When j reaches m, a match ends at i; set j to <code>pi[j - 1]</code> to keep looking, so overlapping matches such as RYR in RYRYRYR (at 0, 2 and 4) are found.</p>
<p><b>What the prefix function answers on its own.</b> <code>pi[n - 1]</code> is the longest border of the whole string, which is LeetCode 1392's answer. The string's shortest period is n − pi[n − 1], and the string is a repeated block exactly when that period divides n and is smaller than n (LeetCode 459): SRSRSR has period 2 and is three copies of SR, while SRSRS has period 2 but 5 is not a multiple of 2. The prefix function of <code>s + "#" + reverse(s)</code> ends with the length of the longest palindromic prefix of s, so the shortest palindrome made by adding letters in front of s is the reverse of the rest, then s (LeetCode 214): ABAC becomes CABAC.</p>
<p><b>The Z-function.</b> <code>z[i]</code> is the length of the longest common prefix of s and <code>s[i..]</code>. It is computed in O(n) by remembering the segment [l, r) that reaches furthest right among those known to match a prefix: inside it, <code>z[i]</code> starts from <code>z[i - l]</code> and only the part beyond r is compared afresh. To search, compute Z of <code>pattern + "$" + text</code> with a separator that occurs in neither; every position with <code>z[i] == m</code> is a match. It has the same power as the prefix function; reach for it when the question is "how much of the start of s matches at position i".</p>
<p><b>Binary search plus hashing.</b> The longest substring that occurs at least twice (LeetCode 1044) has a monotonic structure: if a substring of length L occurs twice, its first L − 1 letters occur twice too. So binary search on L, and test each L by hashing every window of length L into a <code>HashMap</code>, O(n) expected per test, O(n log n) in all, with double hashing or a check of the letters so that a collision cannot invent an answer. <code>Borders.java</code> finds NAGPUR repeated in NAGPURNAGARNAGPUR this way.</p>`,
  diagrams: [
    { id: "rolling", title: "Rolling a hash one step: drop the old letter, shift, add the new one",
      alt: "The signal log R Y R Y R Y G G with indices 0 to 7. The window from index 2 to 6, R Y R Y G, is highlighted; index 7, G, is about to enter and index 2, R, about to leave. The hash of positions 2 to 6 is R times B to the 4 plus Y times B cubed plus R times B squared plus Y times B plus G, modulo M. The hash of positions 3 to 7 is (that hash minus R times B to the 4) times B plus G, modulo M: one subtraction, one multiplication and one addition per step, with B to the 4 precomputed and floorMod after the subtraction.",
      svg: rollSvg },
    { id: "kmp-fallback", title: "A KMP mismatch: fall back to the longest border, not to the start",
      alt: "The text R Y R Y R Y G with indices 0 to 6, and the pattern R Y R Y G placed at position 0. The first four letters match, so j = 4, but text[4] is R and pattern[4] is G. The prefix function of R Y R Y G is 0, 0, 1, 2, 0, so pi[3] = 2: the matched R Y R Y ends with R Y, which is also its start. The pattern slides two places to start at text index 2, with R Y already matched, and the scan continues by comparing text[4] with pattern[2]. No character of the text is read twice.",
      svg: kmpSvg }
  ],
  example: {
    title: "Searching a signal log, and the questions the prefix function answers",
    tabs: [
      { label: "PatternSearch.java", file: "practice/examples/m26-l3/PatternSearch.java",
        output: "pi(RYRYG) = [0, 0, 1, 2, 0]\nKMP:         [2, 8, 16] with 40 comparisons\nnaive:       [2, 8, 16] with 41 comparisons\nRabin-Karp:  [2, 8, 16]\noverlapping: [0, 2, 4]\nworst case, naive: 0 matches, 99001000 comparisons\nworst case, KMP:   0 matches, 299000 comparisons\n" },
      { label: "Borders.java", file: "practice/examples/m26-l3/Borders.java",
        output: "pi(PNQPN) = [0, 0, 0, 1, 2], longest border: PN\nSRSRSR: period 2, 3 copies of SR\nSRSRS: period 2, not a repeated block\nshortest palindrome from ABAC: CABAC\nz = [0, 0, 1, 0, 3, 0, 3, 0, 3, 0, 1], matches at [0, 2, 4]\nlongest repeat in NAGPURNAGARNAGPUR: NAGPUR\n" }
    ],
    note: `<p>Run them with <code>java --source 21 PatternSearch.java</code> and <code>java --source 21 Borders.java</code>. A Rail Saathi signal records its aspect every minute (R red, Y yellow, G green), and the operations team looks for the sequence RYRYG. On this short log KMP and the naive scan make about the same number of comparisons; the difference shows on the long red spell, where the naive scan rereads 999 letters at every position. Rabin–Karp, with two moduli and a check of the letters, finds the same three starts. <code>Borders.java</code> answers four questions from one prefix function or Z array: the longest border of a code, whether a code is a repeated block, the shortest palindrome by adding letters in front, and every match of RYR. Its last line uses binary search plus double hashing (the Z array is printed with z[0] = 0 by this implementation's convention).</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What does this print?</p><pre><code>System.out.println("Aa".hashCode() + " " + "BB".hashCode());</code></pre>`,
      answer: "2112 2112", accept: ["2112 2112", "2112, 2112", "2112"],
      explain: `<p><code>String.hashCode</code> is <code>s[0]·31 + s[1]</code> for two characters: 65·31 + 97 = 2112 and 66·31 + 66 = 2112. <code>HashCodeCollide.java</code> prints it, and shows that all eight strings made of three such blocks share one hash code. A <code>HashMap</code> survives this because it compares keys with <code>equals</code>; a fingerprint that is trusted on its own would not.</p>` },
    { type: "choose", q: `<p>With <code>p = pi[n - 1]</code> for a string s of length n, which test says that s is a block repeated at least twice (LeetCode 459)?</p>`,
      options: [
        { t: "p > 0 && n % (n - p) == 0", ok: true, why: "n − p is the shortest period; s is made of copies of its first n − p letters exactly when that period divides n, and p > 0 rules out the single copy." },
        { t: "p == n / 2", ok: false, why: "For SRSRSR, p = 4 and n / 2 = 3, yet it is three copies of SR." },
        { t: "p > 0", ok: false, why: "ABCA has p = 1 but is not a repeated block." },
        { t: "n % p == 0", ok: false, why: "For AAAA, p = 3 and 4 % 3 ≠ 0, yet it is four copies of A; and p = 0 would divide by zero." }
      ] },
    { type: "fixbug", q: `<p>These two hashes of the substring PUNE (at 0 and at 10 in PUNE-AGRA-PUNE) come out different, so equal substrings look different. Fix the second line.</p>`,
      code: "long a = (pre[4] - pre[0] * pow[4]) % M;\nlong b = (pre[14] - pre[10] * pow[4]) % M;",
      answer: "long b = Math.floorMod(pre[14] - pre[10] * pow[4], M);",
      accept: ["long b = Math.floorMod(pre[14] - pre[10] * pow[4], M);", "long b = Math.floorMod(pre[14] - pre[10] * pow[4], M)", "long b = ((pre[14] - pre[10] * pow[4]) % M + M) % M;"],
      explain: `<p>The subtraction is often negative, and Java's <code>%</code> keeps the sign, so the second hash is the right residue minus M. <code>NegativeHash.java</code> prints <code>181316252 -818683755 equal: false</code> with <code>%</code> and the same value twice with <code>Math.floorMod</code>. Fix both lines in real code; the first is only right by luck, because <code>pre[0]</code> is 0.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m26-l3/HashCodeCollide.java", run: true, output: "2112 2112\n8 different strings, distinct hash codes: 1\n" },
    { file: "practice/examples/m26-l3/NegativeHash.java", run: true, output: "with %:         181316252 -818683755 equal: false\nwith floorMod:  181316252 181316252 equal: true\n" }
  ],
  mistakes: [
    { mistake: `<p>After a mismatch, setting the matched length back to 0, or restarting the comparison one position after the old start.</p>`,
      fix: `<p>Resetting to 0 skips matches that overlap the failed attempt: in "aaab", the pattern "aab" is missed (P0028#w1). Restarting one position later is correct but O(nm). Fall back to <code>pi[j - 1]</code>.</p>` },
    { mistake: `<p>Falling back once with <code>if</code> instead of <code>while</code>.</p>`,
      fix: `<p>One fallback may not be enough: the next shorter border may fail too, and then you must fall back again, down the chain, until the character fits or j is 0 (P0028#w2).</p>` },
    { mistake: `<p>Giving a letter the value 0 in a polynomial hash, as in <code>c - 'a'</code>.</p>`,
      fix: `<p>Leading zeros vanish, so "a", "aa" and "aaa" all hash to 0, and so do "ab" and "aab" when compared as windows of different lengths. Use <code>c - 'a' + 1</code> or the <code>char</code> value itself.</p>` },
    { mistake: `<p>Trusting one hash modulo about 10<sup>9</sup> with no check, on 10<sup>5</sup> or more substrings.</p>`,
      fix: `<p>The birthday bound predicts a few collisions (about D²/2M), and the module lab measures 6 shared hash values among 95 464 windows with M = 10<sup>9</sup> + 7. Check the letters when hashes agree, or use two moduli.</p>` },
    { mistake: `<p>Comparing substrings with <code>==</code>.</p>`,
      fix: `<p><code>==</code> compares references, and <code>substring</code> creates a new <code>String</code>, so equal text compares unequal (P0028#w4). Use <code>equals</code>, or <code>regionMatches</code>, which compares without creating a substring.</p>` }
  ],
  production: `<p>Rolling hashes run inside tools you use. The rsync algorithm finds which blocks of a file the other side already has by sliding a cheap rolling checksum over the file and confirming candidates with a strong hash, the Rabin–Karp pattern at network scale. Deduplicating backup systems cut files into chunks wherever a rolling hash of the last few dozen bytes hits a chosen pattern, so an insertion early in a file shifts only one chunk boundary. Plagiarism detectors such as MOSS fingerprint documents by the hashes of their k-grams and keep a selected subset of them (winnowing).</p>
<p>Exact search is everywhere too, and each tool picks its own trade-off. Java's <code>String.indexOf</code> is a simple scan that HotSpot may replace with hand-tuned machine code, which wins for short patterns on ordinary text; command-line search tools use Boyer–Moore variants that skip ahead by several characters; intrusion-detection systems match thousands of signatures in one pass with Aho–Corasick automata, KMP generalised to a trie of patterns. For Rail Saathi, scanning millions of signal-log lines for a handful of alarm sequences is a single Aho–Corasick pass, while "have we seen this 64 KB timetable file before?" is a hash of the whole file.</p>`,
  deeper: `<p><b>Never hash modulo 2<sup>64</sup> on tests written against you.</b> Letting a <code>long</code> overflow is a tempting modulus: fast and with no <code>%</code>. But M = 2<sup>64</sup> is not prime, and the Thue–Morse string (ABBABAAB…, letter i is A or B by the parity of the bits of i) of length 1024 collides with its own complement for every odd base. A short argument about powers of two proves it, and a scratch run tried 1000 random odd bases: all 1000 collided. An even base is worse: B<sup>64</sup> ≡ 0, so only the last 64 letters matter. Use a prime modulus, or two.</p>
<p><b>Borders and periods.</b> p is a period of s (s[i] = s[i + p] wherever both exist) exactly when s has a border of length n − p, so the prefix function lists every period, not only the shortest: follow pi[n − 1], pi[pi[n − 1] − 1], …. CSES 1732 and 1733 ask for all borders and all periods.</p>
<p><b>Many patterns: Aho–Corasick.</b> Put every pattern in a trie (M16) and give each node a failure link, the longest proper suffix of its string that is also a path from the root: the prefix function spread over the trie. One pass over the text then reports every occurrence of every pattern, in O(text + total pattern length + matches).</p>
<p><b>Suffix arrays.</b> Sorting all suffixes of s (in O(n log n) with prefix doubling) plus the LCP array of neighbouring suffixes answers the longest repeated substring as the maximum LCP, counts distinct substrings, and supports binary search for any pattern. It is Tier 4 here, the structure behind full-text indexes; CSES 2105 and 2106 practise it, and binary search plus hashing is the interview-sized alternative.</p>`,
  interview: {
    answer: `<p>"The brute force lines the needle up at every start of the haystack and compares, which is O(n times m) when long partial matches keep failing near the end. I'd use KMP to get O(n plus m). First I build the prefix function of the needle: pi of i is the length of the longest proper prefix of needle zero to i that's also a suffix of it. Then I scan the haystack once with j, the number of needle characters matched so far. The invariant is that before I read haystack i, j is the length of the longest prefix of the needle that ends at haystack i minus one. On a mismatch I set j to pi of j minus one, repeatedly, until the character fits or j is zero; on a match j goes up by one, and when j reaches m I've found a match ending at i, so it starts at i minus m plus one. Each step either advances i or shrinks j, and j only grows once per character, so the whole scan is linear. Space is O(m) for pi. If the interviewer prefers hashing, Rabin–Karp with a rolling hash gives the same expected time, but I'd check the letters whenever the hashes agree."</p>`,
    followups: [
      { q: "Why is KMP linear when there is a while loop inside the for loop?", a: "j increases by at most 1 per character of the text, so over the whole scan it increases at most n times. Every iteration of the while loop decreases j and j never goes below 0, so the while loop runs at most n times in total. That is amortised O(1) per character." },
      { q: "How would you pick the base and modulus for a rolling hash?", a: "A prime modulus near 10^9 so that products fit in a long, a base larger than the alphabet chosen at random when the program starts, characters mapped to values of at least 1, and either a check of the letters on every hash match or a second hash with a different prime." }
    ]
  },
  recall: {
    line: "pi[i] = longest border of s[0..i]; KMP falls back j = pi[j − 1]; Z = longest prefix match at i; rolling hash = (H[r] − H[l]·B^(r−l)) mod M with floorMod, verified or doubled.",
    cards: [
      { front: "Which cues point to KMP or a rolling hash rather than a plain scan?", back: "A pattern in a long text with n, m up to 10^5–10^6; borders, periods or repeated blocks; many substring comparisons; the longest repeated substring." },
      { front: "Invariant of the KMP search loop?", back: "Before text[i] is read, j is the length of the longest prefix of the pattern that ends at text[i − 1]. On a mismatch j = pi[j − 1] until text[i] fits or j = 0." },
      { front: "Why is KMP O(n + m)?", back: "j grows by at most 1 per text character and every fallback shrinks it, so the fallbacks total at most n; building pi is O(m) by the same argument." },
      { front: "How many collisions should you expect among D distinct substrings hashed modulo M?", back: "About D²/(2M) (the birthday bound): about 5 for D = 10^5 and M = 10^9. Verify matches, or use two moduli (about 5 × 10^−9)." },
      { front: "Java traps in substring hashing?", back: "% can be negative after a subtraction (use Math.floorMod), char values of 0 lose leading letters, and == compares String references, not text." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Prefix function and the Knuth–Morris–Pratt algorithm", url: "https://cp-algorithms.com/string/prefix-function.html" },
    { title: "CP-Algorithms: String hashing", url: "https://cp-algorithms.com/string/string-hashing.html" },
    { title: "CP-Algorithms: Z-function", url: "https://cp-algorithms.com/string/z-function.html" }
  ],
  quick: [
    { type: "single", q: "What is the prefix function of ABAB?",
      options: [
        { t: "[0, 0, 1, 2]", ok: true, why: "A and AB have no proper border; ABA has A; ABAB has AB." },
        { t: "[0, 1, 2, 3]", ok: false, why: "That would be the answer for AAAA, where every prefix is a border of the next." },
        { t: "[1, 1, 2, 2]", ok: false, why: "pi[0] is always 0: a single letter has no proper prefix." },
        { t: "[0, 0, 1, 1]", ok: false, why: "ABAB ends with AB, which is also its start, so pi[3] = 2." }
      ] },
    { type: "short", q: "About how many hash collisions does the birthday bound predict among 10^5 distinct windows hashed modulo 10^9? (A whole number.)",
      answers: ["5", "about 5", "five"], why: "D²/(2M) = 10^10 / (2 × 10^9) = 5. That is why a single hash near 10^9 needs a check of the letters or a second modulus." },
    { type: "single", q: "Why can the longest duplicate substring be found by binary search on its length?",
      options: [
        { t: "If some substring of length L occurs twice, its first L − 1 letters occur twice too, so 'a repeat of length L exists' is true up to the answer and false above it", ok: true, why: "That monotonic predicate is what binary search on the answer needs (lesson 8.4); each test hashes all windows of one length in O(n)." },
        { t: "Because the substrings are sorted", ok: false, why: "Nothing is sorted; the search runs over lengths, not over substrings." },
        { t: "Because hashing is O(log n)", ok: false, why: "Hashing all windows of one length is O(n); the log n comes from the number of lengths tried." },
        { t: "It cannot: every length must be tried", ok: false, why: "Monotonicity means about log n lengths are enough." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Find the first (or every) occurrence of a pattern in a text\" with n and m up to 10^5 or 10^6",
      "The longest prefix that is also a suffix, whether a string is a block repeated, its period",
      "Many substring comparisons: which substrings are equal, which occur twice",
      "\"The longest substring that occurs at least twice\": binary search on the length plus hashing",
      "\"Add the fewest letters in front to make a palindrome\": a border of s + # + reverse(s)",
      "All fixed-length windows of a string compared or counted"
    ],
    not: [
      "Not for one short pattern on small input in an interview: say the O(nm) bound and use indexOf, unless the interviewer wants the algorithm",
      "Not for many patterns at once: a trie, or Aho–Corasick (Go deeper)",
      "Not when letter order does not matter (an anagram of p inside s): a count-array sliding window (M6)",
      "Not for counting palindromic substrings: expand around centres (9.3) or Manacher"
    ]
  },
  idea: "Reuse what a comparison already learned: a rolling hash updates a window's fingerprint in O(1) as it slides, and the prefix function tells KMP how much of the current partial match survives a mismatch, so neither rereads the text.",
  invariant: "// before text[i] is read, j == length of the longest prefix of pattern that ends at text[i - 1]; on a mismatch j = pi[j - 1] until text[i] extends it or j == 0",
  correctness: `<p><b>Building the prefix function.</b> A border of <code>s[0..i]</code> of length k + 1 is a border of <code>s[0..i-1]</code> of length k extended by <code>s[i] == s[k]</code>. The borders of <code>s[0..i-1]</code> are exactly pi[i − 1], then pi[pi[i − 1] − 1], and so on down to 0, because a border of a border is a border, and every border shorter than the longest one is a border of the longest one. The loop tries these candidates from the longest down and stops at the first that extends, so it finds the longest border of <code>s[0..i]</code>.</p>
<p><b>The search</b> (loop invariant). <i>Initialisation:</i> before text[0], j = 0, the empty prefix. <i>Maintenance:</i> the prefixes of the pattern that end at text[i − 1] are j, pi[j − 1], …, by the same border argument, so the fallback loop tries every candidate that could be extended by text[i], longest first; the first that fits (or 0) is the longest prefix ending at text[i]. After a full match, j = pi[m − 1] is the longest proper prefix that still ends at i, so overlapping matches are not lost. <i>Termination:</i> every match ends at some i, and at that i the invariant gives j = m, so every match is reported once.</p>
<p><b>Hashing.</b> Equal strings have equal hashes, so a hash-based search with a check of the letters never misses a match and never reports a false one; only its running time depends on luck. Without the check, two different strings of length m collide for at most m − 1 of the M bases, because their difference is a non-zero polynomial of degree below m over the field of residues modulo a prime, and such a polynomial has fewer than m roots. With a random base the chance per pair is below m/M, which is the basis of the birthday estimate.</p>
<p><b>Binary search plus hashing.</b> The predicate "some substring of length L occurs twice" is true for every L up to the answer (a repeat of length L contains repeats of every shorter length at the same two positions) and false above it, so the binary search with the invariant "a repeat of length lo exists" converges on the answer.</p>`,
  cost: `<p><b>Naive search:</b> up to (n − m + 1)·m comparisons, O(nm): 99 001 000 for the red spell. <b>Prefix function:</b> O(m) time, an <code>int[m]</code>. <b>KMP search:</b> j grows at most once per text character and each fallback shrinks it, so at most 2n comparisons plus the fallbacks, O(n + m) time in all (299 000 comparisons for the red spell), and O(m) space. <b>Z-function:</b> O(n) time, because r only moves right and each comparison beyond r moves it. <b>Hashing:</b> O(n) to build the prefix hashes and powers (four <code>long[n + 1]</code> arrays for a double hash, 32 bytes per character), then O(1) per substring hash: a few multiplications and <code>floorMod</code> calls. <b>Rabin–Karp:</b> O(n + m) expected, plus O(m) to check each window whose hash matches. <b>Binary search plus hashing:</b> log n lengths, each an O(n) pass with <code>HashMap.putIfAbsent</code> (O(1) expected, but each entry boxes a <code>Long</code> and an <code>Integer</code>, about 50–60 bytes), so O(n log n) expected time and O(n) space.</p>`,
  template: {
    file: "practice/templates/m26-l3.java",
    varies: `<p>What varies between problems: <b>what you search in</b> (the text, <code>pattern + "#" + text</code> for one array, or <code>s + "#" + reverse(s)</code>), <b>what you read off</b> (every match, the first one, <code>pi[n - 1]</code>, the period n − pi[n − 1], positions with <code>z[i] == m</code>), <b>overlaps</b> (<code>j = pi[j - 1]</code> after a match keeps them, <code>j = 0</code> drops them), and for hashing <b>the window length</b> (fixed, or chosen by binary search), <b>how safe it must be</b> (one modulus with a check, or two moduli), and <b>the alphabet</b> (four letters fit in 2 bits each, an exact code with no collisions).</p>`
  },
  trace: {
    widget: "array", engine: "kmp-prefix",
    input: { s: "AABAAAB" },
    intro: `<p>The prefix function of AABAAAB. At each i, predict whether s[i] extends the current border k, and if it does not, which shorter border k falls back to. The interesting step is i = 5: extending the border AA of AABAA needs s[5] to be B, but it is A, so k falls back. To which shorter border, and does that one extend?</p>`,
    second: { input: { s: "AAACAAAA" }, columns: ["i", "k"],
      intro: `<p>Now fill the table for AAACAAAA without the visualiser: one row each time k changes, a fallback or a new value of pi[i]. At i = 3 the letter C falls back twice before k reaches 0; at i = 7 one fallback is enough. Then write down pi.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the KMP search loop",
    code: "int[] pi = prefixFunction(pattern);\nint m = pattern.length();\nfor (int i = 0, j = 0; i < text.length(); i++) {\n    while (j > 0 && text.charAt(i) != pattern.charAt(j)) j = [[1]];\n    if (text.charAt(i) == pattern.charAt(j)) [[2]];\n    if (j == m) {\n        found.add([[3]]);\n        j = [[4]];\n    }\n}",
    blanks: [
      { answer: "pi[j - 1]", options: ["pi[j - 1]", "pi[j]", "0", "j - 1"], why: "pi[j − 1] is the longest border of the j characters matched so far. pi[j] belongs to a prefix not matched yet; 0 throws away overlapping candidates; j − 1 assumes every shorter prefix still fits." },
      { answer: "j++", options: ["j++", "i++", "j = 0"], why: "A match extends the matched prefix by one character. i already advances in the for loop; adding i++ would skip a character." },
      { answer: "i - m + 1", options: ["i - m + 1", "i - m", "i"], why: "The match ends at i and has m characters, so it starts at i − m + 1. i − m is one too early (P0028#w3 returns the end minus m)." },
      { answer: "pi[j - 1]", options: ["pi[j - 1]", "0", "m"], why: "After a full match, keep the longest proper border so that overlapping matches are found. j = 0 misses RYR at 2 in RYRYRYR; j = m would read past the pattern." }
    ]
  },
  ladder: {
    warmup: ["P0028"],
    core: ["P0459", "P1392"],
    stretch: ["P1044"],
    disguised: ["P0214"],
    deeper: [
      { title: "CSES 1753 String Matching", url: "https://cses.fi/problemset/task/1753" },
      { title: "CSES 1732 Finding Borders", url: "https://cses.fi/problemset/task/1732" },
      { title: "CSES 1733 Finding Periods", url: "https://cses.fi/problemset/task/1733" },
      { title: "CSES 2106 Repeating Substring", url: "https://cses.fi/problemset/task/2106" }
    ]
  },
  bugs: [{ ref: "P0028#w1" }, { ref: "P0028#w2" }, { ref: "P0028#w3" }, { ref: "P0028#w4" }],
  whatIf: [
    { q: "What if you must find any of 10^4 alarm patterns in the log at once?", a: "Running KMP once per pattern costs 10^4 passes over the text. Put the patterns in a trie and add failure links (Aho–Corasick): one pass reports every occurrence of every pattern." },
    { q: "What if the text arrives as a stream you cannot store?", a: "KMP needs only the pattern, pi and the current j, so it runs on a stream with O(m) memory and reports each match as its last character arrives. A rolling hash also works with a buffer of the last m characters." },
    { q: "What if the tests are written to break your hash?", a: "A fixed, published base and modulus can be attacked by building colliding strings. Choose the base at random when the program starts, use two prime moduli, check the letters on every match, or use KMP or Z, which do not depend on luck." },
    { q: "What if the pattern may contain a wildcard that matches any one letter?", a: "Borders stop making sense, because a wildcard matches different letters at different positions. Split the pattern at the wildcards and match the pieces, or use DP for wildcard matching (44); arbitrary wildcards at scale are an FFT problem (Go deeper territory)." }
  ],
  contrast: {
    pattern: "sliding-window",
    text: `<p><b>A counting window or a rolling hash?</b> Both slide a window of fixed length over a string, but they keep different summaries. A sliding window with a 26-slot count (lesson 6.3) forgets the order of the letters, which is right for "is some anagram of p inside s?" (438, 567). A rolling hash keeps the order, which is right for "does p itself occur?" or "which windows are equal?". The cue is the word in the statement: permutation or anagram means counts; substring, occurrence or repeated means a rolling hash or KMP.</p>`
  }
};
