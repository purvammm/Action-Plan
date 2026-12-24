// Lesson 9.1 · Java strings and parsing. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m09-l1/ (tools/run-examples.mjs checks them).
const WS = 'split("\\\\s+")';                       // shows as split("\\s+")
const TRIM_WS = 'trim().split("\\\\s+")';
const NOTICE = ["T", "r", "a", "i", "n", "·", "D83D", "DE86", "·", "a", "t", "·", "9"];
const FIELD = ["·", "·", "-", "0", "0", "4", "2", "x", "7"];

export default {
  id: "m09-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l3", "m02-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A Java string is an array of characters that you can read but never change. Most string problems are array problems: move an index along the text, look at one character at a time, and build any output in one <code>StringBuilder</code>. The traps are in the details: what counts as one character, what happens when a number in the text is too big for an <code>int</code>, and what <code>split</code> does with extra spaces.</p>`,
  analogy: {
    text: `<p>A booking clerk copying a seat count from a handwritten form into a box on the screen. She skips the blank space, notes a plus or minus sign, then copies digits one at a time and stops at the first mark that is not a digit. Before writing each new digit she checks that the number will still fit in the box, because once it is written there is no room to correct it.</p>`,
    limit: `<p>The clerk can see the whole number at a glance and judge its size before she starts; the program sees one character at a time, so its size check has to happen before every digit, and the check itself must not overflow.</p>`
  },
  how: `<p><b>Strings are read-only arrays.</b> <code>s.charAt(i)</code> and <code>s.length()</code> are O(1), so a string scan is an array scan with an index you own. Nothing changes a string in place: <code>toUpperCase</code>, <code>trim</code>, <code>substring</code> and <code>replace</code> return new strings, and each one copies characters (lesson 2.3 measured why <code>+=</code> in a loop is O(n²)). <code>toCharArray()</code> gives a mutable copy in O(n) when you need to swap or overwrite characters.</p>
<p><b>char versus code points (the Unicode caveat).</b> A <code>char</code> is one 16-bit UTF-16 code unit, not one character. Code points up to U+FFFF fit in one <code>char</code>; the others, including most emoji, take two, called a <i>surrogate pair</i>. The <code>Unicode.java</code> tab below records it: the notice <code>"Train 🚆 at 9"</code> has <code>length()</code> 13 but <code>codePointCount</code> 12, <code>charAt(6)</code> is U+D83D, the first half of the train, and <code>StringBuilder.reverse</code> keeps the pair together while a hand-written swap of chars breaks it. Two code points can also form one visible letter: "Café" spelled with a ready-made é and with e plus a combining accent are not <code>equals</code> (lengths 4 and 5) until both are normalised to NFC with <code>java.text.Normalizer</code>, and only <code>java.text.BreakIterator</code> counts what a reader sees (4 in both). Digits are not only '0' to '9' either: <code>Character.isDigit</code> is true for the Devanagari five ५, whose <code>c - '0'</code> is 2363, and <code>Integer.parseInt</code> reads Devanagari "५०" as 50. For interview inputs ("lower-case English letters", "digits and spaces"), <code>c - 'a'</code> and <code>c - '0'</code> are exactly right; say that assumption aloud, and move to <code>codePoints()</code> and the library classes when real user text is involved.</p>
<p><b>StringBuilder operations and their costs.</b> One growable buffer of chars; build the whole answer in it and call <code>toString()</code> once.</p>
<table>
<thead><tr><th>Call</th><th>Cost</th><th>Why</th></tr></thead>
<tbody>
<tr><td><code>append(x)</code></td><td>amortised O(1) per char</td><td>the buffer roughly doubles when full, as an <code>ArrayList</code> does</td></tr>
<tr><td><code>charAt(i)</code>, <code>setCharAt(i, c)</code>, <code>length()</code></td><td>O(1)</td><td>array access</td></tr>
<tr><td><code>setLength(len - 1)</code></td><td>O(1)</td><td>only the length changes, so a builder works as a stack of chars</td></tr>
<tr><td><code>deleteCharAt(i)</code>, <code>insert(i, x)</code></td><td>O(len − i), O(len) at the front</td><td>every char after i shifts</td></tr>
<tr><td><code>reverse()</code>, <code>toString()</code></td><td>O(len)</td><td>one pass; <code>toString</code> copies the buffer</td></tr>
</tbody>
</table>
<p>The trap is building text backwards with <code>insert(0, word)</code>: every insert shifts everything already written, so n words cost O(n²), the same as <code>+=</code>. Append from the back instead, or append forwards and call <code>reverse()</code> once.</p>
<p><b>Parsing an integer in stages.</b> Read the text left to right in stages, each with its own loop and its own <code>i &lt; n</code> test: skip spaces, read at most one sign, read digits, stop at the first character that belongs to no stage (diagram). Keep the magnitude <code>value</code> non-negative and apply the sign once at the end. The overflow check must come <i>before</i> <code>value * 10 + digit</code>: an <code>int</code> product that passes 2 147 483 647 wraps around to a negative number, so a test after the multiplication can never fire. <code>Wrap.java</code> prints <code>-2147483648 false</code> for 214 748 364 × 10 + 8. With <code>MAX = Integer.MAX_VALUE</code>, the next value would overflow exactly when <code>value &gt; MAX / 10</code>, or <code>value == MAX / 10</code> and <code>digit &gt; MAX % 10</code> (which is 7). A <code>long</code> only delays the problem: it holds 19 digits, and a 200-character string can hold 200.</p>
<p><b>The library's contract is stricter.</b> <code>Integer.parseInt</code> accepts an optional sign and digits and nothing else: it throws <code>NumberFormatException</code> for a leading space, for trailing text and for values outside the <code>int</code> range, as the <code>ParseFields.java</code> tab shows field by field. Use it when bad input is an error; write the staged scan when the contract says to stop at the first non-digit or to clamp. <code>Math.multiplyExact</code> and <code>Math.addExact</code> are a third option: they throw <code>ArithmeticException</code> instead of wrapping.</p>
<p><b>Splitting and trimming.</b> <code>split</code> takes a regular expression and keeps empty strings between neighbouring separators. On <code>"  Delhi   Agra  Jhansi "</code>, <code>split(" ")</code> returns 8 parts, five of them empty; <code>${WS}</code> still returns a leading empty string, because the text starts with a separator; <code>${TRIM_WS}</code> returns exactly the three stations. Two more rules from the same run: trailing empty strings are dropped unless you pass the limit −1, and a field of only spaces becomes one empty string, not zero words. <code>trim()</code> removes characters up to U+0020; <code>strip()</code> also removes Unicode white space such as the em space. Each call to <code>split</code> builds an array and one substring per part, O(n) time and memory, and unless the separator is one plain character (or a backslash and one character that is not a letter or digit), its pattern is compiled as a regex on every call. A hand-written scan (the template's <code>words</code>) needs neither.</p>
<p><b>Multiplying number strings.</b> When the numbers have more digits than a <code>long</code> holds, keep them as digits and multiply the way you learnt at school. Digit <code>a[i]</code> times digit <code>b[j]</code> belongs at place <code>i + j + 1</code> of a buffer of <code>m + n</code> digits (counting from the left), and its carry goes to place <code>i + j</code>. An m-digit number times an n-digit number has at most m + n digits, so the buffer is always big enough; strip the leading zeros at the end. That is O(mn) digit products, and <code>MultiplyStrings.java</code> checks the result against <code>BigInteger</code>.</p>`,
  diagrams: [
    {
      id: "code-units", title: "length() counts code units, not characters",
      alt: "The notice Train, space, the train emoji, space, at, space, 9 stored as 13 chars with indices 0 to 12. Indices 6 and 7 hold the two halves of the emoji, the high surrogate D83D and the low surrogate DE86, which together are one code point, U+1F686. length() returns 13 and codePointCount returns 12; charAt(6) returns only the first half.",
      svg: `<svg viewBox="0 0 640 200" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="20">13 chars (UTF-16 code units); a dot is a space</text>
<g>${NOTICE.map((v, i) => `<rect class="${i === 6 || i === 7 ? "c-hl" : "c-box"}" x="${14 + i * 47}" y="34" width="43" height="40" rx="6"/><text class="${v.length > 1 ? "t-s" : "t"}" x="${35.5 + i * 47}" y="59" text-anchor="middle">${v}</text><text class="t-s" x="${35.5 + i * 47}" y="92" text-anchor="middle">${i}</text>`).join("")}</g>
<path class="ln" d="M 296 104 L 296 116 L 386 116 L 386 104"/>
<text class="t-s" x="341" y="136" text-anchor="middle">one code point, U+1F686</text>
<text class="t t-b" x="8" y="170">length() = 13 · codePointCount(0, 13) = 12</text>
<text class="t-s" x="8" y="192">charAt(6) is half a character; codePointAt(6) returns the whole one</text>
</svg>`
    },
    {
      id: "parse-stages", title: "Parse in stages, and test before multiplying",
      alt: "The field space, space, minus, 0, 0, 4, 2, x, 7 with indices 0 to 8. Indices 0 and 1 are the spaces stage, index 2 the sign stage, indices 3 to 6 the digits stage, and indices 7 and 8 are never read because x is not a digit. Below, the guard before each digit: if value is greater than 214748364 the next value overflows; if value equals 214748364 it overflows only when the digit is greater than 7; otherwise it fits.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
<g>${FIELD.map((v, i) => `<rect class="${i >= 3 && i <= 6 ? "c-hl" : i === 2 ? "c-alt" : i >= 7 ? "c-mute" : "c-box"}" x="${30 + i * 60}" y="16" width="54" height="40" rx="6"/><text class="t" x="${57 + i * 60}" y="42" text-anchor="middle">${v}</text><text class="t-s" x="${57 + i * 60}" y="74" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="87" y="98" text-anchor="middle">spaces</text>
<text class="t-s" x="177" y="98" text-anchor="middle">sign</text>
<text class="t-s" x="327" y="98" text-anchor="middle">digits: value 0, 0, 4, 42</text>
<text class="t-s" x="507" y="98" text-anchor="middle">not read</text>
<text class="t t-b" x="30" y="136">Before value = value * 10 + digit:</text>
<text class="t-s" x="30" y="162">value &gt; 214748364 (MAX / 10): the next value overflows</text>
<text class="t-s" x="30" y="186">value == 214748364: it overflows only if digit &gt; 7 (MAX % 10)</text>
<text class="t-s" x="30" y="210">value &lt; 214748364: at most 2147483639, it fits</text>
<text class="t-s" x="30" y="238">The sign is applied once, at the end: -42.</text>
</svg>`
    }
  ],
  example: {
    title: "Rail Saathi form fields: parse, split, build, multiply",
    tabs: [
      { label: "ParseFields.java", file: "practice/examples/m09-l1/ParseFields.java",
        output: "field            scan         Integer.parseInt\n\"  +0042 seats\"  42           NumberFormatException\n\" 42\"            42           NumberFormatException\n\"-17\"            -17          -17\n\"2147483647\"     2147483647   2147483647\n\"2147483648\"     2147483647   NumberFormatException\n\"-2147483649\"    -2147483648  NumberFormatException\n\"   \"            0            NumberFormatException\n\"4 5\"            4            NumberFormatException\n\"+-5\"            0            NumberFormatException\n\"\\u20B9450\"      0            NumberFormatException\n" },
      { label: "SplitAndBuild.java", file: "practice/examples/m09-l1/SplitAndBuild.java",
        output: "split(\" \")          -> 8 parts [, , Delhi, , , Agra, , Jhansi]\nsplit(\"\\\\s+\")       -> 4 parts [, Delhi, Agra, Jhansi]\ntrim().split(\"\\\\s+\") -> 3 parts [Delhi, Agra, Jhansi]\nan all-space field  -> 1 part, and it is empty: true\n\"Pune,Surat,,\".split(\",\")     -> [Pune, Surat]\n\"Pune,Surat,,\".split(\",\", -1) -> [Pune, Surat, , ]\nem-space padding: trim() length 7, strip() length 5\nroute: Delhi > Agra > Jhansi\nreturn journey: Jhansi Agra Delhi\nString.join: Delhi > Agra > Jhansi\nRoute: Delhi > Agra > Jhansi (length 28)\n" },
      { label: "MultiplyStrings.java", file: "practice/examples/m09-l1/MultiplyStrings.java",
        output: "long: 3037000500 * 3037000500 = -9223372036709301616 (wrapped around)\nMath.multiplyExact: ArithmeticException: long overflow\n3037000500 x 3037000500 = 9223372037000250000  (matches BigInteger)\n98765432109876543210 x 12345678901234567890 = 1219326311370217952237463801111263526900  (matches BigInteger)\n0 x 450 = 0  (matches BigInteger)\n9 x 9 = 81  (matches BigInteger)\n100 x 100 = 10000  (matches BigInteger)\n" },
      { label: "Unicode.java", file: "practice/examples/m09-l1/Unicode.java",
        output: "length() = 13, codePointCount = 12\ncharAt(6) = U+D83D, a high surrogate: true\ncodePointAt(6) = U+1F686, Character.charCount = 2\nStringBuilder.reverse keeps the emoji: true\nchar-by-char reverse keeps the emoji: false\nequals: false, lengths 4 and 5, equal after NFC: true\nuser-perceived characters in each: 4 and 4\nCharacter.isDigit(U+096B) = true, Character.digit = 5, c - '0' = 2363\nInteger.parseInt(U+096B U+0966) = 50\n" }
    ],
    note: `<p>Run each tab with <code>java --source 21 ParseFields.java</code> (and so on). In <b>ParseFields</b>, compare the two columns: the staged scan stops at the first non-digit and clamps, so <code>"2147483648"</code> becomes 2 147 483 647; <code>parseInt</code> refuses every field that is not exactly an integer, including <code>" 42"</code>. <b>SplitAndBuild</b> shows the split rules on one untidy route and builds the return journey by appending from the back. <b>MultiplyStrings</b> starts with the reason the digits are needed: 3 037 000 500² is slightly above <code>Long.MAX_VALUE</code>, so the <code>long</code> product wraps to a negative number. <b>Unicode</b> writes every non-ASCII character as an escape and prints only ASCII, so its output is the same on any console; it printed the same lines on JDK 25.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What does <code>" a  b ".split(" ").length</code> evaluate to? (There are two spaces between a and b, and one at each end.)</p>`,
      answer: "4", accept: ["4"],
      explain: `<p>The parts are <code>""</code> (before the first space), <code>"a"</code>, <code>""</code> (between the two spaces) and <code>"b"</code>. The empty string after the last space is a trailing empty string, and <code>split</code> drops those. <code>SplitCount.java</code> prints <code>4 [, a, , b]</code>. This is why word problems use <code>${TRIM_WS}</code> or a hand-written scan.</p>` },
    { type: "predict", q: `<p><code>int result = 214748364; int next = result * 10 + 8;</code> What does <code>System.out.println(next + " " + (next &gt; Integer.MAX_VALUE));</code> print?</p>`,
      answer: "-2147483648 false", accept: ["-2147483648 false", "−2147483648 false", "-2147483648, false"],
      explain: `<p>The true value 2 147 483 648 is one more than <code>Integer.MAX_VALUE</code>, so the <code>int</code> arithmetic wraps to <code>Integer.MIN_VALUE</code>. And no <code>int</code> is ever greater than <code>Integer.MAX_VALUE</code>, so a check written after the multiplication is always false. <code>Wrap.java</code> prints exactly this line. The guard must compare <code>result</code> with <code>MAX / 10</code> before multiplying.</p>` },
    { type: "fixbug", q: `<p>This multiplication of digit strings returns <code>"9001"</code> for 99 × 99 instead of <code>"9801"</code>. Fix the line that handles the carry.</p>`,
      code: "int[] digits = new int[m + n];\nfor (int i = m - 1; i >= 0; i--) {\n    for (int j = n - 1; j >= 0; j--) {\n        int sum = (a.charAt(i) - '0') * (b.charAt(j) - '0') + digits[i + j + 1];\n        digits[i + j + 1] = sum % 10;\n        digits[i + j] = sum / 10;\n    }\n}",
      answer: "digits[i + j] += sum / 10;",
      accept: ["digits[i + j] += sum / 10;", "digits[i + j] += sum / 10", "digits[i+j] += sum/10;", "digits[i+j]+=sum/10;"],
      explain: `<p>Place <code>i + j</code> may already hold part of the answer from the previous row; <code>=</code> overwrites it. In 99 × 99 the first row leaves 8 at place 1, and the second row's carry of 9 replaces it instead of making 17, so 800 is lost: 9801 − 800 = 9001. With <code>+=</code> the carry is added and the next step reduces that place to one digit. <code>MultiplyBug.java</code> prints <code>buggy: 9001, fixed: 9801</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m09-l1/SplitCount.java", run: true, output: "4 [, a, , b]\n" },
    { file: "practice/examples/m09-l1/Wrap.java", run: true, output: "-2147483648 false\n" },
    { file: "practice/examples/m09-l1/MultiplyBug.java", run: true, output: "buggy: 9001, fixed: 9801\n" },
    { file: "practice/examples/m09-l1/Whitespace.java", run: true, output: "em space:  split(\"\\\\s+\") 1 part(s), split(\"(?U)\\\\s+\") 2, isWhitespace true\nno-break:  split(\"\\\\s+\") 1 part(s), split(\"(?U)\\\\s+\") 2, isWhitespace false, isSpaceChar true\nno-break padding: trim() length 6, strip() length 6\n" }
  ],
  mistakes: [
    { mistake: `<p>Checking for overflow after the multiplication: <code>if (value * 10 + digit &gt; Integer.MAX_VALUE)</code>.</p>`, fix: `<p>The expression is computed in <code>int</code>, wraps around first, and can never be greater than the maximum. Compare <code>value</code> with <code>MAX / 10</code> (and the digit with <code>MAX % 10</code>) before multiplying.</p>` },
    { mistake: `<p>Reading the digits into a <code>long</code> and clamping once at the end.</p>`, fix: `<p>A <code>long</code> holds 19 digits and the text may hold 200, so the <code>long</code> wraps too and the clamp then picks the wrong end. Keep the per-digit guard, or stop reading as soon as the value has passed the <code>int</code> range.</p>` },
    { mistake: `<p>Splitting untidy text with <code>split(" ")</code>, or with <code>${WS}</code> without trimming first.</p>`, fix: `<p>Both leave empty strings: one per extra space, or one at the front. Use <code>${TRIM_WS}</code>, and remember that an all-space field still returns one empty string; or scan the words by hand.</p>` },
    { mistake: `<p>Building a reversed or prefixed result with <code>sb.insert(0, word)</code> or <code>s = word + " " + s</code> in a loop.</p>`, fix: `<p>Each step shifts or copies everything written so far: O(n²) characters moved. Loop from the back and append, or append forwards and call <code>reverse()</code> once.</p>` },
    { mistake: `<p>Testing digits with <code>Character.isDigit(c)</code> and then computing <code>c - '0'</code>.</p>`, fix: `<p><code>isDigit</code> accepts digits of other scripts, for which <code>c - '0'</code> is a large number (2363 for ५). Test <code>c &gt;= '0' &amp;&amp; c &lt;= '9'</code> when the contract means ASCII digits.</p>` }
  ],
  production: `<p>Parsing is where untrusted text enters a system: form fields, query parameters, CSV imports, configuration files. Production code usually rejects bad input rather than guessing, so <code>Integer.parseInt</code>, <code>Long.parseLong</code> and their exceptions sit underneath web frameworks' type conversion and JSON libraries' number handling. Clamping is a deliberate contract when it appears: C's <code>strtol</code> returns <code>LONG_MAX</code> or <code>LONG_MIN</code> on overflow and sets <code>errno</code> to <code>ERANGE</code>, which is the behaviour the lesson's first problem copies. Money is never parsed into a <code>double</code>: Rail Saathi keeps fares as a <code>long</code> number of paise, or a <code>BigDecimal</code>. In hot loops, <code>split</code> with a regex compiles a <code>Pattern</code> on every call (the JDK skips the regex only for a single plain character, or a backslash and one character that is not a letter or digit), so log parsers precompile the <code>Pattern</code> or scan by hand. Unicode decides real limits: a booking name in Hindi or Tamil, or a chat message with emoji, has different lengths in chars, code points, bytes of UTF-8 and visible characters, and a database column limit counts one of these, so say which. Arbitrary-precision arithmetic such as the digit multiplication here is what <code>BigInteger</code> does for cryptography (RSA keys have thousands of bits), with faster algorithms for large inputs.</p>`,
  deeper: `<p><b>How the JDK parses near the limit.</b> <code>Integer.parseInt</code> accumulates the value as a <i>negative</i> number, <code>result = result * radix - digit</code>, and checks <code>result &lt; multmin</code> before multiplying and <code>result &lt; limit + digit</code> before subtracting. The negative side has room for −2 147 483 648, so the minimum needs no special case, and the sign is flipped once at the end. It reads each digit with <code>Character.digit</code>, which is why it accepts Devanagari digits. This is the same "test before you move" guard as the lesson's, written for the other end of the range.</p>
<p><b>Two more Unicode surprises, for follow-up questions.</b> The rules for visible characters change between Unicode versions: for the Devanagari word नमस्ते (6 chars, 6 code points), <code>BreakIterator</code> counts 4 user-perceived characters on JDK 21 and 3 on JDK 25, because Unicode 15.1 added a rule that keeps a conjunct such as स्ते together (recorded on both JDKs on the course build machine). And white space is not one thing: <code>Whitespace.java</code> records that the regex <code>\\s</code> matches only ASCII white space by default, so an em space or a no-break space (common in text pasted from web pages) does not split until you add <code>(?U)</code>, and <code>Character.isWhitespace</code> is false for the no-break space, so neither <code>trim()</code> nor <code>strip()</code> removes it.</p>
<p><b>Faster multiplication.</b> Schoolbook multiplication is O(mn). Karatsuba's method splits each number in half and needs three half-size products instead of four, O(n^1.585); Toom–Cook splits into three parts. <code>BigInteger</code> in the JDK 21 source switches to Karatsuba when both numbers have at least 80 ints (about 770 decimal digits), and to Toom–Cook 3 when one of them also reaches 240 ints. For interview sizes (up to about 200 digits), O(mn) is the expected answer.</p>
<p><b>Parsing as a state machine.</b> The stages are states of a small finite automaton: each character moves you to the next state or stops the scan. Valid Number (LeetCode 65) adds states for a decimal point and an exponent; drawing the states first turns a pile of special cases into one table.</p>`,
  interview: {
    answer: `<p>"Before coding I'd pin down the contract: which characters count as spaces, whether a sign can appear more than once, what happens to trailing text, and whether out-of-range values clamp or are rejected. Then I scan once with an index, in stages: skip spaces, read at most one sign, then read digits until something else appears. Each stage checks i is less than n on its own, so an empty or all-space string is safe. I keep the magnitude as a non-negative int, and the invariant is that it never exceeds Integer.MAX_VALUE. Before each digit I test whether value times ten plus the digit would pass the maximum: that's value greater than MAX over ten, or equal to it with a digit above seven. If it would, I return MAX or MIN for the sign straight away; otherwise I multiply and add. I apply the sign at the end, which can't overflow. It's O(n) time and O(1) space, with no substrings. I'd test the empty string, only spaces, plus followed by minus, exactly MAX and MIN, one past each, and a very long run of digits."</p>`,
    followups: [
      { q: "Why not read the digits into a long and check at the end?", a: "A long holds 19 digits, and the input can be much longer, so the long wraps as well and the final check sees a garbage value. The guard has to run before every digit, or the loop has to stop once the value passes the int range." },
      { q: "How would you change the method to reject invalid input instead of clamping?", a: "Keep the same stages and guard, but return an empty OptionalInt (or throw) when there are no digits, when anything other than the end follows them, or when the guard fires. That is Integer.parseInt's contract, which throws NumberFormatException in exactly those cases." }
    ]
  },
  recall: {
    line: "Scan in stages with your own index; test value > MAX / 10 || (value == MAX / 10 && digit > 7) before multiplying; split with trim().split(\"\\\\s+\"); build in one StringBuilder.",
    cards: [
      { front: "Which statement cue points to a hand-written staged scan rather than Integer.parseInt?", back: "The contract says to skip leading spaces, stop at the first non-digit or clamp out-of-range values; parseInt would throw on all of those." },
      { front: "The overflow guard before value = value * 10 + digit (int, non-negative value)?", back: "Overflow exactly when value > Integer.MAX_VALUE / 10, or value == Integer.MAX_VALUE / 10 and digit > 7. Test it before multiplying; afterwards the int has already wrapped." },
      { front: "What do split(\" \") and split(\"\\\\s+\") return for \"  Delhi   Agra\"?", back: "split(\" \"): [, , Delhi, , , Agra] (empty strings for every extra space). split(\"\\\\s+\"): [, Delhi, Agra] (a leading empty string). trim() first, then split(\"\\\\s+\")." },
      { front: "Cost of building n words in reverse with sb.insert(0, word)?", back: "O(n²) characters shifted, like += in a loop. Append from the back, or append forwards and reverse() once: O(n)." },
      { front: "\"Train 🚆\".length() counts what?", back: "UTF-16 code units: the emoji is a surrogate pair, 2 chars. codePointCount counts code points; BreakIterator counts visible characters." }
    ]
  },
  references: [
    { title: "Java SE 21 API: String (code points, split, strip)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html" },
    { title: "Java SE 21 API: StringBuilder", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/StringBuilder.html" },
    { title: "Java SE 21 API: Character (Unicode character representations)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Character.html" }
  ],
  quick: [
    { type: "single", q: "value is a non-negative int holding the digits read so far. Which test says that value * 10 + digit would overflow, without overflowing itself?",
      options: [
        { t: "value > Integer.MAX_VALUE / 10 || (value == Integer.MAX_VALUE / 10 && digit > Integer.MAX_VALUE % 10)", ok: true, why: "Both comparisons use constants and value itself, and together they are true exactly when 10 · value + digit > 2 147 483 647." },
        { t: "value * 10 + digit > Integer.MAX_VALUE", ok: false, why: "The left side is computed in int and wraps first, so the test is never true." },
        { t: "value * 10 + digit < 0", ok: false, why: "It catches some overflows but not all: a product can wrap past the negative range back to a positive number, and the behaviour depends on how far it went." }
      ] },
    { type: "short", q: "How many elements does \"   \".trim().split(\"\\\\s+\") return? (Answer with a number.)",
      answers: ["1", "one"], why: "trim() leaves the empty string, and splitting a string with no match returns an array holding that string: one empty \"word\". Check for it before using the words." },
    { type: "single", q: "A string holds only the train emoji U+1F686. What does length() return?",
      options: [
        { t: "1", ok: false, why: "That is codePointCount: one code point." },
        { t: "2", ok: true, why: "The code point is above U+FFFF, so UTF-16 stores it as a surrogate pair of two chars, and length() counts chars." },
        { t: "4", ok: false, why: "That is its size in UTF-8 bytes, which Java strings do not use internally." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Convert text to a number by hand, with rules for spaces, signs and characters that end the number",
      "The value can exceed int or long: very long digit strings, or \"return the product as a string\"",
      "Words separated by one or more spaces that you must clean up, reverse or reorder",
      "The output is a new string assembled piece by piece (formatting, encoding, joining)"
    ],
    not: [
      "Not when the text nests (k[...], brackets) or operators have precedence: that needs a stack (lesson 9.4)",
      "Not when the question is about letter frequencies or anagrams: count with an array (lesson 9.2)",
      "Not for finding a pattern inside a long text: that is string matching (KMP, Z-function, rolling hashes in M26)"
    ]
  },
  idea: "Treat the string as an array of chars: scan it once in stages with an index you own, check every limit before you cross it, and build any output in one StringBuilder.",
  invariant: "// s[0..i) is consumed; value is the number formed by the digits read so far, 0 <= value <= Integer.MAX_VALUE (tested before value * 10 + digit)",
  correctness: `<p><b>The guard is exact.</b> Write <code>MAX = 10q + r</code> with q = 214 748 364 and r = 7, and let <code>v = 10 · value + digit</code> with 0 ≤ digit ≤ 9. If value ≥ q + 1, then v ≥ 10q + 10 &gt; MAX. If value ≤ q − 1, then v ≤ 10q − 10 + 9 &lt; MAX. If value = q, then v = 10q + digit, which is above MAX exactly when digit &gt; r. So the test <code>value &gt; q || (value == q &amp;&amp; digit &gt; r)</code> is true exactly when v &gt; MAX, and it only compares values that are already in range, so it cannot overflow.</p>
<p><b>The digit loop</b> (loop invariant). <i>Initialisation:</i> before the first digit, no digits have been read and value = 0. <i>Maintenance:</i> if the guard is false, value becomes v ≤ MAX, the value of one more digit. If it fires, the magnitude already exceeds MAX, and every further digit multiplies it by 10 and adds a non-negative number, so the true value is above MAX (plus sign) or at most −2³¹ (minus sign): returning MAX or MIN is exactly the clamp. <i>Termination:</i> the loop stops at the first non-digit or the end, so value is the exact magnitude, and <code>sign * value</code> lies in [−MAX, MAX], inside the <code>int</code> range. The stages before it are correct because each one consumes only the characters its rule allows and tests <code>i &lt; n</code> before every <code>charAt</code>.</p>
<p><b>Digit multiplication.</b> Index the buffer from the left, so place k has weight 10^(m + n − 1 − k). Digit <code>a[i]</code> has weight 10^(m − 1 − i) and <code>b[j]</code> has 10^(n − 1 − j); their product has weight 10^(m + n − 2 − i − j), which is place i + j + 1. Replacing <code>digits[k] = sum</code> by <code>sum % 10</code> and adding <code>sum / 10</code> to place k − 1 keeps the number the buffer represents unchanged, so after all pairs it equals a × b. Since a × b &lt; 10^m · 10^n, it fits in m + n digits, and no carry is lost off the left end.</p>`,
  cost: `<p><b>Staged scan:</b> i only moves forwards and each character is examined at most twice (once by a loop test, once in its body): O(n) time, O(1) extra space, no allocation. <code>charAt</code> is O(1) whether the string stores Latin-1 bytes or UTF-16 chars.</p>
<p><b>Splitting:</b> <code>split</code> scans once and allocates the array plus one <code>String</code> per part, O(n) time and O(n) memory, plus a <code>Pattern.compile</code> on every call unless the separator is one plain character or a backslash and one character that is not a letter or digit. <code>trim()</code> and <code>strip()</code> copy the inner part, O(n), or return the same string when there is nothing to remove. The hand-written <code>words</code> scan is O(n) with one substring per word.</p>
<p><b>Building:</b> n appends cost O(total length) amortised; <code>toString()</code> one more copy. n calls of <code>insert(0, …)</code> or <code>+=</code> cost O(total length²).</p>
<p><b>Multiplying:</b> m · n digit products with O(1) work each, O(mn) time, and an <code>int[m + n]</code> buffer plus the <code>StringBuilder</code>, O(m + n) space. For two 200-digit numbers that is 40 000 steps.</p>`,
  template: {
    file: "practice/templates/m09-l1.java",
    varies: `<p>What varies between problems: the <b>stages</b> and the characters each one accepts (only <code>' '</code> or any white space; one sign or none; a decimal point and an exponent for real numbers); what happens when the <b>guard</b> fires (clamp, reject, or keep the digits in an array instead); the <b>separator rule</b> when you split (one space, runs of spaces, commas with empty fields kept by the limit −1); and whether the output is built <b>forwards or from the back</b>.</p>`
  },
  trace: {
    widget: "array", engine: "atoi",
    input: { s: "  -2147483648x" },
    intro: `<p>The method of the lesson's first problem on a field holding the smallest <code>int</code> itself. Predict each step: where the space loop stops, what <code>sign</code> becomes, and for every digit whether it fits or whether the guard fires. Watch the last digit closely: the magnitude 2 147 483 648 does not fit in an <code>int</code>, so predict what the method returns, and compare it with the number written in the field.</p>`,
    second: { input: { s: "-0042 seats" }, columns: ["i", "sign", "digit", "result"],
      intro: `<p>Now fill the table for a second field without the visualiser: one row after each digit is added. In each row, <code>i</code> is the index of the next character to read. Notice what <code>result</code> holds while the sign is negative, then say what the method returns. Then check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete the staged scan with its overflow guard",
    code: "static int parseClamped(String s) {\n    int n = s.length(), i = 0;\n    while ([[1]] && s.charAt(i) == ' ') i++;\n    int sign = 1;\n    if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {\n        if (s.charAt(i) == '-') sign = -1;\n        i++;\n    }\n    int value = 0;\n    while (i < n && s.charAt(i) >= '0' && s.charAt(i) <= '9') {\n        int digit = [[2]];\n        if (value > Integer.MAX_VALUE / 10\n                || (value == Integer.MAX_VALUE / 10 && [[3]])) {\n            return [[4]];\n        }\n        value = value * 10 + digit;\n        i++;\n    }\n    return sign * value;\n}",
    blanks: [
      { answer: "i < n", options: ["i < n", "i <= n", "i < n - 1"], why: "Every stage must stop at the end of the string before calling charAt. i <= n reaches charAt(n) and throws StringIndexOutOfBoundsException on an all-space field; i < n - 1 never looks at the last character." },
      { answer: "s.charAt(i) - '0'", options: ["s.charAt(i) - '0'", "s.charAt(i)", "s.charAt(i) - 'a'"], why: "The digits '0' to '9' have consecutive codes 48 to 57, so subtracting '0' gives 0 to 9. The bare char would add 48 too much per digit; - 'a' is the letter offset." },
      { answer: "digit > Integer.MAX_VALUE % 10", options: ["digit > Integer.MAX_VALUE % 10", "digit >= Integer.MAX_VALUE % 10", "value * 10 + digit > Integer.MAX_VALUE"], why: "With value = 214748364 the digit 7 still fits (2147483647 is legal), so the test is strictly greater than 7. >= would clamp a valid MAX; the multiplication version wraps around before it compares and never fires." },
      { answer: "sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE", options: ["sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE", "Integer.MAX_VALUE", "sign * Integer.MAX_VALUE"], why: "The guard measures the magnitude, so the sign decides the end. Ignoring it clamps \"-9999999999\" to the maximum (P0008#w4); sign * MAX gives −2147483647, one above the true minimum." }
    ]
  },
  ladder: {
    warmup: ["P0013", "P0557"],
    core: ["P0008", "P0151", "P0043"],
    stretch: ["P0065", "P0068"],
    disguised: ["P0007"],
    deeper: [
      { title: "CSES 1069 Repetitions", url: "https://cses.fi/problemset/task/1069" },
      { title: "Codeforces 1B Spreadsheets (parse and convert two cell formats)", url: "https://codeforces.com/problemset/problem/1/B" }
    ]
  },
  bugs: [{ ref: "P0008#w1" }, { ref: "P0008#w2" }, { ref: "P0008#w3" }],
  whatIf: [
    { q: "What if the contract said to reject invalid input instead of clamping?", a: "Keep the stages and the guard, but return an empty OptionalInt (or throw) when no digit was read, when anything except the end follows the digits, or when the guard fires. That is Integer.parseInt's contract; use the library when it matches." },
    { q: "What if the number can have 10⁵ digits and you need it modulo 10⁹ + 7?", a: "No guard is needed: keep value in a long and set value = (value * 10 + digit) % MOD for each digit. value stays below MOD, so value * 10 + 9 is far below Long.MAX_VALUE." },
    { q: "What if words can be separated by any Unicode white space, including no-break spaces?", a: "split(\"\\\\s+\") matches only ASCII white space by default; add (?U) to the pattern. Character.isWhitespace is false for the no-break space, so a hand scan must test it explicitly (Whitespace.java records all three facts)." },
    { q: "What if the text arrives as a stream (a Reader) instead of one String?", a: "The staged scan needs only the current character, so it works on a stream with no extra memory. split and trim need the whole string in memory first." }
  ],
  contrast: {
    pattern: "stack",
    text: `<p><b>A staged scan or a stack?</b> A single left-to-right scan with a few variables handles flat text: one number, a list of words, fields separated by commas. When the text <i>nests</i> (<code>3[ab2[c]]</code>, parentheses) or operators have <i>precedence</i> (<code>2 + 3 * 4</code>), the scan has to remember unfinished work while it reads the inner part, and that memory is a stack (lesson 9.4, and the calculators of M11). The cue is in the grammar: brackets or precedence mean a stack; a fixed order of stages means a scan.</p>`
  }
};
