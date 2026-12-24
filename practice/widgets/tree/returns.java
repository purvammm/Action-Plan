// Mirror of the tree/returns engine (src/app/widgets/tree.js): five bottom-up recursions, each
// call returning a value to its parent: height (LeetCode 104), diameter with a global best (543),
// balanced with -1 as the "not balanced" answer (110), maximum path sum with a global best (124)
// and house robber III, which returns the pair {skip, take} (337). main runs the one that "fn"
// names. Steps are recorded for calls on real nodes only: a call on a null child returns at once,
// and its answer shows up in the parent's left or right. The hidden frames list is the call
// stack, recorded as "stack" (bottom first), pushed and popped on // @step lines only.
// Check: node tools/verify-widgets.mjs --only tree/returns
import java.util.*;

class Returns {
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
            switch (in.str("fn")) {
                case "height" -> height(root);
                case "diameter" -> diameter(root);
                case "balanced" -> isBalanced(root);
                case "max-path" -> maxPathSum(root);
                default -> rob(root);
            }
        });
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

    // @code-start
    // 104 · the height: the number of nodes on the longest path down from node
    static int height(TreeNode node) {
        if (node != null) { enter("height(" + node.val + ")"); Steps.after("Call on a node", "node", node.val, "stack", frames); } // @step
        if (node == null) {
            if (frames.isEmpty()) Steps.before("Return to the caller", "returns", 0, "stack", frames); // @step
            return 0;
        }
        int left = height(node.left);
        if (node.left != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "stack", frames); // @step
        int right = height(node.right);
        if (node.right != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "right", right, "stack", frames); // @step
        Steps.before("Return to the caller", "node", node.val, "left", left, "right", right, "returns", 1 + Math.max(left, right), "stack", frames); leave(); // @step
        return 1 + Math.max(left, right);
    }

    // 543 · the diameter: the longest path in edges, kept in a global best
    static int best;

    static int diameter(TreeNode root) {
        best = 0;
        enter("diameter(root)"); Steps.after("Reset the global best", "best", best, "stack", frames); // @step
        depth(root);
        Steps.before("Return the global best", "best", best, "returns", best, "stack", frames); leave(); // @step
        return best;
    }

    static int depth(TreeNode node) {
        if (node != null) { enter("depth(" + node.val + ")"); Steps.after("Call on a node", "node", node.val, "best", best, "stack", frames); } // @step
        if (node == null) {
            return 0;
        }
        int left = depth(node.left);
        if (node.left != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "best", best, "stack", frames); // @step
        int right = depth(node.right);
        if (node.right != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "right", right, "best", best, "stack", frames); // @step
        best = Math.max(best, left + right);
        Steps.before("Return to the caller", "node", node.val, "left", left, "right", right, "best", best, "returns", 1 + Math.max(left, right), "stack", frames); leave(); // @step
        return 1 + Math.max(left, right);
    }

    // 110 · balanced: check returns the height, or -1 as soon as a subtree is unbalanced
    static boolean isBalanced(TreeNode root) {
        enter("isBalanced(root)"); // @step
        int height = check(root);
        Steps.after("Return the answer", "height", height, "returns", height != -1, "stack", frames); leave(); // @step
        return height != -1;
    }

    static int check(TreeNode node) {
        if (node != null) { enter("check(" + node.val + ")"); Steps.after("Call on a node", "node", node.val, "stack", frames); } // @step
        if (node == null) {
            return 0;
        }
        int left = check(node.left);
        if (node.left != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "stack", frames); // @step
        if (left == -1) {
            Steps.before("Return to the caller", "node", node.val, "left", left, "returns", -1, "stack", frames); leave(); // @step
            return -1;
        }
        int right = check(node.right);
        if (node.right != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "right", right, "stack", frames); // @step
        if (right == -1) {
            Steps.before("Return to the caller", "node", node.val, "left", left, "right", right, "returns", -1, "stack", frames); leave(); // @step
            return -1;
        }
        if (Math.abs(left - right) > 1) {
            Steps.before("Return to the caller", "node", node.val, "left", left, "right", right, "returns", -1, "stack", frames); leave(); // @step
            return -1;
        }
        Steps.before("Return to the caller", "node", node.val, "left", left, "right", right, "returns", 1 + Math.max(left, right), "stack", frames); leave(); // @step
        return 1 + Math.max(left, right);
    }

    // 124 · maximum path sum: gain returns the best path going down from node
    static int maxPathSum(TreeNode root) {
        best = Integer.MIN_VALUE;
        enter("maxPathSum(root)"); Steps.after("Reset the global best", "best", best, "stack", frames); // @step
        gain(root);
        Steps.before("Return the global best", "best", best, "returns", best, "stack", frames); leave(); // @step
        return best;
    }

    static int gain(TreeNode node) {
        if (node != null) { enter("gain(" + node.val + ")"); Steps.after("Call on a node", "node", node.val, "best", best, "stack", frames); } // @step
        if (node == null) {
            return 0;
        }
        int left = Math.max(0, gain(node.left));
        if (node.left != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "best", best, "stack", frames); // @step
        int right = Math.max(0, gain(node.right));
        if (node.right != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "right", right, "best", best, "stack", frames); // @step
        best = Math.max(best, node.val + left + right);
        Steps.before("Return to the caller", "node", node.val, "left", left, "right", right, "best", best, "returns", node.val + Math.max(left, right), "stack", frames); leave(); // @step
        return node.val + Math.max(left, right);
    }

    // 337 · house robber III: robPair returns {best without node, best with node}
    static int rob(TreeNode root) {
        enter("rob(root)"); // @step
        int[] pair = robPair(root);
        Steps.after("Return the better of the pair", "pair", pair, "returns", Math.max(pair[0], pair[1]), "stack", frames); leave(); // @step
        return Math.max(pair[0], pair[1]);
    }

    static int[] robPair(TreeNode node) {
        if (node != null) { enter("robPair(" + node.val + ")"); Steps.after("Call on a node", "node", node.val, "stack", frames); } // @step
        if (node == null) {
            return new int[] {0, 0};
        }
        int[] left = robPair(node.left);
        if (node.left != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "stack", frames); // @step
        int[] right = robPair(node.right);
        if (node.right != null) Steps.after("Collect the children's answers", "node", node.val, "left", left, "right", right, "stack", frames); // @step
        int skip = Math.max(left[0], left[1]) + Math.max(right[0], right[1]);
        int take = node.val + left[0] + right[0];
        Steps.before("Return to the caller", "node", node.val, "left", left, "right", right, "skip", skip, "take", take, "returns", new int[] {skip, take}, "stack", frames); leave(); // @step
        return new int[] {skip, take};
    }
    // @code-end
}
