// Wrong version w3 of P0863: Off by one in the recursive version (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private final List<Integer> result = new ArrayList<>();

    public List<Integer> distanceK(TreeNode root, TreeNode target, int k) {
        distanceTo(root, target, k);
        return result;
    }

    // Returns the distance from node down to target (-1 if target is not below node),
    // collecting the nodes at distance k on the way.
    private int distanceTo(TreeNode node, TreeNode target, int k) {
        if (node == null) return -1;
        if (node == target) { collect(node, k); return 0; }
        int left = distanceTo(node.left, target, k);
        if (left >= 0) {
            int d = left + 1;                            // node's distance from target
            if (d == k) result.add(node.val);
            else collect(node.right, k - d);             // should be k - d - 1
            return d;
        }
        int right = distanceTo(node.right, target, k);
        if (right >= 0) {
            int d = right + 1;
            if (d == k) result.add(node.val);
            else collect(node.left, k - d);              // should be k - d - 1
            return d;
        }
        return -1;
    }

    // Adds the nodes exactly depth levels below node.
    private void collect(TreeNode node, int depth) {
        if (node == null || depth < 0) return;
        if (depth == 0) { result.add(node.val); return; }
        collect(node.left, depth - 1);
        collect(node.right, depth - 1);
    }
}
