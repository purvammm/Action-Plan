import java.util.*;

// Lesson 15.1 · Search, insert and delete in a binary search tree of Rail Saathi train numbers.
// Run: java --source 21 BstBasics.java
public class BstBasics {
    static final class Node {
        int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    // Invariant: for every node, keys in its left subtree < node.key < keys in its right subtree.
    static Node insert(Node node, int key) {
        if (node == null) return new Node(key);                 // the empty spot where the search ends
        if (key < node.key) node.left = insert(node.left, key);
        else if (key > node.key) node.right = insert(node.right, key);
        return node;                                             // equal: already present, nothing changes
    }

    static List<Integer> searchPath(Node node, int key) {
        List<Integer> path = new ArrayList<>();
        while (node != null) {
            path.add(node.key);
            if (key == node.key) return path;
            node = key < node.key ? node.left : node.right;
        }
        path.add(null);                                          // fell off the tree: the key is absent
        return path;
    }

    static Node delete(Node node, int key) {
        if (node == null) return null;
        if (key < node.key) { node.left = delete(node.left, key); return node; }
        if (key > node.key) { node.right = delete(node.right, key); return node; }
        if (node.left == null) return node.right;                // no child, or only a right child
        if (node.right == null) return node.left;                // only a left child
        Node successor = node.right;                             // two children: the smallest key on the right
        while (successor.left != null) successor = successor.left;
        System.out.println("  " + key + " has two children; its in-order successor is " + successor.key);
        node.key = successor.key;
        node.right = delete(node.right, successor.key);          // the successor has no left child: an easy case
        return node;
    }

    static void inorder(Node node, List<Integer> out) {
        if (node == null) return;
        inorder(node.left, out);
        out.add(node.key);
        inorder(node.right, out);
    }

    static String shape(Node n) {                              // key(left, right); "-" is an empty subtree
        if (n == null) return "-";
        if (n.left == null && n.right == null) return String.valueOf(n.key);
        return n.key + "(" + shape(n.left) + ", " + shape(n.right) + ")";
    }

    static void show(String what, Node root) {
        List<Integer> sorted = new ArrayList<>();
        inorder(root, sorted);
        System.out.println(what);
        System.out.println("  tree:     " + shape(root));
        System.out.println("  in-order: " + sorted);
    }

    public static void main(String[] args) {
        Node root = null;
        for (int train : new int[]{5100, 3200, 7400, 2100, 4300, 6200, 8500, 4000, 4600}) root = insert(root, train);
        show("Nine trains inserted:", root);
        System.out.println("search 4600: path " + searchPath(root, 4600));
        System.out.println("search 4500: path " + searchPath(root, 4500));
        root = insert(root, 4500);
        show("insert 4500 (it goes where the search fell off):", root);
        System.out.println("delete 3200:");
        root = delete(root, 3200);
        show("after deleting 3200 (two children):", root);
        root = delete(root, 4600);
        show("delete 4600 (one child, 4500, moves up):", root);
        root = delete(root, 2100);
        show("delete 2100 (a leaf):", root);
        System.out.println("delete 5100, the root:");
        root = delete(root, 5100);
        show("after deleting the root:", root);
        root = delete(root, 9999);
        show("delete 9999 (absent, nothing changes):", root);
    }
}
