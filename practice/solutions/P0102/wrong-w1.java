// Wrong version w1 of P0102: Re-reading queue.size() in the loop condition (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> levels = new ArrayList<>();
        if (root == null) return levels;                       // ArrayDeque refuses null
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        // Invariant: at the top of the loop the queue holds exactly the nodes of the next level,
        // left to right, and levels holds the values of every level above it.
        while (!queue.isEmpty()) {
            List<Integer> level = new ArrayList<>();
            for (int i = 0; i < queue.size(); i++) {          // the size changes while children join
                TreeNode node = queue.poll();
                level.add(node.val);
                if (node.left != null) queue.add(node.left);   // children join the back:
                if (node.right != null) queue.add(node.right); // they form the next level
            }
            levels.add(level);
        }
        return levels;
    }
}
