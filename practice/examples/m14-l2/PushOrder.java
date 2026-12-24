// Lesson 14.2 · Try it: an iterative preorder that pushes the left child before the right one.
// Run: java --source 21 PushOrder.java
import java.util.*;

public class PushOrder {
    static List<Integer> preLeftFirst(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            order.add(node.val);
            if (node.left != null) stack.push(node.left);     // the left child goes in first,
            if (node.right != null) stack.push(node.right);   // so the right one comes out first
        }
        return order;
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(1,
                new TreeNode(2, new TreeNode(4), new TreeNode(5)),
                new TreeNode(3));
        System.out.println(preLeftFirst(root));
    }
}

class TreeNode {
    int val;
    TreeNode left;
    TreeNode right;
    TreeNode() {}
    TreeNode(int val) { this.val = val; }
    TreeNode(int val, TreeNode left, TreeNode right) {
        this.val = val;
        this.left = left;
        this.right = right;
    }
}
