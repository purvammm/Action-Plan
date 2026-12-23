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
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();                        // its left subtree is finished
            order.add(node.val);                       // so it is next in order
            Trace.row("visit", node.val, "stack (top first)", stack.stream().map(t -> t.val).toList(), "right child", node.right == null ? null : node.right.val, "order", new ArrayList<>(order)); // @trace
            node = node.right;                         // then its right subtree
        }
        return order;
    }
}
