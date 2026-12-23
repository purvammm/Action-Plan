class Gen {
    // The largest input: n = 100 values in [0, 10^9].
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(1_000_000_001);
        return new Object[]{nums};
    }

    // n = 100 zeros: the answer is one "0", not a hundred of them.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new int[100]};
    }

    // Small inputs built from a few digits, so that many numbers share a prefix (3, 30, 34, 303, ...).
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 30));
        int[] digits = {0, 1, 3, 4, 9};
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) {
            int len = 1 + rnd.nextInt(3), v = 0;
            for (int d = 0; d < len; d++) v = v * 10 + digits[rnd.nextInt(digits.length)];
            nums[i] = v;
        }
        return new Object[]{nums};
    }
}
