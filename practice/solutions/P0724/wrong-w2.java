// Wrong version w2 of P0724: Remembering the last pivot instead of the first (generated from the reference by tools/run-java.mjs)
class Solution {
    public int pivotIndex(int[] nums) {
        int total = 0;                               // |total| <= 10^4 * 1000 = 10^7: an int is enough
        for (int x : nums) total += x;
        // Invariant: at the top of iteration i, left == nums[0] + ... + nums[i - 1].
        int left = 0, pivot = -1;
        for (int i = 0; i < nums.length; i++) {
            int right = total - left - nums[i];
            if (left == right) pivot = i;            // keeps scanning: a later pivot overwrites
            left += nums[i];
        }
        return pivot;
    }
}
