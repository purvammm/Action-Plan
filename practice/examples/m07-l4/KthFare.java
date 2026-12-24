import java.util.Arrays;
import java.util.Random;

// Quickselect (lesson 7.4): the k-th highest Rail Saathi fare without sorting all the fares.
public class KthFare {
    static long scanned;                       // values looked at by all partitions together

    // Returns the k-th largest value (k = 1 is the maximum). Reorders nums.
    static int kthLargest(int[] nums, int k, Random rnd) {
        int target = nums.length - k;          // its index in ascending sorted order
        int lo = 0, hi = nums.length - 1;
        while (true) {
            // Invariant: nums[lo..hi] holds the value that belongs at index target.
            int pivot = nums[lo + rnd.nextInt(hi - lo + 1)];
            int lt = lo, k2 = lo, gt = hi;     // [lo, lt) < pivot, [lt, k2) == pivot, (gt, hi] > pivot
            while (k2 <= gt) {
                scanned++;
                if (nums[k2] < pivot) swap(nums, lt++, k2++);
                else if (nums[k2] > pivot) swap(nums, k2, gt--);
                else k2++;
            }
            if (target < lt) hi = lt - 1;      // the answer is smaller than the pivot
            else if (target > gt) lo = gt + 1; // the answer is larger than the pivot
            else return pivot;                 // the target index is inside the equal block
        }
    }

    static void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }

    public static void main(String[] args) {
        int[] fares = {1200, 450, 1750, 450, 3100, 980, 1200, 2600};
        int[] sorted = fares.clone();
        Arrays.sort(sorted);
        System.out.println("sorted fares:          " + Arrays.toString(sorted));
        for (int k : new int[]{1, 3, 6}) {
            int got = kthLargest(fares.clone(), k, new Random(1));
            System.out.println("k = " + k + ": quickselect " + got + ", sorted[n - k] " + sorted[sorted.length - k]);
        }

        // How much work is "expected O(n)"? One million random fares, five runs each.
        int n = 1_000_000;
        int[] big = new Random(7).ints(n, 100, 5_000).toArray();
        int[] bigSorted = big.clone();
        Arrays.sort(bigSorted);
        for (int k : new int[]{n / 2, 10}) {
            StringBuilder line = new StringBuilder("n = 10^6, k = " + k + ": scanned / n =");
            boolean ok = true;
            for (int seed = 1; seed <= 5; seed++) {
                scanned = 0;
                ok &= kthLargest(big.clone(), k, new Random(seed)) == bigSorted[n - k];
                line.append(String.format(" %.2f", (double) scanned / n));
            }
            System.out.println(line + (ok ? ", all correct" : ", WRONG"));
        }
        System.out.printf("a full sort compares about n log2 n = %.1f n%n", Math.log(n) / Math.log(2));
    }
}
