class Gen {
    // Row 30 has 2^29 symbols. The last one: building the rows needs over 10^9 appends.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{30, 1 << 29};
    }

    // Row 30 at a random position.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{30, 1 + rnd.nextInt(1 << 29)};
    }

    // Stress inputs: n from 1 to 12 and any valid position k.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(12);
        return new Object[]{n, 1 + rnd.nextInt(1 << (n - 1))};
    }
}
