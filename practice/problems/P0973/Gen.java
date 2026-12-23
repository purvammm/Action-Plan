class Gen {
    static int genDist(int[] p) {
        return p[0] * p[0] + p[1] * p[1];
    }

    // Moves k up until the answer is unique: the k-th and (k+1)-th smallest distances differ.
    static int genUniqueK(int[][] pts, int k) {
        int n = pts.length;
        int[] ds = new int[n];
        for (int i = 0; i < n; i++) ds[i] = genDist(pts[i]);
        Arrays.sort(ds);
        while (k < n && ds[k - 1] == ds[k]) k++;
        return k;
    }

    static int[][] genPoints(Random rnd, int n, int range) {
        int[][] pts = new int[n][];
        for (int i = 0; i < n; i++) pts[i] = new int[]{rnd.nextInt(2 * range + 1) - range, rnd.nextInt(2 * range + 1) - range};
        return pts;
    }

    // n = 10^4 points with coordinates in [-10^4, 10^4] and k near n / 2.
    static Object[] perfInput0(Random rnd) {
        int[][] pts = genPoints(rnd, 10_000, 10_000);
        return new Object[]{pts, genUniqueK(pts, 5_000)};
    }

    // n = 10^4 points and k = n: every point is in the answer.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{genPoints(rnd, 10_000, 10_000), 10_000};
    }

    // Small inputs: up to 8 points with coordinates in [-3, 3], so equal distances are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int[][] pts = genPoints(rnd, n, 3);
        return new Object[]{pts, genUniqueK(pts, 1 + rnd.nextInt(n))};
    }
}
