class Brute {
    // Counts the move sequences directly, without recursion: a climb with k two-steps has n - k
    // moves, and the two-steps can take any k of those n - k places, so the answer is the sum of
    // C(n - k, k) over k. Pascal's triangle in long gives every C(a, b) with a <= 45 exactly.
    public int climbStairs(int n) {
        long[][] c = new long[n + 1][n + 1];
        for (int a = 0; a <= n; a++) {
            c[a][0] = 1;
            for (int b = 1; b <= a; b++) c[a][b] = c[a - 1][b - 1] + c[a - 1][b];
        }
        long total = 0;
        for (int k = 0; 2 * k <= n; k++) total += c[n - k][k];
        return (int) total;
    }
}
