import java.util.*;

class Solution {
    public int numRescueBoats(int[] people, int limit) {
        Arrays.sort(people);                             // O(n log n); reorders the caller's array
        int lo = 0, hi = people.length - 1, boats = 0;
        // Invariant: people[lo..hi] are still waiting, and the boats launched so far, plus an
        // optimal plan for the people still waiting, form an optimal plan for everyone.
        while (lo <= hi) {
            boolean share = people[lo] + people[hi] <= limit;   // can the lightest ride with the heaviest?
            Trace.row("lo", lo, "hi", hi, "people[lo]", people[lo], "people[hi]", people[hi], "share", share, "boat", boats + 1); // @trace
            if (share) lo++;
            hi--;                                        // the heaviest waiting person always leaves
            boats++;
        }
        return boats;
    }
}
