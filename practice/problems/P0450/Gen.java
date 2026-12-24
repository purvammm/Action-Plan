class Gen {
    // Inserts val into a search tree without recursion and returns the (possibly new) root.
    static TreeNode insert(TreeNode root, int val) {
        TreeNode node = new TreeNode(val);
        if (root == null) return node;
        TreeNode cur = root;
        while (true) {
            if (val < cur.val) { if (cur.left == null) { cur.left = node; return root; } cur = cur.left; }
            else { if (cur.right == null) { cur.right = node; return root; } cur = cur.right; }
        }
    }

    // n distinct values from [lo, hi] in random order (a partial Fisher-Yates shuffle).
    static int[] distinct(Random rnd, int n, int lo, int hi) {
        int[] pool = new int[hi - lo + 1];
        for (int i = 0; i < pool.length; i++) pool[i] = lo + i;
        for (int i = 0; i < n; i++) { int j = i + rnd.nextInt(pool.length - i); int t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
        return Arrays.copyOf(pool, n);
    }

    static TreeNode bst(int[] vals) {
        TreeNode root = null;
        for (int v : vals) root = insert(root, v);
        return root;
    }

    // The trees are passed as level-order lists, so the checker can read the original keys.

    // A random search tree of 10^4 distinct keys from [-10^5, 10^5]; delete the root's key.
    static Object[] perfInput0(Random rnd) {
        int[] vals = distinct(rnd, 10_000, -100_000, 100_000);
        return new Object[]{json(bst(vals)), vals[0]};
    }

    // A right chain of 10^4 increasing keys; delete the largest, at the bottom (10^4 calls deep).
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(-100_000), cur = root;
        for (int i = 1; i < 10_000; i++) { cur.right = new TreeNode(-100_000 + 20 * i); cur = cur.right; }
        return new Object[]{json(root), -100_000 + 20 * 9_999};
    }

    // A random search tree of 10^4 keys, all even; the key is odd, so nothing is deleted.
    static Object[] perfInput2(Random rnd) {
        int[] vals = distinct(rnd, 10_000, -50_000, 50_000);
        for (int i = 0; i < vals.length; i++) vals[i] *= 2;
        return new Object[]{json(bst(vals)), 2 * (rnd.nextInt(50_000)) + 1};
    }

    // Small search trees of 0 to 10 distinct keys from [-10, 10]; the key is usually present.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(11, 2 + t / 20));
        int[] vals = distinct(rnd, n, -10, 10);
        int key = n > 0 && rnd.nextInt(10) < 8 ? vals[rnd.nextInt(n)] : rnd.nextInt(21) - 10;
        return new Object[]{n == 0 ? new ArrayList<Object>() : json(bst(vals)), key};
    }
}
