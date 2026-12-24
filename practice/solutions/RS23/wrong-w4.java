// Wrong version w4 of RS23: Trying every sequence of purchases (generated from the reference by tools/run-java.mjs)
class Solution {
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
