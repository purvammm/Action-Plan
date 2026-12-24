// Mirror of the binary-search/closed-search engine (src/app/widgets/binary-search.js): the
// classic search on the closed interval [lo, hi] (LeetCode 704).
// Check: node tools/verify-widgets.mjs --only binary-search/closed-search
class ClosedSearch {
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
                Steps.before("Compare with the target", "lo", lo, "hi", hi, "mid", mid); // @step
                return mid;
            } else if (nums[mid] < target) {
                lo = mid + 1;
                Steps.after("Compare with the target", "lo", lo, "hi", hi, "mid", mid); // @step
            } else {
                hi = mid - 1;
                Steps.after("Compare with the target", "lo", lo, "hi", hi, "mid", mid); // @step
            }
        }
        Steps.before("Return the answer", "lo", lo, "hi", hi); // @step
        return -1;
    }
    // @code-end
}
