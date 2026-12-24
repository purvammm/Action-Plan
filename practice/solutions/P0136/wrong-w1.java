// Wrong version w1 of P0136: Sorting and checking pairs, missing a single at the end (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int singleNumber(int[] nums) {
        Arrays.sort(nums);
        for (int i = 0; i + 1 < nums.length; i += 2)
            if (nums[i] != nums[i + 1]) return nums[i];   // the first pair that does not match
        return 0;                                         // ...but the single can be the largest value
    }
}
