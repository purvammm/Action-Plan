class Solution {
    public void sortColors(int[] nums) {
        int low = 0, mid = 0, high = nums.length - 1;
        // Invariant: nums[0..low) are 0, nums[low..mid) are 1, nums[mid..high] are not yet
        // examined, and nums(high..n-1] are 2.
        while (mid <= high) {
            Trace.row("low", low, "mid", mid, "high", high, "nums[mid]", nums[mid], "nums", nums.clone(), "action", nums[mid] == 0 ? "swap with low; low++, mid++" : nums[mid] == 1 ? "mid++" : "swap with high; high--"); // @trace
            if (nums[mid] == 0) swap(nums, low++, mid++);       // a 0 joins the left region
            else if (nums[mid] == 1) mid++;                     // a 1 is already in place
            else swap(nums, mid, high--);                       // a 2 goes right; examine what came back
        }
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
