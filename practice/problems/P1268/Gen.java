class Gen {
    static String randomWord(Random rnd, int len, int letters) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) sb.append((char) ('a' + rnd.nextInt(letters)));
        return sb.toString();
    }

    // 1000 distinct products of 20 random letters (total length 2 * 10^4, the maximum), and a
    // search word of 1000 letters that starts with one of the products and then goes on randomly.
    static Object[] perfInput0(Random rnd) {
        Set<String> set = new LinkedHashSet<>();
        while (set.size() < 1000) set.add(randomWord(rnd, 20, 26));
        String[] products = set.toArray(new String[0]);
        String search = products[rnd.nextInt(products.length)] + randomWord(rnd, 980, 26);
        return new Object[]{products, search};
    }

    // 100 distinct products of 200 letters that share their first 190 letters "a...a" (total length
    // 2 * 10^4), listed in random order, and a search word of 1000 letters: 190 a's, then random
    // letters a and b. The first 190 typed letters each have three suggestions.
    static Object[] perfInput1(Random rnd) {
        String common = "a".repeat(190);
        Set<String> set = new LinkedHashSet<>();
        while (set.size() < 100) set.add(common + randomWord(rnd, 10, 2));
        List<String> list = new ArrayList<>(set);
        Collections.shuffle(list, rnd);
        String search = common + randomWord(rnd, 810, 2);
        return new Object[]{list.toArray(new String[0]), search};
    }

    // Small inputs for the stress test: 1 to 8 distinct products of 1 to 4 letters over a, b, c,
    // in random order, and a search word of 1 to 5 letters over the same letters.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        Set<String> set = new LinkedHashSet<>();
        int tries = 0;
        while (set.size() < n && tries++ < 100) set.add(randomWord(rnd, 1 + rnd.nextInt(4), 3));
        List<String> list = new ArrayList<>(set);
        Collections.shuffle(list, rnd);
        return new Object[]{list.toArray(new String[0]), randomWord(rnd, 1 + rnd.nextInt(5), 3)};
    }
}
