class Solution {
    private int best;                                  // the largest path sum found so far

    public int maxPathSum(TreeNode root) {
        best = Integer.MIN_VALUE;                      // the answer may be negative
        gain(root);
        return best;
    }

    // Returns the largest sum of a downward path that starts at node (node plus at most one
    // child's arm), and records in best the largest path that bends at node.
    private int gain(TreeNode node) {
        if (node == null) return 0;
        int left = Math.max(0, gain(node.left));       // an arm that would lower the sum is dropped
        int right = Math.max(0, gain(node.right));
        best = Math.max(best, node.val + left + right);    // the path that bends here
        Trace.row("node", node.val, "left arm (≥ 0)", left, "right arm (≥ 0)", right, "path bending here", node.val + left + right, "best", best, "returns", node.val + Math.max(left, right)); // @trace
        return node.val + Math.max(left, right);       // a parent can extend only one arm
    }
}
