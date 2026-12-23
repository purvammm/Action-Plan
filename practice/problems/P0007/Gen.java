class Gen {
    // The smallest int, whose reversal 8463847412 is far outside the range.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{Integer.MIN_VALUE};
    }

    // Small and large values, trailing zeros, and ten-digit values near the overflow line.
    static Object[] stressInput(Random rnd, int t) {
        switch (rnd.nextInt(5)) {
            case 0: return new Object[]{rnd.nextInt()};                              // any int
            case 1: return new Object[]{rnd.nextInt(2001) - 1000};                   // small, with zero
            case 2: return new Object[]{(rnd.nextInt(200_001) - 100_000) * 1000};    // trailing zeros
            case 3: {                                                                // 10 digits, leading 1 or 2
                long v = (rnd.nextBoolean() ? 1_000_000_000L : 2_000_000_000L) + rnd.nextInt(147_483_648);
                v = Math.min(v, Integer.MAX_VALUE);
                return new Object[]{(int) (rnd.nextBoolean() ? v : -v)};
            }
            default: {                                                               // reversals close to 2^31 - 1
                int[] near = {1463847412, 1563847412, 2147483641, 1463847413, 1534236469, -1463847412, -1563847412, -2147483641, -2147483648, 2147483647};
                return new Object[]{near[rnd.nextInt(near.length)]};
            }
        }
    }
}
