public class Mirror {
    // mirror(s, lo, hi) returns whether s[lo..hi] (inclusive) reads the same both ways.
    static boolean mirror(String s, int lo, int hi) {
        if (lo >= hi) return true;                            // zero or one character
        return s.charAt(lo) == s.charAt(hi) && mirror(s, lo + 1, hi - 1);
    }

    static boolean isMirror(String s) {
        return mirror(s, 0, s.length() - 1);
    }

    public static void main(String[] args) {
        for (String code : new String[]{"NDLSLDN", "SBCCBS", "PUNE", "", "A"}) {
            System.out.println("\"" + code + "\": " + isMirror(code));
        }
    }
}
