import java.util.Arrays;
import java.util.LinkedHashSet;

// A prefix trie whose every node stores its best K suggestion ids, computed once when the index is
// built, so a lookup is one walk down the typed prefix and no search below it.
final class Trie {
    static final int K = 5;
    private static final char[] NO_CHARS = {};
    private static final Node[] NO_KIDS = {};
    private static final int[] NO_IDS = {};

    static final class Node {
        char[] chars = NO_CHARS;   // child labels, sorted
        Node[] kids = NO_KIDS;
        int[] ends = NO_IDS;       // suggestions whose key (or alias) ends here
        int[] top = NO_IDS;        // best K suggestions in this subtree, best first
        int[] vegTop = NO_IDS;     // the same for vegetarian suggestions only
    }

    final Node root = new Node();
    private final long[] weight;
    private final boolean[] veg;
    int nodes = 1;

    Trie(long[] weight, boolean[] veg) { this.weight = weight; this.veg = veg; }

    void insert(String key, int id) {
        Node n = root;
        for (char c : key.toCharArray()) {
            int i = Arrays.binarySearch(n.chars, c);
            if (i < 0) {
                i = -i - 1;
                n.chars = insertAt(n.chars, i, c);
                Node[] k = new Node[n.kids.length + 1];
                System.arraycopy(n.kids, 0, k, 0, i);
                System.arraycopy(n.kids, i, k, i + 1, n.kids.length - i);
                k[i] = new Node();
                n.kids = k;
                nodes++;
            }
            n = n.kids[i];
        }
        n.ends = Arrays.copyOf(n.ends, n.ends.length + 1);
        n.ends[n.ends.length - 1] = id;
    }

    // Bottom-up: a node's top K come from its own ends and its children's top K (aliases can repeat an id).
    void computeTop() { fill(root); }

    private void fill(Node n) {
        var all = new LinkedHashSet<Integer>();
        var vegOnly = new LinkedHashSet<Integer>();
        for (int id : n.ends) { all.add(id); if (veg[id]) vegOnly.add(id); }
        for (Node k : n.kids) {
            fill(k);
            for (int id : k.top) all.add(id);
            for (int id : k.vegTop) vegOnly.add(id);
        }
        n.top = best(all);
        n.vegTop = best(vegOnly);
    }

    private int[] best(LinkedHashSet<Integer> ids) {
        return ids.stream().sorted((a, b) -> Long.compare(weight[b], weight[a])).limit(K).mapToInt(Integer::intValue).toArray();
    }

    // The node for a typed prefix (already turned into a key), or null.
    Node find(String key) {
        Node n = root;
        for (int p = 0; p < key.length() && n != null; p++) {
            int i = Arrays.binarySearch(n.chars, key.charAt(p));
            n = i < 0 ? null : n.kids[i];
        }
        return n;
    }

    int[] suggest(String key, boolean vegOnly) {
        Node n = find(key);
        return n == null ? NO_IDS : vegOnly ? n.vegTop : n.top;
    }

    // Nodes a radix trie would keep: path compression merges every chain of single-child nodes that end nothing.
    int radixNodes() { return radix(root); }

    private static int radix(Node n) {
        int c = (n.kids.length == 1 && n.ends.length == 0) ? 0 : 1;
        for (Node k : n.kids) c += radix(k);
        return c;
    }

    // Bytes by HotSpot's layout with compressed references (the default below 32 GB of heap): a 12-byte header,
    // 4-byte references and ints, 2-byte chars, every object rounded up to 8 bytes; shared empty arrays cost nothing.
    // Returns { nodes, child arrays, end lists, top lists, vegetarian top lists }.
    long[] layout() {
        long[] b = new long[5];
        layout(root, b);
        return b;
    }

    private static void layout(Node n, long[] b) {
        b[0] += 32;                                               // header + 5 references = 32
        b[1] += array(n.chars.length, 2) + array(n.kids.length, 4);
        b[2] += array(n.ends.length, 4);
        b[3] += array(n.top.length, 4);
        b[4] += array(n.vegTop.length, 4);
        for (Node k : n.kids) layout(k, b);
    }

    private static long array(int length, int size) { return length == 0 ? 0 : (16 + (long) length * size + 7) / 8 * 8; }

    private static char[] insertAt(char[] a, int i, char c) {
        char[] b = new char[a.length + 1];
        System.arraycopy(a, 0, b, 0, i);
        b[i] = c;
        System.arraycopy(a, i, b, i + 1, a.length - i);
        return b;
    }
}
