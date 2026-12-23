class Gen {
    // The largest odd exponent with base -1: the exact answer is -1, and any correct method gets
    // exactly -1.0. A loop of n multiplications needs about 2.1 * 10^9 steps.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{-1.0, Integer.MAX_VALUE};
    }

    // The most negative exponent: 2^(-2^31) underflows to exactly 0.0.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{2.0, Integer.MIN_VALUE};
    }

    // Stress inputs: x in [-2, 2] with two decimals, n in [-20, 20], |x^n| <= 10^4, x != 0 unless n > 0.
    static Object[] stressInput(Random rnd, int t) {
        while (true) {
            int n = rnd.nextInt(41) - 20;
            double x = (rnd.nextInt(401) - 200) / 100.0;
            if (x == 0 && n <= 0) continue;
            if (Math.abs(Math.pow(x, n)) > 1e4) continue;
            return new Object[]{x, n};
        }
    }
}
