class Solution {
    public int[] sortArray(int[] nums) {
        int[] buf = new int[nums.length];          // one scratch array, shared by every merge
        mergeSort(nums, buf, 0, nums.length);
        return nums;
    }

    // Sorts the half-open range nums[lo..hi).
    private void mergeSort(int[] nums, int[] buf, int lo, int hi) {
        if (hi - lo < 2) return;                   // zero or one value is already sorted
        int mid = lo + (hi - lo) / 2;
        mergeSort(nums, buf, lo, mid);
        mergeSort(nums, buf, mid, hi);
        merge(nums, buf, lo, mid, hi);
    }

    // Merges the sorted runs nums[lo..mid) and nums[mid..hi) into nums[lo..hi).
    private void merge(int[] nums, int[] buf, int lo, int mid, int hi) {
        int[] leftRun = java.util.Arrays.copyOfRange(nums, lo, mid), rightRun = java.util.Arrays.copyOfRange(nums, mid, hi); // @trace
        int i = lo, j = mid, k = lo;
        // Invariant: buf[lo..k) holds the k - lo smallest values of both runs in order,
        // and nums[i..mid) and nums[j..hi) are the values not yet taken.
        while (i < mid && j < hi) {
            if (nums[i] <= nums[j]) buf[k++] = nums[i++];   // <= keeps equal values in order (stable)
            else buf[k++] = nums[j++];
        }
        while (i < mid) buf[k++] = nums[i++];      // leftovers of the left run
        while (j < hi) buf[k++] = nums[j++];       // leftovers of the right run
        System.arraycopy(buf, lo, nums, lo, hi - lo);
        Trace.row("lo", lo, "mid", mid, "hi", hi, "left run", leftRun, "right run", rightRun, "merged", java.util.Arrays.copyOfRange(nums, lo, hi)); // @trace
    }
}
