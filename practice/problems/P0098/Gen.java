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

    // n distinct values from [lo, hi] (hi - lo + 1 >= n), in random order.
    static int[] distinct(Random rnd, int n, long lo, long hi) {
        java.util.Set<Long> seen = new java.util.HashSet<>();
        int[] out = new int[n];
        for (int i = 0; i < n; ) {
            long v = lo + (long) (rnd.nextDouble() * (hi - lo + 1));
            if (v > hi) v = hi;
            if (seen.add(v)) out[i++] = (int) v;
        }
        return out;
    }

    // A valid search tree of 10^4 nodes: distinct random ints, including both extremes, inserted
    // in random order.
    static Object[] perfInput0(Random rnd) {
        int[] vals = distinct(rnd, 10_000, Integer.MIN_VALUE, Integer.MAX_VALUE);
        vals[rnd.nextInt(10_000)] = Integer.MIN_VALUE;
        int j = rnd.nextInt(10_000);
        while (vals[j] == Integer.MIN_VALUE) j = rnd.nextInt(10_000);
        vals[j] = Integer.MAX_VALUE;
        java.util.Set<Integer> check = new java.util.HashSet<>();
        TreeNode root = null;
        for (int v : vals) if (check.add(v)) root = insert(root, v);
        return new Object[]{root};
    }

    // A valid right chain of 10^4 increasing values from Integer.MIN_VALUE up to Integer.MAX_VALUE:
    // the recursion goes 10^4 calls deep and every node is checked.
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(Integer.MIN_VALUE), cur = root;
        for (int i = 1; i < 9_999; i++) { cur.right = new TreeNode((int) (Integer.MIN_VALUE + (long) i * 429_000)); cur = cur.right; }
        cur.right = new TreeNode(Integer.MAX_VALUE);
        return new Object[]{root};
    }

    // A left chain of 9999 decreasing values 0, -1, -2, ... whose last node has a right child 1:
    // larger than its parent but larger than the root too, so the tree is invalid at the bottom.
    static Object[] perfInput2(Random rnd) {
        TreeNode root = new TreeNode(0), cur = root;
        for (int i = 1; i < 9_999; i++) { cur.left = new TreeNode(-i); cur = cur.left; }
        cur.right = new TreeNode(1);
        return new Object[]{root};
    }

    // Small trees of 1 to 10 nodes: a search tree of distinct values from [-5, 5], and in most
    // trials one value is then replaced, which may break the order far from the changed node.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 20));
        int[] vals = distinct(rnd, n, -5, 5);
        TreeNode root = null;
        java.util.List<TreeNode> nodes = new java.util.ArrayList<>();
        for (int v : vals) root = insert(root, v);
        java.util.ArrayDeque<TreeNode> stack = new java.util.ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) { TreeNode x = stack.pop(); nodes.add(x); if (x.left != null) stack.push(x.left); if (x.right != null) stack.push(x.right); }
        if (t % 4 != 0) nodes.get(rnd.nextInt(nodes.size())).val = rnd.nextInt(13) - 6;
        return new Object[]{root};
    }
}
