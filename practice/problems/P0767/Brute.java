class Brute {
    // Depth-first search: place letters one by one, never repeating the previous letter, and undo on
    // a dead end. Exponential in the worst case; fine for the short strings of the stress test.
    public String reorganizeString(String s) {
        int[] count = new int[26];
        for (char c : s.toCharArray()) count[c - 'a']++;
        StringBuilder out = new StringBuilder();
        return place(count, out, s.length(), -1) ? out.toString() : "";
    }

    private boolean place(int[] count, StringBuilder out, int left, int last) {
        if (left == 0) return true;
        for (int c = 0; c < 26; c++) {
            if (c == last || count[c] == 0) continue;
            count[c]--;
            out.append((char) ('a' + c));
            if (place(count, out, left - 1, c)) return true;
            count[c]++;
            out.setLength(out.length() - 1);
        }
        return false;
    }
}
