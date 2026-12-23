import java.util.*;

class Brute {
    // Level by level with a queue: the number of levels is the depth. O(n) time, O(width) space.
    public int maxDepth(TreeNode root) {
        if (root == null) return 0;
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        int levels = 0;
        while (!queue.isEmpty()) {
            levels++;
            for (int size = queue.size(); size > 0; size--) {
                TreeNode node = queue.poll();
                if (node.left != null) queue.add(node.left);
                if (node.right != null) queue.add(node.right);
            }
        }
        return levels;
    }
}
