// Wrong version w2 of P0881: Stopping when the pointers meet (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int numRescueBoats(int[] people, int limit) {
        Arrays.sort(people);                             // O(n log n); reorders the caller's array
        int lo = 0, hi = people.length - 1, boats = 0;
        // Invariant: people[lo..hi] are still waiting, and the boats launched so far, plus an
        // optimal plan for the people still waiting, form an optimal plan for everyone.
        while (lo < hi) {                                // the last person alone is never counted
            boolean share = people[lo] + people[hi] <= limit;   // can the lightest ride with the heaviest?
            if (share) lo++;
            hi--;                                        // the heaviest waiting person always leaves
            boats++;
        }
        return boats;
    }
}
