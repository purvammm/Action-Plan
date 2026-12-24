export default {
  id: "P0494",
  source: "LeetCode 494",
  site: "leetcode",
  num: 494,
  title: "Target Sum",
  url: "https://leetcode.com/problems/target-sum/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["backtracking", "knapsack"],
  module: "m17",

  contract: `<p>You get an array of non-negative integers and a target. Put a <code>+</code> or a <code>−</code> in front of every number and add them all up. Return how many of the 2ⁿ ways of choosing the signs give exactly the target. Choices are counted per position: equal numbers in different positions give different choices, and for a zero, <code>+0</code> and <code>−0</code> are two different choices.</p>`,
  clarify: [
    { q: "Do +0 and −0 count as two ways?", a: "Yes. The count is over sign choices, one per position, so every zero doubles the count." },
    { q: "Do equal numbers in different places give different ways?", a: "Yes. In [1, 1, 1, 1, 1] with target 3, the minus sign can go on any of the five ones, so there are five ways." },
    { q: "Can the count overflow an int?", a: "No. There are at most 2²⁰ = 1 048 576 sign choices for n = 20, far below 2³¹ − 1." },
    { q: "Can the target be negative or out of reach?", a: "Yes, it lies between −1000 and 1000. If its absolute value is larger than the sum of the numbers, no choice reaches it and the answer is 0." },
    { q: "How large is the input?", a: "At most 20 numbers between 0 and 1000, whose sum is at most 1000." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 20 · 0 ≤ <code>nums[i]</code> ≤ 1000 · 0 ≤ sum(nums) ≤ 1000 · −1000 ≤ <code>target</code> ≤ 1000</p>`,
  target: `<p>Plain backtracking tries every sign choice: 2²¹ − 1 = 2 097 151 calls for n = 20, about 5 ms in a measurement with JDK 21. So at these limits the plain search passes, and no fair performance test can fail it; this page has no "too slow" version for that reason. The lesson is in the shape of the search. A call needs only two things from the past, the index i and the running sum, and the sum lies between −1000 and 1000, so there are at most 20 × 2001 ≈ 4·10⁴ different states. With a memo table each state is solved once: for twenty copies of 50 the memoised search makes 421 calls instead of two million (measured). The gap grows fast: at n = 40, plain search would need about 2.2·10¹² calls, while the number of states only doubles.</p>`,
  handExample: {
    input: "nums = [1, 2, 1], target = 2",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>The eight sign choices give 4, 2, 0, −2, 2, 0, −2 and −4, so two of them hit 2: <code>+1 +2 −1</code> and <code>−1 +2 +1</code>. Another way to see it: the numbers with a plus sign must add up to (4 + 2) / 2 = 3, and the subsets of [1, 2, 1] with sum 3 are {first 1, 2} and {2, second 1}.</p>`
  },
  six: {
    contract: "Count the sign choices (one + or − per position, +0 and −0 different) whose signed sum equals the target.",
    constraints: "n ≤ 20 and sum ≤ 1000: 2ⁿ ≈ 10⁶ choices still pass, and the state (index, running sum) has at most 20 × 2001 values.",
    example: "[1, 2, 1], target 2 → 2: +1 +2 −1 and −1 +2 +1.",
    brute: "Backtracking over both signs of every number: 2ⁿ leaves and 2ⁿ⁺¹ − 1 calls, O(n) memory for the recursion.",
    bottleneck: "Different prefixes reach the same running sum at the same index (+1 −1 and −1 +1 both give 0), and the search below them is identical. Store the answer for each pair (i, sum) the first time it is computed.",
    invariant: "ways(i, sum) depends only on i and sum, and memo[i][sum + total] holds it once computed. It breaks if the memo is keyed by i alone, or if the sum is used as an index without the + total shift."
  },
  hints: {
    h1: `<p>Write the plain search first: at each number, try <code>+</code> and then <code>−</code>. What does a call need to know about the choices that were made before it?</p>`,
    h2: `<p>Only the index i and the running sum. Two different prefixes that reach the same pair (i, sum) have exactly the same number of ways to finish. How many different pairs can there be, and how could you avoid solving one twice?</p>`,
    idea: `<p><code>ways(i, sum)</code> is 1 or 0 at i = n, depending on whether sum equals the target, and otherwise <code>ways(i + 1, sum + nums[i]) + ways(i + 1, sum − nums[i])</code>. Store each result in <code>memo[i][sum + total]</code>, an <code>int[n][2·total + 1]</code> filled with −1, and return the stored value whenever it is not −1.</p>`
  },
  steps: [
    { label: "Write the plain search", html: `<p>Choose, explore, but nothing to un-choose: the running sum is passed as a value, so each call gets its own copy. At the end of the array, count 1 if the sum equals the target.</p>` },
    { label: "Spot the repeated states", html: `<p>The result of a call depends only on (i, sum): the rest of the array and the target never change. In [1, 1, 2, 2], the prefixes <code>+1 −1</code> and <code>−1 +1</code> both reach (2, 0), and the plain search would solve that subproblem twice. Repeats multiply as the array grows.</p>` },
    { label: "Key the memo by the whole state", html: `<p>The running sum lies between −total and total. Adding total moves it into 0 to 2·total, which can index an array: <code>memo[i][sum + total]</code>. Fill the table with −1 so that "not computed" cannot be confused with a real count of 0.</p>` },
    { label: "Look up before recursing, store after", html: `<p>At the start of a call (after the base case), return the stored value if there is one. Otherwise compute the two branches, store their sum, and return it.</p>` },
    { label: "Rule out impossible targets", html: `<p>If |target| exceeds the total, no choice of signs can reach it: return 0 before building the table.</p>` }
  ],
  correctness: `<p><b>The plain recurrence.</b> By induction on n − i, <code>ways(i, sum)</code> is the number of sign choices for <code>nums[i..]</code> whose signed total plus sum equals the target. At i = n the only choice is the empty one, which works exactly when sum equals the target. Otherwise every choice puts either + or − on <code>nums[i]</code>; the two groups do not overlap, and by the induction hypothesis the two calls count them.</p>
<p><b>Memoisation keeps the values.</b> The value of <code>ways(i, sum)</code> is fixed by i and sum alone, because the call reads nothing else that changes. So a stored value equals what a fresh computation would return, and returning it changes nothing but the running time.</p>
<p><b>The index is always valid.</b> After the first i numbers, the running sum is a signed sum of them, so it lies between −total and total, and <code>sum + total</code> lies between 0 and 2·total.</p>
<p><b>Conclusion.</b> <code>ways(0, 0)</code> counts all sign choices for the whole array whose total is the target. The early return is right because a signed sum never exceeds total in absolute value. Every call increases i, so the recursion ends.</p>`,
  complexity: `<p><b>Time:</b> each state (i, sum) is computed once, and each computation makes two calls, so there are at most 1 + 2·n·(2·total + 1) calls, about 8·10⁴ for n = 20 and total = 1000, each O(1). Measured on the same search, twenty zeros take 41 calls and twenty copies of 50 take 421, against 2 097 151 for the plain search. So O(n · total) time instead of O(2ⁿ).</p>
<p><b>Space:</b> the memo has n × (2·total + 1) ints, at most 20 × 2001 × 4 bytes ≈ 160 KB, and the recursion is n + 1 calls deep.</p>`,
  traceNote: `<p>One row each time a value becomes known: at the end of the array, when a state is computed from its two branches, or when a state is found in the memo. The state (2, 0) is reached twice, through +1 −1 and through −1 +1; the second time its count is read from the memo instead of being recomputed. The last row is the answer for the whole array, 3.</p>`,
  wrong: [
    {
      id: "w1", label: "A memo keyed by the index alone", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    private int[] nums;\n    private int target;\n    private int[] memo;                            // keyed by the index only\n\n    public int findTargetSumWays(int[] nums, int target) {\n        this.nums = nums;\n        this.target = target;\n        memo = new int[nums.length];\n        Arrays.fill(memo, -1);\n        return ways(0, 0);\n    }\n\n    private int ways(int i, int sum) {\n        if (i == nums.length) return sum == target ? 1 : 0;\n        if (memo[i] != -1) return memo[i];         // reused for a different running sum\n        int count = ways(i + 1, sum + nums[i]) + ways(i + 1, sum - nums[i]);\n        memo[i] = count;\n        return count;\n    }\n}\n",
      why: `<p>A memo is only safe when its key contains everything the answer depends on. Here the answer depends on the running sum too, so the first value stored for index i is handed out for every other sum at that index. For <code>[1, 2]</code> and target 1, the state (1, 1) has no way to finish and stores 0; then (1, −1), which has one way, reads that 0, and the answer comes out 0 instead of 1.</p>`,
      test: { a: [[1, 2], 1], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Indexing the memo by the raw sum", defect: "off-by-one",
      find: "        if (memo[i][sum + total] != -1) return memo[i][sum + total];   // a repeated state\n        int count = ways(i + 1, sum + nums[i]) + ways(i + 1, sum - nums[i]);\n        memo[i][sum + total] = count;              // sum + total moves -total..total to 0..2*total",
      replace: "        if (memo[i][sum] != -1) return memo[i][sum];                   // the sum can be negative\n        int count = ways(i + 1, sum + nums[i]) + ways(i + 1, sum - nums[i]);\n        memo[i][sum] = count;",
      why: `<p>Running sums can be negative, and a negative array index throws. Without the shift by total, the first state with a negative sum crashes the search: for <code>[1, 1]</code> and target −2, the state (1, −1) reads <code>memo[1][−1]</code> and throws an <code>ArrayIndexOutOfBoundsException</code>. Shift every sum by total, or use a <code>HashMap</code> keyed by the pair.</p>`,
      test: { a: [[1, 1], -2], e: 1 }
    },
    {
      id: "w3", label: "Counting +0 and −0 as one choice", defect: "contract",
      find: "        int count = ways(i + 1, sum + nums[i]) + ways(i + 1, sum - nums[i]);",
      replace: "        int count = ways(i + 1, sum + nums[i]) + (nums[i] == 0 ? 0 : ways(i + 1, sum - nums[i]));   // -0 skipped",
      why: `<p>For a zero, both signs lead to the same running sum, so it is tempting to try only one. But the contract counts sign choices per position, and <code>+0</code> and <code>−0</code> are two of them. For <code>[0]</code> and target 0 the answer is 2, and this version returns 1; with k zeros it is off by a factor of 2<sup>k</sup>.</p>`,
      test: { a: [[0], 0], e: 2 }
    },
    {
      id: "w4", label: "The subset-sum shortcut without the parity check", defect: "modulo",
      code: "class Solution {\n    public int findTargetSumWays(int[] nums, int target) {\n        int total = 0;\n        for (int x : nums) total += x;\n        if (Math.abs(target) > total) return 0;\n        int want = (total + target) / 2;           // the plus-signed numbers must sum to this\n        int[] ways = new int[want + 1];             // ways[s]: subsets of the numbers so far with sum s\n        ways[0] = 1;\n        for (int x : nums)\n            for (int s = want; s >= x; s--) ways[s] += ways[s - x];\n        return ways[want];\n    }\n}\n",
      why: `<p>If P is the sum of the plus-signed numbers, then P − (total − P) = target, so P = (total + target) / 2, and the problem becomes counting subsets with sum P, a 0/1 knapsack. But P must be a whole number: when total + target is odd, no choice of signs works, and integer division silently rounds down to a different target. For <code>[1]</code> and target 0 this counts the empty subset and returns 1 instead of 0. Add <code>if ((total + target) % 2 != 0) return 0;</code>.</p>`,
      test: { a: [[1], 0], e: 0 }
    }
  ],
  variations: [
    `<p><b>The subset-sum view:</b> with P = (total + target) / 2, count the subsets whose sum is P with a one-dimensional table: <code>ways[0] = 1</code>, and for each number x, for s from P down to x, <code>ways[s] += ways[s − x]</code>. O(n·P) time and O(P) memory, after checking that total + target is even and |target| ≤ total. Each zero doubles every entry, which is exactly the +0/−0 rule. Partition Equal Subset Sum (LeetCode 416) asks the yes/no version for P = total / 2.</p>`,
    `<p><b>Bottom-up tables:</b> the memo's states can be filled without recursion, row by row from i = n down to 0, or as one map of reachable sums per prefix, from i = 0 up. The states and the counts are the same; only the order of filling changes. This is the step from search to dynamic programming in M22.</p>`,
    `<p><b>Order matters:</b> Combination Sum IV counts ordered sequences that reach a target, with a table over the amount; Ones and Zeroes is a knapsack with two capacities. Both start from the question this page asks: which state does a call really depend on?</p>`,
    `<p><b>Meet in the middle:</b> if the values were up to 10⁹, sums would almost never repeat and the table could not be allocated. Then split the numbers into two halves, list all 2^(n/2) signed sums of each half, sort one list and count, for every sum s of the other half, how many entries equal target − s, with binary search or two pointers: O(2^(n/2) · n) instead of 2ⁿ. Closest Subsequence Sum uses this idea.</p>`
  ],
  explain: `<p>"I'd start with the plain search: for each number, try plus and minus, and at the end count one if the sum equals the target. That's two to the n leaves, about two million calls for n equal to twenty, which actually passes here, a few milliseconds. But look at what a call depends on: only the index and the running sum. Plus one minus one and minus one plus one both reach index two with sum zero, and everything below is the same. The sum stays between minus total and total, so there are at most n times two-total-plus-one states, about forty thousand. So I memoise: memo of i and sum plus total, filled with minus one, checked before recursing and stored after. The shift by total is because sums can be negative. A stored value is safe because the answer for a state depends on nothing else. Then each state is computed once: O(n times total) time and a 160-kilobyte table. I'd test zeros, since plus zero and minus zero count separately, a target that can't be reached, and a negative target."</p>`,
  followups: [
    { q: "Can you solve it without recursion?", a: "Yes, as subset sum: the plus-signed numbers must add up to P = (total + target) / 2, which must be a whole, non-negative number, otherwise the answer is 0. Then a table ways[0..P] with ways[0] = 1, and for each number x a loop from P down to x adding ways[s − x]: O(n·P) time and O(P) memory." },
    { q: "When does memoisation stop helping?", a: "When states rarely repeat or there are too many to store. With values up to 10⁹ the running sums would almost all be different and no table could hold them. Then meet in the middle works: the signed sums of each half, 2^(n/2) of them, sorted and matched against each other." }
  ],
  insight: {
    trigger: "A backtracking search whose calls depend only on a small state, such as an index and a bounded sum, counting or optimising over every choice.",
    technique: "Memoise the search on its whole state: memo[i][sum + offset], looked up before recursing and filled after.",
    invariant: "ways(i, sum) depends only on (i, sum), and the memo holds it once computed.",
    trap: "A memo keyed by the index alone; a negative sum used as an index without the offset; treating +0 and −0 as one choice; the subset-sum shortcut without the parity check."
  },
  related: ["P0039", "P0377", "P0474", "P1755"]
};
