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

    // A chain of n nodes, every node the left child of the one before: depth n.
    static TreeNode leftChain(Random rnd, int n) {
        TreeNode root = new TreeNode(rnd.nextInt(201) - 100), cur = root;
        for (int i = 1; i < n; i++) { cur.left = new TreeNode(rnd.nextInt(201) - 100); cur = cur.left; }
        return root;
    }

    // 10^4 nodes (the maximum), random shape.
    static Object[] perfInput0(Random rnd) { return new Object[]{randomTree(rnd, 10_000, -100, 100)}; }

    // 10^4 nodes in one chain: the recursion goes 10^4 calls deep.
    static Object[] perfInput1(Random rnd) { return new Object[]{leftChain(rnd, 10_000)}; }

    // Small trees, from empty up to 10 nodes; every fifth one is a chain.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(11, 2 + t / 20));
        if (t % 5 == 0 && n > 0) return new Object[]{leftChain(rnd, n)};
        return new Object[]{randomTree(rnd, n, -100, 100)};
    }
}
