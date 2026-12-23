// Wrong version w2 of P0104: Counting edges instead of nodes (generated from the reference by tools/run-java.mjs)
class Solution {
    // Returns the depth of the subtree rooted at root: the number of nodes on its longest
    // downward path (0 for an empty subtree).
    public int maxDepth(TreeNode root) {
        if (root == null) return -1;                   // height in edges: a leaf gets 0
        int left = maxDepth(root.left);                // trust the calls: the depth of each subtree
        int right = maxDepth(root.right);
        int depth = 1 + Math.max(left, right);         // this node, then the deeper side
        return depth;
    }
}
