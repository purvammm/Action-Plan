import java.lang.management.ManagementFactory;
import java.util.*;

// Lesson 16.3 · A binary trie: numbers stored bit by bit from the highest bit down. For each number,
// walking towards the opposite bit at every level finds the partner that gives the largest XOR.
// Run: java --source 21 MaxXor.java
public class MaxXor {
    static final int BITS = 31;                       // values from 0 to 2^31 - 1: bits 30 down to 0

    static final class Node { final Node[] child = new Node[2]; }

    static final com.sun.management.ThreadMXBean THREADS = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static int nodes;

    static void insert(Node root, int x) {
        Node n = root;
        for (int b = BITS - 1; b >= 0; b--) {
            int bit = (x >>> b) & 1;
            if (n.child[bit] == null) { n.child[bit] = new Node(); nodes++; }
            n = n.child[bit];
        }
    }

    // The largest x ^ y over the stored y (at least one must be stored).
    static int bestXor(Node root, int x) {
        Node n = root;
        int result = 0;
        for (int b = BITS - 1; b >= 0; b--) {
            int bit = (x >>> b) & 1;
            if (n.child[bit ^ 1] != null) { result |= 1 << b; n = n.child[bit ^ 1]; }   // the opposite bit wins this level
            else n = n.child[bit];
        }
        return result;
    }

    static String bits5(int x) { return String.format("%5s", Integer.toBinaryString(x)).replace(' ', '0'); }

    public static void main(String[] args) {
        int[] codes = {5, 9, 12, 3, 26, 17};
        Node root = new Node();
        for (int x : codes) insert(root, x);
        int best = 0;
        for (int x : codes) {
            int r = bestXor(root, x);
            System.out.println(x + " = " + bits5(x) + ": best XOR " + r + " = " + bits5(r) + " (with " + (x ^ r) + ")");
            best = Math.max(best, r);
        }
        System.out.println("maximum XOR of two codes: " + best);

        Random rnd = new Random(421);
        int[] big = new int[2_000];
        for (int i = 0; i < big.length; i++) big[i] = rnd.nextInt(Integer.MAX_VALUE);
        Node t = new Node();
        int trie = 0;
        for (int x : big) { insert(t, x); trie = Math.max(trie, bestXor(t, x)); }
        int brute = 0;
        for (int i = 0; i < big.length; i++) for (int j = i + 1; j < big.length; j++) brute = Math.max(brute, big[i] ^ big[j]);
        System.out.println("2000 random values: trie " + trie + ", brute force " + brute + ", equal: " + (trie == brute));

        int[] many = new int[200_000];
        for (int i = 0; i < many.length; i++) many[i] = rnd.nextInt(Integer.MAX_VALUE);
        nodes = 1;
        long before = THREADS.getCurrentThreadAllocatedBytes();
        Node big2 = new Node();
        for (int x : many) insert(big2, x);
        long bytes = THREADS.getCurrentThreadAllocatedBytes() - before;
        System.out.printf("200,000 random values: %,d nodes (at most 31 per value), %,d bytes allocated, %.0f per node%n",
                nodes, bytes, bytes / (double) nodes);
    }
}
