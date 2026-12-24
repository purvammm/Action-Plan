class Brute {
    // Breadth-first search over strings: every operation costs 1, so the first time word2 is reached
    // gives the fewest operations. Replacements and insertions only use letters of the two words, and
    // no string longer than the longer word is needed, because an optimal sequence can make all its
    // deletions first and all its insertions last. Exponential: for short words only.
    public int minDistance(String word1, String word2) {
        if (word1.equals(word2)) return 0;
        StringBuilder alphabet = new StringBuilder();
        for (char c : (word1 + word2).toCharArray()) if (alphabet.indexOf(String.valueOf(c)) < 0) alphabet.append(c);
        int maxLen = Math.max(word1.length(), word2.length());
        Map<String, Integer> dist = new HashMap<>();
        ArrayDeque<String> queue = new ArrayDeque<>();
        dist.put(word1, 0);
        queue.add(word1);
        while (!queue.isEmpty()) {
            String s = queue.poll();
            int d = dist.get(s);
            List<String> next = new ArrayList<>();
            for (int p = 0; p < s.length(); p++) {
                next.add(s.substring(0, p) + s.substring(p + 1));                                  // delete
                for (int k = 0; k < alphabet.length(); k++)
                    next.add(s.substring(0, p) + alphabet.charAt(k) + s.substring(p + 1));         // replace
            }
            if (s.length() < maxLen)
                for (int p = 0; p <= s.length(); p++)
                    for (int k = 0; k < alphabet.length(); k++)
                        next.add(s.substring(0, p) + alphabet.charAt(k) + s.substring(p));         // insert
            for (String t : next) {
                if (dist.containsKey(t)) continue;
                if (t.equals(word2)) return d + 1;
                dist.put(t, d + 1);
                queue.add(t);
            }
        }
        throw new IllegalStateException("word2 was not reached");
    }
}
