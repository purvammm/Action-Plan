// Wrong version w2 of P0283: Swapping zeros with the last element (generated from the reference by tools/run-java.mjs)
class Solution {
    public void moveZeroes(int[] nums) {
        int left = 0, right = nums.length - 1;
        while (left < right) {
            if (nums[left] == 0) {                    // throw the zero to the back
                nums[left] = nums[right];
                nums[right] = 0;
                right--;
            } else {
                left++;
            }
        }
    }
}
