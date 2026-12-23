import java.util.*;

class Brute {
    // Sorts the distinct values and measures each run of consecutive ones: O(n log n).
    public int longestConsecutive(int[] nums) {
        int[] a = Arrays.stream(nums).distinct().sorted().toArray();
        int best = 0, run = 0;
        for (int i = 0; i < a.length; i++) {
            run = (i > 0 && a[i] == a[i - 1] + 1) ? run + 1 : 1;
            best = Math.max(best, run);
        }
        return best;
    }
}
