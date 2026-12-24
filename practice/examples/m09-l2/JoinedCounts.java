// Mistake check: counts joined without a separator can collide.
// "bccccccccccc" has b = 1, c = 11; "bbbbbbbbbbbc" has b = 11, c = 1.
public class JoinedCounts {
    public static void main(String[] args) {
        String x = "bccccccccccc", y = "bbbbbbbbbbbc";
        System.out.println("no separator: same key " + key(x, "").equals(key(y, ""))
                + "; with '#': same key " + key(x, "#").equals(key(y, "#")));
    }

    static String key(String w, String sep) {
        int[] count = new int[26];
        for (char c : w.toCharArray()) count[c - 'a']++;
        StringBuilder sb = new StringBuilder();
        for (int c : count) sb.append(c).append(sep);
        return sb.toString();
    }
}
