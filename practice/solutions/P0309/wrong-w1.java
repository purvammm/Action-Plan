// Wrong version w1 of P0309: Updating the three states in place (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxProfit(int[] prices) {
        int hold = -prices[0];                            // day 0: bought today
        int sold = Integer.MIN_VALUE;                     // day 0: impossible (only compared, never added to)
        int rest = 0;                                     // day 0: no share, free to buy tomorrow
        // Invariant: after day i, hold, sold and rest are the best profits of any plan that ends day i
        // holding a share, having sold on day i, and holding nothing without selling on day i.
        for (int i = 1; i < prices.length; i++) {
            hold = Math.max(hold, rest - prices[i]);          // updated in place
            sold = hold + prices[i];                           // reads today's hold
            rest = Math.max(rest, sold);                       // reads today's sale: no cooldown
        }
        return Math.max(sold, rest);                       // end the last day without a share
    }
}
