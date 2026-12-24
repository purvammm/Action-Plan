// Wrong version w2 of CSES1651: Cancelling at b instead of b + 1 (generated from the reference by tools/run-java.mjs)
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
        long[] x = new long[n + 1];                      // positions 1..n, as in the input
        for (int i = 1; i <= n; i++) x[i] = nextInt();
        long[] tree = new long[n + 1];                   // Fenwick tree over the difference array d
        StringBuilder out = new StringBuilder();
        // Invariant: d[1] + ... + d[k] is the total added to position k so far, and the tree
        // stores d, so prefix(k) returns that total in O(log n).
        for (int j = 0; j < q; j++) {
            if (nextInt() == 1) {
                int a = nextInt(), b = nextInt(), u = nextInt();
                add(tree, a, u);                         // from a onwards: u more
                add(tree, b, -u);                    // from b + 1 onwards: back to before
            } else {
                int k = nextInt();
                out.append(x[k] + prefix(tree, k)).append('\n');   // up to about 2 * 10^14
            }
        }
        System.out.print(out);
    }

    private static void add(long[] tree, int i, long delta) {
        for (; i < tree.length; i += i & -i) tree[i] += delta;   // i = n + 1 changes nothing
    }

    private static long prefix(long[] tree, int i) {
        long sum = 0;
        for (; i > 0; i -= i & -i) sum += tree[i];
        return sum;
    }
}
