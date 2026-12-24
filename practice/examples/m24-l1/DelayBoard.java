import java.util.Arrays;

public class DelayBoard {
    public static void main(String[] args) {
        // Average arrival delay (minutes) of the evening express at 10 stations, this month.
        // The month is over, so the array never changes: every structure is built once.
        int[] delay = {4, 0, 12, 7, 3, 18, 5, 9, 2, 6};
        int n = delay.length;
        System.out.println("delays = " + Arrays.toString(delay));

        // Sums can be undone (subtraction), so a prefix array answers any total in O(1).
        // prefix[i] = delay[0] + ... + delay[i - 1].
        long[] prefix = new long[n + 1];
        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + delay[i];
        System.out.println("prefix = " + Arrays.toString(prefix));

        // A maximum cannot be undone, but counting a value twice does not change it.
        // Sparse table: max[k][i] = the largest of the 2^k delays starting at station i.
        int levels = 32 - Integer.numberOfLeadingZeros(n);         // blocks of 1, 2, 4, 8
        int[][] max = new int[levels][];
        max[0] = delay.clone();
        for (int k = 1; k < levels; k++) {
            int half = 1 << (k - 1);
            max[k] = new int[n - (1 << k) + 1];
            for (int i = 0; i + (1 << k) <= n; i++) max[k][i] = Math.max(max[k - 1][i], max[k - 1][i + half]);
        }
        for (int k = 0; k < levels; k++) System.out.println("max row " + k + " = " + Arrays.toString(max[k]));

        int[][] queries = {{2, 6}, {0, 9}, {7, 8}, {4, 4}};
        for (int[] q : queries) {
            int l = q[0], r = q[1];
            int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);   // the largest 2^k <= length
            int second = r - (1 << k) + 1;                           // the block that ends at r
            int worst = Math.max(max[k][l], max[k][second]);
            long total = prefix[r + 1] - prefix[l];
            System.out.printf("stations %d..%d: total %d, worst %d (k = %d, blocks %d..%d and %d..%d)%n",
                    l, r, total, worst, k, l, l + (1 << k) - 1, second, r);
        }

        // The same two blocks are wrong for a sum: the overlap 3..5 is counted twice.
        int l = 2, r = 6, k = 2;
        long twice = (prefix[l + 4] - prefix[l]) + (prefix[r + 1] - prefix[r - 3]);
        System.out.println("two overlapping blocks used for a sum over 2..6: " + twice
                + ", but the true total is " + (prefix[r + 1] - prefix[l]));
        int cells = 0;
        for (int j = 1; j < levels; j++) cells += max[j].length;
        System.out.println("levels " + levels + ", cells filled above row 0: " + cells);
    }
}
