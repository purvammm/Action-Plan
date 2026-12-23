export default {
  id: "P0410",
  source: "LeetCode 410",
  site: "leetcode",
  num: 410,
  title: "Split Array Largest Sum",
  url: "https://leetcode.com/problems/split-array-largest-sum/",
  difficulty: "Hard",
  tier: 1,
  minutes: 45,
  patterns: ["binary-search-answer", "greedy"],
  module: "m08",

  contract: `<p>You get an array <code>nums</code> of non-negative integers and an integer <code>k</code>. Cut the array into exactly <code>k</code> non-empty contiguous pieces. Among all such cuts, find one whose largest piece sum is as small as possible, and return that largest sum. The order of the values never changes; you only choose where to cut.</p>`,
  clarify: [
    { q: "Must every piece be non-empty, and must there be exactly k pieces?", a: "Yes to both. Because k ≤ n, a cut into fewer pieces can always be refined into exactly k without raising the largest sum, which is what makes the check \"at most k pieces\" safe." },
    { q: "Can values be zero?", a: "Yes, values lie in [0, 10⁶]. With all zeros the answer is 0." },
    { q: "Can the sums overflow an int?", a: "No: the total is at most 1000 × 10⁶ = 10⁹ < 2³¹ − 1. A piece sum plus one more value stays below 1.001·10⁹." },
    { q: "Do I return the cut positions?", a: "No, only the smallest possible largest sum." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 1000 · 0 ≤ <code>nums[i]</code> ≤ 10⁶ · 1 ≤ <code>k</code> ≤ min(50, <code>nums.length</code>).</p>`,
  target: `<p>Trying every cut means choosing k − 1 of the n − 1 gaps: C(999, 49) ways, astronomically many. A DP over (pieces, prefix) is O(k·n²) = 5·10⁷ steps, which passes. Binary search on the answer is simpler and faster: the answer lies in [max, total] ≤ 10⁹, about 30 checks of O(n) each, 3·10⁴ steps.</p>`,
  handExample: {
    input: "nums = [6, 1, 3, 5, 2], k = 2",
    answer: "10",
    accept: ["10", "ten"],
    explain: `<p>The cuts are [6] | [1, 3, 5, 2] → max(6, 11) = 11, [6, 1] | [3, 5, 2] → max(7, 10) = 10, [6, 1, 3] | [5, 2] → max(10, 7) = 10, and [6, 1, 3, 5] | [2] → 15. The smallest largest sum is 10.</p>`
  },
  six: {
    contract: "Cut nums into exactly k non-empty contiguous pieces so that the largest piece sum is as small as possible; return that sum.",
    constraints: "n ≤ 1000, values ≤ 10⁶, k ≤ 50: the total fits in an int; the answer lies in [max, total].",
    example: "[6, 1, 3, 5, 2], k = 2 → 10 ([6, 1] | [3, 5, 2]).",
    brute: "Try every set of k − 1 cut positions: C(n − 1, k − 1) cuts, each costing O(n). Exponential in k.",
    bottleneck: "Instead of searching over cuts, guess the answer. For a guessed limit, greedy cutting tells the fewest pieces needed, and a larger limit never needs more pieces.",
    invariant: "No cut has a largest sum below lo, and limit hi is achievable. The check must count pieces with > (a piece may equal the limit) and accept at most k pieces, not exactly k."
  },
  hints: {
    h1: `<p>Instead of choosing the cuts, guess the answer. If someone told you "no piece may exceed S", could you decide quickly whether k pieces are enough?</p>`,
    h2: `<p>For a limit S, cut greedily: extend the current piece while its sum stays at most S, and start a new piece otherwise. This gives the fewest pieces possible. How does that count change as S grows, and why is "at most k pieces" the right test?</p>`,
    idea: `<p>Binary search S over <code>[max(nums), sum(nums)]</code>. For <code>mid</code>, count greedy pieces; if the count is at most k, set <code>hi = mid</code>, otherwise <code>lo = mid + 1</code>. Return <code>lo</code>.</p>`
  },
  steps: [
    { label: "Turn the question around", html: `<p>Ask a yes/no question about a limit S: "can the array be cut into k pieces with every piece sum at most S?" The answer to the problem is the smallest S with a yes.</p>` },
    { label: "Check one limit greedily", html: `<p><code>piecesNeeded(nums, S)</code>: start with one piece and sum 0; for each value, if adding it would make the sum exceed S, start a new piece; then add the value. If the count is at most k, the answer to the question is yes, because pieces can be split further until there are exactly k.</p>` },
    { label: "Argue monotonicity and bound S", html: `<p>A cut that respects S also respects any larger limit, so the answers are no, then yes. Every piece sum is at least 0 and some piece contains the largest value, so S ≥ max; with S = total one piece suffices. Search <code>[max, total]</code>.</p>` },
    { label: "Binary search on S", html: `<p>The same template as 704 and 1011: <code>mid = lo + (hi − lo) / 2</code>; if <code>piecesNeeded(mid) &lt;= k</code>, <code>hi = mid</code>, otherwise <code>lo = mid + 1</code>. Return <code>lo</code>.</p>` }
  ],
  correctness: `<p><b>Greedy needs the fewest pieces.</b> For a limit S ≥ max, let g<sub>j</sub> and p<sub>j</sub> be how many values the greedy cut and any other valid cut have covered after j pieces. By induction g<sub>j</sub> ≥ p<sub>j</sub>: the other cut's piece j + 1 covers p<sub>j</sub> … p<sub>j+1</sub> − 1 within S, the greedy piece starts no later, so the values from g<sub>j</sub> to p<sub>j+1</sub> − 1 also fit, and greedy takes at least those. So greedy uses the fewest pieces.</p>
<p><b>"At most k" equals "exactly k".</b> If greedy needs p ≤ k pieces, then because n ≥ k some piece has two or more values whenever p &lt; k; splitting it gives two non-empty pieces whose sums are no larger (values are non-negative). Repeating reaches exactly k pieces, all within S. Conversely, a cut into exactly k pieces within S shows greedy needs at most k.</p>
<p><b>Monotonicity and bounds.</b> A valid cut for S is valid for every S′ &gt; S, so the predicate is false, then true. No cut can beat max (the piece containing the largest value), and S = total is always achievable.</p>
<p><b>Search.</b> Invariant: every limit below lo is impossible and hi is possible. It holds at the start, each branch keeps it by monotonicity, and <code>lo ≤ mid &lt; hi</code> shrinks the range, so the loop ends with lo = hi, the smallest possible limit, which is the answer.</p>`,
  complexity: `<p><b>Time.</b> One pass for max and total, then at most ⌈log₂ 10⁹⌉ = 30 iterations of an O(n) greedy check: O(n log total), about 3·10⁴ steps for n = 1000. The DP alternative costs O(k·n²) = 5·10⁷.</p>
<p><b>Space.</b> O(1): the check keeps a piece count and a running sum.</p>`,
  traceNote: `<p>The search starts at <code>lo = 10</code> (the largest value) and <code>hi = 32</code> (the total). The row for 17 needs three pieces, so 17 is impossible and <code>lo</code> becomes 18, which the row before had already shown to be possible.</p>`,
  wrong: [
    {
      id: "w1", label: "Starting a new piece when the sum reaches the limit", defect: "off-by-one",
      find: "if (sum + x > cap) {",
      replace: "if (sum + x >= cap) {",
      why: `<p>A piece whose sum equals the limit is allowed. With <code>&gt;=</code> the check closes a piece one value too early whenever the sum would land exactly on the limit, so it reports too many pieces, rejects a limit that works, and the search returns a larger answer. [2, 2] with k = 2 should give 2.</p>`,
      test: { a: [[2, 2], 2], e: 2 }
    },
    {
      id: "w2", label: "Accepting only exactly k pieces", defect: "invariant",
      find: "if (piecesNeeded(nums, mid) <= k) hi = mid;",
      replace: "if (piecesNeeded(nums, mid) == k) hi = mid;",
      why: `<p>Binary search needs a monotone question. "The greedy cut uses exactly k pieces" is not monotone: for large limits greedy uses fewer pieces, so the question turns false again, and the search moves <code>lo</code> past the answer. The contract's "exactly k" is handled by the refinement argument: fewer pieces can always be split.</p>`,
      test: { a: [[1, 2, 3], 3], e: 3 }, stress: true
    },
    {
      id: "w3", label: "Trying every first cut recursively", defect: "too-slow",
      code: "class Solution {\n    public int splitArray(int[] nums, int k) {\n        return best(nums, 0, k);\n    }\n\n    // The smallest largest sum for nums[from..n) cut into exactly k pieces.\n    private int best(int[] nums, int from, int k) {\n        int n = nums.length;\n        if (k == 1) {\n            int sum = 0;\n            for (int i = from; i < n; i++) sum += nums[i];\n            return sum;\n        }\n        int result = Integer.MAX_VALUE, first = 0;\n        for (int end = from; end <= n - k; end++) {    // the first piece is nums[from..end]\n            first += nums[end];\n            result = Math.min(result, Math.max(first, best(nums, end + 1, k - 1)));\n        }\n        return result;\n    }\n}\n",
      why: `<p>The recursion is correct, but it explores every cut: about C(n − 1, k − 1) calls, far beyond 10¹⁸ for n = 1000 and k = 50. The same subproblem (start index, pieces left) is solved again and again. Memoising it gives the O(k·n²) DP; binary search on the answer avoids the cut search entirely.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Dynamic programming:</b> let best[j][i] be the smallest largest sum for the first i values in j pieces; best[j][i] = min over m of max(best[j − 1][m], sum(m..i)). O(k·n²) time with prefix sums. It is the proof-friendly alternative and works even when values can be negative, where the greedy check fails.</p>`,
    `<p><b>Capacity To Ship Packages Within D Days (LeetCode 1011):</b> the same problem with "at most D days" stated directly and weights at least 1.</p>`,
    `<p><b>Book allocation and painters' partition:</b> classic interview versions with the same structure: contiguous groups, a limited number of workers, minimise the largest load.</p>`,
    `<p><b>Maximise the smallest piece instead:</b> the predicate flips (a smaller target is easier), so search for the last limit where the greedy check still succeeds.</p>`
  ],
  explain: `<p>"Searching over cuts is exponential, so I turn the question around: for a limit S, can I cut the array into k pieces with every sum at most S? I check that greedily, extending each piece while it stays within S and starting a new one otherwise, which uses the fewest pieces possible. If greedy needs at most k pieces, the answer is yes, because with n at least k I can split pieces further without raising any sum. A bigger limit never needs more pieces, so the question is monotone, and the answer lies between the largest value and the total, which is at most a billion, so an int is fine. I binary search that range with the invariant that everything below lo is impossible and hi is possible. That's about 30 greedy passes, O(n log total) time and O(1) space. I'd test k equal to one, k equal to n, all zeros, and a piece that lands exactly on the limit."</p>`,
  followups: [
    { q: "Why test 'at most k pieces' when the problem says exactly k?", a: "With n ≥ k and non-negative values, any cut into fewer pieces can be refined into exactly k by splitting pieces that have two or more values, and splitting never raises a sum. So the two questions have the same answer, and only 'at most k' is monotone." },
    { q: "What breaks if values can be negative?", a: "The greedy check: adding a negative value can bring a piece back under the limit, so cutting early may not be optimal, and splitting a piece can raise a sum. Use the O(k·n²) DP instead." }
  ],
  insight: {
    trigger: "Minimise the largest sum (or load) of a fixed number of contiguous groups.",
    technique: "Binary search on the answer in [max, total] with a greedy count of groups; DP as the O(k·n²) alternative.",
    invariant: "Limits below lo are impossible and hi is possible; greedy uses the fewest groups, and fewer than k groups can always be split.",
    trap: "Testing 'exactly k' makes the predicate non-monotone; closing a piece when the sum equals the limit; recursion without memoisation."
  },
  related: ["P1011", "P0875", "RS05"]
};
