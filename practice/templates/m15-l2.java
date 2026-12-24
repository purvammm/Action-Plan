import java.util.*;

class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

// In-order iterator (LeetCode 173). Invariant: the stack holds the left spine of the part of the
// tree not yet returned, smallest on top, so the top is always the next key in sorted order.
// next() is O(1) amortised (every node is pushed once and popped once); memory is O(h).
class BSTIterator {
    private final Deque<TreeNode> stack = new ArrayDeque<>();

    BSTIterator(TreeNode root) { pushLeft(root); }

    boolean hasNext() { return !stack.isEmpty(); }

    int next() {
        TreeNode node = stack.pop();
        pushLeft(node.right);                        // the successor is the leftmost node on the right
        return node.val;
    }

    private void pushLeft(TreeNode node) {
        for (; node != null; node = node.left) stack.push(node);
    }
}

class OrderTemplates {
    // Smallest key > x (x need not be in the tree). Invariant: best is the smallest key > x seen
    // on the path so far, and any smaller candidate lies in node's subtree. O(h), O(1) space.
    static TreeNode successor(TreeNode node, int x) {
        TreeNode best = null;
        while (node != null) {
            if (x < node.val) { best = node; node = node.left; }   // a candidate; look for a smaller one
            else node = node.right;                              // what varies: x <= node.val for "ceiling"
        }
        return best;
    }

    // Largest key < x: the mirror image.
    static TreeNode predecessor(TreeNode node, int x) {
        TreeNode best = null;
        while (node != null) {
            if (x > node.val) { best = node; node = node.right; }
            else node = node.left;
        }
        return best;
    }

    // Lowest common ancestor of two keys that are in the tree (LeetCode 235): the first node on
    // the path from the root where p and q are not on the same side. O(h), O(1) space.
    static TreeNode lca(TreeNode node, int p, int q) {
        while (true) {
            if (p < node.val && q < node.val) node = node.left;
            else if (p > node.val && q > node.val) node = node.right;
            else return node;                                    // they split here, or one of them is here
        }
    }

    // A balanced tree from sorted, distinct keys (LeetCode 108): the middle key at the root.
    // Height floor(log2 n); O(n) time, O(log n) recursion depth.
    static TreeNode build(int[] sorted, int lo, int hi) {
        if (lo > hi) return null;
        int mid = lo + (hi - lo) / 2;
        TreeNode node = new TreeNode(sorted[mid]);
        node.left = build(sorted, lo, mid - 1);
        node.right = build(sorted, mid + 1, hi);
        return node;
    }

    // Rebalance any search tree (LeetCode 1382): in-order into an array, then build. O(n) time and space.
    static TreeNode rebalance(TreeNode root) {
        List<Integer> keys = new ArrayList<>();
        for (BSTIterator it = new BSTIterator(root); it.hasNext(); ) keys.add(it.next());
        int[] sorted = keys.stream().mapToInt(Integer::intValue).toArray();
        return build(sorted, 0, sorted.length - 1);
    }
}
