// Wrong version w1 of P0033: Comparing with the first value instead of the last (generated from the reference by tools/run-java.mjs)
class Solution {
    public int search(int[] nums, int target) {
        int n = nums.length, last = nums[n - 1];
        // Step 1: find the rotation point. Values greater than last form a prefix (the left run);
        // values at most last form the rest (the right run, which starts with the minimum).
        int lo = 0, hi = n - 1;
        // Invariant: nums[i] > last for every i < lo, and nums[i] <= last for every i >= hi.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] < nums[0]) hi = mid;         // mid is in the right run
            else lo = mid + 1;                         // mid is in the left run
        }
        int start = lo;                                // index of the minimum
        // Step 2: a target at most last can only be in the right run [start, n); a larger one only in [0, start).
        return target <= last ? find(nums, start, n, target) : find(nums, 0, start, target);
    }

    // Index of target in the sorted range nums[from..to), or -1.
    private int find(int[] nums, int from, int to, int target) {
        int lo = from, hi = to;
        // Invariant: nums[i] < target for i in [from, lo), and nums[i] >= target for i in [hi, to).
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] >= target) hi = mid;
            else lo = mid + 1;
        }
        return lo < to && nums[lo] == target ? lo : -1;
    }
}
