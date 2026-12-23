// Wrong version w3 of P0704: hi = mid − 1 throws away the candidate (generated from the reference by tools/run-java.mjs)
class Solution {
    public int search(int[] nums, int target) {
        int lo = 0, hi = nums.length;
        // Invariant: nums[i] < target for every i < lo, and nums[i] >= target for every i >= hi,
        // so the first index holding a value >= target lies in [lo, hi].
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;              // lo <= mid < hi, and lo + hi cannot overflow
            if (nums[mid] >= target) hi = mid - 1;         // mid may be the answer, so it stays in [lo, hi]
            else lo = mid + 1;                         // mid and everything left of it are too small
        }
        // Now lo == hi: the first index with nums[lo] >= target, or nums.length if there is none.
        return lo < nums.length && nums[lo] == target ? lo : -1;
    }
}
