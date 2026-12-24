class Gen {
    // 2000 courses and 5000 distinct pairs that respect a hidden random order: the answer is true.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{2000, ordered(2000, 5000, rnd, false)};
    }

    // 1000 layers of two courses; each course needs both courses of the layer before (3996 pairs).
    // There are 2^999 routes from the first layer to the last, so a search that does not remember
    // finished courses never ends. The answer is true.
    static Object[] perfInput1(Random rnd) {
        int n = 2000;
        int[] name = shuffled(n, rnd);                 // hide the layer structure behind random numbers
        List<int[]> pairs = new ArrayList<>();
        for (int layer = 1; layer < n / 2; layer++)
            for (int a = 0; a < 2; a++)
                for (int b = 0; b < 2; b++) pairs.add(new int[]{name[2 * layer + a], name[2 * (layer - 1) + b]});
        Collections.shuffle(pairs, rnd);
        return new Object[]{n, pairs.toArray(new int[0][])};
    }

    // Like perfInput0, but the last two courses of the hidden order require each other: false.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{2000, ordered(2000, 5000, rnd, true)};
    }

    static int[][] ordered(int n, int m, Random rnd, boolean cycleAtEnd) {
        int[] rank = shuffled(n, rnd);
        Set<Long> used = new HashSet<>();
        List<int[]> pairs = new ArrayList<>();
        if (cycleAtEnd) {
            int p = rank[n - 2], q = rank[n - 1];
            pairs.add(new int[]{q, p}); pairs.add(new int[]{p, q});
            used.add((long) q * n + p); used.add((long) p * n + q);
        }
        while (pairs.size() < m) {
            int x = rnd.nextInt(n), y = rnd.nextInt(n);
            if (x == y) continue;
            int a = rank[Math.max(x, y)], b = rank[Math.min(x, y)];   // rank[min] comes first
            if (used.add((long) a * n + b)) pairs.add(new int[]{a, b});
        }
        Collections.shuffle(pairs, rnd);
        return pairs.toArray(new int[0][]);
    }

    static int[] shuffled(int n, Random rnd) {
        int[] p = new int[n];
        for (int i = 0; i < n; i++) p[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = p[i]; p[i] = p[j]; p[j] = t; }
        return p;
    }

    // Small inputs for the stress test: up to 6 courses and distinct pairs (a course may require
    // itself). Half of them respect a hidden order, so both answers are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 40));
        boolean acyclic = rnd.nextBoolean();
        int[] rank = shuffled(n, rnd);
        int[] pos = new int[n];
        for (int i = 0; i < n; i++) pos[rank[i]] = i;
        Set<Long> used = new HashSet<>();
        List<int[]> pairs = new ArrayList<>();
        int tries = rnd.nextInt(n * n + 1);
        for (int k = 0; k < tries; k++) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (acyclic) {
                if (a == b) continue;
                if (pos[b] > pos[a]) { int x = a; a = b; b = x; }   // b comes first in the hidden order
            }
            if (used.add((long) a * n + b)) pairs.add(new int[]{a, b});
        }
        return new Object[]{n, pairs.toArray(new int[0][])};
    }
}
