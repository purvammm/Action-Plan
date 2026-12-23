// Wrong version w2 of P0287: Sorting the array (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int findDuplicate(int[] nums) {
        Arrays.sort(nums);                            // reorders the caller's array
        for (int i = 1; i < nums.length; i++) {
            if (nums[i] == nums[i - 1]) return nums[i];
        }
        return -1;
    }
}
