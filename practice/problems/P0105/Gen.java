class Gen {
    // n distinct values from [lo, hi], in random order (a partial Fisher-Yates shuffle).
    static int[] distinct(Random rnd, int n, int lo, int hi) {
        int[] pool = new int[hi - lo + 1];
        for (int i = 0; i < pool.length; i++) pool[i] = lo + i;
        for (int i = 0; i < n; i++) { int j = i + rnd.nextInt(pool.length - i); int t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
        return Arrays.copyOf(pool, n);
    }

    // A random shape: each new node hangs from the first free slot met on a random walk down.
    static TreeNode randomTree(Random rnd, int[] vals) {
        if (vals.length == 0) return null;
        TreeNode root = new TreeNode(vals[0]);
        for (int i = 1; i < vals.length; i++) {
            TreeNode node = new TreeNode(vals[i]), cur = root;
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = node; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = node; break; } cur = cur.right; }
            }
        }
        return root;
    }

    // A chain: each node is the left (or right) child of the one before.
    static TreeNode chainTree(int[] vals, boolean left) {
        TreeNode root = new TreeNode(vals[0]), cur = root;
        for (int i = 1; i < vals.length; i++) { TreeNode x = new TreeNode(vals[i]); if (left) cur.left = x; else cur.right = x; cur = x; }
        return root;
    }

    // Preorder and in-order without recursion, so that deep chains are safe on any stack.
    static Object[] traversals(TreeNode root, int n) {
        int[] pre = new int[n], in = new int[n];
        int p = 0, q = 0;
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode x = stack.pop();
            pre[p++] = x.val;
            if (x.right != null) stack.push(x.right);
            if (x.left != null) stack.push(x.left);
        }
        TreeNode cur = root;
        while (cur != null || !stack.isEmpty()) {
            while (cur != null) { stack.push(cur); cur = cur.left; }
            cur = stack.pop();
            in[q++] = cur.val;
            cur = cur.right;
        }
        return new Object[]{pre, in};
    }

    // 3000 nodes (the maximum), random shape, distinct values from [-3000, 3000].
    static Object[] perfInput0(Random rnd) { return traversals(randomTree(rnd, distinct(rnd, 3000, -3000, 3000)), 3000); }

    // A left chain of 3000 nodes: the recursion goes 3000 calls deep.
    static Object[] perfInput1(Random rnd) { return traversals(chainTree(distinct(rnd, 3000, -3000, 3000), true), 3000); }

    // A right chain of 3000 nodes: every left range is empty.
    static Object[] perfInput2(Random rnd) { return traversals(chainTree(distinct(rnd, 3000, -3000, 3000), false), 3000); }

    // Small trees of 1 to 10 nodes with distinct values from [-20, 20].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 20));
        return traversals(randomTree(rnd, distinct(rnd, n, -20, 20)), n);
    }
}
