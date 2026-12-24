class Gen {
    // The largest input: n = 9, 352 solutions.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{9};
    }

    // Small inputs for the stress test: n from 1 to 6.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{1 + rnd.nextInt(Math.min(6, 1 + t / 40))};
    }
}
