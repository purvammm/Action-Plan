// Wrong version w1 of P0300: Upper bound instead of lower bound (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int lengthOfLIS(int[] nums) {
        int[] tails = new int[nums.length];               // tails[k]: smallest tail of an increasing subsequence of length k + 1
        int len = 0;                                      // tails[0..len) is in use
        // Invariant: tails[0..len) is strictly increasing, and tails[k] is the smallest value that ends a
        // strictly increasing subsequence of length k + 1 in the elements seen so far.
        for (int x : nums) {
            int lo = 0, hi = len;                         // lower bound: the first k with tails[k] >= x
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (tails[mid] <= x) lo = mid + 1;
                else hi = mid;
            }
            tails[lo] = x;                                // x ends a subsequence of length lo + 1 with a smaller tail
            if (lo == len) len++;                         // x extends the longest one
        }
        return len;
    }
}
