import java.util.concurrent.ThreadLocalRandom;

class Solution {
    public int findKthLargest(int[] nums, int k) {
        int target = nums.length - k;                  // the answer's index if nums were sorted ascending
        int lo = 0, hi = nums.length - 1;
        // Invariant: lo <= target <= hi; every value left of lo is <= every value in nums[lo..hi],
        // and every value right of hi is >= every value in nums[lo..hi].
        while (true) {
            int pivot = nums[ThreadLocalRandom.current().nextInt(lo, hi + 1)];
            // Three-way partition of nums[lo..hi]: [lo, lt) < pivot, [lt, i) == pivot, (gt, hi] > pivot.
            int lt = lo, i = lo, gt = hi;
            while (i <= gt) {
                if (nums[i] < pivot) swap(nums, lt++, i++);
                else if (nums[i] > pivot) swap(nums, i, gt--);
                else i++;
            }
            Trace.row("lo", lo, "hi", hi, "pivot", pivot, "equal block [lt, gt]", new int[]{lt, gt}, "target", target, "nums", nums.clone()); // @trace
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
