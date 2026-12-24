class Solution {
    public boolean isValidBST(TreeNode root) {
        return valid(root, Long.MIN_VALUE, Long.MAX_VALUE);       // long: wider than every int value
    }

    // Returns true when node's subtree is a search tree whose values all lie strictly between lo
    // and hi, the window that node's ancestors allow.
    private boolean valid(TreeNode node, long lo, long hi) {
        if (node == null) return true;
        Trace.row("node", node.val, "lower bound (exclusive)", lo == Long.MIN_VALUE ? "none" : lo, "upper bound (exclusive)", hi == Long.MAX_VALUE ? "none" : hi, "inside the window", node.val > lo && node.val < hi); // @trace
        if (node.val <= lo || node.val >= hi) return false;       // outside the window
        return valid(node.left, lo, node.val)                     // left: everything below this value
            && valid(node.right, node.val, hi);                   // right: everything above it
    }
}
