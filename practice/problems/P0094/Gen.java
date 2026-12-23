class Gen {
    // n nodes; each new node hangs from the first free slot met on a random walk down from the root.
    static TreeNode randomTree(Random rnd, int n) {
        if (n == 0) return null;
        TreeNode root = new TreeNode(rnd.nextInt(201) - 100);
        for (int i = 1; i < n; i++) {
            TreeNode node = new TreeNode(rnd.nextInt(201) - 100), cur = root;
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = node; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = node; break; } cur = cur.right; }
            }
        }
        return root;
    }

    // 100 nodes (the maximum), random shape.
    static Object[] perfInput0(Random rnd) { return new Object[]{randomTree(rnd, 100)}; }

    // 100 nodes in a left chain: the stack holds all of them before the first visit.
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(100), cur = root;
        for (int i = 99; i >= 1; i--) { cur.left = new TreeNode(i); cur = cur.left; }
        return new Object[]{root};
    }

    // Small trees with repeated values, from empty up to 10 nodes.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(11, 2 + t / 20));
        TreeNode root = randomTree(rnd, n);
        return new Object[]{root};
    }
}
