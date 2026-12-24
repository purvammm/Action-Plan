class Gen {
    static int[][] sortedByLeft(int[][] b) {
        java.util.Arrays.sort(b, java.util.Comparator.comparingInt(x -> x[0]));
        return b;
    }

    // 10^4 random buildings: lefts in [0, 10^9], widths up to 10^7, heights up to 10^9.
    static Object[] perfInput0(Random rnd) {
        int n = 10_000;
        int[][] b = new int[n][];
        for (int i = 0; i < n; i++) { int l = rnd.nextInt(1_000_000_001); b[i] = new int[]{l, l + 1 + rnd.nextInt(10_000_000), 1 + rnd.nextInt(1_000_000_000)}; }
        return new Object[]{sortedByLeft(b)};
    }

    // 10^4 nested buildings [i, 2*10^4 - i] that get taller inwards: the heap holds every building.
    static Object[] perfInput1(Random rnd) {
        int n = 10_000;
        int[][] b = new int[n][];
        for (int i = 0; i < n; i++) b[i] = new int[]{i, 20_000 - i, i + 1};
        return new Object[]{b};
    }

    // 10^4 touching buildings of the same height near 2^31 - 1: one flat segment.
    static Object[] perfInput2(Random rnd) {
        int n = 10_000;
        int[][] b = new int[n][];
        for (int i = 0; i < n; i++) b[i] = new int[]{2_000_000_000 + 10 * i, 2_000_000_010 + 10 * i, Integer.MAX_VALUE};
        return new Object[]{b};
    }

    // Small inputs for the stress test: up to 6 buildings with lefts in [0, 10], widths 1 to 5 and
    // heights 1 to 5, so equal heights and shared edges are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 40));
        int[][] b = new int[n][];
        for (int i = 0; i < n; i++) { int l = rnd.nextInt(11); b[i] = new int[]{l, l + 1 + rnd.nextInt(5), 1 + rnd.nextInt(5)}; }
        return new Object[]{sortedByLeft(b)};
    }
}
