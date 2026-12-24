import java.util.*;

class Solution {
    public int maxCrewPairs(int[] experience, int minTotal) {
        int[] a = experience.clone();                          // sort a copy; the caller's array stays as it was
        Arrays.sort(a);
        int lo = 0, hi = a.length - 1, pairs = 0;
        // Invariant: the members outside a[lo..hi] are settled, and some best pairing of all the
        // members makes exactly the choices made so far (the pairs counted and the members dropped).
        while (lo < hi) {
            long sum = (long) a[lo] + a[hi];                   // up to 2 * 10^9: too big for an int
            Trace.row("lo", lo, "hi", hi, "weakest + strongest", a[lo] + " + " + a[hi] + " = " + sum, "decision", sum >= minTotal ? "pair them" : "drop " + a[lo], "pairs", sum >= minTotal ? pairs + 1 : pairs); // @trace
            if (sum >= minTotal) {                             // the weakest left can work with the strongest left
                pairs++;
                lo++;
                hi--;
            } else {
                lo++;                                          // a[lo] cannot reach minTotal with anyone: drop it
            }
        }
        return pairs;
    }
}
