// Wrong version w3 of P0724: Skipping the first and last index (generated from the reference by tools/run-java.mjs)
class Solution {
    public int pivotIndex(int[] nums) {
        int total = 0;                               // |total| <= 10^4 * 1000 = 10^7: an int is enough
        for (int x : nums) total += x;
        // Invariant: at the top of iteration i, left == nums[0] + ... + nums[i - 1].
        int left = nums[0];                          // assumes index 0 cannot be a pivot
        for (int i = 1; i < nums.length - 1; i++) {    // both ends skipped
            int right = total - left - nums[i];
            if (left == right) return i;
            left += nums[i];
        }
        return -1;
    }
}
