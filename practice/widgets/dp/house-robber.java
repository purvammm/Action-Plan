// Mirror of the dp/house-robber engine (src/app/widgets/dp.js): house robber (LeetCode 198) as a
// table, best[i] = max(best[i - 1], best[i - 2] + nums[i]) with best[0] = nums[0] and
// best[1] = max(nums[0], nums[1]), then the space-reduced version with two variables (the reference
// solution of P0198). main checks that both methods return the same number.
// Check: node tools/verify-widgets.mjs --only dp/house-robber
class HouseRobber {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[] nums = in.ints("nums");
            int table = rob(nums);
            int two = robTwoVariables(nums);
            if (table != two) throw new IllegalStateException("two variables give " + two + ", the table " + table);
        });
    }

    // @code-start
    static int rob(int[] nums) {
        int n = nums.length;
        Steps.after("Read the input", "n", n); // @step
        int[] best = new int[n];
        Steps.after("Name the state", "n", n, "best", best); // @step
        best[0] = nums[0];
        Steps.after("Set the base cases", "n", n, "best", best); // @step
        if (n == 1) {
            Steps.before("Return the answer", "n", n, "best", best); // @step
            return best[0];
        }
        best[1] = Math.max(nums[0], nums[1]);
        Steps.after("Set the base cases", "n", n, "best", best); // @step
        for (int i = 2; i < n; i++) {
            int take = best[i - 2] + nums[i];
            int skip = best[i - 1];
            best[i] = Math.max(take, skip);
            Steps.after("Fill the table", "i", i, "take", take, "skip", skip, "best", best); // @step
        }
        Steps.before("Return the answer", "n", n, "best", best); // @step
        return best[n - 1];
    }

    static int robTwoVariables(int[] nums) {
        int prev = 0;
        int cur = 0;
        for (int x : nums) {
            int next = Math.max(cur, prev + x);
            prev = cur;
            cur = next;
        }
        Steps.before("Keep only two values", "prev", prev, "cur", cur); // @step
        return cur;
    }
    // @code-end
}
