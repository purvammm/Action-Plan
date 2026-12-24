// Wrong version w4 of RS27: Searching for each member's partner from the start (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxCrewPairs(int[] experience, int minTotal) {
        int[] a = experience.clone();
        Arrays.sort(a);
        boolean[] used = new boolean[a.length];
        int pairs = 0;
        for (int hi = a.length - 1; hi > 0; hi--) {             // strongest first
            if (used[hi]) continue;
            for (int lo = 0; lo < hi; lo++) {                   // the weakest free partner who is enough
                if (!used[lo] && (long) a[lo] + a[hi] >= minTotal) {
                    used[lo] = used[hi] = true;
                    pairs++;
                    break;
                }
            }
        }
        return pairs;
    }
}
