// Wrong version w4 of P0494: The subset-sum shortcut without the parity check (generated from the reference by tools/run-java.mjs)
class Solution {
    public int findTargetSumWays(int[] nums, int target) {
        int total = 0;
        for (int x : nums) total += x;
        if (Math.abs(target) > total) return 0;
        int want = (total + target) / 2;           // the plus-signed numbers must sum to this
        int[] ways = new int[want + 1];             // ways[s]: subsets of the numbers so far with sum s
        ways[0] = 1;
        for (int x : nums)
            for (int s = want; s >= x; s--) ways[s] += ways[s - x];
        return ways[want];
    }
}
