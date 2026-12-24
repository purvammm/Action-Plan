import java.util.*;

public class RankCost {
    static int lowerBound(int[] sorted, int x) {
        int lo = 0, hi = sorted.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (sorted[mid] >= x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    public static void main(String[] args) {
        int n = 1_000_000, q = 200;
        Random rnd = new Random(7);
        TreeSet<Integer> set = new TreeSet<>();
        while (set.size() < n) set.add(rnd.nextInt(1_000_000_000));
        int[] sorted = set.stream().mapToInt(Integer::intValue).toArray();
        int[] queries = new int[q];
        for (int i = 0; i < q; i++) queries[i] = rnd.nextInt(1_000_000_000);

        for (int round = 1; round <= 3; round++) {
            long t0 = System.nanoTime(), a = 0;
            for (int x : queries) a += set.headSet(x).size();          // keys < x: walks the whole view
            long t1 = System.nanoTime(), b = 0;
            for (int x : queries) b += lowerBound(sorted, x);           // keys < x: O(log n)
            long t2 = System.nanoTime();
            System.out.printf("round %d: %d rank queries on %,d keys: headSet(x).size() %d ms, lowerBound on int[] %.3f ms, same counts: %b%n",
                    round, q, n, (t1 - t0) / 1_000_000, (t2 - t1) / 1e6, a == b);
        }
    }
}
