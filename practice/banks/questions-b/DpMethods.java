// DpMethods.java · edit distance with its reconstruction and a brute-force check; from plain
// recursion to memoisation to a table (calls, depth, space); one-row knapsack loop directions;
// backtracking against a memo; bitmask DP against trying every order; meet in the middle.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: ch-edit-distance, ch-recursion-to-dp, ch-dp-space, ch-backtracking-to-dp,
// ch-bitmask-dp, ch-meet-in-the-middle, pr-dp-recurrence.
// Run: java --source 21 DpMethods.java
import java.util.*;

public class DpMethods {
    public static void main(String[] args) {
        editDistance();
        recursionToDp();
        oneRowKnapsack();
        backtrackingToMemo();
        bitmask();
        meetInTheMiddle();
    }

    // ------------------------------------------------------------ edit distance
    static int[][] editTable(String a, String b) {
        int m = a.length(), n = b.length(); int[][] d = new int[m + 1][n + 1];
        for (int i = 0; i <= m; i++) d[i][0] = i;
        for (int j = 0; j <= n; j++) d[0][j] = j;
        for (int i = 1; i <= m; i++) for (int j = 1; j <= n; j++)
            d[i][j] = Math.min(d[i - 1][j - 1] + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1), Math.min(d[i - 1][j], d[i][j - 1]) + 1);
        return d;
    }
    static List<String> script(String a, String b, int[][] d) {
        List<String> ops = new ArrayList<>(); int i = a.length(), j = b.length();
        while (i > 0 || j > 0) {
            if (i > 0 && j > 0 && d[i][j] == d[i - 1][j - 1] + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1)) {
                ops.add(a.charAt(i - 1) == b.charAt(j - 1) ? "keep " + a.charAt(i - 1) : "replace " + a.charAt(i - 1) + " with " + b.charAt(j - 1)); i--; j--;
            } else if (i > 0 && d[i][j] == d[i - 1][j] + 1) { ops.add("delete " + a.charAt(i - 1)); i--; }
            else { ops.add("insert " + b.charAt(j - 1)); j--; }
        }
        Collections.reverse(ops);
        return ops;
    }
    static int twoRows(String a, String b) {
        int n = b.length(); int[] prev = new int[n + 1], cur = new int[n + 1];
        for (int j = 0; j <= n; j++) prev[j] = j;
        for (int i = 1; i <= a.length(); i++) { cur[0] = i;
            for (int j = 1; j <= n; j++) cur[j] = Math.min(prev[j - 1] + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1), Math.min(prev[j], cur[j - 1]) + 1);
            int[] t = prev; prev = cur; cur = t; }
        return prev[n];
    }
    static int bfsEdits(String s, String t) {                    // brute force over strings of 'a' and 'b'
        Map<String, Integer> dist = new HashMap<>(); ArrayDeque<String> q = new ArrayDeque<>(); dist.put(s, 0); q.add(s);
        int cap = Math.max(s.length(), t.length()) + 1;
        while (!q.isEmpty()) {
            String u = q.poll(); int du = dist.get(u); if (u.equals(t)) return du;
            List<String> next = new ArrayList<>();
            for (int i = 0; i < u.length(); i++) { next.add(u.substring(0, i) + u.substring(i + 1)); for (char c : new char[]{'a', 'b'}) if (c != u.charAt(i)) next.add(u.substring(0, i) + c + u.substring(i + 1)); }
            if (u.length() < cap) for (int i = 0; i <= u.length(); i++) for (char c : new char[]{'a', 'b'}) next.add(u.substring(0, i) + c + u.substring(i));
            for (String v : next) if (!dist.containsKey(v)) { dist.put(v, du + 1); q.add(v); }
        }
        return -1;
    }
    static void editDistance() {
        System.out.println("-- edit distance");
        String a = "KANPUR", b = "KHANNA"; int[][] d = editTable(a, b);
        System.out.println(a + " -> " + b + ": distance " + d[a.length()][b.length()] + "; script " + script(a, b, d));
        StringBuilder sb = new StringBuilder("table rows (prefix of KANPUR by prefix of KHANNA):");
        for (int[] row : d) sb.append(' ').append(Arrays.toString(row));
        System.out.println(sb);
        Random rnd = new Random(101); int agree = 0;
        for (int t = 0; t < 1000; t++) {
            StringBuilder x = new StringBuilder(), y = new StringBuilder();
            for (int i = rnd.nextInt(6); i > 0; i--) x.append(rnd.nextBoolean() ? 'a' : 'b');
            for (int i = rnd.nextInt(6); i > 0; i--) y.append(rnd.nextBoolean() ? 'a' : 'b');
            int[][] dt = editTable(x.toString(), y.toString());
            if (dt[x.length()][y.length()] == bfsEdits(x.toString(), y.toString()) && twoRows(x.toString(), y.toString()) == dt[x.length()][y.length()]) agree++;
        }
        System.out.println("1000 random pairs of strings over {a, b}, length 0..5: table = breadth-first search over single edits = two rows on " + agree);
        StringBuilder big1 = new StringBuilder(), big2 = new StringBuilder();
        for (int i = 0; i < 5000; i++) { big1.append((char) ('a' + rnd.nextInt(4))); big2.append((char) ('a' + rnd.nextInt(4))); }
        long t0 = System.nanoTime(); int full = editTable(big1.toString(), big2.toString())[5000][5000]; long t1 = System.nanoTime(); int rows = twoRows(big1.toString(), big2.toString()); long t2 = System.nanoTime();
        System.out.printf("two random strings of 5000 letters: full table %d, two rows %d; full table holds %,d ints (%.0f MB), two rows %,d%n", full, rows, 5001L * 5001, 5001.0 * 5001 * 4 / 1e6, 2 * 5001);
        System.out.printf("[timing] full table %.0f ms, two rows %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // ------------------------------------------------------------ recursion -> memo -> table
    static long calls;
    static long pathsPlain(int r, int c) { calls++; if (r == 0 || c == 0) return 1; return pathsPlain(r - 1, c) + pathsPlain(r, c - 1); }
    static long pathsMemo(int r, int c, long[][] memo) { calls++; if (r == 0 || c == 0) return 1; if (memo[r][c] != 0) return memo[r][c]; return memo[r][c] = pathsMemo(r - 1, c, memo) + pathsMemo(r, c - 1, memo); }
    static final long MOD = 1_000_000_007L;
    static long waysMemo(int n, long[] memo) { if (n <= 1) return 1; if (memo[n] != 0) return memo[n]; return memo[n] = (waysMemo(n - 1, memo) + waysMemo(n - 2, memo)) % MOD; }
    static void recursionToDp() {
        System.out.println("-- grid routes from one corner of a 16 x 16 yard to the other (moves right or down)");
        calls = 0; long plain = pathsPlain(15, 15); long plainCalls = calls;
        calls = 0; long memo = pathsMemo(15, 15, new long[16][16]); long memoCalls = calls;
        long[][] t = new long[16][16]; long cells = 0;
        for (int r = 0; r < 16; r++) for (int c = 0; c < 16; c++) { t[r][c] = r == 0 || c == 0 ? 1 : t[r - 1][c] + t[r][c - 1]; cells++; }
        long[] row = new long[16]; Arrays.fill(row, 1);
        for (int r = 1; r < 16; r++) for (int c = 1; c < 16; c++) row[c] += row[c - 1];
        System.out.printf("answer %d (plain %d, memo %d, table %d, one row %d); plain recursion %,d calls, memoised %,d calls, table %d cells%n", t[15][15], plain, memo, t[15][15], row[15], plainCalls, memoCalls, cells);
        System.out.println("-- ways to cover n km in steps of 1 or 2 km, mod 10^9 + 7, n = 1 000 000");
        boolean overflow = false; try { waysMemo(1_000_000, new long[1_000_001]); } catch (StackOverflowError e) { overflow = true; }
        long a = 1, b = 1; for (int i = 2; i <= 1_000_000; i++) { long c = (a + b) % MOD; a = b; b = c; }
        System.out.println("memoised recursion: StackOverflowError " + overflow + "; loop with two variables: " + b);
    }

    // ------------------------------------------------------------ one-row knapsack: the loop direction
    static void oneRowKnapsack() {
        System.out.println("-- one row, capacity 10, a single item of weight 5 and value 20");
        int cap = 10, w = 5, v = 20; int[] down = new int[cap + 1], up = new int[cap + 1];
        for (int c = cap; c >= w; c--) down[c] = Math.max(down[c], down[c - w] + v);
        for (int c = w; c <= cap; c++) up[c] = Math.max(up[c], up[c - w] + v);
        System.out.println("capacity loop downwards (0/1, each item once): " + down[cap] + "; upwards (unbounded, item reused): " + up[cap]);
    }

    // ------------------------------------------------------------ backtracking against a memo (target sum)
    static long nodes;
    static long signsBacktrack(int[] a, int i, int sum, int target) { nodes++; if (i == a.length) return sum == target ? 1 : 0; return signsBacktrack(a, i + 1, sum + a[i], target) + signsBacktrack(a, i + 1, sum - a[i], target); }
    static long signsMemo(int[] a, int i, int sum, int target, int offset, Long[][] memo) {
        nodes++; if (i == a.length) return sum == target ? 1 : 0;
        if (memo[i][sum + offset] != null) return memo[i][sum + offset];
        return memo[i][sum + offset] = signsMemo(a, i + 1, sum + a[i], target, offset, memo) + signsMemo(a, i + 1, sum - a[i], target, offset, memo);
    }
    static void backtrackingToMemo() {
        System.out.println("-- signs for 24 fares of Rs 1..20 so the total is Rs 10: backtracking against a memo on (index, running sum)");
        Random rnd = new Random(102); int[] a = new int[24]; int total = 0; for (int i = 0; i < a.length; i++) { a[i] = 1 + rnd.nextInt(20); total += a[i]; }
        long t0 = System.nanoTime(); nodes = 0; long ways = signsBacktrack(a, 0, 0, 10); long bt = nodes; long t1 = System.nanoTime();
        nodes = 0; long ways2 = signsMemo(a, 0, 0, 10, total, new Long[a.length][2 * total + 1]); long mm = nodes; long t2 = System.nanoTime();
        System.out.printf("sum of fares %d; ways %d = %d; backtracking %,d calls, memo %,d calls (states at most 24 x %d)%n", total, ways, ways2, bt, mm, 2 * total + 1);
        System.out.printf("[timing] backtracking %.0f ms, memo %.1f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // ------------------------------------------------------------ visiting every station once: orders against subsets
    static long tspBrute(int[][] w) {
        int n = w.length; int[] perm = new int[n - 1]; for (int i = 0; i < n - 1; i++) perm[i] = i + 1;
        long best = Long.MAX_VALUE;
        do { long c = w[0][perm[0]]; for (int i = 1; i < perm.length; i++) c += w[perm[i - 1]][perm[i]]; best = Math.min(best, c); } while (nextPerm(perm));
        return best;
    }
    static boolean nextPerm(int[] p) { int i = p.length - 2; while (i >= 0 && p[i] >= p[i + 1]) i--; if (i < 0) return false; int j = p.length - 1; while (p[j] <= p[i]) j--; int t = p[i]; p[i] = p[j]; p[j] = t; for (int l = i + 1, r = p.length - 1; l < r; l++, r--) { t = p[l]; p[l] = p[r]; p[r] = t; } return true; }
    static long tspDp(int[][] w) {                                  // best[mask][v]: start at 0, visit mask, end at v
        int n = w.length; long INF = Long.MAX_VALUE / 4; long[][] best = new long[1 << n][n];
        for (long[] r : best) Arrays.fill(r, INF); best[1][0] = 0;
        for (int mask = 1; mask < (1 << n); mask++) for (int v = 0; v < n; v++) { long cur = best[mask][v]; if (cur == INF) continue;
            for (int u = 0; u < n; u++) if ((mask >> u & 1) == 0) best[mask | 1 << u][u] = Math.min(best[mask | 1 << u][u], cur + w[v][u]); }
        long ans = INF; for (int v = 0; v < n; v++) ans = Math.min(ans, best[(1 << n) - 1][v]);
        return ans;
    }
    static void bitmask() {
        System.out.println("-- inspection run from station 0 visiting every station once (any end), random distances");
        Random rnd = new Random(103);
        for (int n : new int[]{11, 16}) {
            int[][] w = new int[n][n]; for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) w[i][j] = i == j ? 0 : 1 + rnd.nextInt(100);
            long t0 = System.nanoTime(); long dp = tspDp(w); long t1 = System.nanoTime();
            String brute = "skipped"; long t2 = t1, t3 = t1;
            if (n <= 11) { t2 = System.nanoTime(); brute = String.valueOf(tspBrute(w)); t3 = System.nanoTime(); }
            long orders = 1; for (int i = 2; i < n; i++) orders *= i;
            System.out.printf("n = %d: bitmask DP %d, every order %s; orders to try %,d, DP states %,d%n", n, dp, brute, orders, (1L << n) * n);
            System.out.printf("[timing] n = %d: bitmask DP %.1f ms%s%n", n, (t1 - t0) / 1e6, n <= 11 ? String.format(", every order %.0f ms", (t3 - t2) / 1e6) : "");
        }
    }

    // ------------------------------------------------------------ meet in the middle: subset sum closest to a target
    static long[] sums(long[] a, int from, int to) {
        int k = to - from; long[] s = new long[1 << k];
        for (int mask = 1; mask < (1 << k); mask++) { int low = Integer.numberOfTrailingZeros(mask); s[mask] = s[mask & (mask - 1)] + a[from + low]; }
        return s;
    }
    static long closestMitm(long[] a, long target) {
        int h = a.length / 2; long[] left = sums(a, 0, h), right = sums(a, h, a.length); Arrays.sort(right);
        long best = Long.MAX_VALUE;
        for (long x : left) { long want = target - x; int i = Arrays.binarySearch(right, want); if (i >= 0) return 0; i = -i - 1;
            if (i < right.length) best = Math.min(best, Math.abs(x + right[i] - target)); if (i > 0) best = Math.min(best, Math.abs(x + right[i - 1] - target)); }
        return best;
    }
    static long closestBrute(long[] a, long target) { long[] all = sums(a, 0, a.length); long best = Long.MAX_VALUE; for (long s : all) best = Math.min(best, Math.abs(s - target)); return best; }
    static void meetInTheMiddle() {
        System.out.println("-- subset of consignment weights closest to a target, weights up to 10^12");
        Random rnd = new Random(104);
        long[] a24 = new long[24]; long sum24 = 0; for (int i = 0; i < 24; i++) { a24[i] = 1 + (long) (rnd.nextDouble() * 1e12); sum24 += a24[i]; }
        long tgt24 = sum24 / 3;
        System.out.println("n = 24: meet in the middle " + closestMitm(a24, tgt24) + ", all 2^24 subsets " + closestBrute(a24, tgt24));
        long[] a40 = new long[40]; long sum40 = 0; for (int i = 0; i < 40; i++) { a40[i] = 1 + (long) (rnd.nextDouble() * 1e12); sum40 += a40[i]; }
        long t0 = System.nanoTime(); long r = closestMitm(a40, sum40 / 3); long t1 = System.nanoTime();
        System.out.printf("n = 40: meet in the middle closest difference %d using 2 x 2^20 = %,d half-sums instead of 2^40 = %,d subsets%n", r, 2L << 20, 1L << 40);
        System.out.printf("[timing] n = 40 meet in the middle %.0f ms%n", (t1 - t0) / 1e6);
    }
}
