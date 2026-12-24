class Gen {
    // The largest polygon: 50 random values from 1 to 100.
    static Object[] perfInput0(Random rnd) {
        int[] values = new int[50];
        for (int i = 0; i < values.length; i++) values[i] = 1 + rnd.nextInt(100);
        return new Object[]{values};
    }

    // 50 vertices of value 100: 48 triangles of 10^6 each, 48 000 000 in total (still an int).
    static Object[] perfInput1(Random rnd) {
        int[] values = new int[50];
        Arrays.fill(values, 100);
        return new Object[]{values};
    }

    // Small polygons for the stress test: 3 to 8 vertices with values from 1 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 3 + rnd.nextInt(Math.min(6, 1 + t / 40));
        int[] values = new int[n];
        for (int i = 0; i < n; i++) values[i] = 1 + rnd.nextInt(9);
        return new Object[]{values};
    }
}
