// Wrong version w3 of P0283: Assigning a new array to the parameter (generated from the reference by tools/run-java.mjs)
class Solution {
    public void moveZeroes(int[] nums) {
        int[] result = new int[nums.length];          // starts as all zeros
        int k = 0;
        for (int x : nums) if (x != 0) result[k++] = x;
        nums = result;                                // changes the local reference only
    }
}
