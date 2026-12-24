// Wrong version w4 of CSES1648: int sums (generated from the reference by tools/run-java.mjs)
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
        int[] value = new int[n + 1];                    // each value fits in an int...
        int[] tree = new int[n + 1];
        for (int i = 1; i <= n; i++) {
            value[i] = nextInt();
            add(tree, i, value[i]);
        }
        StringBuilder out = new StringBuilder();
        for (int j = 0; j < q; j++) {
            if (nextInt() == 1) {
                int k = nextInt(), u = nextInt();
                add(tree, k, u - value[k]);
                value[k] = u;
            } else {
                int a = nextInt(), b = nextInt();
                out.append(prefix(tree, b) - prefix(tree, a - 1)).append('\n');   // ...a sum may not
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
