// InternalsCheck.java · checks the JDK-internals facts that the Versions & sources page and
// research/RESEARCH-NOTES.md record (A12 item 7 of the course brief): HashMap hash spreading, load
// factor and treeify thresholds, ArrayList, ArrayDeque and PriorityQueue growth, the Integer cache,
// TimSort's comparisons on sorted input, and the heapsort fallback of the primitive sort (JDK-8226297).
// Part 1 watches a running JDK through reflection; part 2 looks for the same rules in the JDK's own
// source (lib/src.zip inside java.home). Every line prints "ok" or "FAIL".
// Run with JDK 21 (reflection into java.util needs the --add-opens option):
//   java --add-opens java.base/java.util=ALL-UNNAMED --source 21 InternalsCheck.java
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.zip.ZipFile;

public class InternalsCheck {
    static int passed = 0, total = 0;

    static void check(String fact, Object expected, Object actual) {
        total++;
        boolean ok = Objects.equals(expected, actual);
        if (ok) passed++;
        System.out.println((ok ? "ok    " : "FAIL  ") + fact + (ok ? "" : "  (expected " + expected + ", got " + actual + ")"));
    }

    static Object field(Object o, String name) throws ReflectiveOperationException {
        Class<?> c = o.getClass();
        while (c != null) {
            try { Field f = c.getDeclaredField(name); f.setAccessible(true); return f.get(o); }
            catch (NoSuchFieldException e) { c = c.getSuperclass(); }
        }
        throw new NoSuchFieldException(name);
    }

    static int length(Object o, String arrayField) throws ReflectiveOperationException {
        Object[] a = (Object[]) field(o, arrayField);
        return a == null ? -1 : a.length;
    }

    /** A key with a chosen hash code; Comparable so that a tree bin can order equal hashes. */
    static final class Key implements Comparable<Key> {
        final int id, hash;
        Key(int id, int hash) { this.id = id; this.hash = hash; }
        @Override public int hashCode() { return hash; }
        @Override public boolean equals(Object o) { return o instanceof Key k && k.id == id; }
        @Override public int compareTo(Key o) { return Integer.compare(id, o.id); }
    }

    static String binKind(HashMap<?, ?> map, int index) throws ReflectiveOperationException {
        Object[] tab = (Object[]) field(map, "table");
        Object bin = tab[index];
        return bin == null ? "empty" : bin.getClass().getSimpleName();   // Node or TreeNode
    }

    public static void main(String[] args) throws Exception {
        System.out.println("JDK " + System.getProperty("java.version") + " (" + System.getProperty("java.vendor") + ")");
        System.out.println("-- part 1: behaviour of the running JDK");

        // HashMap: lazy table, 16 buckets, resize when size exceeds 0.75 * capacity.
        HashMap<Integer, Integer> m = new HashMap<>();
        check("HashMap: new HashMap<>() allocates no table until the first put", -1, length(m, "table"));
        m.put(0, 0);
        check("HashMap: the first put allocates 16 buckets", 16, length(m, "table"));
        check("HashMap: threshold of a default map is (int) (16 * 0.75) = 12", 12, field(m, "threshold"));
        for (int i = 1; i < 12; i++) m.put(i, i);
        check("HashMap: still 16 buckets with 12 entries", 16, length(m, "table"));
        m.put(12, 12);
        check("HashMap: the 13th entry doubles the table to 32", 32, length(m, "table"));

        // Hash spreading: index = (n - 1) & (h ^ (h >>> 16)).
        HashMap<Key, Integer> spread = new HashMap<>();
        spread.put(new Key(1, 0x10000), 1);
        check("HashMap: hashCode 0x10000 lands in bucket 1 of 16, because h ^ (h >>> 16) = 0x10001", "Node", binKind(spread, 1));
        check("HashMap: ... and not in bucket 0, where (n - 1) & h alone would put it", "empty", binKind(spread, 0));

        // Treeify: a put that adds a 9th node to a bin treeifies it when the table has >= 64 buckets.
        HashMap<Key, Integer> big = new HashMap<>(64);
        for (int i = 0; i < 8; i++) big.put(new Key(i, 42), i);
        check("HashMap(64): 8 keys with one hash code still form a chain", "Node", binKind(big, 42));
        big.put(new Key(8, 42), 8);
        check("HashMap(64): the 9th key with that hash code turns the bin into a red-black tree", "TreeNode", binKind(big, 42));

        // With fewer than 64 buckets, treeifyBin resizes instead.
        HashMap<Key, Integer> small = new HashMap<>();
        for (int i = 0; i < 8; i++) small.put(new Key(i, 7), i);
        check("HashMap(): 8 colliding keys, table still 16", 16, length(small, "table"));
        small.put(new Key(8, 7), 8);
        check("HashMap(): the 9th colliding key resizes 16 -> 32 instead of treeifying", 32, length(small, "table"));
        check("HashMap(): ... and the bin is still a chain", "Node", binKind(small, 7));
        small.put(new Key(9, 7), 9);
        check("HashMap(): the 10th resizes 32 -> 64", 64, length(small, "table"));
        small.put(new Key(10, 7), 10);
        check("HashMap(): the 11th treeifies, now that there are 64 buckets", "TreeNode", binKind(small, 7));

        // Untreeify on a split: a half with <= 6 nodes becomes a chain again, a half with 7 stays a tree.
        HashMap<Key, Integer> split = new HashMap<>(64);
        int id = 0;
        for (int i = 0; i < 7; i++) split.put(new Key(id++, i * 128), 0);          // bucket 0, bit 6 clear
        for (int i = 0; i < 2; i++) split.put(new Key(id++, 64 + i * 128), 0);     // bucket 0, bit 6 set
        check("split: 9 keys in bucket 0 of 64 form a tree bin", "TreeNode", binKind(split, 0));
        for (int h = 1; split.size() <= 48; h++) if (h % 64 != 0) split.put(new Key(id++, h), 0);   // pass threshold 48
        check("split: the 49th entry resizes 64 -> 128", 128, length(split, "table"));
        check("split: the half with 7 nodes (bucket 0) stays a tree", "TreeNode", binKind(split, 0));
        check("split: the half with 2 nodes (bucket 64) is a plain chain again (UNTREEIFY_THRESHOLD = 6)", "Node", binKind(split, 64));

        // ArrayList: 10 slots at the first add, then old + old / 2.
        ArrayList<Integer> list = new ArrayList<>();
        List<Integer> caps = new ArrayList<>();
        caps.add(length(list, "elementData"));
        for (int i = 0; i < 74; i++) { list.add(i); int c = length(list, "elementData"); if (c != caps.get(caps.size() - 1)) caps.add(c); }
        check("ArrayList: capacities 0, 10, 15, 22, 33, 49, 73, 109 (old + old >> 1)", List.of(0, 10, 15, 22, 33, 49, 73, 109), caps);

        // ArrayDeque: 16 + 1 slots, then 2c + 2 below 64 and c + c / 2 from 64 on.
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        List<Integer> dcaps = new ArrayList<>(List.of(length(dq, "elements")));
        for (int i = 0; i < 120; i++) { dq.addLast(i); int c = length(dq, "elements"); if (c != dcaps.get(dcaps.size() - 1)) dcaps.add(c); }
        check("ArrayDeque: capacities 17, 36, 74, 111, 166", List.of(17, 36, 74, 111, 166), dcaps);

        // PriorityQueue: 11 slots, then old + old + 2 below 64 and old + old / 2 from 64 on.
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        List<Integer> pcaps = new ArrayList<>(List.of(length(pq, "queue")));
        for (int i = 0; i < 110; i++) { pq.offer(i); int c = length(pq, "queue"); if (c != pcaps.get(pcaps.size() - 1)) pcaps.add(c); }
        check("PriorityQueue: capacities 11, 24, 50, 102, 153", List.of(11, 24, 50, 102, 153), pcaps);
        PriorityQueue<Integer> built = new PriorityQueue<>(List.of(5, 1, 4, 2, 3));
        check("PriorityQueue: the collection constructor heapifies (the array is a heap, not sorted)", "[1, 2, 4, 5, 3]", built.toString());

        // The Integer cache.
        Integer a = 127, b = 127, c = 128, d = 128;
        check("Integer cache: 127 == 127 for boxed values", true, a == b);
        check("Integer cache: 128 == 128 is false for boxed values (default cache -128..127)", false, c == d);

        // TimSort: n - 1 comparisons on sorted and on strictly descending input.
        int n = 100_000;
        List<Integer> sorted = new ArrayList<>();
        for (int i = 0; i < n; i++) sorted.add(i);
        long[] calls = {0};
        Comparator<Integer> counting = (x, y) -> { calls[0]++; return Integer.compare(x, y); };
        new ArrayList<>(sorted).sort(counting);
        check("TimSort: 99999 comparisons to sort 100000 sorted values", 99_999L, calls[0]);
        calls[0] = 0;
        List<Integer> desc = new ArrayList<>(sorted); Collections.reverse(desc);
        desc.sort(counting);
        check("TimSort: 99999 comparisons for strictly descending input (the run is reversed)", 99_999L, calls[0]);

        StringBuilder sb = new StringBuilder();
        List<Integer> scaps = new ArrayList<>(List.of(sb.capacity()));
        for (int i = 0; i < 80; i++) { sb.append('x'); if (sb.capacity() != scaps.get(scaps.size() - 1)) scaps.add(sb.capacity()); }
        check("StringBuilder: capacities 16, 34, 70, 142 (2c + 2)", List.of(16, 34, 70, 142), scaps);

        System.out.println("-- part 2: the same rules in the JDK's own source");
        Path zip = Path.of(System.getProperty("java.home"), "lib", "src.zip");
        if (!Files.exists(zip)) { System.out.println("FAIL  no lib/src.zip in " + System.getProperty("java.home")); total++; }
        else try (ZipFile z = new ZipFile(zip.toFile())) {
            String U = "java.base/java/util/";
            source(z, U + "HashMap.java", "HashMap: hash() mixes the high half into the low half", "return (key == null) ? 0 : (h = key.hashCode()) ^ (h >>> 16);");
            source(z, U + "HashMap.java", "HashMap: index = (n - 1) & hash", "if ((p = tab[i = (n - 1) & hash]) == null)");
            source(z, U + "HashMap.java", "HashMap: 16 buckets and load factor 0.75", "static final int DEFAULT_INITIAL_CAPACITY = 1 << 4;", "static final float DEFAULT_LOAD_FACTOR = 0.75f;");
            source(z, U + "HashMap.java", "HashMap: TREEIFY_THRESHOLD 8, UNTREEIFY_THRESHOLD 6, MIN_TREEIFY_CAPACITY 64", "static final int TREEIFY_THRESHOLD = 8;", "static final int UNTREEIFY_THRESHOLD = 6;", "static final int MIN_TREEIFY_CAPACITY = 64;");
            source(z, U + "HashMap.java", "HashMap: treeify when binCount >= 7, resize instead below 64 buckets", "if (binCount >= TREEIFY_THRESHOLD - 1) // -1 for 1st", "if (tab == null || (n = tab.length) < MIN_TREEIFY_CAPACITY) resize();");
            source(z, U + "ArrayList.java", "ArrayList: 10 slots at the first add, then old + old >> 1", "private static final int DEFAULT_CAPACITY = 10;", "oldCapacity >> 1 /* preferred growth */);");
            source(z, U + "PriorityQueue.java", "PriorityQueue: 11 slots; doubles (+2) below 64, then grows by half", "private static final int DEFAULT_INITIAL_CAPACITY = 11;", "oldCapacity < 64 ? oldCapacity + 2 : oldCapacity >> 1");
            source(z, U + "PriorityQueue.java", "PriorityQueue: heapify is Floyd's O(size) algorithm", "This classic algorithm due to Floyd (1964) is known to be O(size).");
            source(z, U + "ArrayDeque.java", "ArrayDeque: 16 + 1 slots; doubles (+2) below 64, then grows by half", "elements = new Object[16 + 1];", "int jump = (oldCapacity < 64) ? (oldCapacity + 2) : (oldCapacity >> 1);");
            source(z, U + "DualPivotQuicksort.java", "Arrays.sort(int[]): Dual-Pivot Quicksort, 2018.08.18 version, since 14", "@version 2018.08.18", "@since 1.7 * 14");
            source(z, U + "DualPivotQuicksort.java", "Arrays.sort(int[]): heap sort after 64 levels of partitioning (JDK-8226297)", "private static final int MAX_RECURSION_DEPTH = 64 * DELTA;", "if ((bits += DELTA) > MAX_RECURSION_DEPTH) { heapSort(a, low, high); return; }");
            source(z, U + "DualPivotQuicksort.java", "Arrays.sort(int[]): insertion sort below 44, mixed insertion sort below 65 (+ depth)", "private static final int MAX_INSERTION_SORT_SIZE = 44;", "private static final int MAX_MIXED_INSERTION_SORT_SIZE = 65;");
            source(z, U + "Arrays.java", "Arrays.sort Javadoc: O(n log(n)) performance on all data sets", "offers O(n log(n)) performance on all data sets");
            source(z, U + "Arrays.java", "Arrays.sort(Object[]) is stable by specification", "This sort is guaranteed to be <i>stable</i>");
            source(z, U + "TimSort.java", "TimSort: MIN_MERGE 32 and MIN_GALLOP 7", "private static final int MIN_MERGE = 32;", "private static final int MIN_GALLOP = 7;");
            source(z, "java.base/java/lang/Integer.java", "Integer cache: low fixed at -128, high 127 unless raised", "static final int low = -128;", "int h = 127;", "java.lang.Integer.IntegerCache.high");
        }
        System.out.println(passed + " of " + total + " facts confirmed on JDK " + System.getProperty("java.version"));
        if (passed != total) System.exit(1);
    }

    /** Passes when every snippet occurs in the file, ignoring comment stars and runs of white space. */
    static void source(ZipFile z, String file, String fact, String... snippets) throws Exception {
        var e = z.getEntry(file);
        String text = e == null ? "" : norm(new String(z.getInputStream(e).readAllBytes(), StandardCharsets.UTF_8));
        List<String> missing = new ArrayList<>();
        for (String s : snippets) if (!text.contains(norm(s))) missing.add(s);
        check(fact + "  [" + file.substring(file.lastIndexOf('/') + 1) + "]", List.of(), missing);
    }

    static String norm(String s) { return s.replaceAll("(?m)^\\s*\\*", " ").replaceAll("\\s+", " "); }
}
