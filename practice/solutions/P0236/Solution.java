class Solution {
    // Returns the lowest common ancestor of p and q if both are in root's subtree, p or q itself
    // if only that one is, and null if neither is.
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        if (root != null && (root == p || root == q)) Trace.row("node", root.val, "left returns", "not searched", "right returns", "not searched", "returns", root.val); // @trace
        if (root == null || root == p || root == q) return root;   // nothing here, or a target
        TreeNode left = lowestCommonAncestor(root.left, p, q);
        TreeNode right = lowestCommonAncestor(root.right, p, q);
        Trace.row("node", root.val, "left returns", left == null ? "null" : left.val, "right returns", right == null ? "null" : right.val, "returns", left != null && right != null ? root.val : left != null ? left.val : right != null ? right.val : "null"); // @trace
        if (left != null && right != null) return root;            // p and q on different sides
        return left != null ? left : right;                        // what was found below, or null
    }
}
