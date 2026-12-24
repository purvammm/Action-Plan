// Lesson 2.2 · Bits for everyday code (the one pattern lesson of M2): two's complement, masks and
// shifts, testing, setting and clearing a bit, x & (x - 1) and the lowest set bit, Integer.bitCount,
// subsets of a small set as an int mask, and XOR. Outputs recorded with Java 21.0.13.
const bits8 = v => Array.from({ length: 8 }, (_, j) => (v >> (7 - j)) & 1);
const LOW_ROWS = [
  { label: "x", value: "= 44", v: 44 },
  { label: "x − 1", value: "= 43", v: 43, flipped: true },
  { label: "x & (x − 1)", value: "= 40", v: 40 },
  { label: "−x", value: "= −44", v: -44 & 255 },
  { label: "x & −x", value: "= 4", v: 4 }
];
const HALTS = [{ bit: 2, name: "Valsad", min: 9, on: 1 }, { bit: 1, name: "Bharuch", min: 6, on: 0 }, { bit: 0, name: "Anand", min: 4, on: 1 }];

export default {
  id: "m02-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>An <code>int</code> is a row of 32 switches, each on (1) or off (0). Bit operations read and flip those switches directly, in a single step each. That makes an <code>int</code> a tiny, fast set: switch i on means "item i is in the set". Counting through the numbers 0 to 2ⁿ − 1 then visits every possible set of n items, and two tricks find or remove the lowest switch that is on.</p>`,

  analogy: {
    text: `<p>A Rail Saathi timetable prints the days a train runs as a row of seven boxes, Monday to Sunday, ticked or blank. "Does it run on Wednesday?" means looking at one box. Adding Sunday means ticking one box. Two trains run on the same day exactly when some box is ticked on both rows. A bit mask is that row of boxes, stored in one number.</p>`,
    limit: `<p>The printed row has exactly seven boxes and nothing else, while an <code>int</code> always has 32, and the leftmost one also decides the sign, so shifting or negating a mask can turn on boxes that the timetable never had.</p>`
  },

  how: `<p><b>Two's complement.</b> Java stores an <code>int</code> as 32 bits, bit 0 on the right. Bit 31 counts as −2³¹ instead of +2³¹, so a set bit 31 means the number is negative. That gives the identities you need: −1 is 32 ones; <code>~x</code> (flip every bit) equals −x − 1, so <code>-x == ~x + 1</code> (<code>~5</code> is −6); and <code>Integer.MIN_VALUE</code> is a single 1 in bit 31. <code>Integer.toBinaryString(x)</code> prints the bits without leading zeros.</p>
<p><b>Masks and shifts.</b> <code>1 &lt;&lt; i</code> is a mask with only bit i set. <code>x &lt;&lt; k</code> moves bits left (multiplying by 2ᵏ until bits fall off the top), <code>x &gt;&gt; k</code> moves them right and copies the sign bit into the gap (an arithmetic shift: <code>-16 &gt;&gt; 2</code> is −4), and <code>x &gt;&gt;&gt; k</code> fills the gap with zeros (a logical shift: <code>-16 &gt;&gt;&gt; 2</code> is 1 073 741 820). Java uses only the low 5 bits of an <code>int</code> shift distance, so <code>1 &lt;&lt; 32</code> is 1, not 0, and <code>1 &lt;&lt; 31</code> is <code>Integer.MIN_VALUE</code>. For bit 31 and above you need a <code>long</code>: <code>1L &lt;&lt; 32</code>.</p>
<p><b>The four single-bit operations.</b></p>
<table>
<thead><tr><th>Goal (days example, bit 0 = Monday)</th><th>Expression</th></tr></thead>
<tbody>
<tr><td>Test bit i: runs on Wednesday? (i = 2)</td><td><code>(x &amp; (1 &lt;&lt; i)) != 0</code> or <code>((x &gt;&gt; i) &amp; 1) == 1</code></td></tr>
<tr><td>Set bit i: add Sunday (i = 6)</td><td><code>x | (1 &lt;&lt; i)</code></td></tr>
<tr><td>Clear bit i: drop Monday (i = 0)</td><td><code>x &amp; ~(1 &lt;&lt; i)</code></td></tr>
<tr><td>Toggle bit i: twice gives the original back</td><td><code>x ^ (1 &lt;&lt; i)</code></td></tr>
</tbody>
</table>
<p>Mind the precedence: <code>==</code> and <code>!=</code> bind tighter than <code>&amp;</code>, <code>^</code> and <code>|</code>, so <code>x &amp; 1 == 0</code> does not compile, and <code>+</code> and <code>-</code> bind tighter than shifts, so <code>1 &lt;&lt; n - 1</code> means <code>1 &lt;&lt; (n - 1)</code>. Write the parentheses every time: <code>(x &amp; 1) == 0</code>, <code>(1 &lt;&lt; n) - 1</code>.</p>
<p><b>The lowest set bit.</b> Subtracting 1 from x turns its lowest 1 into 0 and every 0 below it into 1, and leaves the higher bits alone. So <code>x &amp; (x - 1)</code> is x with its lowest set bit cleared (44 = 101100 becomes 40 = 101000), and repeating it until x is 0 counts the set bits, one step per bit (Kernighan's method). Because <code>-x == ~x + 1</code>, the bits of −x above the lowest set bit are the opposite of x's, so <code>x &amp; -x</code> keeps only the lowest set bit (44 gives 4). <code>Integer.bitCount</code>, <code>numberOfTrailingZeros</code>, <code>lowestOneBit</code> and <code>highestOneBit</code> do these jobs in the library. Fenwick trees (M24) are built on <code>x &amp; -x</code>.</p>
<p><b>Subsets of a small set.</b> Number n items 0 to n − 1. Every subset corresponds to exactly one n-bit number (bit i set means item i is in), so the loop <code>for (int mask = 0; mask &lt; (1 &lt;&lt; n); mask++)</code> visits all 2ⁿ subsets, from the empty set (0) to the full set <code>(1 &lt;&lt; n) - 1</code>. That is the brute force for "choose any group of these n items" when n is at most about 20, and the state of bitmask DP (M23), N-Queens column masks (M17) and "visited" sets in BFS over states (M18). To walk the subsets of one mask instead, <code>sub = (sub - 1) &amp; mask</code> steps from <code>mask</code> down to 0 through exactly its subsets.</p>
<p><b>XOR.</b> <code>a ^ b</code> has a 1 where the bits differ. It is its own inverse and order does not matter: <code>x ^ x == 0</code>, <code>x ^ 0 == x</code>, so in <code>4 ^ 7 ^ 4 ^ 9 ^ 7</code> the pairs cancel and 9 is left. XOR also toggles flags and computes parity. Skip the "XOR swap" trick: when both names refer to the same element it sets it to 0.</p>
<p><b>Odd and even.</b> <code>(x &amp; 1) == 1</code> tests oddness for negative numbers as well, while <code>x % 2 == 1</code> fails for them (lesson 2.1). This lesson's first problem needs the lowest-set-bit idea together with a careful look at 0 and the negative numbers.</p>`,

  diagrams: [
    {
      id: "lowest-bit", title: "x & (x − 1) clears the lowest set bit; x & −x keeps only it (low 8 bits shown)",
      alt: "Five rows of 8 bit cells, bit 7 on the left and bit 0 on the right. x = 44 is 00101100. x minus 1 = 43 is 00101011: the lowest set bit of x, bit 2, became 0 and the two zeros below it, bits 0 and 1, became ones. x AND (x minus 1) = 40 is 00101000: x without its lowest set bit. Minus x, shown in its low 8 bits, is 11010100: above bit 2 every bit is the opposite of x. x AND minus x = 4 is 00000100: only bit 2 is left. The column of bit 2 is highlighted in every row.",
      svg: `<svg viewBox="0 0 640 262" xmlns="http://www.w3.org/2000/svg">
${bits8(0).map((_, j) => `<text class="t-s" x="${222 + j * 44}" y="18" text-anchor="middle">bit ${7 - j}</text>`).join("")}
${LOW_ROWS.map((r, k) => {
  const y = 28 + k * 46;
  return `<text class="t t-m" x="8" y="${y + 24}">${r.label}</text>` + bits8(r.v).map((b, j) => {
    const bit = 7 - j;
    const cls = bit === 2 ? "c-hl" : (r.flipped && bit < 2 ? "c-alt" : "c-box");
    return `<rect class="${cls}" x="${202 + j * 44}" y="${y}" width="40" height="36" rx="6"/><text class="t t-m" x="${222 + j * 44}" y="${y + 24}" text-anchor="middle">${b}</text>`;
  }).join("") + `<text class="t" x="560" y="${y + 24}">${r.value}</text>`;
}).join("")}
</svg>`
    },
    {
      id: "mask-subset", title: "A mask is a subset: mask 5 = 101 chooses Anand and Valsad",
      alt: "Three bit cells for bits 2, 1 and 0 of the number 5, which is 101 in binary. Bit 2 is 1 and stands for the halt Valsad, 9 minutes; bit 1 is 0 and stands for Bharuch, 6 minutes; bit 0 is 1 and stands for Anand, 4 minutes. The chosen subset is Anand and Valsad, costing 13 minutes. Below: the loop for mask from 0 to 2 to the 3 minus 1 visits each of the 8 subsets exactly once.",
      svg: `<svg viewBox="0 0 560 210" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="30">mask = 5 = 101</text>
${HALTS.map((h, j) => `<rect class="${h.on ? "c-hl" : "c-box"}" x="${180 + j * 110}" y="48" width="96" height="44" rx="8"/><text class="t t-b" x="${228 + j * 110}" y="76" text-anchor="middle">${h.on}</text><text class="t-s" x="${228 + j * 110}" y="112" text-anchor="middle">bit ${h.bit}: ${h.name}</text><text class="t-s" x="${228 + j * 110}" y="128" text-anchor="middle">${h.min} min</text>`).join("")}
<text class="t" x="20" y="164">chosen: {Anand, Valsad}, 4 + 9 = 13 min</text>
<text class="t-s" x="20" y="192">for (mask = 0; mask &lt; (1 &lt;&lt; 3); mask++) visits all 8 subsets, each exactly once</text>
</svg>`
    }
  ],

  example: {
    title: "A train's running days as a mask, and every set of extra halts",
    tabs: [
      { label: "RunningDays.java", file: "practice/examples/m02-l2/RunningDays.java",
        output: "runs on       0010101 = 21\nruns on Wed?  1\nruns on Thu?  false\nadd Sun       1010101\ndrop Mon      1010100\ntoggle Sat x2 1010100\ndays running  3\nlowest bit    0000100 (first day: Wed)\ndrop lowest   1010000\nin order      Wed Fri Sun\n-1 in binary  11111111111111111111111111111111\n~5 = -6, ~5 + 1 = -5\n-16 >> 2 = -4, -16 >>> 2 = 1073741820\n1 << 31 = -2147483648, 1 << 32 = 1, 1L << 32 = 4294967296\n1 << 3 - 1 = 4, (1 << 3) - 1 = 7\n" },
      { label: "HaltSubsets.java", file: "practice/examples/m02-l2/HaltSubsets.java",
        output: "0 = 0  []  0 min\n1 = 1  [Anand]  4 min\n2 = 10  [Bharuch]  6 min\n3 = 11  [Anand, Bharuch]  10 min\n4 = 100  [Valsad]  9 min\n5 = 101  [Anand, Valsad]  13 min\n6 = 110  [Bharuch, Valsad]  15 min\n7 = 111  [Anand, Bharuch, Valsad]  19 min\nmost halts within 12 min: mask 11\nsubsets of 1011: 1011 1010 1001 1000 11 10 1 0\n4 ^ 7 ^ 4 ^ 9 ^ 7 = 9\nXOR swap of an element with itself: [0, 8]\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name. <b>RunningDays.java</b> prints masks with Sunday on the left, so read them right to left: Monday is the last digit. The loop <code>rest &amp;= rest - 1</code> visits the running days in order, one set bit per step. <b>HaltSubsets.java</b> is the subset brute force: 2³ = 8 masks, each decoded into the halts it chooses; with a 12-minute budget the best choice is mask 11 (Anand and Bharuch, 10 minutes). Its last line shows why the XOR swap is avoided.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p><code>x = 52</code>, which is <code>110100</code> in binary. What does <code>System.out.println((x &amp; (x - 1)) + " " + (x &amp; -x));</code> print?</p>`,
      answer: "48 4", accept: ["48 4", "48, 4", "48 and 4"],
      explain: `<p><code>x - 1</code> is <code>110011</code>: the lowest 1 (bit 2) became 0 and the two 0s below it became 1s. ANDing keeps the higher bits, <code>110000</code> = 48. <code>-x</code> has every bit above bit 2 flipped compared with x, so <code>x &amp; -x</code> keeps only bit 2, which is 4. The recorded run prints <code>48 4</code>.</p>` },
    { type: "choose",
      q: `<p>Which expression is <code>true</code> exactly when bit 3 of <code>mask</code> is set, whatever the other bits are?</p>`,
      options: [
        { t: "(mask & (1 << 3)) != 0", ok: true, why: "The AND keeps only bit 3, so the result is 8 when the bit is set and 0 when it is not." },
        { t: "(mask & (1 << 3)) == 1", ok: false, why: "The AND gives 8, not 1, when bit 3 is set, so this is always false. Compare with 0, or shift first: ((mask >> 3) & 1) == 1." },
        { t: "(mask >> 3) == 1", ok: false, why: "It is true only when bit 3 is the highest set bit; any higher bit makes it false." },
        { t: "mask & 1 << 3 != 0", ok: false, why: "!= binds tighter than &, so this means mask & ((1 << 3) != 0), an int with a boolean: it does not compile." }
      ] },
    { type: "fill",
      q: `<p>Rail Saathi wants the mask in which all <code>n</code> stations are chosen (bits 0 to n − 1 set), for n up to 20. Fill the blank.</p>`,
      code: "int all = ___;",
      answer: "(1 << n) - 1",
      accept: ["(1 << n) - 1", "(1<<n)-1", "(1 << n) - 1;"],
      explain: `<p><code>1 &lt;&lt; n</code> is a 1 followed by n zeros; subtracting 1 turns it into n ones. Without the parentheses, <code>1 &lt;&lt; n - 1</code> means <code>1 &lt;&lt; (n - 1)</code>, a single bit: the recorded run prints <code>1 &lt;&lt; 3 - 1 = 4</code> and <code>(1 &lt;&lt; 3) - 1 = 7</code>. Comparing a mask with <code>1 &lt;&lt; n</code> instead of the full mask is a verified bug in M23 (bug 3 below).</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m02-l2/PredictBits.java", run: true, output: "48 4\n" },
    { file: "practice/examples/m02-l2/ShiftLoop.java", run: true, output: ">>  on 44: 3, on -1: -40\n>>> on 44: 3, on -1: 32\n-1 >> 1 = -1, -1 >>> 1 = 2147483647\n" },
    { file: "practice/examples/m02-l2/SubsetTiming.java", run: true }
  ],

  mistakes: [
    { mistake: `<p>Leaving out parentheses: <code>if (x &amp; 1 == 0)</code>, <code>1 &lt;&lt; n - 1</code> for the full mask.</p>`,
      fix: `<p>Comparison binds tighter than <code>&amp;</code>, and <code>-</code> tighter than <code>&lt;&lt;</code>. Parenthesise every bit expression: <code>(x &amp; 1) == 0</code>, <code>(1 &lt;&lt; n) - 1</code>.</p>` },
    { mistake: `<p>Building masks with <code>1 &lt;&lt; i</code> for i of 31 or more, or for a <code>long</code> mask.</p>`,
      fix: `<p><code>1 &lt;&lt; 31</code> is negative and <code>1 &lt;&lt; 32</code> is 1, because the shift distance is taken modulo 32. For <code>long</code> masks write <code>1L &lt;&lt; i</code>.</p>` },
    { mistake: `<p>Shifting a possibly negative number with <code>&gt;&gt;</code> in a loop that waits for 0.</p>`,
      fix: `<p><code>-1 &gt;&gt; 1</code> is still −1, so the loop never ends (the recorded run stops it after 40 steps). Use <code>&gt;&gt;&gt;</code> to shift in zeros, or a library call such as <code>Integer.bitCount</code>.</p>` },
    { mistake: `<p>Treating "exactly one bit set" as "positive power of two", or <code>Integer.bitCount(x) == 1</code> as proof that x is positive.</p>`,
      fix: `<p><code>Integer.MIN_VALUE</code> has exactly one bit set, the sign bit, and 0 has none. Decide what the contract says about 0 and negative numbers before you use a bit test.</p>` },
    { mistake: `<p>Enumerating subsets with masks when n is 30 or 40.</p>`,
      fix: `<p>2³⁰ is about 10⁹ subsets, already too many; 2⁴⁰ is out of the question. Masks fit n up to about 20 (10⁶ subsets). Beyond that, look for DP, greedy, pruning in backtracking, or meet in the middle (M26).</p>` }
  ],

  production: `<p>Bit flags are everywhere you see compact sets of yes/no properties. POSIX file permissions are three 3-bit groups (<code>chmod 754</code> is <code>111 101 100</code>). Java's own <code>EnumSet</code> stores sets of up to 64 enum constants in one <code>long</code> (the <code>RegularEnumSet</code> class in the JDK source), so <code>contains</code> and <code>add</code> are a mask test and a mask set, and <code>java.util.BitSet</code> grows the same idea to any size. Network masks decide whether two IPv4 addresses are on the same subnet with one AND. Bloom filters, used by databases such as Apache Cassandra to skip disk reads for keys that are not present, are large bit arrays with several hash functions. Redis offers bitmap commands (<code>SETBIT</code>, <code>BITCOUNT</code>) for compact per-user flags such as "active on day d". The trade-off is readability: a mask is fast and small, but a <code>Set&lt;Day&gt;</code> or an <code>EnumSet</code> says what it means, so production code usually hides the bits behind a well-named type, as the JDK does.</p>`,

  deeper: `<p><b>Why <code>(sub - 1) &amp; mask</code> walks the subsets.</b> Subtracting 1 from sub clears its lowest set bit and sets every bit below it; ANDing with mask keeps only the positions that belong to mask. Read as binary numbers over the positions of mask, this is "the next smaller subset". Over all masks of n bits, the total number of (mask, sub) pairs is 3ⁿ, because each item is in neither, in mask only, or in both: the cost of the classic subset-sum-over-subsets DP.</p>
<p><b>Gray codes.</b> <code>i ^ (i &gt;&gt; 1)</code> lists all n-bit masks so that neighbours differ in one bit (CSES 2205), useful when updating a subset's total costs O(1) per step instead of O(n).</p>
<p><b>Library calls are cheap.</b> In the JDK source, <code>Integer.bitCount</code>, <code>numberOfTrailingZeros</code> and <code>numberOfLeadingZeros</code> are marked <code>@IntrinsicCandidate</code>, so HotSpot may replace them by a single CPU instruction where one exists. Prefer them to hand-written loops in production; write the loops in interviews when asked "how would you count the bits?".</p>
<p><b>Unsigned views.</b> Java has no unsigned <code>int</code>. When a problem treats 32 bits as an unsigned number (LeetCode's Reverse Bits), use <code>&gt;&gt;&gt;</code>, <code>Integer.toUnsignedString</code> and <code>Integer.compareUnsigned</code>. A <code>byte</code> is signed too: <code>(byte) 0xF0</code> is −16, and <code>b &amp; 0xFF</code> gives 240.</p>`,

  interview: {
    answer: `<p>"There are only n items and n is at most 20, so I can afford to look at every subset: 2²⁰ is about a million. I'll represent a subset as an int mask where bit i means item i is chosen, and loop mask from 0 to (1 &lt;&lt; n) − 1, so every subset comes up exactly once because every number has one binary form. Inside, I test bit i with (mask &amp; (1 &lt;&lt; i)) != 0 and add up the chosen items. That's O(2ⁿ · n) time and O(1) extra space, around twenty million cheap steps. I'll keep the parentheses explicit, because in Java == binds tighter than &amp;. If I only need to visit the set bits, I'd use mask &amp; (mask − 1), which clears the lowest set bit, so the loop runs once per chosen item, and mask &amp; −mask gives me that lowest bit itself. If n grew to 40, this would be 10¹² subsets, so I'd switch to meet in the middle: enumerate each half and combine them with sorting and binary search."</p>`,
    followups: [
      { q: "Why does x & (x − 1) remove exactly the lowest set bit?", a: "Subtracting 1 borrows from the lowest 1: that bit becomes 0, the zeros below it become ones, and the higher bits are unchanged. ANDing with x keeps the higher bits and zeroes everything from the lowest set bit down." },
      { q: "How would you count the set bits of every number from 0 to n in O(n)?", a: "Reuse earlier answers: bits[i] = bits[i & (i − 1)] + 1, because i & (i − 1) is smaller than i and has one bit fewer. Equivalently bits[i] = bits[i >> 1] + (i & 1). That is LeetCode 338." }
    ]
  },

  recall: {
    line: "Bit i is (x >> i) & 1; set |, clear & ~, toggle ^; x & (x − 1) drops the lowest set bit, x & −x keeps it; masks 0 .. (1 << n) − 1 are all subsets of n ≤ 20 items.",
    cards: [
      { front: "Which statement cue points to an int bit mask over n items?", back: "\"Any subset / every combination / choose some of\" with n at most about 20, or a small set of flags (days, letters, visited nodes) that must be stored or compared cheaply." },
      { front: "What does x & (x − 1) compute, and why?", back: "x with its lowest set bit cleared: subtracting 1 turns that bit to 0 and the zeros below it to 1, and the AND removes them. Repeating until 0 counts the set bits." },
      { front: "What does the subset loop cost for n items?", back: "2ⁿ masks, and decoding each takes n bit tests: O(2ⁿ · n) time, O(1) extra space. Fine for n ≤ 20, hopeless for n = 40." },
      { front: "What are 1 << 31, 1 << 32 and -16 >>> 2 in Java?", back: "Integer.MIN_VALUE (−2 147 483 648), 1 (the shift distance is taken modulo 32), and 1 073 741 820 (>>> shifts in zeros). Use 1L << i for long masks." },
      { front: "Why must you write (x & 1) == 0 with parentheses?", back: "== binds tighter than &, so x & 1 == 0 means x & (1 == 0), an int with a boolean, which does not compile." }
    ]
  },

  references: [
    { title: "Java SE 21 API: java.lang.Integer (bitCount, lowestOneBit, numberOfTrailingZeros, toBinaryString)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html" },
    { title: "Java Language Specification, Java SE 21: §15.19 Shift Operators", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.19" },
    { title: "CP-Algorithms: Bit manipulation", url: "https://cp-algorithms.com/algebra/bit-manipulation.html" }
  ],

  quick: [
    { type: "short", q: "How many subsets does a set of 10 stations have, counting the empty set?",
      answers: ["1024", "2^10", "2¹⁰", "1 024", "1,024"], why: "Each station is either in or out, so there are 2¹⁰ = 1024 subsets, which is exactly the number of masks from 0 to (1 << 10) − 1." },
    { type: "single", q: "What does x & (x − 1) do to a non-zero int x?",
      options: [
        { t: "It clears the lowest set bit of x", ok: true, why: "x − 1 flips the lowest set bit and the zeros below it, so the AND keeps only the bits above it." },
        { t: "It keeps only the lowest set bit of x", ok: false, why: "That is x & −x." },
        { t: "It clears the highest set bit of x", ok: false, why: "Subtracting 1 changes the low end of the number, not the high end." },
        { t: "It computes x − 1 without overflow", ok: false, why: "It is a bitwise AND of x and x − 1, a different number (44 & 43 is 40)." }
      ] },
    { type: "single", q: "What does System.out.println(1 << 32) print in Java?",
      options: [
        { t: "0, because the 1 is shifted out of the 32 bits", ok: false, why: "Java takes an int shift distance modulo 32, so the 1 never leaves." },
        { t: "1", ok: true, why: "Only the low 5 bits of the distance are used, and 32 & 31 is 0, so nothing moves. The recorded run prints 1 << 32 = 1." },
        { t: "4294967296", ok: false, why: "That is 1L << 32, a long shift." },
        { t: "It throws ArithmeticException", ok: false, why: "Shifts never throw in Java." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Any subset\", \"every combination\", \"choose some of the n items\" with n at most about 20",
      "The statement talks about binary representation, set bits, powers of two, or parity",
      "A small fixed set of flags (days of the week, the 26 letters, at most 20 visited nodes) must be stored, compared or used as a key",
      "Every value appears an even number of times except one (XOR cancels the pairs)"
    ],
    not: [
      "Not when n is 30 or more and you need every subset: 2ⁿ is too many; look for DP, greedy, pruning or meet in the middle",
      "Not for sets of large or unbounded values: use a HashSet (M5), or a BitSet only when the values are small and dense",
      "Not when the clearer code is as fast: an EnumSet or a boolean[] says what it means, and readers of production code will thank you"
    ]
  },
  idea: "Treat an int as 32 switches: a mask tests, sets and clears them in O(1), x & (x − 1) drops the lowest one that is on, and the numbers 0 to 2ⁿ − 1 are every subset of n items.",
  invariant: "// count + Integer.bitCount(x) == Integer.bitCount(original); each x &= x - 1 removes one set bit",
  correctness: `<p><b><code>x &amp; (x - 1)</code> clears exactly the lowest set bit.</b> Let b be the position of the lowest set bit of a non-zero x, so bits 0 to b − 1 of x are 0. Subtracting 1 borrows from bit b: in x − 1, bit b is 0, bits 0 to b − 1 are 1, and every bit above b is unchanged. ANDing x with x − 1 therefore keeps every bit above b (equal in both), and gives 0 at b (1 AND 0) and below b (0 AND 1). So the result is x without bit b. The argument is about bit patterns, so it holds for negative x too; for <code>Integer.MIN_VALUE</code>, x − 1 wraps to <code>Integer.MAX_VALUE</code> and the AND is 0, which is still "x without its only set bit".</p>
<p><b>Kernighan's count</b> (loop invariant: count plus the number of set bits left in x equals the number of set bits of the original). <i>Initialisation:</i> count is 0 and x is the original. <i>Maintenance:</i> one pass clears exactly one set bit of x and adds 1 to count, so the sum is unchanged. <i>Termination:</i> each pass removes a set bit, so after at most 32 passes x is 0, and then count equals the original number of set bits.</p>
<p><b><code>x &amp; -x</code> keeps only the lowest set bit.</b> In two's complement −x = ~x + 1. In ~x, bits 0 to b − 1 are 1 and bit b is 0; adding 1 carries through those ones, so −x has 0s below b, a 1 at b, and the complement of x above b. ANDing with x leaves bit b alone.</p>
<p><b>The subset loop lists every subset exactly once.</b> The map from a mask m in 0 … 2ⁿ − 1 to the set {i : bit i of m is 1} is a bijection onto the subsets of {0, …, n − 1}: every subset S gives the mask Σ 2ⁱ over i in S, and binary representation is unique, so different masks give different subsets. The loop visits each m once in increasing order, so it visits each subset once.</p>`,
  cost: `<p><b>Single-bit operations</b> (test, set, clear, toggle, <code>x &amp; (x - 1)</code>, <code>x &amp; -x</code>) are one or two machine instructions on an <code>int</code> or <code>long</code>: O(1). <b>Kernighan's loop</b> runs once per set bit, at most 32 times for an <code>int</code>, so O(popcount) ≤ O(32). <code>Integer.bitCount</code> is O(1): a fixed sequence of shifts and masks, which HotSpot may compile to one instruction. <b>The subset loop</b> visits 2ⁿ masks and decodes each with n bit tests: O(2ⁿ · n) time; with n = 20 that is about 2 × 10⁷ simple steps. <code>SubsetTiming.java</code> ran exactly that loop over 20 items in 63 to 67 ms in four runs on the course build machine (Intel Xeon Platinum 8488C, Linux, Java 21.0.13). Collecting every subset into a <code>List&lt;List&lt;String&gt;&gt;</code> as the template does also costs O(2ⁿ · n) memory, so in real solutions process each subset and forget it. <b>Subsets of one mask</b> with <code>(sub - 1) &amp; mask</code>: 2ᵏ steps for a mask with k set bits. <b>Space:</b> a mask is 4 bytes for up to 31 items (8 for 63), against about 16 bytes per boxed <code>Integer</code> plus a hash-table entry for a <code>HashSet&lt;Integer&gt;</code> (lesson 2.4).</p>`,
  template: {
    file: "practice/templates/m02-l2.java",
    varies: `<p>What varies between problems: <b>what a bit stands for</b> (an item, a day, a letter <code>c - 'a'</code>, a visited node), <b>the mask type</b> (<code>int</code> up to 31 items, <code>long</code> with <code>1L &lt;&lt; i</code> up to 63), <b>what you do per subset</b> (sum a cost, check a constraint, update a best answer), and <b>which trick walks the bits</b>: test every position for a fixed n, <code>x &amp; (x - 1)</code> to visit only the set bits, <code>(sub - 1) &amp; mask</code> for the subsets of one mask, XOR when pairs should cancel.</p>`
  },
  trace: {
    widget: "array", engine: "bit-ops",
    input: { x: 44, op: "popcount" },
    intro: `<p>Kernighan's count on x = 44 (<code>101100</code>). Before each step, predict the new value of x and its bits after <code>x = x &amp; (x - 1)</code>, and how many steps the loop will take in all.</p>`,
    second: { input: { x: 104, op: "lowbit" }, columns: ["x", "bits", "low"],
      intro: `<p>Now trace a different loop by hand, without the visualiser: it repeatedly isolates the lowest set bit with <code>low = x &amp; -x</code> and subtracts it, on x = 104 (<code>1101000</code>). Fill one row each time <code>low</code> is computed and each time it is removed from x, then check your table.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the bit template",
    code: "static int popcount(int x) {\n    int count = 0;\n    while (x != 0) {\n        x = [[1]];                    // drop the lowest set bit\n        count++;\n    }\n    return count;\n}\n\nstatic void everySubset(String[] items) {\n    int n = items.length;\n    for (int mask = 0; mask [[2]] (1 << n); mask++) {\n        List<String> pick = new ArrayList<>();\n        for (int i = 0; i < n; i++) {\n            if ([[3]]) pick.add(items[i]);\n        }\n        System.out.println(pick);\n    }\n    int all = [[4]];                  // every item chosen\n}",
    blanks: [
      { answer: "x & (x - 1)", options: ["x & (x - 1)", "x & (x + 1)", "x >> 1"], why: "x & (x − 1) removes exactly one set bit per pass. x & (x + 1) clears only the 1s at the very bottom of x, so for an even x it changes nothing and the loop never ends; x >> 1 counts the length of the number, not its set bits, and never reaches 0 for a negative x." },
      { answer: "<", options: ["<", "<=", "< n +"], why: "The masks are 0 to 2ⁿ − 1. With <= the loop also visits 2ⁿ, which has bit n set: an item that does not exist." },
      { answer: "(mask & (1 << i)) != 0", options: ["(mask & (1 << i)) != 0", "(mask & (1 << i)) == 1", "(mask & i) != 0"], why: "The AND isolates bit i, which is 2ⁱ when set, so compare with 0. == 1 works only for i = 0, and mask & i tests the bits of the number i, not bit i." },
      { answer: "(1 << n) - 1", options: ["(1 << n) - 1", "1 << n", "1 << n - 1"], why: "n ones is 2ⁿ − 1. 1 << n is a single bit one place too high, and 1 << n - 1 means 1 << (n − 1) because - binds tighter than <<." }
    ]
  },
  ladder: {
    warmup: ["P0191"],
    core: ["P0136", "P0268", "P0338"],
    stretch: ["P0260", "P0137", "P0201"],
    disguised: ["P1239", "P0779"],
    deeper: [
      { title: "CSES 1623 Apple Division (every subset as a mask)", url: "https://cses.fi/problemset/task/1623" },
      { title: "CSES 2205 Gray Code", url: "https://cses.fi/problemset/task/2205" },
      { title: "CSES 1146 Counting Bits", url: "https://cses.fi/problemset/task/1146" }
    ]
  },
  bugs: [{ ref: "P0231#w2" }, { ref: "P0136#w2" }, { ref: "P0847#w3" }, { ref: "P0187#w3" }],
  whatIf: [
    { q: "What if there were 40 items instead of 20, and you still had to consider every subset?", a: "2⁴⁰ is about 10¹², far too many. Split the items into two halves of 20, enumerate each half's 2²⁰ subsets, sort one side and combine with binary search or two pointers: meet in the middle (M26), about 2 × 10⁶ · log steps." },
    { q: "What if every value appears three times except one, instead of twice?", a: "XOR no longer cancels: x ^ x ^ x is x. Count, for each of the 32 bit positions, how many values have that bit set; positions whose count is not a multiple of 3 belong to the single value (LeetCode 137)." },
    { q: "What if the values are 64-bit, or a mask needs more than 31 items?", a: "Use long, and build every single-bit mask with 1L << i: with an int 1, 1 << 40 is 1 << 8 because the distance is taken modulo 32. Integer.bitCount becomes Long.bitCount." },
    { q: "What if a loop shifts right until the number is 0, and the input can be negative?", a: ">> copies the sign bit, so −1 >> 1 is −1 and the loop never ends; the recorded run is still going after 40 steps. Use >>>, which shifts in zeros and stops after at most 32 steps." }
  ],
  contrast: {
    pattern: "backtracking",
    text: `<p><b>Mask loop or backtracking?</b> Both can visit every subset. The mask loop is shortest when n ≤ 20 and each subset is judged on its own (sum the chosen costs, check one condition): no recursion, no undo step, O(2ⁿ · n). Backtracking (M17) wins when you can <i>prune</i>, abandoning a partial choice as soon as it breaks a rule (the budget is already exceeded), when the subsets are built in an order that matters, or when n is larger but most branches die early. Cue: "check every group" with a tiny n points to masks; "find all combinations that satisfy …" with constraints that fail early points to backtracking.</p>`
  }
};
