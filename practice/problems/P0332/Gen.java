class Gen {
    // 300 tickets from a random walk of 301 airports that starts at JFK, over 20 airport codes,
    // so most airports are visited many times; the tickets are shuffled.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{walk(rnd, 300, codes(20, rnd))};
    }

    // 300 tickets: 150 round trips JFK -> X -> JFK with X from 6 codes, so the same ticket appears
    // many times over.
    static Object[] perfInput1(Random rnd) {
        String[] places = codes(6, rnd);
        List<List<String>> tickets = new ArrayList<>();
        for (int i = 0; i < 150; i++) {
            String x = places[1 + rnd.nextInt(places.length - 1)];
            tickets.add(new ArrayList<>(List.of("JFK", x)));
            tickets.add(new ArrayList<>(List.of(x, "JFK")));
        }
        Collections.shuffle(tickets, rnd);
        return new Object[]{tickets};
    }

    // Small inputs for the stress test: a random walk of 1 to 8 tickets over 4 airports.
    static Object[] stressInput(Random rnd, int t) {
        String[] places = {"JFK", "AAA", "BBB", "CCC"};
        return new Object[]{walk(rnd, 1 + rnd.nextInt(Math.min(8, 1 + t / 30)), places)};
    }

    // JFK plus k - 1 other three-letter codes.
    static String[] codes(int k, Random rnd) {
        Set<String> set = new LinkedHashSet<>();
        set.add("JFK");
        while (set.size() < k) {
            StringBuilder c = new StringBuilder();
            for (int i = 0; i < 3; i++) c.append((char) ('A' + rnd.nextInt(26)));
            set.add(c.toString());
        }
        return set.toArray(new String[0]);
    }

    // A walk of the given length from JFK that never stays put; each step becomes one ticket.
    static List<List<String>> walk(Random rnd, int length, String[] places) {
        List<List<String>> tickets = new ArrayList<>();
        String at = "JFK";
        for (int i = 0; i < length; i++) {
            String to;
            do { to = places[rnd.nextInt(places.length)]; } while (to.equals(at));
            tickets.add(new ArrayList<>(List.of(at, to)));
            at = to;
        }
        Collections.shuffle(tickets, rnd);
        return tickets;
    }
}
