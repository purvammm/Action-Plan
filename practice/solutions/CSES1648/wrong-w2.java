// Wrong version w2 of CSES1648: Adding u instead of setting it (generated from the reference by tools/run-java.mjs)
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
        long[] value = new long[n + 1];                  // the current array, positions 1..n
        long[] tree = new long[n + 1];                   // Fenwick tree over value
        for (int i = 1; i <= n; i++) {
            value[i] = nextInt();
            add(tree, i, value[i]);
        }
        StringBuilder out = new StringBuilder();
        // Invariant: value[] is the current array and prefix(k) == value[1] + ... + value[k] for every k.
        for (int j = 0; j < q; j++) {
            if (nextInt() == 1) {
                int k = nextInt(), u = nextInt();
                add(tree, k, u);              // the tree can only add, so add the change
                value[k] = u;                            // remember it for the next update of k
            } else {
                int a = nextInt(), b = nextInt();
                out.append(prefix(tree, b) - prefix(tree, a - 1)).append('\n');   // up to 2 * 10^14
            }
        }
        System.out.print(out);
    }

    private static void add(long[] tree, int i, long delta) {
        for (; i < tree.length; i += i & -i) tree[i] += delta;
    }

    private static long prefix(long[] tree, int i) {
        long sum = 0;
        for (; i > 0; i -= i & -i) sum += tree[i];
        return sum;
    }
}
