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
            List<Integer> before = queue.stream().map(t -> t.val).toList(); // @trace
            int size = queue.size();                           // freeze the level's size first
            List<Integer> level = new ArrayList<>(size);
            for (int i = 0; i < size; i++) {
                TreeNode node = queue.poll();
                level.add(node.val);
                if (node.left != null) queue.add(node.left);   // children join the back:
                if (node.right != null) queue.add(node.right); // they form the next level
            }
            levels.add(level);
            Trace.row("level", levels.size() - 1, "queue at the start (front first)", before, "size", size, "values", level, "queue after (the next level)", queue.stream().map(t -> t.val).toList()); // @trace
        }
        return levels;
    }
}
