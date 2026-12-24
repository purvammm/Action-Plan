class Gen {
    // n nodes; each new node hangs from the first free slot met on a random walk down from the root.
    static TreeNode randomTree(Random rnd, int n, int lo, int hi) {
        if (n == 0) return null;
        TreeNode root = new TreeNode(lo + rnd.nextInt(hi - lo + 1));
        for (int i = 1; i < n; i++) {
            TreeNode node = new TreeNode(lo + rnd.nextInt(hi - lo + 1)), cur = root;
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = node; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = node; break; } cur = cur.right; }
            }
        }
        return root;
    }

    // 1000 nodes (the maximum), random shape, values anywhere in [-10^9, 10^9].
    static Object[] perfInput0(Random rnd) {
        TreeNode root = randomTree(rnd, 1000, 0, 0);
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode x = stack.pop();
            x.val = (int) (rnd.nextLong(2_000_000_001L) - 1_000_000_000L);
            if (x.left != null) stack.push(x.left);
            if (x.right != null) stack.push(x.right);
        }
        return new Object[]{root, rnd.nextInt(2001) - 1000};
    }

    // A left chain of 1000 zeros with target 0: every one of the 500 500 downward paths counts.
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(0), cur = root;
        for (int i = 1; i < 1000; i++) { cur.left = new TreeNode(0); cur = cur.left; }
        return new Object[]{root, 0};
    }

    // 1000 nodes, random shape, values in [-3, 3] and a small target: many matching paths.
    static Object[] perfInput2(Random rnd) { return new Object[]{randomTree(rnd, 1000, -3, 3), rnd.nextInt(7) - 3}; }

    // Small trees of 0 to 12 nodes with values in [-3, 3] and targets in [-4, 4].
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(13, 2 + t / 20));
        return new Object[]{randomTree(rnd, n, -3, 3), rnd.nextInt(9) - 4};
    }
}
