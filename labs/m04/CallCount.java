// CallCount.java · module 4 lab: how many calls does Unique Paths make with and without a memo?
// Run it with:   java --source 21 CallCount.java
// Before running, predict each count: the plain recursion makes 2P - 1 calls for an answer P,
// and the memoised one makes 1 + 2 * (m - 1) * (n - 1).
public class CallCount {
    static long calls;
    static int[][] memo;

    // paths(r, c) = the number of right/down paths from (0, 0) to (r, c), without a memo.
    static long plain(int r, int c) {
        calls++;
        if (r == 0 || c == 0) return 1;
        return plain(r - 1, c) + plain(r, c - 1);
    }

    // The same recursion with a memo: memo[r][c] is 0 (not computed yet) or paths(r, c).
    static long memoised(int r, int c) {
        calls++;
        if (r == 0 || c == 0) return 1;
        if (memo[r][c] != 0) return memo[r][c];
        memo[r][c] = (int) (memoised(r - 1, c) + memoised(r, c - 1));
        return memo[r][c];
    }

    public static void main(String[] args) {
        int[][] grids = {{3, 3}, {10, 10}, {14, 14}, {16, 16}};
        System.out.printf("%-9s %11s %13s %11s%n", "grid", "paths", "plain calls", "memo calls");
        for (int[] g : grids) {
            int m = g[0], n = g[1];
            calls = 0;
            long p = plain(m - 1, n - 1);
            long plainCalls = calls;
            memo = new int[m][n];
            calls = 0;
            memoised(m - 1, n - 1);
            System.out.printf("%-9s %11d %13d %11d%n", m + " x " + n, p, plainCalls, calls);
        }
    }
}
