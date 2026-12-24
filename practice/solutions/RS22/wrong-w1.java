// Wrong version w1 of RS22: Refilling at the nearest station ahead (generated from the reference by tools/run-java.mjs)
class Solution {
    public int fewestStops(int distance, int range, int[] stations) {
        int stops = 0, pos = 0, i = 0;
        while (pos + range < distance) {                  // the water does not last to the end
            if (i == stations.length || stations[i] > pos + range) return -1;
            pos = stations[i++];                          // refill at the nearest station ahead
            stops++;
        }
        return stops;
    }
}
