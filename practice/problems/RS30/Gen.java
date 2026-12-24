class Gen {
    // 10^5 calls: 35% addTrain, 25% delay, 15% depart, 25% nextK, with ids drawn from a pool of
    // 5 * 10^4 numbers up to 10^9 (so some calls hit trains that are not on the board) and minutes
    // up to 10^6; delays of 1..1000 minutes and k from 1 to 20.
    static Object[] perfInput0(Random rnd) {
        int[] pool = new int[50_000];
        for (int i = 0; i < pool.length; i++) pool[i] = 1 + rnd.nextInt(1_000_000_000);
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("DepartureBoard"); args.add(List.of());
        for (int c = 0; c < 100_000; c++) {
            int id = pool[rnd.nextInt(pool.length)], kind = rnd.nextInt(100);
            if (kind < 35) { ops.add("addTrain"); args.add(List.of(id, rnd.nextInt(1_000_001))); }
            else if (kind < 60) { ops.add("delay"); args.add(List.of(id, 1 + rnd.nextInt(1000))); }
            else if (kind < 75) { ops.add("depart"); args.add(List.of(id)); }
            else { ops.add("nextK"); args.add(List.of(1 + rnd.nextInt(20))); }
        }
        return new Object[]{ops, args};
    }

    // 5 * 10^4 trains with distinct ids and random minutes, then 5 * 10^4 calls of nextK(20).
    // Sorting the whole board on every nextK costs about 5 * 10^4 * 5 * 10^4 * 16 comparisons.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("DepartureBoard"); args.add(List.of());
        for (int i = 0; i < 50_000; i++) { ops.add("addTrain"); args.add(List.of(1 + i * 20_000 + rnd.nextInt(20_000), rnd.nextInt(1_000_001))); }
        for (int i = 0; i < 50_000; i++) { ops.add("nextK"); args.add(List.of(20)); }
        return new Object[]{ops, args};
    }

    // 2 * 10^4 trains all at minute 500 000 (ties everywhere), then 4 * 10^4 pairs of calls:
    // a 1-minute delay of a random train, then nextK(20).
    static Object[] perfInput2(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("DepartureBoard"); args.add(List.of());
        int n = 20_000;
        for (int i = 0; i < n; i++) { ops.add("addTrain"); args.add(List.of(n - i, 500_000)); }
        for (int i = 0; i < 40_000; i++) {
            ops.add("delay"); args.add(List.of(1 + rnd.nextInt(n), 1));
            ops.add("nextK"); args.add(List.of(20));
        }
        return new Object[]{ops, args};
    }
}
