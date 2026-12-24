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

    // n distinct values from [0, 10^4] in random order (a partial Fisher-Yates shuffle).
    static int[] distinct(Random rnd, int n) {
        int[] pool = new int[10_001];
        for (int i = 0; i < pool.length; i++) pool[i] = i;
        for (int i = 0; i < n; i++) { int j = i + rnd.nextInt(pool.length - i); int t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
        return Arrays.copyOf(pool, n);
    }

    // A random search tree of 10^4 nodes and k = n: the walk visits every node.
    static Object[] perfInput0(Random rnd) {
        TreeNode root = null;
        for (int v : distinct(rnd, 10_000)) root = insert(root, v);
        return new Object[]{root, 10_000};
    }

    // A left chain of 10^4 nodes (values inserted in decreasing order) and k = 1: all 10^4 nodes
    // are pushed before the first pop, which is already the answer.
    static Object[] perfInput1(Random rnd) {
        TreeNode root = new TreeNode(10_000), cur = root;
        for (int v = 9_999; v > 0; v--) { cur.left = new TreeNode(v); cur = cur.left; }
        return new Object[]{root, 1};
    }

    // A right chain of 10^4 nodes and k = n: the stack never holds more than one node.
    static Object[] perfInput2(Random rnd) {
        TreeNode root = new TreeNode(1), cur = root;
        for (int v = 2; v <= 10_000; v++) { cur.right = new TreeNode(v); cur = cur.right; }
        return new Object[]{root, 10_000};
    }

    // Small search trees of 1 to 12 distinct values and a random valid k.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 20));
        TreeNode root = null;
        int[] pool = new int[30];
        for (int i = 0; i < 30; i++) pool[i] = i;
        for (int i = 0; i < n; i++) { int j = i + rnd.nextInt(30 - i); int x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
        for (int i = 0; i < n; i++) root = insert(root, pool[i]);
        return new Object[]{root, 1 + rnd.nextInt(n)};
    }
}
