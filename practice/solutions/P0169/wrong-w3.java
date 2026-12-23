// Wrong version w3 of P0169: Stopping at half (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int majorityElement(int[] nums) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int x : nums) {
            int c = count.merge(x, 1, Integer::sum);
            if (c >= nums.length / 2) return x;          // "at least half"
        }
        return -1;
    }
}
