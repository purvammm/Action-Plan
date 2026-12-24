// Mirror of the binary-search/rotated engine (src/app/widgets/binary-search.js): search in a
// rotated sorted array of distinct values by asking which half is sorted (LeetCode 33).
// Check: node tools/verify-widgets.mjs --only binary-search/rotated
class Rotated {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> search(in.ints("nums"), in.integer("target")));
    }

    // @code-start
    static int search(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        Steps.after("Set up the bounds", "lo", lo, "hi", hi); // @step
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            Steps.after("Pick the middle", "lo", lo, "hi", hi, "mid", mid, "nums[mid]", nums[mid]); // @step
            if (nums[mid] == target) {
                Steps.before("Return the answer", "lo", lo, "hi", hi, "mid", mid); // @step
                return mid;
            }
            if (nums[lo] <= nums[mid]) {
                Steps.after("Find the sorted half", "lo", lo, "hi", hi, "mid", mid, "nums[lo]", nums[lo], "nums[hi]", nums[hi]); // @step
                if (nums[lo] <= target && target < nums[mid]) {
                    hi = mid - 1;
                    Steps.after("Keep the half that can hold target", "lo", lo, "hi", hi, "mid", mid); // @step
                } else {
                    lo = mid + 1;
                    Steps.after("Keep the half that can hold target", "lo", lo, "hi", hi, "mid", mid); // @step
                }
            } else {
                Steps.after("Find the sorted half", "lo", lo, "hi", hi, "mid", mid, "nums[lo]", nums[lo], "nums[hi]", nums[hi]); // @step
                if (nums[mid] < target && target <= nums[hi]) {
                    lo = mid + 1;
                    Steps.after("Keep the half that can hold target", "lo", lo, "hi", hi, "mid", mid); // @step
                } else {
                    hi = mid - 1;
                    Steps.after("Keep the half that can hold target", "lo", lo, "hi", hi, "mid", mid); // @step
                }
            }
        }
        Steps.before("Return the answer", "lo", lo, "hi", hi); // @step
        return -1;
    }
    // @code-end
}
