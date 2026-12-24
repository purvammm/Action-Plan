import java.util.*;

// Two passengers list, in order, the landmarks they remember from the same Mumbai-Pune journey.
// The longest common subsequence is the longest story they agree on. The DP works on any tokens.
public class CommonLandmarks {
    // dp[i][j] = the LCS length of a[0..i) and b[0..j); row 0 and column 0 stay 0.
    static int[][] lcsTable(List<String> a, List<String> b) {
        int n = a.size(), m = b.size();
        int[][] dp = new int[n + 1][m + 1];
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++)
                if (a.get(i - 1).equals(b.get(j - 1))) dp[i][j] = dp[i - 1][j - 1] + 1;   // pair the last two
                else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);                    // leave one out
        return dp;
    }

    // Walk back from (n, m): diagonal on a match, otherwise towards the larger neighbour (up on a tie).
    static List<String> walkBack(List<String> a, List<String> b, int[][] dp) {
        List<String> out = new ArrayList<>();
        int i = a.size(), j = b.size();
        while (i > 0 && j > 0) {
            if (a.get(i - 1).equals(b.get(j - 1))) { out.add(a.get(i - 1)); i--; j--; }
            else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
            else j--;
        }
        Collections.reverse(out);
        return out;
    }

    // The length alone needs only the previous row.
    static int lcsTwoRows(String a, String b) {
        int[] prev = new int[b.length() + 1], cur = new int[b.length() + 1];
        for (int i = 1; i <= a.length(); i++) {
            for (int j = 1; j <= b.length(); j++)
                cur[j] = a.charAt(i - 1) == b.charAt(j - 1) ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
            int[] t = prev; prev = cur; cur = t;
        }
        return prev[b.length()];
    }

    // The tempting shortcut: pair each letter of a with the next copy in b.
    static int firstChance(String a, String b) {
        int count = 0, from = 0;
        for (char c : a.toCharArray()) {
            int k = b.indexOf(c, from);
            if (k >= 0) { count++; from = k + 1; }
        }
        return count;
    }

    public static void main(String[] args) {
        List<String> p1 = List.of("Thane", "Kalyan", "Karjat", "Khandala", "Lonavala", "Pune");
        List<String> p2 = List.of("Kalyan", "Neral", "Karjat", "Lonavala", "Talegaon", "Pune");
        int[][] dp = lcsTable(p1, p2);
        System.out.println("they agree on " + dp[p1.size()][p2.size()] + " landmarks: " + walkBack(p1, p2, dp));
        System.out.println("two rows for \"jaipur\" and \"jodhpur\": " + lcsTwoRows("jaipur", "jodhpur"));
        System.out.println("first chance for \"cab\" and \"abc\": " + firstChance("cab", "abc") + ", the table: " + lcsTwoRows("cab", "abc"));
    }
}
