import java.util.*;

// Lesson 15.2 · Using the order of a search tree: an in-order iterator with O(h) memory, successor
// and predecessor from the root, the lowest common ancestor, and balanced trees from sorted data.
// Run: java --source 21 OrderedWalks.java
public class OrderedWalks {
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

    // The stack holds the left spine of the part not yet returned, smallest on top.
    static final class InOrder {
        final Deque<Node> stack = new ArrayDeque<>();
        int most = 0;
        InOrder(Node root) { pushLeft(root); }
        boolean hasNext() { return !stack.isEmpty(); }
        int next() {
            Node n = stack.pop();
            pushLeft(n.right);
            return n.key;
        }
        void pushLeft(Node n) {
            for (; n != null; n = n.left) stack.push(n);
            most = Math.max(most, stack.size());
        }
        List<Integer> keys() {                           // the stack, top first
            List<Integer> out = new ArrayList<>();
            for (Node n : stack) out.add(n.key);
            return out;
        }
    }

    // Smallest key > x, walking from the root. Every left turn passes a key larger than x.
    static Integer successor(Node n, int x) {
        Integer best = null;
        while (n != null) {
            if (x < n.key) { best = n.key; n = n.left; }
            else n = n.right;
        }
        return best;
    }

    // Largest key < x, the mirror image.
    static Integer predecessor(Node n, int x) {
        Integer best = null;
        while (n != null) {
            if (x > n.key) { best = n.key; n = n.right; }
            else n = n.left;
        }
        return best;
    }

    // Lowest common ancestor of two keys in the tree: the first node where their paths split.
    static int lca(Node n, int p, int q) {
        while (true) {
            if (p < n.key && q < n.key) n = n.left;
            else if (p > n.key && q > n.key) n = n.right;
            else return n.key;
        }
    }

    // The middle key at the root, recursively: a balanced tree from sorted keys (LeetCode 108).
    static Node build(int[] sorted, int lo, int hi) {
        if (lo > hi) return null;
        int mid = lo + (hi - lo) / 2;
        Node n = new Node(sorted[mid]);
        n.left = build(sorted, lo, mid - 1);
        n.right = build(sorted, mid + 1, hi);
        return n;
    }

    static int height(Node n) { return n == null ? -1 : 1 + Math.max(height(n.left), height(n.right)); }

    static String shape(Node n) {
        if (n == null) return "-";
        if (n.left == null && n.right == null) return String.valueOf(n.key);
        return n.key + "(" + shape(n.left) + ", " + shape(n.right) + ")";
    }

    public static void main(String[] args) {
        Node root = null;
        for (int t : new int[]{5100, 3200, 7400, 2100, 4300, 6200, 8500, 4000, 4600}) root = insert(root, t);
        System.out.println("tree: " + shape(root) + ", height " + height(root));

        InOrder it = new InOrder(root);
        System.out.println("constructor: stack " + it.keys());
        for (int k = 1; it.hasNext(); k++) {
            int key = it.next();
            System.out.println("next() #" + k + " = " + key + ", stack " + it.keys());
        }
        System.out.println("largest stack: " + it.most + " nodes for 9 keys");

        System.out.println("successor(4300) = " + successor(root, 4300) + ", successor(4600) = " + successor(root, 4600)
                + ", successor(8500) = " + successor(root, 8500) + ", successor(4450) = " + successor(root, 4450));
        System.out.println("predecessor(6200) = " + predecessor(root, 6200) + ", predecessor(2100) = " + predecessor(root, 2100));
        System.out.println("lca(4000, 4600) = " + lca(root, 4000, 4600) + ", lca(2100, 4600) = " + lca(root, 2100, 4600)
                + ", lca(4000, 8500) = " + lca(root, 4000, 8500) + ", lca(4300, 4600) = " + lca(root, 4300, 4600));

        int[] sorted = new int[15];
        for (int i = 0; i < 15; i++) sorted[i] = 1000 + 500 * i;
        Node balanced = build(sorted, 0, sorted.length - 1);
        System.out.println("15 sorted keys -> " + shape(balanced) + ", height " + height(balanced));

        Node path = null;
        for (int t : new int[]{2100, 3200, 4000, 4300, 4600, 5100, 6200}) path = insert(path, t);
        List<Integer> keys = new ArrayList<>();
        for (InOrder walk = new InOrder(path); walk.hasNext(); ) keys.add(walk.next());
        int[] arr = keys.stream().mapToInt(Integer::intValue).toArray();
        Node rebuilt = build(arr, 0, arr.length - 1);
        System.out.println("sorted inserts: height " + height(path) + "; rebuilt from its in-order: "
                + shape(rebuilt) + ", height " + height(rebuilt));
    }
}
