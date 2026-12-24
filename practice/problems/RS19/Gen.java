class Gen {
    // 10^4 lines of 20 distinct stations drawn from a pool of 50 000 random codes below 10^9.
    static Object[] perfInput0(Random rnd) {
        int[] pool = codes(50_000, rnd);
        int[][] lines = new int[10_000][];
        for (int i = 0; i < lines.length; i++) {
            Set<Integer> used = new HashSet<>();
            lines[i] = new int[20];
            for (int k = 0; k < 20; ) { int s = pool[rnd.nextInt(pool.length)]; if (used.add(s)) lines[i][k++] = s; }
        }
        return new Object[]{lines, pool[rnd.nextInt(pool.length)], pool[rnd.nextInt(pool.length)]};
    }

    // Every line stops at the same 19 hub stations plus one station of its own. From the first
    // line's own station to the last line's own station takes 2 trains, but a search that scans a
    // hub's 10^4 lines every time it meets that hub does about 2 * 10^9 checks.
    static Object[] perfInput1(Random rnd) {
        int[] code = codes(10_000 + 19, rnd);
        int[][] lines = new int[10_000][];
        for (int i = 0; i < lines.length; i++) {
            lines[i] = new int[20];
            for (int h = 0; h < 19; h++) lines[i][h] = code[10_000 + h];
            lines[i][19] = code[i];
        }
        return new Object[]{lines, code[0], code[9_999]};
    }

    // Line i stops at station i, 18 stations of its own, and station i + 1, so the stations 0 and
    // 10^4 are 10^4 trains apart.
    static Object[] perfInput2(Random rnd) {
        int count = 10_000;
        int[] code = codes(count + 1 + count * 18, rnd);
        int[][] lines = new int[count][];
        int own = count + 1;
        for (int i = 0; i < count; i++) {
            lines[i] = new int[20];
            lines[i][0] = code[i];
            for (int k = 1; k <= 18; k++) lines[i][k] = code[own++];
            lines[i][19] = code[i + 1];
        }
        return new Object[]{lines, code[0], code[count]};
    }

    // k distinct random station codes in [0, 10^9].
    static int[] codes(int k, Random rnd) {
        Set<Integer> used = new HashSet<>();
        int[] out = new int[k];
        for (int i = 0; i < k; ) { int c = rnd.nextInt(1_000_000_001); if (used.add(c)) out[i++] = c; }
        return out;
    }

    // Small inputs for the stress test: 1 to 5 lines of 1 to 4 distinct stations from 0..7, and a
    // source and target from 0..8 (so either may be on no line, and they may be equal).
    static Object[] stressInput(Random rnd, int t) {
        int count = 1 + rnd.nextInt(Math.min(5, 1 + t / 40));
        int[][] lines = new int[count][];
        for (int i = 0; i < count; i++) {
            int len = 1 + rnd.nextInt(4);
            Set<Integer> used = new HashSet<>();
            lines[i] = new int[len];
            for (int k = 0; k < len; ) { int s = rnd.nextInt(8); if (used.add(s)) lines[i][k++] = s; }
        }
        return new Object[]{lines, rnd.nextInt(9), rnd.nextInt(9)};
    }
}
