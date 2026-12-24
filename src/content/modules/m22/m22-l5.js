// Lesson 22.5 · Longest increasing subsequence. Outputs were recorded with Java 21.0.13 from the
// files in practice/examples/m22-l5/.
const ARR = [9, 4, 7, 3, 8, 12, 10, 11, 5];
const DPV = [1, 1, 2, 1, 3, 4, 4, 5, 2];
const PATH = [1, 2, 4, 6, 7];
const ax = i => 80 + i * 58;
const hop = (a, b, y) => `<path class="ar" d="M ${ax(a) + 25} ${y} Q ${(ax(a) + ax(b)) / 2 + 25} ${y - 14 - 9 * (b - a)} ${ax(b) + 20} ${y - 1}"/>`;
const BEFORE = [3, 7, 8, 10, 11], AFTER = [3, 5, 8, 10, 11];
const tx = k => 150 + k * 66;

export default {
  id: "m22-l5",
  minutes: 60,
  label: "Core",
  prereqs: ["m22-l1", "m08-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A subsequence keeps the order of a list but may skip elements. To find the longest one that strictly increases, ask for every position how long the best increasing subsequence <i>ending there</i> can be: it extends the best one that ends at an earlier, smaller element. That takes O(n²). A faster method keeps, for every possible length, the smallest value that can end a subsequence of that length. That list is always sorted, so each new element finds its place with a binary search, and the whole method takes O(n log n).</p>`,
  analogy: {
    text: `<p>A yard master parks arriving coaches on sidings, left to right. Each coach goes onto the leftmost siding whose last coach has a number at least as large as its own, or onto a new siding at the right end if there is none. The numbers at the ends of the sidings always increase from left to right, and the number of sidings in use is exactly the length of the longest increasing run of coach numbers in arrival order (patience sorting).</p>`,
    limit: `<p>The sidings give the length, not the subsequence: the last coaches on the sidings at the end are generally not one increasing subsequence in arrival order, so finding the coaches themselves needs extra bookkeeping.</p>`
  },
  how: `<p><b>The quadratic DP: a state that ends here.</b> A prefix state such as "the LIS of the first i elements" cannot be extended, because the transition must know the last value to check that the next one is larger. So the state carries the last element: <code>dp[i]</code> = the length of the longest strictly increasing subsequence that <i>ends exactly at index</i> i. Transition: the element before <code>nums[i]</code> is some <code>nums[j]</code> with j &lt; i and <code>nums[j] &lt; nums[i]</code>, so <code>dp[i] = 1 + max dp[j]</code> over those j, or 1 if there is none. Base cases: none beyond that 1. Order: i increasing. Answer: the maximum over all i, not <code>dp[n − 1]</code>, because the longest subsequence can end anywhere (P0300#w3). To report it, store <code>parent[i]</code>, the j that won, and walk back from the best end (first diagram). This is O(n²): 20 000 arrivals take 199 990 000 inner steps in the worked example.</p>
<p><b>The tails array.</b> Let <code>tails[k]</code> be the smallest value that can end an increasing subsequence of length k + 1 among the elements seen so far, for k &lt; <code>len</code>. For each new x, find the first position p with <code>tails[p] ≥ x</code> (the lower bound of lesson 8.2) among <code>tails[0..len)</code>, write <code>tails[p] = x</code>, and if p was <code>len</code>, increase <code>len</code>. At the end, <code>len</code> is the length of the LIS. On the 20 000 arrivals that takes 148 640 binary-search probes instead of 199 990 000 steps.</p>
<p><b>Why tails stays sorted, and why it is correct.</b> Two facts, proved together by induction over the elements.</p>
<ol>
<li><i>Sorted from the meaning.</i> Suppose every <code>tails[k]</code> means what it should. Take a subsequence of length k + 2 that ends in <code>tails[k + 1]</code> and drop its last element: what remains is an increasing subsequence of length k + 1 whose last value is smaller than <code>tails[k + 1]</code>. Since <code>tails[k]</code> is the smallest such last value, <code>tails[k] &lt; tails[k + 1]</code>. So whenever the meaning holds, the array is strictly increasing, which is what makes the binary search valid.</li>
<li><i>The meaning survives each update.</i> Let x arrive, with p the lower bound, so <code>tails[p − 1] &lt; x ≤ tails[p]</code>. For length p + 1, x can end a subsequence (it extends one of length p that ends in <code>tails[p − 1] &lt; x</code>, or stands alone when p = 0), and it is at most the old smallest tail, so <code>tails[p] = x</code> is right. For shorter lengths, x is larger than their tails, so it cannot improve them. For longer lengths, no subsequence of length p + 1 ends below x, so none of length p + 2 or more can end at x; they are unchanged. If p = <code>len</code>, x extends the longest subsequence so far, and the length grows by one.</li>
</ol>
<p>The second diagram shows one update from the worked example: tails <code>[3, 7, 8, 10, 11]</code> and x = 5 give p = 1, because 3 &lt; 5 ≤ 7, and the array becomes <code>[3, 5, 8, 10, 11]</code>, still sorted. Notice that the final tails is not itself a subsequence of the input: 5 arrived after 8, 10 and 11. The array is a summary of the best possible endings, which is why it gives the length but not the elements.</p>
<p><b>Strict or not.</b> For a strictly increasing subsequence, an equal value must replace, not extend, so search for the first tail ≥ x (lower bound). For a non-decreasing one, equal values extend, so search for the first tail &gt; x (upper bound). Using the upper bound for the strict version counts <code>[2, 2]</code> as length 2 (P0300#w1). In Java, <code>Arrays.binarySearch(tails, 0, len, x)</code> returns the index of x if it is present, and −(insertion point) − 1 otherwise; because tails is strictly increasing, both cases give exactly the lower bound after <code>if (pos &lt; 0) pos = -(pos + 1);</code>. For the non-decreasing version tails can hold equal values, and <code>binarySearch</code> may return any of them, so write the upper bound by hand.</p>
<p><b>Three relatives.</b> <i>Counting the longest subsequences</i> (673): next to <code>dp[i]</code> keep <code>cnt[i]</code>, the number of longest subsequences ending at i; a longer way through j replaces the count with <code>cnt[j]</code>, an equally long way adds <code>cnt[j]</code>. The tails method cannot count, because it keeps only the smallest tail. <i>Nesting in two dimensions</i> (Russian Doll Envelopes 354): sort by width ascending and, for equal widths, by height <i>descending</i>, then run the tails method on the heights; the descending tie-break stops two boxes of the same width from both appearing in an increasing run of heights. <i>Chains with a custom rule</i> (Longest String Chain 1048): the order is by word length, and "can follow" means "is one letter longer and contains the shorter word", so <code>dp[word] = 1 + max dp[shorter]</code> over the words obtained by deleting one letter, looked up in a <code>HashMap</code>.</p>`,
  diagrams: [
    {
      id: "lis-quadratic", title: "dp[i] for the arrival times, with the parents of one longest set",
      alt: "Arrival times of nine trains in departure order: 9, 4, 7, 3, 8, 12, 10, 11, 5. Below them dp, the longest increasing subsequence ending at each index: 1, 1, 2, 1, 3, 4, 4, 5, 2. Arrows follow the parents of one longest subsequence: index 1 (4) to index 2 (7) to index 4 (8) to index 6 (10) to index 7 (11), length 5, the largest dp value, which is not at the last index.",
      svg: `<svg viewBox="0 0 620 200" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="4" y="84">arrival</text><text class="t-s" x="4" y="134">dp</text>
${ARR.map((v, i) => `<rect class="${PATH.includes(i) ? "c-hl" : "c-box"}" x="${ax(i)}" y="64" width="50" height="30" rx="5"/><text class="t" x="${ax(i) + 25}" y="84" text-anchor="middle">${v}</text>`).join("")}
${DPV.map((v, i) => `<rect class="${i === 7 ? "c-alt" : "c-mute"}" x="${ax(i)}" y="114" width="50" height="30" rx="5"/><text class="t" x="${ax(i) + 25}" y="134" text-anchor="middle">${v}</text><text class="t-s" x="${ax(i) + 25}" y="162" text-anchor="middle">${i}</text>`).join("")}
${hop(1, 2, 62)}${hop(2, 4, 62)}${hop(4, 6, 62)}${hop(6, 7, 62)}
<text class="t-s" x="4" y="188">answer = max dp = 5 at index 7; the walk back by parents gives 4, 7, 8, 10, 11</text>
</svg>`
    },
    {
      id: "tails-update", title: "One update of the tails array: x replaces the first tail that is at least x",
      alt: "Before: tails holds 3, 7, 8, 10 and 11 for lengths 1 to 5. The new arrival x = 5 is larger than 3 and at most 7, so its lower bound is position 1. After: tails holds 3, 5, 8, 10 and 11. The array is still strictly increasing because 3 < 5 ≤ 7 and 5 < 8. A subsequence of length 2 can now end in 5 instead of 7, which later elements between 5 and 7 can use.",
      svg: `<svg viewBox="0 0 560 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="48">before</text><text class="t-s" x="8" y="158">after</text>
${BEFORE.map((v, k) => `<rect class="${k === 1 ? "c-alt" : "c-box"}" x="${tx(k)}" y="28" width="56" height="32" rx="5"/><text class="t" x="${tx(k) + 28}" y="49" text-anchor="middle">${v}</text><text class="t-s" x="${tx(k) + 28}" y="78" text-anchor="middle">len ${k + 1}</text>`).join("")}
${AFTER.map((v, k) => `<rect class="${k === 1 ? "c-hl" : "c-box"}" x="${tx(k)}" y="138" width="56" height="32" rx="5"/><text class="t" x="${tx(k) + 28}" y="159" text-anchor="middle">${v}</text>`).join("")}
<path class="ar" d="M ${tx(1) + 28} 84 L ${tx(1) + 28} 134"/>
<text class="t t-b" x="${tx(1) + 40}" y="112">x = 5 is above 3 and at most 7: pos = 1</text>
<text class="t-s" x="8" y="206">still strictly increasing; the length (5) is unchanged; the array is not a subsequence of the input</text>
</svg>`
    }
  ],
  example: {
    title: "No overtaking: the largest set of trains that keep their order",
    tabs: [
      { label: "NoOvertakes.java", file: "practice/examples/m22-l5/NoOvertakes.java",
        output: "arrival = [9, 4, 7, 3, 8, 12, 10, 11, 5]\ndp = [1, 1, 2, 1, 3, 4, 4, 5, 2], one longest set of trains: [1, 2, 4, 6, 7]\ntails method:\n  x = 9 -> pos 0, tails = [9]\n  x = 4 -> pos 0, tails = [4]\n  x = 7 -> pos 1, tails = [4, 7]\n  x = 3 -> pos 0, tails = [3, 7]\n  x = 8 -> pos 2, tails = [3, 7, 8]\n  x = 12 -> pos 3, tails = [3, 7, 8, 12]\n  x = 10 -> pos 3, tails = [3, 7, 8, 10]\n  x = 11 -> pos 4, tails = [3, 7, 8, 10, 11]\n  x = 5 -> pos 1, tails = [3, 5, 8, 10, 11]\nlength 5; reroute 4 trains so that nobody overtakes\nnumber of longest sets: 1\nboxes nested at most 4 deep\nn = 20000: O(n^2) length 280 in 199990000 steps; tails length 280 in 148640 steps\n" }
    ],
    note: `<p>Run it with <code>java --source 21 NoOvertakes.java</code>. Trains leave in index order, so a set of trains in which nobody overtakes anybody is exactly a strictly increasing subsequence of the arrival minutes, and the fewest trains to reroute is n − LIS = 4. The quadratic table and the tails method agree; the trace of tails shows each element taking its lower bound, and the last line shows the difference in work at n = 20 000. The boxes are sorted by width with heights descending on ties, then the tails method runs on the heights.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Run the tails method on <code>[2, 6, 3, 4, 1, 5]</code>. What is <code>tails[0..len)</code> at the end? Write it as Java prints an array.</p>`,
      answer: "[1, 3, 4, 5]", accept: ["[1, 3, 4, 5]", "[1,3,4,5]", "1 3 4 5", "1, 3, 4, 5"],
      explain: `<p>2 starts it; 6 extends ([2, 6]); 3 replaces 6 ([2, 3]); 4 extends ([2, 3, 4]); 1 replaces 2 ([1, 3, 4]); 5 extends ([1, 3, 4, 5]). The length is 4, from 2, 3, 4, 5, but the array holds 1 at the front, which arrived after 2, 3 and 4. <code>TieBreak.java</code> prints <code>tails = [1, 3, 4, 5], length 4</code>.</p>` },
    { type: "choose", q: `<p>Now the problem asks for the longest <b>non-decreasing</b> subsequence: equal values may follow each other. What changes in the tails method?</p>`,
      options: [
        { t: "Search for the first tail strictly greater than x (the upper bound)", ok: true, why: "An equal value must now extend a run, so it goes after equal tails, not onto them." },
        { t: "Nothing: Arrays.binarySearch already handles equal values", ok: false, why: "With duplicates allowed in tails, binarySearch may return any equal index, so the position is not well defined." },
        { t: "Sort the input first", ok: false, why: "Sorting destroys the order that a subsequence must keep." },
        { t: "Search for the first tail at least x, as before", ok: false, why: "That makes an equal value replace a tail, which is the strict version: [2, 2] would give 1." }
      ] },
    { type: "fixbug", q: `<p>Nested parcel boxes: this sort feeds the heights to the tails method, but boxes 4 × 5 and 4 × 6 come out nested two deep, although equal widths cannot nest. Fix the comparator line.</p>`,
      code: "Arrays.sort(boxes, (p, q) -> p[0] != q[0] ? Integer.compare(p[0], q[0]) : Integer.compare(p[1], q[1]));\nint[] heights = Arrays.stream(boxes).mapToInt(b -> b[1]).toArray();\nreturn lisLength(heights);",
      answer: "Arrays.sort(boxes, (p, q) -> p[0] != q[0] ? Integer.compare(p[0], q[0]) : Integer.compare(q[1], p[1]));",
      accept: ["Arrays.sort(boxes, (p, q) -> p[0] != q[0] ? Integer.compare(p[0], q[0]) : Integer.compare(q[1], p[1]));", "Integer.compare(q[1], p[1])", "Arrays.sort(boxes,(p,q)->p[0]!=q[0]?Integer.compare(p[0],q[0]):Integer.compare(q[1],p[1]));"],
      explain: `<p>For equal widths the heights must be sorted <i>descending</i>, so that they never form an increasing run and at most one box of each width is chosen. <code>TieBreak.java</code> prints <code>ascending tie-break 2, descending tie-break 1</code> for the two boxes. Use <code>Integer.compare</code>, never <code>q[1] - p[1]</code>, which can overflow.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m22-l5/TieBreak.java", run: true, output: "tails = [1, 3, 4, 5], length 4\nboxes 4x5 and 4x6: ascending tie-break 2, descending tie-break 1\n" }
  ],
  mistakes: [
    { mistake: `<p>Returning <code>dp[n − 1]</code> from the quadratic DP.</p>`, fix: `<p><code>dp[n − 1]</code> is only the best subsequence that ends at the last element; on <code>[1, 2, 0]</code> it is 1 while the answer is 2 (P0300#w3). Keep the maximum over all i.</p>` },
    { mistake: `<p>Searching tails with the upper bound for a strictly increasing subsequence.</p>`, fix: `<p>An equal value must replace its equal tail, not extend past it; with the upper bound, <code>[2, 2]</code> gives 2 instead of 1 (P0300#w1). Lower bound for strict, upper bound for non-decreasing.</p>` },
    { mistake: `<p>Confusing a subsequence with a contiguous run.</p>`, fix: `<p>A subsequence may skip elements. The longest increasing <i>run</i> of <code>[1, 3, 2, 4]</code> has length 2, but the longest increasing subsequence, 1, 3, 4 or 1, 2, 4, has length 3 (P0300#w2). Read "subsequence" and "subarray" carefully in the statement.</p>` },
    { mistake: `<p>Treating the final tails array as the answer subsequence.</p>`, fix: `<p>tails is a summary of the smallest possible endings, written over time; its values need not appear in that order in the input. To output a subsequence, keep parents (quadratic DP), or record each element's position and predecessor during the tails method.</p>` },
    { mistake: `<p>Sorting envelopes by width and then height, both ascending.</p>`, fix: `<p>Two envelopes of the same width then appear as an increasing pair of heights and are counted as nested. Sort equal widths by height descending, with <code>Integer.compare(q[1], p[1])</code>.</p>` }
  ],
  production: `<p>LIS appears inside tools that compare or reorder sequences. Patience diff, an option of git's diff (<code>git diff --patience</code>), matches the lines that occur exactly once in both files and keeps the longest increasing subsequence of their positions as the backbone of the alignment, which often produces more readable diffs of moved code. User-interface frameworks that update a keyed list in place face the question "which items can stay where they are?"; Vue 3's renderer answers it with a longest increasing subsequence of the old positions, so that it only moves the items outside that subsequence. In scheduling and logistics, "the fewest items to move so that the rest is in order" is n − LIS. In the Rail Saathi capstone, the yard planner computes how many coaches of an incoming rake must be shunted to put it in coach-number order, and the timetable checker reports the fewest trains to reroute so that none overtakes another on a single-line section: both are n − LIS.</p>`,
  deeper: `<p><b>Covering with decreasing runs.</b> Patience sorting builds one siding per tails position, and every siding holds a non-increasing sequence. So the fewest non-increasing subsequences that cover the input equals the length of the longest strictly increasing subsequence (Mirsky's theorem, the dual of Dilworth's). The Erdős–Szekeres theorem follows: any sequence of more than (r − 1)(s − 1) distinct numbers has an increasing subsequence of length r or a decreasing one of length s.</p>
<p><b>Random inputs.</b> The LIS of a random permutation of n numbers is about 2√n: the worked example's 20 000 random arrivals gave 280, close to 2√20 000 ≈ 283.</p>
<p><b>Weights and counts in O(n log n).</b> If each element has a weight and you maximise the total weight of an increasing subsequence, the transition is "the best dp over smaller values", a prefix-maximum query. Compress the values to ranks and keep a Fenwick tree or segment tree of maxima over ranks (lesson 24; AtCoder DP Contest Q). Counting the longest subsequences works the same way with a tree that stores (best length, count) pairs (CSES 1748).</p>
<p><b>Recovering the subsequence from tails.</b> Record, for every element, the position p it took. Then scan the input backwards, picking the last element with p = len − 1, then the last element before it with p = len − 2, and so on: each picked element was smaller than the one after it at the moment that one was placed.</p>`,
  interview: {
    answer: `<p>"I'll first give the quadratic DP and then the faster one. dp of i is the longest strictly increasing subsequence that ends at index i: it's 1 plus the best dp of j over earlier j with a smaller value, and the answer is the max over all i, since the best one can end anywhere. That's O(n squared). To do better I keep a tails array, where tails of k is the smallest value that can end an increasing subsequence of length k plus 1. For each new x I binary-search the first tail that's at least x, overwrite it with x, and if x went past the end the length grows. The key invariant is that tails stays strictly increasing: drop the last element of a subsequence of length k plus 2 and you get one of length k plus 1 ending lower, so tails of k is less than tails of k plus 1. And each update keeps the meaning, because x can only improve the length it lands on. That's O(n log n) time and O(n) space. For non-decreasing I'd switch to the upper bound, and if I had to output the subsequence I'd keep parent pointers."</p>`,
    followups: [
      { q: "Is the final tails array an increasing subsequence of the input?", a: "Not in general: it records the smallest possible ending for each length, written at different times. For [3, 7, 8, 10, 11, 5] it ends [3, 5, 8, 10, 11], but 5 came last. The length is right; the elements need parents." },
      { q: "How do you count the longest increasing subsequences?", a: "Use the quadratic DP with a count next to each length: a longer way through j replaces the count, an equally long way adds it, and the answer sums the counts at the maximum length. With a Fenwick tree over value ranks it becomes O(n log n)." }
    ]
  },
  recall: {
    line: "LIS: dp[i] ends at i, dp[i] = 1 + max dp[j] over smaller earlier values, answer max; tails[k] = smallest tail of length k + 1, lower bound and overwrite, always strictly increasing; upper bound for non-decreasing.",
    cards: [
      { front: "Which cues point to LIS?", back: "The longest subsequence (order kept, elements skipped) where each element must beat the previous one; chains, nesting, \"fewest to remove so the rest is sorted\" (n − LIS)." },
      { front: "The invariant of the tails method?", back: "tails[0..len) is strictly increasing, and tails[k] is the smallest last value of an increasing subsequence of length k + 1 seen so far." },
      { front: "Why does tails stay sorted?", back: "Dropping the last element of a subsequence of length k + 2 ending in tails[k + 1] leaves one of length k + 1 that ends lower, so tails[k] < tails[k + 1]." },
      { front: "Costs of the two LIS methods?", back: "Quadratic DP: O(n²) time, O(n) space (it can count and reconstruct). Tails: O(n log n) time, O(n) space (length only, unless you record positions)." },
      { front: "Java pitfall with Arrays.binarySearch in LIS?", back: "It returns −(insertion point) − 1 when x is absent: convert with pos = −(pos + 1). With duplicates (non-decreasing LIS) it may return any equal index, so write the upper bound yourself." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Longest increasing subsequence", url: "https://cp-algorithms.com/dynamic_programming/longest_increasing_subsequence.html" },
    { title: "USACO Guide: Longest Increasing Subsequence", url: "https://usaco.guide/gold/lis" },
    { title: "Java SE 21 API: Arrays.binarySearch(int[], int, int, int)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#binarySearch(int%5B%5D,int,int,int)" }
  ],
  quick: [
    { type: "single", q: "In the O(n²) LIS, what does dp[i] mean?",
      options: [
        { t: "The length of the longest increasing subsequence that ends exactly at index i", ok: true, why: "Ending at i fixes the last value, which the transition needs to check that the next element is larger." },
        { t: "The length of the longest increasing subsequence among the first i + 1 elements", ok: false, why: "That prefix state does not know its last value, so it cannot be extended; it is the answer's form, not the state's." },
        { t: "The smallest value that ends an increasing subsequence of length i + 1", ok: false, why: "That is tails[i] in the O(n log n) method." }
      ] },
    { type: "short", q: "What is the length of the longest strictly increasing subsequence of [10, 20, 10, 30, 20, 50]?",
      answers: ["4", "four"], why: "10, 20, 30, 50. The second 10 and the second 20 cannot extend it, because the subsequence must strictly increase." },
    { type: "single", q: "Why is the tails array always strictly increasing?",
      options: [
        { t: "A subsequence of length k + 2 ending in tails[k + 1] contains one of length k + 1 that ends lower", ok: true, why: "So the smallest ending for length k + 1 is below tails[k + 1]." },
        { t: "Because the input is sorted first", ok: false, why: "LIS never sorts the input; the order is the whole point." },
        { t: "Because each new element is appended at the end", ok: false, why: "Most elements overwrite a position inside the array, at their lower bound." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The longest subsequence\" (order kept, elements may be skipped) in which each element must be larger than the previous one",
      "Chains and nesting: boxes inside boxes, envelopes, a word that extends the previous word, pairs that can follow each other",
      "\"The fewest elements to remove (or move) so that the rest is sorted\": n − LIS",
      "n up to 10⁵: O(n log n) with tails; n up to about 3 000: the O(n²) DP is fine and can count"
    ],
    not: [
      "Not when the elements must be contiguous: that is an increasing run, one pass (or a sliding window)",
      "Not when two sequences are compared: the longest common subsequence, lesson 23.1",
      "Not when the order of the items can be chosen freely: sort, then a greedy or interval schedule (13.2)"
    ]
  },
  idea: "Let each element end a subsequence and extend the best one ending at an earlier, smaller element; or keep only the smallest ending value for every length, a strictly increasing array that a lower-bound search updates in O(log n).",
  invariant: "// tails[0..len) is strictly increasing, and tails[k] is the smallest last value of an increasing subsequence of length k + 1 among the elements seen so far",
  correctness: `<p><b>Quadratic DP</b> (induction on i). Every increasing subsequence that ends at i and has length at least 2 has a second-to-last element j &lt; i with <code>nums[j] &lt; nums[i]</code>, and its prefix up to j is an increasing subsequence ending at j, of length at most <code>dp[j]</code>. Conversely, any subsequence ending at such a j extends by <code>nums[i]</code>. So <code>dp[i] = 1 + max dp[j]</code> (or 1), and the overall answer is the maximum over the end index.</p>
<p><b>Tails</b> (loop invariant over the elements). <i>Initialisation:</i> before any element, <code>len = 0</code> and the empty array satisfies both parts. <i>Maintenance:</i> assume the invariant and let x arrive with p = the first index with <code>tails[p] ≥ x</code> (p = len if none). Then <code>tails[k] &lt; x</code> for k &lt; p. (a) Length p + 1: an increasing subsequence of length p ending at <code>tails[p − 1] &lt; x</code> exists (or the empty one if p = 0), so x ends one of length p + 1, and x ≤ the old <code>tails[p]</code>, so x is the new smallest such ending. (b) Lengths k + 1 ≤ p: a subsequence ending at x is not an improvement, because x &gt; <code>tails[k]</code>. (c) Lengths above p + 1: a subsequence of length p + 2 ending at x would contain one of length p + 1 ending below x, contradicting <code>tails[p] ≥ x</code> (or the maximality of len when p = len); so x ends none of them. Hence after the write, every <code>tails[k]</code> again holds the smallest ending for its length, and <code>len</code> counts the achievable lengths. Strict increase follows from the meaning, as shown in How it works. <i>Termination:</i> after the last element, <code>len</code> is the largest achievable length, the LIS.</p>`,
  cost: `<p><b>Quadratic DP:</b> for each i, a scan of all j &lt; i: n(n − 1)/2 comparisons, O(n²) time; O(n) memory for <code>dp</code> and <code>parent</code>. At n = 20 000 that is 199 990 000 steps; at 10⁵ it would be about 5 · 10⁹, far too many for a time limit of a second or two. <b>Tails:</b> one binary search over at most <code>len</code> entries per element, O(n log n) time (148 640 probes for the 20 000 arrivals) and O(n) memory, or O(LIS) if the array grows as needed. <code>Arrays.binarySearch</code> is O(log n) with no allocation. <b>Counting:</b> O(n²) with two arrays. <b>Envelopes:</b> <code>Arrays.sort</code> on <code>int[][]</code> is a merge sort (TimSort) of object references, O(n log n), plus the tails pass. <b>String chains:</b> sorting by length O(n log n), then for each word of length L, L deletions with <code>substring</code> (O(L) each) and <code>HashMap</code> lookups: O(n · L²).</p>`,
  template: {
    file: "practice/templates/m22-l5.java",
    varies: `<p>What varies: the <b>"can follow" rule</b> (a smaller value, a box that fits inside, a word one letter shorter), the <b>order</b> that makes predecessors come first (the input order, a sort by width or by length), <b>strict or non-decreasing</b> (lower or upper bound), and what is <b>asked</b>: the length (tails), the subsequence (parents), or the number of longest subsequences (counts next to the quadratic DP).</p>`
  },
  trace: {
    widget: "dp", engine: "lis",
    input: { nums: [9, 4, 7, 3, 8, 12, 10, 11, 5] },
    intro: `<p>The worked example's arrival minutes. First predict every <code>dp[i]</code> of the quadratic table from the earlier, smaller arrivals, then the walk back to one longest set of trains, and finally the tails method: for every arrival, the position it takes. Watch the last arrival, 5: it changes tails but not the length.</p>`,
    second: { input: { nums: [3, 1, 4, 1, 5, 9, 2, 6] }, columns: ["pos", "tails"],
      intro: `<p>Now run only the tails method by hand on <code>[3, 1, 4, 1, 5, 9, 2, 6]</code>: one row per element, with the position it takes and the whole <code>tails</code> array afterwards, as Java holds it (length n, unused cells still 0). Then check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks: the tails method with a hand-written lower bound",
    code: "int[] tails = new int[nums.length];\nint len = 0;\nfor (int x : nums) {\n    int lo = 0, hi = [[1]];\n    while (lo < hi) {\n        int mid = lo + (hi - lo) / 2;\n        if (tails[mid] [[2]] x) lo = mid + 1;\n        else hi = mid;\n    }\n    tails[lo] = x;\n    if (lo == len) [[3]];\n}\nreturn [[4]];",
    blanks: [
      { answer: "len", options: ["len", "nums.length", "len - 1"], why: "Only tails[0..len) is meaningful; searching up to nums.length reads unused zeros, and len − 1 can never return len, so the array could not grow." },
      { answer: "<", options: ["<", "<=", ">"], why: "< finds the first tail ≥ x (lower bound) for a strictly increasing subsequence; <= would be the upper bound, which lets equal values extend (P0300#w1)." },
      { answer: "len++", options: ["len++", "len = lo", "lo++"], why: "x went past every tail, so a longer subsequence exists; len = lo is a no-op here and lo++ changes nothing that is read later." },
      { answer: "len", options: ["len", "tails[len - 1]", "nums.length"], why: "len is the length of the LIS; tails[len − 1] is the smallest value that ends one, not its length." }
    ]
  },
  ladder: {
    warmup: ["P0334"],
    core: ["P0300", "P0673", "P1048"],
    stretch: ["P0354"],
    disguised: ["P0646"],
    deeper: [
      { title: "CSES 1145 Increasing Subsequence", url: "https://cses.fi/problemset/task/1145" },
      { title: "CSES 1748 Increasing Subsequence II (counting with a Fenwick tree)", url: "https://cses.fi/problemset/task/1748" },
      { title: "AtCoder Educational DP Contest Q Flowers (weighted LIS)", url: "https://atcoder.jp/contests/dp/tasks/dp_q" }
    ]
  },
  bugs: [{ ref: "P0300#w1" }, { ref: "P0300#w2" }, { ref: "P0300#w3" }],
  whatIf: [
    { q: "What if equal values were allowed to follow each other (non-decreasing)?", a: "Use the upper bound, the first tail strictly greater than x, so that an equal value extends a run instead of replacing a tail. Write it by hand, because Arrays.binarySearch may return any of several equal entries." },
    { q: "What if you had to output the subsequence in O(n log n)?", a: "Record for each element the position it took in tails. Then scan backwards and pick the last element with position len − 1, the last earlier one with position len − 2, and so on; each pick is smaller than the next." },
    { q: "What if every element had a weight and you maximised the total weight?", a: "The tails trick no longer works, because a heavier subsequence may be shorter. Use dp[i] = w[i] + the best dp over smaller values, answered with a Fenwick or segment tree of maxima over value ranks, O(n log n) (M24)." },
    { q: "What if the input were a stream too long to store?", a: "The tails method reads each element once and keeps only tails, so it computes the length in O(LIS) memory as the stream passes; the quadratic DP needs every earlier element." }
  ],
  contrast: {
    pattern: "sliding-window",
    text: `<p><b>Subsequence or run?</b> If the statement says subarray, substring or "consecutive", the elements must be contiguous: the longest increasing run is one pass that resets when the order breaks, and windows (M6) handle the bounded versions. If it says subsequence, chain or "in order but not necessarily adjacent", elements may be skipped, and you need the LIS DP or the tails method. <code>[1, 3, 2, 4]</code> separates them: the longest increasing run has length 2, the LIS has length 3.</p>`
  }
};
