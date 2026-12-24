class Gen {
    // The largest allowed input: 30 random weights in [1, 1000].
    static Object[] perfInput0(Random rnd) {
        int[] stones = new int[30];
        for (int i = 0; i < stones.length; i++) stones[i] = 1 + rnd.nextInt(1000);
        return new Object[]{stones};
    }

    // 30 distinct weights from 1000 down to 971.
    static Object[] perfInput1(Random rnd) {
        int[] stones = new int[30];
        for (int i = 0; i < stones.length; i++) stones[i] = 1000 - i;
        return new Object[]{stones};
    }

    // Small inputs for the stress test: 1 to 8 stones with weights in [1, 10], so ties are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int[] stones = new int[n];
        for (int i = 0; i < n; i++) stones[i] = 1 + rnd.nextInt(10);
        return new Object[]{stones};
    }
}
