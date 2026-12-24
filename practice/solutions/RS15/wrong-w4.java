// Wrong version w4 of RS15: Recomputing each subtree's best from scratch (generated from the reference by tools/run-java.mjs)
class Solution {
    public int countZonesAboveSubtree(TreeNode root) {
        if (root == null) return 0;
        int below = Math.max(best(root.left), best(root.right));     // a fresh walk of both subtrees
        return (root.val > below ? 1 : 0) + countZonesAboveSubtree(root.left) + countZonesAboveSubtree(root.right);
    }

    private int best(TreeNode node) {
        if (node == null) return Integer.MIN_VALUE;
        return Math.max(node.val, Math.max(best(node.left), best(node.right)));
    }
}
