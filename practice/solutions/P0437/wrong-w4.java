// Wrong version w4 of P0437: Counting only paths that start at the root (generated from the reference by tools/run-java.mjs)
class Solution {
    public int pathSum(TreeNode root, int targetSum) {
        return fromRoot(root, 0L, targetSum);           // every path starts at the root
    }

    private int fromRoot(TreeNode node, long sum, int target) {
        if (node == null) return 0;
        sum += node.val;
        return (sum == target ? 1 : 0) + fromRoot(node.left, sum, target) + fromRoot(node.right, sum, target);
    }
}
