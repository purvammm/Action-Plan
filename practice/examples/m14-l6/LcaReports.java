// Lesson 14.6 · Try it: what the lca calls report when q lies inside p's subtree.
// Run: java --source 21 LcaReports.java
public class LcaReports {
    static int calls;

    static TreeNode lca(TreeNode node, TreeNode p, TreeNode q) {
        if (node != null) calls++;
        if (node == null || node == p || node == q) return node;
        TreeNode left = lca(node.left, p, q);
        TreeNode right = lca(node.right, p, q);
        if (left != null && right != null) return node;
        return left != null ? left : right;
    }

    public static void main(String[] args) {
        TreeNode seven = new TreeNode(7), four = new TreeNode(4, seven, null);
        TreeNode two = new TreeNode(2, four, new TreeNode(5));
        TreeNode root = new TreeNode(1, two, new TreeNode(3));
        System.out.println("lca(4, 7) = " + lca(root, four, seven).val + " after " + calls + " calls on nodes");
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
