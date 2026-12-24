class Gen {
    // 1000 random bookings (the largest allowed) with lengths up to 10^6 in [0, 10^9].
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MyCalendar"); args.add(List.of());
        for (int i = 0; i < 1000; i++) {
            int s = rnd.nextInt(999_000_001);
            ops.add("book"); args.add(List.of(s, s + 1 + rnd.nextInt(1_000_000)));
        }
        return new Object[]{ops, args};
    }

    // 1000 touching slots [10i, 10i + 10) in shuffled order, then every second one again: the
    // first pass is all accepted.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MyCalendar"); args.add(List.of());
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < 500; i++) order.add(i);
        Collections.shuffle(order, rnd);
        for (int i : order) { ops.add("book"); args.add(List.of(10 * i, 10 * i + 10)); }
        for (int i = 0; i < 500; i++) { ops.add("book"); args.add(List.of(10 * i + 5, 10 * i + 6)); }
        return new Object[]{ops, args};
    }
}
