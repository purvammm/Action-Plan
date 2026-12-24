// Wrong version w3 of RS23: A pass that reaches back before day 1 (generated from the reference by tools/run-java.mjs)
class Solution {
    public int cheapestPlan(int[] days, int[] durations, int[] costs) {
        int last = days[days.length - 1];
        boolean[] travel = new boolean[last + 1];
        for (int d : days) travel[d] = true;                   // two journeys on one day need one pass
        int[] cheapest = new int[last + 1];                    // cheapest[d]: the least cost covering every travel day <= d
        // Invariant: when day d is reached, cheapest[0..d) is final; cheapest[0] = 0 (no days, no cost).
        for (int d = 1; d <= last; d++) {
            if (!travel[d]) {
                cheapest[d] = cheapest[d - 1];                 // no journey today: nothing new to cover
            } else {
                int best = Integer.MAX_VALUE;
                for (int j = 0; j < durations.length; j++) {   // the pass that covers day d, bought to end on day d
                    best = Math.min(best, costs[j] + cheapest[d - durations[j]]);
                }
                cheapest[d] = best;
            }
        }
        return cheapest[last];
    }
}
