// Lesson 14.1 · Try it: a subtree check that only looks at the root and its two children.
// Run: java --source 21 ContainsBug.java
import java.util.*;

public class ContainsBug {
    static boolean same(TreeNode a, TreeNode b) {
        if (a == null || b == null) return a == b;
        return a.val == b.val && same(a.left, b.left) && same(a.right, b.right);
    }

    // Buggy: compares part with root, root.left and root.right only.
    static boolean containsBuggy(TreeNode root, TreeNode part) {
        if (root == null) return false;
        return same(root, part) || same(root.left, part) || same(root.right, part);
    }

    // Fixed: the two children are asked the whole question again.
    static boolean contains(TreeNode root, TreeNode part) {
        if (root == null) return false;
        return same(root, part) || contains(root.left, part) || contains(root.right, part);
    }

    public static void main(String[] args) {
        TreeNode hub = build(12, 7, 9, 3, 5, null, 4, null, null, 1);
        TreeNode part = build(5, 1);
        System.out.println("buggy: " + containsBuggy(hub, part));
        System.out.println("fixed: " + contains(hub, part));
    }

    static TreeNode build(Integer... level) {
        if (level.length == 0 || level[0] == null) return null;
        TreeNode root = new TreeNode(level[0]);
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        for (int i = 1; i < level.length; i += 2) {
            TreeNode parent = queue.poll();
            if (level[i] != null) queue.add(parent.left = new TreeNode(level[i]));
            if (i + 1 < level.length && level[i + 1] != null) queue.add(parent.right = new TreeNode(level[i + 1]));
        }
        return root;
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
