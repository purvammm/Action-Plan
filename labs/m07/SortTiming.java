import java.util.Arrays;
import java.util.Random;
import java.util.concurrent.ThreadLocalRandom;

// Module 7 lab · How the running time grows when n doubles. Quadratic code takes about four
// times longer for each doubling of n; O(n log n) code a little over twice as long.
// Run it with:   java --source 21 SortTiming.java
// Each quicksort meets the input that is hardest for it; the O(n log n) sorts get random input.
// Times are the best of five runs, after a warm-up, so that the JIT compiler has already compiled
// the code being measured. Expect different times on your machine, but similar growth factors.
public class SortTiming {
    interface Sorter { void sort(int[] a); }

    // Step 5 of the lab: the last value is always the pivot.
    static void quickLast(int[] a, int lo, int hi) {
        if (lo >= hi) return;
        int pivot = a[hi], i = lo;
        for (int j = lo; j < hi; j++) if (a[j] < pivot) swap(a, i++, j);
        swap(a, i, hi);
        quickLast(a, lo, i - 1);
        quickLast(a, i + 1, hi);
    }

    // Step 6: a random pivot, but a two-way partition.
    static void quickRandom2(int[] a, int lo, int hi) {
        if (lo >= hi) return;
        swap(a, ThreadLocalRandom.current().nextInt(lo, hi + 1), hi);
        int pivot = a[hi], i = lo;
        for (int j = lo; j < hi; j++) if (a[j] < pivot) swap(a, i++, j);
        swap(a, i, hi);
        quickRandom2(a, lo, i - 1);
        quickRandom2(a, i + 1, hi);
    }

    // Step 7: a random pivot and a three-way partition.
    static void quickRandom3(int[] a, int lo, int hi) {
        while (lo < hi) {
            swap(a, lo, ThreadLocalRandom.current().nextInt(lo, hi + 1));
            int pivot = a[lo], lt = lo, k = lo, gt = hi;
            while (k <= gt) {
                if (a[k] < pivot) swap(a, lt++, k++);
                else if (a[k] > pivot) swap(a, k, gt--);
                else k++;
            }
            if (lt - lo < hi - gt) { quickRandom3(a, lo, lt - 1); lo = gt + 1; }
            else { quickRandom3(a, gt + 1, hi); hi = lt - 1; }
        }
    }

    // Lesson 7.1's merge sort.
    static void mergeSort(int[] a, int[] buf, int lo, int hi) {
        if (hi - lo < 2) return;
        int mid = lo + (hi - lo) / 2;
        mergeSort(a, buf, lo, mid);
        mergeSort(a, buf, mid, hi);
        int i = lo, j = mid, k = lo;
        while (i < mid && j < hi) buf[k++] = a[i] <= a[j] ? a[i++] : a[j++];
        while (i < mid) buf[k++] = a[i++];
        while (j < hi) buf[k++] = a[j++];
        System.arraycopy(buf, lo, a, lo, hi - lo);
    }

    static void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }

    static int[] sortedInput(int n) { int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = i; return a; }
    static int[] equalInput(int n) { int[] a = new int[n]; Arrays.fill(a, 7); return a; }
    static int[] randomInput(int n) { return new Random(n).ints(n, -50_000, 50_001).toArray(); }
    static int[] input(char kind, int n) { return kind == 's' ? sortedInput(n) : kind == 'e' ? equalInput(n) : randomInput(n); }

    static double bestOfFive(Sorter s, int[] input) {
        double best = Double.MAX_VALUE;
        for (int r = 0; r < 5; r++) {
            int[] a = input.clone();
            long t0 = System.nanoTime();
            s.sort(a);
            best = Math.min(best, (System.nanoTime() - t0) / 1e6);
        }
        return best;
    }

    public static void main(String[] args) throws InterruptedException {
        // The last-value pivot recurses n levels deep on sorted input, so run on a thread
        // with a 256 MB stack, as the course harness does with its own large stack.
        Thread t = new Thread(null, SortTiming::run, "timing", 1L << 28);
        t.start();
        t.join();
    }

    static void run() {
        String[] names = {"quick, last pivot   (sorted)", "quick, random 2-way (all equal)", "quick, random 3-way (all equal)",
                          "quick, random 3-way (random)", "merge sort          (random)", "Arrays.sort         (random)"};
        Sorter[] sorters = {
            a -> quickLast(a, 0, a.length - 1), a -> quickRandom2(a, 0, a.length - 1), a -> quickRandom3(a, 0, a.length - 1),
            a -> quickRandom3(a, 0, a.length - 1), a -> mergeSort(a, new int[a.length], 0, a.length), Arrays::sort};
        char[] kind = {'s', 'e', 'e', 'r', 'r', 'r'};             // sorted, all equal or random input
        int[] sizes = {10_000, 20_000, 40_000};

        for (int s = 0; s < sorters.length; s++)                     // warm-up
            for (int r = 0; r < 20; r++) sorters[s].sort(input(kind[s], 2_000));

        System.out.printf("%-32s %10s %10s %10s %8s%n", "time in ms", "n=10000", "n=20000", "n=40000", "growth");
        for (int s = 0; s < sorters.length; s++) {
            double[] ms = new double[sizes.length];
            for (int k = 0; k < sizes.length; k++)
                ms[k] = bestOfFive(sorters[s], input(kind[s], sizes[k]));
            System.out.printf("%-32s %10.2f %10.2f %10.2f %7.1fx%n", names[s], ms[0], ms[1], ms[2], ms[2] / ms[1]);
        }
        System.out.println("growth = time at n = 40000 / time at n = 20000");
    }
}
