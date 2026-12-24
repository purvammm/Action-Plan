// One string, two ends: pal[i][j] says whether s[i..j] (both ends included) is a palindrome.
// A cell reads the cell inside it, pal[i + 1][j - 1], so shorter pieces must be finished first.
public class PalindromeTable {
    static boolean[][] table(String s) {
        int n = s.length();
        boolean[][] pal = new boolean[n][n];
        for (int len = 1; len <= n; len++)                       // short pieces before long ones
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                pal[i][j] = s.charAt(i) == s.charAt(j) && (len <= 2 || pal[i + 1][j - 1]);
            }
        return pal;
    }

    public static void main(String[] args) {
        for (String s : new String[]{"dadar", "malayalam", "12321"}) {
            boolean[][] pal = table(s);
            int count = 0, bi = 0, bj = 0;
            for (int i = 0; i < s.length(); i++)
                for (int j = i; j < s.length(); j++)
                    if (pal[i][j]) { count++; if (j - i > bj - bi) { bi = i; bj = j; } }
            System.out.println(s + ": " + count + " palindromic pieces, longest " + s.substring(bi, bj + 1));
        }
    }
}
