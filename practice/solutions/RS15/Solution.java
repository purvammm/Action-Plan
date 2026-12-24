class Solution {
    private int count;                                     // zones found so far

    public int countZonesAboveSubtree(TreeNode root) {
        count = 0;                                         // reset: the field outlives one call
        maxOf(root);
        return count;
    }

    // Contract (the invariant of the recursion): maxOf(node) returns the largest revenue in
    // node's subtree, node included, and Integer.MIN_VALUE for an empty subtree (every revenue
    // is at least -10^9, so that value is below all of them). When it returns, count includes
    // every zone in node's subtree that earns more than everything below it.
    private int maxOf(TreeNode node) {
        if (node == null) return Integer.MIN_VALUE;        // nothing below: any revenue beats it
        int below = Math.max(maxOf(node.left), maxOf(node.right));   // the best revenue under node
        if (node.val > below) count++;                     // strictly greater; a leaf always counts
        Trace.row("zone", node.val, "best below", below == Integer.MIN_VALUE ? "none" : below, "counted", node.val > below, "count", count, "returns", Math.max(node.val, below)); // @trace
        return Math.max(node.val, below);                  // the parent needs the whole subtree's best
    }
}
