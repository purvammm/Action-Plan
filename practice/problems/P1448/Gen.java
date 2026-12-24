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

    // 10^5 nodes (the maximum), random shape, values in [-10^4, 10^4].
    static Object[] perfInput0(Random rnd) { return new Object[]{randomTree(rnd, 100_000, -10_000, 10_000)}; }

    // A left chain of 10^5 nodes whose values never decrease (-10^4, then each value five times):
    // every node is good, and the recursion goes 10^5 calls deep.
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(-10_000), cur = root;
        for (int i = 1; i < 100_000; i++) { cur.left = new TreeNode(-10_000 + i / 5); cur = cur.left; }
        return new Object[]{root};
    }

    // A complete tree of 10^5 nodes with random values: node i has children 2i + 1 and 2i + 2.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        TreeNode[] nodes = new TreeNode[n];
        for (int i = 0; i < n; i++) nodes[i] = new TreeNode(rnd.nextInt(20_001) - 10_000);
        for (int i = 0; i < n; i++) {
            if (2 * i + 1 < n) nodes[i].left = nodes[2 * i + 1];
            if (2 * i + 2 < n) nodes[i].right = nodes[2 * i + 2];
        }
        return new Object[]{nodes[0]};
    }

    // Small trees of 1 to 12 nodes with values in [-3, 3], so ties and negatives are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 20));
        return new Object[]{randomTree(rnd, n, -3, 3)};
    }
}
