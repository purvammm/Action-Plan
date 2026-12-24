// Lesson 2.1 · Numbers that bite: int and long ranges, silent overflow and the three defences
// (long, a check before the operation, Math.*Exact in tests), integer division and rounding,
// % with negative numbers and Math.floorMod, char arithmetic, and Integer.MAX_VALUE as a
// sentinel. Every output below was recorded with Java 21.0.13 by tools/run-examples.mjs.
const CELLS = [
  { x: 8, w: 150, cls: "c-alt", v: "−2 147 483 648" },
  { x: 164, w: 52, cls: "c-mute", v: "…" },
  { x: 222, w: 58, cls: "c-box", v: "−1" },
  { x: 286, w: 58, cls: "c-box", v: "0" },
  { x: 350, w: 58, cls: "c-box", v: "1" },
  { x: 414, w: 52, cls: "c-mute", v: "…" },
  { x: 472, w: 160, cls: "c-hl", v: "2 147 483 647" }
];

export default {
  id: "m02-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l2"],

  simple: `<p>A Java <code>int</code> holds whole numbers up to about 2.1 billion. When a result goes past that, Java does not stop with an error: the value wraps around to a large negative number and the program carries on with it. Dividing two <code>int</code> values throws the fraction away, and the remainder operator <code>%</code> can give a negative answer. Characters are small numbers too, so <code>'c' - 'a'</code> is 2. Most "my idea was right but the judge said wrong answer" moments in Java come from these few rules.</p>`,

  analogy: {
    text: `<p>An old car's odometer with six digits. At 999 999 km, one more kilometre shows 000 000. Nothing beeps and the dashboard looks normal, so unless you knew the car's history you would believe it was new. An <code>int</code> that passes its limit behaves the same way: the number is wrong and nothing tells you.</p>`,
    limit: `<p>An odometer rolls over to zero, but an <code>int</code> rolls over from the largest positive value to the most negative one, because its top bit is the sign (lesson 2.2 shows why), so an overflowed total can look like a plausible negative or even positive number.</p>`
  },

  how: `<p><b>The ranges.</b> An <code>int</code> has 32 bits and holds −2³¹ to 2³¹ − 1, that is −2 147 483 648 to 2 147 483 647 (<code>Integer.MIN_VALUE</code> and <code>Integer.MAX_VALUE</code>, about ±2.1 × 10⁹). A <code>long</code> has 64 bits and holds about ±9.2 × 10¹⁸. A useful rule: if any value <i>on the way</i> to the answer can pass 2 × 10⁹, use <code>long</code> for it. A whole-number literal is an <code>int</code> unless it ends in <code>L</code>: <code>long big = 3_000_000_000;</code> does not even compile ("integer number too large"), while <code>3_000_000_000L</code> does.</p>
<p><b>Overflow is silent.</b> The Java Language Specification says that the integer operators do not indicate overflow in any way: <code>int</code> arithmetic is done modulo 2³², so the result is the true result with multiples of 2³² added or removed until it fits. Three Rail Saathi zones that each took 1 000 000 000 paise (₹1 crore) add up to −1 294 967 296 in an <code>int</code>. In problems, overflow hides in five places: <i>sums</i> (10⁵ values of up to 10⁹ reach 10¹⁴), <i>products</i> (two values of 10⁵ give 10¹⁰), <i>counts of pairs</i> (n(n − 1) / 2 for n = 10⁵ is about 5 × 10⁹), the <i>midpoint</i> <code>(lo + hi) / 2</code> when both ends are large, and products taken <i>before</i> a <code>% 1_000_000_007</code>.</p>
<p><b>Widening comes too late.</b> In <code>long total = seats * km;</code> both operands are <code>int</code>, so Java multiplies in <code>int</code>, overflows, and only then widens the wrong result to <code>long</code>. Cast one operand <i>before</i> the operation: <code>(long) seats * km</code>. The same trap appears in reverse with compound assignment: <code>x += 1L</code> on an <code>int x</code> compiles, because <code>+=</code> includes a cast back to <code>int</code>, and at <code>Integer.MAX_VALUE</code> it gives <code>Integer.MIN_VALUE</code> without a warning.</p>
<p><b>Three defences.</b></p>
<ul>
<li><b>Pick the type from the constraints.</b> Multiply the largest count by the largest value before you write the first line. If the result can pass 2 × 10⁹, the accumulator is a <code>long</code>. The midpoint is <code>lo + (hi - lo) / 2</code>, which never leaves the range when <code>lo ≤ hi</code>.</li>
<li><b>Check before the operation, not after.</b> After an overflow the evidence is gone: an <code>int</code> is never greater than <code>Integer.MAX_VALUE</code>, so <code>if (a + b &gt; Integer.MAX_VALUE)</code> is never true. Rearrange the test so that it cannot overflow itself: for non-negative <code>a</code> and <code>b</code>, <code>a + b</code> overflows exactly when <code>a &gt; Integer.MAX_VALUE - b</code>. The same rearranging works for other operations, which you will need in this lesson's first problem.</li>
<li><b>Let the JDK check for you in tests.</b> <code>Math.addExact</code>, <code>subtractExact</code>, <code>multiplyExact</code>, <code>negateExact</code>, <code>absExact</code> and <code>toIntExact</code> compute the same result but throw <code>ArithmeticException</code> ("integer overflow") when it does not fit. Put them in a stress test or a debug build to find the line that overflows; keep the plain operators in the submitted solution once the types are right.</li>
</ul>
<p><b>Integer division rounds towards zero.</b> <code>7 / 2</code> is 3 and <code>-7 / 2</code> is −3. An average of <code>int</code> values is therefore an <code>int</code>: <code>105 / 4</code> is 26, <code>(double) 105 / 4</code> is 26.25, and <code>(double) (105 / 4)</code> is 26.0 because the cast comes after the division. To round up for positive values, use <code>(a + b - 1) / b</code> or <code>Math.ceilDiv(a, b)</code> (Java 18 and later): 1 000 passengers need 14 coaches of 72 berths, not 13. <code>Math.floorDiv</code> rounds towards minus infinity, which matters only for negative values: <code>Math.floorDiv(-7, 2)</code> is −4.</p>
<p><b><code>%</code> keeps the sign of the left operand.</b> Java defines the remainder so that <code>(a / b) * b + a % b == a</code>; because <code>/</code> rounds towards zero, <code>a % b</code> has the sign of <code>a</code>: <code>-7 % 3</code> is −1 and <code>7 % -3</code> is 1. Two everyday consequences. First, <code>x % 2 == 1</code> is <code>false</code> for an odd negative <code>x</code> (−3 % 2 is −1), so test oddness with <code>x % 2 != 0</code>. Second, a circular index such as "the station before station 0 on a ring of 8" is <code>(0 - 1) % 8 = -1</code>, which crashes as an array index. <code>Math.floorMod(a, b)</code> returns a remainder with the sign of <code>b</code>, so <code>Math.floorMod(-1, 8)</code> is 7. Use <code>floorMod</code> whenever a remainder becomes an index or a hash key, as prefix sums do in M5.</p>
<p><b>A <code>char</code> is a number.</b> It is an unsigned 16-bit integer type (0 to 65 535), and arithmetic on it is done in <code>int</code>: <code>'c' - 'a'</code> is 2, which is why <code>count[c - 'a']++</code> counts letters in an <code>int[26]</code>, and <code>'7' - '0'</code> is the digit's value 7. Going back needs a cast: <code>(char) ('a' + 2)</code> is <code>'c'</code>. Printing shows the type: <code>'a' + 'b'</code> is the <code>int</code> 195, while <code>"" + 'a' + 'b'</code> is the string <code>ab</code>, because the left operand is already a <code>String</code>. <code>c = c + 1</code> does not compile ("possible lossy conversion from int to char"), but <code>c += 1</code> and <code>c++</code> do, because they cast.</p>
<p><b><code>Integer.MAX_VALUE</code> as "infinity".</b> It is a fine starting value for a running minimum, because you only compare with it. It becomes a bug the moment you add to it: <code>Integer.MAX_VALUE + 1</code> is <code>Integer.MIN_VALUE</code>, so in a shortest-path update <code>dist[u] + w &lt; dist[v]</code> an unreached <code>u</code> suddenly looks like the best way in. Either skip unreached entries before adding, pick an "infinity" with room to spare (for example 10⁹ when real distances stay below it), or use <code>long</code>. A related surprise: <code>Math.abs(Integer.MIN_VALUE)</code> is still −2 147 483 648, because +2³¹ does not fit. And an <code>int</code> of milliseconds runs out after 24.86 days, which is why <code>System.currentTimeMillis()</code> returns a <code>long</code>.</p>`,

  diagrams: [
    {
      id: "int-wrap", title: "int arithmetic wraps around from the top of the range to the bottom",
      alt: "A strip of cells shows the int range from left to right: Integer.MIN_VALUE, which is minus 2 147 483 648, then dots, then minus 1, 0 and 1, then dots, then Integer.MAX_VALUE, which is 2 147 483 647. An arrow runs from the MAX_VALUE cell back over the strip to the MIN_VALUE cell, labelled: MAX_VALUE + 1 wraps to MIN_VALUE, with no exception. Below the strip: Math.addExact throws ArithmeticException instead, and a long has room up to about 9.2 times 10 to the 18.",
      svg: `<svg viewBox="0 0 640 176" xmlns="http://www.w3.org/2000/svg">
<text class="t-s t-b" x="320" y="18" text-anchor="middle">MAX_VALUE + 1 wraps to MIN_VALUE, with no exception</text>
<path class="ar" d="M 552 64 C 552 22, 83 22, 83 60"/>
${CELLS.map(c => `<rect class="${c.cls}" x="${c.x}" y="66" width="${c.w}" height="40" rx="6"/><text class="t" x="${c.x + c.w / 2}" y="91" text-anchor="middle">${c.v}</text>`).join("")}
<text class="t-s" x="83" y="126" text-anchor="middle">Integer.MIN_VALUE</text>
<text class="t-s" x="552" y="126" text-anchor="middle">Integer.MAX_VALUE</text>
<text class="t-s" x="320" y="160" text-anchor="middle">Math.addExact throws ArithmeticException instead; a long has room up to about 9.2 × 10¹⁸</text>
</svg>`
    },
    {
      id: "div-mod", title: "Two ways to divide −7 by 2: Java's / and %, and Math.floorDiv and Math.floorMod",
      alt: "A number line from minus 5 to 0 with the exact quotient minus 3.5 marked. An arrow from minus 3.5 goes right to minus 3, labelled: slash rounds towards zero, minus 7 divided by 2 is minus 3, and minus 7 percent 2 is minus 1, because 2 times minus 3 plus minus 1 is minus 7. Another arrow goes left to minus 4, labelled: floorDiv rounds down, Math.floorDiv(minus 7, 2) is minus 4, and Math.floorMod(minus 7, 2) is 1, because 2 times minus 4 plus 1 is minus 7.",
      svg: `<svg viewBox="0 0 640 200" xmlns="http://www.w3.org/2000/svg">
<path class="ln" d="M 40 100 L 600 100"/>
${[-5, -4, -3, -2, -1, 0].map((v, i) => `<path class="ln" d="M ${60 + i * 104} 92 L ${60 + i * 104} 108"/><text class="t" x="${60 + i * 104}" y="128" text-anchor="middle">${v < 0 ? "−" + -v : v}</text>`).join("")}
<rect class="c-alt" x="207" y="88" width="14" height="24" rx="4"/>
<text class="t-s t-b" x="214" y="80" text-anchor="middle">−3.5</text>
<path class="ar" d="M 224 70 C 250 40, 270 40, 268 84"/>
<path class="ar" d="M 204 70 C 180 40, 166 40, 164 84"/>
<text class="t-s" x="300" y="32">/ rounds towards zero: −7 / 2 = −3</text>
<text class="t-s" x="300" y="50">and −7 % 2 = −1, since 2 × (−3) + (−1) = −7</text>
<text class="t-s" x="16" y="160">Math.floorDiv rounds down: Math.floorDiv(−7, 2) = −4</text>
<text class="t-s" x="16" y="178">and Math.floorMod(−7, 2) = 1, since 2 × (−4) + 1 = −7</text>
</svg>`
    }
  ],

  example: {
    title: "Overflow, division and characters on Rail Saathi numbers",
    tabs: [
      { label: "Overflow.java", file: "practice/examples/m02-l1/Overflow.java",
        output: "int:  -2147483648 .. 2147483647\nlong: -9223372036854775808 .. 9223372036854775807\nsum as int:  -1294967296\nsum as long: 3000000000\nproduct: int 1410065408, long after the fact 1410065408, long first 10000000000\n(lo + hi) / 2      = -397483648\nlo + (hi - lo) / 2 = 1750000000\na > MAX - b: true\nMath.addExact(a, b) threw ArithmeticException: integer overflow\ninf + 1 = -2147483648, and inf + 5 < inf is true\nMath.abs(Integer.MIN_VALUE) = -2147483648\nx += 1L gives -2147483648\nan int of milliseconds lasts 24.85513480324074 days\n" },
      { label: "DivisionAndModulo.java", file: "practice/examples/m02-l1/DivisionAndModulo.java",
        output: " 7 / 2 = 3    -7 / 2 = -3    7 / -2 = -3\n 7 % 3 = 1    -7 % 3 = -1    7 % -3 = 1    -7 % 2 = -1\nfloorDiv(-7, 2) = -4    floorMod(-7, 2) = 1    floorMod(-7, 3) = 2\nceilDiv(7, 2) = 4    ceilDiv(-7, 2) = -3\naverage: 26 as int, 26.25 as double, 26.0 when the cast comes too late\ncoaches: 13 rounded down, 14 rounded up, 14 with Math.ceilDiv\nbefore station 0: (at - 1) % n = -1, Math.floorMod(at - 1, n) = 7\n-3 % 2 == 1 is false, -3 % 2 != 0 is true\n" },
      { label: "CharArithmetic.java", file: "practice/examples/m02-l1/CharArithmetic.java",
        output: "'c' - 'a' = 2\n(char) ('a' + 2) = c\n'a' + 'b' = 195\n\"\" + 'a' + 'b' = ab\n(int) 'A' = 65, 'a' - 'A' = 32\n'7' - '0' = 7\nafter += 2 and ++: d\na: 3, d: 2, z: 0\n[3, 1, 0, 2, 1, 0, 0, 1]\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name. Before you run <b>Overflow.java</b>, predict every line, then look at the three that surprise most people: the product stored in a <code>long</code> is still wrong, <code>inf + 5 &lt; inf</code> is true, and <code>Math.abs</code> returns a negative number. In <b>DivisionAndModulo.java</b> every negative case follows the one rule that <code>/</code> rounds towards zero and <code>%</code> is whatever is left over. <b>CharArithmetic.java</b> counts the letters of <code>ahmedabad</code> with <code>count[ch - 'a']++</code>: three a's, two d's.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>What does this print? Work it out on paper first.</p><pre><code>int seats = 50_000;
long total = seats * seats;
System.out.println(total);</code></pre>`,
      answer: "-1794967296", accept: ["-1794967296", "−1794967296", "-1 794 967 296", "-1,794,967,296"],
      explain: `<p>The multiplication happens in <code>int</code>, because both operands are <code>int</code>; only the result is widened to <code>long</code>. The true product 2 500 000 000 is above 2³¹ − 1, so it wraps: 2 500 000 000 − 2³² = −1 794 967 296. If you wrote 2500000000, you assumed that the type on the left decides how the right side is computed. It does not. <code>(long) seats * seats</code> gives 2500000000.</p>` },
    { type: "choose",
      q: `<p>A circular Rail Saathi line has stations 0 to n − 1, and the station before station 0 is station n − 1. Which expression gives the station before station <code>i</code> for every <code>i</code> from 0 to n − 1?</p>`,
      options: [
        { t: "(i - 1) % n", ok: false, why: "For i = 0 it gives −1, because % keeps the sign of the left operand. That is not a station and crashes as an array index." },
        { t: "Math.abs(i - 1) % n", ok: false, why: "For i = 0 it gives 1, the station after 0 rather than the one before it." },
        { t: "Math.floorMod(i - 1, n)", ok: true, why: "floorMod returns a value with the sign of n, so for i = 0 it gives n − 1, and for every other i the same as (i − 1) % n. (i - 1 + n) % n also works, because the left operand is never negative." },
        { t: "(i - 1) / n", ok: false, why: "This is a quotient, not a remainder: for every i from 0 to n − 1 it is 0, because −1 / n rounds towards zero." }
      ] },
    { type: "fixbug",
      q: `<p>A charter costs <code>paisePerKm</code> paise per km for <code>km</code> km, both <code>int</code> and up to 200 000. For 150 000 paise over 30 000 km this returns 205032704 instead of 4500000000. Fix the line.</p>`,
      code: "static long charterPaise(int paisePerKm, int km) {\n    long total = paisePerKm * km;\n    return total;\n}",
      answer: "long total = (long) paisePerKm * km;",
      accept: ["long total = (long) paisePerKm * km;", "(long) paisePerKm * km", "long total = paisePerKm * (long) km;", "paisePerKm * (long) km", "long total = 1L * paisePerKm * km;", "1L * paisePerKm * km"],
      explain: `<p>Cast one operand before the multiplication, so that Java multiplies in <code>long</code>. <code>(long) (paisePerKm * km)</code> does <i>not</i> work: the parentheses make the overflowing <code>int</code> multiplication happen first. The recorded run of the buggy and the fixed method prints <code>205032704</code> and <code>4500000000</code>.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m02-l1/PredictSquare.java", run: true, output: "-1794967296\n" },
    { file: "practice/examples/m02-l1/FarePerKm.java", run: true, output: "buggy: 205032704\nfixed: 4500000000\n" },
    { file: "practice/examples/m02-l1/QuickSquare.java", run: true, output: "605032704\n2\n" }
  ],

  mistakes: [
    { mistake: `<p>Writing <code>long x = a * b;</code> with <code>int</code> operands and believing the <code>long</code> protects the product.</p>`,
      fix: `<p>The right side is computed in <code>int</code> first. Cast an operand: <code>(long) a * b</code>. Do the same for sums inside expressions, such as <code>(long) a + b</code> before a comparison.</p>` },
    { mistake: `<p>Testing for overflow after the operation, with <code>if (sum &gt; Integer.MAX_VALUE)</code> or <code>if (sum &lt; 0)</code>.</p>`,
      fix: `<p>The first test is never true for an <code>int</code>, and the second misses products that wrap to a positive number (70 000 × 70 000 wraps to 605 032 704). Check before the operation (<code>a &gt; Integer.MAX_VALUE - b</code>), or compute in <code>long</code>, or let <code>Math.addExact</code> throw in your tests.</p>` },
    { mistake: `<p>Using <code>%</code> to wrap an index or to bucket values that can be negative.</p>`,
      fix: `<p><code>-1 % 8</code> is −1. Use <code>Math.floorMod(x, n)</code>, which is always between 0 and n − 1 for positive n, or add n first when you know x ≥ −n.</p>` },
    { mistake: `<p>Adding a cost to <code>Integer.MAX_VALUE</code> used as "unreachable".</p>`,
      fix: `<p><code>Integer.MAX_VALUE + w</code> wraps to a negative number that wins every comparison. Skip unreachable entries before adding, use an "infinity" with headroom such as 10⁹, or keep distances in <code>long</code>.</p>` },
    { mistake: `<p>Expecting <code>'a' + 'b'</code> or <code>c + 1</code> to be a character.</p>`,
      fix: `<p>Arithmetic on <code>char</code> gives <code>int</code>. Cast back with <code>(char) (c + 1)</code>, or build text with a <code>StringBuilder</code>; to concatenate, start from a <code>String</code>.</p>` }
  ],

  production: `<p>Money is the classic case. Payment systems store amounts as whole numbers of the smallest unit (paise for rupees) in a <code>long</code>, or as <code>BigDecimal</code>, and never as <code>double</code>, whose binary fractions cannot represent 0.1 exactly. A database <code>BIGINT</code> column, which you know from SQL, maps to a Java <code>long</code>; reading it into an <code>int</code> works in testing and fails the day the IDs pass 2³¹. Timestamps in milliseconds need <code>long</code> for the same reason (an <code>int</code> lasts under 25 days). Libraries use <code>Math.addExact</code> and <code>Math.multiplyExact</code> where a wrong total is worse than a failed request, for example when computing buffer sizes or totals that are later charged to a customer, because an exception is visible and a wrapped number is not. In Rail Saathi, fares and revenue are paise in <code>long</code>, and passenger counts per train fit an <code>int</code> but their sums over a year do not.</p>`,

  deeper: `<p><b>What the specification promises.</b> JLS §4.2.2 says the integer operators do not indicate overflow or underflow in any way. They throw only in three situations: <code>ArithmeticException</code> when <code>/</code> or <code>%</code> divides by zero, <code>NullPointerException</code> when a <code>null</code> <code>Integer</code> is unboxed, and <code>OutOfMemoryError</code> when <code>++</code> or <code>--</code> needs to box and no memory is left. §15.17.2 defines integer division as rounding towards zero, and §15.17.3 defines <code>%</code> so that <code>(a / b) * b + (a % b) == a</code>. One corner follows: <code>Integer.MIN_VALUE / -1</code> overflows and gives <code>Integer.MIN_VALUE</code>, with no exception.</p>
<p><b>Compound assignment.</b> JLS §15.26.2 defines <code>E1 op= E2</code> as <code>E1 = (T) ((E1) op (E2))</code>, where T is the type of E1. That hidden cast is why <code>char c; c += 1;</code> compiles and <code>c = c + 1;</code> does not, and why <code>int x; x += 1L;</code> silently narrows.</p>
<p><b>Doubles and big integers.</b> A <code>double</code> represents every integer exactly only up to 2⁵³ (about 9 × 10¹⁵), which is why this course's test data in the browser stays below that bound. When even <code>long</code> is too small, <code>java.math.BigInteger</code> is exact and arbitrary-precision but much slower; in contests, modular arithmetic (M26) usually keeps numbers small instead.</p>
<p><b>Unsigned helpers.</b> Java has no unsigned <code>int</code>, but <code>Integer.toUnsignedString</code>, <code>Integer.divideUnsigned</code> and <code>Integer.compareUnsigned</code> treat the 32 bits as 0 to 2³² − 1 when a problem needs it; lesson 2.2 shows the bit patterns behind this.</p>`,

  interview: {
    answer: `<p>"Before I write the loop I check the ranges. Here n is up to 10⁵ and each value up to 10⁹, so the sum can reach 10¹⁴, which doesn't fit in an int. I'll keep the running total in a long. I also cast before multiplying, because in Java long x = a * b still multiplies in int and wraps silently; there's no exception. For the binary search I'll write lo + (hi − lo) / 2 so the midpoint can't overflow. And the values can be negative, so when I need a remainder as an index I'll use Math.floorMod, since Java's % keeps the sign of the left side."</p>`,
    followups: [
      { q: "How would you make sure your solution has no overflow anywhere?", a: "Derive the largest intermediate value from the constraints for every variable, then run a stress test where the arithmetic uses Math.addExact and Math.multiplyExact, which throw ArithmeticException on overflow, with inputs at the maximum values." },
      { q: "What is −7 / 2 and −7 % 2 in Java, and why?", a: "−3 and −1. Integer division rounds towards zero, and % is defined so that (a / b) * b + a % b == a, so the remainder takes the sign of the dividend. Math.floorDiv and Math.floorMod give −4 and 1." }
    ]
  },

  recall: {
    line: "int overflows silently past 2 147 483 647; cast before you multiply; / rounds towards zero and % keeps the left sign, so use Math.floorMod for indices; chars are ints in arithmetic.",
    cards: [
      { front: "Why is long total = seats * km; still wrong for large int values, and what is the fix?", back: "The multiplication happens in int and wraps before the result is widened. Cast an operand first: (long) seats * km." },
      { front: "What are −7 / 2 and −7 % 3 in Java, and which method gives a non-negative remainder?", back: "−3 and −1: / rounds towards zero and % keeps the sign of the left operand. Math.floorMod(−7, 3) is 2." },
      { front: "For non-negative ints a and b, how do you test whether a + b overflows without overflowing?", back: "a > Integer.MAX_VALUE − b. Testing a + b > Integer.MAX_VALUE never fires; Math.addExact throws instead." },
      { front: "What is 'c' − 'a', and what is 'a' + 'b'?", back: "The int 2 (an index into int[26]) and the int 195. Arithmetic on char gives int; \"\" + 'a' + 'b' is the string ab." }
    ]
  },

  references: [
    { title: "Java Language Specification, Java SE 21: §4.2.2 Integer Operations", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.2.2" },
    { title: "Java Language Specification, Java SE 21: §15.17 Multiplicative Operators (division and remainder)", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.17" },
    { title: "Java SE 21 API: java.lang.Math (addExact, floorMod, ceilDiv)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Math.html" }
  ],

  quick: [
    { type: "single", q: "What does this print?  int a = 70_000; long x = a * a; System.out.println(x);",
      options: [
        { t: "4900000000", ok: false, why: "That is the true product, but it is computed in int, where it does not fit." },
        { t: "605032704", ok: true, why: "The int product wraps: 4 900 000 000 − 2³² = 605 032 704, a positive but wrong number. The recorded run prints exactly this." },
        { t: "It throws ArithmeticException", ok: false, why: "Plain int arithmetic never throws on overflow; only Math.multiplyExact would." },
        { t: "It does not compile, because an int is assigned to a long", ok: false, why: "Widening an int to a long is allowed without a cast; that is exactly why the bug is easy to write." }
      ] },
    { type: "short", q: "What is Math.floorMod(-3, 5)?",
      answers: ["2"], why: "floorMod gives the remainder with the sign of the divisor: −3 = 5 × (−1) + 2. Plain -3 % 5 is −3. The recorded run prints 2." },
    { type: "single", q: "total and fare are non-negative ints. Which test correctly tells you, before adding, that total + fare would overflow?",
      options: [
        { t: "total + fare > Integer.MAX_VALUE", ok: false, why: "The sum is computed in int and wraps first, and no int is greater than Integer.MAX_VALUE, so this is never true." },
        { t: "total > Integer.MAX_VALUE - fare", ok: true, why: "Integer.MAX_VALUE − fare cannot overflow for a non-negative fare, and the inequality is equivalent to total + fare > Integer.MAX_VALUE." },
        { t: "(long) (total + fare) > Integer.MAX_VALUE", ok: false, why: "The cast applies to the result of the int addition, which has already wrapped. (long) total + fare would work." }
      ] }
  ]
};
