class Gen {
    // n distinct values from [0, 500] in random order; nodes[i] holds the i-th one.
    static TreeNode[] randomTree(Random rnd, int n) {
        int[] pool = new int[501];
        for (int i = 0; i <= 500; i++) pool[i] = i;
        for (int i = 0; i < n; i++) { int j = i + rnd.nextInt(501 - i); int t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
        TreeNode[] nodes = new TreeNode[n];
        for (int i = 0; i < n; i++) nodes[i] = new TreeNode(pool[i]);
        for (int i = 1; i < n; i++) {
            TreeNode cur = nodes[0];
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = nodes[i]; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = nodes[i]; break; } cur = cur.right; }
            }
        }
        return nodes;
    }

    // 500 nodes (the maximum), random shape, a random target and k = 4.
    static Object[] perfInput0(Random rnd) {
        TreeNode[] nodes = randomTree(rnd, 500);
        return new Object[]{nodes[0], nodes[rnd.nextInt(500)], 4};
    }

    // A zig-zag chain of 500 nodes with the target in the middle and k = 249: one node above and
    // one below.
    static Object[] perfInput1(Random rnd) {
        TreeNode[] nodes = new TreeNode[500];
        for (int i = 0; i < 500; i++) nodes[i] = new TreeNode(i);
        for (int i = 0; i + 1 < 500; i++) { if (i % 2 == 0) nodes[i].left = nodes[i + 1]; else nodes[i].right = nodes[i + 1]; }
        return new Object[]{nodes[0], nodes[250], 249};
    }

    // 500 nodes, random shape, k = 1000: farther than any node, so the answer is empty.
    static Object[] perfInput2(Random rnd) {
        TreeNode[] nodes = randomTree(rnd, 500);
        return new Object[]{nodes[0], nodes[rnd.nextInt(500)], 1000};
    }

    // Small trees of 1 to 12 nodes, a random target and k from 0 to 5, as JSON-style values so that
    // each solution gets its own copy of the tree.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 20));
        TreeNode[] nodes = randomTree(rnd, n);
        return new Object[]{json(nodes[0]), (long) nodes[rnd.nextInt(n)].val, (long) rnd.nextInt(6)};
    }
}
