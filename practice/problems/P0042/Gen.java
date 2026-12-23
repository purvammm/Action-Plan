class Gen {
    // n = 2 * 10^4 random heights in [0, 10^5].
    static Object[] perfInput0(Random rnd) {
        int[] height = new int[20_000];
        for (int i = 0; i < height.length; i++) height[i] = rnd.nextInt(100_001);
        return new Object[]{height};
    }

    // Two walls of 10^5 around 19 998 empty bars: 1 999 800 000 units, close to the int limit.
    static Object[] perfInput1(Random rnd) {
        int[] height = new int[20_000];
        height[0] = 100_000;
        height[height.length - 1] = 100_000;
        return new Object[]{height};
    }

    // A mountain: rising, then falling. Nothing is trapped.
    static Object[] perfInput2(Random rnd) {
        int n = 20_000;
        int[] height = new int[n];
        for (int i = 0; i < n; i++) height[i] = 5 * Math.min(i, n - 1 - i);
        return new Object[]{height};
    }

    // Small inputs: n from 1 to 10, heights in [0, 5].
    static Object[] stressInput(Random rnd, int t) {
        int[] height = new int[1 + rnd.nextInt(10)];
        for (int i = 0; i < height.length; i++) height[i] = rnd.nextInt(6);
        return new Object[]{height};
    }
}
