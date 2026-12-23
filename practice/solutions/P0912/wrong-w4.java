// Wrong version w4 of P0912: A random pivot with a two-way partition (generated from the reference by tools/run-java.mjs)
import java.util.concurrent.ThreadLocalRandom;

class Solution {
    public int[] sortArray(int[] nums) {
        quickSort(nums, 0, nums.length - 1);
        return nums;
    }

    private void quickSort(int[] nums, int lo, int hi) {
        if (lo >= hi) return;
        swap(nums, ThreadLocalRandom.current().nextInt(lo, hi + 1), hi);   // random pivot, moved to the end
        int pivot = nums[hi];
        int store = lo;                            // nums[lo..store) < pivot
        for (int i = lo; i < hi; i++) {
            if (nums[i] < pivot) swap(nums, i, store++);
        }
        swap(nums, store, hi);
        quickSort(nums, lo, store - 1);
        quickSort(nums, store + 1, hi);
    }

    private void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
