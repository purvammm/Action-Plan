class Gen {
    // 100 coupons worth 1 rupee and a fare of 30: exactly one combination, but C(100, 30) ways to
    // pick 30 of the coupons.
    static Object[] perfInput0(Random rnd) {
        int[] coupons = new int[100];
        Arrays.fill(coupons, 1);
        return new Object[]{coupons, 30};
    }

    // 100 random coupons worth 1 to 50 rupees, fare 30.
    static Object[] perfInput1(Random rnd) {
        int[] coupons = new int[100];
        for (int i = 0; i < coupons.length; i++) coupons[i] = 1 + rnd.nextInt(50);
        return new Object[]{coupons, 30};
    }

    // Close to the most combinations 100 coupons allow: value v appears 30 / v times, from v = 30
    // down, until there are 100 coupons. Every split of 30 would need 111, so the 1-rupee coupons
    // get 19 copies instead of 30. Shuffled.
    static Object[] perfInput2(Random rnd) {
        List<Integer> list = new ArrayList<>();
        for (int v = 30; v >= 1 && list.size() < 100; v--)
            for (int k = 0; k < 30 / v && list.size() < 100; k++) list.add(v);
        Collections.shuffle(list, rnd);
        int[] coupons = new int[list.size()];
        for (int i = 0; i < coupons.length; i++) coupons[i] = list.get(i);
        return new Object[]{coupons, 30};
    }

    // Small inputs for the stress test: 1 to 10 coupons worth 1 to 6, many repeats, fare 1 to 15.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 2 + t / 25));
        int top = 1 + rnd.nextInt(6);
        int[] coupons = new int[n];
        for (int i = 0; i < n; i++) coupons[i] = 1 + rnd.nextInt(top);
        return new Object[]{coupons, 1 + rnd.nextInt(15)};
    }
}
