// Wrong version w3 of P0746: Always stepping onto the cheaper of the next two steps (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minCostClimbingStairs(int[] cost) {
        int n = cost.length;
        int i = cost[0] <= cost[1] ? 0 : 1, total = 0;    // start on the cheaper of the first two
        while (true) {
            total += cost[i];
            if (i + 2 >= n) return total;                 // one more climb reaches the top
            i = cost[i + 1] <= cost[i + 2] ? i + 1 : i + 2;   // the cheaper of the next two steps
        }
    }
}
