import java.util.*;

class Brute {
    // A different characterisation: a binary tree is a search tree exactly when its in-order
    // sequence is strictly increasing. Collect it in a list, then compare neighbours.
    public boolean isValidBST(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        inorder(root, order);
        for (int i = 1; i < order.size(); i++) if (order.get(i - 1) >= order.get(i)) return false;
        return true;
    }

    private void inorder(TreeNode node, List<Integer> order) {
        if (node == null) return;
        inorder(node.left, order);
        order.add(node.val);
        inorder(node.right, order);
    }
}
