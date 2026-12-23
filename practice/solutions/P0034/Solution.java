class Solution {
    public int[] searchRange(int[] nums, int target) {
        int first = lowerBound(nums, target);
        if (first == nums.length || nums[first] != target) return new int[]{-1, -1};
        int last = lowerBound(nums, target + 1) - 1;   // target + 1 cannot overflow: target <= 10^9
        return new int[]{first, last};
    }

    // The first index i with nums[i] >= x, or nums.length if there is none.
    private int lowerBound(int[] nums, int x) {
        int lo = 0, hi = nums.length;
        // Invariant: nums[i] < x for every i < lo, and nums[i] >= x for every i >= hi.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            Trace.row("x", x, "lo", lo, "hi", hi, "mid", mid, "nums[mid]", nums[mid]); // @trace
            if (nums[mid] >= x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }
}
