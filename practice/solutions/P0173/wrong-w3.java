// Wrong version w3 of P0173: Searching for the successor from the root on every call (generated from the reference by tools/run-java.mjs)
import java.util.*;

class BSTIterator {
    private final TreeNode root;
    private final int max;                     // the largest value in the tree
    private long last = Long.MIN_VALUE;        // the value returned most recently

    public BSTIterator(TreeNode root) {
        this.root = root;
        TreeNode node = root;
        while (node.right != null) node = node.right;
        max = node.val;
    }

    public int next() {
        TreeNode node = root, best = null;     // the smallest value above last: O(h) per call
        while (node != null) {
            if (node.val > last) { best = node; node = node.left; }
            else node = node.right;
        }
        last = best.val;
        return best.val;
    }

    public boolean hasNext() {
        return last < max;
    }
}
