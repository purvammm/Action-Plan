// Wrong version w1 of P0494: A memo keyed by the index alone (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private int[] nums;
    private int target;
    private int[] memo;                            // keyed by the index only

    public int findTargetSumWays(int[] nums, int target) {
        this.nums = nums;
        this.target = target;
        memo = new int[nums.length];
        Arrays.fill(memo, -1);
        return ways(0, 0);
    }

    private int ways(int i, int sum) {
        if (i == nums.length) return sum == target ? 1 : 0;
        if (memo[i] != -1) return memo[i];         // reused for a different running sum
        int count = ways(i + 1, sum + nums[i]) + ways(i + 1, sum - nums[i]);
        memo[i] = count;
        return count;
    }
}
