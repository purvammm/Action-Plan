// Lesson 16.3 · The binary trie must decide the highest bit first. Here the bits are walked in both
// orders, insert and query alike, on four numbers below 16.
// Run: java --source 21 XorBitOrder.java
public class XorBitOrder {
    static final class Node { final Node[] child = new Node[2]; }

    static int bit(int x, int level, boolean highFirst) { return (x >>> (highFirst ? 3 - level : level)) & 1; }

    static void insert(Node root, int x, boolean highFirst) {
        Node n = root;
        for (int level = 0; level < 4; level++) {
            int b = bit(x, level, highFirst);
            if (n.child[b] == null) n.child[b] = new Node();
            n = n.child[b];
        }
    }

    static int partner(Node root, int x, boolean highFirst) {     // the stored number the greedy walk picks
        Node n = root;
        int y = 0;
        for (int level = 0; level < 4; level++) {
            int b = bit(x, level, highFirst);
            int take = n.child[b ^ 1] != null ? b ^ 1 : b;            // prefer the opposite bit
            n = n.child[take];
            y |= take << (highFirst ? 3 - level : level);
        }
        return y;
    }

    public static void main(String[] args) {
        int[] a = {11, 8, 6, 1};
        for (boolean highFirst : new boolean[]{false, true}) {
            Node root = new Node();
            for (int x : a) insert(root, x, highFirst);
            int best = 0;
            for (int x : a) best = Math.max(best, x ^ partner(root, x, highFirst));
            System.out.println((highFirst ? "highest bit first: " : "lowest bit first:  ") + best);
        }
    }
}
