export default {
  id: "P0862",
  source: "LeetCode 862",
  site: "leetcode",
  num: 862,
  title: "Shortest Subarray with Sum at Least K",
  url: "https://leetcode.com/problems/shortest-subarray-with-sum-at-least-k/",
  difficulty: "Hard",
  tier: 2,
  minutes: 50,
  patterns: ["monotonic-deque", "prefix-sums"],
  module: "m11",

  contract: `<p>You get an integer array <code>nums</code>, which may contain negative numbers, and an integer <code>k ≥ 1</code>. Return the length of the shortest contiguous, non-empty subarray whose sum is <b>at least</b> <code>k</code>. If no subarray reaches <code>k</code>, return −1.</p>`,
  clarify: [
    { q: "Can the values be negative?", a: "Yes, from −10⁵ to 10⁵. That is the whole difficulty: with only positive values, a sliding window (Minimum Size Subarray Sum, LeetCode 209) would do." },
    { q: "Does the sum have to equal k, or reach it?", a: "Reach it: any sum ≥ k counts." },
    { q: "What if no subarray qualifies?", a: "Return −1, for example when every value is negative." },
    { q: "Can sums overflow an int?", a: "Yes. A prefix sum can be as large as 10⁵ × 10⁵ = 10¹⁰ in absolute value, so prefix sums must be long. k itself fits in an int." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁵ ≤ <code>nums[i]</code> ≤ 10⁵ · 1 ≤ <code>k</code> ≤ 10⁹</p>`,
  target: `<p>Trying every start and extending until the sum reaches <code>k</code> costs up to n²/2 = 5·10⁹ additions when no subarray qualifies. O(n log n) works (a binary search over a list of candidate starts); the monotonic deque gives O(n). A sliding window is not an option at any speed, because with negative values the window sum does not move in one direction as the window grows.</p>`,
  handExample: {
    input: "nums = [4, -6, 3, 2, 1], k = 5",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>[3, 2] sums to 5, so the answer is at most 2, and no single element reaches 5. A sliding window never finds it: its running sum goes 4, −2, 1, 3, 4, because it keeps the 4 and the −6 at the front, and the window cannot tell that dropping both would help.</p>`
  },
  six: {
    contract: "The length of the shortest non-empty subarray with sum ≥ k, values may be negative; −1 if none.",
    constraints: "n ≤ 10⁵, |values| ≤ 10⁵, k ≤ 10⁹: prefix sums up to 10¹⁰ need long; aim for O(n).",
    example: "[4, −6, 3, 2, 1], k = 5 → 2; [2, −1, 2], k = 3 → 3; [1, 2], k = 4 → −1.",
    brute: "For each start, extend the end until the sum first reaches k: O(n²) time, O(1) space.",
    bottleneck: "For each end we want the latest start whose prefix sum is at most prefix[end] − k. Most starts can be ruled out for good: a start that has matched only gets longer later, and a start with a later, lower-or-equal prefix sum behind it is never better.",
    invariant: "The deque holds start positions in increasing order with strictly increasing prefix sums; every removed start has already given its best answer or can never give a shorter one. It breaks without the back pops, and with if instead of while at the front."
  },
  hints: {
    h1: `<p>Write each subarray sum as a difference of two prefix sums. For a fixed end, which start would you like to find, and why can't a window with two pointers find it when values are negative?</p>`,
    h2: `<p>Two rules throw starts away for good. If start <code>i</code> already reaches <code>k</code> with end <code>j</code>, any later end gives a longer subarray from <code>i</code>. If a later start <code>j</code> has <code>prefix[j] ≤ prefix[i]</code>, then <code>j</code> gives a larger or equal sum and a shorter length for every future end. Which ends of your list of starts do these two rules remove from?</p>`,
    idea: `<p>Build <code>long</code> prefix sums <code>prefix[0..n]</code>. Keep a deque of start positions whose prefix sums increase from front to back. For each <code>j</code> from 0 to n: while <code>prefix[j] − prefix[front] ≥ k</code>, record <code>j − front</code> and remove the front; then while <code>prefix[back] ≥ prefix[j]</code>, remove the back; then add <code>j</code> at the back.</p>`
  },
  steps: [
    { label: "Turn sums into prefix differences", html: `<p>Let <code>prefix[0] = 0</code> and <code>prefix[j + 1] = prefix[j] + nums[j]</code>, in <code>long</code>. The subarray from position <code>i</code> up to (not including) <code>j</code> sums to <code>prefix[j] − prefix[i]</code> and has length <code>j − i</code>.</p>` },
    { label: "Record and remove matched starts at the front", html: `<p>While the front start <code>i</code> satisfies <code>prefix[j] − prefix[i] ≥ k</code>, record <code>j − i</code> and remove it: any later end would give a longer subarray from the same start. The deque's prefix sums increase from front to back, so once the front fails, every other start fails too.</p>` },
    { label: "Remove dominated starts at the back", html: `<p>While <code>prefix[back] ≥ prefix[j]</code>, remove the back. Start <code>j</code> is later and no higher, so for every future end it gives at least the same sum over a shorter length.</p>` },
    { label: "Add j as a start, then answer", html: `<p>Add <code>j</code> at the back. After the last position, return the smallest recorded length, or −1 if nothing was recorded.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before position <code>j</code> is handled, the deque holds positions in increasing order whose prefix sums strictly increase from front to back. The back rule keeps the order, because a position is added only after every position with a prefix sum at least as large has been removed.</p>
<p><b>No answer is lost.</b> Let the subarray from <code>i*</code> to <code>e*</code> be a shortest one with sum ≥ k. Suppose <code>i*</code> had been removed before <code>e*</code> was handled. By the front rule at some end <code>e &lt; e*</code>: then the subarray from <code>i*</code> to <code>e</code> reached k and is shorter, a contradiction. By the back rule because of some <code>j</code> with <code>i* &lt; j &lt; e*</code> and <code>prefix[j] ≤ prefix[i*]</code>: then the subarray from <code>j</code> to <code>e*</code> has a sum of at least <code>prefix[e*] − prefix[i*] ≥ k</code> and is shorter, again a contradiction. So <code>i*</code> is in the deque when <code>e*</code> is handled. Every position in front of it has a smaller prefix sum, so it also reaches <code>k</code> and is removed in turn, and then <code>i*</code> itself is checked and <code>e* − i*</code> is recorded.</p>
<p><b>Nothing wrong is recorded.</b> Every recorded length belongs to a real subarray with sum ≥ k, so the minimum recorded is exactly the shortest length. If no subarray qualifies, nothing is recorded and the answer is −1.</p>`,
  complexity: `<p><b>Time:</b> building the prefix sums is O(n). In the main loop every position is added to the deque once and removed at most once, from the front or from the back, so the two <code>while</code> loops together run at most n + 1 times over the whole run. <code>ArrayDeque</code> operations at both ends are O(1) (amortised for adding). Total O(n).</p>
<p><b>Space:</b> O(n): the <code>long[]</code> of n + 1 prefix sums (about 800 KB for n = 10⁵) and up to n + 1 boxed <code>Integer</code> positions in the deque.</p>`,
  traceNote: `<p>Each row is one position <code>j</code>. In row 2 the prefix sum drops from 3 to 1, so position 1 is removed from the back: position 2 is a later start with a lower prefix sum. In row 3 position 0 reaches 5 with length 3 and leaves from the front, because a later end could only make it longer. Row 5 finds the second answer of length 3, starting at position 2.</p>`,
  wrong: [
    {
      id: "w1", label: "A sliding window", defect: "wrong-technique",
      code: "class Solution {\n    public int shortestSubarray(int[] nums, int k) {\n        int left = 0, best = Integer.MAX_VALUE;\n        long sum = 0;\n        for (int right = 0; right < nums.length; right++) {\n            sum += nums[right];\n            while (sum >= k) {                          // shrink while the window still qualifies\n                best = Math.min(best, right - left + 1);\n                sum -= nums[left++];\n            }\n        }\n        return best == Integer.MAX_VALUE ? -1 : best;\n    }\n}\n",
      why: `<p>A window only shrinks when its sum is already at least <code>k</code>, which assumes that dropping elements from the left can only lower the sum. A negative element breaks that: in [−1, 2] with k = 2, the window [−1, 2] sums to 1, so it never shrinks, and the answer [2] is missed. Removing the −1 would <i>raise</i> the sum.</p>`,
      test: { a: [[-1, 2], 2], e: 1 }
    },
    {
      id: "w2", label: "Never removing dominated starts from the back", defect: "invariant",
      find: "            while (!starts.isEmpty() && prefix[starts.peekLast()] >= prefix[j])\n                starts.pollLast();                                     // j starts later and lower: always better\n",
      replace: "",
      why: `<p>Without the back rule the prefix sums in the deque no longer increase, and the front check can stop too early. In [2, −3, 4] with k = 4 the prefix sums are 0, 2, −1, 3. The best start is position 2 (prefix −1), but it sits behind positions 0 and 1; the front, position 0, gives only 3 − 0 = 3, so the loop stops and the answer [4] is never seen.</p>`,
      test: { a: [[2, -3, 4], 4], e: 1 }, stress: true
    },
    {
      id: "w3", label: "Checking only one start at the front", defect: "invariant",
      find: "            while (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k) {",
      replace: "            if (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k) {     // checks one start only",
      why: `<p>When several starts reach <code>k</code> at the same end, the later ones give shorter subarrays. In [1, 1, 3] with k = 3, at the last position all three starts qualify, with lengths 3, 2 and 1; with <code>if</code> only the first is recorded, the other two are checked again only at later ends, and there are none, so the answer is 3 instead of 1.</p>`,
      test: { a: [[1, 1, 3], 3], e: 1 }
    },
    {
      id: "w4", label: "Trying every start", defect: "too-slow",
      code: "class Solution {\n    public int shortestSubarray(int[] nums, int k) {\n        int best = Integer.MAX_VALUE;\n        for (int i = 0; i < nums.length; i++) {\n            long sum = 0;\n            for (int j = i; j < nums.length; j++) {\n                sum += nums[j];\n                if (sum >= k) { best = Math.min(best, j - i + 1); break; }\n            }\n        }\n        return best == Integer.MAX_VALUE ? -1 : best;\n    }\n}\n",
      why: `<p>Correct, and it even stops each start at its first match. But when no subarray reaches <code>k</code>, every start runs to the end: about 5·10⁹ additions for n = 10⁵. The deque handles each position twice at most.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Minimum Size Subarray Sum (LeetCode 209):</b> all values positive. Prefix sums then strictly increase, the back rule never fires, and the deque shrinks to a single left pointer: a sliding window with O(1) extra space.</p>`,
    `<p><b>O(n log n) with binary search:</b> keep the candidate starts as a list with increasing prefix sums (the back rule alone, like a monotonic stack), and for each end binary search for the latest start with <code>prefix[i] ≤ prefix[j] − k</code>.</p>`,
    `<p><b>Subarray Sum Equals K (LeetCode 560):</b> an exact sum instead of "at least" is a different problem: a hash map from prefix sum to count, because the starts that match form no ordered range.</p>`,
    `<p><b>Longest subarray with sum at least k:</b> the rules change direction. Keep starts whose prefix sums strictly <i>fall</i> (each a new minimum from the left), then scan ends from the right and pop starts while they still match, as in Maximum Width Ramp (LeetCode 962).</p>`
  ],
  explain: `<p>"Negative numbers rule out a sliding window, because dropping an element can raise the sum. So I use prefix sums: the sum from start i to end j is prefix of j minus prefix of i, in long because it can reach ten to the ten. For each end I want the latest start whose prefix is at most prefix of j minus k. I keep candidate starts in a deque with increasing prefix sums. At each position j, first, while the front start reaches k, I record the length and pop it, because a later end would only make it longer. Then, while the back start has a prefix sum at least prefix of j, I pop it, because j is a later start with a lower or equal prefix, so it's better for every future end. Then I push j. Every position goes in and out once, so it's O(n) time and O(n) space. I'd test all negative values for minus one, a negative value at the start, several starts matching at the same end, and large values for overflow."</p>`,
  followups: [
    { q: "Why a deque and not a stack?", a: "Starts leave from both ends: from the front once they have matched, because they can only get longer, and from the back when a later start with a lower or equal prefix sum makes them useless. A stack supports only one of those." },
    { q: "Can you explain the back rule with an example?", a: "With prefix sums 2 at position 1 and −1 at position 2, every future end e gives prefix[e] − (−1) from position 2, which is 3 more than from position 1, over a shorter length. Position 1 can never be the best start again, so it is removed." }
  ],
  insight: {
    trigger: "The shortest subarray with a sum of at least k, when values can be negative.",
    technique: "Prefix sums in long plus a monotonic deque of start positions: remove matched starts from the front, dominated starts from the back.",
    invariant: "Positions in the deque increase and their prefix sums strictly increase; a removed start could never give a shorter answer.",
    trap: "A sliding window (breaks with negatives), forgetting the back removals, if instead of while at the front, and int prefix sums."
  },
  related: ["P0209", "P0560", "P0239", "P1438"]
};
