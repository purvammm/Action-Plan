// Wrong version w4 of P1448: Scanning the whole path at every node (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int goodNodes(TreeNode root) {
        return count(root, new ArrayList<>());
    }

    private int count(TreeNode node, List<Integer> path) {
        if (node == null) return 0;
        boolean good = true;
        for (int v : path) if (v > node.val) { good = false; break; }   // O(depth) per node
        path.add(node.val);
        int total = (good ? 1 : 0) + count(node.left, path) + count(node.right, path);
        path.remove(path.size() - 1);
        return total;
    }
}
