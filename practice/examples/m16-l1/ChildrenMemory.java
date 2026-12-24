import java.lang.management.ManagementFactory;
import java.util.*;

// Lesson 16.1 · What a trie node costs with three ways of storing its children, measured as the bytes
// the JVM allocates while the trie is built (ThreadMXBean.getCurrentThreadAllocatedBytes, which counts
// every object this thread allocates). The array trie keeps everything it allocates; the HashMap tries
// also throw away the old table each time a map grows past 12 children.
// JDK 21 with compressed references (the default for heaps under 32 GB).
// Run: java --source 21 ChildrenMemory.java
public class ChildrenMemory {
    static final class ArrayNode { final ArrayNode[] next = new ArrayNode[26]; boolean isWord; }
    static final class LazyMapNode { Map<Character, LazyMapNode> next; boolean isWord; }          // map made at the first child
    static final class EagerMapNode { final Map<Character, EagerMapNode> next = new HashMap<>(); boolean isWord; }
    static final class SmallMapNode { Map<Character, SmallMapNode> next; boolean isWord; }        // new HashMap<>(2) at the first child

    // Looked up once: fetching the bean on every call would itself allocate a few hundred bytes.
    static final com.sun.management.ThreadMXBean THREADS = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();

    static long allocated() { return THREADS.getCurrentThreadAllocatedBytes(); }

    static int nodes, leaves, oneChild, branching;

    static void insert(ArrayNode root, String w) {
        ArrayNode n = root;
        for (int i = 0; i < w.length(); i++) {
            int c = w.charAt(i) - 'a';
            if (n.next[c] == null) { n.next[c] = new ArrayNode(); nodes++; }
            n = n.next[c];
        }
        n.isWord = true;
    }

    static void insert(LazyMapNode root, String w) {
        LazyMapNode n = root;
        for (int i = 0; i < w.length(); i++) {
            char c = w.charAt(i);                                // 'a' to 'z': boxed from Character's cache
            if (n.next == null) n.next = new HashMap<>();
            LazyMapNode child = n.next.get(c);
            if (child == null) { child = new LazyMapNode(); n.next.put(c, child); }
            n = child;
        }
        n.isWord = true;
    }

    static void insert(SmallMapNode root, String w) {
        SmallMapNode n = root;
        for (int i = 0; i < w.length(); i++) {
            char c = w.charAt(i);
            if (n.next == null) n.next = new HashMap<>(2);
            SmallMapNode child = n.next.get(c);
            if (child == null) { child = new SmallMapNode(); n.next.put(c, child); }
            n = child;
        }
        n.isWord = true;
    }

    static void insert(EagerMapNode root, String w) {
        EagerMapNode n = root;
        for (int i = 0; i < w.length(); i++) {
            char c = w.charAt(i);
            EagerMapNode child = n.next.get(c);
            if (child == null) { child = new EagerMapNode(); n.next.put(c, child); }
            n = child;
        }
        n.isWord = true;
    }

    static void shape(ArrayNode n) {                             // count leaves and children per node
        int kids = 0;
        for (ArrayNode c : n.next) if (c != null) { kids++; shape(c); }
        if (kids == 0) leaves++; else if (kids == 1) oneChild++; else branching++;
    }

    static void measure(String label, String[] words) {
        nodes = 1; leaves = 0; oneChild = 0; branching = 0;
        long a0 = allocated();
        ArrayNode ar = new ArrayNode();
        for (String w : words) insert(ar, w);
        long a1 = allocated();
        LazyMapNode lz = new LazyMapNode();
        for (String w : words) insert(lz, w);
        long a2 = allocated();
        EagerMapNode eg = new EagerMapNode();
        for (String w : words) insert(eg, w);
        long a3 = allocated();
        SmallMapNode sm = new SmallMapNode();
        for (String w : words) insert(sm, w);
        long a4 = allocated();
        shape(ar);
        System.out.printf("%s: %,d nodes (%,d leaves, %,d with one child, %,d with more)%n", label, nodes, leaves, oneChild, branching);
        System.out.printf("  array of 26 children:   %,12d bytes, %6.1f per node%n", a1 - a0, (a1 - a0) / (double) nodes);
        System.out.printf("  HashMap made when used: %,12d bytes, %6.1f per node%n", a2 - a1, (a2 - a1) / (double) nodes);
        System.out.printf("  HashMap in every node:  %,12d bytes, %6.1f per node%n", a3 - a2, (a3 - a2) / (double) nodes);
        System.out.printf("  HashMap(2) when used:   %,12d bytes, %6.1f per node%n", a4 - a3, (a4 - a3) / (double) nodes);
        if (ar.isWord || lz.isWord || eg.isWord || sm.isWord) System.out.println("  (the empty word was stored)");
    }

    static long sizeOf(Runnable make) {
        long a = allocated();
        make.run();
        return allocated() - a;
    }

    static Object keep;                                          // so that nothing is optimised away

    public static void main(String[] args) {
        allocated();                                             // load and warm the measuring code and classes first
        insert(new ArrayNode(), "ab"); insert(new LazyMapNode(), "ab"); insert(new EagerMapNode(), "ab"); insert(new SmallMapNode(), "ab");
        System.out.println("one object at a time:");
        System.out.println("  a node with its 26-slot array:       " + sizeOf(() -> keep = new ArrayNode()) + " bytes");
        System.out.println("  a map node without a map (a leaf):   " + sizeOf(() -> keep = new LazyMapNode()) + " bytes");
        System.out.println("  new HashMap<>() holding one child:   " + sizeOf(() -> { Map<Character, Object> m = new HashMap<>(); m.put('a', null); keep = m; }) + " bytes");
        System.out.println("  new HashMap<>(2) holding one child:  " + sizeOf(() -> { Map<Character, Object> m = new HashMap<>(2); m.put('a', null); keep = m; }) + " bytes");
        String[] stations = ("agra ahmedabad ajmer akola aligarh ambala amritsar anand asansol bareilly belgaum bhopal "
            + "bhubaneswar bhuj bikaner bilaspur chennai coimbatore cuttack dehradun delhi dhanbad durg erode gaya guntur "
            + "guwahati gwalior howrah hubli indore itarsi jabalpur jaipur jalandhar jammu jhansi jodhpur kanpur katni "
            + "kochi kota lucknow ludhiana madurai mangalore mathura meerut mumbai mysore nagpur nanded nashik patna pune "
            + "raipur rajkot ranchi ratlam salem satna solapur surat thane tirupati udaipur ujjain vadodara varanasi "
            + "vijayawada warangal").split(" ");
        measure(stations.length + " station names", stations);

        Random rnd = new Random(16);
        String[] words = new String[100_000];
        for (int i = 0; i < words.length; i++) {
            char[] w = new char[4 + rnd.nextInt(9)];
            for (int j = 0; j < w.length; j++) w[j] = (char) ('a' + rnd.nextInt(26));
            words[i] = new String(w);
        }
        measure("100,000 random words of 4 to 12 letters", words);
    }
}
