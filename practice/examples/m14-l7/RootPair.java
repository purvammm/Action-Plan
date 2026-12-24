// Lesson 14.7 · Try it: the pair that plan(node) returns at the root of a small network.
// Run: java --source 21 RootPair.java
public class RootPair {
    record Plan(int skip, int take) {}

    static Plan plan(TreeNode node) {
        if (node == null) return new Plan(0, 0);
        Plan l = plan(node.left), r = plan(node.right);
        int take = node.val + l.skip() + r.skip();
        int skip = Math.max(l.skip(), l.take()) + Math.max(r.skip(), r.take());
        return new Plan(skip, take);
    }

    public static void main(String[] args) {
        // 5 with children 1 and 2; 1 has a left child 9; 2 has a right child 3.
        TreeNode root = new TreeNode(5,
                new TreeNode(1, new TreeNode(9), null),
                new TreeNode(2, null, new TreeNode(3)));
        System.out.println(plan(root));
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
