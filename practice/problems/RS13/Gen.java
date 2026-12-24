class Gen {
    // n = 10^5 seats and 10^5 random calls: 40% book, 20% cancel, 40% nearestFree, seats uniform.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("SeatMap"); args.add(List.of(n));
        for (int k = 0; k < 100_000; k++) {
            int r = rnd.nextInt(10), s = 1 + rnd.nextInt(n);
            ops.add(r < 4 ? "book" : r < 6 ? "cancel" : "nearestFree");
            args.add(List.of(s));
        }
        return new Object[]{ops, args};
    }

    // n = 10^5. Seats 25 001 to 75 000 are booked (5 * 10^4 calls), then 5 * 10^4 queries ask for
    // seats in the middle of that block, each at least 20 000 seats from the nearest free one.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("SeatMap"); args.add(List.of(n));
        for (int s = 25_001; s <= 75_000; s++) { ops.add("book"); args.add(List.of(s)); }
        for (int k = 0; k < 50_000; k++) { ops.add("nearestFree"); args.add(List.of(45_000 + rnd.nextInt(10_001))); }
        return new Object[]{ops, args};
    }

    // n = 5 * 10^4. Every seat is booked in random order, then 5 * 10^4 queries find no free seat.
    static Object[] perfInput2(Random rnd) {
        int n = 50_000;
        List<Integer> order = new ArrayList<>();
        for (int s = 1; s <= n; s++) order.add(s);
        Collections.shuffle(order, rnd);
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("SeatMap"); args.add(List.of(n));
        for (int s : order) { ops.add("book"); args.add(List.of(s)); }
        for (int k = 0; k < 50_000; k++) { ops.add("nearestFree"); args.add(List.of(1 + rnd.nextInt(n))); }
        return new Object[]{ops, args};
    }
}
