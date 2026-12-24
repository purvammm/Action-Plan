class Gen {
    // 500 top-level lists of 200 integers each: 10^5 integers in [-10^6, 10^6].
    static Object[] perfInput0(Random rnd) {
        List<Object> top = new ArrayList<>();
        for (int i = 0; i < 500; i++) {
            List<Object> inner = new ArrayList<>();
            for (int j = 0; j < 200; j++) inner.add(rnd.nextInt(2_000_001) - 1_000_000);
            top.add(inner);
        }
        return new Object[]{top, 1};
    }

    // A chain 10^4 levels deep: level d holds the integer d and then the list for level d + 1.
    // A recursive walk goes 10^4 calls deep; the stack of iterators grows to the same height.
    static Object[] perfInput1(Random rnd) {
        List<Object> top = new ArrayList<>();
        List<Object> cur = top;
        for (int d = 0; d < 10_000; d++) {
            List<Object> deeper = new ArrayList<>();
            cur.add(d);
            cur.add(deeper);
            cur = deeper;
        }
        return new Object[]{top, 1};
    }

    // 500 top-level lists, each with 100 empty lists (some nested two deep) before its one integer;
    // hasNext() is called twice before every next().
    static Object[] perfInput2(Random rnd) {
        List<Object> top = new ArrayList<>();
        for (int i = 0; i < 500; i++) {
            List<Object> inner = new ArrayList<>();
            for (int j = 0; j < 100; j++) inner.add(rnd.nextBoolean() ? new ArrayList<>() : new ArrayList<>(List.of(new ArrayList<>())));
            inner.add(rnd.nextInt(2_000_001) - 1_000_000);
            top.add(inner);
        }
        return new Object[]{top, 2};
    }
}
