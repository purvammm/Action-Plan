// Wrong version w3 of P1029: Trying every split (generated from the reference by tools/run-java.mjs)
class Solution {
    public int twoCitySchedCost(int[][] costs) {
        return best(costs, 0, costs.length / 2, costs.length / 2);
    }

    private int best(int[][] costs, int i, int leftA, int leftB) {
        if (i == costs.length) return 0;
        int result = Integer.MAX_VALUE;
        if (leftA > 0) result = Math.min(result, costs[i][0] + best(costs, i + 1, leftA - 1, leftB));
        if (leftB > 0) result = Math.min(result, costs[i][1] + best(costs, i + 1, leftA, leftB - 1));
        return result;
    }
}
