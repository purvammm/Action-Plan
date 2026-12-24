import java.util.*;

// Lab M15 · What a degenerate search tree costs: time to build, and stack depth for recursion.
// The same keys go into a plain search tree and into a TreeMap (a red-black tree), first in
// increasing order, then shuffled. Times vary from run to run; the heights and the overflow do not.
// Run: java --source 21 Degenerate.java          (or give the number of keys: ... Degenerate.java 50000)
public class Degenerate {
    static final class Node {
        int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static Node insert(Node root, int key) {                       // iterative: no recursion to overflow
        if (root == null) return new Node(key);
        Node n = root;
        while (true) {
            if (key < n.key) { if (n.left == null) { n.left = new Node(key); return root; } n = n.left; }
            else if (key > n.key) { if (n.right == null) { n.right = new Node(key); return root; } n = n.right; }
            else return root;
        }
    }

    static Node deleteRecursive(Node n, int key) {                 // lesson 15.1's delete: one frame per level
        if (n == null) return null;
        if (key < n.key) n.left = deleteRecursive(n.left, key);
        else if (key > n.key) n.right = deleteRecursive(n.right, key);
        else if (n.left == null) return n.right;
        else if (n.right == null) return n.left;
        else {
            Node s = n.right;
            while (s.left != null) s = s.left;
            n.key = s.key;
            n.right = deleteRecursive(n.right, s.key);
        }
        return n;
    }

    static Node deleteIterative(Node root, int key) {              // a parent pointer instead of frames
        Node parent = null, n = root;
        while (n != null && n.key != key) { parent = n; n = key < n.key ? n.left : n.right; }
        if (n == null) return root;
        if (n.left != null && n.right != null) {
            Node sp = n, s = n.right;
            while (s.left != null) { sp = s; s = s.left; }
            n.key = s.key;
            parent = sp;
            n = s;
        }
        Node child = n.left != null ? n.left : n.right;
        if (parent == null) return child;
        if (parent.left == n) parent.left = child; else parent.right = child;
        return root;
    }

    static int height(Node root) {                                 // edges on the longest path, level by level
        int h = -1;
        List<Node> level = root == null ? List.of() : List.of(root);
        while (!level.isEmpty()) {
            h++;
            List<Node> next = new ArrayList<>();
            for (Node n : level) { if (n.left != null) next.add(n.left); if (n.right != null) next.add(n.right); }
            level = next;
        }
        return h;
    }

    public static void main(String[] args) throws InterruptedException {
        int n = args.length > 0 ? Integer.parseInt(args[0]) : 30_000;
        int[] increasing = new int[n];
        for (int i = 0; i < n; i++) increasing[i] = i;
        int[] shuffled = increasing.clone();
        Random rnd = new Random(15);
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t; }

        Node path = null;
        for (String order : new String[]{"increasing", "shuffled"}) {
            int[] keys = order.equals("increasing") ? increasing : shuffled;
            long t0 = System.nanoTime();
            Node root = null;
            for (int k : keys) root = insert(root, k);
            long t1 = System.nanoTime();
            TreeMap<Integer, Integer> map = new TreeMap<>();
            for (int k : keys) map.put(k, k);
            long t2 = System.nanoTime();
            System.out.printf("%,d keys, %-10s: plain tree height %,6d, built in %,5d ms; TreeMap built in %,3d ms%n",
                    n, order, height(root), (t1 - t0) / 1_000_000, (t2 - t1) / 1_000_000);
            if (order.equals("increasing")) path = root;
        }

        try {
            deleteRecursive(path, n - 1);
            System.out.println("recursive delete of the deepest key, default stack: done");
        } catch (StackOverflowError e) {
            System.out.println("recursive delete of the deepest key, default stack: StackOverflowError");
        }
        final Node tree = path;
        Thread big = new Thread(null, () -> deleteRecursive(tree, n - 1), "big-stack", 256L << 20);
        big.start();
        big.join();
        System.out.printf("the same delete on a thread with a 256 MB stack: done, height now %,d%n", height(tree));
        deleteIterative(tree, n - 2);
        System.out.printf("iterative delete of the next deepest key: done, height now %,d%n", height(tree));
    }
}
