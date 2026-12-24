// Wrong version w1 of CSES1651: int values and an int tree (generated from the reference by tools/run-java.mjs)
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
        int[] x = new int[n + 1];                        // every input value fits in an int...
        for (int i = 1; i <= n; i++) x[i] = nextInt();
        int[] tree = new int[n + 1];
        StringBuilder out = new StringBuilder();
        for (int j = 0; j < q; j++) {
            if (nextInt() == 1) {
                int a = nextInt(), b = nextInt(), u = nextInt();
                add(tree, a, u);
                add(tree, b + 1, -u);
            } else {
                int k = nextInt();
                out.append(x[k] + prefix(tree, k)).append('\n');   // ...but their sums do not
            }
        }
        System.out.print(out);
    }

    private static void add(int[] tree, int i, int delta) {
        for (; i < tree.length; i += i & -i) tree[i] += delta;
    }

    private static int prefix(int[] tree, int i) {
        int sum = 0;
        for (; i > 0; i -= i & -i) sum += tree[i];
        return sum;
    }
}
