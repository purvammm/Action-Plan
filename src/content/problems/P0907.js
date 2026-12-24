export default {
  id: "P0907",
  source: "LeetCode 907",
  site: "leetcode",
  num: 907,
  title: "Sum of Subarray Minimums",
  url: "https://leetcode.com/problems/sum-of-subarray-minimums/",
  difficulty: "Medium",
  tier: 1,
  minutes: 45,
  patterns: ["monotonic-stack"],
  module: "m11",

  contract: `<p>You get an array <code>arr</code> of positive integers. Take every contiguous, non-empty subarray, find its minimum, and add up all these minimums. Return the total modulo 10⁹ + 7. A subarray in which the minimum value appears several times still contributes that value once.</p>`,
  clarify: [
    { q: "How many subarrays are there?", a: "n(n + 1)/2, about 4.5·10⁸ when n = 3·10⁴. Listing them one by one is at the edge of what fits in the time limit." },
    { q: "If the minimum appears twice in a subarray, does it count twice?", a: "No. [2, 2] has three subarrays, [2], [2] and [2, 2], so the answer is 6. Getting this right is the hard part of the fast method." },
    { q: "Why the modulo, and where can overflow happen?", a: "The true total can reach about 4.5·10⁸ × 3·10⁴ ≈ 1.35·10¹³, far beyond an int. Reduce modulo 10⁹ + 7 as you add, and compute each element's share in long: one share alone can be about 7·10¹²." },
    { q: "Can values be zero or negative?", a: "No, every value is between 1 and 3·10⁴." }
  ],
  constraints: `<p>1 ≤ <code>arr.length</code> ≤ 3·10⁴ · 1 ≤ <code>arr[i]</code> ≤ 3·10⁴ · return the sum modulo 10⁹ + 7</p>`,
  target: `<p>With n = 3·10⁴ there are about 4.5·10⁸ subarrays, so the O(n²) scan with a running minimum does 4.5·10⁸ steps: near the limit for Java, with no margin. The target is O(n): each element is handled a constant number of times by monotonic stacks. Every product <code>value × left × right</code> must be computed in <code>long</code>, because it can reach about 3·10⁴ × 1.5·10⁴ × 1.5·10⁴ ≈ 7·10¹².</p>`,
  handExample: {
    input: "arr = [2, 3, 2]",
    answer: "13",
    accept: ["13"],
    explain: `<p>The six subarrays are [2], [2, 3], [2, 3, 2], [3], [3, 2] and [2], with minimums 2, 2, 2, 3, 2 and 2, which add up to 13. In [2, 3, 2] the minimum 2 appears twice but is counted once.</p>`
  },
  six: {
    contract: "The sum of the minimums of all n(n + 1)/2 subarrays, modulo 10⁹ + 7; a repeated minimum counts once per subarray.",
    constraints: "n ≤ 3·10⁴ and values ≤ 3·10⁴: O(n) or O(n log n); products in long; reduce modulo 10⁹ + 7.",
    example: "[3, 1, 2] → 9; [2, 2] → 6; [2, 3, 2] → 13.",
    brute: "For each start, extend the end with a running minimum and add it: O(n²) ≈ 4.5·10⁸ steps, O(1) space.",
    bottleneck: "Ask the question the other way round: in how many subarrays is arr[i] the minimum? That number is left[i] × right[i], from the nearest smaller elements on each side, which monotonic stacks find in O(n).",
    invariant: "Every subarray is credited to exactly one index, the rightmost position of its minimum: a strict boundary on the left (previous strictly smaller) and a non-strict one on the right (next smaller or equal). Strict on both sides counts equal minimums twice; non-strict on both sides misses them."
  },
  hints: {
    h1: `<p>Turn the sum around. Instead of finding the minimum of every subarray, fix one element and ask: in how many subarrays is it the minimum?</p>`,
    h2: `<p><code>arr[i]</code> is the minimum of <code>[l, r]</code> when every element in it is at least <code>arr[i]</code>. So <code>l</code> can move left until the nearest smaller element, and <code>r</code> right until the nearest smaller element on that side. Now look at [2, 2]: which of the two 2s should own the subarray [2, 2]?</p>`,
    idea: `<p>The answer is the sum of <code>arr[i] × left[i] × right[i]</code>, where <code>left[i] = i − (nearest index on the left with a strictly smaller value)</code> and <code>right[i] = (nearest index on the right with a smaller or equal value) − i</code>, using −1 and n when there is none. Compute both arrays with a monotonic stack each, multiply in <code>long</code>, and reduce modulo 10⁹ + 7 after every addition.</p>`
  },
  steps: [
    { label: "Count instead of listing", html: `<p>The answer equals the sum over <code>i</code> of <code>arr[i]</code> times the number of subarrays that have <code>arr[i]</code> as their minimum. This is the <i>contribution technique</i>: each element contributes its value once for every subarray it is responsible for.</p>` },
    { label: "Left boundary: previous strictly smaller", html: `<p>Scan left to right with a stack of indices, popping while <code>arr[top] &gt;= arr[i]</code>. The top that remains is the nearest index on the left with a strictly smaller value (or none, −1). So <code>left[i] = i − top</code> start positions keep <code>arr[i]</code> the minimum, including starts that move over equal values.</p>` },
    { label: "Right boundary: next smaller or equal", html: `<p>Scan right to left, popping only while <code>arr[top] &gt; arr[i]</code>. The top that remains is the nearest index on the right with a smaller <i>or equal</i> value (or none, n), and <code>right[i] = top − i</code>. Stopping at an equal value on this side, and only on this side, is what makes each subarray belong to exactly one copy of its minimum: the rightmost one.</p>` },
    { label: "Add the contributions safely", html: `<p>For each <code>i</code>, compute <code>(long) arr[i] * left[i] * right[i]</code>: the cast comes first, so the whole product is done in <code>long</code>. Add it to <code>sum</code> and reduce modulo 10⁹ + 7 each time, so <code>sum</code> stays below 10⁹ + 7 and the final cast to <code>int</code> is safe.</p>` }
  ],
  correctness: `<p><b>Who owns a subarray.</b> Let <code>p(i)</code> be the nearest index left of <code>i</code> with a strictly smaller value (−1 if none) and <code>q(i)</code> the nearest index right of <code>i</code> with a smaller or equal value (n if none). Index <code>i</code> owns exactly the subarrays <code>[l, r]</code> with <code>p(i) &lt; l ≤ i ≤ r &lt; q(i)</code>. In such a subarray, every element left of <code>i</code> is at least <code>arr[i]</code> and every element right of <code>i</code> is strictly greater, so <code>arr[i]</code> is the minimum and <code>i</code> is its <i>rightmost</i> position. Conversely, if <code>arr[i]</code> is the minimum of <code>[l, r]</code> and <code>i</code> is its rightmost position, then <code>l &gt; p(i)</code> (otherwise a strictly smaller element would be inside) and <code>r &lt; q(i)</code> (otherwise there would be a smaller element, or an equal one further right). Every subarray has exactly one rightmost minimum position, so it is owned by exactly one index, and index <code>i</code> owns <code>left[i] × right[i]</code> subarrays because <code>l</code> and <code>r</code> are chosen independently.</p>
<p><b>The stacks find p and q.</b> In the left-to-right pass the stack's values strictly increase from bottom to top, because every value at least as large as <code>arr[i]</code> is popped before <code>i</code> is pushed. Any index between <code>p(i)</code> and <code>i</code> is at least <code>arr[i]</code>, so it is either popped now or was popped earlier by something no larger than itself; <code>p(i)</code> itself was never popped, since everything after it up to <code>i</code> is at least <code>arr[i]</code> &gt; <code>arr[p(i)]</code>. So after the pops the top is <code>p(i)</code>. The right-to-left pass is the mirror image with <code>&gt;</code>, which leaves equal values on the stack and so finds <code>q(i)</code>.</p>
<p><b>The sum.</b> The answer is the sum of <code>arr[i] × left[i] × right[i]</code>. Reducing modulo 10⁹ + 7 after each addition gives the same final residue as reducing once at the end, because (a + b) mod M = ((a mod M) + b) mod M.</p>`,
  complexity: `<p><b>Time:</b> three passes over n indices. In each stack pass every index is pushed once and popped at most once, so the inner loops run at most n times in total per pass; <code>ArrayDeque</code> push, pop and peek are O(1). The final pass does one multiplication and one modulo per index. Total O(n).</p>
<p><b>Space:</b> O(n): two <code>int</code> arrays and a stack of up to n boxed <code>Integer</code> indices. Arithmetic: <code>sum</code> stays below 10⁹ + 7 and a single contribution is below about 7·10¹², so the <code>long</code> never overflows.</p>`,
  traceNote: `<p>Each row is one index of the final loop. The two 1s show the tie rule. Index 1 gets 2 right choices, because the equal 1 at index 3 stops it. Index 3 can extend left over index 1, so it gets 4 left choices and 1 right choice. Together they own the eight subarrays whose minimum is 1, each exactly once; [2, 1, 2, 1] and [1, 2, 1] belong to index 3.</p>`,
  wrong: [
    {
      id: "w1", label: "Strict boundaries on both sides", defect: "edge-case",
      find: "            while (!stack.isEmpty() && arr[stack.peek()] > arr[i]) stack.pop();",
      replace: "            while (!stack.isEmpty() && arr[stack.peek()] >= arr[i]) stack.pop();   // strict on both sides",
      why: `<p>Now both copies of an equal minimum can extend over each other, so each one claims every subarray that contains both. In [2, 2] the subarray [2, 2] is counted by both 2s and the answer comes out as 8 instead of 6. With distinct values both versions agree, which is why random tests with a wide value range rarely catch it.</p>`,
      test: { a: [[2, 2]], e: 6 }, stress: true
    },
    {
      id: "w2", label: "Non-strict boundaries on both sides", defect: "edge-case",
      find: "            while (!stack.isEmpty() && arr[stack.peek()] >= arr[i]) stack.pop();",
      replace: "            while (!stack.isEmpty() && arr[stack.peek()] > arr[i]) stack.pop();    // non-strict on both sides",
      why: `<p>This is the usual "fix" for double counting, applied to both passes: now each copy of an equal minimum stops at the other one, so a subarray that contains both belongs to neither. [2, 2] gives 4 instead of 6. One side must be strict and the other non-strict, so that exactly one copy (here the rightmost) owns each subarray.</p>`,
      test: { a: [[2, 2]], e: 6 }, stress: true
    },
    {
      id: "w3", label: "Multiplying in int before widening", defect: "overflow",
      find: "            long contribution = (long) arr[i] * left[i] * right[i];   // up to about 7 * 10^12: needs long",
      replace: "            long contribution = arr[i] * left[i] * right[i];          // int arithmetic, widened too late",
      why: `<p>The variable is a <code>long</code>, but the right-hand side is evaluated in <code>int</code> and only the overflowed result is widened. In test 13, the 29 999 in the middle of 600 values of 30 000 is the minimum of 301 × 301 subarrays, so its share is 29 999 × 90 601 ≈ 2.7·10⁹, above 2³¹ − 1; it wraps to a negative number and the answer is wrong. Cast the first factor: <code>(long) arr[i] * left[i] * right[i]</code>.</p>`,
      testIndex: 13
    }
  ],
  variations: [
    `<p><b>One pass:</b> pop with <code>&gt;=</code> and add a sentinel 0 at index n. When index <code>j</code> is popped at <code>i</code>, the new top is <code>p(j)</code> and <code>i</code> is <code>q(j)</code>, so its share is <code>arr[j] × (j − top) × (i − j)</code>, the same pattern as Largest Rectangle in Histogram (LeetCode 84).</p>`,
    `<p><b>Sum of Subarray Ranges (LeetCode 2104):</b> the sum of (maximum − minimum) over all subarrays is the sum of maximums minus the sum of minimums. Compute the maximums with every comparison flipped, keeping one side strict and the other non-strict.</p>`,
    `<p><b>Maximum Subarray Min-Product (LeetCode 1856):</b> for each element as the minimum, take its widest range from the same two boundaries and multiply by the range's sum from prefix sums; maximise instead of adding up.</p>`,
    `<p><b>A DP view:</b> let <code>dp[i]</code> be the sum of minimums of the subarrays ending at <code>i</code>. With <code>j = p(i)</code>, <code>dp[i] = dp[j] + arr[i] × (i − j)</code>; the answer is the sum of <code>dp</code>. It uses the same stack and the same strictness choice.</p>`
  ],
  explain: `<p>"Listing all subarrays is about four and a half times ten to the eight, so I turn the sum around: for each element I count the subarrays in which it's the minimum and add value times count. An element is the minimum of a subarray when the subarray doesn't reach a smaller element on either side, so the count is the number of choices for the left end times the number of choices for the right end. I get the nearest smaller element on each side with two monotonic-stack passes. The trap is equal values: if the minimum appears twice, the subarray must be counted once, so I make one side strict and the other not: previous strictly smaller on the left, next smaller or equal on the right. Then every subarray belongs to the rightmost copy of its minimum. Each share can be around seven times ten to the twelve, so I multiply in long with the cast on the first factor, and I reduce modulo ten to the nine plus seven after every addition. It's O(n) time and O(n) space. I'd test [2, 2], all equal values, and a long run of large values around one slightly smaller value, to check the overflow."</p>`,
  followups: [
    { q: "How would you get the sum of subarray maximums instead?", a: "Flip every comparison: previous strictly greater on the left, next greater or equal on the right, so the stacks keep decreasing values. The tie rule is unchanged: one side strict, the other not." },
    { q: "Can you do it in one pass?", a: "Yes. Pop with >= and run one extra step with value 0 at index n. When j is popped at i, the new top is j's previous strictly smaller index and i is its next smaller-or-equal index, so j's share is known right then: arr[j] × (j − top) × (i − j)." }
  ],
  insight: {
    trigger: "A sum or count over all subarrays of their minimum or maximum, with n too large to list the subarrays.",
    technique: "Contribution technique: each element adds value × (choices of left end) × (choices of right end), with both boundaries from monotonic stacks.",
    invariant: "Every subarray is credited to exactly one position of its minimum (the rightmost): previous strictly smaller on the left, next smaller or equal on the right.",
    trap: "Strict on both sides double-counts equal minimums, non-strict on both sides drops them, and an int product overflows before it is widened to long."
  },
  related: ["P0084", "P0739", "P0901", "P0503"]
};
