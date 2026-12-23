// Wrong version w2 of P0215: A random pivot with a two-way partition (generated from the reference by tools/run-java.mjs)
import java.util.concurrent.ThreadLocalRandom;

class Solution {
    public int findKthLargest(int[] nums, int k) {
        int target = nums.length - k;
        int lo = 0, hi = nums.length - 1;
        while (true) {
            swap(nums, ThreadLocalRandom.current().nextInt(lo, hi + 1), hi);   // random pivot, moved to the end
            int pivot = nums[hi], store = lo;          // nums[lo..store) < pivot
            for (int i = lo; i < hi; i++) {
                if (nums[i] < pivot) swap(nums, i, store++);
            }
            swap(nums, store, hi);                     // the pivot is now at index store
            if (target < store) hi = store - 1;
            else if (target > store) lo = store + 1;
            else return nums[store];
        }
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
