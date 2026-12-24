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

    // A complete tree of n nodes: node i has children 2i + 1 and 2i + 2.
    static TreeNode completeTree(Random rnd, int n) {
        TreeNode[] nodes = new TreeNode[n];
        for (int i = 0; i < n; i++) nodes[i] = new TreeNode(rnd.nextInt(2001) - 1000);
        for (int i = 0; i < n; i++) {
            if (2 * i + 1 < n) nodes[i].left = nodes[2 * i + 1];
            if (2 * i + 2 < n) nodes[i].right = nodes[2 * i + 2];
        }
        return nodes[0];
    }

    // 2000 nodes (the maximum), random shape.
    static Object[] perfInput0(Random rnd) { return new Object[]{randomTree(rnd, 2000, -1000, 1000)}; }

    // 2000 nodes in a complete tree: the bottom level holds 977 nodes, the widest queue.
    static Object[] perfInput1(Random rnd) { return new Object[]{completeTree(rnd, 2000)}; }

    // A zig-zag chain of 2000 nodes: 2000 levels of one node each.
    static Object[] perfInput2(Random rnd) {
        TreeNode root = new TreeNode(0), cur = root;
        for (int i = 1; i < 2000; i++) {
            TreeNode next = new TreeNode(i % 2001 - 1000);
            if (i % 2 == 0) cur.left = next; else cur.right = next;
            cur = next;
        }
        return new Object[]{root};
    }

    // Small trees, from empty up to 12 nodes, with repeated values.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(13, 2 + t / 20));
        return new Object[]{randomTree(rnd, n, -3, 3)};
    }
}
