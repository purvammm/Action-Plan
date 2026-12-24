import java.util.*;

// Rail Saathi's staff search: train numbers filtered with wildcards, station codes with a small
// regular-expression language. Both are two-string tables: dp[i][j] says whether the first i
// letters of the text match the first j characters of the pattern.
public class PatternMatch {
    // '?' matches any one letter; '*' matches any run of letters, possibly none.
    static boolean wildcard(String s, String p) {
        int n = s.length(), m = p.length();
        boolean[][] dp = new boolean[n + 1][m + 1];
        dp[0][0] = true;                                           // empty matches empty
        for (int j = 1; j <= m; j++) dp[0][j] = dp[0][j - 1] && p.charAt(j - 1) == '*';   // only stars match nothing
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++) {
                char c = p.charAt(j - 1);
                if (c == '*') dp[i][j] = dp[i][j - 1]              // the star takes nothing (left)
                                      || dp[i - 1][j];             // or one more letter and stays (up)
                else dp[i][j] = (c == '?' || c == s.charAt(i - 1)) && dp[i - 1][j - 1];
            }
        return dp[n][m];
    }

    // '.' matches any one letter; "x*" matches zero or more copies of x (a letter or a dot).
    static boolean regex(String s, String p) {
        int n = s.length(), m = p.length();
        boolean[][] dp = new boolean[n + 1][m + 1];
        dp[0][0] = true;
        for (int j = 2; j <= m; j++) dp[0][j] = p.charAt(j - 1) == '*' && dp[0][j - 2];   // "a*b*" matches ""
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++) {
                char c = p.charAt(j - 1);
                if (c == '*') dp[i][j] = dp[i][j - 2]                                  // x* takes no copy
                        || (one(s.charAt(i - 1), p.charAt(j - 2)) && dp[i - 1][j]);   // or one more copy
                else dp[i][j] = one(s.charAt(i - 1), c) && dp[i - 1][j - 1];
            }
        return dp[n][m];
    }

    static boolean one(char letter, char pc) { return pc == '.' || pc == letter; }

    // The tempting shortcut: every x* swallows as many copies as it can and never gives one back.
    static boolean greedy(String s, String p) {
        int i = 0, j = 0;
        while (j < p.length()) {
            char c = p.charAt(j);
            if (j + 1 < p.length() && p.charAt(j + 1) == '*') {
                while (i < s.length() && one(s.charAt(i), c)) i++;
                j += 2;
            } else {
                if (i == s.length() || !one(s.charAt(i), c)) return false;
                i++; j++;
            }
        }
        return i == s.length();
    }

    public static void main(String[] args) {
        List<String> trains = List.of("12951", "12952", "22951", "1295", "12005");
        List<String> hits = new ArrayList<>();
        for (String t : trains) if (wildcard(t, "12?5*")) hits.add(t);
        System.out.println("12?5* matches " + hits);
        System.out.println("* matches the empty string: " + wildcard("", "*") + ", ? does not: " + wildcard("", "?"));
        String[][] cases = {{"bhopal", "b.*l"}, {"jaipur", ".*ur"}, {"koa", "kot*a"}, {"aaa", "a*a"}};
        for (String[] c : cases)
            System.out.println("regex " + c[1] + " on " + c[0] + ": table " + regex(c[0], c[1]) + ", greedy " + greedy(c[0], c[1]));
    }
}
