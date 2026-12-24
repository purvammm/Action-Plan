class Gen {
    // The largest input: 300 coins 216, 232, ..., 5000 and the amount 5000. The answer, 1 428 943 900,
    // is close to the int limit.
    static Object[] perfInput0(Random rnd) {
        int[] coins = new int[300];
        for (int i = 0; i < 300; i++) coins[i] = 216 + 16 * i;
        return new Object[]{5000, coins};
    }

    // Coins 1, 5, 10, 25 and 50 and the amount 5000: 432 699 251 combinations, too many to list one by one.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{5000, new int[]{1, 5, 10, 25, 50}};
    }

    // 300 even coins and an odd amount: the answer is 0, while the cells for even amounts overflow.
    static Object[] perfInput2(Random rnd) {
        int[] coins = new int[300];
        for (int i = 0; i < 300; i++) coins[i] = 2 * (i + 1);
        return new Object[]{4999, coins};
    }

    // Small inputs for the stress test: 1 to 4 distinct coins from 1 to 10, amounts from 0 to 30.
    static Object[] stressInput(Random rnd, int t) {
        int k = 1 + rnd.nextInt(4);
        Set<Integer> picked = new LinkedHashSet<>();
        while (picked.size() < k) picked.add(1 + rnd.nextInt(10));
        int[] coins = picked.stream().mapToInt(Integer::intValue).toArray();
        return new Object[]{rnd.nextInt(Math.min(31, 4 + t / 5)), coins};
    }
}
