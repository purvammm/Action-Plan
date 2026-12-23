class Gen {
    // Two lists of 50 nodes (the maximum) with interleaving values from -100 to 100.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{sorted(rnd, 50), sorted(rnd, 50)};
    }

    // One list of 50 nodes, the other empty.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{sorted(rnd, 50), new ArrayList<Integer>()};
    }

    static List<Integer> sorted(Random rnd, int n) {
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < n; i++) vals.add(rnd.nextInt(201) - 100);
        Collections.sort(vals);
        return vals;
    }

    // Small sorted lists, lengths 0 to 6, values -3 to 3 so ties are common.
    static Object[] stressInput(Random rnd, int t) {
        List<Integer> a = new ArrayList<>(), b = new ArrayList<>();
        for (int i = rnd.nextInt(7); i > 0; i--) a.add(rnd.nextInt(7) - 3);
        for (int i = rnd.nextInt(7); i > 0; i--) b.add(rnd.nextInt(7) - 3);
        Collections.sort(a);
        Collections.sort(b);
        return new Object[]{a, b};
    }
}
