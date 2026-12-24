// GreedyVsDp.java · where greedy choices fail and where they are safe: coins, interval scheduling
// orders, 0/1 against fractional knapsack, weighted intervals, rooms with a sweep or a heap and the
// tie rule, and Kruskal against Prim (same weight; which is faster where), plus a shortest-path
// tree that is not a minimum spanning tree.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: ch-greedy-or-dp, pr-exchange-intervals, ch-interval-sort-key, ch-weighted-intervals,
// ch-rooms-sweep-or-heap, ch-prim-or-kruskal, pr-cut-property.
// Run: java --source 21 GreedyVsDp.java
import java.util.*;

public class GreedyVsDp {
    public static void main(String[] args) {
        coins();
        intervalOrders();
        knapsack();
        weighted();
        rooms();
        spanningTrees();
    }

    // ------------------------------------------------------------ coins
    static int[] dpCoins(int[] coins, int max) {
        int[] best = new int[max + 1]; Arrays.fill(best, Integer.MAX_VALUE); best[0] = 0;
        for (int a = 1; a <= max; a++) for (int c : coins) if (c <= a && best[a - c] != Integer.MAX_VALUE) best[a] = Math.min(best[a], best[a - c] + 1);
        return best;
    }
    static int greedyCoins(int[] coins, int amount, List<Integer> used) {     // coins sorted ascending, contains 1
        int count = 0;
        for (int i = coins.length - 1; i >= 0; i--) while (amount >= coins[i]) { amount -= coins[i]; count++; if (used != null) used.add(coins[i]); }
        return count;
    }
    static int firstFailure(int[] coins, int max) {
        int[] best = dpCoins(coins, max);
        for (int a = 1; a <= max; a++) if (greedyCoins(coins, a, null) != best[a]) return a;
        return -1;
    }
    static void coins() {
        System.out.println("-- coins");
        int[] c = {1, 3, 4}; List<Integer> used = new ArrayList<>();
        int g = greedyCoins(c, 6, used);
        System.out.println("coins {1, 3, 4}, amount 6: greedy uses " + g + " " + used + ", DP " + dpCoins(c, 6)[6] + "; first amount where greedy fails: " + firstFailure(c, 100));
        int[] canon = {1, 2, 5, 10, 20, 50, 100, 200, 500};
        System.out.println("coins {1, 2, 5, 10, 20, 50, 100, 200, 500}: first failure up to 10 000: " + firstFailure(canon, 10_000));
        int systems = 0, fail = 0;
        for (int a = 2; a <= 20; a++) for (int b = a + 1; b <= 20; b++) { systems++; if (firstFailure(new int[]{1, a, b}, 100) > 0) fail++; }
        System.out.println("coin systems {1, a, b} with 2 <= a < b <= 20: greedy fails for some amount in " + fail + " of " + systems);
    }

    // ------------------------------------------------------------ interval scheduling: which order is safe?
    record Iv(int s, int e) {}
    static int greedyCount(List<Iv> in, Comparator<Iv> order) {
        List<Iv> l = new ArrayList<>(in); l.sort(order);
        int count = 0, end = Integer.MIN_VALUE;
        for (Iv x : l) if (x.s() >= end) { count++; end = x.e(); }
        return count;
    }
    static int fewestConflictsCount(List<Iv> in) {             // repeatedly take the interval with the fewest overlaps
        List<Iv> left = new ArrayList<>(in); int count = 0;
        while (!left.isEmpty()) {
            Iv best = null; int bestC = Integer.MAX_VALUE;
            for (Iv x : left) { int cnt = 0; for (Iv y : left) if (y != x && y.s() < x.e() && x.s() < y.e()) cnt++; if (cnt < bestC || (cnt == bestC && (x.e() < best.e() || (x.e() == best.e() && x.s() < best.s())))) { bestC = cnt; best = x; } }
            count++; final Iv b = best; left.removeIf(y -> y.s() < b.e() && b.s() < y.e());
        }
        return count;
    }
    static int bruteCount(List<Iv> in) {
        int n = in.size(), best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            List<Iv> pick = new ArrayList<>(); for (int i = 0; i < n; i++) if ((mask >> i & 1) == 1) pick.add(in.get(i));
            pick.sort(Comparator.comparingInt(Iv::s)); boolean ok = true;
            for (int i = 1; i < pick.size(); i++) if (pick.get(i).s() < pick.get(i - 1).e()) ok = false;
            if (ok) best = Math.max(best, pick.size());
        }
        return best;
    }
    static void intervalOrders() {
        System.out.println("-- one track, most trains: greedy orders against brute force, 10 000 random sets of 8 half-open slots [s, e)");
        Map<String, Comparator<Iv>> orders = new LinkedHashMap<>();
        orders.put("earliest end", Comparator.comparingInt(Iv::e).thenComparingInt(Iv::s));
        orders.put("earliest start", Comparator.comparingInt(Iv::s).thenComparingInt(Iv::e));
        orders.put("shortest first", Comparator.comparingInt((Iv x) -> x.e() - x.s()).thenComparingInt(Iv::s));
        Map<String, Integer> fails = new LinkedHashMap<>(); Map<String, List<Iv>> example = new LinkedHashMap<>();
        for (String k : orders.keySet()) fails.put(k, 0);
        fails.put("fewest overlaps", 0);
        Random rnd = new Random(91);
        for (int t = 0; t < 10_000; t++) {
            List<Iv> in = new ArrayList<>();
            for (int i = 0; i < 8; i++) { int s = rnd.nextInt(20), len = 1 + rnd.nextInt(8); in.add(new Iv(s, s + len)); }
            int best = bruteCount(in);
            for (var en : orders.entrySet()) if (greedyCount(in, en.getValue()) != best) { fails.merge(en.getKey(), 1, Integer::sum); example.putIfAbsent(en.getKey(), in); }
            if (fewestConflictsCount(in) != best) { fails.merge("fewest overlaps", 1, Integer::sum); example.putIfAbsent("fewest overlaps", in); }
        }
        for (var en : fails.entrySet()) System.out.printf("%-16s wrong on %5d of 10000%n", en.getKey(), en.getValue());
        List<Iv> a = List.of(new Iv(0, 10), new Iv(1, 2), new Iv(3, 4));
        List<Iv> b = List.of(new Iv(0, 5), new Iv(4, 6), new Iv(5, 10));
        System.out.println("[0,10) [1,2) [3,4): earliest start " + greedyCount(a, orders.get("earliest start")) + ", earliest end " + greedyCount(a, orders.get("earliest end")));
        System.out.println("[0,5) [4,6) [5,10): shortest first " + greedyCount(b, orders.get("shortest first")) + ", earliest end " + greedyCount(b, orders.get("earliest end")));
        List<Iv> eleven = List.of(new Iv(0, 4), new Iv(4, 8), new Iv(8, 12), new Iv(12, 16), new Iv(2, 6), new Iv(6, 10), new Iv(10, 14),
            new Iv(1, 5), new Iv(1, 5), new Iv(11, 15), new Iv(11, 15));
        System.out.println("11 hand-made slots: fewest overlaps " + fewestConflictsCount(eleven) + ", earliest end " + greedyCount(eleven, orders.get("earliest end")) + ", brute force " + bruteCount(eleven));
    }

    // ------------------------------------------------------------ 0/1 knapsack against fractional
    static void knapsack() {
        System.out.println("-- capacity 10; items (weight, value): (6, 30), (5, 20), (5, 20)");
        int[] w = {6, 5, 5}, v = {30, 20, 20}; int cap = 10;
        Integer[] idx = {0, 1, 2}; Arrays.sort(idx, (x, y) -> Double.compare((double) v[y] / w[y], (double) v[x] / w[x]));
        int room = cap, greedy = 0; double fractional = 0;
        for (int i : idx) { if (w[i] <= room) { room -= w[i]; greedy += v[i]; } }
        room = cap; for (int i : idx) { double take = Math.min(1.0, room / (double) w[i]); fractional += take * v[i]; room -= (int) Math.round(take * w[i]); if (room <= 0) break; }
        int[] best = new int[cap + 1];
        for (int i = 0; i < w.length; i++) for (int c = cap; c >= w[i]; c--) best[c] = Math.max(best[c], best[c - w[i]] + v[i]);
        System.out.printf("greedy by value per unit of weight, whole items: %d; DP over capacity: %d; fractional greedy: %.1f%n", greedy, best[cap], fractional);
    }

    // ------------------------------------------------------------ weighted intervals: DP with binary search
    record Job(int s, int e, int p) {}
    static long weightedDp(List<Job> in) {
        List<Job> l = new ArrayList<>(in); l.sort(Comparator.comparingInt(Job::e));
        int n = l.size(); long[] dp = new long[n + 1]; int[] ends = new int[n];
        for (int i = 0; i < n; i++) ends[i] = l.get(i).e();
        for (int i = 1; i <= n; i++) {
            Job j = l.get(i - 1);
            int lo = 0, hi = i - 1;                               // count of jobs among the first i - 1 that end by j.s
            while (lo < hi) { int mid = lo + (hi - lo) / 2; if (ends[mid] <= j.s()) lo = mid + 1; else hi = mid; }
            dp[i] = Math.max(dp[i - 1], dp[lo] + j.p());
        }
        return dp[n];
    }
    static long weightedBrute(List<Job> in) {
        int n = in.size(); long best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            List<Job> pick = new ArrayList<>(); for (int i = 0; i < n; i++) if ((mask >> i & 1) == 1) pick.add(in.get(i));
            pick.sort(Comparator.comparingInt(Job::s)); boolean ok = true; long sum = 0;
            for (int i = 0; i < pick.size(); i++) { sum += pick.get(i).p(); if (i > 0 && pick.get(i).s() < pick.get(i - 1).e()) ok = false; }
            if (ok) best = Math.max(best, sum);
        }
        return best;
    }
    static long weightedGreedyEnd(List<Job> in) {
        List<Job> l = new ArrayList<>(in); l.sort(Comparator.comparingInt(Job::e)); long sum = 0; int end = Integer.MIN_VALUE;
        for (Job j : l) if (j.s() >= end) { sum += j.p(); end = j.e(); }
        return sum;
    }
    static void weighted() {
        System.out.println("-- slots with fares: earliest-end greedy against DP (sort by end, binary search the last compatible slot)");
        List<Job> ex = List.of(new Job(0, 2, 100), new Job(1, 4, 1000), new Job(3, 5, 100));
        System.out.println("[0,2) Rs 100, [1,4) Rs 1000, [3,5) Rs 100: earliest-end greedy " + weightedGreedyEnd(ex) + ", DP " + weightedDp(ex));
        Random rnd = new Random(92); int agree = 0, greedyWrong = 0;
        for (int t = 0; t < 5000; t++) {
            List<Job> in = new ArrayList<>();
            for (int i = 0; i < 10; i++) { int s = rnd.nextInt(30), len = 1 + rnd.nextInt(10); in.add(new Job(s, s + len, 1 + rnd.nextInt(100))); }
            long b = weightedBrute(in); if (weightedDp(in) == b) agree++; if (weightedGreedyEnd(in) != b) greedyWrong++;
        }
        System.out.printf("5000 random sets of 10 slots: DP equals brute force on %d, earliest-end greedy wrong on %d%n", agree, greedyWrong);
    }

    // ------------------------------------------------------------ fewest rooms: sweep or heap, and the tie rule
    static int roomsSweep(int[][] b, boolean endFirst) {
        int n = b.length; int[][] ev = new int[2 * n][];
        for (int i = 0; i < n; i++) { ev[2 * i] = new int[]{b[i][0], +1}; ev[2 * i + 1] = new int[]{b[i][1], -1}; }
        Arrays.sort(ev, (x, y) -> x[0] != y[0] ? Integer.compare(x[0], y[0]) : endFirst ? Integer.compare(x[1], y[1]) : Integer.compare(y[1], x[1]));
        int cur = 0, best = 0; for (int[] e : ev) { cur += e[1]; best = Math.max(best, cur); }
        return best;
    }
    static int roomsHeap(int[][] b) {
        int[][] s = b.clone(); Arrays.sort(s, Comparator.comparingInt((int[] x) -> x[0]));
        PriorityQueue<Integer> ends = new PriorityQueue<>();
        for (int[] x : s) { if (!ends.isEmpty() && ends.peek() <= x[0]) ends.poll(); ends.add(x[1]); }
        return ends.size();
    }
    static void rooms() {
        System.out.println("-- fewest rooms for bookings [start, end): sweep against a min-heap of end times");
        Random rnd = new Random(93); int agree = 0;
        for (int t = 0; t < 10_000; t++) {
            int n = 1 + rnd.nextInt(10); int[][] b = new int[n][];
            for (int i = 0; i < n; i++) { int s = rnd.nextInt(20); b[i] = new int[]{s, s + 1 + rnd.nextInt(6)}; }
            int brute = 0; for (int time = 0; time <= 30; time++) { int c = 0; for (int[] x : b) if (x[0] <= time && time < x[1]) c++; brute = Math.max(brute, c); }
            if (roomsSweep(b, true) == brute && roomsHeap(b) == brute) agree++;
        }
        System.out.println("10 000 random sets: sweep (ends before starts at equal times) and heap both equal the brute-force count on " + agree);
        int[][] touch = {{900, 1000}, {1000, 1100}};
        System.out.println("bookings [900, 1000) and [1000, 1100): ends first " + roomsSweep(touch, true) + ", starts first " + roomsSweep(touch, false) + ", heap " + roomsHeap(touch));
        int n = 1_000_000; int[][] big = new int[n][]; Random r2 = new Random(94);
        for (int i = 0; i < n; i++) { int s = r2.nextInt(1_000_000_000); big[i] = new int[]{s, s + 1 + r2.nextInt(1_000_000)}; }
        long t0 = System.nanoTime(); int a = roomsSweep(big, true); long t1 = System.nanoTime(); int h = roomsHeap(big); long t2 = System.nanoTime();
        System.out.printf("one million random bookings: sweep %d, heap %d%n", a, h);
        System.out.printf("[timing] sweep %.0f ms, heap %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // ------------------------------------------------------------ spanning trees
    static int find(int[] p, int x) { while (p[x] != x) { p[x] = p[p[x]]; x = p[x]; } return x; }
    static long kruskal(int n, int[][] edges) {
        int[][] e = edges.clone(); Arrays.sort(e, Comparator.comparingInt((int[] x) -> x[2]));
        int[] p = new int[n]; for (int i = 0; i < n; i++) p[i] = i; long total = 0; int used = 0;
        for (int[] x : e) { int a = find(p, x[0]), b = find(p, x[1]); if (a != b) { p[a] = b; total += x[2]; if (++used == n - 1) break; } }
        return total;
    }
    static long primHeap(int n, int[][] edges) {
        List<List<int[]>> g = new ArrayList<>(); for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int[] x : edges) { g.get(x[0]).add(new int[]{x[1], x[2]}); g.get(x[1]).add(new int[]{x[0], x[2]}); }
        boolean[] in = new boolean[n]; PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0])); pq.add(new long[]{0, 0}); long total = 0;
        while (!pq.isEmpty()) { long[] t = pq.poll(); int u = (int) t[1]; if (in[u]) continue; in[u] = true; total += t[0]; for (int[] x : g.get(u)) if (!in[x[0]]) pq.add(new long[]{x[1], x[0]}); }
        return total;
    }
    static long primDense(int[][] w) {
        int n = w.length; long[] best = new long[n]; Arrays.fill(best, Long.MAX_VALUE); best[0] = 0; boolean[] in = new boolean[n]; long total = 0;
        for (int it = 0; it < n; it++) { int u = -1; for (int v = 0; v < n; v++) if (!in[v] && (u < 0 || best[v] < best[u])) u = v;
            in[u] = true; total += best[u]; for (int v = 0; v < n; v++) if (!in[v] && w[u][v] < best[v]) best[v] = w[u][v]; }
        return total;
    }
    static void spanningTrees() {
        System.out.println("-- minimum spanning trees");
        Random rnd = new Random(95); int agree = 0;
        for (int t = 0; t < 1000; t++) {
            int n = 2 + rnd.nextInt(12); List<int[]> e = new ArrayList<>();
            for (int i = 1; i < n; i++) e.add(new int[]{rnd.nextInt(i), i, 1 + rnd.nextInt(20)});
            for (int i = 0; i < n; i++) e.add(new int[]{rnd.nextInt(n), rnd.nextInt(n), 1 + rnd.nextInt(20)});
            int[][] arr = e.toArray(new int[0][]);
            if (kruskal(n, arr) == primHeap(n, arr)) agree++;
        }
        System.out.println("1000 random connected graphs: Kruskal and Prim give the same total weight on " + agree);
        int[][] tri = {{0, 1, 2}, {1, 2, 2}, {0, 2, 3}};
        System.out.println("triangle A-B 2, B-C 2, A-C 3: minimum spanning tree weight " + kruskal(3, tri) + "; Dijkstra's tree from A uses A-B and A-C, weight 5");

        int n = 200_000, m = 600_000; int[][] sparse = new int[m][];
        for (int i = 0; i < m; i++) { int u = i < n - 1 ? i + 1 : rnd.nextInt(n), v = i < n - 1 ? rnd.nextInt(i + 1) : rnd.nextInt(n); sparse[i] = new int[]{u, v, 1 + rnd.nextInt(1_000_000)}; }
        long t0 = System.nanoTime(); long k1 = kruskal(n, sparse); long t1 = System.nanoTime(); long p1 = primHeap(n, sparse); long t2 = System.nanoTime();
        System.out.printf("sparse: %d stations, %d links: same weight %b%n", n, m, k1 == p1);
        System.out.printf("[timing] sparse: Kruskal %.0f ms, Prim with a heap %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
        int dn = 3000; int[][] w = new int[dn][dn]; List<int[]> all = new ArrayList<>();
        for (int u = 0; u < dn; u++) for (int v = u + 1; v < dn; v++) { int x = 1 + rnd.nextInt(1_000_000); w[u][v] = w[v][u] = x; all.add(new int[]{u, v, x}); }
        int[][] allArr = all.toArray(new int[0][]);
        long t3 = System.nanoTime(); long k2 = kruskal(dn, allArr); long t4 = System.nanoTime(); long p2 = primDense(w); long t5 = System.nanoTime();
        System.out.printf("dense: %d stations, %d links: same weight %b%n", dn, allArr.length, k2 == p2);
        System.out.printf("[timing] dense: Kruskal %.0f ms (sorting %d edges), O(V^2) Prim %.0f ms%n", (t4 - t3) / 1e6, allArr.length, (t5 - t4) / 1e6);
    }
}
