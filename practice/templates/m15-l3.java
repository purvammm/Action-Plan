import java.util.*;

// An AVL tree: a search tree in which every node's two subtrees differ in height by at most one.
// Invariant after every insert or delete returns: (1) the search-tree order; (2) every node's
// height field is 1 + the larger child height (a leaf has height 1, null 0); (3) every node's
// balance factor height(left) - height(right) is -1, 0 or +1. So the height is at most about
// 1.44 log2 n, and search, insert and delete are O(log n).
class AvlTree {
    static final class Node {
        int key, height = 1;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    Node root;

    void insert(int key) { root = insert(root, key); }
    void delete(int key) { root = delete(root, key); }

    static int height(Node n) { return n == null ? 0 : n.height; }
    static int balance(Node n) { return height(n.left) - height(n.right); }
    static void update(Node n) { n.height = 1 + Math.max(height(n.left), height(n.right)); }

    // Rotations keep the in-order sequence: x < (x.right subtree) < y in both shapes.
    static Node rotateRight(Node y) {
        Node x = y.left;
        y.left = x.right;
        x.right = y;
        update(y);                              // y is now below x: update it first
        update(x);
        return x;
    }

    static Node rotateLeft(Node x) {
        Node y = x.right;
        x.right = y.left;
        y.left = x;
        update(x);
        update(y);
        return y;
    }

    // Called on the way back up from every insert and delete.
    static Node rebalance(Node n) {
        update(n);
        int b = balance(n);
        if (b > 1) {                                                  // the left side is two taller
            if (balance(n.left) < 0) n.left = rotateLeft(n.left);     // left-right: straighten first
            return rotateRight(n);                                    // left-left
        }
        if (b < -1) {                                                 // the right side is two taller
            if (balance(n.right) > 0) n.right = rotateRight(n.right); // right-left: straighten first
            return rotateLeft(n);                                     // right-right
        }
        return n;
    }

    static Node insert(Node n, int key) {
        if (n == null) return new Node(key);
        if (key < n.key) n.left = insert(n.left, key);
        else if (key > n.key) n.right = insert(n.right, key);
        else return n;                                                // present: nothing changes
        return rebalance(n);
    }

    // The delete of lesson 15.1 (successor copy), rebalancing every node on the way back up.
    static Node delete(Node n, int key) {
        if (n == null) return null;
        if (key < n.key) n.left = delete(n.left, key);
        else if (key > n.key) n.right = delete(n.right, key);
        else if (n.left == null || n.right == null) return n.left != null ? n.left : n.right;
        else {
            Node s = n.right;
            while (s.left != null) s = s.left;
            n.key = s.key;
            n.right = delete(n.right, s.key);
        }
        return rebalance(n);
    }

    static boolean contains(Node n, int key) {
        while (n != null && n.key != key) n = key < n.key ? n.left : n.right;
        return n != null;
    }
}

// The everyday Java version: a sorted multiset on TreeMap (a red-black tree), O(log n) per call.
class OrderedMultiset {
    private final TreeMap<Integer, Integer> count = new TreeMap<>();
    private int size;

    void add(int x) { count.merge(x, 1, Integer::sum); size++; }

    boolean removeOne(int x) {
        Integer c = count.get(x);
        if (c == null) return false;
        if (c == 1) count.remove(x); else count.put(x, c - 1);
        size--;
        return true;
    }

    int size() { return size; }
    Integer min() { return count.isEmpty() ? null : count.firstKey(); }   // boxed: null when empty
    Integer max() { return count.isEmpty() ? null : count.lastKey(); }
    Integer floor(int x) { return count.floorKey(x); }                     // largest key <= x, or null
    Integer ceiling(int x) { return count.ceilingKey(x); }                 // smallest key >= x, or null
    // Not here: "how many below x" or "the k-th key" in O(log n). TreeMap keeps no subtree sizes,
    // and count.headMap(x).size() iterates the view, O(k). Use a Fenwick tree over compressed
    // values (lesson 24.2) or an order-statistic tree.
}
