class Solution {
    // The best total for one subtree in each state of its root.
    private record Loot(int robbed, int skipped) {}

    public int rob(TreeNode root) {
        Loot best = loot(root);
        return Math.max(best.robbed(), best.skipped());
    }

    // Returns the most money in node's subtree when node is robbed and when node is left alone.
    private Loot loot(TreeNode node) {
        if (node == null) return new Loot(0, 0);       // nothing to take either way
        Loot left = loot(node.left), right = loot(node.right);
        int robbed = node.val + left.skipped() + right.skipped();          // children must be left alone
        int skipped = Math.max(left.robbed(), left.skipped())
                    + Math.max(right.robbed(), right.skipped());           // each child chooses freely
        Trace.row("node", node.val, "left (robbed, skipped)", "(" + left.robbed() + ", " + left.skipped() + ")", "right (robbed, skipped)", "(" + right.robbed() + ", " + right.skipped() + ")", "robbed", robbed, "skipped", skipped); // @trace
        return new Loot(robbed, skipped);
    }
}
