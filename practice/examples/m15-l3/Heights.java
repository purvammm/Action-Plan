import java.util.*;

// Lesson 15.3 · What balance buys: the same keys inserted into a plain search tree and into an AVL
// tree, in increasing order and in random order. Heights count edges, as in lessons 15.1 and 15.2.
// Run: java --source 21 Heights.java
public class Heights {
    static final class Node {
        int key, height = 1;                 // AVL height in nodes (a leaf has 1); unused by the plain tree
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static long comparisons, rotations;

    // Plain search tree, iterative, so that a 10 000-node path does not overflow the call stack.
    static Node plainInsert(Node root, int key) {
        if (root == null) return new Node(key);
        Node n = root;
        while (true) {
            comparisons++;
            if (key < n.key) { if (n.left == null) { n.left = new Node(key); return root; } n = n.left; }
            else if (key > n.key) { if (n.right == null) { n.right = new Node(key); return root; } n = n.right; }
            else return root;
        }
    }

    static int h(Node n) { return n == null ? 0 : n.height; }
    static void update(Node n) { n.height = 1 + Math.max(h(n.left), h(n.right)); }
    static Node rotateRight(Node y) { Node x = y.left; y.left = x.right; x.right = y; update(y); update(x); rotations++; return x; }
    static Node rotateLeft(Node x) { Node y = x.right; x.right = y.left; y.left = x; update(x); update(y); rotations++; return y; }

    static Node avlInsert(Node n, int key) {
        if (n == null) return new Node(key);
        comparisons++;
        if (key < n.key) n.left = avlInsert(n.left, key);
        else if (key > n.key) n.right = avlInsert(n.right, key);
        else return n;
        update(n);
        int b = h(n.left) - h(n.right);
        if (b > 1) { if (h(n.left.left) < h(n.left.right)) n.left = rotateLeft(n.left); return rotateRight(n); }
        if (b < -1) { if (h(n.right.right) < h(n.right.left)) n.right = rotateRight(n.right); return rotateLeft(n); }
        return n;
    }

    // Height in edges and the average depth, level by level without recursion.
    static String shape(Node root) {
        long depthSum = 0, count = 0;
        int level = -1;
        List<Node> cur = new ArrayList<>(List.of(root));
        while (!cur.isEmpty()) {
            level++;
            List<Node> next = new ArrayList<>();
            for (Node n : cur) {
                depthSum += level;
                count++;
                if (n.left != null) next.add(n.left);
                if (n.right != null) next.add(n.right);
            }
            cur = next;
        }
        return String.format("height %5d, average depth %7.1f", level, depthSum / (double) count);
    }

    public static void main(String[] args) {
        int n = 10_000;
        int[] sorted = new int[n];
        for (int i = 0; i < n; i++) sorted[i] = i;
        int[] shuffled = sorted.clone();
        Random rnd = new Random(15);
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t; }

        System.out.println("n = " + n + " keys");
        for (String order : new String[]{"increasing", "random"}) {
            int[] keys = order.equals("increasing") ? sorted : shuffled;
            comparisons = 0;
            Node plain = null;
            for (int k : keys) plain = plainInsert(plain, k);
            System.out.printf("plain tree, %-10s order: %s, %,d comparisons%n", order, shape(plain), comparisons);
            comparisons = 0;
            rotations = 0;
            Node avl = null;
            for (int k : keys) avl = avlInsert(avl, k);
            System.out.printf("AVL tree,   %-10s order: %s, %,d comparisons, %,d rotations%n", order, shape(avl), comparisons, rotations);
        }
        double lg = Math.log(n) / Math.log(2);
        System.out.printf("log2 n = %.1f; AVL bound 1.44 log2 n = %.1f; red-black bound 2 log2(n + 1) = %.1f%n",
                lg, 1.44 * lg, 2 * Math.log(n + 1) / Math.log(2));
    }
}
