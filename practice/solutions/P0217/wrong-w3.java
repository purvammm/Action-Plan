// Wrong version w3 of P0217: Sorting, then reading one past the end (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean containsDuplicate(int[] nums) {
        Arrays.sort(nums);
        for (int i = 0; i < nums.length; i++)            // should stop at i < nums.length - 1
            if (nums[i] == nums[i + 1]) return true;
        return false;
    }
}
