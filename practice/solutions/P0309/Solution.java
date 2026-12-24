class Solution {
    public int maxProfit(int[] prices) {
        int hold = -prices[0];                            // day 0: bought today
        int sold = Integer.MIN_VALUE;                     // day 0: impossible (only compared, never added to)
        int rest = 0;                                     // day 0: no share, free to buy tomorrow
        // Invariant: after day i, hold, sold and rest are the best profits of any plan that ends day i
        // holding a share, having sold on day i, and holding nothing without selling on day i.
        for (int i = 1; i < prices.length; i++) {
            int newHold = Math.max(hold, rest - prices[i]);   // keep the share, or buy (never the day after a sale)
            int newSold = hold + prices[i];                    // sell the share held yesterday
            int newRest = Math.max(rest, sold);                // stay out, or sit out the cooldown
            hold = newHold;
            sold = newSold;
            rest = newRest;
            Trace.row("day", i, "price", prices[i], "hold", hold, "sold", sold, "rest", rest); // @trace
        }
        return Math.max(sold, rest);                       // end the last day without a share
    }
}
