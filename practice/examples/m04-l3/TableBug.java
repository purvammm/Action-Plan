public class TableBug {
    static long patternsBuggy(int n) {              // n >= 1
        long[] dp = new long[n + 1];
        dp[0] = 1;
        dp[1] = 2;
        for (int i = 2; i < n; i++) dp[i] = dp[i - 1] + dp[i - 2];
        return dp[n];
    }

    static long patterns(int n) {                   // n >= 1
        long[] dp = new long[n + 1];
        dp[0] = 1;
        dp[1] = 2;
        for (int i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];
        return dp[n];
    }

    public static void main(String[] args) {
        System.out.println("buggy patterns(5) = " + patternsBuggy(5));
        System.out.println("fixed patterns(5) = " + patterns(5));
    }
}
