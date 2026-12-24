import java.util.concurrent.ThreadLocalRandom;

// Lesson 7.1 · Comparison sorts from scratch. Four sorts on int[] with the invariant above each loop.
class ComparisonSorts {

    // Insertion sort: O(n^2) worst case, O(n) on sorted input, stable, in place.
    static void insertionSort(int[] nums) {
        for (int i = 1; i < nums.length; i++) {
            // Invariant: nums[0..i) holds the first i values in sorted order.
            int key = nums[i];
            int j = i - 1;
            while (j >= 0 && nums[j] > key) {      // > (not >=) keeps equal values in order: stable
                nums[j + 1] = nums[j];
                j--;
            }
            nums[j + 1] = key;
        }
    }

    // Merge sort: O(n log n) on every input, O(n) extra, stable.
    static void mergeSort(int[] nums) {
        mergeSort(nums, new int[nums.length], 0, nums.length);   // one buffer for every merge
    }

    // Sorts the half-open range nums[lo..hi).
    private static void mergeSort(int[] nums, int[] buf, int lo, int hi) {
        if (hi - lo < 2) return;
        int mid = lo + (hi - lo) / 2;
        mergeSort(nums, buf, lo, mid);
        mergeSort(nums, buf, mid, hi);
        int i = lo, j = mid, k = lo;
        // Invariant: buf[lo..k) holds the k - lo smallest values of both runs, in order.
        while (i < mid && j < hi) buf[k++] = nums[i] <= nums[j] ? nums[i++] : nums[j++];
        while (i < mid) buf[k++] = nums[i++];      // copy the leftovers of both runs
        while (j < hi) buf[k++] = nums[j++];
        System.arraycopy(buf, lo, nums, lo, hi - lo);
    }

    // Quicksort: a random pivot and a three-way partition give O(n log n) expected time on every
    // input, including all-equal ones. Not stable. Recursing into the smaller part and looping on
    // the larger one keeps the stack at O(log n).
    static void quickSort(int[] nums) {
        quickSort(nums, 0, nums.length - 1);
    }

    private static void quickSort(int[] nums, int lo, int hi) {
        while (lo < hi) {
            swap(nums, lo, ThreadLocalRandom.current().nextInt(lo, hi + 1));
            int pivot = nums[lo], lt = lo, k = lo, gt = hi;
            // Invariant: nums[lo..lt) < pivot, nums[lt..k) == pivot, nums(gt..hi] > pivot,
            // and nums[k..gt] is not yet looked at.
            while (k <= gt) {
                if (nums[k] < pivot) swap(nums, lt++, k++);
                else if (nums[k] > pivot) swap(nums, k, gt--);   // k stays: the new nums[k] is unseen
                else k++;
            }
            if (lt - lo < hi - gt) {               // what varies: recurse on the smaller side
                quickSort(nums, lo, lt - 1);
                lo = gt + 1;
            } else {
                quickSort(nums, gt + 1, hi);
                hi = lt - 1;
            }
        }
    }

    // Heapsort: O(n log n) worst case with O(1) extra space. Not stable.
    static void heapSort(int[] nums) {
        int n = nums.length;
        for (int i = n / 2 - 1; i >= 0; i--) siftDown(nums, i, n);   // heapify in O(n)
        for (int end = n - 1; end > 0; end--) {
            // Invariant: nums[0..end] is a max-heap and nums(end..n) holds the largest values, sorted.
            swap(nums, 0, end);
            siftDown(nums, 0, end);
        }
    }

    // Moves nums[i] down until it is >= both children inside nums[0..end).
    private static void siftDown(int[] nums, int i, int end) {
        while (2 * i + 1 < end) {
            int child = 2 * i + 1;
            if (child + 1 < end && nums[child + 1] > nums[child]) child++;
            if (nums[i] >= nums[child]) return;
            swap(nums, i, child);
            i = child;
        }
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
