// Mirror of the dp/stock-cooldown engine (src/app/widgets/dp.js): best time to buy and sell stock
// with a cooldown (LeetCode 309) as a state machine, as in the reference solution of P0309. After
// day i, hold is the best profit of a plan that ends the day holding a share, sold of one that sold
// on day i, and rest of one that holds nothing and did not sell that day. sold starts at
// Integer.MIN_VALUE: nobody can sell on day 0 (it is only compared, never added to).
// Check: node tools/verify-widgets.mjs --only dp/stock-cooldown
class StockCooldown {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> maxProfit(in.ints("prices")));
    }

    // @code-start
    static int maxProfit(int[] prices) {
        Steps.before("Read the input"); // @step
        int hold = -prices[0];
        Steps.after("Name the states", "hold", hold); // @step
        int sold = Integer.MIN_VALUE;
        Steps.after("Start on day 0", "hold", hold, "sold", sold); // @step
        int rest = 0;
        Steps.after("Start on day 0", "hold", hold, "sold", sold, "rest", rest); // @step
        for (int i = 1; i < prices.length; i++) {
            int newHold = Math.max(hold, rest - prices[i]);
            Steps.after("Fill the next day", "i", i, "newHold", newHold, "hold", hold, "sold", sold, "rest", rest); // @step
            int newSold = hold + prices[i];
            Steps.after("Fill the next day", "i", i, "newHold", newHold, "newSold", newSold, "hold", hold, "sold", sold, "rest", rest); // @step
            int newRest = Math.max(rest, sold);
            Steps.after("Fill the next day", "i", i, "newHold", newHold, "newSold", newSold, "newRest", newRest, "hold", hold, "sold", sold, "rest", rest); // @step
            hold = newHold;
            sold = newSold;
            rest = newRest;
        }
        Steps.before("Return the answer", "hold", hold, "sold", sold, "rest", rest); // @step
        return Math.max(sold, rest);
    }
    // @code-end
}
