// Mirror of the tree/lca engine (src/app/widgets/tree.js): the lowest common ancestor of p and q
// (LeetCode 236). Each call returns p or q when it stands on one of them, null when its subtree
// holds neither, and the ancestor itself once p and q come back from different sides. LeetCode's
// method is lowestCommonAncestor(root, p, q); here it is lca(node, p, q), so the call stack reads
// well. main finds the nodes that hold the values p and q. Steps are recorded for calls on real
// nodes only; the hidden frames list is the call stack, recorded as "stack" (bottom first).
// Check: node tools/verify-widgets.mjs --only tree/lca
import java.util.*;

class Lca {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            TreeNode root = build(in.raw("tree"));
            lca(root, find(root, in.integer("p")), find(root, in.integer("q")));
        });
    }

    static TreeNode find(TreeNode n, int v) {
        if (n == null || n.val == v) return n;
        TreeNode l = find(n.left, v);
        return l != null ? l : find(n.right, v);
    }

    /** LeetCode's level-order form ([1, null, 2]) to a tree; [] is the empty tree. */
    static TreeNode build(Object raw) {
        List<?> a = (List<?>) raw;
        if (a.isEmpty() || a.get(0) == null) return null;
        TreeNode root = new TreeNode(toInt(a.get(0)));
        ArrayDeque<TreeNode> q = new ArrayDeque<>();
        q.add(root);
        int i = 1;
        while (!q.isEmpty() && i < a.size()) {
            TreeNode n = q.poll();
            if (a.get(i) != null) { n.left = new TreeNode(toInt(a.get(i))); q.add(n.left); }
            i++;
            if (i < a.size() && a.get(i) != null) { n.right = new TreeNode(toInt(a.get(i))); q.add(n.right); }
            i++;
        }
        return root;
    }
    static int toInt(Object v) { return (int) (long) (Long) v; }
    static Integer val(TreeNode n) { return n == null ? null : n.val; }

    // @code-start
    static TreeNode lca(TreeNode node, TreeNode p, TreeNode q) {
        if (node != null) { enter("lca(" + node.val + ")"); Steps.after("Call on a node", "node", node.val, "stack", frames); } // @step
        if (node == null || node == p || node == q) {
            if (node != null) { Steps.before("Return p or q where it stands", "node", node.val, "returns", node.val, "stack", frames); leave(); } // @step
            return node;
        }
        TreeNode left = lca(node.left, p, q);
        if (node.left != null) Steps.after("Collect the children's answers", "node", node.val, "left", val(left), "stack", frames); // @step
        TreeNode right = lca(node.right, p, q);
        if (node.right != null) Steps.after("Collect the children's answers", "node", node.val, "left", val(left), "right", val(right), "stack", frames); // @step
        if (left != null && right != null) {
            Steps.before("Return to the caller", "node", node.val, "left", val(left), "right", val(right), "returns", node.val, "stack", frames); leave(); // @step
            return node;
        }
        Steps.before("Return to the caller", "node", node.val, "left", val(left), "right", val(right), "returns", val(left != null ? left : right), "stack", frames); leave(); // @step
        return left != null ? left : right;
    }
    // @code-end
}
