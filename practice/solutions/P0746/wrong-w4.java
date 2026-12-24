// Wrong version w4 of P0746: Plain recursion without memoisation (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minCostClimbingStairs(int[] cost) {
        return Math.min(fromStep(cost, 0), fromStep(cost, 1));
    }

    private int fromStep(int[] cost, int i) {
        if (i >= cost.length) return 0;                   // at the top: nothing more to pay
        return cost[i] + Math.min(fromStep(cost, i + 1), fromStep(cost, i + 2));
    }
}
