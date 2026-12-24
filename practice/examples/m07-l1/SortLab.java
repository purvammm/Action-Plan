import java.util.Arrays;
import java.util.Random;

// Rail Saathi: sort the numbers of 2 000 trains with five comparison sorts and count how many
// times each one compares two values. The counts are exact, so they are the same on every
// machine (the random input and the random pivots use fixed seeds).
public class SortLab {
    static long comparisons;

    static boolean less(int a, int b) { comparisons++; return a < b; }

    // nums[0..i) is sorted; shift the bigger values right and drop the key into the gap.
    static void insertionSort(int[] nums) {
        for (int i = 1; i < nums.length; i++) {
            int key = nums[i];
            int j = i - 1;
            while (j >= 0 && less(key, nums[j])) {
                nums[j + 1] = nums[j];
                j--;
            }
            nums[j + 1] = key;
        }
    }

    // Top-down merge sort on half-open ranges with one shared buffer (lesson 4.4).
    static void mergeSort(int[] nums) { mergeSort(nums, new int[nums.length], 0, nums.length); }

    static void mergeSort(int[] nums, int[] buf, int lo, int hi) {
        if (hi - lo < 2) return;
        int mid = lo + (hi - lo) / 2;
        mergeSort(nums, buf, lo, mid);
        mergeSort(nums, buf, mid, hi);
        int i = lo, j = mid, k = lo;
        while (i < mid && j < hi) buf[k++] = less(nums[j], nums[i]) ? nums[j++] : nums[i++]; // ties: left first
        while (i < mid) buf[k++] = nums[i++];
        while (j < hi) buf[k++] = nums[j++];
        System.arraycopy(buf, lo, nums, lo, hi - lo);
    }

    // Quicksort with the last value as pivot (Lomuto): nums[lo..i) < pivot <= nums[i..j).
    static void quickSortLast(int[] nums, int lo, int hi) {
        if (lo >= hi) return;
        int pivot = nums[hi], i = lo;
        for (int j = lo; j < hi; j++) if (less(nums[j], pivot)) swap(nums, i++, j);
        swap(nums, i, hi);
        quickSortLast(nums, lo, i - 1);
        quickSortLast(nums, i + 1, hi);
    }

    // Quicksort with a random pivot and a three-way partition:
    // nums[lo..lt) < pivot, nums[lt..k) == pivot, nums(gt..hi] > pivot.
    static void quickSort3(int[] nums, int lo, int hi, Random rnd) {
        if (lo >= hi) return;
        swap(nums, lo, lo + rnd.nextInt(hi - lo + 1));
        int pivot = nums[lo], lt = lo, k = lo, gt = hi;
        while (k <= gt) {
            if (less(nums[k], pivot)) swap(nums, lt++, k++);
            else if (less(pivot, nums[k])) swap(nums, k, gt--);
            else k++;
        }
        quickSort3(nums, lo, lt - 1, rnd);
        quickSort3(nums, gt + 1, hi, rnd);
    }

    // Heapsort: build a max-heap in place, then move the maximum to the end n - 1 times.
    static void heapSort(int[] nums) {
        int n = nums.length;
        for (int i = n / 2 - 1; i >= 0; i--) siftDown(nums, i, n);
        for (int end = n - 1; end > 0; end--) {
            swap(nums, 0, end);
            siftDown(nums, 0, end);
        }
    }

    static void siftDown(int[] nums, int i, int end) {
        while (2 * i + 1 < end) {
            int child = 2 * i + 1;
            if (child + 1 < end && less(nums[child], nums[child + 1])) child++;
            if (!less(nums[i], nums[child])) return;
            swap(nums, i, child);
            i = child;
        }
    }

    static void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }

    public static void main(String[] args) {
        int n = 2_000;
        int[] random = new Random(7).ints(10_000, 100_000).distinct().limit(n).toArray(); // 5-digit train numbers
        int[] sorted = random.clone();
        Arrays.sort(sorted);
        int[] reversed = new int[n];
        for (int i = 0; i < n; i++) reversed[i] = sorted[n - 1 - i];
        int[] equal = new int[n];
        Arrays.fill(equal, 12_951);                                    // one number, 2 000 times
        int[][] inputs = {random, sorted, reversed, equal};

        String[] names = {"insertion", "merge", "quick, last pivot", "quick, random 3-way", "heap"};
        System.out.printf("n = %d. Comparisons:%n", n);
        System.out.printf("%-20s %10s %10s %10s %10s%n", "", "random", "sorted", "reversed", "all equal");
        boolean allMatch = true;
        for (int a = 0; a < names.length; a++) {
            System.out.printf("%-20s", names[a]);
            for (int[] input : inputs) {
                int[] nums = input.clone();
                comparisons = 0;
                switch (a) {
                    case 0 -> insertionSort(nums);
                    case 1 -> mergeSort(nums);
                    case 2 -> quickSortLast(nums, 0, n - 1);
                    case 3 -> quickSort3(nums, 0, n - 1, new Random(42));
                    default -> heapSort(nums);
                }
                allMatch &= Arrays.equals(nums, sorted(input));
                System.out.printf(" %10d", comparisons);
            }
            System.out.println();
        }
        System.out.printf("n(n - 1)/2 = %d, n log2 n = %.0f%n", (long) n * (n - 1) / 2, n * Math.log(n) / Math.log(2));
        System.out.println("every result equals Arrays.sort: " + allMatch);
    }

    static int[] sorted(int[] a) { int[] c = a.clone(); Arrays.sort(c); return c; }
}
