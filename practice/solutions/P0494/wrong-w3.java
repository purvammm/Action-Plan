// Wrong version w3 of P0494: Counting +0 and −0 as one choice (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private int[] nums;
    private int target, total;
    private int[][] memo;                          // memo[i][sum + total], -1 while unknown

    public int findTargetSumWays(int[] nums, int target) {
        this.nums = nums;
        this.target = target;
        total = 0;
        for (int x : nums) total += x;
        if (Math.abs(target) > total) return 0;    // no choice of signs reaches it
        memo = new int[nums.length][2 * total + 1];
        for (int[] row : memo) Arrays.fill(row, -1);
        return ways(0, 0);
    }

    // ways(i, sum): how many sign choices for nums[i..] turn the running sum into target. The
    // answer depends only on the pair (i, sum), so each pair is computed once and then reused.
    private int ways(int i, int sum) {
        if (i == nums.length) return sum == target ? 1 : 0;
        if (memo[i][sum + total] != -1) return memo[i][sum + total];   // a repeated state
        int count = ways(i + 1, sum + nums[i]) + (nums[i] == 0 ? 0 : ways(i + 1, sum - nums[i]));   // -0 skipped
        memo[i][sum + total] = count;              // sum + total moves -total..total to 0..2*total
        return count;
    }
}
