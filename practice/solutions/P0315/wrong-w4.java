// Wrong version w4 of P0315: Two nested loops (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<Integer> countSmaller(int[] nums) {
        List<Integer> counts = new ArrayList<>();
        for (int i = 0; i < nums.length; i++) {
            int count = 0;
            for (int j = i + 1; j < nums.length; j++) if (nums[j] < nums[i]) count++;
            counts.add(count);
        }
        return counts;
    }
}
