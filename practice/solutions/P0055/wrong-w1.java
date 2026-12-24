// Wrong version w1 of P0055: Always taking the longest jump (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean canJump(int[] nums) {
        int i = 0;
        while (i < nums.length - 1) {
            if (nums[i] == 0) return false;               // stuck on a zero
            i += nums[i];                                 // jump as far as possible
        }
        return true;
    }
}
