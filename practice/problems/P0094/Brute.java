import java.util.*;

class Brute {
    // The definition, recursively: left subtree, node, right subtree.
    public List<Integer> inorderTraversal(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        walk(root, order);
        return order;
    }

    private void walk(TreeNode node, List<Integer> order) {
        if (node == null) return;
        walk(node.left, order);
        order.add(node.val);
        walk(node.right, order);
    }
}
