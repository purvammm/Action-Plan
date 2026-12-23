class Gen {
    // n = 5 * 10^4 random weights in [1, 3 * 10^4], limit 3 * 10^4.
    static Object[] perfInput0(Random rnd) {
        int[] people = new int[50_000];
        for (int i = 0; i < people.length; i++) people[i] = 1 + rnd.nextInt(30_000);
        return new Object[]{people, 30_000};
    }

    // n = 5 * 10^4, everyone heavier than half the limit: nobody can share, 5 * 10^4 boats.
    static Object[] perfInput1(Random rnd) {
        int[] people = new int[50_000];
        for (int i = 0; i < people.length; i++) people[i] = 15_001 + rnd.nextInt(15_000);
        return new Object[]{people, 30_000};
    }

    // n = 5 * 10^4, everyone weighs exactly half the limit: every boat takes two.
    static Object[] perfInput2(Random rnd) {
        int[] people = new int[50_000];
        Arrays.fill(people, 15_000);
        return new Object[]{people, 30_000};
    }

    // Small inputs: n from 1 to 8, limit from 1 to 10, every weight at most the limit.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int limit = 1 + rnd.nextInt(10);
        int[] people = new int[n];
        for (int i = 0; i < n; i++) people[i] = 1 + rnd.nextInt(limit);
        return new Object[]{people, limit};
    }
}
