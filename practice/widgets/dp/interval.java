// Mirror of the dp/interval engine (src/app/widgets/dp.js): interval DP over lengths for the
// two-player game of LeetCode 486 and 877. dp[i][j] is the largest lead (own points minus the
// opponent's) that the player to move can force when values[i..j] is left; the player takes an
// end, and the opponent then leads by the value of the shorter interval. As in the reference
// solution of P0486, filled by length instead of by row.
// Check: node tools/verify-widgets.mjs --only dp/interval
class Interval {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> bestLead(in.ints("values")));
    }

    // @code-start
    static int bestLead(int[] values) {
        int n = values.length;
        Steps.after("Read the input", "n", n); // @step
        int[][] dp = new int[n][n];
        Steps.after("Name the state", "n", n, "dp", dp); // @step
        for (int i = 0; i < n; i++) {
            dp[i][i] = values[i];
            if (i == n - 1) Steps.after("Fill length 1", "i", i, "dp", dp); // @step
        }
        for (int len = 2; len <= n; len++) {
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                dp[i][j] = Math.max(values[i] - dp[i + 1][j], values[j] - dp[i][j - 1]);
                Steps.after("Fill by length", "len", len, "i", i, "j", j, "dp", dp); // @step
            }
        }
        Steps.before("Return the answer", "n", n, "dp", dp); // @step
        return dp[0][n - 1];
    }
    // @code-end
}
