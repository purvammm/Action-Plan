class Gen {
    // The largest input, n = 30.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{30};
    }

    // Every n from 0 to 30 is allowed; small values are drawn more often.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{rnd.nextBoolean() ? rnd.nextInt(6) : rnd.nextInt(31)};
    }
}
