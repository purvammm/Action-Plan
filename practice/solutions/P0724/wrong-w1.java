// Wrong version w1 of P0724: Adding nums[i] to the left side too early (generated from the reference by tools/run-java.mjs)
class Solution {
    public int pivotIndex(int[] nums) {
        int total = 0;                               // |total| <= 10^4 * 1000 = 10^7: an int is enough
        for (int x : nums) total += x;
        // Invariant: at the top of iteration i, left == nums[0] + ... + nums[i - 1].
        int left = 0;
        for (int i = 0; i < nums.length; i++) {
            left += nums[i];                         // added before the comparison
            int right = total - left - nums[i];
            if (left == right) return i;
        }
        return -1;
    }
}
