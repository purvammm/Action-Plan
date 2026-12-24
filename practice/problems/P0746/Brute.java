class Brute {
    // The recurrence as plain recursion: the cheapest way up from step i, trying both climbs.
    // Exponential, fine for the stress test's short staircases.
    public int minCostClimbingStairs(int[] cost) {
        return Math.min(fromStep(cost, 0), fromStep(cost, 1));
    }

    private int fromStep(int[] cost, int i) {
        if (i >= cost.length) return 0;                   // at the top: nothing more to pay
        return cost[i] + Math.min(fromStep(cost, i + 1), fromStep(cost, i + 2));
    }
}
