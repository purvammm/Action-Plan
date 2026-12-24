// Mirror of the binary-search/lower-bound engine (src/app/widgets/binary-search.js): the first
// index with nums[i] >= target on the half-open interval [lo, hi).
// Check: node tools/verify-widgets.mjs --only binary-search/lower-bound
class LowerBound {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> lowerBound(in.ints("nums"), in.integer("target")));
    }

    // @code-start
    static int lowerBound(int[] nums, int target) {
        int lo = 0, hi = nums.length;
        Steps.after("Set up the bounds", "lo", lo, "hi", hi); // @step
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            Steps.after("Pick the middle", "lo", lo, "hi", hi, "mid", mid, "nums[mid]", nums[mid]); // @step
            if (nums[mid] >= target) {
                hi = mid;
                Steps.after("Halve the interval", "lo", lo, "hi", hi, "mid", mid); // @step
            } else {
                lo = mid + 1;
                Steps.after("Halve the interval", "lo", lo, "hi", hi, "mid", mid); // @step
            }
        }
        Steps.before("Return the answer", "lo", lo, "hi", hi); // @step
        return lo;
    }
    // @code-end
}
