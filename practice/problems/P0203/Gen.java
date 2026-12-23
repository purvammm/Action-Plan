class Gen {
    // 10^4 nodes (the maximum), every one equal to val: everything is unlinked, the answer is null.
    static Object[] perfInput0(Random rnd) {
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < 10_000; i++) vals.add(50);
        return new Object[]{vals, 50};
    }

    // 10^4 nodes with values from 1 to 50; about one node in fifty is removed.
    static Object[] perfInput1(Random rnd) {
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < 10_000; i++) vals.add(1 + rnd.nextInt(50));
        return new Object[]{vals, 1 + rnd.nextInt(50)};
    }

    // Small lists with values 1 to 3 (so matches come in runs), val from 0 to 3.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(9);
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < n; i++) vals.add(1 + rnd.nextInt(3));
        return new Object[]{vals, rnd.nextInt(4)};
    }
}
