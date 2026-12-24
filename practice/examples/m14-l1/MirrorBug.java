// Lesson 14.1 · Try it: the mirror that overwrites a child before reading it.
// Run: java --source 21 MirrorBug.java
import java.util.*;

public class MirrorBug {
    // Buggy: the second line reads node.left after the first line has replaced it.
    static TreeNode mirrorBuggy(TreeNode node) {
        if (node == null) return null;
        node.left = mirrorBuggy(node.right);
        node.right = mirrorBuggy(node.left);
        return node;
    }

    // Fixed: read both children into locals first.
    static TreeNode mirror(TreeNode node) {
        if (node == null) return null;
        TreeNode left = mirror(node.left);
        TreeNode right = mirror(node.right);
        node.left = right;
        node.right = left;
        return node;
    }

    public static void main(String[] args) {
        System.out.println("buggy: " + show(mirrorBuggy(build(1, 2, 3))));
        System.out.println("fixed: " + show(mirror(build(1, 2, 3))));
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
