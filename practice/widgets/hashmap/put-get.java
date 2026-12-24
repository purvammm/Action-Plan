// Mirror of the hashmap/put-get engine (src/app/widgets/hashmap.js): a small model of
// java.util.HashMap.put, resize and get, written to the JDK 21 source (java/util/HashMap.java):
//   hash(key) = (h = key.hashCode()) ^ (h >>> 16); index = (n - 1) & hash;
//   a new key is appended at the tail of its chain; when a chain already has TREEIFY_THRESHOLD (8)
//   nodes, treeifyBin runs: it resizes instead while the table has fewer than
//   MIN_TREEIFY_CAPACITY (64) buckets; ++size > threshold resizes; threshold = (int) (n * 0.75f);
//   resize doubles the table and splits each chain, in order, into a "lo" list that stays at j
//   and a "hi" list that moves to j + oldCap, by the bit (hash & oldCap).
// Simplified (labelled on screen): the table is created up front (the real map allocates it in
// the first put, with the same length and threshold as new HashMap<>(capacity) gives); tree bins
// are kept as lists and recorded sorted by (hash, key) instead of as red-black trees (with at
// most 20 keys a tree bin can never be split: the table is >= 64 buckets, threshold >= 48);
// a put into a tree bin walks it like a list (the real map searches the tree with putTreeVal,
// which never calls treeifyBin, hence the !treeBins.contains(index) test); keys are compared
// with equals only (the real map tries == first); null keys are not allowed.
//
// The hidden check after each run puts the same keys into a real java.util.HashMap and fails
// unless its iteration order (bucket by bucket, chain order) is the model's. Run with
//   --add-opens java.base/java.util=ALL-UNNAMED -Dhashmap.reflect=true
// it also reads HashMap.table and HashMap.threshold by reflection and compares the table length,
// the threshold, every bucket's chain and which bins are TreeNodes, printing "CHECK ok ...".
// practice/widgets/hashmap/check-real-hashmap.mjs runs that over hundreds of inputs.
// Check: node tools/verify-widgets.mjs --only hashmap/put-get
import java.lang.reflect.Field;
import java.util.*;

class PutGet {
    static final class Node {
        final int hash;
        final Object key;
        int value;
        Node next;
        Node(int hash, Object key, int value) { this.hash = hash; this.key = key; this.value = value; }
    }

    /** The non-empty buckets: index -> [[key, value], ...] in chain order (tree bins sorted by hash, then key). */
    static Map<Integer, List<List<Object>>> buckets(Node[] tab) {
        Map<Integer, List<List<Object>>> out = new TreeMap<>();
        for (int i = 0; i < tab.length; i++) {
            if (tab[i] == null) continue;
            List<Node> nodes = new ArrayList<>();
            for (Node p = tab[i]; p != null; p = p.next) nodes.add(p);
            if (tab == table && treeBins.contains(i)) nodes.sort(TREE_ORDER);
            List<List<Object>> chain = new ArrayList<>();
            for (Node p : nodes) chain.add(List.of(p.key, p.value));
            out.put(i, chain);
        }
        return out;
    }

    static final Comparator<Node> TREE_ORDER = (a, b) -> {
        if (a.hash != b.hash) return Integer.compare(a.hash, b.hash);
        boolean ai = a.key instanceof Integer, bi = b.key instanceof Integer;
        if (ai != bi) return ai ? -1 : 1;
        if (ai) return Integer.compare((Integer) a.key, (Integer) b.key);
        return ((String) a.key).compareTo((String) b.key);
    };

    static List<Object> keysOf(Node head) {
        List<Object> out = new ArrayList<>();
        for (Node p = head; p != null; p = p.next) out.add(p.key);
        return out;
    }

    /** name/value pairs plus the map's state: table (non-empty buckets) and, once there are any, treeBins. */
    static Object[] with(Object... kv) {
        List<Object> out = new ArrayList<>(Arrays.asList(kv));
        out.add("table");
        out.add(buckets(table));
        if (!treeBins.isEmpty()) { out.add("treeBins"); out.add(new TreeSet<>(treeBins)); }
        return out.toArray();
    }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            List<?> raw = (List<?>) in.raw("keys");
            Object[] keys = new Object[raw.size()];
            for (int i = 0; i < keys.length; i++) {
                Object k = raw.get(i);
                keys[i] = k instanceof Long l ? (Object) Integer.valueOf((int) (long) l) : k;
            }
            int capacity = in.has("capacity") ? in.integer("capacity") : 16;
            table = null;
            size = 0;
            threshold = 0;
            treeBins = new TreeSet<>();
            run(keys, capacity);
            compareWithJdk(keys, capacity);
        });
    }

    /** Fails unless a real java.util.HashMap holds the same keys in the same buckets and order. */
    static void compareWithJdk(Object[] keys, int capacity) {
        HashMap<Object, Integer> real = new HashMap<>(capacity);
        for (int i = 0; i < keys.length; i++) real.put(keys[i], i);
        List<Object> realOrder = new ArrayList<>(real.keySet());
        List<Object> order = new ArrayList<>();
        Map<Object, Integer> bucketOf = new HashMap<>();
        for (int i = 0; i < table.length; i++) for (Node p = table[i]; p != null; p = p.next) { order.add(p.key); bucketOf.put(p.key, i); }
        if (realOrder.size() != order.size()) throw new IllegalStateException("size differs from java.util.HashMap");
        for (int a = 0; a < order.size(); ) {                   // compare bucket by bucket
            int bucket = bucketOf.get(order.get(a));
            int b = a;
            while (b < order.size() && bucketOf.get(order.get(b)) == bucket) b++;
            List<Object> mine = order.subList(a, b), theirs = realOrder.subList(a, b);
            boolean same = treeBins.contains(bucket) ? new HashSet<>(mine).equals(new HashSet<>(theirs)) : mine.equals(theirs);
            if (!same) throw new IllegalStateException("bucket " + bucket + " differs from java.util.HashMap: model " + mine + ", JDK " + theirs);
            a = b;
        }
        if (keys.length > 0 && !Objects.equals(real.get(keys[0]), lastGet)) throw new IllegalStateException("get differs from java.util.HashMap");
        if (Boolean.getBoolean("hashmap.reflect")) reflect(real);
    }

    /** With --add-opens java.base/java.util=ALL-UNNAMED: the real table, threshold, chains and tree bins. */
    static void reflect(HashMap<Object, Integer> real) {
        try {
            Field tf = HashMap.class.getDeclaredField("table"), thf = HashMap.class.getDeclaredField("threshold");
            tf.setAccessible(true);
            thf.setAccessible(true);
            Object[] tab = (Object[]) tf.get(real);
            int thr = thf.getInt(real);
            if (tab == null) {                         // no put yet: the real map has no table, and
                if (real.size() != 0 || thr != table.length) throw new IllegalStateException("lazy table: threshold " + thr);
                System.out.println("CHECK ok lazy: no table until the first put; the threshold field holds the initial capacity " + thr);
                return;                                // threshold holds tableSizeFor(capacity)
            }
            if (tab.length != table.length) throw new IllegalStateException("table.length " + table.length + ", JDK " + tab.length);
            if (thr != threshold) throw new IllegalStateException("threshold " + threshold + ", JDK " + thr);
            Class<?> nodeClass = Class.forName("java.util.HashMap$Node"), treeClass = Class.forName("java.util.HashMap$TreeNode");
            Field keyF = nodeClass.getDeclaredField("key"), nextF = nodeClass.getDeclaredField("next"), hashF = nodeClass.getDeclaredField("hash");
            keyF.setAccessible(true);
            nextF.setAccessible(true);
            hashF.setAccessible(true);
            int trees = 0;
            for (int i = 0; i < tab.length; i++) {
                List<Object> theirs = new ArrayList<>();
                for (Object p = tab[i]; p != null; p = nextF.get(p)) {
                    theirs.add(keyF.get(p));
                    int h = hashF.getInt(p);
                    int k = keyF.get(p).hashCode();
                    if (h != (k ^ (k >>> 16))) throw new IllegalStateException("node hash differs at bucket " + i);
                }
                boolean isTree = tab[i] != null && treeClass.isInstance(tab[i]);
                if (isTree) trees++;
                if (isTree != treeBins.contains(i)) throw new IllegalStateException("bucket " + i + (isTree ? " is" : " is not") + " a tree bin in the JDK");
                List<Object> mine = keysOf(table[i]);
                boolean same = isTree ? new HashSet<>(mine).equals(new HashSet<>(theirs)) : mine.equals(theirs);
                if (!same) throw new IllegalStateException("bucket " + i + ": model " + mine + ", JDK " + theirs);
            }
            System.out.println("CHECK ok table.length=" + tab.length + " threshold=" + thr + " size=" + real.size() + " treeBins=" + trees);
        } catch (ReflectiveOperationException | RuntimeException e) {
            if (e instanceof IllegalStateException ise) throw ise;
            throw new IllegalStateException("reflection failed (run with --add-opens java.base/java.util=ALL-UNNAMED): " + e);
        }
    }

    static Integer lastGet;

    // @code-start
    static final int TREEIFY_THRESHOLD = 8;
    static final int MIN_TREEIFY_CAPACITY = 64;
    static Node[] table;
    static int size, threshold;
    static Set<Integer> treeBins = new TreeSet<>();

    static void run(Object[] keys, int capacity) {
        table = new Node[capacity];
        threshold = (int) (capacity * 0.75f);
        Steps.after("Create the table", with("capacity", capacity, "table.length", table.length, "threshold", threshold, "size", size)); // @step
        for (int i = 0; i < keys.length; i++) {
            put(keys[i], i);
        }
        if (keys.length > 0) {
            get(keys[0]);
        }
    }

    static int hash(Object key) {
        int h = key.hashCode();
        Steps.before("Hash the key", "key", key, "h", h, "h >>> 16", h >>> 16, "h ^ (h >>> 16)", h ^ (h >>> 16)); // @step
        return h ^ (h >>> 16);
    }

    static void put(Object key, int value) {
        int hash = hash(key);
        int index = (table.length - 1) & hash;
        Steps.after("Pick the bucket", with("key", key, "hash", hash, "table.length", table.length, "index", index)); // @step
        Node p = table[index];
        if (p == null) {
            table[index] = new Node(hash, key, value);
            Steps.after("Store the entry", with("key", key, "value", value, "index", index, "size", size)); // @step
        } else {
            int binCount = 0;
            while (true) {
                if (p.hash == hash && p.key.equals(key)) {
                    p.value = value;
                    Steps.after("Store the entry", with("key", key, "value", value, "index", index, "size", size)); // @step
                    return;
                }
                if (p.next == null) {
                    p.next = new Node(hash, key, value);
                    Steps.after("Store the entry", with("key", key, "value", value, "index", index, "binCount", binCount, "size", size)); // @step
                    if (binCount >= TREEIFY_THRESHOLD - 1 && !treeBins.contains(index)) {
                        treeifyBin(index);
                    }
                    break;
                }
                p = p.next;
                binCount++;
            }
        }
        size++;
        Steps.after("Count it against the threshold", with("key", key, "size", size, "threshold", threshold, "table.length", table.length)); // @step
        if (size > threshold) {
            resize();
        }
    }

    static void treeifyBin(int index) {
        if (table.length < MIN_TREEIFY_CAPACITY) {
            Steps.before("Treeify, or resize while the table is small", with("index", index, "table.length", table.length)); // @step
            resize();
        } else {
            treeBins.add(index);
            Steps.after("Treeify, or resize while the table is small", with("index", index, "table.length", table.length)); // @step
        }
    }

    static void resize() {
        Node[] oldTab = table;
        int oldCap = oldTab.length;
        table = new Node[oldCap * 2];
        threshold = (int) (table.length * 0.75f);
        Steps.after("Resize: split every chain into lo and hi", with("oldCap", oldCap, "table.length", table.length, "threshold", threshold, "oldTab", buckets(oldTab))); // @step
        for (int j = 0; j < oldCap; j++) {
            if (!treeBins.isEmpty()) throw new IllegalStateException("the model never splits a tree bin (at most 20 keys)"); // @step
            Node loHead = null, loTail = null, hiHead = null, hiTail = null;
            List<Object> oldChain = keysOf(oldTab[j]); // @step
            for (Node e = oldTab[j], next; e != null; e = next) {
                next = e.next;
                e.next = null;
                if ((e.hash & oldCap) == 0) {
                    if (loTail == null) {
                        loHead = e;
                    } else {
                        loTail.next = e;
                    }
                    loTail = e;
                } else {
                    if (hiTail == null) {
                        hiHead = e;
                    } else {
                        hiTail.next = e;
                    }
                    hiTail = e;
                }
            }
            table[j] = loHead;
            table[j + oldCap] = hiHead;
            if (!oldChain.isEmpty()) Steps.after("Resize: split every chain into lo and hi", with("oldCap", oldCap, "j", j, "chain", oldChain, "lo", keysOf(loHead), "hi", keysOf(hiHead))); // @step
        }
    }

    static Integer get(Object key) {
        int hash = hash(key);
        int index = (table.length - 1) & hash;
        Steps.after("Look the key up again", with("key", key, "hash", hash, "table.length", table.length, "index", index)); // @step
        for (Node p = table[index]; p != null; p = p.next) {
            if (p.hash == hash && p.key.equals(key)) {
                lastGet = p.value; // @step
                Steps.before("Look the key up again", with("key", key, "index", index, "returns", p.value)); // @step
                return p.value;
            }
        }
        lastGet = null; // @step
        Steps.before("Look the key up again", with("key", key, "index", index, "returns", null)); // @step
        return null;
    }
    // @code-end
}
