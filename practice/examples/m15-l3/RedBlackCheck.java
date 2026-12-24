import java.util.*;

// Lesson 15.3 · Red-black insertion as TreeMap does it (JDK 21 TreeMap.put and fixAfterInsertion,
// the textbook algorithm of Cormen, Leiserson and Rivest), rewritten here so the colours can be
// printed. It checks the four red-black properties after the inserts and prints the heights.
// Run: java --source 21 RedBlackCheck.java
public class RedBlackCheck {
    static final boolean RED = false, BLACK = true;     // the same encoding as TreeMap.Entry.color

    static final class Node {
        int key;
        Node left, right, parent;
        boolean color = BLACK;
        Node(int key, Node parent) { this.key = key; this.parent = parent; }
    }

    Node root;
    int rotations, recolourings;

    void put(int key) {
        if (root == null) { root = new Node(key, null); return; }
        Node p = root, parent;
        do {
            parent = p;
            if (key < p.key) p = p.left;
            else if (key > p.key) p = p.right;
            else return;
        } while (p != null);
        Node x = new Node(key, parent);
        if (key < parent.key) parent.left = x; else parent.right = x;
        fixAfterInsertion(x);
    }

    static boolean colorOf(Node n) { return n == null ? BLACK : n.color; }   // null links count as black

    void fixAfterInsertion(Node x) {
        x.color = RED;                                                         // a new node is red
        while (x != root && x.parent.color == RED) {                           // two reds in a row
            Node p = x.parent, g = p.parent;
            boolean leftSide = p == g.left;
            Node uncle = leftSide ? g.right : g.left;
            if (colorOf(uncle) == RED) {                                       // red uncle: recolour, move up
                p.color = BLACK; uncle.color = BLACK; g.color = RED;
                recolourings++;
                x = g;
            } else {                                                           // black uncle: rotate, done
                if (x == (leftSide ? p.right : p.left)) { x = p; rotate(x, leftSide); }
                x.parent.color = BLACK;
                x.parent.parent.color = RED;
                rotate(x.parent.parent, !leftSide);
            }
        }
        root.color = BLACK;
    }

    void rotate(Node p, boolean left) {                                        // left: p's right child moves up
        rotations++;
        Node c = left ? p.right : p.left;
        if (left) { p.right = c.left; if (c.left != null) c.left.parent = p; }
        else { p.left = c.right; if (c.right != null) c.right.parent = p; }
        c.parent = p.parent;
        if (p.parent == null) root = c;
        else if (p.parent.left == p) p.parent.left = c;
        else p.parent.right = c;
        if (left) c.left = p; else c.right = p;
        p.parent = c;
    }

    // Returns the black height of n's subtree, checking properties 3 and 4 on the way.
    static int blackHeight(Node n) {
        if (n == null) return 0;
        if (n.color == RED && (colorOf(n.left) == RED || colorOf(n.right) == RED)) throw new IllegalStateException("red node with a red child");
        int l = blackHeight(n.left), r = blackHeight(n.right);
        if (l != r) throw new IllegalStateException("black heights differ below " + n.key);
        return l + (n.color == BLACK ? 1 : 0);
    }

    static int height(Node n) { return n == null ? -1 : 1 + Math.max(height(n.left), height(n.right)); }

    static String shape(Node n) {
        if (n == null) return "-";
        String me = n.key + (n.color == RED ? "R" : "B");
        if (n.left == null && n.right == null) return me;
        return me + "(" + shape(n.left) + ", " + shape(n.right) + ")";
    }

    public static void main(String[] args) {
        RedBlackCheck small = new RedBlackCheck();
        for (int t : new int[]{5100, 3200, 7400, 2100, 4300, 6200, 8500, 4000, 4600}) small.put(t);
        System.out.println("nine trains: " + shape(small.root));
        System.out.println("  root black: " + (small.root.color == BLACK) + ", black height " + blackHeight(small.root)
                + ", height " + height(small.root));

        for (int n : new int[]{15, 10_000}) {
            RedBlackCheck rb = new RedBlackCheck();
            for (int k = 1; k <= n; k++) rb.put(k);                            // increasing order
            System.out.printf("1..%d in increasing order: black height %d, height %d (bound 2 log2(n + 1) = %.1f), %d rotations, %d recolourings%n",
                    n, blackHeight(rb.root), height(rb.root), 2 * Math.log(n + 1) / Math.log(2), rb.rotations, rb.recolourings);
            if (n == 15) System.out.println("  " + shape(rb.root));
        }
    }
}
