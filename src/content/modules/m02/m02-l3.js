// Lesson 2.3 · Arrays and strings in memory: primitive versus object arrays and their defaults,
// Arrays.fill, copyOf and shallow clone, 2-D arrays as arrays of arrays, String immutability,
// StringBuilder, toCharArray, why += in a loop is quadratic, and the cost of substring.
// Outputs recorded with Java 21.0.13; the timing was measured on the course build machine.
const ROWS3 = [0, 1, 2];

export default {
  id: "m02-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l1", "m01-l2"],

  simple: `<p>An array is a fixed row of slots that Java fills with zeros, <code>false</code> or <code>null</code> when you create it. A 2-D array is really a row of references to separate rows, so copying the outer array does not copy the rows. A <code>String</code> can never change: every "change" builds a new string, which is why adding characters to a string in a loop gets slower and slower. A <code>StringBuilder</code> is the changeable version you build text in.</p>`,

  analogy: {
    text: `<p>A 2-D array is a coach register in a binder: the binder's index page lists where each coach's seat sheet is filed. Photocopying only the index page gives you a second index that points at the same seat sheets, so a booking written on a sheet "through the copy" shows up in the original binder too. A <code>String</code> is a printed ticket: to change the name you print a new ticket, you never edit the old one.</p>`,
    limit: `<p>A photocopied index page at least looks like a copy; in Java, <code>clone()</code> and <code>=</code> on a 2-D array look like they copy everything, and nothing on the page reminds you that the rows are shared.</p>`
  },

  how: `<p><b>Primitive and object arrays.</b> <code>new int[n]</code> allocates one block holding n <code>int</code> values side by side: on HotSpot with its default settings that is a 16-byte header plus 4 bytes per element: the recorded run of <code>CopyCost.java</code> below measures 400 016 bytes for <code>new int[100000]</code>. <code>new Integer[n]</code> or <code>new String[n]</code> allocates a block of n <i>references</i>, and every element starts as <code>null</code>; the objects themselves live elsewhere on the heap. The defaults are fixed by the language:</p>
<table>
<thead><tr><th>Element type</th><th>Default</th><th>Trap</th></tr></thead>
<tbody>
<tr><td><code>int</code>, <code>long</code>, <code>short</code>, <code>byte</code></td><td><code>0</code></td><td>0 may be a real value: use a sentinel such as −1, or a separate <code>boolean[]</code>, when "not set yet" matters</td></tr>
<tr><td><code>double</code>, <code>float</code></td><td><code>0.0</code></td><td></td></tr>
<tr><td><code>boolean</code></td><td><code>false</code></td><td></td></tr>
<tr><td><code>char</code></td><td><code>'\\u0000'</code> (code 0)</td><td>prints as an invisible character</td></tr>
<tr><td>any object type</td><td><code>null</code></td><td><code>int x = boxed[0];</code> throws <code>NullPointerException</code></td></tr>
</tbody>
</table>
<p><b>Filling and copying.</b> <code>Arrays.fill(a, v)</code> writes v into every slot in O(n). <code>Arrays.copyOf(a, len)</code> returns a new array of length <code>len</code>, cut short or padded with defaults; <code>Arrays.copyOfRange(a, from, to)</code> copies <code>a[from..to)</code>, the end excluded; <code>a.clone()</code> copies a whole array. All of them copy the <i>elements</i>, so for an <code>int[]</code> the copy is independent, but for an array of references the copy holds the same references. That is a <i>shallow</i> copy.</p>
<p><b>2-D arrays are arrays of arrays.</b> <code>new int[3][2]</code> creates an outer array of 3 references and 3 separate rows of 2 <code>int</code>s each: 4 objects. <code>grid.length</code> is the number of rows and <code>grid[r].length</code> the length of row r; rows may have different lengths (a <i>jagged</i> array, such as coaches with different numbers of berths). Two consequences follow. <code>grid.clone()</code> copies only the outer array, so the copy and the original share every row; a real copy clones each row in a loop. And <code>Arrays.fill(grid, new int[2])</code> evaluates <code>new int[2]</code> <i>once</i> and stores that one reference in every slot, so every "row" is the same row.</p>
<p><b>Strings are immutable.</b> A <code>String</code> object never changes after it is built. Methods such as <code>toUpperCase</code>, <code>trim</code>, <code>replace</code> and <code>concat</code> return a <i>new</i> string, so <code>s.trim();</code> on its own line does nothing useful: write <code>s = s.trim();</code>. Immutability is what makes strings safe to share and to use as <code>HashMap</code> keys, and a string caches its hash code after the first <code>hashCode()</code> call. Compare contents with <code>equals</code>: <code>==</code> compares references, and two equal strings built at run time are different objects. Since Java 9 a string whose characters all fit in Latin-1 stores one byte per character (compact strings).</p>
<p><b><code>StringBuilder</code>.</b> A growable buffer of characters. <code>append</code> is amortised O(1): when the buffer is full it moves to one about twice as large (the JDK 21 source grows it to 2 × old + 2), the same doubling idea as <code>ArrayList</code> (lesson 2.4). <code>setCharAt</code>, <code>charAt</code> and <code>length</code> are O(1); <code>reverse</code> and <code>toString</code> are O(n); <code>insert(0, c)</code> and <code>deleteCharAt(i)</code> shift the characters after the position, O(n) each. <code>setLength(0)</code> empties it for reuse.</p>
<p><b>Why <code>+=</code> in a loop is quadratic.</b> <code>s += c</code> creates a new string and copies all of <code>s</code> into it, every time. Building n characters copies 1 + 2 + … + n = n(n + 1)/2 characters: O(n²). The recorded run of <code>CopyCost.java</code> measures it: 10 000 appends with <code>+=</code> allocated 50.4 MB, one <code>StringBuilder</code> 47.1 KB. Timed on the course build machine (Intel Xeon Platinum 8488C, 8 vCPUs, Linux, Java 21.0.13, 24 December 2026), <code>ConcatTiming.java</code> printed:</p>
<pre><code class="language-text">n =  10000   +=     15.4 ms   StringBuilder   0.23 ms
n =  20000   +=     52.7 ms   StringBuilder   0.44 ms
n =  40000   +=    136.7 ms   StringBuilder   0.91 ms
n =  80000   +=    377.0 ms   StringBuilder   0.55 ms
n = 160000   +=   1349.8 ms   StringBuilder   0.61 ms</code></pre>
<p>Each doubling of n multiplied the <code>+=</code> time by between 2.6 and 3.6, approaching the factor 4 that n² predicts, while the builder stayed under a millisecond. Five runs on that machine, which was shared with other jobs, gave the same shape: 1.35 to 1.46 s at n = 160 000. One <code>+</code> in a single expression, such as <code>"case " + t + ": " + total</code>, is fine: it is compiled into one concatenation.</p>
<p><b><code>toCharArray</code> and <code>substring</code> copy.</b> <code>s.toCharArray()</code> returns a new <code>char[]</code> (2 bytes per character: 200 016 bytes for 100 000 characters in the recorded run), and changing it leaves the string alone; <code>new String(chars)</code> copies back. Since Java 7 update 6, <code>s.substring(b, e)</code> copies the e − b characters into a new string (the JDK 21 source calls <code>Arrays.copyOfRange</code>): the recorded run shows 50 040 bytes for a 50 000-character substring and 48 bytes for a 5-character one. So <code>substring</code> costs O(e − b) time and memory, and <code>s.substring(i)</code> inside a loop over i is O(n²). Pass indices (<code>start</code>, <code>end</code>) instead, or use <code>s.startsWith(prefix, offset)</code> and <code>s.regionMatches</code>. <code>charAt</code> and <code>length</code> are O(1) and allocate nothing. This lesson's first problem works on a <code>char[]</code> in place, which is exactly the case where the caller sees your changes.</p>`,

  diagrams: [
    {
      id: "fill-rows", title: "Arrays.fill(rows, new int[2]) stores one row three times; new int[3][2] makes three rows",
      alt: "Left: an outer array of three slots, rows 0, 1 and 2, made by new int[3][] and Arrays.fill(rows, new int[2]). All three slots point to the same single row, which holds 5 and 0 after rows[0][0] = 5, so rows[1][0] and rows[2][0] are 5 as well. Right: new int[3][2] creates an outer array whose three slots point to three separate rows; after grid[0][0] = 5 only row 0 holds 5, and rows 1 and 2 hold 0 and 0.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="16" y="22">Arrays.fill(rows, new int[2])</text>
<text class="t t-b" x="340" y="22">new int[3][2]</text>
${ROWS3.map(r => `<rect class="c-box" x="20" y="${44 + r * 56}" width="64" height="36" rx="6"/><text class="t-s" x="52" y="${66 + r * 56}" text-anchor="middle">rows[${r}]</text><path class="ar" d="M 86 ${62 + r * 56} L 196 ${122 - (1 - r) * 8}"/>`).join("")}
<rect class="c-alt" x="200" y="104" width="44" height="36" rx="6"/><text class="t" x="222" y="127" text-anchor="middle">5</text>
<rect class="c-alt" x="248" y="104" width="44" height="36" rx="6"/><text class="t" x="270" y="127" text-anchor="middle">0</text>
<text class="t-s" x="200" y="160">one row, three names</text>
${ROWS3.map(r => `<rect class="c-box" x="344" y="${44 + r * 56}" width="64" height="36" rx="6"/><text class="t-s" x="376" y="${66 + r * 56}" text-anchor="middle">grid[${r}]</text><path class="ar" d="M 410 ${62 + r * 56} L 496 ${62 + r * 56}"/><rect class="${r === 0 ? "c-hl" : "c-box"}" x="500" y="${44 + r * 56}" width="44" height="36" rx="6"/><text class="t" x="522" y="${67 + r * 56}" text-anchor="middle">${r === 0 ? 5 : 0}</text><rect class="c-box" x="548" y="${44 + r * 56}" width="44" height="36" rx="6"/><text class="t" x="570" y="${67 + r * 56}" text-anchor="middle">0</text>`).join("")}
<text class="t-s" x="16" y="216">after rows[0][0] = 5 and grid[0][0] = 5</text>
</svg>`
    },
    {
      id: "concat-copies", title: "s += c copies the whole string every time; a StringBuilder writes one character",
      alt: "Left: four strings built by s += c, one per step: A, then AB, then ABC, then ABCD. Each is a new object, and building it copies all the characters before the new one, so the four steps copy 1, 2, 3 and 4 characters, 10 in all; n steps copy n times n plus 1 over 2 characters. Right: a StringBuilder holds one buffer with 16 slots, of which A, B, C and D are used and the rest are free; each append writes one character into the next free slot, and only when the buffer is full is it copied once into a buffer about twice as large.",
      svg: `<svg viewBox="0 0 640 220" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="16" y="22">s += c</text>
${[1, 2, 3, 4].map(k => `<text class="t-s" x="16" y="${54 + (k - 1) * 40}">step ${k}</text>` + Array.from({ length: k }, (_, j) => `<rect class="${j === k - 1 ? "c-hl" : "c-box"}" x="${70 + j * 34}" y="${36 + (k - 1) * 40}" width="30" height="28" rx="5"/><text class="t" x="${85 + j * 34}" y="${55 + (k - 1) * 40}" text-anchor="middle">${"ABCD"[j]}</text>`).join("") + `<text class="t-s" x="${76 + k * 34}" y="${54 + (k - 1) * 40}">copies ${k}</text>`).join("")}
<text class="t-s" x="16" y="206">1 + 2 + … + n = n(n + 1)/2 characters copied: O(n²)</text>
<text class="t t-b" x="360" y="22">StringBuilder</text>
${Array.from({ length: 8 }, (_, j) => `<rect class="${j < 4 ? "c-hl" : "c-mute"}" x="${360 + j * 32}" y="60" width="28" height="28" rx="5"/>${j < 4 ? `<text class="t" x="${374 + j * 32}" y="79" text-anchor="middle">${"ABCD"[j]}</text>` : ""}`).join("")}
<text class="t-s" x="360" y="110">one buffer (16 slots, 8 shown); append writes</text>
<text class="t-s" x="360" y="126">one character into the next free slot</text>
<text class="t-s" x="360" y="150">when full, it is copied once into a buffer</text>
<text class="t-s" x="360" y="166">about twice as large: amortised O(1) per append</text>
</svg>`
    }
  ],

  example: {
    title: "Seat maps, copies and strings, with the bytes each operation allocates",
    tabs: [
      { label: "ArrayBasics.java", file: "practice/examples/m02-l3/ArrayBasics.java",
        output: "int[]     [0, 0, 0]\nlong[]    [0, 0]\ndouble[]  [0.0, 0.0]\nboolean[] [false, false]\nchar[]    code 0 (the character \\u0000)\nString[]  [null, null]\nInteger[] [null, null]\nint first = waitlist[0] threw NullPointerException\nfilled    [2147483647, 2147483647, 2147483647, 2147483647]\nfill rows [[5, 0], [5, 0], [5, 0]], shared[0] == shared[2]: true\nnew [3][2] [[5, 0], [0, 0], [0, 0]]\ncopyOf 5  [120, 85, 240, 0, 0]\ncopyOf 2  [120, 85]\nrange 1-3 [85, 240]\nafter shallow edits: coach [[99, 2], [3, 4]], copy [[99, 2], [7, 7]]\nafter deep edit:     coach [[99, 2], [3, 4]], copy [[1, 2], [3, 4]]\njagged    [[0], [0, 0], [0, 0, 0]], rows 3, last row 3\nprintln(fares) starts with [I@, equals by value: true, == : false\n" },
      { label: "StringBasics.java", file: "practice/examples/m02-l3/StringBasics.java",
        output: "after city.toUpperCase():        pune\nafter city = city.toUpperCase(): PUNE\n\"PUNE\" == city: false, built == city: false, built.equals(city): true\nletters: TUNE, city: PUNE\nreverse:      TARUS\nsetCharAt:    tARUS\ninsert, append: [tARUS]\ndeleteCharAt: [ARUS] (length 6)\nsetLength(0): \"\"\nAhmedabad | Vadodara | charAt(9) = - | indexOf(\"Vad\") = 10\n" },
      { label: "CopyCost.java", file: "practice/examples/m02-l3/CopyCost.java",
        output: "new int[100000]:     400016 bytes\nsubstring(0, 50000): 50040 bytes\nsubstring(10, 15):   48 bytes\ntoCharArray():       200016 bytes\ncharAt(50000):       0 bytes\n10000 appends with +=:            50.4 MB\n10000 appends with StringBuilder: 47.1 KB\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name. In <b>ArrayBasics.java</b>, look at the two lines about <code>shallow</code>: writing <code>shallow[0][0] = 99</code> changed the original coach too, because row 0 is shared, while replacing <code>shallow[1]</code> with a new row did not. <b>StringBasics.java</b> shows that even the literal <code>"PUNE"</code> and a <code>city</code> holding <code>PUNE</code> are different objects when <code>city</code> was built at run time. <b>CopyCost.java</b> reads the JVM's per-thread allocation counter, a HotSpot monitoring call, around each operation; a 50 000-character substring costs 50 000 bytes of characters plus 40 bytes of headers, and <code>charAt</code> costs nothing.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>What does this print?</p><pre><code>int[][] seats = new int[2][];
Arrays.fill(seats, new int[3]);
seats[0][1] = 7;
System.out.println(seats[1][1]);</code></pre>`,
      answer: "7", accept: ["7"],
      explain: `<p><code>new int[3]</code> is evaluated once, and <code>Arrays.fill</code> stores that one reference in both slots, so <code>seats[0]</code> and <code>seats[1]</code> are the same row. The write through <code>seats[0]</code> is visible through <code>seats[1]</code>. If you wrote 0, you pictured two rows; <code>new int[2][3]</code>, or a loop with <code>seats[r] = new int[3]</code>, creates them.</p>` },
    { type: "predict",
      q: `<p>What does this print?</p><pre><code>String s = "pune";
s.toUpperCase();
s.concat("!");
s.replace('p', 'P');
System.out.println(s);</code></pre>`,
      answer: "pune", accept: ["pune"],
      explain: `<p>Each of the three calls builds and returns a new string, and the program throws each result away. <code>s</code> still refers to the original, which no method can change. To keep a result, assign it: <code>s = s.toUpperCase();</code>.</p>` },
    { type: "fixbug",
      q: `<p>This method should return a copy of a seat grid that can be changed without touching the original. After booking a seat in the copy, the original shows the booking too. Fix the line inside the loop.</p>`,
      code: "static int[][] copyGrid(int[][] grid) {\n    int[][] copy = new int[grid.length][];\n    for (int r = 0; r < grid.length; r++) copy[r] = grid[r];\n    return copy;\n}",
      answer: "copy[r] = grid[r].clone();",
      accept: ["copy[r] = grid[r].clone();", "grid[r].clone()", "copy[r] = Arrays.copyOf(grid[r], grid[r].length);", "Arrays.copyOf(grid[r], grid[r].length)"],
      explain: `<p><code>copy[r] = grid[r]</code> copies the reference to row r, so both grids share every row: a new outer array alone is still a shallow copy. Cloning each row gives the copy its own rows. In the recorded run, booking <code>[1][0]</code> in the buggy copy leaves the original as <code>[[0, 0], [1, 0]]</code>, and the fixed copy leaves it as <code>[[0, 0], [0, 0]]</code>.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m02-l3/PredictFill.java", run: true, output: "7\n" },
    { file: "practice/examples/m02-l3/PredictImmutable.java", run: true, output: "pune\n" },
    { file: "practice/examples/m02-l3/CopyGrid.java", run: true, output: "buggy: original [[0, 0], [1, 0]]\nfixed: original [[0, 0], [0, 0]]\n" },
    { file: "practice/examples/m02-l3/ConcatTiming.java", run: true }
  ],

  mistakes: [
    { mistake: `<p>Creating rows with <code>Arrays.fill(grid, new int[m])</code>, or an adjacency list with <code>Collections.nCopies(n, new ArrayList&lt;&gt;())</code>.</p>`,
      fix: `<p>Both store one object n times. Allocate each row or list in a loop (<code>grid[r] = new int[m]</code>, <code>adj.add(new ArrayList&lt;&gt;())</code>), or write <code>new int[n][m]</code>.</p>` },
    { mistake: `<p>Copying a 2-D array with <code>clone()</code>, <code>Arrays.copyOf</code> or <code>=</code> and then changing the copy.</p>`,
      fix: `<p>All three share the rows. Clone every row: <code>for (int r = 0; r &lt; n; r++) copy[r] = grid[r].clone();</code>.</p>` },
    { mistake: `<p>Calling a <code>String</code> method for its effect: <code>name.trim();</code>, <code>s.replace('a', 'b');</code>.</p>`,
      fix: `<p>Strings never change; the method returns a new string. Assign the result, and compare strings with <code>equals</code>, never <code>==</code>.</p>` },
    { mistake: `<p>Building an answer with <code>result += part</code> inside a loop over thousands of parts.</p>`,
      fix: `<p>That is O(n²) copying: 1.35 s for 160 000 characters on the course machine. Append to one <code>StringBuilder</code> and call <code>toString()</code> once.</p>` },
    { mistake: `<p>Reading an <code>Integer[]</code> or a <code>String[]</code> slot that was never assigned.</p>`,
      fix: `<p>Object arrays start full of <code>null</code>: unboxing throws <code>NullPointerException</code>, and so does calling a method. Use a primitive array when you can, or fill the array first.</p>` }
  ],

  production: `<p>Immutability is why strings are safe as map keys, safe to share between threads and safe to cache; the same reasoning is behind Java's immutable collections (<code>List.of</code>, <code>List.copyOf</code>) and behind defensive copies of arrays in getters, which <i>Effective Java</i> recommends so that callers cannot change an object's internal state. Quadratic string building is a real production problem in logging and report generation, and it is why logging libraries such as SLF4J take a template with <code>{}</code> placeholders: the message is built only if the log level is enabled. For SQL, never build statements by concatenating user input at all; use a <code>PreparedStatement</code> with parameters, which also prevents SQL injection. Memory layout matters at scale: a cache of a million <code>int</code>s costs 4 MB as an <code>int[]</code>, and lesson 2.4 shows it costs five times that as boxed <code>Integer</code>s.</p>`,

  deeper: `<p><b>Arrays are covariant.</b> A <code>String[]</code> is also an <code>Object[]</code>, so <code>Object[] a = new String[1]; a[0] = 1;</code> compiles and throws <code>ArrayStoreException</code> at run time (the recorded message is <code>java.lang.Integer</code>). Generic collections are not covariant, which is one reason the course prefers <code>List&lt;String&gt;</code> to arrays of objects.</p>
<p><b>The substring change.</b> Before Java 7 update 6, <code>substring</code> shared the original's character array and was O(1), but a tiny substring could keep a huge string alive. The JDK now copies, trading time for predictable memory. Code that slices strings in a loop should pass offsets instead.</p>
<p><b>Compact strings.</b> Since Java 9 (JEP 254) a <code>String</code> stores a <code>byte[]</code> plus a coder flag: one byte per character when every character fits in Latin-1, two otherwise. That is why <code>"x".repeat(100_000).substring(0, 50_000)</code> costs about 50 000 bytes while its <code>toCharArray()</code> costs twice as much per character.</p>
<p><b>Copying efficiently.</b> <code>System.arraycopy(src, srcPos, dst, dstPos, len)</code> is the primitive behind <code>copyOf</code> and <code>clone</code>; it is correct even when the source and destination ranges overlap in the same array, which <code>ArrayList.add(index, x)</code> relies on to shift elements right.</p>`,

  interview: {
    answer: `<p>"Strings in Java are immutable, so every concatenation builds a new string and copies the old characters. If I add one character at a time in a loop, the copies add up to 1 + 2 + … + n, which is O(n²), so I build the answer in a StringBuilder, where append is amortised O(1), and call toString once at the end. The same care applies to substring: it copies its characters, so I pass indices instead of slicing in a loop. And when I copy a 2-D array I clone each row, because clone on the outer array shares the rows."</p>`,
    followups: [
      { q: "Is s = s + x always slow?", a: "No. One expression with several + operators is compiled into a single concatenation, so it is O(total length). The problem is repeating it in a loop, where each iteration copies everything built so far." },
      { q: "What does int[][] copy = grid.clone() copy?", a: "Only the outer array of row references. copy[r] and grid[r] are the same row objects, so writing copy[r][c] changes grid too; cloning each row gives a deep copy for an int[][]." }
    ]
  },

  recall: {
    line: "Arrays start at 0, false or null; clone and copyOf are shallow, so 2-D copies clone each row; Strings never change, so build text in a StringBuilder; substring and toCharArray copy.",
    cards: [
      { front: "What does Arrays.fill(grid, new int[3]) do to an int[][] grid?", back: "It stores one and the same new int[3] in every slot, so every row is the same row. Allocate rows in a loop or use new int[n][3]." },
      { front: "Why is s += c in a loop O(n²), and what is the fix?", back: "Each += builds a new String and copies all previous characters: 1 + 2 + … + n. Append to one StringBuilder (amortised O(1)) and call toString once." },
      { front: "What does grid.clone() copy for an int[][]?", back: "Only the outer array of row references; the rows are shared. Clone each row for an independent copy." },
      { front: "What does s.substring(b, e) cost in Java 21?", back: "O(e − b) time and memory: it copies the characters into a new String (since Java 7 update 6). charAt and length are O(1)." }
    ]
  },

  references: [
    { title: "Java Language Specification, Java SE 21: Chapter 10, Arrays", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-10.html" },
    { title: "Java SE 21 API: java.util.Arrays (fill, copyOf, copyOfRange, deepToString)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html" },
    { title: "Java SE 21 API: java.lang.StringBuilder", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/StringBuilder.html" }
  ],

  quick: [
    { type: "single", q: "What is the initial value of each element of new Integer[5]?",
      options: [
        { t: "0", ok: false, why: "That is the default for int[]. Integer is an object type, so its array holds references." },
        { t: "null", ok: true, why: "Every element of an object array starts as null; unboxing one with int x = a[0] throws NullPointerException." },
        { t: "Integer.valueOf(0), a shared cached object", ok: false, why: "No objects are created when the array is allocated; the slots hold no references at all." }
      ] },
    { type: "single", q: "You build a 200 000-character answer one character at a time. Which approach is linear in the length?",
      options: [
        { t: "String result = \"\"; result += c; in the loop", ok: false, why: "Each += copies the whole string so far, O(n²) in total: 1.35 s for 160 000 characters on the course machine." },
        { t: "One StringBuilder: sb.append(c) in the loop, sb.toString() once", ok: true, why: "append is amortised O(1) because the buffer roughly doubles when full, and toString copies once." },
        { t: "result = result.concat(String.valueOf(c)) in the loop", ok: false, why: "concat also returns a new string with a full copy, so it is as quadratic as +=." }
      ] },
    { type: "short", q: "int[][] a = {{1, 2}, {3, 4}}; int[][] b = a.clone(); b[0][0] = 9; What is a[0][0] now?",
      answers: ["9"], why: "clone copies only the outer array, so b[0] and a[0] are the same row and the write through b is seen through a. The recorded ArrayBasics run shows the same effect with 99." }
  ]
};
