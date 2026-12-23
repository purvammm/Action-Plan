// Wrong version w1 of P1658: Taking the larger end (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minOperations(int[] nums, int x) {
        int lo = 0, hi = nums.length - 1, ops = 0;
        while (x > 0 && lo <= hi) {
            int take;
            if (nums[lo] >= nums[hi] && nums[lo] <= x) take = nums[lo++];
            else if (nums[hi] <= x) take = nums[hi--];
            else if (nums[lo] <= x) take = nums[lo++];
            else break;
            x -= take;
            ops++;
        }
        return x == 0 ? ops : -1;
    }
}
