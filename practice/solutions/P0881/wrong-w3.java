// Wrong version w3 of P0881: Scanning everyone for each boat's partner (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int numRescueBoats(int[] people, int limit) {
        Arrays.sort(people);
        int n = people.length, boats = 0;
        boolean[] gone = new boolean[n];
        for (int i = n - 1; i >= 0; i--) {               // the heaviest person still waiting
            if (gone[i]) continue;
            gone[i] = true;
            boats++;
            int best = -1;
            for (int j = 0; j < n; j++)                  // scans everyone for the heaviest partner who fits
                if (!gone[j] && people[i] + people[j] <= limit) best = j;
            if (best >= 0) gone[best] = true;
        }
        return boats;
    }
}
