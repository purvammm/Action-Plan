class Gen {
    // 55 threes, then 45 ones: the threes cannot pair ("31" and "33" are above 26), and the ones give
    // Fibonacci(46) = 1 836 311 903 decodings, close to the int limit. A search over the cuts makes
    // billions of calls.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"3".repeat(55) + "1".repeat(45)};
    }

    // 45 ones, then "00", then 53 ones: the answer is 0, but a search over the cuts only finds out
    // at the "00", after exploring every way to cut the ones.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"1".repeat(45) + "00" + "1".repeat(53)};
    }

    // Small inputs for the stress test: up to 14 digits drawn from 0, 1, 2, 3, 6 and 7, so that
    // zeros and the borders 26 and 27 come up often.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(14, 1 + t / 25));
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append("012367".charAt(rnd.nextInt(6)));
        return new Object[]{sb.toString()};
    }
}
