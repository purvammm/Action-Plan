// Wrong version w1 of P0034: The 90-day guide bug: mid = left = (right − left) / 2 (generated from the reference by tools/run-java.mjs)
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
            int mid = lo = (hi - lo) / 2;
            if (nums[mid] >= x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }
}
