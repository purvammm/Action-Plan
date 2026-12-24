// CollectionMemory.java · bytes allocated per element by the structures the questions compare,
// measured with the thread's allocation counter (HotSpot, 64-bit, compressed references, which is
// the default for heaps under 32 GB). Keys and values are boxed before measuring unless a line says
// otherwise, so each figure is the structure's own cost.
// Questions: int-hashset, int-linkedhashmap, int-linkedlist-memory, int-boxing-cost,
// int-2d-arrays, int-visited-sets, int-treemap.
// Run: java --source 21 CollectionMemory.java
import java.lang.management.ManagementFactory;
import java.util.*;

public class CollectionMemory {
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static final int N = 1_000_000;
    static Object keep;                                   // keeps each structure reachable while measuring

    static final class OneInt { int a; }
    static final class TwoInts { int a, b; }
    static long allocated() { return MX.getCurrentThreadAllocatedBytes(); }
    static void line(String what, long bytes, int count) {
        System.out.printf("%-46s %6.1f MB  %5.1f bytes each%n", what, bytes / 1e6, bytes / (double) count);
    }
    interface Build { Object run(); }
    static long measure(Build b) { long a = allocated(); keep = b.run(); return allocated() - a; }

    public static void main(String[] args) {
        Integer[] boxed = new Integer[N];
        for (int i = 0; i < N; i++) boxed[i] = 1000 + i;      // outside the Integer cache, so real objects
        Long[] boxedLong = new Long[N];
        for (int i = 0; i < N; i++) boxedLong[i] = 1000L + i;
        for (int warm = 0; warm < 3; warm++) { measure(() -> new ArrayList<>(List.of(1, 2))); measure(() -> new HashMap<>(Map.of(1, 2))); }

        System.out.println("-- one million elements");
        line("int[]", measure(() -> new int[N]), N);
        line("Integer objects (Integer.valueOf above 127)", measure(() -> { Integer[] a = new Integer[N]; for (int i = 0; i < N; i++) a[i] = 1000 + i; return a; }) - 4L * N, N);
        line("ArrayList<Integer>, presized (refs only)", measure(() -> { var l = new ArrayList<Integer>(N); for (Integer x : boxed) l.add(x); return l; }), N);
        line("ArrayList<Integer>, grown from empty", measure(() -> { var l = new ArrayList<Integer>(); for (Integer x : boxed) l.add(x); return l; }), N);
        line("ArrayDeque<Integer>, grown from empty", measure(() -> { var d = new ArrayDeque<Integer>(); for (Integer x : boxed) d.addLast(x); return d; }), N);
        line("LinkedList<Integer>", measure(() -> { var l = new LinkedList<Integer>(); for (Integer x : boxed) l.add(x); return l; }), N);
        line("PriorityQueue<Integer>, grown from empty", measure(() -> { var q = new PriorityQueue<Integer>(); for (Integer x : boxed) q.offer(x); return q; }), N);
        line("HashMap<Integer, Integer>, newHashMap(n)", measure(() -> { HashMap<Integer, Integer> m = HashMap.newHashMap(N); for (Integer x : boxed) m.put(x, x); return m; }), N);
        line("HashMap<Integer, Integer>, grown from empty", measure(() -> { var m = new HashMap<Integer, Integer>(); for (Integer x : boxed) m.put(x, x); return m; }), N);
        line("HashSet<Integer>, grown from empty", measure(() -> { var s = new HashSet<Integer>(); for (Integer x : boxed) s.add(x); return s; }), N);
        line("LinkedHashMap<Integer, Integer>, grown", measure(() -> { var m = new LinkedHashMap<Integer, Integer>(); for (Integer x : boxed) m.put(x, x); return m; }), N);
        line("TreeMap<Integer, Integer>", measure(() -> { var m = new TreeMap<Integer, Integer>(); for (Integer x : boxed) m.put(x, x); return m; }), N);
        line("HashMap<Integer, Integer> with boxing (put(i, i))", measure(() -> { var m = new HashMap<Integer, Integer>(); for (int i = 0; i < N; i++) m.put(1000 + i, 1000 + i); return m; }), N);

        System.out.println("-- one entry node each (the bucket table allocated before measuring)");
        HashMap<Integer, Integer> hm = HashMap.newHashMap(N); hm.put(-1, -1);
        line("HashMap.Node", measure(() -> { for (Integer x : boxed) hm.put(x, x); return hm; }), N);
        LinkedHashMap<Integer, Integer> lm = LinkedHashMap.newLinkedHashMap(N); lm.put(-1, -1);
        line("LinkedHashMap.Entry", measure(() -> { for (Integer x : boxed) lm.put(x, x); return lm; }), N);
        HashSet<Integer> hs = HashSet.newHashSet(N); hs.add(-1);
        line("HashSet element (a HashMap.Node)", measure(() -> { for (Integer x : boxed) hs.add(x); return hs; }), N);

        System.out.println("-- object sizes");
        line("new Object()", measure(() -> { Object[] a = new Object[N]; for (int i = 0; i < N; i++) a[i] = new Object(); return a; }) - 4L * N - 16, N);
        line("class with one int field", measure(() -> { Object[] a = new Object[N]; for (int i = 0; i < N; i++) a[i] = new OneInt(); return a; }) - 4L * N - 16, N);
        line("class with two int fields", measure(() -> { Object[] a = new Object[N]; for (int i = 0; i < N; i++) a[i] = new TwoInts(); return a; }) - 4L * N - 16, N);
        line("Long objects (Long.valueOf above 127)", measure(() -> { Long[] a = new Long[N]; for (int i = 0; i < N; i++) a[i] = 1000L + i; return a; }) - 4L * N - 16, N);
        line("int[0]", measure(() -> { Object[] a = new Object[N]; for (int i = 0; i < N; i++) a[i] = new int[0]; return a; }) - 4L * N - 16, N);

        System.out.println("-- one million (r, c) pairs");
        line("new int[1_000_000][2]", measure(() -> new int[N][2]), N);
        line("new int[2][1_000_000]", measure(() -> new int[2][N]), N);
        line("long[] with r << 32 | c packed", measure(() -> new long[N]), N);

        System.out.println("-- visited set for a 1000 x 1000 grid, every cell marked");
        line("boolean[1_000_000]", measure(() -> { boolean[] v = new boolean[N]; for (int i = 0; i < N; i++) v[i] = true; return v; }), N);
        line("boolean[1000][1000]", measure(() -> { boolean[][] v = new boolean[1000][1000]; for (boolean[] row : v) Arrays.fill(row, true); return v; }), N);
        line("BitSet(1_000_000)", measure(() -> { BitSet v = new BitSet(N); v.set(0, N); return v; }), N);
        line("HashSet<Integer> of r * 1000 + c (with boxing)", measure(() -> { var v = new HashSet<Integer>(); for (int i = 0; i < N; i++) v.add(i); return v; }), N);
        line("HashSet<Long> of r << 32 | c (with boxing)", measure(() -> { var v = new HashSet<Long>(); for (int r = 0; r < 1000; r++) for (int c = 0; c < 1000; c++) v.add((long) r << 32 | c); return v; }), N);
        line("HashSet<String> of r + \",\" + c", measure(() -> { var v = new HashSet<String>(); for (int r = 0; r < 1000; r++) for (int c = 0; c < 1000; c++) v.add(r + "," + c); return v; }), N);
        if (keep == null || boxedLong.length != N) System.out.println("unreachable");

        int side = 4000;
        int[][] g = new int[side][side];
        for (int[] row : g) Arrays.fill(row, 1);
        long best1 = Long.MAX_VALUE, best2 = Long.MAX_VALUE, total = 0;
        for (int round = 0; round < 5; round++) {
            long t0 = System.nanoTime();
            for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) total += g[r][c];
            long t1 = System.nanoTime();
            for (int c = 0; c < side; c++) for (int r = 0; r < side; r++) total += g[r][c];
            long t2 = System.nanoTime();
            best1 = Math.min(best1, t1 - t0); best2 = Math.min(best2, t2 - t1);
        }
        System.out.printf("[timing] summing int[4000][4000], best of 5: row by row %.0f ms, column by column %.0f ms (total %d)%n", best1 / 1e6, best2 / 1e6, total);
    }
}
