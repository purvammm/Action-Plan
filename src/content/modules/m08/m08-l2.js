// Lesson 8.2 · Boundaries. Outputs below come from Java 21 runs of the files in
// practice/examples/m08-l2/; the Arrays.binarySearch contract was checked against the JDK 21 source.
const FARES = [120, 150, 150, 150, 200, 240, 240, 310, 310, 310, 450];
const W = 52;
const cells = y => FARES.map((v, i) => `<rect class="${i >= 1 && i <= 3 ? "c-hl" : "c-box"}" x="${36 + i * W}" y="${y}" width="46" height="36" rx="6"/><text class="t" x="${59 + i * W}" y="${y + 23}" text-anchor="middle">${v}</text><text class="t-s" x="${59 + i * W}" y="${y + 52}" text-anchor="middle">${i}</text>`).join("");

export default {
  id: "m08-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m08-l1", "m02-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Most questions about sorted data are not "is x here?" but "where do the copies of x start and end, how many are there, how many values lie between a and b, where would x go?". Each answer is a boundary between "too small" and "big enough". Two searches from lesson 8.1, one asking "at least x?" and one asking "more than x?", answer all of them.</p>`,
  analogy: {
    text: `<p>Passengers waiting on a platform in order of coach number. To find everyone for coach S4 you need two places: where the first S4 passenger stands and where the first passenger for a later coach stands. The S4 group is everything in between, and its size is the difference of the two positions. If nobody for S4 has arrived, both places are the same spot, the place a late S4 passenger would join.</p>`,
    limit: `<p>On a platform you see both edges of the group at a glance. A search sees one passenger per look, so it finds each edge with its own O(log n) search, and an empty group must come out as two equal positions rather than as a special case.</p>`
  },
  how: `<p><b>Two boundaries.</b> For a sorted array and a value x define</p>
<ul>
<li><code>lowerBound(x)</code>: the first index with <code>nums[i] &gt;= x</code> (n if none), and</li>
<li><code>upperBound(x)</code>: the first index with <code>nums[i] &gt; x</code> (n if none).</li>
</ul>
<p>Both are the template from lesson 8.1; only the test differs, <code>&gt;=</code> or <code>&gt;</code>. Because the array is sorted, the values below x fill the prefix [0, lowerBound(x)) and the values up to x fill [0, upperBound(x)), so the copies of x fill exactly <b>[lowerBound(x), upperBound(x))</b>, a range that is empty when x is missing (the diagram).</p>
<table>
<thead><tr><th>Question</th><th>Answer</th></tr></thead>
<tbody>
<tr><td>First copy of x</td><td><code>lb = lowerBound(x)</code>, if <code>lb &lt; n &amp;&amp; nums[lb] == x</code>; otherwise −1</td></tr>
<tr><td>Last copy of x</td><td><code>upperBound(x) - 1</code>, after the same check</td></tr>
<tr><td>How many copies of x</td><td><code>upperBound(x) - lowerBound(x)</code>: no special case, 0 when missing</td></tr>
<tr><td>How many values in [a, b]</td><td><code>upperBound(b) - lowerBound(a)</code></td></tr>
<tr><td>How many values below x / at most x</td><td><code>lowerBound(x)</code> / <code>upperBound(x)</code></td></tr>
<tr><td>Where to insert x and keep the order (LeetCode 35)</td><td><code>lowerBound(x)</code> (before any copies) or <code>upperBound(x)</code> (after them)</td></tr>
<tr><td>Largest value &lt; x / smallest value &gt; x</td><td>index <code>lowerBound(x) - 1</code> / index <code>upperBound(x)</code></td></tr>
<tr><td>Floor (largest ≤ x) / ceiling (smallest ≥ x)</td><td>index <code>upperBound(x) - 1</code> / index <code>lowerBound(x)</code></td></tr>
</tbody>
</table>
<p>Each answer that is an index needs one more check before you read the array: −1 and n mean "none". On today's fares in the worked example, <code>lowerBound(150) = 1</code> and <code>upperBound(150) = 4</code>, so 150 occurs 3 times, at indices 1 to 3; 175 does not occur and both bounds are 4, the place it would go.</p>
<p><b>The strict test instead of x + 1.</b> For ints, <code>upperBound(x)</code> equals <code>lowerBound(x + 1)</code>, except at <code>Integer.MAX_VALUE</code>, where x + 1 wraps to −2 147 483 648 and the search for the last copy returns −1 instead of 2 (<code>MaxValue.java</code>). Write the strict test <code>nums[mid] &gt; x</code>; it also works for doubles and strings, where "x + 1" means nothing.</p>
<p><b>Record and continue.</b> The other way to find one end is the shape of your LeetCode 34 attempt, with the midpoint fixed: a closed loop that, on a match, records <code>found = mid</code> and keeps searching to the left for the first copy (<code>right = mid - 1</code>) or to the right for the last (<code>left = mid + 1</code>). Its invariant: found is the best match seen so far, and any better match lies in nums[left..right]. It costs the same O(log n) and is what the trace below shows. Two bound searches are easier to get right in an interview, because each has one comparison and no special case for a match.</p>
<p><b>What <code>Arrays.binarySearch</code> returns.</b> The Java 21 documentation and source say: the index of the key if it is present; otherwise <code>-(insertion point) - 1</code>, where the insertion point is the index of the first element greater than the key, or <code>a.length</code> if every element is smaller. The result is ≥ 0 exactly when the key was found. The extra −1 is needed because insertion point 0 would otherwise come back as −0 = 0, which looks like "found at index 0". Decode a negative result with <code>-(r + 1)</code>, or <code>~r</code>, which is the same number. <code>BinarySearchReturn.java</code> prints, for <code>a = [10, 20, 30, 40]</code>:</p>
<pre><code class="language-text">binarySearch(a, 25) = -3: insertion point 2
binarySearch(a, 5)  = -1: insertion point 0
binarySearch(a, 45) = -5: insertion point 4</code></pre>
<p>Inside, the JDK 21 method is the closed exact-match loop of lesson 8.1 with <code>int mid = (low + high) &gt;&gt;&gt; 1;</code>: it returns mid on equality and <code>-(low + 1)</code> when the loop ends. With duplicates it returns whichever copy it meets first: <code>binarySearch([7, 7, 7, 7, 7, 7, 7], 7)</code> is 3, and <code>binarySearch([1, 2, 2, 2, 3], 2)</code> is 2 while the first 2 is at index 1. So it cannot answer "first" or "last" on its own, which is why LeetCode 34 needs your own boundary search. The range overload <code>binarySearch(a, from, to, key)</code> reports its insertion point as a position in the whole array, and on unsorted input the result is undefined: <code>binarySearch([30, 10, 20], 30)</code> returns −4, "missing", for a key at index 0.</p>`,
  diagrams: [
    {
      id: "bounds", title: "The copies of x are exactly [lowerBound(x), upperBound(x))",
      alt: "Today's fares, sorted, at indices 0 to 10: 120, 150, 150, 150, 200, 240, 240, 310, 310, 310, 450. The three copies of 150 at indices 1 to 3 are highlighted. An arrow marks lowerBound(150) = 1, the first fare of at least 150, and another marks upperBound(150) = 4, the first fare above 150; count = 4 − 1 = 3. For 175, which is missing, both bounds are 4, the position where it would be inserted, and Arrays.binarySearch returns −5, that is −4 − 1.",
      svg: `<svg viewBox="0 0 640 226" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="111" y="22" text-anchor="middle">lowerBound(150) = 1</text><path class="ar" d="M 111 28 L 111 52"/>
<text class="t t-b" x="267" y="22" text-anchor="start">upperBound(150) = 4</text><path class="ar" d="M 267 28 L 267 52"/>
<g>${cells(56)}</g>
<text class="t-s" x="36" y="150">copies of 150: indices [1, 4), count = 4 − 1 = 3</text>
<text class="t-s" x="36" y="172">175 is missing: lowerBound(175) = upperBound(175) = 4, the place it would be inserted</text>
<text class="t-s" x="36" y="194">Arrays.binarySearch(fares, 175) = −5 = −(4) − 1</text>
<text class="t t-b" x="36" y="218">Every count, first, last and insert position is one of these two bounds.</text>
</svg>`
    }
  ],
  example: {
    title: "Counting today's fares, and decoding Arrays.binarySearch",
    tabs: [
      { label: "Boundaries.java", file: "practice/examples/m08-l2/Boundaries.java",
        output: "fares = [120, 150, 150, 150, 200, 240, 240, 310, 310, 310, 450]\n150: lowerBound 1, upperBound 4, first 1, last 3, count 3\n175: lowerBound 4, upperBound 4, count 0 (insert at 4 to keep the list sorted)\nArrays.binarySearch(fares, 175) = -5, so the insertion point is -(r + 1) = 4\ntickets from 150 to 310 inclusive: 9\ntickets cheaper than 200: 4\ncheapest fare above 240: 310\ndearest fare at most 300: 240\ndearest fare below 100: none (index -1)\n450: last 10; 500: lowerBound 11 = n\n" },
      { label: "BinarySearchReturn.java", file: "practice/examples/m08-l2/BinarySearchReturn.java",
        output: "a = [10, 20, 30, 40]\n  binarySearch(a, 30) = 2: found at 2\n  binarySearch(a, 25) = -3: missing, insertion point -(r + 1) = 2 (also ~r = 2)\n  binarySearch(a, 5) = -1: missing, insertion point -(r + 1) = 0 (also ~r = 0)\n  binarySearch(a, 45) = -5: missing, insertion point -(r + 1) = 4 (also ~r = 4)\nbinarySearch([7, 7, 7, 7, 7, 7, 7], 7) = 3\nbinarySearch([1, 2, 2, 2, 3], 2) = 2 (the first 2 is at index 1)\nbinarySearch(a, 1, 3, 35) = -4: missing, insertion point -(r + 1) = 3 (also ~r = 3)\nCollections.binarySearch(list, 25) = -3\nbinarySearch([30, 10, 20], 30) = -4\n" }
    ],
    note: `<p>Run them with <code>java --source 21 Boundaries.java</code> and <code>java --source 21 BinarySearchReturn.java</code>. Every line of <code>Boundaries</code> is one of the two bounds, sometimes minus one, sometimes checked against −1 or n. In <code>BinarySearchReturn</code> notice the three missing keys (below every value, between two values, above every value), the copy it picks among duplicates, the range overload whose insertion point 3 counts from the start of the whole array, and the unsorted array where a present key is reported missing.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What does <code>Arrays.binarySearch(new int[]{120, 150, 150, 200}, 160)</code> return?</p>`,
      answer: "-4", accept: ["-4", "−4"],
      explain: `<p>160 is missing. The first element greater than 160 is 200, at index 3, so the insertion point is 3 and the result is −3 − 1 = −4. <code>PredictReturn.java</code> prints <code>-4</code>. A common slip is to answer −3, forgetting the −1 that keeps "missing at 0" apart from "found at 0".</p>` },
    { type: "choose", q: `<p>The array is sorted and may contain <code>Integer.MAX_VALUE</code>. Which expression gives the index just past the last copy of x for every int x?</p>`,
      options: [
        { t: "upperBound(nums, x), the first index with nums[i] > x", ok: true, why: "The strict test needs no x + 1, so it cannot overflow; subtract one for the last copy after checking that it holds x." },
        { t: "lowerBound(nums, x + 1)", ok: false, why: "At x = Integer.MAX_VALUE, x + 1 wraps to Integer.MIN_VALUE and the search returns 0: MaxValue.java reports the last copy at −1 instead of 2." },
        { t: "Arrays.binarySearch(nums, x) + 1", ok: false, why: "With duplicates binarySearch returns some copy, not the last one, and for a missing x it returns a negative code." }
      ] },
    { type: "fixbug", q: `<p>This keeps a list of booking times sorted. After inserting 450 into <code>[330, 410, 525, 600]</code> the list reads <code>[330, 410, 525, 450, 600]</code>. Fix the line marked under test.</p>`,
      code: "static void insert(List<Integer> times, int t) {\n    int r = Collections.binarySearch(times, t);\n    if (r < 0) times.add(-r, t);            // the line under test\n    else times.add(r, t);\n}",
      answer: "if (r < 0) times.add(-r - 1, t);",
      accept: ["if (r < 0) times.add(-r - 1, t);", "times.add(-r - 1, t);", "times.add(-r - 1, t)", "times.add(-(r + 1), t);", "times.add(-(r + 1), t)", "times.add(~r, t);", "times.add(~r, t)"],
      explain: `<p>For a missing key the result is −(insertion point) − 1. Here 450 belongs at index 2, so binarySearch returns −3 and <code>-r</code> is 3, one place too far right. <code>-r - 1</code>, <code>-(r + 1)</code> and <code>~r</code> all give 2. <code>InsertSorted.java</code> prints <code>buggy: [330, 410, 525, 450, 600]</code> and <code>fixed: [330, 410, 450, 525, 600]</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m08-l2/PredictReturn.java", run: true, output: "-4\n" },
    { file: "practice/examples/m08-l2/InsertSorted.java", run: true, output: "buggy: [330, 410, 525, 450, 600]\nfixed: [330, 410, 450, 525, 600]\n" },
    { file: "practice/examples/m08-l2/MaxValue.java", run: true, output: "target + 1 = -2147483648\nlast via lowerBound(target + 1) - 1: -1\nlast via upperBound(target) - 1:     2\n" }
  ],
  mistakes: [
    { mistake: `<p>Using <code>Arrays.binarySearch</code> to find the first or the last copy of a value.</p>`, fix: `<p>Its contract promises some matching index when there are duplicates (3 for seven 7s). Write <code>lowerBound</code> and <code>upperBound</code> yourself; use <code>binarySearch</code> only for "is it there?" or, with distinct keys, for the insertion point.</p>` },
    { mistake: `<p>Decoding a negative result as <code>-r</code>.</p>`, fix: `<p>The insertion point is <code>-(r + 1)</code>, or <code>~r</code>. Inserting at <code>-r</code> puts the value one place too far right, which <code>InsertSorted.java</code> shows breaking the sorted order.</p>` },
    { mistake: `<p>Computing the end of the copies as <code>lowerBound(x + 1)</code>.</p>`, fix: `<p>At <code>Integer.MAX_VALUE</code> the addition overflows. Use the strict test <code>nums[mid] &gt; x</code> (upper bound), which also works for doubles and strings.</p>` },
    { mistake: `<p>Running the second search with the bounds left over from the first one.</p>`, fix: `<p>Each search needs its own fresh bounds. After the first search the bounds have already met or crossed, so the second loop's condition is false at once and the last position stays −1 (P0034#w2 returns [0, −1] for [1] with target 1). Put each search in its own method, so that the bounds cannot leak.</p>` },
    { mistake: `<p>Returning <code>upperBound(x)</code> as the last copy, or reading <code>nums[first]</code> before checking <code>first &lt; n</code>.</p>`, fix: `<p>upperBound is one past the last copy: subtract one (P0034#w3). A first index of n means "not present", and reading <code>nums[n]</code> throws, as in the empty array of P0034#w4: test <code>first == n</code> before comparing.</p>` }
  ],
  production: `<p>Range queries on sorted data are boundary searches. A database B-tree index answers <code>WHERE fare BETWEEN 150 AND 310</code> by searching down to the lower bound of 150 and then reading forward until the first key past 310, so the cost is the search plus the rows returned; the same holds for time-range queries over a sorted log or a time-series file. Other languages name the two bounds in their standard libraries: C++ has <code>std::lower_bound</code>, <code>std::upper_bound</code> and <code>std::equal_range</code>, and Python's <code>bisect</code> module has <code>bisect_left</code> and <code>bisect_right</code>, so you will meet these exact names in code reviews. Java has no lower bound for arrays; its sorted collections cover the same ground with <code>TreeMap.subMap</code>, <code>headMap</code> and <code>tailMap</code> (lesson 8.6). In Rail Saathi, "how many tickets between ₹150 and ₹310 were sold today" and "where does this new booking go in the day's sorted list" are exactly the worked example.</p>`,
  deeper: `<p><b>Why <code>-(low + 1)</code> encodes the lower bound.</b> During the closed loop of <code>Arrays.binarySearch</code>, every index below low holds a value smaller than the key and every index above high holds a larger one. When the key is missing the loop ends with low = high + 1, so low is the first index whose value is larger than the key, which (the key being absent) is also the first index whose value is at least the key: the lower bound. With distinct keys you can therefore use <code>binarySearch</code> as a lower bound: the index if r ≥ 0, else <code>-(r + 1)</code>.</p>
<p><b>Comparators must match.</b> <code>Arrays.binarySearch(T[] a, T key, Comparator c)</code> and <code>Collections.binarySearch(list, key, c)</code> assume the data was sorted by the same comparator. Search a list sorted by fare with a comparator by departure time and the result is undefined, the same way as for unsorted data.</p>
<p><b>Counting below x in many arrays.</b> Problems such as "count the triples a &lt; b &lt; c from three lists" (AtCoder ABC 077 C) sort two lists once and, for each middle value b, add <code>lowerBound(A, b)</code> times <code>n − upperBound(C, b)</code>: O(n log n) instead of O(n³). Counting pairs whose difference or sum is at most d works the same way on one sorted array.</p>
<p><b>Lower bound on answers, not only indices.</b> The same boundary question over values instead of positions is binary search on the answer (lesson 8.4): "the first speed at which Koko finishes" is a lower bound over speeds.</p>`,
  interview: {
    answer: `<p>"The array is sorted but has duplicates, so one plain binary search isn't enough: it could land on any copy. I'll write one boundary search and use it twice. lowerBound of x is the first index whose value is at least x, with the invariant that everything before lo is smaller than x and everything from hi on is at least x; lo starts at zero and hi at n, and I shrink with hi equals mid or lo equals mid plus one. upperBound is the same loop with a strict greater-than. The copies of x are exactly the indices from lowerBound up to, but not including, upperBound, so the first copy is lowerBound if it's inside the array and holds x, the last copy is upperBound minus one, and the count is the difference, with no special case for a missing value. I use the strict test rather than searching for x plus one, which would overflow at Integer.MAX_VALUE. Each search is O(log n) time and O(1) space. I'd test an empty array, x missing, x before and after everything, and an array that is all x."</p>`,
    followups: [
      { q: "What does Arrays.binarySearch return when the key is missing, and why the extra minus one?", a: "It returns −(insertion point) − 1, where the insertion point is the index of the first element greater than the key, or the length. Without the −1, insertion point 0 would come back as 0, which looks like \"found at index 0\"; with it, a result is non-negative exactly when the key was found. I decode it with −(r + 1) or ~r." },
      { q: "How would you count the values between a and b, inclusive, for a million queries?", a: "Sort once, then each query is upperBound(b) − lowerBound(a), two O(log n) searches. That's O(n log n + q log n) in total. If values were inserted between queries, I'd use a Fenwick tree over compressed values or a TreeMap-based structure instead of re-sorting." }
    ]
  },
  recall: {
    line: "lowerBound(x) = first index with nums[i] >= x, upperBound(x) = first with nums[i] > x; copies of x are [lb, ub), count ub − lb. Arrays.binarySearch: index if found, else −(insertion point) − 1, and any copy among duplicates.",
    cards: [
      { front: "Which statement cues point to lower and upper bounds rather than an exact search?", back: "First or last position of a value, how many copies, how many values lie in [a, b], where to insert a value, the nearest value below or above, on sorted data with duplicates." },
      { front: "Which range of indices holds every copy of x in a sorted array?", back: "[lowerBound(x), upperBound(x)): lowerBound is the first index with nums[i] >= x, upperBound the first with nums[i] > x. Empty (equal bounds) when x is missing." },
      { front: "What does Arrays.binarySearch return for a missing key, and how do you decode it?", back: "−(insertion point) − 1, where the insertion point is the first index with a greater element (or the length). Decode with −(r + 1) or ~r. Example: binarySearch([10, 20, 30, 40], 25) = −3." },
      { front: "Why is Arrays.binarySearch wrong for \"first occurrence\"?", back: "With duplicates it returns whichever copy it meets: binarySearch([1, 2, 2, 2, 3], 2) = 2 while the first 2 is at index 1. Write lowerBound yourself." },
      { front: "Why write upperBound(x) with nums[mid] > x instead of lowerBound(x + 1)?", back: "x + 1 overflows at Integer.MAX_VALUE (it becomes Integer.MIN_VALUE), and x + 1 means nothing for doubles or strings." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Arrays.binarySearch (return value and insertion point)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#binarySearch(int%5B%5D,int)" },
    { title: "Java SE 21 API: Collections.binarySearch", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Collections.html#binarySearch(java.util.List,T)" },
    { title: "CP-Algorithms: Binary search (lower bound and upper bound)", url: "https://cp-algorithms.com/num_methods/binary_search.html" }
  ],
  quick: [
    { type: "short", q: "nums = [2, 4, 4, 4, 9]. What is upperBound(nums, 4) − lowerBound(nums, 4)?",
      answers: ["3", "three"], why: "lowerBound(4) = 1, the first 4; upperBound(4) = 4, the 9. The difference is the number of copies of 4." },
    { type: "single", q: "Arrays.binarySearch(a, key) returns −1. What does that tell you?",
      options: [
        { t: "The key is missing and smaller than every element: the insertion point is 0", ok: true, why: "−1 = −(0) − 1. The insertion point 0 means the key would go first." },
        { t: "The key is missing, with no information about where it would go", ok: false, why: "Every negative result encodes the insertion point: −(r + 1)." },
        { t: "The key is at index 0", ok: false, why: "A found key gives a non-negative index; the −1 offset exists precisely so that 'found at 0' and 'insert at 0' differ." }
      ] },
    { type: "single", q: "Which statement about Arrays.binarySearch on a sorted array with duplicates is true?",
      options: [
        { t: "It returns the index of some copy of the key, not necessarily the first", ok: true, why: "The documentation gives no guarantee; on [1, 2, 2, 2, 3] it returns 2 for key 2." },
        { t: "It returns the first copy, because it searches from the left", ok: false, why: "It probes the middle first and returns as soon as it sees a match." },
        { t: "It throws an exception when the key occurs more than once", ok: false, why: "Duplicates are allowed; only the choice of copy is unspecified." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"First and last position\", \"how many times does x occur\", on sorted data with duplicates",
      "\"How many values lie between a and b\", asked for many (a, b) pairs on data that does not change",
      "\"Where would x be inserted\", \"the nearest value below or above x\", \"the smallest value at least x\"",
      "O(log n) per query is required, so walking outwards from one copy is too slow when a value repeats many times"
    ],
    not: [
      "Not when you only need \"is x present?\" on unsorted data: a HashSet answers in O(1) expected",
      "Not when values are inserted between queries: re-sorting costs O(n log n) each time; use a TreeMap (8.6) or a Fenwick tree (M24)",
      "Not Arrays.binarySearch when duplicates matter: it may return any copy"
    ]
  },
  idea: "Every boundary in sorted data is the first index where a monotone question becomes true; the questions \"at least x?\" and \"more than x?\" answer first, last, count, range and insert-position queries.",
  invariant: "// lowerBound: nums[i] < x for i < lo, nums[i] >= x for i >= hi   (upperBound: <= x before lo, > x from hi)",
  correctness: `<p><b>The bounds.</b> Each is the 8.1 template with a monotone test, so its proof carries over: <code>nums[i] &gt;= x</code> and <code>nums[i] &gt; x</code> are both false and then true on sorted data, and the loop returns the first true index (n if none).</p>
<p><b>The block of copies.</b> In sorted order the values &lt; x occupy a prefix, and lowerBound(x) is its length; the values ≤ x occupy a longer (or equal) prefix of length upperBound(x). An index holds x exactly when its value is ≤ x but not &lt; x, that is, when it lies in [lowerBound(x), upperBound(x)). Hence the count is the difference, the first copy is lowerBound(x) when that range is non-empty, and the last is upperBound(x) − 1. For [a, b]: an index qualifies when its value is ≥ a (index ≥ lowerBound(a)) and ≤ b (index &lt; upperBound(b)).</p>
<p><b>Record and continue</b> (the trace). Invariant: found is −1 or a copy of the target, and if a copy further left (for the first) exists, it lies in nums[left..right]. Initialisation: found = −1 and [left, right] is the whole array. Maintenance: on a match at mid, found = mid and every better copy is left of mid, so <code>right = mid - 1</code> keeps the invariant; on nums[mid] &lt; target every copy is right of mid, and on nums[mid] &gt; target every copy is left of it, so the usual updates keep it. Termination: each branch excludes mid, so the closed range shrinks to empty; then no better copy exists, and found is the first copy (or −1).</p>`,
  cost: `<p><b>Each bound:</b> at most ⌊log₂ n⌋ + 1 iterations of O(1) work, O(log n) time and O(1) space. First and last together: two searches, still O(log n), and a count is two searches with no scan however many copies there are. Walking outwards from one copy instead costs O(k) for k copies, O(n) when the whole array is one value.</p>
<p><b>Many queries:</b> sort once in O(n log n) (<code>Arrays.sort</code> on an <code>int[]</code>), then O(log n) per query: 10⁵ range counts on 10⁵ values take about 2·10⁵ · 17 ≈ 3.4·10⁶ steps.</p>
<p><b>Java calls.</b> <code>Arrays.binarySearch</code> is O(log n) with no boxing. <code>Collections.binarySearch</code> on an <code>ArrayList&lt;Integer&gt;</code> is O(log n) comparisons, each unboxing an <code>Integer</code>. Keeping a list sorted with <code>list.add(index, x)</code> costs O(n) for the shift, so n inserts cost O(n²): for many inserts use a <code>TreeMap</code> or <code>TreeSet</code>, O(log n) each (8.6).</p>`,
  template: {
    file: "practice/templates/m08-l2.java",
    varies: `<p>What varies is only the <b>test</b> (<code>&gt;=</code> for the lower bound, <code>&gt;</code> for the upper bound) and the <b>arithmetic around the call</b>: minus one for a last copy or a floor, a difference for a count, and a check against −1 or n before reading the array. For objects, compare with <code>compareTo</code> or the comparator the data was sorted with. Keep the record-and-continue <code>findBound</code> for when you need one end and want a single loop.</p>`
  },
  trace: {
    widget: "binary-search", engine: "first-last",
    input: { nums: [120, 150, 150, 150, 200, 240, 240, 310], target: 150, first: true },
    intro: `<p>This is the record-and-continue search, the shape of your LeetCode 34 attempt with the midpoint fixed, looking for the first ticket at ₹150. Predict mid, then what each comparison does. The first probe already lands on a 150: predict where the search goes next, and how many more steps it takes to be sure that no earlier 150 exists.</p>`,
    second: { input: { nums: [120, 150, 150, 150, 200, 240, 240, 310], target: 240, first: false }, columns: ["left", "right", "mid", "found"],
      intro: `<p>Now the last ticket at ₹240 on the same fares, without the visualiser: <code>first</code> is false, so a match moves left past mid. Fill one row after each choice of mid and one after each comparison, then check that your last found equals <code>upperBound(240) - 1</code>.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Build upperBound, the first index with a value greater than x",
    lines: [
      { code: "static int upperBound(int[] nums, int x) {", indent: 0 },
      { code: "int lo = 0, hi = nums.length;", indent: 1 },
      { code: "while (lo < hi) {", indent: 1 },
      { code: "int mid = lo + (hi - lo) / 2;", indent: 2 },
      { code: "if (nums[mid] > x) hi = mid;", indent: 2 },
      { code: "else lo = mid + 1;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "return lo;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (nums[mid] >= x) hi = mid;", indent: 2, defect: "off-by-one", why: "That is lowerBound: it stops at the first copy of x, so upperBound − lowerBound would be 0 for every value that is present." },
      { code: "int lo = 0, hi = nums.length - 1;", indent: 1, defect: "edge-case", why: "With hi = n − 1 the search can never answer n, so when every value is at most x it reports n − 1 and the last copy is off by one." },
      { code: "while (lo <= hi) {", indent: 1, defect: "invariant", why: "A half-open loop must stop at lo == hi; one more pass with nums[mid] > x sets hi = mid again and never ends." }
    ]
  },
  ladder: {
    warmup: ["P0035", "P0744"],
    core: ["P0034"],
    stretch: ["P0658"],
    disguised: ["P1146"],
    deeper: [
      { title: "AtCoder ABC 077 C Snuke Festival", url: "https://atcoder.jp/contests/abc077/tasks/arc084_a" },
      { title: "AtCoder ABC 143 D Triangles", url: "https://atcoder.jp/contests/abc143/tasks/abc143_d" }
    ]
  },
  bugs: [{ ref: "P0034#w2" }, { ref: "P0034#w3" }, { ref: "P0034#w4" }],
  whatIf: [
    { q: "What if the array is sorted in descending order?", a: "Flip the tests: the first index with nums[i] <= x is the start of the values at most x. With a boxed array you can also pass Comparator.reverseOrder() to Arrays.binarySearch, but the boundary searches are easier to reason about when you write the test yourself." },
    { q: "What if values are added between queries, for example bookings arriving all day?", a: "Inserting into a sorted array costs O(n) per insert. Use a TreeMap from value to count (or a TreeSet when values are distinct): floorKey, ceilingKey and subMap answer the same boundary questions in O(log n) per operation (8.6)." },
    { q: "What if the values are doubles that may differ by rounding?", a: "Exact equality is fragile. Ask boundary questions with a tolerance, such as the first index with nums[i] >= x − 1e-9, or store values in a fixed-point form (paise as long instead of rupees as double) so that equal amounts compare equal." },
    { q: "What if you need the k values closest to x?", a: "Find lowerBound(x), then grow a window outwards with two pointers, k steps, O(log n + k); or binary search directly on the window's left end (LeetCode 658)." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>Sorted array with bounds, or a hash map?</b> A <code>HashMap</code> from value to count answers "how many copies of x" and "is x present" in O(1) expected after an O(n) build, faster than two searches. It cannot answer anything about order: how many values are below x, which value comes next, how many lie in [a, b]. The cue is the word "between", "nearest", "at least", "first" or "insert": order questions need sorted data and bounds; pure membership and counts need only hashing.</p>`
  }
};
