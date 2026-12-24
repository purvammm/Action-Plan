// Wrong version w2 of P0098: Integer.MIN_VALUE and MAX_VALUE as 'no bound' (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isValidBST(TreeNode root) {
        return valid(root, Integer.MIN_VALUE, Integer.MAX_VALUE);   // these are legal node values
    }

    // Returns true when node's subtree is a search tree whose values all lie strictly between lo
    // and hi, the window that node's ancestors allow.
    private boolean valid(TreeNode node, long lo, long hi) {
        if (node == null) return true;
        if (node.val <= lo || node.val >= hi) return false;       // outside the window
        return valid(node.left, lo, node.val)                     // left: everything below this value
            && valid(node.right, node.val, hi);                   // right: everything above it
    }
}
