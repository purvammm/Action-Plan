// TriesAndRanges.java · tries with array children and with HashMap children (memory measured with
// the thread's allocation counter, prefix counts and deletion checked against a sorted set), and the
// range structures: a Fenwick tree, a recursive segment tree in 4n slots, an iterative one in 2n,
// lazy propagation and a sparse table, all checked against brute force, with the work per
// operation counted.
// Questions: int-trie-memory, int-trie-operations, int-fenwick, int-segment-tree, int-sparse-table.
// Run: java --source 21 TriesAndRanges.java
import java.lang.management.ManagementFactory;
import java.util.*;

public class TriesAndRanges {
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();

    static final class ArrayTrie {
        static final class Node { Node[] next = new Node[26]; int pass, end; }
        final Node root = new Node(); int nodes = 1;
        void insert(String w) { Node c = root; c.pass++; for (int i = 0; i < w.length(); i++) { int k = w.charAt(i) - 'a'; if (c.next[k] == null) { c.next[k] = new Node(); nodes++; } c = c.next[k]; c.pass++; } c.end++; }
        Node walk(String p) { Node c = root; for (int i = 0; i < p.length() && c != null; i++) c = c.next[p.charAt(i) - 'a']; return c; }
        int countPrefix(String p) { Node c = walk(p); return c == null ? 0 : c.pass; }
        boolean contains(String w) { Node c = walk(w); return c != null && c.end > 0; }
        boolean delete(String w) {                    // decrement counts; unlink the first node whose count drops to zero
            if (!contains(w)) return false;
            Node c = root; c.pass--;
            for (int i = 0; i < w.length(); i++) { int k = w.charAt(i) - 'a'; Node nx = c.next[k]; if (--nx.pass == 0) { c.next[k] = null; return true; } c = nx; }
            c.end--;
            return true;
        }
    }
    static final class MapTrie {
        static final class Node { Map<Character, Node> next = new HashMap<>(); boolean end; }
        final Node root = new Node(); int nodes = 1;
        void insert(String w) { Node c = root; for (int i = 0; i < w.length(); i++) { char ch = w.charAt(i); Node nx = c.next.get(ch); if (nx == null) { nx = new Node(); c.next.put(ch, nx); nodes++; } c = nx; } c.end = true; }
    }

    static final class Fenwick {
        final long[] t; long loops;
        Fenwick(int n) { t = new long[n + 1]; }
        void add(int i, long d) { for (i++; i < t.length; i += i & -i) { t[i] += d; loops++; } }
        long prefix(int i) { long s = 0; for (i++; i > 0; i -= i & -i) { s += t[i]; loops++; } return s; }   // sum of [0, i]
    }
    static final class SegTree {                       // recursive, range sum with lazy range add
        final long[] sum, lazy; final int n; long visits;
        SegTree(int n) { this.n = n; sum = new long[4 * n]; lazy = new long[4 * n]; }
        void apply(int x, int l, int r, long d) { sum[x] += d * (r - l + 1); lazy[x] += d; }
        void push(int x, int l, int r) { if (lazy[x] != 0) { int m = (l + r) >>> 1; apply(2 * x, l, m, lazy[x]); apply(2 * x + 1, m + 1, r, lazy[x]); lazy[x] = 0; } }
        void add(int x, int l, int r, int ql, int qr, long d) {
            visits++;
            if (qr < l || r < ql) return;
            if (ql <= l && r <= qr) { apply(x, l, r, d); return; }
            push(x, l, r);
            int m = (l + r) >>> 1;
            add(2 * x, l, m, ql, qr, d); add(2 * x + 1, m + 1, r, ql, qr, d);
            sum[x] = sum[2 * x] + sum[2 * x + 1];
        }
        long query(int x, int l, int r, int ql, int qr) {
            visits++;
            if (qr < l || r < ql) return 0;
            if (ql <= l && r <= qr) return sum[x];
            push(x, l, r);
            int m = (l + r) >>> 1;
            return query(2 * x, l, m, ql, qr) + query(2 * x + 1, m + 1, r, ql, qr);
        }
        int maxIndexUsed() { int best = 0; for (int x = 1; x < sum.length; x++) if (used(x)) best = x; return best; }
        boolean used(int x) { return mark != null && mark[x]; }
        boolean[] mark;
        void markShape(int x, int l, int r) { if (mark == null) mark = new boolean[4 * n]; mark[x] = true; if (l == r) return; int m = (l + r) >>> 1; markShape(2 * x, l, m); markShape(2 * x + 1, m + 1, r); }
    }
    static final class IterSeg {                       // bottom-up, point assign and range minimum, 2n slots
        final int n; final int[] t;
        IterSeg(int[] a) { n = a.length; t = new int[2 * n]; System.arraycopy(a, 0, t, n, n); for (int i = n - 1; i > 0; i--) t[i] = Math.min(t[2 * i], t[2 * i + 1]); }
        void set(int i, int v) { for (t[i += n] = v; i > 1; i >>= 1) t[i >> 1] = Math.min(t[i], t[i ^ 1]); }
        int min(int l, int r) { int res = Integer.MAX_VALUE; for (l += n, r += n + 1; l < r; l >>= 1, r >>= 1) { if ((l & 1) == 1) res = Math.min(res, t[l++]); if ((r & 1) == 1) res = Math.min(res, t[--r]); } return res; }   // [l, r]
    }

    public static void main(String[] args) {
        // ---- tries: 20 000 random lowercase "station codes" of length 3 to 10
        Random rnd = new Random(2026);
        List<String> words = new ArrayList<>();
        for (int i = 0; i < 20_000; i++) { int len = 3 + rnd.nextInt(8); StringBuilder sb = new StringBuilder(); for (int j = 0; j < len; j++) sb.append((char) ('a' + rnd.nextInt(26))); words.add(sb.toString()); }
        long a0 = MX.getCurrentThreadAllocatedBytes();
        ArrayTrie at = new ArrayTrie();
        for (String w : words) at.insert(w);
        long a1 = MX.getCurrentThreadAllocatedBytes();
        MapTrie mt = new MapTrie();
        for (String w : words) mt.insert(w);
        long a2 = MX.getCurrentThreadAllocatedBytes();
        long chars = words.stream().mapToLong(String::length).sum();
        System.out.printf("trie of %d words (%d letters): %d nodes; Node[26] children %.1f MB (%.0f bytes per node), HashMap children %.1f MB (%.0f bytes per node)%n",
            words.size(), chars, at.nodes, (a1 - a0) / 1e6, (a1 - a0) / (double) at.nodes, (a2 - a1) / 1e6, (a2 - a1) / (double) mt.nodes);

        long e0 = MX.getCurrentThreadAllocatedBytes();
        @SuppressWarnings("unchecked") HashMap<Character, Object>[] maps = new HashMap[100_000];
        for (int i = 0; i < maps.length; i++) maps[i] = new HashMap<>();
        long e1 = MX.getCurrentThreadAllocatedBytes();
        for (HashMap<Character, Object> mm : maps) mm.put('a', mm);
        long e2 = MX.getCurrentThreadAllocatedBytes();
        System.out.printf("an empty HashMap: %.0f bytes; its first put adds %.0f bytes (a 16-slot table and one node; 'a' is a cached Character)%n",
            (e1 - e0 - 16 - 4.0 * maps.length) / maps.length, (e2 - e1) / (double) maps.length);
        TreeMap<String, Integer> ref = new TreeMap<>();
        for (String w : words) ref.merge(w, 1, Integer::sum);
        boolean prefixOk = true;
        for (int q = 0; q < 2000; q++) {
            String p = words.get(rnd.nextInt(words.size())).substring(0, 1 + rnd.nextInt(3));
            int want = 0;
            for (var e : ref.subMap(p, true, p + Character.MAX_VALUE, false).entrySet()) want += e.getValue();
            if (at.countPrefix(p) != want) prefixOk = false;
        }
        int deleted = 0;
        for (int i = 0; i < 5000; i++) { String w = words.get(i); boolean had = ref.containsKey(w); if (at.delete(w) != had) prefixOk = false; if (had) { deleted++; if (ref.merge(w, -1, Integer::sum) == 0) ref.remove(w); } }
        for (int q = 0; q < 2000; q++) {
            String p = words.get(rnd.nextInt(words.size())).substring(0, 1 + rnd.nextInt(3));
            int want = 0;
            for (var e : ref.subMap(p, true, p + Character.MAX_VALUE, false).entrySet()) want += e.getValue();
            if (at.countPrefix(p) != want) prefixOk = false;
        }
        System.out.println("prefix counts before and after " + deleted + " deletions agree with a sorted map: " + prefixOk);

        // ---- Fenwick and the lazy segment tree against brute force
        int n = 100_000;
        long[] brute = new long[n];
        Fenwick fw = new Fenwick(n);
        SegTree st = new SegTree(n);
        Random r = new Random(77);
        boolean rangeOk = true;
        long maxFenwickLoops = 0, maxSegVisits = 0;
        for (int op = 0; op < 20_000; op++) {
            int i = r.nextInt(n), j = r.nextInt(n), l = Math.min(i, j), h = Math.max(i, j);
            long d = r.nextInt(2001) - 1000;
            if (op % 2 == 0) {
                brute[i] += d;
                fw.loops = 0; fw.add(i, d); maxFenwickLoops = Math.max(maxFenwickLoops, fw.loops);
                st.add(1, 0, n - 1, i, i, d);
            } else if (op % 4 == 1) {
                long want = 0; for (int k = l; k <= h; k++) want += brute[k];
                fw.loops = 0; long got = fw.prefix(h) - (l > 0 ? fw.prefix(l - 1) : 0); maxFenwickLoops = Math.max(maxFenwickLoops, fw.loops / 2);
                st.visits = 0; long got2 = st.query(1, 0, n - 1, l, h); maxSegVisits = Math.max(maxSegVisits, st.visits);
                if (got != want || got2 != want) rangeOk = false;
            } else {
                for (int k = l; k <= h; k++) brute[k] += d;     // range add: segment tree only; the Fenwick gets the same as point adds
                st.visits = 0; st.add(1, 0, n - 1, l, h, d); maxSegVisits = Math.max(maxSegVisits, st.visits);
                for (int k = l; k <= h; k++) fw.add(k, d);
            }
        }
        System.out.println("n = " + n + ", 20 000 mixed operations: Fenwick and lazy segment tree agree with brute force: " + rangeOk
            + "; most Fenwick loop steps for one prefix or update: " + maxFenwickLoops + " (floor(log2 n) + 1 = " + (31 - Integer.numberOfLeadingZeros(n) + 1) + ")"
            + "; most segment-tree nodes visited by one operation: " + maxSegVisits);
        SegTree shape = new SegTree(n);
        shape.markShape(1, 0, n - 1);
        System.out.println("recursive segment tree on n = " + n + ": largest node index used " + shape.maxIndexUsed() + " (4n = " + 4 * n + ", 2n = " + 2 * n + ")");

        // ---- iterative segment tree (2n slots) and a sparse table, range minimum
        int[] a = new int[n];
        for (int k = 0; k < n; k++) a[k] = r.nextInt(1_000_000);
        IterSeg it = new IterSeg(a);
        int levels = 32 - Integer.numberOfLeadingZeros(n);
        int[][] sp = new int[levels][];
        sp[0] = a.clone();
        for (int k = 1; k < levels; k++) { sp[k] = new int[n - (1 << k) + 1]; for (int x = 0; x + (1 << k) <= n; x++) sp[k][x] = Math.min(sp[k - 1][x], sp[k - 1][x + (1 << (k - 1))]); }
        boolean minOk = true;
        for (int q = 0; q < 2000; q++) {
            int i = r.nextInt(n), j = r.nextInt(n), l = Math.min(i, j), h = Math.max(i, j);
            int want = Integer.MAX_VALUE; for (int k = l; k <= h; k++) want = Math.min(want, a[k]);
            int k = 31 - Integer.numberOfLeadingZeros(h - l + 1);
            int sparse = Math.min(sp[k][l], sp[k][h - (1 << k) + 1]);
            if (it.min(l, h) != want || sparse != want) minOk = false;
        }
        long cells = 0; for (int[] row : sp) cells += row.length;
        System.out.println("range minimum, 2000 queries: iterative segment tree (2n = " + 2 * n + " ints) and sparse table (" + levels + " levels, " + cells + " ints) agree with brute force: " + minOk);
        it.set(5, -1);
        System.out.println("after set(5, -1): min over [0, 9] is " + it.min(0, 9));
    }
}
