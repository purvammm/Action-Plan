class Hooks {
    // Test input: [tree, target, k]: the tree as a level-order array, target as a node value
    // (values are unique) and k. adapt builds the tree and replaces the value by the node that
    // holds it; a performance generator passes the built tree and the node directly.
    static Object[] adapt(Object[] a) throws Exception {
        if (a[0] instanceof TreeNode) return a;
        TreeNode root = (TreeNode) convSafe(a[0], TreeNode.class);
        return new Object[]{root, find(root, asInt(a[1])), asInt(a[2])};
    }

    // Any order is accepted, so the driver sorts the values before they are compared.
    static Object drive(Object[] a) throws Exception {
        TreeNode root = (TreeNode) a[0], target = (TreeNode) a[1];
        return sorted(new Solution().distanceK(root, target, asInt(a[2])));
    }

    // The stress test calls the method directly; post sorts its result the same way.
    static Object post(Object result, Object[] args) throws Exception {
        return result instanceof java.util.List<?> list ? sorted(list) : result;
    }

    static Object sorted(java.util.List<?> values) {
        if (values == null) return null;
        java.util.List<Integer> out = new java.util.ArrayList<>();
        for (Object v : values) out.add((Integer) v);
        java.util.Collections.sort(out);
        return out;
    }

    static TreeNode find(TreeNode root, int val) {
        java.util.ArrayDeque<TreeNode> stack = new java.util.ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            if (node.val == val) return node;
            if (node.left != null) stack.push(node.left);
            if (node.right != null) stack.push(node.right);
        }
        throw new IllegalArgumentException("no node has the value " + val);
    }
}
