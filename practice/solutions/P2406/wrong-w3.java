// Wrong version w3 of P2406: Counting the largest merged block (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int minGroups(int[][] intervals) {
        int[][] byStart = intervals.clone();
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
        int best = 0, size = 0, end = Integer.MIN_VALUE;
        for (int[] iv : byStart) {
            if (iv[0] <= end) { size++; end = Math.max(end, iv[1]); }   // joins the current merged block
            else { size = 1; end = iv[1]; }                             // a new merged block starts
            best = Math.max(best, size);
        }
        return best;                                                    // intervals in the largest block
    }
}
