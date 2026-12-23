// Wrong version w3 of P0001: A brute force whose inner loop starts at i (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] twoSum(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++)
            for (int j = i; j < nums.length; j++)        // should start at i + 1
                if (nums[i] + nums[j] == target) return new int[]{i, j};
        return new int[0];
    }
}
