class Brute {
    // Every downward path: try every node as the start and walk down from it with a running
    // long sum. O(n·h) time: about n^2/2 steps on a chain.
    public int pathSum(TreeNode root, int targetSum) {
        if (root == null) return 0;
        return from(root, 0L, targetSum) + pathSum(root.left, targetSum) + pathSum(root.right, targetSum);
    }

    // Paths that start at the chosen start node and end at node or below; sum covers the part above node.
    private int from(TreeNode node, long sum, int target) {
        if (node == null) return 0;
        sum += node.val;
        return (sum == target ? 1 : 0) + from(node.left, sum, target) + from(node.right, sum, target);
    }
}
