// Try it: the yard-coupling table with its running minimum started at 0, and fixed.
public class RunningMin {
    static long fewest(int[] coaches, boolean startAtZero) {
        int n = coaches.length;
        long[] pre = new long[n + 1];
        for (int i = 0; i < n; i++) pre[i + 1] = pre[i] + coaches[i];
        long[][] best = new long[n][n];
        for (int len = 2; len <= n; len++)
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                best[i][j] = startAtZero ? 0 : Long.MAX_VALUE;   // the line to fix
                for (int k = i; k < j; k++) best[i][j] = Math.min(best[i][j], best[i][k] + best[k + 1][j]);
                best[i][j] += pre[j + 1] - pre[i];
            }
        return best[0][n - 1];
    }

    public static void main(String[] args) {
        int[] yard = {4, 2, 3, 3};
        System.out.println("started at 0: " + fewest(yard, true) + ", started at Long.MAX_VALUE: " + fewest(yard, false));
    }
}
