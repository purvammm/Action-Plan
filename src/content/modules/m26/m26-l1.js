// Lesson 26.1 · Bit-manipulation problems, building on lesson 2.2. Outputs recorded with Java
// 21.0.13 from the files in practice/examples/m26-l1/. Integer.bitCount checked against the JDK 21
// source (java.base/java/lang/Integer.java: the Hacker's Delight figure 5-2 method, @IntrinsicCandidate).
const cell = (x, y, label, cls = "c-box", w = 34) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="28" rx="5"/><text class="t" x="${x + w / 2}" y="${y + 19}" text-anchor="middle">${label}</text>`;
const bits = (v, width) => v.toString(2).padStart(width, "0").split("");

// Diagram 1: column counts for "every value three times except one".
const columnRows = [[5, 3], [3, 3], [6, 1]];
const columnsSvg = (() => {
  let out = "";
  out += `<text class="t-s" x="20" y="22">value</text><text class="t-s" x="96" y="22">copies</text>`;
  ["bit 2", "bit 1", "bit 0"].forEach((b, i) => { out += `<text class="t-s" x="${196 + i * 46}" y="22" text-anchor="middle">${b}</text>`; });
  columnRows.forEach(([v, k], r) => {
    const y = 32 + r * 36;
    out += `<text class="t" x="20" y="${y + 19}">${v}</text><text class="t" x="96" y="${y + 19}">× ${k}</text>`;
    bits(v, 3).forEach((b, i) => { out += cell(179 + i * 46, y, b, v === 6 ? "c-alt" : "c-box"); });
  });
  const y1 = 32 + 3 * 36 + 8;
  out += `<path class="ln" d="M 14 ${y1 - 4} L 330 ${y1 - 4}"/>`;
  out += `<text class="t-s" x="20" y="${y1 + 19}">column count</text>`;
  [4, 4, 6].forEach((c, i) => { out += cell(179 + i * 46, y1, c, "c-mute"); });
  const y2 = y1 + 36;
  out += `<text class="t-s" x="20" y="${y2 + 19}">count % 3</text>`;
  [1, 1, 0].forEach((c, i) => { out += cell(179 + i * 46, y2, c, "c-hl"); });
  out += `<text class="t t-b" x="350" y="${y2 + 19}">110 = 6, the single value</text>`;
  out += `<text class="t-s" x="350" y="${y1 + 19}">each triple adds 0 or 3</text>`;
  return `<svg viewBox="0 0 600 ${y2 + 44}" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

// Diagram 2: splitting two singles by the lowest bit where they differ.
const splitSvg = `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
<text class="t" x="10" y="24">XOR of the whole ledger = 37 ^ 19 = 54 = 110110; low = 54 &amp; −54 = 2 (bit 1)</text>
<rect class="c-hl" x="10" y="44" width="280" height="150" rx="10"/>
<text class="t t-b" x="24" y="68">bit 1 set</text>
<text class="t" x="24" y="96">455, 455 (pair)</text>
<text class="t" x="24" y="120">990, 990 (pair)</text>
<text class="t" x="24" y="144">19 = 010011</text>
<text class="t t-b" x="24" y="178">XOR of the group = 19</text>
<rect class="c-alt" x="310" y="44" width="280" height="150" rx="10"/>
<text class="t t-b" x="324" y="68">bit 1 clear</text>
<text class="t" x="324" y="96">812, 812 (pair)</text>
<text class="t" x="324" y="120">37 = 100101</text>
<text class="t t-b" x="324" y="178">XOR of the group = 37</text>
<text class="t-s" x="10" y="218">Equal values have equal bits, so both copies of a pair land in the same group and cancel.</text>
<text class="t-s" x="10" y="238">37 and 19 differ in bit 1, so they land in different groups, one single in each.</text>
</svg>`;

// Diagram 3: the carry loop for 45 + 27.
const addRows = [["start", 45, 27], ["round 1", 54, 18], ["round 2", 36, 36], ["round 3", 0, 72], ["round 4", 72, 0]];
const addSvg = (() => {
  let out = `<text class="t-s" x="70" y="20">a = sum without carries</text><text class="t-s" x="340" y="20">b = carries still to add</text>`;
  addRows.forEach(([label, a, b], r) => {
    const y = 30 + r * 36;
    out += `<text class="t-s" x="10" y="${y + 19}">${label}</text>`;
    bits(a, 7).forEach((d, i) => { out += cell(70 + i * 30, y, d, "c-box", 26); });
    out += `<text class="t" x="286" y="${y + 19}">${a}</text>`;
    bits(b, 7).forEach((d, i) => { out += cell(340 + i * 30, y, d, d === "1" ? "c-hl" : "c-box", 26); });
    out += `<text class="t" x="556" y="${y + 19}">${b}</text>`;
  });
  out += `<text class="t-s" x="10" y="226">Each round: carry = (a &amp; b) &lt;&lt; 1, then a = a ^ b and b = carry. The lowest 1 of b moves left, so b reaches 0</text>`;
  out += `<text class="t-s" x="10" y="244">within 32 rounds. a + b never changes: 45 + 27 = 54 + 18 = 36 + 36 = 0 + 72 = 72.</text>`;
  return `<svg viewBox="0 0 600 256" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

export default {
  id: "m26-l1",
  minutes: 60,
  label: "High priority",
  prereqs: ["m02-l2", "m02-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some puzzles forbid extra memory or forbid the usual operators: "every number appears three times except one, find it in constant space", "add two numbers without +". They are easier than they look once you stop seeing an <code>int</code> as a number and start seeing it as 32 separate switches. Each switch position can be counted, cancelled or compared on its own, and the answer is rebuilt from the positions.</p>`,
  analogy: {
    text: `<p>Picture the luggage tags of a coach, each punched with holes in 32 fixed places. Stack every tag and shine a torch through one hole position at a time, counting how many tags let the light through. If every passenger carries three identical tags except one passenger who carries one, each count is three times something, plus one if the odd passenger's tag has a hole there. The positions whose count is not a multiple of three spell out the odd tag.</p>`,
    limit: `<p>The torch gives a full count for every position, which is the 32-counter method. XOR is cheaper but keeps only whether a count is odd or even, so on its own it only cancels pairs; for triples you need the counts, or two bits of state per position.</p>`
  },
  how: `<p><b>Think in columns.</b> Lesson 2.2 treated an <code>int</code> as 32 bits you can test, set and clear. Interview bit problems go one step further: they split the problem into 32 smaller problems, one per bit position (a column), solve each column with a count or a parity, and rebuild the answer. The tools stay the same: <code>(x &gt;&gt;&gt; b) &amp; 1</code> reads bit b, <code>x &amp; (x - 1)</code> clears the lowest set bit, <code>x &amp; -x</code> isolates it, and XOR cancels equal values.</p>
<p><b>Counting per column: every value k times except one (LeetCode 137).</b> For each bit position b, count how many values have bit b set. The values that appear k times add 0 or k to that count, so <code>count % k</code> is exactly the single value's bit b (first diagram). Set those bits in the result with <code>result |= 1 &lt;&lt; b</code>. Negative numbers need no special case: bit 31 is counted like any other, and setting it in the result makes the result negative, as it should be. That is 32 passes over the array, O(32n) time and O(1) space. With k = 2 the count modulo 2 is the parity of the column, which is exactly what XOR keeps; the warm-up problem builds on that.</p>
<p><b>Splitting by a differing bit: two singles (LeetCode 260).</b> When every value appears twice except two values a and b, the XOR of everything is <code>a ^ b</code>, which is not 0 because a ≠ b. Any set bit of it is a column where a and b differ; the lowest one, <code>low = xor &amp; -xor</code>, is the easiest to get. Split the values by <code>(x &amp; low) != 0</code>: both copies of every pair land in the same group, and a and b land in different ones, so the XOR of one group is one single and <code>xor ^</code> that is the other (second diagram). Even <code>Integer.MIN_VALUE</code> works: <code>MIN_VALUE &amp; -MIN_VALUE</code> is <code>MIN_VALUE</code> itself, bit 31.</p>
<p><b>XOR as bookkeeping: the missing number (LeetCode 268).</b> The values 0..n with one missing: XOR every index, n, and every value. Each present value cancels its own number, and only the missing one is left. The sum formula <code>n(n + 1) / 2</code> minus the array sum works too, but it can overflow an <code>int</code> for large n; XOR cannot overflow.</p>
<p><b>Counting set bits (LeetCode 191 and 338).</b> For one value, <code>Integer.bitCount</code> or Kernighan's loop from lesson 2.2 (one step per set bit). For every value from 0 to n, reuse smaller answers: <code>bits[i] = bits[i &amp; (i - 1)] + 1</code>, because <code>i &amp; (i - 1)</code> is i with one set bit fewer and is smaller than i, so it is already filled in. (<code>bits[i &gt;&gt; 1] + (i &amp; 1)</code> also works.) That is a one-line DP, O(n) in all. When a problem hands you a 32-bit pattern in an <code>int</code> and means it as unsigned, shift with <code>&gt;&gt;&gt;</code>, never <code>&gt;&gt;</code>, or a loop that waits for 0 never ends on a negative value.</p>
<p><b>Arithmetic from bits: adding without + (LeetCode 371).</b> <code>a ^ b</code> is the sum of each column without carries, and <code>(a &amp; b) &lt;&lt; 1</code> is the carries, which belong one column to the left. So <code>a + b == (a ^ b) + ((a &amp; b) &lt;&lt; 1)</code>, and repeating the step with the carry as the new b adds everything up (third diagram). The loop ends because the carry gains at least one trailing zero every round, so after at most 32 rounds it has been shifted out of the <code>int</code>. Java's <code>int</code> arithmetic is modulo 2<sup>32</sup>, so negative numbers work with no special case: <code>BitPuzzles.java</code> adds −1 and 1 in exactly 32 rounds.</p>
<p><b>Common prefixes: the AND of a range (LeetCode 201).</b> The AND of every number in [left, right] keeps a bit only if every number in the range has it. Look at the highest bit where left and right differ: somewhere in the range a number has that bit set and every lower bit 0, and the number just before it has that bit 0 and every lower bit 1, so all those columns are 0 in the AND. The bits above it are shared by every number in the range. So the answer is the common binary prefix of left and right, padded with zeros: clear the lowest set bit of right while <code>right &gt; left</code>. For [26, 30] that is 30 → 28 → 24, and 24 is the answer.</p>
<p><b>Dividing without / (LeetCode 29).</b> Subtracting the divisor again and again takes as many steps as the quotient: about 2 × 10<sup>9</sup> for <code>MAX_VALUE / 1</code>. Long division in binary takes 32 steps instead: for shift from 31 down to 0, if the divisor times 2<sup>shift</sup> still fits into what is left, subtract it and add 2<sup>shift</sup> to the quotient. Two Java facts decide the edge cases, and both are in <code>Divide.java</code>: <code>Math.abs(Integer.MIN_VALUE)</code> is still <code>Integer.MIN_VALUE</code>, and <code>Integer.MIN_VALUE / -1</code> is <code>Integer.MIN_VALUE</code> too, with no exception (the Java Language Specification defines that overflow). So work with <code>long</code> absolute values, and clamp the one quotient that does not fit, 2<sup>31</sup>, to <code>MAX_VALUE</code> as LeetCode asks.</p>`,
  diagrams: [
    { id: "columns", title: "Every value three times except one: count each column modulo 3",
      alt: "The values 5, 3 and 6 written in three bits: 5 is 101 and appears three times, 3 is 011 and appears three times, 6 is 110 and appears once. Column counts over all seven values: bit 2 has 4, bit 1 has 4, bit 0 has 6. Taking each count modulo 3 gives 1, 1 and 0, which is 110 in binary, the single value 6. Each triple adds 0 or 3 to a column.",
      svg: columnsSvg },
    { id: "split", title: "Two singles: split by the lowest bit where they differ",
      alt: "The ledger 812, 455, 990, 812, 37, 455, 990, 19 has XOR 37 XOR 19 = 54, binary 110110, whose lowest set bit is 2, bit 1. The group with bit 1 set holds the pairs 455 and 990 and the single 19; its XOR is 19. The group with bit 1 clear holds the pair 812 and the single 37; its XOR is 37. Equal values have equal bits, so pairs stay together and cancel, while 37 and 19 differ in bit 1 and are separated.",
      svg: splitSvg },
    { id: "carry", title: "Adding 45 and 27 without +: XOR adds, AND finds the carries",
      alt: "Five rows, each with a in binary and b in binary. Start: a = 45 (0101101), b = 27 (0011011). Round 1: a = 54, b = 18. Round 2: a = 36, b = 36. Round 3: a = 0, b = 72. Round 4: a = 72, b = 0, so the loop stops with 72. In each round a becomes a XOR b and b becomes (a AND b) shifted left by one. The lowest 1 bit of b moves left every round, so b reaches 0 within 32 rounds, and a + b stays 72 throughout.",
      svg: addSvg }
  ],
  example: {
    title: "Gate logs, ledgers and seat numbers, with bits",
    tabs: [
      { label: "BitPuzzles.java", file: "practice/examples/m26-l1/BitPuzzles.java",
        output: "coach seen once: 7712\nwith negatives: -30\nunconfirmed: [19, 37]\nmissing seat: 4\n45 + 27 without +:\n  round 1: sum without carry 54, carry 18\n  round 2: sum without carry 36, carry 36\n  round 3: sum without carry  0, carry 72\n  round 4: sum without carry 72, carry  0\n  = 72\n-1 + 1 without +: 0 after 32 rounds\nAND of 26..30: 24, by brute force: 24\nset bits of 0..10: [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2]\n" },
      { label: "Divide.java", file: "practice/examples/m26-l1/Divide.java",
        output: "       2450 / 35: shifts          70, Java's /          70\n          7 / -3: shifts          -2, Java's /          -2\n         -7 /  3: shifts          -2, Java's /          -2\n          1 /  1: shifts           1, Java's /           1\n 2147483647 /  2: shifts  1073741823, Java's /  1073741823\n-2147483648 /  1: shifts -2147483648, Java's / -2147483648\n-2147483648 / -1: shifts  2147483647, Java's / -2147483648\nMath.abs(Integer.MIN_VALUE) = -2147483648\n" }
    ],
    note: `<p>Run them with <code>java --source 21 BitPuzzles.java</code> and <code>java --source 21 Divide.java</code>. Three Rail Saathi gate scanners log every coach that passes, and one coach was detached after the first gate, so its number is the only one logged once: per-column counts modulo 3 find 7712, and the same code finds −30 among negative values. The booking ledger holds every booking twice (booked, then confirmed) except two, and the split by bit 1 finds 19 and 37. Seats 0 to 6 with one missing give 4. The carry loop needs four rounds for 45 + 27, and the full 32 for −1 + 1, where a single carry walks up through every bit and falls off the top. In <code>Divide.java</code> the shift-and-subtract division agrees with Java's <code>/</code> everywhere except the last case, where Java's own division overflows to <code>Integer.MIN_VALUE</code> and the method clamps to <code>Integer.MAX_VALUE</code>, LeetCode's rule.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What does this print?</p><pre><code>int a = Integer.MIN_VALUE, b = -1;
System.out.println(a / b);</code></pre>`,
      answer: "-2147483648", accept: ["-2147483648", "−2147483648", "Integer.MIN_VALUE", "MIN_VALUE"],
      explain: `<p>The true quotient, 2<sup>31</sup>, does not fit in an <code>int</code>. The Java Language Specification says this one division overflows to the dividend itself and throws nothing, so it prints −2147483648. <code>MinOverMinusOne.java</code> prints it, then the same value for <code>-a</code> and <code>Math.abs(a)</code>, and 2147483648 only for <code>Math.abs((long) a)</code>. Divide Two Integers must treat this case on its own.</p>` },
    { type: "choose", q: `<p>Every value appears twice except a and b, and <code>xor</code> holds <code>a ^ b</code>. Which mask is guaranteed to put a and b into different groups when you split on <code>(x &amp; mask) != 0</code>?</p>`,
      options: [
        { t: "xor & -xor", ok: true, why: "It is the lowest set bit of a ^ b, a column where a and b differ, so exactly one of them has it." },
        { t: "xor & (xor - 1)", ok: false, why: "That clears the lowest set bit instead of isolating it. When a ^ b has a single set bit the mask is 0, and every value lands in the same group." },
        { t: "xor >> 1", ok: false, why: "A shifted copy of xor can have bits where a and b agree, and testing x & mask != 0 with several bits set is not a test of one column." },
        { t: "~xor", ok: false, why: "Its set bits are exactly the columns where a and b agree, the opposite of what the split needs." }
      ] },
    { type: "fixbug", q: `<p>This per-column count for Single Number II finds a count of 0 in every column except bit 0, so the method returns 0 or 1 whatever the input. Fix the line inside the inner loop.</p>`,
      code: "for (int b = 0; b < 32; b++) {\n    int count = 0;\n    for (int x : nums) {\n        if ((x & (1 << b)) == 1) count++;\n    }\n    if (count % 3 != 0) result |= 1 << b;\n}",
      answer: "if ((x & (1 << b)) != 0) count++;",
      accept: ["if ((x & (1 << b)) != 0) count++;", "if ((x & (1 << b)) != 0) count++", "count += (x >>> b) & 1;", "count += (x >>> b) & 1", "if (((x >>> b) & 1) == 1) count++;", "if (((x >> b) & 1) == 1) count++;"],
      explain: `<p><code>x &amp; (1 &lt;&lt; b)</code> is either 0 or exactly <code>1 &lt;&lt; b</code>, which equals 1 only when b is 0. Compare with 0 instead, or shift the bit down first: <code>count += (x &gt;&gt;&gt; b) &amp; 1</code>. <code>BitTest.java</code> counts bit 2 over five platform codes that all have it: <code>== 1</code> counts 0, <code>!= 0</code> counts 5.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m26-l1/MinOverMinusOne.java", run: true, output: "-2147483648\n-2147483648\n-2147483648\n2147483648\n" },
    { file: "practice/examples/m26-l1/BitTest.java", run: true, output: "== 1 counts 0, != 0 counts 5\nafter 5 steps i = -2147483646\n" }
  ],
  mistakes: [
    { mistake: `<p>Testing a bit with <code>(x &amp; (1 &lt;&lt; b)) == 1</code>.</p>`,
      fix: `<p>The masked value is 0 or <code>1 &lt;&lt; b</code>, so the test is only right for bit 0. Write <code>!= 0</code>, or <code>((x &gt;&gt;&gt; b) &amp; 1) == 1</code>. The same slip in a split, <code>(x &amp; low) == 1</code>, puts every value in one group.</p>` },
    { mistake: `<p>Shifting with <code>&gt;&gt;</code> in a loop that runs <code>while (x != 0)</code>.</p>`,
      fix: `<p>For a negative x, <code>&gt;&gt;</code> copies the sign bit in, so x becomes −1 and stays there: the loop never ends (lesson 2.2 recorded it). Use <code>&gt;&gt;&gt;</code>, Kernighan's <code>x &amp;= x - 1</code>, or <code>Integer.bitCount</code>.</p>` },
    { mistake: `<p>Taking <code>Math.abs</code> of an <code>int</code> that may be <code>Integer.MIN_VALUE</code>, or trusting <code>MIN_VALUE / -1</code>.</p>`,
      fix: `<p>Both give <code>Integer.MIN_VALUE</code> back (<code>MinOverMinusOne.java</code>). Widen first, <code>Math.abs((long) x)</code>, do the arithmetic in <code>long</code>, and handle the one quotient that does not fit.</p>` },
    { mistake: `<p>Answering the AND of a range with a loop over every number: <code>for (int i = left; i &lt;= right; i++)</code>.</p>`,
      fix: `<p>It is O(right − left), up to 2 × 10<sup>9</sup> steps, and when <code>right == Integer.MAX_VALUE</code> the condition <code>i &lt;= right</code> is always true: <code>i++</code> wraps to a negative number and the loop never stops (<code>BitTest.java</code> shows i wrapping to −2147483646). Use the common prefix: at most 31 steps of <code>right &amp;= right - 1</code>.</p>` },
    { mistake: `<p>Starting the XOR accumulator at <code>nums[0]</code> and then looping over the whole array.</p>`,
      fix: `<p>The first element is XORed in twice and cancels itself, so the answer is wrong whenever the first element is the single one. Start from 0, the neutral value of XOR, as the bug list below shows (P0136#w2).</p>` }
  ],
  production: `<p>XOR parity is how RAID 5 disk arrays survive a failed disk: each stripe stores the XOR of its data blocks on one more disk, and a lost block is the XOR of the blocks that remain, the same cancellation as the missing number. Error-detecting parity bits and checksums use the same idea. Chess engines represent the board as 64-bit masks, one per kind of piece (bitboards), so "every square attacked by a knight" is a few shifts and ANDs instead of a loop over squares. Analytic databases and search engines store sets of row ids as compressed bitmaps and answer "how many rows match both filters" with AND and a population count; CPUs have an instruction for that count, and the JDK marks <code>Integer.bitCount</code> as an intrinsic candidate, so that HotSpot can replace the call by that instruction.</p>
<p>The trade-off is the one from lesson 2.2: bit code is fast and small but says nothing about its meaning, so production code hides it behind well-named methods or types such as <code>EnumSet</code> and <code>BitSet</code>. In Rail Saathi, a reconciliation job that matches booking and confirmation events could find the unmatched ones by XOR in constant memory, but a <code>HashMap</code> count says what it does and also tells you how many times each booking was seen, which is what an auditor wants. Use the bit version when memory is the constraint, and say so in a comment.</p>`,
  deeper: `<p><b>Two bits of state per column instead of 32 counters.</b> For "every value three times except one" you can keep the count of every column modulo 3 in two masks, <code>ones</code> and <code>twos</code>: <code>ones = (ones ^ x) &amp; ~twos; twos = (twos ^ x) &amp; ~ones;</code>. A column moves 0 → 1 → 2 → 0 as values with that bit arrive, and after the loop <code>ones</code> is the single value. It is O(n) with one pass; on 20 000 random arrays with a known single value it never missed. It is a finite-state machine run on all 32 columns at once.</p>
<p><b>How <code>Integer.bitCount</code> counts.</b> In the JDK 21 source it does not loop: it adds neighbouring bits in pairs, then pairs of pairs, then bytes (<code>i - ((i &gt;&gt;&gt; 1) &amp; 0x55555555)</code>, and so on), five steps for any value. This "SWAR" method (several small counters inside one register) is from Hacker's Delight, and HotSpot may replace the whole call by the CPU's popcount instruction.</p>
<p><b>Gray codes.</b> <code>i ^ (i &gt;&gt; 1)</code> lists 0 to 2<sup>n</sup> − 1 so that neighbours differ in exactly one bit (checked for every i below 2<sup>16</sup>). Rotary encoders use it so that a reading taken between two positions is off by at most one, and CSES 2205 asks for it.</p>
<p><b>XOR as linear algebra.</b> XOR is addition of bit vectors modulo 2, so "the largest XOR of any subset" is solved by Gaussian elimination over 32-bit vectors (an XOR basis), in O(32n). That is where the CSES Bitwise Operations section goes after the problems here; the binary trie of lesson 16.3 answers "the largest XOR of a pair".</p>`,
  interview: {
    answer: `<p>"When a problem says every value appears a fixed number of times except one, and asks for constant extra space, I stop thinking of the values as numbers and think of the 32 bit columns. For each column I count how many values have that bit set. Every value that appears k times adds either 0 or k to the count, so the count modulo k is exactly the single value's bit in that column; I set those bits in the result, and bit 31 takes care of negative numbers on its own. That's 32 passes, so O(32n) time and O(1) space. For k equal to 2 the count modulo 2 is just parity, so one XOR pass does it. If there are two singles, I XOR everything to get a XOR b, take its lowest set bit with x and minus x, which is a column where they differ, and XOR the two groups separately. In Java I'm careful to test a bit with not-equal-zero rather than equals-one, and to shift with the unsigned shift."</p>`,
    followups: [
      { q: "Can you do Single Number II in one pass without 32 counters?", a: "Yes: keep each column's count modulo 3 in two masks, ones and twos. For each x, ones = (ones ^ x) & ~twos and then twos = (twos ^ x) & ~ones; at the end ones holds the single value. Same O(n) time, still O(1) space, one pass instead of 32." },
      { q: "Why not just use a HashMap?", a: "A map from value to count is correct for any frequency pattern and is the right first answer when memory is not constrained: O(n) time and O(n) space. The bit method only works because the multiplicity rule is exact; it buys O(1) space, which is what the problem asks for." }
    ]
  },
  recall: {
    line: "Split an int into 32 columns: count each mod k, cancel pairs with XOR, split by xor & -xor, add with ^ and (a & b) << 1, AND of a range = common prefix.",
    cards: [
      { front: "Which statement cue points to counting bit columns modulo k?", back: "\"Every element appears k times except one\" together with constant extra space. For k = 2, a single XOR pass is the same count modulo 2." },
      { front: "Two values appear once and the rest twice. How do you separate them?", back: "xor = a ^ b (XOR of everything); low = xor & -xor is a column where they differ; XOR the values with (x & low) != 0 to get one single; the other is xor ^ that one." },
      { front: "Why does the add-without-plus loop end, and how many rounds can it take?", back: "a + b is unchanged by a = a ^ b, b = (a & b) << 1, and the carry gains at least one trailing zero per round, so after at most 32 rounds it is 0." },
      { front: "What is the bitwise AND of every number in [left, right]?", back: "The common binary prefix of left and right, followed by zeros: clear right's lowest set bit while right > left (at most 31 steps)." },
      { front: "Java trap in Divide Two Integers?", back: "Math.abs(Integer.MIN_VALUE) and Integer.MIN_VALUE / -1 both return Integer.MIN_VALUE, silently. Work in long and clamp MIN_VALUE / -1 to MAX_VALUE." }
    ]
  },
  references: [
    { title: "Java SE 21 API: java.lang.Integer (bitCount, lowestOneBit, MIN_VALUE)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html" },
    { title: "Java Language Specification, Java SE 21, §15.17.2 Division Operator / (the MIN_VALUE / -1 overflow)", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.17.2" },
    { title: "CP-Algorithms: Bit manipulation", url: "https://cp-algorithms.com/algebra/bit-manipulation.html" }
  ],
  quick: [
    { type: "single", q: "x = 52, which is 110100 in binary. What is x & -x?",
      options: [
        { t: "4", ok: true, why: "−x flips every bit above the lowest set bit, so the AND keeps only that bit: 100 = 4." },
        { t: "48", ok: false, why: "48 = 110000 is x & (x − 1), x with its lowest set bit cleared." },
        { t: "32", ok: false, why: "32 is the highest set bit of 52 (Integer.highestOneBit), not the lowest." },
        { t: "0", ok: false, why: "x & -x is 0 only for x = 0." }
      ] },
    { type: "short", q: "Every value appears three times except one. Over the whole array, 10 values have bit 4 set. Is bit 4 of the single value 0 or 1?",
      answers: ["1", "one"], why: "The triples contribute a multiple of 3 to every column, and 10 mod 3 = 1, so the single value has bit 4 set." },
    { type: "single", q: "Why does the loop while (b != 0) { int carry = (a & b) << 1; a ^= b; b = carry; } stop even when a or b is negative?",
      options: [
        { t: "Each new carry has at least one more trailing zero than the previous one, so after at most 32 rounds it is 0", ok: true, why: "carry = (a & b) << 1, and a & b has at least as many trailing zeros as b; the shift adds one more. Bits shifted past bit 31 are dropped." },
        { t: "Because a gets smaller in every round", ok: false, why: "a can grow or shrink: for 45 + 27 it goes 54, 36, 0, 72." },
        { t: "It does not stop for negative inputs", ok: false, why: "It does: −1 + 1 takes exactly 32 rounds in BitPuzzles.java and returns 0." },
        { t: "Because XOR of a negative and a positive number is always positive", ok: false, why: "XOR of numbers with different sign bits is negative, and the argument never needed signs." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Every element appears twice (or three times) except one (or two)\", with O(1) extra memory",
      "\"Without using + or −\", \"without multiplication, division or mod\": rebuild the arithmetic from bits",
      "The AND, OR or XOR of a range of numbers, or of every pair or subarray",
      "\"Count the 1 bits\" of a value, or of every number from 0 to n",
      "Values 0..n with one missing or one duplicated, where a sum might overflow"
    ],
    not: [
      "Not when the frequencies follow no fixed rule (find the most frequent value, values seen at least twice): count with a HashMap",
      "Not when you must enumerate subsets of up to about 20 items: that is the mask loop of lesson 2.2 or bitmask DP (23.5)",
      "Not when readability matters more than memory and n is small: a HashMap or an EnumSet says what it means"
    ]
  },
  idea: "Treat the 32 bit positions as 32 independent small problems: count each one modulo k, cancel pairs with XOR, split two values by the lowest bit where they differ, and rebuild sums and quotients from XOR, AND and shifts.",
  invariant: "// after scanning nums for bit b: count == number of values with bit b set; the k-tuples add a multiple of k, so bit b of the single == count % k",
  correctness: `<p><b>Per-column counting</b> (Single Number II). Fix a column b. Each value that appears k times contributes either 0 (bit clear) or k (bit set) to <code>count</code>, and the single value contributes its bit, 0 or 1. So <code>count ≡ bit b of the single (mod k)</code>, and because that bit is 0 or 1 and k ≥ 2, <code>count % k</code> is exactly the bit. Doing this for all 32 columns rebuilds all 32 bits of the single value, and <code>result |= 1 &lt;&lt; 31</code> gives it the right sign, since Java's <code>int</code> is two's complement.</p>
<p><b>The split</b> (Single Number III). XOR is associative and commutative and <code>x ^ x = 0</code>, so the XOR of the array is <code>a ^ b</code>, which is not 0 because a ≠ b. Its lowest set bit is a column where a and b differ, so exactly one of them has <code>(x &amp; low) != 0</code>. Two equal values agree in every column, so they fall into the same group and cancel inside it. Each group therefore XORs to its one single value.</p>
<p><b>Adding without +</b> (loop invariant). <i>Claim:</i> after every round, <code>a + b</code> (computed modulo 2<sup>32</sup>) equals the original sum. <i>Initialisation:</i> true before the first round. <i>Maintenance:</i> in each column, adding two bits gives their XOR as the sum bit and their AND as a carry into the next column, so <code>a + b = (a ^ b) + ((a &amp; b) &lt;&lt; 1)</code>; the round replaces a and b by exactly these two terms. <i>Termination:</i> if b has t trailing zeros, so does <code>a &amp; b</code>, and the shift makes it at least t + 1; after at most 32 rounds b = 0, and then a is the sum.</p>
<p><b>AND of a range.</b> If left = right the answer is left. Otherwise let p be the highest column where they differ: left has 0 there and right has 1. The number m with the common prefix, 1 in column p and zeros below lies in (left, right], and m − 1 lies in [left, right), and m &amp; (m − 1) has zeros in column p and below; columns above p are equal in every number between left and right. So the AND is the common prefix. Clearing right's lowest set bit first removes the columns below p (giving m, still above left) and then column p (giving the prefix, at most left), where the loop stops.</p>`,
  cost: `<p><b>Per-column counting:</b> 32 passes of n steps, each a shift, an AND and an add: O(32n) = O(n) time, O(1) space. On LeetCode 137's bound of 3 × 10<sup>4</sup> values that is under 10<sup>6</sup> simple steps. The ones/twos version is one pass with four bit operations per value. <b>XOR passes</b> (136, 260, 268): one or two passes, O(n) time, O(1) space, and nothing can overflow. <b>Counting bits for 0..n:</b> O(n) time for the <code>int[]</code> of n + 1 answers. <b>One <code>Integer.bitCount</code>:</b> O(1), five shift-and-add steps or one instruction. <b>Adding without +:</b> at most 32 rounds of three operations: O(1). <b>AND of a range:</b> at most 31 rounds: O(1). <b>Division by shifting:</b> 32 rounds of a shift, a comparison and perhaps a subtraction on <code>long</code>: O(1), against up to 2<sup>31</sup> rounds for repeated subtraction, which takes seconds. No Java collection is involved; a <code>HashMap&lt;Integer, Integer&gt;</code> count would cost O(n) boxed entries, about 50 bytes each.</p>`,
  template: {
    file: "practice/templates/m26-l1.java",
    varies: `<p>What varies between problems: <b>the multiplicity</b> (k in <code>count % k</code>; k = 2 collapses to one XOR pass), <b>how many singles</b> (one: rebuild it; two: split first by a differing bit), <b>what a column means</b> (a bit of a value, or a letter in a 26-bit mask of a word), <b>the operation being rebuilt</b> (+ from XOR and the shifted AND, / from shifted subtraction, the range AND from a common prefix), and <b>the type</b> (<code>long</code> and <code>1L &lt;&lt; b</code> for 64 columns).</p>`
  },
  trace: {
    widget: "array", engine: "bit-ops",
    input: { x: 30, op: "popcount" },
    intro: `<p>Kernighan's loop on x = 30 (<code>11110</code>). Before each step, predict the new x after <code>x = x &amp; (x - 1)</code>. Then connect it to two problems in this lesson: Counting Bits fills <code>bits[30] = bits[28] + 1</code>, because 28 is the next value of x; and the AND of the range [26, 30] runs the same loop but stops as soon as x is at most 26. At which value does it stop?</p>`,
    second: { input: { x: 54, op: "lowbit" }, columns: ["x", "bits", "low"],
      intro: `<p>Now trace the other loop by hand, without the visualiser: <code>low = x &amp; -x</code> isolates the lowest set bit and <code>x -= low</code> removes it, on x = 54, the XOR of the two unconfirmed bookings 37 and 19. Fill one row each time <code>low</code> is computed and each time it is taken out of x. Single Number III needs only the first <code>low</code>; which column does it split on?</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put Single Number III's split in order and indent it",
    lines: [
      { code: "int xor = 0;", indent: 0 },
      { code: "for (int x : nums) {", indent: 0 },
      { code: "xor ^= x;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "int low = xor & -xor;", indent: 0 },
      { code: "int a = 0;", indent: 0 },
      { code: "for (int x : nums) {", indent: 0 },
      { code: "if ((x & low) != 0) {", indent: 1 },
      { code: "a ^= x;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return new int[]{a, xor ^ a};", indent: 0 }
    ],
    distractors: [
      { code: "int low = xor & (xor - 1);", indent: 0, defect: "wrong-technique", why: "That clears the lowest set bit instead of isolating it; when a ^ b has one set bit the mask is 0 and nothing is split." },
      { code: "if ((x & low) == 1) {", indent: 1, defect: "edge-case", why: "x & low is 0 or low, so this is true only when low happens to be 1; for low = 2 every value goes to the second group." },
      { code: "return new int[]{a, xor};", indent: 0, defect: "invariant", why: "xor is a ^ b, not b. The other single is xor ^ a." }
    ]
  },
  ladder: {
    warmup: ["P0191", "P0268"],
    core: ["P0137", "P0260", "P0338"],
    stretch: ["P0201", "P0371", "P0029"],
    disguised: ["P0779"],
    deeper: [
      { title: "CSES 1146 Counting Bits", url: "https://cses.fi/problemset/task/1146" },
      { title: "CSES 2205 Gray Code", url: "https://cses.fi/problemset/task/2205" },
      { title: "CSES 1655 Maximum Xor Subarray", url: "https://cses.fi/problemset/task/1655" }
    ]
  },
  bugs: [{ ref: "P0136#w1" }, { ref: "P0136#w2" }, { ref: "P0136#w3" }, { ref: "P0231#w1" }],
  whatIf: [
    { q: "What if every value appears three times except one value that appears twice?", a: "The columns of the odd value now add 2 instead of 1, so a column belongs to it exactly when count % 3 == 2. In general, with multiplicity k and one value appearing m times (m not a multiple of k), its bits are the columns with count % k == m % k." },
    { q: "What if the numbers arrive as a stream too large to store?", a: "Every method here is a single pass (or 32 passes over data you can re-read) with O(1) state: XOR, the ones/twos masks or 32 counters. They work on a stream unchanged, which a sort-based method cannot do." },
    { q: "What if the values are 64-bit longs?", a: "Use 64 columns, long masks and 1L << b. With an int literal, 1 << b for b ≥ 32 wraps the shift distance modulo 32 and tests the wrong column." },
    { q: "What if nothing is promised about how often values repeat?", a: "The column counts no longer separate anything: a value seen 4 times and one seen once look alike modulo 3. Count with a HashMap<Integer, Integer> in O(n) time and space, or sort and scan in O(n log n) time and O(1) extra space." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>Bit columns or a hash map?</b> Every single-number problem can be solved by counting each value in a <code>HashMap</code>, in O(n) time and O(n) space, and that is the right answer whenever memory is not constrained or the repetition rule is loose. The bit methods need an exact rule ("every value exactly k times except…") and pay off only when the problem demands O(1) extra space. The cue is the pair "appears exactly k times" plus "constant extra space": columns. Any other frequency question, such as "the most frequent value" or "every value seen at least twice", is hashing.</p>`
  }
};
