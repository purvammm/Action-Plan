class Hooks {
    // Several answers are valid: any search tree holding exactly the original keys minus key.
    // args[0] is the original tree as a level-order list (tests and generators both pass a list),
    // so it is unaffected by the solution's changes. The returned tree is valid exactly when its
    // in-order sequence equals the sorted remaining keys: an in-order sequence that strictly
    // increases is the search-tree property, and equality checks the set of keys. A returned
    // tree with a cycle or a shared node is rejected. expected is not needed.
    static boolean check(Object[] args, Object actual, Object expected) throws Exception {
        int key = asInt(args[1]);
        java.util.List<Integer> want = new java.util.ArrayList<>();
        if (args[0] != null) for (Object x : (java.util.List<?>) args[0]) if (x != null && asInt(x) != key) want.add(asInt(x));
        java.util.Collections.sort(want);
        java.util.List<Integer> got = inorder(actual instanceof TreeNode t ? t : null);
        return got != null && got.equals(want);
    }

    // In-order values without recursion; null if some node is reached twice.
    static java.util.List<Integer> inorder(TreeNode root) {
        java.util.List<Integer> out = new java.util.ArrayList<>();
        java.util.Set<TreeNode> seen = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        java.util.ArrayDeque<TreeNode> stack = new java.util.ArrayDeque<>();
        TreeNode node = root;
        while (node != null || !stack.isEmpty()) {
            while (node != null) {
                if (!seen.add(node)) return null;
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();
            out.add(node.val);
            node = node.right;
        }
        return out;
    }
}
