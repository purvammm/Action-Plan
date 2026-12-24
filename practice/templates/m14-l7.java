import java.util.*;

// Lesson 14.7 · Tree DP. Decide what each call returns: one best value for every state of the
// subtree's root that the parent's decision depends on. Compute it from the children's values in
// one post-order pass. Method: state in words, transition, base case for null, answer location.
class TreeDP {

    // ------------------------------------------------ two states: no two linked nodes both chosen
    // plan(node) == (best total in node's subtree with node not chosen, best total with node chosen)
    record Plan(long skip, long take) {
        long best() { return Math.max(skip, take); }
    }

    static Plan plan(TreeNode node) {
        if (node == null) return new Plan(0, 0);           // base: nothing to choose
        Plan l = plan(node.left), r = plan(node.right);
        long take = node.val + l.skip() + r.skip();        // chosen: both children must be skipped
        long skip = l.best() + r.best();                   // not chosen: each child is free
        return new Plan(skip, take);                       // answer: plan(root).best()
    }

    // ------------------------------------------------ three states: cover every node
    // A chosen node covers itself, its parent and its children. place(node) settles node's subtree
    // (except possibly node) with the fewest chosen nodes, choosing as high as possible.
    static final int UNCOVERED = 0, COVERED = 1, CHOSEN = 2;
    static int chosen;

    static int minCover(TreeNode root) {
        chosen = 0;
        if (place(root) == UNCOVERED) chosen++;            // the root has no parent to rely on
        return chosen;
    }

    static int place(TreeNode node) {
        if (node == null) return COVERED;                  // base: needs nothing, offers nothing
        int l = place(node.left), r = place(node.right);
        if (l == UNCOVERED || r == UNCOVERED) { chosen++; return CHOSEN; }
        if (l == CHOSEN || r == CHOSEN) return COVERED;
        return UNCOVERED;                                  // the parent will cover it
    }

    // ------------------------------------------------ the same DP without recursion, for deep trees
    // Level order lists every parent before its children, so its reverse lists every child before
    // its parent: a valid evaluation order for any bottom-up DP.
    static long planIterative(TreeNode root) {
        if (root == null) return 0;
        List<TreeNode> order = new ArrayList<>();
        order.add(root);
        for (int i = 0; i < order.size(); i++) {
            TreeNode n = order.get(i);
            if (n.left != null) order.add(n.left);
            if (n.right != null) order.add(n.right);
        }
        Map<TreeNode, Plan> done = new HashMap<>();       // identity keys: TreeNode has no equals
        Plan empty = new Plan(0, 0);
        for (int i = order.size() - 1; i >= 0; i--) {
            TreeNode n = order.get(i);
            Plan l = n.left == null ? empty : done.get(n.left);
            Plan r = n.right == null ? empty : done.get(n.right);
            done.put(n, new Plan(l.best() + r.best(), n.val + l.skip() + r.skip()));
        }
        return done.get(root).best();
    }
}

// LeetCode's TreeNode, as in every stub of this module.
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
