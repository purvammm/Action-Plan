class Hooks {
    // Test input: [tree] as a level-order array (a performance generator passes a TreeNode).
    // The driver does what the judge does: it serialises the tree with one Codec, deserialises the
    // string with a second, fresh Codec, and returns the rebuilt tree, which must equal the
    // original (the expected value is the input array). It returns a sentence instead, which never
    // equals a tree, when serialize returns null, when serialising changed the original tree, or
    // when the rebuilt tree reuses nodes of the original (a codec that hides the tree in a field).
    static Object drive(Object[] a) throws Exception {
        TreeNode root = a[0] instanceof TreeNode t ? t : (TreeNode) convSafe(a[0], TreeNode.class);
        String before = canon(root);
        String data = new Codec().serialize(root);
        if (data == null) return "serialize returned null";
        if (!canon(root).equals(before)) return "serialize changed the original tree";
        TreeNode copy = new Codec().deserialize(data);
        java.util.Set<TreeNode> original = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        original.addAll(nodes(root));
        for (TreeNode node : nodes(copy))
            if (original.contains(node)) return "the rebuilt tree reuses a node of the original (value " + node.val + "); build new nodes from the string";
        return copy == null ? new java.util.ArrayList<>() : copy;      // null prints as []
    }

    // Every node reachable from root, without recursion and without looping on shared nodes.
    static java.util.List<TreeNode> nodes(TreeNode root) {
        java.util.List<TreeNode> out = new java.util.ArrayList<>();
        java.util.Set<TreeNode> seen = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        java.util.ArrayDeque<TreeNode> stack = new java.util.ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            if (!seen.add(node)) continue;
            out.add(node);
            if (node.left != null) stack.push(node.left);
            if (node.right != null) stack.push(node.right);
        }
        return out;
    }
}
