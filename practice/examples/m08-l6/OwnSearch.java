import java.util.*;

public class OwnSearch {
    // The largest key <= x in a sorted int[], or Integer.MIN_VALUE if none: upper bound minus one.
    static int floorOf(int[] sorted, int x) {
        int lo = 0, hi = sorted.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (sorted[mid] > x) hi = mid;
            else lo = mid + 1;
        }
        return lo == 0 ? Integer.MIN_VALUE : sorted[lo - 1];
    }

    static long usedBytes() {
        Runtime rt = Runtime.getRuntime();
        for (int i = 0; i < 3; i++) System.gc();
        return rt.totalMemory() - rt.freeMemory();
    }

    public static void main(String[] args) {
        int n = 1_000_000, q = 1_000_000;
        Random rnd = new Random(42);
        int[] keys = new int[n];
        for (int i = 0; i < n; i++) keys[i] = rnd.nextInt(1_000_000_000);
        int[] queries = new int[q];
        for (int i = 0; i < q; i++) queries[i] = rnd.nextInt(1_000_000_000);

        for (int round = 1; round <= 3; round++) {
            long base = usedBytes();
            long t0 = System.nanoTime();
            int[] sorted = keys.clone();
            Arrays.sort(sorted);
            long t1 = System.nanoTime();
            long sumA = 0;
            for (int x : queries) sumA += floorOf(sorted, x);
            long t2 = System.nanoTime();
            long arrayBytes = usedBytes() - base;

            base = usedBytes();
            long t3 = System.nanoTime();
            TreeSet<Integer> set = new TreeSet<>();
            for (int k : keys) set.add(k);
            long t4 = System.nanoTime();
            long sumB = 0;
            for (int x : queries) {
                Integer f = set.floor(x);
                sumB += f == null ? Integer.MIN_VALUE : f;
            }
            long t5 = System.nanoTime();
            long setBytes = usedBytes() - base;

            System.out.printf("round %d: sorted int[]: build %d ms, 10^6 floors %d ms, %.1f MB | TreeSet<Integer>: build %d ms, 10^6 floors %d ms, %.1f MB | same answers: %b%n",
                    round, (t1 - t0) / 1_000_000, (t2 - t1) / 1_000_000, arrayBytes / 1e6,
                    (t4 - t3) / 1_000_000, (t5 - t4) / 1_000_000, setBytes / 1e6, sumA == sumB);
            if (set.size() < 0 || sorted.length < 0) System.out.println();   // keep both structures alive until here
        }
    }
}
