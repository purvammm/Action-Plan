class Gen {
    // 10^4 steps of a staircase, NENE...: every point is new, so the whole path is read.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"NE".repeat(5_000)};
    }

    // 10^4 steps: 5000 north, one east, 4999 south. No point repeats, but many pairs of
    // different points share a hash code (for example (1, 0) and (0, 31)).
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"N".repeat(5_000) + "E" + "S".repeat(4_999)};
    }

    // Random walks of 1 to 12 steps.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 15));
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append("NSEW".charAt(rnd.nextInt(4)));
        return new Object[]{b.toString()};
    }
}
