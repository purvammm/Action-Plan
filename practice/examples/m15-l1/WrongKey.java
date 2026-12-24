import java.util.*;

// Lesson 15.1 · Deleting a node with two children: which key must the second deletion remove?
// Run: java --source 21 WrongKey.java
public class WrongKey {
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

    static Node delete(Node n, int key, boolean buggy) {
        if (n == null) return null;
        if (key < n.key) n.left = delete(n.left, key, buggy);
        else if (key > n.key) n.right = delete(n.right, key, buggy);
        else if (n.left == null) return n.right;
        else if (n.right == null) return n.left;
        else {
            Node s = n.right;
            while (s.left != null) s = s.left;
            n.key = s.key;
            if (buggy) n.right = delete(n.right, key, true);        // the line under test
            else n.right = delete(n.right, s.key, false);
        }
        return n;
    }

    static void inorder(Node n, List<Integer> out) {
        if (n == null) return;
        inorder(n.left, out);
        out.add(n.key);
        inorder(n.right, out);
    }

    public static void main(String[] args) {
        for (boolean buggy : new boolean[]{true, false}) {
            Node root = null;
            for (int train : new int[]{5100, 3200, 7400, 2100, 4300, 6200, 8500, 4000, 4600}) root = insert(root, train);
            root = delete(root, 3200, buggy);
            List<Integer> order = new ArrayList<>();
            inorder(root, order);
            System.out.println((buggy ? "buggy: " : "fixed: ") + order);
        }
    }
}
