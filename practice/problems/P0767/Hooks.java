class Hooks {
    // Any rearrangement of s with no two equal neighbours is accepted. "expected" (the hand-written
    // or reference answer) only says whether an answer exists: "" means none. It can be null for a
    // performance test; then the letter counts decide.
    static boolean check(Object[] args, Object actual, Object expected) {
        String s = asStr(args[0]);
        if (!(actual instanceof String got)) return false;
        int[] count = new int[26];
        int max = 0;
        for (char c : s.toCharArray()) max = Math.max(max, ++count[c - 'a']);
        boolean possible = expected == null ? max <= (s.length() + 1) / 2 : !"".equals(expected);
        if (!possible) return got.isEmpty();
        if (got.length() != s.length()) return false;
        for (int i = 0; i < got.length(); i++) {
            char c = got.charAt(i);
            if (c < 'a' || c > 'z' || --count[c - 'a'] < 0) return false;   // not a rearrangement of s
            if (i > 0 && c == got.charAt(i - 1)) return false;               // two equal neighbours
        }
        return true;
    }
}
