// Lesson 6.1 · Opposite-end pointers on sorted data.
const PAIR_NUMS = [1, 3, 4, 6, 9];
const PAIR_TARGET = 9;
// Cell (i, j) of the pair table holds PAIR_NUMS[i] + PAIR_NUMS[j]; rows i = 0..3, columns j = 1..4.
const cellClass = (i, j) => (j <= i ? "" : i === 1 && j === 3 ? "c-hl" : (i === 0 && j === 4) || (i === 0 && j === 3) ? "c-alt" : j === 4 || i === 0 ? "c-mute" : "c-box");
const pairTable = () => {
  let s = "";
  for (let i = 0; i < 4; i++) for (let j = 1; j <= 4; j++) {
    if (j <= i) continue;
    const x = 110 + (j - 1) * 80, y = 54 + i * 46;
    const step = i === 0 && j === 4 ? "1" : i === 0 && j === 3 ? "2" : i === 1 && j === 3 ? "3" : "";
    s += `<rect class="${cellClass(i, j)}" x="${x}" y="${y}" width="72" height="38" rx="6"/><text class="t" x="${x + 36}" y="${y + 25}" text-anchor="middle">${PAIR_NUMS[i] + PAIR_NUMS[j]}</text>`;
    if (step) s += `<text class="t-s t-b" x="${x + 7}" y="${y + 14}">${step}</text>`;
  }
  return s;
};
const LINES = [3, 9, 4, 8, 2, 7, 3];

export default {
  id: "m06-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m05-l3", "m03-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>When the data is sorted, put one finger on each end. Look at the pair they point to: one comparison tells you that one of the two ends can never be part of an answer, so you move that finger inwards and look again. Each step throws away a whole row of pairs at once, so about n steps do the work of checking all n²/2 pairs.</p>`,
  analogy: {
    text: `<p>A parcel clerk at Vadodara has a shelf of parcels sorted from lightest to heaviest and needs two that together weigh exactly 20 kg for one sealed crate. She puts the lightest and the heaviest on the scale. If it reads 17 kg, the lightest parcel is useless for this crate: even with the heaviest one it falls short, so it goes back for good. If it reads 23 kg, the heaviest is useless: even with the lightest it is too much. Every weighing retires one parcel, so a shelf of n parcels needs at most n − 1 weighings.</p>`,
    limit: `<p>A real clerk can try any two parcels she likes; the method only works because the shelf is sorted, which is what turns "even with the heaviest one" into a guarantee, so on an unsorted shelf retiring a parcel could throw the answer away.</p>`
  },
  how: `<p><b>The setting.</b> The array is sorted in non-decreasing order and the question is about pairs: a pair with a given sum, the best pair under some score, or how many pairs pass a test. There are n(n − 1)/2 pairs, so checking each one costs O(n²). Opposite-end pointers look at no more than n − 1 of them and prove that none of the others can matter.</p>
<p><b>One comparison removes a whole row of pairs.</b> Start with <code>left = 0</code> and <code>right = n − 1</code> and compare <code>a[left] + a[right]</code> with the target. If the sum is too small, then <code>a[left]</code> plus any partner still in range is at most this sum, because <code>a[right]</code> is the largest value left. No pair that uses <code>left</code> can reach the target, so <code>left++</code>. If the sum is too large, <code>a[right]</code> plus any partner still in range is at least this sum, so <code>right--</code>. This is an <i>elimination argument</i>: before you discard an index, you prove that every pair it could still form is ruled out.</p>
<p><b>The picture.</b> Write the pair sums in a table with one row per i and one column per j, for i &lt; j only. Because the array is sorted, the sums grow from left to right along a row and from top to bottom down a column. Start at the top-right cell. A sum that is too large rules out its whole column, because every cell below it is at least as large. A sum that is too small rules out its whole row, because every cell to its left is at most as large. The walk is a staircase of at most n − 1 steps through the table (first diagram).</p>
<p><b>The same argument with a different score.</b> In <a href="#/problem/P0011">Container With Most Water</a> (LeetCode 11), lines i &lt; j hold (j − i) · min(h[i], h[j]). Start with the widest pair. If <code>h[left] &lt; h[right]</code>, every other partner of <code>left</code> still in range is closer, so the container is narrower, and the water is still capped by <code>h[left]</code>. None of those pairs can beat the area you just measured, so the shorter line goes (second diagram). On a tie both lines cap the height, and either may go. Moving the taller line is the classic bug: the container only gets narrower while the short line still caps it.</p>
<p><b>Triples: 3Sum (15).</b> Sort, fix the first value <code>a[i]</code>, and run the pair walk on <code>a[i + 1..]</code> for the target <code>−a[i]</code>: n walks of O(n) each, so O(n²). To list each distinct triple once, skip a first value that equals the one before it, because the same value would find the same pairs again. After recording a match, move each pointer past every copy of the value it just used. The rule is "skip a value after you have used it, never before": comparing with the next element instead of the previous one skips the first copy as well, and loses triples such as [−1, −1, 2].</p>
<p><b>Merging from both ends: Squares of a Sorted Array (977).</b> With negative numbers the largest square sits at one of the two ends, never in the middle. Compare the squares at the ends, write the larger one into the output from the back, and move that pointer inwards. It is the same elimination idea: the end with the larger absolute value is finished, because nothing still in range can square to more.</p>`,
  diagrams: [
    {
      id: "pair-table", title: "Each comparison rules out a whole row or column of pairs",
      alt: "The sorted array 1, 3, 4, 6, 9 and the target 9. A table of pair sums has rows for the first index 0 to 3 (values 1, 3, 4, 6) and columns for the second index 1 to 4 (values 3, 4, 6, 9); only cells with row below column are filled. Row 0 holds 4, 5, 7, 10; row 1 holds 7, 9, 12; row 2 holds 10, 13; row 3 holds 15. The walk starts at the top-right cell, 1 + 9 = 10, which is too large, so the whole column for 9 is ruled out. Next comes 1 + 6 = 7, too small, so the whole row for 1 is ruled out. Then 3 + 6 = 9 is the pair. Three comparisons instead of ten.",
      svg: `<svg viewBox="0 0 600 304" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="22">nums = [1, 3, 4, 6, 9], target 9: sums grow to the right and downwards</text>
<g>${[3, 4, 6, 9].map((v, k) => `<text class="t-s" x="${146 + k * 80}" y="46" text-anchor="middle">j = ${k + 1} (${v})</text>`).join("")}</g>
<g>${[1, 3, 4, 6].map((v, i) => `<text class="t-s" x="100" y="${79 + i * 46}" text-anchor="end">i = ${i} (${v})</text>`).join("")}</g>
<g>${pairTable()}</g>
<text class="t-s" x="20" y="252">Step 1: 1 + 9 = 10 &gt; 9, so the column of 9 goes (every cell below it is larger).</text>
<text class="t-s" x="20" y="270">Step 2: 1 + 6 = 7 &lt; 9, so the row of 1 goes (every cell to its left is smaller).</text>
<text class="t t-b" x="20" y="292">Step 3: 3 + 6 = 9 is the pair: 3 comparisons instead of 10.</text>
</svg>`
    },
    {
      id: "container-drop", title: "Why the shorter line can be dropped",
      alt: "Seven vertical lines with heights 3, 9, 4, 8, 2, 7, 3 at positions 0 to 6. Lines 0 and 5 are highlighted; the water between them is 5 wide and 3 high, area 15. Line 0 is the shorter one. Every other partner of line 0 inside the range, at positions 1 to 4, is closer, so the width is at most 4, and the height is still at most 3, so the area is at most 12, below 15. Line 0 can be dropped without losing a better container.",
      svg: `<svg viewBox="0 0 620 300" xmlns="http://www.w3.org/2000/svg">
<rect class="c-alt" x="68" y="${230 - 3 * 20}" width="${5 * 80 - 8}" height="${3 * 20}"/>
<g>${LINES.map((h, i) => `<rect class="${i === 0 || i === 5 ? "c-hl" : "c-box"}" x="${60 + i * 80}" y="${230 - h * 20}" width="8" height="${h * 20}"/><text class="t-s" x="${64 + i * 80}" y="250" text-anchor="middle">${i}</text><text class="t-s" x="${64 + i * 80}" y="${222 - h * 20}" text-anchor="middle">${h}</text>`).join("")}</g>
<path class="ln" d="M 40 230 L 600 230"/>
<text class="t t-b" x="270" y="${222 - 3 * 20 + 40}" text-anchor="middle">lines 0 and 5: 5 × 3 = 15</text>
<text class="t-s" x="20" y="272">Partners 1..4 of line 0 are closer (width at most 4) and capped at 3: area at most 12.</text>
<text class="t-s" x="20" y="290">So line 0 is finished: left++. Moving right keeps the cap of 3 and only narrows.</text>
</svg>`
    }
  ],
  example: {
    title: "Combo vouchers on a sorted fare list",
    tabs: [
      { label: "ComboFares.java", file: "practice/examples/m06-l1/ComboFares.java",
        output: "fares = [90, 120, 150, 150, 200, 260, 300, 350, 350, 420]\nvoucher 500:\n  90 + 420 = 510 > 500: drop 420, too dear even with the cheapest fare left\n  90 + 350 = 440 < 500: drop 90, too cheap even with the dearest fare left\n  120 + 350 = 470 < 500: drop 120, too cheap even with the dearest fare left\n  150 + 350 = 500: record it, then move past every copy of 150 and of 350\n  200 + 300 = 500: record it, then move past every copy of 200 and of 300\npairs = [150 + 350, 200 + 300]\nindex pairs within a budget of 400: 13 in 9 steps (brute force: 13 in 45 checks)\n" }
    ],
    note: `<p>Run it with <code>java --source 21 ComboFares.java</code>. Every line of the narration is one elimination, said the way you would say it in an interview. The second part counts pairs instead of finding one: when the two ends fit the budget, <code>fares[left]</code> fits with every index between them, so <code>right − left</code> pairs are counted in one step. Nine steps replace 45 checks; at n = 10⁵ the same code makes under 10⁵ steps where the brute force makes about 5 × 10⁹.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Opposite-end pointers run on the sorted array <code>[-4, -1, 0, 3, 5, 9]</code> with target 4. Which 0-based positions <code>[left, right]</code> do they stop at, and after how many comparisons? Answer as <code>left right comparisons</code>.</p>`,
      answer: "1 4 3", accept: ["1 4 3", "1, 4, 3", "[1, 4] 3", "[1,4] 3", "1 4 after 3"],
      explain: `<p>−4 + 9 = 5 is too large, so 9 goes (right = 4). −4 + 5 = 1 is too small, so −4 goes (left = 1). −1 + 5 = 4 is the target. <code>PairWalk.java</code> prints <code>pair [1, 4] after 3 comparisons</code>.</p>` },
    { type: "choose", q: `<p>Container With Most Water: <code>height[left] = 3</code>, <code>height[right] = 8</code> and the pointers are 6 apart. Why is <code>left++</code> safe?</p>`,
      options: [
        { t: "Every other partner of the left line is closer and the water is still capped at 3, so none of those containers can hold more than 6 × 3 = 18", ok: true, why: "This is the elimination argument: it proves that every pair the left line could still form is no better than the one just measured." },
        { t: "The left line is shorter, so it will never be part of the best container anywhere in the array", ok: false, why: "Too strong. The claim is only about partners still inside [left, right]; a short line can belong to the best container if its partner is far away, which is why the widest pair is measured first." },
        { t: "Moving the taller line would also be safe, because the width shrinks either way", ok: false, why: "Moving the taller line keeps the cap of 3 and narrows the container, so you could skip the best pair. That is the wrong version P0011#w1." },
        { t: "It is a heuristic that works on most inputs, which is why the stress test is needed", ok: false, why: "It is a proof, not a heuristic: the invariant holds on every input." }
      ] },
    { type: "fixbug", q: `<p>This method should count the pairs i &lt; j with <code>a[i] + a[j] &lt;= limit</code> in a sorted array. On <code>[1, 2, 3, 4]</code> with limit 5 it returns 6 instead of 4. Fix the line that counts.</p>`,
      code: "long count = 0;\nint left = 0, right = a.length - 1;\nwhile (left < right) {\n    if (a[left] + a[right] <= limit) {\n        count += right - left + 1;\n        left++;\n    } else {\n        right--;\n    }\n}\nreturn count;",
      answer: "count += right - left;",
      accept: ["count += right - left;", "count += right - left", "count += (right - left);"],
      explain: `<p>When the ends fit, <code>a[left]</code> pairs with every index in (left, right], which is <code>right − left</code> indices. The <code>+ 1</code> also counts the pair of <code>left</code> with itself. <code>CountBug.java</code> prints <code>buggy: 6, fixed: 4</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m06-l1/PairWalk.java", run: true, output: "pair [1, 4] after 3 comparisons\n" },
    { file: "practice/examples/m06-l1/CountBug.java", run: true, output: "buggy: 6, fixed: 4\n" }
  ],
  mistakes: [
    { mistake: `<p>Running opposite-end pointers on unsorted input, or sorting first when the answer must be the original positions (LeetCode 1).</p>`, fix: `<p>The argument needs "a[right] is the largest value left", which is only true on sorted data. If positions matter, sort pairs of (value, index) or use the hash map of lesson 5.3.</p>` },
    { mistake: `<p>Moving the wrong pointer: <code>right--</code> when the sum is too small.</p>`, fix: `<p>Say the elimination aloud before writing the branch: "too small, so the smaller end is hopeless, so <code>left++</code>". The separating test for this bug is in <a href="#/problem/P0167">P0167</a>.</p>` },
    { mistake: `<p>Looping while <code>left &lt;= right</code>, so the last step pairs an element with itself.</p>`, fix: `<p>A pair needs two positions: <code>while (left &lt; right)</code>. With <code>[2, 3]</code> and target 4, the wrong bound reports 2 + 2.</p>` },
    { mistake: `<p>In 3Sum, skipping a duplicate before it is used (comparing with the next element), or not skipping at all.</p>`, fix: `<p>Compare a first value with the previous element, and skip copies of the pair values only after recording a match. Skipping early loses [−1, −1, 2]; not skipping prints [−1, 0, 1] twice for [−1, −1, 0, 1].</p>` },
    { mistake: `<p>Writing the container's width as <code>right − left + 1</code>.</p>`, fix: `<p>The width is the distance between the lines, <code>right − left</code>; two neighbouring lines are 1 apart. The + 1 counts lines, not gaps.</p>` }
  ],
  production: `<p>In production the real decision is usually sorting against hashing. A <code>HashSet&lt;Integer&gt;</code> of 10 million values costs several hundred megabytes of boxed entries, while sorting the <code>int[]</code> in place (<code>Arrays.sort</code> is a dual-pivot quicksort) needs no extra array at all, and the two-pointer scan then needs two indices. When data already arrives sorted, for example from a B-tree index or a sorted column file, the pointer walk is the natural query. Databases make the same choice when they join tables: the PostgreSQL planner weighs a hash join against a merge join, and a merge join walks two sorted inputs with pointers and needs no hash table. The "heaviest with the lightest" pairing from Boats to Save People is a standard heuristic for packing two items per container, and pair-counting in a band ("how many pairs of fares within ₹400") is a common analytics query. In Rail Saathi, the combo-voucher search runs over the fare list that the booking service keeps sorted for its price filter anyway.</p>`,
  deeper: `<p><b>Why 3Sum stays quadratic.</b> No algorithm is known that solves 3Sum in O(n<sup>2 − ε</sup>) time for any ε &gt; 0; algorithms that save only logarithmic factors exist. The "3SUM conjecture" of fine-grained complexity says that no truly subquadratic algorithm exists, and many problems in computational geometry are shown to be hard by reducing 3Sum to them. In an interview, O(n²) with the duplicate rules is the expected answer.</p>
<p><b>k-Sum.</b> Fix k − 2 values with nested loops and walk the last two: O(n<sup>k − 1</sup>), so 4Sum (18) is O(n³). Meet in the middle sorts all pair sums and searches them with the same two pointers, O(n² log n) time at the price of O(n²) memory.</p>
<p><b>Counting pairs with an exact sum and duplicates.</b> When <code>a[left] + a[right]</code> equals the target and <code>a[left] == a[right]</code>, everything between them is that value too, so the m copies give m(m − 1)/2 pairs. Otherwise count the run of each value and multiply the two run lengths.</p>
<p><b>The staircase is a sorted-matrix search.</b> The pair table is a matrix sorted along rows and columns, and the walk from a corner searches any such matrix in O(rows + columns): Search a 2D Matrix II (240) is the same algorithm on a stored matrix.</p>
<p><b>Closest instead of equal.</b> For 3Sum Closest (16), the walk records the sum nearest to the target at every step. The elimination still holds: when the sum is below the target, every other partner of <code>left</code> gives a sum that is even lower, so further from the target on the same side.</p>`,
  interview: {
    answer: `<p>"Because the array is sorted, I'd use two pointers from the ends instead of a hash map, which also keeps the extra space at O(1). Left starts at 0 and right at n − 1, and I look at their sum. If it's too small, the left value can't be in any answer: even with the largest value still available it falls short, so I move left up. If it's too large, the right value is too big even with the smallest value left, so I move right down. If it matches, I return the pair. The invariant is that no pair with an index outside left to right adds up to the target, so if the pointers meet without a match, there is no pair. Every step drops one index, so it's at most n − 1 steps: O(n) time and O(1) space, plus O(n log n) if I had to sort first. I'd test the pair at the two ends, a pair in the middle, negative numbers, two equal values that make the target, and an input with no pair."</p>`,
    followups: [
      { q: "What if the array is not sorted and you must return the original indices?", a: "Sorting moves the indices, so either sort (value, index) pairs in O(n log n) and walk them, or use a hash map from value to index in one pass: O(n) expected time but O(n) extra space." },
      { q: "How does this become 3Sum?", a: "Sort, fix the first value, and run the pair walk for its negation on the suffix: O(n²). For distinct triples, skip a first value equal to the previous one, and after each match move both pointers past the copies of the values just used." }
    ]
  },
  recall: {
    line: "Sorted data and a pair question: start at both ends; too small, left++; too large, right--; each step rules out a whole row of pairs, so O(n).",
    cards: [
      { front: "Which statement cues point to opposite-end pointers?", back: "Sorted input (or sorting is allowed), a pair or triple with a target sum or the best pair under a score, and O(1) extra space." },
      { front: "Invariant of the pair-sum walk on a sorted array?", back: "No pair with an index outside [left, right] adds up to the target. Too small: left can go. Too large: right can go." },
      { front: "Container With Most Water: why may you drop the shorter line?", back: "Any other partner inside the range is closer, so narrower, and the water is still capped by the shorter line, so no such pair beats the area just measured." },
      { front: "Cost of the pair walk and of 3Sum?", back: "Pair walk: at most n − 1 steps, O(n) time and O(1) space (plus O(n log n) to sort). 3Sum: n walks after one sort, O(n²)." },
      { front: "Java trap in long sum = a[left] + a[right];?", back: "The int addition overflows before the widening. Write (long) a[left] + a[right]: cast one operand, not the result." }
    ]
  },
  references: [
    { title: "USACO Guide: Two Pointers", url: "https://usaco.guide/silver/two-pointers" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 8 (two pointers method)", url: "https://cses.fi/book/book.pdf" },
    { title: "Java SE 21 API: Arrays.sort(int[])", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#sort(int%5B%5D)" }
  ],
  quick: [
    { type: "single", q: "In a sorted array, a[left] + a[right] is larger than the target. Which statement justifies right--?",
      options: [
        { t: "a[right] plus any partner still in range is at least a[left] + a[right], so it is too large too", ok: true, why: "a[left] is the smallest value left, so every pair that uses right sums to at least the current sum." },
        { t: "a[right] is the largest value, so it is never part of an answer", ok: false, why: "The largest value can be part of the answer; it is ruled out only because its smallest possible pair is already too large." },
        { t: "Moving right makes the sum smaller, so it gets closer to the target", ok: false, why: "True but not a proof: getting closer does not show that no pair with right was skipped. The elimination argument does." }
      ] },
    { type: "short", q: "At most how many iterations does the opposite-end walk make on an array of n elements? (Write it in terms of n.)",
      answers: ["n - 1", "n-1", "n − 1"], why: "Each iteration moves one pointer one step inwards, so right − left falls by 1 per iteration, from n − 1 down to 0." },
    { type: "single", q: "Container With Most Water: height[left] = 7 and height[right] = 7. Which move is safe?",
      options: [
        { t: "Either one: with both lines equally tall, neither can do better with a closer partner", ok: true, why: "Any closer partner of either line narrows the container while the height stays capped at 7." },
        { t: "Only left++, because ties always move the left pointer", ok: false, why: "Both moves are safe on a tie; the code picks one (the course's version moves right)." },
        { t: "Neither: the pointers must both move at once", ok: false, why: "Moving both is also correct on a tie, but it is not required, and the single move keeps the template uniform." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The array is sorted (or sorting is allowed) and the question is about a pair or a triple with a target sum, or the pair closest to a target",
      "O(1) extra space is required, which rules out a hash set of values seen so far",
      "A pair's score depends on the distance between two positions and the smaller of their two values",
      "The largest or smallest answer always sits at one of the two ends (squares of a sorted array, palindrome checks)"
    ],
    not: [
      "Not when the input is unsorted and the answer needs the original positions: sorting moves them, so use a hash map (5.3)",
      "Not when the answer is a contiguous subarray with a property: that is a sliding window (6.4) or prefix sums (5.4)",
      "Not when the order of the elements matters to the answer, for example pairs i < j counted in the original order"
    ]
  },
  idea: "On sorted data, compare the two ends: one comparison proves that one of them cannot be part of any answer, so drop it and repeat until the pointers meet.",
  invariant: "// every pair with an index outside [left, right] has been ruled out (it is not the answer, or it is no better than best)",
  correctness: `<p><b>Pair sum, as a loop invariant.</b> Claim: no pair (i, j) with i &lt; left or j &gt; right adds up to the target. <i>Initialisation:</i> left = 0 and right = n − 1, so no index lies outside and the claim holds. <i>Maintenance:</i> suppose <code>a[left] + a[right] &lt; target</code>. For every j in (left, right], a[j] ≤ a[right], so a[left] + a[j] ≤ a[left] + a[right] &lt; target; pairs of left with j &gt; right are already ruled out by the invariant. So no pair that uses left works, and <code>left++</code> keeps the claim. The case of a sum above the target is symmetric: for every i in [left, right), a[i] + a[right] ≥ a[left] + a[right] &gt; target, so <code>right--</code> keeps the claim. <i>Termination:</i> each iteration returns or shrinks right − left by 1, so the loop ends; when left ≥ right every pair has an index outside, so a loop that ends without returning proves that no pair exists.</p>
<p><b>Container.</b> Claim: every pair with an index outside [left, right] has area at most best. After measuring (left, right), best ≥ area(left, right). If h[left] ≤ h[right], any pair (left, j) with left &lt; j &lt; right has width j − left &lt; right − left and height min(h[left], h[j]) ≤ h[left] = min(h[left], h[right]), so its area is below area(left, right) ≤ best. Dropping left keeps the claim, and on a tie the same argument works for either end. At termination every pair lies outside, so best is the maximum.</p>
<p><b>Distinct triples.</b> After sorting, equal values are neighbours. A first value equal to the previous one would run the same walk on a subset of the same suffix and find only triples already listed, so skipping it loses nothing. Inside a walk, once (x, y) is recorded, every remaining pair that uses another copy of x needs y again, so moving past the copies of both values loses only repeats.</p>`,
  cost: `<p><b>Pair walk.</b> Each iteration does one addition, one or two comparisons and one pointer move, and right − left falls by exactly 1 per iteration from n − 1, so there are at most n − 1 iterations: O(n) time and O(1) extra space (two <code>int</code> indices and a <code>long</code> sum). Array reads are O(1). If the input has to be sorted first, <code>Arrays.sort(int[])</code> adds O(n log n) time; it sorts in place, using only the recursion stack of its quicksort, O(log n).</p>
<p><b>3Sum.</b> One sort, O(n log n), then up to n walks of O(n) each: O(n²) time. Skipping duplicates moves pointers that would have moved anyway, so it does not change the bound. Each recorded triple costs an <code>ArrayList.add</code> (amortised O(1)) and three boxed <code>Integer</code>s in <code>List.of</code>; the output itself can hold O(n²) triples in the worst case, which then dominates the memory.</p>
<p><b>Counting pairs.</b> The same n − 1 steps, each adding <code>right − left</code> to a <code>long</code> counter (up to n(n − 1)/2, which passes the <code>int</code> range from n = 65 537 on).</p>`,
  template: {
    file: "practice/templates/m06-l1.java",
    varies: `<p>What varies between problems: the <b>comparison</b> (the sum against a target, or a score limited by the shorter side), the <b>move</b> and the sentence that justifies it, what you <b>record</b> (a pair, the best score so far, or <code>right − left</code> pairs at once), and whether you must <b>skip duplicates</b> to list distinct answers. For triples, wrap the pair walk in a loop over the first value.</p>`
  },
  trace: {
    widget: "array", engine: "container",
    input: { height: [3, 9, 4, 8, 2, 7, 3] },
    intro: `<p>Predict each step: the area of the current container, and which pointer moves. Before every move, say which containers the move rules out: all those that keep the shorter line with a closer partner. Watch what happens on the very first step, where the two end lines are equally tall.</p>`,
    second: { input: { height: [2, 4, 1, 5, 3] }, columns: ["left", "right", "area", "best"],
      intro: `<p>Now fill the table for a second input without the visualiser: one row after each measurement and one after each move. Then check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the pair-sum walk",
    code: "int left = 0, right = sorted.length - 1;\nwhile (left [[1]] right) {\n    long sum = [[2]];\n    if (sum == target) return new int[]{left, right};\n    if (sum < target) [[3]];\n    else [[4]];\n}\nreturn new int[]{-1, -1};",
    blanks: [
      { answer: "<", options: ["<", "<=", "!="], why: "A pair needs two different positions. With <= the last step pairs an element with itself; != also works for this loop but hides the meaning." },
      { answer: "(long) sorted[left] + sorted[right]", options: ["(long) sorted[left] + sorted[right]", "(long) (sorted[left] + sorted[right])", "sorted[left] + sorted[right]"], why: "The cast must come before the addition. Casting the parenthesised sum widens a result that has already overflowed as an int." },
      { answer: "left++", options: ["left++", "right--", "left++; right--"], why: "The sum is too small, so sorted[left] is hopeless even with the largest partner left. Moving right would make the sum smaller still." },
      { answer: "right--", options: ["right--", "left++", "right++"], why: "The sum is too large, so sorted[right] is hopeless even with the smallest partner left." }
    ]
  },
  ladder: {
    warmup: ["P0977"],
    core: ["P0167", "P0011", "P0015"],
    stretch: ["P0016", "P0611", "P0018"],
    disguised: ["P0881"],
    deeper: [
      { title: "CSES 1640 Sum of Two Values", url: "https://cses.fi/problemset/task/1640" },
      { title: "CSES 1641 Sum of Three Values", url: "https://cses.fi/problemset/task/1641" },
      { title: "CSES 1090 Ferris Wheel", url: "https://cses.fi/problemset/task/1090" }
    ]
  },
  bugs: [{ ref: "P0167#w2" }, { ref: "P0011#w1" }, { ref: "P0011#w2" }],
  whatIf: [
    { q: "What if the array is not sorted and the answer must be the original indices (LeetCode 1)?", a: "Sorting costs O(n log n) and moves the indices. Either sort (value, index) pairs and walk them, or use a hash map from value to index with query-before-insert: O(n) expected time, O(n) space." },
    { q: "What if you must count every index pair with the exact sum, and values repeat?", a: "On a match, look at the runs: if a[left] == a[right], all m values in between are equal and give m(m − 1)/2 pairs; otherwise multiply the length of the run of a[left] by the run of a[right], then move past both runs." },
    { q: "What if the values arrive as a stream that you cannot store or sort?", a: "Opposite ends need random access to both ends of sorted data. For a stream, keep a hash set of the values seen so far and look up target − x for each new x: O(1) expected per value, memory O(distinct values)." },
    { q: "What if you want the pair whose sum is closest to the target?", a: "Run the same walk and keep the sum with the smallest |sum − target|. The elimination still holds, because when the sum is below the target every other partner of left gives an even lower sum." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>Opposite-end pointers or a hash map?</b> Both find a pair with a target sum. Look at the input and the space limit. Sorted input, or sorting allowed because only values are returned, plus O(1) extra space: two pointers. Unsorted input whose original positions must be returned, or a stream: a hash map of seen values with query-before-insert (5.3), O(n) expected time and O(n) space. Two Sum (1) is the map; Two Sum II (167) is the pointers.</p>`
  }
};
