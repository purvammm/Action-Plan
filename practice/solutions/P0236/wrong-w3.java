// Wrong version w3 of P0236: Searching each side again from every node (generated from the reference by tools/run-java.mjs)
class Solution {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        TreeNode node = root;
        while (true) {
            if (node == p || node == q) return node;
            boolean pLeft = contains(node.left, p), qLeft = contains(node.left, q);
            if (pLeft && qLeft) node = node.left;             // both below on the left
            else if (!pLeft && !qLeft) node = node.right;     // both below on the right
            else return node;                                  // split here
        }
    }

    private boolean contains(TreeNode node, TreeNode target) {
        if (node == null) return false;
        return node == target || contains(node.left, target) || contains(node.right, target);
    }
}
