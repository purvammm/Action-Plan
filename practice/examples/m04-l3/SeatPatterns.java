import java.util.Arrays;

public class SeatPatterns {
    // A row of n seats is sold so that no two neighbouring seats are both booked.
    // f(n) = the number of booking patterns. Seat n is either empty (f(n - 1) ways for the rest)
    // or booked, and then seat n - 1 must be empty (f(n - 2) ways). f(0) = 1, f(1) = 2.
    static long calls;

    static long plain(int n) {
        calls++;
        if (n <= 1) return n + 1;
        return plain(n - 1) + plain(n - 2);
    }

    // memo[i] is -1 (not computed yet) or exactly f(i).
    static long memoised(int n, long[] memo) {
        calls++;
        if (n <= 1) return n + 1;
        if (memo[n] != -1) return memo[n];
        long result = memoised(n - 1, memo) + memoised(n - 2, memo);
        memo[n] = result;
        return result;
    }

    // After the iteration for i, dp[0..i] holds f(0..i).
    static long table(int n) {
        long[] dp = new long[Math.max(2, n + 1)];
        dp[0] = 1;
        dp[1] = 2;
        for (int i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];
        return dp[n];
    }

    // Only the last two values are ever read: keep two variables.
    static long rolling(int n) {
        long before = 1, last = 2;                  // f(0), f(1)
        if (n == 0) return before;
        for (int i = 2; i <= n; i++) {
            long next = last + before;
            before = last;
            last = next;
        }
        return last;
    }

    public static void main(String[] args) {
        int n = 30;
        calls = 0;
        long a = plain(n);
        System.out.println("plain recursion: f(30) = " + a + " in " + calls + " calls");
        long[] memo = new long[n + 1];
        Arrays.fill(memo, -1);
        calls = 0;
        long b = memoised(n, memo);
        System.out.println("memoised:        f(30) = " + b + " in " + calls + " calls");
        System.out.println("table:           f(30) = " + table(n));
        System.out.println("two variables:   f(30) = " + rolling(n));
        System.out.println("two variables:   f(90) = " + rolling(90));
    }
}
