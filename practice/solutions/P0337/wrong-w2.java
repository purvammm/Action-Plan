// Wrong version w2 of P0337: The direct recursion without memoisation (generated from the reference by tools/run-java.mjs)
class Solution {
    public int rob(TreeNode root) {
        if (root == null) return 0;
        int take = root.val;                               // rob root: go to the grandchildren
        if (root.left != null) take += rob(root.left.left) + rob(root.left.right);
        if (root.right != null) take += rob(root.right.left) + rob(root.right.right);
        int leave = rob(root.left) + rob(root.right);      // skip root: the children are free
        return Math.max(take, leave);
    }
}
