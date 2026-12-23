// Wrong version w3 of P1658: Shrinking a window that already matches (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minOperations(int[] nums, int x) {
        int total = 0;
        for (int v : nums) total += v;                   // at most 10^5 * 10^4 = 10^9: fits in an int
        int target = total - x;                          // the kept middle block must sum to this
        if (target < 0) return -1;                       // even removing everything is not enough
        int left = 0, sum = 0, longest = -1;             // -1: no kept block found yet
        // Invariant: after shrinking, nums[left..right] is the longest window ending at right whose
        // sum is at most target, and sum is its sum.
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (sum >= target) sum -= nums[left++];
            if (sum == target) longest = Math.max(longest, right - left + 1);
        }
        return longest == -1 ? -1 : nums.length - longest;   // remove everything outside the longest block
    }
}
