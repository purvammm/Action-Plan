class Gen {
    // 4999 distinct four-letter words over the letters a to i (out of 9^4 = 6561), shuffled, plus
    // an end word no other word is one letter away from: the search has to reach every word it
    // can before it can answer 0.
    static Object[] perfInput0(Random rnd) {
        List<String> list = similarWords(rnd);
        String begin = list.get(0), end = "zzzz";
        list.add(end);
        Collections.shuffle(list, rnd);
        return new Object[]{begin, end, list};
    }

    // All 1024 words of ten letters a and b: a ten-dimensional cube, with 10! shortest sequences
    // from aaaaaaaaaa to bbbbbbbbbb (11 words each).
    static Object[] perfInput1(Random rnd) {
        List<String> list = new ArrayList<>();
        for (int mask = 0; mask < 1024; mask++) {
            char[] w = new char[10];
            for (int i = 0; i < 10; i++) w[i] = ((mask >> i) & 1) == 1 ? 'b' : 'a';
            list.add(new String(w));
        }
        Collections.shuffle(list, rnd);
        return new Object[]{"aaaaaaaaaa", "bbbbbbbbbb", list};
    }

    // The 4999 words of perfInput0 plus one more; begin and end are two of them, at most four
    // letters apart.
    static Object[] perfInput2(Random rnd) {
        List<String> list = similarWords(rnd);
        String begin = list.get(0), end = list.get(list.size() - 1);
        list.add("jjjj");
        Collections.shuffle(list, rnd);
        return new Object[]{begin, end, list};
    }

    static List<String> similarWords(Random rnd) {
        List<String> all = new ArrayList<>();
        for (int code = 0; code < 9 * 9 * 9 * 9; code++) {
            StringBuilder b = new StringBuilder();
            for (int i = 0, c = code; i < 4; i++, c /= 9) b.append((char) ('a' + c % 9));
            all.add(b.toString());
        }
        Collections.shuffle(all, rnd);
        return new ArrayList<>(all.subList(0, 4999));
    }

    // Small inputs for the stress test: words of length 1 to 3 over the letters a, b, c.
    static Object[] stressInput(Random rnd, int t) {
        int len = 1 + rnd.nextInt(3), n = 1 + rnd.nextInt(10);
        Set<String> words = new LinkedHashSet<>();
        for (int k = 0; k < n; k++) words.add(word(rnd, len));
        String begin = word(rnd, len), end = word(rnd, len);
        while (end.equals(begin)) end = word(rnd, len);
        if (rnd.nextInt(4) > 0) words.add(end);            // usually the end word is in the list
        List<String> list = new ArrayList<>(words);
        Collections.shuffle(list, rnd);
        return new Object[]{begin, end, list};
    }

    static String word(Random rnd, int len) {
        char[] w = new char[len];
        for (int i = 0; i < len; i++) w[i] = (char) ('a' + rnd.nextInt(3));
        return new String(w);
    }
}
