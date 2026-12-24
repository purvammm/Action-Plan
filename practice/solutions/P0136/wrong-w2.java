// Wrong version w2 of P0136: Seeding the XOR with the first element (generated from the reference by tools/run-java.mjs)
class Solution {
    public int singleNumber(int[] nums) {
        int result = nums[0];
        // Invariant: result is the XOR of nums[0..i), so every value seen twice has cancelled out.
        for (int i = 0; i < nums.length; i++) {
            result ^= nums[i];
        }
        return result;
    }
}
