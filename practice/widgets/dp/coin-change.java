// Mirror of the dp/coin-change engine (src/app/widgets/dp.js): coin change (LeetCode 322), the
// fewest coins that make each amount, unbounded (each coin may be used again). amount + 1 marks an
// amount that no combination has reached yet; dp[a] tries every coin c <= a as the last coin.
// Check: node tools/verify-widgets.mjs --only dp/coin-change
import java.util.*;

class CoinChange {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> coinChange(in.ints("coins"), in.integer("amount")));
    }

    // @code-start
    static int coinChange(int[] coins, int amount) {
        Steps.before("Read the input", "coins", coins, "amount", amount); // @step
        int[] dp = new int[amount + 1];
        Steps.after("Name the state", "amount", amount, "dp", dp); // @step
        Arrays.fill(dp, amount + 1);
        Steps.after("Mark every amount unreached", "amount", amount, "dp", dp); // @step
        dp[0] = 0;
        Steps.after("Set the base case", "amount", amount, "dp", dp); // @step
        for (int a = 1; a <= amount; a++) {
            for (int c : coins) {
                if (c <= a) {
                    dp[a] = Math.min(dp[a], dp[a - c] + 1);
                    Steps.after("Try each coin as the last one", "a", a, "c", c, "dp", dp); // @step
                }
            }
        }
        Steps.before("Return the answer", "amount", amount, "dp", dp); // @step
        return dp[amount] > amount ? -1 : dp[amount];
    }
    // @code-end
}
