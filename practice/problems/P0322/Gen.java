class Gen {
    // The largest input: 12 distinct random coins from 1 to 10 000 and the amount 10 000.
    static Object[] perfInput0(Random rnd) {
        Set<Integer> picked = new LinkedHashSet<>();
        while (picked.size() < 12) picked.add(1 + rnd.nextInt(10_000));
        int[] coins = picked.stream().mapToInt(Integer::intValue).toArray();
        return new Object[]{coins, 10_000};
    }

    // Twelve even coins and an odd amount: no answer exists, and every amount is still examined.
    static Object[] perfInput1(Random rnd) {
        int[] coins = new int[12];
        for (int i = 0; i < 12; i++) coins[i] = 2 * (i + 1);
        return new Object[]{coins, 9_999};
    }

    // The coin 1 next to a few large coins: the answer uses many coins.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{new int[]{1, 2_147_483_647, 9_973, 4_999}, 10_000};
    }

    // Small inputs for the stress test: 1 to 4 distinct coins from 1 to 12, amounts from 0 to 40.
    static Object[] stressInput(Random rnd, int t) {
        int k = 1 + rnd.nextInt(4);
        Set<Integer> picked = new LinkedHashSet<>();
        while (picked.size() < k) picked.add(1 + rnd.nextInt(12));
        int[] coins = picked.stream().mapToInt(Integer::intValue).toArray();
        return new Object[]{coins, rnd.nextInt(Math.min(41, 5 + t / 5))};
    }
}
