class Solution {
    // Returns the depth of the subtree rooted at root: the number of nodes on its longest
    // downward path (0 for an empty subtree).
    public int maxDepth(TreeNode root) {
        if (root == null) return 0;                    // an empty subtree has depth 0
        int left = maxDepth(root.left);                // trust the calls: the depth of each subtree
        int right = maxDepth(root.right);
        int depth = 1 + Math.max(left, right);         // this node, then the deeper side
        Trace.row("node", root.val, "left depth", left, "right depth", right, "returns", depth); // @trace
        return depth;
    }
}
