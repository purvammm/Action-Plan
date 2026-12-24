// Lesson 9.3 · Palindromes. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m09-l3/ (tools/run-examples.mjs checks them).
const S = ["S", "A", "S", "S", "A", "G"];
const X = i => 60 + i * 84;                          // left edge of cell i

export default {
  id: "m09-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m06-l2", "m09-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A palindrome reads the same in both directions, like "Malayalam". To check one string, compare its two ends and walk inwards. To find palindromes inside a string, turn the idea around: every palindrome has a middle, so start from each possible middle and grow outwards while the two ends still match. A string of n characters has 2n − 1 possible middles, so this costs at most O(n²) time and almost no memory.</p>`,
  analogy: {
    text: `<p>Folding a printed strip of the timetable along a crease. A palindrome is a stretch where the two halves land exactly on each other when folded. To find the longest one, try every crease, through a letter or between two letters, and unfold outwards from it until the two sides stop matching.</p>`,
    limit: `<p>Folding paper checks the whole stretch at once. The program compares one pair of characters per step, and it tries the creases one after another, which is why a string such as "SSSS…S", where every crease unfolds a long way, costs O(n²).</p>`
  },
  how: `<p><b>Checking one string: two pointers inwards.</b> As in lesson 6.2, put i at the left end and j at the right end, compare <code>s.charAt(i)</code> with <code>s.charAt(j)</code>, and move both inwards while they match; the string is a palindrome when the pointers meet. Variants change which characters count (Valid Palindrome, 125, skips everything that is not a letter or digit and ignores case) or allow one deletion (680: at the first mismatch, test the two ranges without one end). O(n) time, O(1) space.</p>
<p><b>Every palindrome has a centre.</b> A palindrome of odd length has a middle character; one of even length has a middle gap between two characters. A string of length n has n character centres and n − 1 gaps, so 2n − 1 centres in all (diagram). Removing both end characters of a palindrome leaves a smaller palindrome with the same centre, so the palindromes around one centre are nested like rings, and growing outwards from the centre meets them in order of size until the first mismatch.</p>
<p><b>Expanding from a centre.</b> Start with <code>lo = hi = c</code> for an odd centre, or <code>lo = c, hi = c + 1</code> for the gap after c. While both are inside the string and <code>s.charAt(lo) == s.charAt(hi)</code>, step <code>lo--</code> and <code>hi++</code>. When the loop stops, both ends have gone one step too far: the palindrome is <code>s[lo + 1 .. hi − 1]</code>, its length is <code>hi − lo − 1</code>, and its start is <code>c − (len − 1) / 2</code>, a formula that works for both lengths (second diagram). Keep the best start and length as two ints and cut the substring once at the end.</p>
<p><b>Longest and count.</b> The longest palindromic substring (5) is the longest of the 2n − 1 expansions. Counting palindromic substrings (647) uses the same loops: each successful step of an expansion reaches one more palindrome with that centre, so the count is the total number of successful steps. On the rake <code>LGSSASSAGSGPL</code> of the worked example the longest symmetric stretch is <code>SSASS</code>, and there are 19 palindromic stretches in all.</p>
<p><b>What it costs, measured.</b> Because every successful step is one palindrome, the total work is 2n loop exits plus the number of palindromic substrings. That number is small for ordinary text and n(n + 1)/2 when every character is the same: <code>Palindromes.java</code> counts 2 001 000 expansion steps for 2 000 identical coaches and 3 019 for a seeded random rake of the same length. So the worst case is O(n²), fine for the usual n ≤ 1 000 to 3 000, and the extra space is O(1). The brute force checks all n(n + 1)/2 substrings in O(n) each, O(n³); a DP table <code>isPal[i][j]</code> is O(n²) time and O(n²) memory, worth it only when many ranges will be queried later.</p>
<p><b>Substring or subsequence.</b> Expansion needs the palindrome to be contiguous, because it grows one character at each end. If characters may be skipped, as in the longest palindromic <i>subsequence</i> (516), use DP over pairs of ends (M23). And if you only need to know how long a palindrome you could <i>build</i> from some letters (409), count the letters (lesson 9.2): use every pair, plus one odd letter in the middle.</p>`,
  diagrams: [
    {
      id: "centres", title: "2n − 1 centres: six characters and five gaps",
      alt: "The rake S A S S A G at indices 0 to 5. Under each character is an odd centre, and between each pair of neighbours is an even centre, eleven in all. The even centre between indices 2 and 3 is highlighted: s[2] and s[3] are both S, then s[1] and s[4] are both A, so ASSA at indices 1 to 4 is a palindrome; the next pair, s[0] = S and s[5] = G, differs, so the expansion stops.",
      svg: `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
<g>${S.map((ch, i) => `<rect class="${i >= 1 && i <= 4 ? "c-hl" : "c-box"}" x="${X(i)}" y="20" width="70" height="40" rx="6"/><text class="t" x="${X(i) + 35}" y="46" text-anchor="middle">${ch}</text><text class="t-s" x="${X(i) + 35}" y="78" text-anchor="middle">${i}</text>`).join("")}</g>
<g>${S.map((_, i) => `<circle class="c-box" cx="${X(i) + 35}" cy="96" r="5"/>`).join("")}</g>
<g>${S.slice(1).map((_, i) => `<rect class="${i === 2 ? "c-alt" : "c-box"}" x="${X(i) + 73}" y="90" width="8" height="12" rx="2"/>`).join("")}</g>
<text class="t-s" x="60" y="126">dots: 6 odd centres (characters) · bars: 5 even centres (gaps)</text>
<path class="ar" d="M 296 150 L 216 150"/><path class="ar" d="M 304 150 L 384 150"/>
<text class="t-s" x="300" y="172" text-anchor="middle">from the gap 2|3: S = S, then A = A, then S and G differ</text>
<text class="t t-b" x="300" y="206" text-anchor="middle">longest palindrome with this centre: ASSA (indices 1 to 4)</text>
</svg>`
    },
    {
      id: "one-step-past", title: "When the loop stops, both ends are one step past the palindrome",
      alt: "The same rake S A S S A G. Expanding from the gap between indices 2 and 3, the loop stops with lo = 0 and hi = 5, because S and G differ. The palindrome is s[lo + 1 .. hi − 1] = s[1..4], its length is hi − lo − 1 = 4, and its start is c − (len − 1) / 2 = 2 − 1 = 1.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
<g>${S.map((ch, i) => `<rect class="${i === 0 || i === 5 ? "c-mute" : "c-hl"}" x="${X(i)}" y="60" width="70" height="40" rx="6"/><text class="t" x="${X(i) + 35}" y="86" text-anchor="middle">${ch}</text><text class="t-s" x="${X(i) + 35}" y="118" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="95" y="18" text-anchor="middle">lo = 0</text><path class="ar" d="M 95 24 L 95 56"/>
<text class="t-s" x="515" y="18" text-anchor="middle">hi = 5</text><path class="ar" d="M 515 24 L 515 56"/>
<text class="t-s" x="60" y="148">the loop stopped because s[0] = S and s[5] = G differ</text>
<text class="t t-b" x="60" y="178">palindrome s[lo + 1 .. hi − 1] = s[1..4], length hi − lo − 1 = 4</text>
<text class="t-s" x="60" y="206">start = c − (len − 1) / 2 = 2 − 1 = 1 (c = 2, the left side of the gap)</text>
</svg>`
    }
  ],
  example: {
    title: "Symmetric stretches of a rake, and what the expansion costs",
    tabs: [
      { label: "Palindromes.java", file: "practice/examples/m09-l3/Palindromes.java",
        output: "isPalindrome(\"Nitin\") = true\nisPalindrome(\"Malayalam\") = true\nisPalindrome(\"Rail Saathi\") = false\nisPalindrome(\"A1-a\") = true\nrake LGSSASSAGSGPL: longest symmetric stretch SSASS, palindromic stretches 19\nn = 2000: 2001000 expansions when every coach is S, 3019 for a seeded random rake\n" }
    ],
    note: `<p>Run it with <code>java --source 21 Palindromes.java</code>. A coach order that reads the same from both ends stops at the same platform marks when the train reverses at a terminus, so Rail Saathi's display can keep it. <code>isPalindrome</code> skips characters that are not letters or digits and ignores case, so <code>"A1-a"</code> passes. The last line is the cost argument in numbers: 2 001 000 is exactly 2000 × 2001 / 2, the number of palindromic substrings of 2 000 identical letters, and a random rake has only 3 019. Count the work in your own tests on the worst input, not on a typical one.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>How many palindromic substrings does <code>"SAAS"</code> have? Count every occurrence: the same text at two positions counts twice.</p>`,
      answer: "6", accept: ["6", "six"],
      explain: `<p>Four single letters, then <code>"AA"</code> from the gap 1|2, then <code>"SAAS"</code> from the same gap one step further: 6. No other centre grows. <code>CountPal.java</code> expands every centre and prints <code>6: S A AA SAAS A S</code> in the order it finds them.</p>` },
    { type: "choose", q: `<p>You need the length of the longest palindromic <i>subsequence</i> of a string of length up to 1 000 (characters may be skipped). Which approach is correct?</p>`,
      options: [
        { t: "Expand around all 2n − 1 centres", ok: false, why: "Expansion only finds contiguous palindromes. In \"SxAyS\" the subsequence SAS has length 3, but no substring longer than 1 is a palindrome." },
        { t: "Manacher's algorithm", ok: false, why: "It is a faster way to find palindromic substrings, so it has the same limitation." },
        { t: "DP over pairs of ends: dp[i][j] = dp[i + 1][j − 1] + 2 if s[i] == s[j], otherwise max(dp[i + 1][j], dp[i][j − 1])", ok: true, why: "Each pair of ends either matches and wraps a smaller answer, or one end is skipped. O(n²) time, which fits n = 1 000 (M23)." },
        { t: "Two pointers from both ends, skipping the left character on a mismatch", ok: false, why: "A greedy skip can throw away the character that a longer subsequence needed; there is no exchange argument that makes it safe." }
      ] },
    { type: "fixbug", q: `<p>This <code>expand</code> returns 5 for <code>"aba"</code> from centre 1, but the palindrome has length 3. Fix the return line.</p>`,
      code: "static int expand(String s, int lo, int hi) {\n    while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {\n        lo--;\n        hi++;\n    }\n    return hi - lo + 1;\n}",
      answer: "return hi - lo - 1;",
      accept: ["return hi - lo - 1;", "return hi - lo - 1", "return hi-lo-1;", "return (hi - 1) - (lo + 1) + 1;"],
      explain: `<p>The loop stops one step past the palindrome on each side: here at lo = −1 and hi = 3. The palindrome is <code>s[lo + 1 .. hi − 1]</code>, whose length is (hi − 1) − (lo + 1) + 1 = hi − lo − 1 = 3. <code>ExpandBug.java</code> prints <code>buggy: 5, fixed: 3</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m09-l3/CountPal.java", run: true, output: "6: S A AA SAAS A S\n" },
    { file: "practice/examples/m09-l3/ExpandBug.java", run: true, output: "buggy: 5, fixed: 3\n" },
    { file: "practice/examples/m09-l3/ManacherCheck.java", run: true, output: "2000 random strings over {a, b}: mismatches 0\nn = 2000, every coach S: expand-centre 2001000 steps, Manacher 3999 steps\n" }
  ],
  mistakes: [
    { mistake: `<p>Expanding only from character centres.</p>`, fix: `<p>Even-length palindromes such as "bb" or "ASSA" have a gap as their centre and are never found (P0005#w1). Expand from <code>(c, c)</code> and from <code>(c, c + 1)</code> for every c.</p>` },
    { mistake: `<p>Computing the start of the best palindrome as <code>c - len / 2</code>.</p>`, fix: `<p>That is right for odd lengths and one too far left for even ones, because c is the left side of the gap (P0005#w2). Use <code>c - (len - 1) / 2</code>, and check it on one odd and one even example.</p>` },
    { mistake: `<p>Taking the longest common substring of s and its reverse.</p>`, fix: `<p>A common substring of s and reverse(s) can come from two different places that are mirror images, not one palindrome: for "abcdba" it finds "ab" (P0005#w3). Expand around centres instead.</p>` },
    { mistake: `<p>Reading the palindrome as <code>s.substring(lo, hi + 1)</code> or its length as <code>hi - lo + 1</code> after the loop.</p>`, fix: `<p>The loop exits after moving one step past both ends. The palindrome is <code>s[lo + 1 .. hi − 1]</code>, length <code>hi - lo - 1</code>; <code>substring(lo, …)</code> can even throw at lo = −1.</p>` },
    { mistake: `<p>Creating a substring at every centre to compare lengths.</p>`, fix: `<p>Each <code>substring</code> copies up to n characters, adding O(n) allocation to all 2n − 1 centres. Keep the best start and length as ints and cut once at the end.</p>` }
  ],
  production: `<p>Palindromes themselves are mostly an interview and contest topic, so be honest about that in an interview. The ideas transfer, though. In bioinformatics, many restriction-enzyme sites are reverse-complement palindromes: EcoRI's site GAATTC reads the same on the complementary strand, read in the opposite direction, and sequence tools scan genomes for such sites with centre-based or linear-time palindrome algorithms. The cost lesson is general: an algorithm whose work depends on the data (here the number of palindromic substrings) is fast on typical inputs and quadratic on adversarial ones, which is why performance tests use worst cases such as a string of one repeated letter, not only random text. And Manacher's trick of reusing what a larger structure already proved, explained in Go deeper, is the same idea that makes the Z-function linear in string matching (M26). In Rail Saathi, the symmetric rake of the worked example is a small display rule, and the two-pointer check runs on every rake change.</p>`,
  deeper: `<p><b>Manacher's idea, in O(n).</b> Expansion is slow on "SSSS…S" because it re-checks characters that an earlier, longer palindrome has already shown to be equal. Manacher (1975) keeps the palindrome found so far that reaches furthest right, <code>t[l..r]</code>. For a new centre i inside it, the mirror centre <code>j = l + r − i</code> was already expanded, and inside <code>[l, r]</code> the text around i is the mirror image of the text around j. So the radius at i is at least <code>min(radius at j, r − i + 1)</code>, and the expansion starts from there instead of from 1. Every successful comparison after that moves r to the right, and r never moves left, so all the successful comparisons together number at most the length of the text: O(n).</p>
<p><b>One case instead of two.</b> To treat even and odd lengths with one loop, insert a separator between all characters and at both ends: <code>SAAS</code> becomes <code>#S#A#A#S#</code>. Every palindrome of the original becomes an odd palindrome centred on a letter or on a <code>#</code>, and a radius r (centre included) in the new text is a palindrome of length r − 1 in the original. <code>ManacherCheck.java</code> implements it this way, agrees with expansion on 2 000 random strings over {a, b}, and needs 3 999 successful comparisons for 2 000 identical letters, where expansion needs 2 001 000.</p>
<p><b>When to mention it.</b> Manacher is Tier 4 in this course: interviews rarely ask you to write it. Say that an O(n) algorithm exists and what it reuses, and write the O(n²) expansion. Other routes to faster palindrome questions are binary search on the radius with rolling hashes, O(n log n) (M26), and the palindromic tree, which counts distinct palindromes.</p>
<p><b>Many range queries.</b> If you will ask "is s[l..r] a palindrome?" many times, as in Palindrome Partitioning (131), mark <code>isPal[lo][hi] = true</code> at every successful expansion step: O(n²) time and memory once, then O(1) per query. With Manacher's radii the same question costs O(1) per query after O(n) preprocessing: s[l..r] is a palindrome exactly when the radius at its centre reaches l.</p>`,
  interview: {
    answer: `<p>"Every palindrome has a centre: a character if its length is odd, a gap between two characters if it's even. So I'll try all 2n minus 1 centres. From each one I move lo left and hi right while both are in range and the characters match. The invariant inside that loop is that s from lo plus 1 to hi minus 1 is a palindrome; when it stops, that's the longest palindrome with this centre, of length hi minus lo minus 1. I keep the best length and its start, which is centre minus (length minus 1) over 2, and I cut the substring once at the end. Each successful step finds one palindromic substring, so the work is linear plus the number of palindromes: O(n²) in the worst case, a string of one repeated letter, and O(1) extra space. For n up to a few thousand that's fine. If n were 10⁵ or more, I'd mention Manacher's algorithm, which reuses the mirror image inside the rightmost palindrome to get O(n). I'd test one character, two equal characters, an even-length winner, all characters equal, and all characters different."</p>`,
    followups: [
      { q: "Can you do better than O(n²)?", a: "Yes. Manacher's algorithm reuses the radius of the mirror centre inside the palindrome that reaches furthest right, and every successful comparison extends that boundary, so it is O(n). Binary search on the radius with rolling hashes gives O(n log n) and is easier to get right under pressure." },
      { q: "How would you count all palindromic substrings instead of finding the longest?", a: "Use the same expansions and add one for every successful step, because each step reaches one more palindrome with that centre. For n up to 10⁵ the count can reach about 5 · 10⁹, so I'd keep it in a long." }
    ]
  },
  recall: {
    line: "Try all 2n − 1 centres (c, c) and (c, c + 1); expand while the ends match; the palindrome is s[lo + 1 .. hi − 1], length hi − lo − 1, start c − (len − 1) / 2; O(n²) worst case, O(1) space.",
    cards: [
      { front: "Which cue points to expanding around centres?", back: "The longest, or the number of, palindromic substrings (contiguous), with n up to a few thousand so O(n²) fits." },
      { front: "Invariant of the expansion loop, and the length when it stops?", back: "s[lo + 1 .. hi − 1] is a palindrome with this centre. The loop stops one step past both ends, so the length is hi − lo − 1." },
      { front: "Cost of expand-around-centre, and its worst input?", back: "2n − 1 centres; total successful steps = the number of palindromic substrings, up to n(n + 1)/2 for one repeated letter: O(n²) time, O(1) space." },
      { front: "Start index of a palindrome of length len found from centre c (odd (c, c) or even (c, c + 1))?", back: "c − (len − 1) / 2, for both parities. c − len / 2 is one off for even lengths." },
      { front: "Longest palindromic subsequence (characters may be skipped): expansion or DP?", back: "DP over pairs of ends (or LCS with the reverse): expansion only finds contiguous palindromes." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Manacher's algorithm (finding all sub-palindromes in O(N))", url: "https://cp-algorithms.com/string/manacher.html" },
    { title: "Java SE 21 API: String (charAt, substring)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html" }
  ],
  quick: [
    { type: "short", q: "How many centres does expand-around-centre try for a string of length 7?",
      answers: ["13", "thirteen"], why: "7 character centres for odd lengths and 6 gaps between neighbours for even lengths: 2n − 1 = 13." },
    { type: "single", q: "The loop while (lo >= 0 && hi < n && s.charAt(lo) == s.charAt(hi)) { lo--; hi++; } has stopped. Where is the palindrome?",
      options: [
        { t: "s[lo + 1 .. hi − 1], of length hi − lo − 1", ok: true, why: "The last step moved both ends one place past the last matching pair." },
        { t: "s[lo .. hi], of length hi − lo + 1", ok: false, why: "s[lo] and s[hi] are the pair that failed (or lie outside the string)." },
        { t: "s[lo + 1 .. hi], of length hi − lo", ok: false, why: "That keeps the failing right end and drops nothing on the left consistently." }
      ] },
    { type: "single", q: "Which input of length n makes expand-around-centre do the most work?",
      options: [
        { t: "One letter repeated n times", ok: true, why: "Every substring is a palindrome, so the successful steps total n(n + 1)/2: the O(n²) worst case." },
        { t: "n distinct letters", ok: false, why: "No two neighbours match, so each centre stops after one comparison: O(n)." },
        { t: "A random string over 26 letters", ok: false, why: "Long palindromes are rare, so the work stays close to O(n)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Longest palindromic substring\", \"count palindromic substrings\": a contiguous stretch that reads the same both ways",
      "n up to about 1 000 to 3 000, so an O(n²) scan with O(1) memory fits",
      "Check whether a string or a range is a palindrome, skipping characters or allowing one deletion: two pointers inwards",
      "A later step needs \"is s[l..r] a palindrome?\" many times: mark every palindrome found by expansion"
    ],
    not: [
      "Not for a palindromic subsequence (characters may be skipped): DP over pairs of ends (516, M23)",
      "Not when the question is whether the letters can be rearranged into a palindrome: count the letters (409, lesson 9.2)",
      "Not for n around 10⁵ to 10⁶ with a worst-case input: Manacher or hashing (Go deeper, M26)"
    ]
  },
  idea: "Every palindrome has a centre, a character or the gap between two, so try all 2n − 1 centres and grow outwards while the two ends match.",
  invariant: "// in expand: s[lo + 1 .. hi - 1] is a palindrome; outer loop: s[bestStart, bestStart + bestLen) is the longest palindrome with a centre before c",
  correctness: `<p><b>One centre each, nested.</b> The palindrome s[i..j] has the centre (i + j) / 2 if its length is odd (a character) and the gap after index (i + j − 1) / 2 if it is even. If its length is at least 2, then s[i + 1 .. j − 1] is also a palindrome with the same centre, because a palindrome's first and last characters are equal and the rest still reads the same both ways. So the palindromes with one centre form a chain, each one two characters longer than the last.</p>
<p><b>expand finds the longest in its chain</b> (loop invariant). <i>Initialisation:</i> for (c, c), s[lo + 1 .. hi − 1] is empty; for (c, c + 1) it is empty as well; both are palindromes. <i>Maintenance:</i> if s[lo] == s[hi], adding these equal characters at both ends of a palindrome gives a palindrome, so after <code>lo--, hi++</code> the invariant holds again. <i>Termination:</i> the loop stops when lo &lt; 0, hi ≥ n or s[lo] ≠ s[hi]. Any longer palindrome with this centre would contain s[lo..hi] with the same centre (by the nesting above), but those ends are outside the string or differ. So hi − lo − 1 is the length of the longest palindrome with this centre.</p>
<p><b>The outer loop.</b> Invariant: before centre c, the best record is the longest palindrome over all centres before c. Taking the maximum with the two expansions at c keeps it true, and after all 2n − 1 centres it covers every palindrome. The start formula: an odd length 2k + 1 around c starts at c − k; an even length 2k around the gap after c starts at c − k + 1; both equal c − (len − 1) / 2 with integer division. <b>Counting:</b> each successful step reaches exactly one new palindrome (the next in its centre's chain), and each palindrome lies in exactly one chain, so every palindrome is counted once.</p>`,
  cost: `<p><b>Time:</b> there are 2n expand calls (the last gap returns at once). The successful steps over all calls equal the number P of palindromic substrings, and each call ends with one failing test, so the work is 2n + P loop tests. P ≤ n(n + 1)/2, reached when every character is the same, so the worst case is O(n²): 2 001 000 successful steps for n = 2 000 identical letters against 3 019 on a random rake. <code>charAt</code> is O(1); the one <code>substring</code> at the end copies the answer, O(len).</p>
<p><b>Space:</b> O(1): two ints for the best palindrome and two for the pointers. A DP table <code>boolean[n][n]</code> would take n² bytes, about 1 MB at n = 1 000, and is only worth it when many ranges are queried later. <b>Manacher</b> (Go deeper): O(n) time and an int array of 2n + 1 radii.</p>`,
  template: {
    file: "practice/templates/m09-l3.java",
    varies: `<p>What varies between problems: what you <b>record at each centre</b> (the longest: start and length; a count: the successful steps, in a <code>long</code>; every range: mark <code>isPal[lo][hi]</code> for later queries); which <b>characters count</b> (letters and digits only, case ignored); and the outer question: a palindrome <b>inside</b> the string (centres) or a check of the <b>whole</b> string or one range (two pointers inwards, possibly with one deletion).</p>`
  },
  trace: {
    widget: "array", engine: "expand-centre",
    input: { s: "SASSAG" },
    intro: `<p>The rake <code>SASSAG</code> (S sleeper, A AC, G general). For each centre, predict whether the expansion steps outwards or stops, and what <code>expand</code> returns; then predict <code>best</code> after each centre. An odd centre wins first and an even one overtakes it later: predict where.</p>`,
    second: { input: { s: "SASGAAG" }, columns: ["centre", "best"],
      intro: `<p>Now fill the table for a second rake without the visualiser: one row per centre, after both of its expansions (the character and the gap after it), with <code>best</code> written without quotes. Then check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete the longest palindromic substring by expansion",
    code: "static String longestPalindrome(String s) {\n    int bestStart = 0, bestLen = 1;\n    for (int c = 0; c < s.length(); c++) {\n        int len = Math.max(expand(s, c, c), expand(s, c, [[1]]));\n        if (len > bestLen) {\n            bestLen = len;\n            bestStart = [[2]];\n        }\n    }\n    return s.substring(bestStart, bestStart + bestLen);\n}\n\nstatic int expand(String s, int lo, int hi) {\n    while ([[3]] && s.charAt(lo) == s.charAt(hi)) {\n        lo--;\n        hi++;\n    }\n    return [[4]];\n}",
    blanks: [
      { answer: "c + 1", options: ["c + 1", "c", "c - 1"], why: "The even centre is the gap after c, so the two ends start at c and c + 1. With c both calls are odd and even palindromes are never found (P0005#w1); with c − 1 the ends start crossed, and at c = 0 charAt(−1) throws." },
      { answer: "c - (len - 1) / 2", options: ["c - (len - 1) / 2", "c - len / 2", "c - len"], why: "For odd len = 2k + 1 the start is c − k; for even len = 2k around the gap after c it is c − k + 1. Only c − (len − 1) / 2 gives both; c − len / 2 is one too far left for even lengths (P0005#w2)." },
      { answer: "lo >= 0 && hi < s.length()", options: ["lo >= 0 && hi < s.length()", "lo > 0 && hi < s.length()", "lo >= 0 && hi <= s.length()"], why: "Both ends must be valid indices before charAt. lo > 0 never uses index 0, so palindromes that start the string are missed; hi <= s.length() reads charAt(n) and throws." },
      { answer: "hi - lo - 1", options: ["hi - lo - 1", "hi - lo + 1", "hi - lo"], why: "The loop stops one step past both ends, so the palindrome is s[lo + 1 .. hi − 1] and its length is hi − lo − 1 (ExpandBug.java)." }
    ]
  },
  ladder: {
    warmup: ["P0125", "P0409"],
    core: ["P0005", "P0647", "P0680"],
    stretch: ["P0516", "P0214"],
    disguised: ["P0131"],
    deeper: [
      { title: "CSES 1111 Longest Palindrome (n up to 10⁶: Manacher or hashing)", url: "https://cses.fi/problemset/task/1111" },
      { title: "CSES 2420 Palindrome Queries", url: "https://cses.fi/problemset/task/2420" }
    ]
  },
  bugs: [{ ref: "P0005#w1" }, { ref: "P0005#w2" }, { ref: "P0005#w3" }],
  whatIf: [
    { q: "What if n is up to 10⁵?", a: "The worst case, one repeated letter, needs about 5 · 10⁹ expansion steps: too slow. Use Manacher's algorithm, O(n), or binary search on the radius with rolling hashes, O(n log n)." },
    { q: "What if characters may be skipped, so you want the longest palindromic subsequence?", a: "Expansion no longer applies, because it only grows contiguous stretches. Use DP over pairs of ends, O(n²) time (516, M23)." },
    { q: "What if many queries ask whether s[l..r] is a palindrome?", a: "Precompute once: mark isPal[lo][hi] at every successful expansion step (O(n²) time and memory), or keep Manacher's radii (O(n)) and check whether the radius at the range's centre reaches l. Then each query is O(1)." },
    { q: "What if one character may be deleted to make the whole string a palindrome?", a: "Two pointers inwards; at the first mismatch, test the two ranges that skip one end, s[i + 1..j] and s[i..j − 1]: O(n) (680, lesson 6.2)." }
  ],
  contrast: {
    pattern: "dp-string",
    text: `<p><b>Expansion or string DP?</b> Expansion needs the palindrome to be contiguous: it grows one character at each end of a substring. When characters may be skipped, as in the longest palindromic <i>subsequence</i> (516) or the fewest insertions to make a palindrome (1312), each pair of ends either matches or loses one end, and the right tool is DP over (i, j) in O(n²) (M23). The cue is in one word: "substring" means expand around centres; "subsequence", "delete any characters" or "insert characters" means DP.</p>`
  }
};
