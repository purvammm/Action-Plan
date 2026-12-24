class Gen {
    static int[] genScores(Random rnd, int n, int max) {
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = rnd.nextInt(max + 1);
        return a;
    }

    // 10^5 random scores up to 10^9 and minTotal = 10^9: about half the members can be paired.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genScores(rnd, 100_000, 1_000_000_000), 1_000_000_000};
    }

    // 10^5 members of 5 * 10^8 and minTotal = 10^9: every pair works, 50 000 pairs.
    static Object[] perfInput1(Random rnd) {
        int[] a = new int[100_000];
        Arrays.fill(a, 500_000_000);
        return new Object[]{a, 1_000_000_000};
    }

    // 10^5 scores up to 10^8 and minTotal = 10^9: no pair works, so a search for partners finds none.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{genScores(rnd, 100_000, 100_000_000), 1_000_000_000};
    }

    // Small inputs for the stress test: 1 to 12 members with scores 0 to 9, minTotal 1 to 18.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{genScores(rnd, 1 + rnd.nextInt(12), 9), 1 + rnd.nextInt(18)};
    }
}
