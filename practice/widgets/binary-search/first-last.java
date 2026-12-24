// Mirror of the binary-search/first-last engine (src/app/widgets/binary-search.js): the first or
// last position of target, recording each match and searching on (LeetCode 34). The names
// left and right follow the learner's own LeetCode 34 code (see binary-search/midpoint-bug).
// Check: node tools/verify-widgets.mjs --only binary-search/first-last
class FirstLast {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> findBound(in.ints("nums"), in.integer("target"), in.bool("first")));
    }

    // @code-start
    static int findBound(int[] nums, int target, boolean first) {
        int left = 0, right = nums.length - 1, found = -1;
        Steps.after("Set up the bounds", "left", left, "right", right, "found", found); // @step
        while (left <= right) {
            int mid = left + (right - left) / 2;
            Steps.after("Pick the middle", "left", left, "right", right, "mid", mid, "nums[mid]", nums[mid], "found", found); // @step
            if (nums[mid] == target) {
                found = mid;
                if (first) {
                    right = mid - 1;
                    Steps.after("Compare and keep searching", "left", left, "right", right, "mid", mid, "found", found); // @step
                } else {
                    left = mid + 1;
                    Steps.after("Compare and keep searching", "left", left, "right", right, "mid", mid, "found", found); // @step
                }
            } else if (nums[mid] < target) {
                left = mid + 1;
                Steps.after("Compare and keep searching", "left", left, "right", right, "mid", mid, "found", found); // @step
            } else {
                right = mid - 1;
                Steps.after("Compare and keep searching", "left", left, "right", right, "mid", mid, "found", found); // @step
            }
        }
        Steps.before("Return the answer", "left", left, "right", right, "found", found); // @step
        return found;
    }
    // @code-end
}
