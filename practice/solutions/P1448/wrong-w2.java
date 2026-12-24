// Wrong version w2 of P1448: Treating ties as not good (generated from the reference by tools/run-java.mjs)
class Solution {
    public int goodNodes(TreeNode root) {
        return count(root, Integer.MIN_VALUE);         // nothing lies above the root
    }

    // Returns the number of good nodes in node's subtree, where maxAbove is the largest value on
    // the path from the root down to node's parent (Integer.MIN_VALUE for the root).
    private int count(TreeNode node, int maxAbove) {
        if (node == null) return 0;
        int good = node.val > maxAbove ? 1 : 0;        // ties are wrongly rejected
        int maxHere = Math.max(maxAbove, node.val);    // the summary its children's paths need
        return good + count(node.left, maxHere) + count(node.right, maxHere);
    }
}
