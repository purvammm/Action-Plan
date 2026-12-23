// Wrong version w1 of P0075: Moving mid after a swap with high (generated from the reference by tools/run-java.mjs)
class Solution {
    public void sortColors(int[] nums) {
        int low = 0, mid = 0, high = nums.length - 1;
        // Invariant: nums[0..low) are 0, nums[low..mid) are 1, nums[mid..high] are not yet
        // examined, and nums(high..n-1] are 2.
        while (mid <= high) {
            if (nums[mid] == 0) swap(nums, low++, mid++);       // a 0 joins the left region
            else if (nums[mid] == 1) mid++;                     // a 1 is already in place
            else swap(nums, mid++, high--);
        }
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
