class Gen {
    // The largest power of two in range, 2^30.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{1 << 30};
    }

    // Powers of two, their neighbours, zero, negatives, Integer.MIN_VALUE and random ints.
    static Object[] stressInput(Random rnd, int t) {
        int p = 1 << rnd.nextInt(31);
        switch (rnd.nextInt(7)) {
            case 0: return new Object[]{p};
            case 1: return new Object[]{p - 1};
            case 2: return new Object[]{p + 1};
            case 3: return new Object[]{-p};
            case 4: return new Object[]{rnd.nextInt(5) - 2};                     // -2..2, including 0
            case 5: return new Object[]{rnd.nextBoolean() ? Integer.MIN_VALUE : Integer.MAX_VALUE};
            default: return new Object[]{rnd.nextInt()};
        }
    }
}
