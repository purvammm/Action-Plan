// Wrong version w1 of P0098: Comparing each node only with its children (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isValidBST(TreeNode root) {
        if (root == null) return true;
        if (root.left != null && root.left.val >= root.val) return false;    // only parent and child
        if (root.right != null && root.right.val <= root.val) return false;
        return isValidBST(root.left) && isValidBST(root.right);
    }
}
