// Wrong version w2 of RS27: Dropping the strongest when a pair falls short (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxCrewPairs(int[] experience, int minTotal) {
        int[] a = experience.clone();                          // sort a copy; the caller's array stays as it was
        Arrays.sort(a);
        int lo = 0, hi = a.length - 1, pairs = 0;
        // Invariant: every member outside a[lo..hi] is settled (paired or left out), and some best
        // pairing of all the members agrees with every choice made so far.
        while (lo < hi) {
            long sum = (long) a[lo] + a[hi];                   // at most 2 * 10^9: inside an int, but only just
            if (sum >= minTotal) {                             // the weakest member left is enough for the strongest
                pairs++;
                lo++;
                hi--;
            } else {
                hi--;                                          // as in Boats to Save People: the strongest goes alone
            }
        }
        return pairs;
    }
}
