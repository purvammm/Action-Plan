// Wrong version w3 of P0094: Mixing queue and stack methods on ArrayDeque (generated from the reference by tools/run-java.mjs)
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
                stack.add(node);                       // add puts it at the tail; pop takes the head
                node = node.left;
            }
            node = stack.pop();                        // its left subtree is finished
            order.add(node.val);                       // so it is next in order
            node = node.right;                         // then its right subtree
        }
        return order;
    }
}
