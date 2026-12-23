// Wrong version w1 of P0912: Quicksort with the last value as pivot (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] sortArray(int[] nums) {
        quickSort(nums, 0, nums.length - 1);
        return nums;
    }

    // Sorts the closed range nums[lo..hi] around the last value.
    private void quickSort(int[] nums, int lo, int hi) {
        if (lo >= hi) return;
        int pivot = nums[hi];
        int store = lo;                            // nums[lo..store) < pivot
        for (int i = lo; i < hi; i++) {
            if (nums[i] < pivot) swap(nums, i, store++);
        }
        swap(nums, store, hi);                     // the pivot lands at its final index
        quickSort(nums, lo, store - 1);
        quickSort(nums, store + 1, hi);
    }

    private void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
