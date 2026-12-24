// Lesson 12.4 · Heaps inside algorithms. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m12-l4/.
const LOW = [12, 7, 4, 3], HIGH = [18, 25, 30];
const LISTS = [["PF1", [605, 740, 915, 1130]], ["PF2", [620, 700, 1015]], ["PF3", [540, 905, 915, 1245, 1400]]];
const READ = [1, 1, 1];        // after 0540, 0605 and 0620 are on the board, each list's front is index 1
const hhmm = t => String(t).padStart(4, "0");

export default {
  id: "m12-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m12-l3", "m11-l5"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many algorithms keep asking one question while their data changes: which item is best right now? A heap answers it inside a bigger loop. Two heaps split a stream into a lower half and an upper half, so the middle value always sits on top of one of them. One heap of list fronts merges many sorted lists. And in scheduling, a heap holds either the jobs you could start now or the choices you have already made, so the best job can be taken or the worst choice undone.</p>`,
  analogy: {
    text: `<p>Bhopal's station-wide departure board is built from the boards of its platforms, and each platform's list is already in time order. To write the next line of the big board you only look at the first unread train of each platform and copy the earliest one, then move that platform's marker down by one. The heap is your view of those platform fronts.</p>`,
    limit: `<p>A person glances at five platform fronts at once; with thousands of sorted lists the heap is what keeps each pick at O(log k) comparisons instead of a scan of all k fronts.</p>`
  },
  how: `<p><b>Two heaps for a running median</b> (295). Keep the smaller half of the values in <code>low</code>, a max-heap, and the larger half in <code>high</code>, a min-heap. Two rules hold after every insertion: every value in <code>low</code> is at most every value in <code>high</code>, and <code>low</code> holds as many values as <code>high</code> or one more. Then the median is <code>low.peek()</code> when the count is odd, and the mean of the two tops when it is even (diagram). To insert x, offer it to <code>low</code>, move <code>low</code>'s largest to <code>high</code>, and if <code>high</code> is now bigger, move its smallest back. Whatever x was, the value that crosses over is the largest of the lower side, so the order rule survives, and the sizes differ by at most one again. Each insertion is a constant number of heap operations, O(log n); reading the median is O(1). Compute the mean as <code>((long) a + b) / 2.0</code>: dividing by <code>2</code> drops the half, and adding two large ints overflows first. The same two heaps give any percentile: keep the sizes at a fixed ratio, such as 9 to 1 for the 90th percentile.</p>
<p><b>A k-way merge</b> (23, 632). To merge k sorted lists with N values in total, keep a min-heap of <i>cursors</i>: the first unread value of each list, with the list's number and the position. Poll the smallest, write it, and offer the next value of the same list if there is one. The heap never holds more than k cursors, so each of the N steps costs O(log k): O(N log k) in all, against O(N · k) for scanning the k fronts each time and O(N log N) for throwing everything into one big heap. Break ties by list number if equal values must keep a stable order. Smallest Range Covering Elements from K Lists (632) runs the same loop and also tracks the largest current front, because the heap's root and that maximum bound a range that contains one value from every list.</p>
<p><b>Greedy scheduling with a heap.</b> Three shapes cover most problems:</p>
<ul>
<li><b>Admit, then pick.</b> Candidates become available over time. Sort them by the moment they become available and sweep time forward; at each decision, offer every candidate that has become available, then poll the best. Single-Threaded CPU (1834), the Rail Saathi waitlist (RS10) and IPO (502, where "time" is the capital you have) all have this shape. If nothing is available, jump the clock to the next arrival instead of counting up.</li>
<li><b>Keep the choices you could still change, and repair with the heap</b> (a "regret" heap). Accept every item greedily into a heap of the choices made so far; when a limit is broken, change the choice that costs least to change. The worked example schedules special trains this way: it drops the least profitable accepted request. Minimum Number of Refueling Stops (871) is the mirror image: drive past stations without stopping, keep their fuel in a max-heap, and when the tank would run dry, decide after the fact to have stopped at the best station passed.</li>
<li><b>The most remaining first, with a cooldown.</b> Pick the item with the most copies left, but an item just used must wait before it can be picked again: poll it, use it, and keep it outside the heap until it is allowed back. Reorganize String (767) is the case "not twice in a row"; Task Scheduler (621) adds a cooldown of n slots.</li>
</ul>
<p>In all three the heap does not decide the strategy: the exchange argument does. The heap only makes "the best available" or "the worst chosen" cost O(log n) instead of a scan.</p>`,
  diagrams: [
    {
      id: "two-heaps", title: "Two heaps: the median sits on the tops",
      alt: "After the delays 12, 4, 30, 7, 18, 25 and 3, the max-heap low holds the smaller half 12, 7, 4 and 3 with 12 on top, and the min-heap high holds the larger half 18, 25 and 30 with 18 on top. Every value in low is at most every value in high, and low holds one more value than high, so with 7 values the median is low's top, 12. After one more value the halves would be equal in size and the median would be the mean of the two tops.",
      svg: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="40" y="22">low: max-heap, smaller half</text>
<text class="t t-b" x="360" y="22">high: min-heap, larger half</text>
<g>${LOW.map((v, i) => `<rect class="${i === 0 ? "c-hl" : "c-box"}" x="70" y="${36 + i * 46}" width="120" height="36" rx="6"/><text class="t" x="130" y="${59 + i * 46}" text-anchor="middle">${v}${i === 0 ? " (top)" : ""}</text>`).join("")}</g>
<g>${HIGH.map((v, i) => `<rect class="${i === 0 ? "c-hl" : "c-box"}" x="390" y="${36 + i * 46}" width="120" height="36" rx="6"/><text class="t" x="450" y="${59 + i * 46}" text-anchor="middle">${v}${i === 0 ? " (top)" : ""}</text>`).join("")}</g>
<text class="t t-b" x="290" y="59" text-anchor="middle">12 &lt;= 18</text>
<text class="t-s" x="40" y="236">every value in low &lt;= every value in high; low.size() − high.size() is 0 or 1</text>
<text class="t t-b" x="40" y="258">7 values, so low holds one more: the median is low's top, 12</text>
</svg>`
    },
    {
      id: "k-way-merge", title: "A k-way merge keeps one cursor per list in the heap",
      alt: "Three sorted departure lists: PF1 605, 740, 915, 1130; PF2 620, 700, 1015; PF3 540, 905, 915, 1245, 1400. After 0540, 0605 and 0620 are on the board, the first value of each list is used up, and the fronts are 740 on PF1, 700 on PF2 and 905 on PF3. The heap holds exactly these three cursors, with 700 PF2 at the root. The next poll writes 0700 PF2 and offers PF2's next value, 1015, so the heap again holds one front per list.",
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<g>${LISTS.map(([name, vals], r) => `<text class="t t-b" x="8" y="${48 + r * 54}">${name}</text>${vals.map((v, j) => `<rect class="${j < READ[r] ? "c-mute" : j === READ[r] ? "c-alt" : "c-box"}" x="${58 + j * 78}" y="${26 + r * 54}" width="70" height="34" rx="6"/><text class="t" x="${93 + j * 78}" y="${48 + r * 54}" text-anchor="middle">${hhmm(v)}</text>`).join("")}`).join("")}</g>
<rect class="c-hl" x="458" y="26" width="154" height="142" rx="8"/>
<text class="t t-b" x="535" y="50" text-anchor="middle">heap of fronts</text>
<text class="t" x="535" y="80" text-anchor="middle">0700 PF2 (root)</text>
<text class="t" x="535" y="108" text-anchor="middle">0740 PF1</text>
<text class="t" x="535" y="136" text-anchor="middle">0905 PF3</text>
<text class="t-s" x="8" y="200">grey: already on the board (0540, 0605, 0620); outlined: the first unread value of each list</text>
<text class="t-s" x="8" y="224">next: poll 0700 PF2, write it, offer PF2's next value 1015; the heap never holds more than k = 3</text>
</svg>`
    }
  ],
  example: {
    title: "Median delays, a merged departure board and special trains",
    tabs: [
      { label: "DelayMedian.java", file: "practice/examples/m12-l4/DelayMedian.java",
        output: "delays:  [12, 4, 30, 7, 18, 25, 3, 7]\nmedians: [12.0, 8.0, 12.0, 9.5, 12.0, 15.0, 12.0, 9.5]\nagrees with sorting each prefix on 300 random inputs: true\n" },
      { label: "MergeTimetables.java", file: "practice/examples/m12-l4/MergeTimetables.java",
        output: "0540 PF3, 0605 PF1, 0620 PF2, 0700 PF2, 0740 PF1, 0905 PF3, 0915 PF1, 0915 PF3, 1015 PF2, 1130 PF1, 1245 PF3, 1400 PF3\n12 polls for 12 departures; the heap never held more than 3 cursors (k = 3)\n" },
      { label: "SpecialTrains.java", file: "practice/examples/m12-l4/SpecialTrains.java",
        output: "chosen profits: [50, 40, 35], total 125\ngreedy equals brute force on 300 random inputs: true\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 DelayMedian.java</code>. <b>DelayMedian</b> prints the median delay at Bhopal after every report and checks the two heaps against sorting every prefix on 300 random inputs. <b>MergeTimetables</b> merges three platforms' sorted departure lists; the two 0915 departures tie, and the comparator's second key puts PF1 before PF3. <b>SpecialTrains</b> is the regret shape. Each request for a special train has a deadline day and a profit (₹ lakh), and one special can run per day. Sorted by deadline, every request is accepted into a min-heap of accepted profits; whenever the heap holds more requests than there are days up to the current deadline, the least profitable accepted request is dropped. The six requests give 50, 40 and 35 lakh, and an exhaustive search over all subsets agrees on 300 random inputs.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The two-heap median receives 5, 15, 1 and 3. Write the four medians it reports, as Java prints a <code>List&lt;Double&gt;</code>.</p>`,
      answer: "[5.0, 10.0, 5.0, 4.0]", accept: ["[5.0, 10.0, 5.0, 4.0]", "5.0, 10.0, 5.0, 4.0", "5 10 5 4", "[5, 10, 5, 4]"],
      explain: `<p>After 5: <code>low = {5}</code>, median 5.0. After 15: 15 passes through <code>low</code> into <code>high</code>, sizes 1 and 1, median (5 + 15) / 2.0 = 10.0. After 1: <code>low = {5, 1}</code>, <code>high = {15}</code>, median 5.0. After 3: 3 enters <code>low</code>, its largest (5) moves up, and <code>high</code> is not bigger, so <code>low = {3, 1}</code>, <code>high = {5, 15}</code>, median (3 + 5) / 2.0 = 4.0. <code>MedianPredict.java</code> prints <code>[5.0, 10.0, 5.0, 4.0]</code>.</p>` },
    { type: "fixbug", q: `<p>Two values near the <code>int</code> limit, 2 000 000 000 and 2 100 000 000, are in the two heaps, and the median prints as <code>-9.7483648E7</code>. Fix the line.</p>`,
      code: "return (low.peek() + high.peek()) / 2.0;",
      answer: "return ((long) low.peek() + high.peek()) / 2.0;",
      accept: ["return ((long) low.peek() + high.peek()) / 2.0;", "((long) low.peek() + high.peek()) / 2.0", "return (low.peek() + (long) high.peek()) / 2.0;", "return low.peek() / 2.0 + high.peek() / 2.0;"],
      explain: `<p>The two tops unbox to <code>int</code>, and their sum, 4.1·10⁹, overflows to −194 967 296 before the division by 2.0 happens. Widening one operand to <code>long</code> makes the addition a <code>long</code> addition. <code>MedianOverflow.java</code> prints <code>int sum:  -9.7483648E7</code> and <code>long sum: 2.05E9</code>. Dividing by <code>2</code> instead of <code>2.0</code> is the other classic slip, P0295#w1.</p>` },
    { type: "choose", q: `<p>You scan a list of jobs in deadline order and accept each one; when the accepted jobs no longer fit before the current deadline, you must give one back so that the total value is as large as possible. What do you keep, and what do you give back?</p>`,
      options: [
        { t: "A min-heap of the accepted values; give back the root, the least valuable accepted job", ok: true, why: "Dropping the least valuable job restores feasibility at the smallest loss, and the exchange argument shows that nothing better was possible (SpecialTrains.java agrees with brute force)." },
        { t: "A max-heap of the accepted values; give back the root, the most valuable job", ok: false, why: "That throws away the best choice and keeps the worst ones." },
        { t: "A queue of the accepted jobs; give back the oldest one", ok: false, why: "The oldest accepted job may be the most valuable; the order of acceptance says nothing about value." },
        { t: "Nothing extra: re-sort all accepted jobs by value each time", ok: false, why: "It gives the same choice but costs O(n log n) per refusal instead of O(log n)." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m12-l4/MedianPredict.java", run: true, output: "[5.0, 10.0, 5.0, 4.0]\n" },
    { file: "practice/examples/m12-l4/MedianOverflow.java", run: true, output: "int sum:  -9.7483648E7\nlong sum: 2.05E9\n" }
  ],
  mistakes: [
    { mistake: `<p>Computing the even-count median as <code>(low.peek() + high.peek()) / 2</code>.</p>`,
      fix: `<p>Integer division drops the .5: the median of 1 and 2 becomes 1 (P0295#w1). Divide by <code>2.0</code>, and widen to <code>long</code> before adding if the values can be large.</p>` },
    { mistake: `<p>Sending each value to one heap by comparing it with a top, and never rebalancing.</p>`,
      fix: `<p>The halves drift apart: after 1, 2, 3 every value can land in <code>high</code>, and the median comes from the wrong place (P0295#w2). After every insertion, move one top across if the sizes differ by more than the rule allows.</p>` },
    { mistake: `<p>Building <code>low</code> with <code>new PriorityQueue&lt;&gt;()</code>, so both halves are min-heaps.</p>`,
      fix: `<p><code>low</code> must give its <i>largest</i> value: <code>new PriorityQueue&lt;&gt;(Comparator.reverseOrder())</code>. With two min-heaps, <code>low.peek()</code> is the smallest value overall (P0295#w3).</p>` },
    { mistake: `<p>Merging k sorted lists by adding every value to one heap, or by merging the lists into the result one after another.</p>`,
      fix: `<p>One big heap costs O(N log N) and O(N) memory and ignores that the lists are sorted; merging one list at a time re-copies the growing result k times, O(N · k). A heap of k cursors, or merging pairs in rounds, is O(N log k).</p>` },
    { mistake: `<p>In a cooldown schedule, putting a used item straight back into the heap during its own round.</p>`,
      fix: `<p>The heap may then hand back the same item in the next slot of the same round, breaking the cooldown. Collect the used items and push them back only after the round (P0621#w2), or keep them in a waiting queue with the time they are allowed back.</p>` }
  ],
  production: `<p>Heaps inside bigger algorithms are everywhere in storage engines. PostgreSQL's external sort writes sorted runs to disk when a sort does not fit in memory, then merges them by repeatedly taking the lowest tuple from a heap that holds one tuple per run and replacing it with the next tuple from the same run, which is the k-way merge above. RocksDB's <code>MergingIterator</code> combines the sorted data of its memtables and levels with a min-heap (and a max-heap for reverse iteration). zlib builds each Huffman code by repeatedly combining the two least frequent symbols from a min-heap, a greedy choice with a classic exchange-argument proof. Event-driven simulators keep future events in a heap keyed by time, and schedulers keep runnable or delayed jobs in heaps keyed by deadline or priority (lesson 12.2). For running medians and percentiles, monitoring systems use two heaps only for small windows; at high volume they switch to approximate structures such as t-digest or HdrHistogram, which give percentiles within a known error in fixed memory. In Rail Saathi, the median delay per station on the operations dashboard, the merged timeline of all platform feeds and the order in which waitlisted passengers are confirmed are each one of these three shapes.</p>`,
  deeper: `<p><b>The exchange property, proved.</b> Let A and B be sets of unit jobs that fit, with |A| &lt; |B|. Let d* be the last day on which A is full (exactly d* of its jobs have deadline ≤ d*), or 0 if there is none. B fits, so at most d* of its jobs have deadline ≤ d*; since B is bigger than A, B has more jobs than A with deadline after d*, so one of them, b, is not in A. Adding b raises the counts only from b's deadline on, all days after d*, where A was not full, so A plus b still fits. Families with this property are <i>matroids</i>, and it is the reason why "keep the best set that fits so far" greedy rules are optimal for them.</p>
<p><b>Sliding window median</b> (LeetCode 480, CSES 1076). The window loses its oldest value at every step, and a heap cannot remove it cheaply. Combine the two heaps with lazy deletion from lesson 12.2: count the values that should be removed in a <code>HashMap</code>, keep the <i>valid</i> sizes of both halves yourself, and prune a heap's top whenever it is marked. Two <code>TreeMap</code>s used as multisets are the other standard answer, O(log k) per step.</p>
<p><b>The optimal merge order.</b> If merging two sorted files of sizes a and b costs a + b, then merging all files pairwise at minimum total cost means always merging the two smallest, which is Huffman's algorithm with a min-heap. A single k-way merge reads every record once, which is why databases merge many runs at once rather than pairwise.</p>
<p><b>Why k-way merges use a heap rather than a tournament.</b> A loser tree (tournament tree) makes about log₂ k comparisons per output instead of the heap's up to 2 log₂ k, and external sorts in some systems use one. In Java, a <code>PriorityQueue</code> of cursors is usually fast enough and much simpler to get right.</p>`,
  interview: {
    answer: `<p>"For a running median I'd keep two heaps: a max-heap with the smaller half and a min-heap with the larger half. The invariant is that everything in the low heap is at most everything in the high heap, and the low heap has the same size or one more. To add a number I offer it to low, move low's largest to high, and if high is now bigger I move its smallest back. Whatever the number was, the value that crosses is the largest of the lower side, so the order holds, and the sizes are fixed by the last step. The median is low's top for an odd count, or the mean of the two tops for an even count, and I divide by 2.0 and widen to long so nothing truncates or overflows. Adding is O(log n) and reading the median is O(1), against O(n) per insert for a sorted list. The same idea of a heap inside a loop gives a k-way merge, a heap of one cursor per list for O(N log k), and greedy schedules, where the heap holds either the tasks available now or the choices I've made so far, so I can always take the best or undo the worst in log time."</p>`,
    followups: [
      { q: "What if numbers must also be removed, for a median over a sliding window?", a: "Heaps can't remove from the middle cheaply, so I'd add lazy deletion: a map of values waiting to be removed, my own counts of the valid sizes, and pruning whenever a marked value reaches a top. Or I'd use two TreeMaps as multisets, which remove in O(log k) directly." },
      { q: "What if 99% of the numbers are in the range 0 to 100?", a: "Then counting beats heaps: an array of 101 counters plus two small heaps or lists for the outliers. The median is found by walking the counts, O(101) per query, and inserts are O(1) for the common case." }
    ]
  },
  recall: {
    line: "Two heaps: low max-heap ≤ high min-heap, sizes equal or low + 1, median from the tops (2.0, long). k-way merge: a heap of one cursor per list, O(N log k). Greedy: admit-then-pick, commit-and-undo-the-worst, most-remaining-first with a cooldown.",
    cards: [
      { front: "Which cue points to two heaps?", back: "The median (or a percentile) of values that keep arriving, needed after each one: 'running median', 'median so far', 'balance two halves'." },
      { front: "Invariant of the two-heap median?", back: "Every value in low (a max-heap) is ≤ every value in high (a min-heap), and low.size() − high.size() is 0 or 1; the median is low.peek() or the mean of the two tops." },
      { front: "Cost of merging k sorted lists with N values in total using a heap?", back: "O(N log k) time and O(k) heap space: each value is polled once and its successor offered once on a heap of at most k cursors." },
      { front: "Java traps in the two-heap median?", back: "low needs Comparator.reverseOrder(); divide by 2.0, not 2; widen to long before adding two large tops; rebalance after every insertion." }
    ]
  },
  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook: greedy algorithms (tasks and deadlines, Huffman coding)", url: "https://cses.fi/book/book.pdf" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): Multiway.java, a k-way merge with a priority queue", url: "https://algs4.cs.princeton.edu/24pq/Multiway.java.html" },
    { title: "RocksDB source: merging_iterator.cc (merging sorted runs with a min-heap)", url: "https://github.com/facebook/rocksdb/blob/main/table/merging_iterator.cc" }
  ],
  quick: [
    { type: "single", q: "After inserting 4, 8, 1 and 6 into the two-heap median, what do low and high hold?",
      options: [
        { t: "low = {4, 1} with 4 on top, high = {6, 8} with 6 on top", ok: true, why: "The smaller half is {1, 4} and the larger half {6, 8}; the sizes are equal, so the median is (4 + 6) / 2.0 = 5.0." },
        { t: "low = {6, 4, 1}, high = {8}", ok: false, why: "With four values the halves must have equal sizes; low may hold one extra value only when the count is odd." },
        { t: "low = {1, 4}, high = {6, 8}, both min-heaps", ok: false, why: "low must be a max-heap, so that its top is the largest of the smaller half." }
      ] },
    { type: "short", q: "Merging 8 sorted lists that hold 10⁶ values in total with a heap of cursors: at most how many cursors are in the heap at any time? (a number)",
      answers: ["8", "eight"], why: "One cursor per list that still has unread values, so never more than k = 8, whatever N is." },
    { type: "match", q: "Match each problem with the heap shape that solves it.",
      pairs: [
        ["Single-Threaded CPU (1834)", "Admit available tasks, then pick the best"],
        ["Minimum Number of Refueling Stops (871)", "Keep the options passed, use the best one when forced"],
        ["Task Scheduler (621)", "Most remaining first, with a cooldown"],
        ["Merge k Sorted Lists (23)", "One cursor per list in a min-heap"]
      ],
      why: "1834 admits tasks as the clock passes their enqueue time and runs the shortest; 871 keeps the fuel of the stations it drove past and takes the largest when the tank would run dry; 621 always runs the letter with the most copies left that is not cooling down; 23 polls the smallest front and offers that list's next node." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The median (or a percentile) so far\", after every value of a stream",
      "\"Merge k sorted lists / streams / files\", or \"the smallest range containing one value from each list\"",
      "Tasks or candidates become available over time, and at each decision the best available one is taken",
      "A greedy scan commits to choices and must give back the worst one when a limit (days, ladders, fuel) is exceeded",
      "\"Never the same item twice in a row\" or \"a cooldown between equal tasks\", with the most frequent item first"
    ],
    not: [
      "Not for the maximum or minimum of a sliding window: a monotonic deque does it in O(n) (11.5)",
      "Not for the median of a fixed array, asked once: quickselect, O(n) expected (7.4)",
      "Not when a single sort makes the greedy choice obvious and nothing is added later, as in interval scheduling by end time (M13)"
    ]
  },
  idea: "Let a heap answer \"which item is best right now?\" inside a larger loop: the border values of two halves for a median, the fronts of k lists for a merge, or the available or already-chosen items for a greedy schedule.",
  invariant: "// two heaps: every value in low <= every value in high, and low.size() - high.size() is 0 or 1\n// k-way merge: the heap holds the first unread value of every list that has one",
  correctness: `<p><b>Two heaps</b> (loop invariant: (a) every value in low is at most every value in high; (b) low.size() − high.size() is 0 or 1). <i>Initialisation:</i> both heaps are empty. <i>Maintenance:</i> let L and H be the halves before inserting x. Step 1 offers x to low and moves m, the largest of L ∪ {x}, to high. Every value left in low is at most m, because m was the largest. It is also at most every value of H: the values from L are, by (a), and if x stayed in low then m came from L, so x ≤ m ≤ every value of H. So (a) holds for low and H ∪ {m}. Step 1 leaves low with |L| values and high with |H| + 1, so the size difference is now −1 or 0. If it is −1, step 2 moves the smallest value of high back to low; that value is at least everything in low and at most everything left in high, so (a) still holds, and the difference becomes 1. Either way (b) holds again. <i>Result:</i> by (a) and (b), low holds the ⌈n/2⌉ smallest values, so its top is the middle value when n is odd, and the two tops are the two middle values when n is even.</p>
<p><b>k-way merge</b> (invariant: the heap holds exactly the first unread value of every list that has one, and the output is the sorted order of all values read so far). The smallest unread value overall is the first unread value of its own list, because each list is sorted, so it is in the heap and is its root. Writing it and offering its list's next value restores the invariant. Each value is written once, so the loop ends after N polls with all values in order.</p>
<p><b>Regret greedy</b> (unit jobs with deadlines). A set of jobs <i>fits</i> when, for every day d, at most d of its jobs have deadline ≤ d. Invariant: after each job, <code>kept</code> is a most profitable set that fits, among the jobs processed so far. Jobs arrive in deadline order, so all processed deadlines are at most the new job's deadline d, and adding the job can only break the condition for day d, exactly when <code>kept</code> already holds d jobs. If it does not break, any set T that fits has profit(T without j) ≤ profit(kept), so kept plus j is best. If it breaks, the code drops the least profitable of the d + 1. Any set T that fits and contains j has at most d − 1 other jobs, and by the exchange property of sets that fit (proved in Go deeper) one job h of <code>kept</code> can be added to those d − 1 jobs; so profit(T) − p<sub>j</sub> + p<sub>h</sub> ≤ profit(kept), that is profit(T) ≤ profit(kept) − min(kept) + p<sub>j</sub>, which is never more than what the code keeps. Sets without j are bounded by profit(kept) already. <code>SpecialTrains.java</code> also checks the result against all 2ⁿ subsets on 300 random inputs.</p>`,
  cost: `<p><b>Two heaps:</b> each insertion does at most three offers and two polls on heaps of at most ⌈n/2⌉ + 1 values: O(log n), with boxed <code>Integer</code>s; reading the median is two <code>peek</code>s and <code>size</code> calls, O(1). n insertions: O(n log n) time, O(n) space. A sorted <code>ArrayList</code> with binary search instead costs O(log n) to find the place but O(n) to shift on every insert. <b>k-way merge:</b> k initial offers, then N polls and at most N − k offers on a heap of at most k cursors: O(N log k) time, O(k) heap space plus the output. Each <code>Cursor</code> record is one small object; reusing one per list is possible with your own heap, but rarely needed. <b>Greedy schedules:</b> one sort, O(n log n), plus at most one offer and one poll per item, O(log n) each: O(n log n) in total. <b>Task Scheduler with a heap</b> touches at most 26 letters, so its heap operations are O(log 26) each.</p>`,
  template: {
    file: "practice/templates/m12-l4.java",
    varies: `<p>What varies between problems: for <b>two heaps</b>, the size rule (equal halves for a median, a 9 : 1 split for the 90th percentile) and the arithmetic of the answer; for a <b>k-way merge</b>, what a cursor is (an index into an array, a <code>ListNode</code>, a file reader) and the tie rule; for <b>greedy schedules</b>, what is sorted (arrival, deadline, capital), what the heap holds (available candidates or chosen items) and its direction, and the limit that triggers a give-back (days, ladders, fuel).</p>`
  },
  trace: {
    widget: "heap", engine: "two-heaps",
    input: { values: [12, 4, 30, 7, 18, 25, 3] },
    intro: `<p>Feed the delays of the worked example into the two heaps. For each value, predict which value crosses from <code>low</code> to <code>high</code>, whether one comes back, and the median after the step. The heaps are drawn as <code>PriorityQueue</code> stores them, so <code>low</code>'s array starts with its largest value.</p>`,
    second: { input: { values: [6, 10, 2, 8, 4] }, columns: ["x", "low", "high", "median"],
      intro: `<p>Now trace a second stream by hand: one row per value, after the rebalancing step, with both heaps as <code>PriorityQueue</code> would print them (their internal arrays) and the median as a number.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the k-way merge loop in order and indent it",
    lines: [
      { code: "while (!heap.isEmpty()) {", indent: 0 },
      { code: "Cursor c = heap.poll();", indent: 1 },
      { code: "out[w++] = c.value();", indent: 1 },
      { code: "int next = c.index() + 1;", indent: 1 },
      { code: "if (next < lists[c.list()].length) {", indent: 1 },
      { code: "heap.offer(new Cursor(lists[c.list()][next], c.list(), next));", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "int next = c.index();", indent: 1, defect: "off-by-one", why: "The cursor would offer the value it has just written, so the same value comes back for ever." },
      { code: "if (next <= lists[c.list()].length) {", indent: 1, defect: "off-by-one", why: "When next equals the length, the list is used up; reading lists[c.list()][next] then throws ArrayIndexOutOfBoundsException." },
      { code: "heap.offer(new Cursor(lists[c.list()][next], 0, next));", indent: 2, defect: "invariant", why: "The new cursor is labelled as list 0, so its successor is later read from the wrong list and the heap no longer holds one front per list." }
    ]
  },
  ladder: {
    warmup: ["P0023"],
    core: ["P0295", "P0621", "P0767"],
    stretch: ["P0502", "P0871", "P0632"],
    disguised: ["P1642"],
    deeper: [
      { title: "CSES 1076 Sliding Window Median (two heaps with lazy deletion, or two multisets)", url: "https://cses.fi/problemset/task/1076" },
      { title: "AtCoder ABC 137 D Summer Vacation (greedy with a max-heap of available jobs)", url: "https://atcoder.jp/contests/abc137/tasks/abc137_d" },
      { title: "AtCoder ABC 325 D Printing Machine (admit, then pick the earliest deadline)", url: "https://atcoder.jp/contests/abc325/tasks/abc325_d" }
    ]
  },
  bugs: [{ ref: "P0295#w1" }, { ref: "P0295#w2" }, { ref: "P0295#w3" }, { ref: "P0621#w2" }],
  whatIf: [
    { q: "What if the median is needed over the last k values only, a sliding window?", a: "The oldest value must leave at each step. Keep the two heaps but delete lazily (a map of pending removals and your own counts of valid sizes), or use two TreeMaps as multisets with O(log k) removal (480, CSES 1076)." },
    { q: "What if the question asks for the 90th percentile instead of the median?", a: "Keep the same two heaps but hold the sizes at 9 : 1, so the top of the lower heap is the 90th percentile. Rebalance after every insertion as before." },
    { q: "What if every one of the k lists holds a single value?", a: "The k-way merge becomes heapsort by offers: O(k log k). If the k values are known at once, sorting them directly is simpler." },
    { q: "What if all values are needed only once, at the end?", a: "Then no heap is needed for the median: quickselect finds it in O(n) expected. Two heaps pay off only when the answer is needed after every value." }
  ],
  contrast: {
    pattern: "monotonic-deque",
    text: `<p><b>Two heaps or a monotonic deque?</b> Both maintain an answer over changing data. A monotonic deque keeps the maximum or minimum of a sliding window in O(n) overall, because a value that is beaten by a newer value can never be the answer again and can be thrown away for good. A median or percentile has no such domination: every value may become the middle later, so nothing can be discarded, and two heaps (with lazy deletion for a window) are needed. Cue: "maximum / minimum of each window" means a deque (11.5); "median / k-th of the values so far or in a window" means heaps.</p>`
  }
};
