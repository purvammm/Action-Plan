// Wrong version w1 of P0543: Returning the path through the node instead of one arm (generated from the reference by tools/run-java.mjs)
class Solution {
    private int best;                                  // edges on the longest path found so far

    public int diameterOfBinaryTree(TreeNode root) {
        best = 0;                                      // reset: the field outlives one call
        height(root);
        return best;
    }

    // Returns the height of node's subtree: the number of nodes on its longest downward path
    // (0 for an empty subtree). On the way it records in best the longest path that bends at node.
    private int height(TreeNode node) {
        if (node == null) return 0;
        int left = height(node.left);                  // the deepest arm on each side
        int right = height(node.right);
        best = Math.max(best, left + right);           // down both arms: left + right edges
        return 1 + left + right;                       // the whole bent path, handed up
    }
}
