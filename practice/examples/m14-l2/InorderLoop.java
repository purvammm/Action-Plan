// Lesson 14.2 · Try it: the iterative inorder whose outer loop only looks at the stack.
// Run: java --source 21 InorderLoop.java
import java.util.*;

public class InorderLoop {
    static List<Integer> buggy(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        while (!stack.isEmpty()) {                             // the stack starts empty
            while (node != null) { stack.push(node); node = node.left; }
            node = stack.pop();
            order.add(node.val);
            node = node.right;
        }
        return order;
    }

    static List<Integer> fixed(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        while (node != null || !stack.isEmpty()) {             // work is left in node or on the stack
            while (node != null) { stack.push(node); node = node.left; }
            node = stack.pop();
            order.add(node.val);
            node = node.right;
        }
        return order;
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(2, new TreeNode(1), new TreeNode(3));
        System.out.println("buggy: " + buggy(root));
        System.out.println("fixed: " + fixed(root));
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
