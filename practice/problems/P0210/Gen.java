class Gen {
    // 2000 courses and 5000 prerequisites that respect a hidden random order (so an order exists).
    static Object[] perfInput0(Random rnd) {
        int n = 2000, m = 5000;
        int[] rank = shuffled(n, rnd);
        int[][] pre = new int[m][];
        for (int k = 0; k < m; k++) {
            int x = rnd.nextInt(n), y = rnd.nextInt(n);
            while (y == x) y = rnd.nextInt(n);
            int a = Math.max(x, y), b = Math.min(x, y);       // course rank[b] comes before rank[a]
            pre[k] = new int[]{rank[a], rank[b]};
        }
        return new Object[]{n, pre};
    }

    // 2000 courses and 10^6 distinct prerequisites that respect a hidden order: a dense graph,
    // within LeetCode's limit of numCourses * (numCourses - 1) pairs.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{2000, dense(2000, 1_000_000, rnd, false)};
    }

    // The same density, but the last two courses of the hidden order require each other, so
    // 1998 courses can be taken and then nothing is ready: the answer is [].
    static Object[] perfInput2(Random rnd) {
        return new Object[]{2000, dense(2000, 1_000_000, rnd, true)};
    }

    static int[][] dense(int n, int m, Random rnd, boolean cycleAtEnd) {
        int[] rank = shuffled(n, rnd);
        boolean[] used = new boolean[n * n];
        int[][] pre = new int[m][];
        int k = 0;
        if (cycleAtEnd) {
            int p = rank[n - 2], q = rank[n - 1];
            pre[k++] = new int[]{q, p}; used[q * n + p] = true;
            pre[k++] = new int[]{p, q}; used[p * n + q] = true;
        }
        while (k < m) {
            int x = rnd.nextInt(n), y = rnd.nextInt(n);
            if (x == y) continue;
            int a = rank[Math.max(x, y)], b = rank[Math.min(x, y)];
            if (used[a * n + b]) continue;
            used[a * n + b] = true;
            pre[k++] = new int[]{a, b};
        }
        for (int i = m - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = pre[i]; pre[i] = pre[j]; pre[j] = t; }
        return pre;
    }

    static int[] shuffled(int n, Random rnd) {
        int[] rank = new int[n];
        for (int i = 0; i < n; i++) rank[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = rank[i]; rank[i] = rank[j]; rank[j] = t; }
        return rank;
    }

    // Small inputs for the stress test: up to 6 courses, distinct pairs, no course requiring itself.
    // Half of them respect a hidden order (an answer exists); the rest are random and often cyclic.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 40));
        boolean acyclic = rnd.nextBoolean();
        int[] rank = shuffled(n, rnd);
        int[] pos = new int[n];
        for (int i = 0; i < n; i++) pos[rank[i]] = i;
        boolean[][] used = new boolean[n][n];
        List<int[]> pairs = new ArrayList<>();
        int tries = rnd.nextInt(n * (n - 1) / 2 + 2);
        for (int k = 0; k < tries; k++) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (a == b) continue;
            if (acyclic && pos[b] > pos[a]) { int x = a; a = b; b = x; }   // b comes first in the hidden order
            if (used[a][b]) continue;
            used[a][b] = true;
            pairs.add(new int[]{a, b});
        }
        return new Object[]{n, pairs.toArray(new int[0][])};
    }
}
