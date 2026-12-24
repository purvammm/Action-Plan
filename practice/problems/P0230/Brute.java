import java.util.*;

class Brute {
    // Ignores the order the tree already has: collect every value, sort, and index.
    // O(n log n) time, O(n) memory.
    public int kthSmallest(TreeNode root, int k) {
        List<Integer> values = new ArrayList<>();
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            values.add(node.val);
            if (node.left != null) stack.push(node.left);
            if (node.right != null) stack.push(node.right);
        }
        Collections.sort(values);
        return values.get(k - 1);
    }
}
