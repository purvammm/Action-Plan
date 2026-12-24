// Wrong version w3 of P0124: Always taking both arms, even negative ones (generated from the reference by tools/run-java.mjs)
class Solution {
    private int best;                                  // the largest path sum found so far

    public int maxPathSum(TreeNode root) {
        best = Integer.MIN_VALUE;                      // the answer may be negative
        gain(root);
        return best;
    }

    // Returns the largest sum of a downward path that starts at node (node plus at most one
    // child's arm), and records in best the largest path that bends at node.
    private int gain(TreeNode node) {
        if (node == null) return 0;
        int left = gain(node.left);                    // a negative arm is always taken
        int right = gain(node.right);
        best = Math.max(best, node.val + left + right);    // the path that bends here
        return node.val + Math.max(left, right);       // a parent can extend only one arm
    }
}
