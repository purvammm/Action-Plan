// Lesson 4.4 · Divide and conquer. Merge sort with its invariant and proof, counting inversions
// during the merge (493 Reverse Pairs as the stretch), fast exponentiation (50) and the shape of
// quickselect. The trace uses the merge-sort engine; fast power is taught in the prose, the
// worked example and the template, so that its visualiser does not hand over Pow(x, n).
const SPLIT = [[[3, 8, 1, 6, 2, 7, 5, 4]], [[3, 8, 1, 6], [2, 7, 5, 4]], [[3, 8], [1, 6], [2, 7], [5, 4]], [[3], [8], [1], [6], [2], [7], [5], [4]]];
const MERGE = [[[3], [8], [1], [6], [2], [7], [5], [4]], [[3, 8], [1, 6], [2, 7], [4, 5]], [[1, 3, 6, 8], [2, 4, 5, 7]], [[1, 2, 3, 4, 5, 6, 7, 8]]];
const cellRow = (groups, x0, y, hl) => {
  let idx = 0;
  return groups.map((g, gi) => g.map(v => {
    const x = x0 + idx * 28 + gi * 8;
    idx++;
    return `<rect class="${hl ? "c-hl" : "c-box"}" x="${x}" y="${y}" width="26" height="26" rx="4"/><text class="t" x="${x + 13}" y="${y + 18}" text-anchor="middle">${v}</text>`;
  }).join("")).join("");
};
const strip = (vals, x0, y, cls) => vals.map((v, k) => `<rect class="${cls[k]}" x="${x0 + k * 44}" y="${y}" width="40" height="32" rx="5"/><text class="t" x="${x0 + 20 + k * 44}" y="${y + 21}" text-anchor="middle">${v}</text>`).join("");

export default {
  id: "m04-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m04-l2", "m03-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Divide and conquer splits a problem into independent parts, solves each part with the same method, and combines the answers. Merge sort halves the array, sorts each half, and merges the two sorted halves in one pass, which gives O(n log n). The same merge can count how many pairs are out of order. Fast exponentiation computes x to the power e from x to the power e/2, computed once, so it needs only about log e steps. Quickselect finds the k-th smallest value by partitioning and then searching only one side.</p>`,
  analogy: {
    text: `<p>The Rail Saathi records office must sort a day's 10 000 reservation slips by PNR. The head clerk splits the pile in two and hands each half to an assistant, who splits again, and so on, until each clerk holds one slip, which is already sorted. Then the piles come back up: each clerk takes two sorted piles and merges them by looking at the two top slips and always moving the smaller one onto a new pile.</p>`,
    limit: `<p>The clerks work at the same time, but a plain Java merge sort sorts one half and then the other on a single thread (parallel versions exist, such as <code>Arrays.parallelSort</code>). And the new pile is real: merging needs a second array as large as the range, so merge sort uses O(n) extra memory.</p>`
  },
  how: `<p><b>The shape.</b> Divide the input into parts that do not overlap, conquer each part by a recursive call, and combine the answers. Correctness comes from lesson 4.2: if each call is correct on its smaller part, the combination must be correct for the whole. The cost comes from a recurrence (lesson 3.3): T(n) = a·T(n/b) + (the cost of dividing and combining).</p>
<p><b>Merge sort.</b> <code>mergeSort(nums, buf, lo, hi)</code> sorts the half-open range <code>nums[lo..hi)</code>. A range with fewer than two values is already sorted. Otherwise take <code>mid = lo + (hi − lo) / 2</code> (no overflow even near <code>Integer.MAX_VALUE</code>), sort <code>[lo, mid)</code> and <code>[mid, hi)</code>, and merge them. The merge keeps three indices: i in the left run, j in the right run, k in the buffer. While both runs have values, copy the smaller head into <code>buf[k]</code>; on a tie take the left one, with <code>&lt;=</code>, so equal values keep their order (the sort is <i>stable</i>). When one run is used up, copy the rest of the other, then copy <code>buf[lo..hi)</code> back. The merge invariant: <i><code>buf[lo..k)</code> holds the k − lo smallest values of both runs, in order, and <code>nums[i..mid)</code> and <code>nums[j..hi)</code> are the values not yet taken.</i></p>
<p><b>Its cost.</b> The recursion halves the range, so it has about log₂ n levels. On each level the merges together move every value once, so each level costs O(n): T(n) = 2T(n/2) + O(n) = O(n log n), in every case, sorted or not. One shared buffer of n ints is the extra memory, plus O(log n) stack frames.</p>
<p><b>Counting inversions during the merge.</b> An inversion is a pair of positions i &lt; j with <code>nums[i] &gt; nums[j]</code>, a pair out of order. Each inversion of a range has both values in the left half, both in the right half, or one in each (a cross pair). The recursive calls count the first two kinds. Sorting each half does not change which values are in which half, so the cross pairs can be counted during the merge: when the right head <code>nums[j]</code> is taken because it is smaller than the left head <code>nums[i]</code>, it is also smaller than everything after <code>nums[i]</code> in the sorted left run, so it forms exactly <code>mid − i</code> cross inversions at once. Taking a left value adds nothing. Use <code>&lt;=</code>, so equal values do not count as inversions, and a <code>long</code>, because n values can have n(n − 1)/2 inversions, about 5·10⁹ for n = 10⁵.</p>
<p><b>The stretch: Reverse Pairs (493).</b> There the pairs to count are i &lt; j with <code>nums[i] &gt; 2·nums[j]</code>. That is not the merge's own comparison, so the count no longer falls out of the merge. Count it in a separate pass over the two sorted halves before merging them: for each j in the right half, the left values above <code>2·nums[j]</code> form a suffix of the left half, and that suffix only shrinks as j moves right, so one pointer walking forward finds all the counts in O(n). Compute <code>2L * nums[j]</code> in <code>long</code>, because the doubled value can pass the <code>int</code> range.</p>
<p><b>Fast exponentiation.</b> x<sup>e</sup> = (x<sup>e/2</sup>)² when e is even, and (x<sup>e/2</sup>)² · x when it is odd, with e/2 rounded down. One recursive call on e/2 gives <code>half</code>, and <code>half * half</code> reuses it, so T(e) = T(e/2) + O(1): ⌊log₂ e⌋ + 2 calls, 33 at most for an <code>int</code> exponent. The essential detail is to compute the half <i>once</i>. Writing <code>power(x, e / 2) * power(x, e / 2)</code> gives T(e) = 2T(e/2) + O(1) = O(e) again. With a modulus, reduce after every multiplication; two values below 2³¹ multiply to less than 2⁶², which fits in a <code>long</code>.</p>
<p><b>The shape of quickselect.</b> To find the value that would be at index k after sorting, choose a pivot and partition the range into values smaller than it, equal to it and larger than it. If index k falls in the equal block, the pivot is the answer; otherwise recurse into the one side that contains k and ignore the other. A pivot near the middle leaves about half: T(n) = T(n/2) + O(n), and n + n/2 + n/4 + … &lt; 2n, so O(n) expected. A pivot that is always the smallest or largest value leaves n − 1, T(n) = T(n − 1) + O(n) = O(n²), which is why the pivot is chosen at random. M7 implements it in full (LeetCode 215).</p>
<table>
<thead><tr><th>Recurrence</th><th>Example</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>T(n) = 2T(n/2) + O(n)</td><td>merge sort, counting inversions</td><td>O(n log n)</td></tr>
<tr><td>T(n) = T(n/2) + O(n)</td><td>quickselect with a good pivot</td><td>O(n)</td></tr>
<tr><td>T(n) = T(n/2) + O(1)</td><td>fast exponentiation, binary search</td><td>O(log n)</td></tr>
<tr><td>T(n) = 2T(n/2) + O(1)</td><td>the half computed twice; the maximum of a range by halves</td><td>O(n)</td></tr>
<tr><td>T(n) = T(n − 1) + O(n)</td><td>quickselect or quicksort with a bad pivot every time</td><td>O(n²)</td></tr>
</tbody>
</table>`,
  diagrams: [
    {
      id: "merge-sort-levels", title: "Merge sort on eight values: split on the way down, merge on the way back up",
      alt: "Left panel, the split: the array 3, 8, 1, 6, 2, 7, 5, 4 is split into 3, 8, 1, 6 and 2, 7, 5, 4, then into pairs 3, 8 and 1, 6 and 2, 7 and 5, 4, then into single values. Right panel, the merge: the single values are merged into the sorted pairs 3, 8 and 1, 6 and 2, 7 and 4, 5, then into 1, 3, 6, 8 and 2, 4, 5, 7, and finally into 1, 2, 3, 4, 5, 6, 7, 8. There are three levels of merging, and each level moves all eight values once.",
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="20">split (the way down)</text>
${SPLIT.map((g, r) => cellRow(g, 10, 34 + r * 44, false)).join("")}
<text class="t t-b" x="326" y="20">merge (the way back up)</text>
${MERGE.map((g, r) => cellRow(g, 326, 34 + r * 44, r === 3)).join("")}
<text class="t-s" x="10" y="222">log₂ 8 = 3 levels of merging; each level moves all 8 values once,</text>
<text class="t-s" x="10" y="240">so the work is about n log₂ n = 24 moves: T(n) = 2T(n/2) + O(n)</text>
</svg>`
    },
    {
      id: "cross-count", title: "One step of the merge counts several inversions",
      alt: "The left run 2, 5, 7 and the right run 3, 4, 9 are being merged into a buffer of six slots. 2 has already been taken, and 3 is being placed in the second slot. Now the left head is 5 (pointer i) and the right head is 3 (pointer j). 3 is smaller than 5, and the left run is sorted, so 3 is smaller than both 5 and 7: taking 3 adds mid − i = 2 inversions in one step. Over the whole merge, taking 2 adds 0, taking 3 adds 2, taking 4 adds 2, and taking 5, 7 and 9 adds nothing, so the merge counts the four cross inversions (5, 3), (7, 3), (5, 4) and (7, 4).",
      svg: `<svg viewBox="0 0 620 260" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="20">left run (sorted)</text>
${strip([2, 5, 7], 20, 28, ["c-mute", "c-alt", "c-alt"])}
<text class="t t-b" x="64" y="80" text-anchor="middle">i</text>
<text class="t-s" x="260" y="20">right run (sorted)</text>
${strip([3, 4, 9], 260, 28, ["c-hl", "c-box", "c-box"])}
<text class="t t-b" x="280" y="80" text-anchor="middle">j</text>
<text class="t-s" x="20" y="104">buffer: buf[lo..k) holds the smallest values taken so far</text>
${strip([2, 3, "", "", "", ""], 20, 112, ["c-mute", "c-hl", "c-box", "c-box", "c-box", "c-box"])}
<text class="t" x="20" y="174">3 &lt; 5, and everything after 5 in the left run is larger still,</text>
<text class="t" x="20" y="194">so taking 3 counts mid − i = 2 inversions at once: (5, 3) and (7, 3).</text>
<text class="t-s" x="20" y="224">whole merge: take 2 (+0), 3 (+2), 4 (+2), 5 (+0), 7 (+0), 9 (+0)</text>
<text class="t-s" x="20" y="244">4 cross inversions, each counted once, when its right value is taken</text>
</svg>`
    }
  ],
  example: {
    title: "Counting overtakes with merge sort, then fast powers",
    tabs: [
      { label: "Overtakes.java", file: "practice/examples/m04-l4/Overtakes.java",
        output: "arrival order [2, 0, 3, 1, 4]\n  brute force: 3 overtakes\n  merge sort:  3 overtakes\n20000 trains: both methods agree: true\n100000 trains: 2505333470 overtakes, more than an int holds: true\n" },
      { label: "FastPower.java", file: "practice/examples/m04-l4/FastPower.java",
        output: "6^365 mod 10^9 + 7 = 65416673 in 10 calls\n365 multiplications give 65416673\ne = 1000000: half solved once, 21 calls; solved twice, 2097151 calls\n" }
    ],
    note: `<p>Trains leave Mumbai in the order 0, 1, 2, … and arrive at Surat in the order given. A train that left later but arrived earlier overtook the other, so the overtakes are exactly the inversions of the arrival order: in [2, 0, 3, 1, 4], train 2 overtook trains 0 and 1, and train 3 overtook train 1. The program checks the merge count against the O(n²) brute force on 20 000 random trains, then counts 100 000 trains, where the answer no longer fits in an <code>int</code>. The second program computes 6³⁶⁵ modulo 10⁹ + 7 in 10 calls, one per halving of 365, and shows what happens when the half is computed twice: 2 097 151 calls for an exponent of a million, more than the million multiplications of a plain loop.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>How many inversions does the counting merge sort report for <code>[3, 1, 2, 5, 4]</code>?</p>`,
      answer: "3", accept: ["3", "three"],
      explain: `<p>The pairs out of order are (3, 1), (3, 2) and (5, 4). In the recursion, [3, 1] contributes (3, 1) when 1 is taken; merging [1, 3] with [2] counts (3, 2) when 2 is taken while 3 is still in the left run; and [5, 4] contributes (5, 4). A real run of the method returns 3.</p>` },
    { type: "choose", q: `<p>Quickselect partitions the range around a pivot in O(n), then continues in one side only. With a pivot that splits the range roughly in half each time, which recurrence and cost describe it?</p>`,
      options: [
        { t: "T(n) = T(n/2) + O(n), which is O(n)", ok: true, why: "The work is n + n/2 + n/4 + …, which stays below 2n." },
        { t: "T(n) = 2T(n/2) + O(n), which is O(n log n)", ok: false, why: "That is quicksort or merge sort, which recurse into both sides." },
        { t: "T(n) = T(n/2) + O(1), which is O(log n)", ok: false, why: "That is binary search, which discards half after an O(1) test; quickselect must partition, which costs O(n)." },
        { t: "T(n) = T(n − 1) + O(n), which is O(n²)", ok: false, why: "That is the worst case, when the pivot is always the smallest or largest value; a random pivot makes it very unlikely." }
      ] },
    { type: "fixbug", q: `<p>This counting merge reports 1 inversion for <code>[2, 2]</code>, but equal values are not out of order. Fix the comparison line.</p>`,
      code: "while (i < mid && j < hi) {\n    if (nums[i] < nums[j]) buf[k++] = nums[i++];\n    else {\n        count += mid - i;\n        buf[k++] = nums[j++];\n    }\n}",
      answer: "if (nums[i] <= nums[j]) buf[k++] = nums[i++];",
      accept: ["if (nums[i] <= nums[j]) buf[k++] = nums[i++];"],
      explain: `<p>With <code>&lt;</code>, a tie sends the right value first and counts it as smaller than the left one. With <code>&lt;=</code> the left value goes first, nothing is counted, and the sort stays stable. A run on [2, 2] gives 1 with <code>&lt;</code> and 0 with <code>&lt;=</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m04-l4/InversionCount.java", run: true, output: "3\n" },
    { file: "practice/examples/m04-l4/TieCount.java", run: true, output: "with <  on [2, 2]: 1\nwith <= on [2, 2]: 0\n" },
    { file: "practice/examples/m04-l4/PowerCalls.java", run: true, output: "power(2.0, 13) = 8192.0 in 5 calls\n" },
    { file: "practice/examples/m04-l4/QuizInversions.java", run: true, output: "3\n" }
  ],
  mistakes: [
    { mistake: `<p>Mixing half-open and closed ranges: sorting <code>[lo, mid)</code> and then <code>mid + 1</code> to <code>hi</code>, which leaves <code>nums[mid]</code> out of both halves.</p>`, fix: `<p>Pick one convention and write it in the contract. With half-open ranges the halves are <code>[lo, mid)</code> and <code>[mid, hi)</code>, the base case is <code>hi − lo &lt; 2</code>, and the first call is <code>mergeSort(nums, buf, 0, nums.length)</code>.</p>` },
    { mistake: `<p>Stopping the merge when one run is empty and forgetting the other run's leftovers.</p>`, fix: `<p>The invariant only ends when k = hi. After the main loop, copy what is left of the left run and of the right run; exactly one of the two loops does any work.</p>` },
    { mistake: `<p>Counting inversions with an <code>int</code>, with <code>&lt;</code> on ties, or with <code>count += j − mid</code>.</p>`, fix: `<p>The count can reach n(n − 1)/2, so use a <code>long</code>. Ties are not inversions, so take the left value on <code>&lt;=</code>. The right value just taken is smaller than the <code>mid − i</code> values left in the left run.</p>` },
    { mistake: `<p>Computing the same half twice in fast exponentiation (<code>power(x, e / 2) * power(x, e / 2)</code>), or recursing on e − 1 instead of e/2.</p>`, fix: `<p>Store the half in a variable and square it. Two calls per level, or one call on e − 1, make the method O(e) again: 2 097 151 calls instead of 21 for e = 10⁶.</p>` },
    { mistake: `<p>Allocating a new array in every merge, or copying each half with <code>Arrays.copyOfRange</code> before the recursive calls.</p>`, fix: `<p>The time stays O(n log n), but every level allocates n new ints in total and the garbage collector has to clean them up. Allocate one buffer of n ints in the driver and pass it down.</p>` }
  ],
  production: `<p>Merge sort runs in most Java programs you have written. <code>Arrays.sort</code> for object arrays, <code>Collections.sort</code> and <code>List.sort</code> use TimSort, which the Java SE 21 documentation describes as a stable, adaptive, iterative merge sort: it finds runs that are already sorted and merges them, so nearly sorted data costs far fewer than n log n comparisons. Arrays of primitives use Dual-Pivot Quicksort instead, because equal <code>int</code>s cannot be told apart and stability does not matter. <code>Arrays.parallelSort</code> on object arrays is a parallel sort-merge that runs on the fork/join common pool. Databases sort data larger than memory with an external merge sort: sorted runs are written to disk and merged, and PostgreSQL's <code>EXPLAIN ANALYZE</code> reports "Sort Method: external merge" when a sort spills past <code>work_mem</code>. Fast modular exponentiation is the core operation of RSA and classic Diffie–Hellman (in Java, <code>BigInteger.modPow</code>), and the elliptic-curve cryptography that most TLS connections now use relies on the same idea in additive form, double-and-add. Selection by partitioning computes medians and percentiles without a full sort: NumPy's <code>np.partition</code> uses introselect, a quickselect with a fallback for bad pivots.</p>`,
  deeper: `<p><b>Inversions measure disorder.</b> Swapping two neighbours that are out of order removes exactly one inversion, so insertion sort and bubble sort perform exactly as many swaps as the array has inversions. Insertion sort is therefore O(n + inversions), very fast on nearly sorted data, which is one reason TimSort sorts short runs with insertion sort. A reversed array has the maximum, n(n − 1)/2.</p>
<p><b>Other ways to count pairs.</b> Counting inversions, reverse pairs (493) or "smaller numbers after self" (315) can also be done with a Fenwick tree over the compressed values in O(n log n) (M24). The merge-sort method needs no extra structure, and it extends to any pair condition that is monotonic over two sorted halves, which is why the separate counting pass of 493 works.</p>
<p><b>Lower bound.</b> Any sort that only compares values needs Ω(n log n) comparisons in the worst case, because it must distinguish all n! orders and each comparison has two outcomes: log₂(n!) ≈ n log₂ n. Merge sort meets that bound. Counting sort and radix sort beat it because they do not only compare (M7).</p>
<p><b>Powers beyond numbers.</b> Fast exponentiation works for anything with an associative multiplication: matrices (the n-th Fibonacci number modulo m from the n-th power of [[1, 1], [1, 0]] in O(log n) matrix products), permutations, or compositions of functions. The iterative version walks the bits of e from the lowest: keep a running square, and multiply it into the result whenever the bit is 1.</p>
<p><b>Selection in guaranteed O(n).</b> The median-of-medians rule picks a pivot that always leaves at most about 70% of the range, which makes quickselect O(n) in the worst case. Its constant factor is large, so libraries prefer a random pivot with a fallback (introselect). This is a Tier 4 "know it exists" fact.</p>`,
  interview: {
    answer: `<p>"For counting pairs out of order with n up to ten to the five, comparing every pair is about five billion steps, so I'd use merge sort and count while merging. Each half is sorted and counted recursively. Then, when the merge takes a value from the right run before the current left value, that right value is smaller than everything still in the left run, because the left run is sorted, so it adds mid minus i inversions in one step. Every cross pair is counted exactly once, when its right value is taken. The merge invariant is that the buffer holds the smallest k minus lo values of both runs in order. I take the left value on ties so equal values aren't counted, and I keep the count in a long. It's T of n equals two T of n over two plus n, so O(n log n) time, with one shared buffer for O(n) space and log n stack depth. The same idea of solving each part once gives fast power in O(log n): square the half, computed once. And for the k-th element I'd partition and recurse into one side only, which is O(n) expected with a random pivot."</p>`,
    followups: [
      { q: "How would you count pairs with nums[i] > 2 · nums[j] instead?", a: "Before merging the two sorted halves, walk them with two pointers: for each j in the right half, advance a pointer in the left half past every value at most 2 · nums[j], and add the number of left values beyond it. That pointer only moves forward, so the pass is O(n), and the total stays O(n log n). Compute 2L * nums[j] in long." },
      { q: "Why not just sort with quicksort and count?", a: "Sorting alone does not count anything; the count comes from the merge, where the two runs are sorted and their relative order is known. Quicksort's partition moves values across the whole range without that structure, and its worst case is O(n²) without a good pivot." }
    ]
  },
  recall: {
    line: "Split into independent parts, solve each once, combine in one pass: merge sort O(n log n), inversions counted as mid − i when a right value is taken, fast power O(log e), quickselect O(n) expected.",
    cards: [
      { front: "Which cue in a statement points to merge sort with counting?", back: "Count pairs i < j with a comparison between a[i] and a[j] (inversions, overtakes, reverse pairs, smaller after self) for n around 10⁵, where O(n²) is too slow." },
      { front: "The merge invariant?", back: "buf[lo..k) holds the k − lo smallest values of both runs in sorted order; nums[i..mid) and nums[j..hi) are the values not yet taken. It ends with k = hi." },
      { front: "Costs of the four divide-and-conquer shapes?", back: "2T(n/2) + O(n) = O(n log n) (merge sort); T(n/2) + O(n) = O(n) (quickselect, expected); T(n/2) + O(1) = O(log n) (fast power); 2T(n/2) + O(1) = O(n) (the half computed twice)." },
      { front: "How many inversions does taking a right value nums[j] before nums[i] add?", back: "mid − i: nums[j] is smaller than every value still in the sorted left run nums[i..mid). Ties go left (<=) and add nothing." },
      { front: "Java pitfalls in divide and conquer?", back: "mid = lo + (hi − lo) / 2; a long for the inversion count (up to n(n − 1)/2); one shared buffer; in fast power, compute the half once and reduce modulo after every multiplication (products of values below 2³¹ fit in a long)." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Binary Exponentiation", url: "https://cp-algorithms.com/algebra/binary-exp.html" },
    { title: "Java SE 21 API: Arrays (the sort and parallelSort implementation notes)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html" },
    { title: "Jeff Erickson, Algorithms, chapter 1: Recursion (merge sort, quicksort and selection; free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/01-recursion.pdf" }
  ],
  quick: [
    { type: "single", q: "Why does the merge take the left value when both heads are equal?",
      options: [
        { t: "It keeps equal values in their original order, and in the counting version it keeps equal pairs out of the count", ok: true, why: "Stability matters when sorting records by one key, and ties are not inversions." },
        { t: "It makes the merge faster", ok: false, why: "Either choice moves one value per step; the speed is the same." },
        { t: "Otherwise the merge would lose a value", ok: false, why: "Both choices copy every value exactly once; only the order of equal values and the count change." }
      ] },
    { type: "short", q: "power(x, e) calls power(x, e / 2) once and stops at e = 0. How many calls does power(2.0, 13) make, counting the call with e = 0?",
      answers: ["5", "five"], why: "The exponents are 13, 6, 3, 1 and 0: ⌊log₂ 13⌋ + 2 = 5 calls. A run confirms it." },
    { type: "single", q: "For 10⁵ values, why must the inversion count be a long?",
      options: [
        { t: "There can be up to n(n − 1)/2 ≈ 5·10⁹ inversions, more than 2³¹ − 1", ok: true, why: "A random order of 10⁵ trains already had 2 505 333 470 in the worked example." },
        { t: "Because the values themselves may be larger than an int", ok: false, why: "The values here are ints; it is the count of pairs that grows quadratically." },
        { t: "Because mid − i can be negative", ok: false, why: "i never passes mid, so mid − i is never negative." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Count pairs i < j with a comparison between a[i] and a[j] (inversions, overtakes, reverse pairs) for n up to about 10⁵",
      "The problem splits into independent halves whose answers combine in one linear pass",
      "A huge exponent (n up to 2³¹, 10⁹ or 10¹⁸), often with \"modulo 10⁹ + 7\"",
      "The k-th smallest or largest value, or a median, without sorting everything"
    ],
    not: [
      "Not when the subproblems overlap and repeat: memoise them (lesson 4.3)",
      "Not when combining the parts costs as much as solving the whole: splitting then gains nothing",
      "Not for the k-th largest of a stream that keeps growing: keep a heap of size k (M12)"
    ]
  },
  idea: "Split the input into independent parts, solve each part once by recursion, and combine the answers in one cheap pass.",
  invariant: "// merge: buf[lo..k) holds the k - lo smallest values of nums[lo..mid) and nums[mid..hi), in order; count includes every cross pair whose right value is taken",
  correctness: `<p><b>The merge</b> (loop invariant). <i>Initialisation:</i> k = lo, so <code>buf[lo..k)</code> is empty, and nothing has been taken. <i>Maintenance:</i> both runs are sorted, so the smallest value not yet taken is one of the two heads; the loop copies the smaller one into <code>buf[k]</code>, which keeps <code>buf[lo..k + 1)</code> the k + 1 − lo smallest values in order. The leftover loops copy a sorted remainder whose values are all at least as large as those already taken. <i>Termination:</i> k = hi, so <code>buf[lo..hi)</code> is the whole range, sorted.</p>
<p><b>Merge sort</b> (induction on hi − lo). A range of fewer than two values is sorted. For a longer range, both halves are smaller, so by the hypothesis the two calls sort them, and the merge of two sorted runs is sorted by the invariant. The measure hi − lo drops in both calls because <code>lo &lt; mid &lt; hi</code> when hi − lo ≥ 2.</p>
<p><b>The count.</b> Every inversion of the range lies in the left half, in the right half, or across; the calls return the first two kinds by the hypothesis. For a cross pair (a in the left, b in the right, a &gt; b), the right value b is taken while a is still in the left run, because a &gt; b and ties go left; at that moment a is one of the <code>mid − i</code> values still waiting, so the pair is counted, and only then, because b is taken once. Taking a left value adds nothing, because every right value still waiting is at least as large. So the count is exact.</p>
<p><b>Fast power</b> (strong induction on e). power(x, 0) = 1 = x⁰. For e ≥ 1, e/2 &lt; e, so <code>half</code> = x<sup>⌊e/2⌋</sup>, and e = 2⌊e/2⌋ + (e mod 2) gives x<sup>e</sup> = half² · x<sup>e mod 2</sup>, which is what the code returns.</p>
<p><b>Quickselect</b> (induction on the range size). After the partition, every value left of the equal block is smaller than the pivot and every value right of it is larger, so the sorted position of each value stays on its side. If k is in the equal block, the answer is the pivot; otherwise it is the answer for the one side that contains k, which the smaller call returns by the hypothesis.</p>`,
  cost: `<p><b>Merge sort.</b> One merge of a range of length L moves each value twice (into the buffer and back) and compares at most L − 1 times: O(L). The ranges on one level of the recursion cover the array once, so each level costs O(n), and halving gives ⌈log₂ n⌉ levels: O(n log n) time in every case. Extra space: the one buffer, O(n), plus O(log n) frames. <code>System.arraycopy</code> is O(L) for L values.</p>
<p><b>Counting inversions</b> adds one addition per value taken from the right run: still O(n log n). The brute force compares all n(n − 1)/2 pairs: about 5·10⁹ for n = 10⁵.</p>
<p><b>Fast power.</b> One call per halving, ⌊log₂ e⌋ + 2 calls with one or two multiplications each: O(log e) time and O(log e) stack, 33 frames at most for an <code>int</code> exponent. With the half computed twice, the call tree doubles at every level: 2<sup>⌊log₂ e⌋ + 2</sup> − 1 calls, O(e) (2 097 151 calls for e = 10⁶).</p>
<p><b>Quickselect.</b> Each partition is O(length of the range). With halving, n + n/2 + … &lt; 2n: O(n) expected time, O(1) extra space for the partition, and O(log n) expected recursion depth (or none if written as a loop). Worst case O(n²) with consistently bad pivots. <code>ThreadLocalRandom.nextInt</code> is O(1).</p>`,
  template: {
    file: "practice/templates/m04-l4.java",
    varies: `<p>What varies between problems: <b>what the combine step counts or builds</b> (inversions, reverse pairs with a separate two-pointer pass, smaller-after-self with original indices kept alongside the values), the <b>pair condition</b> and its tie rule, the <b>modulus</b> and the type of the base in fast power (a <code>double</code>, a <code>long</code> modulo p, a matrix), and for quickselect, <b>which index</b> k you want (k-th smallest, or n − k for the k-th largest).</p>`
  },
  trace: {
    widget: "recursion", engine: "merge-sort",
    input: { nums: [4, 2, 4, 1] },
    intro: `<p>Predict each step of merge sort on <code>[4, 2, 4, 1]</code>: what each call does, which head the merge takes next, and what is copied back. Watch the tie: at one point both heads are 4. While you trace, keep an inversion count on paper: every time the merge takes a value from the right run, add mid − i. You should end with 4: the pair (4, 2), the pair (2, 1), and each of the two 4s with the 1.</p>`,
    second: { input: { nums: [3, 1, 2] }, columns: ["mid", "i", "j", "k"],
      intro: `<p>Now trace <code>[3, 1, 2]</code> on paper, one row after each value the merges copy into the buffer: the merge's mid, then i, j and k after the copy. Which rows took a value from the right run, and what does mid − i add up to?</p>` }
  },
  completion: {
    type: "parsons",
    title: "Build the merge that counts inversions",
    lines: [
      { code: "long count = 0;", indent: 0 },
      { code: "int i = lo, j = mid, k = lo;", indent: 0 },
      { code: "while (i < mid && j < hi) {", indent: 0 },
      { code: "if (nums[i] <= nums[j]) {", indent: 1 },
      { code: "buf[k++] = nums[i++];", indent: 2 },
      { code: "} else {", indent: 1 },
      { code: "count += mid - i;", indent: 2 },
      { code: "buf[k++] = nums[j++];", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "while (i < mid) buf[k++] = nums[i++];", indent: 0 },
      { code: "while (j < hi) buf[k++] = nums[j++];", indent: 0 },
      { code: "System.arraycopy(buf, lo, nums, lo, hi - lo);", indent: 0 }
    ],
    distractors: [
      { code: "int count = 0;", indent: 0, defect: "overflow", why: "n values can form n(n − 1)/2 inversions, about 5·10⁹ for n = 10⁵, which overflows an int." },
      { code: "if (nums[i] < nums[j]) {", indent: 1, defect: "off-by-one", why: "On a tie the right value would go first and be counted as an inversion; equal values are not out of order." },
      { code: "count += j - mid;", indent: 2, defect: "invariant", why: "j − mid counts the right values already taken, not the left values that the new right value is smaller than." }
    ]
  },
  ladder: {
    warmup: ["P0912"],
    core: ["P0050", "P0215"],
    stretch: ["P0493", "P0315"],
    disguised: ["P1922"],
    deeper: [
      { title: "CSES 1095 Exponentiation", url: "https://cses.fi/problemset/task/1095" },
      { title: "CSES 1712 Exponentiation II", url: "https://cses.fi/problemset/task/1712" },
      { title: "AtCoder ABC 190 F: Shift and Inversions", url: "https://atcoder.jp/contests/abc190/tasks/abc190_f" }
    ]
  },
  bugs: [{ ref: "P0912#w2" }, { ref: "P0912#w3" }, { ref: "P0050#w1" }, { ref: "P0215#w1" }],
  whatIf: [
    { q: "What if the pairs to count were i < j with nums[i] > 2 · nums[j] (Reverse Pairs)?", a: "The merge's comparison no longer matches the condition, so count in a separate two-pointer pass over the two sorted halves before merging them, with 2L * nums[j] in long. The total stays O(n log n)." },
    { q: "What if the exponent could be negative, as in Pow(x, n)?", a: "x to the −e is (1/x) to the e, so invert x and negate the exponent. Negate it as a long: −(−2³¹) does not fit in an int, and negating the int gives back −2³¹." },
    { q: "What if many values in quickselect were equal?", a: "A two-way partition then shrinks the range by only one value per round, which is O(n²) for 10⁵ equal values. A three-way partition puts the whole equal block in the middle and finishes in one round." },
    { q: "What if the data to sort did not fit in memory?", a: "External merge sort: sort chunks that fit, write each sorted run to disk, then merge the runs, k at a time, with a heap holding each run's current head (M12)." }
  ],
  contrast: {
    pattern: "dp-interval",
    text: `<p><b>Divide and conquer or interval DP?</b> Divide and conquer splits at one fixed point, usually the middle, into parts that never overlap, so each part is solved once and no memo is needed. When the problem asks you to choose the best split point among many (where to cut a stick, which balloon to burst last), every choice creates sub-ranges, and the same sub-ranges come back for different choices: that is interval DP (M23), with a memo over (lo, hi). The cue: a fixed split means divide and conquer; "choose where to split" means DP.</p>`
  }
};
