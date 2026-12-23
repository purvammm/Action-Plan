// Wrong version w3 of P0104: Breadth-first search that counts nodes, not levels (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxDepth(TreeNode root) {
        if (root == null) return 0;
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        int depth = 0;
        while (!queue.isEmpty()) {
            TreeNode node = queue.poll();
            depth++;                                   // once per node, not once per level
            if (node.left != null) queue.add(node.left);
            if (node.right != null) queue.add(node.right);
        }
        return depth;
    }
}
