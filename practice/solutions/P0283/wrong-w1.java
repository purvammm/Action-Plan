// Wrong version w1 of P0283: Copying forward without restoring zeros (generated from the reference by tools/run-java.mjs)
class Solution {
    public void moveZeroes(int[] nums) {
        // Invariant: nums[0..write) holds the non-zeros of nums[0..read) in their original order,
        // and nums[write..read) holds only zeros.
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            if (nums[read] != 0) {
                nums[write] = nums[read];             // copies forward and leaves the old value behind
                write++;
            }
        }
    }
}
