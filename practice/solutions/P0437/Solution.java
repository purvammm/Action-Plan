import java.util.*;

class Solution {
    public int pathSum(TreeNode root, int targetSum) {
        Map<Long, Integer> prefixCount = new HashMap<>();
        prefixCount.put(0L, 1);                                    // the empty prefix above the root
        return count(root, 0L, targetSum, prefixCount);
    }

    // Returns the number of downward paths with sum target that end in node's subtree.
    // prefixCount holds exactly the prefix sums of the path from the root down to node's parent
    // (with the empty prefix 0), counted with multiplicity; sumAbove is the sum of that whole path.
    private int count(TreeNode node, long sumAbove, int target, Map<Long, Integer> prefixCount) {
        if (node == null) return 0;
        long sum = sumAbove + node.val;                            // long: up to 1000 * 10^9
        int paths = prefixCount.getOrDefault(sum - target, 0);     // paths that end at node
        prefixCount.merge(sum, 1, Integer::sum);                   // node's prefix, visible below it
        Trace.row("node", node.val, "prefix sum", sum, "looks for", sum - target, "paths ending here", paths, "prefixes on the path", new TreeMap<>(prefixCount)); // @trace
        paths += count(node.left, sum, target, prefixCount);
        paths += count(node.right, sum, target, prefixCount);
        if (prefixCount.merge(sum, -1, Integer::sum) == 0) prefixCount.remove(sum);   // leaving: undo
        return paths;
    }
}
