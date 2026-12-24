// Lesson 6.3 · Fixed-size windows.
const W = [4, -1, 3, 5, -2, 6, 1];
const cell = (i, cls, y) => `<rect class="${cls}" x="${70 + i * 70}" y="${y}" width="60" height="40" rx="6"/><text class="t" x="${100 + i * 70}" y="${y + 26}" text-anchor="middle">${W[i]}</text>`;

export default {
  id: "m06-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m06-l2", "m05-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A fixed-size window is a stretch of exactly k neighbouring elements that slides along the array one step at a time. Each move changes only two elements: one enters on the right and one leaves on the left. If you keep a running total, or a count of each kind of element, you update it with those two instead of adding up the whole window again.</p>`,
  analogy: {
    text: `<p>A camera at the end of the platform at Itarsi shows exactly three coaches of a train that is creeping past. Each time the train moves one coach length, a new coach appears at the front of the picture and one disappears at the back. The station master counting passengers on screen does not count all three coaches again: she adds the coach that appeared and subtracts the one that left.</p>`,
    limit: `<p>A real train moves smoothly and the picture can catch half a coach, whereas the window moves exactly one element per step and always holds k whole elements, which is what makes "add one, subtract one" exact.</p>`
  },
  how: `<p><b>The window.</b> A window of size k is <code>nums[i..i + k − 1]</code>, and an array of length n has n − k + 1 of them. Adding each one up from scratch costs O(k), so O(n · k) in total. Neighbouring windows share k − 1 elements, so keep a summary of the current window and update it with the element that enters and the element that leaves: O(1) per step and O(n) in total (diagram).</p>
<p><b>One loop, three moves.</b> For <code>right</code> from 0 to n − 1:</p>
<ol>
<li><code>nums[right]</code> enters;</li>
<li>if <code>right &gt;= k</code>, <code>nums[right − k]</code> leaves;</li>
<li>if <code>right &gt;= k − 1</code>, the window is full: check it, and record its start, <code>right − k + 1</code>.</li>
</ol>
<p>The two bounds are the classic off-by-one traps: the element that leaves at step right is exactly k positions back, and the first full window ends at index k − 1. Another common shape fills the first window in its own loop and then slides from <code>i = k</code>; the visualiser uses it. Both are correct, but the single loop also behaves when k is larger than n: no window is ever full, and nothing is read past the end.</p>
<p><b>What the summary can be.</b> A running sum (Maximum Average Subarray I, 643: compare sums and divide by k once at the end), a running count of one kind of element (vowels in a window, 1456), or a count array with one slot per possible value: <code>int[26]</code> for lower-case letters, indexed with <code>c − 'a'</code>, or <code>int[128]</code> for ASCII. Anything whose update for "one enters, one leaves" is O(1) works. The maximum of a window does not: when the maximum leaves, nothing in a single number tells you the next one. That needs a monotonic deque (lesson 11.5).</p>
<p><b>Anagram windows (438, 567).</b> A window is an anagram of p exactly when it has the same letter counts as p. So the window length is the length of p, the summary is a count array, and the check compares the window's 26 counts with p's: <code>Arrays.equals(window, need)</code> costs up to 26 comparisons per step, O(26 · n) = O(n). To make the check O(1), keep a counter of how many letters currently have matching counts, and adjust it only for the two letters that changed. The worked example uses the same trick for a different check: windows in which no letter repeats.</p>
<p><b>Negative numbers are fine.</b> A fixed window visits every window of length k, so nothing depends on the sum growing or shrinking. That is the difference from the variable windows of lesson 6.4, which decide when to shrink and therefore need the sum to behave.</p>`,
  diagrams: [
    {
      id: "enter-leave", title: "Sliding by one: one element enters and one leaves",
      alt: "The array 4, −1, 3, 5, −2, 6, 1 with indices 0 to 6, shown twice. Before the step, the window covers indices 0 to 2 and its sum is 4 − 1 + 3 = 6. After the step, the window covers indices 1 to 3: index 0, value 4, has left, index 3, value 5, has entered, and indices 1 and 2 are shared. The new sum is 6 + 5 − 4 = 7.",
      svg: `<svg viewBox="0 0 580 230" xmlns="http://www.w3.org/2000/svg">
<g>${W.map((v, i) => `<text class="t-s" x="${100 + i * 70}" y="30" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="8" y="66">before</text>
<g>${W.map((v, i) => cell(i, i <= 2 ? "c-hl" : "c-box", 40)).join("")}</g>
<text class="t-s" x="70" y="104">window [0, 2]: sum = 4 + (−1) + 3 = 6</text>
<text class="t-s" x="8" y="156">after</text>
<g>${W.map((v, i) => cell(i, i === 0 ? "c-mute" : i <= 2 ? "c-hl" : i === 3 ? "c-alt" : "c-box", 130)).join("")}</g>
<text class="t-s" x="${100}" y="190" text-anchor="middle">leaves</text>
<text class="t-s" x="${100 + 3 * 70}" y="190" text-anchor="middle">enters</text>
<text class="t t-b" x="70" y="218">window [1, 3]: sum = 6 + 5 − 4 = 7 (two updates)</text>
</svg>`
    }
  ],
  example: {
    title: "Departure-board windows with a count array",
    tabs: [
      { label: "DepartureBoard.java", file: "practice/examples/m06-l3/DepartureBoard.java",
        output: "routes EBEACDCEAE, k = 3\nEBE BEA EAC ACD CDC DCE CEA EAE\nvaried stretches start at [1, 2, 3, 5, 6] (slow check: [1, 2, 3, 5, 6])\nmost express departures in 3 in a row: 2\na window longer than the board: []\n" }
    ],
    note: `<p>Run it with <code>java --source 21 DepartureBoard.java</code>. <code>variedStarts</code> keeps a 26-slot count array and one extra number, <code>repeats</code>, the count of letters that appear at least twice. A letter changes <code>repeats</code> only when its count moves between 1 and 2, so the check "no repeats" is O(1) per step instead of a scan of 26 slots. The slow version rebuilds the counts for every start, O(k) per window, and agrees. The last line shows the single-loop shape with k larger than the input: no window is full, so the answer is empty and nothing is read past the end.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A fixed window of size 3 slides over <code>[6, 1, 4, 4, 2, 9]</code>. Write the sum of every full window, in order, separated by spaces.</p>`,
      answer: "11 9 10 15", accept: ["11 9 10 15", "11, 9, 10, 15", "[11, 9, 10, 15]"],
      explain: `<p>The first window is 6 + 1 + 4 = 11. Then 4 enters and 6 leaves: 9. Then 2 enters and 1 leaves: 10. Then 9 enters and 4 leaves: 15. Four windows, n − k + 1 = 6 − 3 + 1. <code>WindowSums.java</code> prints <code>11 9 10 15</code>.</p>` },
    { type: "choose", q: `<p>You must find every anagram of p (length m) inside s (length n), both of lower-case letters. Why compare count arrays rather than sort each window?</p>`,
      options: [
        { t: "Sorting each window costs O(m log m) per window, O(n · m log m) in total; sliding a count array costs O(1) per update plus 26 for the comparison", ok: true, why: "Both tests are correct; the count array turns the per-window cost from m log m into a constant." },
        { t: "Sorting the window gives wrong answers when letters repeat", ok: false, why: "Sorted windows compare correctly with a sorted p, repeats included; the problem is only the cost." },
        { t: "A count array also works for windows of different lengths, so it is more general", ok: false, why: "An anagram must have the same length as p, so every window here has length m anyway." }
      ] },
    { type: "fixbug", q: `<p>This method should return the start of every window of k letters with no repeated letter. On <code>"abcab"</code> with k = 3 it returns <code>[0]</code> instead of <code>[0, 1, 2]</code>. Fix the line that lets a letter leave.</p>`,
      code: "for (int right = 0; right < s.length(); right++) {\n    if (++count[s.charAt(right) - 'a'] == 2) repeats++;\n    if (right > k && count[s.charAt(right - k) - 'a']-- == 2) repeats--;\n    if (right >= k - 1 && repeats == 0) starts.add(right - k + 1);\n}",
      answer: "if (right >= k && count[s.charAt(right - k) - 'a']-- == 2) repeats--;",
      accept: ["if (right >= k && count[s.charAt(right - k) - 'a']-- == 2) repeats--;", "right >= k", "if (right >= k"],
      explain: `<p>At step right = k the letter at index 0 must leave, but <code>right &gt; k</code> keeps it for one more step, so the window holds k + 1 letters and "bca" looks like it repeats the a. <code>WindowBug.java</code> prints <code>buggy: [0], fixed: [0, 1, 2]</code>. The same slip in Find All Anagrams is the wrong version P0438#w1.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m06-l3/WindowSums.java", run: true, output: "11 9 10 15\n" },
    { file: "practice/examples/m06-l3/WindowBug.java", run: true, output: "buggy: [0], fixed: [0, 1, 2]\n" }
  ],
  mistakes: [
    { mistake: `<p>Letting the leaving element go one step late (<code>right &gt; k</code>) or reading the wrong index (<code>right − k + 1</code>).</p>`, fix: `<p>At step right, the element that is no longer in <code>[right − k + 1, right]</code> is <code>right − k</code>, and it exists from <code>right = k</code> on. Check both with the first slide on paper: k = 3, right = 3, index 0 leaves.</p>` },
    { mistake: `<p>Recording <code>right</code>, the end of the window, when the answer asks for start indices.</p>`, fix: `<p>The full window that ends at right starts at <code>right − k + 1</code>. Read the contract: Find All Anagrams returns starts.</p>` },
    { mistake: `<p>Rebuilding the counts of every window from scratch.</p>`, fix: `<p>That is O(n · k); with |s| = 3 · 10⁴ and |p| = 1.5 · 10⁴ it is about 2.25 · 10⁸ updates. Update the two letters that changed.</p>` },
    { mistake: `<p>Using a <code>HashMap&lt;Character, Integer&gt;</code> for the window and comparing it with <code>equals</code>.</p>`, fix: `<p>A letter whose count drops to 0 stays in the map as <code>a=0</code>, so <code>equals</code> fails against a pattern map without that key. Remove keys that reach 0, or better, use <code>int[26]</code> with <code>Arrays.equals</code>: no boxing, no hashing.</p>` },
    { mistake: `<p>Filling the first window with a separate loop over the first |p| characters of s without checking that |p| ≤ |s|.</p>`, fix: `<p>When p is longer than s, <code>s.charAt(i)</code> throws <code>StringIndexOutOfBoundsException</code>. Check the lengths first, or use the single-loop shape.</p>` }
  ],
  production: `<p>Fixed windows are the basic shape of streaming metrics: requests in the last minute, the average fare over the last seven days, failed logins in the last 100 attempts. Stream processors such as Apache Flink and Kafka Streams offer tumbling and sliding windows as built-in operators; when you write such an aggregate by hand, for example in a rate limiter or a dashboard counter, the enter-and-leave update is what keeps it O(1) per event instead of O(k). The same idea with a hash as the summary is the rolling checksum: rsync compares files by sliding a fixed-size block over them and updating a weak checksum in O(1) as one byte enters and one leaves, and Rabin–Karp string search does the same with a polynomial hash (M26). In Rail Saathi, "the busiest 3 hours at a ticket counter" and "seats sold in the last 15 minutes" are fixed windows over a sales log.</p>`,
  deeper: `<p><b>The matches counter in detail.</b> Keep <code>matches</code> = the number of letters c with <code>count[c] == need[c]</code>. With an empty window and <code>need</code> filled from p, it starts as the number of letters that p does not use. When a letter's count changes, first subtract 1 from matches if the two counts were equal before the change, then add 1 if they are equal after it. The window is an anagram exactly when <code>matches == 26</code>. Each step touches two letters, so the check costs O(1) whatever the alphabet size.</p>
<p><b>Circular windows.</b> When the array is a circle (Minimum Swaps to Group All 1's Together II, 2134), let right run from 0 to n + k − 2 and read <code>nums[right % n]</code>; the windows starting at 0 to n − 1 are each seen once.</p>
<p><b>Windows over time.</b> "The last 60 seconds" holds a varying number of events. Keep an <code>ArrayDeque</code> of timestamps: add each new event at the back, and poll from the front while the oldest is older than now − 60, updating the running sum as events leave. Every event is added once and removed once, so it is amortised O(1) per event: the variable-window argument of lesson 6.4.</p>
<p><b>Maximum or minimum of each window.</b> A single number cannot be updated when the extreme leaves. A deque of indices with decreasing values gives every window maximum in O(n) amortised (Sliding Window Maximum, 239), and CP-Algorithms describes a second method with two stacks.</p>`,
  interview: {
    answer: `<p>"All the windows have the same length k, so I'll slide one window instead of adding each one up again, which would be O(n · k). I keep a running sum. In one loop, nums[right] enters; once right is at least k, nums[right − k] leaves; and once right is at least k − 1 the window is full, so I compare its sum with the best so far. The invariant is that after step right the sum covers exactly the last k elements up to right. Every step is two updates and a comparison, so it's O(n) time and O(1) extra space. Because all windows have the same length, I compare sums and divide by k only once at the end, and I keep the sum in a long if k times the largest value can pass the int range. If the question were about letter counts, say anagrams of a pattern, the state would be a 26-slot count array and the check an Arrays.equals against the pattern's counts. I'd test k equal to 1, k equal to n, negative values, and the best window at either end."</p>`,
    followups: [
      { q: "What if you need the maximum value of every window instead of the sum?", a: "A sum can lose an element; a maximum cannot tell you the next maximum when it leaves. I'd keep a deque of indices with decreasing values: drop smaller values from the back, drop the front when it leaves the window, read the front. O(n) amortised (LeetCode 239)." },
      { q: "What if k is larger than n?", a: "Then no window of length k exists. With the single-loop shape nothing is ever full, so I'd return the empty answer, or whatever the contract says for that case; I'd ask the interviewer first." }
    ]
  },
  recall: {
    line: "Fixed window: nums[right] enters, nums[right − k] leaves once right ≥ k, and from right = k − 1 the window is full; record the start right − k + 1.",
    cards: [
      { front: "Which cue points to a fixed-size window?", back: "Every candidate is a contiguous stretch of the same length (k, or the length of a pattern), and the question is about its sum, average, count or letter counts." },
      { front: "Invariant of the one-loop fixed window?", back: "After step right, the state describes exactly nums[max(0, right − k + 1)..right]: add nums[right], remove nums[right − k] when right ≥ k." },
      { front: "Cost of finding all anagram windows with count arrays?", back: "n steps, each O(1) to update plus up to 26 comparisons: O(26n) = O(n) time and O(1) extra space (two int[26])." },
      { front: "Java trap when a HashMap holds the window's letter counts?", back: "Letters whose count drops to 0 stay as key = 0, so equals against the pattern's map fails. Remove zero keys, or use int[26] and Arrays.equals." }
    ]
  },
  references: [
    { title: "USACO Guide: Sliding Window", url: "https://usaco.guide/gold/sliding-window" },
    { title: "Java SE 21 API: Arrays.equals(int[], int[])", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#equals(int%5B%5D,int%5B%5D)" },
    { title: "CP-Algorithms: Minimum stack / minimum queue (window minima)", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" }
  ],
  quick: [
    { type: "single", q: "How many windows of length k does an array of length n have (k ≤ n)?",
      options: [
        { t: "n − k + 1", ok: true, why: "The start can be any index from 0 to n − k." },
        { t: "n − k", ok: false, why: "That misses the last window, which starts at n − k." },
        { t: "n", ok: false, why: "Windows starting after n − k would run past the end." }
      ] },
    { type: "short", q: "In the one-loop fixed window, which index leaves at step right (for right ≥ k)? (Write it as an expression.)",
      answers: ["right - k", "right-k", "right − k"], why: "The window after step right is [right − k + 1, right], so the element at right − k is the one no longer inside." },
    { type: "single", q: "Which window summary can NOT be updated in O(1) when one element enters and one leaves?",
      options: [
        { t: "The maximum of the window", ok: true, why: "When the maximum leaves, a single number cannot tell you the next one; a monotonic deque is needed." },
        { t: "The sum of the window", ok: false, why: "Add the entering value and subtract the leaving one." },
        { t: "A count array of the window's letters", ok: false, why: "Increment one slot and decrement another." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Every candidate is a contiguous stretch of exactly k elements, or of the same length as a given pattern",
      "The sum, average or count of a property over each such stretch, or the best one",
      "An anagram or permutation of a pattern inside a longer string",
      "A block of fixed length to choose in a circular arrangement (read index mod n)"
    ],
    not: [
      "Not when the length is part of the answer (the longest or shortest stretch with a property): that is a variable window (6.4)",
      "Not for the maximum or minimum of each window: the summary cannot lose its extreme; use a monotonic deque (11.5)",
      "Not for many queries about ranges of different lengths in any order: prefix sums (5.4) answer each in O(1)"
    ]
  },
  idea: "Neighbouring windows share all but two elements, so update a running summary with the element that enters and the one that leaves instead of recomputing the window.",
  invariant: "// after step right: state describes exactly nums[max(0, right - k + 1)..right]; the window is full once right >= k - 1",
  correctness: `<p><b>Loop invariant.</b> Claim: after step right, the state (a sum, a count array, a counter) describes exactly <code>nums[max(0, right − k + 1)..right]</code>. <i>Initialisation:</i> before the first step the state is empty and describes the empty range. <i>Maintenance:</i> before step right the state covers <code>[max(0, right − k), right − 1]</code>. The step adds <code>nums[right]</code> and, when right ≥ k, removes <code>nums[right − k]</code>, which gives <code>[max(0, right − k + 1), right]</code>. <i>Termination:</i> after the last step every index has been processed. From right = k − 1 on, the range holds exactly k elements, so each of the n − k + 1 windows is checked exactly once, at its last index, and its start is right − k + 1.</p>
<p><b>Anagrams.</b> Two strings of the same length are anagrams exactly when every letter occurs equally often in both, so comparing the window's counts with the pattern's is a complete test. With a matches counter, matches is the number of letters whose counts agree; a step changes only the counts of the entering and the leaving letter, so adjusting matches for those two keeps it exact.</p>`,
  cost: `<p>There are n steps, and each does at most two updates and one check. <b>Running sum:</b> O(1) per step, so O(n) time and O(1) space; use a <code>long</code> when k × max|value| can pass 2³¹ − 1. <b>Count arrays:</b> <code>new int[26]</code> once, O(1) per update; <code>Arrays.equals</code> on two <code>int[26]</code> compares at most 26 slots, so O(26n) = O(n) time and O(1) extra space. With a matches counter the check is O(1). <b>Output:</b> each <code>ArrayList.add</code> is amortised O(1), and up to n − k + 1 starts can be recorded. <b>The slow way:</b> recounting each window is O(n · k), and sorting each window is O(n · k log k). A <code>HashMap&lt;Character, Integer&gt;</code> gives the same O(n) bound as the array but pays for boxing and hashing on every update.</p>`,
  template: {
    file: "practice/templates/m06-l3.java",
    varies: `<p>What varies between problems: the <b>summary</b> (a sum, a count of one kind, an <code>int[26]</code> or <code>int[128]</code> count array, a counter of matching or repeated letters), the <b>check</b> on a full window (better than the best so far, equal to the pattern's counts, no repeats), and what you <b>record</b> (the start index or the best value). The two index rules do not vary: leave at <code>right − k</code>, check from <code>right = k − 1</code>.</p>`
  },
  trace: {
    widget: "array", engine: "fixed-window",
    input: { nums: [4, -1, 3, 5, -2, 6, 1], k: 3 },
    intro: `<p>This visualiser fills the first window in its own loop and then slides from <code>i = k</code>. Predict every new sum before it appears: add <code>nums[i]</code>, subtract <code>nums[i − k]</code>. The negative values do no harm: every window is visited anyway.</p>`,
    second: { input: { nums: [3, -2, 5, 1, -4, 6, 2], k: 2 }, columns: ["i", "sum", "best"],
      intro: `<p>Now fill the table for a second input without the visualiser: one row per slide, after the update. The first window, indices 0 and 1, sums to 1.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the count-array window",
    code: "int[] count = new int[26];\nfor (int right = 0; right < s.length(); right++) {\n    count[s.charAt(right) - 'a']++;\n    if (right [[1]] k) count[s.charAt([[2]]) - 'a']--;\n    if (right >= k - 1 && check.test(count)) starts.add([[3]]);\n}",
    blanks: [
      { answer: ">=", options: [">=", ">", "=="], why: "The first letter must leave at right = k. With > it leaves one step late and the window holds k + 1 letters (P0438#w1); with == only one letter ever leaves." },
      { answer: "right - k", options: ["right - k", "right - k + 1", "right - k - 1"], why: "After the step the window is [right − k + 1, right], so the letter at right − k is the one no longer inside. right − k + 1 removes a letter that is still in the window." },
      { answer: "right - k + 1", options: ["right - k + 1", "right", "right - k"], why: "Record the start of the full window that ends at right. Recording right gives the end (P0438#w2)." }
    ]
  },
  ladder: {
    warmup: ["P0643", "P1456"],
    core: ["P0438", "P0567"],
    stretch: ["P2461", "P1052"],
    disguised: ["P2134"],
    deeper: [
      { title: "CSES 3220 Sliding Window Sum", url: "https://cses.fi/problemset/task/3220" },
      { title: "CSES 3222 Sliding Window Distinct Values", url: "https://cses.fi/problemset/task/3222" },
      { title: "CSES 3221 Sliding Window Minimum", url: "https://cses.fi/problemset/task/3221" }
    ]
  },
  bugs: [{ ref: "P0438#w1" }, { ref: "P0438#w2" }, { ref: "P0438#w4" }],
  whatIf: [
    { q: "What if the window is defined by time, such as the last 60 seconds, instead of a number of elements?", a: "The window then holds a varying number of events. Keep an ArrayDeque of timestamps: add each event at the back and poll from the front while the oldest is older than now − 60, updating the running sum as events leave. Each event enters and leaves once, so it is amortised O(1) per event." },
    { q: "What if you need the maximum of every window?", a: "The maximum cannot be updated when it leaves. Keep a deque of indices whose values decrease from front to back; the front is the window maximum. O(n) amortised (239, lesson 11.5)." },
    { q: "What if the strings can hold any Unicode characters instead of lower-case letters?", a: "int[26] no longer fits. Use a HashMap<Integer, Integer> keyed by code point, remove keys whose count reaches 0, and keep a matches counter so each step stays O(1) expected." },
    { q: "What if the array is circular?", a: "Let right run up to n + k − 2 and read nums[right % n]; every window starting at 0 to n − 1 is then seen exactly once (2134)." }
  ],
  contrast: {
    pattern: "prefix-sums",
    text: `<p><b>Fixed window or prefix sums?</b> Both give the sum of a range in O(1). A fixed window is one left-to-right pass over ranges of the same length, in order, with O(1) space and no setup. Prefix sums cost O(n) space and a build pass, but then answer any range in any order. Cue: every range has the same length and you visit them in order, so slide a window; many queries about arbitrary ranges, so build prefix sums. And if the summary is a count array or a counter rather than a sum, only the window works.</p>`
  }
};
