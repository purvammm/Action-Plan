// Wrong version w1 of P0094: Recursion that drops the returned lists (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<Integer> inorderTraversal(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        if (root == null) return order;
        inorderTraversal(root.left);         // returns the left subtree's list ... which is ignored
        order.add(root.val);
        inorderTraversal(root.right);        // same here
        return order;
    }
}
