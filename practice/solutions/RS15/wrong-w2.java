// Wrong version w2 of RS15: Returning the zone's own revenue (generated from the reference by tools/run-java.mjs)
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
        return node.val;                                   // only this zone's revenue
    }
}
