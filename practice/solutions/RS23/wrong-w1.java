// Wrong version w1 of RS23: Buying the longest pass at every uncovered day (generated from the reference by tools/run-java.mjs)
class Solution {
    public int cheapestPlan(int[] days, int[] durations, int[] costs) {
        int longest = 0;
        for (int j = 1; j < durations.length; j++)            // the longest pass, the cheaper one on a tie
            if (durations[j] > durations[longest] || (durations[j] == durations[longest] && costs[j] < costs[longest])) longest = j;
        int total = 0, coveredUntil = 0;                      // every day up to coveredUntil is covered
        for (int d : days) {
            if (d <= coveredUntil) continue;
            total += costs[longest];                          // buy it on the first uncovered travel day
            coveredUntil = d + durations[longest] - 1;
        }
        return total;
    }
}
