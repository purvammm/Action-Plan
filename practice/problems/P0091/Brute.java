class Brute {
    // Cuts the string into pieces of one or two characters in every possible way and counts the
    // cuts where every piece is a letter code from "1" to "26" (no leading zero). Exponential.
    public int numDecodings(String s) {
        return count(s, 0);
    }

    private int count(String s, int i) {
        if (i == s.length()) return 1;
        int total = 0;
        for (int len = 1; len <= 2 && i + len <= s.length(); len++) {
            String piece = s.substring(i, i + len);
            if (piece.charAt(0) == '0') continue;          // "0" and "05" are not letter codes
            int value = Integer.parseInt(piece);
            if (value >= 1 && value <= 26) total += count(s, i + len);
        }
        return total;
    }
}
