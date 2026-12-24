class Gen {
    // The largest input: 100 people with random costs from 1 to 1000.
    static Object[] perfInput0(Random rnd) {
        int[][] costs = new int[100][2];
        for (int[] c : costs) { c[0] = 1 + rnd.nextInt(1000); c[1] = 1 + rnd.nextInt(1000); }
        return new Object[]{costs};
    }

    // 100 people who all prefer city A, by different amounts: half of them must be moved.
    static Object[] perfInput1(Random rnd) {
        int[][] costs = new int[100][2];
        for (int[] c : costs) { c[0] = 1 + rnd.nextInt(500); c[1] = c[0] + rnd.nextInt(501); }
        return new Object[]{costs};
    }

    // Small inputs for the stress test: 2 to 8 people, costs from 1 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(4, 1 + t / 60));
        int[][] costs = new int[2 * n][2];
        for (int[] c : costs) { c[0] = 1 + rnd.nextInt(9); c[1] = 1 + rnd.nextInt(9); }
        return new Object[]{costs};
    }
}
