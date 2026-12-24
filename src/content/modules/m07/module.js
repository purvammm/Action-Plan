// Module 7 · Sorting, and sorting as a tool: module-level content. The lessons live in
// m07-l1.js … m07-l4.js next to this file. Lab outputs were recorded with Java 21.0.13 on the
// harness files the build writes to labs/m07/P0912/ (P0912.java and StressP0912.java) and on
// labs/m07/SortTiming.java; the planted versions are the classes shown in the lab steps.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;
const java = s => `<pre><code>${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0912.java
DSA Mastery in Java · P0912 Sort an Array · suite s081v8n4
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      1.1 ms  four distinct values
      input:    nums = [5,2,3,1]
      expected: [1,2,3,5]
      actual:   [5,2,3,1]
...
PASS  #8   hidden       0.0 ms  already sorted
PASS  #9   hidden       0.1 ms  all equal
...
FAIL  #13  perf         0.1 ms  n = 50 000 random values in [-50 000, 50 000]
PASS  #14  perf         0.1 ms  n = 50 000 values already in order
PASS  #15  perf         0.1 ms  n = 50 000 equal values

10 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0912 s081v8n4 5/15 001000011000011 1ect5h2`;

const MERGE_RUN = `$ java --source 21 P0912.java
DSA Mastery in Java · P0912 Sort an Array · suite s081v8n4
Java 21.0.13.1 · 15 tests

PASS  #1   visible      1.0 ms  four distinct values
PASS  #2   visible      0.1 ms  duplicates
PASS  #3   visible      0.1 ms  one element
PASS  #4   visible      0.1 ms  negatives and both extreme values
PASS  #5   hidden       0.0 ms  the worked example
PASS  #6   hidden       0.0 ms  two elements, reversed
PASS  #7   hidden       0.0 ms  three elements, reversed
PASS  #8   hidden       0.1 ms  already sorted
PASS  #9   hidden       0.1 ms  all equal
PASS  #10  hidden       0.1 ms  reverse sorted, even length
PASS  #11  hidden       0.1 ms  three values, each twice
PASS  #12  hidden       0.1 ms  alternating signs, odd length
PASS  #13  perf         8.7 ms  n = 50 000 random values in [-50 000, 50 000]
PASS  #14  perf         1.6 ms  n = 50 000 values already in order
PASS  #15  perf         1.5 ms  n = 50 000 equal values

All tests passed.
Paste this line into the course page:
RESULT P0912 s081v8n4 15/15 111111111111111 1j4tuq4

$ java --source 21 StressP0912.java 7 400
Stress test P0912 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0912 400 seed 7`;

const LAST_RUN = `$ java --source 21 P0912.java
...
PASS  #12  hidden       0.0 ms  alternating signs, odd length
PASS  #13  perf         7.2 ms  n = 50 000 random values in [-50 000, 50 000]
TLE   #14  perf       100.3 ms  n = 50 000 values already in order
      stopped after 100 ms (time limit)
TLE   #15  perf       100.5 ms  n = 50 000 equal values
      stopped after 100 ms (time limit)

2 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0912 s081v8n4 13/15 111111111111100 1hqsora

$ java --source 21 StressP0912.java 7 400
Stress test P0912 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0912 400 seed 7`;

const RANDOM2_RUN = `$ java --source 21 P0912.java
...
PASS  #13  perf         9.0 ms  n = 50 000 random values in [-50 000, 50 000]
PASS  #14  perf         4.7 ms  n = 50 000 values already in order
TLE   #15  perf       100.6 ms  n = 50 000 equal values
      stopped after 100 ms (time limit)

1 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0912 s081v8n4 14/15 111111111111110 1jetgf3`;

const RANDOM3_RUN = `$ java --source 21 P0912.java
...
PASS  #13  perf        12.4 ms  n = 50 000 random values in [-50 000, 50 000]
PASS  #14  perf         2.6 ms  n = 50 000 values already in order
PASS  #15  perf         0.2 ms  n = 50 000 equal values

All tests passed.
Paste this line into the course page:
RESULT P0912 s081v8n4 15/15 111111111111111 1j4tuq4

$ java --source 21 StressP0912.java 7 400
Stress test P0912 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0912 400 seed 7`;

const TIMING_RUN = `$ java --source 21 SortTiming.java
time in ms                          n=10000    n=20000    n=40000   growth
quick, last pivot   (sorted)           9.10      36.83     144.20     3.9x
quick, random 2-way (all equal)       11.16      44.20     161.63     3.7x
quick, random 3-way (all equal)        0.01       0.02       0.04     2.0x
quick, random 3-way (random)           0.68       1.52       3.25     2.1x
merge sort          (random)           0.83       1.63       3.51     2.2x
Arrays.sort         (random)           0.63       1.36       3.15     2.3x
growth = time at n = 40000 / time at n = 20000`;

const LAST_PIVOT = `class Solution {
    public int[] sortArray(int[] nums) {
        quickSort(nums, 0, nums.length - 1);
        return nums;
    }

    // planted: the last value is always the pivot
    private void quickSort(int[] nums, int lo, int hi) {
        if (lo >= hi) return;
        int pivot = nums[hi], i = lo;
        for (int j = lo; j < hi; j++) if (nums[j] < pivot) swap(nums, i++, j);
        swap(nums, i, hi);
        quickSort(nums, lo, i - 1);
        quickSort(nums, i + 1, hi);
    }

    private void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }
}`;

const RANDOM_TWO_WAY = `class Solution {
    public int[] sortArray(int[] nums) {
        quickSort(nums, 0, nums.length - 1);
        return nums;
    }

    // planted: a random pivot, but still a two-way partition
    private void quickSort(int[] nums, int lo, int hi) {
        if (lo >= hi) return;
        swap(nums, ThreadLocalRandom.current().nextInt(lo, hi + 1), hi);
        int pivot = nums[hi], i = lo;
        for (int j = lo; j < hi; j++) if (nums[j] < pivot) swap(nums, i++, j);
        swap(nums, i, hi);
        quickSort(nums, lo, i - 1);
        quickSort(nums, i + 1, hi);
    }

    private void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }
}`;

export default {
  id: "m07",

  intro: `<p>Sorting is two things in interviews. It is a topic in itself: you may be asked to write a sort without the library, to say which sort Java uses and what it guarantees, or to explain why no comparison sort beats n log n. And it is a tool: a large share of array problems become a single linear pass once the data is in order, and a large share of "top k" and "k-th" problems become easy once you know that you do not have to sort everything. This module covers both. Lesson 7.1 builds the four classic comparison sorts with their invariants and shows exactly when quicksort turns quadratic. Lesson 7.2 is Java's own sorting: what <code>Arrays.sort</code> and <code>List.sort</code> run in JDK 21, which promises are specification and which are implementation notes, the anti-quicksort history behind JDK-8226297, and comparators that never subtract. Lesson 7.3 sorts in linear time when the keys are small integers, and lesson 7.4 uses sorting as a first step and replaces it with quickselect, heaps or buckets when only part of the order is needed.</p>
<p>It builds on merge sort and the shape of quickselect from lesson 4.4, the Dutch-flag partition and two pointers on sorted data from module 6, and hash-map counting from module 5. It prepares binary search (M8, which needs sorted data), heaps (M12), intervals and sweeps (M13) and greedy proofs (M21). The two practice sessions use <a href="#/problem/P0973">K Closest Points to Origin</a> (sort first, then a heap or quickselect) and <a href="#/problem/P0347">Top K Frequent Elements</a> (buckets or a heap), with <a href="#/problem/P0315">Count of Smaller Numbers After Self</a> as the merge-sort stretch.</p>`,

  objectives: [
    "Write insertion sort, merge sort, a random-pivot three-way quicksort and heapsort from a blank editor, state the invariant of each, and say which are stable and what each costs in time and extra space.",
    "Explain with the decision-tree argument why a comparison sort needs about n log2 n comparisons, and name the inputs that make a fixed-pivot or two-way quicksort quadratic.",
    "Say exactly what the Java SE 21 specification guarantees about Arrays.sort and List.sort (ascending order; stability for objects), what is only an implementation note (the algorithms and the O(n log n) bound), and what JDK-8226297 changed in JDK 14.",
    "Build comparators with Comparator.comparingInt, thenComparing and reversed without subtraction, sort indices by value, and justify a custom order with an exchange argument.",
    "Choose between a comparison sort, counting sort, radix sort and buckets from the value range in the constraints.",
    "Find the k-th largest value with quickselect, derive its O(n) expected cost, and return the top k by frequency with buckets or a heap of size k."
  ],

  quiz: [
    { type: "single", q: "A quicksort picks its pivot at random but uses a two-way (Lomuto) partition. Which input still makes it take about n²/2 comparisons?",
      options: [
        { t: "All values equal", ok: true, why: "No value is smaller than the pivot, so the pivot lands at lo and the range shrinks by one per partition, whatever pivot is drawn. The lab's performance test 15 shows the time limit hit." },
        { t: "Values already sorted", ok: false, why: "A random pivot makes sorted input no worse than any other order: the expected cost is O(n log n). Only a fixed pivot fails here." },
        { t: "Values in reverse order", ok: false, why: "Again, a random pivot does not care about the input order." },
        { t: "Random values", ok: false, why: "This is the case quicksort is fast on: O(n log n) expected." }
      ] },
    { type: "match", q: "Match each sort with the invariant it keeps.",
      pairs: [
        ["Insertion sort", "nums[0..i) holds the first i values in sorted order"],
        ["Merge", "buf[lo..k) holds the k − lo smallest values of both runs, in order"],
        ["Lomuto partition", "nums[lo..i) < pivot <= nums[i..j), with the pivot waiting at hi"],
        ["Heapsort", "nums[0..end) is a max-heap and nums[end..n) holds the largest values, sorted"]
      ],
      why: "Each invariant says which part of the array is already fixed for good: a sorted prefix, the merged smallest values, the two sides of the pivot, or the sorted end behind the heap." },
    { type: "multi", q: "Which of these sorts are stable, as written in lesson 7.1?",
      options: [
        { t: "Insertion sort that shifts while nums[j] > key", ok: true, why: "A key never moves past an equal value, so equal keys keep their order." },
        { t: "Merge sort that takes the left value when nums[i] <= nums[j]", ok: true, why: "On a tie the value from the left run, which came first, goes first." },
        { t: "Quicksort with a three-way partition", ok: false, why: "Long-distance swaps can carry a record past an equal one." },
        { t: "Heapsort", ok: false, why: "Swapping the root to the end can reorder records with equal keys." }
      ] },
    { type: "short", q: "What is the fewest number of comparisons that sorts every input of 3 distinct values in the worst case? (a number)",
      answers: ["3", "three"], why: "There are 3! = 6 orders, a decision tree of height 2 has at most 4 leaves, so the height must be at least ⌈log2 6⌉ = 3, and the tree in lesson 7.1 achieves 3." },
    { type: "single", q: "What does the Java SE 21 specification itself guarantee about Arrays.sort(int[])?",
      options: [
        { t: "Only that the array ends in ascending numerical order", ok: true, why: "The dual-pivot algorithm and the O(n log n) bound are in an @implNote, which describes the JDK, not the specification." },
        { t: "O(n log n) time on every input", ok: false, why: "True of the JDK 21 source, thanks to the heapsort fallback, but it is written as an implementation note." },
        { t: "That equal values keep their order", ok: false, why: "Stability is specified for object sorts; for primitives it cannot even be observed." },
        { t: "That it is a dual-pivot quicksort", ok: false, why: "Also an implementation note: another JDK could use another algorithm." }
      ] },
    { type: "single", q: "Your contest solution runs on Java 8 and sorts an int[] of 2·10^5 values that other contestants may choose. What protects it against an anti-quicksort input?",
      options: [
        { t: "Shuffle the array before Arrays.sort, or sort an Integer[] or a list instead", ok: true, why: "Java 8 has the 2011 dual-pivot quicksort with no depth limit. A shuffle turns any crafted order into a random one, and the object sort is a merge sort with an O(n log n) worst case." },
        { t: "Nothing: Arrays.sort is O(n log n) on all data sets", ok: false, why: "That wording and the heapsort fallback arrived with JDK-8226297 in JDK 14. Up to JDK 13 the Javadoc promised O(n log n) only on 'many' data sets." },
        { t: "Arrays.sort(nums, Collections.reverseOrder())", ok: false, why: "It does not compile for an int[], and reversing the order would not help anyway." }
      ] },
    { type: "short", q: "What does the comparator (a, b) -> a - b return for a = 2 000 000 000 and b = −2 000 000 000? (a number)",
      answers: ["-294967296", "−294967296", "-294 967 296"], why: "The true difference, 4·10^9, does not fit in an int and wraps around by 2^32 to −294 967 296, so the comparator claims a < b. Overflow.java in lesson 7.2 prints it." },
    { type: "order", q: "Put the parts of this comparator in order: travel-class rank ascending, then fare from highest to lowest, then PNR.",
      items: [
        "Comparator.comparingInt((Booking b) -> classRank(b.cls()))",
        ".thenComparing(Comparator.comparingInt(Booking::fare).reversed())",
        ".thenComparing(Booking::pnr)"
      ],
      why: "The first key comes first and every later key only breaks ties. Reversing the fare inside its own comparator flips only the fare; calling reversed() at the end of the chain would flip the class rank and the PNR too." },
    { type: "multi", q: "Which of these give the indices of values[] in increasing order of value, without moving the values?",
      options: [
        { t: "An Integer[] of 0..n − 1 sorted with Arrays.sort(order, Comparator.comparingInt(i -> values[i]))", ok: true, why: "The comparator looks the value up; the object sort is stable, so ties keep index order." },
        { t: "Sorting the longs ((long) values[i] << 32) | i and reading (int) packed[r]", ok: true, why: "The value sits in the high bits and the index in the low bits, so the longs sort by value, then by index, with no boxing." },
        { t: "IntStream.range(0, n).boxed().sorted(Comparator.comparingInt(i -> values[i])).toList()", ok: true, why: "The same index sort written as a stream; sorted() is stable on an ordered stream." },
        { t: "Arrays.sort(values), then look up each value's old index with indexOf", ok: false, why: "It moves the values, which is what we wanted to avoid, and duplicates make the old index ambiguous." }
      ] },
    { type: "single", q: "Counting sort is used on 10^5 passenger ages from 0 to 120. What does it cost?",
      options: [
        { t: "O(n + 121) time and 121 counters plus the output", ok: true, why: "One pass to count, 120 additions for the running sums, one pass to place." },
        { t: "O(n log n) time", ok: false, why: "That bound is for comparison sorts; counting sort compares nothing." },
        { t: "O(n · 121) time", ok: false, why: "Each value is counted once and placed once; the 121 counters are walked once, not once per value." }
      ] },
    { type: "single", q: "After the running sums, count[v] is one past the last slot of key v. Why must the placement loop read the input from the right?",
      options: [
        { t: "So that equal keys land in input order, which makes the sort stable", ok: true, why: "--count[v] fills key v's block from its end, so the last item read must be the first item of the input. Radix sort relies on this." },
        { t: "Because reading from the left throws ArrayIndexOutOfBoundsException", ok: false, why: "The keys still land inside their blocks; only the order of equal keys is reversed." },
        { t: "Because the running sums are only valid from the right", ok: false, why: "The running sums are the same whichever way the placement loop runs." }
      ] },
    { type: "short", q: "How many passes does a base-256 LSD radix sort need for 64-bit long keys? (a number)",
      answers: ["8", "eight"], why: "64 bits in 8-bit digits is 8 digits, so 8 stable counting passes; an int needs 4." },
    { type: "match", q: "Match each Rail Saathi task with the best tool.",
      pairs: [
        ["The 5th highest fare of today's tickets, once", "Quickselect with a random pivot"],
        ["The 10 highest fares so far, refreshed after every new ticket", "A min-heap of size 10"],
        ["The 3 stations with the most bookings among 10^6 bookings", "Counts in a HashMap, then buckets by count"],
        ["Every booking listed in fare order", "Arrays.sort or List.sort"]
      ],
      why: "One rank from data in memory: quickselect, O(n) expected. A running top k: a size-k heap, O(log k) per item. Top k by frequency: counts are 1..n, so buckets give O(n). The whole order: sort." },
    { type: "short", q: "Quickselect looks for the 2nd largest of 8 values. Which index of the ascending sorted order is its target? (a number)",
      answers: ["6", "six"], why: "target = n − k = 8 − 2 = 6; only index 7, the maximum, is larger." },
    { type: "single", q: "Why does quickselect with a random pivot run in O(n) expected time when quicksort needs O(n log n)?",
      options: [
        { t: "It continues on one side only, and a random pivot shrinks the range to at most 3/4 at least half the time, so the work forms a geometric series", ok: true, why: "The phase argument bounds the expected total by 2n(1 + 3/4 + (3/4)² + …) = 8n; in KthFare.java it was 1.06n to 5.50n." },
        { t: "Its partition is cheaper than quicksort's", ok: false, why: "The partition is the same; the saving comes from dropping one side." },
        { t: "It sorts only half of the array", ok: false, why: "It sorts nothing: it only places the pivot blocks it creates." }
      ] }
  ],

  lab: {
    title: "Sort an Array two ways, then watch a quicksort go quadratic",
    problem: "P0912",
    goal: `<p>Run the course harness for <a href="#/problem/P0912">Sort an Array</a> (LeetCode 912, the first problem of lesson 7.1) from the empty stub to a verified RESULT line with your merge sort. Then plant the two quicksort mistakes of lesson 7.1, a fixed last-value pivot and a two-way partition, and see that the stress test passes them while the performance tests stop them. Fix the quicksort with a random pivot and a three-way partition, so that you have solved the problem two ways, and finally measure how the running time grows when n doubles.</p>`,
    setup: `<p>You need JDK 21 or newer, in WSL 2 or on Windows, as in the module 1 lab (<code>java -version</code> must show 21 or more). Download <code>P0912.java</code> and <code>StressP0912.java</code> with the buttons on this page, and <code>SortTiming.java</code> from the starter files, into one empty folder. The harness downloads contain your saved draft of Sort an Array if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m07/P0912/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub first, to check the toolchain on its own:</p><pre><code class="language-bash">java --source 21 P0912.java</code></pre><p>The stub returns the array unchanged, so most tests fail, but five pass by luck: one element, already sorted, all equal, and the two performance tests whose inputs are already in order. The RESULT line shows <code>5/15</code>. A stub that passes tests is a reminder that sorted inputs alone prove nothing.</p>`,
      `<p>Write down three expected answers before running your code: <code>[5, 2, 3, 1]</code> gives <code>[1, 2, 3, 5]</code>; <code>[5, 1, 1, 2, 0, 0]</code> gives <code>[0, 0, 1, 1, 2, 5]</code>; <code>[−3, 0, −50000, 50000]</code> gives <code>[−50000, −3, 0, 50000]</code>. These are tests 1, 2 and 4.</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of both files with your merge sort from lesson 7.1 (keep <code>public int[] sortArray(int[] nums)</code>). In <code>StressP0912.java</code> replace only that class: the <code>class Brute</code> after it must stay. Then run both commands and paste the RESULT line into the "Run it locally" box on the Sort an Array page:</p><pre><code class="language-bash">java --source 21 P0912.java
java --source 21 StressP0912.java 7 400</code></pre>`,
      `<p>Plant the first quicksort mistake. Before running, predict which of the 15 tests it fails and whether the stress test will notice. Put this class into both files and run both commands again:</p>${java(LAST_PIVOT)}`,
      `<p>Plant the second mistake: a random pivot, still with a two-way partition. Predict again, then run both commands. The harness already imports <code>java.util.concurrent.*</code>, so <code>ThreadLocalRandom</code> needs no import line.</p>${java(RANDOM_TWO_WAY)}`,
      `<p>Now fix it properly: write the random-pivot, three-way quicksort from the lesson 7.1 template as your <code>Solution</code> (<code>quickSort</code> becomes a private instance method; <code>swap</code> stays). Run both commands. When everything passes you have solved Sort an Array two ways; keep both versions in your notes.</p>`,
      `<p>Measure the growth. <code>SortTiming.java</code> times both planted quicksorts on their worst inputs, the three-way quicksort, merge sort and <code>Arrays.sort</code>, at n = 10 000, 20 000 and 40 000. Predict the "growth" column first: how much longer should an O(n²) sort take when n doubles, and an O(n log n) one? Then run it:</p><pre><code class="language-bash">java --source 21 SortTiming.java</code></pre>`,
      `<p>Log the lab as an insight card for Sort an Array: the trigger is "sort without the library, n up to 5·10⁴", the technique merge sort or a random three-way quicksort, and the trap "a fixed pivot or a two-way partition passes every small test and fails only on sorted or all-equal input".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines must not). Step 2, the stub (lines cut):</p>
${term(STUB_RUN)}
<p>Step 4, merge sort:</p>
${term(MERGE_RUN)}
<p>Step 5, the last-value pivot: every small test and the whole stress test pass, and both performance tests with ordered or equal input hit the 100 ms limit:</p>
${term(LAST_RUN)}
<p>Step 6, the random pivot with a two-way partition: sorted input is fine now, all-equal input is not (its stress test passes too):</p>
${term(RANDOM2_RUN)}
<p>Step 7, the random pivot with a three-way partition:</p>
${term(RANDOM3_RUN)}
<p>Step 8, the timing run:</p>
${term(TIMING_RUN)}`,
    verify: `<p>Both correct versions must end with exactly <code>RESULT P0912 s081v8n4 15/15 111111111111111 1j4tuq4</code> and the stress test with <code>STRESS PASS P0912 400 seed 7</code>; paste the RESULT line on the Sort an Array page to record the attempt as "Passed (local run)". The last-value pivot must print <code>13/15</code> with the pattern <code>111111111111100</code>, and the two-way random version <code>14/15</code> with <code>111111111111110</code>, while both still pass the stress test: random small inputs cannot see a speed bug. In <code>SortTiming</code>, the growth of the first two rows should be close to 4 (doubling n quadruples n²) and the growth of the O(n log n) rows close to 2; times of a millisecond or less are noisy, so anything from about 1.5 to 2.5 is fine there.</p>`,
    fixes: [
      { problem: "P0912.java:625: error: class, interface, enum, or record expected (pointing at an import line), then error: compilation failed", fix: "You pasted an import line above your class at the bottom of the file. Imports may only appear at the top, and the harness already imports java.util.*, java.util.function.*, java.util.stream.* and java.util.concurrent.*, so delete the line." },
      { problem: "StressP0912.java stops with Exception in thread \"main\" java.lang.ClassNotFoundException: Brute", fix: "You replaced everything from class Solution to the end of the file and deleted class Brute, the stress test's oracle. Download the file again (or copy it from labs/m07/P0912/) and replace only the Solution class." },
      { problem: "A correct merge sort shows TLE on test 13, the 50 000 random values, with a time close to 100 ms", fix: "The limit is tight because n is small, and a slow or busy laptop can miss it. Run java -DlimitFactor=3 --source 21 P0912.java to triple every limit, close other programs, or run it twice: the first run includes JIT warm-up." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder with both of your solutions; the merge version is the one to write in an interview, and the quicksort version is the one to explain.</p>`,
    reflection: "The last-value pivot passed all 12 small tests and 400 random stress inputs, and failed only the performance tests on ordered and on equal values. Which input families would you now add to your own checklist for any sort or any partition-based code, and why can a stress test with small random inputs never find them?",
    files: ["labs/m07/SortTiming.java"]
  },

  summary: `<p><b>Comparison sorts (7.1).</b> Insertion sort keeps <code>nums[0..i)</code> sorted: O(n + inversions), stable with a strict <code>&gt;</code>, in place. Merge sort merges two sorted halves through one buffer: O(n log n) always, n extra values, stable with <code>&lt;=</code>. Quicksort partitions around a pivot: a fixed last-value pivot is quadratic on sorted input and a two-way partition on all-equal input (1 999 000 comparisons for n = 2 000); a random pivot with a three-way partition is O(n log n) expected, O(log n) stack when you recurse into the smaller side, not stable. Heapsort builds a max-heap in O(n) and moves the root to the end n − 1 times: O(n log n) worst case, O(1) extra, not stable, slowest in practice on large arrays. Any comparison sort needs ⌈log₂ n!⌉ ≈ n log₂ n − 1.44n comparisons on some input.</p>
<p><b>Sorting in Java (7.2).</b> Primitive arrays: <code>DualPivotQuicksort</code>, ascending only, no comparator. Since JDK 14 (JDK-8226297) it finishes small parts with insertion sort, merges inputs made of few runs, splits with two pivots or one pivot three ways, and switches to heapsort after 64 levels, so no input is quadratic; but that bound is an implementation note, and JDK 7 to 13 could be attacked: Codeforces contestants published generators for such inputs, for Java 7 in July 2012 and earlier for Java 6 (history). Objects (<code>Arrays.sort(Object[])</code>, <code>List.sort</code>, <code>Collections.sort</code>): TimSort, stable by specification, n − 1 comparisons on sorted input. Comparators: <code>comparingInt</code>, <code>thenComparing</code>, <code>reversed()</code> right after its key; never <code>a − b</code> (2·10⁹ − (−2·10⁹) = −294 967 296). Sort indices with an <code>Integer[]</code> and a key comparator, or pack <code>(value &lt;&lt; 32) | index</code> into longs. Custom orders need a transitive pairwise rule and an exchange argument.</p>
<p><b>Linear-time sorts (7.3).</b> Small integer keys: count, running sums (count[v] = keys ≤ v), place from the right with <code>out[--count[k]]</code>: O(n + k), stable, no comparisons. Shift by the minimum for negatives; cap keys when everything above a threshold behaves the same. LSD radix: one stable pass per digit, four 8-bit passes for an int, flip the sign bit. Buckets for evenly spread values and for frequencies (1..n). Huge ranges: radix or a comparison sort, never 10⁹ counters.</p>
<p><b>Sorting as a tool (7.4).</b> Sort, then sweep, two pointers or a greedy pass. For one rank: quickselect at index n − k, random pivot, three-way partition, keep the side with the target: O(n) expected (at most 8n by the phase argument), O(n²) worst case, reorders the array. Top k: a min-heap of size k (O(n log k), streams) or buckets by count (O(n)).</p>`,

  cheatsheet: `<p><b>Which sort, from the constraints</b></p>
<table>
<thead><tr><th>Situation</th><th>Use</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Production code, or the library is allowed</td><td><code>Arrays.sort</code> / <code>List.sort</code></td><td>O(n log n)</td></tr>
<tr><td>"No built-in sort", guaranteed bound</td><td>Merge sort (heapsort if O(1) extra space)</td><td>O(n log n)</td></tr>
<tr><td>In place and fast on average</td><td>Quicksort: random pivot, three-way partition</td><td>O(n log n) expected</td></tr>
<tr><td>Tiny or nearly sorted</td><td>Insertion sort</td><td>O(n + inversions)</td></tr>
<tr><td>Keys are small integers in [0, k]</td><td>Counting sort</td><td>O(n + k)</td></tr>
<tr><td>Fixed-width integers, huge range</td><td>LSD radix sort, 8 bits per pass</td><td>O(4n) for int</td></tr>
<tr><td>Only the k-th value or the median</td><td>Quickselect</td><td>O(n) expected</td></tr>
<tr><td>Top k from a stream</td><td>Min-heap of size k</td><td>O(n log k)</td></tr>
<tr><td>Top k by frequency</td><td>HashMap counts, then buckets by count</td><td>O(n)</td></tr>
</tbody>
</table>
<p><b>Invariants</b></p>
<ul>
<li>Insertion: <code>nums[0..i)</code> sorted; shift values <code>&gt; key</code>, drop the key at <code>j + 1</code>.</li>
<li>Merge: <code>buf[lo..k)</code> = the k − lo smallest of both runs; <code>&lt;=</code> takes the left on ties; copy both leftovers.</li>
<li>Three-way partition: <code>[lo, lt) &lt; pivot</code>, <code>[lt, k) == pivot</code>, <code>(gt, hi] &gt; pivot</code>, <code>[k, gt]</code> unseen; <code>swap(nums, k, gt--)</code> without <code>k++</code>.</li>
<li>Heapsort: <code>nums[0..end]</code> max-heap, <code>nums(end..n)</code> sorted largest values; children of i are 2i + 1 and 2i + 2.</li>
<li>Counting: after running sums, <code>count[v]</code> = keys ≤ v = one past v's last slot; place from the right.</li>
<li>Quickselect: the answer stays in <code>nums[lo..hi]</code>; target = n − k for the k-th largest.</li>
</ul>
<p><b>Java facts (JDK 21 source)</b></p>
<ul>
<li><code>Arrays.sort(int[])</code>: dual-pivot quicksort; insertion sort below 44 (left end), run merging, heapsort after 64 levels (since JDK 14, JDK-8226297); <code>byte[]</code> &gt; 64 and <code>char[]</code>/<code>short[]</code> &gt; 1750 are counting-sorted. Specification: ascending order only.</li>
<li>Object sorts: TimSort (<code>ComparableTimSort</code> without a comparator); stable by specification; ≤ n/2 extra references; n − 1 comparisons on sorted input.</li>
<li>No <code>Arrays.sort(int[], Comparator)</code>: sort, then reverse; or box.</li>
<li>Broken comparator: wrong order, or "Comparison method violates its general contract!" (optional, not guaranteed).</li>
</ul>
<p><b>Comparator templates</b></p>
<pre><code>list.sort(Comparator.comparingInt(Booking::fare).reversed()
                    .thenComparingInt(Booking::minute)
                    .thenComparing(Booking::pnr));
Arrays.sort(order, Comparator.comparingInt(i -&gt; values[i]));   // Integer[] order: index sort
packed[i] = ((long) values[i] &lt;&lt; 32) | i;                        // no boxing; index = (int) packed[r]
(a, b) -&gt; Long.compare((long) a.t() * b.w(), (long) b.t() * a.w())   // pairwise rule, cross-multiplied</code></pre>
<p><b>Quickselect in short</b></p>
<pre><code>int target = n - k, lo = 0, hi = n - 1;
while (true) {
    int pivot = nums[random in lo..hi];
    // three-way partition of [lo, hi] into lt, gt
    if (target &lt; lt) hi = lt - 1;
    else if (target &gt; gt) lo = gt + 1;
    else return pivot;
}</code></pre>
<p><b>Traps:</b> <code>a − b</code> in a comparator · <code>reversed()</code> at the end of a chain · <code>k − 1</code> for the k-th largest · a max-heap for the k largest · <code>new int[max]</code> for keys 0..max · placing counting-sort items from the left · radix sort without the sign flip · a fixed pivot or a two-way partition · forgetting that quickselect reorders its input.</p>`,

  references: [
    { title: "Java SE 21 API: java.util.Arrays (the sort methods and their implementation notes)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.): Chapter 2, Sorting", url: "https://algs4.cs.princeton.edu/20sorting/" },
    { title: "OpenJDK commit for JDK-8226297: Dual-pivot quicksort improvements (JDK 14)", url: "https://github.com/openjdk/jdk/commit/de54eb15130848d4efc266891e41b978f444f9f3" },
    { title: "CP-Algorithms: K-th order statistic in O(N)", url: "https://cp-algorithms.com/sequences/k-th.html" }
  ]
};
