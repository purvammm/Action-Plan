class Gen {
    // n distinct values in [-10^9, 10^9]: a shuffled index times 20 000, shifted down by 10^9.
    static int[] distinct(Random rnd, int n) {
        int[] v = new int[n];
        for (int i = 0; i < n; i++) v[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = v[i]; v[i] = v[j]; v[j] = t; }
        for (int i = 0; i < n; i++) v[i] = v[i] * 20_000 - 1_000_000_000;
        return v;
    }

    // A random shape; nodes[i] holds vals[i].
    static TreeNode[] randomTree(Random rnd, int[] vals) {
        TreeNode[] nodes = new TreeNode[vals.length];
        for (int i = 0; i < vals.length; i++) nodes[i] = new TreeNode(vals[i]);
        for (int i = 1; i < vals.length; i++) {
            TreeNode cur = nodes[0];
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = nodes[i]; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = nodes[i]; break; } cur = cur.right; }
            }
        }
        return nodes;
    }

    // 10^5 nodes (the maximum), random shape, p and q two random nodes.
    static Object[] perfInput0(Random rnd) {
        TreeNode[] nodes = randomTree(rnd, distinct(rnd, 100_000));
        int i = rnd.nextInt(nodes.length), j = rnd.nextInt(nodes.length - 1);
        if (j >= i) j++;
        return new Object[]{nodes[0], nodes[i], nodes[j]};
    }

    // A left chain of 99 998 nodes whose last node has two leaf children, p and q: the answer is
    // at the bottom, so the search goes 10^5 calls deep.
    static Object[] perfInput1(Random rnd) {
        int[] vals = distinct(rnd, 100_000);
        TreeNode root = new TreeNode(vals[0]), cur = root;
        for (int i = 1; i < 99_998; i++) { cur.left = new TreeNode(vals[i]); cur = cur.left; }
        TreeNode p = new TreeNode(vals[99_998]), q = new TreeNode(vals[99_999]);
        cur.left = p;
        cur.right = q;
        return new Object[]{root, p, q};
    }

    // A complete tree of 10^5 nodes (node i has children 2i + 1 and 2i + 2); p and q are its
    // first and last leaves, so the answer is the root.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[] vals = distinct(rnd, n);
        TreeNode[] nodes = new TreeNode[n];
        for (int i = 0; i < n; i++) nodes[i] = new TreeNode(vals[i]);
        for (int i = 0; i < n; i++) {
            if (2 * i + 1 < n) nodes[i].left = nodes[2 * i + 1];
            if (2 * i + 2 < n) nodes[i].right = nodes[2 * i + 2];
        }
        return new Object[]{nodes[0], nodes[n / 2], nodes[n - 1]};
    }

    // Small trees of 2 to 12 nodes with distinct values from [-20, 20], as JSON-style values
    // (a level-order list and two values) so that each solution gets its own copy of the tree.
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(Math.min(11, 1 + t / 20));
        int[] pool = new int[41];
        for (int i = 0; i < 41; i++) pool[i] = i - 20;
        for (int i = 0; i < n; i++) { int j = i + rnd.nextInt(41 - i); int x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
        TreeNode[] nodes = randomTree(rnd, Arrays.copyOf(pool, n));
        int i = rnd.nextInt(n), j = rnd.nextInt(n - 1);
        if (j >= i) j++;
        return new Object[]{json(nodes[0]), (long) nodes[i].val, (long) nodes[j].val};
    }
}
