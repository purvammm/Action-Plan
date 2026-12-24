// Lesson 5.4 · Prefix sums and difference arrays. The reference example of a complete
// pattern lesson (see docs/AUTHORING.md).
export default {
  id: "m05-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m05-l3", "m03-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A prefix sum array stores the running total of an array, so the sum of any stretch can be read off with one subtraction instead of a loop. Turned around, a difference array lets you add a value to a whole stretch in O(1) and rebuild the final array at the end. Together they turn many "for every range, add it up" problems from O(n²) into O(n).</p>`,
  analogy: {
    text: `<p>A train's odometer. To know how far the train travelled between Vadodara and Surat you do not re-measure the track: you subtract the odometer reading at Vadodara from the reading at Surat. The prefix array is a list of odometer readings, one per station.</p>`,
    limit: `<p>An odometer only goes up, but prefix sums can go down when the array has negative numbers, which is exactly why a sliding window fails on such arrays while prefix sums still work.</p>`
  },
  how: `<p><b>Prefix sums.</b> For an array <code>nums</code> of length n, define <code>prefix</code> of length n + 1 with <code>prefix[0] = 0</code> and <code>prefix[i + 1] = prefix[i] + nums[i]</code>. Then <code>prefix[i]</code> is the sum of the first i elements, <code>nums[0..i)</code>, and the sum of the inclusive range <code>nums[l..r]</code> is <code>prefix[r + 1] − prefix[l]</code>. The extra leading zero removes the special case for ranges that start at index 0.</p>
<p><b>Counting subarrays with a property.</b> "The subarray from i to j sums to k" becomes "<code>prefix[j + 1] − prefix[i] = k</code>", that is, <code>prefix[i] = prefix[j + 1] − k</code>. Scanning j from left to right while a hash map counts the prefix sums seen so far answers "how many earlier prefixes equal <code>sum − k</code>?" in O(1) per index. The same idea counts zero-balance subarrays (replace 0 by −1, LeetCode 525) and subarrays divisible by k (key the map by <code>Math.floorMod(sum, k)</code>).</p>
<p><b>2-D prefix sums.</b> For a grid, <code>P[r + 1][c + 1] = grid[r][c] + P[r][c + 1] + P[r + 1][c] − P[r][c]</code> (inclusion–exclusion), and a rectangle sum is four lookups.</p>
<p><b>Difference arrays.</b> To add <code>delta</code> to every element of <code>nums[l..r]</code>, add <code>delta</code> at <code>diff[l]</code> and subtract it at <code>diff[r + 1]</code>. After all updates, a running sum over <code>diff</code> rebuilds the array: each element receives exactly the deltas whose range covers it. This is the prefix sum used in reverse.</p>
<p><b>Products.</b> When the operation is multiplication and division is not allowed (LeetCode 238), keep a prefix product from the left and a suffix product from the right; each answer is the product of the two around the index.</p>`,
  diagrams: [
    {
      id: "prefix-range", title: "A range sum is the difference of two prefix sums",
      alt: "The array 12, 0, 7, 3, 9, 0, 4, 5 with indices 0 to 7. Below it the prefix array 0, 12, 12, 19, 22, 31, 31, 35, 40 with indices 0 to 8. Elements 2 to 5 are highlighted; their sum 19 equals prefix[6] minus prefix[2], that is 31 minus 12.",
      svg: `<svg viewBox="0 0 560 210" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="34">nums</text>
<g>${[12, 0, 7, 3, 9, 0, 4, 5].map((v, i) => `<rect class="${i >= 2 && i <= 5 ? "c-hl" : "c-box"}" x="${70 + i * 56}" y="14" width="52" height="34" rx="6"/><text class="t" x="${96 + i * 56}" y="36" text-anchor="middle">${v}</text><text class="t-s" x="${96 + i * 56}" y="62" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="8" y="122">prefix</text>
<g>${[0, 12, 12, 19, 22, 31, 31, 35, 40].map((v, i) => `<rect class="${i === 2 || i === 6 ? "c-hl" : "c-box"}" x="${42 + i * 56}" y="102" width="52" height="34" rx="6"/><text class="t" x="${68 + i * 56}" y="124" text-anchor="middle">${v}</text><text class="t-s" x="${68 + i * 56}" y="150" text-anchor="middle">${i}</text>`).join("")}</g>
<path class="ar" d="M 180 100 L 180 70"/><path class="ar" d="M 404 100 L 404 70"/>
<text class="t t-b" x="280" y="190" text-anchor="middle">nums[2..5] = prefix[6] − prefix[2] = 31 − 12 = 19</text>
</svg>`
    },
    {
      id: "difference-array", title: "A difference array marks where a range starts and ends",
      alt: "A route of 8 segments. Three groups board: 20 people on segments 1 to 4, 15 on segments 3 to 6, 5 on segments 0 to 2. The difference array is 5, 20, 0, 10, 0, minus 20, 0, minus 15, 0, and its running sum gives 5, 25, 25, 35, 35, 15, 15, 0 people on board.",
      svg: `<svg viewBox="0 0 600 190" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="36">diff</text>
<g>${[5, 20, 0, 10, 0, -20, 0, -15, 0].map((v, i) => `<rect class="${v !== 0 ? "c-hl" : "c-box"}" x="${70 + i * 58}" y="16" width="54" height="34" rx="6"/><text class="t" x="${97 + i * 58}" y="38" text-anchor="middle">${v}</text><text class="t-s" x="${97 + i * 58}" y="64" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="8" y="122">running</text>
<g>${[5, 25, 25, 35, 35, 15, 15, 0].map((v, i) => `<rect class="c-box" x="${70 + i * 58}" y="102" width="54" height="34" rx="6"/><text class="t" x="${97 + i * 58}" y="124" text-anchor="middle">${v}</text>`).join("")}</g>
<text class="t-s" x="70" y="164">+20 at 1 and −20 at 5 add 20 to segments 1..4;</text>
<text class="t-s" x="70" y="182">the running sum spreads each mark until it is cancelled.</text>
</svg>`
    }
  ],
  example: {
    title: "Range sums and range updates on one train run",
    tabs: [
      { label: "PrefixDemo.java", file: "practice/examples/m05-l4/PrefixDemo.java",
        output: "prefix = [0, 12, 12, 19, 22, 31, 31, 35, 40]\nstations 2..5: 19\non board per segment = [5, 25, 25, 35, 35, 15, 15, 0]\n" }
    ],
    note: `<p>Run it with <code>java --source 21 PrefixDemo.java</code>. The prefix array uses <code>long</code> because a long run of large counts would overflow an <code>int</code>; for this tiny input either works.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>With <code>prefix = [0, 12, 12, 19, 22, 31, 31, 35, 40]</code>, what is the sum of <code>nums[3..7]</code>?</p>`,
      answer: "21", accept: ["21"], explain: `<p>The inclusive range 3..7 is <code>prefix[8] − prefix[3] = 40 − 19 = 21</code>, which matches 3 + 9 + 0 + 4 + 5. A common slip is to subtract <code>prefix[2]</code> (12), which adds <code>nums[2]</code> by mistake.</p>` },
    { type: "choose", q: `<p>You must count subarrays whose sum is exactly k, and the array contains negative numbers. Which approach is correct?</p>`,
      options: [
        { t: "A variable sliding window that shrinks while the sum is above k", ok: false, why: "With negative numbers the window sum is not monotonic, so shrinking can throw away a start that would have worked later." },
        { t: "Prefix sums with a map from prefix sum to count, querying before inserting", ok: true, why: "Each subarray ending at j corresponds to one earlier prefix equal to sum − k, whatever the signs." },
        { t: "Sort the array, then use two pointers", ok: false, why: "Sorting destroys the order, and subarrays depend on the original order." }
      ] },
    { type: "fixbug", q: `<p>This difference-array update throws <code>ArrayIndexOutOfBoundsException</code> for an update that ends at the last index. Fix it.</p>`,
      code: "int[] diff = new int[n];\nfor (int[] u : updates) {\n    diff[u[0]] += u[2];\n    diff[u[1] + 1] -= u[2];\n}",
      answer: "int[] diff = new int[n + 1];",
      accept: ["new int[n + 1]", "new int[n+1]"],
      explain: `<p>The cancelling mark goes one past the range, at <code>r + 1</code>, which is <code>n</code> when <code>r = n − 1</code>. Give the array one extra slot (or skip the subtraction when <code>r + 1 == n</code>).</p>` }
  ],
  mistakes: [
    { mistake: `<p>Writing <code>prefix[r] − prefix[l]</code> for an inclusive range, which drops <code>nums[r]</code>.</p>`, fix: `<p>With <code>prefix[i]</code> = sum of the first i elements, the inclusive range is <code>prefix[r + 1] − prefix[l]</code>. Say the definition aloud before writing the formula.</p>` },
    { mistake: `<p>Inserting the current prefix sum into the map before looking up <code>sum − k</code>.</p>`, fix: `<p>When k = 0 the lookup finds the prefix you just inserted and counts an empty subarray. Query first, then insert.</p>` },
    { mistake: `<p>Forgetting the empty prefix (<code>map.put(0, 1)</code>).</p>`, fix: `<p>Without it, subarrays that start at index 0 have no matching earlier prefix and are never counted.</p>` },
    { mistake: `<p>Using <code>int</code> for the prefix array when n × max|value| can exceed 2³¹ − 1.</p>`, fix: `<p>Check the bound from the constraints: 10⁵ values of 10⁹ need <code>long</code>.</p>` },
    { mistake: `<p>Using <code>%</code> on a negative prefix sum when grouping by remainder.</p>`, fix: `<p>In Java, <code>-1 % 5</code> is <code>-1</code>. Use <code>Math.floorMod(sum, k)</code> so equal remainders really are equal.</p>` }
  ],
  production: `<p>Prefix sums are everywhere that totals over ranges are read far more often than the data changes: running totals in time-series dashboards, cumulative revenue columns, and the summed-area tables (2-D prefix sums) that image libraries use for fast box blurs. Databases expose the same idea as window functions (<code>SUM(x) OVER (ORDER BY day)</code>), which you know from SQL. When the data does change often, a Fenwick tree (M24) keeps prefix sums up to date in O(log n) per update. Difference arrays appear in scheduling and capacity planning: "add 15 passengers to segments 3 to 6" for thousands of bookings, then one pass to get the load per segment, which is exactly the platform and seat-load reports in the Rail Saathi capstone.</p>`,
  deeper: `<p><b>Why the map idea needs "exactly k".</b> The lookup works because each end index j matches the earlier prefixes with a single value <code>sum − k</code>. For "sum at least k" there are many matching values, so a hash map no longer helps: with only positive numbers a window works, and with negatives the shortest such subarray needs a monotonic deque over the prefix array (LeetCode 862, M11).</p>
<p><b>Static versus dynamic.</b> A prefix array costs O(n) to rebuild after one change. If updates and queries interleave, use a Fenwick tree or a segment tree (M24). If many range updates come first and queries come at the end, the difference array is optimal.</p>
<p><b>Higher dimensions.</b> Inclusion–exclusion generalises: a 3-D prefix sum combines 8 terms. In practice 2-D is as far as interviews go.</p>`,
  interview: {
    answer: `<p>"I'd use prefix sums. I define prefix of length n + 1 where prefix[i] is the sum of the first i elements, so any inclusive range l to r is prefix[r + 1] minus prefix[l], O(1) after an O(n) build. For counting subarrays with sum exactly k, I scan once and keep a hash map from each prefix sum to how many times it has appeared, seeded with zero for the empty prefix. At each index I add map[sum − k] to the answer and then record the current sum; querying first matters when k is zero. The invariant is that the map holds exactly the prefixes before the current index. That's O(n) expected time and O(n) space, and unlike a sliding window it works with negative numbers. If the question were range updates instead, I'd use a difference array: plus delta at l, minus delta at r + 1, then a running sum."</p>`,
    followups: [
      { q: "What if values can change between queries?", a: "A prefix array would need an O(n) rebuild per change. A Fenwick tree gives O(log n) point updates and prefix queries; a segment tree does the same and handles more operations." },
      { q: "How do you find the longest subarray with sum k instead of the count?", a: "Store the first index at which each prefix sum appears and never overwrite it. At index j, if sum − k was first seen at i, the length is j − i." }
    ]
  },
  recall: {
    line: "prefix[i] = sum of the first i elements; range l..r = prefix[r + 1] − prefix[l]; for counts, query map[sum − k] before inserting sum.",
    cards: [
      { front: "Which statement cue points to prefix sums with a hash map rather than a sliding window?", back: "An exact subarray sum (or balance, or remainder) with negative numbers or zeros allowed." },
      { front: "Inclusive range sum nums[l..r] from a prefix array of length n + 1?", back: "prefix[r + 1] − prefix[l], with prefix[0] = 0." },
      { front: "Invariant of the prefix-count scan for 'subarray sum equals k'?", back: "Before index j, the map holds the count of every prefix sum of nums[0..i) for i ≤ j. Query sum − k first, then insert sum. Seed with {0: 1}." },
      { front: "Difference array: how do you add delta to nums[l..r]?", back: "diff[l] += delta; diff[r + 1] −= delta; rebuild with a running sum. Allocate n + 1 slots." },
      { front: "Java trap when grouping prefix sums by remainder mod k?", back: "% keeps the sign of the dividend (−1 % 5 = −1). Use Math.floorMod(sum, k)." }
    ]
  },
  references: [
    { title: "USACO Guide: Introduction to Prefix Sums", url: "https://usaco.guide/silver/prefix-sums" },
    { title: "CP-Algorithms: Fenwick tree (dynamic prefix sums)", url: "https://cp-algorithms.com/data_structures/fenwick.html" },
    { title: "Java SE 21 API: HashMap.merge", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html#merge(K,V,java.util.function.BiFunction)" }
  ],
  quick: [
    { type: "single", q: "prefix has length n + 1 with prefix[0] = 0. Which expression is the sum of nums[l..r] inclusive?",
      options: [
        { t: "prefix[r] − prefix[l]", ok: false, why: "This is the sum of nums[l..r − 1]; it misses nums[r]." },
        { t: "prefix[r + 1] − prefix[l]", ok: true, why: "prefix[r + 1] covers nums[0..r] and prefix[l] covers nums[0..l − 1]; the difference is exactly nums[l..r]." },
        { t: "prefix[r + 1] − prefix[l − 1]", ok: false, why: "This adds nums[l − 1] and fails when l = 0." }
      ] },
    { type: "short", q: "In the subarray-sum-equals-k scan, which key do you look up in the map at each index? (Write it as an expression.)",
      answers: ["sum - k", "sum-k", "sum − k", "prefix - k", "currentSum - k"], why: "A subarray ending here sums to k exactly when an earlier prefix equals the current sum minus k." },
    { type: "single", q: "You must add 7 to every element of nums[2..9] for 10⁵ different ranges, then print the final array once. What is the best approach?",
      options: [
        { t: "Loop over each range and add 7 to every element", ok: false, why: "That is O(total range length), up to 10⁵ × n." },
        { t: "A difference array: +7 at l, −7 at r + 1, then one running sum", ok: true, why: "Each update is O(1) and the rebuild is O(n), so O(n + number of updates)." },
        { t: "A hash map from index to total added", ok: false, why: "It still has to touch every index inside every range." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Sum (or count, or average) of a subarray / range\" asked many times on data that does not change",
      "\"Number of subarrays with sum exactly k\", or with equal numbers of two kinds of element",
      "Negative numbers or zeros are allowed, so a window's sum is not monotonic",
      "\"Add x to every element between l and r\" for many ranges, with the final array needed once"
    ],
    not: [
      "Not when values change between queries: use a Fenwick or segment tree (M24)",
      "Not when all numbers are positive and you need the longest or shortest window: a sliding window uses O(1) space (M6)",
      "Not for \"sum at least k\" with negatives: the map needs one exact key; use a monotonic deque over prefix sums (862)"
    ]
  },
  idea: "Store running totals once, so that any range total is a subtraction and any range update is two marks.",
  invariant: "// prefix[i] == nums[0] + ... + nums[i - 1]; before index j, seen holds the counts of prefix[0..j]",
  correctness: `<p><b>Range sums.</b> By definition <code>prefix[r + 1] = Σ nums[0..r]</code> and <code>prefix[l] = Σ nums[0..l − 1]</code>; subtracting removes exactly the elements before l. Induction on i proves the definition holds for the building loop: <code>prefix[0] = 0</code> is the empty sum, and if <code>prefix[i]</code> is the sum of the first i elements then <code>prefix[i] + nums[i]</code> is the sum of the first i + 1.</p>
<p><b>Counting with the map</b> (loop invariant). <i>Initialisation:</i> before index 0 the map is <code>{0: 1}</code>, the single empty prefix. <i>Maintenance:</i> at index j the running sum is <code>prefix[j + 1]</code>; the subarrays ending at j are <code>nums[i..j]</code> for i ≤ j, and each has sum k exactly when <code>prefix[i] = prefix[j + 1] − k</code>; the map holds exactly <code>prefix[0..j]</code>, so the lookup counts each of them once. Inserting <code>prefix[j + 1]</code> afterwards restores the invariant. <i>Termination:</i> every subarray is counted exactly once, at its last index.</p>
<p><b>Difference arrays.</b> After the running sum, element i equals <code>Σ diff[0..i]</code>. An update (l, r, δ) contributes +δ to that sum exactly when l ≤ i, and −δ exactly when r + 1 ≤ i, so its net contribution is δ precisely for l ≤ i ≤ r.</p>`,
  cost: `<p><b>Build:</b> one pass, n additions: O(n) time, O(n) extra space for the prefix array. <b>Range query:</b> two array reads and a subtraction, O(1). <b>Prefix-count scan:</b> n iterations, each one <code>getOrDefault</code> and one <code>merge</code> on a <code>HashMap</code>, O(1) expected each, so O(n) expected time and O(n) space for up to n + 1 distinct keys. Boxing: each map entry holds an <code>Integer</code> (or <code>Long</code>) key and value, roughly 50–60 bytes per entry, so 10⁵ entries cost a few megabytes. <b>Difference array:</b> O(1) per update plus O(n) for the rebuild. <b>2-D:</b> O(rc) build, O(1) per rectangle.</p>`,
  template: {
    file: "practice/templates/m05-l4.java",
    varies: `<p>What varies between problems: the <b>key</b> you store (the sum, <code>floorMod(sum, k)</code>, a balance of +1/−1, a parity), the <b>value</b> you store (a count for "how many", the first index for "longest"), and the <b>lookup</b> (<code>sum − k</code>, or the same key for "equal balance").</p>`
  },
  trace: {
    widget: "array", engine: "prefix-count",
    input: { nums: [1, -1, 2, 1, -2], k: 1 },
    intro: `<p>Predict, at each index, what the running sum is, which key is looked up, how much the count grows and what the map holds afterwards.</p>`,
    second: { input: { nums: [2, 0, -2, 2], k: 2 }, columns: ["i", "sum", "sum - k", "count"],
      intro: `<p>Now fill the table for a second input without the visualiser. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the prefix-count scan in order and indent it",
    lines: [
      { code: "Map<Integer, Integer> seen = new HashMap<>();", indent: 0 },
      { code: "seen.put(0, 1);", indent: 0 },
      { code: "int sum = 0, count = 0;", indent: 0 },
      { code: "for (int x : nums) {", indent: 0 },
      { code: "sum += x;", indent: 1 },
      { code: "count += seen.getOrDefault(sum - k, 0);", indent: 1 },
      { code: "seen.merge(sum, 1, Integer::sum);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return count;", indent: 0 }
    ],
    distractors: [
      { code: "seen.put(sum, 1);", indent: 1, defect: "state-leak", why: "put overwrites the count instead of incrementing it, so repeated prefix sums are undercounted." },
      { code: "count += seen.getOrDefault(k - sum, 0);", indent: 1, defect: "off-by-one", why: "The earlier prefix must equal sum − k, not k − sum." },
      { code: "seen.put(0, 0);", indent: 0, defect: "edge-case", why: "The empty prefix occurs once; with 0 the subarrays that start at index 0 are lost." }
    ]
  },
  ladder: {
    warmup: ["P0238"],
    core: ["P0560", "P1094"],
    stretch: ["P0974", "P0525"],
    disguised: ["RS03"],
    deeper: [
      { title: "CSES 1646 Static Range Sum Queries", url: "https://cses.fi/problemset/task/1646" },
      { title: "CSES 1662 Subarray Divisibility", url: "https://cses.fi/problemset/task/1662" },
      { title: "CSES 1652 Forest Queries (2-D)", url: "https://cses.fi/problemset/task/1652" }
    ]
  },
  bugs: [{ ref: "P0560#w1" }, { ref: "P0560#w2" }, { ref: "P0560#w3" }],
  whatIf: [
    { q: "What if all numbers were positive and you wanted the longest subarray with sum at most k?", a: "The window sum then grows when you extend and shrinks when you drop the left end, so a variable sliding window works in O(n) time and O(1) space." },
    { q: "What if the question asked for subarrays whose sum is divisible by k?", a: "Two prefixes with the same remainder bound a divisible subarray, so key the map by Math.floorMod(sum, k) and count equal keys (LeetCode 974)." },
    { q: "What if the array were a stream and you could not store it?", a: "The scan already uses only the running sum and the map, so it works on a stream; the map is the only memory cost." },
    { q: "What if values could be updated between queries?", a: "Rebuilding the prefix array costs O(n) per update. Switch to a Fenwick tree for O(log n) updates and queries." }
  ],
  contrast: {
    pattern: "sliding-window",
    text: `<p><b>Sliding window or prefix sums with a map?</b> Look at the signs. If every value is positive, extending a window always increases its sum and shrinking always decreases it, so a window with two pointers is correct and uses O(1) space. If negatives or zeros are allowed, or the question asks for an exact count of subarrays, use prefix sums with a map. LeetCode 209 (positive, shortest window) is a window; 560 (any sign, exact count) is prefix sums.</p>`
  }
};
