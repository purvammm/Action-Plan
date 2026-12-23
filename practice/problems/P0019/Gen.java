class Gen {
    // 30 nodes (the maximum) and n = 30: the head is removed.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{values(rnd, 30), 30};
    }

    // 30 nodes and n = 1: the last node is removed.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{values(rnd, 30), 1};
    }

    static List<Integer> values(Random rnd, int size) {
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < size; i++) vals.add(rnd.nextInt(101));
        return vals;
    }

    // Small lists with 1 <= n <= size, distinct values so a wrong removal always shows.
    static Object[] stressInput(Random rnd, int t) {
        int size = 1 + rnd.nextInt(8);
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < size; i++) vals.add(i + 1);
        return new Object[]{vals, 1 + rnd.nextInt(size)};
    }
}
