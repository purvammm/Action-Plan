class Gen {
    // A name of the given length from lower-case letters with about one space in six characters
    // (never at the start or the end).
    static String randomName(Random rnd, int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            boolean space = i > 0 && i < len - 1 && sb.charAt(i - 1) != ' ' && rnd.nextInt(6) == 0;
            sb.append(space ? ' ' : (char) ('a' + rnd.nextInt(26)));
        }
        return sb.toString();
    }

    // 5000 names of 5 to 30 characters in the constructor, then 5000 addStation calls (a quarter of
    // them repeats) and 10^4 suggest calls with prefixes of 0 to 3 characters taken from stored
    // names. Total name length stays under 2 * 10^5.
    static Object[] perfInput0(Random rnd) {
        List<String> stored = new ArrayList<>();
        String[] initial = new String[5000];
        for (int k = 0; k < initial.length; k++) { initial[k] = randomName(rnd, 5 + rnd.nextInt(26)); stored.add(initial[k]); }
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("StationIndex"); args.add(List.of((Object) initial));
        for (int k = 0; k < 15_000; k++) {
            if (k % 3 == 0) {
                String name = rnd.nextInt(4) == 0 ? stored.get(rnd.nextInt(stored.size())) : randomName(rnd, 5 + rnd.nextInt(26));
                stored.add(name);
                ops.add("addStation"); args.add(List.of(name));
            } else {
                String s = stored.get(rnd.nextInt(stored.size()));
                ops.add("suggest"); args.add(List.of(s.substring(0, Math.min(s.length(), rnd.nextInt(4)))));
            }
        }
        return new Object[]{ops, args};
    }

    // 10^4 distinct names of 20 characters, all starting with "s" (2 * 10^5 characters in total),
    // then 2 * 10^4 calls of suggest("s") and suggest(""): every name matches every call.
    static Object[] perfInput1(Random rnd) {
        Set<String> set = new LinkedHashSet<>();
        while (set.size() < 10_000) set.add("s" + randomName(rnd, 19));
        String[] initial = set.toArray(new String[0]);
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("StationIndex"); args.add(List.of((Object) initial));
        for (int k = 0; k < 20_000; k++) { ops.add("suggest"); args.add(List.of(k % 2 == 0 ? "s" : "")); }
        return new Object[]{ops, args};
    }
}
