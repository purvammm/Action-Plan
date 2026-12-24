// Lesson 14.5 · Try it: a flatten that splices the left list in but forgets to clear node.left.
// Run: java --source 21 FlattenBug.java
import java.util.*;

public class FlattenBug {
    static TreeNode flatten(TreeNode node, boolean clearLeft) {
        if (node == null) return null;
        TreeNode leftTail = flatten(node.left, clearLeft);
        TreeNode rightTail = flatten(node.right, clearLeft);
        if (leftTail != null) {
            leftTail.right = node.right;
            node.right = node.left;
            if (clearLeft) node.left = null;
        }
        if (rightTail != null) return rightTail;
        if (leftTail != null) return leftTail;
        return node;
    }

    static String show(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        List<TreeNode> queue = new ArrayList<>();
        queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            TreeNode n = queue.get(i);
            out.add(n == null ? null : n.val);
            if (n != null) { queue.add(n.left); queue.add(n.right); }
        }
        while (!out.isEmpty() && out.getLast() == null) out.removeLast();
        return out.toString();
    }

    public static void main(String[] args) {
        TreeNode a = new TreeNode(1, new TreeNode(2), new TreeNode(3));
        TreeNode b = new TreeNode(1, new TreeNode(2), new TreeNode(3));
        System.out.println("buggy: " + show(flatten(a, false) == null ? null : a));
        System.out.println("fixed: " + show(flatten(b, true) == null ? null : b));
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
