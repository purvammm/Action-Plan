// Lesson 7.1 · Comparison sorts from scratch. Every count and timing below comes from a run with
// JDK 21.0.13: practice/examples/m07-l1/*.java (checked by tools/run-examples.mjs) and, for the
// two timing sentences, a benchmark recorded on the course build machine (an Intel Xeon server).
const strip = (label, cls, x, w, y) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="34" rx="5"/><text class="t" x="${x + w / 2}" y="${y + 22}" text-anchor="middle">${label}</text>`;
const row = (name, y, parts, caption) => `<text class="t t-b" x="8" y="${y + 22}">${name}</text>${parts.map(p => strip(p[0], p[1], p[2], p[3], y)).join("")}<text class="t-s" x="120" y="${y + 52}">${caption}</text>`;

const node = (x, y, label, leaf) => `<rect class="${leaf ? "c-hl" : "c-box"}" x="${x - (leaf ? 32 : 42)}" y="${y - 16}" width="${leaf ? 64 : 84}" height="30" rx="6"/><text class="t${leaf ? " t-b" : ""}" x="${x}" y="${y + 4}" text-anchor="middle">${label}</text>`;
const edge = (x1, y1, x2, y2, label) => `<path class="ln" d="M ${x1} ${y1 + 14} L ${x2} ${y2 - 16}"/><text class="t-s" x="${(x1 + x2) / 2 + (x2 < x1 ? -16 : 6)}" y="${(y1 + y2) / 2 + 2}">${label}</text>`;

export default {
  id: "m07-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m04-l4", "m03-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Sorting puts values in order, and the classic methods differ in how they get there. Insertion sort slides each new value into a part that is already sorted. Merge sort sorts each half and then merges the two sorted halves, while quicksort picks one value and moves the smaller values to its left and the larger ones to its right. Heapsort keeps taking the largest value that is left and moving it to the end, and the four differ in speed, extra memory and whether equal values keep their order.</p>`,
  analogy: {
    text: `<p>Picture a Rail Saathi booking counter at closing time, with a stack of reservation forms to put in PNR order. One clerk takes the forms one by one and slides each into its place in the pile that is already sorted. Two clerks could instead sort half the stack each, and then one of them builds the final pile by always taking the smaller of the two top forms. A third clerk picks one form, puts every smaller PNR on the left of the desk and every larger one on the right, and repeats the trick on each side.</p>`,
    limit: `<p>Sliding a form into the middle of a paper pile takes a moment, but in an array every later value has to move one place to make room, which is why insertion sort costs O(n²) on long inputs.</p>`
  },
  how: `<p><b>Comparison sorts.</b> The four sorts in this lesson learn about the values only by comparing two of them, so they work for anything with an order: ints, strings, bookings with a comparator. The last paragraph shows why no such sort can beat about n log₂ n comparisons. Lesson 7.3 sorts faster by not comparing at all.</p>
<p><b>Insertion sort.</b> Before step i, <code>nums[0..i)</code> is sorted. Lift out <code>key = nums[i]</code>, shift every sorted value bigger than the key one place right, and drop the key into the gap. Each shift removes exactly one inversion (a pair of positions in the wrong order), so the cost is O(n + inversions): n − 1 comparisons on sorted input, n(n − 1)/2 on reversed input. It sorts in place, and it is stable if the shift test is a strict <code>&gt;</code>, because a key then never passes an equal value. It is the fastest choice for tiny or nearly sorted arrays, which is why the JDK 21 source of <code>Arrays.sort(int[])</code> finishes small parts with insertion sort (fewer than 44 values at the left end of the array, and a variant for the other parts; lesson 7.2 has the details).</p>
<p><b>Merge sort</b> (lesson 4.4). Sort the half-open halves <code>[lo, mid)</code> and <code>[mid, hi)</code>, then merge them through one buffer allocated once: take the smaller front value, on a tie the left one (<code>&lt;=</code>, which makes the sort stable), then copy the leftovers of both runs. T(n) = 2T(n/2) + n gives O(n log n) on every input, at the price of n extra values.</p>
<p><b>Quicksort.</b> Choose a pivot and <i>partition</i>: rearrange the range so that the smaller values come before the pivot and the larger ones after it. The pivot is then in its final place, and the two sides are sorted on their own. The <i>Lomuto</i> partition keeps the pivot at <code>hi</code> and an index <code>i</code> with <code>nums[lo..i) &lt; pivot &lt;= nums[i..j)</code> while <code>j</code> scans; the visualiser below runs it. The <i>Hoare</i> partition moves two indices towards each other and swaps the pairs that are on the wrong side, with fewer swaps. The <i>three-way</i> partition (the Dutch national flag of lesson 6.2) keeps <code>nums[lo..lt) &lt; pivot</code>, <code>nums[lt..k) == pivot</code> and <code>nums(gt..hi] &gt; pivot</code>, so every copy of the pivot reaches its final place at once.</p>
<p><b>When quicksort is slow.</b> If every pivot splits its range in two similar halves, there are about log₂ n levels of O(n) work. If every pivot is the smallest or largest value of its range, the ranges shrink by one value per partition: n + (n − 1) + … + 1 ≈ n²/2. A fixed pivot does exactly that on sorted input (the last value is the maximum), and a two-way partition does it on all-equal input (no value is smaller than the pivot). In the worked example below, both cost 1 999 000 comparisons for n = 2 000, against 24 322 on random input. A <i>random</i> pivot gives O(n log n) expected time on every input, and the three-way partition makes duplicates cheap: 4 000 comparisons on 2 000 equal values. Quicksort is not stable, and recursing into the smaller side first keeps the stack at O(log n).</p>
<p><b>Heapsort.</b> Read the array as a complete binary tree: the children of index i are <code>2i + 1</code> and <code>2i + 2</code>. First build a max-heap in place, every parent at least as large as its children, by sifting each parent down from index <code>n/2 − 1</code> back to 0. Then repeat n − 1 times: swap the root, the maximum, to the end of the heap, shrink the heap by one, and sift the new root down. That is O(n log n) in the worst case with O(1) extra space. It is not stable, and its sift-downs jump around memory, which makes it slower in practice (see Common mistakes).</p>
<p><b>Stability</b> means that values with equal keys leave in the order they came in. For an <code>int[]</code> you cannot see the difference, but for records you can: sort bookings by time, then stably by platform, and each platform's bookings stay in time order. Insertion and merge sort are stable; quicksort and heapsort swap values over long distances and can carry a record past an equal one.</p>
<table>
<thead><tr><th>Sort</th><th>Time: best / typical / worst</th><th>Extra space</th><th>Stable</th><th>Use it for</th></tr></thead>
<tbody>
<tr><td>Insertion</td><td>n / n² / n²</td><td>O(1)</td><td>yes</td><td>tiny or nearly sorted arrays; the last step of library sorts</td></tr>
<tr><td>Merge</td><td>n log n on every input</td><td>O(n)</td><td>yes</td><td>a guaranteed bound, linked lists, data on disk</td></tr>
<tr><td>Quick (random pivot, 3-way)</td><td>n (all equal) / n log n expected / n² (vanishingly unlikely)</td><td>O(log n) stack</td><td>no</td><td>the fastest in-memory array sort in practice</td></tr>
<tr><td>Heap</td><td>n log n on every input</td><td>O(1)</td><td>no</td><td>a worst-case bound with no extra memory</td></tr>
</tbody>
</table>
<p><b>The lower bound.</b> Picture any comparison sort as a decision tree: each inner node is one comparison, each leaf is a final order. All n! orders of distinct values must reach different leaves, and a binary tree of height h has at most 2<sup>h</sup> leaves, so h ≥ log₂(n!) ≈ n log₂ n − 1.44n. Some input therefore forces about n log₂ n comparisons, whatever the algorithm; merge sort and heapsort are optimal up to a constant factor.</p>`,
  diagrams: [
    {
      id: "four-invariants", title: "What each sort keeps true while it runs",
      alt: "Four labelled bars. Insertion sort: a sorted prefix nums[0..i), then the key at i, then the values not yet seen; bigger sorted values shift right and the key drops into the gap. Merge sort: a left run and a right run feed a buffer that holds the smallest values of both, in order; on a tie the left value goes first. Lomuto partition: values smaller than the pivot in [lo, i), values at least the pivot in [i, j), values not yet scanned in [j, hi), and the pivot waiting at hi; at the end the pivot swaps into i. Heapsort: a max-heap in nums[0..end), then the largest values in sorted order in nums[end..n); each round swaps the root to the end and sifts the new root down.",
      svg: `<svg viewBox="0 0 640 312" xmlns="http://www.w3.org/2000/svg">
${row("insertion", 8, [["sorted: nums[0..i)", "c-hatch", 120, 220], ["key", "c-hl", 344, 48], ["not yet seen", "c-mute", 396, 236]], "Shift the bigger sorted values one place right; drop the key into the gap.")}
${row("merge", 84, [["left run", "c-hatch", 120, 130], ["right run", "c-dots", 254, 130]], "Take the smaller front value; on a tie the left one, which keeps the sort stable.")}
<path class="ar" d="M 390 101 L 428 101"/>${strip("buf: smallest, in order", "c-hl", 436, 196, 84)}
${row("partition", 160, [["&lt; pivot", "c-hatch", 120, 140], ["&gt;= pivot", "c-dots", 264, 140], ["not scanned", "c-mute", 408, 168], ["pivot", "c-hl", 580, 52]], "j scans; a smaller value swaps to i and i moves on. At the end the pivot swaps into i.")}
${row("heapsort", 236, [["max-heap: nums[0..end)", "c-box", 120, 296], ["sorted: nums[end..n)", "c-hatch", 420, 212]], "Swap the root (the maximum) to the end, shrink the heap, sift the new root down.")}
</svg>`
    },
    {
      id: "decision-tree", title: "Sorting three values: every comparison sort is a decision tree",
      alt: "A binary decision tree for three distinct values a, b and c. The root asks a < b. If yes, ask b < c: yes gives the order a b c; no asks a < c, where yes gives a c b and no gives c a b. If a < b is false, ask a < c: yes gives b a c; no asks b < c, where yes gives b c a and no gives c b a. There are 6 = 3! leaves and the tree has height 3, so some input needs 3 comparisons; in general the height is at least log2(n!).",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${edge(320, 28, 160, 96, "yes")}${edge(320, 28, 480, 96, "no")}
${edge(160, 96, 80, 166, "yes")}${edge(160, 96, 240, 166, "no")}
${edge(480, 96, 400, 166, "yes")}${edge(480, 96, 560, 166, "no")}
${edge(240, 166, 200, 236, "yes")}${edge(240, 166, 280, 236, "no")}
${edge(560, 166, 520, 236, "yes")}${edge(560, 166, 600, 236, "no")}
${node(320, 28, "a &lt; b?")}${node(160, 96, "b &lt; c?")}${node(480, 96, "a &lt; c?")}
${node(80, 166, "a b c", true)}${node(240, 166, "a &lt; c?")}${node(400, 166, "b a c", true)}${node(560, 166, "b &lt; c?")}
${node(200, 236, "a c b", true)}${node(280, 236, "c a b", true)}${node(520, 236, "b c a", true)}${node(600, 236, "c b a", true)}
<text class="t-s" x="8" y="288">6 = 3! leaves; height h allows at most 2^h leaves, so h &gt;= log2(3!), about 2.58: some input needs 3 comparisons.</text>
</svg>`
    }
  ],
  example: {
    title: "Five sorts, four kinds of input, one comparison count each",
    tabs: [
      { label: "SortLab.java", file: "practice/examples/m07-l1/SortLab.java",
        output: "n = 2000. Comparisons:\n                         random     sorted   reversed  all equal\ninsertion                994699       1999    1999000       1999\nmerge                     19407      10864      11088      10864\nquick, last pivot         24322    1999000    1999000    1999000\nquick, random 3-way       40401      35666      38870       4000\nheap                      37637      39159      35964       5994\nn(n - 1)/2 = 1999000, n log2 n = 21932\nevery result equals Arrays.sort: true\n" }
    ],
    note: `<p>Run it with <code>java --source 21 SortLab.java</code>. The counts are exact and the same on every machine, because the input and the random pivots come from fixed seeds. Read the table by columns. On random input every n log n sort stays near n log₂ n ≈ 21 932, and insertion sort pays about n²/4 for the inversions. On sorted input insertion sort needs only n − 1 = 1 999 comparisons, while the last-value pivot hits its worst case of n(n − 1)/2. On all-equal input the two-way partition is just as bad, while the three-way partition finishes in a single pass of 2n comparisons. The random three-way quicksort makes more comparisons than merge sort here because each value can be compared with the pivot twice; it still runs faster on arrays, because it moves less data.</p>`
  },
  extraFiles: [
    { file: "practice/examples/m07-l1/InsertionCount.java", run: true,
      output: "sorted   [1, 2, 3, 4, 5, 6]: 5\nreversed [6, 5, 4, 3, 2, 1]: 15\none swap [1, 2, 4, 3, 5, 6]: 6\n" },
    { file: "practice/examples/m07-l1/StableInsertion.java", run: true,
      output: "with >  : [P2:300, P4:300, P1:450, P3:450, P5:450]\nwith >= : [P4:300, P2:300, P5:450, P3:450, P1:450]\n" }
  ],
  tryIt: [
    { type: "predict", q: `<p>Insertion sort as in <code>SortLab</code> runs on the six train numbers <code>[6, 5, 4, 3, 2, 1]</code>. How many comparisons does it make?</p>`,
      answer: "15", accept: ["15"],
      explain: `<p>Each key is smaller than everything before it, so key i is compared with all i values in the sorted prefix: 1 + 2 + 3 + 4 + 5 = 15 = n(n − 1)/2. The same sort makes only 5 comparisons on <code>[1, 2, 3, 4, 5, 6]</code> and 6 on <code>[1, 2, 4, 3, 5, 6]</code>: one comparison per key plus one per inversion. <code>practice/examples/m07-l1/InsertionCount.java</code> prints all three.</p>` },
    { type: "choose", q: `<p>The Rail Saathi ticket printer has a few kilobytes of memory. It must sort up to 10⁵ seat numbers with only a few extra variables, and the worst case must be O(n log n), because a slow print holds up the queue. Which sort fits?</p>`,
      options: [
        { t: "Merge sort", ok: false, why: "Its worst case is O(n log n), but the buffer needs n extra values, 400 KB for 10⁵ ints." },
        { t: "Quicksort with a random pivot", ok: false, why: "In place and fast on average, but its worst case is O(n²); a random pivot makes that unlikely, not impossible." },
        { t: "Heapsort", ok: true, why: "O(n log n) on every input and O(1) extra space: the heap lives inside the array itself." },
        { t: "Insertion sort", ok: false, why: "In place, but O(n²) on reversed input: about 5·10⁹ comparisons for 10⁵ values." }
      ] },
    { type: "fixbug", q: `<p>This insertion sort of bookings by fare should be stable, but bookings with equal fares come out in reverse booking order. Fix the line that causes it.</p>`,
      code: "for (int i = 1; i < a.length; i++) {\n    Booking cur = a[i];\n    int j = i - 1;\n    while (j >= 0 && a[j].fare() >= cur.fare()) {\n        a[j + 1] = a[j];\n        j--;\n    }\n    a[j + 1] = cur;\n}",
      answer: "while (j >= 0 && a[j].fare() > cur.fare()) {",
      accept: ["while (j >= 0 && a[j].fare() > cur.fare())", "a[j].fare() > cur.fare()", "> instead of >=", "use > instead of >="],
      explain: `<p>With <code>&gt;=</code>, the current booking also moves left past bookings with the same fare, so each new equal fare jumps in front of the earlier ones. With <code>&gt;</code> it stops behind them. <code>practice/examples/m07-l1/StableInsertion.java</code> shows both: with <code>&gt;</code> the fares of 300 come out as P2, P4, and with <code>&gt;=</code> as P4, P2.</p>` }
  ],
  mistakes: [
    { mistake: `<p>"Quicksort is O(n log n), so any quicksort is safe."</p>`,
      fix: `<p>Only the expected time with a random pivot is O(n log n). A fixed pivot is quadratic on sorted input and a two-way partition is quadratic on all-equal input: 1 999 000 comparisons for 2 000 values in the worked example. Judges and interviewers test both inputs on purpose. Use a random pivot and a three-way partition, or merge sort.</p>` },
    { mistake: `<p>Mixing half-open and closed ranges, for example <code>mergeSort(nums, buf, mid + 1, hi)</code> in code that uses <code>[lo, hi)</code>.</p>`,
      fix: `<p>Pick one convention and write it above the method. With <code>[lo, hi)</code> the halves are <code>[lo, mid)</code> and <code>[mid, hi)</code> and the base case is <code>hi − lo &lt; 2</code>. The <code>mid + 1</code> habit from closed ranges leaves <code>nums[mid]</code> out of both halves.</p>` },
    { mistake: `<p>Recursing into both sides of a bad partition without thinking about the stack.</p>`,
      fix: `<p>With a fixed last-value pivot on sorted input the recursion goes n levels deep. A plain program running that quicksort on 50 000 sorted values with JDK 21's default 1 MB stack threw <code>StackOverflowError</code> after about 15 000 nested calls in our run. Recurse into the smaller side and loop on the larger one, which bounds the depth by log₂ n.</p>` },
    { mistake: `<p>Allocating a new buffer inside every merge.</p>`,
      fix: `<p>Each merge then allocates its own range, so one sort allocates about n log₂ n values in total, all of it garbage for the collector. Allocate one <code>int[] buf</code> of length n in the entry method and pass it down; every merge uses only its own slice <code>buf[lo..hi)</code>.</p>` },
    { mistake: `<p>"Heapsort is the best sort: O(n log n) worst case and O(1) space."</p>`,
      fix: `<p>Equal Big O, not equal speed. Recorded with JDK 21 on 10⁷ random ints, heapsort took about 2.3 s, merge sort 1.4 s, the random three-way quicksort 1.2 s and <code>Arrays.sort</code> 0.86 s, because each sift-down jumps to indices far apart in memory. At 10⁶ ints, which fit in the processor's cache, heapsort and merge sort were level at about 125 ms. Use heapsort when the memory bound matters, not by default.</p>` }
  ],
  production: `<p>Real libraries ship hybrids of these four sorts rather than one textbook algorithm. Java's <code>Arrays.sort</code> for primitive arrays is a dual-pivot quicksort that finishes small parts with insertion sort and switches to heapsort when partitioning goes too deep; its object sort is TimSort, a merge sort that finds the runs already in order, adapted from the one Tim Peters wrote for Python's <code>list.sort</code> (lesson 7.2). GCC's C++ library implements <code>std::sort</code> as introsort: quicksort with a depth limit that falls back to heapsort, finished by insertion sort. The Linux kernel's general-purpose <code>sort()</code> in <code>lib/sort.c</code> is a heapsort; its source comment explains that quicksort's exploitable quadratic worst case and extra memory make it less suitable for kernel code. When the data does not fit in memory, databases use an external merge sort: sort chunks that fit, write them to disk as runs, then merge the runs. PostgreSQL's <code>EXPLAIN ANALYZE</code> shows this as <code>Sort Method: external merge</code> with the disk space used, and as <code>quicksort</code> when the sort fits in <code>work_mem</code>. For your own work the lesson is to call the library sort, and to know which guarantee you are relying on when you choose a key, a comparator or a hand-written merge.</p>`,
  deeper: `<p><b>The lower bound in numbers.</b> log₂(n!) = n log₂ n − n log₂ e + O(log n) ≈ n log₂ n − 1.44n by Stirling's formula. For 12 values that is ⌈log₂ 479 001 600⌉ = 29 comparisons in the worst case. The same argument bounds the average: a binary tree with n! leaves has an average leaf depth of at least log₂(n!), so the bound holds for typical inputs too, not only the worst one.</p>
<p><b>Expected cost of random-pivot quicksort.</b> With distinct values, two values are compared exactly when one of them is the first pivot chosen among the values ranked between them. Summing that probability, 2/(gap + 1), over all pairs gives 2n ln n ≈ 1.39 n log₂ n expected comparisons.</p>
<p><b>Why heapify is O(n).</b> About n/2 nodes are leaves and never move, n/4 sift down at most one level, n/8 at most two, and so on. The sum n · Σ h/2<sup>h+1</sup> is at most n, so building the heap is linear. Only the n − 1 extractions cost O(log n) each.</p>
<p><b>Introsort and pattern-defeating quicksort.</b> Introsort (Musser, 1997) runs quicksort but switches to heapsort when the recursion is deeper than about 2 log₂ n, which caps the worst case at O(n log n) while keeping quicksort's speed. Pattern-defeating quicksort (Peters, 2021) adds cheap detection of sorted runs and bad splits. JDK 14 gave Java's dual-pivot quicksort the same kind of heapsort fallback (lesson 7.2).</p>
<p><b>Bottom-up merge sort</b> merges runs of width 1, 2, 4, … in passes instead of recursing; it needs no stack and is the shape of the external merge sort above. <b>Merge sort on a linked list</b> needs no buffer at all, because merging relinks nodes (LeetCode 148, M10).</p>`,
  interview: {
    answer: `<p>"For Sort an Array without the library, the constraints matter: up to fifty thousand values, and duplicates and sorted inputs are certainly in the tests. A quadratic sort would do over a billion comparisons, so I want O(n log n) on every input. I'll write merge sort on half-open ranges: a range with fewer than two values is already sorted, otherwise I sort both halves and merge them through one buffer that I allocate once. The merge invariant is that the buffer holds the smallest values of both runs in order; I take the left value on ties so it's stable, and I copy the leftovers of both runs before copying back. That's log n levels of linear work, so O(n log n) time and O(n) extra space. If extra space weren't allowed I'd switch to heapsort, which is also O(n log n) in the worst case but in place. I would not use a quicksort with a fixed pivot: on sorted input it degrades to n squared over two comparisons, and with a two-way partition all-equal input does the same. My tests would be one value, two values reversed, all equal, already sorted, and negatives."</p>`,
    followups: [
      { q: "Why is building a heap O(n) and not O(n log n)?", a: "Most nodes are near the bottom: half are leaves and do not move, a quarter sift down at most one level, an eighth at most two. The total is n times the sum of h/2^(h+1), which is at most n. Only the n − 1 extractions cost O(log n) each." },
      { q: "Can any sort beat O(n log n)?", a: "Not by comparing: a decision tree for n distinct values needs n! leaves, so its height is at least log2(n!), about n log2 n. Counting and radix sort avoid comparisons and run in O(n + k) when the keys are small integers, which is lesson 7.3." }
    ]
  },
  recall: {
    line: "Insertion: sorted prefix, O(n + inversions). Merge: buffer holds the smallest of both runs, O(n log n), n extra, stable. Quick: random pivot, three-way partition, O(n log n) expected. Heap: max-heap, root to the end, O(n log n), O(1) extra. Comparison sorts need about n log2 n comparisons.",
    cards: [
      { front: "Which cue says: write a sort yourself with a guaranteed O(n log n), and which sort do you pick?", back: "'No built-in sort', n up to about 10^5, and sorted or all-equal inputs in the tests: merge sort, or heapsort if extra space must be O(1)." },
      { front: "Invariant of the Lomuto partition while j scans?", back: "nums[lo..i) < pivot <= nums[i..j), with the pivot waiting at nums[hi]; at the end swap the pivot into i, its final place." },
      { front: "What does a last-value pivot cost on 2 000 sorted, distinct values, and what fixes it?", back: "n(n − 1)/2 = 1 999 000 comparisons. A random pivot fixes sorted input; a three-way partition also fixes all-equal input (4 000 comparisons)." },
      { front: "Why must any comparison sort make about n log2 n comparisons on some input?", back: "Its decision tree needs n! leaves, and a binary tree of height h has at most 2^h leaves, so h >= log2(n!) ≈ n log2 n − 1.44n." },
      { front: "Java pitfall that makes an insertion sort of records unstable?", back: "Shifting while a[j] >= key: a record then passes equal keys and they come out reversed. Shift only while a[j] > key." }
    ]
  },
  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): 2.3 Quicksort", url: "https://algs4.cs.princeton.edu/23quicksort/" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): 2.4 Priority queues and heapsort", url: "https://algs4.cs.princeton.edu/24pq/" },
    { title: "Java SE 21 API: java.util.Arrays", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html" }
  ],
  quick: [
    { type: "single", q: "Which sort is stable, O(n log n) on every input, and needs O(n) extra space?",
      options: [
        { t: "Merge sort", ok: true, why: "The merge takes the left value on ties (stable), every level costs O(n) for log n levels, and the buffer holds n values." },
        { t: "Heapsort", ok: false, why: "O(n log n) in the worst case with O(1) extra space, but not stable: swapping the root to the end can carry a record past an equal one." },
        { t: "Quicksort with a random pivot", ok: false, why: "O(n log n) only in expectation, not stable, and its extra space is the O(log n) stack." },
        { t: "Insertion sort", ok: false, why: "Stable and in place, but O(n²) in the worst case." }
      ] },
    { type: "short", q: "A quicksort always takes the last value of the range as its pivot. How many comparisons does it make on 2 000 distinct values that are already sorted? (a number)",
      answers: ["1999000", "1,999,000", "1 999 000"], why: "The pivot is always the maximum, so each partition compares every other value in the range and fixes only the pivot: 1999 + 1998 + … + 1 = n(n − 1)/2 = 1 999 000, the count SortLab prints." },
    { type: "single", q: "Why can no comparison sort guarantee fewer than about n log2 n comparisons?",
      options: [
        { t: "Because its decision tree needs n! leaves, and a binary tree of height h has at most 2^h leaves", ok: true, why: "So the height, the worst-case number of comparisons, is at least log2(n!) ≈ n log2 n − 1.44n." },
        { t: "Because every value must be moved log n times", ok: false, why: "The bound counts comparisons, not moves; insertion sort on sorted input moves nothing." },
        { t: "Because recursion always halves the input", ok: false, why: "Heapsort is not recursive at all and obeys the same bound; the reason is the number of possible orders." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Sort the array without built-in functions\", with n up to about 10^5 and tests that include sorted and all-equal inputs (LeetCode 912)",
      "The problem needs the inner step of a sort: the merge (counting inversions, merging sorted lists) or the partition (the k-th element, Dutch flag)",
      "A worst-case guarantee or a memory limit decides between merge sort and heapsort",
      "Equal keys must keep their input order: you need a stable sort"
    ],
    not: [
      "Not when the keys are small integers in a known range: counting or radix sort runs in O(n + k) (lesson 7.3)",
      "Not when you need only the k-th value or the top k: quickselect or a heap (lesson 7.4)",
      "Not in production code or when the interviewer allows the library: call Arrays.sort or List.sort (lesson 7.2)"
    ]
  },
  idea: "Each comparison sort fixes part of the array for good at every step: a sorted prefix (insertion), the merged smallest values (merge), a pivot in its final place (quick), or the maximum at the end (heap).",
  invariant: "// insertion sort: nums[0..i) holds the first i values in sorted order\n// Lomuto partition: nums[lo..i) < pivot <= nums[i..j), pivot waiting at nums[hi]\n// three-way: nums[lo..lt) < pivot == nums[lt..k) < nums(gt..hi], nums[k..gt] unseen",
  correctness: `<p><b>Insertion sort</b> (loop invariant). <i>Initialisation:</i> <code>nums[0..1)</code> holds one value, which is sorted. <i>Maintenance:</i> the inner loop shifts every value greater than the key one place right, so they keep their order, and stops at the first value ≤ key or at the front; the key lands between them, so <code>nums[0..i + 1)</code> is sorted and holds the same values. <i>Termination:</i> at i = n the whole array is sorted.</p>
<p><b>Merge sort</b> is proved by strong induction on the range length (lesson 4.4): both halves are shorter, so they are sorted after the recursive calls, and the merge invariant (the buffer holds the k − lo smallest values of both runs, in order) gives a sorted range when both runs are used up.</p>
<p><b>Quicksort</b> (strong induction on the range length). A range of 0 or 1 values is sorted. Otherwise, after the three-way partition <code>nums[lo..lt) &lt; pivot</code>, <code>nums[lt..gt]</code> are all equal to the pivot, and <code>nums(gt..hi] &gt; pivot</code>: every value is on the correct side of every value in the other parts, and the middle block is already in its final place. Both outer parts are strictly shorter, because the middle block contains at least the pivot, so by induction they are sorted after the recursive calls, and then the whole range is sorted. The partition loop itself keeps its invariant because each step moves <code>nums[k]</code> into the region it belongs to and shrinks the unseen part <code>nums[k..gt]</code> by one, so it ends after at most <code>hi − lo + 1</code> steps.</p>
<p><b>Heapsort.</b> Invariant of the second loop: <code>nums[0..end]</code> is a max-heap, and <code>nums(end..n)</code> holds the <code>n − end − 1</code> largest values in sorted order, each at least every value in the heap. The root is the largest heap value, so swapping it to index <code>end</code> extends the sorted suffix correctly; sift-down then restores the heap property along one path, because it swaps a parent with its larger child until the parent is at least both children.</p>`,
  cost: `<p><b>Insertion sort.</b> The outer loop runs n − 1 times. Each inner step shifts one value and removes exactly one inversion, so the total is n − 1 + I comparisons, give or take one per key, where I ≤ n(n − 1)/2 is the number of inversions: Θ(n) when sorted, Θ(n²) when reversed (1 999 000 comparisons for n = 2 000). O(1) extra space.</p>
<p><b>Merge sort.</b> T(n) = 2T(n/2) + cn: ⌈log₂ n⌉ levels, and the merges of one level touch every value once, so O(n log n) on every input. Extra: one <code>int[]</code> of n values (4n bytes) plus a recursion stack of log₂ n frames. <code>System.arraycopy</code> is a native copy, O(length).</p>
<p><b>Quicksort</b> (random pivot, three-way). A partition of a range of m values costs O(m). With random pivots the expected total is O(n log n), about 1.39 n log₂ n two-way comparisons with distinct values. The worst case, every pivot an extreme, is n + (n − 1) + … = O(n²), but with random pivots it is astronomically unlikely. All-equal input costs one pass, O(n). Recursing into the smaller side means each nested call at least halves the range, so the stack is O(log n). <code>ThreadLocalRandom.current().nextInt(lo, hi + 1)</code> is O(1).</p>
<p><b>Heapsort.</b> Heapify is O(n) (Go deeper explains why). Each of the n − 1 extractions sifts down at most log₂ n levels with two comparisons per level, so O(n log n) in every case and O(1) extra space: at most about 2n log₂ n comparisons (43 864 for n = 2 000; the worked example counts 37 637).</p>`,
  template: {
    file: "practice/templates/m07-l1.java",
    varies: `<p>What varies between problems: the <b>element type and the comparison</b> (ints with <code>&lt;</code>, objects with a comparator), the <b>partition</b> (Lomuto for clarity, Hoare for fewer swaps, three-way when duplicates are likely), what the <b>merge</b> does besides merging (count inversions, as in lesson 4.4 and LeetCode 315), and which sort the <b>constraints</b> ask for: stability needs merge or insertion, O(1) extra space with a worst-case bound needs heapsort.</p>`
  },
  trace: {
    widget: "sorting", engine: "quick",
    input: { nums: [6, 3, 8, 2, 7, 4] },
    intro: `<p>This is quicksort with the Lomuto partition and the last value as pivot, the textbook version, so every step can be predicted (the template's random pivot changes only which value is chosen). For each scan step, predict whether <code>nums[j]</code> joins the part left of <code>i</code>; at the end of each partition, predict where the pivot lands. Watch the swap count.</p>`,
    second: { input: { nums: [1, 2, 3, 4] }, columns: ["lo", "hi", "pivot", "i"],
      intro: `<p>Now trace an input that is already sorted, without the visualiser: one row each time <code>i</code> moves or a new partition starts. Then count how many values each partition puts in their final place, and how many comparisons the whole sort makes.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete the random-pivot, three-way quicksort from the template",
    code: "private static void quickSort(int[] nums, int lo, int hi) {\n    while (lo < hi) {\n        swap(nums, lo, ThreadLocalRandom.current().nextInt(lo, [[1]]));\n        int pivot = nums[lo], lt = lo, k = lo, gt = hi;\n        while (k [[2]] gt) {\n            if (nums[k] < pivot) swap(nums, lt++, k++);\n            else if (nums[k] > pivot) swap(nums, k, [[3]]);\n            else k++;\n        }\n        if (lt - lo < hi - gt) {\n            quickSort(nums, lo, [[4]]);\n            lo = gt + 1;\n        } else {\n            quickSort(nums, gt + 1, hi);\n            hi = lt - 1;\n        }\n    }\n}",
    blanks: [
      { answer: "hi + 1", options: ["hi + 1", "hi", "hi - lo"], why: "nextInt(origin, bound) never returns the bound, so hi + 1 is needed for hi itself to be a possible pivot. With hi the last value can never be chosen; with hi - lo the index can fall outside [lo, hi]." },
      { answer: "<=", options: ["<=", "<", "!="], why: "When k == gt, nums[gt] has not been looked at yet. With < the loop stops one value early and leaves it unclassified, which breaks the three-way invariant." },
      { answer: "gt--", options: ["gt--", "--gt", "gt"], why: "Swap the large value into position gt, then shrink the right part. --gt swaps with gt − 1 and skips nums[gt] without looking at it; gt alone never shrinks the unseen part, so the loop can run for ever." },
      { answer: "lt - 1", options: ["lt - 1", "k - 1", "gt"], why: "nums[lt..gt] all equal the pivot and are final, so the left part ends at lt − 1. When the loop ends k − 1 equals gt, so k - 1 and gt both include the equal block: on all-equal input the call would get the same range again and recurse until the stack overflows." }
    ]
  },
  ladder: {
    warmup: ["P0075"],
    core: ["P0912"],
    stretch: ["P0023"],
    disguised: ["P0315"],
    deeper: [
      { title: "CSES 1621 Distinct Numbers (sort with your own merge sort, then count changes)", url: "https://cses.fi/problemset/task/1621" },
      { title: "CSES 2183 Missing Coin Sum (sort first, then one pass)", url: "https://cses.fi/problemset/task/2183" }
    ]
  },
  bugs: [{ ref: "P0912#w2" }, { ref: "P0912#w3" }, { ref: "P0912#w1" }, { ref: "P0912#w4" }],
  whatIf: [
    { q: "What if the input is almost sorted, with only a few values out of place?", a: "Insertion sort costs O(n + inversions), close to linear here, and run-detecting sorts such as TimSort are close to n comparisons. A fixed-pivot quicksort is at its worst on exactly this input." },
    { q: "What if extra memory is not allowed at all, but the worst case must still be O(n log n)?", a: "Heapsort: the heap lives inside the array, so it needs O(1) extra space. Merge sort needs an n-value buffer, and quicksort's worst case is quadratic." },
    { q: "What if the values arrive as a linked list?", a: "Merge sort: it needs no random access, and merging relinks nodes, so it needs no buffer. Quicksort and heapsort rely on jumping to an index in O(1)." },
    { q: "What if the data is far larger than memory?", a: "External merge sort: sort chunks that fit in memory, write each to disk as a sorted run, then merge the runs with a heap that holds one value per run (k-way merge, M12)." }
  ],
  contrast: {
    pattern: "linear-sort",
    text: `<p><b>Comparison sort or counting?</b> Ask what you know about the keys. If all you can do is compare two of them (strings, arbitrary ints, objects with a comparator), a comparison sort is the tool and O(n log n) is the best possible. If the keys are small integers in a known range (ages, coach numbers, letters, counts up to n), count them instead: O(n + k), with no comparison at all, beats the n log n bound because the bound only applies to sorts that compare. LeetCode 912 allows both, since its values lie in a range of 10⁵ + 1, and lesson 7.3 shows the counting version.</p>`
  }
};
