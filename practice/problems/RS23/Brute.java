class Brute {
    // Tries every sequence of purchases: at the first travel day that is not covered yet, buy each
    // type of pass in turn, starting that day, and recurse on the days it leaves uncovered.
    // k^(number of passes) calls: small inputs only.
    public int cheapestPlan(int[] days, int[] durations, int[] costs) {
        return from(days, durations, costs, 0);
    }

    private int from(int[] days, int[] durations, int[] costs, int i) {   // days[i] is the first uncovered day
        if (i == days.length) return 0;
        int best = Integer.MAX_VALUE;
        for (int j = 0; j < durations.length; j++) {
            int next = i;
            while (next < days.length && days[next] <= days[i] + durations[j] - 1) next++;
            best = Math.min(best, costs[j] + from(days, durations, costs, next));
        }
        return best;
    }
}
