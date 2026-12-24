// Wrong version w1 of P0045: Always taking the longest jump (generated from the reference by tools/run-java.mjs)
class Solution {
    public int jump(int[] nums) {
        int jumps = 0, i = 0;
        while (i < nums.length - 1) {
            if (nums[i] == 0) return -1;                  // stuck on a zero
            i += nums[i];                                 // jump as far as possible
            jumps++;
        }
        return jumps;
    }
}
