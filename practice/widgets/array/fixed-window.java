// Mirror of the array/fixed-window engine (src/app/widgets/array.js): the maximum average of
// a window of size k, kept as a running sum (LeetCode 643).
// Check: node tools/verify-widgets.mjs --only array/fixed-window
class FixedWindow {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> findMaxAverage(in.ints("nums"), in.integer("k")));
    }

    // @code-start
    static double findMaxAverage(int[] nums, int k) {
        int sum = 0;
        Steps.after("Set up the sum", "sum", sum); // @step
        for (int i = 0; i < k; i++) {
            sum += nums[i];
        }
        int best = sum;
        Steps.after("Build the first window", "sum", sum, "best", best); // @step
        for (int i = k; i < nums.length; i++) {
            sum += nums[i] - nums[i - k];
            best = Math.max(best, sum);
            Steps.after("Slide the window", "i", i, "sum", sum, "best", best); // @step
        }
        Steps.before("Return the answer", "sum", sum, "best", best); // @step
        return (double) best / k;
    }
    // @code-end
}
