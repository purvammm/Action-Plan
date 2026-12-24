class Gen {
    static int[] genFees(Random rnd, int n, int lo, int hi) {
        int[] fees = new int[n];
        for (int i = 0; i < n; i++) fees[i] = lo + rnd.nextInt(hi - lo + 1);
        return fees;
    }

    // 10^5 stations, hops of up to 5 * 10^4, fees and rebates between -10^6 and 10^6.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genFees(rnd, 100_000, -1_000_000, 1_000_000), 50_000};
    }

    // 10^5 stations with positive fees and k = 10^5: every station can reach the end directly,
    // and a scan over all k earlier stations costs about 5 * 10^9 steps.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{genFees(rnd, 100_000, 1, 1_000_000), 100_000};
    }

    // 10^5 stations of 10^6 with k = 1: every station is a stop, and the total, 10^11, needs a long.
    static Object[] perfInput2(Random rnd) {
        int[] fees = new int[100_000];
        Arrays.fill(fees, 1_000_000);
        return new Object[]{fees, 1};
    }

    // Small inputs for the stress test: 1 to 12 stations, fees from -9 to 9, k from 1 to 5.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(12);
        return new Object[]{genFees(rnd, n, -9, 9), 1 + rnd.nextInt(5)};
    }
}
