// Wrong version w1 of P1448: Comparing with the parent only (generated from the reference by tools/run-java.mjs)
class Solution {
    public int goodNodes(TreeNode root) {
        return count(root, Integer.MIN_VALUE);         // nothing lies above the root
    }

    // Returns the number of good nodes in node's subtree, where maxAbove is the largest value on
    // the path from the root down to node's parent (Integer.MIN_VALUE for the root).
    private int count(TreeNode node, int maxAbove) {
        if (node == null) return 0;
        int good = node.val >= maxAbove ? 1 : 0;       // good: nothing above it is larger
        int maxHere = node.val;                        // only the parent's value is passed down
        return good + count(node.left, maxHere) + count(node.right, maxHere);
    }
}
