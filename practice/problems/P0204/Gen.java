class Gen {
    // The largest input: n = 5 * 10^6.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{5_000_000};
    }

    // n = 2^22 = 4 194 304.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{4_194_304};
    }

    // Small inputs for the stress test: n from 0 to 200, so 0, 1, 2 and prime values of n occur.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{rnd.nextInt(201)};
    }
}
