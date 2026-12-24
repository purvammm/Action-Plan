// Wrong version w1 of P0236: Passing up the left report without checking both sides (generated from the reference by tools/run-java.mjs)
class Solution {
    // Returns the lowest common ancestor of p and q if both are in root's subtree, p or q itself
    // if only that one is, and null if neither is.
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        if (root == null || root == p || root == q) return root;   // nothing here, or a target
        TreeNode left = lowestCommonAncestor(root.left, p, q);
        TreeNode right = lowestCommonAncestor(root.right, p, q);
        return left != null ? left : right;                        // what was found below, or null
    }
}
