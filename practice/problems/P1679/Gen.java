class Gen {
    // n = 10^5 random values in [1, 10^9] and a random k: pairs are rare, so a pair search
    // has to look at almost every partner.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = 1 + rnd.nextInt(1_000_000_000);
        return new Object[]{nums, 1 + rnd.nextInt(1_000_000_000)};
    }

    // n = 10^5 values in [1, 100] with k = 101: many pairs, few distinct values.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = 1 + rnd.nextInt(100);
        return new Object[]{nums, 101};
    }

    // n = 10^5 copies of k / 2 = 5 * 10^8: every element pairs with another copy of itself.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[100_000];
        Arrays.fill(nums, 500_000_000);
        return new Object[]{nums, 1_000_000_000};
    }

    // Small inputs with many duplicates: n from 1 to 8, values in [1, 6], k in [2, 10].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = 1 + rnd.nextInt(6);
        return new Object[]{nums, 2 + rnd.nextInt(9)};
    }
}
