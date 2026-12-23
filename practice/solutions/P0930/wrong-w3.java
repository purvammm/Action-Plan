// Wrong version w3 of P0930: Counting one start too few (generated from the reference by tools/run-java.mjs)
class Solution {
    public int numSubarraysWithSum(int[] nums, int goal) {
        return atMost(nums, goal) - atMost(nums, goal - 1);   // exactly goal = at most goal - at most (goal - 1)
    }

    // The number of non-empty subarrays whose sum is at most limit.
    private static int atMost(int[] nums, int limit) {
        if (limit < 0) return 0;                       // no subarray of 0s and 1s has a negative sum
        int left = 0, sum = 0, count = 0;
        // Invariant: after shrinking, nums[left..right] is the longest window ending at right with
        // sum <= limit, so every start in [left, right] gives a valid subarray and no earlier start does.
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (sum > limit) sum -= nums[left++];
            count += right - left;
        }
        return count;
    }
}
