// Lesson 12.3 · Top-k and the k-th element. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m12-l3/. TopKTiming.java is compiled by the tools but not run, because times
// differ between runs; the times quoted in the lesson come from two runs on the course machine.
const gate = (y, arrive, arriveTone, root, kept, verdict) => `<rect class="${arriveTone}" x="8" y="${y}" width="128" height="38" rx="6"/><text class="t" x="72" y="${y + 24}" text-anchor="middle">${arrive}</text>
<path class="ar" d="M 140 ${y + 19} L 170 ${y + 19}"/>
<rect class="c-alt" x="176" y="${y}" width="118" height="38" rx="6"/><text class="t" x="235" y="${y + 24}" text-anchor="middle">${root}</text>
${kept.map((v, i) => `<rect class="${i === 0 ? "c-hl" : "c-box"}" x="${330 + i * 92}" y="${y}" width="84" height="38" rx="6"/><text class="t" x="${372 + i * 92}" y="${y + 24}" text-anchor="middle">${v}</text>`).join("")}
<text class="t-s" x="8" y="${y + 60}">${verdict}</text>`;

export default {
  id: "m12-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m12-l2", "m07-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>To find the k largest values you do not have to sort everything. Keep only the best k seen so far, in a small heap whose top is the weakest of them. Each new value either beats that weakest one and takes its place, or is ignored. At the end the heap holds the top k, and its top is the k-th largest value.</p>`,
  analogy: {
    text: `<p>Rail Saathi's "Station of the Year" shortlist has room for k stations. The panel keeps the weakest shortlisted station in mind. A new nominee is compared only with that one: if it is better, the weakest drops out and the nominee is in; if not, the nominee is turned away after one comparison.</p>`,
    limit: `<p>A panel can read its whole shortlist in rank order at a glance; the heap knows only its weakest member cheaply, so listing the shortlist in order still costs a sort of the k entries.</p>`
  },
  how: `<p><b>The heap of size k.</b> To keep the k <i>largest</i> values, the heap must make the <i>smallest</i> kept value easy to throw out, so it is a <b>min-heap</b>. For each value: offer it, and if the heap now holds k + 1 values, poll once. The value polled is the smallest of k + 1 candidates, and at least k values are bigger than it, so it cannot be among the k largest. After the last value the heap holds exactly the k largest (duplicates count separately), and its root, the smallest of them, is the <b>k-th largest</b>. For the k <i>smallest</i> or the k <i>closest</i>, flip the order: a <b>max-heap</b> of size k by that key, whose root is the worst of the kept k.</p>
<p><b>Compare with the root first.</b> Once the heap is full, a value that is not bigger than the root would be offered and polled straight back out. Checking <code>x &gt; heap.peek()</code> first turns most values into a single comparison. On a million random values with k = 10, offer-then-poll made 7 999 784 comparisons and compare-with-peek made 1 000 594 (<code>TopKCount.java</code>). The check is only valid when the heap already holds k values: before that, every value must go in, or <code>[5, 3, 1]</code> with k = 2 returns 5 instead of 3 (Try it). For the strict comparison: a value equal to the root changes nothing, so it may be skipped.</p>
<p><b>Getting the top k out.</b> The heap's array is not sorted. Sort the k values (O(k log k)), or poll them into an array from the back: polls come out smallest first.</p>
<p><b>Top k by frequency</b> (347): count with <code>freq.merge(x, 1, Integer::sum)</code>, then run the size-k min-heap over the distinct values, ordered by count with the key as a tie-break so the order is total. That costs O(n + d log k) for d distinct values. Lesson 7.4's buckets by count do it in O(n), because a count is an integer from 1 to n.</p>
<p><b>Heap, quickselect or sort for the k-th largest?</b></p>
<table>
<thead><tr><th></th><th>Heap of size k</th><th>Quickselect (7.4)</th><th>Sort</th></tr></thead>
<tbody>
<tr><td>Time</td><td>O(n log k) worst case</td><td>O(n) expected, O(n²) worst</td><td>O(n log n)</td></tr>
<tr><td>Extra space</td><td>O(k)</td><td>O(1) (it reorders the input)</td><td>in place for <code>int[]</code>, apart from merge buffers it may allocate</td></tr>
<tr><td>Values arriving over time</td><td>yes: the answer after every value</td><td>no: needs all values at once</td><td>no</td></tr>
<tr><td>Input must stay unchanged</td><td>yes</td><td>copy it first</td><td>copy it first</td></tr>
<tr><td>Comparisons, n = 10⁶, k = 10</td><td>1 000 594</td><td>2 116 849</td><td>18 640 739</td></tr>
<tr><td>Comparisons, k = 100 000</td><td>8 381 912</td><td>2 593 806</td><td>18 640 739</td></tr>
</tbody>
</table>
<p>The counts come from <code>TopKCount.java</code> (deterministic, seeded). Times follow the same shape: in two runs of <code>TopKTiming.java</code> on JDK 21 with n = 10⁶, the peek-first heap took about 3 to 12 ms for k ≤ 1 000 and about 70 ms for k = 100 000; quickselect, including the copy of the array, took 8 to 13 ms for every k; and <code>Arrays.sort</code> on a copy took 74 to 94 ms. So: a small k or a stream means a heap; a large k with everything in memory means quickselect; needing the whole order means a sort.</p>
<p><b>Streams.</b> A heap of size k answers "the k-th largest so far" after every value in O(log k), with O(k) memory however long the stream runs; this is LeetCode 703's design, where the constructor's initial array goes through the same step as every later value. What it cannot do is answer a different k later, or the median: a running median needs two heaps (lesson 12.4).</p>
<p><b>When k is close to n.</b> A heap of size k then costs nearly n log n. The k-th largest is also the (n − k + 1)-th smallest, so keep a max-heap of the n − k + 1 smallest values instead, or use quickselect.</p>`,
  diagrams: [
    {
      id: "topk-gate", title: "The root is the gate: a new value must beat the weakest of the k kept",
      alt: "A min-heap keeps the 3 highest Tatkal fares. First row: the fare 1890 arrives while the heap holds 890, 1450 and 2210 with 890 at the root. 1890 is bigger than the root, so 890 is polled and 1890 is offered; the new root is 1450. Second row: later the fare 640 arrives while the heap holds 1890, 2210 and 2210 with 1890 at the root. 640 is not bigger than the root, so it is ignored after one comparison.",
      svg: `<svg viewBox="0 0 620 220" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="18">arriving fare</text><text class="t-s" x="176" y="18">the root (weakest kept)</text><text class="t-s" x="330" y="18">the k = 3 values kept, root first</text>
${gate(28, "1890 arrives", "c-hl", "root 890", [890, 1450, 2210], "1890 > 890: poll 890 and offer 1890; the heap becomes 1450, 1890, 2210 and the new root is 1450.")}
${gate(122, "640 arrives", "c-mute", "root 1890", [1890, 2210, 2210], "640 &lt;= 1890: it cannot be in the top 3, so it is ignored after one comparison with peek().")}
</svg>`
    }
  ],
  example: {
    title: "Tatkal fares and punctual trains, then the cost of three methods",
    tabs: [
      { label: "TopFares.java", file: "practice/examples/m12-l3/TopFares.java",
        output: "3rd highest fare after each booking: - - 890 890 1450 1890 1890 2210\ntop 3 fares: [2500, 2210, 2210]\nclosest to on time: [22691 (0), 12002 (3), 12139 (-3)]\n" },
      { label: "TopKCount.java", file: "practice/examples/m12-l3/TopKCount.java",
        output: "comparisons (n = 1 000 000)              k = 10    k = 1 000  k = 100 000\nheap of size k: offer, then poll      7,999,784   25,926,330   38,997,794\nheap of size k: compare with peek     1,000,594    1,131,488    8,381,912\nquickselect                           2,116,849    2,120,812    2,593,806\nsort, then index n - k               18,640,739   18,640,739   18,640,739\nall four methods return the same k-th largest: true\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 TopFares.java</code>. <b>TopFares</b> streams eight Tatkal fares between Mumbai and Ahmedabad through a min-heap of size 3; after each booking it prints the third highest fare so far, the threshold a fare must beat to enter the top three. The duplicate 2210 counts twice. The second half keeps the three runs with the smallest absolute delay in a <i>max</i>-heap of size 3, whose comparator is <code>closer.reversed()</code>: here reversing the whole chain is exactly right, because the worst of the three kept must sit on top. Three runs tie at 3 minutes, and the train number decides. <b>TopKCount</b> counts comparisons through a counting comparator on a million seeded random ints: the plain heap pays two heap operations for every value, the peek-first heap mostly one comparison, quickselect about 2n whatever k is, and the sort about n log₂ n. A comparison through a boxed <code>Integer</code> comparator costs more than a primitive <code>&lt;</code>, so use the counts to compare shapes, not to predict exact times.</p>`
  },
  tryIt: [
    { type: "choose", q: `<p>Rail Saathi wants the 5 trains with the <b>smallest</b> delays from 10⁶ reports that arrive one at a time. Which structure keeps the answer up to date with O(5) memory?</p>`,
      options: [
        { t: "A max-heap of size 5 ordered by delay: poll whenever it holds 6", ok: true, why: "The root is the worst of the five kept, the one to evict when a smaller delay arrives. O(log 5) per report." },
        { t: "A min-heap of size 5 ordered by delay: poll whenever it holds 6", ok: false, why: "poll would remove the smallest delay, the best train, so the heap would end up holding large delays." },
        { t: "A min-heap of all 10⁶ reports, polled 5 times at the end", ok: false, why: "Correct at the end, but it holds every report (O(n) memory) and gives no answer while reports are still arriving." },
        { t: "Quickselect over the reports", ok: false, why: "Quickselect needs all values in memory at once and reorders them; it cannot update after each report." }
      ] },
    { type: "fixbug", q: `<p>This k-th largest method returns 5 for <code>[5, 3, 1]</code> and k = 2; the answer is 3. Rewrite the first line of the loop body so that the method is correct.</p>`,
      code: "PriorityQueue<Integer> heap = new PriorityQueue<>();\nfor (int x : nums) {\n    if (heap.isEmpty() || x > heap.peek()) {\n        heap.offer(x);\n        if (heap.size() > k) heap.poll();\n    }\n}\nreturn heap.peek();",
      answer: "if (heap.size() < k || x > heap.peek()) {",
      accept: ["if (heap.size() < k || x > heap.peek()) {", "if (heap.size() < k || x > heap.peek())", "heap.size() < k || x > heap.peek()"],
      explain: `<p>The root is a valid gate only once the heap holds k values. With one value in the heap, 3 and then 1 are compared with 5 and skipped, so the heap never fills. Every value must go in while <code>heap.size() &lt; k</code>; after that, only values bigger than the root. <code>PeekBug.java</code> prints <code>buggy: 5, fixed: 3</code>. The same bug in the stream version is P0703#w3.</p>` },
    { type: "predict", q: `<p>A min-heap keeps the 3 largest values: for each of 30, 10, 20, 40, 10 and 50 it offers the value and polls once if the size becomes 4. What does <code>System.out.println(heap)</code> print at the end?</p>`,
      answer: "[30, 50, 40]", accept: ["[30, 50, 40]", "30, 50, 40", "30 50 40"],
      explain: `<p>The kept values are 30, 40 and 50, and 30, the third largest, is the root. Their array order comes from the last steps: before 50 arrives the heap is <code>[20, 30, 40]</code>; offering 50 gives <code>[20, 30, 40, 50]</code>; polling 20 moves 50 to the root, where it swaps with its smaller child 30, giving <code>[30, 50, 40]</code>. <code>KeepThree.java</code> prints exactly that: a correct top 3, not in sorted order.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m12-l3/PeekBug.java", run: true, output: "buggy: 5, fixed: 3\n" },
    { file: "practice/examples/m12-l3/KeepThree.java", run: true, output: "[30, 50, 40]\n" },
    { file: "practice/examples/m12-l3/TopKTiming.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Keeping the k largest values in a max-heap.</p>`,
      fix: `<p>Then <code>poll</code> throws away the largest value, the best candidate, and the heap ends up with the k smallest. The value to evict is the weakest of the kept ones, so for the k largest the root must be the smallest: the default min-heap. P0703#w1 is this bug.</p>` },
    { mistake: `<p>Comparing with <code>peek()</code> before the heap holds k values.</p>`,
      fix: `<p>The root is a gate only for a full heap. Fill to k unconditionally, then compare: <code>if (heap.size() &lt; k) offer; else if (x &gt; heap.peek()) { poll; offer; }</code>.</p>` },
    { mistake: `<p>Returning the heap's contents as "the top k in order".</p>`,
      fix: `<p><code>new ArrayList&lt;&gt;(heap)</code> is in array order (<code>[30, 50, 40]</code> in Try it). If the order matters, sort the k values or poll them into the result from the back.</p>` },
    { mistake: `<p>Removing duplicates because "the 2nd largest of [4, 4, 4] must be smaller than 4".</p>`,
      fix: `<p>The k-th largest means the k-th position in descending sorted order, so duplicates count: it is 4. Only problems that say "distinct", such as Third Maximum Number (414), need a set.</p>` },
    { mistake: `<p>Using a heap of size k when k is a large fraction of n, such as the median of 10⁶ values in memory.</p>`,
      fix: `<p>The heap then costs nearly n log n: 70 ms against 9 ms for quickselect at k = 100 000 in the timing runs. Use quickselect for one answer on data in memory, or keep the n − k + 1 smallest in a max-heap if k is close to n.</p>` }
  ],
  production: `<p>Top-k with a small heap is what search engines and databases run when you ask for "the best ten". Apache Lucene, the library under Elasticsearch and Solr, collects the best-scoring documents in a fixed-size heap of hits (<code>HitQueue</code>, built on Lucene's own <code>PriorityQueue</code>); its <code>insertWithOverflow</code> compares a new hit with the weakest kept one first and, if it wins, replaces the top and sifts down once instead of a poll plus an offer. PostgreSQL runs <code>ORDER BY … LIMIT k</code> with a bounded heap: the source comment explains that it reverses the sort direction so that the largest kept row sits at the root, where it can be discarded cheaply, and that most input rows are then rejected with a single comparison; <code>EXPLAIN ANALYZE</code> reports this as "top-N heapsort". The same shape appears in monitoring ("the 20 slowest endpoints in the last hour") and in recommendation systems that score many candidates and keep the best few. When the stream is too large even to count every key exactly, systems switch to approximate "heavy hitters" sketches such as Count-Min with a small heap of candidates, trading a bounded error for fixed memory. For Rail Saathi, "the 10 most delayed trains right now" or "the 5 busiest stations today" are exactly this heap.</p>`,
  deeper: `<p><b>How often the peek-first heap really changes.</b> On values in random order, the i-th value enters the heap only if it is among the k largest of the first i values, which happens with probability k / i. The expected number of entries is therefore about k + Σ<sub>i=k+1..n</sub> k / i ≈ k(1 + ln(n / k)): about 125 entries for k = 10 and n = 10⁶. Every other value costs one comparison, which is why <code>TopKCount</code> measured barely more than n comparisons. On values in increasing order every value enters, so the worst case stays O(n log k).</p>
<p><b>Lucene's updateTop.</b> When the new value beats the root, poll then offer does two sift operations. Writing the new value into the root and sifting it down once does the same job in one pass; <code>PriorityQueue</code> has no such method, but your own array heap can have one.</p>
<p><b>The k smallest from a sorted structure: a frontier heap.</b> For K Pairs with Smallest Sums (373) or the k-th smallest in a sorted matrix (378), the candidates come with a natural "next" (the pair to the right, the cell below). Start the heap with the first candidate of each row; each poll pushes that candidate's successor. After k polls you have the k smallest, in O(k log k) or O(k log rows), without generating all candidates. It is the k-way merge of lesson 12.4 stopped after k items.</p>
<p><b>Partial sorting.</b> The top k <i>in order</i> costs O(n log k) with the heap plus O(k log k) to sort them, or O(n + k log k) expected with quickselect at index n − k followed by a sort of the last k slots. C++ offers both as <code>partial_sort</code> and <code>nth_element</code>; Java offers neither, so you write them.</p>
<p><b>A worst-case guarantee.</b> Quickselect's O(n²) worst case is unlikely with random pivots but possible; the heap's O(n log k) and the median-of-medians O(n) are guaranteed on every input.</p>`,
  interview: {
    answer: `<p>"The simple answer is to sort and take index n minus k, which is n log n. I can do better because I only need the top k. I keep a min-heap of at most k values: its root is the weakest value I've kept, so it's the one to throw out. For each value, while the heap has fewer than k values I just add it; after that, I compare with the root, and only if the new value is bigger do I poll the root and offer the new one. The invariant is that after each value the heap holds the k largest values seen so far, so at the end the root is the k-th largest; duplicates count, so I don't dedupe. Each step is O(log k), so O(n log k) time and O(k) space, and on random data most values cost one comparison. It also works on a stream: I can answer after every value, which quickselect can't, because quickselect needs the whole array, reorders it and is O(n) only in expectation. So: a stream or small k, the heap; everything in memory and one answer, quickselect; the whole order, sort. For the k smallest or closest I'd flip it to a max-heap of size k."</p>`,
    followups: [
      { q: "How would you return the top k in descending order?", a: "Poll the heap k times into an array from the back: the polls come out smallest first, so writing them at index k − 1 down to 0 gives descending order. That adds O(k log k)." },
      { q: "What if k is 900 000 out of a million?", a: "A heap of 900 000 is almost a full sort. The k-th largest is the 100 001st smallest, so I'd keep the 100 001 smallest in a max-heap instead, or, with all the data in memory, use quickselect, which is O(n) expected whatever k is." }
    ]
  },
  recall: {
    line: "Top k largest: a min-heap of size k (fill to k, then replace the root only when x > peek); the root is the k-th largest; O(n log k) time, O(k) space, works on streams. k smallest or closest: a max-heap of size k.",
    cards: [
      { front: "Which cue points to a heap of size k?", back: "'The k largest / smallest / closest / most frequent', 'the k-th largest', especially when values arrive over time or k is much smaller than n." },
      { front: "Invariant of the size-k min-heap for the k largest?", back: "After each value the heap holds the k largest values seen so far (all of them while fewer than k have arrived), so the root is the k-th largest." },
      { front: "Heap of size k against quickselect: costs and when to pick which?", back: "Heap: O(n log k) worst case, O(k) space, streams, input untouched. Quickselect: O(n) expected (O(n²) worst), O(1) extra, needs all data and reorders it. Small k or a stream: heap; large k in memory: quickselect." },
      { front: "Java trap in the peek-first version of top k?", back: "Comparing x > heap.peek() before the heap holds k values skips values that belong in the top k ([5, 3, 1], k = 2 returns 5). Fill to k first." }
    ]
  },
  references: [
    { title: "Apache Lucene source: org.apache.lucene.util.PriorityQueue (insertWithOverflow, updateTop)", url: "https://github.com/apache/lucene/blob/main/lucene/core/src/java/org/apache/lucene/util/PriorityQueue.java" },
    { title: "PostgreSQL source: tuplesort.c (the bounded heap behind top-N heapsort)", url: "https://github.com/postgres/postgres/blob/master/src/backend/utils/sort/tuplesort.c" },
    { title: "CP-Algorithms: K-th order statistic in O(N)", url: "https://cp-algorithms.com/sequences/k-th.html" }
  ],
  quick: [
    { type: "single", q: "You keep the 10 largest values of a stream. Which heap, and which value does it evict?",
      options: [
        { t: "A min-heap of size 10; it evicts its root, the smallest of the 11 candidates", ok: true, why: "At least 10 candidates are bigger than the root, so it cannot be in the top 10." },
        { t: "A max-heap of size 10; it evicts its root, the largest", ok: false, why: "That throws away the best value and keeps the 10 smallest." },
        { t: "A min-heap of all values; it evicts nothing", ok: false, why: "Correct at the end but O(n) memory, and the 10 largest are at the bottom of a min-heap." }
      ] },
    { type: "short", q: "A min-heap of size 3 has seen 4, 9, 1, 7 and 6. What is its root? (a number)",
      answers: ["6", "six"], why: "The three largest of the five values are 9, 7 and 6, and the root is the smallest of them: 6, the 3rd largest." },
    { type: "single", q: "What does finding the k-th largest of n values cost with a heap of size k?",
      options: [
        { t: "O(n log k) time and O(k) extra space", ok: true, why: "n steps, each at most one offer and one poll on a heap of at most k + 1 values." },
        { t: "O(n log n) time and O(n) space", ok: false, why: "That is a sort, or a heap of all n values; the heap never holds more than k + 1." },
        { t: "O(n) time in the worst case", ok: false, why: "That is median of medians; quickselect is O(n) only in expectation, and the heap is O(n log k)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The k largest / smallest / closest / most frequent\", or \"the k-th largest\", with k much smaller than n",
      "Values arrive one at a time and the answer is needed after each one (\"add returns the k-th largest so far\")",
      "The input must not be reordered, or memory for all n values is not available",
      "A worst-case bound is required, so quickselect's O(n²) worst case is not acceptable"
    ],
    not: [
      "Not when all data is in memory, one answer is needed and k is a large fraction of n: quickselect is O(n) expected (7.4)",
      "Not for top k by frequency when counts are 1..n and O(n) is wanted: buckets by count (7.4)",
      "Not for the median of a stream: two heaps (12.4); a fixed-size heap knows only one rank"
    ]
  },
  idea: "Keep the k best candidates in a heap whose root is the worst of them, so each new value either replaces the root or is rejected with one comparison.",
  invariant: "// after each value: heap holds the k largest values seen so far (all of them while fewer than k), so heap.peek() is the k-th largest",
  correctness: `<p><b>Loop invariant:</b> after processing the first i values, the heap holds the min(i, k) largest of them (as a multiset). <i>Initialisation:</i> before any value, the heap is empty, the 0 largest of nothing. <i>Maintenance:</i> while fewer than k values have arrived, every value is offered, so the heap holds all of them. Once it holds k, a new value x either is at most the root r, or bigger. If x ≤ r, then k kept values are at least x, so x is not needed among the k largest of the first i + 1 values (if x = r, either copy may be kept, and the multiset of values is the same). If x &gt; r, the k largest of the first i + 1 values are the old k minus r plus x: r is the smallest of k + 1 candidates and at least k of them are at least r. Polling r and offering x makes the heap exactly that set. The offer-then-poll version reaches the same set, because it polls the smallest of the k + 1. <i>Termination:</i> after all n values the heap holds the k largest, and heap order puts their minimum, the k-th largest overall, at the root.</p>
<p><b>The k smallest with a max-heap</b> is the same argument with the order reversed: the root is the largest kept value, and a value enters only if it is smaller.</p>`,
  cost: `<p><b>Per value:</b> a <code>size()</code> and a <code>peek()</code>, both O(1); when the value enters, one <code>poll</code> and one <code>offer</code> on a heap of at most k + 1 values, O(log k) each. <b>Total:</b> O(n log k) time in the worst case (every value enters on increasing input), about n + k(1 + ln(n / k)) heap entries on random input. <b>Space:</b> O(k): the heap's array plus k boxed <code>Integer</code>s (values from −128 to 127 are shared from the cache); the input is not copied or changed. <b>Output in order:</b> k polls, O(k log k), or a sort of the k values. <b>Top k by frequency:</b> n <code>HashMap.merge</code> calls, O(1) expected each, then d offers and polls on a heap of at most k + 1 entries: O(n + d log k) time and O(d) space for the map. <b>Measured:</b> for n = 10⁶ the peek-first heap made 1.0·10⁶ comparisons at k = 10 and 8.4·10⁶ at k = 10⁵; quickselect about 2.1·10⁶ to 2.6·10⁶; a full sort 18.6·10⁶.</p>`,
  template: {
    file: "practice/templates/m12-l3.java",
    varies: `<p>What varies between problems: the <b>direction</b> (a min-heap to keep the largest, a max-heap to keep the smallest or closest), the <b>key</b> (the value, a squared distance in a <code>long</code>, a count from a <code>HashMap</code>), the <b>tie rule</b> that makes the comparator a total order, and what you <b>return</b>: the root (the k-th value), the k items in any order, or the k items sorted. In a stream design such as 703 the heap becomes a field and the loop body becomes the method that every call uses, the constructor included.</p>`
  },
  trace: {
    widget: "heap", engine: "top-k",
    input: { nums: [42, 17, 63, 8, 55, 71, 30, 66], k: 4 },
    intro: `<p>This is the offer-then-poll version with k = 4. Before each step, predict the root after the offer, and which value the poll drops once the heap holds five. Look at what happens to 30: it is offered and immediately dropped again, which is the wasted work that comparing with the root first avoids.</p>`,
    second: { input: { nums: [5, 9, 2, 9, 7, 1], k: 2 }, columns: ["x", "heap", "returns"],
      intro: `<p>Now trace a second input by hand with k = 2. Write one row after each offer and one after each poll, with the heap as <code>PriorityQueue</code> prints it (its internal array), and the returned value in the last row. The two 9s are separate values.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the k-th largest with a heap of size k",
    code: "PriorityQueue<Integer> heap = [[1]];\nfor (int x : nums) {\n    if ([[2]]) heap.offer(x);\n    else if (x [[3]] heap.peek()) {\n        heap.poll();\n        heap.offer(x);\n    }\n}\nreturn [[4]];",
    blanks: [
      { answer: "new PriorityQueue<>()", options: ["new PriorityQueue<>()", "new PriorityQueue<>(Comparator.reverseOrder())", "new PriorityQueue<>((a, b) -> b - a)"], why: "Keeping the k largest needs the smallest kept value at the root: the default min-heap. A reversed order makes a max-heap, which keeps the k smallest instead (P0703#w1), and the subtraction can also overflow." },
      { answer: "heap.size() < k", options: ["heap.size() < k", "heap.isEmpty()", "heap.size() <= k"], why: "Fill the heap to exactly k first. isEmpty() starts comparing with the root after one value and skips values that belong in the top k (P0703#w3); <= k lets the heap grow to k + 1." },
      { answer: ">", options: [">", "<", "!="], why: "Only a value bigger than the root changes the top k. With < every smaller value replaces the root, so the heap drifts towards the smallest values; with != smaller values get in as well. (>= would be correct but wasteful: a value equal to the root changes nothing.)" },
      { answer: "heap.peek()", options: ["heap.peek()", "heap.size()", "nums[k - 1]"], why: "The root is the smallest of the k largest, which is the k-th largest. heap.size() is k, not a value, and nums[k - 1] is the k-th value of the input in its original order." }
    ]
  },
  ladder: {
    warmup: ["P0703"],
    core: ["P0215", "P0347", "P0973"],
    stretch: ["P0373"],
    disguised: ["P0378"],
    deeper: [
      { title: "AtCoder ABC 234 D Prefix K-th Max (the k-th largest after every prefix)", url: "https://atcoder.jp/contests/abc234/tasks/abc234_d" },
      { title: "CSES 1196 Flight Routes (the k shortest routes: a heap of candidate routes)", url: "https://cses.fi/problemset/task/1196" }
    ]
  },
  bugs: [{ ref: "P0703#w1" }, { ref: "P0703#w2" }, { ref: "P0703#w3" }],
  whatIf: [
    { q: "What if the k-th largest is asked after every value of an endless stream?", a: "Keep the heap as state: each value costs O(log k) and memory stays O(k). Quickselect and sorting both need the whole input and cannot answer between values." },
    { q: "What if the question becomes the median, the n/2-th largest, of the stream?", a: "k now grows with n and a fixed-size heap cannot follow it. Two heaps, a max-heap of the lower half and a min-heap of the upper half, keep the median at their tops (lesson 12.4)." },
    { q: "What if the values are distances from a point and coordinates go up to 10⁹?", a: "x² + y² overflows an int (and a sum of two squares near 10¹⁸ is close to the long limit). Compare squared distances as long, never as double sqrt, and never by subtraction." },
    { q: "What if the candidates are pair sums from two sorted arrays and there are n · m of them?", a: "Do not generate all of them. A frontier heap starts with (i, 0) for each row i and pushes (i, j + 1) after polling (i, j): the k smallest sums cost O(k log n) (373)." }
  ],
  contrast: {
    pattern: "quickselect",
    text: `<p><b>Heap of size k or quickselect?</b> Both find the k-th largest without a full sort. Look at how the data arrives and what you may do with it. All values in memory, reordering allowed, one answer: quickselect, O(n) expected with O(1) extra space, and best when k is a sizeable fraction of n. Values arriving over time, an input that must not change, very little memory, k much smaller than n, or a worst-case bound: the heap, O(n log k) on every input with O(k) space. A statement with "after each", "stream" or "add() returns" settles it for the heap.</p>`
  }
};
