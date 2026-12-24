class Brute {
    // Tries every way to send each person to A or B with exactly n in each city: C(2n, n) splits.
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
