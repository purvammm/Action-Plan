// Wrong version w2 of P0094: Recording a value on the way down (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<Integer> inorderTraversal(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        // Invariant: the full in-order equals order, then the in-order of node's subtree, then for
        // each stacked node from the top: that node and the in-order of its right subtree.
        while (node != null || !stack.isEmpty()) {
            while (node != null) {                     // go left, saving each node for later
                order.add(node.val);                   // recorded before its left subtree
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();                        // its left subtree is finished
            node = node.right;                         // then its right subtree
        }
        return order;
    }
}
