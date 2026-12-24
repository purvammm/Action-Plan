class Gen {
    // m = 625 000 000 = 2^6 * 5^10, a = 6, b = 1, s = 0. Modulo 5^10 the rule has full period
    // (a - 1 is divisible by 5 and b is coprime to 5); modulo 2^6 the even multiplier reaches the
    // fixed point 51 after 6 steps. So mu = 6 and lambda = 5^10 = 9 765 625.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{6, 1, 625_000_000, 0};
    }

    // m = 998 244 352 = 2^23 * 119, a = 5 876 221 (1 mod 476), b = 357 (odd, 0 mod 119): full period
    // 2^23 modulo 2^23 and constant modulo 119, so mu = 0 and lambda = 2^23 = 8 388 608.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{5_876_221, 357, 998_244_352, 12_345};
    }

    // Small inputs for the stress test: m from 1 to 60, a, b and s below m.
    static Object[] stressInput(Random rnd, int t) {
        int m = 1 + rnd.nextInt(60);
        return new Object[]{rnd.nextInt(m), rnd.nextInt(m), m, rnd.nextInt(m)};
    }
}
