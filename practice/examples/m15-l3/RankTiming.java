import java.util.*;

// Lesson 15.3 · Timing, so the numbers vary from run to run. Rank queries ("how many keys are
// below t?") on 10^5 random keys: TreeSet.headSet(t).size() counts the view by iterating it, a Fenwick tree
// over the compressed keys answers in O(log n). Then 10^6 random puts and gets in HashMap and TreeMap.
// Run: java --source 21 RankTiming.java
public class RankTiming {
    static final class Fenwick {
        final int[] tree;
        Fenwick(int n) { tree = new int[n + 1]; }
        void add(int i, int d) { for (; i < tree.length; i += i & -i) tree[i] += d; }
        int prefix(int i) { int s = 0; for (; i > 0; i -= i & -i) s += tree[i]; return s; }
    }

    static int lowerBound(int[] a, int x) {
        int lo = 0, hi = a.length;
        while (lo < hi) { int mid = lo + (hi - lo) / 2; if (a[mid] >= x) hi = mid; else lo = mid + 1; }
        return lo;
    }

    public static void main(String[] args) {
        Random rnd = new Random(24);
        int n = 100_000, q = 1_000;
        int[] keys = new int[n];
        for (int i = 0; i < n; i++) keys[i] = rnd.nextInt(1_000_000_000);
        int[] queries = new int[q];
        for (int i = 0; i < q; i++) queries[i] = rnd.nextInt(1_000_000_000);

        for (int round = 1; round <= 3; round++) {
            TreeSet<Integer> set = new TreeSet<>();
            for (int k : keys) set.add(k);
            long t0 = System.nanoTime(), check1 = 0;
            for (int t : queries) check1 += set.headSet(t).size();
            long t1 = System.nanoTime();

            int[] sorted = keys.clone();
            Arrays.sort(sorted);
            int[] distinct = Arrays.stream(sorted).distinct().toArray();
            Fenwick fw = new Fenwick(distinct.length);
            for (int k : set) fw.add(Arrays.binarySearch(distinct, k) + 1, 1);   // the set's distinct keys
            long t2 = System.nanoTime(), check2 = 0;
            for (int t : queries) check2 += fw.prefix(lowerBound(distinct, t));
            long t3 = System.nanoTime();
            System.out.printf("round %d: %,d rank queries on %,d keys: headSet(t).size() %,d ms, Fenwick %.1f ms (same answers: %b)%n",
                    round, q, n, (t1 - t0) / 1_000_000, (t3 - t2) / 1e6, check1 == check2);
        }

        int m = 1_000_000;
        int[] big = new int[m];
        for (int i = 0; i < m; i++) big[i] = rnd.nextInt();
        for (int round = 1; round <= 3; round++) {
            long t0 = System.nanoTime();
            Map<Integer, Integer> hash = new HashMap<>();
            for (int k : big) hash.put(k, k);
            long hits = 0;
            for (int k : big) if (hash.get(k) != null) hits++;
            long t1 = System.nanoTime();
            Map<Integer, Integer> tree = new TreeMap<>();
            for (int k : big) tree.put(k, k);
            for (int k : big) if (tree.get(k) != null) hits++;
            long t2 = System.nanoTime();
            System.out.printf("round %d: 10^6 puts and 10^6 gets: HashMap %,d ms, TreeMap %,d ms (%d hits)%n",
                    round, (t1 - t0) / 1_000_000, (t2 - t1) / 1_000_000, hits);
        }
    }
}
