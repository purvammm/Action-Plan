class RotatedTemplates {
    // A sorted array of distinct values, rotated: two sorted runs, and every value of the first run is
    // greater than the last value. pred(i) = nums[i] <= nums[n - 1] is false on the first run and true
    // on the second, so its first true index is the minimum (LeetCode 153).
    // Invariant: nums[i] > last for i < lo, nums[i] <= last for i >= hi; index n - 1 is always true.
    static int minIndex(int[] nums) {
        int last = nums[nums.length - 1], lo = 0, hi = nums.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] <= last) hi = mid;      // compare with the LAST value, never the first
            else lo = mid + 1;
        }
        return lo;
    }

    // Search: find the run that can hold target, then the ordinary lower bound inside it.
    static int search(int[] nums, int target) {
        int n = nums.length, start = minIndex(nums);
        int from = target <= nums[n - 1] ? start : 0, to = target <= nums[n - 1] ? n : start;
        int lo = from, hi = to;
        // Invariant: nums[i] < target for i in [from, lo), nums[i] >= target for i in [hi, to).
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] >= target) hi = mid;
            else lo = mid + 1;
        }
        return lo < to && nums[lo] == target ? lo : -1;
    }

    // One pass (the visualiser's version): at least one of nums[lo..mid] and nums[mid..hi] is sorted.
    // Invariant: if target is in nums, it lies in nums[lo..hi].
    static int searchOnePass(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[lo] <= nums[mid]) {                                  // <=: lo == mid is a sorted half
                if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
                else lo = mid + 1;
            } else {
                if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
                else hi = mid - 1;
            }
        }
        return -1;
    }

    // Peak (LeetCode 162): nums[-1] = nums[n] = minus infinity and neighbours differ.
    // Invariant: [lo, hi] contains a peak. Not a monotone predicate, but each comparison still
    // proves that one side holds a peak.
    static int peakIndex(int[] nums) {
        int lo = 0, hi = nums.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;                 // mid < hi, so nums[mid + 1] exists
            if (nums[mid] > nums[mid + 1]) hi = mid;      // going down: a peak at mid or left of it
            else lo = mid + 1;                            // going up: a peak right of mid
        }
        return lo;
    }

    // Duplicates (LeetCode 154): when nums[mid] == nums[hi] no side can be ruled out, so drop hi only.
    // Still correct (nums[mid] keeps the same value in range) but O(n) in the worst case.
    static int minValueWithDuplicates(int[] nums) {
        int lo = 0, hi = nums.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] < nums[hi]) hi = mid;
            else if (nums[mid] > nums[hi]) lo = mid + 1;
            else hi--;
        }
        return nums[lo];
    }
}
