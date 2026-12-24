class Brute {
    // Plain backtracking: try both signs for every number, 2^n sign choices in all.
    public int findTargetSumWays(int[] nums, int target) {
        return count(nums, 0, 0, target);
    }

    private int count(int[] nums, int i, int sum, int target) {
        if (i == nums.length) return sum == target ? 1 : 0;
        return count(nums, i + 1, sum + nums[i], target) + count(nums, i + 1, sum - nums[i], target);
    }
}
