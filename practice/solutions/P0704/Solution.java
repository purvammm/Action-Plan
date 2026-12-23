class Solution {
    public int search(int[] nums, int target) {
        int lo = 0, hi = nums.length;
        // Invariant: nums[i] < target for every i < lo, and nums[i] >= target for every i >= hi,
        // so the first index holding a value >= target lies in [lo, hi].
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;              // lo <= mid < hi, and lo + hi cannot overflow
            Trace.row("lo", lo, "hi", hi, "mid", mid, "nums[mid]", nums[mid], "nums[mid] >= target", nums[mid] >= target); // @trace
            if (nums[mid] >= target) hi = mid;         // mid may be the answer, so it stays in [lo, hi]
            else lo = mid + 1;                         // mid and everything left of it are too small
        }
        // Now lo == hi: the first index with nums[lo] >= target, or nums.length if there is none.
        return lo < nums.length && nums[lo] == target ? lo : -1;
    }
}
