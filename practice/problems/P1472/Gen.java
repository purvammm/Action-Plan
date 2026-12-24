class Gen {
    // 5000 calls in total (the most allowed): 40% visits, 30% backs, 30% forwards, steps 1..100.
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("BrowserHistory"); args.add(List.of("railsaathi.in"));
        for (int i = 0; i < 5000; i++) {
            int kind = rnd.nextInt(10);
            if (kind < 4) { ops.add("visit"); args.add(List.of(url(rnd))); }
            else if (kind < 7) { ops.add("back"); args.add(List.of(1 + rnd.nextInt(100))); }
            else { ops.add("forward"); args.add(List.of(1 + rnd.nextInt(100))); }
        }
        return new Object[]{ops, args};
    }

    // 2500 visits build a long history; then back(100) and forward(100) alternate 2500 times.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("BrowserHistory"); args.add(List.of("home.in"));
        for (int i = 0; i < 2500; i++) { ops.add("visit"); args.add(List.of(url(rnd))); }
        for (int i = 0; i < 2500; i++) { ops.add(i % 2 == 0 ? "back" : "forward"); args.add(List.of(100)); }
        return new Object[]{ops, args};
    }

    // A random address of 3 to 20 characters from lower-case letters and dots.
    static String url(Random rnd) {
        int len = 3 + rnd.nextInt(18);
        StringBuilder sb = new StringBuilder();
        for (int k = 0; k < len; k++) sb.append(rnd.nextInt(9) == 0 ? '.' : (char) ('a' + rnd.nextInt(26)));
        return sb.toString();
    }
}
