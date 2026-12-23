class Gen {
    // 5000 nodes (the maximum) with values from -5000 to 5000.
    static Object[] perfInput0(Random rnd) {
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < 5000; i++) vals.add(rnd.nextInt(10_001) - 5000);
        return new Object[]{vals};
    }

    // Small lists, including the empty list and one node.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(9);
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < n; i++) vals.add(rnd.nextInt(11) - 5);
        return new Object[]{vals};
    }
}
