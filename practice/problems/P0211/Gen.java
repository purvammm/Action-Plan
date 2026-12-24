class Gen {
    static String randomWord(Random rnd, int len, int letters) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) sb.append((char) ('a' + rnd.nextInt(letters)));
        return sb.toString();
    }

    // Replaces up to two random positions of s with dots.
    static String withDots(Random rnd, String s) {
        char[] c = s.toCharArray();
        int dots = rnd.nextInt(3);
        for (int k = 0; k < dots; k++) c[rnd.nextInt(c.length)] = '.';
        return new String(c);
    }

    // 10^4 calls: 5000 random words of 1 to 25 letters, then 5000 searches with up to two dots,
    // half made from added words (so they match) and half from random strings.
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        List<String> added = new ArrayList<>();
        ops.add("WordDictionary"); args.add(List.of());
        for (int k = 0; k < 5000; k++) {
            String w = randomWord(rnd, 1 + rnd.nextInt(25), 26);
            added.add(w);
            ops.add("addWord"); args.add(List.of(w));
        }
        for (int k = 0; k < 5000; k++) {
            String base = rnd.nextBoolean() ? added.get(rnd.nextInt(added.size())) : randomWord(rnd, 1 + rnd.nextInt(25), 26);
            ops.add("search"); args.add(List.of(withDots(rnd, base)));
        }
        return new Object[]{ops, args};
    }

    // The branching worst case: 5000 words of 25 letters, a pair of first letters (all 676 pairs
    // occur), then 22 a's, then a last letter from a to y. Then 5000 searches "..aaa...a?" of 25
    // letters: the two dots open all 676 branches and each is followed for 22 more letters. For
    // four in five searches the last letter is z, which no word has, so every branch fails.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("WordDictionary"); args.add(List.of());
        String middle = "a".repeat(22);
        for (int k = 0; k < 5000; k++) {
            int pair = k % 676;
            String w = "" + (char) ('a' + pair / 26) + (char) ('a' + pair % 26) + middle + (char) ('a' + rnd.nextInt(25));
            ops.add("addWord"); args.add(List.of(w));
        }
        for (int k = 0; k < 5000; k++) {
            char last = rnd.nextInt(5) < 4 ? 'z' : (char) ('a' + rnd.nextInt(26));
            ops.add("search"); args.add(List.of(".." + middle + last));
        }
        return new Object[]{ops, args};
    }
}
