import java.util.Arrays;

public class MemoDepth {
    static final long MOD = 1_000_000_007;

    // The same recurrence as SeatPatterns, counted modulo 10^9 + 7 because f(n) grows like 1.6^n.
    static long memoised(int n, long[] memo) {
        if (n <= 1) return n + 1;
        if (memo[n] != -1) return memo[n];
        long result = (memoised(n - 1, memo) + memoised(n - 2, memo)) % MOD;
        memo[n] = result;
        return result;
    }

    static long table(int n) {
        long[] dp = new long[Math.max(2, n + 1)];
        dp[0] = 1;
        dp[1] = 2;
        for (int i = 2; i <= n; i++) dp[i] = (dp[i - 1] + dp[i - 2]) % MOD;
        return dp[n];
    }

    public static void main(String[] args) {
        int n = 100_000;
        long[] memo = new long[n + 1];
        Arrays.fill(memo, -1);
        try {
            System.out.println("memoised recursion: " + memoised(n, memo));
        } catch (StackOverflowError e) {
            System.out.println("memoised recursion, n = 100000: StackOverflowError");
        }
        System.out.println("bottom-up table,    n = 100000: " + table(n) + " (mod 10^9 + 7)");
    }
}
