// Wrong version w4 of P0169: Counting each value from scratch (generated from the reference by tools/run-java.mjs)
class Solution {
    public int majorityElement(int[] nums) {
        int n = nums.length;
        for (int i = 0; i < n; i++) {
            int copies = 0;
            for (int j = 0; j < n; j++) if (nums[j] == nums[i]) copies++;
            if (copies > n / 2) return nums[i];
        }
        return -1;
    }
}
