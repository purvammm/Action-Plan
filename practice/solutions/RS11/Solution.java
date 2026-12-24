import java.util.*;

class Solution {
    public int minPlatforms(int[] arrival, int[] departure) {
        int n = arrival.length;
        int[] arrive = arrival.clone(), leave = departure.clone();   // the caller's arrays stay as given
        Arrays.sort(arrive);
        Arrays.sort(leave);
        int inStation = 0, platforms = 0, j = 0;
        // Invariant: after handling arrive[i], inStation is the number of trains in the station at
        // minute arrive[i] (counting the arrivals handled so far), and platforms is the largest
        // such count seen.
        for (int i = 0; i < n; i++) {
            int freedFrom = j; // @trace
            while (leave[j] <= arrive[i]) {        // a train leaving at this minute frees its platform first
                inStation--;
                j++;
            }
            inStation++;
            platforms = Math.max(platforms, inStation);
            Trace.row("next arrival", arrive[i], "departures before it", Arrays.toString(Arrays.copyOfRange(leave, freedFrom, j)), "trains in station", inStation, "platforms needed", platforms); // @trace
        }
        return platforms;
    }
}
