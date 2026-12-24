class Gen {
    // The largest input: 5 * 10^4 random jobs with times up to 10^9 and profits up to 10^4.
    static Object[] perfInput0(Random rnd) {
        int n = 50_000;
        int[] start = new int[n], end = new int[n], profit = new int[n];
        for (int i = 0; i < n; i++) {
            int a = 1 + rnd.nextInt(999_999_999), b = 1 + rnd.nextInt(999_999_999);
            if (a == b) b = a + 1;
            start[i] = Math.min(a, b);
            end[i] = Math.max(a, b);
            profit[i] = 1 + rnd.nextInt(10_000);
        }
        return new Object[]{start, end, profit};
    }

    // 5 * 10^4 jobs that all start at time 1: every pair overlaps, so the answer is the largest profit.
    static Object[] perfInput1(Random rnd) {
        int n = 50_000;
        int[] start = new int[n], end = new int[n], profit = new int[n];
        for (int i = 0; i < n; i++) {
            start[i] = 1;
            end[i] = 2 + i;
            profit[i] = 1 + rnd.nextInt(10_000);
        }
        return new Object[]{start, end, profit};
    }

    // A chain of 5 * 10^4 touching jobs [i, i + 1] worth 10^4 each, in shuffled order: every job is taken
    // and the answer is 5 * 10^8, the largest total the constraints allow.
    static Object[] perfInput2(Random rnd) {
        int n = 50_000;
        int[] order = new int[n];
        for (int i = 0; i < n; i++) order[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = order[i]; order[i] = order[j]; order[j] = t; }
        int[] start = new int[n], end = new int[n], profit = new int[n];
        for (int i = 0; i < n; i++) {
            start[i] = 1 + order[i];
            end[i] = 2 + order[i];
            profit[i] = 10_000;
        }
        return new Object[]{start, end, profit};
    }

    // Small inputs for the stress test: 1 to 8 jobs with times from 1 to 10, so touching jobs are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] start = new int[n], end = new int[n], profit = new int[n];
        for (int i = 0; i < n; i++) {
            start[i] = 1 + rnd.nextInt(9);
            end[i] = start[i] + 1 + rnd.nextInt(10 - start[i]);
            profit[i] = 1 + rnd.nextInt(10);
        }
        return new Object[]{start, end, profit};
    }
}
