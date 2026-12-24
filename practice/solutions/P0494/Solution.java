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
        if (i == nums.length) Trace.row("i", i, "sum so far", sum, "ways", sum == target ? 1 : 0, "how", sum == target ? "end: the sum hits the target" : "end: missed"); // @trace
        if (i == nums.length) return sum == target ? 1 : 0;
        if (memo[i][sum + total] != -1) Trace.row("i", i, "sum so far", sum, "ways", memo[i][sum + total], "how", "seen before: read from the memo"); // @trace
        if (memo[i][sum + total] != -1) return memo[i][sum + total];   // a repeated state
        int count = ways(i + 1, sum + nums[i]) + ways(i + 1, sum - nums[i]);
        memo[i][sum + total] = count;              // sum + total moves -total..total to 0..2*total
        Trace.row("i", i, "sum so far", sum, "ways", count, "how", "computed: +" + nums[i] + " and -" + nums[i]); // @trace
        return count;
    }
}
