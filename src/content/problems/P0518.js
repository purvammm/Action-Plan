export default {
  id: "P0518",
  source: "LeetCode 518",
  site: "leetcode",
  num: 518,
  title: "Coin Change II",
  url: "https://leetcode.com/problems/coin-change-ii/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["knapsack", "dp-1d"],
  module: "m22",

  contract: `<p>You get an <code>amount</code> and the values of some coins, all different, with an unlimited supply of each. Return how many different combinations of coins add up to exactly <code>amount</code>. A combination is a multiset: 1 + 2 and 2 + 1 are the same combination and count once. The amount 0 has exactly one combination, the empty one. The answer is promised to fit in a signed 32-bit integer.</p>`,
  clarify: [
    { q: "Do 1 + 2 and 2 + 1 count as different?", a: "No. Only how many of each coin you take matters, not the order. Counting orders is a different problem (Combination Sum IV), and it gives larger answers." },
    { q: "What should the amount 0 return?", a: "1: the empty combination, taking no coins at all. This is the base case the whole table is built on, so returning 0 breaks every other amount too." },
    { q: "Can each coin be used more than once?", a: "Yes, any number of times. That is the unbounded knapsack, and it decides the direction of the inner loop." },
    { q: "Can the numbers overflow?", a: "The answer fits in an int, but the cells for smaller amounts need not. With 300 even coins and the odd amount 4 999, the answer is 0 while the cells for even amounts grow to about 10⁵¹. Java int addition wraps around modulo 2³², and the table only ever adds, so the last cell is still exact. A long would overflow too; it is the wrapping, not the width, that keeps the answer right." }
  ],
  constraints: `<p>1 ≤ <code>coins.length</code> ≤ 300 · 1 ≤ <code>coins[i]</code> ≤ 5000, all different · 0 ≤ <code>amount</code> ≤ 5000 · the answer fits in a signed 32-bit integer</p>`,
  target: `<p>The answer itself can be above 10⁹, so listing the combinations one by one is far too slow. A table over (coins, amounts) has 300 × 5001 ≈ 1.5·10⁶ cells, each filled with one addition: O(k · amount) time, and one row of 5 001 ints is enough memory.</p>`,
  handExample: {
    input: "amount = 6, coins = [1, 2, 3]",
    answer: "7",
    accept: ["7", "seven"],
    explain: `<p>List them by the largest coin used: with 3s, 3+3, 3+2+1 and 3+1+1+1; with 2s but no 3, 2+2+2, 2+2+1+1 and 2+1+1+1+1; and 1+1+1+1+1+1. That is 3 + 3 + 1 = 7. Writing each combination in non-increasing order is exactly what stops 1 + 2 and 2 + 1 from being counted twice.</p>`
  },
  six: {
    contract: "Count the multisets of coins (unlimited copies, order ignored) that add up to exactly amount; amount 0 has one.",
    constraints: "k ≤ 300 coins, amount ≤ 5000: a table of about 1.5·10⁶ cells; the answer fits in an int.",
    example: "6 with [1, 2, 3] → 7; 3 with [1, 2] → 2 (1+1+1 and 1+2).",
    brute: "Recursion: take one more copy of coin i, or move on to coin i + 1. It visits at least one leaf per combination, and there can be more than 10⁹.",
    bottleneck: "The recursion recounts the same (coin, remaining amount) pairs many times; there are only k · (amount + 1) of them.",
    invariant: "After a coin is processed, ways[s] counts the multisets of the coins so far that make s. It breaks if the amounts are the outer loop (orders are counted) or the inner loop runs downwards (no reuse)."
  },
  hints: {
    h1: `<p>To count each combination once, fix an order in which coins are decided: first how many of coin 0, then how many of coin 1, and so on. What does the count look like after only the first few coins have been decided?</p>`,
    h2: `<p>Let ways[i][s] be the number of combinations of the first i coins that make s. Such a combination either uses no copy of coin i − 1, or it uses at least one, and taking one copy away leaves a combination of the <i>same</i> first i coins that makes s − coin.</p>`,
    idea: `<p><code>ways[0] = 1</code>. For each coin in the outer loop, run s upwards from the coin to <code>amount</code> and do <code>ways[s] += ways[s − coin]</code>. Upwards, because <code>ways[s − coin]</code> must already include this coin, so it can be used again. Return <code>ways[amount]</code>.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>ways[i][s] is the number of combinations that use only the first i coins (each any number of times) and add up to exactly s. Ordering the coins and deciding them one at a time is what makes every combination appear once: a combination is just a count for each coin.</p>` },
    { label: "The transition", html: `<p>Split the combinations for (i, s) on coin i − 1, worth c. Those that use none of it are counted by ways[i − 1][s]. Those that use at least one become, after removing one copy, a combination of the same first i coins for s − c: ways[i][s − c]. So <code>ways[i][s] = ways[i − 1][s] + ways[i][s − c]</code> when s ≥ c. The second term is in row i, not i − 1, because the coin may be used again.</p>` },
    { label: "The base cases", html: `<p>ways[0][0] = 1: with no coins, the empty combination makes 0. ways[0][s] = 0 for s &gt; 0. ways[i][0] = 1 for every i follows from the transition, since no coin fits.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>Coins in the outer loop, one row per coin; inside, s increasing, because ways[i][s] reads ways[i][s − c] from the same row. The answer is ways[k][<code>amount</code>], after every coin.</p>` },
    { label: "Reduce the space, and why the loops cannot swap", html: `<p>Keep one row and update it in place: before the update <code>ways[s]</code> still holds row i − 1, and running s upwards means <code>ways[s − coin]</code> already holds row i, exactly as the transition wants. Swapping the loops, amounts outside and coins inside, computes <code>ways[s] = Σ ways[s − c]</code> over the last coin c, which counts ordered sequences: 1 + 2 and 2 + 1 separately. Running s downwards reads row i − 1 instead, so each coin is used at most once.</p>` },
    { label: "Reconstruct the combinations", html: `<p>A counting DP has no single best choice to trace; to list the combinations, keep the 2-D table and backtrack from (k, <code>amount</code>). At (i, s), branch into "one more coin i − 1" when ways[i][s − c] &gt; 0 and into "no more of coin i − 1" when ways[i − 1][s] &gt; 0. The table guarantees that every branch you take ends in a real combination, so the listing never wastes work on dead ends.</p>` }
  ],
  correctness: `<p><b>Each combination is counted once.</b> A combination is determined by its copy counts (n₁, …, n_k). Deciding the coins in a fixed order gives each count vector exactly one place in the recursion: either it has no copy of the last coin considered, or it has at least one. The two cases do not overlap and cover everything, so the transition adds two disjoint counts.</p>
<p><b>Invariant of the one-row loop.</b> Before coin i is processed, <code>ways[s]</code> = ways[i − 1][s] for all s. During the upward loop, when s is reached, the entries below s have already been updated, so <code>ways[s − c]</code> = ways[i][s − c], while <code>ways[s]</code> itself still holds ways[i − 1][s]. The addition therefore stores ways[i − 1][s] + ways[i][s − c] = ways[i][s]. Entries below c do not change, which is right, because coin i cannot appear in a smaller sum. After the loop the row is row i.</p>
<p><b>Initialisation and termination.</b> Before any coin, the row is ways[0]: 1 at 0 and 0 elsewhere. After the last coin it is ways[k], and <code>ways[amount]</code> is the answer. Overflow in intermediate cells does not matter: int addition in Java is exact modulo 2³², every cell is a sum of earlier cells, so the last cell is correct modulo 2³², and the true answer is promised to fit in an int.</p>`,
  complexity: `<p><b>Time.</b> For each of the k coins the inner loop runs <code>amount − coin + 1</code> times with one addition: O(k · amount), at most 300 × 5000 = 1.5·10⁶ additions.</p>
<p><b>Space.</b> One <code>int[amount + 1]</code>, about 20 KB: O(amount). The 2-D table needed for listing the combinations would be (k + 1) × (amount + 1) ints, about 6 MB at the limits.</p>
<p><b>The recursion</b> without memoisation reaches at least one leaf per combination: 432 699 251 leaves for the amount 5000 with the coins 1, 5, 10, 25 and 50.</p>`,
  traceNote: `<p>One row per coin, showing the whole array after that coin. After the coin 1 every amount has one way. The coin 2 adds the ways that use it: ways[4] becomes 1 + ways[2] = 3, where ways[2] has already been updated in this same pass, which is how one coin is used twice. The coin 5 adds exactly one way, to ways[5].</p>`,
  wrong: [
    {
      id: "w1", label: "Amounts in the outer loop, coins inside", defect: "update-order",
      code: "class Solution {\n    public int change(int amount, int[] coins) {\n        int[] ways = new int[amount + 1];\n        ways[0] = 1;\n        for (int s = 1; s <= amount; s++) {               // amounts outside\n            for (int coin : coins) {                      // coins inside: any coin can be last\n                if (coin <= s) ways[s] += ways[s - coin];\n            }\n        }\n        return ways[amount];\n    }\n}\n",
      why: `<p>With the amounts outside, <code>ways[s]</code> becomes the sum over every possible <i>last</i> coin of the ways to make the rest, and the rest may end with any coin too. That counts sequences, not combinations: for 3 with [1, 2] it counts 1+1+1, 1+2 and 2+1, giving 3 instead of 2. This is the right code for Combination Sum IV, where order matters. Putting the coins outside forces every combination to be built in one fixed coin order.</p>`,
      test: { a: [3, [1, 2]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Running the amounts downwards", defect: "update-order",
      find: "for (int s = coin; s <= amount; s++) {",
      replace: "for (int s = amount; s >= coin; s--) {           // downwards, as in the 0/1 knapsack",
      why: `<p>The downward loop is the 0/1 knapsack habit from Partition Equal Subset Sum: it reads <code>ways[s − coin]</code> before this coin has touched it, so each coin is used at most once. For 2 with [1] it finds no way, because 1 + 1 needs the coin twice; the answer is 1. In the unbounded knapsack the cell below must already include the current coin, so the loop runs upwards.</p>`,
      test: { a: [2, [1]], e: 1 }
    },
    {
      id: "w3", label: "Returning 0 for the amount 0", defect: "edge-case",
      find: "        ways[0] = 1;                                      // one way to make 0: take no coins\n",
      replace: "        if (amount == 0) return 0;                        // \"nothing to pay, so no ways\"\n        ways[0] = 1;\n",
      why: `<p>It feels natural that paying nothing has no ways, but the empty combination is one way, and it is the same fact as the base case <code>ways[0] = 1</code> that every other count is built on. For 0 with [7] the answer is 1. If this early return is right, the base case must be wrong, and the other way round: the two cannot disagree.</p>`,
      test: { a: [0, [7]], e: 1 }
    },
    {
      id: "w4", label: "Plain recursion: one more copy, or the next coin", defect: "too-slow",
      code: "class Solution {\n    public int change(int amount, int[] coins) {\n        return count(coins, 0, amount);\n    }\n\n    private int count(int[] coins, int i, int remaining) {   // combinations of coins[i..] that make remaining\n        if (remaining == 0) return 1;\n        if (remaining < 0 || i == coins.length) return 0;\n        return count(coins, i, remaining - coins[i]) + count(coins, i + 1, remaining);\n    }\n}\n",
      why: `<p>The recursion counts each combination exactly once, so it is correct, but it finds them one at a time: every combination is a separate leaf that returns 1. For the amount 5000 with the coins 1, 5, 10, 25 and 50 there are 432 699 251 of them. The result of a call depends only on (i, remaining), at most 300 × 5001 pairs, which is the table the DP fills.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Coin Change (LeetCode 322):</b> the fewest coins instead of the number of combinations. A minimum does not care how often a multiset is seen, so there the loop order is free.</p>`,
    `<p><b>Combination Sum IV (LeetCode 377) and Coin Combinations I (CSES 1635):</b> order matters, so the amounts go outside and the coins inside, the loop order that is wrong here.</p>`,
    `<p><b>Coin Combinations II (CSES 1636):</b> this problem with up to 100 coins and amounts up to 10⁶, and the answer modulo 10⁹ + 7: reduce after every addition, and write the loop so that the inner body stays a single addition.</p>`,
    `<p><b>Each coin at most once:</b> count the subsets with a given sum, as in Target Sum (LeetCode 494). The same table, with the inner loop running downwards.</p>`
  ],
  explain: `<p>"It's a counting knapsack where every coin can be reused and order doesn't matter. To count each combination once, I decide the coins in a fixed order. The state is ways of i and s, the combinations of the first i coins that make s. A combination either uses none of coin i, which is ways of i minus one and s, or at least one, and removing one copy leaves a combination of the same coins for s minus the coin. The base case is ways of zero equals one, the empty combination. With one array, I put the coins in the outer loop and run s upwards, so that ways of s minus coin already includes the current coin. If I swapped the loops I'd count orders, one plus two and two plus one separately, and if I ran s downwards each coin could be used only once. The answer is ways of amount. That's O(k times amount), one and a half million additions, and O(amount) space. I'd test amount zero, which is one, three with one and two, which is two, and an impossible amount."</p>`,
  followups: [
    { q: "Why does swapping the two loops change the answer, when it does not in Coin Change?", a: "With amounts outside, each cell sums over every possible last coin, and the rest can again end with any coin, so every ordering of a multiset is a separate path: that counts sequences. A minimum is the same however many paths reach it, which is why Coin Change does not care." },
    { q: "What changes if the answer can be huge?", a: "Return it modulo a prime such as 10⁹ + 7, as CSES does: apply the modulo after every addition, and keep the cells in an int or a long. In Java, ways[s] += ways[s − c]; if (ways[s] >= MOD) ways[s] -= MOD; is enough, because both terms are already below MOD." }
  ],
  insight: {
    trigger: "Count the ways to reach a total with reusable items, where the order of the items does not matter.",
    technique: "Unbounded knapsack counting: coins in the outer loop, amounts upwards inside, ways[s] += ways[s − coin], with ways[0] = 1.",
    invariant: "After each coin, ways[s] counts the multisets of the coins so far that add up to s.",
    trap: "Swapping the loops counts orders, a downward loop forbids reuse, and the amount 0 has one way, not none."
  },
  related: ["P0322", "P0377", "CSES1636", "CSES1635", "P0494"]
};
