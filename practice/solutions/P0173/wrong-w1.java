// Wrong version w1 of P0173: Pushing only the right child (generated from the reference by tools/run-java.mjs)
import java.util.*;

class BSTIterator {
    // Invariant: the values not yet returned are, in increasing order, each stacked node (from
    // the top down) followed by the values of its right subtree. So the top is always the next
    // value, and the stack never holds more than one root-to-node path.
    private final ArrayDeque<TreeNode> stack = new ArrayDeque<>();

    public BSTIterator(TreeNode root) {
        pushLeftPath(root);                   // the smallest value is at the bottom of the left path
    }

    public int next() {
        TreeNode node = stack.pop();          // the smallest value not yet returned
        if (node.right != null) stack.push(node.right);   // only the right child itself
        return node.val;
    }

    public boolean hasNext() {
        return !stack.isEmpty();
    }

    private void pushLeftPath(TreeNode node) {
        while (node != null) {
            stack.push(node);
            node = node.left;
        }
    }

}
