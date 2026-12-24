import java.util.*;

class BSTIterator {
    // Invariant: the values not yet returned are, in increasing order, each stacked node (from
    // the top down) followed by the values of its right subtree. So the top is always the next
    // value, and the stack never holds more than one root-to-node path.
    private final ArrayDeque<TreeNode> stack = new ArrayDeque<>();

    public BSTIterator(TreeNode root) {
        pushLeftPath(root);                   // the smallest value is at the bottom of the left path
        Trace.row("call", "BSTIterator(root)", "returns", "", "stack (top first)", values()); // @trace
    }

    public int next() {
        TreeNode node = stack.pop();          // the smallest value not yet returned
        pushLeftPath(node.right);             // its successor is the leftmost node of its right subtree
        Trace.row("call", "next()", "returns", node.val, "stack (top first)", values()); // @trace
        return node.val;
    }

    public boolean hasNext() {
        Trace.row("call", "hasNext()", "returns", !stack.isEmpty(), "stack (top first)", values()); // @trace
        return !stack.isEmpty();
    }

    private void pushLeftPath(TreeNode node) {
        while (node != null) {
            stack.push(node);
            node = node.left;
        }
    }

    private List<Integer> values() { List<Integer> v = new ArrayList<>(); for (TreeNode t : stack) v.add(t.val); return v; } // @trace
}
