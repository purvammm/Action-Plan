class Hooks {
    // Test input: [tree, p, q]: the tree as a level-order array and p and q as node values (values
    // are unique). adapt builds the tree and replaces the two values by the nodes that hold them;
    // a performance generator passes the built tree and the two nodes directly.
    static Object[] adapt(Object[] a) throws Exception {
        if (a[0] instanceof TreeNode) return a;
        TreeNode root = (TreeNode) convSafe(a[0], TreeNode.class);
        return new Object[]{root, find(root, asInt(a[1])), find(root, asInt(a[2]))};
    }

    // Calls the solution and returns the value of the node it returned (or null).
    static Object drive(Object[] a) throws Exception {
        TreeNode root = (TreeNode) a[0], p = (TreeNode) a[1], q = (TreeNode) a[2];
        return answer(root, new Solution().lowestCommonAncestor(root, p, q));
    }

    // The stress test calls the method directly; post turns its result into the same answer.
    static Object post(Object result, Object[] args) throws Exception {
        return answer((TreeNode) args[0], result instanceof TreeNode t ? t : null);
    }

    // The node's value, or a sentence (which never equals a value) for a node outside the tree,
    // such as a new TreeNode that merely has the right value.
    static Object answer(TreeNode root, TreeNode got) {
        if (got == null) return null;
        for (TreeNode node : nodes(root)) if (node == got) return got.val;
        return "a node that is not in the tree (value " + got.val + ")";
    }

    static TreeNode find(TreeNode root, int val) {
        for (TreeNode node : nodes(root)) if (node.val == val) return node;
        throw new IllegalArgumentException("no node has the value " + val);
    }

    // Every node, without recursion, so that deep chains are safe on any stack.
    static java.util.List<TreeNode> nodes(TreeNode root) {
        java.util.List<TreeNode> out = new java.util.ArrayList<>();
        java.util.ArrayDeque<TreeNode> stack = new java.util.ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            out.add(node);
            if (node.right != null) stack.push(node.right);
            if (node.left != null) stack.push(node.left);
        }
        return out;
    }
}
