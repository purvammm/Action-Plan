// Try it: the palindrome table filled with i going up reads pal[i + 1][j - 1] before it exists.
public class PalOrder {
    static int count(String s, boolean iDownwards) {
        int n = s.length(), count = 0;
        boolean[][] pal = new boolean[n][n];
        for (int k = 0; k < n; k++) {
            int i = iDownwards ? n - 1 - k : k;
            for (int j = i; j < n; j++) {
                pal[i][j] = s.charAt(i) == s.charAt(j) && (j - i < 2 || pal[i + 1][j - 1]);
                if (pal[i][j]) count++;
            }
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println("abcba, i going up:   " + count("abcba", false));
        System.out.println("abcba, i going down: " + count("abcba", true));
    }
}
