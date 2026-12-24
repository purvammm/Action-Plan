// Wrong version w2 of RS22: Treating a station at the limit as out of reach (generated from the reference by tools/run-java.mjs)
class Solution {
    public int fewestStops(int distance, int range, int[] stations) {
        int stops = 0, i = 0;
        int reach = range;                                // a full tank at km 0 lasts to km `range`
        // Invariant: after `stops` refills the train can get as far as `reach` and no plan with that many
        // refills gets further; stations[0..i-1] are exactly the stations at or before `reach`.
        while (reach < distance) {
            int farthest = -1;
            while (i < stations.length && stations[i] < reach) farthest = stations[i++];   // a station at the limit counts
            if (farthest == -1) return -1;               // no new station in reach: the gap is too wide
            stops++;
            reach = farthest + range;                     // at most (10^9 - 1) + 10^9 < 2^31 - 1
        }
        return stops;
    }
}
