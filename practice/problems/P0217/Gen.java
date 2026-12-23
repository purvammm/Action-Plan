class Gen {
    // n = 10^5 distinct values spread over [-10^9, 10^9] in random order: no duplicate, so every
    // method has to look at everything.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = -1_000_000_000 + i * 20_000 + rnd.nextInt(20_000);
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = nums[i]; nums[i] = nums[j]; nums[j] = t; }
        return new Object[]{nums};
    }

    // n = 10^5 distinct values in random order, except that the last value repeats the first.
    static Object[] perfInput1(Random rnd) {
        int[] nums = (int[]) perfInput0(rnd)[0];
        nums[nums.length - 1] = nums[0];
        return new Object[]{nums};
    }

    // Small inputs: n from 1 to 8, values drawn from a range that is sometimes wide (few
    // duplicates) and sometimes narrow (many).
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int range = rnd.nextBoolean() ? 4 : 40;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(range) - range / 2;
        return new Object[]{nums};
    }
}
