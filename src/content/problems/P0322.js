export default {
  id: "P0322",
  source: "LeetCode 322",
  site: "leetcode",
  num: 322,
  title: "Coin Change",
  url: "https://leetcode.com/problems/coin-change/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["knapsack", "dp-1d"],
  module: "m22",
  seenInGuide: true,

  contract: `<p>You get the values of some coins, all different, and a target <code>amount</code>. You have an unlimited supply of every coin. Return the smallest number of coins whose values add up to exactly <code>amount</code>, or −1 if no combination of the coins makes it. The amount 0 needs no coins at all.</p>`,
  clarify: [
    { q: "Can a coin be used more than once?", a: "Yes, as often as you like. That makes it an unbounded knapsack: each coin is an item with unlimited copies." },
    { q: "What should the amount 0 return?", a: "0. The empty set of coins already makes 0, so no coin is needed. It is not −1." },
    { q: "Can a coin be larger than the amount?", a: "Yes, a coin can be as large as 2³¹ − 1 while the amount is at most 10⁴. Such a coin can never be used, and the code must skip it before computing s − coin, which would otherwise index below zero." },
    { q: "Is the largest coin first always right?", a: "No. With coins 1, 3 and 4 and the amount 6 it takes 4 + 1 + 1, three coins, while 3 + 3 needs two. It is right only for special coin systems, such as 1, 2, 5, 10." },
    { q: "Can the count overflow?", a: "No. Every coin is at least 1, so an answer never needs more than the amount itself, 10⁴ coins. The danger is the value you choose for \"impossible\": Integer.MAX_VALUE + 1 wraps around to a negative number." }
  ],
  constraints: `<p>1 ≤ <code>coins.length</code> ≤ 12 · 1 ≤ <code>coins[i]</code> ≤ 2³¹ − 1, all different · 0 ≤ <code>amount</code> ≤ 10⁴</p>`,
  target: `<p>Trying every combination of coins is exponential: with the coin 1 alone there are already 10⁴ coins to place. But the answer for an amount depends only on the answers for smaller amounts, and there are only amount + 1 = 10 001 of those. A table over amounts, with 12 coins tried for each, is about 1.2·10⁵ simple steps: O(amount · k) time and O(amount) space.</p>`,
  handExample: {
    input: "coins = [1, 5, 6, 9], amount = 11",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>5 + 6 = 11 uses two coins, and no single coin is worth 11. Taking the largest coin first gives 9 + 1 + 1, three coins: the 9 looks like progress but leaves 2, which only the 1s can pay.</p>`
  },
  six: {
    contract: "Unlimited coins of each value; the fewest coins that add up to exactly amount, or −1 if impossible; amount 0 needs 0 coins.",
    constraints: "At most 12 coins, amount ≤ 10⁴, coin values up to 2³¹ − 1: a DP over amounts, about 1.2·10⁵ steps.",
    example: "[1, 5, 6, 9], 11 → 2 (5 + 6); largest coin first gives 3 (9 + 1 + 1).",
    brute: "Recursion over the last coin: fewest(s) = 1 + the minimum of fewest(s − coin) over the coins. Exponential, because the same amounts are solved again and again.",
    bottleneck: "There are only amount + 1 different subproblems; the recursion solves each of them a huge number of times.",
    invariant: "When amount s is reached, fewest[t] is final for every t < s, and an amount that cannot be made holds the sentinel amount + 1. It breaks with Integer.MAX_VALUE as the sentinel (adding 1 wraps around) and with the largest coin first."
  },
  hints: {
    h1: `<p>Look at the last coin of a best combination for the amount. What is left to pay once that coin is set aside, and what must be true about the coins that pay it?</p>`,
    h2: `<p>Let fewest[s] be the fewest coins that make exactly s. If the last coin is c, the other coins make s − c, and they must be a best way to make s − c. So fewest[s] depends only on smaller amounts. Which value will you store for "impossible", and is it safe to add 1 to it?</p>`,
    idea: `<p>Set <code>fewest[0] = 0</code> and every other entry to <code>amount + 1</code>, a count no real answer reaches. For s from 1 to <code>amount</code> and every coin c ≤ s, set <code>fewest[s] = min(fewest[s], fewest[s − c] + 1)</code>. Return −1 if <code>fewest[amount]</code> is still <code>amount + 1</code>, and the entry otherwise.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>fewest[s] is the smallest number of coins whose values add up to exactly s, for every s from 0 to <code>amount</code>. An amount that no combination makes is marked "unreachable". Note the word <i>exactly</i>: the coins may not overshoot.</p>` },
    { label: "The transition", html: `<p>Take a best combination for s and look at its last coin c. The remaining coins make s − c, so there are at least fewest[s − c] of them. Every coin that fits is a candidate for the last one, so <code>fewest[s] = 1 + min over coins c ≤ s of fewest[s − c]</code>, skipping the amounts s − c that are unreachable. This is the unbounded knapsack: after using c, the rest may use c again.</p>` },
    { label: "The base case and the sentinel", html: `<p>fewest[0] = 0: no coins make 0. Every other entry starts as "unreachable". Store that as <code>amount + 1</code>, which is safe because an answer never needs more than <code>amount</code> coins (every coin is worth at least 1), and <code>amount + 2</code> still fits easily in an int. Integer.MAX_VALUE looks natural but is a trap: <code>Integer.MAX_VALUE + 1</code> wraps around to −2³¹, which then wins every minimum.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>fewest[s] reads only smaller amounts, so fill s = 1, 2, …, <code>amount</code> in increasing order; the coins can be tried in any order inside. The answer is fewest[<code>amount</code>], translated back to −1 if it is still the sentinel.</p>` },
    { label: "Reduce the space", html: `<p>The table is already one row: one int per amount, about 40 KB for 10⁴. It cannot shrink to a few variables, because a coin can reach back up to <code>amount</code> entries. The loop order does not matter here either: running the coins outside and the amounts inside, upwards, gives the same minimums. That freedom disappears in Coin Change II, which counts combinations.</p>` },
    { label: "Reconstruct the coins", html: `<p>To list the coins, also store <code>lastCoin[s]</code>, the coin that gave the minimum. Then walk from <code>amount</code>: output <code>lastCoin[s]</code> and move to <code>s − lastCoin[s]</code> until s reaches 0. The walk takes fewest[<code>amount</code>] steps.</p>` }
  ],
  correctness: `<p><b>Optimal substructure.</b> Let S be a smallest multiset of coins with sum s &gt; 0, and let c be any coin in it. Then S without one copy of c has sum s − c. If some multiset made s − c with fewer coins, adding c to it would make s with fewer coins than S, which is impossible. So |S| = 1 + fewest(s − c). Conversely, for every coin c ≤ s with s − c reachable, a best way to make s − c plus one c makes s, so fewest(s) ≤ 1 + fewest(s − c). Together, fewest(s) is exactly the minimum over the coins of 1 + fewest(s − c), and s is unreachable exactly when every s − c is.</p>
<p><b>Induction on s.</b> fewest[0] = 0 is right. When s is processed, every entry below s is final by the induction hypothesis, and the inner loop takes the minimum of the formula over every coin that fits. An entry stays at the sentinel <code>amount + 1</code> exactly when no candidate exists, and a reachable amount never needs more than <code>amount</code> coins, so the sentinel can never be confused with a real count.</p>
<p><b>The answer.</b> After the loop, fewest[<code>amount</code>] is the true minimum, or the sentinel, which the method returns as −1.</p>`,
  complexity: `<p><b>Time.</b> The outer loop runs <code>amount</code> times and the inner loop k ≤ 12 times, with one comparison, one subtraction and one array read each: O(amount · k), at most 10⁴ · 12 = 1.2·10⁵ steps. Coins larger than s cost one comparison and are skipped.</p>
<p><b>Space.</b> One <code>int[amount + 1]</code>, about 40 KB, so O(amount). The extra <code>lastCoin</code> array for reconstruction doubles that.</p>
<p><b>The plain recursion</b> without memoisation makes a call for every sequence of coins it can subtract, which grows exponentially with the amount.</p>`,
  traceNote: `<p>Each row is one amount. The map lists, for every coin that fits and leaves a reachable rest, the count 1 + fewest[s − coin], and fewest[s] is the smallest of them. At s = 6 the coin 3 gives 2 while the coin 4 gives 3: the largest coin is not the best last coin.</p>`,
  wrong: [
    {
      id: "w1", label: "Taking the largest coin first", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int coinChange(int[] coins, int amount) {\n        int[] sorted = coins.clone();\n        Arrays.sort(sorted);\n        int count = 0, remaining = amount;\n        for (int i = sorted.length - 1; i >= 0 && remaining > 0; i--) {   // largest coin first\n            count += remaining / sorted[i];               // as many of this coin as fit\n            remaining %= sorted[i];\n        }\n        return remaining == 0 ? count : -1;\n    }\n}\n",
      why: `<p>Paying with the largest coin that fits is how change is counted out at a ticket counter, and for coin systems such as 1, 2, 5, 10 it is optimal. For other systems it is not: with 1, 3 and 4 and the amount 6 it takes 4, then 1 and 1, three coins, while 3 + 3 needs two. Worse, it can miss an answer altogether: with 7, 11 and 13 and the amount 100 it takes seven 13s, then cannot pay the remaining 9, and returns −1, although six 13s and two 11s make 100. The DP tries every coin as the last one instead of committing to one.</p>`,
      test: { a: [[1, 3, 4], 6], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Integer.MAX_VALUE as \"impossible\"", defect: "overflow",
      find: "int unreachable = amount + 1;                     // more coins than any real answer can need",
      replace: "int unreachable = Integer.MAX_VALUE;              // \"infinity\"",
      why: `<p>Integer.MAX_VALUE reads like infinity, but Java's int arithmetic wraps around: <code>Integer.MAX_VALUE + 1</code> is −2147483648. For coins [2] and the amount 3, fewest[1] is unreachable, so at s = 3 the candidate <code>fewest[1] + 1</code> becomes −2147483648, which is smaller than anything, and the method returns it. Either skip unreachable entries before adding 1, or use a sentinel such as <code>amount + 1</code> that leaves room to add.</p>`,
      test: { a: [[2], 3], e: -1 }
    },
    {
      id: "w3", label: "Plain recursion without memoisation", defect: "too-slow",
      code: "class Solution {\n    public int coinChange(int[] coins, int amount) {\n        if (amount == 0) return 0;\n        int best = -1;\n        for (int coin : coins) {\n            if (coin > amount) continue;\n            int rest = coinChange(coins, amount - coin);  // the same smaller amounts, again and again\n            if (rest >= 0 && (best < 0 || rest + 1 < best)) best = rest + 1;\n        }\n        return best;\n    }\n}\n",
      why: `<p>This is the recurrence exactly, so it is correct, and on small amounts it looks fine. But nothing remembers an answer: the call for 9 999 with twelve even coins branches twelve ways, and so does every call below it, thousands of levels deep, so the number of calls explodes long before the amount runs out. Only 10 001 different amounts exist; caching each result the first time (memoisation) or filling the table in order makes it O(amount · k).</p>`,
      perf: 2
    },
    {
      id: "w4", label: "Returning the sentinel instead of −1", defect: "edge-case",
      find: "return fewest[amount] == unreachable ? -1 : fewest[amount];",
      replace: "return fewest[amount];                            // amount + 1 when no combination exists",
      why: `<p>The table uses <code>amount + 1</code> as its private mark for "impossible", but the contract asks for −1. For coins [5] and the amount 3 this version returns 4, a count of coins that does not exist. Translate the sentinel at the boundary, in the return statement, and test an impossible amount on purpose.</p>`,
      test: { a: [[5], 3], e: -1 }
    }
  ],
  variations: [
    `<p><b>Coin Change II (LeetCode 518):</b> count the combinations instead of minimising the coins. The table is the same shape, but now the coins must be the outer loop, or orders like 1 + 2 and 2 + 1 are counted twice.</p>`,
    `<p><b>Perfect Squares (LeetCode 279):</b> the coins are the squares 1, 4, 9, … up to n, and the question is the fewest that add up to n: the same DP with generated coins.</p>`,
    `<p><b>Each coin at most once:</b> that is the 0/1 knapsack of Partition Equal Subset Sum (LeetCode 416), where the inner loop must run downwards over the amounts. CSES 1634, Minimizing Coins, is this problem with up to 100 coins and amounts up to 10⁶, a good speed test for the same Java code.</p>`,
    `<p><b>As a shortest path:</b> treat every amount from 0 to the target as a node and every coin as an edge of length 1. A breadth-first search from 0 reaches each amount with the fewest coins first, which is another way to see why the answer for s depends only on smaller amounts.</p>`
  ],
  explain: `<p>"First I checked the greedy, largest coin first, and it fails: with coins one, three and four, the amount six needs two threes, but the greedy takes four, one and one. So I use DP. The state is fewest of s, the fewest coins that make exactly s. For the transition I look at the last coin c: the rest is a best way to make s minus c, so fewest of s is one plus the minimum of fewest of s minus c over all coins that fit. The base case is fewest of zero equals zero. I fill s from one up to the amount, because each entry only reads smaller amounts, and the answer is fewest of amount, or minus one if it was never reached. For 'impossible' I store amount plus one, not Integer.MAX_VALUE, because adding one to MAX_VALUE wraps to a negative number. That's O(amount times k) time, about a hundred and twenty thousand steps, and O(amount) space. I'd test amount zero, an impossible amount, a coin larger than the amount, and one, three, four with six."</p>`,
  followups: [
    { q: "How would you return the coins themselves, not only how many?", a: "Store, for each amount, the coin that gave the minimum. Then start at the amount and repeatedly output that coin and subtract it, until you reach 0. That adds one int array and O(answer) time." },
    { q: "When is the largest coin first correct?", a: "Only for special coin systems, called canonical, such as 1, 2, 5, 10, 20, 50. A known result by Kozen and Zaks says that if the greedy ever fails, it already fails below the sum of the two largest coins, so you can test a system by comparing the greedy with this DP up to that bound." }
  ],
  insight: {
    trigger: "The fewest items that add up to exactly a target, with every item reusable.",
    technique: "Unbounded knapsack over amounts: fewest[s] = 1 + min over coins of fewest[s − coin], filled for increasing s.",
    invariant: "Every amount below s is final before s is computed, and an unreachable amount holds a sentinel larger than any real answer.",
    trap: "Largest coin first (1, 3, 4 and 6), Integer.MAX_VALUE + 1 wrapping to a negative number, and returning the sentinel instead of −1."
  },
  related: ["P0518", "P0279", "P0377", "P0416"]
};
