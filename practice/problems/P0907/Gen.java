class Gen {
    // n = 3 * 10^4 (the maximum) random values in [1, 3 * 10^4].
    static Object[] perfInput0(Random rnd) {
        int[] a = new int[30_000];
        for (int i = 0; i < a.length; i++) a[i] = 1 + rnd.nextInt(30_000);
        return new Object[]{ a };
    }

    // n = 3 * 10^4 in a V shape: values fall from 30 000 to 15 000 and rise again, so the elements near
    // the middle are the minimum of about 2 * 10^8 subarrays each (products far beyond an int).
    static Object[] perfInput1(Random rnd) {
        int[] a = new int[30_000];
        for (int i = 0; i < a.length; i++) a[i] = 15_000 + Math.abs(i - 15_000);
        return new Object[]{ a };
    }

    // n = 3 * 10^4 copies of 3 * 10^4: every subarray has many equal minimums.
    static Object[] perfInput2(Random rnd) {
        int[] a = new int[30_000];
        Arrays.fill(a, 30_000);
        return new Object[]{ a };
    }

    // Small arrays for the stress test: up to 8 values in [1, 3], so equal minimums are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = 1 + rnd.nextInt(3);
        return new Object[]{ a };
    }
}
