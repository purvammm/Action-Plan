class Gen {
    // 10^4 random tasks over all 26 letters, n = 100.
    static Object[] perfInput0(Random rnd) {
        char[] tasks = new char[10_000];
        for (int i = 0; i < tasks.length; i++) tasks[i] = (char) ('A' + rnd.nextInt(26));
        return new Object[]{tasks, 100};
    }

    // 10^4 copies of one letter, n = 100: about 10^6 intervals, almost all of them idle.
    static Object[] perfInput1(Random rnd) {
        char[] tasks = new char[10_000];
        java.util.Arrays.fill(tasks, 'Q');
        return new Object[]{tasks, 100};
    }

    // 10^4 tasks over 3 letters, n = 1: many short rounds and no idle time.
    static Object[] perfInput2(Random rnd) {
        char[] tasks = new char[10_000];
        for (int i = 0; i < tasks.length; i++) tasks[i] = (char) ('A' + rnd.nextInt(3));
        return new Object[]{tasks, 1};
    }

    // Small inputs for the stress test: 1 to 8 tasks over up to 4 letters, n from 0 to 3.
    static Object[] stressInput(Random rnd, int t) {
        int len = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int letters = 1 + rnd.nextInt(4);
        char[] tasks = new char[len];
        for (int i = 0; i < len; i++) tasks[i] = (char) ('A' + rnd.nextInt(letters));
        return new Object[]{tasks, rnd.nextInt(4)};
    }
}
