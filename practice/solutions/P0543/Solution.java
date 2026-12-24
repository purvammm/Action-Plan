class Solution {
    private int best;                                  // edges on the longest path found so far

    public int diameterOfBinaryTree(TreeNode root) {
        best = 0;                                      // reset: the field outlives one call
        height(root);
        return best;
    }

    // Returns the height of node's subtree: the number of nodes on its longest downward path
    // (0 for an empty subtree). On the way it records in best the longest path that bends at node.
    private int height(TreeNode node) {
        if (node == null) return 0;
        int left = height(node.left);                  // the deepest arm on each side
        int right = height(node.right);
        best = Math.max(best, left + right);           // down both arms: left + right edges
        Trace.row("node", node.val, "left height", left, "right height", right, "path bending here", left + right, "best", best, "returns", 1 + Math.max(left, right)); // @trace
        return 1 + Math.max(left, right);              // a parent can extend only one arm
    }
}
