// Wrong version w2 of P0416: Plain recursion: take or skip each number (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;
        return total % 2 == 0 && reach(nums, 0, total / 2);
    }

    private boolean reach(int[] nums, int i, int remaining) {   // can nums[i..] make exactly `remaining`?
        if (remaining == 0) return true;
        if (i == nums.length || remaining < 0) return false;
        return reach(nums, i + 1, remaining - nums[i]) || reach(nums, i + 1, remaining);
    }
}
