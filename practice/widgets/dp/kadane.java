// Mirror of the dp/kadane engine (src/app/widgets/dp.js): Kadane's algorithm (LeetCode 53) as DP:
// cur is the best sum of a subarray that ends at index i (start fresh at nums[i] or extend), and
// best is the largest cur so far. The method keeps one cell of the table at a time; the view draws
// the history of cur as the table. As in the reference solution of P0053.
// Check: node tools/verify-widgets.mjs --only dp/kadane
class Kadane {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> maxSubArray(in.ints("nums")));
    }

    // @code-start
    static int maxSubArray(int[] nums) {
        Steps.before("Read the input"); // @step
        int cur = nums[0];
        Steps.after("Name the state", "cur", cur); // @step
        int best = nums[0];
        Steps.after("Start at index 0", "cur", cur, "best", best); // @step
        for (int i = 1; i < nums.length; i++) {
            cur = Math.max(nums[i], cur + nums[i]);
            Steps.after("Extend or start fresh", "i", i, "cur", cur, "best", best); // @step
            best = Math.max(best, cur);
            Steps.after("Keep the best", "i", i, "cur", cur, "best", best); // @step
        }
        Steps.before("Return the answer", "cur", cur, "best", best); // @step
        return best;
    }
    // @code-end
}
