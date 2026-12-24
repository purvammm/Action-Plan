class Gen {
    // Inserts val into a search tree without recursion and returns the (possibly new) root.
    static TreeNode insert(TreeNode root, int val) {
        TreeNode node = new TreeNode(val);
        if (root == null) return node;
        TreeNode cur = root;
        while (true) {
            if (val < cur.val) { if (cur.left == null) { cur.left = node; return root; } cur = cur.left; }
            else { if (cur.right == null) { cur.right = node; return root; } cur = cur.right; }
        }
    }

    static List<Object> none() { return List.of(); }

    // A random search tree of 10^5 distinct values from [0, 10^6] (a partial Fisher-Yates shuffle,
    // inserted in random order), then 5 * 10^4 rounds of hasNext() and next(): 10^5 calls.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[] pool = new int[1_000_001];
        for (int i = 0; i < pool.length; i++) pool[i] = i;
        TreeNode root = null;
        for (int i = 0; i < n; i++) {
            int j = i + rnd.nextInt(pool.length - i);
            int t = pool[i]; pool[i] = pool[j]; pool[j] = t;
            root = insert(root, pool[i]);
        }
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("BSTIterator"); args.add(List.of(root));
        for (int k = 0; k < 50_000; k++) {
            ops.add("hasNext"); args.add(none());
            ops.add("next"); args.add(none());
        }
        return new Object[]{ops, args};
    }

    // A left chain of 10^5 nodes (100000 at the root, 1 at the bottom): the constructor pushes
    // every node. Then 99 999 calls to next() and one hasNext(), which is still true.
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(100_000), cur = root;
        for (int v = 99_999; v >= 1; v--) { cur.left = new TreeNode(v); cur = cur.left; }
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("BSTIterator"); args.add(List.of(root));
        for (int k = 0; k < 99_999; k++) { ops.add("next"); args.add(none()); }
        ops.add("hasNext"); args.add(none());
        return new Object[]{ops, args};
    }

    // A right chain of 10^5 nodes (1 at the root): the stack never holds more than one node.
    // 10^5 calls to next() return 1, 2, ..., 100000.
    static Object[] perfInput2(Random rnd) {
        TreeNode root = new TreeNode(1), cur = root;
        for (int v = 2; v <= 100_000; v++) { cur.right = new TreeNode(v); cur = cur.right; }
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("BSTIterator"); args.add(List.of(root));
        for (int k = 0; k < 100_000; k++) { ops.add("next"); args.add(none()); }
        return new Object[]{ops, args};
    }
}
