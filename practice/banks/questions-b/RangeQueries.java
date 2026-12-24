// RangeQueries.java · Fenwick trees (point update with prefix sums, range add with point query,
// range add with range sum on two trees), a segment tree for range minimum, a lazy segment tree
// for range add with range sum, all against brute force; why a Fenwick tree cannot keep minimums
// when values go up; sliding-window maximum three ways; PriorityQueue against TreeMap for removing
// arbitrary elements; and answering "within a fare limit" queries offline with union-find.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: ch-fenwick-or-segment, ch-window-maximum, ch-heap-or-treemap, ch-offline-queries.
// Run: java --source 21 RangeQueries.java
import java.util.*;

public class RangeQueries {
    // ------------------------------------------------------------ Fenwick trees
    static final class Fenwick { final long[] t; Fenwick(int n) { t = new long[n + 1]; }
        void add(int i, long d) { for (i++; i < t.length; i += i & -i) t[i] += d; }
        long prefix(int i) { long s = 0; for (i++; i > 0; i -= i & -i) s += t[i]; return s; }          // sum of [0, i]
        long range(int l, int r) { return prefix(r) - (l > 0 ? prefix(l - 1) : 0); } }
    static final class RangeAddRangeSum { final Fenwick b1, b2; RangeAddRangeSum(int n) { b1 = new Fenwick(n + 1); b2 = new Fenwick(n + 1); }
        void add(int l, int r, long d) { b1.add(l, d); b1.add(r + 1, -d); b2.add(l, d * l); b2.add(r + 1, -d * (r + 1)); }
        long prefix(int i) { return b1.prefix(i) * (i + 1) - b2.prefix(i); }
        long range(int l, int r) { return prefix(r) - (l > 0 ? prefix(l - 1) : 0); } }
    // a "prefix minimum" Fenwick tree: correct only while values never increase
    static final class PrefixMinFenwick { final long[] t; PrefixMinFenwick(int n) { t = new long[n + 1]; Arrays.fill(t, Long.MAX_VALUE); }
        void set(int i, long v) { for (i++; i < t.length; i += i & -i) t[i] = Math.min(t[i], v); }
        long prefixMin(int i) { long m = Long.MAX_VALUE; for (i++; i > 0; i -= i & -i) m = Math.min(m, t[i]); return m; } }
    // ------------------------------------------------------------ segment trees
    static final class MinTree { final int n; final long[] t; MinTree(int n) { this.n = n; t = new long[2 * n]; Arrays.fill(t, Long.MAX_VALUE); }
        void set(int i, long v) { for (t[i += n] = v; i > 1; i >>= 1) t[i >> 1] = Math.min(t[i], t[i ^ 1]); }
        long min(int l, int r) { long m = Long.MAX_VALUE; for (l += n, r += n + 1; l < r; l >>= 1, r >>= 1) { if ((l & 1) == 1) m = Math.min(m, t[l++]); if ((r & 1) == 1) m = Math.min(m, t[--r]); } return m; } }
    static final class LazySum { final int n; final long[] sum, lazy; LazySum(int n) { this.n = n; sum = new long[4 * n]; lazy = new long[4 * n]; }
        void push(int x, int lo, int hi) { if (lazy[x] != 0) { int mid = (lo + hi) / 2; apply(2 * x, lo, mid, lazy[x]); apply(2 * x + 1, mid + 1, hi, lazy[x]); lazy[x] = 0; } }
        void apply(int x, int lo, int hi, long d) { sum[x] += d * (hi - lo + 1); lazy[x] += d; }
        void add(int l, int r, long d) { add(1, 0, n - 1, l, r, d); }
        void add(int x, int lo, int hi, int l, int r, long d) { if (r < lo || hi < l) return; if (l <= lo && hi <= r) { apply(x, lo, hi, d); return; }
            push(x, lo, hi); int mid = (lo + hi) / 2; add(2 * x, lo, mid, l, r, d); add(2 * x + 1, mid + 1, hi, l, r, d); sum[x] = sum[2 * x] + sum[2 * x + 1]; }
        long query(int l, int r) { return query(1, 0, n - 1, l, r); }
        long query(int x, int lo, int hi, int l, int r) { if (r < lo || hi < l) return 0; if (l <= lo && hi <= r) return sum[x];
            push(x, lo, hi); int mid = (lo + hi) / 2; return query(2 * x, lo, mid, l, r) + query(2 * x + 1, mid + 1, hi, l, r); } }

    public static void main(String[] args) {
        againstBrute();
        prefixMinBreaks();
        timings();
        windowMaximum();
        cancelBookings();
        offline();
    }

    static void againstBrute() {
        System.out.println("-- 200 000 random operations on 1000 coaches, each structure against a plain array");
        Random rnd = new Random(141); int n = 1000; long[] a = new long[n];
        Fenwick f = new Fenwick(n); MinTree mt = new MinTree(n); for (int i = 0; i < n; i++) mt.set(i, 0);
        LazySum ls = new LazySum(n); RangeAddRangeSum rr = new RangeAddRangeSum(n); Fenwick diff = new Fenwick(n + 1);
        long[] b = new long[n]; int okF = 0, okMin = 0, okLazy = 0, okTwo = 0, okDiff = 0, qF = 0, qL = 0;
        for (int op = 0; op < 200_000; op++) {
            int l = rnd.nextInt(n), r = rnd.nextInt(n); if (l > r) { int t = l; l = r; r = t; }
            switch (rnd.nextInt(4)) {
                case 0 -> { long v = rnd.nextInt(2001) - 1000; f.add(l, v - a[l]); a[l] = v; mt.set(l, v); }           // set one value
                case 1 -> { qF++; long s = 0, m = Long.MAX_VALUE; for (int i = l; i <= r; i++) { s += a[i]; m = Math.min(m, a[i]); } if (f.range(l, r) == s) okF++; if (mt.min(l, r) == m) okMin++; }
                case 2 -> { long d = rnd.nextInt(201) - 100; ls.add(l, r, d); rr.add(l, r, d); diff.add(l, d); diff.add(r + 1, -d); for (int i = l; i <= r; i++) b[i] += d; }   // add to a range
                default -> { qL++; long s = 0; for (int i = l; i <= r; i++) s += b[i]; if (ls.query(l, r) == s) okLazy++; if (rr.range(l, r) == s) okTwo++; if (diff.prefix(l) == b[l]) okDiff++; }
            }
        }
        System.out.printf("Fenwick range sums %d/%d, segment-tree range minimums %d/%d; after range adds: lazy segment tree %d/%d, two Fenwick trees %d/%d, difference Fenwick point values %d/%d%n",
            okF, qF, okMin, qF, okLazy, qL, okTwo, qL, okDiff, qL);
    }
    static void prefixMinBreaks() {
        System.out.println("-- a Fenwick tree of prefix minimums when a value goes up");
        PrefixMinFenwick pm = new PrefixMinFenwick(4); long[] a = {5, 3, 8, 6};
        for (int i = 0; i < 4; i++) pm.set(i, a[i]);
        System.out.println("fares [5, 3, 8, 6]: minimum of the first 4 = " + pm.prefixMin(3));
        a[1] = 9; pm.set(1, 9);
        System.out.println("fare 1 raised to 9: Fenwick says " + pm.prefixMin(3) + ", the true minimum is " + Arrays.stream(a).min().getAsLong());
    }
    static void timings() {
        int n = 200_000, q = 200_000; Random rnd = new Random(142);
        long t0 = System.nanoTime(); LazySum ls = new LazySum(n); long x = 0;
        for (int i = 0; i < q; i++) { int l = rnd.nextInt(n), r = rnd.nextInt(n); if (l > r) { int t = l; l = r; r = t; } if (i % 2 == 0) ls.add(l, r, rnd.nextInt(100)); else x += ls.query(l, r); }
        long t1 = System.nanoTime(); RangeAddRangeSum rr = new RangeAddRangeSum(n); rnd = new Random(142); long y = 0;
        for (int i = 0; i < q; i++) { int l = rnd.nextInt(n), r = rnd.nextInt(n); if (l > r) { int t = l; l = r; r = t; } if (i % 2 == 0) rr.add(l, r, rnd.nextInt(100)); else y += rr.range(l, r); }
        long t2 = System.nanoTime();
        System.out.println("-- 200 000 range adds and range sums on 200 000 values: lazy segment tree and two Fenwick trees agree: " + (x == y));
        System.out.printf("[timing] lazy segment tree %.0f ms, two Fenwick trees %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // ------------------------------------------------------------ sliding-window maximum
    static void windowMaximum() {
        System.out.println("-- busiest hour in every window of 1000 hours over 1 000 000 hours: deque, heap with lazy removal, TreeMap of counts");
        int n = 1_000_000, k = 1000; Random rnd = new Random(143); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(1_000_000);
        for (int pass = 0; pass < 2; pass++) {
            long t0 = System.nanoTime(); long s1 = 0; int[] dq = new int[n]; int head = 0, tail = 0; long pops = 0;
            for (int i = 0; i < n; i++) { while (tail > head && a[dq[tail - 1]] <= a[i]) { tail--; pops++; } dq[tail++] = i; if (dq[head] <= i - k) head++; if (i >= k - 1) s1 += a[dq[head]]; }
            long t1 = System.nanoTime(); long s2 = 0; PriorityQueue<long[]> pq = new PriorityQueue<>((p, r) -> Long.compare(r[0], p[0])); long maxHeap = 0;
            for (int i = 0; i < n; i++) { pq.add(new long[]{a[i], i}); while (pq.peek()[1] <= i - k) pq.poll(); maxHeap = Math.max(maxHeap, pq.size()); if (i >= k - 1) s2 += pq.peek()[0]; }
            long t2 = System.nanoTime(); long s3 = 0; TreeMap<Integer, Integer> tm = new TreeMap<>();
            for (int i = 0; i < n; i++) { tm.merge(a[i], 1, Integer::sum); if (i >= k) { int old = a[i - k]; if (tm.get(old) == 1) tm.remove(old); else tm.merge(old, -1, Integer::sum); } if (i >= k - 1) s3 += tm.lastKey(); }
            long t3 = System.nanoTime();
            if (pass == 1) {
                System.out.printf("same maxima: %b; deque pops %,d (at most n), heap grew to %,d entries%n", s1 == s2 && s2 == s3, pops, maxHeap);
                System.out.printf("[timing] deque %.0f ms, heap %.0f ms, TreeMap %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6);
            }
        }
        int[] down = new int[n]; for (int i = 0; i < n; i++) down[i] = n - i;
        PriorityQueue<long[]> pq = new PriorityQueue<>((p, r) -> Long.compare(r[0], p[0])); long maxHeap = 0;
        for (int i = 0; i < n; i++) { pq.add(new long[]{down[i], i}); while (pq.peek()[1] <= i - k) pq.poll(); maxHeap = Math.max(maxHeap, pq.size()); }
        int[] up = new int[n]; for (int i = 0; i < n; i++) up[i] = i; long maxUp = 0; pq.clear();
        for (int i = 0; i < n; i++) { pq.add(new long[]{up[i], i}); while (pq.peek()[1] <= i - k) pq.poll(); maxUp = Math.max(maxUp, pq.size()); }
        System.out.printf("lazy-removal heap size: decreasing input %,d entries (the expired maximum is always on top); increasing input %,d (expired entries never reach the top)%n", maxHeap, maxUp);
    }

    // ------------------------------------------------------------ cancelling arbitrary bookings
    static void cancelBookings() {
        System.out.println("-- 100 000 waitlisted fares, cancel all of them in random order, asking for the smallest after each");
        int n = 100_000; Random rnd = new Random(144); Integer[] fare = new Integer[n]; for (int i = 0; i < n; i++) fare[i] = 1000 + i;
        List<Integer> order = new ArrayList<>(Arrays.asList(fare)); Collections.shuffle(order, rnd);
        long t0 = System.nanoTime(); PriorityQueue<Integer> pq = new PriorityQueue<>(Arrays.asList(fare)); long s1 = 0;
        for (Integer x : order) { pq.remove(x); if (!pq.isEmpty()) s1 += pq.peek(); }
        long t1 = System.nanoTime(); TreeMap<Integer, Integer> tm = new TreeMap<>(); for (Integer x : fare) tm.put(x, 1); long s2 = 0;
        for (Integer x : order) { tm.remove(x); if (!tm.isEmpty()) s2 += tm.firstKey(); }
        long t2 = System.nanoTime(); PriorityQueue<Integer> lazy = new PriorityQueue<>(Arrays.asList(fare)); HashSet<Integer> gone = new HashSet<>(); long s3 = 0;
        for (Integer x : order) { gone.add(x); while (!lazy.isEmpty() && gone.contains(lazy.peek())) lazy.poll(); if (!lazy.isEmpty()) s3 += lazy.peek(); }
        long t3 = System.nanoTime();
        System.out.println("same answers: " + (s1 == s2 && s2 == s3));
        System.out.printf("[timing] PriorityQueue.remove(Object) %.0f ms, TreeMap %.0f ms, heap with a removed set %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6);
    }

    // ------------------------------------------------------------ offline: "can I get from a to b using only legs with fare <= limit?"
    static int find(int[] p, int x) { while (p[x] != x) { p[x] = p[p[x]]; x = p[x]; } return x; }
    static boolean bfsWithin(List<List<int[]>> g, int s, int t, int limit) {
        boolean[] seen = new boolean[g.size()]; ArrayDeque<Integer> q = new ArrayDeque<>(); q.add(s); seen[s] = true;
        while (!q.isEmpty()) { int u = q.poll(); if (u == t) return true; for (int[] e : g.get(u)) if (e[1] <= limit && !seen[e[0]]) { seen[e[0]] = true; q.add(e[0]); } }
        return false;
    }
    static void offline() {
        System.out.println("-- 100 000 queries 'a to b using only legs with fare <= limit' on 100 000 stations and 200 000 legs");
        int n = 100_000, m = 200_000, qn = 100_000; Random rnd = new Random(145);
        int[][] e = new int[m][]; for (int i = 0; i < m; i++) e[i] = new int[]{rnd.nextInt(n), rnd.nextInt(n), 1 + rnd.nextInt(1_000_000)};
        int[][] q = new int[qn][]; for (int i = 0; i < qn; i++) q[i] = new int[]{rnd.nextInt(n), rnd.nextInt(n), 1 + rnd.nextInt(1_000_000), i};
        long t0 = System.nanoTime();
        int[][] es = e.clone(); Arrays.sort(es, Comparator.comparingInt((int[] x) -> x[2])); int[][] qs = q.clone(); Arrays.sort(qs, Comparator.comparingInt((int[] x) -> x[2]));
        int[] p = new int[n]; for (int i = 0; i < n; i++) p[i] = i; boolean[] ans = new boolean[qn]; int j = 0;
        for (int[] x : qs) { while (j < m && es[j][2] <= x[2]) { p[find(p, es[j][0])] = find(p, es[j][1]); j++; } ans[x[3]] = find(p, x[0]) == find(p, x[1]); }
        long t1 = System.nanoTime();
        List<List<int[]>> g = new ArrayList<>(); for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int[] x : e) { g.get(x[0]).add(new int[]{x[1], x[2]}); g.get(x[1]).add(new int[]{x[0], x[2]}); }
        int agree = 0, yes = 0; long t2 = System.nanoTime();
        for (int i = 0; i < 200; i++) { if (bfsWithin(g, q[i][0], q[i][1], q[i][2]) == ans[i]) agree++; }
        long t3 = System.nanoTime(); for (boolean b : ans) if (b) yes++;
        System.out.printf("offline (sort legs and queries, union-find): %,d yes answers; a BFS per query agrees on the first %d of 200%n", yes, agree);
        System.out.printf("[timing] offline all 100 000 queries %.0f ms; BFS per query %.0f ms for 200 queries (about %.0f s for all)%n", (t1 - t0) / 1e6, (t3 - t2) / 1e6, (t3 - t2) / 1e9 / 200 * qn);
    }
}
