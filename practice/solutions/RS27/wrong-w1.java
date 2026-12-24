// Wrong version w1 of RS27: Pairing the two strongest members first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxCrewPairs(int[] experience, int minTotal) {
        int[] a = experience.clone();
        Arrays.sort(a);
        int pairs = 0, i = a.length - 1;
        while (i >= 1) {
            if ((long) a[i] + a[i - 1] >= minTotal) {        // the two strongest left work together
                pairs++;
                i -= 2;
            } else {
                i--;
            }
        }
        return pairs;
    }
}
