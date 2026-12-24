// Lesson 7.2 · Sorting in Java. Every claim about Arrays.sort, List.sort and the comparators was
// checked against the JDK 21 source (corretto-21.0.13.1.2, lib/src.zip: java/util/Arrays.java,
// DualPivotQuicksort.java, TimSort.java, ComparableTimSort.java, List.java, Comparator.java), and
// against the JDK 11.0.2 and 17.0.2 sources for the history. The commit of JDK-8226297 was looked
// up in openjdk/jdk (de54eb15130848d4efc266891e41b978f444f9f3, in tag jdk-14+23). Outputs come from
// practice/examples/m07-l2/*.java; the timings are a recorded benchmark on the course build machine.
const box = (x, y, w, h, cls, lines) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${lines.map((l, i) => `<text class="${i ? "t-s" : "t t-b"}" x="${x + 10}" y="${y + 20 + i * 17}">${l}</text>`).join("")}`;

export default {
  id: "m07-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m07-l1", "m02-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Java has two sorts. Arrays of primitives such as <code>int[]</code> are sorted by a quicksort, and since two equal ints cannot be told apart, nobody can notice whether equal values swapped places. Arrays and lists of objects are sorted by a merge sort called TimSort, which is guaranteed to keep equal elements in their original order. You describe the order with a comparator built from keys, such as "by fare, then by booking minute", and you never compare two numbers by subtracting them.</p>`,
  analogy: {
    text: `<p>A station master gives the ticket clerk a rule for the queue: "first by travel class, then by booking time". The clerk applies the rule to two passengers at a time and never questions it. A good rule settles every pair the same way every time. A rule worked out on a broken calculator can say that A goes before B, B before C and C before A, and then no queue satisfies it.</p>`,
    limit: `<p>A human clerk would notice the contradiction and ask. Java's sort notices only sometimes, and then throws an exception; most of the time it quietly returns a wrongly ordered list.</p>`
  },
  how: `<p><b>Which algorithm runs.</b> In JDK 21, <code>Arrays.sort</code> on <code>int[]</code>, <code>long[]</code>, <code>short[]</code>, <code>char[]</code>, <code>byte[]</code>, <code>float[]</code> and <code>double[]</code> calls <code>DualPivotQuicksort</code>. <code>Arrays.sort(Object[])</code> calls <code>ComparableTimSort</code>, and <code>Arrays.sort(T[], Comparator)</code> calls <code>TimSort</code>. <code>Collections.sort(list)</code> calls <code>list.sort(null)</code>; <code>ArrayList.sort</code> sorts its own backing array with <code>Arrays.sort</code>, and the default <code>List.sort</code> copies the list into an array, sorts it and writes it back. There is no <code>Arrays.sort(int[], Comparator)</code>: a primitive array is always sorted ascending, and <code>Arrays.sort(nums, Collections.reverseOrder())</code> on an <code>int[]</code> does not compile (<code>no suitable method found for sort(int[],Comparator&lt;Object&gt;)</code>).</p>
<p><b>Inside the primitive sort</b> (from the JDK 21 source of <code>DualPivotQuicksort</code>, version 2018.08.18). Small parts are finished by insertion sort: fewer than 44 values at the left end of the array, and a "mixed insertion sort" for other parts below 65 values plus an allowance that grows with depth. The whole array, and large inner parts, are first scanned for runs that are already in order; if there are few enough runs, they are merged instead. Otherwise five sample values spread across the range are sorted. If all five differ, two pivots split the range into three parts (smaller than the first pivot, between the pivots, larger than the second). If any two are equal, one pivot and a three-way partition handle the duplicates. Every level of partitioning adds to a depth counter, and once it passes <code>MAX_RECURSION_DEPTH</code>, which is 64 levels, the remaining range is sorted by heapsort: the source comment reads "Switch to heap sort if execution time is becoming quadratic". <code>byte[]</code> arrays longer than 64 and <code>char[]</code> and <code>short[]</code> arrays longer than 1750 are counting-sorted instead (lesson 7.3).</p>
<p><b>Inside the object sort.</b> TimSort walks the array once, finds runs that are already ascending or strictly descending (it reverses those), extends short runs to a minimum length between 16 and 32 with binary insertion sort, and merges neighbouring runs; when one run keeps winning, the merge "gallops", searching ahead instead of comparing one by one. Below 32 elements it does a single binary insertion sort without merging. Its temporary storage is at most n/2 references. On sorted or reversed input it needs only n − 1 comparisons (99 999 for 100 000 values in <code>practice/examples/m07-l2/TimSortCount.java</code>).</p>
<p><b>What is guaranteed, and what is not.</b> Read the Javadoc carefully: some sentences are the specification, which every Java implementation must follow, and some are an <code>@implNote</code> (implementation note), which describes only this JDK.</p>
<table>
<thead><tr><th>Claim</th><th>Status in Java SE 21</th></tr></thead>
<tbody>
<tr><td><code>Arrays.sort(int[])</code> sorts into ascending numerical order</td><td>Specification</td></tr>
<tr><td><code>Arrays.sort(double[])</code> puts −0.0 before 0.0 and NaN last</td><td>Specification (the total order of <code>Double.compareTo</code>)</td></tr>
<tr><td>Object sorts (<code>Arrays.sort(Object[])</code>, <code>Arrays.sort(T[], Comparator)</code>, <code>List.sort</code>, <code>Collections.sort</code>) are stable</td><td>Specification: "guaranteed to be stable"</td></tr>
<tr><td>The primitive sort is a dual-pivot quicksort with O(n log n) performance on all data sets</td><td>Implementation note only; true of the JDK 21 source because of the heapsort fallback</td></tr>
<tr><td>The object sort is TimSort, about n comparisons on nearly sorted input, at most n/2 extra references</td><td>Implementation note only</td></tr>
<tr><td>A comparator that breaks its contract makes the sort throw</td><td>Not guaranteed: <code>IllegalArgumentException</code> is "optional"; often the sort just returns a wrong order</td></tr>
</tbody>
</table>
<p><b>History: anti-quicksort tests on judges.</b> The dual-pivot quicksort arrived in JDK 7. Up to JDK 13 its Javadoc promised O(n log n) only "on many data sets that cause other quicksorts to degrade to quadratic performance", and the JDK 11 source has no depth limit and no heapsort. Its samples sit at fixed positions, so an input can be built that defeats them. On Codeforces, where contestants may "hack" other contestants' solutions with their own test cases, such inputs became a known weapon against Java solutions that called <code>Arrays.sort(int[])</code>: a blog post from July 2012 titled "Arrays.sort() for primitive types works in O(n^2) in Java 7" published a generator for such inputs, and an earlier post had done the same for Java 6. The usual defences were to shuffle the array before sorting, or to sort an <code>Integer[]</code> or <code>ArrayList&lt;Integer&gt;</code>, whose merge sort has no bad inputs. JDK-8226297, "Dual-pivot quicksort improvements" by Vladimir Yaroslavskiy, was committed in November 2019 and first shipped in JDK 14. It rewrote the class, added the heapsort fallback and changed the Javadoc to "O(n log(n)) performance on all data sets". On JDK 14 or newer a crafted input cannot make <code>Arrays.sort(int[])</code> quadratic; on a judge that still runs an older Java, such as CSES with Java 11, it can, and the old defences still apply.</p>
<p><b>Comparators.</b> A <code>Comparator&lt;T&gt;</code> returns a negative number, zero or a positive number. Build it from keys: <code>Comparator.comparingInt(Booking::fare)</code> compares one int key with <code>Integer.compare</code>; <code>.thenComparingInt(Booking::minute)</code> breaks ties; <code>.thenComparing(Booking::pnr)</code> uses a key's natural order; <code>Comparator.comparing(Booking::cls, Comparator.reverseOrder())</code> reverses one key. <code>reversed()</code> reverses the <i>whole</i> comparator built so far, so put it directly after the key it should reverse. Never write <code>(a, b) -&gt; a - b</code>: when the values differ by more than 2³¹ − 1 the subtraction overflows and the sign flips. <code>Overflow.java</code> shows 2 000 000 000 − (−2 000 000 000) evaluating to −294 967 296, a three-element sort coming back unsorted, and 2 000 random ints making TimSort throw "Comparison method violates its general contract!".</p>
<p><b>Sorting indices by value.</b> When the positions matter (report original indices, sort two parallel arrays together), sort an <code>Integer[]</code> of indices with <code>Comparator.comparingInt(i -&gt; values[i])</code>. The object sort is stable, so equal values keep index order. To avoid boxing, pack each pair into one <code>long</code>, <code>((long) value &lt;&lt; 32) | index</code>, sort the <code>long[]</code> and read the index back from the low 32 bits.</p>
<p><b>Custom orders.</b> Some orders come from a table: rank each travel class (1A before 2A before 3A before SL) and compare the ranks. Others come from a pairwise rule: decide which of two neighbours should go first by comparing the two ways of placing them, as <code>PairRule.java</code> does for maintenance jobs. Before sorting with such a rule, prove that it is transitive; the usual proof is that it orders the items by one number each. LeetCode 179, the first problem of this lesson, needs exactly this kind of rule.</p>`,
  diagrams: [
    {
      id: "which-sort", title: "Which algorithm Arrays.sort and List.sort run in JDK 21",
      alt: "Two columns. Left: primitive arrays such as int[], long[] and double[] go to the dual-pivot quicksort of JDK 14 and later: insertion sort for small parts, merging when the input is made of a few sorted runs, two pivots or one pivot with a three-way split, and heapsort after 64 levels of partitioning; byte[] longer than 64 and char[] or short[] longer than 1750 are counting-sorted. It is not stable and has no comparator. Right: Object[], T[] with a comparator, List.sort and Collections.sort go to TimSort: it finds ascending or strictly descending runs, extends short runs with binary insertion sort, and merges runs with galloping. It is stable by specification and about n comparisons on sorted input.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${box(8, 8, 300, 52, "c-hl", ["int[], long[], double[], char[] …", "Arrays.sort(primitive array)"])}
${box(332, 8, 300, 52, "c-alt", ["Object[], T[] + Comparator", "Arrays.sort, List.sort, Collections.sort"])}
<path class="ar" d="M 158 62 L 158 86"/><path class="ar" d="M 482 62 L 482 86"/>
${box(8, 92, 300, 160, "c-box", ["Dual-pivot quicksort (JDK 14+)", "small parts: insertion sort", "a few sorted runs: merge them", "5 samples all differ: 2 pivots, 3 parts", "samples repeat: 1 pivot, 3-way split", "deeper than 64 levels: heapsort", "byte[] > 64, char[]/short[] > 1750: counting"])}
${box(332, 92, 300, 160, "c-box", ["TimSort", "find runs (reverse strictly descending)", "extend short runs: binary insertion sort", "merge neighbouring runs, galloping", "below 32 elements: one insertion sort", "extra space: at most n/2 references", "sorted input: n − 1 comparisons"])}
<text class="t-s" x="8" y="278">No comparator; stability cannot be seen.</text>
<text class="t-s" x="332" y="278">Stable: guaranteed by the specification.</text>
</svg>`
    },
    {
      id: "overflow", title: "Why a − b is not a comparison",
      alt: "The int range runs from −2 147 483 648 to 2 147 483 647. The true difference 2 000 000 000 − (−2 000 000 000) = 4 000 000 000 lies beyond the top of the range, so it wraps around by 2 to the power 32 and becomes −294 967 296. The comparator then reports that 2 000 000 000 is smaller than −2 000 000 000.",
      svg: `<svg viewBox="0 0 640 172" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="40" y="40" width="440" height="30" rx="6"/>
<text class="t-s" x="40" y="88">−2 147 483 648</text><text class="t-s" x="480" y="88" text-anchor="end">2 147 483 647</text>
<text class="t" x="260" y="60" text-anchor="middle">the int range</text>
<rect class="c-alt" x="560" y="40" width="70" height="30" rx="6"/><text class="t-s" x="595" y="60" text-anchor="middle">4·10⁹</text>
<path class="ar" d="M 595 76 C 595 140, 240 150, 222 78"/>
<text class="t-s" x="320" y="160" text-anchor="middle">wraps by 2³²: 4 000 000 000 − 4 294 967 296 = −294 967 296</text>
<path class="ln-dash" d="M 222 36 L 222 74"/>
<text class="t-s" x="40" y="22">credit − debit with credit = 2 000 000 000 and debit = −2 000 000 000</text>
</svg>`
    }
  ],
  example: {
    title: "Comparators, overflow, index sorts and a pairwise rule on Rail Saathi data",
    tabs: [
      { label: "BookingSort.java", file: "practice/examples/m07-l2/BookingSort.java",
        output: "by fare:              [P101 SL 450 @5, P103 SL 450 @2, P106 SL 450 @8, P102 3A 1200 @9, P105 3A 1200 @1, P104 2A 1750 @7]\nfare desc, minute:    [P104 2A 1750 @7, P105 3A 1200 @1, P102 3A 1200 @9, P103 SL 450 @2, P101 SL 450 @5, P106 SL 450 @8]\nreversed() at end:    [P104 2A 1750 @7, P102 3A 1200 @9, P105 3A 1200 @1, P106 SL 450 @8, P101 SL 450 @5, P103 SL 450 @2]\nclass, fare, PNR:     [P104 2A 1750 @7, P102 3A 1200 @9, P105 3A 1200 @1, P101 SL 450 @5, P103 SL 450 @2, P106 SL 450 @8]\n" },
      { label: "Overflow.java", file: "practice/examples/m07-l2/Overflow.java",
        output: "credit - debit as int: -294967296\nInteger.compare:       1\na - b:           [2000000000, -2000000000, 0]\nInteger.compare: [-2000000000, 0, 2000000000]\nseed 0, a - b:           returned, sorted = false\nseed 0, Integer.compare: sorted = true\nseed 14, a - b:           threw IllegalArgumentException: Comparison method violates its general contract!\nseed 14, Integer.compare: sorted = true\n" },
      { label: "IndexSort.java", file: "practice/examples/m07-l2/IndexSort.java",
        output: "order by delay:   [1, 4, 3, 0, 5, 2]\nmost delayed:     [2, 5, 0, 3, 1, 4]\nrank:             [3, 0, 5, 2, 1, 4]\norder via longs:  [1, 4, 3, 0, 5, 2]\ndelays unchanged: [5, -3, 12, 0, -3, 7]\n" },
      { label: "PairRule.java", file: "practice/examples/m07-l2/PairRule.java",
        output: "order by the rule: [doors, brakes, wipers, pantry, lights, toilets]\ncost by the rule:  29400\nshortest first:    35700\nbest of all 720:   29400\n" }
    ],
    note: `<p>Run each with <code>java --source 21 File.java</code>. In <code>BookingSort</code>, the three SL bookings with fare 450 stay in booking order (P101, P103, P106) because <code>List.sort</code> is stable, and the third line shows <code>reversed()</code> at the end of the chain flipping the minutes too (P102 at minute 9 now comes before P105 at minute 1). In <code>Overflow</code>, seed 0 shows the more common failure: no exception, just a list that is not sorted. In <code>IndexSort</code>, trains 1 and 4 share a delay of −3 and stay in index order in every line. In <code>PairRule</code>, wipers and pantry tie under the rule (5 · 90 = 15 · 30) and keep their input order; the rule's order matches the best of all 720 orders, while "shortest job first" costs 35 700.</p>`
  },
  extraFiles: [
    { file: "practice/examples/m07-l2/TimSortCount.java", run: true,
      output: "n = 100000, n log2 n = 1660964\nsorted:   99999\nreversed: 99999\nshuffled: 1534737\n" }
  ],
  tryIt: [
    { type: "predict", q: `<p><code>ArrayList.sort</code> with a counting comparator runs on 100 000 Integers that are already in ascending order. How many times is the comparator called?</p>`,
      answer: "99999", accept: ["99999", "99 999", "99,999", "n - 1", "n-1"],
      explain: `<p>TimSort first looks for a run: it compares each neighbouring pair once, finds that the whole list is one ascending run, and stops, so n − 1 = 99 999 calls. A strictly descending list also costs 99 999: TimSort reverses the run in place. A shuffled list costs 1 534 737, a little below n log₂ n = 1 660 964. <code>practice/examples/m07-l2/TimSortCount.java</code> prints all three.</p>` },
    { type: "choose", q: `<p>Sort Rail Saathi bookings by fare from highest to lowest, and bookings with equal fares by booking minute, earliest first. Which comparator does that?</p>`,
      options: [
        { t: "Comparator.comparingInt(Booking::fare).reversed().thenComparingInt(Booking::minute)", ok: true, why: "reversed() flips only the fare comparator built so far; the minute is added afterwards, in ascending order." },
        { t: "Comparator.comparingInt(Booking::fare).thenComparingInt(Booking::minute).reversed()", ok: false, why: "reversed() at the end flips the whole chain, so equal fares come out latest minute first, as the third line of BookingSort shows." },
        { t: "Comparator.comparingInt(Booking::minute).thenComparingInt(Booking::fare).reversed()", ok: false, why: "The keys are in the wrong order: this sorts by minute first, and the fare only breaks ties between equal minutes." },
        { t: "Comparator.comparingInt(Booking::fare).thenComparingInt(Booking::minute)", ok: false, why: "This puts the lowest fare first." }
      ] },
    { type: "fixbug", q: `<p>Platform blocks are <code>int[]{start, end}</code> in seconds since 2000, and starts can be negative for test fixtures before that year. This sort sometimes leaves blocks out of order. Rewrite the line.</p>`,
      code: "Arrays.sort(blocks, (x, y) -> x[0] - y[0]);",
      answer: "Arrays.sort(blocks, Comparator.comparingInt(x -> x[0]));",
      accept: ["Arrays.sort(blocks, Comparator.comparingInt(x -> x[0]))", "Arrays.sort(blocks, (x, y) -> Integer.compare(x[0], y[0]));", "Arrays.sort(blocks, (x, y) -> Integer.compare(x[0], y[0]))", "Comparator.comparingInt(x -> x[0])", "Integer.compare(x[0], y[0])"],
      explain: `<p>Seconds since 2000 are already about 8.5·10⁸ today, so two starts far apart on either side of zero differ by more than 2³¹ − 1 and the subtraction overflows. <code>Comparator.comparingInt</code> compares with <code>Integer.compare</code>, which only uses <code>&lt;</code> and <code>==</code> and never overflows.</p>` }
  ],
  mistakes: [
    { mistake: `<p>Writing a comparator as <code>(a, b) -&gt; a - b</code>, or <code>(x, y) -&gt; x[0] - y[0]</code> for arrays.</p>`,
      fix: `<p>It is correct only while every difference fits in an int. With values of both signs near the int limits the sign flips: <code>Overflow.java</code> shows a wrong order without any error for one seed and <code>IllegalArgumentException</code> for another. Use <code>Integer.compare</code>, <code>Long.compare</code> or <code>Comparator.comparingInt</code>, which never subtract.</p>` },
    { mistake: `<p>Putting <code>reversed()</code> at the end of a chain to reverse only the first key.</p>`,
      fix: `<p><code>reversed()</code> reverses the comparator it is called on, which is the whole chain so far. Call it right after the key it should reverse, or reverse a single key with <code>Comparator.comparing(key, Comparator.reverseOrder())</code>.</p>` },
    { mistake: `<p>Trying <code>Arrays.sort(nums, Collections.reverseOrder())</code> on an <code>int[]</code>.</p>`,
      fix: `<p>It does not compile: primitive arrays have no comparator overload. Sort ascending and reverse the array in place, or box into an <code>Integer[]</code> if you need a comparator anyway, and accept the cost: in a recorded run with JDK 21, sorting 10⁶ random values took about 74 ms as an <code>int[]</code> and about 270 ms as an <code>Integer[]</code>.</p>` },
    { mistake: `<p>Using a comparator that ignores some fields as the order of a <code>TreeSet</code> or <code>TreeMap</code>.</p>`,
      fix: `<p>A sorted set decides equality with its comparator, not with <code>equals</code>: two trains at the same minute compare as 0 and the second one is silently refused. Add tie-breakers until the comparator separates every pair of distinct elements, for example <code>.thenComparingInt(Train::id)</code>.</p>` },
    { mistake: `<p>Believing that <code>Arrays.sort(int[])</code> is still exposed to anti-quicksort inputs, or that the defence is never needed.</p>`,
      fix: `<p>Both depend on the Java version. On JDK 14 and newer the implementation falls back to heapsort, so no input makes it quadratic. On JDK 13 or older it can be attacked, and shuffling first or sorting objects is the defence. Check the judge's Java version before you decide.</p>` }
  ],
  production: `<p>Comparators are everywhere in services: sorting search results, building leaderboards, ordering events before a sweep. Three habits keep them safe. First, make the order total: end every chain with a unique key such as an id, so that equal-looking records always come out in the same order. Databases need the same care: PostgreSQL's documentation says that rows equal under the <code>ORDER BY</code> columns are returned in an implementation-dependent order, so paginated APIs add the primary key to <code>ORDER BY</code>, otherwise a row can appear on two pages or on none. Second, never compare by subtracting, and never read mutable state inside a comparator: "Comparison method violates its general contract!" in a production log almost always means one of the two. Third, choose the representation with the cost in mind: an <code>int[]</code> or a packed <code>long[]</code> sorted about 3.5 times faster than boxed <code>Integer</code> objects in the recorded run (Common mistakes), and an index sort over a primitive array avoids copying large records. For text shown to people, <code>String.compareTo</code> compares UTF-16 code units, so "Zebra" sorts before "apple"; locale-aware order needs a <code>java.text.Collator</code>.</p>`,
  deeper: `<p><b>TimSort in more detail.</b> <code>minRunLength(n)</code> returns a length between 16 and 32 for n ≥ 32, chosen so that the number of runs is a power of two or slightly less, which keeps the merges balanced. Pending runs sit on a stack whose lengths must shrink fast enough, and the merge rules restore that after each push. In 2015 a team using the KeY verifier (the Envisage project) showed that the original rules could leave the invariant broken deeper in the stack, so that very large arrays could overflow the fixed-size run stack. The JDK's fix sized the stack for the worst case, and the JDK 21 source still cites their paper next to <code>stackLen = 49</code>. Galloping starts after <code>MIN_GALLOP = 7</code> consecutive wins by one run and adapts to the data.</p>
<p><b>The comparator contract.</b> The sign of <code>compare(a, b)</code> must be the opposite of <code>compare(b, a)</code>; if a ≤ b and b ≤ c then a ≤ c; and if <code>compare(a, b) == 0</code>, a and b must compare the same way with every c. A subtracting comparator breaks transitivity: with overflow, 2·10⁹ &lt; −2·10⁹ &lt; 0 &lt; 2·10⁹ is a cycle. Being "consistent with equals" (comparing 0 exactly when <code>equals</code> is true) is recommended but not required, except that sorted sets and maps then behave by the comparator.</p>
<p><b>parallelSort.</b> <code>Arrays.parallelSort(int[])</code> passes the common pool's parallelism to the same <code>DualPivotQuicksort</code>, which can then split work across threads with a parallel merge. For objects it runs a parallel merge sort when the array is longer than 8 192 elements (<code>MIN_ARRAY_SORT_GRAN = 1 &lt;&lt; 13</code>) and the pool has more than one thread, and the specification guarantees that it is stable too.</p>
<p><b>Shuffling as a defence on old JDKs.</b> A Fisher–Yates shuffle (<code>Collections.shuffle</code>, or a loop that swaps <code>a[i]</code> with <code>a[random(0..i)]</code>) costs O(n) and turns any crafted input into a uniformly random order, so a deterministic pivot rule then behaves as it does on random data, which is O(n log n) in expectation.</p>
<p><b>Custom orders and exchange arguments.</b> If a rule says "a before b exactly when f(a) ≤ f(b)" for some number f, it is transitive automatically. For the maintenance jobs, a before b exactly when minutes(a) · waiting(b) ≤ minutes(b) · waiting(a), that is when minutes/waiting is smaller: Smith's rule from scheduling theory. Comparing by cross-multiplying in <code>long</code> avoids both division and overflow.</p>`,
  interview: {
    answer: `<p>"In Java I'd let the library sort and spend my effort on the order. For an int array, Arrays.sort is a dual-pivot quicksort; stability doesn't matter for primitives, and since JDK 14 it falls back to heapsort when partitioning gets too deep, so there are no quadratic inputs on a current JDK. That O(n log n) is an implementation note, though; what the specification guarantees is the order, and for objects it also guarantees stability, which TimSort provides. I'd write the comparator from keys, like comparingInt by fare, reversed, then thenComparingInt by minute, and I'd never subtract, because two ints of opposite sign near the limits overflow and the sort comes back wrong or throws 'Comparison method violates its general contract'. If I need original positions I sort an Integer array of indices by value, which is stable, or pack value and index into longs to avoid boxing. And for a custom order like Largest Number, I'd decide each pair by comparing the two ways of placing them, then check the rule is transitive before handing it to the sort."</p>`,
    followups: [
      { q: "Is Arrays.sort(int[]) O(n log n) in the worst case?", a: "In the JDK 21 source, yes: after 64 levels of partitioning it switches to heapsort, a change from JDK-8226297 in JDK 14. But that is an implementation note, not the specification. On JDK 7 to 13 crafted inputs could make it quadratic, which is why old competitive templates shuffle first." },
      { q: "Why is the object sort stable but the primitive sort not?", a: "Stability is only visible when equal keys carry other data, which objects do and primitives cannot. TimSort's merge keeps equal elements in order, and the specification promises it; for primitives the faster in-place quicksort is chosen because nobody can see whether two equal ints swapped." }
    ]
  },
  recall: {
    line: "Primitives: dual-pivot quicksort, ascending only, heapsort fallback since JDK 14 (an implementation note). Objects: TimSort, stable by specification. Comparators from keys: comparingInt, thenComparing, reversed right after its key. Never a − b.",
    cards: [
      { front: "Which Java sorts are guaranteed stable, and which algorithm does JDK 21 use for them?", back: "Arrays.sort on objects (with or without a comparator), List.sort and Collections.sort: guaranteed stable by the specification; JDK 21 uses TimSort. Primitive sorts use a dual-pivot quicksort, where stability cannot be observed." },
      { front: "Is Arrays.sort(int[]) O(n log n) in the worst case?", back: "On JDK 14+ the implementation falls back to heapsort after 64 levels of partitioning (JDK-8226297), so in practice yes. It is an implementation note, not the specification. JDK 7 to 13 could be driven quadratic by crafted inputs." },
      { front: "Why never (a, b) -> a - b in a comparator?", back: "The difference overflows when the values are far apart: 2 000 000 000 − (−2 000 000 000) is −294 967 296 as an int. The sort then returns a wrong order or throws IllegalArgumentException. Use Integer.compare or Comparator.comparingInt." },
      { front: "Comparator for: highest fare first, then earliest minute?", back: "Comparator.comparingInt(Booking::fare).reversed().thenComparingInt(Booking::minute). reversed() goes right after the key it reverses; at the end it would reverse the whole chain." },
      { front: "How do you sort indices by value, with and without boxing?", back: "Integer[] order = 0..n − 1, then Arrays.sort(order, Comparator.comparingInt(i -> values[i])), stable on ties. Without boxing: sort the longs ((long) value << 32) | index and read (int) packed[r]." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Arrays.sort(int[]) and the other sort methods", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#sort(int%5B%5D)" },
    { title: "Java SE 21 API: java.util.Comparator", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Comparator.html" },
    { title: "OpenJDK commit for JDK-8226297: Dual-pivot quicksort improvements (JDK 14)", url: "https://github.com/openjdk/jdk/commit/de54eb15130848d4efc266891e41b978f444f9f3" }
  ],
  quick: [
    { type: "single", q: "Which of these does the Java SE 21 specification itself guarantee, rather than an implementation note?",
      options: [
        { t: "Arrays.sort(Object[]) is stable", ok: true, why: "The Javadoc says the sort is guaranteed to be stable; that sentence is part of the specification." },
        { t: "Arrays.sort(int[]) takes O(n log n) time on every input", ok: false, why: "That sentence sits in an @implNote. It is true of the JDK 21 source, but another implementation could differ." },
        { t: "Arrays.sort(int[]) is a dual-pivot quicksort", ok: false, why: "Also an implementation note: the specification only says the array ends in ascending numerical order." },
        { t: "A comparator that breaks its contract always makes the sort throw", ok: false, why: "The IllegalArgumentException is marked optional, and Overflow.java shows a run where the sort simply returns a wrong order." }
      ] },
    { type: "short", q: "In which JDK version did Arrays.sort(int[]) first get its heapsort fallback (JDK-8226297)? (a number)",
      answers: ["14", "JDK 14", "jdk14", "Java 14"], why: "The commit 'Dual-pivot quicksort improvements' landed in November 2019 and first shipped in JDK 14; the JDK 11 source has no heapsort in DualPivotQuicksort, the JDK 17 and 21 sources do." },
    { type: "single", q: "You need an int[] of fares sorted from highest to lowest. What works?",
      options: [
        { t: "Arrays.sort(fares), then reverse the array in place", ok: true, why: "The primitive sort is ascending only; one O(n) reversal gives descending order without boxing." },
        { t: "Arrays.sort(fares, Collections.reverseOrder())", ok: false, why: "It does not compile: there is no Arrays.sort(int[], Comparator)." },
        { t: "Arrays.sort(fares, (a, b) -> b - a)", ok: false, why: "It does not compile for an int[] either, and it subtracts." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Return the items ordered by … , then by …\" or a tie rule: build a comparator from keys",
      "\"Return the original indices\" or two arrays that must move together: sort indices by value",
      "\"Arrange the items so that the result is largest or smallest\", where the right order of two items can be decided by looking at the pair (LeetCode 179)",
      "Values up to about 10^9 or of both signs: the comparator must not subtract"
    ],
    not: [
      "Not when you need only the best k, or items arrive over time: a PriorityQueue with the same comparator (lesson 7.4, M12)",
      "Not when the keys are small integers: counting sort is O(n + k) (lesson 7.3)",
      "Not when the order is not transitive (rock-paper-scissors results): no sort can produce it; model it as a graph (M20)"
    ]
  },
  idea: "Describe the order once, as a comparator built from keys or from a pairwise rule you have proved transitive, and let Java's stable object sort or fast primitive sort do the work.",
  invariant: "// After list.sort(cmp): cmp.compare(list.get(i), list.get(i + 1)) <= 0 for every i,\n// and elements with cmp == 0 keep their input order (object sorts are stable).\n// cmp must be antisymmetric and transitive, and it must never subtract.",
  correctness: `<p><b>Key comparators are valid orders.</b> <code>Comparator.comparingInt(f)</code> returns <code>Integer.compare(f(a), f(b))</code>: it orders elements by one integer each, so its sign is antisymmetric and it is transitive because integer order is. <code>thenComparing</code> returns the first comparator's result unless it is 0, so the chain orders by the tuple of keys lexicographically, which is again a valid order. With a valid comparator, a stable sort's output is fully determined: sorted by the keys, and in input order within each group of ties.</p>
<p><b>Why subtraction breaks it.</b> Overflow makes the sign wrong for some pairs, and then transitivity fails: with a = 2·10⁹, b = −2·10⁹ and c = 0, the subtracting comparator says a &lt; b (the difference wraps to a negative number), b &lt; c and c &lt; a, a cycle. No arrangement is sorted under a cycle, so a sort can only return some arrangement or detect the contradiction and throw.</p>
<p><b>Index sorts.</b> Sorting <code>order</code> by <code>values[order[r]]</code> produces a permutation with <code>values[order[0]] ≤ values[order[1]] ≤ …</code>, and stability keeps equal values in index order. The packed key <code>((long) v &lt;&lt; 32) | i</code> equals v · 2³² + i with 0 ≤ i &lt; 2³¹, which grows with v first and with i second, so sorting the longs sorts by value and then by index, negative values included.</p>
<p><b>Pairwise rules (exchange argument).</b> Suppose the rule puts a before b exactly when "a then b" is at least as good as "b then a", and the rule is transitive. Take any arrangement with a neighbouring pair in the wrong order; swapping it changes only the contribution of those two items and does not make the result worse. Repeating such swaps is a bubble sort, which ends in the sorted order, so the sorted order is at least as good as every arrangement. For the maintenance jobs, swapping neighbours a, b changes the total by waiting(b) · minutes(a) − waiting(a) · minutes(b), which is exactly what <code>PairRule</code> compares, and the brute force over all 720 orders agrees (29 400).</p>`,
  cost: `<p><b>Primitive sort.</b> O(n log n) time in the JDK 21 implementation, in place apart from the run array and merge buffers it may allocate; no comparator calls and no boxing. Recorded on 10⁶ random ints: about 74 ms.</p>
<p><b>Object sort.</b> TimSort makes O(n log n) comparator calls in the worst case and n − 1 on sorted or strictly descending input (recorded: 99 999 for 10⁵ values; 1 534 737 for a shuffled list against n log₂ n = 1 660 964). Extra space: at most n/2 references for merging. Each call of a <code>comparingInt</code> comparator costs two key extractions and one <code>Integer.compare</code>. Boxing costs memory and time: an <code>Integer</code> is a separate object of about 16 bytes plus its reference, and sorting 10⁶ boxed values took about 270 ms against 74 ms for the <code>int[]</code>.</p>
<p><b>Index sort.</b> n boxed indices plus O(n log n) comparisons, each reading <code>values[i]</code> twice: about 380 ms for 10⁶ values in the recorded run. The packed <code>long[]</code> needs 8n bytes and sorted in about 74 ms, as fast as the <code>int[]</code>. Building the rank array afterwards is O(n).</p>
<p><b>List.sort on other lists.</b> The default method copies the list into an array (O(n)), sorts the array and writes it back through a list iterator, so even a <code>LinkedList</code> sorts in O(n log n) instead of the n² log n of sorting it in place.</p>`,
  template: {
    file: "practice/templates/m07-l2.java",
    varies: `<p>What varies between problems: the <b>keys</b> and their order (which key first, which ones reversed), the <b>final tie-break</b> that makes the order total, whether you sort the <b>items or their indices</b> (when positions must be reported or two arrays move together), and for custom orders the <b>pairwise rule</b> and its proof of transitivity.</p>`
  },
  trace: {
    widget: "sorting", engine: "stability",
    input: { records: [[3, "P1"], [1, "P2"], [3, "P3"], [2, "P4"], [1, "P5"]] },
    intro: `<p>Five bookings with a key (the travel class rank) and a label (the PNR, which records the booking order). The visualiser sorts them twice: by insertion sort, which only moves a record past strictly bigger keys, and by selection sort, which swaps the smallest key forward over a long distance. Predict where each record lands, and whether equal keys keep their order: this is the difference between Java's stable object sort and a sort that is not stable.</p>`,
    second: { input: { records: [[2, "a"], [1, "b"], [2, "c"], [1, "d"]] }, columns: ["i", "records"],
      intro: `<p>Now fill the table for four records without the visualiser: one row after each insertion step, then one row after each selection-sort swap. Mark which pair of equal keys ends up out of input order.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Write the comparator chain and the index sort",
    code: "// highest fare first, then earliest minute, then PNR\nbookings.sort(Comparator.[[1]](Booking::fare).[[2]]\n        .thenComparingInt(Booking::minute)\n        .thenComparing(Booking::pnr));\n\n// indices of delay[] from least to most delayed\nInteger[] order = new Integer[n];\nfor (int i = 0; i < n; i++) order[i] = i;\nArrays.sort(order, [[3]]);",
    blanks: [
      { answer: "comparingInt", options: ["comparingInt", "comparing", "thenComparingInt"], why: "comparingInt takes an int key and compares with Integer.compare, without boxing. comparing would box each fare into an Integer, and thenComparingInt is an instance method that needs a comparator to extend." },
      { answer: "reversed()", options: ["reversed()", "reverseOrder()", "nothing: reverse at the end of the chain"], why: "reversed() right after the fare key reverses only the fare. reverseOrder() is a static factory, not a method of a comparator, and reversing at the end of the chain would flip the minute and the PNR too." },
      { answer: "Comparator.comparingInt(i -> delay[i])", options: ["Comparator.comparingInt(i -> delay[i])", "(a, b) -> delay[a] - delay[b]", "Comparator.comparingInt(i -> i)"], why: "The key of index i is delay[i]. Subtracting delays overflows for extreme values, and comparingInt(i -> i) sorts the indices by themselves, leaving them as they are." }
    ]
  },
  ladder: {
    warmup: ["P0217"],
    core: ["P0179", "P0973"],
    stretch: ["P0870", "P0354"],
    disguised: ["P0406"],
    deeper: [
      { title: "CSES 1629 Movie Festival", url: "https://cses.fi/problemset/task/1629" },
      { title: "CSES 1630 Tasks and Deadlines", url: "https://cses.fi/problemset/task/1630" },
      { title: "CSES 2168 Nested Ranges Check (two keys, one of them reversed)", url: "https://cses.fi/problemset/task/2168" }
    ]
  },
  bugs: [{ ref: "P0218#w3" }, { ref: "RS10#w3" }, { ref: "RS30#w3" }, { ref: "P1834#w2" }],
  whatIf: [
    { q: "What if the key is a long, such as a fare in paise up to 10^12?", a: "Use Comparator.comparingLong or Long.compare. Casting a long difference to int keeps only the low 32 bits, so even a correct-looking subtraction in long becomes wrong after the cast." },
    { q: "What if equal keys must keep their input order?", a: "Object sorts are stable by specification, so sort the objects or an index array; nothing extra is needed. If you sort packed longs instead, put the index in the low bits, which makes ties come out in index order." },
    { q: "What if the judge runs Java 8?", a: "Arrays.sort(int[]) there is the 2011 dual-pivot quicksort without a depth limit, which crafted inputs can make quadratic. Shuffle the array first, or sort a boxed Integer[] or a list, whose merge sort has an O(n log n) worst case." },
    { q: "What if the order is given by a pairwise rule that is not transitive?", a: "No arrangement satisfies all pairs, and the sort may throw or return any order. Prove transitivity first, usually by showing the rule compares one number per item; if it cannot be proved, the problem is not a sorting problem." }
  ],
  contrast: {
    pattern: "heap",
    text: `<p><b>Sort with a comparator, or keep a heap with the same comparator?</b> Sort when you need the whole order once, from data you already have: O(n log n), simple, and stable for objects. Keep a <code>PriorityQueue</code> with that comparator when items arrive over time, when you need only the best k (a heap of size k costs O(n log k)), or when the best item is removed and new ones join, as in a waitlist. The cue is in the verbs: "return them ordered" points to a sort; "process the next best", "keep the top k" or "as each arrives" points to a heap.</p>`
  }
};
