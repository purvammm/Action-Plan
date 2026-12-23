// Wrong version w1 of P0215: A fixed pivot: always the last value (generated from the reference by tools/run-java.mjs)
import java.util.concurrent.ThreadLocalRandom;

class Solution {
    public int findKthLargest(int[] nums, int k) {
        int target = nums.length - k;                  // the answer's index if nums were sorted ascending
        int lo = 0, hi = nums.length - 1;
        // Invariant: lo <= target <= hi; every value left of lo is <= every value in nums[lo..hi],
        // and every value right of hi is >= every value in nums[lo..hi].
        while (true) {
            int pivot = nums[hi];                      // always the last value
            // Three-way partition of nums[lo..hi]: [lo, lt) < pivot, [lt, i) == pivot, (gt, hi] > pivot.
            int lt = lo, i = lo, gt = hi;
            while (i <= gt) {
                if (nums[i] < pivot) swap(nums, lt++, i++);
                else if (nums[i] > pivot) swap(nums, i, gt--);
                else i++;
            }
            if (target < lt) hi = lt - 1;              // the answer is among the smaller values
            else if (target > gt) lo = gt + 1;         // the answer is among the larger values
            else return pivot;                         // target lies in the block equal to the pivot
        }
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
