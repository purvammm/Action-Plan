class Gen {
    // n zones; each new zone hangs from the first free slot met on a random walk down from the root.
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

    // A chain of n zones, each the left child of the one before; revenue start, start + step, ...
    static TreeNode chain(int n, int start, int step) {
        TreeNode root = new TreeNode(start), cur = root;
        for (int i = 1; i < n; i++) { cur.left = new TreeNode(start + i * step); cur = cur.left; }
        return root;
    }

    // 10^5 zones (the maximum), random shape, revenues anywhere in [-10^9, 10^9].
    static Object[] perfInput0(Random rnd) { return new Object[]{randomTree(rnd, 100_000, -1_000_000_000, 1_000_000_000)}; }

    // A left chain of 10^5 zones whose revenue falls by 10 000 per level: every zone counts,
    // and a recursive solution is 10^5 calls deep.
    static Object[] perfInput1(Random rnd) { return new Object[]{chain(100_000, 999_999_999, -10_000)}; }

    // A left chain of 10^5 zones whose revenue rises by 10 000 per level: only the bottom zone counts.
    static Object[] perfInput2(Random rnd) { return new Object[]{chain(100_000, -999_999_999, 10_000)}; }

    // Small trees of 0 to 12 zones with revenues in [-3, 3], so ties and losses are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(13, 2 + t / 20));
        if (t % 7 == 0 && n > 0) {
            TreeNode root = new TreeNode(rnd.nextInt(7) - 3), cur = root;
            for (int i = 1; i < n; i++) {
                TreeNode next = new TreeNode(rnd.nextInt(7) - 3);
                if (rnd.nextBoolean()) cur.left = next; else cur.right = next;
                cur = next;
            }
            return new Object[]{root};
        }
        return new Object[]{randomTree(rnd, n, -3, 3)};
    }
}
