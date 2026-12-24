class Gen {
    // 1000 distinct random points with coordinates in [-10^6, 10^6].
    static Object[] perfInput0(Random rnd) {
        return new Object[]{distinct(1000, rnd, 1_000_000)};
    }

    // 1000 distinct points on the line y = 3x - 7, in random order.
    static Object[] perfInput1(Random rnd) {
        Set<Integer> xs = new HashSet<>();
        while (xs.size() < 1000) xs.add(rnd.nextInt(600_001) - 300_000);
        List<int[]> pts = new ArrayList<>();
        for (int x : xs) pts.add(new int[]{x, 3 * x - 7});
        Collections.shuffle(pts, rnd);
        return new Object[]{pts.toArray(new int[0][])};
    }

    // Ten clusters of 100 points, each within 50 of its centre; the centres are far apart.
    static Object[] perfInput2(Random rnd) {
        Set<Long> seen = new HashSet<>();
        List<int[]> pts = new ArrayList<>();
        for (int k = 0; k < 10; k++) {
            int cx = rnd.nextInt(1_800_001) - 900_000, cy = rnd.nextInt(1_800_001) - 900_000;
            int added = 0;
            while (added < 100) {
                int x = cx + rnd.nextInt(101) - 50, y = cy + rnd.nextInt(101) - 50;
                if (seen.add((long) x * 4_000_003L + y)) { pts.add(new int[]{x, y}); added++; }
            }
        }
        Collections.shuffle(pts, rnd);
        return new Object[]{pts.toArray(new int[0][])};
    }

    static int[][] distinct(int n, Random rnd, int range) {
        Set<Long> seen = new HashSet<>();
        int[][] pts = new int[n][];
        int k = 0;
        while (k < n) {
            int x = rnd.nextInt(2 * range + 1) - range, y = rnd.nextInt(2 * range + 1) - range;
            if (seen.add((long) x * (4L * range + 3) + y)) pts[k++] = new int[]{x, y};
        }
        return pts;
    }

    // Small inputs for the stress test: 1 to 7 distinct points with coordinates in [-5, 5].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(7, 1 + t / 40));
        return new Object[]{distinct(n, rnd, 5)};
    }
}
