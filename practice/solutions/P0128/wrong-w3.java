// Wrong version w3 of P0128: Sorting and resetting on duplicates (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int longestConsecutive(int[] nums) {
        if (nums.length == 0) return 0;
        int[] a = nums.clone();
        Arrays.sort(a);
        int best = 1, run = 1;
        for (int i = 1; i < a.length; i++) {
            if (a[i] == a[i - 1] + 1) run++;
            else run = 1;                               // a duplicate also resets the run
            best = Math.max(best, run);
        }
        return best;
    }
}
