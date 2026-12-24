// Lesson 6.6 · When windows fail.
const NEG = [2, -1, 2, 1];
const KEEP = [2, 3, 1, 4, 1, 5];
const negRow = (y, cls) => NEG.map((v, i) => `<rect class="${cls(i)}" x="${150 + i * 80}" y="${y}" width="64" height="36" rx="6"/><text class="t" x="${182 + i * 80}" y="${y + 24}" text-anchor="middle">${v}</text>`).join("");

export default {
  id: "m06-l6",
  minutes: 60,
  label: "Core",
  prereqs: ["m06-l5", "m05-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A sliding window only works when moving its left end forward is a safe, final decision. For sums that is true when every number is positive: dropping a number always lowers the sum. As soon as numbers can be negative, dropping one can raise the sum, the window throws away starts it still needed, and you switch to prefix sums. The opposite also happens: a problem about taking numbers from both ends turns into a window once you look at what is left in the middle.</p>`,
  analogy: {
    text: `<p>A TTE walks through a train counting the net change in passengers since the last station, coach by coach: some coaches gained people, some lost them. If every coach had only gained, she could stop adding coaches as soon as the total passed 50, and any shorter stretch would hold fewer. With losses mixed in, a stretch can pass 50, drop below it after a coach that lost people, and pass it again later, so "stop and move the start up" can skip the stretch she was looking for. She needs the running total at every coach instead.</p>`,
    limit: `<p>A TTE could walk back and recount, whereas the algorithm has promised never to move its left end backwards, which is exactly the promise that negative values make unsafe.</p>`
  },
  how: `<p><b>What a window needs.</b> The variable window of lesson 6.4 moves <code>left</code> forward only when it can give up the current start for good. That is safe when validity is monotone: for a "longest" question a valid window stays valid when it shrinks, and for a "shortest" question an invalid window stays invalid when it shrinks. For sums both hold only when every value is non-negative: removing an element then never raises the sum, and adding one never lowers it.</p>
<p><b>How negatives break it.</b> Take <code>[2, −1, 2, 1]</code> and the question "how many subarrays sum to exactly 3?". A window that shrinks while its sum is above 3 reaches [2, −1, 2] (sum 3, counted), adds the 1 (sum 4), drops the 2 (sum 2) and stops, because 2 is below 3. It never looks at [2, 1], which also sums to 3: reaching it means dropping the −1, and dropping a negative value raises the sum, the opposite of what shrinking is meant to do (first diagram). The window reports 1; the true count is 2.</p>
<p><b>Replacement 1: prefix sums with a hash map.</b> A subarray sums to k exactly when two prefix sums differ by k (lesson 5.4). Scan once; at each index add the number of earlier prefixes equal to <code>sum − k</code>, then record the current sum. The signs no longer matter. Store counts to count subarrays, or the first index of each prefix sum to find the longest one.</p>
<p><b>Replacement 2: a monotonic deque over prefix sums (862).</b> "The shortest subarray with sum at least k" has no single key to look up, so a map does not help. Keep a deque of candidate start indices whose prefix sums increase from front to back. At each end index j:</p>
<ul>
<li>while <code>prefix[j] − prefix[front] ≥ k</code>, record <code>j − front</code> and drop the front: for that start, any later end gives a longer subarray;</li>
<li>then drop starts from the back whose prefix sum is at least <code>prefix[j]</code>: j is later and no larger, so it is a better start for every future end;</li>
<li>add j at the back.</li>
</ul>
<p>Each index enters and leaves the deque at most once, so the scan is O(n). Lesson 11.5 builds the monotonic deque properly; here it is enough to know that it exists and why the window cannot replace it.</p>
<p><b>The other direction: a window hidden in the problem.</b> Some problems seem to need a choice at both ends: "take elements from the front or the back". Whatever you take is a prefix plus a suffix, so what you leave is one contiguous block in the middle (second diagram). Ask about the kept block instead. In Maximum Points You Can Obtain from Cards (1423) the kept block has the fixed length n − k and must have the smallest sum: a fixed window (worked example). In Minimum Operations to Reduce X to Zero (1658) the kept block must sum to <code>total − x</code> and be as long as possible, and because the values are positive that is a variable window again. A greedy that takes the larger end each time looks natural and fails, because a choice at one end changes what the other end can offer later.</p>`,
  diagrams: [
    {
      id: "window-misses", title: "With a negative value, shrinking skips a subarray with the target sum",
      alt: "The array 2, −1, 2, 1 and the target 3. First the window holds 2, −1, 2 with sum 3, which is counted. Then 1 enters and the sum is 4, so the window drops the 2 and holds −1, 2, 1 with sum 2, below 3, so it stops shrinking. The subarray 2, 1 at indices 2 to 3 also sums to 3, but reaching it would mean dropping −1, which raises the sum, so the window never looks at it.",
      svg: `<svg viewBox="0 0 600 236" xmlns="http://www.w3.org/2000/svg">
<g>${NEG.map((v, i) => `<text class="t-s" x="${182 + i * 80}" y="20" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="8" y="52">sum 3, counted</text>
<g>${negRow(28, i => (i <= 2 ? "c-hl" : "c-box"))}</g>
<text class="t-s" x="8" y="104">1 enters (4), 2 leaves</text>
<g>${negRow(80, i => (i === 0 ? "c-mute" : "c-alt"))}</g>
<text class="t-s" x="476" y="104">sum 2 &lt; 3: stop</text>
<text class="t-s" x="8" y="156">never examined</text>
<g>${negRow(132, i => (i >= 2 ? "c-hl" : "c-mute"))}</g>
<text class="t-s" x="476" y="156">[2, 1] = 3</text>
<text class="t t-b" x="8" y="200">Reaching [2, 1] means dropping −1, which raises the sum.</text>
<text class="t-s" x="8" y="222">The window reports 1 subarray; prefix sums with a map find both.</text>
</svg>`
    },
    {
      id: "what-is-kept", title: "Removals from both ends leave one block in the middle",
      alt: "The array 2, 3, 1, 4, 1, 5 with total 16 and x = 7. Removing 2 from the front and 5 from the back takes away 7. What is kept is the contiguous block 3, 1, 4, 1 at indices 1 to 4, whose sum is 16 − 7 = 9. Fewer removals means a longer kept block, so the question becomes: the longest block with sum total − x.",
      svg: `<svg viewBox="0 0 600 190" xmlns="http://www.w3.org/2000/svg">
<g>${KEEP.map((v, i) => `<rect class="${i === 0 || i === 5 ? "c-mute" : "c-hl"}" x="${40 + i * 88}" y="40" width="72" height="40" rx="6"/><text class="t" x="${76 + i * 88}" y="66" text-anchor="middle">${v}</text><text class="t-s" x="${76 + i * 88}" y="30" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="76" y="102" text-anchor="middle">removed</text>
<text class="t-s" x="${76 + 5 * 88}" y="102" text-anchor="middle">removed</text>
<text class="t-s" x="${76 + 2.5 * 88}" y="102" text-anchor="middle">kept: 3 + 1 + 4 + 1 = 9</text>
<text class="t t-b" x="40" y="140">x = 7 removed from the ends, total − x = 16 − 7 = 9 kept in the middle</text>
<text class="t-s" x="40" y="166">Fewest removals = longest kept block with sum total − x; positive values make it a window.</text>
</svg>`
    }
  ],
  example: {
    title: "Signed passenger changes, and an inspector at both ends",
    tabs: [
      { label: "NetLoad.java", file: "practice/examples/m06-l6/NetLoad.java",
        output: "change = [4, -3, 2, 3, -5, 4, 1, -2]\nstretches with net change exactly 3: window 0, prefix map 5, brute force 5\nshortest stretch with net change at least 5: window 4, deque 2, brute force 2\n" },
      { label: "InspectorCoaches.java", file: "practice/examples/m06-l6/InspectorCoaches.java",
        output: "passengers = [30, 5, 5, 90, 40, 20, 25], k = 4\nskip the lightest block of 3: 175\ntry every split:          175\ngreedy, fuller end first: 115\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code>. In <code>NetLoad</code> the window versions are the ones from lessons 6.4 and 6.5, run on signed data: the counting window finds none of the 5 stretches, and the shortest-window version reports 4 where [2, 3] has length 2. The prefix-sum versions agree with the brute force. In <code>InspectorCoaches</code>, the coaches the inspector skips form one block of n − k, so the best plan skips the lightest block: a fixed window of 3 over the coaches, then the total minus its smallest sum. The greedy that enters at the fuller end takes 30 first and never reaches the 90.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A window counts subarrays with sum exactly 3 by shrinking while its sum is above 3 and counting when the sum equals 3. On <code>[2, -1, 2, 1]</code>, what does it report, and what is the true count? Answer as <code>window true</code>.</p>`,
      answer: "1 2", accept: ["1 2", "1, 2", "window 1 true 2", "1 and 2"],
      explain: `<p>The window counts [2, −1, 2], then after the 1 enters it drops the 2, sees sum 2 and stops, so it never examines [2, 1]. The first line of <code>WindowCount.java</code> prints <code>window 1, true count 2</code>; its second line is the trace input below.</p>` },
    { type: "choose", q: `<p>Values may be negative. You need the length of the shortest subarray whose sum is at least k, in O(n). Which approach works?</p>`,
      options: [
        { t: "Prefix sums with a deque of start indices whose prefix sums increase from front to back", ok: true, why: "The front is popped once it works (later ends are longer) and dominated starts are popped from the back; every index enters and leaves once." },
        { t: "A variable window that records and shrinks while the sum is at least k", ok: false, why: "With negatives, shrinking can raise the sum, so the window drops starts too early or keeps windows that are too long (P0862#w1)." },
        { t: "Prefix sums with a hash map, looking up sum − k", ok: false, why: "That finds sums equal to k. 'At least k' would need every key up to sum − k, which a hash map cannot give." },
        { t: "Sort the array, then use opposite-end pointers", ok: false, why: "Sorting destroys the order, and subarrays depend on it." }
      ] },
    { type: "write", q: `<p>Practice session 3 asks you to justify the technique in writing before you code. Practise the format on this statement: "Count the subarrays whose sum is divisible by k; values may be negative." Write four short lines: the technique, the cue that chose it, why it is correct (and why a window is not), and the cost.</p>`,
      answer: `Technique: prefix sums with a hash map keyed by Math.floorMod(prefix, k), counting equal remainders.
Cue: a count of subarrays with an exact property, and negative values.
Why: nums[i..j] is divisible by k exactly when prefix[j + 1] and prefix[i] have the same remainder, so each index adds the number of earlier prefixes with its remainder (seeded with remainder 0 once). A window cannot work: divisibility is not monotone, since adding an element can make a bad window good again, and negatives break the sum ordering anyway.
Cost: O(n) expected time, O(min(n, k)) space for the map.`,
      explain: `<p>Check your four lines: does the technique name the key you store (<code>Math.floorMod</code>, not <code>%</code>, because <code>-1 % 5</code> is <code>-1</code> in Java)? Does the cue mention the negative values? Does the reason say why the window fails, not only why the map works? An interviewer accepts "a window is wrong because adding an element can make the property true again" and pushes back on "a window does not feel right".</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m06-l6/WindowCount.java", run: true, output: "window 1, true count 2\nwindow 2, true count 4\n" }
  ],
  mistakes: [
    { mistake: `<p>Using a variable window on a sum question when values can be negative.</p>`, fix: `<p>Check the constraints for the sign of the values before choosing. With negatives, use prefix sums: a map for an exact sum, a monotonic deque for "at least k". On <code>[-1, 2]</code> with k = 2, the window version of 862 returns −1 instead of 1.</p>` },
    { mistake: `<p>Simulating greedy choices at the two ends in a "remove from the front or the back" problem.</p>`, fix: `<p>Taking the larger end on <code>[1, 3, 2]</code> with x = 4 takes the 2 and then cannot finish; taking 1 and 3 from the front works. Look at the kept block instead.</p>` },
    { mistake: `<p>In 1658, forgetting that <code>total − x</code> can be negative or zero.</p>`, fix: `<p>A negative target means even removing everything is not enough (answer −1); a target of 0 means the empty block is kept and every element is removed (answer n). Handle both before the window, and note that the window must then allow an empty kept block.</p>` },
    { mistake: `<p>Storing prefix sums in an <code>int</code>.</p>`, fix: `<p>For 862, n = 10⁵ values of size up to 10⁵ give sums of magnitude up to 10¹⁰. Use <code>long[] prefix</code> and <code>long</code> keys in the map.</p>` },
    { mistake: `<p>In the deque, checking only the front start once, or never removing dominated starts from the back.</p>`, fix: `<p>Several fronts can be finished by the same end, so pop them in a <code>while</code>. A start whose prefix is at least <code>prefix[j]</code> can never beat j; without removing it, the front is not the best start any more and the scan can miss answers.</p>` }
  ],
  production: `<p>The question "can I give up this start for good?" decides how real systems scan data. Totals of non-negative quantities, such as bytes sent or tickets sold, can be kept for a moving window and let old data expire; balances that go up and down, such as a ledger with refunds, inventory with returns or net passengers on board, cannot. Those systems keep running totals and answer "how much changed between t1 and t2" by subtracting two of them: a bank statement's running-balance column is a prefix sum, and Prometheus counters only ever increase (apart from resets), while its <code>increase()</code> and <code>rate()</code> functions work by subtracting samples. A monotonic deque is the standard way to keep a sliding minimum or maximum over a stream (lesson 11.5). In Rail Saathi, net passenger changes per station are signed, so "the shortest stretch where the load grew by at least 200" needs prefix sums with a deque, while "the busiest three stations by boardings alone" is a plain window.</p>`,
  deeper: `<p><b>Why the deque pops are safe.</b> Front: if <code>prefix[j] − prefix[i] ≥ k</code> for the front i, then [i, j) is the shortest valid subarray starting at i among all ends from j on, so recording it and dropping i loses nothing. Back: if i &lt; j and <code>prefix[i] ≥ prefix[j]</code>, then for every later end e, <code>prefix[e] − prefix[j] ≥ prefix[e] − prefix[i]</code> and e − j &lt; e − i, so j is at least as good a start as i for every future end. These two rules keep the prefix values in the deque strictly increasing, which is what makes the front the only start worth testing first.</p>
<p><b>Longest subarray with sum at most k, with negatives.</b> Sum(i..j − 1) ≤ k means <code>prefix[i] ≥ prefix[j] − k</code>. Keep the running maximum of the prefix sums, which never decreases, and binary search it for the first index that reaches <code>prefix[j] − k</code>: O(n log n). The window is O(n) only for non-negative values.</p>
<p><b>1658 without the window.</b> The longest kept block with sum <code>total − x</code> can also be found with prefix sums and a map from each prefix sum to its first index, the "longest" variant of lesson 5.4. That version works even if the values could be negative, at O(n) space.</p>
<p><b>Maximum subarray sum (53) is not a window either.</b> Kadane's algorithm keeps the best sum of a subarray ending at i: either extend the best one ending at i − 1 or start again at i. It never discards a start that could still help, because it is the best start for every future end at once. That is DP (M22), and it works with negative values.</p>`,
  interview: {
    answer: `<p>"My first thought is a sliding window, but the values can be negative, so the window's sum isn't monotone: dropping a negative number from the left raises the sum, and shrinking can skip the answer. So I'll switch to prefix sums: the subarray from i to j − 1 sums to prefix[j] minus prefix[i], and I want the shortest j − i where that difference is at least k. I keep a deque of candidate starts whose prefix sums increase from front to back. For each j, while prefix[j] minus the front's prefix is at least k, I record the length and pop the front, because a later end could only be longer for that start. Then I pop from the back every start whose prefix is at least prefix[j], because j is later and no larger, so it's a better start for every future end, and I push j. Each index is pushed and popped at most once, so it's O(n) time and O(n) space, with the prefix sums in longs. If all values were positive I'd go back to the plain window, which is O(1) space."</p>`,
    followups: [
      { q: "What if you only had to count the subarrays with sum exactly k?", a: "Then a hash map from prefix sum to count is enough: at each index add the count of sum − k, then record sum, starting from the empty prefix. One pass, O(n) expected time, and the signs don't matter." },
      { q: "In Minimum Operations to Reduce X to Zero, how did you see that a window applies?", a: "Every sequence of removals takes a prefix and a suffix, so what stays is one contiguous block whose sum must be total − x. Fewer removals means a longer block, and because the values are positive, the longest block with that exact sum is a sliding window again." }
    ]
  },
  recall: {
    line: "Windows need monotone rules: for sums, non-negative values. With negatives use prefix sums (a map for exactly k, a deque for at least k); for removals at both ends, look at the kept middle block.",
    cards: [
      { front: "Which cue says a sliding window will fail on a sum question?", back: "Values can be negative (net changes, profits and losses), so removing an element can raise the sum and shrinking is no longer a safe, final decision." },
      { front: "Sum exactly k with negatives, and shortest sum at least k with negatives: which tools?", back: "Exactly k: prefix sums with a hash map of counts (or first indices for the longest). At least k, shortest: prefix sums with a monotonic deque of starts (862)." },
      { front: "Elements are removed from both ends to reach a total. What do you look at?", back: "The kept part: one contiguous middle block whose sum is total − x; with positive values the longest such block is a sliding window (1658)." },
      { front: "Invariant of the deque in Shortest Subarray with Sum at Least K?", back: "It holds start indices in increasing order with strictly increasing prefix sums: pop the front while it already works, pop the back while its prefix is at least prefix[j], then push j." },
      { front: "Java trap in the prefix sums of 862?", back: "n = 10⁵ values up to 10⁵ in size give sums up to 10¹⁰: use long[] prefix (and long map keys)." }
    ]
  },
  references: [
    { title: "USACO Guide: Introduction to Prefix Sums", url: "https://usaco.guide/silver/prefix-sums" },
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" },
    { title: "CP-Algorithms: Minimum stack / minimum queue", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" }
  ],
  quick: [
    { type: "single", q: "Values may be negative. Which method finds the shortest subarray with sum at least k in O(n)?",
      options: [
        { t: "Prefix sums with a monotonic deque of start indices", ok: true, why: "Finished starts leave from the front, dominated starts from the back, and every index moves through the deque once." },
        { t: "A variable window that shrinks while the sum is at least k", ok: false, why: "Dropping a negative value raises the sum, so the window's decisions are not final." },
        { t: "Prefix sums with a hash map looking up sum − k", ok: false, why: "The map finds exact sums only; 'at least k' has no single key." }
      ] },
    { type: "short", q: "In Minimum Operations to Reduce X to Zero, the kept middle block must have which sum? (Write it as an expression.)",
      answers: ["total - x", "total-x", "total − x", "sum - x", "sum-x"], why: "The removed prefix and suffix must sum to x, so what is kept sums to the total minus x." },
    { type: "single", q: "On [2, −1, 2, 1] with target 3, why does a window that shrinks while its sum is above 3 miss [2, 1]?",
      options: [
        { t: "Reaching [2, 1] means dropping −1, which raises the sum, so the window stops shrinking before it gets there", ok: true, why: "After dropping the first 2 the sum is 2, below 3, so the window stops with −1 still inside." },
        { t: "The window only counts subarrays that start at index 0", ok: false, why: "It counts any window whose sum equals 3 when it stops shrinking; the problem is where it stops." },
        { t: "The sum overflows an int", ok: false, why: "The values are tiny; the error is in the logic, not the arithmetic." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A subarray sum question where values can be negative: net changes, profits and losses, balances",
      "\"At least k\" or \"exactly k\" for a sum with negative values: prefix sums instead of a window",
      "Elements are removed from the front or the back to reach a total or the best score: look at the contiguous part that is kept",
      "A greedy choice between the two ends looks natural, but later choices depend on it"
    ],
    not: [
      "Not when every value is positive or non-negative: a plain variable window is simpler and uses O(1) space (6.4)",
      "Not when all windows have the same fixed length: a fixed window works with any signs (6.3)",
      "Not for the maximum subarray sum with negatives: that is Kadane's DP (M22)"
    ]
  },
  idea: "A window may give up a start for good only when shrinking moves the rule in one direction; when negative values break that, work on prefix sums, and when removals come from both ends, look at the block that is kept.",
  invariant: "// before index j: seen counts every prefix sum prefix[0..j], so seen[sum - k] counts the subarrays ending at j with sum k",
  correctness: `<p><b>Why the window is wrong with negatives.</b> The shrink step drops the start <code>left</code> for good, which is correct only if no later end could make a window that starts at left useful. With non-negative values that follows from monotonicity (lesson 6.4). With a negative value it fails: in <code>[2, −1, 2, 1]</code> the window stops with −1 inside because its sum fell below the target, yet the subarray after the −1 has the target sum. One counterexample is enough to rule the method out.</p>
<p><b>Prefix sums with a map</b> (loop invariant). <i>Initialisation:</i> the map holds the empty prefix, <code>{0: 1}</code>. <i>Maintenance:</i> at index j the running sum is prefix[j + 1]; a subarray nums[i..j] sums to k exactly when prefix[i] = prefix[j + 1] − k, and the map holds exactly prefix[0..j], so the lookup counts each such subarray once; inserting prefix[j + 1] afterwards restores the invariant. <i>Termination:</i> every subarray is counted once, at its last index. Nothing in the argument uses the sign of the values.</p>
<p><b>The deque.</b> Popping the front i once <code>prefix[j] − prefix[i] ≥ k</code> is safe because every later end gives a longer subarray from i. Popping a back index i with <code>prefix[i] ≥ prefix[j]</code> is safe because j is later and no larger, so for every future end it gives a shorter subarray with at least the same sum. Every start that could be the answer is therefore still in the deque when its best end arrives.</p>
<p><b>What is kept.</b> Removing a elements from the front and b from the back leaves the block nums[a..n − b − 1]. The removed values sum to x exactly when the kept block sums to total − x, and the number of operations, a + b = n − (block length), is smallest when the block is longest. With positive values the block's sum grows when it grows and shrinks when it shrinks, so the variable window of lesson 6.4 applies.</p>`,
  cost: `<p><b>Prefix sums with a map.</b> n steps, each one <code>getOrDefault</code> and one <code>merge</code> on a <code>HashMap&lt;Long, Integer&gt;</code>, O(1) expected: O(n) expected time and O(n) space for up to n + 1 keys, each a boxed <code>Long</code> and <code>Integer</code> in an entry of roughly 50–60 bytes.</p>
<p><b>The deque.</b> The prefix array is n + 1 <code>long</code>s, 8(n + 1) bytes. Each index is offered once and polled at most once from either end, and <code>ArrayDeque</code>'s <code>offerLast</code>, <code>pollFirst</code>, <code>pollLast</code> and <code>peek</code> methods are O(1) (amortised for growth), so the scan is O(n) time and O(n) space.</p>
<p><b>The kept-block window.</b> One pass for the total and one window pass: O(n) time, O(1) space; the prefix-map alternative is O(n) expected time and O(n) space. Trying every split of a prefix and a suffix is O(n²) with running sums recomputed, O(n) with prefix sums and a map.</p>`,
  template: {
    file: "practice/templates/m06-l6.java",
    varies: `<p>What varies between problems: which fallback the question needs (an exact sum: the prefix map with counts; the longest exact sum: the map with first indices instead of counts; the shortest sum of at least k: the deque), the type of the prefix sums (<code>long</code> whenever n × max|value| can pass 2³¹ − 1), and, for problems that remove from both ends, the reframing: compute what the kept block must satisfy from the total, then run a window (positive values) or a prefix map on it.</p>`
  },
  trace: {
    widget: "array", engine: "prefix-count",
    input: { nums: [3, -2, 2, 1, -1, 2], k: 3 },
    intro: `<p>A window that shrinks while its sum is above 3 finds only 2 of the 4 subarrays that sum to 3 here (<code>WindowCount.java</code>, second line). Predict each step of the prefix-sum version instead: the running sum, the key <code>sum − k</code> it looks up, and how much the count grows. Notice how the sum goes down after the −2 and the −1, and that the map does not care.</p>`,
    second: { input: { nums: [1, -1, 1, 1], k: 1 }, columns: ["i", "sum", "sum - k", "count"],
      intro: `<p>Now fill the table for a second input without the visualiser. Watch for a step where the count grows by 2: one prefix sum has appeared twice before.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the deque scan for the shortest sum of at least k in order",
    lines: [
      { code: "long[] prefix = new long[n + 1];", indent: 0 },
      { code: "for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + nums[i];", indent: 0 },
      { code: "ArrayDeque<Integer> starts = new ArrayDeque<>();", indent: 0 },
      { code: "int best = Integer.MAX_VALUE;", indent: 0 },
      { code: "for (int j = 0; j <= n; j++) {", indent: 0 },
      { code: "while (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k) {", indent: 1 },
      { code: "best = Math.min(best, j - starts.pollFirst());", indent: 2 },
      { code: "}", indent: 1 },
      { code: "while (!starts.isEmpty() && prefix[starts.peekLast()] >= prefix[j]) {", indent: 1 },
      { code: "starts.pollLast();", indent: 2 },
      { code: "}", indent: 1 },
      { code: "starts.offerLast(j);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return best == Integer.MAX_VALUE ? -1 : best;", indent: 0 }
    ],
    distractors: [
      { code: "if (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k) {", indent: 1, defect: "invariant", why: "One end can finish several starts at the front; checking only one misses shorter answers (P0862#w3)." },
      { code: "int[] prefix = new int[n + 1];", indent: 0, defect: "overflow", why: "Sums of 10⁵ values up to 10⁵ in size reach 10¹⁰, far past the int range." },
      { code: "for (int j = 0; j < n; j++) {", indent: 0, defect: "off-by-one", why: "prefix has n + 1 entries, and subarrays that end at the last element need prefix[n]." }
    ]
  },
  ladder: {
    warmup: ["P0560"],
    core: ["P1658", "P0862"],
    stretch: ["P0525", "P0974"],
    disguised: ["P1423"],
    deeper: [
      { title: "CSES 1661 Subarray Sums II", url: "https://cses.fi/problemset/task/1661" },
      { title: "CSES 1644 Maximum Subarray Sum II", url: "https://cses.fi/problemset/task/1644" },
      { title: "CSES 1662 Subarray Divisibility", url: "https://cses.fi/problemset/task/1662" }
    ]
  },
  bugs: [{ ref: "P0862#w1" }, { ref: "P0862#w2" }, { ref: "P1658#w1" }],
  whatIf: [
    { q: "What if all values in Shortest Subarray with Sum at Least K were positive?", a: "Then it is Minimum Size Subarray Sum (209): a variable window that records and shrinks while the sum is at least k, O(n) time and O(1) space." },
    { q: "What if you need the longest subarray with sum exactly k and values can be negative?", a: "Prefix sums with a map from each prefix sum to the first index where it appeared, never overwritten: at index j the length is j − first[sum − k]." },
    { q: "What if Minimum Operations to Reduce X to Zero allowed negative values?", a: "The kept block must still sum to total − x and be as long as possible, but the window no longer applies. Use the first-index prefix map: O(n) expected time and space." },
    { q: "What if the question were the longest subarray with sum at most k, with negative values?", a: "Sum(i..j − 1) ≤ k means prefix[i] ≥ prefix[j] − k. Keep the running maximum of the prefix sums and binary search it for the first index that reaches prefix[j] − k: O(n log n)." }
  ],
  contrast: {
    pattern: "greedy",
    text: `<p><b>Greedy at the ends, or a window over what is kept?</b> "Remove from the front or the back" invites a greedy: take the larger end, or the end that fits. It fails because one choice changes what the other end can offer later: on <code>[1, 3, 2]</code> with x = 4, taking the larger end (2) leaves no way to finish, while 1 + 3 from the front works. The cue that separates them: when choices at two ends interact, stop simulating them and describe what remains. A contiguous kept block turns the problem into a window (positive values) or a prefix-sum search (any values). A greedy needs an exchange argument (M21), and here none exists.</p>`
  }
};
