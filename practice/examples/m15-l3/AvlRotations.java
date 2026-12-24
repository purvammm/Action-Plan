// Lesson 15.3 · AVL inserts one by one, printing every rotation and the tree after each insert.
// Run: java --source 21 AvlRotations.java
public class AvlRotations {
    static final class Node {
        int key, height = 1;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static int h(Node n) { return n == null ? 0 : n.height; }
    static void update(Node n) { n.height = 1 + Math.max(h(n.left), h(n.right)); }
    static Node rotateRight(Node y) { System.out.print(" [right rotation at " + y.key + "]"); Node x = y.left; y.left = x.right; x.right = y; update(y); update(x); return x; }
    static Node rotateLeft(Node x) { System.out.print(" [left rotation at " + x.key + "]"); Node y = x.right; x.right = y.left; y.left = x; update(x); update(y); return y; }

    static Node insert(Node n, int key) {
        if (n == null) return new Node(key);
        if (key < n.key) n.left = insert(n.left, key);
        else if (key > n.key) n.right = insert(n.right, key);
        else return n;
        update(n);
        int b = h(n.left) - h(n.right);
        if (b > 1) { if (h(n.left.left) < h(n.left.right)) n.left = rotateLeft(n.left); return rotateRight(n); }
        if (b < -1) { if (h(n.right.right) < h(n.right.left)) n.right = rotateRight(n.right); return rotateLeft(n); }
        return n;
    }

    static String shape(Node n) {
        if (n == null) return "-";
        if (n.left == null && n.right == null) return String.valueOf(n.key);
        return n.key + "(" + shape(n.left) + ", " + shape(n.right) + ")";
    }

    public static void main(String[] args) {
        Node root = null;
        for (int key : new int[]{40, 20, 60, 10, 30, 25}) {
            System.out.print("insert " + key + ":");
            root = insert(root, key);
            System.out.println(" " + shape(root));
        }
    }
}
