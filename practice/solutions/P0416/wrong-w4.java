// Wrong version w4 of P0416: Putting each number on the lighter side, largest first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean canPartition(int[] nums) {
        int[] sorted = nums.clone();
        Arrays.sort(sorted);
        int left = 0, right = 0;
        for (int i = sorted.length - 1; i >= 0; i--) {    // largest first
            if (left <= right) left += sorted[i];         // onto the lighter side
            else right += sorted[i];
        }
        return left == right;
    }
}
