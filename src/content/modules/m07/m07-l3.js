// Lesson 7.3 · Linear-time sorts. Outputs come from practice/examples/m07-l3/*.java (checked by
// tools/run-examples.mjs); the timings are a recorded benchmark with JDK 21.0.13 on the course
// build machine; the counting-sort thresholds of Arrays.sort come from the JDK 21 source of
// java/util/DualPivotQuicksort.java.
const cell = (x, y, w, text, cls) => `<rect class="${cls || "c-box"}" x="${x}" y="${y}" width="${w}" height="32" rx="5"/><text class="t" x="${x + w / 2}" y="${y + 21}" text-anchor="middle">${text}</text>`;
const strip = (name, y, items, x0, w, cls, idx) => `<text class="t-s" x="8" y="${y + 21}">${name}</text>${items.map((v, i) => cell(x0 + i * (w + 4), y, w, v, typeof cls === "function" ? cls(i) : cls) + (idx ? `<text class="t-s" x="${x0 + i * (w + 4) + w / 2}" y="${y + 46}" text-anchor="middle">${i}</text>` : "")).join("")}`;
const radixCol = (x, title, nums, digit) => `<text class="t-s" x="${x}" y="26" text-anchor="middle">${title}</text>` + nums.map((v, r) => `<text class="t t-m" x="${x}" y="${54 + r * 26}" text-anchor="middle">${String(v).split("").map((ch, i) => (digit && i === 3 - digit ? `<tspan class="t-b t-accent">${ch}</tspan>` : ch)).join("")}</text>`).join("");

export default {
  id: "m07-l3",
  minutes: 60,
  label: "High priority",
  prereqs: ["m07-l1", "m05-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>If the things you sort have small whole-number keys, such as ages, coach numbers or letters, you do not need to compare them at all. Count how many times each key occurs, work out where each key's block starts, and drop every item straight into its block. That takes time proportional to the number of items plus the number of possible keys, which can beat every comparison sort. Radix sort stretches the idea to big numbers by sorting one digit at a time.</p>`,
  analogy: {
    text: `<p>A railway mail sorting office has pigeonholes numbered 0 to 9. The sorter never compares two letters: each letter goes straight into the hole for the last digit of its PIN code, and emptying the holes in order from 0 to 9 gives the letters ordered by that digit. Do it again for the next digit, keeping each hole's letters in the order they arrived, and after six passes the letters are in full PIN-code order.</p>`,
    limit: `<p>Ten pigeonholes work because a digit has only ten values; one hole per full six-digit PIN code would need a million holes, which is exactly why radix sort works digit by digit and why counting sort only pays off when the range of keys is small.</p>`
  },
  how: `<p><b>Counting sort.</b> Suppose every key is an integer in <code>[0, k]</code>. Three passes sort the items. First, count: <code>count[v]</code> becomes the number of items with key v. Second, take running sums: now <code>count[v]</code> is the number of items with key at most v, which is one past the last slot that key v will occupy in the output. Third, walk the input from the right and put each item at <code>out[--count[key]]</code>. Items with the same key fill their block from its right end in reverse input order, so they end up in input order: the sort is stable. It costs O(n + k) time and O(n + k) space, and it never compares two items. When you need only the sorted values, not records, skip the positions: walk v from 0 to k and write v out <code>count[v]</code> times.</p>
<p><b>Why this beats n log n.</b> The lower bound of lesson 7.1 counts comparisons. Counting sort makes none: it uses the key as an array index, which is more information than a yes-or-no comparison gives. The bound simply does not apply.</p>
<p><b>When the range makes O(n) possible.</b> Counting sort is linear when k is O(n) or a few million at most: ages (0 to 120), letters (26), digits, coach numbers, scores up to 100, and every frequency, because a count is always between 1 and n (the buckets of top-k in lesson 7.4). Two tricks shrink a large range. Shift by the minimum, so that keys from −500 to 500 use 1 001 counters. Cap the key when every value above some threshold behaves the same for the question asked; then the threshold, not the largest value, sets the range. Counting sort is the wrong tool when k is far larger than n: keys up to 10⁹ need 10⁹ + 1 counters, 4 GB of <code>int</code>s, to sort perhaps only 10⁵ items.</p>
<p><b>Radix sort.</b> Write each key in base b and sort by one digit at a time, least significant first, with a stable counting sort per digit (LSD radix sort). After the pass for digit d the array is sorted by its last d digits, because stability keeps the earlier passes' order among keys with the same digit d. For 32-bit ints, base 256 needs four passes of 256 counters each: O(4 · (n + 256)), linear in n. Negative ints have the top bit set, so they look huge as unsigned numbers; XOR with <code>Integer.MIN_VALUE</code> flips that bit and turns signed order into unsigned order. Recorded with JDK 21 on 10⁶ random ints, this radix sort took about 11 ms against about 74 ms for <code>Arrays.sort</code>.</p>
<p><b>Bucket sort.</b> Split the range <code>[min, max]</code> into m equal buckets, drop each value into its bucket, sort each bucket (insertion sort is fine for small buckets) and concatenate. If the values are spread evenly, each bucket holds O(1) values on average and the expected time is O(n); if they cluster, one bucket gets everything and the cost falls back to the bucket's sort. Buckets are also a counting tool: by the pigeonhole principle, n values in <code>[min, max]</code> always leave some gap between neighbours of at least <code>(max − min)/(n − 1)</code>, so buckets narrower than that can never hide the largest gap inside them. LeetCode 164 builds on exactly that fact.</p>
<p><b>Inside Java.</b> The JDK 21 source of <code>Arrays.sort</code> already counts when the range is small compared with the array: a <code>byte[]</code> longer than 64 elements (256 possible values) and a <code>char[]</code> or <code>short[]</code> longer than 1750 elements (65 536 possible values) are counting-sorted instead of quicksorted.</p>`,
  diagrams: [
    {
      id: "counting-passes", title: "Counting sort: count, turn counts into end positions, place from the right",
      alt: "Five items with keys and labels: 2a, 0b, 2c, 1d, 0e. The count array is 2, 1, 2 for keys 0, 1 and 2. After running sums it becomes 2, 3, 5: two keys are at most 0, three at most 1, five at most 2. Reading the items from the right and putting each at out[--count[key]] gives 0b, 0e, 1d, 2a, 2c: sorted by key, and items with equal keys keep their input order.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${strip("items", 10, ["2a", "0b", "2c", "1d", "0e"], 110, 60, "c-box", true)}
${strip("count", 84, ["2", "1", "2"], 110, 60, "c-dots", true)}
<text class="t-s" x="310" y="105">count[v] = how many keys equal v</text>
${strip("ends", 150, ["2", "3", "5"], 110, 60, "c-hatch", true)}
<text class="t-s" x="310" y="171">running sums: how many keys are &lt;= v</text>
${strip("out", 222, ["0b", "0e", "1d", "2a", "2c"], 110, 60, i => (i < 2 ? "c-hl" : i === 2 ? "c-mute" : "c-alt"), true)}
<text class="t-s" x="8" y="294">Read the items from the right: out[--count[key]] = item. Equal keys (0b, 0e and 2a, 2c) keep their order.</text>
</svg>`
    },
    {
      id: "radix-passes", title: "LSD radix sort: one stable pass per digit, ones first",
      alt: "Seven three-digit train codes 329, 457, 657, 839, 436, 720, 355. After a stable pass on the ones digit they read 720, 355, 436, 457, 657, 329, 839. After a stable pass on the tens digit: 720, 329, 436, 839, 355, 457, 657. After the pass on the hundreds digit: 329, 355, 436, 457, 657, 720, 839, which is sorted. In each column the digit used by that pass is highlighted.",
      svg: `<svg viewBox="0 0 640 240" xmlns="http://www.w3.org/2000/svg">
${radixCol(80, "input", [329, 457, 657, 839, 436, 720, 355], 0)}
${radixCol(240, "after the ones", [720, 355, 436, 457, 657, 329, 839], 1)}
${radixCol(400, "after the tens", [720, 329, 436, 839, 355, 457, 657], 2)}
${radixCol(560, "after the hundreds", [329, 355, 436, 457, 657, 720, 839], 3)}
<path class="ar-muted" d="M 120 120 L 196 120"/><path class="ar-muted" d="M 280 120 L 356 120"/><path class="ar-muted" d="M 440 120 L 512 120"/>
<text class="t-s" x="8" y="234">The highlighted digit is the one each pass sorted by; within equal digits, the previous order is kept.</text>
</svg>`
    }
  ],
  example: {
    title: "Counting sort of passengers, and radix sort of train codes and of any int",
    tabs: [
      { label: "CoachSort.java", file: "practice/examples/m07-l3/CoachSort.java",
        output: "counts:        [1, 2, 0, 3, 0, 1]\nend positions: [1, 3, 3, 6, 6, 7]\nby coach:      [Kabir/0, Ravi/1, Neha/1, Asha/3, Meera/3, Divya/3, Imran/5]\n" },
      { label: "RadixDemo.java", file: "practice/examples/m07-l3/RadixDemo.java",
        output: "codes:         [329, 457, 657, 839, 436, 720, 355]\nafter digit 1: [720, 355, 436, 457, 657, 329, 839]\nafter digit 2: [720, 329, 436, 839, 355, 457, 657]\nafter digit 3: [329, 355, 436, 457, 657, 720, 839]\nbase 256:      [-2147483648, -3, -3, 0, 5, 12, 2147483647]\n10^6 random ints equal Arrays.sort: true\n" }
    ],
    note: `<p>Run them with <code>java --source 21 CoachSort.java</code> and <code>java --source 21 RadixDemo.java</code>. In <code>CoachSort</code>, the end positions say that coach 3's passengers fill slots 3, 4 and 5 (up to, not including, 6), and Asha, Meera and Divya appear there in booking order. <code>RadixDemo</code> prints every base-10 pass, then sorts ints that include both extremes and a duplicate with the base-256 version, and checks a million random ints against <code>Arrays.sort</code>.</p>`
  },
  extraFiles: [
    { file: "practice/examples/m07-l3/LinearPitfalls.java", run: true,
      output: "prefix counts of [3, 1, 3, 0, 1, 3]: [1, 3, 3, 6]\nplaced from the right: [1b, 1d, 2a, 2c]\nplaced from the left:  [1d, 1b, 2c, 2a]\nradix without the flip: [0, 5, 12, -3, -1]\nradix with the flip:    [-3, -1, 0, 5, 12]\n" }
  ],
  tryIt: [
    { type: "predict", q: `<p>Counting sort runs on the keys <code>[3, 1, 3, 0, 1, 3]</code> with <code>max = 3</code>. What does the <code>count</code> array hold after the running-sum pass?</p>`,
      answer: "[1, 3, 3, 6]", accept: ["[1, 3, 3, 6]", "[1,3,3,6]", "1 3 3 6", "1, 3, 3, 6"],
      explain: `<p>The counts are 1 zero, 2 ones, no twos and 3 threes: <code>[1, 2, 0, 3]</code>. Running sums give <code>[1, 3, 3, 6]</code>: one key is at most 0, three are at most 1 and at most 2, and six are at most 3. So the threes will fill slots 3, 4 and 5. <code>practice/examples/m07-l3/LinearPitfalls.java</code> prints the same array.</p>` },
    { type: "choose", q: `<p>Which of these Rail Saathi inputs can counting sort handle in O(n) time with a small array of counters?</p>`,
      options: [
        { t: "10⁵ passenger ages, each from 0 to 120", ok: true, why: "121 counters: O(n + 121) time, and a few hundred bytes of counters." },
        { t: "10⁵ PNR numbers of 10 digits", ok: false, why: "The range is 10¹⁰, far beyond any counter array. Radix sort (digit by digit) or a comparison sort fits." },
        { t: "10⁵ station names", ok: false, why: "Strings have no small integer key to index by; use a comparison sort, or MSD radix sort by character." },
        { t: "10⁵ fares in paise, up to 10⁹", ok: false, why: "10⁹ + 1 counters would need 4 GB. Radix sort with four 8-bit passes handles it in linear time." }
      ] },
    { type: "fixbug", q: `<p>This placement loop of a counting sort (after the running sums) sorts the keys correctly, but radix sort built on it gives wrong results, because equal keys come out in reverse input order. Fix the loop header.</p>`,
      code: "for (int i = 0; i < n; i++) {\n    out[--count[keys[i]]] = items[i];\n}",
      answer: "for (int i = n - 1; i >= 0; i--) {",
      accept: ["for (int i = n - 1; i >= 0; i--)", "for (int i = n-1; i >= 0; i--)", "iterate from the right", "loop from n - 1 down to 0"],
      explain: `<p>After the running sums, <code>count[v]</code> points one past the end of key v's block, and <code>--count[v]</code> fills the block from the right. Reading the input from the left puts the first item with key v in the block's last slot, so equal keys come out reversed: <code>practice/examples/m07-l3/LinearPitfalls.java</code> prints <code>[1d, 1b, 2c, 2a]</code> instead of <code>[1b, 1d, 2a, 2c]</code>. Radix sort needs every pass to be stable, so reversing ties in one pass scrambles the order of the passes before it. (Alternatively, keep the left-to-right loop and turn the counts into start positions instead, as <code>RadixDemo</code> does.)</p>` }
  ],
  mistakes: [
    { mistake: `<p>Allocating <code>new int[max]</code> for keys in <code>[0, max]</code>.</p>`,
      fix: `<p>The largest key needs index <code>max</code>, so the array needs <code>max + 1</code> slots. The same off-by-one hits buckets indexed by frequency: counts run from 1 to n, so the bucket list needs n + 1 entries.</p>` },
    { mistake: `<p>Indexing the counters with keys that can be negative.</p>`,
      fix: `<p><code>count[-3]</code> throws <code>ArrayIndexOutOfBoundsException</code>. Shift every key by the minimum, <code>count[x - min]</code>, with <code>max - min + 1</code> counters, and add <code>min</code> back when you write values out.</p>` },
    { mistake: `<p>Using counting sort because "it is O(n)" when the values are large.</p>`,
      fix: `<p>O(n + k) is linear only when k is small. Keys up to 10⁹ need 10⁹ + 1 counters, 4 GB of <code>int</code>s, whatever n is. Check the value range in the constraints first; for large fixed-width integers use radix sort, otherwise a comparison sort.</p>` },
    { mistake: `<p>Radix-sorting signed ints by their raw bytes.</p>`,
      fix: `<p>A negative int has its top bit set, so as an unsigned number it is larger than every positive int, and the negatives come out last: <code>[0, 5, 12, -3, -1]</code> in <code>practice/examples/m07-l3/LinearPitfalls.java</code>. XOR each key with <code>Integer.MIN_VALUE</code> (flip the sign bit) when extracting digits, and use <code>&gt;&gt;&gt;</code> so the shift does not copy the sign.</p>` },
    { mistake: `<p>Counting with a <code>HashMap&lt;Integer, Integer&gt;</code> when the keys are small and dense.</p>`,
      fix: `<p>The map works, but each entry is a boxed key, a boxed value and a node object, and each update hashes. For letters, ages or values up to about 10⁶, an <code>int[]</code> indexed by the key is smaller and much faster. Keep the map for sparse or huge keys such as PNRs.</p>` }
  ],
  production: `<p>Counting and radix sorts run wherever keys are small fixed-width integers and throughput matters. The JDK itself counting-sorts large <code>byte[]</code>, <code>char[]</code> and <code>short[]</code> arrays. GPU libraries such as NVIDIA's CUB (<code>DeviceRadixSort</code>) sort integer and floating-point keys with radix sort, because its passes are regular memory sweeps that parallelise well. Building a suffix array, the index behind fast substring search in text tools and genome aligners, typically uses radix passes over rank pairs (prefix doubling, M26). At cluster scale, distributed sorts are bucket sorts: Hadoop's TeraSort example samples the keys to choose split points, sends each key range to one reduce task and sorts the ranges separately, so that the outputs read in order form the sorted whole. Everyday counting is the same idea in miniature: histograms of fares or delays, leaderboards grouped by score, and "how many trains run at each hour" reports are counting arrays. The trade-off is memory against time: an array of counters is the fastest structure there is, but only while the key range is small enough to allocate.</p>`,
  deeper: `<p><b>Why LSD radix sort is correct</b> (induction on the number of passes). After the pass on digit 1, keys are ordered by their last digit. Suppose that after d passes they are ordered by their last d digits. The pass on digit d + 1 orders keys with different digits d + 1 correctly, and keeps keys with equal digit d + 1 in their current order, which by the assumption is the order of their last d digits. So after d + 1 passes the keys are ordered by their last d + 1 digits.</p>
<p><b>Choosing the base.</b> Base 2⁸ needs 4 passes for an <code>int</code> and 8 for a <code>long</code>, with 256 counters that stay in the fastest cache. Base 2¹⁶ halves the passes but needs 65 536 counters per pass, which pays off only for very large arrays. Fewer than a few hundred values are better left to insertion sort or <code>Arrays.sort</code>: the counter work per pass is fixed.</p>
<p><b>MSD radix sort for strings.</b> Sort by the first character into up to 256 buckets, then sort each bucket recursively by the next character, finishing small buckets with insertion sort. It examines only the characters needed to tell keys apart, and it is the basis of fast string sorts (Sedgewick and Wayne, section 5.1).</p>
<p><b>Bucket sort's expected time.</b> With n values drawn independently and uniformly from a range and n buckets, a bucket's size B has E[B²] = 2 − 1/n, so insertion sorts over all buckets cost O(n) expected in total. The guarantee is only as good as the uniformity: data that clusters into one bucket falls back to the cost of the inner sort.</p>
<p><b>Coordinate compression.</b> When values are huge but there are few distinct ones, sort the distinct values once and replace each value by its rank. The ranks lie in <code>[0, n)</code>, so later counting arrays, Fenwick trees (M24) or buckets can be indexed by them.</p>`,
  interview: {
    answer: `<p>"Before reaching for a comparison sort I look at the value range. Here the keys are bounded by n, so I can count instead of compare. I make an int array of counters, one per possible key, count every key, then take running sums so each counter says how many keys are at most that value, which is one past the end of that key's block in the output. Then I walk the input from the right and place each item at minus-minus count of its key, which keeps equal keys in their original order, so the sort is stable. That's O(n plus k) time and space with no comparisons, so the n log n lower bound doesn't apply. If the keys were up to ten to the nine I wouldn't allocate a billion counters; I'd use radix sort, four stable counting passes on bytes with the sign bit flipped, or just Arrays.sort. And when the keys are frequencies, they're between 1 and n, so the same idea gives buckets for top-k in linear time."</p>`,
    followups: [
      { q: "Why must every pass of radix sort be stable?", a: "Each pass sorts by one digit only. Stability keeps keys with the same digit in the order the earlier passes produced, which is the order of their lower digits. Reverse the ties in one pass and that information is lost." },
      { q: "When is radix sort slower than Arrays.sort?", a: "For small arrays, where the fixed counter work of each pass dominates; for long keys that need many passes; and for objects, where each pass moves references and loses locality. For a million plain ints, the recorded base-256 version was about seven times faster." }
    ]
  },
  recall: {
    line: "Small integer keys: count, running sums give end positions, place from the right with out[--count[k]]; O(n + k), stable, no comparisons. Radix: one stable pass per digit, least significant first. Range too big: radix or a comparison sort.",
    cards: [
      { front: "Which statement cue points to counting sort or buckets instead of a comparison sort?", back: "Keys are small integers (ages, letters, digits, values up to about 10^6) or frequencies, which always lie between 1 and n." },
      { front: "What does count[v] mean after the running-sum pass of counting sort?", back: "The number of keys <= v, which is one past the last output slot of key v. Placing from the right with out[--count[key]] keeps the sort stable." },
      { front: "Cost of counting sort, and when it is the wrong tool?", back: "O(n + k) time and O(n + k) space for keys in [0, k]. Wrong when k is far larger than n: keys up to 10^9 need 4 GB of counters." },
      { front: "Invariant of LSD radix sort?", back: "After the pass on digit d, the keys are sorted by their last d digits. It holds only because every pass is stable." },
      { front: "Java pitfall when radix-sorting signed ints?", back: "Negative ints have the top bit set and sort last. XOR with Integer.MIN_VALUE before extracting bytes, and shift with >>>." }
    ]
  },
  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): 5.1 String sorts (key-indexed counting, LSD and MSD radix sort)", url: "https://algs4.cs.princeton.edu/51radix/" },
    { title: "Java SE 21 API: Arrays.sort(char[])", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#sort(char%5B%5D)" }
  ],
  quick: [
    { type: "single", q: "Counting sort of n items whose keys lie in [0, k]: what does it cost?",
      options: [
        { t: "O(n + k) time and O(n + k) extra space", ok: true, why: "One pass to count, k additions for the running sums, one pass to place; counters plus the output array." },
        { t: "O(n log n) time", ok: false, why: "That is the bound for sorts that compare; counting sort makes no comparisons." },
        { t: "O(n) time and O(1) space whatever k is", ok: false, why: "It needs k + 1 counters, and the k work matters when k is large." }
      ] },
    { type: "short", q: "How many counting passes does a base-256 LSD radix sort need for 32-bit ints? (a number)",
      answers: ["4", "four"], why: "32 bits in 8-bit digits is 4 digits, so 4 stable passes, each with 256 counters." },
    { type: "single", q: "Which constraint makes counting sort a poor choice?",
      options: [
        { t: "n = 1000 values, each up to 10^9", ok: true, why: "10^9 + 1 counters for only 1000 items: sort by comparison or radix instead." },
        { t: "n = 10^6 values, each from 0 to 100", ok: false, why: "101 counters for a million items: the ideal case." },
        { t: "n = 10^5 lower-case words, sorted by first letter only", ok: false, why: "26 keys: a stable counting sort by first letter is linear." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Keys are small integers stated in the constraints: 0 ≤ x ≤ 100, letters a–z, digits, ages, coach or platform numbers",
      "The problem works with counts or frequencies, which always lie between 1 and n (h-index, top k by frequency)",
      "The problem demands O(n) time, or n is so large that n log n is tight (LeetCode 164 asks for linear time)",
      "Everything above some threshold behaves the same for the question asked, so the key can be capped"
    ],
    not: [
      "Not when the key range is far larger than n and the keys are not fixed-width integers: use a comparison sort",
      "Not for objects ordered by a comparator with no small integer key: lesson 7.2",
      "Not when you only need the k-th value: quickselect (lesson 7.4)"
    ]
  },
  idea: "When keys are small integers, use each key as an array index: count, turn the counts into positions, and place every item directly, without comparing any two.",
  invariant: "// after the running sums: count[v] = number of keys <= v = one past the last free slot for key v\n// placing from the right: key v's block fills from its end, so equal keys keep input order",
  correctness: `<p><b>Counting sort.</b> After the first pass <code>count[v]</code> is the number of keys equal to v. After the running sums it is the number of keys at most v, so in the sorted output the keys equal to v must occupy exactly the slots from (keys &lt; v) up to, but not including, (keys ≤ v). <i>Invariant of the placement loop:</i> for every v, <code>count[v]</code> is one past the last free slot of key v's block, and the items placed so far are the rightmost input items, sitting at the right end of their blocks in input order. <i>Initialisation:</i> nothing is placed and <code>count[v]</code> is one past the end of v's block. <i>Maintenance:</i> the next item, scanning leftwards, has key x and goes to <code>--count[x]</code>, the last free slot of x's block, which is just left of every later item with key x, so input order is kept. <i>Termination:</i> after n placements every block is full; blocks appear in key order, so the output is sorted, and stable.</p>
<p><b>Radix sort</b> is correct by induction on the passes (see Go deeper): stability carries the order of the lower digits through each pass. The sign-bit flip is correct because <code>x ^ Integer.MIN_VALUE</code> adds 2³¹ modulo 2³², which maps <code>[−2³¹, 2³¹)</code> onto <code>[0, 2³²)</code> in the same order.</p>
<p><b>Bucket sort.</b> The buckets cover consecutive, disjoint ranges in increasing order, so every value in an earlier bucket is smaller than every value in a later one; sorting each bucket and concatenating gives a sorted array.</p>`,
  cost: `<p><b>Counting sort.</b> n increments, k running-sum additions and n placements: O(n + k) time. Space: k + 1 counters (4(k + 1) bytes as <code>int</code>s) and an output array of n items. It is O(n) whenever k is O(n). Recorded with JDK 21: 10⁶ values below 1000 were counting-sorted in about 0.6 ms, against about 38 ms for <code>Arrays.sort</code> on the same array.</p>
<p><b>Radix sort, base 256, 32-bit keys.</b> Four passes, each with n reads, 257 counters, a running sum over them and n writes: O(4(n + 256)) = O(n), plus one extra array of n ints. Recorded: 10⁶ random ints in about 11 ms (<code>Arrays.sort</code>: about 74 ms), 10⁷ in about 110 ms (about 900 ms).</p>
<p><b>Bucket sort.</b> O(n + m) to distribute into m buckets, plus the inner sorts: O(n) expected for evenly spread values with m = n, up to the inner sort's worst case when they cluster.</p>
<p><b>Java costs.</b> An <code>int[]</code> of counters is one contiguous block with no boxing. Bucket lists (<code>List&lt;List&lt;Integer&gt;&gt;</code>) cost one <code>ArrayList</code> per bucket plus boxed values: fine for n + 1 buckets of frequencies, wasteful for millions of buckets. A <code>HashMap</code> update is O(1) expected but hashes and allocates an entry per new key.</p>`,
  template: {
    file: "practice/templates/m07-l3.java",
    varies: `<p>What varies between problems: the <b>key</b> (the value, the value minus the minimum, one digit, a capped value, a frequency); whether you need the <b>items placed</b> (records, stability) or only a <b>scan of the counts</b> from high to low; the <b>range</b> that sizes the array; and for radix sort the <b>base</b> and the number of passes.</p>`
  },
  trace: {
    widget: "sorting", engine: "counting",
    input: { nums: [3, 1, 4, 1, 5, 2, 0, 3] },
    intro: `<p>Counting sort of small values with prefix counts. Predict each counter as the values are counted, then each running sum, then the index of <code>out</code> that each value lands in as the input is read from the right. Notice that no two values are ever compared.</p>`,
    second: { input: { nums: [3, 1, 3, 2] }, columns: ["i", "x", "count", "out"],
      intro: `<p>Now trace only the placement phase for a second input, without the visualiser: one row per value placed, reading from the right. Write the whole <code>count</code> and <code>out</code> arrays after each placement, with 0 for a slot of <code>out</code> that is still empty.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete the stable counting sort",
    code: "static int[] countingSort(int[] nums, int max) {\n    int[] count = new int[[[1]]];\n    for (int x : nums) count[x]++;\n    for (int v = 1; v <= max; v++) count[v] += [[2]];\n    int[] out = new int[nums.length];\n    for ([[3]]) {\n        int pos = [[4]];\n        out[pos] = nums[i];\n    }\n    return out;\n}",
    blanks: [
      { answer: "max + 1", options: ["max + 1", "max", "nums.length"], why: "Keys run from 0 to max, so index max must exist: max + 1 counters. With max the largest key throws ArrayIndexOutOfBoundsException; nums.length has nothing to do with the key range." },
      { answer: "count[v - 1]", options: ["count[v - 1]", "count[v]", "1"], why: "The running sum adds the total of all smaller keys. Adding count[v] doubles the count; adding 1 counts keys, not items." },
      { answer: "int i = nums.length - 1; i >= 0; i--", options: ["int i = nums.length - 1; i >= 0; i--", "int i = 0; i < nums.length; i++", "int i = nums.length; i >= 0; i--"], why: "Placing from the right fills each block from its end in reverse input order, which keeps equal keys in input order. From the left, equal keys come out reversed; starting at nums.length reads past the end." },
      { answer: "--count[nums[i]]", options: ["--count[nums[i]]", "count[nums[i]]--", "count[nums[i]]"], why: "count[x] is one past the last free slot, so decrement first, then use it. The post-decrement uses the slot one past the block (out of bounds for the largest key), and without a decrement every equal key overwrites the same slot." }
    ]
  },
  ladder: {
    warmup: ["P0242"],
    core: ["P0274", "P0451"],
    stretch: ["P0164"],
    disguised: ["P0347"],
    deeper: [
      { title: "CSES 2216 Collecting Numbers (the values are 1..n: index by value)", url: "https://cses.fi/problemset/task/2216" },
      { title: "CSES 1621 Distinct Numbers (try radix sort on values up to 10^9)", url: "https://cses.fi/problemset/task/1621" },
      { title: "CSES 1083 Missing Number", url: "https://cses.fi/problemset/task/1083" }
    ]
  },
  bugs: [{ ref: "P0347#w1" }, { ref: "P0242#w3" }, { ref: "P0242#w4" }],
  whatIf: [
    { q: "What if the values go up to 10^9?", a: "A counter array would need 4 GB. Use radix sort (four stable 8-bit passes, linear in n) or a comparison sort. If only the relative order matters later, compress: sort the distinct values and replace each value by its rank." },
    { q: "What if some keys are negative?", a: "Shift every key by the minimum: count[x - min] with max - min + 1 counters. For radix sort of ints, flip the sign bit instead." },
    { q: "What if the keys arrive as a stream and you only need the sorted values at the end?", a: "Counting works on a stream: keep only the k + 1 counters, O(k) memory however many values arrive, and write the values out from the counts at the end." },
    { q: "What if the keys are strings such as station codes?", a: "There is no small integer key, but each character is one. Fixed-length codes can be LSD radix-sorted character by character from the right; variable-length strings suit MSD radix sort or a comparison sort." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>A counting array or a HashMap?</b> Both count occurrences. Use an <code>int[]</code> indexed by the key when the keys are small, dense integers: letters, ages, coach numbers, values up to about 10⁶. It is one block of memory, needs no hashing and no boxing, and its indices come out in sorted order for free. Use a <code>HashMap</code> when the keys are sparse, huge or not integers: PNRs up to 10¹⁰, station names, values up to 10⁹ with only 10⁵ of them present. LeetCode 242 suits an array of 26 counters; LeetCode 347 needs a map for the counts and then an array of buckets for the frequencies.</p>`
  }
};
