class Gen {
    // n = 10^5 random heights in [0, 10^4].
    static Object[] perfInput0(Random rnd) {
        int[] height = new int[100_000];
        for (int i = 0; i < height.length; i++) height[i] = rnd.nextInt(10_001);
        return new Object[]{height};
    }

    // n = 10^5 lines of the largest height: the answer is (10^5 - 1) * 10^4 = 999 990 000.
    static Object[] perfInput1(Random rnd) {
        int[] height = new int[100_000];
        java.util.Arrays.fill(height, 10_000);
        return new Object[]{height};
    }

    // Small inputs: n from 2 to 9, heights in [0, 6].
    static Object[] stressInput(Random rnd, int t) {
        int[] height = new int[2 + rnd.nextInt(8)];
        for (int i = 0; i < height.length; i++) height[i] = rnd.nextInt(7);
        return new Object[]{height};
    }
}
