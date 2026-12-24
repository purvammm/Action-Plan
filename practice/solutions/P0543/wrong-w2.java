// Wrong version w2 of P0543: Assuming the longest path passes through the root (generated from the reference by tools/run-java.mjs)
class Solution {
    public int diameterOfBinaryTree(TreeNode root) {
        return height(root.left) + height(root.right);   // only paths that bend at the root
    }

    private int height(TreeNode node) {
        if (node == null) return 0;
        return 1 + Math.max(height(node.left), height(node.right));
    }
}
