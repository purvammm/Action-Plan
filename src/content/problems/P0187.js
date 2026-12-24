export default {
  id: "P0187",
  source: "LeetCode 187",
  site: "leetcode",
  num: 187,
  title: "Repeated DNA Sequences",
  url: "https://leetcode.com/problems/repeated-dna-sequences/",
  difficulty: "Medium",
  tier: 3,
  minutes: 25,
  patterns: ["string-matching", "hashing", "bits"],
  module: "m26",

  contract: `<p>A DNA string <code>s</code> uses only the letters A, C, G and T. Return every 10-letter substring that occurs <b>more than once</b> in <code>s</code>, each such sequence listed once, in any order. Occurrences may overlap.</p>`,
  clarify: [
    { q: "If a sequence occurs three or more times, is it listed more than once?", a: "No. Each repeated sequence appears exactly once in the answer, however often it occurs." },
    { q: "Can occurrences overlap?", a: "Yes. In thirteen A's the sequence of ten A's starts at indices 0, 1, 2 and 3, and it counts as repeated." },
    { q: "What if s is shorter than eleven letters?", a: "A sequence needs two different starting positions, so with fewer than 11 letters the answer is empty; with fewer than 10 there is not even one window." },
    { q: "Does the order of the output matter?", a: "No, any order is accepted; the course tests compare the lists as multisets." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 10⁵ · every letter is A, C, G or T</p>`,
  target: `<p>There are n − 9 windows. Putting each one into a <code>HashSet&lt;String&gt;</code> works: O(10n) time and up to 10⁵ strings of 10 characters in memory. Encoding each window as a number does better: with four letters, two bits per letter, a window is a 20-bit integer, updated in O(1) as the window slides. That is a <b>rolling hash</b> with base 4 and no collisions, since 4¹⁰ = 2²⁰ codes fit in an <code>int</code>. Either way the work is O(n), about 10⁵ steps.</p>`,
  handExample: {
    input: "s = \"GGGGGGGGGGGGCCCCCCCCCCC\"",
    answer: "[\"GGGGGGGGGG\", \"CCCCCCCCCC\"]",
    accept: ["[\"GGGGGGGGGG\", \"CCCCCCCCCC\"]", "[\"CCCCCCCCCC\", \"GGGGGGGGGG\"]", "GGGGGGGGGG, CCCCCCCCCC", "CCCCCCCCCC, GGGGGGGGGG", "GGGGGGGGGG CCCCCCCCCC"],
    explain: `<p>There are twelve G's, so ten G's start at indices 0, 1 and 2; then eleven C's, so ten C's start twice. Both sequences are repeated and each is listed once. Windows that mix the two letters, such as "GGGGGGGGGC", occur only once.</p>`
  },
  six: {
    contract: "Return each 10-letter substring of a DNA string that occurs at least twice (overlaps allowed), each listed once, in any order.",
    constraints: "n ≤ 10⁵ and a four-letter alphabet: O(n) with a 20-bit code per window.",
    example: "\"AAAAAAAAAAAAA\" (13 A's) → [\"AAAAAAAAAA\"].",
    brute: "A HashSet<String> of all windows: O(10n) time and about 10⁵ small strings, acceptable here; comparing every pair of windows would be O(n²).",
    bottleneck: "Building and hashing a new 10-character string per window repeats work: consecutive windows share nine letters. A 2-bit code per letter lets each window's code be computed from the previous one in O(1).",
    invariant: "After s[i] is read, the low 20 bits of code encode s[i − 9..i], two bits per letter. It breaks if the shift is not masked with 0xFFFFF (older letters stay in the code), or if a sequence is reported on every repeat instead of only the second time."
  },
  hints: {
    h1: `<p>Two consecutive windows share nine of their ten letters. Can you describe a window by something you update in O(1) when it slides one step?</p>`,
    h2: `<p>Four letters fit in two bits each, so ten letters fit in 20 bits of an <code>int</code>. When the window slides, shift the code left by 2, put the new letter's bits at the bottom, and throw away the bits of the letter that left. How do you count how many times each code has been seen, and when exactly do you report a sequence?</p>`,
    idea: `<p><code>code = ((code &lt;&lt; 2) | bits(c)) &amp; 0xFFFFF</code> for each letter. From index 9 on, the code identifies a full window; count it in a <code>HashMap&lt;Integer, Integer&gt;</code> and add <code>s.substring(i − 9, i + 1)</code> to the answer exactly when <code>count.merge(code, 1, Integer::sum)</code> returns 2.</p>`
  },
  steps: [
    { label: "Map each letter to two bits", html: `<p>A → 0, C → 1, G → 2, T → 3, with a <code>switch</code> expression. Four different values in two bits means two windows get the same code only when they are the same sequence.</p>` },
    { label: "Slide the 20-bit window", html: `<p><code>code &lt;&lt; 2</code> moves the window's letters up one place, <code>| bits(c)</code> adds the new letter at the bottom, and <code>&amp; 0xFFFFF</code> keeps exactly the last ten letters, dropping the one that left.</p>` },
    { label: "Wait for the first full window", html: `<p>The first window ends at index 9, so skip indices 0 to 8; before that the code holds fewer than ten letters.</p>` },
    { label: "Report on the second sighting only", html: `<p><code>count.merge(code, 1, Integer::sum)</code> returns the new count. Add the window's text when it becomes 2: then each repeated sequence enters the answer once, whether it occurs twice or a thousand times.</p>` }
  ],
  correctness: `<p><b>The code is exact.</b> Write each letter as a base-4 digit. After s[i] is read (i ≥ 9), the invariant says <code>code</code> = Σ bits(s[i − k]) · 4<sup>k</sup> for k = 0..9. Initially the code is 0. Reading a letter multiplies the old value by 4 (the shift), adds the new digit, and the mask removes the digit of weight 4<sup>10</sup>, which belonged to s[i − 10]. So the invariant holds for i + 1. Base-4 numbers with ten digits are equal exactly when all digits are equal, so two windows share a code exactly when they are the same sequence: there are no collisions.</p>
<p><b>Each repeated sequence is reported exactly once.</b> The count of a code is incremented once per window, in left-to-right order. A sequence that occurs at least twice reaches count 2 exactly once, at its second occurrence, and that is the only time it is added. A sequence that occurs once never reaches 2.</p>`,
  complexity: `<p><b>Time.</b> One pass of n steps. Each step does a shift, an OR and an AND, and from index 9 on one <code>HashMap.merge</code>, O(1) on average. Each reported sequence costs one 10-character <code>substring</code>. Total O(n).</p>
<p><b>Space.</b> The map holds at most n − 9 distinct codes, about 10⁵ entries of boxed <code>Integer</code>s. Because codes are below 2²⁰, an <code>int[1 &lt;&lt; 20]</code> or a <code>byte[]</code> of counters (capped at 2, so a byte cannot overflow) would avoid hashing entirely, at a fixed cost of 4 MB or 1 MB.</p>`,
  traceNote: `<p>Each row is a window, labelled by the index i of its last letter. The string repeats the block "AAAC", so the window ending at i = 13 is the same as the one ending at i = 9. Watch the code column: it is the same 20-bit number in both rows, and "seen" reaches 2 exactly on the row that adds the sequence to the result.</p>`,
  wrong: [
    {
      id: "w1", label: "Reporting every repeat", defect: "contract",
      find: "== 2) result.add", replace: ">= 2) result.add",
      why: `<p>Each repeated sequence must appear once in the answer. With <code>&gt;= 2</code> it is added again on its third, fourth, … occurrence: thirteen A's put "AAAAAAAAAA" into the list three times. The same bug appears in the string version as <code>if (!seen.add(window)) result.add(window)</code>; it needs a second set of reported windows, or a count compared with exactly 2.</p>`,
      test: { a: ["AAAAAAAAAAAAA"], e: ["AAAAAAAAAA"] }, stress: true
    },
    {
      id: "w2", label: "Skipping the first full window", defect: "off-by-one",
      find: "if (i < 9) continue;", replace: "if (i < 10) continue;",
      why: `<p>The window s[0..9] ends at index 9, so index 9 must be counted. Skipping it loses the first window, and a sequence that occurs only there and once more is missed: eleven A's have exactly two windows, and this version sees only one of them, returning an empty list.</p>`,
      test: { a: ["AAAAAAAAAAA"], e: ["AAAAAAAAAA"] }
    },
    {
      id: "w3", label: "Forgetting to drop the letter that left", defect: "invariant",
      find: "code = ((code << 2) | bits(s.charAt(i))) & 0xFFFFF;", replace: "code = (code << 2) | bits(s.charAt(i));",
      why: `<p>Without the mask, the code keeps older letters: an <code>int</code> holds the last 16 letters, not 10. Two equal windows then get different codes whenever the letters before them differ. In "C" + ten A's + "G" + ten A's, the two runs of ten A's follow a C and a G respectively, so they never match and the repeat is missed.</p>`,
      test: { a: ["CAAAAAAAAAAGAAAAAAAAAA"], e: ["AAAAAAAAAA"] }
    }
  ],
  variations: [
    `<p><b>A polynomial rolling hash:</b> for a larger alphabet or longer windows, use <code>h = (h · B + c) mod M</code> and remove the outgoing letter with <code>h − c<sub>out</sub> · B<sup>L − 1</sup></code> (mod M, kept non-negative). Collisions become possible, so either verify matches by comparing the text or use two moduli (double hashing).</p>`,
    `<p><b>Longest Duplicate Substring (LeetCode 1044):</b> binary search on the length L; for each L, a rolling hash finds whether some window of length L repeats. O(n log n) with hashing.</p>`,
    `<p><b>Windows of any length k:</b> the mask becomes <code>(1 &lt;&lt; 2k) − 1</code>, which works for k ≤ 15 in an <code>int</code> and k ≤ 31 in a <code>long</code>; beyond that, switch to a polynomial hash.</p>`,
    `<p><b>Find the Index of the First Occurrence in a String (LeetCode 28):</b> matching one pattern instead of finding repeats; KMP, or a rolling hash of the pattern compared with each window (Rabin–Karp).</p>`
  ],
  explain: `<p>"I need the ten-letter windows that appear at least twice. Putting every window string in a hash set would work in O(10n), but I can avoid building strings: there are only four letters, so each fits in two bits and a whole window fits in twenty bits of an int. As the window slides, I shift the code left by two, OR in the new letter and mask with 0xFFFFF to drop the letter that left; that's a rolling hash with base four and no collisions. From index nine on I count codes in a HashMap with merge, and I add the window's text exactly when its count becomes two, so a sequence that appears many times is still reported once. The invariant is that the low twenty bits always encode exactly the last ten letters. It's O(n) time with at most n map entries. I'd test a string shorter than ten, exactly eleven equal letters, a run that repeats many times, and the same window after different letters, which catches a missing mask."</p>`,
  followups: [
    { q: "Why can't two different windows get the same code?", a: "The code is the window written as a ten-digit number in base 4, one digit per letter. Two such numbers are equal only when every digit is equal, so the encoding is a perfect hash. A polynomial hash modulo a prime does not have this property, which is why it needs a check or two moduli." },
    { q: "What would you change for windows of length 40?", a: "40 letters need 80 bits, more than a long. Use a polynomial rolling hash with a large modulus (or two moduli) and confirm a suspected repeat by comparing the actual substrings, or store the hash together with one starting index." }
  ],
  insight: {
    trigger: "Find repeated (or matching) fixed-length windows in a long string over a small alphabet.",
    technique: "A rolling 2-bit encoding: code = ((code << 2) | bits(c)) & mask, counted in a HashMap; report when the count reaches exactly 2.",
    invariant: "After s[i] is read, the low 20 bits of code are exactly the last ten letters, so equal codes mean equal windows.",
    trap: "Forgetting the mask, reporting on every repeat, and skipping the first full window."
  },
  related: ["P1044", "P0028", "P0459", "P0438"]
};
