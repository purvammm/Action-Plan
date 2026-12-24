// Try it: in how many ways can "ana" be picked, in order, from the letters of "banana"?
public class Banana {
    public static void main(String[] args) {
        String s = "banana", t = "ana";
        long[][] dp = new long[s.length() + 1][t.length() + 1];
        for (int i = 0; i <= s.length(); i++) dp[i][0] = 1;
        for (int i = 1; i <= s.length(); i++)
            for (int j = 1; j <= t.length(); j++)
                dp[i][j] = dp[i - 1][j] + (s.charAt(i - 1) == t.charAt(j - 1) ? dp[i - 1][j - 1] : 0);
        System.out.println(dp[s.length()][t.length()]);
    }
}
