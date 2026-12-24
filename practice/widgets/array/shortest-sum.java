// Mirror of the array/shortest-sum engine (src/app/widgets/array.js): the shortest subarray
// with a sum of at least target, for positive numbers (LeetCode 209).
// Check: node tools/verify-widgets.mjs --only array/shortest-sum
class ShortestSum {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> minSubArrayLen(in.integer("target"), in.ints("nums")));
    }

    // @code-start
    static int minSubArrayLen(int target, int[] nums) {
        int left = 0, sum = 0, best = Integer.MAX_VALUE;
        Steps.after("Set up the window", "left", left, "sum", sum, "best", best); // @step
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            Steps.after("Expand the window", "right", right, "left", left, "sum", sum, "best", best); // @step
            while (sum >= target) {
                best = Math.min(best, right - left + 1);
                sum -= nums[left++];
                Steps.after("Record, then shrink", "right", right, "left", left, "sum", sum, "best", best); // @step
            }
        }
        Steps.before("Return the answer", "left", left, "sum", sum, "best", best); // @step
        return best == Integer.MAX_VALUE ? 0 : best;
    }
    // @code-end
}
