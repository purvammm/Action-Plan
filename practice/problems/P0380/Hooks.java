class Hooks {
    // Test input: [ops, args, draws], with ops and args in LeetCode's design format.
    // insert and remove report their boolean. getRandom cannot be compared with one fixed value, so
    // the driver calls it `draws` times and reports "ok" when every value returned is in the set
    // and, if draws >= 50 per element, every element came back at least draws / (4 * size) times;
    // otherwise it reports what went wrong. For a correct solution the chance of anything but "ok"
    // is below 10^-9. Performance tests use draws = 1, which checks membership only.
    static Object drive(Object[] a) throws Exception {
        List<?> ops = (List<?>) a[0], args = (List<?>) a[1];
        int draws = asInt(a[2]);
        RandomizedSet set = null;
        Set<Integer> truth = new HashSet<>();                // the set as the contract defines it
        List<Object> out = new ArrayList<>();
        for (int k = 0; k < ops.size(); k++) {
            String op = (String) ops.get(k);
            List<?> arg = (List<?>) args.get(k);
            switch (op) {
                case "RandomizedSet" -> { set = new RandomizedSet(); out.add(null); }
                case "insert" -> { int v = asInt(arg.get(0)); out.add(set.insert(v)); truth.add(v); }
                case "remove" -> { int v = asInt(arg.get(0)); out.add(set.remove(v)); truth.remove(v); }
                case "getRandom" -> out.add(sample(set, truth, draws));
                default -> throw new IllegalArgumentException("unknown operation " + op);
            }
        }
        return out;
    }

    static String sample(RandomizedSet set, Set<Integer> truth, int draws) {
        if (draws == 1) {
            int v = set.getRandom();
            return truth.contains(v) ? "ok" : "returned " + v + ", which is not in the set";
        }
        Map<Integer, Integer> seen = new HashMap<>();
        for (int d = 0; d < draws; d++) seen.merge(set.getRandom(), 1, Integer::sum);
        TreeSet<Integer> strangers = new TreeSet<>();
        for (int v : seen.keySet()) if (!truth.contains(v)) strangers.add(v);
        if (!strangers.isEmpty()) return "returned values not in the set: " + strangers;
        if (draws >= 50 * truth.size()) {
            TreeSet<Integer> rare = new TreeSet<>();
            for (int v : truth) if (seen.getOrDefault(v, 0) < draws / (4 * truth.size())) rare.add(v);
            if (!rare.isEmpty()) return "returned too rarely: " + rare;
        }
        return "ok";
    }
}
