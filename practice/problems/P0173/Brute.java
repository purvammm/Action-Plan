import java.util.*;

class Brute {
    // Copies the whole in-order sequence into a list up front and walks an index along it.
    // Obviously right, O(1) per call, but O(n) memory instead of O(h).
    private final List<Integer> values = new ArrayList<>();
    private int index = 0;

    public Brute(TreeNode root) {
        inorder(root);
    }

    private void inorder(TreeNode node) {
        if (node == null) return;
        inorder(node.left);
        values.add(node.val);
        inorder(node.right);
    }

    public int next() {
        return values.get(index++);
    }

    public boolean hasNext() {
        return index < values.size();
    }
}
