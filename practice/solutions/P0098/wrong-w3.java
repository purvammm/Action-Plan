// Wrong version w3 of P0098: Letting equal values through (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isValidBST(TreeNode root) {
        return valid(root, Long.MIN_VALUE, Long.MAX_VALUE);       // long: wider than every int value
    }

    // Returns true when node's subtree is a search tree whose values all lie strictly between lo
    // and hi, the window that node's ancestors allow.
    private boolean valid(TreeNode node, long lo, long hi) {
        if (node == null) return true;
        if (node.val < lo || node.val > hi) return false;         // equal values slip through
        return valid(node.left, lo, node.val)                     // left: everything below this value
            && valid(node.right, node.val, hi);                   // right: everything above it
    }
}
