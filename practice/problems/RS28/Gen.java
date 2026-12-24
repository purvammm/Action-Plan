class Gen {
    // 10^5 stations in one line, numbered in random order: every station except the two ends is
    // critical, and the depth-first search is 10^5 levels deep.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[] label = shuffled(n, rnd);
        int[][] seg = new int[n - 1][];
        for (int i = 0; i + 1 < n; i++) seg[i] = pair(label[i], label[i + 1], rnd);
        shuffle(seg, rnd);
        return new Object[]{n, seg};
    }

    // 10^5 stations and 2 * 10^5 segments in three separate groups. Each group is a random tree
    // (whose inner stations start out critical) plus random extra segments, some of them repeated.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000, m = 200_000;
        int[] label = shuffled(n, rnd);
        int[] start = {0, 30_000, 65_000, n};
        List<int[]> seg = new ArrayList<>();
        for (int g = 0; g < 3; g++)
            for (int i = start[g] + 1; i < start[g + 1]; i++) seg.add(pair(label[start[g] + rnd.nextInt(i - start[g])], label[i], rnd));
        while (seg.size() < m) {
            int g = rnd.nextInt(3), size = start[g + 1] - start[g];
            int a = label[start[g] + rnd.nextInt(size)], b = label[start[g] + rnd.nextInt(size)];
            if (a != b) seg.add(pair(a, b, rnd));
        }
        int[][] out = seg.toArray(new int[0][]);
        shuffle(out, rnd);
        return new Object[]{n, out};
    }

    // 99 997 stations as a chain of 24 999 rings of five stations, each ring sharing one station
    // with the next: the 24 998 shared stations are critical.
    static Object[] perfInput2(Random rnd) {
        int rings = 24_999, n = 4 * rings + 1;
        int[] label = shuffled(n, rnd);
        List<int[]> seg = new ArrayList<>();
        for (int r = 0; r < rings; r++) {
            int base = 4 * r;                          // stations base .. base + 4; base + 4 is shared
            for (int k = 0; k < 4; k++) seg.add(pair(label[base + k], label[base + k + 1], rnd));
            seg.add(pair(label[base + 4], label[base], rnd));
        }
        int[][] out = seg.toArray(new int[0][]);
        shuffle(out, rnd);
        return new Object[]{n, out};
    }

    // Small networks for the stress test, up to 8 stations. Half are rings and lines glued onto
    // stations already built (so critical junctions sit next to rings); half are random segments,
    // repeats allowed. Station numbers and segment order are shuffled.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        List<int[]> seg = new ArrayList<>();
        if (rnd.nextBoolean()) {
            int made = 1;
            while (made < n) {
                int at = rnd.nextInt(made), len = 1 + rnd.nextInt(Math.min(3, n - made)), prev = at;
                for (int k = 0; k < len; k++) { seg.add(new int[]{prev, made}); prev = made++; }
                if (len >= 2 && rnd.nextInt(3) > 0) seg.add(new int[]{prev, at});   // close a ring
            }
        } else {
            int m = n < 2 ? 0 : rnd.nextInt(2 * n + 1);
            for (int i = 0; i < m; i++) {
                int a = rnd.nextInt(n), b;
                do { b = rnd.nextInt(n); } while (b == a);
                seg.add(new int[]{a, b});
            }
        }
        int[] label = shuffled(n, rnd);
        int[][] out = new int[seg.size()][];
        for (int i = 0; i < out.length; i++) out[i] = pair(label[seg.get(i)[0]], label[seg.get(i)[1]], rnd);
        shuffle(out, rnd);
        return new Object[]{n, out};
    }

    static int[] shuffled(int n, Random rnd) {
        int[] label = new int[n];
        for (int i = 0; i < n; i++) label[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1), t = label[i]; label[i] = label[j]; label[j] = t; }
        return label;
    }

    static void shuffle(int[][] a, Random rnd) {
        for (int i = a.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = a[i]; a[i] = a[j]; a[j] = t; }
    }

    static int[] pair(int a, int b, Random rnd) { return rnd.nextBoolean() ? new int[]{a, b} : new int[]{b, a}; }
}
