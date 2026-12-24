class Gen {
    // n nodes; each new node hangs from the first free slot met on a random walk down from the root.
    static TreeNode randomTree(Random rnd, int n, int hi) {
        TreeNode root = new TreeNode(rnd.nextInt(hi + 1));
        for (int i = 1; i < n; i++) {
            TreeNode node = new TreeNode(rnd.nextInt(hi + 1)), cur = root;
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = node; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = node; break; } cur = cur.right; }
            }
        }
        return root;
    }

    // 10^4 nodes (the maximum), random shape, values in [0, 10^4].
    static Object[] perfInput0(Random rnd) { return new Object[]{randomTree(rnd, 10_000, 10_000)}; }

    // A left chain of 10^4 nodes: the recursion goes 10^4 calls deep.
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(rnd.nextInt(10_001)), cur = root;
        for (int i = 1; i < 10_000; i++) { cur.left = new TreeNode(rnd.nextInt(10_001)); cur = cur.left; }
        return new Object[]{root};
    }

    // A complete tree of 10^4 nodes, every value 10^4 (the largest total).
    static Object[] perfInput2(Random rnd) {
        int n = 10_000;
        TreeNode[] nodes = new TreeNode[n];
        for (int i = 0; i < n; i++) nodes[i] = new TreeNode(10_000);
        for (int i = 0; i < n; i++) {
            if (2 * i + 1 < n) nodes[i].left = nodes[2 * i + 1];
            if (2 * i + 2 < n) nodes[i].right = nodes[2 * i + 2];
        }
        return new Object[]{nodes[0]};
    }

    // Small trees of 1 to 12 nodes with values in [0, 9].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 20));
        return new Object[]{randomTree(rnd, n, 9)};
    }
}
