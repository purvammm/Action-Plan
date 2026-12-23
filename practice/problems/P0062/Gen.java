class Gen {
    // 17 x 18: 1 166 803 110 paths, so the plain recursion makes about 2.3 * 10^9 calls.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{17, 18};
    }

    // 8 x 69: 1 984 829 850 paths, the largest answer the guarantee allows.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{8, 69};
    }

    // Stress inputs: grids from 1 x 1 to 16 x 16 (at most C(30, 15) = 155 117 520 paths).
    static Object[] stressInput(Random rnd, int t) {
        int limit = Math.min(16, 2 + t / 25);
        return new Object[]{1 + rnd.nextInt(limit), 1 + rnd.nextInt(limit)};
    }
}
