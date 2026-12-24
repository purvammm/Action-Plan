// Selection.java · the kth largest by sorting, by a heap of size k and by quickselect (with the
// comparisons each makes, average and worst cases); the k most frequent values three ways; counting
// sort against Arrays.sort; duplicates by sorting or hashing; Two Sum by hashing or by sorting; and
// counting letters with an int[] or a HashMap.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: ch-kth-largest, pr-quickselect-expected, ch-top-k-frequent, ch-counting-sort,
// ch-sort-or-hash, ch-two-sum, ch-array-or-hashmap-counting, te-worst-case-inputs.
// Run: java --source 21 Selection.java
import java.lang.management.ManagementFactory;
import java.util.*;

public class Selection {
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static long allocated() { return MX.getCurrentThreadAllocatedBytes(); }
    static Object keep;
    static long cmp;

    // three-way quickselect with a random pivot: returns the element of rank r (0-based, ascending)
    static int quickselect(int[] a, int r, Random rnd) {
        int lo = 0, hi = a.length - 1;
        while (true) {
            if (lo == hi) return a[lo];
            int p = a[lo + rnd.nextInt(hi - lo + 1)];
            int lt = lo, i = lo, gt = hi;                         // [lo, lt) < p, [lt, i) == p, (gt, hi] > p
            while (i <= gt) { cmp++;                               // one three-way comparison with the pivot
                if (a[i] < p) { int t = a[lt]; a[lt++] = a[i]; a[i++] = t; } else if (a[i] > p) { int t = a[gt]; a[gt--] = a[i]; a[i] = t; } else i++; }
            if (r < lt) hi = lt - 1; else if (r > gt) lo = gt + 1; else return p;
        }
    }
    // the textbook Lomuto partition (two ways, pivot moved to the end); pivot first or random
    static int lomutoSelect(int[] a, int r, Random rnd) {
        int lo = 0, hi = a.length - 1;
        while (lo < hi) {
            int pi = rnd == null ? lo : lo + rnd.nextInt(hi - lo + 1);
            int t = a[pi]; a[pi] = a[hi]; a[hi] = t; int p = a[hi], store = lo;
            for (int i = lo; i < hi; i++) { cmp++; if (a[i] < p) { t = a[i]; a[i] = a[store]; a[store++] = t; } }
            t = a[store]; a[store] = a[hi]; a[hi] = t;
            if (r == store) return a[store]; if (r < store) hi = store - 1; else lo = store + 1;
        }
        return a[lo];
    }
    static int heapKth(int[] a, int k, long[] replaced) {
        PriorityQueue<Integer> h = new PriorityQueue<>(k);
        for (int x : a) { if (h.size() < k) h.offer(x); else if (x > h.peek()) { h.poll(); h.offer(x); replaced[0]++; } }
        return h.peek();
    }

    public static void main(String[] args) {
        kth();
        quickselectAverages();
        worstCases();
        topKFrequent();
        countingSort();
        duplicates();
        twoSum();
        letters();
    }

    static void kth() {
        System.out.println("-- kth largest of one million random ints: sort, heap of size k, quickselect");
        Random rnd = new Random(111); int n = 1_000_000; int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt();
        for (int warm = 0; warm < 3; warm++) { int[] c = a.clone(); Arrays.sort(c); heapKth(a, 100, new long[1]); quickselect(a.clone(), n / 2, new Random(1)); }
        for (int k : new int[]{10, 1000, n / 2}) {
            long t0 = System.nanoTime(); int[] s = a.clone(); Arrays.sort(s); int bySort = s[n - k]; long t1 = System.nanoTime();
            long[] rep = new long[1]; int byHeap = heapKth(a, k, rep); long t2 = System.nanoTime();
            cmp = 0; int byQs = quickselect(a.clone(), n - k, new Random(112)); long t3 = System.nanoTime();
            System.out.printf("k = %,d: all three agree %b; heap replacements of the root %,d; quickselect comparisons %,d (%.2f n)%n", k, bySort == byHeap && byHeap == byQs, rep[0], cmp, cmp / (double) n);
            System.out.printf("[timing] k = %,d: sort %.0f ms, heap %.0f ms, quickselect %.0f ms%n", k, (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6);
        }
        int[] up = new int[n]; for (int i = 0; i < n; i++) up[i] = i;
        long[] rep = new long[1]; heapKth(up, 10, rep);
        System.out.printf("increasing input, k = 10: heap replacements of the root %,d (every value after the first 10)%n", rep[0]);
    }
    static void quickselectAverages() {
        System.out.println("-- quickselect comparisons, average of 50 runs, n = 1 000 000 distinct values");
        int n = 1_000_000; Random rnd = new Random(113);
        for (String which : new String[]{"largest", "median"}) {
            long total = 0;
            for (int run = 0; run < 50; run++) {
                int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = i;
                for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = a[i]; a[i] = a[j]; a[j] = t; }
                cmp = 0; quickselect(a, which.equals("largest") ? n - 1 : n / 2, rnd); total += cmp;
            }
            System.out.printf("%s: %.2f n comparisons with the pivot on average (expected about %s)%n", which, total / 50.0 / n, which.equals("largest") ? "2 n" : "(2 + 2 ln 2) n = 3.39 n");
        }
    }
    static void worstCases() {
        System.out.println("-- quickselect worst cases, n = 20 000, median");
        int n = 20_000; int[] sorted = new int[n]; for (int i = 0; i < n; i++) sorted[i] = i; int[] equal = new int[n]; Arrays.fill(equal, 7);
        cmp = 0; lomutoSelect(sorted.clone(), n / 2, null); long firstPivotSorted = cmp;
        cmp = 0; lomutoSelect(sorted.clone(), n / 2, new Random(114)); long randomSorted = cmp;
        cmp = 0; lomutoSelect(equal.clone(), n / 2, new Random(115)); long lomutoEqual = cmp;
        cmp = 0; quickselect(equal.clone(), n / 2, new Random(116)); long threeWayEqual = cmp;
        System.out.printf("first element as pivot, sorted input: %,d comparisons (n^2/2 = %,d)%n", firstPivotSorted, (long) n * n / 2);
        System.out.printf("random pivot, sorted input: %,d%n", randomSorted);
        System.out.printf("random pivot, Lomuto partition, all values equal: %,d%n", lomutoEqual);
        System.out.printf("random pivot, three-way partition, all values equal: %,d%n", threeWayEqual);
    }

    static void topKFrequent() {
        System.out.println("-- the 10 most booked trains among 2 000 000 bookings of 100 000 trains (skewed)");
        int n = 2_000_000, u = 100_000, k = 10; Random rnd = new Random(117); int[] book = new int[n];
        for (int i = 0; i < n; i++) book[i] = (int) Math.min(u - 1, Math.floor(Math.pow(rnd.nextDouble(), 3) * u));
        long t0 = System.nanoTime();
        int[] cnt = new int[u]; for (int x : book) cnt[x]++;
        long t1 = System.nanoTime();
        Integer[] ids = new Integer[u]; for (int i = 0; i < u; i++) ids[i] = i;
        Arrays.sort(ids, (x, y) -> Integer.compare(cnt[y], cnt[x]));
        long sortSum = 0; for (int i = 0; i < k; i++) sortSum += cnt[ids[i]];
        long t2 = System.nanoTime();
        PriorityQueue<Integer> h = new PriorityQueue<>(Comparator.comparingInt((Integer x) -> cnt[x]));
        for (int i = 0; i < u; i++) { if (cnt[i] == 0) continue; h.offer(i); if (h.size() > k) h.poll(); }
        long heapSum = 0; for (int x : h) heapSum += cnt[x];
        long t3 = System.nanoTime();
        List<List<Integer>> bucket = new ArrayList<>(); for (int i = 0; i <= n; i++) bucket.add(null);
        for (int i = 0; i < u; i++) if (cnt[i] > 0) { if (bucket.get(cnt[i]) == null) bucket.set(cnt[i], new ArrayList<>()); bucket.get(cnt[i]).add(i); }
        long bucketSum = 0; int taken = 0;
        for (int c = n; c > 0 && taken < k; c--) if (bucket.get(c) != null) for (int x : bucket.get(c)) if (taken < k) { bucketSum += c; taken++; }
        long t4 = System.nanoTime();
        System.out.printf("total bookings of the 10 chosen: sort %d, heap %d, buckets %d%n", sortSum, heapSum, bucketSum);
        System.out.printf("[timing] counting %.0f ms; then sort %.0f ms, heap of 10 %.0f ms, buckets %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6, (t4 - t3) / 1e6);
    }

    static void countingSort() {
        System.out.println("-- 10 000 000 passenger ages 0..119: counting sort against Arrays.sort");
        int n = 10_000_000; Random rnd = new Random(118); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(120);
        for (int w = 0; w < 2; w++) { Arrays.sort(a.clone()); }
        long t0 = System.nanoTime(); int[] s = a.clone(); Arrays.sort(s); long t1 = System.nanoTime();
        int[] c = new int[120]; for (int x : a) c[x]++; int[] out = new int[n]; int p = 0; for (int v = 0; v < 120; v++) for (int j = 0; j < c[v]; j++) out[p++] = v; long t2 = System.nanoTime();
        System.out.println("same result: " + Arrays.equals(s, out));
        System.out.printf("[timing] Arrays.sort %.0f ms, counting sort %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    static void duplicates() {
        System.out.println("-- does any PNR repeat among 1 000 000 distinct ones? sort a copy against a HashSet");
        int n = 1_000_000; Random rnd = new Random(119); int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = 1_000_000_000 + 1000 * i + rnd.nextInt(1000);   // distinct, so neither check stops early
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = a[i]; a[i] = a[j]; a[j] = t; }
        for (int w = 0; w < 2; w++) { int[] c = a.clone(); Arrays.sort(c); new HashSet<Integer>().add(1); }
        long m0 = allocated(), t0 = System.nanoTime(); int[] s = a.clone(); Arrays.sort(s); boolean dupSort = false; for (int i = 1; i < n; i++) if (s[i] == s[i - 1]) { dupSort = true; break; }
        long t1 = System.nanoTime(), m1 = allocated();
        HashSet<Integer> seen = new HashSet<>(); boolean dupHash = false; for (int x : a) if (!seen.add(x)) { dupHash = true; break; }
        long t2 = System.nanoTime(), m2 = allocated(); keep = seen;
        System.out.printf("repeat found: sort %b, hash %b; extra memory: sorted copy %.1f MB, HashSet %.1f MB%n", dupSort, dupHash, (m1 - m0) / 1e6, (m2 - m1) / 1e6);
        System.out.printf("[timing] sort and scan %.0f ms, HashSet %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    static void twoSum() {
        System.out.println("-- Two Sum on 1 000 000 fares: HashMap of value to index against sorting (value, index) pairs");
        int n = 1_000_000; Random rnd = new Random(120); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = 2 * rnd.nextInt(500_000_000);
        a[n - 1] = 2 * rnd.nextInt(250_000_000) + 1;               // the only odd fare
        int target = a[n - 2] + a[n - 1];                         // odd, so every pair that makes it uses the last fare
        long t0 = System.nanoTime(); HashMap<Integer, Integer> where = new HashMap<>(); int hi = -1, hj = -1;
        for (int i = 0; i < n && hi < 0; i++) { Integer j = where.get(target - a[i]); if (j != null) { hi = j; hj = i; } else where.putIfAbsent(a[i], i); }
        long t1 = System.nanoTime();
        long[] packed = new long[n]; for (int i = 0; i < n; i++) packed[i] = (long) a[i] << 20 | i;     // value in the high bits, index below
        Arrays.sort(packed); int l = 0, r = n - 1, si = -1, sj = -1;
        while (l < r) { long sum = (packed[l] >> 20) + (packed[r] >> 20); if (sum == target) { si = (int) (packed[l] & 0xFFFFF); sj = (int) (packed[r] & 0xFFFFF); break; } if (sum < target) l++; else r--; }
        long t2 = System.nanoTime();
        System.out.printf("both find a pair with the last fare: hash (%d, %d) %b, sort (%d, %d) %b%n", hi, hj, a[hi] + a[hj] == target, Math.min(si, sj), Math.max(si, sj), a[si] + a[sj] == target);
        System.out.printf("[timing] HashMap %.0f ms, sort and two pointers %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    static void letters() {
        System.out.println("-- counting letters in 10 000 000 lower-case characters: int[26] against HashMap<Character, Integer>");
        Random rnd = new Random(121); char[] s = new char[10_000_000]; for (int i = 0; i < s.length; i++) s[i] = (char) ('a' + rnd.nextInt(26));
        for (int w = 0; w < 2; w++) { int[] c = new int[26]; for (char ch : s) c[ch - 'a']++; HashMap<Character, Integer> m = new HashMap<>(); for (int i = 0; i < 100_000; i++) m.merge(s[i], 1, Integer::sum); }
        long m0 = allocated(), t0 = System.nanoTime(); int[] c = new int[26]; for (char ch : s) c[ch - 'a']++; long t1 = System.nanoTime(), m1 = allocated();
        HashMap<Character, Integer> map = new HashMap<>(); for (char ch : s) map.merge(ch, 1, Integer::sum); long t2 = System.nanoTime(), m2 = allocated();
        boolean same = true; for (int i = 0; i < 26; i++) if (c[i] != map.get((char) ('a' + i))) same = false;
        System.out.printf("same counts %b; allocated: int[26] %d bytes, HashMap %.0f MB (boxed counts above 127)%n", same, m1 - m0, (m2 - m1) / 1e6);
        System.out.printf("[timing] int[26] %.0f ms, HashMap %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }
}
