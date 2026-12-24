// Wrong version w4 of P0124: Recomputing the arms below every node (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxPathSum(TreeNode root) {
        if (root == null) return Integer.MIN_VALUE;
        int here = root.val + Math.max(0, arm(root.left)) + Math.max(0, arm(root.right));
        return Math.max(here, Math.max(maxPathSum(root.left), maxPathSum(root.right)));
    }

    // The best downward sum starting at node, recomputed from scratch on every call.
    private int arm(TreeNode node) {
        if (node == null) return 0;
        return node.val + Math.max(0, Math.max(arm(node.left), arm(node.right)));
    }
}
