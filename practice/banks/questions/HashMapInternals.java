// HashMapInternals.java · what a real JDK 21 HashMap does: the lazy table, the resize points,
// presizing, hash spreading, the treeify timeline of a colliding bucket, the cost of a lookup in a
// tree bin with and without Comparable keys, colliding String keys, and clear().
// Questions: int-hashmap-get, int-hash-spreading, int-hashmap-resize, int-hash-flooding,
// int-hashmap-iteration.
// Run: java --add-opens java.base/java.util=ALL-UNNAMED --source 21 HashMapInternals.java
// Lines starting with [timing] vary from run to run.
import java.lang.reflect.Field;
import java.util.*;

public class HashMapInternals {
    static Field TABLE;

    static Object[] table(HashMap<?, ?> m) throws Exception { return (Object[]) TABLE.get(m); }
    static int tableLength(HashMap<?, ?> m) throws Exception { Object[] t = table(m); return t == null ? 0 : t.length; }
    static String bin(HashMap<?, ?> m, Object key) throws Exception {
        Object[] t = table(m);
        int h = key.hashCode(); h ^= h >>> 16;
        Object b = t[(t.length - 1) & h];
        return b == null ? "empty" : b.getClass().getSimpleName();
    }
    static int usedBuckets(HashMap<?, ?> m) throws Exception {
        int used = 0;
        for (Object b : table(m)) if (b != null) used++;
        return used;
    }

    // Keys whose hashCode is always 42, counting what a lookup costs.
    static long equalsCalls, compareCalls;
    static final class Plain {
        final int id;
        Plain(int id) { this.id = id; }
        @Override public int hashCode() { return 42; }
        @Override public boolean equals(Object o) { equalsCalls++; return o instanceof Plain p && p.id == id; }
    }
    static final class Ordered implements Comparable<Ordered> {
        final int id;
        Ordered(int id) { this.id = id; }
        @Override public int hashCode() { return 42; }
        @Override public boolean equals(Object o) { equalsCalls++; return o instanceof Ordered p && p.id == id; }
        @Override public int compareTo(Ordered o) { compareCalls++; return Integer.compare(id, o.id); }
    }

    record Cell(int r, int c) {}

    public static void main(String[] args) throws Exception {
        TABLE = HashMap.class.getDeclaredField("table");
        TABLE.setAccessible(true);

        // 1. The table is created lazily with 16 buckets and doubles when size passes 0.75 of it.
        HashMap<Integer, Integer> m = new HashMap<>();
        System.out.println("new HashMap<>(): table length " + tableLength(m) + " before the first put");
        StringBuilder changes = new StringBuilder();
        int last = -1;
        for (int k = 1; k <= 1000; k++) {
            m.put(k, k);
            int len = tableLength(m);
            if (len != last) { changes.append(changes.length() == 0 ? "" : ", ").append("put #").append(k).append(" -> ").append(len); last = len; }
        }
        System.out.println("table length after: " + changes);

        // 2. Presizing: new HashMap<>(100) is a capacity; HashMap.newHashMap(100) is a number of entries.
        HashMap<Integer, Integer> cap = new HashMap<>(100), sized = HashMap.newHashMap(100);
        StringBuilder c1 = new StringBuilder(), c2 = new StringBuilder();
        int l1 = -1, l2 = -1;
        for (int k = 1; k <= 200; k++) {
            cap.put(k, k); sized.put(k, k);
            if (tableLength(cap) != l1) { l1 = tableLength(cap); c1.append(" put #").append(k).append(" -> ").append(l1); }
            if (tableLength(sized) != l2) { l2 = tableLength(sized); c2.append(" put #").append(k).append(" -> ").append(l2); }
        }
        System.out.println("new HashMap<>(100):    " + c1.toString().trim());
        System.out.println("HashMap.newHashMap(100):" + c2);

        // 3. Spreading: keys that differ only above bit 16 still land in different buckets.
        HashMap<Integer, Integer> spread = new HashMap<>();
        Set<Integer> withoutSpreading = new HashSet<>();
        for (int i = 0; i < 12; i++) { int key = i << 16; spread.put(key, i); withoutSpreading.add(key & 15); }
        System.out.println("12 keys i << 16 in 16 buckets: " + usedBuckets(spread) + " buckets used; with (n - 1) & hashCode alone: " + withoutSpreading.size());

        // 4. A bucket of colliding keys in a default map: two resizes first, then a tree.
        HashMap<Ordered, Integer> col = new HashMap<>();
        StringBuilder tl = new StringBuilder();
        for (int i = 1; i <= 11; i++) {
            col.put(new Ordered(i), i);
            tl.append(i == 1 ? "" : ", ").append(i).append(":").append(tableLength(col)).append(bin(col, new Ordered(0)).equals("TreeNode") ? "T" : "");
        }
        System.out.println("colliding keys (key count:table length, T = tree bin): " + tl);

        // 5. One bucket of 10 000 colliding keys: what a successful get costs.
        int n = 10_000;
        HashMap<Ordered, Integer> ord = new HashMap<>();
        HashMap<Plain, Integer> pla = new HashMap<>();
        for (int i = 0; i < n; i++) { ord.put(new Ordered(i), i); pla.put(new Plain(i), i); }
        equalsCalls = compareCalls = 0;
        for (int i = 0; i < n; i++) if (ord.get(new Ordered(i)) != i) throw new AssertionError();
        System.out.printf("Comparable keys, one tree bin of %d: %.1f compareTo and %.1f equals calls per get%n", n, compareCalls / (double) n, equalsCalls / (double) n);
        equalsCalls = 0;
        for (int i = 0; i < n; i++) if (pla.get(new Plain(i)) != i) throw new AssertionError();
        double perGet = equalsCalls / (double) n;
        System.out.println("non-Comparable keys, one tree bin of " + n + ": more than " + n / 4 + " equals calls per get: " + (perGet > n / 4));
        System.out.printf("[timing] non-Comparable keys: %.0f equals calls per get in this run%n", perGet);

        // 6. Colliding String keys: "Aa" and "BB" have the same hash code, so do all their concatenations.
        List<String> words = new ArrayList<>(List.of(""));
        for (int round = 0; round < 10; round++) {
            List<String> next = new ArrayList<>();
            for (String w : words) { next.add(w + "Aa"); next.add(w + "BB"); }
            words = next;
        }
        HashMap<String, Integer> strs = new HashMap<>();
        Set<Integer> codes = new HashSet<>();
        for (String w : words) { strs.put(w, w.length()); codes.add(w.hashCode()); }
        boolean allFound = words.stream().allMatch(strs::containsKey);
        System.out.println("\"Aa\".hashCode() = " + "Aa".hashCode() + ", \"BB\".hashCode() = " + "BB".hashCode()
            + "; " + words.size() + " strings of length 20, " + codes.size() + " distinct hash code, bin " + bin(strs, words.get(0)) + ", all found: " + allFound);

        // 7. remove() never shrinks the table.
        HashMap<Integer, Integer> shrink = new HashMap<>();
        for (int i = 0; i < 100_000; i++) shrink.put(i, i);
        int full = tableLength(shrink);
        for (int i = 0; i < 100_000; i++) shrink.remove(i);
        System.out.println("100 000 keys put, then all removed: table length " + full + " -> " + tableLength(shrink) + ", size " + shrink.size());

        // 8. A record key for grid cells: 31 * r + c gives few distinct hashes, so most bins are trees.
        HashMap<Cell, Boolean> cells = new HashMap<>();
        for (int r = 0; r < 1000; r++) for (int c = 0; c < 1000; c++) cells.put(new Cell(r, c), true);
        int trees = 0, used = 0;
        for (Object b : table(cells)) { if (b == null) continue; used++; if (b.getClass().getSimpleName().equals("TreeNode")) trees++; }
        System.out.println("10^6 record Cell keys: " + used + " non-empty buckets of " + tableLength(cells) + ", " + trees + " of them tree bins");

        // 9. clear() empties the buckets but keeps the table.
        HashMap<Integer, Integer> big = new HashMap<>();
        for (int i = 0; i < 1_000_000; i++) big.put(i, i);
        int before = tableLength(big);
        big.clear();
        System.out.println("1 000 000 keys: table length " + before + "; after clear(): size " + big.size() + ", table length " + tableLength(big));
        big.put(7, 7);
        HashMap<Integer, Integer> fresh = new HashMap<>();
        fresh.put(7, 7);
        int seen = 0;
        for (int warm = 0; warm < 20; warm++) { for (var e : big.entrySet()) seen++; for (var e : fresh.entrySet()) seen++; }
        long t0 = System.nanoTime();
        for (int round = 0; round < 100; round++) for (var e : big.entrySet()) seen++;
        long t1 = System.nanoTime();
        for (int round = 0; round < 100; round++) for (var e : fresh.entrySet()) seen++;
        long t2 = System.nanoTime();
        System.out.printf("[timing] one entry, 100 iterations: %.1f ms with the old 2^21-bucket table, %.3f ms with a new map (%d entries seen)%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6, seen);
    }
}
