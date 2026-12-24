class Gen {
    // n = 10^5 tasks with random arrival and processing times in [1, 10^9].
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[][] tasks = new int[n][];
        for (int i = 0; i < n; i++) tasks[i] = new int[]{1 + rnd.nextInt(1_000_000_000), 1 + rnd.nextInt(1_000_000_000)};
        return new Object[]{tasks};
    }

    // n = 10^5 tasks that all arrive at time 1, with processing times in [1, 10]: many ties, and
    // every task waits at once, so scanning all tasks per start costs about 10^10 steps.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[][] tasks = new int[n][];
        for (int i = 0; i < n; i++) tasks[i] = new int[]{1, 1 + rnd.nextInt(10)};
        return new Object[]{tasks};
    }

    // n = 10^5 tasks in shuffled order, arriving 10^4 apart with processing time 1: the CPU is idle
    // between most tasks, so the clock must jump to the next arrival.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[][] tasks = new int[n][];
        for (int i = 0; i < n; i++) tasks[i] = new int[]{1 + i * 10_000, 1};
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = tasks[i]; tasks[i] = tasks[j]; tasks[j] = t; }
        return new Object[]{tasks};
    }

    // Small inputs for the stress test: up to 8 tasks, arrivals in [1, 6], processing in [1, 4].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[][] tasks = new int[n][];
        for (int i = 0; i < n; i++) tasks[i] = new int[]{1 + rnd.nextInt(6), 1 + rnd.nextInt(4)};
        return new Object[]{tasks};
    }
}
