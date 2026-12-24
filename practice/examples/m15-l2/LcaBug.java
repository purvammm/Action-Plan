// Lesson 15.2 · The lowest common ancestor in a search tree, with one wrong operator.
// Run: java --source 21 LcaBug.java
public class LcaBug {
    static final class Node {
        int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static Node insert(Node n, int key) {
        if (n == null) return new Node(key);
        if (key < n.key) n.left = insert(n.left, key);
        else if (key > n.key) n.right = insert(n.right, key);
        return n;
    }

    static int lca(Node n, int p, int q, boolean buggy) {
        while (true) {
            if (p < n.key && q < n.key) n = n.left;
            else if (buggy ? (p > n.key || q > n.key) : (p > n.key && q > n.key)) n = n.right;
            else return n.key;
        }
    }

    public static void main(String[] args) {
        Node root = null;
        for (int t : new int[]{5100, 3200, 7400, 2100, 4300, 6200, 8500, 4000, 4600}) root = insert(root, t);
        System.out.println("buggy lca(4000, 8500) = " + lca(root, 4000, 8500, true));
        System.out.println("fixed lca(4000, 8500) = " + lca(root, 4000, 8500, false));
    }
}
