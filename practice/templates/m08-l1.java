import java.util.function.IntPredicate;

class BinarySearchTemplate {
    // THE template. pred must be monotone on [lo, hi): false ... false, true ... true.
    // Returns the first index in [lo, hi) where pred is true, or hi when there is none.
    // Invariant: pred(i) is false for every i < lo, and true for every i >= hi (inside the range),
    // so the first true index always lies in [lo, hi].
    // Termination: lo <= mid < hi, so both branches shrink hi - lo, a non-negative int, by at least 1
    // (to at most half), and the loop runs at most floor(log2(hi - lo)) + 1 times.
    static int firstTrue(int lo, int hi, IntPredicate pred) {
        while (lo < hi) {                       // [lo, hi) is still unknown
            int mid = lo + (hi - lo) / 2;       // an offset added to lo; (lo + hi) / 2 can overflow
            if (pred.test(mid)) hi = mid;       // mid may be the first true: keep it
            else lo = mid + 1;                  // mid is false: exclude it
        }
        return lo;                              // lo == hi: the boundary
    }

    // The template on a sorted array: the first index with nums[i] >= target, or nums.length.
    static int lowerBound(int[] nums, int target) {
        int lo = 0, hi = nums.length;
        // Invariant: nums[i] < target for i < lo, and nums[i] >= target for i >= hi.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] >= target) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // The closed convention, for an exact match.
    // Invariant: if target is in nums, it lies in nums[lo..hi]; the range is empty when lo > hi.
    static int indexOf(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) lo = mid + 1;
            else hi = mid - 1;                  // both branches exclude mid, so hi - lo + 1 shrinks
        }
        return -1;
    }

    // For pred true ... true, false ... false (a maximum): the last true is the first false minus one.
    // Searching for the first false keeps the one template and avoids the round-up midpoint.
    static int lastTrue(int lo, int hi, IntPredicate pred) {
        return firstTrue(lo, hi, i -> !pred.test(i)) - 1;   // lo - 1 when pred is false everywhere
    }
}
