// Lesson 11.5 · The monotonic deque: sliding window maximum, two deques for a limit, 862 revisited,
// and a preview of the DP optimisation that uses the same deque.
const N = [7, 2, 6, 4, 5, 3];
const nc = (v, i) => `<rect class="${i === 0 || i === 3 ? "c-mute" : i >= 1 && i <= 4 ? "c-hl" : "c-box"}" x="${30 + i * 90}" y="44" width="76" height="40" rx="6"/><text class="t" x="${68 + i * 90}" y="70" text-anchor="middle">${v}</text><text class="t-s" x="${68 + i * 90}" y="102" text-anchor="middle">${i}</text>`;
const dc = (label, x, cls) => `<rect class="${cls}" x="${x}" y="150" width="110" height="40" rx="6"/><text class="t" x="${x + 55}" y="176" text-anchor="middle">${label}</text>`;

export default {
  id: "m11-l5",
  minutes: 60,
  label: "Core",
  prereqs: ["m11-l3", "m06-l3", "m06-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>For every window of k days, which day was the busiest? A running sum cannot answer that, because when the busiest day leaves the window nothing tells you the next one. Keep a short list of the days that could still become the busiest: a newer, busier day makes every older, quieter day useless, so those leave from the back, and a day that slides out of the window leaves from the front. The front of the list is always the busiest day in the window, and each day joins and leaves the list once.</p>`,
  analogy: {
    text: `<p>The station master at Nagpur keeps a short list of candidates for "the heaviest freight train in the last three hours". When a heavier train passes, she crosses off every lighter train at the end of the list: the new one is heavier and will stay in the three-hour window longer, so none of them can be the answer again. When a train at the top of the list is more than three hours old, she crosses it off there. The train at the top is always the answer.</p>`,
    limit: `<p>A paper list can be edited anywhere; the deque only ever removes from its two ends, and that restriction is exactly why every update costs O(1).</p>`
  },
  how: `<p><b>The problem.</b> Given <code>nums</code> and a window size k, return the maximum of each of the n − k + 1 windows (Sliding Window Maximum, 239). Rescanning each window costs O(n · k): with n = 10⁵ and k = 5 · 10⁴ that is about 2.5 · 10⁹ comparisons. A heap gives O(n log n), but <code>PriorityQueue.remove(Object)</code> is O(k), so the leaving element must be removed lazily (M12). A deque gives O(n).</p>
<p><b>Dominance.</b> Take two indices j &lt; i in the window with <code>nums[j] &lt;= nums[i]</code>. Every later window that still contains j also contains i, because windows move right and i is newer. So j can never again be the maximum of any window: it is dominated, and it can go. This is the monotonic stack's pop of lesson 11.3, with one difference: here the oldest candidates also expire when the window moves past them, at the other end. Removing at both ends is what a deque is for.</p>
<p><b>The invariant.</b> After step i, the deque holds, in increasing index order, exactly the indices j in the window <code>(i − k, i]</code> whose value is greater than every later value up to i. Their values therefore fall strictly from front to back, and the front is the window's maximum. One step makes three moves:</p>
<ol>
<li><b>drop dominated:</b> while <code>nums[back] &lt;= nums[i]</code>, <code>pollLast()</code>;</li>
<li><b>add:</b> <code>offerLast(i)</code>;</li>
<li><b>drop expired:</b> if the front index is <code>&lt;= i − k</code>, <code>pollFirst()</code>; then, once <code>i &gt;= k − 1</code>, the answer for the window ending at i is <code>nums[front]</code>.</li>
</ol>
<p>Store indices, not values: the expiry test compares positions, and with values you cannot tell an old copy of a number from a new one (the fix-the-bug task shows it). For the window <i>minimum</i>, flip the comparison to <code>nums[back] &gt;= nums[i]</code>.</p>
<p><b>Why it is O(n).</b> Every index is offered once and leaves at most once, from one end or the other, so the whole run makes at most 2n deque operations, O(1) amortised per step, whatever k is. Space is O(k): the deque never holds more than the window.</p>
<p><b>Two deques for a limit (1438).</b> The longest subarray in which <code>max − min &lt;= limit</code> is a variable window from lesson 6.4: validity is monotone, because a shorter window has a smaller or equal spread. To test validity in O(1), keep two deques over the window: a max deque with falling values and a min deque with rising values. Expand on the right and push into both; while the spread of the two fronts is above the limit, move <code>left</code> forward and drop a front whose index is the one leaving. Each index enters and leaves each deque once: O(n).</p>
<p><b>862 revisited.</b> Lesson 6.6 used a deque of start positions over prefix sums for the shortest subarray with sum at least k, values possibly negative. The same two kinds of removal are at work. <i>Front: finished.</i> If <code>prefix[j] − prefix[front] &gt;= k</code>, record <code>j − front</code> and drop the front: any later end gives that start a longer subarray. <i>Back: dominated.</i> If <code>prefix[back] &gt;= prefix[j]</code>, drop the back: j is a later start with a sum no larger, so every future end does at least as well, and shorter, with j. The invariant is that the starts have strictly increasing prefix sums from front to back.</p>
<p><b>A preview of DP optimisations.</b> Many DP transitions take the best of the last k states: <code>best[i] = gain[i] + max(best[i − k .. i − 1])</code>, for example "you may hop at most k stations". Computing that maximum by a scan makes the DP O(n · k); keeping the last k states in a monotonic deque makes it O(n). In the worked example, n = 10⁵ and k = 1000 take 99 499 500 comparisons the plain way and 199 998 deque operations with the deque. Module 23 returns to this technique, often called the monotone queue optimisation.</p>`,
  diagrams: [
    {
      id: "window-deque", title: "One step of the window-maximum deque",
      alt: "The array 7, 2, 6, 4, 5, 3 at indices 0 to 5, with k = 4. At step i = 4 the window is indices 1 to 4. Before the step the deque held indices 0, 2 and 3 with values 7, 6 and 4. The new value 5 drops index 3 (value 4) from the back, because it is older and smaller; index 4 is added at the back; index 0 (value 7) is dropped from the front because it has left the window. The deque is now indices 2 and 4, values 6 and 5, so the window maximum is 6.",
      svg: `<svg viewBox="0 0 580 250" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="30" y="30">nums, k = 4, step i = 4: window = indices 1..4</text>
<g>${N.map(nc).join("")}</g>
<text class="t-s" x="30" y="136">deque after the step (front on the left)</text>
${dc("2 (value 6)", 30, "c-hl")}${dc("4 (value 5)", 150, "c-box")}
<text class="t-s" x="290" y="166">dropped at the back: 3 (4 is not bigger than 5)</text>
<text class="t-s" x="290" y="186">dropped at the front: 0 (it left the window)</text>
<text class="t" x="30" y="228">front = index 2: the window's maximum is 6</text>
</svg>`
    }
  ],
  example: {
    title: "Steady delay stretches and a DP that needs a window maximum",
    tabs: [
      { label: "SteadyStretch.java", file: "practice/examples/m11-l5/SteadyStretch.java",
        output: "Average delay per day, limit 4 minutes:\n  right  0 (delay  4): window  0..0  max  4 min  4  best 1\n  right  1 (delay  9): window  1..1  max  9 min  9  best 1\n  right  2 (delay  7): window  1..2  max  9 min  7  best 2\n  right  3 (delay  6): window  1..3  max  9 min  6  best 3\n  right  4 (delay  8): window  1..4  max  9 min  6  best 4\n  right  5 (delay 12): window  4..5  max 12 min  8  best 4\n  right  6 (delay  3): window  6..6  max  3 min  3  best 4\n  right  7 (delay  5): window  6..7  max  5 min  3  best 4\n  right  8 (delay  6): window  6..8  max  6 min  3  best 4\n  right  9 (delay  4): window  6..9  max  6 min  3  best 4\n  right 10 (delay  2): window  6..10 max  6 min  2  best 5\n  right 11 (delay  7): window 11..11 max  7 min  7  best 5\nlongest steady stretch: 5 days (slow check: 5)\ndifferences from the slow version on 1000 random inputs: 0\n" },
      { label: "BestHops.java", file: "practice/examples/m11-l5/BestHops.java",
        output: "points [5, -3, -8, 4, -2, -6, 7, -1, 3], k = 3\nbest   [5, 2, -3, 9, 7, 3, 16, 15, 19]\nanswer 19, same as the plain DP: true\nplain DP: 21 comparisons; deque: 17 deque operations\nn = 100000, k = 1000: plain 99499500 comparisons, deque 199998 operations, same answer: true\n" }
    ],
    note: `<p>Run them with <code>java --source 21 SteadyStretch.java</code> and <code>java --source 21 BestHops.java</code>. In the first, the window jumps from 1..4 to 4..5 when the 12 arrives: left moves past every day whose delay is more than 4 minutes from 12, and each move drops a deque front only if that front is the day leaving. In the second, the deque front is the best state reachable in one hop; for 9 stations the two versions do similar work, but at n = 10⁵ and k = 1000 the plain DP needs about 500 times more steps.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Write the maximum of every window of size 3 in <code>[4, 2, 12, 3, 8, 1, 6]</code>, separated by spaces.</p>`,
      answer: "12 12 12 8 8", accept: ["12 12 12 8 8", "12, 12, 12, 8, 8", "[12, 12, 12, 8, 8]"],
      explain: `<p>The 12 at index 2 dominates everything before it and stays the front until it expires at i = 5, so the first three windows report 12. Then the front is the 8 (the 3 was dropped when 8 arrived), and it lasts for the last two windows. <code>WindowMaxPredict.java</code> prints <code>[12, 12, 12, 8, 8]</code>.</p>` },
    { type: "choose", q: `<p>Why may the window-maximum deque drop the back index j as soon as a value <code>nums[i] &gt;= nums[j]</code> arrives?</p>`,
      options: [
        { t: "Every later window that contains j also contains i, and nums[i] is at least as big, so j can never be a maximum again", ok: true, why: "That is the dominance argument: i is newer, so it stays in the window at least as long as j." },
        { t: "To keep the deque from holding more than k indices", ok: false, why: "The size bound follows from expiry at the front; dropping at the back is about dominance." },
        { t: "Because index j has left the window", ok: false, why: "Indices leave the window in age order, so expiry happens at the front, not at the back." },
        { t: "So that the deque stays sorted for a binary search", ok: false, why: "The deque is sorted, but nothing searches it: the answer is always at the front." }
      ] },
    { type: "fixbug", q: `<p>This window maximum stores <b>values</b> in the deque and expires the front when it equals the value leaving the window. For <code>[5, 5, 1]</code> with k = 2 it returns <code>[5, 1]</code> instead of <code>[5, 5]</code>. Fix the line that drops values from the back, keeping the value-based design.</p>`,
      code: "for (int i = 0; i < nums.length; i++) {\n    while (!dq.isEmpty() && dq.peekLast() <= nums[i]) dq.pollLast();\n    dq.offerLast(nums[i]);\n    if (i >= k && dq.peekFirst() == nums[i - k]) dq.pollFirst();\n    if (i >= k - 1) result[i - k + 1] = dq.peekFirst();\n}",
      answer: "while (!dq.isEmpty() && dq.peekLast() < nums[i]) dq.pollLast();",
      accept: ["while (!dq.isEmpty() && dq.peekLast() < nums[i]) dq.pollLast();", "while (!dq.isEmpty() && dq.peekLast() < nums[i]) dq.pollLast()", "dq.peekLast() < nums[i]"],
      explain: `<p>With <code>&lt;=</code>, the second 5 removes the first, so the deque holds one 5, the newer one. When index 0 leaves, its value 5 equals the front, and the newer 5, still inside the window, is removed instead. With <code>&lt;</code>, equal copies stay, one per index, and the expiry test removes the right one. <code>ValueDequeBug.java</code> prints <code>buggy: [5, 1], fixed: [5, 5]</code>. Storing indices avoids the question altogether, and the comparison <code>Integer == Integer</code> in a value-based deque is a trap of its own outside −128 to 127.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m11-l5/WindowMaxPredict.java", run: true, output: "[12, 12, 12, 8, 8]\n" },
    { file: "practice/examples/m11-l5/ValueDequeBug.java", run: true, output: "buggy: [5, 1], fixed: [5, 5]\n" }
  ],
  mistakes: [
    { mistake: `<p>Expiring the front one step late, with <code>peekFirst() &lt; i − k</code>.</p>`,
      fix: `<p>The window ending at i starts at i − k + 1, so index i − k is already outside it. Write <code>&lt;= i − k</code>; on <code>[3, 1, 1]</code> with k = 2 the late version reports 3 for the window <code>[1, 1]</code> (P0239#w1).</p>` },
    { mistake: `<p>Dropping at most one dominated index from the back, with <code>if</code>.</p>`,
      fix: `<p>A big new value can make many older values useless at once. With <code>if</code>, the deque stops being sorted, and the front is no longer the maximum: <code>[2, 1, 3]</code> with k = 3 reports 2 (P0239#w2).</p>` },
    { mistake: `<p>Using a <code>PriorityQueue</code> and removing the leaving element with <code>remove(Object)</code>.</p>`,
      fix: `<p>A heap is not sorted, so <code>remove(Object)</code> searches it linearly: O(k) per step, O(n · k) in all (P0239#w3). Use the deque, or a heap of (value, index) pairs with lazy deletion: skip a top whose index has left the window.</p>` },
    { mistake: `<p>Storing values instead of indices, then expiring "the front if it equals the leaving value".</p>`,
      fix: `<p>With equal values the front may be a newer copy that is still inside the window. Store indices and test <code>front &lt;= i − k</code>; if you must store values, keep equal copies by dropping only strictly smaller ones.</p>` },
    { mistake: `<p>In 862, keeping starts whose prefix sum is not smaller than the newest one.</p>`,
      fix: `<p>Without the back rule the prefix sums in the deque stop increasing, and the front test can stop at a start that does not reach k while a better start waits behind it (P0862#w2). Drop the back while <code>prefix[back] &gt;= prefix[j]</code>.</p>` }
  ],
  production: `<p>Rolling maximums and minimums over a stream are everyday monitoring and trading features: "peak latency over the last five minutes", "highest price in the last 50 ticks", "lowest free capacity in the last hour" for an autoscaler. A rolling maximum keyed per service or per symbol needs O(1) work per event and memory bounded by the window, which is exactly the deque's profile; time-based windows evict by timestamp instead of by index. In a Rail Saathi operations dashboard the same deque reports the peak platform load in every three-hour window, and the two-deque window answers the punctuality report "the longest run of days in which a train's delay stayed within a five-minute band". Inside algorithms, the deque turns DP transitions over the last k states from O(k) into O(1) amortised, the technique module 23 uses for bounded-hop costs.</p>`,
  deeper: `<p><b>A queue with a maximum, from two stacks.</b> Lesson 11.1 built a queue from two stacks, and lesson 11.2 a stack that knows its maximum. Combine them: two max-stacks make a queue whose maximum is the larger of the two tops, O(1) amortised per operation. It is an alternative to the deque that also works for any associative operation (minimum, gcd, a matrix product), where a "dominated" element does not exist; CP-Algorithms describes both methods.</p>
<p><b>Static ranges of any length.</b> When the windows have different sizes and the array does not change, a sparse table answers any range maximum in O(1) after O(n log n) preprocessing (M24). The deque wins when the window slides monotonically: both ends only move right.</p>
<p><b>Why the two rules of 862 are safe.</b> <i>Front:</i> once start s reaches k at end j, any later end j' &gt; j gives s a longer subarray, so s cannot improve the answer and can be dropped. <i>Back:</i> if <code>prefix[s] &gt;= prefix[j]</code> with s &lt; j, then for every future end e, <code>prefix[e] − prefix[j] &gt;= prefix[e] − prefix[s]</code> and <code>e − j &lt; e − s</code>, so j is at least as good and strictly shorter. Each position enters and leaves once: O(n).</p>
<p><b>More DP with a deque.</b> Jump Game VI (1696) is the maximisation in the worked example; Constrained Subsequence Sum (1425) allows skipping and takes <code>max(0, …)</code>; Max Value of Equation (1499) keeps <code>y − x</code> in the deque and expires points by distance. The pattern in all of them: the transition reads the best of a range of earlier states whose two ends only move forward.</p>`,
  interview: {
    answer: `<p>"I'd keep a deque of indices whose values strictly decrease from front to back, so the front is always the maximum of the current window. For each index i I do three things. While the value at the back is less than or equal to nums[i], I pop the back: that element is older and not bigger, so every later window that contains it also contains i, and it can never be the maximum again. Then I add i at the back. Then, if the front index is at most i minus k, it has slid out of the window, so I remove it from the front. Once i reaches k minus one, the front is the answer for the window ending at i. The invariant is that the deque holds, in index order, exactly the window's indices that are bigger than everything after them. Each index is added once and removed at most once, so it's O(n) in total with O(k) extra space, against O(n k) for rescanning. I store indices, not values, because the expiry test needs positions. I'd test k equal to 1, k equal to n, equal values, and strictly rising and falling arrays."</p>`,
    followups: [
      { q: "How would you find the longest subarray whose max and min differ by at most a limit?", a: "A variable window with two deques: a decreasing one for the maximum and an increasing one for the minimum. Expand on the right; while the two fronts differ by more than the limit, move left and drop any front whose index is left. O(n), because each index enters and leaves each deque once." },
      { q: "Why not a TreeMap or a heap?", a: "Both work in O(n log n): a TreeMap of counts gives the max with lastKey, and a heap with lazy deletion skips expired tops. The deque is O(n) and needs no extra objects per element, but the TreeMap version is easier to adapt when you also need medians or ranks." }
    ]
  },
  recall: {
    line: "Window max: drop the back while nums[back] <= nums[i], add i, drop the front if it is <= i − k, read the front. Indices, not values; each enters and leaves once, O(n).",
    cards: [
      { front: "Which statement cue points to a monotonic deque?", back: "The max or min of every window of size k, a window whose validity depends on its max and min, or a DP whose transition takes the best of the last k states." },
      { front: "Invariant of the window-maximum deque?", back: "After step i it holds, in increasing index order, exactly the indices in (i − k, i] that are greater than every later value up to i; values fall from front to back and the front is the maximum." },
      { front: "Cost of the sliding window maximum with a deque?", back: "Each index is offered once and polled at most once: at most 2n deque operations, O(n) time, O(k) space for the deque." },
      { front: "Java trap in the deque: which end and which test?", back: "Dominated items leave with pollLast, expired ones with pollFirst; expire when front <= i − k. Store indices: values cannot tell an old copy from a new one, and Integer == fails above 127." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Minimum stack / minimum queue", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" },
    { title: "USACO Guide: Sliding Window", url: "https://usaco.guide/gold/sliding-window" },
    { title: "Java SE 21 API: ArrayDeque (offerLast, pollFirst, peekLast)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" }
  ],
  quick: [
    { type: "single", q: "During the window-maximum scan with k = 4, at step i = 9 the deque's front index is 5. What happens to it?",
      options: [
        { t: "It is removed: 5 <= 9 − 4, so it is outside the window 6..9", ok: true, why: "The window ending at 9 starts at 9 − 4 + 1 = 6, so index 5 has left." },
        { t: "It stays: it is removed only when it is smaller than i − k", ok: false, why: "That is the one-step-late slip; index i − k is already outside the window (P0239#w1)." },
        { t: "It is removed only if nums[9] is bigger", ok: false, why: "That is the dominance rule at the back; expiry depends only on the index." }
      ] },
    { type: "short", q: "At most how many deque operations (offers plus polls) does the sliding window maximum make for an array of n elements? (Write an expression in n.)",
      answers: ["2n", "2 * n", "2*n", "2 n"], why: "Each index is offered once and polled at most once, from either end." },
    { type: "single", q: "For the longest subarray with max − min <= limit, which structures keep the validity check O(1)?",
      options: [
        { t: "A decreasing deque for the maximum and an increasing deque for the minimum", ok: true, why: "Their fronts are the window's max and min; each index enters and leaves each deque once." },
        { t: "One decreasing deque", ok: false, why: "It gives the maximum only; the minimum needs its own deque." },
        { t: "A prefix-sum array", ok: false, why: "Sums say nothing about the spread between the largest and smallest values." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The maximum (or minimum) of every window of size k\"",
      "A window whose validity depends on its max and min, such as max − min <= limit",
      "A DP whose transition takes the best of the last k states: \"at most k steps\", \"within distance k\"",
      "Shortest subarray with sum at least k when values may be negative (a deque over prefix sums)"
    ],
    not: [
      "Not when nothing expires (the next greater element for every index): a plain monotonic stack (11.3)",
      "Not for the sum or count of a window: a running total does it in O(1) (6.3)",
      "Not when the windows have arbitrary, unrelated ranges given as queries: a sparse table or segment tree (M24)"
    ]
  },
  idea: "Keep the window's candidates in a deque in sorted order: a newer value removes the older values it dominates from the back, and the window removes expired indices from the front, so the front is always the answer.",
  invariant: "// deque: indices of (i - k, i] in increasing order, each greater than every later value up to i; front = window max",
  correctness: `<p><b>Loop invariant.</b> After step i, the deque holds, in increasing index order, exactly the indices j with <code>i − k &lt; j &lt;= i</code> such that <code>nums[j] &gt; nums[m]</code> for every m with <code>j &lt; m &lt;= i</code>.</p>
<p><i>Initialisation:</i> before step 0 nothing has been read and the deque is empty.</p>
<p><i>Maintenance:</i> at step i, an index j at the back with <code>nums[j] &lt;= nums[i]</code> no longer satisfies the condition, because i is later and not smaller; the indices in front of it have larger values, so the indices that fail are exactly a block at the back, and the while loop removes exactly that block. Every index that stays is greater than <code>nums[i]</code>, so it still satisfies the condition, and i itself satisfies it trivially, so it is added at the back. The only index that can leave the window at step i is i − k; it is the oldest, so if it is in the deque it is at the front, and the expiry test removes it.</p>
<p><i>Answer:</i> the front is the oldest surviving index in the window. Let m be the position of the window's maximum, the last one if it appears several times; no later value in the window is as big, so m is in the deque. Every index before m in the deque would need a value greater than <code>nums[m]</code>, impossible inside the window. So the front is m, and <code>nums[front]</code> is the window maximum.</p>
<p><b>Two deques (1438).</b> The same invariant holds for the max deque and, with the comparison flipped, for the min deque, over the window <code>[left, right]</code>; the fronts are its max and min. Validity is monotone (a subwindow of a valid window is valid), so the variable-window argument of lesson 6.4 shows that the left end found for each right end is the smallest valid one, and the longest window is recorded.</p>`,
  cost: `<p><b>Time.</b> n iterations; each index is offered once and polled at most once, from the back or the front, so the inner while loop runs at most n times in total. <code>ArrayDeque</code>'s <code>offerLast</code>, <code>pollFirst</code>, <code>pollLast</code>, <code>peekFirst</code> and <code>peekLast</code> are O(1) amortised, so the scan is O(n), O(1) amortised per step, independent of k. <b>Space:</b> the deque holds at most k indices (they are all inside the window), plus n − k + 1 results. Each stored index above 127 is a boxed <code>Integer</code>; for n in the millions an <code>int[]</code> ring with head and tail indices (lesson 11.1) avoids that.</p>
<p><b>Variants.</b> 1438 runs two deques over one variable window: O(n) time, O(n) space in the worst case (a sorted array keeps every index in one deque). 862 builds an O(n) <code>long[]</code> prefix array and runs the deque once: O(n) time and space. The DP preview does O(1) amortised deque work per state instead of O(k): O(n) in total, against n · k for the plain transition.</p>`,
  template: {
    file: "practice/templates/m11-l5.java",
    varies: `<p>What varies: <b>what "dominated" means</b> (smaller or equal for a maximum, larger or equal for a minimum, a larger or equal prefix sum for 862, a smaller or equal DP value); <b>what expires</b> and when (an index more than k back, a left pointer that moved, a timestamp too old); and <b>where the answer is read</b> (the front after expiry for a window, the front before the update for a DP transition). The two ends never vary: dominated items leave at the back, expired ones at the front.</p>`
  },
  trace: {
    widget: "stack", engine: "window-max",
    input: { nums: [1, 3, 3, 2, 5, 1, 4, 2], k: 3 },
    intro: `<p>Before each step, predict whether the back index is dropped, which index leaves from the front, and what the window maximum is. Watch the two 3s: the second one removes the first, because it is newer and not smaller. At the end, compare the number of offers and polls with 2n.</p>`,
    second: { input: { nums: [5, 1, 4, 2, 3], k: 3 }, columns: ["i", "window", "result"],
      intro: `<p>Now trace <code>[5, 1, 4, 2, 3]</code> with k = 3 without the visualiser. Write one row after each change: a drop at the back, an add, a drop at the front, or a new result. Write the deque front first, and the result array as it stands (Java fills it with zeros until each window's maximum is written).</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the sliding window maximum in order and indent it",
    lines: [
      { code: "ArrayDeque<Integer> dq = new ArrayDeque<>();", indent: 0 },
      { code: "for (int i = 0; i < n; i++) {", indent: 0 },
      { code: "while (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();", indent: 1 },
      { code: "dq.offerLast(i);", indent: 1 },
      { code: "if (dq.peekFirst() <= i - k) dq.pollFirst();", indent: 1 },
      { code: "if (i >= k - 1) result[i - k + 1] = nums[dq.peekFirst()];", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (dq.peekFirst() < i - k) dq.pollFirst();", indent: 1, defect: "off-by-one", why: "Index i − k is already outside the window, so the old maximum survives one step too long (P0239#w1)." },
      { code: "if (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();", indent: 1, defect: "invariant", why: "One drop is not enough: values stop falling from front to back, and the front is no longer the maximum (P0239#w2)." },
      { code: "dq.offerFirst(i);", indent: 1, defect: "collection-trap", why: "The newest index belongs at the back; adding it at the front puts it where expiry and the answer are read." }
    ]
  },
  ladder: {
    warmup: ["P0239"],
    core: ["P1438"],
    stretch: ["P0862"],
    disguised: ["RS24"],
    deeper: [
      { title: "CSES 3221 Sliding Window Minimum", url: "https://cses.fi/problemset/task/3221" },
      { title: "CSES 1644 Maximum Subarray Sum II (a deque over prefix sums with a length range)", url: "https://cses.fi/problemset/task/1644" }
    ]
  },
  bugs: [{ ref: "P0239#w1" }, { ref: "P0239#w2" }, { ref: "P0239#w3" }, { ref: "P0862#w2" }],
  whatIf: [
    { q: "What if the window is defined by time (the last 60 seconds) instead of k elements?", a: "Expire by timestamp: poll the front while its time is at most now − 60. Dominance at the back is unchanged, so each event is still offered and polled once: O(1) amortised per event." },
    { q: "What if you need the median of each window instead of the maximum?", a: "A median has no dominance rule, so the deque cannot help. Use two heaps with lazy deletion or two TreeMaps of counts (M12), O(n log k)." },
    { q: "What if the windows are queries with arbitrary ends that do not move monotonically?", a: "The deque needs both ends to move forward. For static data, a sparse table answers each range maximum in O(1) after O(n log n); with updates, a segment tree in O(log n) (M24)." },
    { q: "What if the DP transition takes the best of all earlier states that satisfy a condition, not the last k?", a: "If the condition is a range of indices whose ends both move forward, the deque still works; otherwise a heap with lazy deletion or a segment tree over the states is the tool." }
  ],
  contrast: {
    pattern: "heap",
    text: `<p><b>Monotonic deque or heap?</b> Both can give the maximum of a changing set. A heap handles any insertions and removals of the best element, at O(log n) per operation, and removes other elements only lazily. A deque is O(1) amortised but needs two extra facts: items arrive in order, and they leave in the same order (a window that slides), so a newer, larger item makes older, smaller ones useless. Cue: "every window of size k" or "the last k states" means a deque; "repeatedly take the best of everything inserted so far" means a heap.</p>`
  }
};
