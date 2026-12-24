// Lesson 12.1 · The binary heap from scratch. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m12-l1/; the PriorityQueue details were checked against the JDK 21 source
// (java.base/java/util/PriorityQueue.java in the Corretto 21.0.13 src.zip, the same as openjdk/jdk21u).
const H = [825, 905, 850, 1015, 1100, 1200];
const POS = [[300, 40], [165, 105], [435, 105], [95, 170], [235, 170], [365, 170]];
const toneOf = i => (i === 1 ? "c-hl" : i === 3 || i === 4 ? "c-alt" : "c-box");
const LV = [[220], [110, 330], [55, 165, 275, 385], [27.5, 82.5, 137.5, 192.5, 247.5, 302.5, 357.5, 412.5]];

export default {
  id: "m12-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m07-l1", "m03-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A heap keeps a changing collection so that the smallest item is always at the front, without keeping everything sorted. It stores the items in an ordinary array that is read as a tree, where every parent is no bigger than its children. Adding an item, or removing the smallest one, repairs only one path between the top and the bottom of that tree, so each costs about log₂ n steps: 20 for a million items.</p>`,
  analogy: {
    text: `<p>Think of the railway zones' cricket knockout. The champion sits at the top of the bracket, and every match winner sits above the two teams it beat. When the champion withdraws, nobody replays the whole tournament: only the matches along the champion's own path are played again, about log₂ n of them. A heap repairs itself the same way, along one path.</p>`,
    limit: `<p>A bracket copies each winner upwards and needs about 2n slots, and a winner has beaten everything below it; a heap stores each item exactly once, and a parent only has to be no bigger than its own two children, with no rule at all between cousins.</p>`
  },
  how: `<p><b>The array is the tree.</b> A binary heap of n items is a <i>complete</i> binary tree: every level is full except perhaps the last, which fills from the left. Such a tree fits in an array with no pointers. Write it level by level: the root at index 0, then its two children, then their four children, and so on. Then the children of index i are <code>2i + 1</code> and <code>2i + 2</code>, and the parent of index i &gt; 0 is <code>(i − 1) / 2</code> with integer division (diagram). The height, the number of edges from the root to the deepest leaf, is ⌊log₂ n⌋: 19 for a million items.</p>
<p><b>Heap order.</b> In a min-heap every parent is at most its children: <code>heap[(i − 1) / 2] &lt;= heap[i]</code> for every i ≥ 1. Following any path down the values never decrease, so <code>heap[0]</code> is the minimum. Nothing else is ordered: siblings and cousins can be in any order, so the array is usually <i>not</i> sorted. Offering 7, 3, 9 and 1 gives <code>[1, 3, 9, 7]</code>. A max-heap flips the rule and keeps the maximum at index 0.</p>
<p><b>offer: add at the end, then sift up.</b> Write the new value into the first free slot, index <code>size</code>, which keeps the tree complete. Only one pair can now be out of order: the new value and its parent. While the parent is bigger, swap them and continue from the parent's index. The value climbs at most the height, so offer is O(log n). Equal values never swap.</p>
<p><b>poll: take the root, move the last leaf up, then sift down.</b> Save <code>heap[0]</code>, move the last item into the root and shrink the size. Now the root may be bigger than its children. Swap it with the <i>smaller</i> child while that child is smaller than it, and continue from the child's index. Choosing the smaller child is what makes the swap safe: the child that moves up becomes the parent of the other child, so it must be the smaller of the two. Again at most the height: O(log n). <code>peek</code> just reads <code>heap[0]</code>, O(1). You can step through both in the visualisers for <a href="#/dev/widgets?e=heap/insert&amp;input={values:[5,3,8,1,4,2]}">offers with sift-up</a> and <a href="#/dev/widgets?e=heap/poll&amp;input={heap:[1,3,2,7,4,5,9],times:3}">polls with sift-down</a>.</p>
<p><b>Building a heap from n items.</b> Offering them one by one costs up to ⌊log₂ 1⌋ + ⌊log₂ 2⌋ + … + ⌊log₂ n⌋ swaps, about n log₂ n: 17 951 445 swaps for a million values in decreasing order (worked example). Floyd's <i>heapify</i> (1964) does better. Leaves are heaps of one item already, and the last non-leaf is the parent of the last index, <code>n / 2 − 1</code>. Sift down every non-leaf from <code>n / 2 − 1</code> back to 0. When the loop reaches an index, both of its subtrees are heaps already, which is exactly what sift-down needs. Most nodes sit near the bottom and can sink only a little, so the total is O(n), proved below: the same million values took 999 988 swaps.</p>
<p><b>Heapsort.</b> Heapify the array, then repeat n − 1 times: swap the root with the last item of the heap, shrink the heap by one, and sift the new root down. In a min-heap the root is the minimum, so the smallest values collect at the end and the array ends up in <i>descending</i> order; a max-heap gives ascending order, as in lesson 7.1. O(n log n) on every input, O(1) extra space, not stable.</p>
<p><b>How <code>java.util.PriorityQueue</code> does the same</b> (checked against the JDK 21 source). It is a binary min-heap in an <code>Object[] queue</code> with exactly this layout; its own comment says the two children of <code>queue[n]</code> are <code>queue[2*n+1]</code> and <code>queue[2*(n+1)]</code>. It orders by a <code>Comparator</code>, or by natural order when the comparator is <code>null</code>.</p>
<ul>
<li><code>offer</code> rejects <code>null</code>, grows the array when it is full (11 slots at first, then roughly doubling while it is under 64 slots and growing by half after that), and calls <code>siftUp(size, e)</code>. Its sift-up does not swap: it moves each bigger parent down into a "hole" and writes the new element once, at the end. It stops as soon as <code>compare(x, parent) &gt;= 0</code>, so equal elements never move.</li>
<li><code>poll</code> takes <code>queue[0]</code>, removes the last element and sifts it down from the root with the same hole technique. The loop runs while <code>k &lt; size &gt;&gt;&gt; 1</code> (k is not a leaf); it takes the right child only when it is strictly smaller than the left, and stops when <code>compare(x, child) &lt;= 0</code>. The heap engines in this course use these tie rules, so their arrays match <code>PriorityQueue</code>'s.</li>
<li>A private <code>heapify()</code> runs <code>siftDown</code> from <code>(n &gt;&gt;&gt; 1) − 1</code> back to 0, and its comment credits Floyd and states O(size). <code>new PriorityQueue&lt;&gt;(collection)</code> uses it for an ordinary collection, and so do <code>removeIf</code>, <code>removeAll</code> and <code>retainAll</code>, which compact the array and re-heapify once. A <code>SortedSet</code> argument needs no heapify, because a sorted array is already a heap. There is no constructor that takes a collection <i>and</i> a comparator; for a list it always uses natural order.</li>
<li><code>remove(Object)</code> first finds the element with a linear scan using <code>equals</code>, then calls <code>removeAt(i)</code>: the last element moves into slot i and is sifted down, and if it did not move down it is sifted up, because an element from another subtree can be smaller than its new parent. The scan makes it O(n); <code>contains</code> is the same scan.</li>
<li><code>iterator()</code>, <code>forEach</code>, <code>toString()</code>, <code>toArray()</code> and <code>stream()</code> all walk the internal array from index 0, and the documentation promises no order. That is why <code>System.out.println(pq)</code> shows the heap layout, not sorted order (lesson 12.2).</li>
</ul>`,
  diagrams: [
    {
      id: "heap-two-views", title: "One heap, two views: a tree and an array",
      alt: "The min-heap of departure times 825, 905, 850, 1015, 1100, 1200 drawn as a tree and as an array. The root 825 is at index 0. Its children are 905 at index 1 and 850 at index 2. The children of 905 are 1015 at index 3 and 1100 at index 4, and the only child of 850 is 1200 at index 5. Index 1 and its children at indices 3 and 4 are highlighted in both views: the children of index i are 2i + 1 and 2i + 2, and the parent of i is (i − 1) / 2. Every parent is at most its children, but the array is not sorted: 905 comes before 850.",
      svg: `<svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg">
<g>${[[0, 1], [0, 2], [1, 3], [1, 4], [2, 5]].map(([p, c]) => `<path class="ln" d="M ${POS[p][0]} ${POS[p][1] + 12} L ${POS[c][0]} ${POS[c][1] - 18}"/>`).join("")}</g>
<g>${H.map((v, i) => `<rect class="${toneOf(i)}" x="${POS[i][0] - 34}" y="${POS[i][1] - 18}" width="68" height="30" rx="6"/><text class="t" x="${POS[i][0]}" y="${POS[i][1] + 2}" text-anchor="middle">${v}</text><text class="t-s" x="${POS[i][0]}" y="${POS[i][1] + 28}" text-anchor="middle">[${i}]</text>`).join("")}</g>
<g>${H.map((v, i) => `<rect class="${toneOf(i)}" x="${45 + i * 88}" y="226" width="80" height="32" rx="6"/><text class="t" x="${85 + i * 88}" y="247" text-anchor="middle">${v}</text><text class="t-s" x="${85 + i * 88}" y="276" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="8" y="246">array</text>
<text class="t t-b" x="300" y="306" text-anchor="middle">index 1: children 2·1 + 1 = 3 and 2·1 + 2 = 4; parent (1 − 1) / 2 = 0</text>
</svg>`
    },
    {
      id: "heapify-heights", title: "Why heapify is O(n): most nodes are near the bottom",
      alt: "A complete binary tree of 15 nodes in four levels. The root can sink at most 3 levels, the 2 nodes below it at most 2, the 4 nodes on the next level at most 1, and the 8 leaves not at all. The total is at most 3 + 4 + 4 + 0 = 11 swaps, which is 15 minus bitCount(15) and fewer than n. In general at most n / 2^(h+1) nodes have height h, and the sum of the heights of all nodes is n minus the number of 1 bits of n.",
      svg: `<svg viewBox="0 0 640 290" xmlns="http://www.w3.org/2000/svg">
<g>${LV.slice(0, 3).map((row, d) => row.map((x, j) => `<path class="ln" d="M ${x} ${40 + d * 62} L ${LV[d + 1][2 * j]} ${40 + (d + 1) * 62}"/><path class="ln" d="M ${x} ${40 + d * 62} L ${LV[d + 1][2 * j + 1]} ${40 + (d + 1) * 62}"/>`).join("")).join("")}</g>
<g>${LV.map((row, d) => row.map(x => `<circle class="${d === 3 ? "c-mute" : d === 0 ? "c-hl" : "c-box"}" cx="${x}" cy="${40 + d * 62}" r="12"/>`).join("")).join("")}</g>
<g>${["1 node: sinks at most 3 levels", "2 nodes: at most 2 each", "4 nodes: at most 1 each", "8 leaves: no work"].map((s, d) => `<text class="t-s" x="450" y="${44 + d * 62}">${s}</text>`).join("")}</g>
<text class="t t-b" x="8" y="268">at most 1·3 + 2·2 + 4·1 + 8·0 = 11 = 15 − bitCount(15) swaps: fewer than n</text>
</svg>`
    }
  ],
  example: {
    title: "A heap of departures at Itarsi Junction, and what it costs to build one",
    tabs: [
      { label: "JunctionHeap.java", file: "practice/examples/m12-l1/JunctionHeap.java",
        output: "my heap array:       [825, 905, 850, 1015, 1100, 1200]\nPriorityQueue array: [825, 905, 850, 1015, 1100, 1200]\nnext three departures: 825 850 905\nleft in my heap:     [1015, 1100, 1200]\nheapify:             [75, 300, 120, 640, 450, 210, 990] after 4 swaps\nnew PriorityQueue<>(list): [75, 300, 120, 640, 450, 210, 990]\nheapsort with a min-heap: [990, 640, 450, 300, 210, 120, 75]\n" },
      { label: "BuildCost.java", file: "practice/examples/m12-l1/BuildCost.java",
        output: "n = 1000: the heights of the nodes add up to 994 = n - bitCount(n) = 994\n  input                    n offers        heapify\n  increasing                      0              0\n  random (seed 12)            1,283            748\n  decreasing                  7,987            992\nn = 1000000: the heights of the nodes add up to 999993 = n - bitCount(n) = 999993\n  input                    n offers        heapify\n  increasing                      0              0\n  random (seed 12)        1,281,340        744,507\n  decreasing             17,951,445        999,988\nsum of heights == n - bitCount(n) for every n from 1 to 10000: true\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 JunctionHeap.java</code>. Departure times are 24-hour times stored as ints (905 is 09:05), so comparing the ints compares the times. <b>JunctionHeap</b> builds the heap by six offers and shows that <code>PriorityQueue</code> ends with the very same array, because it uses the same layout and the same tie rules. The heap is not sorted (905 comes before 850), yet three polls return 825, 850 and 905 in order. Heapify of seven fares makes the same array as <code>new PriorityQueue&lt;&gt;(list)</code>, and heapsort with a min-heap leaves the fares in descending order. <b>BuildCost</b> counts swaps. On increasing input nothing moves. On decreasing input every offer climbs to the root, Σ⌊log₂ i⌋ = 17 951 445 swaps for a million values, while heapify stays below the bound n − bitCount(n) = 999 993. On random input even plain offers are cheap on average (about 1.3 swaps each), but only heapify guarantees O(n) for every order.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>An empty <code>PriorityQueue&lt;Integer&gt;</code> receives <code>offer(7)</code>, <code>offer(3)</code>, <code>offer(9)</code> and <code>offer(1)</code>. What does <code>System.out.println(pq)</code> print? (It prints the internal array.)</p>`,
      answer: "[1, 3, 9, 7]", accept: ["[1, 3, 9, 7]", "1, 3, 9, 7", "1 3 9 7"],
      explain: `<p>7 becomes the root. 3 lands at index 1, and its parent 7 is bigger, so they swap: <code>[3, 7]</code>. 9 lands at index 2 under 3 and stays: <code>[3, 7, 9]</code>. 1 lands at index 3, whose parent is index 1 (7): swap, then its parent is index 0 (3): swap again, giving <code>[1, 3, 9, 7]</code>. <code>OfferOrder.java</code> prints exactly that. It is a valid heap but not sorted: 9 sits before 7 because they are on different branches.</p>` },
    { type: "fixbug", q: `<p>This sift-down works on heaps of one or two values, but draining the valid heap <code>[1, 5, 2, 6, 7, 3, 4]</code> with it (poll until empty) gives <code>[1, 4, 3, 5, 6, 2, 7]</code>. Write the missing line.</p>`,
      code: "static void siftDown(int[] heap, int i, int n) {\n    while (2 * i + 1 < n) {\n        int child = 2 * i + 1;\n        if (heap[i] <= heap[child]) break;\n        swap(heap, i, child);\n        i = child;\n    }\n}",
      answer: "if (child + 1 < n && heap[child + 1] < heap[child]) child++;",
      accept: ["if (child + 1 < n && heap[child + 1] < heap[child]) child++;", "if (child + 1 < n && heap[child + 1] < heap[child]) child = child + 1;", "if (child + 1 < n && heap[child] > heap[child + 1]) child++;"],
      explain: `<p>Without that line the value is only ever compared with the left child. After the first poll, 4 sits at the root above children 5 and 2; 4 ≤ 5, so the loop stops with 4 on top of 2, and the next poll returns 4 instead of 2. Picking the <i>smaller</i> child, and checking <code>child + 1 &lt; n</code> first so that a missing right child is never read, restores the order. <code>SiftDownBug.java</code> prints <code>buggy: [1, 4, 3, 5, 6, 2, 7]</code> and <code>fixed: [1, 2, 3, 4, 5, 6, 7]</code>.</p>` },
    { type: "predict", q: `<p>A <code>PriorityQueue&lt;Integer&gt;</code> holds the array <code>[0, 10, 1, 11, 12, 2, 3]</code>. What does it print after <code>pq.remove(11)</code>, which removes the element equal to 11?</p>`,
      answer: "[0, 3, 1, 10, 12, 2]", accept: ["[0, 3, 1, 10, 12, 2]", "0, 3, 1, 10, 12, 2", "0 3 1 10 12 2"],
      explain: `<p><code>remove(Object)</code> scans for 11 and finds it at index 3, then <code>removeAt(3)</code> moves the last element, 3, into that slot. Index 3 has no children, so sift-down leaves it there, and because it did not move down, <code>removeAt</code> sifts it <i>up</i>: its parent 10 is bigger, so 10 moves down and 3 moves to index 1; the root 0 is smaller, so it stops. <code>RemoveMiddle.java</code> prints <code>remove(11):  [0, 3, 1, 10, 12, 2]</code>. The element came from the other subtree, which is why a removal in the middle may need either direction.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m12-l1/OfferOrder.java", run: true, output: "[1, 3, 9, 7]\n" },
    { file: "practice/examples/m12-l1/SiftDownBug.java", run: true, output: "buggy: [1, 4, 3, 5, 6, 2, 7]\nfixed: [1, 2, 3, 4, 5, 6, 7]\n" },
    { file: "practice/examples/m12-l1/RemoveMiddle.java", run: true, output: "before:      [0, 10, 1, 11, 12, 2, 3]\nremove(11):  [0, 3, 1, 10, 12, 2]\n" },
    { file: "practice/examples/m12-l1/TopDownBuild.java", run: true, output: "top-down:  [3, 1, 5, 2, 4] heap? false\nbottom-up: [1, 2, 3, 5, 4] heap? true\n" }
  ],
  mistakes: [
    { mistake: `<p>"A heap is a sorted array", so printing it or reading <code>heap[1]</code> gives the second smallest value.</p>`,
      fix: `<p>Only parent ≤ child is guaranteed. The second smallest value is one of the root's children, <code>heap[1]</code> or <code>heap[2]</code>, and the third can be on either branch. To read values in order you must poll them (O(log n) each) or sort a copy.</p>` },
    { mistake: `<p>Mixing the 1-based and 0-based formulas: children <code>2i</code> and <code>2i + 1</code>, or parent <code>i / 2</code>, on an array that starts at index 0.</p>`,
      fix: `<p>With the root at index 0 the children are <code>2i + 1</code> and <code>2i + 2</code> and the parent is <code>(i − 1) / 2</code>. The 1-based formulas belong to textbooks, <code>java.util.Timer</code>'s task queue and zlib, which leave slot 0 empty. Check one case on paper: index 2's parent is 0, but <code>2 / 2 = 1</code>.</p>` },
    { mistake: `<p>Running the heapify loop from the root downwards: <code>for (int i = 0; i &lt;= n / 2 − 1; i++) siftDown(heap, i, n)</code>.</p>`,
      fix: `<p>Sift-down is only correct when both subtrees below i are heaps already, which is true bottom-up and false top-down. <code>TopDownBuild.java</code> turns <code>[5, 4, 3, 2, 1]</code> into <code>[3, 1, 5, 2, 4]</code>, which is not a heap (3 sits above 1), while the bottom-up loop gives <code>[1, 2, 3, 5, 4]</code>.</p>` },
    { mistake: `<p>Building the heap with n offers and calling it O(n), or calling heapify O(n log n) because it makes n / 2 calls of O(log n) each.</p>`,
      fix: `<p>n offers are O(n log n) in the worst case (17 951 445 swaps for 10⁶ decreasing values). Heapify is O(n), because a node can sink only as far as its own height and most nodes have height 0 or 1: at most n − bitCount(n) swaps in total. "n/2 calls times log n" is an upper bound that is not tight.</p>` },
    { mistake: `<p>Assuming <code>remove(Object)</code> and <code>contains</code> are O(log n) because the class is a heap.</p>`,
      fix: `<p>A heap cannot search: the element could be anywhere below the root. Both scan the array with <code>equals</code>, O(n). Only <code>offer</code>, <code>poll</code> and <code>remove()</code> are O(log n), and <code>peek</code> is O(1). Lesson 12.2 shows how to avoid removals in the middle altogether.</p>` }
  ],
  production: `<p>Binary heaps sit under most "what happens next" code. In the JDK, <code>PriorityQueue</code> is the heap above; <code>DelayQueue</code> wraps one, <code>PriorityBlockingQueue</code> is the same heap behind a lock, and <code>java.util.Timer</code> keeps its tasks in its own 1-based binary heap (<code>TaskQueue</code>, with the children of <code>queue[n]</code> at <code>2n</code> and <code>2n + 1</code>). The Go runtime keeps each processor's timers in a 4-ary heap (<code>timerHeapN = 4</code> in <code>runtime/time.go</code>), with the same sift-up and sift-down and an <code>initHeap</code> whose comment notes that it is O(n), not the O(n log n) of repeated adds. The zlib compression library, whose deflate format is inside every gzip file and PNG image, builds each Huffman code with a 1-based min-heap of symbol frequencies, heapified bottom-up from <code>heap_len / 2</code>, and merges the two least frequent nodes in a loop until one tree is left. Apache Lucene ranks search hits with its own fixed-size <code>PriorityQueue</code> (lesson 12.3). The trade-off is always the same: a heap answers only "what is the smallest?", and in exchange each change costs O(log n) on a plain array, with no pointers and good memory locality. For the Rail Saathi route planner, the next train to depart from a junction, the next timetable event and the shortest tentative journey in Dijkstra's algorithm (M20) are all heap questions.</p>`,
  deeper: `<p><b>The exact sum of heights.</b> In a complete binary tree with n nodes the heights of all nodes add up to n − bitCount(n), where bitCount counts the 1 bits of n; <code>BuildCost.java</code> checks this for every n up to 10 000. Heapify makes at most one swap per level a value sinks, so at most n − bitCount(n) swaps and about twice as many comparisons. A shorter bound: at most ⌈n / 2<sup>h+1</sup>⌉ nodes have height h, so the swaps are at most Σ<sub>h≥1</sub> h·⌈n / 2<sup>h+1</sup>⌉ ≤ n·Σ h / 2<sup>h+1</sup> + Σ<sub>h≤log n</sub> h = n + O(log² n), using Σ<sub>h≥0</sub> h / 2<sup>h</sup> = 2.</p>
<p><b>d-ary heaps.</b> With d children per node the height drops to log<sub>d</sub> n, so sift-up gets cheaper, but sift-down compares up to d children per level. Go's timers use d = 4: offers outnumber polls, and four children sit close together in memory. The parent of i is <code>(i − 1) / d</code> and the children are <code>d·i + 1</code> to <code>d·i + d</code>.</p>
<p><b>Names differ between books.</b> Knuth's heapsort (Algorithm 5.2.3H) calls the downward repair "sift-up", and PostgreSQL's <code>tuplesort_heap_replace_top</code> follows that name. Ask what direction the item moves, not what the function is called.</p>
<p><b>Index overflow.</b> For arrays above 2³⁰ elements, <code>2 * i + 1</code> overflows an <code>int</code>. The JDK's sift-down never computes a child of a leaf: it loops only while <code>k &lt; n &gt;&gt;&gt; 1</code> and computes <code>(k &lt;&lt; 1) + 1</code>, which then stays below n.</p>
<p><b>Heaps with a faster decrease-key.</b> Binomial, pairing and Fibonacci heaps support merging two heaps and decreasing a key faster: Fibonacci heaps take O(1) amortised for decrease-key, which gives Dijkstra O(E + V log V) in theory. In practice a binary heap on an array, with lazy deletion (lesson 12.2), is usually faster because of its simple code and good cache behaviour.</p>`,
  interview: {
    answer: `<p>"I'd store the heap in an array. With the root at index 0, the children of i are 2i plus 1 and 2i plus 2, and the parent is i minus 1 over 2, so there are no pointers. The invariant is heap order: every parent is at most its children, so the minimum is at index 0, but nothing else is sorted. To offer, I write the value at the end, which keeps the tree complete, and sift it up while its parent is bigger. To poll, I save the root, move the last value to the root and sift it down, always swapping with the smaller child, so the new parent is at most both children. Both walk one path, so they're O(log n), and peek is O(1). To build from an array I don't do n offers, which is n log n in the worst case; I sift down every non-leaf from n over 2 minus 1 back to 0. Each node sinks at most its height, and half the nodes are leaves, so the total is O(n). Heapsort is that build plus n minus 1 polls in place: n log n, O(1) extra space, not stable. Java's PriorityQueue is exactly this min-heap; remove of an arbitrary object is O(n) because it has to scan for it first."</p>`,
    followups: [
      { q: "Why does heapify go from the bottom up?", a: "Sift-down at index i is only correct if both subtrees of i are already heaps. Going from n/2 − 1 down to 0, every subtree below the current index has already been fixed, and leaves are heaps of one. Top-down, the subtrees are still unordered, and the result need not be a heap." },
      { q: "How would you find the k-th smallest element of a min-heap without changing it?", a: "Poll a copy k times, O(k log n), or better: a second heap of candidates that starts with the root; pop the smallest candidate k times and push its two children each time. The candidate heap holds at most k + 1 entries, so it costs O(k log k)." }
    ]
  },
  recall: {
    line: "Array heap: children 2i + 1 and 2i + 2, parent (i − 1) / 2; parent ≤ children; offer = append + sift up, poll = last to root + sift down to the smaller child, both O(log n); heapify from n/2 − 1 down to 0 is O(n).",
    cards: [
      { front: "Which statement cue points to a heap?", back: "You must repeatedly take the smallest (or largest) item while items keep arriving or changing: 'the next', 'the cheapest so far', 'process in priority order', 'repeatedly take the two largest'." },
      { front: "Invariant of a min-heap stored in an array from index 0?", back: "heap[(i − 1) / 2] <= heap[i] for every i ≥ 1, so heap[0] is the minimum; children of i are 2i + 1 and 2i + 2. Nothing else is ordered." },
      { front: "Why is heapify O(n) and not O(n log n)?", back: "A node sinks at most its own height, and most nodes are near the bottom: at most n/2^(h+1) nodes have height h. The heights add up to n − bitCount(n) < n, so the swaps are fewer than n." },
      { front: "What do PriorityQueue.remove(Object), contains and toString cost and show?", back: "remove(Object) and contains scan the array with equals: O(n). toString, the iterator and toArray walk the internal array, so they show heap order, not sorted order." },
      { front: "Java trap: which loop builds a heap, and which formula finds a parent?", back: "for (int start = n / 2 - 1; start >= 0; start--) siftDown(...), bottom-up, never top-down; parent = (i - 1) / 2 for a 0-based array (i / 2 is the 1-based formula)." }
    ]
  },
  references: [
    { title: "Java SE 21 API: java.util.PriorityQueue", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" },
    { title: "OpenJDK 21 source: PriorityQueue.java (siftUp, siftDown, heapify, removeAt)", url: "https://github.com/openjdk/jdk21u/blob/master/src/java.base/share/classes/java/util/PriorityQueue.java" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): 2.4 Priority queues", url: "https://algs4.cs.princeton.edu/24pq/" }
  ],
  quick: [
    { type: "single", q: "In a min-heap stored from index 0, where are the children of index 4?",
      options: [
        { t: "Indices 9 and 10", ok: true, why: "2·4 + 1 = 9 and 2·4 + 2 = 10." },
        { t: "Indices 8 and 9", ok: false, why: "Those are the 1-based formulas 2i and 2i + 1, used when slot 0 is left empty." },
        { t: "Indices 5 and 6", ok: false, why: "Those are the next two slots of the array, not the next level of the tree." }
      ] },
    { type: "short", q: "Heapify an array of n = 10 values. Which index does the loop sift down first? (a number)",
      answers: ["4", "four"], why: "The first non-leaf is n / 2 − 1 = 4, the parent of the last index 9; indices 5 to 9 are leaves." },
    { type: "single", q: "Why does sift-down swap with the smaller child?",
      options: [
        { t: "The child that moves up becomes the parent of the other child, so it must be the smaller of the two", ok: true, why: "If the bigger child moved up, it would sit above a smaller sibling and break heap order." },
        { t: "It makes the loop end sooner", ok: false, why: "The number of levels can be the same either way; the reason is correctness." },
        { t: "PriorityQueue is a max-heap, so it needs the smaller value lower down", ok: false, why: "PriorityQueue is a min-heap; and the rule is about which child can safely become the parent." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Repeatedly take the smallest (or largest)\" from a collection that keeps changing: items arrive or come back between the takes",
      "\"The next event\", \"the cheapest so far\", \"process in priority order\", \"combine the two largest and put the result back\"",
      "Only the extreme item is ever needed, never a search for an arbitrary item",
      "You must build a priority queue yourself, or sort in place with an O(n log n) worst case and O(1) extra space (heapsort)"
    ],
    not: [
      "Not when the data is fixed and you need it all in order: sort once (lesson 7.2)",
      "Not when you must find, update or delete arbitrary items, or read both the smallest and the largest: a TreeMap or TreeSet (M15), or lazy deletion (12.2)",
      "Not for the maximum of a sliding window: a monotonic deque does it in O(n) (lesson 11.5)"
    ]
  },
  idea: "Store a complete binary tree in an array and keep only parent ≤ child, so the minimum is at index 0 and every change is repaired along a single path of length log n.",
  invariant: "// heap order: heap[(i - 1) / 2] <= heap[i] for every 0 < i < size, so heap[0] is the minimum",
  correctness: `<p><b>Sift-up</b> (loop invariant). Every parent–child pair is in order except possibly the moving value x and its parent, and x's parent is at most x's children. <i>Initialisation:</i> x is a new leaf with no children; all other pairs were in order before. <i>Maintenance:</i> if the parent p is bigger than x, swap them. Now p sits above x's old children (which are at least p, by the second part) and x sits above p and p's other child, both at least x; only x and its new parent can be out of order, and x's new parent was at most p, the new child of x. <i>Termination:</i> the loop stops at the root or when the parent is at most x; then every pair is in order.</p>
<p><b>Sift-down</b> (loop invariant). Both subtrees of the moving value x's position are heaps, and only x and its children can be out of order. <i>Maintenance:</i> let c be the smaller child. If c &lt; x, swap: c becomes the parent of x and of its sibling, and c is at most both, so the only possible violation moves down one level with x. <i>Termination:</i> x is at a leaf, or at most both children, so the whole subtree is a heap.</p>
<p><b>poll.</b> The root is the minimum by heap order. Moving the last leaf into the root keeps the tree complete, and both subtrees of the root are still heaps, which is the precondition of sift-down.</p>
<p><b>Heapify</b> (loop invariant): before the loop handles <code>start</code>, every index after <code>start</code> is the root of a heap. <i>Initialisation:</i> the indices from n/2 to n − 1 are leaves, because 2i + 1 ≥ n for them, and a leaf is a heap. <i>Maintenance:</i> the children of <code>start</code> are larger indices, so both subtrees are heaps, and sift-down makes the subtree at <code>start</code> a heap. <i>Termination:</i> after <code>start</code> = 0 the whole array is a heap.</p>
<p><b>Heapsort.</b> Invariant: <code>a[0..end]</code> is a heap and <code>a(end..n)</code> holds the smallest values in descending order, each at most every heap value. Swapping the root, the smallest heap value, to <code>end</code> extends that suffix, and sift-down repairs the shrunken heap.</p>`,
  cost: `<p><b>offer:</b> one array write, then at most ⌊log₂ n⌋ swaps up, each one comparison: O(log n); growing the array by doubling is amortised O(1) per offer (lesson 3.4). <b>poll:</b> one move, then at most ⌊log₂ n⌋ levels down with two comparisons per level (pick the smaller child, compare with it): O(log n). <b>peek, size:</b> O(1). <b>heapify:</b> a node of height h sinks at most h levels, and the heights add up to n − bitCount(n), so fewer than n swaps and at most about 2n comparisons: O(n). <b>n offers instead:</b> up to Σ⌊log₂ i⌋ ≈ n log₂ n − 2n swaps: 17 951 445 for n = 10⁶ in the worst case, against 999 988 for heapify. <b>Heapsort:</b> O(n) build plus n − 1 sift-downs of O(log n): O(n log n) time, O(1) extra space. <b>Space:</b> the array itself, n slots; an <code>int[]</code> heap needs 4 bytes per value, while <code>PriorityQueue&lt;Integer&gt;</code> stores references to boxed <code>Integer</code> objects (values from −128 to 127 come from a cache). <b>PriorityQueue:</b> <code>offer</code>, <code>poll</code>, <code>remove()</code> O(log n); <code>peek</code>, <code>size</code> O(1); <code>remove(Object)</code>, <code>contains</code> O(n); <code>new PriorityQueue&lt;&gt;(collection)</code> O(n); <code>addAll</code> is n offers, O(n log n) in the worst case.</p>`,
  template: {
    file: "practice/templates/m12-l1.java",
    varies: `<p>What varies between problems: the <b>direction</b> (flip both comparisons for a max-heap, or wrap <code>PriorityQueue</code> with <code>Comparator.reverseOrder()</code>), the <b>element</b> (an <code>int</code>, a pair in an <code>int[]</code>, a record compared by a key), and whether you <b>build</b> from a known array (heapify, O(n)) or <b>stream</b> items in (offers). The index formulas and the "smaller child" rule never change. In interviews, write your own heap only when asked; otherwise say "a PriorityQueue, which is this heap" and use it.</p>`
  },
  trace: {
    widget: "heap", engine: "heapify",
    input: { values: [7, 9, 3, 8, 4, 1, 6, 2] },
    intro: `<p>Heapify these eight values into a min-heap. Before each step, predict which index the loop sifts next (it counts down from n / 2 − 1 = 3) and where the moving value ends up. Watch for a value that sinks two levels: the swaps stop only at a leaf or when both children are bigger.</p>`,
    second: { input: { values: [4, 8, 1, 9, 3, 2, 7] }, columns: ["start", "i", "child", "heap"],
      intro: `<p>Now trace a second input by hand. Write one row for every sift-down step: after a swap, <code>i</code> and <code>child</code> are both the index the value moved to; when the value stops above bigger children, <code>i</code> is where it stays and <code>child</code> is the smaller child it was compared with. A value that reaches a leaf stops without a row of its own. The first row is the stop at start = 2: the 1 there is already smaller than both its children.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in sift-down and heapify",
    code: "static void siftDown(int[] heap, int i, int n) {\n    while ([[1]]) {\n        int child = 2 * i + 1;\n        if ([[2]] && heap[child + 1] < heap[child]) child++;\n        if (heap[i] <= heap[child]) return;\n        swap(heap, i, child);\n        i = [[3]];\n    }\n}\n\nstatic void heapify(int[] heap, int n) {\n    for (int start = n / 2 - 1; [[4]]; start--) siftDown(heap, start, n);\n}",
    blanks: [
      { answer: "2 * i + 1 < n", options: ["2 * i + 1 < n", "2 * i < n", "i < n"], why: "The loop body reads the left child, so it may run only while one exists. With 2 * i < n the case 2i + 1 = n reads heap[n] and throws ArrayIndexOutOfBoundsException; i < n does the same for every leaf." },
      { answer: "child + 1 < n", options: ["child + 1 < n", "child < n", "child + 1 <= n"], why: "The right child exists only when child + 1 < n. child < n is always true here, and child + 1 <= n reads heap[n] when the left child is the last element." },
      { answer: "child", options: ["child", "i + 1", "2 * i + 2"], why: "After the swap the value sits at child, so the next round must look below child. i + 1 jumps sideways, and 2 * i + 2 is the right child even when the left one was taken." },
      { answer: "start >= 0", options: ["start >= 0", "start > 0", "start < n"], why: "The root, index 0, must be sifted too. start > 0 stops one step early and leaves the root unsifted (an off-by-one); start < n never ends the loop and calls siftDown with start = −1." }
    ]
  },
  ladder: {
    warmup: ["P1046"],
    core: ["P0215", "P0767"],
    stretch: ["P0023"],
    disguised: ["P0621"],
    deeper: [
      { title: "AtCoder ABC 141 D Powerful Discount Tickets (halve the largest price M times)", url: "https://atcoder.jp/contests/abc141/tasks/abc141_d" },
      { title: "CSES 1164 Room Allocation (sort, then a heap of free times)", url: "https://cses.fi/problemset/task/1164" }
    ]
  },
  bugs: [{ ref: "P1046#w1" }, { ref: "P1046#w2" }, { ref: "P1046#w3" }],
  whatIf: [
    { q: "What if you need both the smallest and the largest item at every step?", a: "One heap answers only one end. Use two heaps with lazy deletion (lesson 12.2), or a TreeMap from value to count, whose firstKey and lastKey are both O(log n) (M15)." },
    { q: "What if the values are small integers, say 1 to 1000, as in Last Stone Weight?", a: "A count array of 1000 slots and a pointer that only moves down replaces the heap: O(n + W) for W = 1000. Buckets beat a heap whenever the key range is small and the current extreme only moves one way." },
    { q: "What if the items are all known in advance and you only need them in order once?", a: "Sort them, O(n log n), or heapify and poll repeatedly, which is the same bound. A heap pays off only when inserts interleave with removals." },
    { q: "What if there are 10⁸ items and only the ten smallest matter?", a: "Do not build a heap of all of them. Keep a max-heap of size 10, so memory stays O(10) and each item costs O(log 10): the top-k pattern of lesson 12.3." }
  ],
  contrast: {
    pattern: "sorting",
    text: `<p><b>Heap or sort?</b> Both give you items in order, and heapsort shows that a heap is a sort spread out over time. Sort when the whole collection is known up front and you need all of it in order: one <code>Arrays.sort</code> is simpler and faster in practice. Use a heap when items arrive or come back <i>between</i> the extractions (Last Stone Weight puts y − x back, a scheduler adds new tasks), or when you need only the first few in order: each change costs O(log n), whereas keeping a list sorted costs O(n) per insert and sorting again costs O(n log n). The cue is a loop that takes the extreme item and then changes the collection.</p>`
  }
};
