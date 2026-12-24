// Wrong version w2 of P0173: A lazy walk whose hasNext() forgets half the state (generated from the reference by tools/run-java.mjs)
import java.util.*;

class BSTIterator {
    private final ArrayDeque<TreeNode> stack = new ArrayDeque<>();
    private TreeNode cur;                      // the subtree still to be walked

    public BSTIterator(TreeNode root) {
        cur = root;                            // nothing is pushed before the first next()
    }

    public int next() {
        while (cur != null) {
            stack.push(cur);
            cur = cur.left;
        }
        TreeNode node = stack.pop();
        cur = node.right;
        return node.val;
    }

    public boolean hasNext() {
        return !stack.isEmpty();               // ignores the subtree in cur
    }
}
