// Lesson 5.1 · In-place array work: read and write indices, which loop owns which index,
// which writes survive, reversal and rotation, and cyclic placement (LeetCode 26, 80, 88, 283,
// 189, 41). Outputs come from the files in practice/examples/m05-l1/ (run with JDK 21).
const box = (x, y, w, h, cls, text, sub) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><text class="t" x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle">${text}</text>${sub == null ? "" : `<text class="t-s" x="${x + w / 2}" y="${y + h + 16}" text-anchor="middle">${sub}</text>`}`;

export default {
  id: "m05-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l2", "m02-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many array problems ask you to change the array you were given instead of building a new one. The trick is to give each index one job: one index reads every element once, and another marks where the next element you keep should go. Two more tricks need no extra memory either: reversing parts of the array, and sending each value to the slot that its own number names.</p>`,
  analogy: {
    text: `<p>Tidying a handwritten passenger list on the same sheet of paper. One finger reads the lines from the top. Your pen writes each name you keep on the next line of the tidy version, also from the top. The pen is never below the finger, so you only ever write over lines you have already read, and the names keep their order.</p>`,
    limit: `<p>On paper you can always use the margin. An in-place algorithm has no margin: when the free space is at the end of the array, as when two sorted runs are merged into one array, the writing has to start from the end instead.</p>`
  },
  how: `<p><b>In place</b> means O(1) extra memory: the answer is left in the array you were given. Java passes a copy of the array <i>reference</i>, so every write through <code>nums</code> reaches the caller. Assigning a new array to the parameter (<code>nums = result;</code>) only moves the method's own variable, and the caller never sees it.</p>
<p><b>Read and write indices.</b> To keep some elements in their original order, use two indices that move in the same direction. <code>read</code> visits every element exactly once; it belongs to the <code>for</code> loop and changes nowhere else. <code>write</code> is the slot where the next kept element goes; only the "keep" branch moves it. At every step the array has three regions:</p>
<ul>
<li><code>nums[0..write)</code>: the output so far, in order, and final;</li>
<li><code>nums[write..read)</code>: already read, so free to overwrite;</li>
<li><code>nums[read..n)</code>: not read yet.</li>
</ul>
<p>Because <code>write &lt;= read</code>, a write lands either on a slot that has already been read or on <code>nums[read]</code> itself, so no value is lost before it has been examined. Only the test for "keep" changes between problems: <code>nums[read] != val</code> removes a value (LeetCode 27); <code>nums[read] != nums[write − 1]</code> keeps one copy of each value of a sorted array (26); <code>write &lt; 2 || nums[read] != nums[write − 2]</code> keeps at most two (80).</p>
<p><b>Which writes survive.</b> When the loop ends, only <code>nums[0..write)</code> means anything. The slots after it still hold old values: in the worked example below, the array ends as <code>[450, 300, 820, 120, -1, 820, 120]</code> with 4 kept. Problems that return the new length let you ignore that tail. If the tail must hold something specific, that needs its own step. Compare the keep test with the <i>output</i>, which is final, and not with an input position that a write may already have replaced.</p>
<p><b>Writing from the back.</b> When two sorted runs share one array and the free space is at its end (LeetCode 88: <code>nums1</code> holds m values and n free slots), fill from the end. Start <code>write</code> at m + n − 1 and the two read indices at the last value of each run, and write the larger value each time. Then <code>write = i + j + 1</code>, so while the second run is not used up the writer stays to the right of <code>i</code> and never overwrites a value of <code>nums1</code> that is still waiting to be placed. Filling from the front does overwrite such values: with <code>[1, 4, 7]</code> and <code>[2, 3, 5]</code>, the second write puts the 2 on top of the 4.</p>
<p><b>Reversal and rotation.</b> <code>reverse(a, i, j)</code> swaps <code>a[i]</code> and <code>a[j]</code> and moves both indices inwards while <code>i &lt; j</code>. To rotate right by k (LeetCode 189), first reduce <code>k %= n</code>, then reverse the whole array, reverse the first k elements and reverse the rest. Rotating left by k is rotating right by n − k.</p>
<p><b>Cyclic placement.</b> When the values are, or should be, 1 to n, a value names its own slot: v belongs at index v − 1. For each i, keep swapping <code>nums[i]</code> into its home while it is in range and its home does not already hold that value. Afterwards the first index i with <code>nums[i] != i + 1</code> gives the smallest missing positive, i + 1, or n + 1 if every slot is right (LeetCode 41). The same placement finds the repeated values (442) and the missing ones (448). The guard must look at the home slot, <code>nums[nums[i] − 1] != nums[i]</code>: with a duplicate, the test <code>nums[i] != i + 1</code> stays true after two equal values swap, and the loop never ends.</p>
<p><b>Which loop owns which index.</b> For every index, name the one statement that changes it and the direction it moves. In a compaction the <code>for</code> header owns <code>read</code> and the keep branch owns <code>write</code>. In cyclic placement the <code>for</code> header owns <code>i</code>, and the inner <code>while</code> moves values, never <code>i</code>. In a reversal both indices move on every iteration, towards each other. An index that changes in two places is the most common in-place bug.</p>`,
  diagrams: [
    {
      id: "read-write-regions", title: "Read and write indices split the array into three regions",
      alt: "The fares array 450, 300, 820, −1, −1, 820, 120 halfway through a compaction. Indices 0 to 2 hold the kept fares, in order, and are final. Indices 3 to 5 have already been read and are free to overwrite. Index 6 has not been read yet. The write index points at 3 and the read index at 6, so write is at most read and every write lands on a slot that has already been read.",
      svg: `<svg viewBox="0 0 600 196" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="147" y="20" text-anchor="middle">kept, in order (final)</text>
<text class="t-s" x="369" y="20" text-anchor="middle">already read: free to overwrite</text>
<text class="t-s" x="517" y="20" text-anchor="middle">not read yet</text>
<path class="ln" d="M 40 28 L 254 28"/><path class="ln" d="M 262 28 L 476 28"/><path class="ln" d="M 484 28 L 550 28"/>
<g>${[450, 300, 820, -1, -1, 820, 120].map((v, i) => box(40 + i * 74, 38, 66, 38, i < 3 ? "c-hl" : i < 6 ? "c-mute" : "c-box", v === -1 ? "−1" : v, i)).join("")}</g>
<path class="ar" d="M 295 140 L 295 112"/><text class="t t-b" x="295" y="158" text-anchor="middle">write = 3</text>
<path class="ar" d="M 517 140 L 517 112"/><text class="t t-b" x="517" y="158" text-anchor="middle">read = 6</text>
<text class="t-s" x="300" y="188" text-anchor="middle">write &lt;= read: every write lands on a slot that has already been read.</text>
</svg>`
    },
    {
      id: "rotate-reversals", title: "Rotating right by 3 with three reversals",
      alt: "The duty roster 101 to 107 rotated right by 3. Start: 101, 102, 103, 104, 105, 106, 107; the last three, 105, 106 and 107, must move to the front. After reversing the whole array: 107, 106, 105, 104, 103, 102, 101. After reversing indices 0 to 2: 105, 106, 107, 104, 103, 102, 101. After reversing indices 3 to 6: 105, 106, 107, 101, 102, 103, 104, which is the rotation.",
      svg: `<svg viewBox="0 0 600 222" xmlns="http://www.w3.org/2000/svg">
${[
  ["start", [101, 102, 103, 104, 105, 106, 107], i => i >= 4],
  ["reverse all", [107, 106, 105, 104, 103, 102, 101], i => i < 3],
  ["reverse 0..2", [105, 106, 107, 104, 103, 102, 101], i => i < 3],
  ["reverse 3..6", [105, 106, 107, 101, 102, 103, 104], i => i < 3]
].map(([label, row, hl], r) => `<text class="t-s" x="8" y="${30 + r * 50}">${label}</text>${row.map((v, i) => box(118 + i * 66, 10 + r * 50, 60, 32, hl(i) ? "c-hl" : "c-box", v)).join("")}`).join("")}
<text class="t-s" x="118" y="214">Highlighted: the block that was the last 3 days (105, 106, 107).</text>
</svg>`
    },
    {
      id: "cyclic-placement", title: "Cyclic placement: value v goes to index v − 1",
      alt: "The booked seats 4, 1, −2, 1, 7, 2. Two swaps send 4 to index 3 and 2 to index 1; −2 and 7 are out of range and the second 1 is a copy of a value already at home. After placement the array is 1, 2, −2, 4, 7, 1. Index i should hold i + 1: indices 0, 1 and 3 do, and index 2 holds −2, so the smallest free seat is 3.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="38">booked</text>
<g>${[4, 1, -2, 1, 7, 2].map((v, i) => box(118 + i * 76, 14, 64, 36, "c-box", v < 0 ? "−" + -v : v, i)).join("")}</g>
<text class="t-s" x="8" y="116">placed</text>
<g>${[1, 2, -2, 4, 7, 1].map((v, i) => box(118 + i * 76, 92, 64, 36, v === i + 1 ? "c-hl" : i === 2 ? "c-alt" : "c-box", v < 0 ? "−" + -v : v, "wants " + (i + 1))).join("")}</g>
<path class="ar" d="M 302 184 L 302 152"/>
<text class="t t-b" x="300" y="206" text-anchor="middle">first slot without its own number: index 2, so the answer is 3</text>
</svg>`
    }
  ],
  example: {
    title: "Compacting, rotating and placing on Rail Saathi data",
    tabs: [
      { label: "Compact.java", file: "practice/examples/m05-l1/Compact.java",
        output: "kept 4: [450, 300, 820, 120]\nwhole array: [450, 300, 820, 120, -1, 820, 120]\n" },
      { label: "Rotate.java", file: "practice/examples/m05-l1/Rotate.java",
        output: "start:        [101, 102, 103, 104, 105, 106, 107]\nreverse all:  [107, 106, 105, 104, 103, 102, 101]\nreverse 0..2: [105, 106, 107, 104, 103, 102, 101]\nreverse 3..6: [105, 106, 107, 101, 102, 103, 104]\nk = 10:       [105, 106, 107, 101, 102, 103, 104]\n" },
      { label: "SmallestFreeSeat.java", file: "practice/examples/m05-l1/SmallestFreeSeat.java",
        output: "after placement: [1, 2, -2, 4, 7, 1]\nswaps: 2\nsmallest free seat: 3\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 Compact.java</code> (and so on). In <code>Compact</code>, look at the second line: only the first 4 slots are the answer, and slots 4 to 6 still hold old values. In <code>Rotate</code>, k = 10 gives the same roster as k = 3 because 10 % 7 = 3. In <code>SmallestFreeSeat</code>, six values need only two swaps: the duplicate 1, the failed scan −2 and seat 7 of another coach are left where they are.</p>`
  },
  tryIt: [
    { type: "predict",
      q: `<p>This method keeps at most two copies of each value of a sorted array (LeetCode 80): it copies <code>nums[read]</code> to <code>nums[write]</code> when <code>write &lt; 2 || nums[read] != nums[write - 2]</code>, and returns <code>write</code>. What does it return for <code>[1, 1, 1, 2, 2, 2, 3]</code>?</p>`,
      answer: "5", accept: ["5"],
      explain: `<p>The first two 1s are kept (write &lt; 2). The third 1 equals <code>nums[write − 2] = nums[0] = 1</code> and is skipped. The first two 2s differ from the value two places back in the output, the third 2 equals it, and the 3 is kept: <code>nums[0..5) = [1, 1, 2, 2, 3]</code>, so it returns 5. Comparing with <code>nums[read − 2]</code> instead returns 4 on the same input (<code>[1, 1, 2, 3]</code>), because by then that slot has been overwritten with a 2.</p>` },
    { type: "choose",
      q: `<p>Merge Sorted Array (LeetCode 88): <code>nums1</code> holds m sorted values followed by n free slots, and <code>nums2</code> holds n sorted values. The merged result must end up in <code>nums1</code>. Where should the write index start?</p>`,
      options: [
        { t: "At index 0, writing the smaller of the two front values each time", ok: false, why: "The writer runs into values of nums1 that are still waiting to be placed. With nums1 = [1, 4, 7, 0, 0, 0] and nums2 = [2, 3, 5], the second write puts 2 into index 1 and the 4 there is lost." },
        { t: "At index m + n − 1, writing the larger of the two back values each time", ok: true, why: "The free slots are at the end. With write = i + j + 1, the writer stays behind every unread value of nums1, so O(m + n) time and O(1) extra space." },
        { t: "At index m, copying nums2 in and then calling Arrays.sort(nums1)", ok: false, why: "It gives the right array, but sorting costs O((m + n) log(m + n)) and ignores the fact that both runs are already sorted." }
      ] },
    { type: "fixbug",
      q: `<p>This cyclic placement never finishes on <code>[1, 1]</code>. Fix the loop condition.</p>`,
      code: "for (int i = 0; i < n; i++) {\n    while (nums[i] >= 1 && nums[i] <= n && nums[i] != i + 1) {\n        int home = nums[i] - 1, t = nums[home];\n        nums[home] = nums[i];\n        nums[i] = t;\n    }\n}",
      answer: "while (nums[i] >= 1 && nums[i] <= n && nums[nums[i] - 1] != nums[i]) {",
      accept: ["while (nums[i] >= 1 && nums[i] <= n && nums[nums[i] - 1] != nums[i]) {", "nums[nums[i] - 1] != nums[i]", "nums[nums[i]-1] != nums[i]", "nums[nums[i] - 1] != nums[i])"],
      explain: `<p>At i = 1 the value 1 is not at index 1, so the old test keeps swapping it with <code>nums[0]</code>, which also holds 1: nothing changes and the loop runs for ever (the demo stops it: <code>stuck at i = 1 after 1000 swaps</code>). Asking whether the <i>home</i> already holds the value stops at once, and the method returns 2.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m05-l1/AtMostTwo.java", run: true, output: "5 [1, 1, 2, 2, 3]\nnums[read - 2] version: 4 [1, 1, 2, 3]\n" },
    { file: "practice/examples/m05-l1/StuckLoop.java", run: true, output: "buggy: stuck at i = 1 after 1000 swaps\nfixed: answer 2\n" },
    { file: "practice/examples/m05-l1/IfNotWhile.java", run: true, output: "if:    1\nwhile: 2\n" },
    { file: "practice/examples/m05-l1/RotateNoMod.java", run: true, output: "k = 10, n = 7: Index 9 out of bounds for length 7\n" }
  ],
  mistakes: [
    { mistake: `<p>Building the answer in a new array and assigning it to the parameter: <code>nums = result;</code>.</p>`,
      fix: `<p>That changes only the method's local reference; the caller still holds the original, unchanged array. Write into <code>nums</code> itself (or copy back with <code>System.arraycopy(result, 0, nums, 0, n)</code>, which costs O(n) extra space).</p>` },
    { mistake: `<p>Moving the write index in two places, for example <code>write++</code> before the write as well as after it.</p>`,
      fix: `<p>Give every index exactly one statement that changes it. If <code>write</code> moves before writing, slot 0 is skipped and every kept value lands one place too far right; when nothing is removed, the last write runs past the end of the array.</p>` },
    { mistake: `<p>Testing against an input position that a write has already replaced: <code>nums[read − 2]</code> instead of <code>nums[write − 2]</code> in LeetCode 80.</p>`,
      fix: `<p>The output region <code>nums[0..write)</code> is final; the region you have read may already hold copies. On <code>[1, 1, 1, 2, 2, 2, 3]</code> the <code>read − 2</code> version returns 4 instead of 5.</p>` },
    { mistake: `<p>Using <code>if</code> instead of <code>while</code> in cyclic placement, so each index gets only one swap.</p>`,
      fix: `<p>The value swapped into <code>nums[i]</code> may belong somewhere else too. With one swap per index, <code>[3, 4, −1, 1]</code> ends with the 1 stranded at index 1 and the method answers 1 instead of 2. Keep swapping until <code>nums[i]</code> is out of range or its home already holds it.</p>` },
    { mistake: `<p>Rotating without <code>k %= n</code>.</p>`,
      fix: `<p>k may be larger than the array. Without the reduction, <code>reverse(a, 0, k − 1)</code> with k = 10 on 7 elements throws <code>ArrayIndexOutOfBoundsException: Index 9 out of bounds for length 7</code>. Reduce first; for a <code>long</code> k use <code>(int) (k % n)</code>.</p>` }
  ],
  production: `<p>The JDK uses these exact moves. In the JDK 21 source, <code>ArrayList.removeIf</code> first marks the elements to delete in a bitset, then compacts the survivors with a write index (<code>es[w++] = es[i]</code>) and clears the leftover tail, so the backing array is never copied. <code>Collections.rotate</code> follows cycles, moving each element once, for array-backed lists, and uses three reversals for long linked lists. <code>ArrayList.remove(int)</code> shifts the tail with <code>System.arraycopy</code>, which is O(n) per call; removing inside a loop is therefore O(n²), and one compaction pass is the fix.</p>
<p>In-place work matters when arrays are large or the code runs often: a second array of 10⁸ <code>int</code>s is another 400 MB, and every temporary array is garbage for the collector. The same read-and-write idea appears below Java too: mark-compact garbage collectors, such as the full collections of the JVM's Serial and Parallel collectors, slide the live objects towards the start of the heap in their original order. Ring buffers, such as the circular array inside <code>ArrayDeque</code>, rely on the same index arithmetic as rotation. In a Rail Saathi service, compacting a day's cancelled tickets out of a large fare array, or rotating a duty roster, needs no second copy.</p>`,
  deeper: `<p><b>Rotation with fewer writes.</b> Three reversals use about n swaps, three assignments each. The cycle-leader method moves each element once: start at index 0, move its element to its final place, move the element found there to its own final place, and so on until the cycle returns to the start. There are gcd(n, k) cycles. This is what <code>Collections.rotate</code> does for random-access lists.</p>
<p><b>Marking with signs.</b> When every value is in 1..n and positive, you can record "v has been seen" by making <code>nums[v − 1]</code> negative, reading values through <code>Math.abs</code>. That finds duplicates (442) and missing numbers (448) without swaps; restore the signs afterwards if the caller needs the array.</p>
<p><b>Stable partition in place.</b> Keeping the order of <i>both</i> groups (kept and removed) in O(1) extra space is harder: the known methods take O(n log n) time, rotating blocks recursively. Interviews accept the one-group version (read and write) or O(n) extra space.</p>
<p><b>Minimising writes in Move Zeroes-style tasks</b> is a common follow-up: skip the write when <code>write == read</code>, so an element already in place is never written.</p>`,
  interview: {
    answer: `<p>"Since it has to be in place, I'll use two indices moving left to right. read visits every element once and belongs to the for loop. write is the slot for the next element I keep, and only a kept element moves it. The invariant is that nums from 0 up to write is the output so far, in its original order, and because write never passes read, every write lands on a slot I've already read, so I never lose a value. When the loop ends, the first write slots are the answer and the rest is leftover, so I return write as the new length. That's one pass: O(n) time and O(1) extra space. If the free space were at the end, as in merging two sorted runs, I'd write from the back instead. For a rotation I'd reduce k mod n and use three reversals. And if the values should be 1 to n, I'd use the array as its own table: each value goes to index value minus one, at most n swaps in total. I'd test an empty array, nothing removed, everything removed, and duplicates."</p>`,
    followups: [
      { q: "Your cyclic placement has a while loop inside a for loop. Why is it O(n) and not O(n²)?", a: "Each swap puts a value into its home slot, which did not hold it before, and a slot that holds its own value is never touched again. So there are at most n swaps over the whole run, plus one failed check per index: O(n) in total, an amortised argument." },
      { q: "How would you rotate in place with as few writes as possible?", a: "Follow cycles: move each element straight to (i + k) mod n, carrying the displaced one on, for gcd(n, k) cycles. Every element is written once, about n writes, against about 3n assignments for three reversals. Collections.rotate does this for array-backed lists." }
    ]
  },
  recall: {
    line: "read visits every element and belongs to the loop; write is the next output slot and moves only on a kept element; write ≤ read, so nothing unread is overwritten. Rotate: k %= n, reverse all, reverse [0, k), reverse [k, n). Values 1..n: send v to index v − 1.",
    cards: [
      { front: "Which statement cues point to read and write indices?", back: "Change the array in place and keep the relative order of the kept elements (remove, dedupe, compact), often returning the new length k; the judge reads nums[0..k)." },
      { front: "Invariant of an in-place compaction?", back: "nums[0..write) is the output so far, in order and final; nums[write..read) is already read and free to overwrite; write ≤ read." },
      { front: "Rotate an array right by k in O(n) time and O(1) space?", back: "k %= n; reverse the whole array; reverse [0, k); reverse [k, n)." },
      { front: "Cyclic placement guard, and why not nums[i] != i + 1?", back: "while (1 ≤ nums[i] ≤ n && nums[nums[i] − 1] != nums[i]) swap it home. Comparing with i + 1 loops for ever on a duplicate such as [1, 1]. At most n swaps in total: O(n)." },
      { front: "Java pitfall in a void in-place method?", back: "nums = newArray changes only the local reference; the caller still sees the old array. Write into nums itself." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Collections.rotate (cycles or three reversals)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Collections.html#rotate(java.util.List,int)" },
    { title: "Java SE 21 API: System.arraycopy", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/System.html#arraycopy(java.lang.Object,int,java.lang.Object,int,int)" },
    { title: "Java Language Specification, Java SE 21: 15.12.4 Run-Time Evaluation of Method Invocation", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12.4" }
  ],
  quick: [
    { type: "single", q: "In a read-and-write compaction, why is it safe to overwrite nums[write]?",
      options: [
        { t: "Because write ≤ read, so nums[write] has already been read, or is nums[read] itself", ok: true, why: "That is the whole safety argument: the writer never passes the reader, so no unread value is lost." },
        { t: "Because nums[write] always holds a value that should be removed", ok: false, why: "Not always: when nothing has been removed yet, write == read and nums[write] is the very element being kept." },
        { t: "Because Java copies the array when it is passed to the method", ok: false, why: "Java copies the reference, not the array; the writes go into the caller's array." }
      ] },
    { type: "short", q: "You rotate [1, 2, 3, 4, 5] right by 2 with three reversals. What is the array after the first reversal (of the whole array)?",
      answers: ["[5, 4, 3, 2, 1]", "5, 4, 3, 2, 1", "5 4 3 2 1", "[5,4,3,2,1]"],
      why: "The first reversal turns the whole array round: [5, 4, 3, 2, 1]. Reversing [0, 2) gives [4, 5, 3, 2, 1] and reversing [2, 5) gives [4, 5, 1, 2, 3], the rotation by 2." },
    { type: "single", q: "Cyclic placement for first missing positive has a while loop inside a for loop. What is its total running time on n elements?",
      options: [
        { t: "O(n), because each swap sends one value home for good, so there are at most n swaps in total", ok: true, why: "An amortised count: the while loop can run several times for one i, but the swaps over the whole run add up to at most n." },
        { t: "O(n²), because the while loop can run up to n times for each of the n values of i", ok: false, why: "It can run many times for one i, but a slot that holds its own value is never touched again, so the total over all i is at most n." },
        { t: "O(n log n), the cost of sorting the values into place", ok: false, why: "No comparisons between values are made; each value goes straight to index value − 1." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"In place\", \"O(1) extra memory\", or \"return k; the first k elements of nums are checked\"",
      "Remove, keep or compact elements while keeping their relative order (remove duplicates, remove an element, move zeroes)",
      "Rotate or reverse an array, or a part of it",
      "Values are, or should be, in 1..n, and the question asks what is missing or repeated in O(n) time and O(1) space",
      "Two sorted runs share one array and the free space is at the end"
    ],
    not: [
      "Not when the order of the kept elements does not matter and writes are costly: swap from both ends instead (M6)",
      "Not when the input must not change: work on a copy, a boolean array or a hash set",
      "Not for membership questions over arbitrary large values: a HashSet (lesson 5.3)"
    ]
  },
  idea: "Give each index one job and one owner: a read index visits every element once, a write index marks the next output slot, and because the writer never passes the reader, no value is overwritten before it is read.",
  invariant: "// nums[0..write) is the output so far, in order and final; nums[write..read) is already read and free; write <= read",
  correctness: `<p><b>Compaction</b> (loop invariant). <i>Initialisation:</i> <code>write = read = 0</code>, so the output region and the free region are empty. <i>Maintenance:</i> if <code>nums[read]</code> is kept, it is written at <code>write &lt;= read</code>; that slot is either <code>nums[read]</code> itself or a slot already read, so no unread value is destroyed, and the output grows by one element at its end, keeping the order. If it is not kept, only <code>read</code> moves and the element joins the free region. Either way <code>write &lt;= read</code> still holds. <i>Termination:</i> at <code>read = n</code> nothing is unread, so <code>nums[0..write)</code> is exactly the kept elements in their original order.</p>
<p><b>Rotation.</b> Write the array as AB, where B is the last k elements. Rotating right by k must give BA. The reverse of a concatenation is the concatenation of the reverses in the opposite order, so reversing everything gives rev(B) rev(A). Reversing the first k elements turns rev(B) back into B, and reversing the remaining n − k turns rev(A) into A, giving BA.</p>
<p><b>Cyclic placement.</b> A swap happens only when <code>nums[i] = v</code> is in 1..n and its home <code>nums[v − 1]</code> does not hold v; afterwards it does. A slot that holds its own value is never swapped again: as the <code>i</code> of a swap it fails the guard, and as a home it can only receive the value it already has. So every swap fixes one more slot for good, there are at most n swaps, and the loops end. When the loop at i finishes, <code>nums[i]</code> is out of range or its home already holds that value (which includes <code>nums[i] = i + 1</code>), and a later swap can only put i + 1 itself into slot i. So at the end every v in 1..n that occurs sits at index v − 1. If <code>nums[i] != i + 1</code>, the value i + 1 does not occur; at the first such i every smaller positive does, so i + 1 is the smallest missing positive, and n + 1 if all slots are right.</p>`,
  cost: `<p><b>Compaction.</b> n iterations with one comparison and at most one write each: O(n) time, O(1) extra space. The tempting alternative, <code>ArrayList.remove(int)</code> inside a loop, shifts the tail with <code>System.arraycopy</code> on every removal: O(n) per call and O(n²) in total.</p>
<p><b>Merge from the back.</b> Exactly m + n writes: O(m + n) time, O(1) extra space.</p>
<p><b>Rotation.</b> The three reversals make ⌊n/2⌋ + ⌊k/2⌋ + ⌊(n − k)/2⌋ ≤ n swaps: O(n) time and O(1) space. Rotating one step at a time k times would cost O(n·k); copying into a new array is O(n) time but O(n) extra space.</p>
<p><b>Cyclic placement.</b> At most n successful swaps over the whole run (each fixes a slot for good) plus one failed guard per index, then one scan: O(n) time although the loops nest, and O(1) extra space. Every array access is O(1) with a bounds check; no collection is used.</p>`,
  template: {
    file: "practice/templates/m05-l1.java",
    varies: `<p>What varies between problems: the <b>keep test</b> (<code>!= val</code>, <code>!= nums[write − 1]</code>, <code>!= nums[write − k]</code>); what the <b>tail</b> must hold (nothing, when you return the new length, or specific values filled in afterwards); the <b>direction</b> (from the back when the free space is at the end); and, for cyclic placement, the <b>question asked of the placed array</b> (the first missing value, every value that is not home, every duplicate).</p>`
  },
  trace: {
    widget: "array", engine: "dedupe-sorted",
    input: { nums: [4, 4, 7, 9, 9, 9, 12] },
    intro: `<p>Seat numbers booked in a coach arrive sorted, with repeats from double clicks; keep each seat once. Before each step, predict whether <code>nums[read]</code> is kept, and where <code>write</code> moves. Watch which slots change and which keep their old values.</p>`,
    second: {
      input: { nums: [1, 1, 2, 3, 3] },
      columns: ["read", "write", "nums"],
      intro: `<p>Now trace a second input by hand, without the visualiser: one row for each value of <code>read</code>, with <code>write</code> and the whole array after that step. Then check your table.</p>`
    }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks of the cyclic placement for first missing positive",
    code: "static int firstMissingPositive(int[] nums) {\n    int n = nums.length;\n    for (int i = 0; i < n; i++) {\n        [[1]] (nums[i] >= 1 && nums[i] <= n && [[2]]) {\n            int home = nums[i] - 1;\n            int t = nums[home];\n            nums[home] = nums[i];\n            nums[i] = t;\n        }\n    }\n    for (int i = 0; i < n; i++) {\n        if (nums[i] != [[3]]) return i + 1;\n    }\n    return [[4]];\n}",
    blanks: [
      { answer: "while", options: ["while", "if", "for"], why: "The value swapped into nums[i] may belong elsewhere too. With if, [3, 4, −1, 1] strands the 1 at index 1 and the method answers 1 instead of 2." },
      { answer: "nums[nums[i] - 1] != nums[i]", options: ["nums[nums[i] - 1] != nums[i]", "nums[i] != i + 1", "nums[i] != nums[i - 1]"], why: "Ask whether the home already holds the value. nums[i] != i + 1 stays true for a duplicate whose home is filled, so [1, 1] swaps two equal values for ever." },
      { answer: "i + 1", options: ["i + 1", "i", "nums[i] - 1"], why: "After placement, index i should hold i + 1; the first index that does not names the missing value." },
      { answer: "n + 1", options: ["n + 1", "n", "-1"], why: "If 1..n all occur, the smallest missing positive is n + 1: for [1, 2, 3] the answer is 4." }
    ]
  },
  ladder: {
    warmup: ["P0026"],
    core: ["P0283", "P0088", "P0189"],
    stretch: ["P0080", "P0041"],
    disguised: ["P0442"],
    deeper: [
      { title: "CSES 1083 Missing Number", url: "https://cses.fi/problemset/task/1083" },
      { title: "CSES 1621 Distinct Numbers", url: "https://cses.fi/problemset/task/1621" },
      { title: "CSES 2216 Collecting Numbers", url: "https://cses.fi/problemset/task/2216" }
    ]
  },
  bugs: [{ ref: "P0027#w1" }, { ref: "P0027#w2" }, { ref: "P0283#w2" }, { ref: "P0283#w3" }],
  whatIf: [
    { q: "What if the order of the kept elements did not matter?", a: "Then you may fill each hole with the last element and shrink the array from the right. That writes only once per removed element, which helps when removals are rare, but it scrambles the order, so it fails any task that says \"keep the relative order\"." },
    { q: "What if the array must not be modified?", a: "The in-place tricks are off. For first missing positive, use a boolean array of size n + 2 (the answer is at most n + 1, so larger values can be ignored): O(n) time and O(n) space. For a rotation, build the result as out[(i + k) % n] = a[i]." },
    { q: "What if the values arrive as a stream and you cannot index into them?", a: "Cyclic placement needs random access to index v − 1. Keep a bitset or a boolean array of size n + 2 for the values 1..n + 1 instead, and scan it at the end." },
    { q: "What if k is up to 10¹⁸ in a rotation?", a: "Only k mod n matters. Take k as a long and reduce it first: int s = (int) (k % n). Without the reduction the reversal bounds are out of range." }
  ],
  contrast: {
    pattern: "two-pointers",
    text: `<p><b>Read and write, or opposite ends?</b> Both use two indices. Read and write move in the <i>same</i> direction and keep the relative order of what they keep. Opposite-end pointers move towards each other: they partition an array (all evens first) or search for a pair in a sorted array (M6), but swapping across the array scrambles the order. Cue: "keep the relative order" or "return the new length" means read and write; "in any order" or "a pair in a sorted array" means opposite ends. Move Zeroes is the first kind, and swapping zeros to the back from both ends is its classic wrong answer.</p>`
  }
};
