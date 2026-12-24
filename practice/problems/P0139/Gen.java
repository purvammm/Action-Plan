class Gen {
    // 299 letters a and one b, with the words a, aa, ..., (20 a's): no split exists, because no word
    // contains b, but a search that does not remember failures tries an astronomical number of splits.
    static Object[] perfInput0(Random rnd) {
        List<String> words = new ArrayList<>();
        for (int len = 1; len <= 20; len++) words.add("a".repeat(len));
        return new Object[]{"a".repeat(299) + "b", words};
    }

    // 1000 distinct random words (1 to 20 letters from a to e) and a string of up to 300 letters glued
    // from them, so a split exists.
    static Object[] perfInput1(Random rnd) {
        List<String> words = randomWords(rnd, 1000, 5);
        StringBuilder s = new StringBuilder();
        for (int tries = 0; tries < 10_000 && s.length() < 300; tries++) {
            String w = words.get(rnd.nextInt(words.size()));
            if (s.length() + w.length() <= 300) s.append(w);
        }
        return new Object[]{s.toString(), words};
    }

    // 300 random letters a and b against 1000 random words of 2 to 20 letters over the same two letters:
    // every position tries up to 20 pieces, and many prefixes split in several ways.
    static Object[] perfInput2(Random rnd) {
        Set<String> picked = new LinkedHashSet<>();
        while (picked.size() < 1000) {
            int len = 2 + rnd.nextInt(19);
            StringBuilder w = new StringBuilder();
            for (int k = 0; k < len; k++) w.append((char) ('a' + rnd.nextInt(2)));
            picked.add(w.toString());
        }
        StringBuilder s = new StringBuilder();
        for (int k = 0; k < 300; k++) s.append((char) ('a' + rnd.nextInt(2)));
        return new Object[]{s.toString(), new ArrayList<>(picked)};
    }

    static List<String> randomWords(Random rnd, int count, int letters) {
        Set<String> picked = new LinkedHashSet<>();
        while (picked.size() < count) {
            int len = 1 + rnd.nextInt(20);
            StringBuilder w = new StringBuilder();
            for (int k = 0; k < len; k++) w.append((char) ('a' + rnd.nextInt(letters)));
            picked.add(w.toString());
        }
        return new ArrayList<>(picked);
    }

    // Small inputs for the stress test: strings of 1 to 10 letters a and b, and 1 to 5 words of 1 to 3 letters.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 2 + t / 30));
        StringBuilder s = new StringBuilder();
        for (int k = 0; k < n; k++) s.append((char) ('a' + rnd.nextInt(2)));
        int count = 1 + rnd.nextInt(5);
        Set<String> picked = new LinkedHashSet<>();
        for (int tries = 0; tries < 50 && picked.size() < count; tries++) {
            int len = 1 + rnd.nextInt(3);
            StringBuilder w = new StringBuilder();
            for (int k = 0; k < len; k++) w.append((char) ('a' + rnd.nextInt(2)));
            picked.add(w.toString());
        }
        return new Object[]{s.toString(), new ArrayList<>(picked)};
    }
}
