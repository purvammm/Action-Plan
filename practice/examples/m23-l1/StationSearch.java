import java.util.*;

// "Did you mean?" for Rail Saathi's station search: the station whose name needs the fewest
// single-letter edits (insert, delete, replace) to become what the passenger typed, and the edits.
public class StationSearch {
    // dp[i][j] = the fewest edits that turn a[0..i) into b[0..j).
    static int[][] editTable(String a, String b) {
        int n = a.length(), m = b.length();
        int[][] dp = new int[n + 1][m + 1];
        for (int i = 0; i <= n; i++) dp[i][0] = i;          // delete all i letters
        for (int j = 0; j <= m; j++) dp[0][j] = j;          // insert all j letters
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++)
                if (a.charAt(i - 1) == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1];    // keep
                else dp[i][j] = 1 + Math.min(dp[i - 1][j - 1],                       // replace
                                    Math.min(dp[i - 1][j],                           // delete a's last letter
                                             dp[i][j - 1]));                         // insert b's last letter
        return dp;
    }

    // Walk back from (n, m): at each cell, take an arrow that explains the cell's value.
    static List<String> script(String a, String b, int[][] dp) {
        List<String> ops = new ArrayList<>();
        int i = a.length(), j = b.length();
        while (i > 0 || j > 0) {
            if (i > 0 && j > 0 && a.charAt(i - 1) == b.charAt(j - 1)) { ops.add("keep " + a.charAt(i - 1)); i--; j--; }
            else if (i > 0 && j > 0 && dp[i][j] == dp[i - 1][j - 1] + 1) { ops.add("replace " + a.charAt(i - 1) + " by " + b.charAt(j - 1)); i--; j--; }
            else if (i > 0 && dp[i][j] == dp[i - 1][j] + 1) { ops.add("delete " + a.charAt(i - 1)); i--; }
            else { ops.add("insert " + b.charAt(j - 1)); j--; }
        }
        Collections.reverse(ops);                           // the walk collects them from the end
        return ops;
    }

    public static void main(String[] args) {
        String[] stations = {"vadodara", "valsad", "vapi", "bhopal", "bhuj", "kolkata", "kota", "pune", "puri"};
        String[] typed = {"vadodra", "bhopl", "kolkatta", "pnue"};
        for (String q : typed) {
            String best = null;
            int bestDist = Integer.MAX_VALUE;
            for (String s : stations) {                     // the earlier station wins a tie
                int d = editTable(s, q)[s.length()][q.length()];
                if (d < bestDist) { bestDist = d; best = s; }
            }
            // Edits that turn the typed text into the station name.
            List<String> edits = script(q, best, editTable(q, best)).stream().filter(op -> !op.startsWith("keep")).toList();
            System.out.println("\"" + q + "\": did you mean \"" + best + "\"? " + bestDist + (bestDist == 1 ? " edit " : " edits ") + edits);
        }
        System.out.println("kolkatta -> kolkata: " + script("kolkatta", "kolkata", editTable("kolkatta", "kolkata")));
    }
}
