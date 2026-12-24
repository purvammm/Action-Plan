// Wrong version w1 of P0337: Robbing alternate levels (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int rob(TreeNode root) {
        int even = 0, odd = 0, depth = 0;                 // levels 0, 2, 4, ... against 1, 3, 5, ...
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            int sum = 0;
            for (int size = queue.size(); size > 0; size--) {
                TreeNode node = queue.poll();
                sum += node.val;
                if (node.left != null) queue.add(node.left);
                if (node.right != null) queue.add(node.right);
            }
            if (depth++ % 2 == 0) even += sum; else odd += sum;
        }
        return Math.max(even, odd);
    }
}
