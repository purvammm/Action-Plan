class Gen {
    static String randomWord(Random rnd, int minLen, int maxLen, int letters) {
        int len = minLen + rnd.nextInt(maxLen - minLen + 1);
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) sb.append((char) ('a' + rnd.nextInt(letters)));
        return sb.toString();
    }

    // 3 * 10^4 calls on short words: 10^4 inserts, then 10^4 searches and 10^4 prefix queries in
    // random order, all words of length 1 to 10 over the letters a to e (many shared prefixes).
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("Trie"); args.add(List.of());
        for (int k = 0; k < 10_000; k++) { ops.add("insert"); args.add(List.of(randomWord(rnd, 1, 10, 5))); }
        for (int k = 0; k < 20_000; k++) {
            ops.add(rnd.nextBoolean() ? "search" : "startsWith");
            args.add(List.of(randomWord(rnd, 1, 10, 5)));
        }
        return new Object[]{ops, args};
    }

    // Long words: 10^4 words of 2000 letters that share their first 1990 letters, then 2 * 10^4
    // queries (three quarters startsWith, one quarter search) drawn from a pool of 2000 strings
    // of up to 2000 letters: words, proper prefixes, and (three quarters of the pool) strings
    // that differ only in their last letters. Every call walks about 2000 nodes.
    static Object[] perfInput1(Random rnd) {
        String common = "a".repeat(1990);
        String[] words = new String[10_000];
        for (int k = 0; k < words.length; k++) words[k] = common + randomWord(rnd, 10, 10, 26);
        String[] pool = new String[2000];
        for (int k = 0; k < pool.length; k++) {
            String w = words[rnd.nextInt(words.length)];
            int kind = rnd.nextInt(8);
            if (kind == 0) pool[k] = w;                                            // a word
            else if (kind == 1) pool[k] = w.substring(0, 1990 + rnd.nextInt(10));  // a proper prefix
            else if (kind < 5) pool[k] = common + randomWord(rnd, 10, 10, 26);     // almost surely absent
            else pool[k] = w.substring(0, 1995) + "zzzzz";                         // a near miss
        }
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("Trie"); args.add(List.of());
        for (String w : words) { ops.add("insert"); args.add(List.of(w)); }
        for (int k = 0; k < 20_000; k++) {
            ops.add(rnd.nextInt(4) == 0 ? "search" : "startsWith");
            args.add(List.of(pool[rnd.nextInt(pool.length)]));
        }
        return new Object[]{ops, args};
    }
}
