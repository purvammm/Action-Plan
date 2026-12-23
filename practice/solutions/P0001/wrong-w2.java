// Wrong version w2 of P0001: Sorting first, then two pointers (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] twoSum(int[] nums, int target) {
        Arrays.sort(nums);                                // the original positions are lost here
        int lo = 0, hi = nums.length - 1;
        while (lo < hi) {
            int sum = nums[lo] + nums[hi];
            if (sum == target) return new int[]{lo, hi};
            if (sum < target) lo++; else hi--;
        }
        return new int[0];
    }
}
