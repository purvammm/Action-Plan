export default {
  id: "P0416",
  source: "LeetCode 416",
  site: "leetcode",
  num: 416,
  title: "Partition Equal Subset Sum",
  url: "https://leetcode.com/problems/partition-equal-subset-sum/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["knapsack", "dp-1d"],
  module: "m22",

  contract: `<p>Given an array of positive integers, decide whether it can be split into two groups with equal sums, every element going into exactly one group. Return <code>true</code> or <code>false</code>.</p>`,
  clarify: [
    { q: "Must every element be used?", a: "Yes. The two groups together contain every element exactly once, so each group must sum to half of the total." },
    { q: "Do the groups have to be contiguous or the same size?", a: "Neither. Any subset can form a group, of any size." },
    { q: "Are the values positive?", a: "Yes, from 1 to 100. That keeps every reachable sum between 0 and the total, so sums can index an array." },
    { q: "What if the total is odd?", a: "Then two equal integer halves are impossible: return false at once. Integer division would silently round the half down, so the check must come first." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 200 · 1 ≤ <code>nums[i]</code> ≤ 100, so the total is at most 20 000</p>`,
  target: `<p>There are 2²⁰⁰ subsets, so trying them is hopeless. The values are small: every possible subset sum lies between 0 and 10 000, half the largest total. A table over (items, sums) is at most 200 × 10 001 ≈ 2·10⁶ cells, which is fast, and one boolean array of 10 001 entries is enough memory.</p>`,
  handExample: {
    input: "nums = [4, 7, 3, 2]",
    answer: "false",
    accept: ["false", "no"],
    explain: `<p>The total is 16, so each group would need 8. The subsets reach 2, 3, 4, 5, 6, 7, 9 and more, but never 8: 7 needs a 1, and 4 + 3 + 2 = 9 overshoots. An even total is necessary, not sufficient.</p>`
  },
  six: {
    contract: "Split all the positive numbers into two groups with equal sums; true or false.",
    constraints: "n ≤ 200, values ≤ 100 (total ≤ 20 000): a DP over sums up to 10 000, about 2·10⁶ steps.",
    example: "[4, 7, 3, 2] → false (no subset makes 8); [1, 5, 11, 5] → true.",
    brute: "Try every subset, or recurse: take or skip each number. 2ⁿ.",
    bottleneck: "Many subsets share the same sum, and only the sum matters for the rest of the search: there are at most total/2 + 1 different sums.",
    invariant: "After each item, can[s] is true exactly when a subset of the items so far sums to s; s runs downwards so that an item is used at most once. It breaks if s runs upwards (items reused) or the odd total is not checked."
  },
  hints: {
    h1: `<p>If the total is T, one group must sum to exactly T / 2, and the other group is everything else. What single question about subsets does that leave?</p>`,
    h2: `<p>It is subset sum: can some subset reach T / 2? Process the numbers one at a time and keep, for every sum s up to T / 2, whether some subset of the numbers so far reaches s. How does adding one number change that set?</p>`,
    idea: `<p>Return false for an odd total. <code>boolean[] can = new boolean[T / 2 + 1]</code>, <code>can[0] = true</code>. For each number x, for s from T / 2 <i>down</i> to x: if <code>can[s − x]</code>, set <code>can[s] = true</code>. The answer is <code>can[T / 2]</code>.</p>`
  },
  steps: [
    { label: "Reduce it to one subset", html: `<p>Add up the numbers into <code>total</code> (at most 20 000). An odd total cannot be halved: return false. Otherwise the question is whether some subset sums to <code>target = total / 2</code>; the remaining numbers then form the other half.</p>` },
    { label: "The state, in words", html: `<p>can[i][s] is true when some subset of the first i numbers sums to exactly s, for s from 0 to <code>target</code>.</p>` },
    { label: "The transition", html: `<p>Number i is either left out of the subset, so can[i][s] = can[i − 1][s], or put in, which needs a subset of the earlier numbers summing to s − x: can[i − 1][s − x], when s ≥ x. can[i][s] is true if either is.</p>` },
    { label: "The base case and the answer", html: `<p>can[0][0] = true, because the empty subset sums to 0, and can[0][s] = false for s &gt; 0. The answer is can[n][<code>target</code>]; the loop may stop early as soon as it becomes true.</p>` },
    { label: "The evaluation order", html: `<p>Items one at a time; within an item, every s. In the 2-D table any order of s works, because row i only reads row i − 1.</p>` },
    { label: "Reduce the space, and why s runs downwards", html: `<p>Keep one row, <code>boolean[] can</code>, and update it in place for each item. Run s from <code>target</code> down to x: then <code>can[s − x]</code>, with s − x &lt; s, has not been updated for this item yet and still means "without x", exactly like row i − 1. Running upwards would read cells already updated for x and use x twice: that is the unbounded knapsack, a different problem.</p>` }
  ],
  correctness: `<p><b>The recurrence.</b> A subset of the first i numbers either leaves out number i or contains it. In the first case it is a subset of the first i − 1 numbers with the same sum; in the second, removing number i (value x) leaves a subset of the first i − 1 numbers with sum s − x. So can[i][s] = can[i − 1][s] or (s ≥ x and can[i − 1][s − x]), and can[0][s] is true only for s = 0. By induction on i, the table is right.</p>
<p><b>The one-row version keeps the same values.</b> Invariant: before item i is processed, <code>can[s]</code> = can[i − 1][s] for every s. During the downward loop, when s is reached, every index below s still holds row i − 1, so <code>can[s − x]</code> = can[i − 1][s − x], and setting <code>can[s]</code> to true when that holds produces can[i][s]. Indices below x never change, which is right, because x cannot be part of a smaller sum. After the loop the array holds row i.</p>
<p><b>The answer.</b> A partition into equal halves exists exactly when the total is even and some subset sums to <code>target</code>; the complement then sums to <code>target</code> as well. The early return is safe because a true cell never becomes false again.</p>`,
  complexity: `<p><b>Time.</b> Summing is O(n). For each of the n numbers the inner loop runs at most <code>target</code> times: O(n · total), at most 200 × 10 000 = 2·10⁶ simple steps. This is pseudo-polynomial: fast because the values are small, not because n is.</p>
<p><b>Space.</b> One <code>boolean[target + 1]</code>, about 10 KB, instead of the 2-D table's (n + 1) × (target + 1) cells. A <code>java.util.BitSet</code> with shift-and-or would process 64 sums per machine word.</p>`,
  traceNote: `<p>Each row is the set of reachable sums after one more item. Item 3 adds 3 to the empty subset; item 1 adds 1 to every sum already there; item 4 makes 5 = 1 + 4 reachable, which is half the total of 10, so the loop stops early.</p>`,
  wrong: [
    {
      id: "w1", label: "Looping the sums upwards", defect: "update-order",
      find: "            for (int s = target; s >= x; s--)              // downwards, so can[s - x] still excludes this item",
      replace: "            for (int s = x; s <= target; s++)              // upwards: can[s - x] may already use this item",
      why: `<p>With s running upwards, <code>can[s − x]</code> may have been set by this same item a moment earlier, so the item is used again. For [1, 3], the half is 2: the 1 sets <code>can[1]</code>, and then <code>can[2]</code> from <code>can[1]</code>, as if there were two 1s. This loop order solves the unbounded knapsack, as in Coin Change, where reuse is allowed; for the 0/1 knapsack the loop must run downwards.</p>`,
      test: { a: [[1, 3]], e: false }, stress: true
    },
    {
      id: "w2", label: "Plain recursion: take or skip each number", defect: "too-slow",
      code: "class Solution {\n    public boolean canPartition(int[] nums) {\n        int total = 0;\n        for (int x : nums) total += x;\n        return total % 2 == 0 && reach(nums, 0, total / 2);\n    }\n\n    private boolean reach(int[] nums, int i, int remaining) {   // can nums[i..] make exactly `remaining`?\n        if (remaining == 0) return true;\n        if (i == nums.length || remaining < 0) return false;\n        return reach(nums, i + 1, remaining - nums[i]) || reach(nums, i + 1, remaining);\n    }\n}\n",
      why: `<p>The recursion is correct, and when a half exists it often finds one quickly. When none exists it must try every subset whose sum stays within the target: for 199 twos and one 4 the half, 201, is odd, so it is never reached, and the number of subsets tried is astronomical. The answer of a call depends only on (i, remaining), at most 200 × 10 001 states, which is exactly the table the DP fills.</p>`,
      perf: 2
    },
    {
      id: "w3", label: "Forgetting that an odd total cannot be halved", defect: "modulo",
      find: "        if (total % 2 != 0) return false;                  // an odd total has no equal halves\n",
      replace: "",
      why: `<p>Integer division rounds down without a warning: for [1, 2] the total is 3, <code>total / 2</code> is 1, and the 1 reaches it, so this version answers <code>true</code>, although the groups would hold 1 and 2. Check the remainder before dividing.</p>`,
      test: { a: [[1, 2]], e: false }
    },
    {
      id: "w4", label: "Putting each number on the lighter side, largest first", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean canPartition(int[] nums) {\n        int[] sorted = nums.clone();\n        Arrays.sort(sorted);\n        int left = 0, right = 0;\n        for (int i = sorted.length - 1; i >= 0; i--) {    // largest first\n            if (left <= right) left += sorted[i];         // onto the lighter side\n            else right += sorted[i];\n        }\n        return left == right;\n    }\n}\n",
      why: `<p>This is a well-known heuristic for balancing loads, and it often gets close, but close is not equal. For [3, 3, 2, 2, 2] it puts the two 3s on different sides, then ends with 7 against 5, while 3 + 3 against 2 + 2 + 2 balances exactly. No greedy order is known to be correct here: deciding a partition is NP-complete in general, and the DP is fast only because the values are small.</p>`,
      test: { a: [[3, 3, 2, 2, 2]], e: true }
    }
  ],
  variations: [
    `<p><b>Target Sum (LeetCode 494):</b> choosing a sign for every number is choosing which subset is positive, so it becomes "count the subsets with sum (total + target) / 2": the same downward loop with counts instead of booleans.</p>`,
    `<p><b>Last Stone Weight II (LeetCode 1049):</b> split the stones as evenly as possible: the largest reachable sum s ≤ total / 2 gives the answer total − 2s.</p>`,
    `<p><b>Coin Change and Coin Change II (LeetCode 322 and 518):</b> unbounded knapsack, where each coin may be used again, so the inner loop runs <i>upwards</i> on purpose.</p>`,
    `<p><b>Ones and Zeroes (LeetCode 474):</b> a 0/1 knapsack with two capacities, zeros and ones, so the table has two dimensions, both looped downwards.</p>`
  ],
  explain: `<p>"First I turned it into one subset question: if the total is odd, the answer is false; otherwise I need a subset that sums to half the total, and the rest is the other half. That's a 0/1 knapsack over sums. The state is can of s, whether some subset of the numbers seen so far sums to s, for s up to half the total, which is at most ten thousand. The empty subset gives can of zero equals true. For each number x, a sum s becomes reachable if s minus x was reachable without x. I keep one boolean array and run s downwards from the target to x, so that can of s minus x still means 'without x'; running upwards would use x twice, which is the unbounded version. I stop as soon as the target is reachable. That's O(n times total) time, about two million steps, and O(total) space. I'd test an odd total, an even total with no split, a single number, and a case where a greedy balance fails."</p>`,
  followups: [
    { q: "Why must the inner loop run downwards, when the 2-D table can be filled in any order?", a: "With one array, cells below s still hold the previous item's row only if they have not been updated yet. Going downwards guarantees that; going upwards lets this item feed itself, so it can be used several times." },
    { q: "How would you print the two groups?", a: "Keep the 2-D table (or, for each sum, the item that first made it reachable) and walk back from the target: if can[i − 1][s] is true, item i is not needed; otherwise take item i and continue from s − x." }
  ],
  insight: {
    trigger: "Split items into two equal halves, or pick a subset with an exact sum, when the values are small.",
    technique: "0/1 knapsack over sums: a boolean array up to total / 2, each item applied once with the sum running downwards.",
    invariant: "After each item, can[s] is true exactly when some subset of the items so far sums to s.",
    trap: "Looping the sums upwards (items reused), forgetting the odd total, greedy balancing, and plain recursion."
  },
  related: ["P0494", "P0474", "P0039"]
};
