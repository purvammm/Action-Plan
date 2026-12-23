// Wrong version w2 of P0034: Two searches sharing the same bounds (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] searchRange(int[] nums, int target) {
        int left = 0, right = nums.length - 1;
        int first = -1, last = -1;
        while (left <= right) {                      // first occurrence
            int mid = left + (right - left) / 2;
            if (nums[mid] >= target) {
                if (nums[mid] == target) first = mid;
                right = mid - 1;
            } else {
                left = mid + 1;
            }
        }
        while (left <= right) {                      // last occurrence
            int mid = left + (right - left) / 2;
            if (nums[mid] <= target) {
                if (nums[mid] == target) last = mid;
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
        return new int[]{first, last};
    }
}
