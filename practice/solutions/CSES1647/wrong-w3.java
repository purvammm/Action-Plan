// Wrong version w3 of CSES1647: A build loop that stops one start too early (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt(), q = nextInt();
        int levels = 32 - Integer.numberOfLeadingZeros(n);               // block lengths 1, 2, 4, ... up to n
        int[][] min = new int[levels][];
        min[0] = new int[n];
        for (int i = 0; i < n; i++) min[0][i] = nextInt();
        // Invariant: min[k][i] is the minimum of x[i .. i + 2^k - 1], for every start i where that
        // block fits inside the array; a block of length 2^k is two blocks of length 2^(k-1).
        for (int k = 1; k < levels; k++) {
            int half = 1 << (k - 1);
            min[k] = new int[n - (1 << k) + 1];
            for (int i = 0; i + (1 << k) < n; i++) min[k][i] = Math.min(min[k - 1][i], min[k - 1][i + half]);
        }
        StringBuilder out = new StringBuilder();
        for (int j = 0; j < q; j++) {
            int a = nextInt() - 1, b = nextInt() - 1;                    // 0-based, both ends included
            int k = 31 - Integer.numberOfLeadingZeros(b - a + 1);        // the largest 2^k <= length
            // [a, a + 2^k - 1] and [b - 2^k + 1, b] overlap and together cover [a, b] exactly
            out.append(Math.min(min[k][a], min[k][b - (1 << k) + 1])).append('\n');
        }
        System.out.print(out);                                           // one write for q lines
    }
}
