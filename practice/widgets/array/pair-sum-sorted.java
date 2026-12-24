// Mirror of the array/pair-sum-sorted engine (src/app/widgets/array.js): opposite-end pointers
// for a pair sum in a sorted array (LeetCode 167, which numbers positions from 1).
// Check: node tools/verify-widgets.mjs --only array/pair-sum-sorted
class PairSumSorted {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> twoSum(in.ints("nums"), in.integer("target")));
    }

    // @code-start
    static int[] twoSum(int[] nums, int target) {
        int left = 0, right = nums.length - 1;
        Steps.after("Set up the pointers", "left", left, "right", right); // @step
        while (left < right) {
            int sum = nums[left] + nums[right];
            if (sum == target) {
                Steps.before("Return the answer", "left", left, "right", right, "sum", sum); // @step
                return new int[]{left + 1, right + 1};
            }
            if (sum < target) {
                left++;
                Steps.after("Move one pointer", "left", left, "right", right, "sum", sum); // @step
            } else {
                right--;
                Steps.after("Move one pointer", "left", left, "right", right, "sum", sum); // @step
            }
        }
        Steps.before("Return the answer", "left", left, "right", right); // @step
        return new int[]{-1, -1};
    }
    // @code-end
}
