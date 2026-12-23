// Wrong version w1 of P0104: A leaf as the only base case (generated from the reference by tools/run-java.mjs)
class Solution {
    // Returns the depth of the subtree rooted at root: the number of nodes on its longest
    // downward path (0 for an empty subtree).
    public int maxDepth(TreeNode root) {
        if (root.left == null && root.right == null) return 1;   // a leaf; null is never handled
        int left = maxDepth(root.left);                // trust the calls: the depth of each subtree
        int right = maxDepth(root.right);
        int depth = 1 + Math.max(left, right);         // this node, then the deeper side
        return depth;
    }
}
