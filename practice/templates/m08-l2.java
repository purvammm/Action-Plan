import java.util.Arrays;

class BoundaryTemplates {
    // First index with nums[i] >= x, or nums.length. Invariant: nums[i] < x for i < lo, >= x for i >= hi.
    static int lowerBound(int[] nums, int x) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] >= x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // First index with nums[i] > x, or nums.length. Same loop, strict test: no x + 1, so no overflow.
    static int upperBound(int[] nums, int x) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] > x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // The block of copies of x is [lowerBound(x), upperBound(x)): possibly empty.
    static int[] firstAndLast(int[] nums, int x) {
        int first = lowerBound(nums, x);
        if (first == nums.length || nums[first] != x) return new int[]{-1, -1};   // check the index before reading
        return new int[]{first, upperBound(nums, x) - 1};
    }

    static int count(int[] nums, int x) {
        return upperBound(nums, x) - lowerBound(nums, x);
    }

    // Values in [a, b] inclusive.
    static int countInRange(int[] nums, int a, int b) {
        return a > b ? 0 : upperBound(nums, b) - lowerBound(nums, a);
    }

    // Neighbours: the largest value < x and the smallest value > x, as indices (-1 or n when none).
    static int predecessorIndex(int[] nums, int x) { return lowerBound(nums, x) - 1; }
    static int successorIndex(int[] nums, int x) { return upperBound(nums, x); }

    // Arrays.binarySearch returns the index of some match, or -(insertion point) - 1 when x is missing.
    static int insertionPoint(int[] sorted, int x) {
        int r = Arrays.binarySearch(sorted, x);
        return r >= 0 ? r : -(r + 1);                 // ~r is the same value
    }

    // Record a match and keep searching (the shape of the 34 attempt, with the midpoint fixed).
    // Invariant: found is the leftmost (or rightmost) match seen so far; any better match is in [left, right].
    static int findBound(int[] nums, int target, boolean first) {
        int left = 0, right = nums.length - 1, found = -1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) {
                found = mid;
                if (first) right = mid - 1; else left = mid + 1;
            } else if (nums[mid] < target) {
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
        return found;
    }
}
