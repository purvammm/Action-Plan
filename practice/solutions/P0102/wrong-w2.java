// Wrong version w2 of P0102: push instead of add on the ArrayDeque (generated from the reference by tools/run-java.mjs)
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
            int size = queue.size();                           // freeze the level's size first
            List<Integer> level = new ArrayList<>(size);
            for (int i = 0; i < size; i++) {
                TreeNode node = queue.poll();
                level.add(node.val);
                if (node.left != null) queue.push(node.left);  // push puts it at the front
                if (node.right != null) queue.push(node.right);
            }
            levels.add(level);
        }
        return levels;
    }
}
