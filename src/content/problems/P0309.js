export default {
  id: "P0309",
  source: "LeetCode 309",
  site: "leetcode",
  num: 309,
  title: "Best Time to Buy and Sell Stock with Cooldown",
  url: "https://leetcode.com/problems/best-time-to-buy-and-sell-stock-with-cooldown/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["dp-1d"],
  module: "m22",

  contract: `<p><code>prices[i]</code> is a share's price on day i. You may buy and sell as many times as you like, one share at a time: you must sell before you buy again. After a sale you must wait one full day (the cooldown) before the next purchase. Return the largest total profit; making no trade at all, with profit 0, is allowed.</p>`,
  clarify: [
    { q: "Can I buy and sell on the same day, or hold two shares?", a: "You hold at most one share. Buying and selling on the same day gains nothing, so it never matters." },
    { q: "What exactly does the cooldown forbid?", a: "Buying on the day right after a sale. Selling on day i means the next purchase can be on day i + 2 at the earliest." },
    { q: "Is there a fee or a limit on the number of trades?", a: "No fee and no limit; only the cooldown. (Those rules are the variations 714, 123 and 188.)" },
    { q: "Can the profit overflow?", a: "No. Prices are at most 1000 and there are at most 5000 days, so the profit is at most 1000 · 2500 = 2.5·10⁶." }
  ],
  constraints: `<p>1 ≤ <code>prices.length</code> ≤ 5000 · 0 ≤ <code>prices[i]</code> ≤ 1000</p>`,
  target: `<p>Trying every plan of buys, sells and waits is exponential. Each day only needs to know which of three situations you could be in, so a DP over days with three numbers per day is O(n) time, and keeping only yesterday's three numbers is O(1) space.</p>`,
  handExample: {
    input: "prices = [3, 1, 5, 2, 6]",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>Buying at 1 and selling at 5 earns 4, but then day 3 is a cooldown, so the dip to 2 cannot be bought, and nothing else fits. Buying at 1 and holding until the 6 earns 5, which is the best. Without the cooldown the answer would be 4 + 4 = 8.</p>`
  },
  six: {
    contract: "Unlimited trades of one share, sell before buying again, no purchase on the day after a sale; maximise profit.",
    constraints: "n ≤ 5000, prices ≤ 1000 (profit ≤ 2.5·10⁶): O(n) DP, O(1) space.",
    example: "[3, 1, 5, 2, 6] → 5 (buy at 1, sell at 6).",
    brute: "Recurse day by day: with no share, buy or wait; with a share, sell (and skip a day) or wait. Exponential.",
    bottleneck: "The recursion re-solves the same (day, situation) pairs; there are only three situations at the end of a day, so three numbers per day suffice.",
    invariant: "hold, sold and rest are the best profits ending today with a share, having sold today, and with no share and no sale today; each is computed from yesterday's three. It breaks if the states are updated in place."
  },
  hints: {
    h1: `<p>At the end of any day, what situations can you be in? Which of them decide what you are allowed to do tomorrow?</p>`,
    h2: `<p>There are three: you hold a share, you sold today (so tomorrow you may not buy), or you hold nothing and did not sell today (free to buy). Write the best profit for each, and for each one ask from which of yesterday's situations you can get there.</p>`,
    idea: `<p><code>hold = max(hold, rest − price)</code>, <code>sold = hold + price</code>, <code>rest = max(rest, sold)</code>, all three from yesterday's values, so compute the new values first and then assign. Start with <code>hold = −prices[0]</code>, <code>rest = 0</code> and an impossible <code>sold</code>; the answer is <code>max(sold, rest)</code>.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>Three numbers for the end of each day i: hold[i], the best profit of a plan that ends day i holding a share; sold[i], the best profit of a plan that sold on day i; rest[i], the best profit of a plan that ends day i with no share and no sale that day. Profit counts money spent as negative.</p>` },
    { label: "The transitions", html: `<p>hold[i] = max(hold[i − 1], rest[i − 1] − <code>prices[i]</code>): keep the share, or buy today, which is only allowed from rest because of the cooldown. sold[i] = hold[i − 1] + <code>prices[i]</code>: sell the share you held. rest[i] = max(rest[i − 1], sold[i − 1]): stay out, or sit out the cooldown after yesterday's sale.</p>` },
    { label: "The base cases", html: `<p>Day 0: hold[0] = −<code>prices[0]</code> (buy on day 0), rest[0] = 0 (do nothing), and sold[0] is impossible, since there is nothing to sell. <code>Integer.MIN_VALUE</code> marks it safely: it is only ever compared, never added to.</p>` },
    { label: "The evaluation order", html: `<p>Day i reads only day i − 1, so go forward through the days. Within a day, all three new values must come from the <i>old</i> ones.</p>` },
    { label: "Where the answer is", html: `<p>max(sold[n − 1], rest[n − 1]): end without a share. hold[n − 1] is never better, because it paid for a share that was never sold.</p>` },
    { label: "Reduce the space", html: `<p>Keep three ints. Compute <code>newHold</code>, <code>newSold</code> and <code>newRest</code> from the old values, then assign all three. Assigning one before computing the next would let today's sale feed today's rest and so skip the cooldown.</p>` }
  ],
  correctness: `<p><b>The three states cover every plan.</b> At the end of day i a plan either holds a share, or holds none; if it holds none, it either sold on day i or did not. So every plan is in exactly one of the three situations, and each situation fixes what may happen next: from hold you may sell or keep; from sold you may only rest the next day; from rest you may buy or keep resting.</p>
<p><b>Each transition lists every legal way in.</b> A plan holding a share at the end of day i either held it at the end of day i − 1 or bought on day i, and buying on day i requires that it neither held a share nor sold on day i − 1: that is the rest state. A plan that sold on day i held a share the day before. A plan in rest on day i was in rest or sold on day i − 1. Choosing the best earlier plan for each way in gives the best plan for the state, because what happens after day i − 1 depends only on the state, not on how it was reached.</p>
<p><b>Induction.</b> The day-0 values are right: the only plans are "buy" (hold), "do nothing" (rest), and no sale is possible. If yesterday's three values are right, the loop computes today's three by the transitions from yesterday's values only, so they are right too. The best overall plan ends without a share, in sold or rest, so the answer is max(sold, rest).</p>`,
  complexity: `<p><b>Time.</b> One pass of n − 1 days, each with two <code>Math.max</code> calls and two additions: O(n), at most 5000 steps. The recursion without memoisation branches twice per day.</p>
<p><b>Space.</b> O(1): three ints and three temporaries, instead of three arrays of n values.</p>`,
  traceNote: `<p>Watch day 4, the price 0: <code>hold</code> jumps to 2, buying with the profit of the earlier trade that is in <code>rest</code>, because the cooldown after that sale on day 1 is over. Day 5 sells that share for a total of 7.</p>`,
  wrong: [
    {
      id: "w1", label: "Updating the three states in place", defect: "update-order",
      find: "            int newHold = Math.max(hold, rest - prices[i]);   // keep the share, or buy (never the day after a sale)\n            int newSold = hold + prices[i];                    // sell the share held yesterday\n            int newRest = Math.max(rest, sold);                // stay out, or sit out the cooldown\n            hold = newHold;\n            sold = newSold;\n            rest = newRest;",
      replace: "            hold = Math.max(hold, rest - prices[i]);          // updated in place\n            sold = hold + prices[i];                           // reads today's hold\n            rest = Math.max(rest, sold);                       // reads today's sale: no cooldown",
      why: `<p>The transitions say "from yesterday", but in this order <code>rest</code> already includes <i>today's</i> sale, so tomorrow's purchase can follow a sale directly and the cooldown disappears. For [1, 2, 1, 2] it sells on day 1, buys again on day 2 and returns 2, while the right answer is 1. With a state machine, compute every new value from the old ones before assigning any of them.</p>`,
      test: { a: [[1, 2, 1, 2]], e: 1 }
    },
    {
      id: "w2", label: "Adding up every rise", defect: "greedy",
      code: "class Solution {\n    public int maxProfit(int[] prices) {\n        int profit = 0;\n        for (int i = 1; i < prices.length; i++)\n            if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];   // take every rise\n        return profit;\n    }\n}\n",
      why: `<p>This greedy is the correct answer to Best Time to Buy and Sell Stock II, where trades are unlimited and free. Here two rises separated by one day cannot both be taken in full: for [1, 2, 3, 0, 2] it adds 1 + 1 + 2 = 4, but selling at 3 makes day 3 a cooldown, so buying at 0 is not allowed; the best plan earns 3. The extra rule is what turns a greedy problem into a state machine.</p>`,
      test: { a: [[1, 2, 3, 0, 2]], e: 3 }, stress: true
    },
    {
      id: "w3", label: "Returning the sold state only", defect: "edge-case",
      find: "        return Math.max(sold, rest);                       // end the last day without a share",
      replace: "        return sold;                                       // the last sale",
      why: `<p>"The profit is made when you sell" suggests reading the answer from <code>sold</code>. But the best plan may sell before the last day, or never: for falling prices [3, 2, 1] the best is to do nothing, which is <code>rest</code> = 0, while <code>sold</code> is −1. For one day it would even return <code>Integer.MIN_VALUE</code>. Question 5 of the method, "where is the answer?", has to cover every state that a finished plan can be in.</p>`,
      test: { a: [[3, 2, 1]], e: 0 }
    },
    {
      id: "w4", label: "Trying every plan with plain recursion", defect: "too-slow",
      code: "class Solution {\n    public int maxProfit(int[] prices) {\n        return best(prices, 0, false);\n    }\n\n    private int best(int[] p, int day, boolean holding) {\n        if (day >= p.length) return 0;\n        int wait = best(p, day + 1, holding);\n        int act = holding ? p[day] + best(p, day + 2, false)   // sell, then a day of cooldown\n                          : -p[day] + best(p, day + 1, true);  // buy\n        return Math.max(wait, act);\n    }\n}\n",
      why: `<p>The recursion describes the rules exactly and is correct, but it branches twice on every day, so it tries an exponential number of plans: 5000 days are far out of reach. Its result depends only on (day, holding), 2n states, so memoising them gives O(n); the three-state loop is that table, filled forwards.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Best Time to Buy and Sell Stock II (LeetCode 122):</b> no cooldown, so two states, holding and not holding, and the answer equals the sum of every rise.</p>`,
    `<p><b>Best Time to Buy and Sell Stock with Transaction Fee (LeetCode 714):</b> two states again, with the fee subtracted on every sale.</p>`,
    `<p><b>Best Time to Buy and Sell Stock III and IV (LeetCode 123 and 188):</b> at most k trades, so the state also counts the trades used: 2k states per day.</p>`,
    `<p><b>House Robber (LeetCode 198):</b> another two-state rule, "taken" or "not taken", where taking one item forbids the next, much like a sale forbids the next day's purchase.</p>`
  ],
  explain: `<p>"I modelled each day's end as one of three situations: holding a share, having just sold, or resting, which means no share and no sale today. The cooldown only matters through the sold state, because you can't buy the day after a sale. For each state I keep the best profit. Holding comes from holding yesterday or from buying today, but only out of rest. Sold comes from yesterday's hold plus today's price. Rest comes from yesterday's rest or yesterday's sale, which is the cooldown day. Day zero is hold equals minus the first price, rest zero, and sold impossible, which I mark with MIN_VALUE since I only compare it. The answer is the larger of sold and rest at the end. The one trap is updating in place: all three new values must come from yesterday's values. That's O(n) time and O(1) space. I'd test one day, falling prices, and a case where the cooldown blocks a second trade."</p>`,
  followups: [
    { q: "What if the cooldown lasted k days instead of one?", a: "A purchase on day i then needs the last sale to be on day i − k − 1 or earlier, so it should read the best profit with no share at the end of day i − k − 1. Keep the last k + 1 of those values in a small circular array, or chain k cooldown states after sold." },
    { q: "Why is the hold state never the answer?", a: "Ending with a share means paying for a share that is never sold. Not buying it at all gives a profit that is at least as high, since prices are never negative, so the best plan ends in sold or rest." }
  ],
  insight: {
    trigger: "Buy and sell with rules about what you may do next: a cooldown, a fee, a limit on trades.",
    technique: "A state-machine DP: one best value per situation at the end of each day, each computed from yesterday's values.",
    invariant: "hold, sold and rest are the best profits ending today with a share, having just sold, and free to buy; all three update from yesterday's three.",
    trap: "Updating the states in place, which deletes the cooldown, adding up every rise, and reading the answer from sold alone."
  },
  related: ["P0121", "P0122", "P0714", "P0198"]
};
