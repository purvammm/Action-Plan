class Gen {
    // n = 3000 random values in [-10^5, 10^5]: thousands of triples.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[3000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(200_001) - 100_000;
        return new Object[]{nums};
    }

    // n = 3000 values in [-5, 5]: heavy duplicates, few distinct triples.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[3000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(11) - 5;
        return new Object[]{nums};
    }

    // n = 3000 zeros: one triple.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{new int[3000]};
    }

    // Small inputs: n from 3 to 9, values in [-4, 4].
    static Object[] stressInput(Random rnd, int t) {
        int[] nums = new int[3 + rnd.nextInt(7)];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(9) - 4;
        return new Object[]{nums};
    }
}
