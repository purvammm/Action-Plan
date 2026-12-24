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

    // A chain of n nodes hanging from top, all on the left (left = true) or all on the right.
    static TreeNode chain(Random rnd, TreeNode top, int n, boolean left) {
        TreeNode cur = top;
        for (int i = 0; i < n; i++) {
            TreeNode next = new TreeNode(rnd.nextInt(201) - 100);
            if (left) cur.left = next; else cur.right = next;
            cur = next;
        }
        return top;
    }

    // 10^4 nodes (the maximum), random shape.
    static Object[] perfInput0(Random rnd) { return new Object[]{randomTree(rnd, 10_000, -100, 100)}; }

    // A left chain of 10^4 nodes: the recursion goes 10^4 calls deep; the diameter is 9999.
    static Object[] perfInput1(Random rnd) { return new Object[]{chain(rnd, new TreeNode(0), 9_999, true)}; }

    // The root has a short right arm; its left child carries two arms of 4998 nodes, so the longest
    // path (9996 edges) bends below the root.
    static Object[] perfInput2(Random rnd) {
        TreeNode root = new TreeNode(0), bend = new TreeNode(1);
        root.left = bend;
        root.right = new TreeNode(2);
        TreeNode leftArm = new TreeNode(3), rightArm = new TreeNode(4);
        bend.left = chain(rnd, leftArm, 4_997, true);
        bend.right = chain(rnd, rightArm, 4_997, false);
        return new Object[]{root};
    }

    // Small trees of 1 to 12 nodes; every fifth one is a chain to the left or to the right.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 20));
        if (t % 5 == 0) {
            TreeNode root = new TreeNode(0);
            chain(rnd, root, n - 1, rnd.nextBoolean());
            return new Object[]{root};
        }
        return new Object[]{randomTree(rnd, n, -100, 100)};
    }
}
