// Mirror of the dp/min-cost-climb engine (src/app/widgets/dp.js): min cost climbing stairs
// (LeetCode 746). dp[i] is the least cost to stand on step i (step n is the top); dp[0] = dp[1] = 0
// because the climb may start on either. Then the space-reduced version with two variables, as in
// the reference solution of P0746. main checks that both methods return the same number.
// Check: node tools/verify-widgets.mjs --only dp/min-cost-climb
class MinCostClimb {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[] cost = in.ints("cost");
            int table = minCostClimbingStairs(cost);
            int two = minCostTwoVariables(cost);
            if (table != two) throw new IllegalStateException("two variables give " + two + ", the table " + table);
        });
    }

    // @code-start
    static int minCostClimbingStairs(int[] cost) {
        int n = cost.length;
        Steps.after("Read the input", "n", n); // @step
        int[] dp = new int[n + 1];
        Steps.after("Name the state", "n", n, "dp", dp); // @step
        for (int i = 2; i <= n; i++) {
            dp[i] = Math.min(dp[i - 1] + cost[i - 1], dp[i - 2] + cost[i - 2]);
            Steps.after("Fill the table", "i", i, "dp", dp); // @step
        }
        Steps.before("Return the answer", "n", n, "dp", dp); // @step
        return dp[n];
    }

    static int minCostTwoVariables(int[] cost) {
        int prev = 0;
        int cur = 0;
        for (int i = 2; i <= cost.length; i++) {
            int next = Math.min(cur + cost[i - 1], prev + cost[i - 2]);
            prev = cur;
            cur = next;
        }
        Steps.before("Keep only two values", "prev", prev, "cur", cur); // @step
        return cur;
    }
    // @code-end
}
