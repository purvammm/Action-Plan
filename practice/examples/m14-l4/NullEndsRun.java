// Lesson 14.4 · Try it: a path-sum check whose base case says "an empty subtree ends a run".
// Run: java --source 21 NullEndsRun.java
public class NullEndsRun {
    static boolean buggy(TreeNode node, int remaining) {
        if (node == null) return remaining == 0;              // treats a missing child as the end
        return buggy(node.left, remaining - node.val) || buggy(node.right, remaining - node.val);
    }

    static boolean fixed(TreeNode node, int remaining) {
        if (node == null) return false;
        if (node.left == null && node.right == null) return remaining == node.val;
        return fixed(node.left, remaining - node.val) || fixed(node.right, remaining - node.val);
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(1, new TreeNode(2), null);    // one run: 1 -> 2, sum 3
        System.out.println("buggy, target 1: " + buggy(root, 1));
        System.out.println("fixed, target 1: " + fixed(root, 1));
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
