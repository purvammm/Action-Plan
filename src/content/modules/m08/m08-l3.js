// Lesson 8.3 · Rotated and unimodal arrays. Outputs below come from Java 21 runs of the files in
// practice/examples/m08-l3/.
const BOARD = [63, 71, 84, 97, 105, 112, 0, 9, 17, 26, 34, 48, 55];
const S = 47;
const board = y => BOARD.map((v, i) => `<rect class="${i === 6 ? "c-hl" : i < 6 ? "c-box" : "c-alt"}" x="${12 + i * S}" y="${y}" width="43" height="36" rx="6"/><text class="t" x="${33 + i * S}" y="${y + 23}" text-anchor="middle">${v}</text><text class="t-s" x="${33 + i * S}" y="${y + 52}" text-anchor="middle">${i}</text>`).join("");
const preds = y => BOARD.map((v, i) => `<text class="t t-b" x="${33 + i * S}" y="${y}" text-anchor="middle">${v <= 55 ? "T" : "F"}</text>`).join("");
const dup = (x0, y, vals, zero) => vals.map((v, i) => `<rect class="${i === zero ? "c-hl" : [0, 3, 6].includes(i) ? "c-alt" : "c-box"}" x="${x0 + i * 40}" y="${y}" width="36" height="32" rx="6"/><text class="t" x="${x0 + 18 + i * 40}" y="${y + 21}" text-anchor="middle">${v}</text>`).join("");

export default {
  id: "m08-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m08-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A rotated sorted array is a sorted list that was cut once and had its two pieces swapped, like a timetable that starts in the middle of the day. It is not sorted, but one comparison with its last value still tells you which piece any position belongs to, so binary search still works. The same idea finds a peak in a list that rises and then falls. Repeated values are the exception: when many values are equal, a comparison can tell you nothing, and the search slows down to a scan.</p>`,
  analogy: {
    text: `<p>A ring railway line printed as one strip, starting from wherever the train is now. The kilometre posts climb, drop to 0 at the depot, and climb again. For any station on the strip you can say at once whether it comes before or after the depot: it comes before exactly when its post is larger than the post of the last station on the strip.</p>`,
    limit: `<p>The trick needs posts that differ. If many stations shared the same post, comparing with the last one could not tell you which side of the depot you were on, and you would have to walk the strip.</p>`
  },
  how: `<p><b>The shape.</b> The board in the worked example lists a 120 km ring line from the train's current station: [63, 71, 84, 97, 105, 112, 0, 9, 17, 26, 34, 48, 55]. It is two sorted runs, 63 to 112 and 0 to 55. With distinct values, every value of the first run is larger than every value of the second, and so larger than the last value of the array.</p>
<p><b>The monotone question.</b> Ask at each index "is <code>nums[i] &lt;= nums[n - 1]</code>?". It is false on the first run and true on the second (the diagram), so its first true index is where the second run starts, the smallest value: the depot, and the answer to LeetCode 153. Run the 8.1 template on [0, n − 1); index n − 1 always answers true, so it can serve as hi. Compare with the <i>last</i> value, not the first: on an array that was not rotated at all, "smaller than nums[0]" is never true, so a search for its first true index ends at the last index and calls that the minimum (P0033#w1). With the last value, an unrotated array answers true everywhere and the minimum is index 0, as <code>RingLine.java</code> shows.</p>
<p><b>Searching for a target in two steps.</b> Find start, the index of the minimum. A target at most the last value can only be in the second run, [start, n); a larger one only in the first, [0, start). Run the ordinary lower bound inside that one sorted range and check the value it lands on. This is two O(log n) searches, each with the one template, and it is how this course's reference solution to LeetCode 33 works.</p>
<p><b>Searching in one pass.</b> The version most people know keeps a closed range [lo, hi] and uses this fact: for any mid, at least one of the halves nums[lo..mid] and nums[mid..hi] contains no drop and is sorted. If <code>nums[lo] &lt;= nums[mid]</code> the left half is sorted, and the target is there exactly when <code>nums[lo] &lt;= target &lt; nums[mid]</code>; otherwise the right half is sorted, and the target is there exactly when <code>nums[mid] &lt; target &lt;= nums[hi]</code>. Keep the half that can hold the target. The <code>&lt;=</code> in the first test matters when lo == mid: a one-element left half is sorted, and a strict <code>&lt;</code> sends the search to the wrong half on [3, 1] with target 1 (P0033#w2). The visualiser below runs this version; <code>RingLine.java</code> checks that both versions agree.</p>
<p><b>Peaks.</b> LeetCode 162 asks for any index whose value is larger than its neighbours, where the values outside the array count as −∞ and neighbours always differ. The array is not sorted at all, yet binary search works, because each comparison of nums[mid] with nums[mid + 1] proves that one side holds a peak. If nums[mid] &lt; nums[mid + 1], the values climb from mid; since they must come down to −∞ after the end, some index right of mid is a peak, so <code>lo = mid + 1</code>. Otherwise mid itself or something left of it is a peak, so <code>hi = mid</code>. The invariant is "[lo, hi] contains a peak", not "a predicate is false and then true". Keep <code>hi = n - 1</code>, so that mid &lt; hi and <code>nums[mid + 1]</code> exists; with <code>hi = n</code> the search reads past the end on a rising array (<code>PeakBounds.java</code>). On a <i>unimodal</i> array, one that strictly rises and then strictly falls, such as the passenger load along one run in the worked example, "is <code>nums[i] &gt; nums[i + 1]</code>?" is false and then true, and the peak is unique. On a bumpy array the search returns some peak: 3 for [1, 3, 2, 5, 4], although index 1 is a peak too.</p>
<p><b>Why duplicates break O(log n).</b> With repeated values the comparison with the last value can tie, and a tie says nothing: in [1, 1, 1, 1, 0, 1, 1] and [1, 0, 1, 1, 1, 1, 1] the values at lo = 0, mid = 3 and hi = 6 are all 1, but the 0 is on opposite sides (the second diagram). The safe move on a tie (LeetCode 154 and 81) is <code>hi--</code>: if nums[hi] is a minimum, nums[mid] has the same value and stays in the range. It is correct but can remove only one index per step. <code>DuplicatesCost.java</code> measures it: 20 probes for a million distinct values, but 999 998 probes for a million values that are all 1 except a 0 at index 1, and 999 probes for n = 1 000 with the 0 at index 0. No algorithm can do better in the worst case: if all values are 1 except one 0, every rotation of [0, 1, …, 1] is a valid input, and a probe that reads a 1 rules out only its own index, so finding the 0 can take n − 1 probes.</p>`,
  diagrams: [
    {
      id: "rotated-pred", title: "One comparison with the last value splits a rotated array",
      alt: "The ring-line board at indices 0 to 12: 63, 71, 84, 97, 105, 112, 0, 9, 17, 26, 34, 48, 55. The first run, 63 to 112, is plain; the second run, 0 to 55, is shaded, and index 6, the 0 of the depot, is highlighted. Under each cell the answer to 'is nums[i] at most 55, the last value?': F for indices 0 to 5 and T for indices 6 to 12. The first T is the smallest value.",
      svg: `<svg viewBox="0 0 640 198" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="12" y="20">first run: every value &gt; 55</text>
<text class="t-s" x="300" y="20">second run: every value at most 55</text>
<g>${board(30)}</g>
<text class="t-s" x="12" y="118">is nums[i] at most nums[12] = 55?</text>
<g>${preds(142)}</g>
<text class="t t-b" x="320" y="182" text-anchor="middle">The first T, index 6, is the minimum: the depot at km 0.</text>
</svg>`
    },
    {
      id: "duplicates", title: "With duplicates, lo, mid and hi can look the same on both sides of the drop",
      alt: "Two arrays of seven values. The first is 1, 1, 1, 1, 0, 1, 1 with the 0 at index 4; the second is 1, 0, 1, 1, 1, 1, 1 with the 0 at index 1. In both, the cells at lo = 0, mid = 3 and hi = 6 are marked and all hold 1, so the three values the search can see are identical while the 0 lies right of mid in the first array and left of mid in the second.",
      svg: `<svg viewBox="0 0 600 196" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="40" y="22" text-anchor="middle">lo</text><text class="t-s" x="160" y="22" text-anchor="middle">mid</text><text class="t-s" x="280" y="22" text-anchor="middle">hi</text>
<g>${dup(22, 30, [1, 1, 1, 1, 0, 1, 1], 4)}</g>
<text class="t-s" x="320" y="51">the 0 is right of mid</text>
<g>${dup(22, 90, [1, 0, 1, 1, 1, 1, 1], 1)}</g>
<text class="t-s" x="320" y="111">the 0 is left of mid</text>
<text class="t t-b" x="22" y="160">nums[lo] = nums[mid] = nums[hi] = 1 in both:</text>
<text class="t t-b" x="22" y="182">no comparison can say which half to drop, so hi-- is all that is safe.</text>
</svg>`
    }
  ],
  example: {
    title: "A ring line's departure board, a load peak, and what duplicates cost",
    tabs: [
      { label: "RingLine.java", file: "practice/examples/m08-l3/RingLine.java",
        output: "board = [63, 71, 84, 97, 105, 112, 0, 9, 17, 26, 34, 48, 55]\ndepot (km 0) at index 6\nkm 17: two-step 8, one-pass 8\nkm 97: two-step 3, one-pass 3\nkm 55: two-step 12, one-pass 12\nkm 63: two-step 0, one-pass 0\nkm 50: two-step -1, one-pass -1\nnot rotated [0, 9, 17, 26, 34]: depot at index 0, km 26 at 3\nload = [120, 340, 510, 760, 905, 880, 610, 300, 90]: busiest segment 4\nbumpy = [1, 3, 2, 5, 4]: a peak at 3 (index 1 is a peak too)\n" },
      { label: "DuplicatesCost.java", file: "practice/examples/m08-l3/DuplicatesCost.java",
        output: "distinct values, n = 1,000,000: minimum at index 600000 after 20 probes\nones with a 0 at index 1: minimum 0 after 999998 probes\nones with a 0 at index 500000: minimum 0 after 500017 probes\nones with a 0 at index 999998: minimum 0 after 20 probes\nn = 1000, every position of the 0: worst case 999 probes (0 at index 0)\n" }
    ],
    note: `<p>Run them with <code>java --source 21 RingLine.java</code> and <code>java --source 21 DuplicatesCost.java</code>. <code>RingLine</code> searches five km posts with both versions: the first and last stations of the board (63 and 55) and a missing post (50) are the cases that break careless comparisons. <code>DuplicatesCost</code> runs the minimum search with the <code>hi--</code> rule: with distinct values it needs 20 probes, with nearly all values equal it needs up to n − 1, depending on where the single 0 hides.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The minimum search (first index with <code>nums[i] &lt;= nums[n - 1]</code>) runs on <code>[15, 18, 22, 3, 6, 9, 12]</code>. Which index does it return?</p>`,
      answer: "3", accept: ["3", "index 3"],
      explain: `<p>last = 12. (0, 6): mid = 3, 3 ≤ 12, so hi = 3. (0, 3): mid = 1, 18 &gt; 12, so lo = 2. (2, 3): mid = 2, 22 &gt; 12, so lo = 3. lo = hi = 3, the value 3. <code>DepotPredict.java</code> prints <code>minIndex = 3 after probing indices 3, 1, 2</code>.</p>` },
    { type: "choose", q: `<p>Why does the minimum search compare <code>nums[mid]</code> with the last value rather than with <code>nums[0]</code>?</p>`,
      options: [
        { t: "On an array that was not rotated, \"smaller than nums[0]\" is never true, so the search has no boundary to find and ends at the wrong index", ok: true, why: "Every value of a sorted array is at least nums[0]. With the last value, a sorted array answers true everywhere and the minimum comes out as index 0. P0033#w1 fails on [1, 3] for this reason." },
        { t: "Comparing with nums[0] is slower, because index 0 is read on every probe", ok: false, why: "Both are one array read per probe; the problem is correctness, not speed." },
        { t: "It does not matter; both comparisons give the same answer on every rotated array", ok: false, why: "They agree when the array really is rotated, but a rotation by zero places is allowed, and there the nums[0] version fails." }
      ] },
    { type: "fixbug", q: `<p>This peak finder throws <code>ArrayIndexOutOfBoundsException</code> on <code>[10, 20, 30]</code>. Fix the line marked under test.</p>`,
      code: "static int peak(int[] nums) {\n    int lo = 0, hi = nums.length;              // the line under test\n    while (lo < hi) {\n        int mid = lo + (hi - lo) / 2;\n        if (nums[mid] > nums[mid + 1]) hi = mid;\n        else lo = mid + 1;\n    }\n    return lo;\n}",
      answer: "int lo = 0, hi = nums.length - 1;",
      accept: ["int lo = 0, hi = nums.length - 1;", "int lo = 0, hi = nums.length - 1", "hi = nums.length - 1", "hi = nums.length - 1;"],
      explain: `<p>The loop reads <code>nums[mid + 1]</code>, which is safe only when mid &lt; n − 1. With hi = n − 1 the template keeps mid &lt; hi ≤ n − 1. With hi = n, a rising array drives lo to 2, mid becomes 2, and <code>nums[3]</code> does not exist. <code>PeakBounds.java</code> prints <code>fixed: 2</code> and <code>buggy: Index 3 out of bounds for length 3</code>. The last index can be the peak, so it stays a candidate without ever being mid.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m08-l3/DepotPredict.java", run: true, output: "minIndex = 3 after probing indices 3, 1, 2\n" },
    { file: "practice/examples/m08-l3/PeakBounds.java", run: true, output: "fixed: 2\nbuggy: Index 3 out of bounds for length 3\n" }
  ],
  mistakes: [
    { mistake: `<p>Comparing <code>nums[mid]</code> with <code>nums[0]</code> to decide which run mid is in.</p>`, fix: `<p>An unrotated array is a legal input, and "smaller than nums[0]" is false on all of it (P0033#w1). Compare with the last value: <code>nums[mid] &lt;= nums[n - 1]</code> is false on the first run and true on the second, even when the first run is empty.</p>` },
    { mistake: `<p>Writing <code>nums[lo] &lt; nums[mid]</code> in the one-pass search.</p>`, fix: `<p>When lo == mid the left half is one element, which is sorted, but the strict test calls it unsorted and checks the target against the wrong range: [3, 1] with target 1 fails (P0033#w2). Use <code>&lt;=</code>, then test the target against the sorted half's range.</p>` },
    { mistake: `<p>Sending a target equal to the last value into the first run (<code>target &lt; last</code>).</p>`, fix: `<p>The last value belongs to the second run, [start, n). The test is <code>target &lt;= last</code>; on [1] with target 1 the strict version searches an empty range (P0033#w3).</p>` },
    { mistake: `<p>Starting a peak search with <code>hi = n</code>, or comparing nums[mid] with nums[mid − 1] and nums[mid + 1] in a closed loop without bounds checks.</p>`, fix: `<p>Compare mid only with mid + 1 and start with <code>hi = n - 1</code>: then mid &lt; hi guarantees that mid + 1 exists, and the last index stays a candidate.</p>` },
    { mistake: `<p>Promising O(log n) for a rotated array that may contain duplicates (LeetCode 81 and 154).</p>`, fix: `<p>A tie at lo, mid and hi rules nothing out, so the best safe step removes one index, and an array of ones with a single 0 takes n − 1 probes. Say "O(log n) on distinct values, O(n) in the worst case with duplicates", and explain the adversary argument if asked.</p>` }
  ],
  production: `<p>A rotated sorted array is what a <i>ring buffer</i> looks like: a fixed-size log that overwrites its oldest record keeps records in time order, but starting from wherever the write position happens to be. Finding the oldest record after a restart, without a stored head pointer, is the minimum search of this lesson; the same shape appears with counters that wrap around, which is why protocols such as TCP compare sequence numbers with wrap-around arithmetic rather than a plain <code>&lt;</code>. Unimodal search appears in tuning: if throughput rises and then falls as a batch size grows, comparing f(x) with f(x + 1) finds the best size in O(log range) measurements instead of trying every size, provided the curve really has one peak; noisy measurements can create false peaks, so production tuners repeat measurements or search on smoothed data. In Rail Saathi, the ring-line board and "the busiest segment of today's run" (the load profile in <code>RingLine.java</code>) are the worked example.</p>`,
  deeper: `<p><b>The rotation count.</b> If a sorted array was rotated right by k places, the minimum sits at index k, so the minimum search also answers "how many times was it rotated?".</p>
<p><b>A mountain array (LeetCode 1095).</b> When the array strictly rises and then strictly falls, find the peak with the comparison of nums[mid] and nums[mid + 1], then run an ascending lower bound on the left part and a descending one on the right part: three O(log n) searches.</p>
<p><b>Ternary search or the slope.</b> For a unimodal function over integers, comparing f(m) with f(m + 1) halves the range per step: it is binary search on the sign of the slope. Ternary search compares f(m₁) and f(m₂) at one and two thirds and keeps two thirds of the range per step; it is mostly useful for real-valued functions, with a fixed number of iterations (lesson 8.5). AtCoder ABC 279 D minimises a convex function this way.</p>
<p><b>Peaks in two dimensions (LeetCode 1901).</b> Binary search on columns: take the maximum of the middle column; if its right neighbour is larger, a peak lies in the right half, otherwise in the left. That is O(m log n) for m rows and n columns.</p>
<p><b>The lower bound with duplicates, precisely.</b> In the adversary argument the algorithm learns nothing from reading a 1 except that the 0 is not there, so after k probes at least n − k positions remain possible. Any deterministic algorithm therefore needs n − 1 probes on some input, and a randomised one still needs about n/2 on average.</p>`,
  interview: {
    answer: `<p>"The array was sorted and then rotated, so it's two sorted runs, and with distinct values every element of the first run is bigger than the last element of the array. So I ask a monotone question: is nums[i] at most nums[n − 1]? It's false on the first run and true on the second, and the standard first-true binary search, with hi starting at n − 1, finds where the second run starts, which is the minimum. Comparing with the last value rather than the first also handles an array that wasn't rotated. Then I know the target can only be in one run: if it's at most the last value, it's in the second run, otherwise in the first, and I do an ordinary lower bound in that range and check the value. Two O(log n) searches, O(1) space. If duplicates were allowed, a tie between nums[mid] and nums[hi] tells me nothing, so I'd shrink hi by one, which is still correct but O(n) in the worst case, and no algorithm can beat that on all-equal arrays with one different value. I'd test an unrotated array, one element, the target at both ends of each run, and a missing target."</p>`,
    followups: [
      { q: "Why can't duplicates be handled in O(log n)?", a: "Take an array of ones with a single zero. Every rotation is valid, and a probe that reads a one only tells me the zero isn't at that index. So an adversary can always place the zero at a position I haven't probed, and in the worst case I need n − 1 probes. With hi-- on ties my search matches that bound." },
      { q: "Find Peak Element isn't sorted at all. Why does binary search work there?", a: "Because the invariant is that the range contains a peak, not that it's sorted. If nums[mid] < nums[mid + 1], the values rise from mid and must fall to minus infinity after the end, so a peak exists right of mid; otherwise one exists at mid or to its left. Each probe keeps a half that still contains a peak, so it's O(log n)." }
    ]
  },
  recall: {
    line: "Rotated, distinct: first i with nums[i] <= nums[n − 1] is the minimum; then lower bound in the one run that can hold the target. Peak: nums[mid] > nums[mid + 1] → hi = mid, else lo = mid + 1, hi starts at n − 1. Duplicates: hi-- on ties, O(n) worst case.",
    cards: [
      { front: "Which cues point to a rotated-array or unimodal binary search?", back: "\"Sorted, then rotated at an unknown index\", a list in circular order starting anywhere, the minimum or rotation count, or a peak of values that rise and then fall, with O(log n) required." },
      { front: "What is the invariant of the minimum search in a rotated array of distinct values?", back: "nums[i] > nums[n − 1] for every i < lo, and nums[i] <= nums[n − 1] for every i >= hi; hi starts at n − 1, and the first true index is the minimum." },
      { front: "What is the invariant of Find Peak Element, and which bound must hi start at?", back: "[lo, hi] always contains a peak. hi starts at n − 1, so that mid < hi and nums[mid + 1] exists." },
      { front: "What does a rotated-array search cost when duplicates are allowed?", back: "O(n) in the worst case: a tie between nums[mid] and nums[hi] allows only hi--. Ones with a single 0 at index 1 took 999 998 probes for n = 10⁶, against 20 with distinct values." },
      { front: "Java bug: why does the peak finder with hi = nums.length crash on [10, 20, 30]?", back: "lo reaches 2, mid becomes 2 and nums[mid + 1] = nums[3] is out of bounds. Start with hi = nums.length − 1." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Ternary search (unimodal functions)", url: "https://cp-algorithms.com/num_methods/ternary_search.html" },
    { title: "USACO Guide: Binary search", url: "https://usaco.guide/silver/binary-search" }
  ],
  quick: [
    { type: "short", q: "The minimum search runs on [9, 12, 15, 2, 5, 7]. Which index does it return?",
      answers: ["3", "index 3"], why: "Values above the last value 7 are 9, 12 and 15 (indices 0 to 2); from index 3 on every value is at most 7, so the first true index is 3, the value 2." },
    { type: "single", q: "Find Peak Element: nums[mid] = 4 and nums[mid + 1] = 9. What does the search do?",
      options: [
        { t: "lo = mid + 1: the values rise after mid, so a peak exists to the right", ok: true, why: "From mid + 1 the values must eventually fall to minus infinity past the end, so some index right of mid is a peak." },
        { t: "hi = mid: mid could be the peak", ok: false, why: "mid has a larger neighbour, so it is not a peak." },
        { t: "Nothing can be decided without looking at nums[mid − 1]", ok: false, why: "One comparison with the right neighbour is enough to keep a half that contains a peak." }
      ] },
    { type: "single", q: "Why can no algorithm find the minimum of a rotated array with duplicates in O(log n) in the worst case?",
      options: [
        { t: "With all values 1 except one 0, each probe that reads 1 rules out only its own index", ok: true, why: "Every rotation of [0, 1, ..., 1] is valid, so the 0 can be anywhere unprobed: n − 1 probes may be needed." },
        { t: "Because Java's int comparisons are slower on equal values", ok: false, why: "Comparisons cost the same; the problem is the information a tie gives, which is none." },
        { t: "It can: compare nums[lo], nums[mid] and nums[hi] and drop the half with more ones", ok: false, why: "On a tie all three are 1, and the 0 can be on either side, as the two arrays in the diagram show." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Sorted in ascending order and then rotated at an unknown pivot\", or a list in circular order that starts at an arbitrary point",
      "The minimum, the rotation count, or the position of a target in such an array, in O(log n)",
      "A peak, or the maximum of values that rise and then fall (a mountain, a load profile), in O(log n)",
      "Distinct values are guaranteed, which is what makes one comparison decisive"
    ],
    not: [
      "Not with duplicates when O(log n) is promised: the worst case is O(n), so say so and use hi-- on ties",
      "Not for the global maximum of a bumpy array with several peaks: binary search finds a peak, not the highest one; scan in O(n)",
      "Not for an array with several breaks: no single comparison classifies an index; sort a copy or scan"
    ]
  },
  idea: "Find a question that one comparison answers at any index (is it in the second run? does the slope go down here?), so that every probe still rules out half of the range even though the array is not sorted.",
  invariant: "// nums[i] > nums[n - 1] for every i < lo, and nums[i] <= nums[n - 1] for every i >= hi: the minimum sits at the boundary",
  correctness: `<p><b>Why the question is monotone.</b> A rotation of a sorted array of distinct values is nums = A + B, where A and B are sorted and every value of A is larger than every value of B (A was the larger end of the sorted array). The last element belongs to B (or to A when B is empty, that is, no rotation). So for i in A, nums[i] &gt; nums[n − 1], and for i in B, nums[i] ≤ nums[n − 1]: false and then true.</p>
<p><b>The minimum search</b> is the 8.1 template on this question over [0, n − 1), with index n − 1 as the known true end, so its proof applies: it returns the first index of B, the smallest value (0 when there is no rotation). <b>The search for a target:</b> if target ≤ nums[n − 1], it cannot be in A, whose values all exceed nums[n − 1], so it can only be in B = nums[start..n); otherwise it can only be in A = nums[0..start). Both ranges are sorted, so the lower bound with a final equality check decides it.</p>
<p><b>The one-pass search.</b> Invariant: if the target is present, it lies in nums[lo..hi]. Since the range contains at most one drop, either nums[lo..mid] or nums[mid..hi] has none and is sorted, and <code>nums[lo] &lt;= nums[mid]</code> identifies the left one (with lo == mid it is a single element). In a sorted half the target can only lie in the value range of that half, so testing that range decides which half to keep; the other half, which may contain the drop, holds the target exactly in the other case. Each branch excludes mid, so the range shrinks to empty.</p>
<p><b>Peaks.</b> Use a slightly stronger invariant: nums[lo − 1] &lt; nums[lo] and nums[hi] &gt; nums[hi + 1], with nums[−1] = nums[n] = −∞. It implies that [lo, hi] contains a peak, because the largest value inside the range beats its neighbours inside the range and, at the two edges, beats the outside neighbours too. <i>Initialisation:</i> lo = 0 and hi = n − 1, and both outside values are −∞. <i>Maintenance:</i> if nums[mid] &lt; nums[mid + 1], the new lo = mid + 1 has nums[lo − 1] = nums[mid] &lt; nums[lo]; if nums[mid] &gt; nums[mid + 1], the new hi = mid has nums[hi] &gt; nums[hi + 1]. <i>Termination:</i> mid &lt; hi, so both branches shrink the range, which ends as one index whose two neighbours are smaller: a peak.</p>
<p><b>Duplicates.</b> The <code>hi--</code> rule is safe: on a tie nums[mid] = nums[hi] with mid &lt; hi, so if nums[hi] holds the minimum value, nums[mid] holds it too and stays. The O(n) lower bound is the adversary argument in "How it works".</p>`,
  cost: `<p><b>Distinct values.</b> The minimum search makes at most ⌊log₂ n⌋ + 1 probes, 20 for n = 10⁶ (measured in <code>DuplicatesCost.java</code>); the two-step search adds one lower bound, so at most about 2 log₂ n probes, O(log n) time and O(1) space. The one-pass search makes at most ⌊log₂ n⌋ + 1 iterations with up to three comparisons each. LeetCode 33 allows n ≤ 5 000: about 13 probes per search.</p>
<p><b>Peaks.</b> O(log n) probes, each comparing two neighbours, O(1) space.</p>
<p><b>Duplicates.</b> Each tie removes one index, so the worst case is n − 1 probes, O(n), as in the measured 999 998 probes for n = 10⁶; inputs with few ties stay close to O(log n). A plain scan for the minimum is also O(n) with simpler code, which is a fair answer when duplicates are allowed.</p>
<p><b>Java.</b> Everything is <code>int[]</code> reads, O(1) each. Avoid copying the runs into new arrays (<code>Arrays.copyOfRange</code> is O(n)); search inside [from, to) of the original array instead.</p>`,
  template: {
    file: "practice/templates/m08-l3.java",
    varies: `<p>What varies is the <b>question</b> that one comparison answers: <code>nums[i] &lt;= nums[n - 1]</code> for the run an index belongs to, <code>nums[i] &gt; nums[i + 1]</code> for the side of a peak, and on a mountain array the same peak test followed by an ascending and a descending search. Then decide <b>which range to search next</b> (the run that can hold the target), and what to do on a <b>tie</b> when duplicates are allowed (<code>hi--</code>, and say that the worst case is O(n)).</p>`
  },
  trace: {
    widget: "binary-search", engine: "rotated",
    input: { nums: [80, 93, 0, 12, 25, 31, 47, 58, 66], target: 12 },
    intro: `<p>A shorter ring line with nine stations at km 0, 12, 25, 31, 47, 58, 66, 80 and 93, listed from the station at km 80; find km 12 with the one-pass search. At each step predict mid, then which half is sorted, then whether 12 lies inside that sorted half. The third step has lo == mid: predict how <code>nums[lo] &lt;= nums[mid]</code> treats a one-element half.</p>`,
    second: { input: { nums: [31, 47, 58, 66, 80, 93, 0, 12, 25], target: 5 }, columns: ["lo", "hi", "mid", "nums[mid]"],
      intro: `<p>Now the same line listed from km 31, searching for km 5, which does not exist, without the visualiser. Fill one row each time the loop picks mid, and for each row say which half was sorted and which bound moved. Check that the loop ends with lo &gt; hi.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the two-step rotated search",
    code: "int n = nums.length, last = nums[n - 1];\nint lo = 0, hi = n - 1;\nwhile (lo < hi) {                          // the first index of the second run\n    int mid = lo + (hi - lo) / 2;\n    if (nums[mid] [[1]] [[2]]) hi = mid;\n    else lo = mid + 1;\n}\nint start = lo;                            // the index of the smallest value\nboolean inSecondRun = target [[3]] last;\nint from = inSecondRun ? start : 0, to = inSecondRun ? n : start;\n// then the ordinary lower bound on [from, to), and a check that it holds target",
    blanks: [
      { answer: "<=", options: ["<=", "<", ">="], why: "Values of the second run are at most the last value, including the last value itself. With < the last index answers false, so the question is no longer false-then-true; >= flips the two runs." },
      { answer: "last", options: ["last", "nums[0]", "nums[lo]"], why: "The last value separates the runs even when the array is not rotated. nums[0] fails on an unrotated array (P0033#w1), and nums[lo] changes as lo moves, so the question would change during the search." },
      { answer: "<=", options: ["<=", "<", ">"], why: "A target equal to the last value is in the second run. The strict version searches the wrong range for it, which fails on [1] with target 1 (P0033#w3); > sends every target to the wrong run." }
    ]
  },
  ladder: {
    warmup: ["P0153"],
    core: ["P0033", "P0162"],
    stretch: ["P0081"],
    disguised: ["P0540"],
    deeper: [
      { title: "AtCoder ABC 279 D Freefall (minimise a unimodal function)", url: "https://atcoder.jp/contests/abc279/tasks/abc279_d" }
    ]
  },
  bugs: [{ ref: "P0033#w1" }, { ref: "P0033#w2" }, { ref: "P0033#w3" }],
  whatIf: [
    { q: "What if values may repeat (LeetCode 81 and 154)?", a: "A tie between nums[mid] and nums[hi] (or the last value) says nothing about the side of the drop. Shrink hi by one on a tie: still correct, but O(n) in the worst case, and the adversary argument shows no algorithm does better on all-equal arrays with one different value." },
    { q: "What if neighbours in a peak search can be equal?", a: "On a plateau such as [1, 2, 2, 2, 1], nums[mid] == nums[mid + 1] gives no direction, and a strict peak may not exist at all. The guarantee of LeetCode 162 (neighbours differ) is what makes O(log n) possible; without it, scan." },
    { q: "What if you must find the target in a mountain array (rises, then falls)?", a: "Find the peak with the nums[mid] vs nums[mid + 1] test, then search the rising part with an ascending lower bound and the falling part with a descending one: three O(log n) searches (LeetCode 1095)." },
    { q: "What if the array was rotated several times?", a: "A rotation of a rotation is still one rotation of the sorted array, so the shape is still two runs and nothing changes. Only an array that was cut and reordered in some other way loses the structure." }
  ],
  contrast: {
    pattern: "sorting",
    text: `<p><b>Rotated sorted array, or just unsorted?</b> If the statement promises that the data was sorted and then rotated once, with distinct values, one comparison with the last value classifies any index, so O(log n) is possible without touching most of the array. If the data is only "nearly sorted", has several breaks, or may repeat values heavily, no comparison is decisive: for one query scan in O(n); for many queries sort a copy once in O(n log n) and binary search it. The cue is the promise of exactly one cut.</p>`
  }
};
