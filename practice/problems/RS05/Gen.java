class Gen {
    // n sorted travel days drawn from [1, 366], duplicates allowed.
    static int[] genDays(Random rnd, int n, int last) {
        int[] days = new int[n];
        for (int i = 0; i < n; i++) days[i] = 1 + rnd.nextInt(last);
        Arrays.sort(days);
        return days;
    }

    // n = 10^5 travel days over the whole year and up to 50 passes.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genDays(rnd, 100_000, 366), 1 + rnd.nextInt(50)};
    }

    // n = 10^5 travel days and a single pass: the answer is the whole span.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{genDays(rnd, 100_000, 366), 1};
    }

    // n = 10^5 trips, all on the same day.
    static Object[] perfInput2(Random rnd) {
        int[] days = new int[100_000];
        Arrays.fill(days, 200);
        return new Object[]{days, 1};
    }

    // Small inputs: up to 8 sorted days in [1, 30] (duplicates likely) and 1 to 4 passes.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        return new Object[]{genDays(rnd, n, 30), 1 + rnd.nextInt(4)};
    }
}
