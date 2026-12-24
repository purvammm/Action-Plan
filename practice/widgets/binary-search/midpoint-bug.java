// Mirror of the binary-search/midpoint-bug engine (src/app/widgets/binary-search.js): the
// learner's own LeetCode 34 search for the first position, with the midpoint line exactly as
// he typed it: int mid = left = (right - left) / 2;  ('=' where '+' was meant). Apart from
// that line it is binary-search/first-last with first = true.
// The real loop never ends on [1, 3, 5, 7], target 7. The replay guard (a hidden @step line,
// Steps.stopIfRepeated) stops it the first time the loop header sees the same state again.
// Check: node tools/verify-widgets.mjs --only binary-search/midpoint-bug
class MidpointBug {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> findFirst(in.ints("nums"), in.integer("target")));
    }

    // @code-start
    static int findFirst(int[] nums, int target) {
        int left = 0, right = nums.length - 1, found = -1;
        Steps.after("Set up the bounds", "left", left, "right", right, "found", found); // @step
        while (left <= right) {
            Steps.stopIfRepeated("The loop repeats a state", "left", left, "right", right, "found", found); // @step
            int mid = left = (right - left) / 2;
            Steps.after("Run the midpoint line", "left", left, "right", right, "mid", mid, "nums[mid]", nums[mid], "found", found); // @step
            if (nums[mid] == target) {
                found = mid;
                right = mid - 1;
                Steps.after("Compare and keep searching", "left", left, "right", right, "mid", mid, "found", found); // @step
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
